export const qualificationSignals = [
  {
    title: "Heat pump volume is visible",
    detail:
      "The contractor publicly markets heat pumps, cold-climate installs, or electrification projects instead of treating heat pumps like a side note.",
  },
  {
    title: "Office workflow likely exists",
    detail:
      "The company looks large enough to have office staff handling estimates, scheduling, invoices, and rebate paperwork.",
  },
  {
    title: "Rebate friction is plausible",
    detail:
      "The contractor mentions rebates, incentives, or service territories where utility documentation likely creates admin work.",
  },
  {
    title: "Not obviously enterprise-owned",
    detail:
      "The business is big enough to feel the pain but not so large that custom internal operations tools are the default assumption.",
  },
] as const;

export const outreachSequence = [
  {
    step: "Warm research note",
    channel: "Email or DM",
    detail:
      "Lead with observed heat-pump activity and the admin pain hypothesis instead of a generic software intro.",
  },
  {
    step: "Operational pain question",
    channel: "Reply / call / discovery",
    detail:
      "Ask where packets usually get stuck: invoice fields, equipment info, signatures, utility mismatches, or correction loops.",
  },
  {
    step: "Concierge pilot framing",
    channel: "Follow-up",
    detail:
      "Position RebateOps as a done-with-you workflow that helps the office turn messy job docs into submission-ready packets faster.",
  },
  {
    step: "Close on evidence",
    channel: "Pilot ask",
    detail:
      "Request one or two sample packet scenarios and offer a tightly scoped pilot rather than broad software adoption.",
  },
] as const;

export const objectionHandling = [
  {
    objection: "We already have office staff for this.",
    response:
      "That is exactly the point. RebateOps is meant to reduce office back-and-forth, missing-item chasing, and stalled packet work, not replace the whole office.",
  },
  {
    objection: "Our utility rebates are not that hard.",
    response:
      "That may be true for the best-case jobs. The value is in the messy middle: incomplete invoices, account mismatches, correction loops, and old jobs nobody owns anymore.",
  },
  {
    objection: "We already use ServiceTitan / another system.",
    response:
      "We are not asking you to rip that out. RebateOps sits on the paperwork-heavy part of the process that those systems do not fully resolve.",
  },
  {
    objection: "We do not want risky AI promises.",
    response:
      "Neither do we. The early offer is paperwork support, clearer packet review, and faster admin execution, not guaranteed approvals or blind filing automation.",
  },
] as const;

export const discoveryQuestions = [
  "How many heat pump installs per month create rebate paperwork for your office?",
  "Where do packets usually get stuck today?",
  "Which document is most often missing when you are ready to submit?",
  "Who owns the follow-up when a packet needs correction?",
  "How do you currently know which jobs are waiting on rebate action?",
] as const;

export const pilotPackage = [
  {
    title: "Pilot scope",
    detail:
      "One narrowly defined workflow for northern Illinois heat pump rebate/document coordination.",
  },
  {
    title: "Pilot deliverables",
    detail:
      "Job intake structure, missing-item chasing, packet readiness tracking, and correction-response drafting.",
  },
  {
    title: "Pilot ask",
    detail:
      "A few representative jobs, sample paperwork scenarios, and one operating contact on the contractor side.",
  },
  {
    title: "Pilot outcome",
    detail:
      "Proof that the office can move jobs from messy docs to packet-ready state with fewer delays.",
  },
] as const;

export const claimsBoundaries = [
  "Do not claim guaranteed approvals.",
  "Do not claim autonomous filing unless we have actually built and verified it.",
  "Do not imply endorsement by utilities or state programs.",
  "Do not claim recovered dollars unless tied to real pilot outcomes.",
] as const;

export const outreachDrafts = {
  subject: "Are rebate packets slowing your office down?",
  email: `We are building a workflow for northern Illinois heat pump contractors that helps office teams turn install paperwork into submission-ready rebate packets faster.

The focus is simple: identify missing items, organize packet requirements, and make it easier to keep rebate dollars from getting stuck in admin back-and-forth.

If your team is handling enough heat pump jobs that rebates are becoming operationally annoying, I would love to show you the workflow we are building and learn where packets usually get stuck.`,
  callOpen:
    "I’m working on a workflow for northern Illinois heat pump contractors that helps office teams get rebate packets submission-ready faster. I’m not trying to sell generic software. I’m trying to understand where the paperwork gets stuck for real shops like yours.",
} as const;
