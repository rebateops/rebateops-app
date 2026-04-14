import type { TargetRecord } from "./target-store";
import { getBestTargetContact } from "./target-contact-routing";

export type InboundLeadSummary = {
  targetId: string;
  targetName: string;
  city: string;
  stage: TargetRecord["stage"];
  latestLeadAt: string;
  latestActivityAt: string;
  primaryEmail?: string;
  primaryPhone?: string;
  primaryContactName?: string;
  primaryContactRole?: string;
  primaryPreferredChannel?: TargetRecord["contacts"][number]["preferredChannel"];
  note: string;
  utilityTerritory?: string;
  teamSize?: string;
  monthlyHeatPumpJobs?: string;
  biggestBlocker?: string;
  latestCommunicationSummary?: string;
  latestCommunicationChannel?: string;
  latestCommunicationSendState?: string;
};

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function findLeadActivity(target: TargetRecord) {
  return [...target.activities]
    .filter((activity) => activity.kind === "lead")
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())[0];
}

function findLatestActivity(target: TargetRecord) {
  return [...target.activities].sort(
    (left, right) => new Date(right.at).getTime() - new Date(left.at).getTime(),
  )[0];
}

function findDisplayActivity(target: TargetRecord) {
  const sorted = [...target.activities]
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
    .filter((activity) => {
      if (activity.body.startsWith("Added contact ")) {
        return false;
      }

      if (activity.body === "Target created from inbound or operator input.") {
        return false;
      }

      return true;
    });

  return (
    sorted.find((activity) => activity.kind === "note") ??
    sorted.find((activity) => activity.kind === "communication") ??
    sorted.find((activity) => activity.kind === "lead") ??
    sorted[0]
  );
}

function findLatestCommunication(target: TargetRecord) {
  return [...(target.communications ?? [])].sort(
    (left, right) => new Date(right.at).getTime() - new Date(left.at).getTime(),
  )[0];
}

function findInboundContact(target: TargetRecord) {
  return (
    target.contacts.find(
      (contact) =>
        contact.role.toLowerCase().includes("inbound") ||
        Boolean(contact.email) ||
        Boolean(contact.phone),
    ) ?? getBestTargetContact(target)
  );
}

export function isInboundLeadTarget(target: TargetRecord) {
  return Boolean(findLeadActivity(target));
}

export function buildInboundLeadSummaries(targets: TargetRecord[]) {
  return targets
    .filter(isInboundLeadTarget)
    .map((target) => {
      const leadActivity = findLeadActivity(target);
      const latestActivity = findLatestActivity(target);
      const displayActivity = findDisplayActivity(target);
      const latestCommunication = findLatestCommunication(target);
      const contact = findInboundContact(target);

      return {
        targetId: target.id,
        targetName: target.name,
        city: target.city,
        stage: target.stage,
        latestLeadAt: leadActivity?.at ?? target.createdAt,
        latestActivityAt: target.updatedAt,
        primaryEmail: contact?.email,
        primaryPhone: contact?.phone,
        primaryContactName: contact?.name,
        primaryContactRole: contact?.role,
        primaryPreferredChannel: contact?.preferredChannel,
        note: displayActivity?.body ?? latestActivity?.body ?? leadActivity?.body ?? target.whyFit,
        utilityTerritory: target.leadQualification?.utilityTerritory,
        teamSize: target.leadQualification?.teamSize,
        monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
        biggestBlocker: target.leadQualification?.biggestBlocker,
        latestCommunicationSummary: latestCommunication?.summary,
        latestCommunicationChannel: latestCommunication?.channel,
        latestCommunicationSendState: latestCommunication?.sendState,
      } satisfies InboundLeadSummary;
    })
    .sort(
      (left, right) => new Date(right.latestLeadAt).getTime() - new Date(left.latestLeadAt).getTime(),
    );
}

export function findInboundLeadDuplicate(
  targets: TargetRecord[],
  input: {
    contractorName: string;
    city: string;
    email?: string;
    phone?: string;
  },
) {
  const email = input.email ? normalizeText(input.email) : null;
  const phone = input.phone ? normalizeText(input.phone) : null;
  const contractorName = normalizeText(input.contractorName);
  const city = normalizeText(input.city);

  return targets.find((target) => {
    const sameEmail =
      email &&
      (normalizeText(target.source) === email ||
        target.contacts.some((contact) => contact.email && normalizeText(contact.email) === email));

    if (sameEmail) {
      return true;
    }

    const samePhone =
      phone &&
      target.contacts.some((contact) => contact.phone && normalizeText(contact.phone) === phone);

    if (samePhone) {
      return true;
    }

    return normalizeText(target.name) === contractorName && normalizeText(target.city) === city;
  });
}
