import type { CommunicationChannel } from "@/lib/rebate-records";

export type ContactRouteQuality = "strong" | "acceptable" | "weak" | "risky";

export type ContactQualityAssessment = {
  quality: ContactRouteQuality;
  score: number;
  reasonCodes: string[];
  recommendation: string;
  preferredChannel: CommunicationChannel;
  preferredEndpoint?: string;
  lastEvaluatedAt: string;
};

type ContactLike = {
  name: string;
  role: string;
  email?: string;
  phone?: string;
  preferredChannel: CommunicationChannel;
};

const GENERIC_LOCAL_PARTS = new Set([
  "admin",
  "billing",
  "contact",
  "dispatch",
  "hello",
  "help",
  "info",
  "office",
  "sales",
  "service",
  "support",
  "team",
]);

const ROLE_SIGNAL_SCORES: Array<{ pattern: RegExp; score: number; reason: string }> = [
  { pattern: /\b(owner|founder|president|principal|general manager|gm)\b/i, score: 18, reason: "decision_maker_role" },
  { pattern: /\b(office manager|operations manager|dispatcher|dispatch|service manager)\b/i, score: 14, reason: "operations_role" },
  { pattern: /\b(accounting|billing|coordinator|administrator|admin)\b/i, score: 8, reason: "supporting_office_role" },
];

function trim(value?: string) {
  return value?.trim() || "";
}

function looksLikeValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function extractLocalPart(email: string) {
  return email.toLowerCase().split("@")[0] ?? "";
}

function isNamedHuman(name: string) {
  const normalized = name.trim();
  const words = normalized.split(/\s+/).filter(Boolean);

  if (words.length < 2) {
    return false;
  }

  return words.every((word) => /^[A-Z][a-z'’-]+$/.test(word) || /^[A-Z][a-z]+\.$/.test(word));
}

function looksGenericMailbox(email: string) {
  return GENERIC_LOCAL_PARTS.has(extractLocalPart(email));
}

function getPreferredEndpoint(contact: ContactLike, preferredChannel: CommunicationChannel) {
  if (preferredChannel === "email" && trim(contact.email)) {
    return trim(contact.email);
  }

  if ((preferredChannel === "call" || preferredChannel === "sms") && trim(contact.phone)) {
    return trim(contact.phone);
  }

  return trim(contact.email) || trim(contact.phone) || "";
}

function getQualityFromScore(score: number): ContactRouteQuality {
  if (score >= 75) {
    return "strong";
  }

  if (score >= 55) {
    return "acceptable";
  }

  if (score >= 35) {
    return "weak";
  }

  return "risky";
}

export function evaluateContactQuality(contact: ContactLike): ContactQualityAssessment {
  const email = trim(contact.email);
  const phone = trim(contact.phone);
  const preferredChannel = contact.preferredChannel;
  const preferredEndpoint = getPreferredEndpoint(contact, preferredChannel);
  const reasonCodes: string[] = [];
  let score = 0;

  if (email) {
    if (looksLikeValidEmail(email)) {
      score += 26;
      reasonCodes.push("valid_email");
    } else {
      score -= 30;
      reasonCodes.push("malformed_email");
    }
  }

  if (phone) {
    score += 10;
    reasonCodes.push("phone_available");
  }

  if (preferredEndpoint) {
    score += 10;
    reasonCodes.push("preferred_channel_available");
  } else {
    score -= 20;
    reasonCodes.push("preferred_channel_missing");
  }

  if (email && looksGenericMailbox(email)) {
    score -= 12;
    reasonCodes.push("generic_mailbox");
  }

  if (isNamedHuman(contact.name)) {
    score += 20;
    reasonCodes.push("named_human_contact");
  } else {
    score -= 6;
    reasonCodes.push("generic_contact_name");
  }

  for (const signal of ROLE_SIGNAL_SCORES) {
    if (signal.pattern.test(contact.role)) {
      score += signal.score;
      reasonCodes.push(signal.reason);
      break;
    }
  }

  if (!trim(contact.role)) {
    score -= 10;
    reasonCodes.push("missing_role_context");
  }

  const quality = getQualityFromScore(score);

  return {
    quality,
    score,
    reasonCodes,
    recommendation:
      quality === "strong"
        ? "Good live route for outbound and scheduled sends."
        : quality === "acceptable"
          ? "Usable route, but keep watching for a better named contact."
          : quality === "weak"
            ? "Use only if no stronger named route is available."
            : "Hold for human review before relying on this route.",
    preferredChannel,
    preferredEndpoint: preferredEndpoint || undefined,
    lastEvaluatedAt: new Date().toISOString(),
  };
}

export function compareContactQuality(left: ContactLike, right: ContactLike) {
  const leftAssessment = evaluateContactQuality(left);
  const rightAssessment = evaluateContactQuality(right);

  return rightAssessment.score - leftAssessment.score;
}

export function findBestContactRoute<T extends ContactLike>(contacts: T[]) {
  const ranked = contacts
    .map((contact) => ({
      contact,
      assessment: evaluateContactQuality(contact),
    }))
    .sort((left, right) => right.assessment.score - left.assessment.score);

  return ranked[0] ?? null;
}

export function buildRouteWarning<T extends ContactLike>(
  contacts: T[],
  recipientEndpoint?: string,
) {
  const normalizedEndpoint = trim(recipientEndpoint).toLowerCase();
  const ranked = contacts.map((contact) => ({
    contact,
    assessment: evaluateContactQuality(contact),
  }));
  const recommended = [...ranked].sort(
    (left, right) => right.assessment.score - left.assessment.score,
  )[0];
  const matched = ranked.find((entry) => {
    const endpoints = [
      trim(entry.contact.email).toLowerCase(),
      trim(entry.contact.phone).toLowerCase(),
      trim(entry.assessment.preferredEndpoint).toLowerCase(),
    ].filter(Boolean);
    return normalizedEndpoint ? endpoints.includes(normalizedEndpoint) : false;
  });

  if (!recommended) {
    return {
      routeQuality: null,
      routeRecommendation: null,
      routeWarning: normalizedEndpoint ? "This row has no saved contact record behind the current endpoint." : "No saved outbound route is configured yet.",
    };
  }

  if (!matched) {
    return {
      routeQuality: recommended.assessment.quality,
      routeRecommendation: `${recommended.contact.name} via ${recommended.assessment.preferredChannel}`,
      routeWarning: normalizedEndpoint
        ? `Current row is not tied to the best saved route. Prefer ${recommended.contact.name} via ${recommended.assessment.preferredChannel}.`
        : `No recipient is set. Prefer ${recommended.contact.name} via ${recommended.assessment.preferredChannel}.`,
    };
  }

  if (matched.assessment.score + 8 < recommended.assessment.score) {
    return {
      routeQuality: matched.assessment.quality,
      routeRecommendation: `${recommended.contact.name} via ${recommended.assessment.preferredChannel}`,
      routeWarning: `A stronger contact exists on this target. Prefer ${recommended.contact.name} via ${recommended.assessment.preferredChannel}.`,
    };
  }

  return {
    routeQuality: matched.assessment.quality,
    routeRecommendation: `${recommended.contact.name} via ${recommended.assessment.preferredChannel}`,
    routeWarning: matched.assessment.quality === "risky" ? matched.assessment.recommendation : undefined,
  };
}
