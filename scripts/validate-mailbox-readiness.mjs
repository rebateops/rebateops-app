import dns from "node:dns/promises";

import { parseNamedArg, writeRuntimeJson } from "./runtime/_shared.mjs";

const defaultDomain = parseNamedArg("domain") || process.env.REBATEOPS_MAIL_DOMAIN || "rebateops.co";

const legacyGoogleMx = new Set([
  "aspmx.l.google.com",
  "alt1.aspmx.l.google.com",
  "alt2.aspmx.l.google.com",
  "alt3.aspmx.l.google.com",
  "alt4.aspmx.l.google.com",
]);

function flattenTxtRecords(records) {
  return records.map((record) => record.join("")).filter(Boolean);
}

function normalizeHost(value) {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

function buildCheck(ok, details, records = []) {
  return { ok, details, records };
}

async function resolveTxtRecords(hostname) {
  try {
    const records = await dns.resolveTxt(hostname);
    return flattenTxtRecords(records);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error.code === "ENODATA" || error.code === "ENOTFOUND")
    ) {
      return [];
    }

    throw error;
  }
}

async function resolveMxRecords(hostname) {
  try {
    const records = await dns.resolveMx(hostname);
    return records
      .map((record) => ({
        priority: record.priority,
        exchange: normalizeHost(record.exchange),
      }))
      .sort((left, right) => left.priority - right.priority || left.exchange.localeCompare(right.exchange));
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error.code === "ENODATA" || error.code === "ENOTFOUND")
    ) {
      return [];
    }

    throw error;
  }
}

function evaluateMx(records) {
  if (records.length === 0) {
    return buildCheck(false, "No MX records found.", records);
  }

  const exchanges = records.map((record) => record.exchange);
  const usesModernMx = exchanges.length === 1 && exchanges[0] === "smtp.google.com";
  const usesLegacyMx =
    exchanges.length > 0 && exchanges.every((exchange) => legacyGoogleMx.has(exchange));
  const mixesModes =
    exchanges.includes("smtp.google.com") && exchanges.some((exchange) => legacyGoogleMx.has(exchange));

  if (usesModernMx) {
    return buildCheck(true, "MX records use the current single-record Google Workspace setup.", records);
  }

  if (usesLegacyMx) {
    return buildCheck(true, "MX records use the supported legacy Google Workspace setup.", records);
  }

  if (mixesModes) {
    return buildCheck(
      false,
      "MX records mix smtp.google.com with legacy aspmx records. Choose one Google Workspace MX mode and remove the others.",
      records,
    );
  }

  return buildCheck(
    false,
    "MX records do not match the supported Google Workspace setup.",
    records,
  );
}

async function main() {
  const domain = defaultDomain;
  const [rootTxtRecords, dkimRecords, dmarcRecords, mxRecords] = await Promise.all([
    resolveTxtRecords(domain),
    resolveTxtRecords(`google._domainkey.${domain}`),
    resolveTxtRecords(`_dmarc.${domain}`),
    resolveMxRecords(domain),
  ]);

  const spfRecord = rootTxtRecords.find((record) => record.toLowerCase().startsWith("v=spf1")) ?? null;
  const dkimRecord = dkimRecords.find((record) => record.toLowerCase().startsWith("v=dkim1")) ?? null;
  const dmarcRecord = dmarcRecords.find((record) => record.toLowerCase().startsWith("v=dmarc1")) ?? null;

  const checks = {
    spf: spfRecord && spfRecord.includes("_spf.google.com")
      ? buildCheck(true, "SPF includes Google Workspace.", [spfRecord])
      : buildCheck(false, "SPF is missing or does not include Google Workspace.", spfRecord ? [spfRecord] : []),
    dkim: dkimRecord
      ? buildCheck(true, "DKIM selector google._domainkey is published.", [dkimRecord])
      : buildCheck(false, "DKIM selector google._domainkey is missing.", dkimRecords),
    dmarc: dmarcRecord
      ? buildCheck(true, "DMARC is published.", [dmarcRecord])
      : buildCheck(false, "DMARC is missing.", dmarcRecords),
    mx: evaluateMx(mxRecords),
  };

  const issues = Object.entries(checks)
    .filter(([, check]) => !check.ok)
    .map(([name, check]) => `${name.toUpperCase()}: ${check.details}`);

  const report = {
    checkedAt: new Date().toISOString(),
    domain,
    ready: issues.length === 0,
    checks,
    issues,
    recommendedNextSteps: issues.length
      ? [
          "Publish a DMARC TXT record such as v=DMARC1; p=none; rua=mailto:hello@rebateops.co.",
          "Use either smtp.google.com or the legacy aspmx MX set, but not both at once.",
          "After DNS changes propagate, send one test email and record the message headers for SPF, DKIM, and DMARC results.",
        ]
      : ["DNS posture looks good. Record one live message-header check before launch."],
  };

  await writeRuntimeJson("mailbox-readiness.json", report);

  if (!report.ready) {
    console.error("Mailbox readiness failed.");
    for (const issue of report.issues) {
      console.error(`- ${issue}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log("Mailbox readiness passed.");
}

main().catch((error) => {
  console.error("Mailbox readiness failed.");
  console.error(error);
  process.exitCode = 1;
});
