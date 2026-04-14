import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { pathExists, runtimeDir } from "../runtime/_shared.mjs";

const baseUrl = (process.env.REBATEOPS_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDir, "..", "..");

async function request(route, init = {}) {
  const response = await fetch(`${baseUrl}${route}`, init);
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

async function createRuntimeBackup() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "rebateops-packet-smoke-"));
  const backupDir = path.join(tempRoot, "rebate-store");
  const hadRuntime = await pathExists(runtimeDir);

  if (hadRuntime) {
    await fs.cp(runtimeDir, backupDir, { recursive: true, force: true });
  }

  return { tempRoot, backupDir, hadRuntime };
}

async function seedDemoRuntimeBaseline() {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  await execFileAsync("node", ["scripts/runtime/seed-demo.mjs"], {
    cwd: workspaceRoot,
  });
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

async function createTargetAndJob({ grantConsent = true } = {}) {
  const localUnique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const localPhone = `224${localUnique.slice(-7)}`;
  const leadResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      contractorName: `Packet Smoke HVAC ${localUnique}`,
      city: "Highland Park",
      contactName: `Packet Smoke Contact ${localUnique}`,
      email: `packet-smoke-${localUnique}@example.com`,
      phone: localPhone,
      message: "Packet intake rehearsal lead.",
      utilityTerritory: "nicor_only",
      teamSize: "5_15",
      monthlyHeatPumpJobs: "6_15",
      biggestBlocker: "packet_prep",
    }),
  });
  assert.equal(leadResponse.status, 201, "Expected packet smoke lead capture to succeed.");
  const targetId = leadResponse.json?.targetId;
  assert.ok(targetId, "Expected packet smoke lead to return a target ID.");

  const stagePayload = {
    stage: "contacted",
    noteAppend: "Packet rehearsal promoted target into contacted.",
    ...(grantConsent
      ? {
          packetHandlingConsent: {
            redactedPacketExamplesApproved: true,
            authorizedSenderConfirmed: true,
            dpaSigned: false,
            unredactedFilesApproved: false,
            notes: "Seeded for packet intake rehearsal with redacted packet examples only.",
            lastUpdatedAt: new Date().toISOString(),
            lastUpdatedBy: "Packet intake rehearsal",
          },
        }
      : {}),
  };
  const stageResponse = await request(`/api/targets/${targetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(stagePayload),
  });
  assert.equal(stageResponse.status, 200, "Expected packet smoke stage update to succeed.");

  const starterResponse = await request(`/api/targets/${targetId}/starter-motion`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      customer: `Packet Smoke Install ${localUnique}`,
      city: "Highland Park",
      equipment: "Heat pump installation",
      dueWindow: "Submit within 90 days of install",
      starterTemplateLabel: "Packet rehearsal job",
      prepareOutreach: false,
    }),
  });
  assert.equal(starterResponse.status, 201, "Expected packet smoke starter motion to succeed.");
  const jobId = starterResponse.json?.job?.id;
  assert.ok(jobId, "Expected packet smoke starter motion to return a job ID.");

  return { targetId, jobId };
}

async function verifyUploadsFailClosedWithoutConsent(jobId) {
  const directForm = new FormData();
  directForm.append("file", new File([Buffer.from("Blocked direct upload")], "blocked-direct.txt", { type: "text/plain" }));

  const directUpload = await request(`/api/jobs/${jobId}/files`, {
    method: "POST",
    body: directForm,
  });
  assert.equal(
    directUpload.status,
    409,
    "Expected direct uploads to be blocked when packet-handling consent is missing.",
  );

  const requestUpload = await request(`/api/jobs/${jobId}/request-upload`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      contact: "Blocked Consent Contact",
      recipientEndpoint: "blocked-consent@example.com",
      requestedItem: "utility bill PDF or screenshot",
      label: "Blocked consent upload request",
      nextTouchAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      sendState: "draft",
    }),
  });
  assert.equal(requestUpload.status, 201, "Expected upload request creation to succeed without sending.");

  const shareToken = String(requestUpload.json?.uploadUrl || "").split("/share/")[1];
  assert.ok(shareToken, "Expected upload request creation to return a share token.");

  const sharedForm = new FormData();
  sharedForm.append("file", new File([Buffer.from("Blocked shared upload")], "blocked-shared.txt", { type: "text/plain" }));

  const sharedUpload = await request(`/api/share/${shareToken}/upload`, {
    method: "POST",
    body: sharedForm,
  });
  assert.equal(
    sharedUpload.status,
    409,
    "Expected shared uploads to be blocked when packet-handling consent is missing.",
  );
}

async function createPacketBundleFiles(tempRoot) {
  const invoicePath = path.join(tempRoot, "packet-smoke-invoice.txt");
  const utilityPath = path.join(tempRoot, "packet-smoke-utility.csv");
  const paymentPath = path.join(tempRoot, "packet-smoke-payment.json");
  const pdfSource = path.join(
    workspaceRoot,
    "marketing-site",
    "assets",
    "RebateOps-Proof-Overview.pdf",
  );
  const pdfPath = path.join(tempRoot, "packet-smoke-proof-overview.pdf");

  await Promise.all([
    fs.writeFile(
      invoicePath,
      [
        "Invoice total: $12,450.75",
        "Install date: 2026-03-18",
        "Contractor: Packet Smoke HVAC",
        "Packet note: utility and payment follow-up bundled for review.",
      ].join("\n"),
    ),
    fs.writeFile(
      utilityPath,
      [
        "account,service_date,usage_kwh,amount_due",
        "927401,2026-03-11,842,$184.22",
        "927401,2026-03-12,821,$180.11",
      ].join("\n"),
    ),
    fs.writeFile(
      paymentPath,
      JSON.stringify(
        {
          receivedAt: "2026-03-19",
          method: "check",
          memo: "Packet smoke payment proof",
          amount: 12450.75,
        },
        null,
        2,
      ),
    ),
    fs.copyFile(pdfSource, pdfPath),
  ]);

  return [
    { filename: "packet-smoke-invoice.txt", mimeType: "text/plain", storedPath: invoicePath },
    { filename: "packet-smoke-utility.csv", mimeType: "text/csv", storedPath: utilityPath },
    { filename: "packet-smoke-payment.json", mimeType: "application/json", storedPath: paymentPath },
    {
      filename: "packet-smoke-proof-overview.pdf",
      mimeType: "application/pdf",
      storedPath: pdfPath,
    },
  ];
}

async function uploadPacketBundle(jobId) {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "rebateops-packet-bundle-"));
  const bundleFiles = await createPacketBundleFiles(tempRoot);
  const uploadedAssets = [];

  try {
    for (const file of bundleFiles) {
      const form = new FormData();
      const buffer = await fs.readFile(file.storedPath);
      form.append("file", new File([buffer], file.filename, { type: file.mimeType }));
      form.append("source", "shared_upload");

      const uploadResponse = await request(`/api/jobs/${jobId}/files`, {
        method: "POST",
        body: form,
      });
      assert.equal(uploadResponse.status, 201, `Expected upload for ${file.filename} to succeed.`);
      const assets = uploadResponse.json?.job?.assets ?? [];
      const uploadedAsset = assets.find((asset) => asset.filename === file.filename);
      assert.ok(uploadedAsset, `Expected to find ${file.filename} in the rehearsal job.`);
      assert.equal(
        uploadedAsset.validationStatus,
        "pending_real_validation",
        `Expected ${file.filename} to start in pending_real_validation.`,
      );
      assert.equal(
        uploadedAsset.proofOrigin,
        "live_upload",
        `Expected ${file.filename} to be marked as live_upload proof.`,
      );
      uploadedAssets.push(uploadedAsset);
    }

    return uploadedAssets;
  } finally {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
}

async function verifyDocsReviewContainsAll(filenames) {
  const reviewPage = await request("/ops/docs-review?filter=pending_validation");
  assert.equal(reviewPage.status, 200, "Expected docs-review pending validation page to render.");

  for (const filename of filenames) {
    assert.match(
      reviewPage.text,
      new RegExp(filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      `Expected the uploaded rehearsal file ${filename} to appear in pending validation review.`,
    );
  }
}

async function verifyDocsReviewMissing(filter, filename) {
  const reviewPage = await request(`/ops/docs-review?filter=${filter}`);
  assert.equal(reviewPage.status, 200, `Expected docs-review ${filter} page to render.`);
  assert.doesNotMatch(
    reviewPage.text,
    new RegExp(filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `Did not expect ${filename} to appear in the ${filter} queue.`,
  );
}

async function verifyDocsReviewPresent(filter, filename) {
  const reviewPage = await request(`/ops/docs-review?filter=${filter}`);
  assert.equal(reviewPage.status, 200, `Expected docs-review ${filter} page to render.`);
  assert.match(
    reviewPage.text,
    new RegExp(filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `Expected ${filename} to appear in the ${filter} queue.`,
  );
}

async function verifyRejectGuard(jobId, assetId) {
  const rejectWithoutReason = await request(`/api/jobs/${jobId}/files/${assetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      validationStatus: "real_rejected",
    }),
  });
  assert.equal(
    rejectWithoutReason.status,
    400,
    "Expected rejection without a reason code to be blocked.",
  );

  const rejectWithReason = await request(`/api/jobs/${jobId}/files/${assetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      validationStatus: "real_rejected",
      validationReasonCode: "missing_pages",
      validationNote: "Missing supporting pages in the rehearsal packet.",
    }),
  });
  assert.equal(rejectWithReason.status, 200, "Expected rejection with a reason code to succeed.");
  const updatedAsset = rejectWithReason.json?.job?.assets?.find((asset) => asset.id === assetId);
  assert.equal(updatedAsset?.validationStatus, "real_rejected");
  assert.equal(updatedAsset?.validationReasonCode, "missing_pages");
  assert.equal(updatedAsset?.validationNote, "Missing supporting pages in the rehearsal packet.");
}

async function verifyInvalidPacketWriteFailsClosed(jobId) {
  const beforeResponse = await request(`/api/jobs/${jobId}`);
  assert.equal(beforeResponse.status, 200, "Expected rehearsal job to load before invalid packet write.");
  const beforeInstalledCost = beforeResponse.json?.job?.draft?.installedCost;

  const invalidPacketUpdate = await request(`/api/jobs/${jobId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      draft: {
        installedCost: "not-a-number",
      },
    }),
  });
  assert.equal(
    invalidPacketUpdate.status,
    400,
    "Expected invalid packet updates to be rejected before persistence.",
  );

  const afterResponse = await request(`/api/jobs/${jobId}`);
  assert.equal(afterResponse.status, 200, "Expected rehearsal job to reload after invalid packet write.");
  assert.equal(
    afterResponse.json?.job?.draft?.installedCost,
    beforeInstalledCost,
    "Expected invalid packet writes to leave the persisted packet draft unchanged.",
  );
}

async function verifyGenericJobAssetsAreRejected(jobId) {
  const response = await request(`/api/jobs/${jobId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      assets: [
        {
          id: "asset-bogus",
          storedPath: "runtime/rebate-store/uploads/bogus/asset-bogus.txt",
        },
      ],
    }),
  });

  assert.equal(
    response.status,
    400,
    "Expected raw asset updates through the generic job route to be rejected.",
  );
}

async function verifyPersistedAssetState(jobId, assetId, expected) {
  const jobResponse = await request(`/api/jobs/${jobId}`);
  assert.equal(jobResponse.status, 200, "Expected the rehearsal job to reload after review updates.");
  const persistedAsset = jobResponse.json?.job?.assets?.find((asset) => asset.id === assetId);
  assert.ok(persistedAsset, "Expected the reviewed rehearsal asset to persist after reload.");
  assert.equal(persistedAsset?.validationStatus, expected.validationStatus);
  assert.equal(persistedAsset?.validationReasonCode, expected.validationReasonCode);
  assert.equal(persistedAsset?.validationNote, expected.validationNote);
}

async function verifyArtifactValidationEndpoint() {
  const payload = {
    kind: "document",
    payload: {
      id: "artifact-validate-001",
      jobId: "job-artifact-001",
      filename: "artifact-validation.txt",
      mimeType: "text/plain",
      storedPath: "runtime/rebate-store/uploads/job-artifact-001/artifact-validation.txt",
      classification: "invoice",
      extractionStatus: "queued",
      uploadedAt: "2026-03-24T18:47:00.000Z",
      source: "operator",
      extractedFields: [],
      validationStatus: "pending_real_validation",
      proofOrigin: "live_upload",
    },
  };
  const response = await request("/api/artifacts/validate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  assert.equal(response.status, 200, "Expected artifact validation endpoint to accept a valid document.");
  assert.equal(response.json?.valid, true, "Expected artifact validation endpoint to return valid=true.");
}

async function main() {
  const backup = await createRuntimeBackup();

  try {
    logStep(`Using base URL ${baseUrl}`);

    await seedDemoRuntimeBaseline();
    logStep("Seeded a clean demo runtime baseline for the packet rehearsal.");

    const health = await request("/api/health");
    assert.equal(health.status, 200, "Expected /api/health to respond successfully.");
    assert.equal(health.json?.runtimeReady, true, "Expected runtime store to be writable.");
    logStep("Verified runtime readiness.");

    await verifyArtifactValidationEndpoint();
    logStep("Verified the artifact-validation endpoint with a valid document fixture.");

    const { jobId: blockedJobId } = await createTargetAndJob({ grantConsent: false });
    await verifyUploadsFailClosedWithoutConsent(blockedJobId);
    logStep("Verified direct and shared uploads fail closed when packet-handling consent is missing.");

    const { jobId } = await createTargetAndJob({ grantConsent: true });
    logStep(`Created rehearsal job ${jobId} with packet-handling consent on file.`);

    const uploadedAssets = await uploadPacketBundle(jobId);
    logStep("Uploaded a mixed packet bundle and confirmed each file is pending real validation.");

    await verifyDocsReviewContainsAll(uploadedAssets.map((asset) => asset.filename));
    logStep("Verified the uploaded rehearsal bundle appears in pending validation review.");

    const rejectedAsset = uploadedAssets.find((asset) => asset.filename.includes("invoice"));
    assert.ok(rejectedAsset, "Expected to find the invoice file for rejection rehearsal.");

    await verifyRejectGuard(jobId, rejectedAsset.id);
    logStep("Verified live-document rejection requires a reason code and persists it.");

    await verifyPersistedAssetState(jobId, rejectedAsset.id, {
      validationStatus: "real_rejected",
      validationReasonCode: "missing_pages",
      validationNote: "Missing supporting pages in the rehearsal packet.",
    });
    await verifyInvalidPacketWriteFailsClosed(jobId);
    logStep("Verified invalid packet writes fail closed without mutating the stored draft.");
    await verifyGenericJobAssetsAreRejected(jobId);
    logStep("Verified raw assets are rejected by the generic job update route.");
    await verifyDocsReviewMissing("pending_validation", rejectedAsset.filename);
    await verifyDocsReviewPresent("rejected", rejectedAsset.filename);
    logStep("Verified rejected documents leave pending validation and appear in the rejected queue.");

    const acceptedAsset = uploadedAssets.find((asset) => asset.filename.endsWith(".pdf"));
    assert.ok(acceptedAsset, "Expected to find a PDF bundle file for acceptance rehearsal.");

    const acceptResponse = await request(`/api/jobs/${jobId}/files/${acceptedAsset.id}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        validationStatus: "real_accepted",
        validationNote: "Looks complete enough for live packet review.",
      }),
    });
    assert.equal(acceptResponse.status, 200, "Expected live proof acceptance to succeed.");
    await verifyPersistedAssetState(jobId, acceptedAsset.id, {
      validationStatus: "real_accepted",
      validationReasonCode: undefined,
      validationNote: "Looks complete enough for live packet review.",
    });
    await verifyDocsReviewMissing("pending_validation", acceptedAsset.filename);
    await verifyDocsReviewMissing("rejected", acceptedAsset.filename);
    logStep("Verified accepted live proof leaves the pending validation queue.");

    console.log("Packet intake rehearsal passed.");
  } finally {
    await restoreRuntimeBackup(backup);
    logStep("Restored the local runtime after packet rehearsal.");
  }
}

main().catch((error) => {
  console.error("Packet intake rehearsal failed.");
  console.error(error);
  process.exitCode = 1;
});
