export type PilotCloseSequenceStep = {
  id: string;
  dayLabel: string;
  title: string;
  detail: string;
  explicitAsk?: string;
};

export type PilotOfferSection = {
  title: string;
  items: string[];
};

export type PilotObjection = {
  objection: string;
  response: string;
  nextAction: string;
};

export type HumanGateRequest = {
  id: string;
  title: string;
  owner: string;
  why: string;
  unlocks: string;
  requestTemplate: string;
};

export type PilotClosePlaybook = {
  positioning: {
    headline: string;
    summary: string;
    safePromise: string;
  };
  followUpSequence: PilotCloseSequenceStep[];
  pilotOffer: PilotOfferSection[];
  objections: PilotObjection[];
  realDocGuidance: {
    requestList: string[];
    proofChecklist: string[];
    rejectionReasonCodes: string[];
  };
  claimsBoundaries: string[];
  copyBlocks: {
    recapSubject: string;
    recapBody: string;
    followUpSubject: string;
    pilotAsk: string;
  };
  humanGateRequests: HumanGateRequest[];
};

export function buildPilotClosePlaybook(targetName = "this contractor"): PilotClosePlaybook {
  return {
    positioning: {
      headline: "Close the pilot with proof, not promises.",
      summary:
        `Use a one-week follow-up sequence for ${targetName}: recap immediately, ask for 2 redacted packet examples, deliver a fast packet review walkthrough, and convert only after the contractor sees blocked paperwork, next actions, and packet-proof inside the product.`,
      safePromise:
        "RebateOps prepares, tracks, drafts, collects, and assists. It does not guarantee rebate approval, approval timing, recovered dollars, or autonomous filing.",
    },
    followUpSequence: [
      {
        id: "day0",
        dayLabel: "Day 0",
        title: "Send the recap within one hour of the demo",
        detail:
          "Capture momentum, restate the free packet review offer, and keep the ask small enough for a busy office team to say yes quickly.",
        explicitAsk:
          "Ask for 2 recent rebate packets, redacted if needed, plus the best packet follow-up contact and a tentative 15-minute walkthrough slot.",
      },
      {
        id: "day1",
        dayLabel: "Day 1",
        title: "Deliver a quick progress note and one visible win",
        detail:
          "Acknowledge receipt, show that the packet review has started, and mention one missing-item or review blocker so the contractor sees real motion.",
        explicitAsk:
          "Confirm the walkthrough time and mention the strongest missing-item or correction signal found so far.",
      },
      {
        id: "day2",
        dayLabel: "Day 2",
        title: "Run the 15-minute walkthrough",
        detail:
          "Show the linked jobs, the missing-item checklist, one recommended next action per packet, and the product proof surfaces that support the operator workflow.",
        explicitAsk:
          "Ask for the pilot directly: run the same packet review on up to 10 active jobs over 30 days and measure whether packet uncertainty drops.",
      },
      {
        id: "day3",
        dayLabel: "Day 3",
        title: "If there is no yes, send the low-friction follow-up",
        detail:
          "Re-emphasize that the pilot is short, bounded, and does not require a broad workflow change before they see value.",
        explicitAsk:
          "Offer the smallest next step: one representative packet, a screenshot, or a redacted invoice if they are hesitant to share full files.",
      },
      {
        id: "day7",
        dayLabel: "Day 7",
        title: "Put the written pilot offer in front of them",
        detail:
          "If they are interested or asked for details, send the one-page offer with the go-live checklist and a clear reply path.",
        explicitAsk:
          "Use a reply-based close: 'YES - pilot' or confirm a start date and point of contact.",
      },
    ],
    pilotOffer: [
      {
        title: "Scope",
        items: [
          "Free packet review of 2 recent heat-pump rebate packets, redacted if needed.",
          "One 15-minute walkthrough of the packet blockers, checklist gaps, and the next action for each packet.",
          "Optional extension to up to 10 active jobs only after the contractor sees useful proof.",
        ],
      },
      {
        title: "Contractor inputs",
        items: [
          "Send 2 packet bundles or representative packet documents. Redactions are acceptable.",
          "Provide one packet follow-up contact who can receive requests and correction notes.",
          "Spend about 10-30 minutes gathering files plus one 15-minute walkthrough.",
        ],
      },
      {
        title: "What RebateOps delivers",
        items: [
          "A packet review summary per packet with missing items, likely blockers, and one prioritized next action.",
          "A concise summary of recurring packet friction seen across the sample jobs.",
          "Drafted correction or request language that the contractor can review before sending.",
        ],
      },
      {
        title: "Claims-safe boundaries",
        items: [
          "No guaranteed approval, utility endorsement, or approval timing claim.",
          "No official filing without explicit customer authorization and an agreed submission path.",
          "Pilot pricing and billing stay hypothesis-level until a signed contractor agreement exists.",
        ],
      },
    ],
    objections: [
      {
        objection: "We already handle this internally.",
        response:
          "That is totally fair. Let us review one packet so you can see whether the checklist surfaces different blockers.",
        nextAction: "Offer a one-packet quick win instead of a broader pilot ask.",
      },
      {
        objection: "We do not have time to pull files.",
        response:
          "A single representative packet, screenshot, or redacted invoice is enough to start. It should only take the office about 10 minutes.",
        nextAction: "Accept the lightest workable packet bundle and keep the ask narrow.",
      },
      {
        objection: "We are worried about sharing customer data.",
        response:
          "Only send documents you choose to share. Redactions are acceptable, and RebateOps will only analyze the materials you provide.",
        nextAction: "Restate the redaction option and avoid any unnecessary data-sharing ask.",
      },
      {
        objection: "No budget right now.",
        response:
          "This pilot is meant to show whether packet blockers are costing admin time before you commit to anything larger.",
        nextAction: "Emphasize the free packet review and short timeline, not long-term spend.",
      },
      {
        objection: "We have had vendors promise approvals before.",
        response:
          "RebateOps will not promise approvals. The pilot only shows what is missing and what work is needed to make the packet cleaner and easier to move forward.",
        nextAction: "Re-anchor on proof, missing items, and support language only.",
      },
    ],
    realDocGuidance: {
      requestList: [
        "One approved residential heat-pump rebate packet with invoice and supporting docs.",
        "One rejected or corrected packet that includes utility feedback if available.",
      ],
      proofChecklist: [
        "Invoice or install paperwork that ties the packet to the job address or customer name.",
        "Readable equipment proof from an invoice line item, install paperwork, or equipment photo.",
        "Samples must stay marked as demo-only. Only reviewed live uploads count as real-doc proof.",
      ],
      rejectionReasonCodes: [
        "missing_customer_name",
        "missing_address",
        "no_install_date",
        "equipment_not_identified",
        "invoice_not_for_this_job",
        "blurry_or_unreadable",
        "sample_document",
      ],
    },
    claimsBoundaries: [
      "Use bounded verbs like prepare, track, draft, collect, surface, and assist.",
      "Say customer authorization is required before any official filing.",
      "Do not claim guaranteed approval, recovered rebate dollars, or a fixed utility timeline.",
      "Do not present pricing as final public pricing until billing and legal approval exist.",
      "Do not use external AI services on customer documents containing PII without approval and consent.",
    ],
    copyBlocks: {
      recapSubject: "Quick next step - free packet review of 2 rebate packets",
      recapBody: `Thanks for the walkthrough today. As promised, RebateOps can review 2 recent rebate packets and show the results in a 15-minute walkthrough. Please send 1 approved packet and 1 rejected or corrected example, redacted if needed, plus the best packet follow-up contact. We will return a missing-item checklist and one clear next action for each packet.`,
      followUpSubject: "Quick check - free packet review plus 15-minute walkthrough",
      pilotAsk:
        "If you want us to run this same packet review on up to 10 active jobs over 30 days and show where packet friction is getting stuck, reply 'YES - pilot' and we will line up the go-live checklist.",
    },
    humanGateRequests: [
      {
        id: "outbound",
        title: "Mailbox verification packet",
        owner: "Founder or business owner",
        why: "The branded inbox is connected, but launch email still needs explicit deliverability evidence before live sending.",
        unlocks: "Verified outbound headers, safer contractor trust, and a cleaner launch gate decision.",
        requestTemplate:
          "Please confirm SPF, DKIM, DMARC, and one external send / reply test for hello@rebateops.co. Record the header check and keep the evidence with the launch packet before live outreach begins.",
      },
      {
        id: "real_docs",
        title: "Real-doc request packet",
        owner: "Pilot contractor contact",
        why: "Approved and rejected packet examples are needed to validate the workflow beyond demo proof.",
        unlocks: "Real-doc proof, stronger checklist validation, and safer edge-case handling.",
        requestTemplate:
          "Please send one approved heat-pump rebate packet, one rejected or corrected example if available, and one edge-case packet if you handle assignment or landlord workflows. Redactions are acceptable; the files will only be used to validate the workflow.",
      },
      {
        id: "payments",
        title: "Commercial wording packet",
        owner: "Founder or finance owner",
        why: "Stripe and banking are live, but close motion still needs approved indicative pricing and invoice language.",
        unlocks: "Cleaner pilot invoices, safer close copy, and explicit commercial boundaries.",
        requestTemplate:
          "Please approve the indicative pilot price, invoice wording, and the exact commercial language RebateOps can use on the site, in email, and in Stripe invoices. Keep the price framed as indicative $1,500 until the signed pilot agreement confirms final terms.",
      },
      {
        id: "legal",
        title: "Legal review packet",
        owner: "Founder or legal reviewer",
        why: "Live pilot messaging still needs approved claims boundaries around filing, timing, and rebate recovery language.",
        unlocks: "Safer outbound, safer public copy, and lower trust risk.",
        requestTemplate:
          "Please approve the live claims boundary for RebateOps, including what can be said about filing support, approval timing, rebate recovery, and submission handling. Until then, we will keep using bounded language like prepare, track, draft, collect, and assist.",
      },
    ],
  };
}
