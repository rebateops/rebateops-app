import type { GmailConnectionStatus } from "./gmail";
import { getLiveOutboundReadiness } from "./live-outbound";
import type { OutboundSettings, OutboundQueueItem } from "./outbound-store";

export type OutboundInfrastructureStatus = {
  id: "ready" | "partial" | "blocked";
  label: string;
  note: string;
  badgeClassName: string;
};

export type OutboundHandoffGuide = {
  title: string;
  launchNote: string;
  checklist: string[];
  requirements: string[];
};

export function getOutboundInfrastructureStatus(
  settings: OutboundSettings,
  gmailStatus?: GmailConnectionStatus,
): OutboundInfrastructureStatus {
  const readiness = gmailStatus
    ? getLiveOutboundReadiness(settings, gmailStatus)
      : {
        hasInbox: Boolean(settings.senderEmail.trim()),
        hasReplyTo: Boolean(settings.replyTo.trim()),
        hasSendingDomain: Boolean(settings.sendingDomain.trim()),
        hasGmailOAuthCredentials: false,
        isGmailConnected: false,
        connectedEmail: null,
        configuredSenderEmail: settings.senderEmail.trim() || null,
        configuredReplyTo: settings.replyTo.trim() || null,
        configuredSendingDomain: settings.sendingDomain.trim() || null,
        senderMatchesConnectedEmail: false,
        replyToMatchesConnectedEmail: false,
        liveEmailSendReady: false,
        brandedSendReady: false,
        deliverabilityVerification: "not_checked_in_app",
      };

  if (readiness.brandedSendReady) {
    return {
      id: "ready",
      label: "Configured in app",
      note: "Gmail is connected and the sender inbox, reply path, and branded sending domain are configured for live pilot email handoff. SPF, DKIM, DMARC, and external deliverability still need separate verification.",
      badgeClassName: "bg-emerald-100 text-emerald-800",
    };
  }

  if (readiness.liveEmailSendReady) {
    return {
      id: "partial",
      label: "Live email ready",
      note: "Gmail is connected and the inbox can send now, but a branded sending domain is still missing.",
      badgeClassName: "bg-sky-100 text-sky-800",
    };
  }

  if (readiness.hasInbox || readiness.hasReplyTo || readiness.hasSendingDomain) {
    return {
      id: "partial",
      label: "Partially configured",
      note: "Some outbound infrastructure is configured, but Gmail is not connected for direct email send yet.",
      badgeClassName: "bg-amber-100 text-amber-800",
    };
  }

  return {
    id: "blocked",
    label: "Infrastructure blocked",
    note: "Outbound still depends on a real inbox, reply path, and sending domain before this can leave the operator desk cleanly.",
    badgeClassName: "bg-rose-100 text-rose-800",
  };
}

export function buildOutboundHandoffGuide(
  item: OutboundQueueItem,
  settings: OutboundSettings,
): OutboundHandoffGuide {
  const senderLabel = settings.senderName.trim() || "RebateOps";
  const inboxLabel = settings.senderEmail.trim() || "approved inbox";
  const replyLabel = settings.replyTo.trim() || "approved reply path";

  if (item.channel === "call") {
    return {
      title: "Call handoff",
      launchNote:
        "Use the approved caller ID or desk line, work from the saved call plan, and record the result here immediately after the call.",
      checklist: [
        "Confirm the saved phone number is still the right live contact.",
        "Open the call link from this row or dial from the approved line.",
        "Use the saved call plan as the opener and discovery structure.",
        "Mark the communication sent, manual, or failed as soon as the call ends.",
      ],
      requirements: [
        `Caller identity: ${senderLabel}`,
        `Return path: ${replyLabel}`,
      ],
    };
  }

  if (item.channel === "sms") {
    return {
      title: "SMS handoff",
      launchNote:
        "Launch the text from the approved SMS line, keep the saved body intact unless there is a factual correction, then record the send result here.",
      checklist: [
        "Verify the saved mobile number and preferred text path.",
        "Launch the SMS link or copy the saved SMS body into the approved line.",
        `Keep the SMS signature aligned with ${settings.smsSignature.trim() || "the approved send signature"}.`,
        "Mark the communication sent, manual, or failed once the message is actually sent.",
      ],
      requirements: [
        `Approved SMS signature: ${settings.smsSignature.trim() || "not configured yet"}`,
        `Fallback reply path: ${replyLabel}`,
      ],
    };
  }

  return {
    title: "Email handoff",
    launchNote:
      "Launch the draft from the approved inbox, keep the reply path and footer intact, and update the send state after the actual send happens.",
    checklist: [
      "Verify the destination and subject before opening the draft.",
      "Launch the mailto draft or copy the saved subject and message into the approved inbox.",
      "Keep the footer note and reply path intact unless the operator is correcting a factual issue.",
      "Mark the communication sent, manual, or failed once the message leaves the inbox.",
    ],
    requirements: [
      `Sender inbox: ${inboxLabel}`,
      `Reply-to: ${replyLabel}`,
      `Sending domain: ${settings.sendingDomain.trim() || "not configured yet"}`,
    ],
  };
}
