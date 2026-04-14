import { normalizeEmailAddress, type GmailConnectionStatus } from "./gmail";
import type { OutboundSettings } from "./outbound-store";

export type LiveOutboundReadiness = {
  hasInbox: boolean;
  hasReplyTo: boolean;
  hasSendingDomain: boolean;
  hasGmailOAuthCredentials: boolean;
  isGmailConnected: boolean;
  connectedEmail: string | null;
  configuredSenderEmail: string | null;
  configuredReplyTo: string | null;
  configuredSendingDomain: string | null;
  senderMatchesConnectedEmail: boolean;
  replyToMatchesConnectedEmail: boolean;
  liveEmailSendReady: boolean;
  brandedSendReady: boolean;
  deliverabilityVerification: "not_checked_in_app" | "configured_unverified";
};

export function getLiveOutboundReadiness(
  settings: OutboundSettings,
  gmailStatus: GmailConnectionStatus,
): LiveOutboundReadiness {
  const hasInbox = Boolean(settings.senderEmail.trim());
  const hasReplyTo = Boolean(settings.replyTo.trim());
  const hasSendingDomain = Boolean(settings.sendingDomain.trim());
  const isGmailConnected = gmailStatus.isConnected;
  const connectedEmail = gmailStatus.connectedEmail;
  const configuredSenderEmail = settings.senderEmail.trim() || null;
  const configuredReplyTo = settings.replyTo.trim() || null;
  const configuredSendingDomain = settings.sendingDomain.trim() || null;
  const senderMatchesConnectedEmail =
    isGmailConnected &&
    Boolean(configuredSenderEmail) &&
    normalizeEmailAddress(configuredSenderEmail) === normalizeEmailAddress(connectedEmail);
  const replyToMatchesConnectedEmail =
    isGmailConnected &&
    Boolean(configuredReplyTo) &&
    normalizeEmailAddress(configuredReplyTo) === normalizeEmailAddress(connectedEmail);
  const liveEmailSendReady =
    isGmailConnected &&
    senderMatchesConnectedEmail &&
    replyToMatchesConnectedEmail &&
    Boolean(configuredReplyTo);
  const brandedSendReady = liveEmailSendReady && hasSendingDomain;

  return {
    hasInbox,
    hasReplyTo,
    hasSendingDomain,
    hasGmailOAuthCredentials: gmailStatus.hasOAuthCredentials,
    isGmailConnected,
    connectedEmail,
    configuredSenderEmail,
    configuredReplyTo,
    configuredSendingDomain,
    senderMatchesConnectedEmail,
    replyToMatchesConnectedEmail,
    liveEmailSendReady,
    brandedSendReady,
    deliverabilityVerification:
      senderMatchesConnectedEmail && Boolean(configuredReplyTo)
        ? "configured_unverified"
        : "not_checked_in_app",
  };
}
