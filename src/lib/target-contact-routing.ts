import type { CommunicationChannel } from "./rebate-records";
import type { TargetContact, TargetRecord } from "./target-store";
import { findBestContactRoute } from "./contact-quality";

export function getTargetContactEndpointForChannel(
  contact: TargetContact,
  channel: CommunicationChannel,
) {
  if (channel === "email") {
    return contact.email?.trim() || "";
  }

  if (channel === "sms" || channel === "call") {
    return contact.phone?.trim() || "";
  }

  return "";
}

export function getPreferredTargetContactChannel(
  contact: TargetContact,
): CommunicationChannel {
  if (contact.preferredChannel === "email" && contact.email?.trim()) {
    return "email";
  }

  if (
    (contact.preferredChannel === "sms" || contact.preferredChannel === "call") &&
    contact.phone?.trim()
  ) {
    return contact.preferredChannel;
  }

  if (contact.email?.trim()) {
    return "email";
  }

  if (contact.phone?.trim()) {
    return contact.preferredChannel === "sms" ? "sms" : "call";
  }

  return "email";
}

function rankTargetContact(contact: TargetContact) {
  if (contact.contactQuality) {
    return contact.contactQuality.score;
  }

  const preferredChannel = getPreferredTargetContactChannel(contact);
  const preferredEndpoint = getTargetContactEndpointForChannel(contact, preferredChannel);
  const hasAnyEndpoint = Boolean(contact.email?.trim() || contact.phone?.trim());

  return Number(Boolean(preferredEndpoint)) * 4 + Number(hasAnyEndpoint) * 2;
}

export function getBestTargetContact(target: Pick<TargetRecord, "contacts">) {
  return [...target.contacts]
    .sort((left, right) => rankTargetContact(right) - rankTargetContact(left))
    .find((contact) => rankTargetContact(contact) > 0) ?? null;
}

export function getBestTargetContactRoute(target: Pick<TargetRecord, "contacts">) {
  const ranked = findBestContactRoute(target.contacts);
  const contact = ranked?.contact ?? getBestTargetContact(target);

  if (!contact) {
    return null;
  }

  const preferredChannel =
    ranked?.assessment.preferredChannel ?? getPreferredTargetContactChannel(contact);
  const recipientEndpoint =
    ranked?.assessment.preferredEndpoint ||
    getTargetContactEndpointForChannel(contact, preferredChannel) ||
    contact.email?.trim() ||
    contact.phone?.trim() ||
    undefined;

  return {
    contact,
    preferredChannel,
    recipientEndpoint,
    contactQuality: ranked?.assessment ?? contact.contactQuality,
  };
}
