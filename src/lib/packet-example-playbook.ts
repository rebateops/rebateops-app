import type { CommunicationChannel } from "./rebate-records";

export type PacketExampleSequenceStep =
  | "request_examples"
  | "send_checklist"
  | "follow_up_examples"
  | "invite_walkthrough"
  | "present_pilot";

type PacketExampleDraftInput = {
  targetName: string;
  contactName?: string;
  senderName?: string;
  utilityTerritory?: string;
  teamSize?: string;
  monthlyHeatPumpJobs?: string;
  biggestBlocker?: string;
  whyFit?: string;
  channel: CommunicationChannel;
  step: PacketExampleSequenceStep;
};

type PacketExampleDraft = {
  templateId: string;
  summary: string;
  subject?: string;
  body: string;
};

export const packetExampleChecklistItems = [
  "One approved heat-pump rebate packet from a normal office flow.",
  "One rejected packet or correction request for the same program if possible.",
  "Any invoice, equipment, utility-bill, proof-of-payment, or correction pages tied to those packets.",
  "Redactions are fine. Screenshots, scans, PDFs, and exports all work.",
  "No homeowner introduction is needed. We only need the paperwork shape.",
] as const;

function buildFitLine(input: PacketExampleDraftInput) {
  const contextBits = [
    input.utilityTerritory,
    input.teamSize,
    input.monthlyHeatPumpJobs,
  ].filter(Boolean);

  if (input.whyFit?.trim()) {
    const fitText = input.whyFit.trim().replace(/[.]+$/g, "");
    const loweredFitText = fitText.charAt(0).toLowerCase() + fitText.slice(1);
    return `I reached out because I noticed ${loweredFitText}, and I thought RebateOps might be useful for the office.`;
  }

  if (contextBits.length > 0) {
    return `I reached out because ${input.targetName} appears to be doing more heat-pump work (${contextBits.join(" · ")}), and that is often where the paperwork starts to drag.`;
  }

  return `I reached out because ${input.targetName} may be dealing with more rebate paperwork than the office can cleanly keep up with.`;
}

function buildBlockerLine(input: PacketExampleDraftInput) {
  if (!input.biggestBlocker?.trim()) {
    return "I am trying to learn where packet prep, missing paperwork, and office follow-up start to slow the office down.";
  }

  return `I am trying to learn whether ${input.biggestBlocker.trim()} is still a real office bottleneck.`;
}

function buildChecklistBlock() {
  return [
    "The fastest version is:",
    "- Send 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example.",
    "- Include the invoice/equipment/utility pages tied to them if available.",
    "",
    "Redactions are completely fine. Screenshots are enough.",
  ].join("\n");
}

function buildEmailDraft(input: PacketExampleDraftInput): PacketExampleDraft {
  const contactName = input.contactName?.trim() || "there";
  const fitLine = buildFitLine(input);
  const blockerLine = buildBlockerLine(input);

  switch (input.step) {
    case "send_checklist":
      return {
        templateId: "prospect_packet_examples_checklist",
        summary: "Packet-example checklist draft prepared for a prospect contractor.",
        subject: "Here is the short packet checklist",
        body: `Hi ${contactName},\n\nAs promised, here is the short checklist for the free RebateOps packet review.\n\n${buildChecklistBlock()}\n\nIf you send the files here, I can send back a focused review with:\n- the first missing-item checkpoints\n- where correction loops are likely to start\n- one clear next office action per packet\n\nPlease only send redacted packet examples. If unredacted files are ever needed for live work, I will request explicit written authorization and a signed data-processing agreement first.\n\nIf you send the files here, I can keep the review focused, lightweight, and useful for the office.`,
      };
    case "follow_up_examples":
      return {
        templateId: "prospect_packet_examples_followup",
        summary: "Packet-example follow-up draft prepared for a prospect contractor.",
        subject: "Still open to a free packet review?",
        body: `Hi ${contactName},\n\nFollowing up in case my first note got buried.\n\nThe easiest version is still:\n- Send 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example.\n- Include the invoice/equipment/utility pages tied to them if available.\n\nRedacted screenshots, PDFs, or exports are enough to start.\n\nIf that would be useful, send them here and I can keep the review lightweight and focused on where the office is losing time. If unredacted files are ever needed, I will request explicit written authorization and a signed data-processing agreement first.`,
      };
    case "invite_walkthrough":
      return {
        templateId: "prospect_demo_invite",
        summary: "Packet-triage walkthrough invite prepared for a prospect contractor.",
        subject: "15-minute walkthrough of the packet review findings",
        body: `Hi ${contactName},\n\nThanks again for sending the packet examples.\n\nI can walk your team through the blockers, missing items, and next office actions the review surfaced in 15 minutes. The goal is to show where paperwork friction is actually showing up and what the office can do next, not to run a long software demo.\n\nIf useful, send over two times that work and I can keep it tight.`,
      };
    case "present_pilot":
      return {
        templateId: "prospect_pilot_offer",
        summary: "Founding pilot offer draft prepared for a prospect contractor.",
        subject: "Simple next step if the free review was useful",
        body: `Hi ${contactName},\n\nIf the free review reflects a real paperwork bottleneck, the next step is a 30-day pilot:\n\n- 30 days\n- up to 10 active jobs\n- rebate packet review\n- missing-item follow-up\n- upload requests and correction drafting\n- indicative fee: $1,500 (final terms confirmed in the signed pilot agreement)\n\nThe goal is to reduce office friction around rebate paperwork, tighten follow-up, and make blocked jobs easier to manage. If useful, I can send the one-page offer summary next.`,
      };
    case "request_examples":
    default:
      return {
        templateId: "prospect_packet_examples_request",
        summary: "Free packet-review outreach draft prepared for a prospect contractor.",
        subject: `Quick question about rebate paperwork at ${input.targetName}`,
        body: `Hi ${contactName},\n\n${fitLine}\n\n${blockerLine}\n\nI am offering a free packet review for northern Illinois HVAC teams. If your office is open to it, send 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example, and I can send back a focused review with:\n- the first missing-item checkpoints\n- where correction loops are likely to start\n- one clear next office action per packet\n\nRedacted screenshots, PDFs, or exports are enough to start.\n\nIf that sounds useful, reply here and I can send the short checklist.\n\nPlease only send redacted packet examples. If unredacted files are ever needed, I will request explicit written authorization and a signed data-processing agreement first. This free review does not start live work or billing.`,
      };
  }
}

function buildSmsDraft(input: PacketExampleDraftInput): PacketExampleDraft {
  const contactName = input.contactName?.trim() || "there";
  const senderName = input.senderName?.trim() || "RebateOps";

  switch (input.step) {
    case "send_checklist":
      return {
        templateId: "prospect_packet_examples_checklist",
        summary: "Packet-example checklist SMS draft prepared for a prospect contractor.",
        body: `Hi ${contactName} - for the free packet review, just send 2 redacted packet examples: 1 approved packet and 1 rejected/corrected example. Screenshots are fine and redactions are totally okay. If helpful, I can keep the review focused and flag the first blockers.\n\n- ${senderName}`,
      };
    case "follow_up_examples":
      return {
        templateId: "prospect_packet_examples_followup",
        summary: "Packet-example follow-up SMS draft prepared for a prospect contractor.",
        body: `Hi ${contactName} - following up on the free packet review. The easy version is 2 redacted packet examples: 1 approved packet and 1 rejected/corrected example. If useful, send them here and I can map the first blockers.\n\n- ${senderName}`,
      };
    default:
      return {
        templateId: "prospect_packet_examples_request",
        summary: "Free packet-review SMS draft prepared for a prospect contractor.",
        body: `Hi ${contactName} - I think ${input.targetName} could be a strong fit for a northern Illinois rebate paperwork pilot. I can do a free review on 2 redacted packet examples: 1 approved packet and 1 rejected/corrected example, and flag the first blockers. Want the short checklist?\n\n- ${senderName}`,
      };
  }
}

function buildCallDraft(input: PacketExampleDraftInput): PacketExampleDraft {
  const contactName = input.contactName?.trim() || "there";
  const senderName = input.senderName?.trim() || "RebateOps";
  const fitLine = buildFitLine(input);

  return {
    templateId:
      input.step === "follow_up_examples"
        ? "prospect_packet_examples_followup"
        : "prospect_packet_examples_request",
    summary: "Packet-triage call plan prepared for a prospect contractor.",
    body: `Call plan for ${contactName}\n\nOpener:\nHi ${contactName}, this is ${senderName}. ${fitLine}\n\nDiscovery:\n- Ask who currently owns rebate paperwork and missing-document follow-up.\n- Confirm whether ${input.biggestBlocker?.trim() || "packet prep and missing paperwork"} is still a real office bottleneck.\n- Offer a free packet review on 2 redacted packet examples: 1 approved packet and 1 rejected or corrected example.\n\nClose:\nOffer to send the short packet checklist immediately after the call.`,
  };
}

export function buildPacketExampleDraft(input: PacketExampleDraftInput): PacketExampleDraft {
  if (input.channel === "sms") {
    return buildSmsDraft(input);
  }

  if (input.channel === "call") {
    return buildCallDraft(input);
  }

  return buildEmailDraft(input);
}

export function getPacketExampleStepLabel(step: PacketExampleSequenceStep) {
  switch (step) {
    case "send_checklist":
      return "Send checklist";
    case "follow_up_examples":
      return "Follow up";
    case "invite_walkthrough":
      return "Invite walkthrough";
    case "present_pilot":
      return "Present pilot";
    case "request_examples":
    default:
      return "Ask for examples";
  }
}
