import type { GmailReplyCategory } from "./gmail-inbox";
import { buildInitialTargetOutreach } from "./target-outreach";

type PlaybookTarget = {
  name: string;
  whyFit?: string;
  utilityTerritory?: string;
  teamSize?: string;
  monthlyHeatPumpJobs?: string;
  biggestBlocker?: string;
};

type PlaybookMessage = {
  fromName: string;
  fromEmail: string;
};

export type InboxReplyPlaybookItem = {
  label: string;
  nextAction: string;
  body: string;
  subject?: string;
};

function buildOutreachDraft(input: {
  target: PlaybookTarget;
  message: PlaybookMessage;
  step: "send_checklist" | "invite_walkthrough" | "follow_up_examples";
}) {
  return buildInitialTargetOutreach({
    channel: "email",
    step: input.step,
    targetName: input.target.name,
    contactName: input.message.fromName || input.message.fromEmail,
    utilityTerritory: input.target.utilityTerritory,
    teamSize: input.target.teamSize,
    monthlyHeatPumpJobs: input.target.monthlyHeatPumpJobs,
    biggestBlocker: input.target.biggestBlocker,
    whyFit: input.target.whyFit,
    senderName: "RebateOps",
  });
}

export function buildInboxReplyPlaybook(input: {
  category: GmailReplyCategory;
  target?: PlaybookTarget | null;
  message: PlaybookMessage;
}) {
  if (!input.target) {
    return [
      {
        label: "Match before replying",
        nextAction:
          "Attach this thread to the right target first so the follow-up and any saved files stay attached to the correct contractor account.",
        body:
          "First step: match this sender to the correct target account in RebateOps. Once it is matched, queue the checklist, walkthrough, or packet-review follow-up from the inbox.",
      },
    ] satisfies InboxReplyPlaybookItem[];
  }

  if (input.category === "checklist_request") {
    const checklistDraft = buildOutreachDraft({
      target: input.target,
      message: input.message,
      step: "send_checklist",
    });

    return [
      {
        label: "Send checklist",
        nextAction:
          "Queue the checklist draft now, then mark the thread ready for packet-example follow-up if files do not arrive in a few days.",
        subject: checklistDraft.subject,
        body: checklistDraft.body,
      },
    ] satisfies InboxReplyPlaybookItem[];
  }

  if (input.category === "packet_examples") {
    const walkthroughDraft = buildOutreachDraft({
      target: input.target,
      message: input.message,
      step: "invite_walkthrough",
    });

    return [
      {
        label: "Review imported files",
        nextAction:
          "Confirm the attachments imported into the review job, then clear any obvious missing pages before sending a walkthrough invite.",
        body:
          "Review the imported packet-example files in the sample review job. If the files are usable, queue the walkthrough invite next. If they are partial, send a narrow follow-up for the missing pages only.",
      },
      {
        label: "Invite walkthrough",
        nextAction:
          "Use this once the imported files look usable and you want to move the contractor from examples into a short findings call.",
        subject: walkthroughDraft.subject,
        body: walkthroughDraft.body,
      },
    ] satisfies InboxReplyPlaybookItem[];
  }

  if (input.category === "interested") {
    const walkthroughDraft = buildOutreachDraft({
      target: input.target,
      message: input.message,
      step: "invite_walkthrough",
    });

    return [
      {
        label: "Offer the narrow next step",
        nextAction:
          "Keep the reply focused. Either send the short checklist or invite a 15-minute walkthrough, not a broad product pitch.",
        subject: walkthroughDraft.subject,
        body: walkthroughDraft.body,
      },
    ] satisfies InboxReplyPlaybookItem[];
  }

  if (input.category === "wrong_contact") {
    return [
      {
        label: "Ask for the right owner",
        nextAction:
          "Log the wrong-contact outcome, update the saved contact route if they provide a better owner, and keep the ask to one sentence.",
        subject: "Quick follow-up on the rebate packet review note",
        body:
          `Thanks for the quick reply. If there is a better person who owns rebate paperwork or office follow-up at ${input.target.name}, could you point me in the right direction? I can keep it brief.`,
      },
    ] satisfies InboxReplyPlaybookItem[];
  }

  if (input.category === "not_interested") {
    return [
      {
        label: "Close cleanly",
        nextAction:
          "Do not push. Mark the account no fit unless the note sounds temporary or ambiguous.",
        subject: "Thanks for the quick reply",
        body:
          `Thanks for the quick reply. I will keep ${input.target.name} out of the active packet-review follow-up lane for now. If the rebate paperwork load changes later, feel free to reply here and I can send the short checklist.`,
      },
    ] satisfies InboxReplyPlaybookItem[];
  }

  const followUpDraft = buildOutreachDraft({
    target: input.target,
    message: input.message,
    step: "follow_up_examples",
  });

  return [
    {
      label: "Clarify the next step",
      nextAction:
        "If the reply is ambiguous, send one narrow follow-up that asks whether they want the checklist or want to send packet examples directly.",
      subject: followUpDraft.subject,
      body: followUpDraft.body,
    },
  ] satisfies InboxReplyPlaybookItem[];
}
