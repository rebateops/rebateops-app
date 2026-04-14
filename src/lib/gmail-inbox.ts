import fs from "node:fs/promises";
import path from "node:path";

import {
  getAutomationState,
  listAutomationEvents,
  type AutopilotDecision,
  type AutomationReplyCategory,
} from "@/lib/automation-state";
import {
  buildGmailConnectionStatus,
  createEmailDraftViaGmail,
  downloadGmailMessageAttachments,
  getGmailConnection,
  getGmailMessageSummary,
  listGmailInboxMessages,
  markGmailMessageRead,
  type GmailMessageSummary,
} from "./gmail";
import { getLiveOutboundReadiness } from "./live-outbound";
import { getOutboundSettings } from "./outbound-store";
import { assertPacketHandlingPolicy } from "./packet-handling-policy";
import { deleteJobFiles, importSavedFilesToJob, listEvaluatedJobs } from "./rebate-store";
import { rebateStoreRuntimeDir } from "./runtime-paths";
import { ensureTargetSampleReviewJob } from "./target-job-actions";
import { buildInitialTargetOutreachPayload } from "./target-outreach";
import { getTarget, listTargets, updateTarget } from "./target-store";

export type GmailReplyCategory = AutomationReplyCategory;

export type GmailInboxFilter =
  | "all"
  | "matched"
  | "unmatched"
  | "attachments"
  | "packet_examples"
  | "checklist_request"
  | "interested"
  | "needs_review";

export type EnrichedGmailMessage = GmailMessageSummary & {
  matchedTargetId: string | null;
  matchedTargetName: string | null;
  matchedContactName: string | null;
  matchedTargetStage: string | null;
  linkedJobCount: number;
  reviewJobHref: string | null;
  recentContext: string[];
  replyCategory: GmailReplyCategory;
  replyCategoryLabel: string;
  recommendedAction: string;
  matchReason:
    | "exact_contact_email"
    | "prior_outbound_recipient"
    | "unique_company_domain"
    | "fuzzy_company_name"
    | "none";
  matchConfidence: "high" | "medium" | "low" | "none";
  matchExplanation: string;
  autopilotDecision: AutopilotDecision;
  autopilotStatus:
    | "ready"
    | "approval_required"
    | "executed"
    | "blocked"
    | "failed"
    | "disabled";
};

function messageSuggestsUnredacted(message: Pick<GmailMessageSummary, "subject" | "snippet" | "textBody">) {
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

const attachmentsRuntimeDir = path.join(rebateStoreRuntimeDir, "gmail-attachments");
const replyDraftRegistryPath = path.join(rebateStoreRuntimeDir, "gmail-reply-drafts.json");

type GmailReplyDraftRegistry = Record<
  string,
  {
    createdAt: string;
    draftId: string;
    gmailMessageId: string;
    gmailThreadId: string;
    targetId: string;
    recipientEndpoint: string;
    subject: string;
    templateId: string;
  }
>;

type GmailTargetMatch = {
  targetId: string | null;
  targetName: string | null;
  matchedContactName: string | null;
  reason:
    | "exact_contact_email"
    | "prior_outbound_recipient"
    | "unique_company_domain"
    | "fuzzy_company_name"
    | "none";
  confidence: "high" | "medium" | "low" | "none";
};

function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

async function readReplyDraftRegistry(): Promise<GmailReplyDraftRegistry> {
  await fs.mkdir(rebateStoreRuntimeDir, { recursive: true });
  return fs
    .readFile(replyDraftRegistryPath, "utf8")
    .then((contents) => JSON.parse(contents) as GmailReplyDraftRegistry)
    .catch(() => ({}));
}

async function writeReplyDraftRegistry(next: GmailReplyDraftRegistry) {
  await fs.mkdir(rebateStoreRuntimeDir, { recursive: true });
  await fs.writeFile(replyDraftRegistryPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
}

function normalizeCompanyName(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(inc|llc|ltd|corp|corporation|company|co|group|mechanical|heating|cooling|hvac)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractDomain(email?: string | null) {
  const normalized = email?.trim().toLowerCase() || "";
  const [, domain] = normalized.split("@");
  return domain || "";
}

function isGenericEmailDomain(domain: string) {
  return new Set([
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "hotmail.com",
    "outlook.com",
    "icloud.com",
    "me.com",
    "aol.com",
    "comcast.net",
  ]).has(domain);
}

function classifyReply(message: GmailMessageSummary): GmailReplyCategory {
  const text = normalizeText(
    [message.subject, message.snippet, message.textBody].filter(Boolean).join(" \n "),
  );

  if (
    text.includes("not interested") ||
    text.includes("no thanks") ||
    text.includes("no thank you") ||
    text.includes("remove me") ||
    text.includes("unsubscribe")
  ) {
    return "not_interested";
  }

  if (
    text.includes("wrong person") ||
    text.includes("wrong contact") ||
    text.includes("not the right person")
  ) {
    return "wrong_contact";
  }

  if (
    text.includes("checklist") ||
    text.includes("what do you need") ||
    text.includes("what should i send") ||
    text.includes("what to include")
  ) {
    return "checklist_request";
  }

  if (
    text.includes("interested") ||
    text.includes("sounds good") ||
    text.includes("send details") ||
    text.includes("let's talk") ||
    text.includes("lets talk") ||
    text.includes("happy to")
  ) {
    return "interested";
  }

  if (message.attachmentCount > 0) {
    return "packet_examples";
  }

  return "needs_review";
}

function categoryLabel(category: GmailReplyCategory) {
  switch (category) {
    case "packet_examples":
      return "Packet examples";
    case "checklist_request":
      return "Checklist request";
    case "interested":
      return "Interested";
    case "not_interested":
      return "Not interested";
    case "wrong_contact":
      return "Wrong contact";
    default:
      return "Needs review";
  }
}

function recommendedAction(category: GmailReplyCategory, hasMatch: boolean, attachmentCount: number) {
  if (!hasMatch) {
    return "Open in Gmail and match this sender to a target before logging it.";
  }

  if (category === "packet_examples") {
    return attachmentCount > 0
      ? "Log packet examples and save the attachments for review."
      : "Log the packet-example reply and confirm whether attachments are missing.";
  }

  if (category === "checklist_request") {
    return "Log the checklist request and send the short packet checklist next.";
  }

  if (category === "interested") {
    return "Mark the reply interested and keep the next step narrow.";
  }

  if (category === "not_interested") {
    return "Mark the account as no fit only if the reply is clearly final.";
  }

  if (category === "wrong_contact") {
    return "Log wrong contact and update the saved contact route if a better owner is suggested.";
  }

  return "Review the reply manually and choose the best next operator action.";
}

function autopilotConfidenceForMessage(
  category: GmailReplyCategory,
  matchConfidence: EnrichedGmailMessage["matchConfidence"] | GmailTargetMatch["confidence"],
) {
  const matchScore =
    matchConfidence === "high"
      ? 0.95
      : matchConfidence === "medium"
        ? 0.78
        : matchConfidence === "low"
          ? 0.52
          : 0.15;

  if (category === "needs_review") {
    return Math.max(0.2, matchScore - 0.2);
  }

  return matchScore;
}

function buildAutopilotDecision(input: {
  category: GmailReplyCategory;
  hasMatch: boolean;
  hasReviewJob: boolean;
  attachmentCount: number;
  matchConfidence: GmailTargetMatch["confidence"];
  matchExplanation: string;
}): AutopilotDecision {
  const confidence = autopilotConfidenceForMessage(input.category, input.matchConfidence);

  if (!input.hasMatch) {
    return {
      category: input.category,
      confidence,
      recommendedAction: "Match the sender to a target before automation acts.",
      requiresApproval: true,
      reasoningSummary: "Autopilot is blocked because the sender is not tied to a confident target yet.",
      proposedAction: "review_manually",
    };
  }

  if (input.category === "checklist_request") {
    return {
      category: input.category,
      confidence,
      recommendedAction: "Queue the short checklist reply automatically.",
      requiresApproval: confidence < 0.78,
      reasoningSummary:
        confidence >= 0.78
          ? "Checklist requests are low-risk to prepare automatically once the target match is credible."
          : "The ask is clear, but the target match still needs human confirmation first.",
      proposedAction: "queue_checklist_reply",
    };
  }

  if (input.category === "packet_examples") {
    return {
      category: input.category,
      confidence,
      recommendedAction:
        input.attachmentCount > 0
          ? "Import the attachments into review, then hold the acknowledgment for approval."
          : "Review manually because the reply was tagged as packet examples without attachments.",
      requiresApproval: true,
      reasoningSummary:
        input.attachmentCount > 0
          ? "Packet imports are safe internal work, but the acknowledgment still stays approval-gated."
          : "Without attachments, a human should confirm whether the sender meant to share files or only ask a question.",
      proposedAction:
        input.attachmentCount > 0 ? "log_packet_examples" : "review_manually",
    };
  }

  if (input.category === "interested") {
    return {
      category: input.category,
      confidence,
      recommendedAction: input.hasReviewJob
        ? "Prepare the walkthrough draft, then hold it for approval."
        : "Hold for approval because there is not enough proof-backed context to draft the next step automatically.",
      requiresApproval: true,
      reasoningSummary:
        input.hasReviewJob
          ? "Interest is a meaningful handoff point, so the system can tee up the draft but should not send it unreviewed."
          : "The reply is promising, but a human should decide the next step before any proof-backed language goes out.",
      proposedAction: "mark_interested",
    };
  }

  if (input.category === "wrong_contact") {
    return {
      category: input.category,
      confidence,
      recommendedAction: "Log the wrong-contact reply and keep the account out of the follow-up lane.",
      requiresApproval: confidence < 0.78,
      reasoningSummary:
        confidence >= 0.78
          ? "This is safe to log automatically once the account match is solid."
          : "A human should verify the target before the system logs a wrong-contact outcome.",
      proposedAction: "log_wrong_contact",
    };
  }

  if (input.category === "not_interested") {
    return {
      category: input.category,
      confidence,
      recommendedAction: "Log the no-fit reply only if the target match is high confidence.",
      requiresApproval: confidence < 0.9,
      reasoningSummary:
        confidence >= 0.9
          ? "The response is final enough to remove the target from the active lane."
          : "No-fit outcomes are meaningful, so lower-confidence matches still need a human check.",
      proposedAction: "mark_no_fit",
    };
  }

  return {
    category: input.category,
    confidence,
    recommendedAction: "Leave this reply for human review.",
    requiresApproval: true,
    reasoningSummary: input.matchExplanation,
    proposedAction: "review_manually",
  };
}

function buildAutopilotStatus(input: {
  automationEnabled: boolean;
  existingEventStatus?: "executed" | "approval_required" | "blocked" | "failed" | "queued" | "skipped";
  decision: AutopilotDecision;
}) {
  if (!input.automationEnabled) {
    return "disabled" as const;
  }

  if (input.existingEventStatus === "executed") {
    return "executed" as const;
  }

  if (input.existingEventStatus === "failed") {
    return "failed" as const;
  }

  if (input.existingEventStatus === "blocked") {
    return "blocked" as const;
  }

  if (input.existingEventStatus === "approval_required") {
    return "approval_required" as const;
  }

  return input.decision.requiresApproval ? "approval_required" : "ready";
}

function describeMatch(match: GmailTargetMatch) {
  switch (match.reason) {
    case "exact_contact_email":
      return "Matched by an exact saved contact email.";
    case "prior_outbound_recipient":
      return "Matched by a prior outbound recipient on the account.";
    case "unique_company_domain":
      return "Matched by a unique company email domain already tied to one account.";
    case "fuzzy_company_name":
      return "Matched by a fuzzy company-name comparison. Verify before logging a decisive action.";
    default:
      return "No confident target match yet.";
  }
}

function matchTarget(message: GmailMessageSummary, targets: Awaited<ReturnType<typeof listTargets>>): GmailTargetMatch {
  const senderEmail = message.fromEmail;
  const senderName = normalizeCompanyName(message.fromName);
  const senderDomain = extractDomain(senderEmail);

  const exactEmailTarget =
    targets.find((target) =>
      target.contacts.some((contact) => (contact.email?.trim().toLowerCase() || "") === senderEmail),
    ) ?? null;

  if (exactEmailTarget) {
    const matchedContact =
      exactEmailTarget.contacts.find(
        (contact) => (contact.email?.trim().toLowerCase() || "") === senderEmail,
      ) ?? null;

    return {
      targetId: exactEmailTarget.id,
      targetName: exactEmailTarget.name,
      matchedContactName: matchedContact?.name ?? null,
      reason: "exact_contact_email",
      confidence: "high",
    };
  }

  const communicationTarget =
    targets.find((target) =>
      (target.communications ?? []).some(
        (entry) =>
          (entry.recipientEndpoint?.trim().toLowerCase() || "") === senderEmail ||
          entry.contact.trim().toLowerCase() === senderEmail,
      ),
    ) ?? null;

  if (communicationTarget) {
    return {
      targetId: communicationTarget.id,
      targetName: communicationTarget.name,
      matchedContactName:
        communicationTarget.contacts.find(
          (contact) => (contact.email?.trim().toLowerCase() || "") === senderEmail,
        )?.name ?? null,
      reason: "prior_outbound_recipient",
      confidence: "high",
    };
  }

  if (senderDomain && !isGenericEmailDomain(senderDomain)) {
    const domainTargets = targets.filter((target) =>
      target.contacts.some((contact) => extractDomain(contact.email) === senderDomain),
    );

    if (domainTargets.length === 1) {
      return {
        targetId: domainTargets[0].id,
        targetName: domainTargets[0].name,
        matchedContactName:
          domainTargets[0].contacts.find((contact) => extractDomain(contact.email) === senderDomain)
            ?.name ?? null,
        reason: "unique_company_domain",
        confidence: "medium",
      };
    }
  }

  const fuzzyTarget =
    targets.find((target) => {
      const targetName = normalizeCompanyName(target.name);
      return senderName.length > 5 && targetName.length > 5 && senderName.includes(targetName);
    }) ?? null;

  return {
    targetId: fuzzyTarget?.id ?? null,
    targetName: fuzzyTarget?.name ?? null,
    matchedContactName: fuzzyTarget?.name ?? null,
    reason: fuzzyTarget ? "fuzzy_company_name" : "none",
    confidence: fuzzyTarget ? "low" : "none",
  };
}

function buildRecentContext(target: Awaited<ReturnType<typeof listTargets>>[number]) {
  const communicationContext = (target.communications ?? [])
    .slice()
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
    .slice(0, 2)
    .map(
      (entry) =>
        `${entry.direction === "outbound" ? "Outbound" : "Inbound"} ${entry.channel}: ${entry.summary}`,
    );
  const activityContext = target.activities
    .slice()
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
    .slice(0, 2)
    .map((entry) => entry.body);

  return [...communicationContext, ...activityContext].slice(0, 3);
}

export async function listEnrichedGmailInboxMessages(options?: {
  maxResults?: number;
  unreadOnly?: boolean;
}) {
  const [messages, targets, jobs, automationState, automationEvents] = await Promise.all([
    listGmailInboxMessages(options),
    listTargets(),
    listEvaluatedJobs(),
    getAutomationState(),
    listAutomationEvents(),
  ]);
  return Promise.all(
    messages.map(async (message) => {
      const match = matchTarget(message, targets);
      const replyCategory = classifyReply(message);
      const matchedTarget = match.targetId
        ? targets.find((target) => target.id === match.targetId) ?? null
        : null;
      const linkedJobs = matchedTarget
        ? jobs.filter(
            (job) =>
              job.targetId === matchedTarget.id || matchedTarget.exampleJobIds.includes(job.id),
          )
        : [];
      const reviewJob =
        linkedJobs.find(
          (job) =>
            job.equipment === "Sample packet review" ||
            job.notes.some((note) => note.includes("Sample packet review job.")),
        ) ??
        linkedJobs[0] ??
        null;
      const autopilotDecision = buildAutopilotDecision({
        category: replyCategory,
        hasMatch: Boolean(match.targetId),
        hasReviewJob: Boolean(reviewJob),
        attachmentCount: message.attachmentCount,
        matchConfidence: match.confidence,
        matchExplanation: describeMatch(match),
      });
      const existingAutopilotEvent = automationEvents.find(
        (event) =>
          event.gmailMessageId === message.id &&
          (event.type === "reply_autopilot" || event.type === "packet_intake"),
      );

      return {
        ...message,
        matchedTargetId: match.targetId,
        matchedTargetName: match.targetName,
        matchedContactName: match.matchedContactName,
        matchedTargetStage: matchedTarget?.stage ?? null,
        linkedJobCount: linkedJobs.length,
        reviewJobHref: reviewJob ? `/ops/jobs/${reviewJob.id}` : null,
        recentContext: matchedTarget ? buildRecentContext(matchedTarget) : [],
        replyCategory,
        replyCategoryLabel: categoryLabel(replyCategory),
        recommendedAction: recommendedAction(
          replyCategory,
          Boolean(match.targetId),
          message.attachmentCount,
        ),
        matchReason: match.reason,
        matchConfidence: match.confidence,
        matchExplanation: describeMatch(match),
        autopilotDecision,
        autopilotStatus: buildAutopilotStatus({
          automationEnabled:
            automationState.enabled && automationState.capabilities.replyAutopilot,
          existingEventStatus: existingAutopilotEvent?.status,
          decision: autopilotDecision,
        }),
      } satisfies EnrichedGmailMessage;
    }),
  );
}

export function filterEnrichedGmailInboxMessages(
  messages: EnrichedGmailMessage[],
  filter: GmailInboxFilter,
) {
  if (filter === "matched") {
    return messages.filter((message) => Boolean(message.matchedTargetId));
  }

  if (filter === "unmatched") {
    return messages.filter((message) => !message.matchedTargetId);
  }

  if (filter === "attachments") {
    return messages.filter((message) => message.attachmentCount > 0);
  }

  if (filter === "packet_examples") {
    return messages.filter((message) => message.replyCategory === "packet_examples");
  }

  if (filter === "checklist_request") {
    return messages.filter((message) => message.replyCategory === "checklist_request");
  }

  if (filter === "interested") {
    return messages.filter((message) => message.replyCategory === "interested");
  }

  if (filter === "needs_review") {
    return messages.filter((message) => message.replyCategory === "needs_review");
  }

  return messages;
}

export async function triageGmailInboxMessage(input: {
  messageId: string;
  targetId: string;
  action:
    | "log_checklist_request"
    | "mark_interested"
    | "log_packet_examples"
    | "mark_no_fit"
    | "log_wrong_contact";
  saveAttachments?: boolean;
}) {
  const [target, message] = await Promise.all([
    getTarget(input.targetId),
    getGmailMessageSummary(input.messageId),
  ]);

  if (!target) {
    throw new Error("Target not found for Gmail triage.");
  }

  let nextStage = target.stage;
  let noteAppend = `Reviewed Gmail reply from ${message.from}.`;

  if (input.action === "log_checklist_request") {
    nextStage = target.stage === "lost" ? target.stage : "interested";
    noteAppend = `Gmail reply requested the short packet-example checklist.`;
  }

  if (input.action === "mark_interested") {
    nextStage = target.stage === "lost" ? target.stage : "interested";
    noteAppend = `Gmail reply showed live interest in the packet-example triage.`;
  }

  if (input.action === "log_packet_examples") {
    nextStage = target.stage === "lost" ? target.stage : "interested";
    noteAppend = `Gmail reply included packet-example materials for review.`;
  }

  if (input.action === "mark_no_fit") {
    nextStage = "lost";
    noteAppend = `Gmail reply indicated the account is not interested right now.`;
  }

  if (input.action === "log_wrong_contact") {
    noteAppend = `Gmail reply indicated this is the wrong contact or owner.`;
  }

  let attachmentResult:
    | {
        count: number;
        directory: string;
        reviewJobId?: string;
        reviewJobHref?: string;
        importStatus:
          | "not_requested"
          | "no_attachments"
          | "imported"
          | "duplicate_only"
          | "failed";
        importedCount?: number;
        duplicateCount?: number;
        importedAssetIds?: string[];
        reviewJobCreated?: boolean;
        importError?: string;
      }
    | undefined;

  if (input.saveAttachments) {
    assertPacketHandlingPolicy({
      target,
      declaredUnredacted: messageSuggestsUnredacted(message),
      contextLabel: "this Gmail packet import",
    });

    const attachmentDir = path.join(attachmentsRuntimeDir, input.targetId, input.messageId);
    const saved = await downloadGmailMessageAttachments(input.messageId, attachmentDir);
    attachmentResult = {
      count: saved.savedFiles.length,
      directory: attachmentDir,
      importStatus: saved.savedFiles.length > 0 ? "imported" : "no_attachments",
    };

    if (saved.savedFiles.length > 0) {
      try {
        const reviewJob = await ensureTargetSampleReviewJob(target);
        const importResult = await importSavedFilesToJob(reviewJob.job.id, {
          files: saved.savedFiles,
          actor: "Gmail inbox",
          importSourceLabel: `Imported from Gmail reply ${input.messageId} by ${message.fromEmail}${message.subject ? ` · ${message.subject}` : ""}`,
          syncTargetSignals: false,
          declaredUnredacted: messageSuggestsUnredacted(message),
        });
        const importedCount = importResult?.importedCount ?? saved.savedFiles.length;
        const duplicateCount = importResult?.duplicateCount ?? 0;
        attachmentResult = {
          ...attachmentResult,
          count: importedCount,
          reviewJobId: reviewJob.job.id,
          reviewJobHref: `/ops/jobs/${reviewJob.job.id}`,
          importedCount,
          duplicateCount,
        importedAssetIds: importResult?.importedAssetIds ?? [],
          reviewJobCreated: reviewJob.created,
          importStatus:
            importedCount > 0
              ? "imported"
              : duplicateCount > 0
                ? "duplicate_only"
                : "no_attachments",
        };
        if (importedCount > 0) {
          noteAppend = `${noteAppend} Imported ${importedCount} attachment${importedCount === 1 ? "" : "s"} into ${reviewJob.created ? "a new" : "the existing"} review job ${reviewJob.job.id}.${duplicateCount > 0 ? ` Skipped ${duplicateCount} duplicate attachment${duplicateCount === 1 ? "" : "s"}.` : ""}`;
        } else if (duplicateCount > 0) {
          noteAppend = `${noteAppend} Attachment import skipped because all ${duplicateCount} attachment${duplicateCount === 1 ? " was" : "s were"} already in ${reviewJob.created ? "the new" : "the existing"} review job ${reviewJob.job.id}.`;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Attachment import failed.";
        attachmentResult = {
          ...attachmentResult,
          importStatus: "failed",
          importError: message,
        };
        noteAppend = `${noteAppend} Attachment import needs retry: ${message}`;
      }
    }
  } else {
    attachmentResult = {
      count: 0,
      directory: "",
      importStatus: "not_requested",
    };
  }

  try {
    await updateTarget(input.targetId, {
      stage: nextStage,
      noteAppend,
      communicationAppend: {
        channel: "email",
        direction: "inbound",
        contact: message.fromName || message.fromEmail,
        recipientEndpoint: message.fromEmail,
        summary: `${categoryLabel(classifyReply(message))} reply received from Gmail inbox.`,
        outcome: "replied",
        actor: "Gmail inbox",
        subject: message.subject,
        body: message.textBody || message.snippet || undefined,
      },
      onboardingToggle:
        attachmentResult?.importStatus === "imported" && attachmentResult.count > 0
          ? {
              itemId: "sample_docs",
              done: true,
            }
          : undefined,
    });
  } catch (error) {
    if (
      attachmentResult?.importStatus === "imported" &&
      attachmentResult.reviewJobId &&
      attachmentResult.importedAssetIds?.length
    ) {
      await deleteJobFiles(attachmentResult.reviewJobId, attachmentResult.importedAssetIds, {
        actor: "Gmail inbox",
        noteLabel:
          "Rolled back imported Gmail attachments because the target activity update failed.",
      });
    }

    throw error;
  }

  const shouldMarkRead =
    !input.saveAttachments ||
    attachmentResult?.importStatus === "imported" ||
    attachmentResult?.importStatus === "no_attachments" ||
    attachmentResult?.importStatus === "duplicate_only";

  if (shouldMarkRead) {
    await markGmailMessageRead(input.messageId);
  }

  return {
    ok: true,
    targetId: input.targetId,
    stage: nextStage,
    savedAttachments: attachmentResult?.count ?? 0,
    importStatus: attachmentResult?.importStatus ?? "not_requested",
    importedCount: attachmentResult?.importedCount ?? 0,
    duplicateCount: attachmentResult?.duplicateCount ?? 0,
    importedAssetIds: attachmentResult?.importedAssetIds ?? [],
    reviewJobCreated: attachmentResult?.reviewJobCreated ?? false,
    importError: attachmentResult?.importError,
    reviewJobId: attachmentResult?.reviewJobId ?? null,
    reviewJobHref: attachmentResult?.reviewJobHref ?? null,
  };
}

export async function queueGmailInboxReplyDraft(input: {
  messageId: string;
  targetId: string;
  step: "send_checklist" | "invite_walkthrough";
}) {
  const [target, message, settings, connection, draftRegistry] = await Promise.all([
    getTarget(input.targetId),
    getGmailMessageSummary(input.messageId),
    getOutboundSettings(),
    getGmailConnection(),
    readReplyDraftRegistry(),
  ]);

  if (!target) {
    throw new Error("Target not found for Gmail reply draft.");
  }

  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  const readiness = getLiveOutboundReadiness(settings, gmailStatus);

  if (!readiness.liveEmailSendReady) {
    throw new Error("Gmail is not connected for draft creation from the inbox yet.");
  }

  const payload = buildInitialTargetOutreachPayload({
    currentStage: target.stage,
    targetName: target.name,
    contactName: message.fromName || message.fromEmail,
    recipientEndpoint: message.fromEmail,
    preferredChannel: "email",
    utilityTerritory: target.leadQualification?.utilityTerritory ?? target.defaultUtilityTerritory,
    teamSize: target.leadQualification?.teamSize,
    monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
    biggestBlocker: target.leadQualification?.biggestBlocker,
    whyFit: target.whyFit,
    actor: "Gmail inbox",
    step: input.step,
  });

  const existingCommunication = [...(target.communications ?? [])]
    .reverse()
    .find(
      (entry) =>
        entry.direction === "outbound" &&
        entry.channel === "email" &&
        entry.templateId === payload.communicationAppend.templateId &&
        entry.recipientEndpoint === payload.communicationAppend.recipientEndpoint &&
        entry.subject === payload.communicationAppend.subject &&
        entry.sendState !== "failed" &&
        entry.sendState !== "sent",
    );

  if (existingCommunication) {
    await markGmailMessageRead(input.messageId);
    return { ok: true, targetId: input.targetId, communicationId: existingCommunication.id };
  }

  const draftFingerprint = [
    input.messageId,
    input.targetId,
    input.step,
    payload.communicationAppend.templateId,
    payload.communicationAppend.recipientEndpoint,
    payload.communicationAppend.subject,
  ].join("::");

  if (draftRegistry[draftFingerprint]) {
    throw new Error(
      "A Gmail draft was already created for this inbox reply. Open Gmail drafts or refresh the target before trying again.",
    );
  }

  const gmailDraft = await createEmailDraftViaGmail({
    to: payload.communicationAppend.recipientEndpoint ?? message.fromEmail,
    subject: payload.communicationAppend.subject ?? "",
    body: payload.communicationAppend.body ?? "",
    senderName: settings.senderName || "RebateOps",
    senderEmail: settings.senderEmail || connection.connectedEmail,
    replyTo: settings.replyTo || connection.connectedEmail,
  });

  const updatedTarget = await updateTarget(input.targetId, {
    stage: target.stage === "lost" ? target.stage : "interested",
    noteAppend:
      input.step === "send_checklist"
        ? "Queued the short packet-example checklist reply from the Gmail inbox."
        : "Queued a walkthrough invite reply from the Gmail inbox.",
    communicationAppend: {
      ...payload.communicationAppend,
      sendState: "draft",
      errorMessage: "",
    },
  });

  const communication = [...(updatedTarget?.communications ?? [])]
    .reverse()
    .find(
      (entry) =>
        entry.direction === "outbound" &&
        entry.channel === "email" &&
        entry.templateId === payload.communicationAppend.templateId &&
        entry.recipientEndpoint === payload.communicationAppend.recipientEndpoint &&
        entry.subject === payload.communicationAppend.subject,
    );

  if (!communication) {
    throw new Error(
      `Created the Gmail draft (${gmailDraft.id}), but could not persist it in target communications. Refresh the target, then search Gmail drafts before retrying.`,
    );
  }

  await writeReplyDraftRegistry({
    ...draftRegistry,
    [draftFingerprint]: {
      createdAt: new Date().toISOString(),
      draftId: gmailDraft.id,
      gmailMessageId: gmailDraft.message.id,
      gmailThreadId: gmailDraft.message.threadId,
      targetId: input.targetId,
      recipientEndpoint: payload.communicationAppend.recipientEndpoint ?? message.fromEmail,
      subject: payload.communicationAppend.subject ?? "",
      templateId: payload.communicationAppend.templateId ?? "",
    },
  });

  await markGmailMessageRead(input.messageId);

  return { ok: true, targetId: input.targetId, communicationId: communication.id };
}
