import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { ContactRouteQuality } from "@/lib/contact-quality";
import { readJsonFileWithRetry, writeJsonFileAtomic } from "@/lib/json-file";
import { getOutboundSettings } from "@/lib/outbound-store";
import { rebateStoreRuntimeDir, runtimeRoot } from "@/lib/runtime-paths";

export type AutomationReplyCategory =
  | "packet_examples"
  | "checklist_request"
  | "interested"
  | "wrong_contact"
  | "not_interested"
  | "needs_review";

export type AutomationEventType =
  | "reply_autopilot"
  | "packet_intake"
  | "review_copilot"
  | "followup_autopilot"
  | "digest"
  | "watchdog_alert"
  | "agent_audit";

export type AutomationEventStatus =
  | "queued"
  | "executed"
  | "blocked"
  | "approval_required"
  | "failed"
  | "skipped";

export type AutomationApprovalState =
  | "not_required"
  | "pending"
  | "approved"
  | "rejected";

export type AutomationCapabilityKey =
  | "replyAutopilot"
  | "packetIntakeAutopilot"
  | "reviewCopilot"
  | "followupAutopilot"
  | "digestAutopilot"
  | "watchdogAlerts";

export type AutomationCapabilities = Record<AutomationCapabilityKey, boolean>;

export type AutopilotDecision = {
  category: AutomationReplyCategory;
  confidence: number;
  recommendedAction: string;
  requiresApproval: boolean;
  reasoningSummary: string;
  proposedAction:
    | "queue_checklist_reply"
    | "log_packet_examples"
    | "mark_interested"
    | "log_wrong_contact"
    | "mark_no_fit"
    | "review_manually";
};

export type PacketIntakeSummary = {
  jobId: string;
  targetId?: string;
  gmailMessageId?: string;
  createdAt: string;
  importOutcome:
    | "imported"
    | "duplicate_only"
    | "no_attachments"
    | "failed_match"
    | "failed_import"
    | "approval_required";
  attachmentCount: number;
  importedFiles: Array<{
    assetId?: string;
    filename: string;
    classification?: string;
    validationStatus?: string;
  }>;
  likelyPacketRoles: Array<{
    filename: string;
    role: "approved_example" | "corrected_example" | "supporting_doc" | "unknown";
    rationale: string;
  }>;
  suspectedApprovedExample?: string;
  suspectedCorrectedExample?: string;
  blockingQuestions: string[];
};

export type ReviewCopilotSummary = {
  jobId: string;
  targetId?: string;
  generatedAt: string;
  inputSummary: string;
  summary: string;
  packetAssessments: Array<{
    label: string;
    findings: string[];
    nextOfficeAction: string;
  }>;
  recommendedNextActions: string[];
  confidence: number;
  unresolvedQuestions: string[];
  reminder: string;
  packetIntake?: PacketIntakeSummary;
  documentProfiles: Array<{
    filename: string;
    inferredType:
      | "invoice"
      | "equipment_proof"
      | "rebate_form"
      | "homeowner_proof"
      | "correction_notice"
      | "unknown";
    packetRole: "approved_example" | "corrected_example" | "supporting_doc" | "unknown";
    confidence: number;
    cues: string[];
  }>;
  presenceMatrix: Array<{
    documentType: string;
    approvedExample: "present" | "missing" | "unknown";
    correctedExample: "present" | "missing" | "unknown";
    notes: string;
  }>;
  likelyBlockerCategories: string[];
};

export type AutomationAlert = {
  id: string;
  key: string;
  severity: "info" | "warning" | "critical";
  message: string;
  detail?: string;
  detailHref?: string;
};

export type FounderDigest = {
  id: string;
  date: string;
  generatedAt: string;
  repliesReceived: number;
  packetExamplesImported: number;
  followupsPreparedToday: number;
  followupsSuppressedToday: number;
  jobsAwaitingProofDecision: number;
  scheduledSendsDueToday: number;
  sendsCompletedToday: number;
  sendsFailedToday: number;
  approvalQueueCount: number;
  urgentAlerts: AutomationAlert[];
  approvalsNeeded: string[];
  staleApprovals: Array<{
    eventId: string;
    type: AutomationEventType;
    ageHours: number;
    summary: string;
    detailHref?: string;
  }>;
  suppressedFollowups: Array<{
    targetId?: string;
    targetName: string;
    reason: string;
    detailHref: string;
  }>;
  jobsNeedingAttention: Array<{
    jobId: string;
    customer: string;
    reason: string;
    detailHref: string;
    assignedTo?: string;
    nextTouchAt?: string;
  }>;
  latestAgentAudit?: {
    generatedAt: string;
    summary: string;
    reportPath: string;
  };
  deliveredAt?: string;
  deliveryStatus?: "pending" | "delivered" | "failed" | "suppressed";
  deliveryError?: string;
  learningRecommendations?: string[];
};

export type WatchdogStatus = {
  checkedAt: string;
  healthy: boolean;
  alerts: AutomationAlert[];
};

export type AutomationEvent = {
  id: string;
  type: AutomationEventType;
  targetId?: string;
  jobId?: string;
  gmailMessageId?: string;
  communicationId?: string;
  scheduleBatchId?: string;
  source: string;
  status: AutomationEventStatus;
  createdAt: string;
  executedAt?: string;
  requiresApproval: boolean;
  approvalState: AutomationApprovalState;
  inputSummary: string;
  resultSummary: string;
  detailHref?: string;
  error?: string;
  draftPreview?: {
    subject?: string;
    body: string;
  };
  attachmentSummaries?: Array<{
    filename: string;
    mimeType?: string;
    size?: number;
  }>;
  packetIntake?: PacketIntakeSummary;
  operatorHints?: string[];
  decisionConfidence?: number;
  recommendedStage?: string;
  pilotLikelihood?: "low" | "medium" | "high";
  targetRouteQuality?: ContactRouteQuality;
  templateId?: string;
  approvalNote?: string;
  approvalUpdatedAt?: string;
};

function normalizeEmailAddress(value?: string | null) {
  return value?.trim().toLowerCase() ?? "";
}

function extractAutomationEventEmail(event: AutomationEvent) {
  const match = event.inputSummary.match(/from\s+([^\s]+@[^\s]+)$/i);
  return normalizeEmailAddress(match?.[1]);
}

function looksSystemGeneratedEmail(email: string) {
  if (!email) {
    return false;
  }

  const [localPart] = email.split("@");
  return (
    localPart.includes("noreply") ||
    localPart.includes("no-reply") ||
    localPart.includes("donotreply") ||
    localPart.includes("do-not-reply") ||
    localPart.includes("mailer-daemon") ||
    localPart.includes("postmaster")
  );
}

export function isNonActionablePendingApprovalEvent(
  event: AutomationEvent,
  options?: {
    senderEmail?: string;
    replyTo?: string;
  },
) {
  if (
    event.type !== "reply_autopilot" ||
    !event.requiresApproval ||
    event.approvalState !== "pending" ||
    event.targetId
  ) {
    return false;
  }

  if (!event.resultSummary.toLowerCase().includes("needs a target match")) {
    return false;
  }

  const sender = extractAutomationEventEmail(event);

  if (!sender) {
    return false;
  }

  const configuredSender = normalizeEmailAddress(options?.senderEmail);
  const configuredReplyTo = normalizeEmailAddress(options?.replyTo);

  if (sender === configuredSender || sender === configuredReplyTo) {
    return true;
  }

  return looksSystemGeneratedEmail(sender);
}

export type LearningSnapshot = {
  id: string;
  generatedAt: string;
  windowLabel: string;
  funnel: {
    sent: number;
    replied: number;
    interested: number;
    packetExamplesReceived: number;
    wrongContact: number;
    notFit: number;
    pilotClosed: number;
  };
  breakdowns: {
    routeQuality: Record<string, { sent: number; replies: number }>;
    replyCategory: Record<string, number>;
    sendWindow: Record<string, { sent: number; replies: number }>;
    template: Record<string, { sent: number; replies: number }>;
  };
  recommendations: string[];
};

export type AutomationState = {
  enabled: boolean;
  pauseReason: string;
  capabilities: AutomationCapabilities;
  followupPolicy: {
    maxAutomaticFollowups: number;
    autoSendFirstFollowup: boolean;
    delayHours: number;
  };
  digestPolicy: {
    hourLocal: number;
    urgentAlertsEmail: boolean;
  };
  thresholds: {
    replyAutopilotMaxMessages: number;
    targetMatchApprovalThreshold: number;
    checklistAutoSendMinConfidence: number;
    watchdogHeartbeatStaleMinutes: number;
    approvalQueueStaleHours: number;
    liveUploadDecisionSlaHours: number;
  };
  createdAt: string;
  updatedAt: string;
};

type AutomationStateUpdates = Partial<
  Omit<AutomationState, "createdAt" | "updatedAt" | "capabilities" | "followupPolicy" | "digestPolicy" | "thresholds">
> & {
  capabilities?: Partial<AutomationCapabilities>;
  followupPolicy?: Partial<AutomationState["followupPolicy"]>;
  digestPolicy?: Partial<AutomationState["digestPolicy"]>;
  thresholds?: Partial<AutomationState["thresholds"]>;
};

type AutomationEventsDatabase = {
  events: AutomationEvent[];
};

type FounderDigestDatabase = {
  digests: FounderDigest[];
};

type ReviewCopilotDatabase = {
  summaries: ReviewCopilotSummary[];
};

type LearningSnapshotDatabase = {
  snapshots: LearningSnapshot[];
};

const runtimeDir = rebateStoreRuntimeDir;
const automationStatePath = path.join(runtimeDir, "automation-state.json");
const automationEventsPath = path.join(runtimeDir, "automation-events.json");
const automationDigestsPath = path.join(runtimeDir, "automation-digests.json");
const watchdogStatusPath = path.join(runtimeDir, "watchdog-status.json");
const reviewCopilotPath = path.join(runtimeDir, "review-copilot.json");
const learningSnapshotsPath = path.join(runtimeDir, "automation-learning.json");
const agentBatchesDir = path.join(runtimeRoot, "agents", "batches");

function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function defaultCapabilities(): AutomationCapabilities {
  return {
    replyAutopilot: true,
    packetIntakeAutopilot: true,
    reviewCopilot: true,
    followupAutopilot: true,
    digestAutopilot: true,
    watchdogAlerts: true,
  };
}

function defaultAutomationState(): AutomationState {
  const now = new Date().toISOString();
  return {
    enabled: true,
    pauseReason: "",
    capabilities: defaultCapabilities(),
    followupPolicy: {
      maxAutomaticFollowups: 1,
      autoSendFirstFollowup: false,
      delayHours: 72,
    },
    digestPolicy: {
      hourLocal: 16,
      urgentAlertsEmail: false,
    },
    thresholds: {
      replyAutopilotMaxMessages: 25,
      targetMatchApprovalThreshold: 0.78,
      checklistAutoSendMinConfidence: 0.92,
      watchdogHeartbeatStaleMinutes: 10,
      approvalQueueStaleHours: 24,
      liveUploadDecisionSlaHours: 24,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function defaultEventsDatabase(): AutomationEventsDatabase {
  return { events: [] };
}

function defaultDigestsDatabase(): FounderDigestDatabase {
  return { digests: [] };
}

function normalizeFounderDigest(digest: FounderDigest): FounderDigest {
  return {
    ...digest,
    followupsPreparedToday: digest.followupsPreparedToday ?? 0,
    followupsSuppressedToday: digest.followupsSuppressedToday ?? 0,
    urgentAlerts: digest.urgentAlerts ?? [],
    approvalsNeeded: digest.approvalsNeeded ?? [],
    staleApprovals: digest.staleApprovals ?? [],
    suppressedFollowups: digest.suppressedFollowups ?? [],
    jobsNeedingAttention: digest.jobsNeedingAttention ?? [],
    deliveryStatus: digest.deliveryStatus ?? "pending",
    learningRecommendations: digest.learningRecommendations ?? [],
  };
}

function defaultReviewCopilotDatabase(): ReviewCopilotDatabase {
  return { summaries: [] };
}

function defaultLearningSnapshotDatabase(): LearningSnapshotDatabase {
  return { snapshots: [] };
}

function normalizeReviewCopilotSummary(summary: ReviewCopilotSummary): ReviewCopilotSummary {
  return {
    ...summary,
    documentProfiles: summary.documentProfiles ?? [],
    presenceMatrix: summary.presenceMatrix ?? [],
    likelyBlockerCategories: summary.likelyBlockerCategories ?? [],
  };
}

async function ensureRuntimeFile(filePath: string, contents: string) {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(filePath);
  } catch {
    await writeJsonFileAtomic(filePath, contents);
  }
}

async function withWriteLock<T>(
  chainRef: { current: Promise<void> },
  task: () => Promise<T>,
): Promise<T> {
  const next = chainRef.current.then(task, task);
  chainRef.current = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

const stateChainRef = { current: Promise.resolve() };
const eventsChainRef = { current: Promise.resolve() };
const digestsChainRef = { current: Promise.resolve() };
const reviewCopilotChainRef = { current: Promise.resolve() };
const learningSnapshotsChainRef = { current: Promise.resolve() };

async function readStateFile() {
  await ensureRuntimeFile(
    automationStatePath,
    `${JSON.stringify(defaultAutomationState(), null, 2)}\n`,
  );
  return readJsonFileWithRetry<AutomationState>(automationStatePath);
}

async function writeStateFile(next: AutomationState) {
  await ensureRuntimeFile(
    automationStatePath,
    `${JSON.stringify(defaultAutomationState(), null, 2)}\n`,
  );
  await writeJsonFileAtomic(automationStatePath, `${JSON.stringify(next, null, 2)}\n`);
}

async function readEventsFile() {
  await ensureRuntimeFile(
    automationEventsPath,
    `${JSON.stringify(defaultEventsDatabase(), null, 2)}\n`,
  );
  return readJsonFileWithRetry<AutomationEventsDatabase>(automationEventsPath);
}

async function writeEventsFile(next: AutomationEventsDatabase) {
  await ensureRuntimeFile(
    automationEventsPath,
    `${JSON.stringify(defaultEventsDatabase(), null, 2)}\n`,
  );
  await writeJsonFileAtomic(automationEventsPath, `${JSON.stringify(next, null, 2)}\n`);
}

async function readDigestsFile() {
  await ensureRuntimeFile(
    automationDigestsPath,
    `${JSON.stringify(defaultDigestsDatabase(), null, 2)}\n`,
  );
  return readJsonFileWithRetry<FounderDigestDatabase>(automationDigestsPath);
}

async function writeDigestsFile(next: FounderDigestDatabase) {
  await ensureRuntimeFile(
    automationDigestsPath,
    `${JSON.stringify(defaultDigestsDatabase(), null, 2)}\n`,
  );
  await writeJsonFileAtomic(automationDigestsPath, `${JSON.stringify(next, null, 2)}\n`);
}

async function readReviewCopilotFile() {
  await ensureRuntimeFile(
    reviewCopilotPath,
    `${JSON.stringify(defaultReviewCopilotDatabase(), null, 2)}\n`,
  );
  return readJsonFileWithRetry<ReviewCopilotDatabase>(reviewCopilotPath);
}

async function writeReviewCopilotFile(next: ReviewCopilotDatabase) {
  await ensureRuntimeFile(
    reviewCopilotPath,
    `${JSON.stringify(defaultReviewCopilotDatabase(), null, 2)}\n`,
  );
  await writeJsonFileAtomic(reviewCopilotPath, `${JSON.stringify(next, null, 2)}\n`);
}

async function readLearningSnapshotFile() {
  await ensureRuntimeFile(
    learningSnapshotsPath,
    `${JSON.stringify(defaultLearningSnapshotDatabase(), null, 2)}\n`,
  );
  return readJsonFileWithRetry<LearningSnapshotDatabase>(learningSnapshotsPath);
}

export async function getAutomationState(): Promise<AutomationState> {
  const state = await readStateFile();
  return {
    ...defaultAutomationState(),
    ...state,
    capabilities: {
      ...defaultCapabilities(),
      ...(state.capabilities ?? {}),
    },
    followupPolicy: {
      ...defaultAutomationState().followupPolicy,
      ...(state.followupPolicy ?? {}),
    },
    digestPolicy: {
      ...defaultAutomationState().digestPolicy,
      ...(state.digestPolicy ?? {}),
    },
    thresholds: {
      ...defaultAutomationState().thresholds,
      ...(state.thresholds ?? {}),
    },
  };
}

export async function updateAutomationState(
  updates: AutomationStateUpdates,
) {
  return withWriteLock(stateChainRef, async () => {
    const current = await getAutomationState();
    const next: AutomationState = {
      ...current,
      ...updates,
      capabilities: {
        ...current.capabilities,
        ...(updates.capabilities ?? {}),
      },
      followupPolicy: {
        ...current.followupPolicy,
        ...(updates.followupPolicy ?? {}),
      },
      digestPolicy: {
        ...current.digestPolicy,
        ...(updates.digestPolicy ?? {}),
      },
      thresholds: {
        ...current.thresholds,
        ...(updates.thresholds ?? {}),
      },
      updatedAt: new Date().toISOString(),
    };
    await writeStateFile(next);
    return next;
  });
}

export async function listAutomationEvents() {
  const database = await readEventsFile();
  return [...database.events].sort(
    (left, right) =>
      new Date(right.executedAt ?? right.createdAt).getTime() -
      new Date(left.executedAt ?? left.createdAt).getTime(),
  );
}

export async function appendAutomationEvent(
  input: Omit<AutomationEvent, "id" | "createdAt"> & { id?: string; createdAt?: string },
) {
  return withWriteLock(eventsChainRef, async () => {
    const database = await readEventsFile();
    const nextEvent: AutomationEvent = {
      id: input.id ?? createId("autoevent"),
      createdAt: input.createdAt ?? new Date().toISOString(),
      ...input,
    };
    database.events.push(nextEvent);
    await writeEventsFile(database);
    return nextEvent;
  });
}

export async function updateAutomationEvent(
  eventId: string,
  updates: Partial<Omit<AutomationEvent, "id" | "createdAt">>,
) {
  return withWriteLock(eventsChainRef, async () => {
    const database = await readEventsFile();
    const index = database.events.findIndex((event) => event.id === eventId);

    if (index === -1) {
      return null;
    }

    const next: AutomationEvent = {
      ...database.events[index],
      ...updates,
    };
    database.events[index] = next;
    await writeEventsFile(database);
    return next;
  });
}

export async function findLatestAutomationEvent(
  predicate: (event: AutomationEvent) => boolean,
) {
  const events = await listAutomationEvents();
  return events.find(predicate) ?? null;
}

export async function listApprovalRequiredAutomationEvents() {
  const [events, settings] = await Promise.all([listAutomationEvents(), getOutboundSettings()]);
  return events.filter(
    (event) =>
      event.requiresApproval &&
      event.approvalState === "pending" &&
      !isNonActionablePendingApprovalEvent(event, {
        senderEmail: settings.senderEmail,
        replyTo: settings.replyTo,
      }),
  );
}

export async function getLatestFounderDigest() {
  const database = await readDigestsFile();
  return (
    [...database.digests].map(normalizeFounderDigest).sort(
      (left, right) => new Date(right.generatedAt).getTime() - new Date(left.generatedAt).getTime(),
    )[0] ?? null
  );
}

export async function listFounderDigests() {
  const database = await readDigestsFile();
  return [...database.digests].map(normalizeFounderDigest).sort(
    (left, right) => new Date(right.generatedAt).getTime() - new Date(left.generatedAt).getTime(),
  );
}

export async function getLatestAgentAuditSummary() {
  let entries;

  try {
    entries = await fs.readdir(agentBatchesDir, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }

  const batchNames = entries
    .filter((entry) => entry.isDirectory() && entry.name.includes("automation-audit"))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  for (const batchName of batchNames) {
    const summaryPath = path.join(agentBatchesDir, batchName, "summary.md");

    try {
      const summary = await fs.readFile(summaryPath, "utf8");
      const createdAtLine = summary
        .split("\n")
        .find((line) => line.startsWith("- Created at: "));
      const generatedAt = createdAtLine?.match(/`([^`]+)`/)?.[1] ?? new Date().toISOString();

      return {
        generatedAt,
        summary: summary.trim(),
        reportPath: path.join("runtime", "agents", "batches", batchName, "summary.md"),
      };
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        continue;
      }

      throw error;
    }
  }

  return null;
}

export async function saveFounderDigest(
  input: Omit<FounderDigest, "id" | "generatedAt"> & { id?: string; generatedAt?: string },
) {
  return withWriteLock(digestsChainRef, async () => {
    const database = await readDigestsFile();
    const nextDigest: FounderDigest = {
      id: input.id ?? createId("digest"),
      generatedAt: input.generatedAt ?? new Date().toISOString(),
      ...input,
    };
    const index = database.digests.findIndex((digest) => digest.date === nextDigest.date);

    if (index === -1) {
      database.digests.push(nextDigest);
    } else {
      database.digests[index] = nextDigest;
    }

    await writeDigestsFile(database);
    return normalizeFounderDigest(nextDigest);
  });
}

export async function getWatchdogStatus(): Promise<WatchdogStatus | null> {
  await fs.mkdir(runtimeDir, { recursive: true });
  return fs
    .readFile(watchdogStatusPath, "utf8")
    .then((contents) => JSON.parse(contents) as WatchdogStatus)
    .catch(() => null);
}

export async function writeWatchdogStatus(status: WatchdogStatus) {
  await fs.mkdir(runtimeDir, { recursive: true });
  await writeJsonFileAtomic(watchdogStatusPath, `${JSON.stringify(status, null, 2)}\n`);
  return status;
}

export async function listReviewCopilotSummaries() {
  const database = await readReviewCopilotFile();
  return [...database.summaries].map(normalizeReviewCopilotSummary).sort(
    (left, right) => new Date(right.generatedAt).getTime() - new Date(left.generatedAt).getTime(),
  );
}

export async function getReviewCopilotSummary(jobId: string) {
  const summaries = await listReviewCopilotSummaries();
  return summaries.find((summary) => summary.jobId === jobId) ?? null;
}

export async function saveReviewCopilotSummary(summary: ReviewCopilotSummary) {
  return withWriteLock(reviewCopilotChainRef, async () => {
    const database = await readReviewCopilotFile();
    const index = database.summaries.findIndex((entry) => entry.jobId === summary.jobId);

    if (index === -1) {
      database.summaries.push(summary);
    } else {
      database.summaries[index] = summary;
    }

    await writeReviewCopilotFile(database);
    return normalizeReviewCopilotSummary(summary);
  });
}

export async function getLatestLearningSnapshot() {
  const database = await readLearningSnapshotFile();
  return (
    [...database.snapshots].sort(
      (left, right) => new Date(right.generatedAt).getTime() - new Date(left.generatedAt).getTime(),
    )[0] ?? null
  );
}

export async function listLearningSnapshots() {
  const database = await readLearningSnapshotFile();
  return [...database.snapshots].sort(
    (left, right) => new Date(right.generatedAt).getTime() - new Date(left.generatedAt).getTime(),
  );
}

export async function saveLearningSnapshot(snapshot: LearningSnapshot) {
  return withWriteLock(learningSnapshotsChainRef, async () => {
    const database = await readLearningSnapshotFile();
    const index = database.snapshots.findIndex((entry) => entry.id === snapshot.id);

    if (index === -1) {
      database.snapshots.push(snapshot);
    } else {
      database.snapshots[index] = snapshot;
    }

    await writeJsonFileAtomic(
      learningSnapshotsPath,
      `${JSON.stringify(database, null, 2)}\n`,
    );
    return snapshot;
  });
}

export async function getAutomationHealthSummary() {
  const [state, approvalQueue, latestDigest, watchdogStatus, events, settings] = await Promise.all([
    getAutomationState(),
    listApprovalRequiredAutomationEvents(),
    getLatestFounderDigest(),
    getWatchdogStatus(),
    listAutomationEvents(),
    getOutboundSettings(),
  ]);

  const recentFailures = events.filter(
    (event) =>
      (event.status === "failed" || event.status === "blocked") &&
      !isNonActionablePendingApprovalEvent(event, {
        senderEmail: settings.senderEmail,
        replyTo: settings.replyTo,
      }),
  ).length;

  return {
    enabled: state.enabled,
    paused: !state.enabled || Boolean(state.pauseReason.trim()),
    pauseReason: state.pauseReason,
    approvalQueueCount: approvalQueue.length,
    latestDigestAt: latestDigest?.generatedAt ?? null,
    watchdogHealthy: watchdogStatus?.healthy ?? true,
    watchdogAlertCount: watchdogStatus?.alerts.length ?? 0,
    recentFailureCount: recentFailures,
    capabilities: state.capabilities,
  };
}
