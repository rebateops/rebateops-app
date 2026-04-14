import fs from "node:fs/promises";
import path from "node:path";

import {
  adminExportsDir,
  parseNamedArg,
  readRuntimeJson,
  timestampSlug,
} from "./_shared.mjs";

function decodeHtmlEntities(value) {
  if (!value) {
    return value;
  }

  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll(/&#(\d+);/g, (_, code) => String.fromCharCode(Number.parseInt(code, 10)));
}

function preferredChannel(contact) {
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

function bestContact(target) {
  return [...(target.contacts ?? [])]
    .sort((left, right) => {
      const leftScore = Number(Boolean(left.email?.trim())) * 4 + Number(Boolean(left.phone?.trim())) * 2;
      const rightScore = Number(Boolean(right.email?.trim())) * 4 + Number(Boolean(right.phone?.trim())) * 2;
      return rightScore - leftScore;
    })
    .find((contact) => contact.email?.trim() || contact.phone?.trim()) ?? null;
}

function routeQuality(contact) {
  if (!contact) {
    return "no_route";
  }

  return contact.email?.trim() ? "email_ready" : "phone_only";
}

function fitScore(target) {
  const qualification = target.leadQualification;
  let score = 0;

  if (qualification) {
    if (qualification.utilityTerritory === "ComEd + Nicor") score += 3;
    else if (
      qualification.utilityTerritory === "ComEd only" ||
      qualification.utilityTerritory === "Nicor only"
    ) score += 2;
    else score += 1;

    if (qualification.teamSize === "5-15 techs" || qualification.teamSize === "16-50 techs") score += 3;
    else if (qualification.teamSize === "1-4 techs") score += 1;
    else score += 2;

    if (qualification.monthlyHeatPumpJobs === "16+ heat-pump jobs/month") score += 3;
    else if (qualification.monthlyHeatPumpJobs === "6-15 heat-pump jobs/month") score += 2;
    else score += 1;

    if (
      qualification.biggestBlocker === "missing docs and homeowner chase" ||
      qualification.biggestBlocker === "packet prep and checklist assembly" ||
      qualification.biggestBlocker === "status tracking and follow-up ownership" ||
      qualification.biggestBlocker === "corrections and kicked-back submissions"
    ) score += 2;
    else score += 1;
  } else {
    score += 3;
  }

  if ((target.contacts ?? []).length > 0) score += 1;
  if ((target.communications ?? []).length > 0) score += 1;

  return score;
}

function buildCandidate(target) {
  const contact = bestContact(target);
  const quality = routeQuality(contact);
  const hasOpenOutreach = (target.communications ?? []).some(
    (entry) => entry.direction === "outbound" && entry.sendState !== "sent" && entry.sendState !== "failed",
  );
  const eligible = target.stage !== "lost" && target.stage !== "pilot" && quality !== "no_route" && !hasOpenOutreach;

  let score = fitScore(target) * 2;
  if (quality === "email_ready") score += 8;
  else if (quality === "phone_only") score += 4;

  if (target.stage === "queued") score += 3;
  else if (target.stage === "research") score += 2;
  else if (target.stage === "contacted") score += 1;
  else if (target.stage === "interested") score += 2;

  if (target.leadQualification?.biggestBlocker === "packet prep and checklist assembly") score += 3;
  if (target.leadQualification?.biggestBlocker === "corrections and kicked-back submissions") score += 2;
  if ((target.exampleJobIds ?? []).length === 0) score += 2;
  if ((target.contacts ?? []).length > 0) score += 1;
  if (!eligible) score -= 100;

  const wave = eligible && score >= 28 ? "wave_1" : eligible && score >= 24 ? "wave_2" : "wave_3";

  return {
    id: target.id,
    name: target.name,
    city: target.city,
    stage: target.stage,
    fitScore: fitScore(target),
    sendBatchScore: score,
    wave,
    routeQuality: quality,
    contactName: decodeHtmlEntities(contact?.name) ?? null,
    contactRole: decodeHtmlEntities(contact?.role) ?? null,
    contactChannel: contact ? preferredChannel(contact) : null,
    contactEndpoint:
      decodeHtmlEntities(contact?.email?.trim()) ||
      decodeHtmlEntities(contact?.phone?.trim()) ||
      null,
    biggestBlocker: target.leadQualification?.biggestBlocker ?? null,
    whyFit: target.whyFit,
    source: target.source,
    eligible,
  };
}

const limit = Number.parseInt(parseNamedArg("limit") ?? "15", 10);
const targetsDb = await readRuntimeJson("targets.json", { targets: [] });
const candidates = (targetsDb.targets ?? [])
  .map(buildCandidate)
  .filter((candidate) => candidate.eligible)
  .sort((left, right) => right.sendBatchScore - left.sendBatchScore)
  .slice(0, Number.isFinite(limit) ? limit : 15);

const createdAt = new Date().toISOString();
const exportDir = path.join(adminExportsDir, `first-send-batch-${timestampSlug()}`);
await fs.mkdir(exportDir, { recursive: true });

const summary = {
  createdAt,
  totalEligible: (targetsDb.targets ?? []).map(buildCandidate).filter((candidate) => candidate.eligible).length,
  selectedCount: candidates.length,
  candidates,
};

const markdown = [
  "# First Send Batch",
  "",
  `Generated: ${createdAt}`,
  "",
  `Eligible untouched candidates: ${summary.totalEligible}`,
  `Selected for review: ${candidates.length}`,
  "",
  "## Recommended first wave",
  "",
  ...candidates.flatMap((candidate, index) => [
    `### ${index + 1}. ${candidate.name}`,
    "",
    `- Target ID: \`${candidate.id}\``,
    `- Stage: \`${candidate.stage}\``,
    `- City: ${candidate.city}`,
    `- Send-batch score: ${candidate.sendBatchScore}`,
    `- Wave: \`${candidate.wave}\``,
    `- Route quality: \`${candidate.routeQuality}\``,
    `- Best contact: ${candidate.contactName ?? "No contact"}${candidate.contactRole ? ` (${candidate.contactRole})` : ""}`,
    `- Contact route: ${candidate.contactChannel ?? "n/a"}${candidate.contactEndpoint ? ` · ${candidate.contactEndpoint}` : ""}`,
    `- Biggest blocker: ${candidate.biggestBlocker ?? "Not captured"}`,
    `- Why fit: ${candidate.whyFit}`,
    `- Source: ${candidate.source}`,
    "",
  ]),
].join("\n");

await fs.writeFile(path.join(exportDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");
await fs.writeFile(path.join(exportDir, "summary.md"), `${markdown}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      exportDir,
      selectedCount: candidates.length,
      totalEligible: summary.totalEligible,
    },
    null,
    2,
  ),
);
