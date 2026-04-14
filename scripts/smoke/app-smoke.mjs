import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { pathExists, runtimeDir } from "../runtime/_shared.mjs";

const baseUrl = (process.env.REBATEOPS_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const unique = `${Date.now()}`;
const uniquePhone = `847${unique.slice(-7)}`;
const smokeGoLiveTargetAt = new Date(Date.now() + 86_400_000).toISOString();
const execFileAsync = promisify(execFile);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..", "..");

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();
  let json = null;

  if (text) {
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      json = JSON.parse(text);
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    json,
    text,
    headers: response.headers,
  };
}

function logStep(message) {
  console.log(`- ${message}`);
}

function matchAssetPath(html, pattern) {
  const matched = html.match(pattern);
  return matched?.[1] ?? null;
}

function matchTitle(html) {
  return html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? null;
}

async function createRuntimeBackup() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "rebateops-smoke-"));
  const backupDir = path.join(tempRoot, "rebate-store");
  const hadRuntime = await pathExists(runtimeDir);

  if (hadRuntime) {
    await fs.cp(runtimeDir, backupDir, { recursive: true, force: true });
  }

  return { tempRoot, backupDir, hadRuntime };
}

async function removePathWithRetry(targetPath, attempts = 4) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await fs.rm(targetPath, { recursive: true, force: true });
      return;
    } catch (error) {
      if (
        attempt === attempts ||
        !(error && typeof error === "object" && "code" in error && error.code === "ENOTEMPTY")
      ) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }
}

async function restoreRuntimeBackup(backup) {
  if (await pathExists(runtimeDir)) {
    await removePathWithRetry(runtimeDir);
  }

  if (backup.hadRuntime && (await pathExists(backup.backupDir))) {
    await fs.mkdir(path.dirname(runtimeDir), { recursive: true });
    await fs.cp(backup.backupDir, runtimeDir, { recursive: true, force: true });
  }

  await removePathWithRetry(backup.tempRoot);
}

async function runSmokeFlow() {
  logStep(`Using base URL ${baseUrl}`);

  await execFileAsync("node", ["scripts/runtime/seed-demo.mjs"], {
    cwd: projectRoot,
  });
  logStep("Seeded the deterministic demo runtime baseline.");

  const health = await request("/api/health");
  assert.equal(health.status, 200, "Expected /api/health to respond successfully.");
  assert.equal(health.json?.runtimeReady, true, "Expected runtime store to be writable.");
  logStep("Verified health route and runtime readiness.");

  const leadResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      contractorName: `Smoke Test HVAC ${unique}`,
      city: "Evanston",
      contactName: `Smoke Test Contact ${unique}`,
      email: `smoke-${unique}@example.com`,
      phone: uniquePhone,
      message: "Smoke test lead for starter motion and outreach dedupe.",
      utilityTerritory: "nicor_only",
      teamSize: "5_15",
      monthlyHeatPumpJobs: "6_15",
      biggestBlocker: "packet_prep",
    }),
  });
  assert.equal(leadResponse.status, 201, "Expected lead capture to succeed.");
  assert.equal(leadResponse.json?.duplicate, false, "Expected a fresh smoke-test lead.");
  const targetId = leadResponse.json?.targetId;
  assert.ok(targetId, "Expected lead capture to return a targetId.");
  logStep(`Created inbound lead target ${targetId}.`);

  const stageResponse = await request(`/api/targets/${targetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      stage: "contacted",
      noteAppend: "Smoke test promoted target into contacted.",
    }),
  });
  assert.equal(stageResponse.status, 200, "Expected target stage update to succeed.");
  logStep("Promoted the smoke-test target to contacted.");

  const guidedStarterResponse = await request(`/ops/targets/${targetId}`);
  assert.equal(guidedStarterResponse.status, 200, "Expected the smoke-test target cockpit to render.");
  assert.match(
    guidedStarterResponse.text,
    /Step <!-- -->1<!-- -->: <!-- -->Launch starter motion[\s\S]{0,2000}<button[^>]*>Launch starter motion<\/button>/,
    "Expected the guided flow to expose a direct starter-motion button.",
  );
  logStep("Verified the target cockpit exposes direct starter-motion guidance.");

  const starterResponse = await request(`/api/targets/${targetId}/starter-motion`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      customer: `Smoke Test HVAC ${unique} Pilot Install`,
      city: "Evanston",
      equipment: "Heat pump installation",
      dueWindow: "Submit within 90 days of install",
      starterTemplateLabel: "First install packet",
      prepareOutreach: true,
    }),
  });
  assert.equal(starterResponse.status, 201, "Expected first starter motion to succeed.");
  assert.equal(
    starterResponse.json?.reusedExistingJob,
    false,
    "Expected first starter motion to create a fresh linked job.",
  );
  assert.equal(
    starterResponse.json?.outreachPrepared,
    true,
    "Expected first starter motion to prepare outreach for a fresh contacted lead.",
  );
  const firstJobId = starterResponse.json?.job?.id;
  assert.ok(firstJobId, "Expected starter motion to return a linked job.");
  logStep(`Created the first linked job ${firstJobId} and prepared outreach.`);

  const targetAfterFirstStarter = await request(`/api/targets/${targetId}`);
  const communicationsAfterFirstStarter = targetAfterFirstStarter.json?.target?.communications ?? [];
  assert.equal(
    communicationsAfterFirstStarter.length,
    1,
    "Expected exactly one target-level outreach after the first starter motion.",
  );
  logStep("Verified one target-level outreach thread exists after first starter motion.");

  const invalidPilotConversionResponse = await request(`/api/targets/${targetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      stage: "pilot",
    }),
  });
  assert.equal(
    invalidPilotConversionResponse.status,
    400,
    "Expected pilot conversion without a go-live target to be rejected.",
  );
  assert.equal(
    invalidPilotConversionResponse.json?.error,
    "Pilot conversion requires a go-live target date.",
    "Expected the pilot conversion guard to explain the missing go-live target.",
  );

  const blockedPilotConversionResponse = await request(`/api/targets/${targetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      stage: "pilot",
      internalOwner: "Smoke desk",
        goLiveTargetAt: smokeGoLiveTargetAt,
      }),
  });
  assert.equal(
    blockedPilotConversionResponse.status,
    400,
    "Expected pilot conversion to stay blocked until the human launch gates are cleared.",
  );
  assert.equal(
    blockedPilotConversionResponse.json?.error,
    "Target still has unresolved human-gate blockers.",
    "Expected the pilot conversion guard to explain unresolved human-gate blockers.",
  );
  assert.ok(
    Array.isArray(blockedPilotConversionResponse.json?.humanGateBlockers) &&
      blockedPilotConversionResponse.json.humanGateBlockers.length > 0,
    "Expected blocked pilot conversion to surface the remaining human-gate blockers.",
  );
  assert.match(
    blockedPilotConversionResponse.json?.humanGateBlockers?.join(" ") ?? "",
    /Verify SPF, DKIM, DMARC|real contractor document|indicative pricing|claims boundary/,
    "Expected blocked pilot conversion to mention the new launch-gate blockers.",
  );
  logStep("Verified pilot conversion stays blocked until the launch gates and real-doc proof are cleared.");

  const invalidAssetPatchResponse = await request(`/api/jobs/${firstJobId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      assets: [
        {
          id: "asset-smoke-illegal",
          jobId: firstJobId,
          filename: "escape.txt",
          mimeType: "text/plain",
          storedPath: "/tmp/escape.txt",
          classification: "unknown",
          extractionStatus: "queued",
          uploadedAt: new Date().toISOString(),
          source: "operator",
          extractedFields: [],
        },
      ],
    }),
  });
  assert.equal(
    invalidAssetPatchResponse.status,
    400,
    "Expected the generic job PATCH route to reject direct asset injection.",
  );
  assert.match(
    invalidAssetPatchResponse.json?.error ?? "",
    /Direct asset updates are not allowed/i,
    "Expected direct asset updates to be rejected with a route-specific error.",
  );
  logStep("Verified the generic job PATCH route rejects direct asset injection.");

  const secondStarterResponse = await request(`/api/targets/${targetId}/starter-motion`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      customer: `Smoke Test HVAC ${unique} Should Reuse`,
      city: "Evanston",
      equipment: "Heat pump installation",
      dueWindow: "Submit within 90 days of install",
      starterTemplateLabel: "First install packet",
      prepareOutreach: true,
    }),
  });
  assert.equal(secondStarterResponse.status, 201, "Expected repeated starter motion to succeed.");
  assert.equal(
    secondStarterResponse.json?.reusedExistingJob,
    true,
    "Expected repeated starter motion to reuse the existing linked job.",
  );
  assert.equal(
    secondStarterResponse.json?.job?.id,
    firstJobId,
    "Expected repeated starter motion to return the original linked job.",
  );
  assert.equal(
    secondStarterResponse.json?.outreachPrepared,
    false,
    "Expected repeated starter motion to skip duplicate outreach.",
  );
  logStep("Verified starter motion is idempotent for jobs and outreach.");

  const jobsResponse = await request("/api/jobs");
  const linkedJobs = (jobsResponse.json?.jobs ?? []).filter((job) => job.targetId === targetId);
  assert.equal(
    linkedJobs.length,
    1,
    "Expected only one linked job for the smoke-test target after repeated starter motion.",
  );

  const bulkOutreachResponse = await request("/api/targets/bulk-outreach", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      targetIds: [targetId],
    }),
  });
  assert.equal(
    bulkOutreachResponse.status,
    400,
    "Expected bulk outreach to skip a target that already has outbound.",
  );
  assert.equal(
    bulkOutreachResponse.json?.skippedTargets?.[0]?.id,
    targetId,
    "Expected bulk outreach to report the smoke-test target as skipped.",
  );
  logStep("Verified bulk outreach respects the existing-outbound guard.");

  const phoneOnlyPayload = {
    contractorName: `Smoke Phone HVAC ${unique}`,
    contactName: `Smoke Phone Contact ${unique}`,
    city: "Skokie",
    phone: `312${unique.slice(-7)}`,
    utilityTerritory: "nicor_only",
    teamSize: "5_15",
    monthlyHeatPumpJobs: "6_15",
    biggestBlocker: "missing_docs",
    note: "Smoke test phone-only lead path.",
  };
  const phoneLeadResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(phoneOnlyPayload),
  });
  assert.equal(
    phoneLeadResponse.status,
    201,
    "Expected phone-only lead capture to create a new target.",
  );
  assert.equal(
    phoneLeadResponse.json?.duplicate,
    false,
    "Expected the first phone-only lead submission to be new.",
  );
  const phoneTargetId = phoneLeadResponse.json?.targetId;
  assert.ok(phoneTargetId, "Expected phone-only lead capture to return a targetId.");

  const phoneDuplicateResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(phoneOnlyPayload),
  });
  assert.equal(
    phoneDuplicateResponse.status,
    200,
    "Expected repeated phone-only lead capture to dedupe to the existing target.",
  );
  assert.equal(
    phoneDuplicateResponse.json?.duplicate,
    true,
    "Expected the second phone-only lead submission to be marked duplicate.",
  );
  assert.equal(
    phoneDuplicateResponse.json?.targetId,
    phoneTargetId,
    "Expected repeated phone-only lead capture to return the original target ID.",
  );
  logStep("Verified phone-only lead capture and duplicate matching.");

  const callOutreachResponse = await request("/api/targets/bulk-outreach", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      targetIds: [phoneTargetId],
    }),
  });
  assert.equal(
    callOutreachResponse.status,
    200,
    "Expected phone-first target outreach drafting to succeed.",
  );
  const callTargetResponse = await request(`/api/targets/${phoneTargetId}`);
  const callCommunication = callTargetResponse.json?.target?.communications?.at(-1);
  assert.equal(
    callCommunication?.channel,
    "call",
    "Expected phone-first outreach to default to a call channel.",
  );
  assert.equal(
    callCommunication?.subject,
    undefined,
    "Expected phone-first call drafts to omit a subject line.",
  );
  assert.match(
    callCommunication?.body ?? "",
    /Call plan for/,
    "Expected phone-first call drafts to save a call plan body.",
  );
  const callOutboundResponse = await request(`/ops/outbound?targetId=${phoneTargetId}`);
  assert.match(
    callOutboundResponse.text,
    /Launch call/,
    "Expected phone-first outbound work to expose a launch-call action.",
  );
  assert.doesNotMatch(
    callOutboundResponse.text,
    /Copy subject/,
    "Expected phone-first call drafts to hide the copy-subject action.",
  );
  assert.match(
    callOutboundResponse.text,
    /Copy call plan/,
    "Expected phone-first call drafts to relabel the copy action as call-plan copy.",
  );
  logStep("Verified phone-first call drafting and outbound actions.");

  const smsLeadPayload = {
    contractorName: `Smoke SMS HVAC ${unique}`,
    contactName: `Smoke SMS Contact ${unique}`,
    city: "Des Plaines",
    phone: `773${unique.slice(-7)}`,
    utilityTerritory: "comEd_nicor",
    teamSize: "16_50",
    monthlyHeatPumpJobs: "16_plus",
    biggestBlocker: "packet_prep",
    note: "Smoke test SMS-preference lead path.",
  };
  const smsLeadResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(smsLeadPayload),
  });
  assert.equal(
    smsLeadResponse.status,
    201,
    "Expected SMS-preference smoke target to be created successfully.",
  );
  const smsTargetId = smsLeadResponse.json?.targetId;
  assert.ok(smsTargetId, "Expected SMS-preference lead capture to return a targetId.");
  const smsTargetBeforeUpdate = await request(`/api/targets/${smsTargetId}`);
  const smsContact = smsTargetBeforeUpdate.json?.target?.contacts?.[0];
  assert.ok(smsContact, "Expected SMS-preference target to have an inbound contact.");
  const smsPreferenceUpdate = await request(`/api/targets/${smsTargetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      contacts: [
        {
          ...smsContact,
          preferredChannel: "sms",
        },
      ],
    }),
  });
  assert.equal(
    smsPreferenceUpdate.status,
    200,
    "Expected SMS-preference contact update to succeed.",
  );
  const smsOutreachResponse = await request("/api/targets/bulk-outreach", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      targetIds: [smsTargetId],
    }),
  });
  assert.equal(
    smsOutreachResponse.status,
    200,
    "Expected SMS-preference target outreach drafting to succeed.",
  );
  const smsTargetResponse = await request(`/api/targets/${smsTargetId}`);
  const smsCommunication = smsTargetResponse.json?.target?.communications?.at(-1);
  assert.equal(
    smsCommunication?.channel,
    "sms",
    "Expected SMS-preference outreach to draft an SMS thread.",
  );
  assert.equal(
    smsCommunication?.subject,
    undefined,
    "Expected SMS drafts to omit a subject line.",
  );
  const inboundResponse = await request("/ops/inbound");
  assert.match(
    inboundResponse.text,
    new RegExp(`Smoke SMS HVAC ${unique}[\\s\\S]{0,3000}Text contact`),
    "Expected the inbound inbox to expose a text-contact action for SMS-preference leads.",
  );
  const smsOutboundResponse = await request(`/ops/outbound?targetId=${smsTargetId}`);
  assert.match(
    smsOutboundResponse.text,
    /Launch SMS/,
    "Expected SMS-preference outbound work to expose a launch-SMS action.",
  );
  assert.doesNotMatch(
    smsOutboundResponse.text,
    /Copy subject/,
    "Expected SMS outbound drafts to hide the copy-subject action.",
  );
  assert.match(
    smsOutboundResponse.text,
    /Copy sms/,
    "Expected SMS outbound drafts to relabel the copy action as SMS copy.",
  );
  logStep("Verified SMS-preference drafting, inbox actions, and outbound actions.");

  const outreachOnlyLeadResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      contractorName: `Smoke Outreach HVAC ${unique}`,
      contactName: `Smoke Outreach Contact ${unique}`,
      city: "Naperville",
      email: `smoke-outreach-${unique}@example.com`,
      utilityTerritory: "nicor_only",
      teamSize: "16_50",
      monthlyHeatPumpJobs: "16_plus",
      biggestBlocker: "status_tracking",
      note: "Smoke test target for direct outreach guidance.",
    }),
  });
  assert.equal(
    outreachOnlyLeadResponse.status,
    201,
    "Expected direct-outreach smoke target to be created successfully.",
  );
  const outreachOnlyTargetId = outreachOnlyLeadResponse.json?.targetId;
  assert.ok(outreachOnlyTargetId, "Expected direct-outreach target creation to return a targetId.");
  const createLinkedJobResponse = await request(`/api/targets/${outreachOnlyTargetId}/create-job`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      customer: `Smoke Outreach HVAC ${unique} Demo Residence`,
      city: "Naperville",
      equipment: "Cold-climate heat pump installation",
      dueWindow: "Submit within 45 days of install",
      starterTemplateLabel: "Smoke outreach direct action",
    }),
  });
  assert.equal(
    createLinkedJobResponse.status,
    201,
    "Expected the direct-outreach smoke target to create a linked job successfully.",
  );
  const guidedOutreachResponse = await request(`/ops/targets/${outreachOnlyTargetId}`);
  assert.match(
    guidedOutreachResponse.text,
    /Draft the first outbound touch/,
    "Expected the guided flow to describe the first outreach action once a linked job exists.",
  );
  assert.match(
    guidedOutreachResponse.text,
    /Open outreach|href="#pre-pilot-outreach"/,
    "Expected the guided flow to expose a direct outreach action once a linked job exists.",
  );
  logStep("Verified the target cockpit exposes direct first-outreach guidance.");

  const homeResponse = await request("/");
  assert.equal(homeResponse.status, 200, "Expected the homepage to render.");
  assert.match(
    homeResponse.text,
    /Safe demo proof/,
    "Expected the homepage to expose the safe demo proof section.",
  );
  assert.match(
    homeResponse.text,
    /Open summary PDF/,
    "Expected the homepage to link to the public packet-proof artifact.",
  );
  const stylesheetAsset = matchAssetPath(
    homeResponse.text,
    /href=\"(\/_next\/static\/[^"]+\.css)\"/,
  );
  const scriptAsset = matchAssetPath(
    homeResponse.text,
    /src=\"(\/_next\/static\/[^"]+\.js)\"/,
  );
  assert.ok(stylesheetAsset, "Expected the homepage HTML to reference a standalone CSS asset.");
  assert.ok(scriptAsset, "Expected the homepage HTML to reference a standalone JS asset.");
  logStep("Verified public proof content on the homepage.");

  const stylesheetResponse = await fetch(`${baseUrl}${stylesheetAsset}`);
  assert.equal(
    stylesheetResponse.status,
    200,
    "Expected the homepage stylesheet asset to load successfully.",
  );
  const scriptResponse = await fetch(`${baseUrl}${scriptAsset}`);
  assert.equal(
    scriptResponse.status,
    200,
    "Expected the homepage script asset to load successfully.",
  );
  logStep("Verified standalone JS and CSS assets resolve from the homepage HTML.");

  const targetPageResponse = await request("/ops/targets/target-demo-001");
  assert.equal(targetPageResponse.status, 200, "Expected the demo target cockpit to render.");
  assert.equal(
    matchTitle(targetPageResponse.text),
    "Northwind Demo Pilot Target | RebateOps",
    "Expected the target cockpit to expose account-specific metadata.",
  );
  assert.match(
    targetPageResponse.text,
    /Open summary PDF/,
    "Expected the target cockpit to expose the summary PDF proof shortcut.",
  );
  assert.match(
    targetPageResponse.text,
    /Latest contractor-facing request:/,
    "Expected the target cockpit to expose the latest contractor-facing request label.",
  );
  logStep("Verified target cockpit proof shortcuts and latest request context.");

  const targetsBoardResponse = await request("/ops/targets");
  assert.equal(targetsBoardResponse.status, 200, "Expected the targets board to render.");
  assert.match(
    targetsBoardResponse.text,
    /Latest account motion/,
    "Expected the targets board to show latest account motion on target cards.",
  );
  assert.match(
    targetsBoardResponse.text,
    /Unassigned/,
    "Expected the targets board to expose the cleaned placeholder-owner label.",
  );
  assert.match(
    targetsBoardResponse.text,
    /Open upload view/,
    "Expected the targets board to expose the upload-view shortcut.",
  );
  logStep("Verified board-level proof and activity visibility.");

  const shareResponse = await request("/share/demo-upload-token-ashland");
  assert.equal(shareResponse.status, 200, "Expected the demo upload share page to render.");
  assert.equal(
    matchTitle(shareResponse.text),
    "Ashland Residence Upload Request | RebateOps",
    "Expected the shared upload page to expose recipient-specific metadata.",
  );
  assert.match(
    shareResponse.text,
    /What happens next/,
    "Expected the shared upload page to describe the next step.",
  );
  assert.match(
    shareResponse.text,
    /Coordination summary/,
    "Expected the shared upload page to expose coordination context.",
  );
  logStep("Verified shared upload status messaging.");

  const exportSummaryResponse = await request(
    "/api/jobs/job-demo-002/exports/export-demo-001/summary",
  );
  assert.equal(
    exportSummaryResponse.status,
    200,
    "Expected the demo packet summary PDF route to respond successfully.",
  );
  assert.match(
    exportSummaryResponse.headers.get("content-type") || "",
    /application\/pdf/,
    "Expected the packet summary route to serve a PDF.",
  );
  logStep("Verified the demo packet summary PDF route.");

  const packetPageResponse = await request("/ops/jobs/job-demo-002/packet");
  assert.equal(packetPageResponse.status, 200, "Expected the packet workspace to render.");
  assert.equal(
    matchTitle(packetPageResponse.text),
    "Ridge Residence Packet | RebateOps",
    "Expected the packet workspace to expose job-specific metadata.",
  );
  logStep("Verified route-specific metadata for target, packet, and shared-upload pages.");

  console.log("Smoke test passed.");
}

async function main() {
  const backup = await createRuntimeBackup();

  try {
    await runSmokeFlow();
    await restoreRuntimeBackup(backup);
    logStep("Restored the local runtime after smoke verification.");
  } catch (error) {
    await restoreRuntimeBackup(backup);
    console.error("Smoke test failed.");
    console.error(error);
    process.exitCode = 1;
  }
}

await main();
