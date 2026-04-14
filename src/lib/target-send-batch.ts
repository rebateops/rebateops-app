import type { OutboundQueueItem } from "./outbound-store";
import type { TargetCockpitSummary } from "./target-insights";
import type { TargetContact, TargetRecord } from "./target-store";

export type SendBatchRouteQuality = "email_ready" | "phone_only" | "no_route";
export type SendBatchPriorityBand = "wave_1" | "wave_2" | "wave_3";

export type SendBatchCandidate = {
  score: number;
  priorityBand: SendBatchPriorityBand;
  routeQuality: SendBatchRouteQuality;
  isEligible: boolean;
  recommendedLabel: string;
  reason: string;
  personalizationStatus: "ready" | "needs_review";
  readinessNotes: string[];
};

type ContactRoute = {
  contact?: TargetContact;
  recipientEndpoint?: string;
  preferredChannel?: "email" | "sms" | "call";
};

function getRouteQuality(route: ContactRoute | null): SendBatchRouteQuality {
  if (!route?.recipientEndpoint) {
    return "no_route";
  }

  if (route.preferredChannel === "email" || route.recipientEndpoint.includes("@")) {
    return "email_ready";
  }

  return "phone_only";
}

function getHasOpenOutreach(outboundQueue: OutboundQueueItem[]) {
  return outboundQueue.some((row) => row.scope === "target");
}

function looksLikeNamedContact(name?: string) {
  const normalized = name?.trim().toLowerCase() || "";

  if (!normalized) {
    return false;
  }

  if (
    normalized.includes("info") ||
    normalized.includes("office") ||
    normalized.includes("dispatch") ||
    normalized.includes("service") ||
    normalized.includes("contact")
  ) {
    return false;
  }

  return normalized.split(" ").length >= 2;
}

export function buildTargetSendBatchCandidate({
  target,
  cockpit,
  outboundQueue,
  bestContactRoute,
}: {
  target: TargetRecord;
  cockpit: TargetCockpitSummary;
  outboundQueue: OutboundQueueItem[];
  bestContactRoute: ContactRoute | null;
}): SendBatchCandidate {
  const routeQuality = getRouteQuality(bestContactRoute);
  const hasOpenOutreach = getHasOpenOutreach(outboundQueue);
  const isActivePipelineStage = target.stage !== "lost" && target.stage !== "pilot";
  const isEligible = isActivePipelineStage && routeQuality !== "no_route" && !hasOpenOutreach;
  const hasNamedContact = looksLikeNamedContact(bestContactRoute?.contact?.name);
  const personalizationStatus = hasNamedContact ? "ready" : "needs_review";

  let score = cockpit.fitScore * 2;

  if (routeQuality === "email_ready") {
    score += 8;
  } else if (routeQuality === "phone_only") {
    score += 4;
  }

  if (target.stage === "queued") {
    score += 3;
  } else if (target.stage === "research") {
    score += 2;
  } else if (target.stage === "contacted") {
    score += 1;
  } else if (target.stage === "interested") {
    score += 2;
  }

  if (target.leadQualification?.biggestBlocker === "packet prep and checklist assembly") {
    score += 3;
  }

  if (target.leadQualification?.biggestBlocker === "corrections and kicked-back submissions") {
    score += 2;
  }

  if (cockpit.linkedJobCount === 0) {
    score += 2;
  }

  if (target.contacts.length > 0) {
    score += 1;
  }

  if (hasNamedContact) {
    score += 1;
  }

  if (!isEligible) {
    score -= 100;
  }

  let priorityBand: SendBatchPriorityBand = "wave_3";

  if (isEligible && score >= 28) {
    priorityBand = "wave_1";
  } else if (isEligible && score >= 24) {
    priorityBand = "wave_2";
  }

  const recommendedLabel =
    priorityBand === "wave_1"
      ? "Draft now"
      : priorityBand === "wave_2"
        ? "Draft this week"
        : "Keep in reserve";

  let reason = "Needs more contact or sequencing work before it should be in the first wave.";

  if (isEligible && routeQuality === "email_ready") {
    reason =
      "Direct email route, no existing outbound thread, and enough fit signals to justify a first-wave packet-example ask.";
  } else if (isEligible && routeQuality === "phone_only") {
    reason =
      "Usable contact route exists, but it is phone-first, so it should trail the email-ready batch.";
  } else if (hasOpenOutreach) {
    reason = "An outbound thread already exists, so this account does not belong in the untouched first-send wave.";
  } else if (routeQuality === "no_route") {
    reason = "No usable contact endpoint is saved yet.";
  }

  const readinessNotes = [
    routeQuality === "email_ready"
      ? "Direct email route is saved."
      : routeQuality === "phone_only"
        ? "Only a phone-first route is saved."
        : "No usable recipient endpoint is saved.",
    hasNamedContact
      ? `Named contact saved: ${bestContactRoute?.contact?.name}.`
      : "Contact route should be reviewed for personalization before send.",
    target.leadQualification?.biggestBlocker
      ? `Lead blocker captured: ${target.leadQualification.biggestBlocker}.`
      : "Lead blocker still needs a cleaner note for personalization.",
    hasOpenOutreach
      ? "An open outbound thread already exists."
      : "No open outbound thread exists yet.",
  ];

  return {
    score,
    priorityBand,
    routeQuality,
    isEligible,
    recommendedLabel,
    reason,
    personalizationStatus,
    readinessNotes,
  };
}
