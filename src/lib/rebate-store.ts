import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { execFile } from "node:child_process";

import { runAiExtractionForAsset } from "./ai-extraction";
import { validateArtifactPayload } from "./artifact-validation";
import { readJsonFileWithRetry, writeJsonFileAtomic } from "./json-file";
import {
  assertPacketHandlingPolicy,
  PacketHandlingPolicyError,
} from "./packet-handling-policy";
import { documentAssetSchema } from "./rebate-api";
import { projectRoot, rebateStoreRuntimeDir } from "./runtime-paths";
import { evaluatePacketDraft, type PacketDraft } from "./rebate-engine";
import { buildShareUrl } from "./share-links";
import { getUploadRequestProgress } from "./upload-request-status";
import {
  type AssetValidationReasonCode,
  type AssetValidationStatus,
  buildDocumentsFromDraft,
  type CommunicationLogEntry,
  type DocumentAsset,
  type DocumentClassification,
  type ExportArtifact,
  evaluateJobRecord,
  type EvaluatedJobRecord,
  type JobDocument,
  type JobOwnership,
  type JobRecord,
  type RecipientProfile,
  type JobShareLink,
  type PacketChecklistItem,
  type PacketState,
  normalizeAssetValidationStatus,
  normalizeJobRecord,
  sampleJobRecords,
  type SuggestionDisposition,
  inferDefaultNextTouch,
} from "./rebate-records";
import { getTarget, syncTargetOperationalSignals } from "./target-store";
import {
  getRecommendedTemplateForJob,
  getTemplateById,
  renderTemplateForJob,
} from "./templates-data";

type RebateDatabase = {
  jobs: JobRecord[];
};

export function isRuntimeValidationError(error: unknown) {
  if (error instanceof PacketHandlingPolicyError) {
    return true;
  }

  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.startsWith("Artifact validation failed for ") ||
    error.message === "Raw asset updates are not allowed through the generic job PATCH surface." ||
    error.message === "A rejection reason code is required before marking a live document rejected."
  );
}

const execFileAsync = promisify(execFile);

function addHours(timestamp: string, hours: number) {
  return new Date(new Date(timestamp).getTime() + hours * 60 * 60 * 1000).toISOString();
}

type CreateJobInput = {
  contractor: string;
  customer: string;
  city: string;
  targetId?: string;
  targetName?: string;
  dueWindow: string;
  packetTarget?: string;
  equipment: string;
  draft: PacketDraft;
  recipientProfiles?: Array<Omit<RecipientProfile, "id">>;
  notes?: string[];
};

type UpdateJobInput = Partial<{
  contractor: string;
  customer: string;
  city: string;
  targetId: string;
  targetName: string;
  dueWindow: string;
  packetTarget: string;
  equipment: string;
  draft: Partial<PacketDraft>;
  documents: JobDocument[];
  ownership: Partial<JobOwnership>;
  packetState: PacketState;
  packetChecklist: PacketChecklistItem[];
  exportArtifacts: ExportArtifact[];
  shareLinks: JobShareLink[];
  communicationAppend: Omit<CommunicationLogEntry, "id" | "at">;
  communicationUpdate: {
    id: string;
    summary?: string;
    subject?: string;
    body?: string;
    contact?: string;
    recipientEndpoint?: string;
    outcome?: CommunicationLogEntry["outcome"];
    sendState?: NonNullable<CommunicationLogEntry["sendState"]>;
    errorMessage?: string;
    automationSource?: CommunicationLogEntry["automationSource"];
    autopilotEligible?: CommunicationLogEntry["autopilotEligible"];
    requiresApproval?: CommunicationLogEntry["requiresApproval"];
    approvalState?: CommunicationLogEntry["approvalState"];
    followupDueAt?: string;
    followupAttemptedAt?: string;
    followupSuppressedReason?: string;
  };
  recipientProfiles: RecipientProfile[];
  recipientProfileAppend: Omit<RecipientProfile, "id">;
  checklistToggle: {
    itemId: string;
    done: boolean;
  };
  assetSuggestionAccept: {
    assetId: string;
    field: keyof PacketDraft;
  };
  assetSuggestionAcceptAll: {
    assetId: string;
  };
  assetSuggestionDisposition: {
    assetId: string;
    field: keyof PacketDraft;
    disposition: SuggestionDisposition;
    note?: string;
  };
  shareLinkCreate: {
    mode: JobShareLink["mode"];
    label: string;
    requestedItem?: string;
  };
  notes: string[];
  noteAppend: string;
}>;

const runtimeDir = rebateStoreRuntimeDir;
const dbPath = path.join(runtimeDir, "jobs.json");
const uploadsDir = path.join(runtimeDir, "uploads");
const exportsDir = path.join(runtimeDir, "exports");
const pdfScriptPath = path.join(projectRoot, "scripts", "generate-packet-pdf.py");
const textExtractScriptPath = path.join(projectRoot, "scripts", "extract-document-text.py");
let writeChain = Promise.resolve();

async function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeChain.then(task, task);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function ensureDatabase() {
  await fs.mkdir(runtimeDir, { recursive: true });
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.mkdir(exportsDir, { recursive: true });

  try {
    await fs.access(dbPath);
  } catch {
    const seed: RebateDatabase = { jobs: sampleJobRecords.map((job) => normalizeJobRecord(job)) };
    await writeJsonFileAtomic(dbPath, `${JSON.stringify(seed, null, 2)}\n`);
  }
}

async function readDatabase(): Promise<RebateDatabase> {
  await ensureDatabase();
  const parsed = await readJsonFileWithRetry<RebateDatabase>(dbPath);

  return {
    jobs: parsed.jobs.map((job) => normalizeJobRecord(job)),
  };
}

type JobPersistSnapshot = {
  id: string;
  targetId?: string;
  targetName?: string;
  contractor: string;
  customer: string;
  city: string;
  dueWindow: string;
  packetTarget: string;
  equipment: string;
  draft: PacketDraft;
  packetState: PacketState;
  assets?: DocumentAsset[];
  createdAt: string;
  updatedAt: string;
};

function toJobPersistSnapshot(job: JobRecord): JobPersistSnapshot {
  const snapshot: JobPersistSnapshot = {
    id: job.id,
    contractor: job.contractor,
    customer: job.customer,
    city: job.city,
    dueWindow: job.dueWindow,
    packetTarget: job.packetTarget,
    equipment: job.equipment,
    draft: job.draft,
    packetState: job.packetState ?? "intake",
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };

  if (job.targetId) {
    snapshot.targetId = job.targetId;
  }

  if (job.targetName) {
    snapshot.targetName = job.targetName;
  }

  if ((job.assets ?? []).length > 0) {
    snapshot.assets = job.assets;
  }

  return snapshot;
}

async function validateJobForPersist(job: JobRecord) {
  const normalized = normalizeJobRecord(job);
  const packetValidation = await validateArtifactPayload("packet", normalized.draft);

  if (!packetValidation.valid) {
    throw new Error(
      `Artifact validation failed for packet ${normalized.id}: ${packetValidation.errors.join("; ")}`,
    );
  }

  const jobValidation = await validateArtifactPayload("job", toJobPersistSnapshot(normalized));

  if (!jobValidation.valid) {
    throw new Error(
      `Artifact validation failed for job ${normalized.id}: ${jobValidation.errors.join("; ")}`,
    );
  }

  if ((normalized.assets ?? []).length > 0) {
    const validatedAssets = await validateAssetCollection(normalized.assets ?? []);
    return {
      ...normalized,
      assets: validatedAssets,
    };
  }

  return normalized;
}

async function writeDatabase(database: RebateDatabase) {
  await ensureDatabase();
  const normalizedJobs: JobRecord[] = [];

  for (const job of database.jobs) {
    normalizedJobs.push(await validateJobForPersist(job));
  }

  await writeJsonFileAtomic(
    dbPath,
    `${JSON.stringify({ jobs: normalizedJobs }, null, 2)}\n`,
  );
}

function createId() {
  return `job-${crypto.randomUUID().slice(0, 8)}`;
}

function createToken(size = 16) {
  return crypto.randomBytes(size).toString("hex");
}

function createCommunicationEntry(
  current: JobRecord,
  now: string,
  communication: Omit<CommunicationLogEntry, "id" | "at">,
) {
  return {
    id: `${current.id}-communication-${now}`,
    at: now,
    sendState:
      communication.direction === "outbound"
        ? communication.sendState ?? "manual"
        : communication.sendState,
    ...communication,
  } satisfies CommunicationLogEntry;
}

function createShareLinkRecord(
  current: JobRecord,
  now: string,
  input: {
    mode: JobShareLink["mode"];
    label: string;
    requestedItem?: string;
    communicationId?: string;
    nextTouchAt?: string;
  },
) {
  return {
    id: `${current.id}-share-${createToken(4)}`,
    token: createToken(18),
    mode: input.mode,
    label: input.label,
    requestedItem: input.requestedItem,
    createdAt: now,
    active: true,
    communicationId: input.communicationId,
    nextTouchAt: input.mode === "upload" ? input.nextTouchAt ?? current.ownership?.nextTouchAt : undefined,
  } satisfies JobShareLink;
}

async function assertPacketHandlingForJob(
  job: JobRecord,
  input: {
    declaredUnredacted?: boolean;
    contextLabel: string;
  },
) {
  if (!job.targetId) {
    return;
  }

  const target = await getTarget(job.targetId);

  assertPacketHandlingPolicy({
    target,
    declaredUnredacted: input.declaredUnredacted,
    contextLabel: input.contextLabel,
  });
}

function getLinkedAssetsForShareLink(
  assets: DocumentAsset[],
  shareLinkId: string,
) {
  return assets.filter((asset) => asset.shareLinkId === shareLinkId);
}

function sanitizeFilename(filename: string) {
  const cleaned = filename.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
  return cleaned || "upload";
}

function jobUploadDir(jobId: string) {
  return path.join(uploadsDir, jobId);
}

function jobExportDir(jobId: string) {
  return path.join(exportsDir, jobId);
}

async function createUploadedAsset(
  jobId: string,
  now: string,
  input: {
    filename: string;
    mimeType: string;
    source?: DocumentAsset["source"];
    buffer: Buffer;
    importSourceLabel?: string;
    shareLinkId?: string;
  },
) {
  const safeName = sanitizeFilename(input.filename);
  const assetId = `asset-${createToken(5)}`;
  const destinationDir = jobUploadDir(jobId);
  const storedPath = path.join(destinationDir, `${assetId}-${safeName}`);

  await fs.mkdir(destinationDir, { recursive: true });
  try {
    await fs.writeFile(storedPath, input.buffer);

    const classification = inferClassification(safeName, input.mimeType);
    const extractedText = await extractTextPreview(storedPath, safeName, input.mimeType);
    const extractedFields = inferSuggestions(classification, safeName, extractedText);
    const extractionStatus =
      extractedFields.length > 0 ? ("needs_review" as const) : ("queued" as const);

    const asset: DocumentAsset = {
      id: assetId,
      jobId,
      filename: safeName,
      mimeType: input.mimeType || "application/octet-stream",
      storedPath,
      classification,
      extractionStatus,
      uploadedAt: now,
      source: input.source ?? "operator",
      extractedFields,
      extractedText,
      validationStatus: "pending_real_validation",
      proofOrigin: "live_upload",
      importSourceLabel: input.importSourceLabel?.trim() || undefined,
      shareLinkId: input.shareLinkId?.trim() || undefined,
    };

    return {
      asset,
      safeName,
      classification,
    };
  } catch (error) {
    await fs.rm(storedPath, { force: true });
    throw error;
  }
}

function buildImportedAssetDedupeKey(input: {
  filename: string;
  mimeType: string;
  digest: string;
}) {
  return `${sanitizeFilename(input.filename)}::${input.mimeType || "application/octet-stream"}::${input.digest}`;
}

async function hashBuffer(buffer: Buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

async function collectImportedAssetDedupeKeys(assets: DocumentAsset[]) {
  const keys = new Set<string>();

  for (const asset of assets) {
    try {
      const buffer = await fs.readFile(asset.storedPath);
      const digest = await hashBuffer(buffer);
      keys.add(
        buildImportedAssetDedupeKey({
          filename: asset.filename,
          mimeType: asset.mimeType,
          digest,
        }),
      );
    } catch {
      continue;
    }
  }

  return keys;
}

function packetFieldFromString(field: keyof PacketDraft, value: string): PacketDraft[keyof PacketDraft] {
  const booleanFields = new Set<keyof PacketDraft>([
    "itemizedInvoice",
    "installNotes",
    "utilityBill",
    "proofOfPayment",
    "customerSignature",
    "accountMatchConfirmed",
    "tenantOccupied",
    "landlordAuthorization",
    "correctionNotice",
  ]);

  if (booleanFields.has(field)) {
    return (value === "true") as PacketDraft[keyof PacketDraft];
  }

  return value as PacketDraft[keyof PacketDraft];
}

function inferClassification(filename: string, mimeType: string): DocumentAsset["classification"] {
  const value = `${filename} ${mimeType}`.toLowerCase();

  if (value.includes("invoice")) {
    return "invoice";
  }

  if (value.includes("utility") || value.includes("comed") || value.includes("nicor") || value.includes("bill")) {
    return "utility_bill";
  }

  if (value.includes("install") || value.includes("tech-note") || value.includes("scope")) {
    return "install_notes";
  }

  if (value.includes("payment") || value.includes("paid") || value.includes("receipt")) {
    return "proof_of_payment";
  }

  if (value.includes("ahri") || value.includes("model") || value.includes("serial") || value.includes("equipment")) {
    return "equipment_proof";
  }

  if (value.includes("correction") || value.includes("rejection")) {
    return "correction_notice";
  }

  return "unknown";
}

async function extractTextPreview(
  storedPath: string,
  filename: string,
  mimeType: string,
): Promise<string | undefined> {
  const lower = filename.toLowerCase();
  const isTextLike =
    mimeType.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".json") ||
    lower.endsWith(".md") ||
    lower.endsWith(".pdf");

  if (!isTextLike) {
    return undefined;
  }

  try {
    const { stdout } = await execFileAsync("python3", [textExtractScriptPath, storedPath]);
    const parsed = JSON.parse(stdout) as { text?: string };
    return parsed.text?.slice(0, 8000);
  } catch {
    return undefined;
  }
}

function inferSuggestions(
  classification: DocumentAsset["classification"],
  filename: string,
  extractedText?: string,
): DocumentAsset["extractedFields"] {
  const suggestions: DocumentAsset["extractedFields"] = [];
  const source = `${filename}\n${extractedText ?? ""}`;

  if (classification === "invoice") {
    suggestions.push({ field: "itemizedInvoice", value: "true", source: "deterministic" });
  }

  if (classification === "utility_bill") {
    suggestions.push({ field: "utilityBill", value: "true", source: "deterministic" });
  }

  if (classification === "proof_of_payment") {
    suggestions.push({ field: "proofOfPayment", value: "true", source: "deterministic" });
  }

  if (classification === "install_notes") {
    suggestions.push({ field: "installNotes", value: "true", source: "deterministic" });
  }

  if (classification === "correction_notice") {
    suggestions.push({ field: "correctionNotice", value: "true", source: "deterministic" });
  }

  if (classification === "equipment_proof") {
    const modelMatch = source.match(/model(?: number)?[:#\s-]+([A-Z0-9-]{4,})/i);
    const serialMatch = source.match(/serial(?: number)?[:#\s-]+([A-Z0-9-]{4,})/i);

    if (modelMatch?.[1]) {
      suggestions.push({ field: "modelNumber", value: modelMatch[1], source: "deterministic" });
    }

    if (serialMatch?.[1]) {
      suggestions.push({ field: "serialNumber", value: serialMatch[1], source: "deterministic" });
    }
  }

  const installDateMatch = source.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (installDateMatch?.[1]) {
    suggestions.push({ field: "installDate", value: installDateMatch[1], source: "deterministic" });
  }

  const invoiceAmountMatch =
    source.match(/(?:total|amount|installed cost|invoice total)[:\s$-]+(\d[\d,]*(?:\.\d{2})?)/i) ??
    source.match(/\$\s?(\d[\d,]*(?:\.\d{2})?)/);
  if (classification === "invoice" && invoiceAmountMatch?.[1]) {
    suggestions.push({
      field: "installedCost",
      value: invoiceAmountMatch[1].replaceAll(",", ""),
      source: "deterministic",
    });
  }

  return suggestions.filter(
    (suggestion, index, collection) =>
      collection.findIndex((candidate) => candidate.field === suggestion.field) === index,
  );
}

function mergeSuggestions(
  existing: DocumentAsset["extractedFields"],
  incoming: DocumentAsset["extractedFields"],
) {
  const next = existing.filter(
    (suggestion) =>
      suggestion.source !== "ai" ||
      suggestion.disposition === "accepted" ||
      Boolean(suggestion.accepted),
  );

  for (const suggestion of incoming) {
    const index = next.findIndex((candidate) => candidate.field === suggestion.field);

    if (index === -1) {
      next.push(suggestion);
      continue;
    }

    if (
      next[index].disposition === "accepted" ||
      next[index].disposition === "rejected" ||
      next[index].disposition === "ignored" ||
      next[index].accepted
    ) {
      continue;
    }

    next[index] = {
      ...next[index],
      ...suggestion,
    };
  }

  return next;
}

async function validateAssetCollection(assets: DocumentAsset[]) {
  const parsedAssets = assets.map((asset) => documentAssetSchema.parse(asset));

  for (const asset of parsedAssets) {
    const validation = await validateArtifactPayload("document", asset);

    if (!validation.valid) {
      throw new Error(`Artifact validation failed for ${asset.filename}: ${validation.errors.join("; ")}`);
    }
  }

  return parsedAssets;
}

function appendCommunicationTimeline(
  current: JobRecord,
  nextTimeline: NonNullable<JobRecord["timeline"]>,
  communicationEntry: CommunicationLogEntry,
) {
  nextTimeline.push({
    id: `${current.id}-communication-event-${communicationEntry.at}`,
    at: communicationEntry.at,
    actor: communicationEntry.actor,
    kind: "communication",
    label: `${communicationEntry.direction === "outbound" ? "Outbound" : "Inbound"} ${communicationEntry.channel} to ${communicationEntry.contact}: ${communicationEntry.summary}`,
  });
}

function appendCommunicationUpdateTimeline(
  current: JobRecord,
  nextTimeline: NonNullable<JobRecord["timeline"]>,
  previous: CommunicationLogEntry,
  updated: CommunicationLogEntry,
  actor: string,
  at: string,
) {
  if (
    updated.sendState &&
    updated.sendState !== previous.sendState
  ) {
    nextTimeline.push({
      id: `${current.id}-communication-send-${updated.id}-${at}`,
      at,
      actor,
      kind: "communication",
      label: `Updated ${updated.channel} draft for ${updated.contact} to ${updated.sendState}.`,
    });
  }

  if (
    updated.errorMessage !== previous.errorMessage &&
    updated.errorMessage
  ) {
    nextTimeline.push({
      id: `${current.id}-communication-error-${updated.id}-${at}`,
      at,
      actor,
      kind: "communication",
      label: `Logged send issue for ${updated.contact}: ${updated.errorMessage}`,
    });
  }
}

function applyAssetSuggestionToDraft(
  record: JobRecord,
  assetId: string,
  field: keyof PacketDraft,
): PacketDraft {
  const asset = record.assets?.find((candidate) => candidate.id === assetId);

  if (!asset) {
    return record.draft;
  }

  const suggestion = asset.extractedFields.find((candidate) => candidate.field === field);

  if (!suggestion) {
    return record.draft;
  }

  return {
    ...record.draft,
    [field]: packetFieldFromString(field, suggestion.value),
  };
}

function applyAllAssetSuggestionsToDraft(record: JobRecord, assetId: string): PacketDraft {
  const asset = record.assets?.find((candidate) => candidate.id === assetId);

  if (!asset) {
    return record.draft;
  }

  return asset.extractedFields.reduce<PacketDraft>((draft, suggestion) => {
    if (suggestion.disposition === "accepted" || suggestion.accepted) {
      return draft;
    }

    return {
      ...draft,
      [suggestion.field]: packetFieldFromString(suggestion.field, suggestion.value),
    };
  }, record.draft);
}

function markSuggestionAccepted(
  assets: DocumentAsset[],
  assetId: string,
  field: keyof PacketDraft,
) {
  return assets.map((asset) => {
    if (asset.id !== assetId) {
      return asset;
    }

    return {
      ...asset,
      extractionStatus: asset.extractedFields.every(
        (suggestion) =>
          suggestion.field === field ||
          suggestion.disposition === "accepted" ||
          suggestion.disposition === "rejected" ||
          suggestion.disposition === "ignored" ||
          suggestion.accepted,
      )
        ? ("parsed" as const)
        : ("needs_review" as const),
      extractedFields: asset.extractedFields.map((suggestion) =>
        suggestion.field === field
          ? {
              ...suggestion,
              accepted: true,
              disposition: "accepted" as const,
              note: undefined,
            }
          : suggestion,
      ),
    };
  });
}

function markAllSuggestionsAccepted(assets: DocumentAsset[], assetId: string) {
  return assets.map((asset) => {
    if (asset.id !== assetId) {
      return asset;
    }

    return {
      ...asset,
      extractionStatus: "parsed" as const,
      extractedFields: asset.extractedFields.map((suggestion) => ({
        ...suggestion,
        accepted: true,
        disposition: "accepted" as const,
        note: undefined,
      })),
    };
  });
}

function mergeReviewedSuggestions(
  existing: DocumentAsset["extractedFields"],
  next: DocumentAsset["extractedFields"],
) {
  const reviewedByField = new Map(
    existing
      .filter(
        (suggestion) =>
          suggestion.disposition === "accepted" ||
          suggestion.disposition === "rejected" ||
          suggestion.disposition === "ignored" ||
          suggestion.accepted,
      )
      .map((suggestion) => [suggestion.field, suggestion]),
  );

  return next.map((suggestion) => {
    const prior = reviewedByField.get(suggestion.field);

    if (!prior) {
      return suggestion;
    }

    return {
      ...suggestion,
      accepted: prior.disposition === "accepted" || prior.accepted,
      disposition: prior.disposition ?? (prior.accepted ? "accepted" : undefined),
      note: prior.note,
    };
  });
}

function markSuggestionDisposition(
  assets: DocumentAsset[],
  assetId: string,
  field: keyof PacketDraft,
  disposition: SuggestionDisposition,
  note?: string,
) {
  return assets.map((asset) => {
    if (asset.id !== assetId) {
      return asset;
    }

    const nextFields = asset.extractedFields.map((suggestion) =>
      suggestion.field === field
        ? {
            ...suggestion,
            accepted: disposition === "accepted",
            disposition,
            note: note?.trim() || undefined,
          }
        : suggestion,
    );
    const pending = nextFields.some(
      (suggestion) =>
        !suggestion.disposition && !suggestion.accepted,
    );

    return {
      ...asset,
      extractionStatus: pending ? ("needs_review" as const) : ("parsed" as const),
      extractedFields: nextFields,
    };
  });
}

async function cloneFilesForExport(assets: DocumentAsset[], exportAssetsDir: string) {
  await fs.mkdir(exportAssetsDir, { recursive: true });

  await Promise.all(
    assets.map(async (asset) => {
      const destination = path.join(exportAssetsDir, path.basename(asset.storedPath));
      await fs.copyFile(asset.storedPath, destination);
    }),
  );
}

async function generatePacketSummaryPdf(summaryPath: string, payloadPath: string) {
  await execFileAsync("python3", [pdfScriptPath, summaryPath, payloadPath]);
}

export async function listJobRecords() {
  const database = await readDatabase();
  return database.jobs;
}

export async function listEvaluatedJobs(): Promise<EvaluatedJobRecord[]> {
  const jobs = await listJobRecords();
  return jobs.map((job) => evaluateJobRecord(job));
}

export async function getJobRecord(id: string) {
  const jobs = await listJobRecords();
  return jobs.find((job) => job.id === id) ?? null;
}

export async function getEvaluatedJob(id: string) {
  const job = await getJobRecord(id);
  return job ? evaluateJobRecord(job) : null;
}

export async function createJob(input: CreateJobInput) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const now = new Date().toISOString();

    const job: JobRecord = {
      id: createId(),
      contractor: input.contractor,
      customer: input.customer,
      city: input.city,
      targetId: input.targetId?.trim() || undefined,
      targetName: input.targetName?.trim() || undefined,
      dueWindow: input.dueWindow,
      packetTarget: input.packetTarget ?? "Nicor residential heat pump rebate packet",
      equipment: input.equipment,
      draft: input.draft,
      documents: buildDocumentsFromDraft(input.draft),
      notes: input.notes ?? [],
      recipientProfiles: (input.recipientProfiles ?? []).map((profile) => ({
        id: `${createId()}-recipient-${createToken(4)}`,
        ...profile,
      })),
      createdAt: now,
      updatedAt: now,
    };

    database.jobs.unshift(normalizeJobRecord(job));
    await writeDatabase(database);

    if (job.targetId) {
      await syncTargetOperationalSignals(job.targetId, {
        workflow_configured: true,
        first_jobs_loaded: true,
      });
    }

    return evaluateJobRecord(job);
  });
}

export async function updateJob(id: string, updates: UpdateJobInput) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === id);

    if (index === -1) {
      return null;
    }

    const current = database.jobs[index];
    if ((updates as { assets?: DocumentAsset[] }).assets !== undefined) {
      throw new Error("Raw asset updates are not allowed through the generic job PATCH surface.");
    }
    const {
      noteAppend,
      communicationAppend,
      communicationUpdate,
      recipientProfileAppend,
      checklistToggle,
      assetSuggestionAccept,
      assetSuggestionAcceptAll,
      assetSuggestionDisposition,
      shareLinkCreate,
      ...restUpdates
    } = updates;

    const nextDraftFromSuggestion = assetSuggestionAcceptAll
      ? applyAllAssetSuggestionsToDraft(current, assetSuggestionAcceptAll.assetId)
      : assetSuggestionAccept
        ? applyAssetSuggestionToDraft(
            current,
            assetSuggestionAccept.assetId,
            assetSuggestionAccept.field,
          )
        : current.draft;
    const nextDraft =
      updates.draft || assetSuggestionAccept || assetSuggestionAcceptAll
        ? { ...nextDraftFromSuggestion, ...(updates.draft ?? {}) }
        : current.draft;
    const now = new Date().toISOString();
    const nextDocuments = buildDocumentsFromDraft(
      nextDraft,
      restUpdates.documents ?? current.documents,
    );
    const currentWorkflowStatus = evaluatePacketDraft(current.draft).status;
    const nextWorkflowStatus = evaluatePacketDraft(nextDraft).status;
    const appendedNote = noteAppend?.trim();
    const nextNotes = restUpdates.notes
      ? restUpdates.notes
      : appendedNote
        ? [...current.notes, appendedNote]
        : current.notes;
    const nextOwnership: JobOwnership = {
      ...current.ownership!,
      ...restUpdates.ownership,
      assignedTo: restUpdates.ownership?.assignedTo?.trim() || current.ownership!.assignedTo,
      lastTouchedAt: now,
    };
    const nextTimeline = [...current.timeline!];
    const nextCommunications = [...(current.communications ?? [])];
    const nextRecipientProfiles = restUpdates.recipientProfiles
      ? restUpdates.recipientProfiles
      : recipientProfileAppend
        ? [
            ...(current.recipientProfiles ?? []),
            {
              id: `${current.id}-recipient-${createToken(4)}`,
              ...recipientProfileAppend,
            },
          ]
        : current.recipientProfiles ?? [];
    const nextAssets = assetSuggestionAcceptAll
      ? markAllSuggestionsAccepted(current.assets ?? [], assetSuggestionAcceptAll.assetId)
      : assetSuggestionAccept
        ? markSuggestionAccepted(
            current.assets ?? [],
            assetSuggestionAccept.assetId,
            assetSuggestionAccept.field,
          )
        : assetSuggestionDisposition
          ? markSuggestionDisposition(
              current.assets ?? [],
              assetSuggestionDisposition.assetId,
              assetSuggestionDisposition.field,
              assetSuggestionDisposition.disposition,
              assetSuggestionDisposition.note,
            )
          : current.assets ?? [];
    const nextChecklist = checklistToggle
      ? (current.packetChecklist ?? []).map((item) =>
          item.id === checklistToggle.itemId ? { ...item, done: checklistToggle.done } : item,
        )
      : restUpdates.packetChecklist ?? current.packetChecklist ?? [];
    const nextShareLinks = shareLinkCreate
      ? [
          ...(current.shareLinks ?? []),
          createShareLinkRecord(current, now, {
            mode: shareLinkCreate.mode,
            label: shareLinkCreate.label,
            requestedItem: shareLinkCreate.requestedItem,
          }),
        ]
      : restUpdates.shareLinks ?? current.shareLinks ?? [];
    const ownershipChanged = Boolean(
      restUpdates.ownership &&
        (restUpdates.ownership.assignedTo !== undefined ||
          restUpdates.ownership.team !== undefined),
    );
    const nextTouchChanged = Boolean(
      restUpdates.ownership && restUpdates.ownership.nextTouchAt !== undefined,
    );

    if (!nextTouchChanged && nextWorkflowStatus !== currentWorkflowStatus) {
      nextOwnership.nextTouchAt = inferDefaultNextTouch(nextWorkflowStatus, now);
    }

    if (ownershipChanged) {
      nextTimeline.push({
        id: `${current.id}-assignment-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "assignment",
        label: `Assignment updated to ${nextOwnership.assignedTo} (${nextOwnership.team.replaceAll("_", " ")}).`,
      });
    }

    if (nextTouchChanged && !ownershipChanged) {
      nextTimeline.push({
        id: `${current.id}-follow-up-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "follow_up",
        label: `Next touch moved to ${nextOwnership.nextTouchAt}.`,
      });
    }

    if (appendedNote) {
      nextTimeline.push({
        id: `${current.id}-note-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "internal_note",
        label: `Note added: ${appendedNote}`,
      });
    }

    if (recipientProfileAppend) {
      nextTimeline.push({
        id: `${current.id}-recipient-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "review",
        label: `Saved recipient profile ${recipientProfileAppend.name} (${recipientProfileAppend.role}).`,
      });
    }

    if (communicationAppend) {
      const communicationEntry = createCommunicationEntry(current, now, communicationAppend);

      nextCommunications.push(communicationEntry);
      appendCommunicationTimeline(current, nextTimeline, communicationEntry);
    }

    if (communicationUpdate) {
      const entryIndex = nextCommunications.findIndex((entry) => entry.id === communicationUpdate.id);

      if (entryIndex !== -1) {
        const previous = nextCommunications[entryIndex];
        const updatedEntry: CommunicationLogEntry = {
          ...previous,
          summary: communicationUpdate.summary ?? previous.summary,
          subject:
            communicationUpdate.subject !== undefined
              ? communicationUpdate.subject
              : previous.subject,
          body:
            communicationUpdate.body !== undefined ? communicationUpdate.body : previous.body,
          contact: communicationUpdate.contact ?? previous.contact,
          recipientEndpoint:
            communicationUpdate.recipientEndpoint !== undefined
              ? communicationUpdate.recipientEndpoint || undefined
              : previous.recipientEndpoint,
          outcome: communicationUpdate.outcome ?? previous.outcome,
          sendState: communicationUpdate.sendState ?? previous.sendState,
          errorMessage:
            communicationUpdate.errorMessage !== undefined
              ? communicationUpdate.errorMessage || undefined
              : previous.errorMessage,
          automationSource: communicationUpdate.automationSource ?? previous.automationSource,
          autopilotEligible:
            communicationUpdate.autopilotEligible ?? previous.autopilotEligible,
          requiresApproval:
            communicationUpdate.requiresApproval ?? previous.requiresApproval,
          approvalState: communicationUpdate.approvalState ?? previous.approvalState,
          followupDueAt: communicationUpdate.followupDueAt ?? previous.followupDueAt,
          followupAttemptedAt:
            communicationUpdate.followupAttemptedAt ?? previous.followupAttemptedAt,
          followupSuppressedReason:
            communicationUpdate.followupSuppressedReason ??
            previous.followupSuppressedReason,
        };

        nextCommunications[entryIndex] = updatedEntry;
        appendCommunicationUpdateTimeline(
          current,
          nextTimeline,
          previous,
          updatedEntry,
          nextOwnership.assignedTo,
          now,
        );
      }
    }

    if (checklistToggle) {
      nextTimeline.push({
        id: `${current.id}-review-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "review",
        label: `${checklistToggle.done ? "Completed" : "Reopened"} checklist item ${checklistToggle.itemId.replaceAll("_", " ")}.`,
      });
    }

    if (assetSuggestionAcceptAll) {
      nextTimeline.push({
        id: `${current.id}-asset-accept-all-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "review",
        label: "Accepted all extracted suggestions from uploaded document.",
      });
    }

    if (assetSuggestionAccept) {
      nextTimeline.push({
        id: `${current.id}-asset-accept-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "review",
        label: `Accepted extracted ${assetSuggestionAccept.field} from uploaded document.`,
      });
    }

    if (assetSuggestionDisposition) {
      nextTimeline.push({
        id: `${current.id}-asset-review-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "review",
        label: `${assetSuggestionDisposition.disposition.replaceAll("_", " ")} extracted ${assetSuggestionDisposition.field} from uploaded document.${assetSuggestionDisposition.note ? ` Note: ${assetSuggestionDisposition.note}` : ""}`,
      });
    }

    if (shareLinkCreate) {
      nextTimeline.push({
        id: `${current.id}-share-${now}`,
        at: now,
        actor: nextOwnership.assignedTo,
        kind: "doc_chase",
        label: `Created ${shareLinkCreate.mode} share link for ${shareLinkCreate.label}.`,
      });
    }

    const updated: JobRecord = {
      ...current,
      ...restUpdates,
      draft: nextDraft,
      documents: nextDocuments,
      assets: nextAssets,
      notes: nextNotes,
      recipientProfiles: nextRecipientProfiles,
      ownership: nextOwnership,
      communications: nextCommunications,
      packetChecklist: nextChecklist,
      packetState: restUpdates.packetState ?? current.packetState,
      exportArtifacts: restUpdates.exportArtifacts ?? current.exportArtifacts,
      shareLinks: nextShareLinks,
      timeline: nextTimeline,
      updatedAt: now,
    };

    database.jobs[index] = normalizeJobRecord(updated);
    await writeDatabase(database);
    return evaluateJobRecord(updated);
  });
}

export async function listJobAssets(jobId: string) {
  const job = await getJobRecord(jobId);
  return job?.assets ?? null;
}

export async function getJobAsset(jobId: string, fileId: string) {
  const assets = await listJobAssets(jobId);

  if (!assets) {
    return null;
  }

  return assets.find((asset) => asset.id === fileId) ?? false;
}

export async function uploadJobFile(
  jobId: string,
  input: {
    filename: string;
    mimeType: string;
    source?: DocumentAsset["source"];
    buffer: Buffer;
    declaredUnredacted?: boolean;
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = database.jobs[index];
    const now = new Date().toISOString();
    await assertPacketHandlingForJob(current, {
      declaredUnredacted: input.declaredUnredacted,
      contextLabel: "this packet upload",
    });
    const { asset, safeName, classification } = await createUploadedAsset(jobId, now, input);

    try {
      const nextTimeline = [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-upload-${now}`,
          at: now,
          actor: current.ownership?.assignedTo ?? "System",
          kind: "doc_chase" as const,
          label: `Uploaded ${safeName} and classified it as ${classification.replaceAll("_", " ")}.`,
        },
      ];

      const nextAssets = await validateAssetCollection([...(current.assets ?? []), asset]);
      const updated: JobRecord = normalizeJobRecord({
        ...current,
        assets: nextAssets,
        timeline: nextTimeline,
        updatedAt: now,
      });

      database.jobs[index] = updated;
      await writeDatabase(database);

      if (updated.targetId) {
        await syncTargetOperationalSignals(updated.targetId, {
          sample_docs: true,
        });
      }

      return evaluateJobRecord(updated);
    } catch (error) {
      await fs.rm(asset.storedPath, { force: true });
      throw error;
    }
  });
}

export async function importSavedFilesToJob(
  jobId: string,
  input: {
    files: Array<{
      filename: string;
      mimeType: string;
      storedPath: string;
    }>;
    source?: DocumentAsset["source"];
    actor?: string;
    noteLabel?: string;
    importSourceLabel?: string;
    syncTargetSignals?: boolean;
    declaredUnredacted?: boolean;
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    if (input.files.length === 0) {
      return {
        job: evaluateJobRecord(normalizeJobRecord(database.jobs[index])),
        importedCount: 0,
      };
    }

    const current = normalizeJobRecord(database.jobs[index]);
    await assertPacketHandlingForJob(current, {
      declaredUnredacted: input.declaredUnredacted,
      contextLabel: input.importSourceLabel ? "this Gmail packet import" : "this saved-file import",
    });
    const now = new Date().toISOString();
    const importedAssets: DocumentAsset[] = [];
    const existingAssetKeys = await collectImportedAssetDedupeKeys(current.assets ?? []);
    let duplicateCount = 0;

    try {
      for (const file of input.files) {
        const buffer = await fs.readFile(file.storedPath);
        const dedupeKey = buildImportedAssetDedupeKey({
          filename: file.filename,
          mimeType: file.mimeType || "application/octet-stream",
          digest: await hashBuffer(buffer),
        });

        if (existingAssetKeys.has(dedupeKey)) {
          duplicateCount += 1;
          continue;
        }

        const { asset } = await createUploadedAsset(jobId, now, {
          filename: file.filename,
          mimeType: file.mimeType || "application/octet-stream",
          source: input.source ?? "operator",
          buffer,
          importSourceLabel: input.importSourceLabel,
        });
        importedAssets.push(asset);
        existingAssetKeys.add(dedupeKey);
      }
    } catch (error) {
      await Promise.allSettled(importedAssets.map((asset) => fs.unlink(asset.storedPath)));
      throw error;
    }

    let updated: JobRecord;
    try {
      const nextAssets = await validateAssetCollection([...(current.assets ?? []), ...importedAssets]);
	      updated = normalizeJobRecord({
        ...current,
        assets: nextAssets,
        timeline: [
          ...(current.timeline ?? []),
          {
            id: `${current.id}-saved-import-${now}`,
            at: now,
            actor: input.actor?.trim() || current.ownership?.assignedTo || "System",
            kind: "review",
	            label:
	              input.noteLabel?.trim() ||
                (duplicateCount > 0
                  ? `Imported ${importedAssets.length} saved file${importedAssets.length === 1 ? "" : "s"} into review and skipped ${duplicateCount} duplicate attachment${duplicateCount === 1 ? "" : "s"}.`
                  : `Imported ${importedAssets.length} saved file${importedAssets.length === 1 ? "" : "s"} into review.`),
          },
        ],
        updatedAt: now,
      });

      database.jobs[index] = updated;
      await writeDatabase(database);
    } catch (error) {
      await Promise.allSettled(importedAssets.map((asset) => fs.unlink(asset.storedPath)));
      throw error;
    }

    if (input.syncTargetSignals !== false && updated.targetId) {
      await syncTargetOperationalSignals(updated.targetId, {
        sample_docs: true,
      });
    }

	    return {
	      job: evaluateJobRecord(updated),
	      importedCount: importedAssets.length,
        duplicateCount,
        importedAssetIds: importedAssets.map((asset) => asset.id),
	    };
	  });
}

export async function ingestSharedUpload(
  token: string,
  input: {
    filename: string;
    mimeType: string;
    buffer: Buffer;
    declaredUnredacted?: boolean;
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const now = new Date().toISOString();

    for (let index = 0; index < database.jobs.length; index += 1) {
      const current = normalizeJobRecord(database.jobs[index]);
      const matchedLink = current.shareLinks?.find(
        (link) => link.token === token && link.active && link.mode === "upload",
      );

      if (!matchedLink) {
        continue;
      }

      await assertPacketHandlingForJob(current, {
        declaredUnredacted: input.declaredUnredacted,
        contextLabel: "this shared upload",
      });

      const { asset, safeName, classification } = await createUploadedAsset(current.id, now, {
        ...input,
        source: "shared_upload",
        shareLinkId: matchedLink.id,
      });
      const requestedItemLabel = matchedLink.requestedItem ?? matchedLink.label;
      const ownership = current.ownership
        ? {
            ...current.ownership,
            nextTouchAt: addHours(now, 1),
            lastTouchedAt: now,
          }
        : {
            assignedTo: "System",
            team: "office" as const,
            nextTouchAt: addHours(now, 1),
            lastTouchedAt: now,
          };
      try {
        const nextAssets = await validateAssetCollection([...(current.assets ?? []), asset]);
        const updated = normalizeJobRecord({
          ...current,
          assets: nextAssets,
          shareLinks: (current.shareLinks ?? []).map((link) =>
            link.token === token
              ? {
                  ...link,
                  lastUsedAt: now,
                  nextTouchAt: addHours(now, 1),
                }
              : link,
          ),
          ownership,
          timeline: [
            ...(current.timeline ?? []),
            {
              id: `${current.id}-upload-${now}`,
              at: now,
              actor: current.ownership?.assignedTo ?? "System",
              kind: "doc_chase" as const,
              label: `Uploaded ${safeName} and classified it as ${classification.replaceAll("_", " ")}.`,
            },
            {
              id: `${current.id}-shared-upload-${now}`,
              at: now,
              actor: "Shared upload link",
              kind: "review" as const,
              label: `Received shared upload for ${requestedItemLabel}.`,
            },
          ],
          updatedAt: now,
        });

        database.jobs[index] = updated;
        await writeDatabase(database);

        if (updated.targetId) {
          await syncTargetOperationalSignals(updated.targetId, {
            sample_docs: true,
          });
        }

        return evaluateJobRecord(updated);
      } catch (error) {
        await fs.rm(asset.storedPath, { force: true });
        throw error;
      }
    }

    return null;
  });
}

export async function deleteJobFile(jobId: string, fileId: string) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = database.jobs[index];
    const asset = (current.assets ?? []).find((candidate) => candidate.id === fileId);

    if (!asset) {
      return false;
    }

    const now = new Date().toISOString();
    const updated = normalizeJobRecord({
      ...current,
      assets: (current.assets ?? []).filter((candidate) => candidate.id !== fileId),
      timeline: [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-delete-${now}`,
          at: now,
          actor: current.ownership?.assignedTo ?? "System",
          kind: "review",
          label: `Removed uploaded file ${asset.filename}.`,
        },
      ],
      updatedAt: now,
    });

    database.jobs[index] = updated;
    await writeDatabase(database);
    try {
      await fs.unlink(asset.storedPath);
    } catch {
      // File may already be gone; metadata cleanup already committed successfully.
    }
    return true;
  });
}

export async function deleteJobFiles(
  jobId: string,
  fileIds: string[],
  input?: {
    actor?: string;
    noteLabel?: string;
  },
) {
  return withWriteLock(async () => {
    if (fileIds.length === 0) {
      return { removedCount: 0, removedFileIds: [] as string[] };
    }

    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = database.jobs[index];
    const assets = current.assets ?? [];
    const assetsToRemove = assets.filter((asset) => fileIds.includes(asset.id));

    if (assetsToRemove.length === 0) {
      return { removedCount: 0, removedFileIds: [] as string[] };
    }

    const now = new Date().toISOString();
    const updated = normalizeJobRecord({
      ...current,
      assets: assets.filter((asset) => !fileIds.includes(asset.id)),
      timeline: [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-bulk-delete-${now}`,
          at: now,
          actor: input?.actor?.trim() || current.ownership?.assignedTo || "System",
          kind: "review",
          label:
            input?.noteLabel?.trim() ||
            `Removed ${assetsToRemove.length} uploaded file${assetsToRemove.length === 1 ? "" : "s"}.`,
        },
      ],
      updatedAt: now,
    });

    database.jobs[index] = updated;
    await writeDatabase(database);
    await Promise.allSettled(
      assetsToRemove.map(async (asset) => {
        try {
          await fs.unlink(asset.storedPath);
        } catch {
          // File may already be gone; metadata cleanup already committed successfully.
        }
      }),
    );
    return {
      removedCount: assetsToRemove.length,
      removedFileIds: assetsToRemove.map((asset) => asset.id),
    };
  });
}

export async function bulkUpdateJobs(input: {
  jobIds: string[];
  ownership?: {
    assignedTo?: string;
    team?: "office" | "pilot_operator" | "founder";
    nextTouchAt?: string;
  };
  noteAppend?: string;
}) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const missingJobIds: string[] = [];
    const updatedJobs: JobRecord[] = [];
    const noteAppend = input.noteAppend?.trim();
    const now = new Date().toISOString();

    for (const jobId of input.jobIds) {
      const index = database.jobs.findIndex((job) => job.id === jobId);

      if (index === -1) {
        missingJobIds.push(jobId);
        continue;
      }

      const current = database.jobs[index];
      const nextOwnership: JobOwnership = {
        ...current.ownership!,
        ...input.ownership,
        assignedTo: input.ownership?.assignedTo?.trim() || current.ownership!.assignedTo,
        lastTouchedAt: now,
      };
      const nextNotes = noteAppend ? [...current.notes, noteAppend] : current.notes;
      const updated = normalizeJobRecord({
        ...current,
        ownership: nextOwnership,
        notes: nextNotes,
        updatedAt: now,
      });

      database.jobs[index] = updated;
      updatedJobs.push(updated);
    }

    if (updatedJobs.length > 0) {
      await writeDatabase(database);
    }

    return {
      updatedJobs: updatedJobs.map((job) => evaluateJobRecord(job)),
      missingJobIds,
    };
  });
}

export async function updateJobAssetReview(
  jobId: string,
  fileId: string,
  updates: {
    classification?: DocumentClassification;
    validationStatus?: AssetValidationStatus;
    validationNote?: string;
    validationReasonCode?: AssetValidationReasonCode;
    proofOrigin?: DocumentAsset["proofOrigin"];
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = normalizeJobRecord(database.jobs[index]);
    const asset = (current.assets ?? []).find((candidate) => candidate.id === fileId);

    if (!asset) {
      return false;
    }

    const nextClassification = updates.classification ?? asset.classification;
    const nextExtractedFields = mergeReviewedSuggestions(
      asset.extractedFields,
      inferSuggestions(nextClassification, asset.filename, asset.extractedText),
    );
    const nextExtractionStatus =
      nextExtractedFields.length === 0
        ? ("queued" as const)
        : nextExtractedFields.every(
              (suggestion) =>
                suggestion.disposition === "accepted" ||
                suggestion.disposition === "rejected" ||
                suggestion.disposition === "ignored" ||
                suggestion.accepted,
            )
          ? ("parsed" as const)
          : ("needs_review" as const);
    const now = new Date().toISOString();
    const nextValidationStatus = normalizeAssetValidationStatus(
      updates.validationStatus ?? asset.validationStatus,
    );
    const nextValidationNote =
      updates.validationNote !== undefined
        ? updates.validationNote.trim() || undefined
        : asset.validationNote;
    const nextValidationReasonCode =
      nextValidationStatus === "real_rejected"
        ? updates.validationReasonCode ?? asset.validationReasonCode
        : undefined;
    const nextProofOrigin = updates.proofOrigin ?? asset.proofOrigin;
    if (nextValidationStatus === "real_rejected" && !nextValidationReasonCode) {
      throw new Error("A rejection reason code is required before marking a live document rejected.");
    }
    const nextAssets = await validateAssetCollection(
      (current.assets ?? []).map((candidate) =>
        candidate.id === fileId
          ? {
              ...candidate,
              classification: nextClassification,
              extractionStatus: nextExtractionStatus,
              extractedFields: nextExtractedFields,
              validationStatus: nextValidationStatus,
              validationNote: nextValidationNote,
              validationReasonCode: nextValidationReasonCode,
              proofOrigin: nextProofOrigin,
            }
          : candidate,
      ),
    );
    const updated = normalizeJobRecord({
      ...current,
      assets: nextAssets,
      shareLinks: asset.shareLinkId
        ? (current.shareLinks ?? []).map((link) =>
            link.id === asset.shareLinkId
              ? {
                  ...link,
                  nextTouchAt:
                    nextValidationStatus === "real_accepted"
                      ? addHours(now, 24)
                      : inferDefaultNextTouch(evaluatePacketDraft(current.draft).status, now),
                }
              : link,
          )
        : current.shareLinks,
      timeline: [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-asset-reclassify-${now}`,
          at: now,
          actor: current.ownership?.assignedTo ?? "System",
          kind: "review",
          label:
            updates.classification && updates.classification !== asset.classification
              ? `Reclassified ${asset.filename} as ${nextClassification.replaceAll("_", " ")}.`
              : nextValidationStatus !== asset.validationStatus
                ? nextValidationStatus === "real_rejected"
                  ? `Rejected ${asset.filename} for live proof (${nextValidationReasonCode?.replaceAll("_", " ") || "reason not set"}).`
                  : `Marked ${asset.filename} as ${nextValidationStatus?.replaceAll("_", " ")}.`
                : `Updated review state for ${asset.filename}.`,
        },
      ],
      updatedAt: now,
    });

    database.jobs[index] = updated;
    await writeDatabase(database);
    return evaluateJobRecord(updated);
  });
}

export async function runJobAssetAiExtraction(jobId: string, assetId: string) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = normalizeJobRecord(database.jobs[index]);
    const asset = (current.assets ?? []).find((candidate) => candidate.id === assetId);

    if (!asset) {
      return false;
    }

    const now = new Date().toISOString();
    await assertPacketHandlingForJob(current, {
      declaredUnredacted: false,
      contextLabel: "AI extraction on this uploaded packet file",
    });

    try {
      const extraction = await runAiExtractionForAsset(current, asset);
      const updated = normalizeJobRecord({
      ...current,
      assets: (current.assets ?? []).map((candidate) =>
        candidate.id === assetId
          ? {
              ...candidate,
              extractionStatus:
                extraction.suggestions.length > 0 ? ("needs_review" as const) : ("parsed" as const),
              extractedFields: mergeSuggestions(candidate.extractedFields, extraction.suggestions),
              aiSummary: extraction.summary,
              aiReviewedAt: now,
              aiReviewError: undefined,
              validationStatus:
                candidate.proofOrigin === "live_upload"
                  ? candidate.validationStatus
                  : "demo_only",
            }
          : candidate,
      ),
      timeline: [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-ai-review-${now}`,
          at: now,
          actor: current.ownership?.assignedTo ?? "System",
          kind: "review",
          label: `Ran targeted AI extraction on ${asset.filename}.`,
        },
      ],
      updatedAt: now,
    });

      database.jobs[index] = updated;
      await writeDatabase(database);
      return {
        asset: updated.assets?.find((candidate) => candidate.id === assetId) ?? null,
        job: evaluateJobRecord(updated),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI extraction failed.";
      const updated = normalizeJobRecord({
      ...current,
      assets: (current.assets ?? []).map((candidate) =>
        candidate.id === assetId
          ? {
              ...candidate,
              extractionStatus: "failed" as const,
              aiReviewError: message,
              aiReviewedAt: now,
            }
          : candidate,
      ),
      timeline: [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-ai-review-failed-${now}`,
          at: now,
          actor: current.ownership?.assignedTo ?? "System",
          kind: "review",
          label: `AI extraction failed for ${asset.filename}: ${message}`,
        },
      ],
      updatedAt: now,
    });

      database.jobs[index] = updated;
      await writeDatabase(database);
      throw error;
    }
  });
}

export async function createJobUploadRequest(
  jobId: string,
  input: {
    templateId?: string;
    contact: string;
    recipientEndpoint?: string;
    requestedItem: string;
    label: string;
    nextTouchAt: string;
    sendState?: NonNullable<CommunicationLogEntry["sendState"]>;
    origin?: string | null;
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = normalizeJobRecord(database.jobs[index]);
    const evaluated = evaluateJobRecord(current);
    const now = new Date().toISOString();
    const template =
      (input.templateId ? getTemplateById(input.templateId) : null) ??
      getRecommendedTemplateForJob(evaluated);
    const rendered = renderTemplateForJob(template, evaluated);
    const requestedSendState = input.sendState ?? "ready";
    const deliveryReady = Boolean(input.recipientEndpoint?.trim());
    const actualSendState =
      !deliveryReady && requestedSendState === "ready"
        ? ("draft" as const)
        : requestedSendState;
    const provisionalCommunication = createCommunicationEntry(current, now, {
      channel: rendered.channel,
      direction: "outbound",
      contact: input.contact,
      recipientEndpoint: input.recipientEndpoint?.trim() || undefined,
      summary: `Requested ${input.requestedItem} through secure upload link.`,
      outcome: "waiting",
      actor: current.ownership?.assignedTo ?? "Office queue",
      templateId: rendered.id,
      subject: rendered.subject,
      body: rendered.body,
      sendState: actualSendState,
    });
  const link = createShareLinkRecord(current, now, {
    mode: "upload",
    label: input.label,
    requestedItem: input.requestedItem,
    communicationId: provisionalCommunication.id,
    nextTouchAt: input.nextTouchAt,
  });
    const uploadUrl = buildShareUrl(link.token, input.origin);
    const communicationEntry: CommunicationLogEntry = {
    ...provisionalCommunication,
    body: `${rendered.body}\n\nUpload here: ${uploadUrl}`,
  };
    const nextTimeline = [...(current.timeline ?? [])];
    appendCommunicationTimeline(current, nextTimeline, communicationEntry);
    nextTimeline.push({
    id: `${current.id}-share-${now}`,
    at: now,
    actor: communicationEntry.actor,
    kind: "doc_chase",
    label: `Created upload request for ${input.requestedItem}.`,
  });

    const updated = normalizeJobRecord({
    ...current,
    communications: [...(current.communications ?? []), communicationEntry],
    shareLinks: [...(current.shareLinks ?? []), link],
    ownership: {
      ...(current.ownership ?? {
        assignedTo: "Office queue",
        team: "office",
        nextTouchAt: input.nextTouchAt,
        lastTouchedAt: now,
      }),
      nextTouchAt: input.nextTouchAt,
      lastTouchedAt: now,
    },
    timeline: nextTimeline,
    updatedAt: now,
  });

    database.jobs[index] = updated;
    await writeDatabase(database);

    return {
      link,
      communication: communicationEntry,
      uploadUrl,
      job: evaluateJobRecord(updated),
    };
  });
}

export async function exportJobPacket(jobId: string) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = normalizeJobRecord(database.jobs[index]);
    const evaluated = evaluateJobRecord(current);
    const now = new Date().toISOString();
    const exportId = `export-${createToken(5)}`;
    const bundleDir = path.join(jobExportDir(jobId), exportId);
    const assetsDir = path.join(bundleDir, "assets");
    const summaryPath = path.join(bundleDir, `${jobId}-${exportId}-summary.pdf`);
    const snapshotPath = path.join(bundleDir, "snapshot.json");
    const manifestPath = path.join(bundleDir, "manifest.json");

    await fs.mkdir(bundleDir, { recursive: true });
    await cloneFilesForExport(current.assets ?? [], assetsDir);

  const payload = {
    exportedAt: now,
    job: {
      id: current.id,
      contractor: current.contractor,
      customer: current.customer,
      city: current.city,
      packetTarget: current.packetTarget,
      equipment: current.equipment,
      dueWindow: current.dueWindow,
      status: evaluated.status,
      readinessScore: evaluated.readinessScore,
      blocker: evaluated.blocker,
      draft: current.draft,
      missingItems: evaluated.missingItems,
      notes: current.notes,
      checklist: current.packetChecklist,
      communications: current.communications,
    },
  };

    await writeJsonFileAtomic(snapshotPath, `${JSON.stringify(payload, null, 2)}\n`);
    await writeJsonFileAtomic(
      manifestPath,
      `${JSON.stringify(
        {
          exportId,
          summaryPath,
          assets: (current.assets ?? []).map((asset) => ({
            id: asset.id,
            filename: asset.filename,
            classification: asset.classification,
          })),
        },
        null,
        2,
      )}\n`,
    );
    await generatePacketSummaryPdf(summaryPath, snapshotPath);

    const artifact: ExportArtifact = {
    id: exportId,
    createdAt: now,
    format: "pdf_bundle",
    summaryPath,
    bundlePath: bundleDir,
    lockedAt: now,
  };

    const updated = normalizeJobRecord({
    ...current,
    packetState: "exported",
    exportArtifacts: [...(current.exportArtifacts ?? []), artifact],
    timeline: [
      ...(current.timeline ?? []),
      {
        id: `${current.id}-export-${now}`,
        at: now,
        actor: current.ownership?.assignedTo ?? "System",
        kind: "review",
        label: `Exported packet bundle ${exportId}.`,
      },
    ],
    updatedAt: now,
  });

    database.jobs[index] = updated;
    await writeDatabase(database);
    return {
      artifact,
      job: evaluateJobRecord(updated),
    };
  });
}

export async function findJobByShareToken(token: string) {
  const jobs = await listJobRecords();

  for (const job of jobs) {
    const link = job.shareLinks?.find((candidate) => candidate.token === token && candidate.active);
    if (link) {
      return {
        record: job,
        job: evaluateJobRecord(job),
        link,
      };
    }
  }

  return null;
}

export async function markShareLinkUsed(token: string, usedAt = new Date().toISOString()) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    let anyChanged = false;

    const jobs = database.jobs.map((job) => {
      const normalized = normalizeJobRecord(job);
      let matchedLink:
        | {
            label: string;
            requestedItem?: string;
          }
        | undefined;
      const shareLinks = normalized.shareLinks?.map((link) => {
        if (link.token !== token || !link.active) {
          return link;
        }

        anyChanged = true;
        matchedLink = {
          label: link.label,
          requestedItem: link.requestedItem,
        };

        return {
          ...link,
          lastUsedAt: usedAt,
          nextTouchAt: addHours(usedAt, 1),
        };
      });

      if (!matchedLink) {
        return normalized;
      }

      const requestedItemLabel = matchedLink.requestedItem ?? matchedLink.label;
      const ownership = normalized.ownership
        ? {
            ...normalized.ownership,
            nextTouchAt: addHours(usedAt, 1),
            lastTouchedAt: usedAt,
          }
        : {
            assignedTo: "System",
            team: "office" as const,
            nextTouchAt: addHours(usedAt, 1),
            lastTouchedAt: usedAt,
          };

      return normalizeJobRecord({
        ...normalized,
        shareLinks,
        ownership,
        timeline: [
          ...(normalized.timeline ?? []),
          {
            id: `${normalized.id}-shared-upload-${usedAt}`,
            at: usedAt,
            actor: "Shared upload link",
            kind: "review",
            label: `Received shared upload for ${requestedItemLabel}.`,
          },
        ],
        updatedAt: usedAt,
      });
    });

    if (anyChanged) {
      await writeDatabase({ jobs });
    }
  });
}

export async function listUploadRequests(targetId?: string) {
  const jobs = await listEvaluatedJobs();

  return jobs
    .filter((job) => !targetId || job.targetId === targetId)
    .flatMap((job) =>
    job.shareLinks
      .filter((link) => link.mode === "upload")
      .map((link) => {
        const communication = job.communications.find(
          (entry) => entry.id === link.communicationId,
        );

        return {
          jobId: job.id,
          targetId: job.targetId,
          targetName: job.targetName,
          customer: job.customer,
          contractor: job.contractor,
          requestedItem: link.requestedItem ?? "Requested upload",
          label: link.label,
          createdAt: link.createdAt,
          lastUsedAt: link.lastUsedAt ?? null,
          uploadUrl: `/share/${link.token}`,
          sendState: communication?.sendState ?? null,
          contact: communication?.contact ?? "Unknown contact",
          recipientEndpoint: communication?.recipientEndpoint ?? null,
          nextTouchAt: link.nextTouchAt ?? job.ownership.nextTouchAt,
          slaState: job.slaState,
          docsOnHand: job.docsOnHand,
          linkedAssets: getLinkedAssetsForShareLink(job.assets, link.id).map((asset) => ({
            id: asset.id,
            filename: asset.filename,
            classification: asset.classification,
            extractionStatus: asset.extractionStatus,
            validationStatus: asset.validationStatus ?? "pending_real_validation",
            uploadedAt: asset.uploadedAt,
            aiReviewedAt: asset.aiReviewedAt,
          })),
          requestProgress: getUploadRequestProgress(
            link.requestedItem,
            getLinkedAssetsForShareLink(job.assets, link.id).map((asset) => ({
              classification: asset.classification,
              validationStatus: asset.validationStatus ?? "pending_real_validation",
            })),
          ),
        };
      }),
    );
}

export async function syncRecipientsToJob(
  jobId: string,
  input: {
    sourceLabel: string;
    recipients: Array<Omit<RecipientProfile, "id">>;
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.jobs.findIndex((job) => job.id === jobId);

    if (index === -1) {
      return null;
    }

    const current = normalizeJobRecord(database.jobs[index]);
    const now = new Date().toISOString();
    const existing = current.recipientProfiles ?? [];
    const nextProfiles = [...existing];

    for (const recipient of input.recipients) {
      const existingIndex = nextProfiles.findIndex(
        (profile) =>
          profile.name.toLowerCase() === recipient.name.toLowerCase() &&
          profile.role.toLowerCase() === recipient.role.toLowerCase(),
      );

      if (existingIndex === -1) {
        nextProfiles.push({
          id: `${current.id}-recipient-${createToken(4)}`,
          ...recipient,
        });
        continue;
      }

      nextProfiles[existingIndex] = {
        ...nextProfiles[existingIndex],
        ...recipient,
      };
    }

    const updated = normalizeJobRecord({
      ...current,
      recipientProfiles: nextProfiles,
      timeline: [
        ...(current.timeline ?? []),
        {
          id: `${current.id}-recipient-sync-${now}`,
          at: now,
          actor: current.ownership?.assignedTo ?? "System",
          kind: "review",
          label: `Synced ${input.recipients.length} recipient profile(s) from ${input.sourceLabel}.`,
        },
      ],
      updatedAt: now,
    });

    database.jobs[index] = updated;
    await writeDatabase(database);
    return evaluateJobRecord(updated);
  });
}

export async function syncJobTargetLinks(
  targetId: string,
  targetName: string,
  jobIds: string[],
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const now = new Date().toISOString();
    const requestedJobIds = new Set(jobIds);
    let changedCount = 0;

    const jobs = database.jobs.map((job) => {
      const current = normalizeJobRecord(job);
      const shouldLink = requestedJobIds.has(current.id);
      const isLinked = current.targetId === targetId;

      if (!shouldLink && !isLinked) {
        return current;
      }

      if (shouldLink && isLinked && current.targetName === targetName) {
        return current;
      }

      changedCount += 1;

      const label = shouldLink
        ? `Linked job to target account ${targetName}.`
        : `Removed job from target account ${targetName}.`;

      return normalizeJobRecord({
        ...current,
        targetId: shouldLink ? targetId : undefined,
        targetName: shouldLink ? targetName : undefined,
        timeline: [
          ...(current.timeline ?? []),
          {
            id: `${current.id}-target-link-${now}-${shouldLink ? "linked" : "cleared"}`,
            at: now,
            actor: current.ownership?.assignedTo ?? "System",
            kind: "review",
            label,
          },
        ],
        updatedAt: now,
      });
    });

    if (changedCount > 0) {
      await writeDatabase({ jobs });
    }

    return {
      changedCount,
      jobs: jobs.filter((job) => job.targetId === targetId).map((job) => evaluateJobRecord(job)),
    };
  });
}
