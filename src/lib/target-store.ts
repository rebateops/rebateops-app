import type {
  CommunicationChannel,
  CommunicationLogEntry,
  RecipientProfile,
} from "./rebate-records";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

import { getDefaultProgramProfile } from "./program-profiles";
import { targetAccounts } from "./targets-data";
import { readJsonFileWithRetry } from "./json-file";
import { rebateStoreRuntimeDir } from "./runtime-paths";
import { TARGET_INTERNAL_OWNER_PLACEHOLDER } from "./target-ownership";
import { evaluateContactQuality, type ContactQualityAssessment } from "./contact-quality";

export type TargetStage =
  | "research"
  | "queued"
  | "contacted"
  | "interested"
  | "pilot"
  | "lost";

export type TargetActivity = {
  id: string;
  at: string;
  kind: "note" | "stage_change" | "sequence" | "lead" | "communication";
  body: string;
};

export type TargetCommunication = CommunicationLogEntry;

export type TargetContact = {
  id: string;
  name: string;
  role: string;
  email?: string;
  phone?: string;
  preferredChannel: CommunicationChannel;
  contactQuality?: ContactQualityAssessment;
};

export type OnboardingChecklistItem = {
  id: string;
  label: string;
  done: boolean;
};

export type LeadQualification = {
  utilityTerritory: string;
  teamSize: string;
  monthlyHeatPumpJobs: string;
  biggestBlocker: string;
};

export type PacketHandlingConsent = {
  redactedPacketExamplesApproved: boolean;
  authorizedSenderConfirmed: boolean;
  unredactedFilesApproved: boolean;
  dpaSigned: boolean;
  notes: string;
  lastUpdatedAt?: string;
  lastUpdatedBy?: string;
};

export type TargetRecord = {
  id: string;
  name: string;
  city: string;
  segment: "residential" | "mixed" | "electrification";
  heatPumpSignal: string;
  whyFit: string;
  source: string;
  stage: TargetStage;
  contacts: TargetContact[];
  activities: TargetActivity[];
  communications?: TargetCommunication[];
  internalOwner?: string;
  pilotNotes?: string;
  latestReplySummary?: string;
  latestReplyCategory?: "packet_examples" | "checklist_request" | "interested" | "wrong_contact" | "not_interested" | "needs_review";
  needsFounderReview?: boolean;
  pilotLikelihood?: "low" | "medium" | "high";
  recommendedNextStep?: string;
  lastMeaningfulInboundAt?: string;
  lastReplyContactRoute?: string;
  goLiveTargetAt?: string;
  leadQualification?: LeadQualification;
  packetHandlingConsent?: PacketHandlingConsent;
  programProfileId?: string;
  defaultUtilityTerritory?: string;
  defaultPacketTarget?: string;
  defaultOutboundSenderName?: string;
  defaultContactRoles?: string[];
  outreachSequence: {
    templateIds: string[];
    status: "draft" | "ready";
  };
  onboardingChecklist: OnboardingChecklistItem[];
  exampleJobIds: string[];
  roiSummary: string;
  createdAt: string;
  updatedAt: string;
};

type TargetsDatabase = {
  targets: TargetRecord[];
};

const runtimeDir = rebateStoreRuntimeDir;
const dbPath = path.join(runtimeDir, "targets.json");
let writeChain = Promise.resolve();

function decodeHtmlEntities(value?: string) {
  if (!value) {
    return value;
  }

  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#45;", "-")
    .replaceAll("&#64;", "@")
    .replaceAll(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number.parseInt(code, 10)),
    );
}

async function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeChain.then(task, task);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function seedTargets(): TargetRecord[] {
  const createdAt = "2026-03-24T18:45:00.000Z";
  const defaultProgram = getDefaultProgramProfile();

  return targetAccounts.map((target, index) => ({
    id: `target-${String(index + 1).padStart(3, "0")}`,
    ...target,
    stage: index < 3 ? "queued" : "research",
    contacts: [],
    activities: [
      {
        id: createId("activity"),
        at: createdAt,
        kind: "note",
        body: "Seeded from public-web Illinois heat pump target research.",
      },
    ],
    communications: [],
    internalOwner: TARGET_INTERNAL_OWNER_PLACEHOLDER,
    pilotNotes: "",
    latestReplySummary: "",
    latestReplyCategory: undefined,
    needsFounderReview: false,
    pilotLikelihood: "low",
    recommendedNextStep: "",
    lastMeaningfulInboundAt: undefined,
    lastReplyContactRoute: undefined,
    goLiveTargetAt: undefined,
    leadQualification: undefined,
    packetHandlingConsent: {
      redactedPacketExamplesApproved: false,
      authorizedSenderConfirmed: false,
      unredactedFilesApproved: false,
      dpaSigned: false,
      notes: "",
      lastUpdatedAt: createdAt,
      lastUpdatedBy: "",
    },
    programProfileId: defaultProgram.id,
    defaultUtilityTerritory: defaultProgram.utilityTerritory,
    defaultPacketTarget: defaultProgram.packetTarget,
    defaultOutboundSenderName: defaultProgram.defaultOutboundSenderName,
    defaultContactRoles: ["Owner / GM", "Office manager", "Dispatcher"],
    outreachSequence: {
      templateIds: ["office_invoice_repair", "homeowner_identity_followup"],
      status: "draft",
    },
    onboardingChecklist: [
      { id: "sample_docs", label: "Sample docs received", done: false },
      { id: "workflow_configured", label: "Workflow configured", done: false },
      { id: "team_trained", label: "Team trained", done: false },
      { id: "first_jobs_loaded", label: "First jobs loaded", done: false },
    ],
    exampleJobIds: [],
    roiSummary: "Estimated value: prevent rebate delays and office rework on heat pump installs.",
    createdAt,
    updatedAt: createdAt,
  }));
}

async function ensureDatabase() {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(dbPath);
  } catch {
    const seed: TargetsDatabase = { targets: seedTargets() };
    await fs.writeFile(dbPath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
  }
}

async function readDatabase(): Promise<TargetsDatabase> {
  await ensureDatabase();
  const parsed = await readJsonFileWithRetry<TargetsDatabase>(dbPath);
  return {
    targets: parsed.targets.map((target) => normalizeTargetRecord(target)),
  };
}

async function writeDatabase(database: TargetsDatabase) {
  await ensureDatabase();
  await fs.writeFile(dbPath, `${JSON.stringify(database, null, 2)}\n`, "utf8");
}

function inferPreferredChannel(contact: Partial<TargetContact>) {
  if (contact.preferredChannel) {
    return contact.preferredChannel;
  }

  if (contact.email) {
    return "email" as const;
  }

  if (contact.phone) {
    return "call" as const;
  }

  return "email" as const;
}

function normalizeTargetRecord(target: TargetRecord): TargetRecord {
  const defaultProgram = getDefaultProgramProfile();
  return {
    ...target,
    activities: target.activities ?? [],
    contacts: (target.contacts ?? []).map((contact) => ({
      ...(() => {
        const normalized = {
          ...contact,
          name: decodeHtmlEntities(contact.name)?.trim() || contact.name,
          role: decodeHtmlEntities(contact.role)?.trim() || contact.role,
          email: decodeHtmlEntities(contact.email)?.trim() || undefined,
          phone: decodeHtmlEntities(contact.phone)?.trim() || undefined,
          preferredChannel: inferPreferredChannel(contact),
        };

        return {
          ...normalized,
          contactQuality: evaluateContactQuality(normalized),
        };
      })(),
    })),
    communications: target.communications ?? [],
    internalOwner: target.internalOwner?.trim() || TARGET_INTERNAL_OWNER_PLACEHOLDER,
    pilotNotes: target.pilotNotes ?? "",
    latestReplySummary: target.latestReplySummary?.trim() || "",
    latestReplyCategory: target.latestReplyCategory || undefined,
    needsFounderReview: target.needsFounderReview ?? false,
    pilotLikelihood: target.pilotLikelihood ?? "low",
    recommendedNextStep: target.recommendedNextStep?.trim() || "",
    lastMeaningfulInboundAt: target.lastMeaningfulInboundAt || undefined,
    lastReplyContactRoute: target.lastReplyContactRoute?.trim() || undefined,
    goLiveTargetAt: target.goLiveTargetAt || undefined,
    leadQualification: target.leadQualification
      ? {
          utilityTerritory: target.leadQualification.utilityTerritory,
          teamSize: target.leadQualification.teamSize,
          monthlyHeatPumpJobs: target.leadQualification.monthlyHeatPumpJobs,
          biggestBlocker: target.leadQualification.biggestBlocker,
        }
      : undefined,
    packetHandlingConsent: {
      redactedPacketExamplesApproved:
        target.packetHandlingConsent?.redactedPacketExamplesApproved ?? false,
      authorizedSenderConfirmed:
        target.packetHandlingConsent?.authorizedSenderConfirmed ?? false,
      unredactedFilesApproved:
        target.packetHandlingConsent?.unredactedFilesApproved ?? false,
      dpaSigned: target.packetHandlingConsent?.dpaSigned ?? false,
      notes: target.packetHandlingConsent?.notes ?? "",
      lastUpdatedAt: target.packetHandlingConsent?.lastUpdatedAt || undefined,
      lastUpdatedBy: target.packetHandlingConsent?.lastUpdatedBy || undefined,
    },
    programProfileId: target.programProfileId ?? defaultProgram.id,
    defaultUtilityTerritory: target.defaultUtilityTerritory?.trim() || defaultProgram.utilityTerritory,
    defaultPacketTarget: target.defaultPacketTarget?.trim() || defaultProgram.packetTarget,
    defaultOutboundSenderName:
      target.defaultOutboundSenderName?.trim() || defaultProgram.defaultOutboundSenderName,
    defaultContactRoles:
      target.defaultContactRoles && target.defaultContactRoles.length > 0
        ? target.defaultContactRoles
        : ["Owner / GM", "Office manager", "Dispatcher"],
    outreachSequence: target.outreachSequence ?? {
      templateIds: ["office_invoice_repair"],
      status: "draft",
    },
    onboardingChecklist:
      target.onboardingChecklist && target.onboardingChecklist.length > 0
        ? target.onboardingChecklist
        : [
            { id: "sample_docs", label: "Sample docs received", done: false },
            { id: "workflow_configured", label: "Workflow configured", done: false },
            { id: "team_trained", label: "Team trained", done: false },
            { id: "first_jobs_loaded", label: "First jobs loaded", done: false },
          ],
    exampleJobIds: target.exampleJobIds ?? [],
    roiSummary:
      target.roiSummary ??
      "Estimated value: prove time saved on documentation and packet prep.",
  };
}

function normalizeTargetCommunicationSendState(
  state: TargetCommunication["sendState"],
) {
  return state ?? "manual";
}

function isDuplicateOpenCommunication(
  existing: TargetCommunication,
  incoming: Omit<TargetCommunication, "id" | "at">,
) {
  if (existing.direction !== incoming.direction) {
    return false;
  }

  if (normalizeTargetCommunicationSendState(existing.sendState) === "failed") {
    return false;
  }

  if (normalizeTargetCommunicationSendState(existing.sendState) === "sent") {
    return false;
  }

  const sameTemplate =
    existing.templateId && incoming.templateId
      ? existing.templateId === incoming.templateId
      : false;
  const sameSummary = existing.summary.trim() === incoming.summary.trim();

  return (
    existing.channel === incoming.channel &&
    existing.contact.trim() === incoming.contact.trim() &&
    (existing.recipientEndpoint?.trim() || "") === (incoming.recipientEndpoint?.trim() || "") &&
    (sameTemplate || sameSummary)
  );
}

export async function listTargets() {
  const database = await readDatabase();
  return database.targets;
}

export async function getTarget(id: string) {
  const targets = await listTargets();
  return targets.find((target) => target.id === id) ?? null;
}

export async function createTarget(
  input: Pick<
    TargetRecord,
    "name" | "city" | "segment" | "heatPumpSignal" | "whyFit" | "source"
  > & {
    leadQualification?: LeadQualification;
  }
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const now = new Date().toISOString();
    const record: TargetRecord = {
      id: createId("target"),
      ...input,
      stage: "research",
      contacts: [],
      activities: [
        {
          id: createId("activity"),
          at: now,
          kind: "lead",
          body: "Target created from inbound or operator input.",
        },
      ],
      communications: [],
      outreachSequence: {
        templateIds: ["office_invoice_repair"],
        status: "draft",
      },
      internalOwner: TARGET_INTERNAL_OWNER_PLACEHOLDER,
      pilotNotes: "",
      latestReplySummary: "",
      latestReplyCategory: undefined,
      needsFounderReview: false,
      pilotLikelihood: "low",
      recommendedNextStep: "",
      lastMeaningfulInboundAt: undefined,
      lastReplyContactRoute: undefined,
      goLiveTargetAt: undefined,
      leadQualification: input.leadQualification,
      programProfileId: getDefaultProgramProfile().id,
      defaultUtilityTerritory: getDefaultProgramProfile().utilityTerritory,
      defaultPacketTarget: getDefaultProgramProfile().packetTarget,
      defaultOutboundSenderName: getDefaultProgramProfile().defaultOutboundSenderName,
      defaultContactRoles: ["Owner / GM", "Office manager", "Dispatcher"],
      onboardingChecklist: [
        { id: "sample_docs", label: "Sample docs received", done: false },
        { id: "workflow_configured", label: "Workflow configured", done: false },
        { id: "team_trained", label: "Team trained", done: false },
        { id: "first_jobs_loaded", label: "First jobs loaded", done: false },
      ],
      exampleJobIds: [],
      roiSummary: "Estimated value: prove time saved on documentation and packet prep.",
      createdAt: now,
      updatedAt: now,
    };

    database.targets.unshift(record);
    await writeDatabase(database);
    return normalizeTargetRecord(record);
  });
}

export async function updateTarget(
  id: string,
  updates: Partial<{
    stage: TargetStage;
    contacts: TargetContact[];
    contactAppend: Omit<TargetContact, "id">;
    noteAppend: string;
    internalOwner: string;
    pilotNotes: string;
    latestReplySummary: string;
    latestReplyCategory: TargetRecord["latestReplyCategory"];
    needsFounderReview: boolean;
    pilotLikelihood: NonNullable<TargetRecord["pilotLikelihood"]>;
    recommendedNextStep: string;
    lastMeaningfulInboundAt: string;
    lastReplyContactRoute: string;
    goLiveTargetAt: string;
    leadQualification: LeadQualification;
    packetHandlingConsent: Partial<PacketHandlingConsent>;
    programProfileId: string;
    defaultUtilityTerritory: string;
    defaultPacketTarget: string;
    defaultOutboundSenderName: string;
    defaultContactRoles: string[];
    communicationAppend: Omit<TargetCommunication, "id" | "at">;
    communicationUpdate: {
      id: string;
      sendState?: TargetCommunication["sendState"];
      errorMessage?: string;
      outcome?: TargetCommunication["outcome"];
      contact?: string;
      recipientEndpoint?: string;
      summary?: string;
      actor?: string;
      templateId?: string;
      subject?: string;
      body?: string;
      automationSource?: TargetCommunication["automationSource"];
      autopilotEligible?: TargetCommunication["autopilotEligible"];
      requiresApproval?: TargetCommunication["requiresApproval"];
      approvalState?: TargetCommunication["approvalState"];
      followupDueAt?: string;
      followupAttemptedAt?: string;
      followupSuppressedReason?: string;
    };
    onboardingToggle: {
      itemId: string;
      done: boolean;
    };
    exampleJobIds: string[];
    roiSummary: string;
    outreachSequence: TargetRecord["outreachSequence"];
  }>,
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.targets.findIndex((target) => target.id === id);

    if (index === -1) {
      return null;
    }

    const current = database.targets[index];
    const now = new Date().toISOString();
    const nextActivities = [...current.activities];
    const shouldAppendCommunication = updates.communicationAppend
      ? !(current.communications ?? []).some((entry) =>
          isDuplicateOpenCommunication(entry, updates.communicationAppend!),
        )
      : false;

    if (updates.stage && updates.stage !== current.stage) {
      nextActivities.push({
        id: createId("activity"),
        at: now,
        kind: "stage_change",
        body: `Stage moved from ${current.stage} to ${updates.stage}.`,
      });
    }

    if (updates.noteAppend?.trim()) {
      nextActivities.push({
        id: createId("activity"),
        at: now,
        kind: "note",
        body: updates.noteAppend.trim(),
      });
    }

    if (updates.contactAppend) {
      nextActivities.push({
        id: createId("activity"),
        at: now,
        kind: "note",
        body: `Added contact ${updates.contactAppend.name} (${updates.contactAppend.role}).`,
      });
    }

    if (updates.communicationAppend && shouldAppendCommunication) {
      nextActivities.push({
        id: createId("activity"),
        at: now,
        kind: "communication",
        body: `Logged ${updates.communicationAppend.direction} ${updates.communicationAppend.channel} outreach: ${updates.communicationAppend.summary}.`,
      });
    }

    if (updates.communicationUpdate) {
      const existingCommunication = (current.communications ?? []).find(
        (entry) => entry.id === updates.communicationUpdate?.id,
      );

      if (existingCommunication) {
        nextActivities.push({
          id: createId("activity"),
          at: now,
          kind: "communication",
          body: `Updated ${existingCommunication.channel} outreach to ${updates.communicationUpdate.sendState ?? existingCommunication.sendState ?? "manual"}.`,
        });
      }
    }

    if (updates.exampleJobIds) {
      nextActivities.push({
        id: createId("activity"),
        at: now,
        kind: "note",
        body:
          updates.exampleJobIds.length > 0
            ? `Linked ${updates.exampleJobIds.length} job example(s) to this target.`
            : "Cleared linked job examples for this target.",
      });
    }

    if (updates.outreachSequence) {
      nextActivities.push({
        id: createId("activity"),
        at: now,
        kind: "sequence",
        body: `Updated outreach sequence to ${updates.outreachSequence.status} with ${updates.outreachSequence.templateIds.length} template(s).`,
      });
    }

    const updated: TargetRecord = normalizeTargetRecord({
      ...current,
      stage: updates.stage ?? current.stage,
      contacts: updates.contacts
        ? updates.contacts
        : updates.contactAppend
          ? [...current.contacts, { id: createId("contact"), ...updates.contactAppend }]
          : current.contacts,
      communications: updates.communicationAppend && shouldAppendCommunication
        ? [
            ...(current.communications ?? []),
            {
              id: createId("target-communication"),
              at: now,
              ...updates.communicationAppend,
            },
          ]
        : updates.communicationUpdate
          ? (current.communications ?? []).map((entry) =>
              entry.id === updates.communicationUpdate?.id
                ? {
                    ...entry,
                    sendState: updates.communicationUpdate.sendState ?? entry.sendState,
                    errorMessage:
                      updates.communicationUpdate.errorMessage ?? entry.errorMessage,
                    outcome: updates.communicationUpdate.outcome ?? entry.outcome,
                    contact: updates.communicationUpdate.contact ?? entry.contact,
                    recipientEndpoint:
                      updates.communicationUpdate.recipientEndpoint ??
                      entry.recipientEndpoint,
                    summary: updates.communicationUpdate.summary ?? entry.summary,
                    actor: updates.communicationUpdate.actor ?? entry.actor,
                    templateId: updates.communicationUpdate.templateId ?? entry.templateId,
                    subject: updates.communicationUpdate.subject ?? entry.subject,
                    body: updates.communicationUpdate.body ?? entry.body,
                    automationSource:
                      updates.communicationUpdate.automationSource ?? entry.automationSource,
                    autopilotEligible:
                      updates.communicationUpdate.autopilotEligible ?? entry.autopilotEligible,
                    requiresApproval:
                      updates.communicationUpdate.requiresApproval ?? entry.requiresApproval,
                    approvalState:
                      updates.communicationUpdate.approvalState ?? entry.approvalState,
                    followupDueAt:
                      updates.communicationUpdate.followupDueAt ?? entry.followupDueAt,
                    followupAttemptedAt:
                      updates.communicationUpdate.followupAttemptedAt ??
                      entry.followupAttemptedAt,
                    followupSuppressedReason:
                      updates.communicationUpdate.followupSuppressedReason ??
                      entry.followupSuppressedReason,
                  }
                : entry,
            )
          : current.communications,
      activities: nextActivities,
      internalOwner: updates.internalOwner ?? current.internalOwner,
      pilotNotes: updates.pilotNotes ?? current.pilotNotes,
      latestReplySummary: updates.latestReplySummary ?? current.latestReplySummary,
      latestReplyCategory: updates.latestReplyCategory ?? current.latestReplyCategory,
      needsFounderReview: updates.needsFounderReview ?? current.needsFounderReview,
      pilotLikelihood: updates.pilotLikelihood ?? current.pilotLikelihood,
      recommendedNextStep: updates.recommendedNextStep ?? current.recommendedNextStep,
      lastMeaningfulInboundAt:
        updates.lastMeaningfulInboundAt ?? current.lastMeaningfulInboundAt,
      lastReplyContactRoute: updates.lastReplyContactRoute ?? current.lastReplyContactRoute,
      goLiveTargetAt: updates.goLiveTargetAt ?? current.goLiveTargetAt,
      leadQualification: updates.leadQualification ?? current.leadQualification,
      packetHandlingConsent: updates.packetHandlingConsent
        ? {
            redactedPacketExamplesApproved:
              updates.packetHandlingConsent.redactedPacketExamplesApproved ??
              current.packetHandlingConsent?.redactedPacketExamplesApproved ??
              false,
            authorizedSenderConfirmed:
              updates.packetHandlingConsent.authorizedSenderConfirmed ??
              current.packetHandlingConsent?.authorizedSenderConfirmed ??
              false,
            unredactedFilesApproved:
              updates.packetHandlingConsent.unredactedFilesApproved ??
              current.packetHandlingConsent?.unredactedFilesApproved ??
              false,
            dpaSigned:
              updates.packetHandlingConsent.dpaSigned ??
              current.packetHandlingConsent?.dpaSigned ??
              false,
            notes: updates.packetHandlingConsent.notes ?? current.packetHandlingConsent?.notes ?? "",
            lastUpdatedAt:
              updates.packetHandlingConsent.lastUpdatedAt ??
              current.packetHandlingConsent?.lastUpdatedAt ??
              now,
            lastUpdatedBy:
              updates.packetHandlingConsent.lastUpdatedBy ??
              current.packetHandlingConsent?.lastUpdatedBy ??
              "",
          }
        : current.packetHandlingConsent,
      programProfileId: updates.programProfileId ?? current.programProfileId,
      defaultUtilityTerritory:
        updates.defaultUtilityTerritory ?? current.defaultUtilityTerritory,
      defaultPacketTarget: updates.defaultPacketTarget ?? current.defaultPacketTarget,
      defaultOutboundSenderName:
        updates.defaultOutboundSenderName ?? current.defaultOutboundSenderName,
      defaultContactRoles: updates.defaultContactRoles ?? current.defaultContactRoles,
      outreachSequence: updates.outreachSequence ?? current.outreachSequence,
      onboardingChecklist: updates.onboardingToggle
        ? current.onboardingChecklist.map((item) =>
            item.id === updates.onboardingToggle?.itemId
              ? { ...item, done: updates.onboardingToggle.done }
              : item,
          )
        : current.onboardingChecklist,
      exampleJobIds: updates.exampleJobIds ?? current.exampleJobIds,
      roiSummary: updates.roiSummary ?? current.roiSummary,
      updatedAt: now,
    });

    database.targets[index] = updated;
    await writeDatabase(database);
    return updated;
  });
}

export function targetContactsToRecipients(target: TargetRecord) {
  return target.contacts.map((contact) => ({
    name: contact.name,
    role: `${target.name} · ${contact.role}`,
    email: contact.email,
    phone: contact.phone,
    preferredChannel: contact.preferredChannel,
  })) satisfies Array<Omit<RecipientProfile, "id">>;
}

export async function syncTargetOperationalSignals(
  id: string,
  signals: Partial<Record<OnboardingChecklistItem["id"], boolean>>,
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const index = database.targets.findIndex((target) => target.id === id);

    if (index === -1) {
      return null;
    }

    const current = normalizeTargetRecord(database.targets[index]);
    const nextChecklist = current.onboardingChecklist.map((item) => ({
      ...item,
      done: item.done || Boolean(signals[item.id]),
    }));
    const promotedItems = nextChecklist.filter(
      (item, itemIndex) => !current.onboardingChecklist[itemIndex].done && item.done,
    );

    if (promotedItems.length === 0) {
      return current;
    }

    const now = new Date().toISOString();
    const updated = normalizeTargetRecord({
      ...current,
      onboardingChecklist: nextChecklist,
      activities: [
        ...current.activities,
        {
          id: createId("activity"),
          at: now,
          kind: "note",
          body: `Operational signal advanced onboarding: ${promotedItems
            .map((item) => item.label.toLowerCase())
            .join(", ")}.`,
        },
      ],
      updatedAt: now,
    });

    database.targets[index] = updated;
    await writeDatabase(database);
    return updated;
  });
}
