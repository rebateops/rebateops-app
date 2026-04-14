import type { EvaluatedJobRecord } from "./rebate-records";
import { formatBrandSignature } from "./brand";

export type MessageAudience =
  | "homeowner"
  | "technician"
  | "office_admin"
  | "utility_program"
  | "prospect_contractor";

export type MessageTemplate = {
  id: string;
  audience: MessageAudience;
  scenario: string;
  channel: "email" | "sms";
  subject: string;
  body: string;
};

type RenderContext = {
  contractor: string;
  customer: string;
  firstName: string;
  city: string;
  blocker: string;
  nextItem: string;
  packetTarget: string;
  requestedItem: string;
  installDate: string;
};

const baseTemplates: MessageTemplate[] = [
  {
    id: "homeowner_missing_payment",
    audience: "homeowner",
    scenario: "Missing proof of payment",
    channel: "email",
    subject: "Quick item needed to finish your rebate packet",
    body:
      `Hi {{firstName}},\n\n{{contractor}} is preparing your rebate packet and we still need {{requestedItem}} to keep it moving.\n\nIf you can send it today, we can keep the packet on track for {{packetTarget}}.\n\n${formatBrandSignature()}`,
  },
  {
    id: "homeowner_identity_followup",
    audience: "homeowner",
    scenario: "Utility account match follow-up",
    channel: "sms",
    subject: "Need one utility-bill item",
    body:
      "Hi {{firstName}} - we are reviewing the rebate paperwork for {{contractor}} and still need {{requestedItem}} so the packet for {{packetTarget}} does not stall.",
  },
  {
    id: "technician_serial_number",
    audience: "technician",
    scenario: "Serial number missing",
    channel: "sms",
    subject: "Need equipment serial info",
    body:
      "Field follow-up for {{customer}} in {{city}}: please send {{requestedItem}} so the office can finish the rebate packet.",
  },
  {
    id: "office_invoice_repair",
    audience: "office_admin",
    scenario: "Invoice incomplete",
    channel: "email",
    subject: "Invoice needs rebate-required fields",
    body:
      "The packet for {{customer}} is blocked because {{blocker}}.\n\nPlease update {{requestedItem}} so the office can move the job toward packet review for {{packetTarget}}.",
  },
  {
    id: "utility_correction_reply",
    audience: "utility_program",
    scenario: "Correction loop response",
    channel: "email",
    subject: "Updated documentation for rebate packet correction",
    body:
      "Thank you for the correction notice for {{customer}}.\n\nWe are attaching the requested update for {{requestedItem}} so the {{packetTarget}} packet can continue through review.\n\nPlease let us know if any additional information is still required.",
  },
  {
    id: "prospect_packet_examples_request",
    audience: "prospect_contractor",
    scenario: "Request redacted packet examples",
    channel: "email",
    subject: "Quick question about rebate paperwork",
    body:
      "I am offering a free packet review for northern Illinois HVAC teams.\n\nIf your office can share 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example, I can send back a focused review of the first missing-item checkpoints, where correction loops are likely to start, and one clear next office action per packet.\n\nRedacted screenshots, PDFs, or exports are enough to start.\n\nIf that sounds useful, reply here and I can send the short checklist.\n\nPlease only send redacted packet examples. If unredacted files are ever needed, I will request explicit written authorization and a signed data-processing agreement first. This free review does not start live work or billing.",
  },
  {
    id: "prospect_packet_examples_checklist",
    audience: "prospect_contractor",
    scenario: "Send the short packet-example checklist",
    channel: "email",
    subject: "Here is the short packet checklist",
    body:
      "As promised, here is the short checklist for the free RebateOps packet review.\n\nThe easiest version is:\n- Send 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example.\n- Include the invoice, equipment, or utility pages tied to them if available.\n\nRedacted screenshots, PDFs, or exports are enough to start.\n\nIf you send the files here, I can send back a focused review with:\n- the first missing-item checkpoints\n- where correction loops are likely to start\n- one clear next office action per packet\n\nPlease only send redacted packet examples. If unredacted files are ever needed, I will request explicit written authorization and a signed data-processing agreement first.\n\nIf you send the files here, I can keep the review lightweight.",
  },
  {
    id: "prospect_packet_examples_followup",
    audience: "prospect_contractor",
    scenario: "Follow up on packet-example request",
    channel: "email",
    subject: "Still open to a free packet review?",
    body:
      "Following up in case the first note got buried.\n\nThe easiest version is:\n- Send 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example.\n- Include the invoice/equipment/utility pages tied to them if available.\n\nRedacted screenshots, PDFs, or exports are enough to start. If useful, send the files here and I can keep the review lightweight. If unredacted files are ever needed, I will request explicit written authorization and a signed data-processing agreement first.",
  },
  {
    id: "prospect_demo_invite",
    audience: "prospect_contractor",
    scenario: "Invite contractor to a short proof walkthrough",
    channel: "email",
    subject: "15-minute walkthrough of your packet review findings",
    body:
      "Thanks for sending the packet examples.\n\nWe can walk through the blockers, missing items, and next office actions the review surfaced from your paperwork. If useful, we can keep it to 15 minutes and focused on where the office is losing time.",
  },
  {
    id: "prospect_pilot_offer",
    audience: "prospect_contractor",
    scenario: "Present the founding pilot offer",
    channel: "email",
    subject: "Founding pilot: 30 days, up to 10 active jobs",
    body:
      "Based on the free review, the clean next step is a 30-day pilot.\n\nPilot scope:\n- 30 days\n- up to 10 active jobs\n- rebate packet review, missing-item follow-up, upload requests, and correction drafting\n- indicative $1,500, with final terms confirmed in the signed pilot agreement\n\nThe goal is simple: reduce office friction around rebate paperwork, tighten follow-up, and make blocked jobs easier to manage.\n\nIf useful, I can send the short pilot offer summary and proposed next steps.",
  },
  {
    id: "prospect_pilot_followup",
    audience: "prospect_contractor",
    scenario: "Follow up after the pilot offer",
    channel: "email",
    subject: "Following up on the RebateOps founding pilot",
    body:
      "Following up on the founding pilot note.\n\nIf the free review reflected a real office bottleneck, the simplest next step is to start with one office owner and up to 10 active jobs for 30 days at an indicative $1,500, with final terms confirmed in the signed pilot agreement.\n\nIf now is not the right time, I am still happy to keep the free review findings in front of your team.",
  },
] as const;

export function getTemplateById(templateId: string) {
  return baseTemplates.find((template) => template.id === templateId) ?? null;
}

export const templateRules = [
  "State the missing item clearly in the first sentence.",
  "Tell the recipient why it matters for packet progress.",
  "Ask for one concrete next action.",
  "Avoid overpromising approval or processing timelines.",
  "Keep the message usable by a real office team without editing gymnastics.",
] as const;

function firstNameFromCustomer(customer: string) {
  return customer.split(" ")[0] ?? customer;
}

function requestedItemFromJob(job: EvaluatedJobRecord) {
  const firstMissing = job.missingItems[0];

  if (!firstMissing) {
    return "the final office-ready packet version";
  }

  if (firstMissing.code === "invoice_itemization") {
    return "an updated itemized invoice";
  }

  if (firstMissing.code === "utility_bill") {
    return "the latest utility bill PDF or screenshot";
  }

  if (firstMissing.code === "proof_of_payment") {
    return "proof of payment";
  }

  if (firstMissing.code === "serial_number") {
    return "the equipment serial number or label photo";
  }

  return firstMissing.label.toLowerCase();
}

function renderTemplateText(template: string, context: RenderContext) {
  return template
    .replaceAll("{{contractor}}", context.contractor)
    .replaceAll("{{customer}}", context.customer)
    .replaceAll("{{firstName}}", context.firstName)
    .replaceAll("{{city}}", context.city)
    .replaceAll("{{blocker}}", context.blocker)
    .replaceAll("{{nextItem}}", context.nextItem)
    .replaceAll("{{packetTarget}}", context.packetTarget)
    .replaceAll("{{requestedItem}}", context.requestedItem)
    .replaceAll("{{installDate}}", context.installDate);
}

export function renderTemplateForJob(template: MessageTemplate, job: EvaluatedJobRecord) {
  const context: RenderContext = {
    contractor: job.contractor,
    customer: job.customer,
    firstName: firstNameFromCustomer(job.customer),
    city: job.city,
    blocker: job.blocker,
    nextItem: requestedItemFromJob(job),
    packetTarget: job.packetTarget,
    requestedItem: requestedItemFromJob(job),
    installDate: job.installDate,
  };

  return {
    ...template,
    subject: renderTemplateText(template.subject, context),
    body: renderTemplateText(template.body, context),
  };
}

export function getTemplatesForJob(job: EvaluatedJobRecord) {
  return baseTemplates.map((template) => renderTemplateForJob(template, job));
}

export function getRecommendedTemplateForJob(job: EvaluatedJobRecord) {
  const firstMissing = job.missingItems[0];

  if (!firstMissing) {
    return renderTemplateForJob(baseTemplates[3], job);
  }

  if (firstMissing.owner === "homeowner") {
    if (firstMissing.code === "identity_mismatch") {
      return renderTemplateForJob(baseTemplates[1], job);
    }

    return renderTemplateForJob(baseTemplates[0], job);
  }

  if (firstMissing.owner === "tech") {
    return renderTemplateForJob(baseTemplates[2], job);
  }

  if (job.status === "needs_correction") {
    return renderTemplateForJob(baseTemplates[4], job);
  }

  return renderTemplateForJob(baseTemplates[3], job);
}

export const templateGroups = baseTemplates;
