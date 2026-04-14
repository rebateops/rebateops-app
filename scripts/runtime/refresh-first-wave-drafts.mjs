const baseUrl = process.env.REBATEOPS_BASE_URL?.trim() || "http://localhost:3023";

const firstWaveTargets = [
  { id: "target-d63d33f6", name: "Eco Temp HVAC" },
  { id: "target-ab6a8318", name: "A-All Temp Heating & Cooling" },
  { id: "target-f3f53a27", name: "Mid-City Heating & HVAC" },
  { id: "target-4b823c48", name: "Knights HVAC" },
  { id: "target-8f246ab6", name: "Eco Air Pros Heating & Cooling" },
  { id: "target-dcabe919", name: "CHR Mechanical" },
  { id: "target-e0659d27", name: "Althoff Home Services" },
];

async function postJson(path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      `${path} failed with ${response.status}: ${payload.error || JSON.stringify(payload)}`,
    );
  }

  return payload;
}

const refreshOnly = process.argv.includes("--refresh-only");
const results = [];

for (const target of firstWaveTargets) {
  const refreshed = await postJson(`/api/targets/${target.id}/refresh-outreach`, {
    step: "request_examples",
  });

  let drafted = null;
  let draftError = null;

  if (!refreshOnly) {
    try {
      drafted = await postJson("/api/outbound/draft", {
        scope: "target",
        targetId: target.id,
        communicationId: refreshed.communicationId,
      });
    } catch (error) {
      draftError = error instanceof Error ? error.message : String(error);
    }
  }

  results.push({
    targetId: target.id,
    targetName: target.name,
    communicationId: refreshed.communicationId,
    recipientEndpoint: refreshed.recipientEndpoint,
    subject: refreshed.subject,
    gmailDraftId: drafted?.gmailResponse?.id || null,
    gmailMessageId: drafted?.gmailResponse?.message?.id || null,
    draftError,
  });
}

console.log(
  JSON.stringify(
    { ok: true, baseUrl, refreshOnly, refreshedCount: results.length, results },
    null,
    2,
  ),
);
