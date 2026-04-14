import fs from "node:fs/promises";
import path from "node:path";

import {
  appendAutomationEvent,
  findLatestAutomationEvent,
  getAutomationState,
  getAutomationHealthSummary,
  getLatestAgentAuditSummary,
  getLatestFounderDigest,
  getLatestLearningSnapshot,
  isNonActionablePendingApprovalEvent,
  listApprovalRequiredAutomationEvents,
  listAutomationEvents,
  saveLearningSnapshot,
  saveFounderDigest,
  type PacketIntakeSummary,
  type WatchdogStatus,
  writeWatchdogStatus,
} from "@/lib/automation-state";
import { generateLearningSnapshot } from "@/lib/automation-learning";
import { buildRouteWarning } from "@/lib/contact-quality";
import { listDocumentReviewQueue } from "@/lib/document-review";
import { buildFounderDigestEmail } from "@/lib/founder-digest-email";
import { buildGmailConnectionStatus, getGmailConnection, sendEmailViaGmail } from "@/lib/gmail";
import {
  listEnrichedGmailInboxMessages,
  queueGmailInboxReplyDraft,
  triageGmailInboxMessage,
  type EnrichedGmailMessage,
} from "@/lib/gmail-inbox";
import { buildInboxReplyPlaybook } from "@/lib/inbox-reply-playbooks";
import { getOutboundSettings } from "@/lib/outbound-store";
import { sendOutboundCommunication } from "@/lib/outbound-send";
import { listScheduledOutboundBatches } from "@/lib/outbound-schedule";
import { evaluatePacketHandlingPolicy } from "@/lib/packet-handling-policy";
import { getReviewCopilotSummary, type FounderDigest } from "@/lib/automation-state";
import { generateReviewCopilotSummary } from "@/lib/review-copilot";
import { getAutomationRunnerStatus } from "@/lib/automation-runner-hosting";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getTemplateById } from "@/lib/templates-data";
import { getTarget, listTargets, updateTarget, type TargetRecord } from "@/lib/target-store";

const mailboxReadinessPath = path.join(rebateStoreRuntimeDir, "mailbox-readiness.json");

function formatLocalDate(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addHours(dateIso: string, hours: number) {
  return new Date(new Date(dateIso).getTime() + hours * 60 * 60 * 1000).toISOString();
}

function normalizeEmail(value?: string | null) {
  return value?.trim().toLowerCase() ?? "";
}

function looksSystemGeneratedSender(email: string) {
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

function shouldIgnoreInboxSender(
  email: string,
  options: {
    senderEmail?: string;
    replyTo?: string;
  },
) {
  const normalized = normalizeEmail(email);

  if (!normalized) {
    return false;
  }

  return (
    normalized === normalizeEmail(options.senderEmail) ||
    normalized === normalizeEmail(options.replyTo) ||
    looksSystemGeneratedSender(normalized)
  );
}

function isSyntheticReviewRow(row: {
  targetId?: string;
  filename: string;
  customer: string;
  contractor: string;
}) {
  const combined = `${row.filename} ${row.customer} ${row.contractor}`.toLowerCase();
  return row.targetId === "target-demo-001" || combined.includes("packet-smoke");
}

function determineConfidenceValue(message: EnrichedGmailMessage) {
  const base =
    message.matchConfidence === "high"
      ? 0.95
      : message.matchConfidence === "medium"
        ? 0.78
        : message.matchConfidence === "low"
          ? 0.52
          : 0.15;

  if (message.replyCategory === "needs_review") {
    return Math.max(0.2, base - 0.2);
  }

  return base;
}

function summarizeInboundReply(message: EnrichedGmailMessage) {
  const text = (message.textBody || message.snippet || "").replace(/\s+/g, " ").trim();

  if (!text) {
    return `${message.replyCategoryLabel} reply from ${message.fromEmail}.`;
  }

  return text.length > 180 ? `${text.slice(0, 177)}...` : text;
}

function inferPilotLikelihood(message: EnrichedGmailMessage): "low" | "medium" | "high" {
  if (message.replyCategory === "interested" || message.replyCategory === "packet_examples") {
    return "high";
  }

  if (message.replyCategory === "checklist_request") {
    return "medium";
  }

  return "low";
}

function inferRecommendedStage(message: EnrichedGmailMessage, target: TargetRecord) {
  if (message.replyCategory === "interested" || message.replyCategory === "packet_examples") {
    return "interested";
  }

  if (message.replyCategory === "wrong_contact" || message.replyCategory === "not_interested") {
    return target.stage;
  }

  return target.stage === "research" ? "queued" : target.stage;
}

function inferNeedsFounderReview(input: {
  message: EnrichedGmailMessage;
  target: TargetRecord;
  blocked?: boolean;
  lowConfidence?: boolean;
}) {
  if (input.blocked || input.lowConfidence) {
    return true;
  }

  const text = [input.message.subject, input.message.snippet, input.message.textBody]
    .filter(Boolean)
    .join(" \n ")
    .toLowerCase();

  return (
    input.message.replyCategory === "interested" ||
    input.message.replyCategory === "packet_examples" ||
    text.includes("price") ||
    text.includes("pricing") ||
    text.includes("cost") ||
    text.includes("timeline") ||
    text.includes("when can") ||
    text.includes("how long")
  );
}

async function persistReplyEnrichment(input: {
  message: EnrichedGmailMessage;
  blocked?: boolean;
  recommendedNextStep: string;
  target?: TargetRecord | null;
}) {
  const target = input.target ?? (input.message.matchedTargetId ? await getTarget(input.message.matchedTargetId) : null);

  if (!target) {
    return null;
  }

  return updateTarget(target.id, {
    latestReplySummary: summarizeInboundReply(input.message),
    latestReplyCategory: input.message.replyCategory,
    needsFounderReview: inferNeedsFounderReview({
      message: input.message,
      target,
      blocked: input.blocked,
      lowConfidence: input.message.matchConfidence === "low" || input.message.matchConfidence === "none",
    }),
    pilotLikelihood: inferPilotLikelihood(input.message),
    recommendedNextStep: input.recommendedNextStep,
    lastMeaningfulInboundAt: input.message.internalDate,
    lastReplyContactRoute: input.message.fromEmail,
  });
}

function buildApprovalDraftPreview(message: EnrichedGmailMessage, target: TargetRecord, override?: { subject?: string; body: string }) {
  if (override) {
    return override;
  }

  const playbook = buildInboxReplyPlaybook({
    category: message.replyCategory,
    target: {
      name: target.name,
      whyFit: target.whyFit,
      utilityTerritory: target.leadQualification?.utilityTerritory ?? target.defaultUtilityTerritory,
      teamSize: target.leadQualification?.teamSize,
      monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
      biggestBlocker: target.leadQualification?.biggestBlocker,
    },
    message: {
      fromName: message.fromName,
      fromEmail: message.fromEmail,
    },
  });
  const candidate = playbook.find((item) => item.subject || item.body) ?? playbook[0];

  return candidate
    ? {
        subject: candidate.subject,
        body: candidate.body,
      }
    : undefined;
}

function buildAttachmentSummaries(message: EnrichedGmailMessage) {
  return (message.attachments ?? []).map((attachment) => ({
    filename: attachment.filename,
    mimeType: attachment.mimeType,
    size: attachment.size,
  }));
}

function packetRoleForFilename(filename: string) {
  const normalized = filename.toLowerCase();

  if (
    normalized.includes("reject") ||
    normalized.includes("correct") ||
    normalized.includes("correction")
  ) {
    return {
      role: "corrected_example" as const,
      rationale: "Filename suggests a rejected or corrected packet example.",
    };
  }

  if (
    normalized.includes("approved") ||
    normalized.includes("complete") ||
    normalized.includes("good")
  ) {
    return {
      role: "approved_example" as const,
      rationale: "Filename suggests a clean or approved packet example.",
    };
  }

  return {
    role: "unknown" as const,
    rationale: "Filename alone does not clearly indicate approved versus corrected proof.",
  };
}

function hasPacketReviewNotice(target: TargetRecord) {
  return (target.communications ?? []).some(
    (entry) =>
      entry.direction === "outbound" &&
      entry.channel === "email" &&
      [
        "prospect_packet_examples_request",
        "prospect_send_checklist",
        "prospect_packet_examples_followup",
      ].includes(entry.templateId ?? ""),
  );
}

function hasExplicitRedactionLanguage(message: EnrichedGmailMessage) {
  const text = [message.subject, message.snippet, message.textBody]
    .filter(Boolean)
    .join(" \n ")
    .toLowerCase();

  return (
    text.includes("redacted") ||
    text.includes("authorized to share") ||
    text.includes("ok to share") ||
    text.includes("okay to share") ||
    text.includes("permission to share") ||
    text.includes("you can review these")
  );
}

function mentionsUnredactedRisk(message: EnrichedGmailMessage) {
  const text = [message.subject, message.snippet, message.textBody]
    .filter(Boolean)
    .join(" \n ")
    .toLowerCase();

  return (
    text.includes("unredacted") ||
    text.includes("full packet") ||
    text.includes("full file") ||
    text.includes("contains homeowner info") ||
    text.includes("contains pii") ||
    text.includes("not redacted")
  );
}

function evaluatePacketIntakeGuard(message: EnrichedGmailMessage, target: TargetRecord) {
  const priorNotice = hasPacketReviewNotice(target);
  const explicitRedactionLanguage = hasExplicitRedactionLanguage(message);
  const suspiciousUnredactedLanguage = mentionsUnredactedRisk(message);
  const decision = evaluatePacketHandlingPolicy({
    target,
    declaredUnredacted: suspiciousUnredactedLanguage,
    contextLabel: "this packet-example reply",
  });

  if (!decision.allowed) {
    return {
      allowed: false,
      reason: suspiciousUnredactedLanguage
        ? "This reply hints that the files may be unredacted. Do not auto-import or summarize them until sender authority and the signed DPA / unredacted-file approval path are confirmed."
        : decision.reason,
      guardSummary:
        suspiciousUnredactedLanguage && decision.code !== "allowed"
          ? "Potential unredacted-file risk detected, but target-level unredacted processing approval is not fully on file."
          : decision.summary,
    };
  }

  if (!priorNotice && !explicitRedactionLanguage) {
    return {
      allowed: true,
      reason:
        "Target-level sender authority and redacted-example approval are already on file, so packet import can continue without waiting for this reply to restate the policy.",
      guardSummary: "Target-level packet handling permissions are already recorded for this account.",
    };
  }

  return {
    allowed: true,
    reason:
      "Packet handling permissions are already on file, and the email context still reflects the redacted packet-review boundary.",
    guardSummary:
      explicitRedactionLanguage && !priorNotice
        ? "Target-level permissions are on file and the reply restated the redaction / authorization boundary."
        : "Existing packet-review notice and target-level permissions are both on file.",
  };
}

async function buildPacketIntakeSummary(input: {
  gmailMessageId: string;
  targetId: string;
  reviewJobId: string;
  importedCount: number;
  duplicateCount: number;
  importStatus:
    | "not_requested"
    | "no_attachments"
    | "imported"
    | "duplicate_only"
    | "failed";
}) {
  const summary = await getReviewCopilotSummary(input.reviewJobId);

  if (summary?.packetIntake?.gmailMessageId === input.gmailMessageId) {
    return summary.packetIntake;
  }

  const { getJobRecord } = await import("@/lib/rebate-store");
  const record = await getJobRecord(input.reviewJobId);

  if (!record) {
    throw new Error("Review job not found for packet-intake summary.");
  }

  const importedFiles = (record.assets ?? [])
    .slice()
    .sort((left, right) => new Date(right.uploadedAt).getTime() - new Date(left.uploadedAt).getTime())
    .slice(0, Math.max(input.importedCount, 2))
    .map((asset) => ({
      assetId: asset.id,
      filename: asset.filename,
      classification: asset.classification,
      validationStatus: asset.validationStatus,
    }));
  const likelyPacketRoles = importedFiles.map((file) => ({
    filename: file.filename,
    ...packetRoleForFilename(file.filename),
  }));
  const suspectedApprovedExample =
    likelyPacketRoles.find((item) => item.role === "approved_example")?.filename ??
    importedFiles[0]?.filename;
  const suspectedCorrectedExample =
    likelyPacketRoles.find((item) => item.role === "corrected_example")?.filename;

  const blockingQuestions = [
    suspectedApprovedExample ? "" : "Which uploaded file is the clean approved example?",
    suspectedCorrectedExample ? "" : "Which uploaded file best shows a rejected or corrected packet?",
    input.duplicateCount > 0
      ? `${input.duplicateCount} file(s) were duplicates. Confirm the review job already has the right versions.`
      : "",
    importedFiles.length < 2 ? "There are fewer than 2 imported files. Confirm the office sent both packet examples." : "",
  ].filter(Boolean);

  return {
    jobId: input.reviewJobId,
    targetId: input.targetId,
    gmailMessageId: input.gmailMessageId,
    createdAt: new Date().toISOString(),
    importOutcome:
      input.importStatus === "failed"
        ? "failed_import"
        : input.importStatus === "no_attachments"
          ? "no_attachments"
          : input.importedCount > 0
            ? "imported"
            : input.duplicateCount > 0
              ? "duplicate_only"
              : "approval_required",
    attachmentCount: input.importedCount,
    importedFiles,
    likelyPacketRoles,
    suspectedApprovedExample,
    suspectedCorrectedExample,
    blockingQuestions,
  } satisfies PacketIntakeSummary;
}

async function processChecklistRequest(message: EnrichedGmailMessage) {
  const target = await getTarget(message.matchedTargetId!);
  const draft = await queueGmailInboxReplyDraft({
    messageId: message.id,
    targetId: message.matchedTargetId!,
    step: "send_checklist",
  });
  const routeState = target ? buildRouteWarning(target.contacts, message.fromEmail) : null;

  await persistReplyEnrichment({
    message,
    target,
    recommendedNextStep:
      "Approve the checklist reply draft, then watch for packet examples or a direct office follow-up.",
  });

  return appendAutomationEvent({
    type: "reply_autopilot",
    targetId: message.matchedTargetId ?? undefined,
    gmailMessageId: message.id,
    communicationId: draft.communicationId,
    source: `gmail:${message.id}`,
    status: "approval_required",
    requiresApproval: true,
    approvalState: "pending",
    inputSummary: `Checklist request from ${message.fromEmail}`,
    resultSummary:
      "Queued the short packet checklist draft. Human approval is still required before anything is sent.",
    detailHref: message.matchedTargetId ? `/ops/targets/${message.matchedTargetId}` : undefined,
    draftPreview: target ? buildApprovalDraftPreview(message, target) : undefined,
    attachmentSummaries: buildAttachmentSummaries(message),
    operatorHints: [
      "Confirm the contact route still belongs to the office owner for rebate paperwork.",
      "If packet examples arrive directly, move the thread into packet review instead of sending another broad explanation.",
    ],
    decisionConfidence: determineConfidenceValue(message),
    recommendedStage: target ? inferRecommendedStage(message, target) : undefined,
    pilotLikelihood: inferPilotLikelihood(message),
    targetRouteQuality: routeState?.routeQuality ?? undefined,
    templateId: "prospect_send_checklist",
  });
}

async function processPacketExamples(message: EnrichedGmailMessage) {
  const target = await getTarget(message.matchedTargetId!);

  if (!target) {
    return appendAutomationEvent({
      type: "reply_autopilot",
      targetId: message.matchedTargetId ?? undefined,
      gmailMessageId: message.id,
      source: `gmail:${message.id}:packet-guard`,
      status: "blocked",
      requiresApproval: true,
      approvalState: "pending",
      inputSummary: `Packet-example reply from ${message.fromEmail}`,
      resultSummary:
        "Autopilot could not load the matched target record, so packet import was blocked for manual review.",
      detailHref: "/ops/outbound/inbox",
    });
  }

  const packetGuard = evaluatePacketIntakeGuard(message, target);
  const routeState = buildRouteWarning(target.contacts, message.fromEmail);

  if (!packetGuard.allowed) {
    await persistReplyEnrichment({
      message,
      target,
      blocked: true,
      recommendedNextStep:
        "Review packet-handling permissions, confirm redaction / authorization, then decide whether to import the attachments manually.",
    });

    await appendAutomationEvent({
      type: "packet_intake",
      targetId: message.matchedTargetId ?? undefined,
      gmailMessageId: message.id,
      source: `gmail:${message.id}:packet-guard`,
      status: "blocked",
      requiresApproval: true,
      approvalState: "pending",
      inputSummary: `Packet-example reply from ${message.fromEmail}`,
      resultSummary: packetGuard.reason,
      detailHref: `/ops/outbound/inbox`,
      error: packetGuard.guardSummary,
      attachmentSummaries: buildAttachmentSummaries(message),
      packetIntake: {
        jobId: "",
        targetId: message.matchedTargetId ?? undefined,
        gmailMessageId: message.id,
        createdAt: new Date().toISOString(),
        importOutcome: "approval_required",
        attachmentCount: message.attachmentCount,
        importedFiles: buildAttachmentSummaries(message),
        likelyPacketRoles: buildAttachmentSummaries(message).map((file) => ({
          filename: file.filename,
          ...packetRoleForFilename(file.filename),
        })),
        blockingQuestions: [packetGuard.guardSummary],
      },
      decisionConfidence: determineConfidenceValue(message),
      pilotLikelihood: inferPilotLikelihood(message),
      targetRouteQuality: routeState.routeQuality ?? undefined,
    });

    return appendAutomationEvent({
      type: "reply_autopilot",
      targetId: message.matchedTargetId ?? undefined,
      gmailMessageId: message.id,
      source: `gmail:${message.id}:ack`,
      status: "approval_required",
      requiresApproval: true,
      approvalState: "pending",
      inputSummary: `Packet examples held for approval from ${message.fromEmail}`,
      resultSummary:
        "Attachments were not imported automatically because redaction / authorization needs a human check first.",
      detailHref: `/ops/outbound/inbox`,
      attachmentSummaries: buildAttachmentSummaries(message),
      draftPreview: {
        subject: `Re: ${message.subject || "packet examples"}`,
        body:
          "Thanks for sending these over. I want to keep the review boundary tight before I process the files. Once I confirm the sharing and redaction path on our side, I can reply with the next step.",
      },
      operatorHints: [
        packetGuard.guardSummary,
        "If the files are unredacted, confirm unredacted approval and DPA coverage before import.",
      ],
      decisionConfidence: determineConfidenceValue(message),
      recommendedStage: inferRecommendedStage(message, target),
      pilotLikelihood: inferPilotLikelihood(message),
      targetRouteQuality: routeState.routeQuality ?? undefined,
    });
  }

  const triage = await triageGmailInboxMessage({
    messageId: message.id,
    targetId: message.matchedTargetId!,
    action: "log_packet_examples",
    saveAttachments: true,
  });
  const detailHref =
    triage.reviewJobHref ??
    (message.matchedTargetId ? `/ops/targets/${message.matchedTargetId}` : undefined);

  const packetIntake =
    triage.reviewJobId && triage.importStatus !== "failed"
      ? await buildPacketIntakeSummary({
          gmailMessageId: message.id,
          targetId: message.matchedTargetId!,
          reviewJobId: triage.reviewJobId,
          importedCount: triage.importedCount ?? 0,
          duplicateCount: triage.duplicateCount ?? 0,
          importStatus: triage.importStatus,
        })
      : undefined;

  if (triage.reviewJobId) {
    await generateReviewCopilotSummary(triage.reviewJobId, {
      targetId: message.matchedTargetId ?? undefined,
      packetIntake,
    });
  }

  const reviewCopilot = triage.reviewJobId
    ? await getReviewCopilotSummary(triage.reviewJobId)
    : null;

  await persistReplyEnrichment({
    message,
    target,
    recommendedNextStep:
      reviewCopilot?.recommendedNextActions[0] ??
      "Review the imported packet examples, confirm the clean proof pair, and approve the acknowledgment draft.",
  });

  await appendAutomationEvent({
    type: "packet_intake",
    targetId: message.matchedTargetId ?? undefined,
    jobId: triage.reviewJobId ?? undefined,
    gmailMessageId: message.id,
    source: `gmail:${message.id}`,
    status: triage.importStatus === "failed" ? "failed" : "executed",
    executedAt: new Date().toISOString(),
    requiresApproval: false,
    approvalState: "not_required",
    inputSummary: `Packet-example reply from ${message.fromEmail}`,
    resultSummary:
      triage.importStatus === "imported"
        ? `Imported ${triage.importedCount ?? 0} file(s) into review. ${packetGuard.guardSummary}`
        : triage.importStatus === "duplicate_only"
          ? `The attached files were already in review, so RebateOps linked you back to the existing review lane instead of importing duplicates. ${packetGuard.guardSummary}`
        : triage.importStatus === "no_attachments"
          ? "Reply logged, but no attachments were found."
          : triage.importError || "Packet import failed and needs retry.",
      detailHref,
      error: triage.importStatus === "failed" ? triage.importError || "Packet import failed." : undefined,
      attachmentSummaries: buildAttachmentSummaries(message),
      packetIntake,
      operatorHints:
        triage.importStatus === "imported"
        ? [
            `Imported ${triage.importedCount ?? 0} attachment(s) into ${triage.reviewJobId}.`,
            packetGuard.guardSummary,
          ]
        : triage.importStatus === "duplicate_only"
          ? [
              `The attachments were already present in ${triage.reviewJobId}, so no duplicate files were imported.`,
              "Open the existing review job and decide whether the acknowledgment draft should still go out.",
            ]
        : undefined,
    decisionConfidence: determineConfidenceValue(message),
    recommendedStage: inferRecommendedStage(message, target),
    pilotLikelihood: inferPilotLikelihood(message),
    targetRouteQuality: routeState.routeQuality ?? undefined,
  });

  return appendAutomationEvent({
    type: "reply_autopilot",
    targetId: message.matchedTargetId ?? undefined,
    jobId: triage.reviewJobId ?? undefined,
    gmailMessageId: message.id,
    source: `gmail:${message.id}:ack`,
    status: "approval_required",
    requiresApproval: true,
    approvalState: "pending",
    inputSummary: `Packet examples imported from ${message.fromEmail}`,
    resultSummary:
      triage.reviewJobId
        ? "Review copilot summary is ready. Human approval is still required before any acknowledgment or walkthrough invite is sent."
        : "Packet reply was logged, but a human still needs to decide the acknowledgment path.",
    detailHref,
    attachmentSummaries: buildAttachmentSummaries(message),
    packetIntake,
    draftPreview: {
      subject: `Re: ${message.subject || "packet examples"}`,
      body: reviewCopilot?.recommendedNextActions[0]
        ? `Thanks for sending these examples over. I have them staged for review on my side. The first thing I want to confirm is ${reviewCopilot.recommendedNextActions[0].replace(/\.$/, "").toLowerCase()}. Once that is clear, I can send a tight next-step note.`
        : "Thanks for sending these examples over. I have them staged for review on my side and can send a tight next-step note once I confirm which packet is the clean proof set.",
    },
    operatorHints: [
      ...(packetIntake?.blockingQuestions ?? []),
      ...(reviewCopilot?.likelyBlockerCategories?.map(
        (category) => `Likely blocker: ${category}.`,
      ) ?? []),
    ].slice(0, 4),
    decisionConfidence: determineConfidenceValue(message),
    recommendedStage: inferRecommendedStage(message, target),
    pilotLikelihood: inferPilotLikelihood(message),
    targetRouteQuality: routeState.routeQuality ?? undefined,
  });
}

async function processWrongContact(message: EnrichedGmailMessage) {
  const target = await getTarget(message.matchedTargetId!);
  await triageGmailInboxMessage({
    messageId: message.id,
    targetId: message.matchedTargetId!,
    action: "log_wrong_contact",
  });

  await persistReplyEnrichment({
    message,
    target,
    recommendedNextStep:
      "Log the suppressive outcome, update the target if a better owner is provided, and only send a courtesy redirect if it helps route you to the correct office contact.",
  });
  const routeState = target ? buildRouteWarning(target.contacts, message.fromEmail) : null;

  return appendAutomationEvent({
    type: "reply_autopilot",
    targetId: message.matchedTargetId ?? undefined,
    gmailMessageId: message.id,
    source: `gmail:${message.id}`,
    status: "executed",
    executedAt: new Date().toISOString(),
    requiresApproval: false,
    approvalState: "not_required",
    inputSummary: `Wrong-contact reply from ${message.fromEmail}`,
    resultSummary: "Logged the wrong-contact reply and kept the conversation out of the follow-up lane.",
    detailHref: message.matchedTargetId ? `/ops/targets/${message.matchedTargetId}` : undefined,
    draftPreview: target ? buildApprovalDraftPreview(message, target) : undefined,
    attachmentSummaries: buildAttachmentSummaries(message),
    operatorHints: [
      "Update the saved route if they provide a better office owner or dispatcher.",
      "Do not keep this target in auto-follow-up without a corrected contact route.",
    ],
    decisionConfidence: determineConfidenceValue(message),
    recommendedStage: target ? inferRecommendedStage(message, target) : undefined,
    pilotLikelihood: inferPilotLikelihood(message),
    targetRouteQuality: routeState?.routeQuality ?? undefined,
  });
}

async function processNotInterested(message: EnrichedGmailMessage) {
  const target = await getTarget(message.matchedTargetId!);
  await triageGmailInboxMessage({
    messageId: message.id,
    targetId: message.matchedTargetId!,
    action: "mark_no_fit",
  });
  await persistReplyEnrichment({
    message,
    target,
    recommendedNextStep:
      "Keep the account out of active follow-up unless the reply clearly sounds temporary or conditional.",
  });
  const routeState = target ? buildRouteWarning(target.contacts, message.fromEmail) : null;

  return appendAutomationEvent({
    type: "reply_autopilot",
    targetId: message.matchedTargetId ?? undefined,
    gmailMessageId: message.id,
    source: `gmail:${message.id}`,
    status: "executed",
    executedAt: new Date().toISOString(),
    requiresApproval: false,
    approvalState: "not_required",
    inputSummary: `Not-interested reply from ${message.fromEmail}`,
    resultSummary: "Logged the clear no-fit response and removed the target from the active follow-up path.",
    detailHref: message.matchedTargetId ? `/ops/targets/${message.matchedTargetId}` : undefined,
    draftPreview: target ? buildApprovalDraftPreview(message, target) : undefined,
    attachmentSummaries: buildAttachmentSummaries(message),
    operatorHints: [
      "Do not push a second outbound ask unless the reply sounds explicitly temporary.",
    ],
    decisionConfidence: determineConfidenceValue(message),
    recommendedStage: target ? inferRecommendedStage(message, target) : undefined,
    pilotLikelihood: inferPilotLikelihood(message),
    targetRouteQuality: routeState?.routeQuality ?? undefined,
  });
}

async function processInterested(message: EnrichedGmailMessage) {
  const target = await getTarget(message.matchedTargetId!);
  let communicationId: string | undefined;

  if (message.reviewJobHref) {
    const draft = await queueGmailInboxReplyDraft({
      messageId: message.id,
      targetId: message.matchedTargetId!,
      step: "invite_walkthrough",
    });
    communicationId = draft.communicationId;
  }
  await persistReplyEnrichment({
    message,
    target,
    recommendedNextStep:
      communicationId
        ? "Review and approve the walkthrough invite draft, then move the account into the live packet-review lane."
        : "Choose whether this reply should get the checklist, packet-example ask, or a short walkthrough invite.",
  });
  const routeState = target ? buildRouteWarning(target.contacts, message.fromEmail) : null;

  return appendAutomationEvent({
    type: "reply_autopilot",
    targetId: message.matchedTargetId ?? undefined,
    gmailMessageId: message.id,
    communicationId,
    source: `gmail:${message.id}`,
    status: "approval_required",
    requiresApproval: true,
    approvalState: "pending",
    inputSummary: `Interested reply from ${message.fromEmail}`,
    resultSummary: communicationId
      ? "Queued a walkthrough draft automatically. Human approval is still required before sending it."
      : "This reply looks interested, but it still needs a human to choose the next response.",
    detailHref:
      message.reviewJobHref ??
      (message.matchedTargetId ? `/ops/targets/${message.matchedTargetId}` : undefined),
    draftPreview: target ? buildApprovalDraftPreview(message, target) : undefined,
    attachmentSummaries: buildAttachmentSummaries(message),
    operatorHints: [
      "Keep the reply narrow: either walkthrough, checklist, or packet examples, not all three.",
      "If commercial or timing questions are buried in the note, answer them directly before broadening the ask.",
    ],
    decisionConfidence: determineConfidenceValue(message),
    recommendedStage: target ? inferRecommendedStage(message, target) : undefined,
    pilotLikelihood: inferPilotLikelihood(message),
    targetRouteQuality: routeState?.routeQuality ?? undefined,
    templateId: communicationId ? "prospect_walkthrough_invite" : undefined,
  });
}

export async function runReplyAutopilot() {
  const automation = await getAutomationState();

  if (!automation.enabled || !automation.capabilities.replyAutopilot) {
    return {
      processed: 0,
      executed: 0,
      approvals: 0,
      blocked: 0,
      skipped: 1,
      reason: "reply_autopilot_disabled",
    };
  }

  const messages = await listEnrichedGmailInboxMessages({
    maxResults: automation.thresholds.replyAutopilotMaxMessages,
    unreadOnly: true,
  });
  const settings = await getOutboundSettings();
  let processed = 0;
  let executed = 0;
  let approvals = 0;
  let blocked = 0;
  let skipped = 0;

  for (const message of messages) {
    const existing = await findLatestAutomationEvent(
      (event) =>
        event.gmailMessageId === message.id &&
        (event.type === "reply_autopilot" || event.type === "packet_intake"),
    );

    if (existing) {
      skipped += 1;
      continue;
    }

    processed += 1;

    if (shouldIgnoreInboxSender(message.fromEmail, settings)) {
      skipped += 1;
      await appendAutomationEvent({
        type: "reply_autopilot",
        gmailMessageId: message.id,
        source: `gmail:${message.id}`,
        status: "skipped",
        requiresApproval: false,
        approvalState: "not_required",
        inputSummary: `Ignored non-actionable inbound message from ${message.fromEmail}`,
        resultSummary:
          "This sender looks like a system-generated or self-test route, so reply autopilot left it out of the approval queue.",
        attachmentSummaries: buildAttachmentSummaries(message),
        decisionConfidence: determineConfidenceValue(message),
      });
      continue;
    }

    if (!message.matchedTargetId) {
      blocked += 1;
      await appendAutomationEvent({
        type: "reply_autopilot",
        gmailMessageId: message.id,
        source: `gmail:${message.id}`,
        status: "blocked",
        requiresApproval: true,
        approvalState: "pending",
        inputSummary: `Unmatched inbound reply from ${message.fromEmail}`,
        resultSummary: "This reply needs a target match before automation can do anything safe.",
        attachmentSummaries: buildAttachmentSummaries(message),
        decisionConfidence: determineConfidenceValue(message),
      });
      continue;
    }

    const matchedTarget = await getTarget(message.matchedTargetId);

    const confidence = determineConfidenceValue(message);
    const approvalThreshold = automation.thresholds.targetMatchApprovalThreshold;
    const highConfidence = confidence >= approvalThreshold;

    if (!highConfidence && message.replyCategory !== "packet_examples") {
      await persistReplyEnrichment({
        message,
        target: matchedTarget,
        blocked: true,
        recommendedNextStep:
          "Confirm the target match first, then decide whether this should become a checklist reply, packet-review lane, or a clean no-fit log.",
      });
      approvals += 1;
      await appendAutomationEvent({
        type: "reply_autopilot",
        targetId: message.matchedTargetId,
        gmailMessageId: message.id,
        source: `gmail:${message.id}`,
        status: "approval_required",
        requiresApproval: true,
        approvalState: "pending",
        inputSummary: `${message.replyCategoryLabel} reply from ${message.fromEmail}`,
        resultSummary: `Autopilot paused because match confidence is ${message.matchConfidence}. A human should confirm the target before acting.`,
        detailHref: `/ops/outbound/inbox`,
        draftPreview: matchedTarget
          ? buildApprovalDraftPreview(message, matchedTarget)
          : undefined,
        attachmentSummaries: buildAttachmentSummaries(message),
        operatorHints: [
          message.matchExplanation,
          "Low-confidence matches should be confirmed before any reply or packet import.",
        ],
        decisionConfidence: confidence,
        recommendedStage: matchedTarget
          ? inferRecommendedStage(message, matchedTarget)
          : undefined,
        pilotLikelihood: inferPilotLikelihood(message),
        targetRouteQuality: matchedTarget
          ? buildRouteWarning(matchedTarget.contacts, message.fromEmail).routeQuality ?? undefined
          : undefined,
      });
      continue;
    }

    if (message.replyCategory === "checklist_request") {
      await processChecklistRequest(message);
      executed += 1;
      continue;
    }

    if (message.replyCategory === "packet_examples") {
      await processPacketExamples(message);
      executed += 1;
      approvals += 1;
      continue;
    }

    if (message.replyCategory === "wrong_contact") {
      await processWrongContact(message);
      executed += 1;
      continue;
    }

    if (message.replyCategory === "not_interested") {
      await processNotInterested(message);
      executed += 1;
      continue;
    }

    if (message.replyCategory === "interested") {
      await processInterested(message);
      approvals += 1;
      continue;
    }

    approvals += 1;
    await persistReplyEnrichment({
      message,
      target: matchedTarget,
      blocked: true,
      recommendedNextStep:
        "Review the thread manually and choose one narrow next step before the conversation sprawls.",
    });
    await appendAutomationEvent({
      type: "reply_autopilot",
      targetId: message.matchedTargetId,
      gmailMessageId: message.id,
      source: `gmail:${message.id}`,
      status: "approval_required",
      requiresApproval: true,
      approvalState: "pending",
      inputSummary: `Manual-review reply from ${message.fromEmail}`,
      resultSummary: "Autopilot could not safely classify this reply beyond needs-review. A human should choose the next step.",
      detailHref: `/ops/outbound/inbox`,
      draftPreview: matchedTarget ? buildApprovalDraftPreview(message, matchedTarget) : undefined,
      attachmentSummaries: buildAttachmentSummaries(message),
      operatorHints: [
        message.matchExplanation,
        "If the reply is only partially interested, keep the response to one next action.",
      ],
      decisionConfidence: confidence,
      recommendedStage: matchedTarget
        ? inferRecommendedStage(message, matchedTarget)
        : undefined,
      pilotLikelihood: inferPilotLikelihood(message),
      targetRouteQuality: matchedTarget
        ? buildRouteWarning(matchedTarget.contacts, message.fromEmail).routeQuality ?? undefined
        : undefined,
    });
  }

  return { processed, executed, approvals, blocked, skipped };
}

function buildFollowupDueAt(sentAt: string, delayHours: number) {
  return addHours(sentAt, delayHours);
}

function hasInboundReplyAfter(target: TargetRecord, sentAt: string) {
  return (target.communications ?? []).some(
    (entry) =>
      entry.direction === "inbound" &&
      entry.channel === "email" &&
      new Date(entry.at).getTime() > new Date(sentAt).getTime(),
  );
}

function hasOpenFollowupDraft(target: TargetRecord) {
  return (target.communications ?? []).some(
    (entry) =>
      entry.templateId === "prospect_packet_examples_followup" &&
      entry.direction === "outbound" &&
      entry.sendState !== "failed" &&
      entry.sendState !== "sent",
  );
}

function countAutomaticFollowups(target: TargetRecord, afterSentAt?: string) {
  return (target.communications ?? []).filter(
    (entry) =>
      entry.direction === "outbound" &&
      entry.channel === "email" &&
      entry.templateId === "prospect_packet_examples_followup" &&
      (!afterSentAt || new Date(entry.at).getTime() > new Date(afterSentAt).getTime()),
  ).length;
}

function hasPendingApprovalForTarget(targetId: string, approvalQueue: Awaited<ReturnType<typeof listApprovalRequiredAutomationEvents>>) {
  return approvalQueue.some((event) => event.targetId === targetId);
}

function hasUnresolvedFailedOutbound(target: TargetRecord, sentAt: string) {
  return (target.communications ?? []).some(
    (entry) =>
      entry.direction === "outbound" &&
      entry.channel === "email" &&
      entry.sendState === "failed" &&
      new Date(entry.at).getTime() >= new Date(sentAt).getTime(),
  );
}

function buildFollowupBody() {
  const template = getTemplateById("prospect_packet_examples_followup");
  return {
    subject: template?.subject ?? "Still open to a free packet review?",
    body: template?.body ?? "Following up in case the first note got buried.",
  };
}

export async function runFollowupAutopilot() {
  const automation = await getAutomationState();

  if (!automation.enabled || !automation.capabilities.followupAutopilot) {
    return {
      scanned: 0,
      drafted: 0,
      suppressed: 0,
      skipped: 1,
      reason: "followup_autopilot_disabled",
    };
  }

  const targets = await listTargets();
  const approvalQueue = await listApprovalRequiredAutomationEvents();
  const launchState = await getOutreachLaunchState();
  let scanned = 0;
  let drafted = 0;
  let suppressed = 0;

  for (const target of targets) {
    const candidate = [...(target.communications ?? [])]
      .reverse()
      .find(
        (entry) =>
          entry.direction === "outbound" &&
          entry.channel === "email" &&
          entry.sendState === "sent" &&
          (entry.autopilotEligible ?? entry.templateId === "prospect_packet_examples_request"),
      );

    if (!candidate) {
      continue;
    }

    scanned += 1;

    const dueAt = candidate.followupDueAt ?? buildFollowupDueAt(candidate.at, automation.followupPolicy.delayHours);

    if (!candidate.followupDueAt) {
      await updateTarget(target.id, {
        communicationUpdate: {
          id: candidate.id,
          followupDueAt: dueAt,
        },
      });
    }

    let suppressionReason = "";

    if (automation.followupPolicy.maxAutomaticFollowups <= 0) {
      suppressionReason = "Automatic follow-ups are disabled by policy.";
    } else if (
      automation.followupPolicy.autoSendFirstFollowup &&
      launchState.status === "draft" &&
      launchState.waveItems.length > 0
    ) {
      suppressionReason =
        "Automatic first follow-ups stay approval-gated while the current frozen launch wave is still in draft.";
    } else if (target.stage === "interested" || target.stage === "pilot" || target.stage === "lost") {
      suppressionReason = `Target is already in stage ${target.stage}.`;
    } else if (hasInboundReplyAfter(target, candidate.at)) {
      suppressionReason = "A reply arrived after the original outbound send.";
    } else if (!candidate.recipientEndpoint?.trim()) {
      suppressionReason = "The original outbound row does not have a valid email recipient.";
    } else if (hasPendingApprovalForTarget(target.id, approvalQueue)) {
      suppressionReason = "Another automation item is already waiting on approval for this target.";
    } else if (hasOpenFollowupDraft(target)) {
      suppressionReason = "A follow-up draft is already open for this target.";
    } else if (hasUnresolvedFailedOutbound(target, candidate.at)) {
      suppressionReason = "There is a failed outbound email on this target that should be reconciled first.";
    } else if (
      countAutomaticFollowups(target, candidate.at) >= automation.followupPolicy.maxAutomaticFollowups
    ) {
      suppressionReason = "The automatic follow-up limit has already been reached for this target.";
    } else if (candidate.followupAttemptedAt) {
      suppressionReason = "The one allowed automatic follow-up was already prepared.";
    } else if (new Date(dueAt).getTime() > Date.now()) {
      continue;
    }

    if (suppressionReason) {
      suppressed += 1;
      if (candidate.followupSuppressedReason !== suppressionReason) {
        await updateTarget(target.id, {
          communicationUpdate: {
            id: candidate.id,
            followupSuppressedReason: suppressionReason,
          },
        });
      }
      const existingSuppression = await findLatestAutomationEvent(
        (event) =>
          event.type === "followup_autopilot" &&
          event.source === `followup:${target.id}:${candidate.id}:suppressed` &&
          event.resultSummary === `Suppressed automatic follow-up because ${suppressionReason}`,
      );
      if (!existingSuppression) {
        await appendAutomationEvent({
          type: "followup_autopilot",
          targetId: target.id,
          communicationId: candidate.id,
          source: `followup:${target.id}:${candidate.id}:suppressed`,
          status: "skipped",
          executedAt: new Date().toISOString(),
          requiresApproval: false,
          approvalState: "not_required",
          inputSummary: `Suppressed follow-up for ${target.name}.`,
          resultSummary: `Suppressed automatic follow-up because ${suppressionReason}`,
          detailHref: `/ops/targets/${target.id}`,
        });
      }
      continue;
    }

    const followup = buildFollowupBody();
    const requiresApproval = !automation.followupPolicy.autoSendFirstFollowup;
    const created = await updateTarget(target.id, {
      communicationAppend: {
        channel: "email",
        direction: "outbound",
        contact: candidate.contact,
        recipientEndpoint: candidate.recipientEndpoint,
        summary: "Autopilot prepared the first packet-review follow-up.",
        outcome: "waiting",
        actor: "Follow-up autopilot",
        templateId: "prospect_packet_examples_followup",
        subject: followup.subject,
        body: followup.body,
        sendState: requiresApproval ? "draft" : "ready",
        automationSource: "followup_autopilot",
        autopilotEligible: false,
        requiresApproval,
        approvalState: requiresApproval ? "pending" : "not_required",
      },
      communicationUpdate: {
        id: candidate.id,
        followupAttemptedAt: new Date().toISOString(),
      },
    });

    const appended = [...(created?.communications ?? [])]
      .reverse()
      .find((entry) => entry.templateId === "prospect_packet_examples_followup");

    let eventStatus: "approval_required" | "executed" | "failed" = requiresApproval
      ? "approval_required"
      : "executed";
    let resultSummary = requiresApproval
      ? "Drafted the first follow-up and held it for approval instead of sending it blind."
      : "Sent the first automatic follow-up because the autonomy policy allows it.";
    let eventError: string | undefined;

    if (!requiresApproval && appended?.id) {
      try {
        await sendOutboundCommunication({
          scope: "target",
          targetId: target.id,
          communicationId: appended.id,
        });
      } catch (error) {
        eventStatus = "failed";
        eventError = error instanceof Error ? error.message : "Automatic follow-up send failed.";
        resultSummary =
          "Prepared the first follow-up, but the automatic send failed and needs a human retry.";
      }
    }

    drafted += 1;
    await appendAutomationEvent({
      type: "followup_autopilot",
      targetId: target.id,
      communicationId: appended?.id,
      source: `followup:${target.id}:${candidate.id}`,
      status: eventStatus,
      executedAt: eventStatus === "executed" ? new Date().toISOString() : undefined,
      requiresApproval,
      approvalState: requiresApproval ? "pending" : "not_required",
      inputSummary: `Prepared the one allowed automatic follow-up for ${target.name}.`,
      resultSummary,
      detailHref: `/ops/targets/${target.id}`,
      error: eventError,
    });
  }

  return { scanned, drafted, suppressed, skipped: 0 };
}

async function readMailboxReadiness() {
  return fs
    .readFile(mailboxReadinessPath, "utf8")
    .then((contents) => JSON.parse(contents) as { ready?: boolean; issues?: string[] })
    .catch(() => null);
}

async function latestAgentAuditSummary() {
  return getLatestAgentAuditSummary();
}

export async function runWatchdog() {
  const automation = await getAutomationState();

  if (!automation.enabled || !automation.capabilities.watchdogAlerts) {
    const skippedStatus: WatchdogStatus = {
      checkedAt: new Date().toISOString(),
      healthy: true,
      alerts: [],
    };
    await writeWatchdogStatus(skippedStatus);
    return skippedStatus;
  }

  const [runnerStatus, connection, settings, mailboxReadiness, batches, rawApprovalQueue, rawReviewQueue] =
    await Promise.all([
      getAutomationRunnerStatus(),
      getGmailConnection(),
      getOutboundSettings(),
      readMailboxReadiness(),
      listScheduledOutboundBatches(),
      listApprovalRequiredAutomationEvents(),
      listDocumentReviewQueue("pending_validation"),
    ]);
  const approvalQueue = rawApprovalQueue.filter(
    (event) =>
      !isNonActionablePendingApprovalEvent(event, {
        senderEmail: settings.senderEmail,
        replyTo: settings.replyTo,
      }),
  );
  const reviewQueue = rawReviewQueue.filter((row) => !isSyntheticReviewRow(row));
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });

  const alerts: WatchdogStatus["alerts"] = [];
  const now = Date.now();
  const lastHeartbeatAt = runnerStatus.lastHeartbeatAt
    ? new Date(runnerStatus.lastHeartbeatAt).getTime()
    : 0;

  if (
    !runnerStatus.loaded ||
    (lastHeartbeatAt > 0 &&
      now - lastHeartbeatAt >
        automation.thresholds.watchdogHeartbeatStaleMinutes * 60 * 1000)
  ) {
    alerts.push({
      id: "watchdog-scheduler-heartbeat",
      key: "scheduler-heartbeat",
      severity: "critical",
      message:
        runnerStatus.mode === "cloud"
          ? "The hosted automation runner heartbeat is stale."
          : "The scheduled-send daemon heartbeat is stale.",
      detail:
        runnerStatus.mode === "cloud"
          ? "The cloud cron worker has stopped checking for due sends on time. Verify the deployed worker, its cron trigger, and the hosted automation token."
          : "The local scheduler has stopped checking for due sends on time. Keep the Mac awake, logged in, and verify the launchd job is still loaded.",
      detailHref: "/ops/outbound/schedule",
    });
  }

  if (!gmailStatus.isConnected) {
    alerts.push({
      id: "watchdog-gmail-connection",
      key: "gmail-connection",
      severity: "critical",
      message: "Gmail connection is no longer healthy for automation.",
      detail: "Reconnect hello@rebateops.co before relying on reply autopilot or scheduled sends.",
      detailHref: "/ops/outbound/settings",
    });
  }

  if (!mailboxReadiness?.ready) {
    alerts.push({
      id: "watchdog-mailbox-readiness",
      key: "mailbox-readiness",
      severity: "warning",
      message: "Mailbox readiness drifted out of a verified state.",
      detail: mailboxReadiness?.issues?.join(" ") || "Re-run mailbox validation and record the result.",
      detailHref: "/ops/human-gates",
    });
  }

  const overdueBatch = batches.find(
    (batch) =>
      batch.status === "scheduled" && new Date(batch.scheduledFor).getTime() < Date.now() - 5 * 60 * 1000,
  );

  if (overdueBatch) {
    alerts.push({
      id: "watchdog-overdue-batch",
      key: `overdue-batch:${overdueBatch.id}`,
      severity: "critical",
      message: `Scheduled batch "${overdueBatch.label}" is overdue and still not sent.`,
      detail: "The scheduler likely missed its window or the batch is blocked.",
      detailHref: "/ops/outbound/schedule",
    });
  }

  const staleApproval = approvalQueue.find(
    (event) =>
      Date.now() - new Date(event.createdAt).getTime() >
      automation.thresholds.approvalQueueStaleHours * 60 * 60 * 1000,
  );

  if (staleApproval) {
    const staleHours = Math.floor((Date.now() - new Date(staleApproval.createdAt).getTime()) / (60 * 60 * 1000));
    alerts.push({
      id: "watchdog-stale-approval",
      key: `stale-approval:${staleApproval.id}`,
      severity: "warning",
      message: "The automation approval queue has stale items waiting on a human.",
      detail: `${staleApproval.resultSummary} This item has been waiting about ${staleHours} hour(s).`,
      detailHref: staleApproval.detailHref ?? "/ops/automation",
    });
  }

  const staleLiveUpload = reviewQueue.find(
    (row) =>
      Date.now() - new Date(row.uploadedAt).getTime() >
      automation.thresholds.liveUploadDecisionSlaHours * 60 * 60 * 1000,
  );

  if (staleLiveUpload) {
    alerts.push({
      id: "watchdog-stale-live-upload",
      key: `stale-live-upload:${staleLiveUpload.assetId}`,
      severity: "warning",
      message: `Live upload "${staleLiveUpload.filename}" has been waiting too long for a proof decision.`,
      detail: "Pending live proof should not sit without an accept or reject decision.",
      detailHref: staleLiveUpload.detailHref,
    });
  }

  for (const alert of alerts) {
    const existing = await findLatestAutomationEvent(
      (event) =>
        event.type === "watchdog_alert" &&
        event.source === alert.key &&
        event.createdAt.slice(0, 13) === new Date().toISOString().slice(0, 13),
    );

    if (!existing) {
      await appendAutomationEvent({
        type: "watchdog_alert",
        source: alert.key,
        status: alert.severity === "critical" ? "blocked" : "queued",
        requiresApproval: false,
        approvalState: "not_required",
        inputSummary: alert.message,
        resultSummary: alert.detail ?? alert.message,
        detailHref: alert.detailHref,
      });
    }
  }

  const status: WatchdogStatus = {
    checkedAt: new Date().toISOString(),
    healthy: alerts.length === 0,
    alerts,
  };
  await writeWatchdogStatus(status);
  return status;
}

export async function generateFounderDigest(force = false) {
  const automation = await getAutomationState();

  if (!automation.enabled || !automation.capabilities.digestAutopilot) {
    return null;
  }

  const now = new Date();
  const today = formatLocalDate(now);
  const existing = await getLatestFounderDigest();

  if (!force && existing?.date === today) {
    return existing;
  }

  const [events, rawApprovalQueue, rawReviewQueue, batches, watchdogStatus, agentAudit, settings, gmailConnection, latestLearning] = await Promise.all([
    listAutomationEvents(),
    listApprovalRequiredAutomationEvents(),
    listDocumentReviewQueue("pending_validation"),
    listScheduledOutboundBatches(),
    runWatchdog(),
    latestAgentAuditSummary(),
    getOutboundSettings(),
    getGmailConnection(),
    getLatestLearningSnapshot(),
  ]);
  const approvalQueue = rawApprovalQueue.filter(
    (event) =>
      !isNonActionablePendingApprovalEvent(event, {
        senderEmail: settings.senderEmail,
        replyTo: settings.replyTo,
      }),
  );
  const reviewQueue = rawReviewQueue.filter((row) => !isSyntheticReviewRow(row));
  const todayEvents = events.filter((event) => formatLocalDate(new Date(event.createdAt)) === today);
  const recentFailedPacketIntakes = events
    .filter((event) => event.type === "packet_intake" && event.status === "failed")
    .sort(
      (left, right) =>
        new Date(right.executedAt ?? right.createdAt).getTime() -
        new Date(left.executedAt ?? left.createdAt).getTime(),
    )
    .slice(0, 3);
  const scheduledToday = batches.filter(
    (batch) => formatLocalDate(new Date(batch.scheduledFor)) === today,
  );
  const sendsCompletedToday = scheduledToday.reduce(
    (total, batch) => total + batch.results.filter((result) => result.status === "sent").length,
    0,
  );
  const sendsFailedToday = scheduledToday.reduce(
    (total, batch) => total + batch.results.filter((result) => result.status === "failed").length,
    0,
  );
  const jobsNeedingAttention = [
    ...recentFailedPacketIntakes.map((event) => ({
      jobId: event.jobId ?? "packet-intake-failure",
      customer: event.inputSummary,
      reason: event.error || event.resultSummary,
      detailHref: event.detailHref ?? "/ops/outbound/inbox",
      assignedTo: "Operator review",
      nextTouchAt: undefined,
    })),
    ...reviewQueue.slice(0, 4).map((row) => ({
      jobId: row.jobId,
      customer: row.customer,
      reason: row.validationStatus === "pending_real_validation"
        ? "Live upload still needs a proof decision."
        : "Review queue item still needs an operator action.",
      detailHref: row.detailHref,
      assignedTo: row.assignee,
      nextTouchAt: row.nextTouchAt,
    })),
  ].slice(0, 5);
  const staleApprovals = approvalQueue
    .map((event) => ({
      eventId: event.id,
      type: event.type,
      ageHours: Math.max(
        0,
        Math.floor((Date.now() - new Date(event.createdAt).getTime()) / (60 * 60 * 1000)),
      ),
      summary: event.resultSummary,
      detailHref: event.detailHref,
    }))
    .sort((left, right) => right.ageHours - left.ageHours)
    .slice(0, 5);
  const suppressedFollowups = todayEvents
    .filter(
      (event) =>
        event.type === "followup_autopilot" &&
        event.status === "skipped" &&
        event.resultSummary.toLowerCase().includes("suppressed"),
    )
    .map((event) => ({
      targetId: event.targetId,
      targetName: event.inputSummary.replace(/^Suppressed follow-up for /, "").replace(/\.$/, ""),
      reason: event.resultSummary,
      detailHref: event.detailHref ?? "/ops/automation",
    }))
    .slice(0, 5);
  const learningSnapshot = latestLearning ?? (await generateLearningSnapshot());

  if (!latestLearning || latestLearning.generatedAt !== learningSnapshot.generatedAt) {
    await saveLearningSnapshot(learningSnapshot);
  }

  const digestBase: Omit<FounderDigest, "id" | "generatedAt"> = {
    date: today,
    repliesReceived: todayEvents.filter((event) => event.type === "reply_autopilot").length,
    packetExamplesImported: todayEvents.filter((event) => event.type === "packet_intake" && event.status === "executed").length,
    followupsPreparedToday: todayEvents.filter(
      (event) => event.type === "followup_autopilot" && event.status !== "skipped",
    ).length,
    followupsSuppressedToday: todayEvents.filter(
      (event) => event.type === "followup_autopilot" && event.status === "skipped",
    ).length,
    jobsAwaitingProofDecision: reviewQueue.length,
    scheduledSendsDueToday: scheduledToday.length,
    sendsCompletedToday,
    sendsFailedToday,
    approvalQueueCount: approvalQueue.length,
    urgentAlerts: watchdogStatus.alerts,
    approvalsNeeded: approvalQueue.slice(0, 5).map((event) => event.resultSummary),
    staleApprovals,
    suppressedFollowups,
    jobsNeedingAttention,
    latestAgentAudit: agentAudit ?? undefined,
    learningRecommendations: learningSnapshot.recommendations.slice(0, 3),
    deliveryStatus: existing?.date === today ? existing.deliveryStatus : "pending",
    deliveredAt: existing?.date === today ? existing.deliveredAt : undefined,
    deliveryError: existing?.date === today ? existing.deliveryError : undefined,
  };
  const digestAlreadyDeliveredToday =
    existing?.date === today && existing.deliveryStatus === "delivered";
  let deliveryStatus: FounderDigest["deliveryStatus"] = digestBase.deliveryStatus;
  let deliveredAt = digestBase.deliveredAt;
  let deliveryError = digestBase.deliveryError;

  if (digestAlreadyDeliveredToday) {
    deliveryStatus = "delivered";
    deliveryError = undefined;
  } else {
    try {
      const rendered = buildFounderDigestEmail({
        id: existing?.id ?? "pending",
        generatedAt: new Date().toISOString(),
        ...digestBase,
      });
      const gmailStatus = buildGmailConnectionStatus({
        connection: gmailConnection,
        senderEmail: settings.senderEmail,
        replyTo: settings.replyTo,
        sendingDomain: settings.sendingDomain,
      });

      if (!gmailStatus.isConnected) {
        throw new Error("Gmail is not connected for founder digest delivery.");
      }
      const senderEmail = settings.senderEmail || gmailConnection.connectedEmail;

      if (!senderEmail) {
        throw new Error("No sender inbox is configured for founder digest delivery.");
      }

      await sendEmailViaGmail({
        to: senderEmail,
        subject: rendered.subject,
        body: rendered.body,
        senderName: settings.senderName || "RebateOps",
        senderEmail,
        replyTo: settings.replyTo || senderEmail,
      });
      deliveryStatus = "delivered";
      deliveredAt = new Date().toISOString();
      deliveryError = undefined;
    } catch (error) {
      deliveryStatus = "failed";
      deliveryError =
        error instanceof Error ? error.message : "Digest email delivery failed.";
    }
  }

  const saved = await saveFounderDigest({
    ...digestBase,
    deliveryStatus,
    deliveredAt,
    deliveryError,
  });

  await appendAutomationEvent({
    type: "digest",
    source: `digest:${today}`,
    status: deliveryStatus === "failed" ? "failed" : "executed",
    executedAt: new Date().toISOString(),
    requiresApproval: false,
    approvalState: "not_required",
    inputSummary: `Daily founder digest generated for ${today}.`,
    resultSummary:
      digestAlreadyDeliveredToday
        ? `Digest email was skipped because a delivery already exists for ${today}.`
        : `Digest includes ${digestBase.repliesReceived} reply item(s), ${digestBase.packetExamplesImported} packet-import event(s), and ${digestBase.urgentAlerts.length} urgent alert(s). Delivery status: ${deliveryStatus}.`,
    detailHref: "/ops/automation",
    error: deliveryError,
  });

  return saved;
}

export async function runAutomationCycle() {
  const [replyAutopilot, followupAutopilot, watchdogStatus, digest] = await Promise.all([
    runReplyAutopilot(),
    runFollowupAutopilot(),
    runWatchdog(),
    generateFounderDigest(),
  ]);

  return {
    replyAutopilot,
    followupAutopilot,
    watchdogStatus,
    digestGeneratedAt: digest?.generatedAt ?? null,
  };
}

export async function getAutomationLaunchSummary() {
  const watchdogStatus = await runWatchdog();
  const [health, latestDigest] = await Promise.all([
    getAutomationHealthSummary(),
    getLatestFounderDigest(),
  ]);

  return {
    ...health,
    latestDigest,
    watchdogStatus,
  };
}
