import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { buildGmailConnectionStatus, getGmailConnection } from "./gmail";
import { readJsonFileWithRetry, writeJsonFileAtomic } from "./json-file";
import { getLiveOutboundReadiness } from "./live-outbound";
import { getOutboundSettings, listOutboundQueue } from "./outbound-store";
import type { PacketExampleSequenceStep } from "./packet-example-playbook";
import { listEvaluatedJobs, listUploadRequests } from "./rebate-store";
import { rebateStoreRuntimeDir } from "./runtime-paths";
import { buildTargetCockpitSummary } from "./target-insights";
import { getBestTargetContactRoute } from "./target-contact-routing";
import {
  buildTargetSendBatchCandidate,
  type SendBatchPriorityBand,
} from "./target-send-batch";
import { listTargets, type TargetStage } from "./target-store";

export type OutreachLaunchChecklist = {
  reviewedTargets: boolean;
  checkedDrafts: boolean;
  verifiedMailboxDeliverability: boolean;
  approvedCommercialWording: boolean;
  approvedClaimsBoundary: boolean;
  sentInOneSession: boolean;
  keptTemplateStable: boolean;
  triagedRepliesInApp: boolean;
  importedPacketAttachments: boolean;
  loggedWrongContacts: boolean;
  promotedRealInterestOnly: boolean;
};

export type OutreachLaunchChecklistItemId = keyof OutreachLaunchChecklist;

export type LaunchGateEvidenceItemId =
  | "reviewedTargets"
  | "checkedDrafts"
  | "verifiedMailboxDeliverability"
  | "approvedCommercialWording"
  | "approvedClaimsBoundary";

export type ExternalLaunchGateEvidence = {
  checkedBy: string;
  checkedAt: string;
  summary: string;
  evidence: string;
};

export type FrozenLaunchTarget = {
  targetId: string;
  targetName: string;
  targetStage: TargetStage;
  contactName: string;
  recipientEndpoint: string;
  score: number;
  priorityBand: SendBatchPriorityBand;
  reason: string;
  readinessNotes: string[];
  whyFit: string;
  biggestBlocker: string;
};

export type OutreachLaunchRecord = {
  id: string;
  createdAt: string;
  frozenAt: string;
  waveSize: number;
  channel: "email";
  sequenceStart: PacketExampleSequenceStep;
  sendMode: "manual_approval_gmail";
  frozenTargets: FrozenLaunchTarget[];
  checklist: OutreachLaunchChecklist;
  gateEvidence: Partial<Record<LaunchGateEvidenceItemId, ExternalLaunchGateEvidence>>;
};

type OutreachLaunchDatabase = {
  currentLaunch: OutreachLaunchRecord | null;
};

type CurrentLaunchCommunication = {
  communicationId: string;
  sendState: "draft" | "ready" | "manual" | "failed" | "sent";
  createdAt: string;
  subject: string;
  summary: string;
};

export type OutreachLaunchWaveItem = FrozenLaunchTarget & {
  currentStage: TargetStage;
  currentCommunication: CurrentLaunchCommunication | null;
  responseCount: number;
  latestReplyLabel: string | null;
  reviewJobHref: string | null;
  detailHref: string;
  outboundHref: string;
  inboxHref: string;
};

export type OutreachLaunchMetrics = {
  emailsSent: number;
  repliesReceived: number;
  checklistRequests: number;
  packetExampleReplies: number;
  wrongContactReplies: number;
  noFitReplies: number;
  walkthroughWorthyConversations: number;
};

export type OutreachLaunchSystemChecks = {
  liveEmailSendReady: boolean;
  connectedEmail: string | null;
  configuredSenderEmail: string | null;
  configuredReplyTo: string | null;
  configuredSendingDomain: string | null;
  senderMatchesConnectedEmail: boolean;
  replyToMatchesConnectedEmail: boolean;
  brandedSendReady: boolean;
  frozenWaveReady: boolean;
  firstWaveDraftCoverageReady: boolean;
  missingFirstWaveDraftCount: number;
  replyPlaybooksReady: boolean;
  attachmentImportReady: boolean;
  packetIntakeRehearsed: boolean;
  firstLivePacketRehearsed: boolean;
  deliverabilityVerification: "not_checked_in_app" | "configured_unverified" | "verified";
  lastLaunchValidationAt: string | null;
};

export type OutreachLaunchStatus =
  | "draft"
  | "sending"
  | "review_ready"
  | "completed";

export type OutreachLaunchState = {
  launch: OutreachLaunchRecord;
  waveItems: OutreachLaunchWaveItem[];
  metrics: OutreachLaunchMetrics;
  systemChecks: OutreachLaunchSystemChecks;
  status: OutreachLaunchStatus;
  preSendReady: boolean;
};

type LaunchValidationRecord = {
  validatedAt?: string | null;
  launchId?: string | null;
  frozenAt?: string | null;
  mailboxFingerprint?: string | null;
  packetIntakeRehearsed?: boolean;
  gmailInboxRouteRehearsed?: boolean;
  firstLivePacketRehearsed?: boolean;
  launchApiVerified?: boolean;
};

const runtimeDir = rebateStoreRuntimeDir;
const dbPath = path.join(runtimeDir, "outreach-launch.json");
const launchValidationPath = path.join(runtimeDir, "launch-validation.json");
const mailboxReadinessPath = path.join(runtimeDir, "mailbox-readiness.json");
const attachmentRuntimeDir = path.join(runtimeDir, "gmail-attachments");
let writeChain = Promise.resolve();
const curatedFirstWaveTargetNames = [
  "Eco Temp HVAC",
  "A-All Temp Heating & Cooling",
  "Mid-City Heating & HVAC",
  "Knights HVAC",
  "Eco Air Pros Heating & Cooling",
  "CHR Mechanical",
  "Althoff Home Services",
  "Northern Weathermakers HVAC",
  "Scheck Mechanical Corp.",
  "Core Mechanical, Inc.",
] as const;

const checklistItemMeta = {
  reviewedTargets: {
    phase: "pre_send",
    label: "First-wave targets reviewed manually.",
  },
  checkedDrafts: {
    phase: "pre_send",
    label: "Each draft subject and body checked once for obvious misses.",
  },
  verifiedMailboxDeliverability: {
    phase: "pre_send",
    label: "Mailbox deliverability verified (SPF, DKIM, DMARC, and one header check recorded).",
  },
  approvedCommercialWording: {
    phase: "pre_send",
    label: "Commercial wording approved for indicative pricing, invoice terms, and pilot boundaries.",
  },
  approvedClaimsBoundary: {
    phase: "pre_send",
    label: "Claims boundary approved for filing, approval timing, and submission language.",
  },
  sentInOneSession: {
    phase: "during_send",
    label: "The wave was sent in one operator session.",
  },
  keptTemplateStable: {
    phase: "during_send",
    label: "The template stayed stable across the full first wave.",
  },
  triagedRepliesInApp: {
    phase: "post_send",
    label: "Replies were triaged inside RebateOps before inbox cleanup.",
  },
  importedPacketAttachments: {
    phase: "post_send",
    label: "Packet-example attachments were imported into review jobs.",
  },
  loggedWrongContacts: {
    phase: "post_send",
    label: "Wrong-contact and no-fit replies were logged cleanly.",
  },
  promotedRealInterestOnly: {
    phase: "post_send",
    label: "Only real interest was promoted into walkthrough or pilot motion.",
  },
} as const satisfies Record<
  OutreachLaunchChecklistItemId,
  { phase: "pre_send" | "during_send" | "post_send"; label: string }
>;

type FrozenLaunchSelectionSource = "curated" | "scored";

function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function defaultChecklist(): OutreachLaunchChecklist {
  return {
    reviewedTargets: false,
    checkedDrafts: false,
    verifiedMailboxDeliverability: false,
    approvedCommercialWording: false,
    approvedClaimsBoundary: false,
    sentInOneSession: false,
    keptTemplateStable: false,
    triagedRepliesInApp: false,
    importedPacketAttachments: false,
    loggedWrongContacts: false,
    promotedRealInterestOnly: false,
  };
}

function normalizeGateEvidence(
  evidence?: Partial<Record<LaunchGateEvidenceItemId, ExternalLaunchGateEvidence>> | null,
) {
  return {
    reviewedTargets: evidence?.reviewedTargets,
    checkedDrafts: evidence?.checkedDrafts,
    verifiedMailboxDeliverability: evidence?.verifiedMailboxDeliverability,
    approvedCommercialWording: evidence?.approvedCommercialWording,
    approvedClaimsBoundary: evidence?.approvedClaimsBoundary,
  } satisfies Partial<Record<LaunchGateEvidenceItemId, ExternalLaunchGateEvidence>>;
}

function normalizeChecklist(
  checklist?: Partial<OutreachLaunchChecklist> | null,
): OutreachLaunchChecklist {
  const defaults = defaultChecklist();
  return {
    reviewedTargets: checklist?.reviewedTargets ?? defaults.reviewedTargets,
    checkedDrafts: checklist?.checkedDrafts ?? defaults.checkedDrafts,
    verifiedMailboxDeliverability:
      checklist?.verifiedMailboxDeliverability ?? defaults.verifiedMailboxDeliverability,
    approvedCommercialWording:
      checklist?.approvedCommercialWording ?? defaults.approvedCommercialWording,
    approvedClaimsBoundary:
      checklist?.approvedClaimsBoundary ?? defaults.approvedClaimsBoundary,
    sentInOneSession: checklist?.sentInOneSession ?? defaults.sentInOneSession,
    keptTemplateStable: checklist?.keptTemplateStable ?? defaults.keptTemplateStable,
    triagedRepliesInApp: checklist?.triagedRepliesInApp ?? defaults.triagedRepliesInApp,
    importedPacketAttachments:
      checklist?.importedPacketAttachments ?? defaults.importedPacketAttachments,
    loggedWrongContacts: checklist?.loggedWrongContacts ?? defaults.loggedWrongContacts,
    promotedRealInterestOnly:
      checklist?.promotedRealInterestOnly ?? defaults.promotedRealInterestOnly,
  };
}

function normalizeRecord(
  record: OutreachLaunchRecord | null,
): OutreachLaunchRecord | null {
  if (!record) {
    return null;
  }

  return {
    ...record,
    waveSize: record.waveSize || 10,
    channel: "email",
    sequenceStart: "request_examples",
    sendMode: "manual_approval_gmail",
    frozenTargets: record.frozenTargets ?? [],
    checklist: normalizeChecklist(record.checklist),
    gateEvidence: normalizeGateEvidence(record.gateEvidence),
  };
}

async function ensureDatabase() {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(dbPath);
  } catch {
    const seed: OutreachLaunchDatabase = { currentLaunch: null };
    await fs.writeFile(dbPath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
  }
}

async function readDatabase(): Promise<OutreachLaunchDatabase> {
  await ensureDatabase();
  const parsed = await readJsonFileWithRetry<OutreachLaunchDatabase>(dbPath);
  return {
    currentLaunch: normalizeRecord(parsed.currentLaunch),
  };
}

async function writeDatabase(database: OutreachLaunchDatabase) {
  await ensureDatabase();
  await writeJsonFileAtomic(dbPath, `${JSON.stringify(database, null, 2)}\n`);
}

async function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeChain.then(task, task);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function summarizeReply(entry: {
  summary?: string;
  body?: string;
}) {
  const text = `${entry.summary ?? ""} ${entry.body ?? ""}`.toLowerCase();

  if (text.includes("packet examples")) {
    return "packet_examples";
  }

  if (text.includes("checklist request")) {
    return "checklist_request";
  }

  if (text.includes("wrong contact")) {
    return "wrong_contact";
  }

  if (text.includes("not interested")) {
    return "no_fit";
  }

  if (text.includes("interested")) {
    return "interested";
  }

  return "needs_review";
}

function summarizeReplyLabel(category: ReturnType<typeof summarizeReply>) {
  switch (category) {
    case "packet_examples":
      return "Packet examples";
    case "checklist_request":
      return "Checklist request";
    case "wrong_contact":
      return "Wrong contact";
    case "no_fit":
      return "No fit";
    case "interested":
      return "Interested";
    default:
      return "Needs review";
  }
}

function buildFrozenLaunchReason(
  selectionSource: FrozenLaunchSelectionSource,
  reason: string,
) {
  if (
    selectionSource === "curated" &&
    reason.includes("does not belong in the untouched first-send wave")
  ) {
    return "Included in the curated first wave. Existing outreach history is already present, so review the current thread or draft before any live send.";
  }

  return reason;
}

function buildFrozenLaunchReadinessNotes(
  selectionSource: FrozenLaunchSelectionSource,
  readinessNotes: string[],
) {
  if (selectionSource !== "curated") {
    return readinessNotes;
  }

  return readinessNotes.map((note) =>
    note === "An open outbound thread already exists."
      ? "Existing outreach history is already on this account. Review the current thread or draft before live send."
      : note,
  );
}

function cleanLaunchSentence(value: string | undefined) {
  const trimmed = value?.trim() || "";
  if (!trimmed) {
    return "";
  }

  return trimmed.replace(/[.]+$/g, "");
}

async function buildRecommendedWave(limit = 10): Promise<FrozenLaunchTarget[]> {
  const [targets, jobs, outboundQueue, requests] = await Promise.all([
    listTargets(),
    listEvaluatedJobs(),
    listOutboundQueue("all_open"),
    listUploadRequests(),
  ]);

  const allCandidates = targets
    .map((target) => {
      const linkedJobs = jobs.filter(
        (job) => job.targetId === target.id || target.exampleJobIds.includes(job.id),
      );
      const targetOutbound = outboundQueue.filter((row) => row.targetId === target.id);
      const targetRequests = requests.filter((request) => request.targetId === target.id);
      const cockpit = buildTargetCockpitSummary(target, linkedJobs, targetOutbound, targetRequests);
      const bestContactRoute = getBestTargetContactRoute(target);
      const sendBatch = buildTargetSendBatchCandidate({
        target,
        cockpit,
        outboundQueue: targetOutbound,
        bestContactRoute,
      });
      const hasBlockingOutboundHistory = (target.communications ?? []).some(
        (entry) =>
          entry.direction === "outbound" &&
          (entry.sendState === "sent" ||
            entry.sendState === "manual" ||
            (entry.sendState ?? null) === null),
      );
      const hasAnyOutboundHistory = (target.communications ?? []).some(
        (entry) => entry.direction === "outbound" && entry.channel === "email",
      );

      return {
        target,
        bestContactRoute,
        sendBatch,
        hasBlockingOutboundHistory,
        hasAnyOutboundHistory,
      };
    });

  const preferred = curatedFirstWaveTargetNames
    .map((name) => allCandidates.find((candidate) => candidate.target.name === name) ?? null)
    .filter(
      (
        candidate,
      ): candidate is (typeof allCandidates)[number] =>
        candidate !== null &&
        ["research", "queued", "contacted"].includes(candidate.target.stage) &&
        Boolean(candidate.bestContactRoute?.recipientEndpoint?.includes("@")) &&
        !candidate.hasBlockingOutboundHistory,
    );

  const preferredIds = new Set(preferred.map((candidate) => candidate.target.id));

  const remainder = allCandidates
    .filter(
      ({ target, bestContactRoute, sendBatch, hasBlockingOutboundHistory }) =>
        !preferredIds.has(target.id) &&
        ["research", "queued", "contacted"].includes(target.stage) &&
        sendBatch.isEligible &&
        sendBatch.priorityBand === "wave_1" &&
        sendBatch.routeQuality === "email_ready" &&
        sendBatch.personalizationStatus === "ready" &&
        Boolean(bestContactRoute?.recipientEndpoint?.includes("@")) &&
        !hasBlockingOutboundHistory,
    )
    .sort(
      (left, right) =>
        right.sendBatch.score - left.sendBatch.score ||
        new Date(right.target.updatedAt).getTime() - new Date(left.target.updatedAt).getTime() ||
        left.target.name.localeCompare(right.target.name),
    );
  const selected = [
    ...preferred.map((candidate) => ({
      ...candidate,
      selectionSource: "curated" as const,
    })),
    ...remainder.map((candidate) => ({
      ...candidate,
      selectionSource: "scored" as const,
    })),
  ].slice(0, limit);

  return selected
    .map(({
      target,
      bestContactRoute,
      sendBatch,
      selectionSource,
      hasAnyOutboundHistory,
      hasBlockingOutboundHistory,
    }) => ({
      targetId: target.id,
      targetName: target.name,
      targetStage: target.stage as TargetStage,
      contactName: bestContactRoute?.contact?.name ?? "Primary contact",
      recipientEndpoint: bestContactRoute?.recipientEndpoint ?? "",
      score: sendBatch.score,
      priorityBand: selectionSource === "curated" ? "wave_1" : sendBatch.priorityBand,
      reason: buildFrozenLaunchReason(selectionSource, sendBatch.reason),
      readinessNotes:
        selectionSource === "curated"
          ? [
              "Direct email route is saved.",
              `Named contact saved: ${bestContactRoute?.contact?.name ?? target.name}.`,
              `Lead blocker captured: ${cleanLaunchSentence(target.leadQualification?.biggestBlocker ?? target.heatPumpSignal)}.`,
              hasBlockingOutboundHistory
                ? "Prior live outreach history exists on this account. Review the existing thread before sending any follow-up."
                : hasAnyOutboundHistory
                  ? "An earlier staged draft already exists on this account. Review or refresh that draft before live send."
                : "No prior live send history exists for this target.",
            ]
          : buildFrozenLaunchReadinessNotes(selectionSource, sendBatch.readinessNotes),
      whyFit: target.whyFit,
      biggestBlocker: target.leadQualification?.biggestBlocker ?? target.heatPumpSignal,
    }));
}

async function createLaunchRecord(): Promise<OutreachLaunchRecord> {
  const frozenTargets = await buildRecommendedWave(10);
  const now = new Date().toISOString();

  return {
    id: createId("launch"),
    createdAt: now,
    frozenAt: now,
    waveSize: 10,
    channel: "email",
    sequenceStart: "request_examples",
    sendMode: "manual_approval_gmail",
    frozenTargets,
    checklist: defaultChecklist(),
    gateEvidence: {},
  };
}

function hasLaunchProgress(checklist: OutreachLaunchChecklist) {
  return Object.values(checklist).some(Boolean);
}

function shouldRefreshFrozenWave(record: OutreachLaunchRecord) {
  if (hasLaunchProgress(record.checklist)) {
    return false;
  }

  const frozenNames = new Set(record.frozenTargets.map((target) => target.targetName));
  const missingCuratedTarget = curatedFirstWaveTargetNames.slice(0, 7).some((name) => !frozenNames.has(name));
  const staleCuratedMetadata = record.frozenTargets.some(
    (target) =>
      curatedFirstWaveTargetNames.includes(
        target.targetName as (typeof curatedFirstWaveTargetNames)[number],
      ) &&
      (target.priorityBand !== "wave_1" ||
        target.reason.includes("does not belong in the untouched first-send wave") ||
        target.readinessNotes.some((note) => note === "An open outbound thread already exists.")),
  );

  return missingCuratedTarget || staleCuratedMetadata;
}

async function getOrCreateLaunchRecord() {
  const database = await readDatabase();

  if (database.currentLaunch) {
    if (!shouldRefreshFrozenWave(database.currentLaunch)) {
      return database.currentLaunch;
    }

    return withWriteLock(async () => {
      const latest = await readDatabase();
      if (latest.currentLaunch && !shouldRefreshFrozenWave(latest.currentLaunch)) {
        return latest.currentLaunch;
      }

      const refreshed = await createLaunchRecord();
      await writeDatabase({ currentLaunch: refreshed });
      return refreshed;
    });
  }

  return withWriteLock(async () => {
    const latest = await readDatabase();

    if (latest.currentLaunch) {
      return latest.currentLaunch;
    }

    const created = await createLaunchRecord();
    await writeDatabase({ currentLaunch: created });
    return created;
  });
}

async function buildSystemChecks(launch: OutreachLaunchRecord) {
  await fs.mkdir(attachmentRuntimeDir, { recursive: true });
  const launchValidationPromise = readJsonFileWithRetry<LaunchValidationRecord>(launchValidationPath).catch(() => ({
    validatedAt: null,
    launchId: null,
    frozenAt: null,
    mailboxFingerprint: null,
    packetIntakeRehearsed: false,
    gmailInboxRouteRehearsed: false,
    firstLivePacketRehearsed: false,
    launchApiVerified: false,
  }));
  const mailboxReadinessPromise = readJsonFileWithRetry<{
    ready?: boolean;
  }>(mailboxReadinessPath).catch(() => ({
    ready: false,
  }));
  const [settings, connection, launchValidation, mailboxReadiness] = await Promise.all([
    getOutboundSettings(),
    getGmailConnection(),
    launchValidationPromise,
    mailboxReadinessPromise,
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  const readiness = getLiveOutboundReadiness(settings, gmailStatus);
  const mailboxFingerprint = [
    readiness.connectedEmail ?? "",
    readiness.configuredSenderEmail ?? "",
    readiness.configuredReplyTo ?? "",
    readiness.configuredSendingDomain ?? "",
  ].join("::");
  const launchValidationApplies =
    launchValidation.launchId === launch.id &&
    launchValidation.frozenAt === launch.frozenAt &&
    launchValidation.mailboxFingerprint === mailboxFingerprint &&
    launchValidation.launchApiVerified === true;
  const packetIntakeRehearsed =
    launchValidationApplies && Boolean(launchValidation.packetIntakeRehearsed);
  const gmailInboxRouteRehearsed =
    launchValidationApplies && Boolean(launchValidation.gmailInboxRouteRehearsed);
  const firstLivePacketRehearsed =
    launchValidationApplies && launchValidation.firstLivePacketRehearsed === true;
  const deliverabilityVerification = mailboxReadiness.ready
    ? "configured_unverified"
    : "not_checked_in_app";

  return {
    liveEmailSendReady: readiness.liveEmailSendReady,
    connectedEmail: readiness.connectedEmail,
    configuredSenderEmail: readiness.configuredSenderEmail,
    configuredReplyTo: readiness.configuredReplyTo,
    configuredSendingDomain: readiness.configuredSendingDomain,
    senderMatchesConnectedEmail: readiness.senderMatchesConnectedEmail,
    replyToMatchesConnectedEmail: readiness.replyToMatchesConnectedEmail,
    brandedSendReady: readiness.brandedSendReady,
    frozenWaveReady: false,
    firstWaveDraftCoverageReady: false,
    missingFirstWaveDraftCount: 0,
    replyPlaybooksReady: gmailInboxRouteRehearsed,
    attachmentImportReady: packetIntakeRehearsed && gmailInboxRouteRehearsed,
    packetIntakeRehearsed,
    firstLivePacketRehearsed,
    deliverabilityVerification,
    lastLaunchValidationAt:
      launchValidationApplies && typeof launchValidation.validatedAt === "string"
        ? launchValidation.validatedAt
        : null,
  } satisfies OutreachLaunchSystemChecks;
}

function deriveLaunchStatus(metrics: OutreachLaunchMetrics): OutreachLaunchStatus {
  if (metrics.emailsSent === 0) {
    return "draft";
  }

  if (metrics.walkthroughWorthyConversations > 0) {
    return "review_ready";
  }

  if (metrics.repliesReceived >= metrics.emailsSent && metrics.emailsSent > 0) {
    return "completed";
  }

  return "sending";
}

export async function getOutreachLaunchState(): Promise<OutreachLaunchState> {
  const launch = await getOrCreateLaunchRecord();
  const [targets, jobs, systemChecks] = await Promise.all([
    listTargets(),
    listEvaluatedJobs(),
    buildSystemChecks(launch),
  ]);

  const waveItems = launch.frozenTargets.map((frozenTarget) => {
    const target = targets.find((candidate) => candidate.id === frozenTarget.targetId) ?? null;
    const allTargetCommunications = target?.communications ?? [];
    const targetCommunications = allTargetCommunications.filter(
      (entry) => new Date(entry.at).getTime() >= new Date(launch.frozenAt).getTime(),
    );
    const currentCommunicationSinceFreeze =
      targetCommunications
        .filter(
          (entry) =>
            entry.direction === "outbound" &&
            entry.channel === "email" &&
            entry.templateId === "prospect_packet_examples_request",
        )
        .sort(
          (left, right) =>
            new Date(right.at).getTime() - new Date(left.at).getTime(),
        )[0] ?? null;
    const currentCommunication =
      currentCommunicationSinceFreeze ??
      allTargetCommunications
        .filter(
          (entry) =>
            entry.direction === "outbound" &&
            entry.channel === "email" &&
            entry.templateId === "prospect_packet_examples_request",
        )
        .sort(
          (left, right) =>
            new Date(right.at).getTime() - new Date(left.at).getTime(),
        )[0] ??
      null;
    const replies = targetCommunications
      .filter((entry) => entry.direction === "inbound" && entry.channel === "email")
      .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime());
    const linkedJobs = target
      ? jobs.filter(
          (job) => job.targetId === target.id || target.exampleJobIds.includes(job.id),
        )
      : [];
    const reviewJob =
      linkedJobs.find(
        (job) =>
          job.equipment === "Sample packet review" ||
          job.notes.some((note) => note.includes("Sample packet review job.")),
      ) ?? null;

    return {
      ...frozenTarget,
      currentStage: target?.stage ?? frozenTarget.targetStage,
      currentCommunication: currentCommunication
        ? {
            communicationId: currentCommunication.id,
            sendState: currentCommunication.sendState ?? "manual",
            createdAt: currentCommunication.at,
            subject: currentCommunication.subject ?? "",
            summary: currentCommunication.summary,
          }
        : null,
      responseCount: replies.length,
      latestReplyLabel: replies[0] ? summarizeReplyLabel(summarizeReply(replies[0])) : null,
      reviewJobHref: reviewJob ? `/ops/jobs/${reviewJob.id}` : null,
      detailHref: `/ops/targets/${frozenTarget.targetId}`,
      outboundHref: `/ops/outbound?targetId=${frozenTarget.targetId}`,
      inboxHref: "/ops/outbound/inbox",
    } satisfies OutreachLaunchWaveItem;
  });

  const targetIds = new Set(launch.frozenTargets.map((item) => item.targetId));
  const targetCommunications = targets
    .filter((target) => targetIds.has(target.id))
    .flatMap((target) =>
      (target.communications ?? []).filter(
        (entry) => new Date(entry.at).getTime() >= new Date(launch.frozenAt).getTime(),
      ),
    );
  const sentInitialEmails = targetCommunications.filter(
    (entry) =>
      entry.direction === "outbound" &&
      entry.channel === "email" &&
      entry.templateId === "prospect_packet_examples_request" &&
      entry.sendState === "sent",
  );
  const inboundReplies = targetCommunications.filter(
    (entry) => entry.direction === "inbound" && entry.channel === "email",
  );
  const replyCategories = inboundReplies.map((entry) => summarizeReply(entry));
  const firstWaveDraftCoverage = waveItems.reduce(
    (acc, item) => {
      const hasRealDraft =
        item.currentCommunication !== null &&
        (item.currentCommunication.sendState === "draft" ||
          item.currentCommunication.sendState === "ready");

      if (!hasRealDraft) {
        acc.missingCount += 1;
      }

      return acc;
    },
    { missingCount: 0 },
  );

  const metrics = {
    emailsSent: sentInitialEmails.length,
    repliesReceived: inboundReplies.length,
    checklistRequests: replyCategories.filter((entry) => entry === "checklist_request").length,
    packetExampleReplies: replyCategories.filter((entry) => entry === "packet_examples").length,
    wrongContactReplies: replyCategories.filter((entry) => entry === "wrong_contact").length,
    noFitReplies: replyCategories.filter((entry) => entry === "no_fit").length,
    walkthroughWorthyConversations: new Set(
      inboundReplies
        .filter((entry) => {
          const category = summarizeReply(entry);
          return category === "packet_examples" || category === "interested";
        })
        .map((entry) => `${entry.contact}-${entry.recipientEndpoint ?? ""}`),
    ).size,
  } satisfies OutreachLaunchMetrics;
  const status = deriveLaunchStatus(metrics);
  const checks: OutreachLaunchSystemChecks = {
    ...systemChecks,
    deliverabilityVerification: launch.checklist.verifiedMailboxDeliverability
      ? "verified"
      : systemChecks.deliverabilityVerification,
    frozenWaveReady: launch.frozenTargets.length === launch.waveSize,
    firstWaveDraftCoverageReady: firstWaveDraftCoverage.missingCount === 0,
    missingFirstWaveDraftCount: firstWaveDraftCoverage.missingCount,
  };
  const preSendReady =
    checks.liveEmailSendReady &&
    checks.senderMatchesConnectedEmail &&
    checks.brandedSendReady &&
    checks.frozenWaveReady &&
    checks.firstWaveDraftCoverageReady &&
    checks.firstLivePacketRehearsed &&
    checks.replyPlaybooksReady &&
    checks.attachmentImportReady &&
    checks.packetIntakeRehearsed &&
    launch.checklist.reviewedTargets &&
    launch.checklist.checkedDrafts &&
    launch.checklist.verifiedMailboxDeliverability &&
    launch.checklist.approvedCommercialWording &&
    launch.checklist.approvedClaimsBoundary;

  return {
    launch,
    waveItems,
    metrics,
    systemChecks: checks,
    status,
    preSendReady,
  };
}

export async function refreshOutreachLaunchWave() {
  return withWriteLock(async () => {
    const currentState = await getOutreachLaunchState();

    if (currentState.metrics.emailsSent > 0) {
      throw new Error(
        "The first wave already has sent emails. Keep the frozen list intact so reply attribution stays clean.",
      );
    }

    const refreshed = await createLaunchRecord();
    await writeDatabase({ currentLaunch: refreshed });
    return refreshed;
  });
}

export async function updateOutreachLaunchChecklistItem(
  itemId: OutreachLaunchChecklistItemId,
  done: boolean,
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const launch = database.currentLaunch ?? (await createLaunchRecord());
    const next = {
      ...launch,
      checklist: {
        ...launch.checklist,
        [itemId]: done,
      },
      gateEvidence: normalizeGateEvidence(launch.gateEvidence),
    } satisfies OutreachLaunchRecord;
    await writeDatabase({ currentLaunch: next });
    return next;
  });
}

export async function updateOutreachLaunchGateEvidence(
  itemId: LaunchGateEvidenceItemId,
  evidence: {
    checkedBy: string;
    summary: string;
    evidence: string;
  },
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const launch = database.currentLaunch ?? (await createLaunchRecord());
    const now = new Date().toISOString();
    const next = {
      ...launch,
      checklist: {
        ...launch.checklist,
        [itemId]: true,
      },
      gateEvidence: {
        ...normalizeGateEvidence(launch.gateEvidence),
        [itemId]: {
          checkedBy: evidence.checkedBy.trim(),
          checkedAt: now,
          summary: evidence.summary.trim(),
          evidence: evidence.evidence.trim(),
        },
      },
    } satisfies OutreachLaunchRecord;
    await writeDatabase({ currentLaunch: next });
    return next;
  });
}

export async function resetOutreachLaunchChecklist() {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const launch = database.currentLaunch ?? (await createLaunchRecord());
    const next = {
      ...launch,
      checklist: defaultChecklist(),
      gateEvidence: {},
    } satisfies OutreachLaunchRecord;
    await writeDatabase({ currentLaunch: next });
    return next;
  });
}

export function getOutreachLaunchChecklistMeta() {
  return checklistItemMeta;
}
