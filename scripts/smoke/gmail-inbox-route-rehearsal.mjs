import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import {
  ensureRuntimeDir,
  pathExists,
  projectRoot,
  runtimeDir,
  writeRuntimeJson,
} from "../runtime/_shared.mjs";

const port =
  Number(process.env.REBATEOPS_GMAIL_REHEARSAL_PORT || "") ||
  3100 + Math.floor(Math.random() * 400);
const baseUrl = `http://127.0.0.1:${port}`;
function logStep(message) {
  console.log(`- ${message}`);
}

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

async function createRuntimeBackup() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "rebateops-gmail-smoke-"));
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

async function seedDemoRuntime() {
  const child = spawn(process.execPath, ["scripts/runtime/seed-demo.mjs"], {
    cwd: projectRoot,
    stdio: "inherit",
    env: process.env,
  });

  await new Promise((resolve, reject) => {
    child.once("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Failed to seed demo runtime (exit ${code ?? "unknown"}).`));
    });
    child.once("error", reject);
  });
}

async function waitForServerReady() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {}

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error("Timed out waiting for the mock Gmail rehearsal server.");
}

async function startMockServer() {
  const child = spawn(process.execPath, ["scripts/start-standalone.mjs", "--port", String(port)], {
    cwd: projectRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      REBATEOPS_GMAIL_MOCK: "1",
      PORT: String(port),
    },
  });

  await waitForServerReady();
  return child;
}

async function stopServer(child) {
  if (!child || child.killed) {
    return;
  }

  child.kill("SIGINT");
  await new Promise((resolve) => {
    child.once("exit", () => resolve());
    setTimeout(resolve, 4000);
  });
}

async function createTargetAndJob({ grantConsent = true } = {}) {
  const localUnique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const leadResponse = await request("/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      contractorName: `Inbox Route HVAC ${localUnique}`,
      city: "Chicago",
      contactName: `Inbox Route Contact ${localUnique}`,
      email: `inbox-route-${localUnique}@example.com`,
      phone: `773${localUnique.slice(-7)}`,
      note: "Gmail route rehearsal lead.",
      utilityTerritory: "comEd_only",
      teamSize: "5_15",
      monthlyHeatPumpJobs: "6_15",
      biggestBlocker: "missing_docs",
    }),
  });
  assert.equal(leadResponse.status, 201, "Expected lead capture to succeed.");
  const targetId = leadResponse.json?.targetId;
  assert.ok(targetId, "Expected lead capture to return a target ID.");

  const stageResponse = await request(`/api/targets/${targetId}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      stage: "contacted",
      noteAppend: "Prepared target for Gmail inbox rehearsal.",
    }),
  });
  assert.equal(stageResponse.status, 200, "Expected target stage update to succeed.");

  if (grantConsent) {
    const packetHandlingResponse = await request(`/api/targets/${targetId}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        packetHandlingConsent: {
          redactedPacketExamplesApproved: true,
          authorizedSenderConfirmed: true,
          dpaSigned: false,
          unredactedFilesApproved: false,
          notes: "Seeded for Gmail inbox route rehearsal with redacted packet examples only.",
          lastUpdatedAt: new Date().toISOString(),
          lastUpdatedBy: "Gmail inbox rehearsal",
        },
        noteAppend: "Confirmed redacted packet-example handling for Gmail inbox rehearsal.",
      }),
    });
    assert.equal(
      packetHandlingResponse.status,
      200,
      "Expected packet handling permissions update to succeed.",
    );
  }

  const starterResponse = await request(`/api/targets/${targetId}/starter-motion`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      customer: `Inbox Route Install ${localUnique}`,
      city: "Chicago",
      equipment: "Heat pump installation",
      dueWindow: "Submit within 90 days of install",
      starterTemplateLabel: "Gmail inbox rehearsal job",
      prepareOutreach: false,
    }),
  });
  assert.equal(starterResponse.status, 201, "Expected starter motion to succeed.");

  return {
    targetId,
    jobId: starterResponse.json?.job?.id,
  };
}

async function verifyPacketExampleRouteFailsWithoutConsent(targetId) {
  const response = await request("/api/gmail/messages/mock-message-packets", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      action: "log_packet_examples",
      targetId,
      saveAttachments: true,
    }),
  });
  assert.equal(
    response.status,
    409,
    "Expected Gmail packet imports to be blocked when packet-handling consent is missing.",
  );
}

async function seedMockGmailState() {
  await ensureRuntimeDir();

  await writeRuntimeJson("gmail-oauth.json", {
    connectedEmail: "hello@rebateops.co",
    refreshToken: "mock-refresh-token",
    accessToken: "mock-access-token",
    tokenType: "Bearer",
    scope: ["https://www.googleapis.com/auth/gmail.modify"],
    expiryDate: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    connectedAt: new Date().toISOString(),
    lastRefreshedAt: new Date().toISOString(),
    lastError: "",
  });

  await writeRuntimeJson("gmail-mock.json", {
    messages: [
      {
        id: "mock-message-packets",
        threadId: "mock-thread-packets",
        subject: "Examples attached",
        from: "Pat Office <packets@example.com>",
        fromEmail: "packets@example.com",
        fromName: "Pat Office",
        snippet: "Sharing the approved and corrected examples now.",
        unread: true,
        internalDate: new Date().toISOString(),
        openHref: "https://mail.google.com/mail/u/0/#inbox/mock-thread-packets",
        attachmentCount: 2,
        attachments: [
          {
            filename: "approved-packet.txt",
            mimeType: "text/plain",
            size: 24,
            attachmentId: "attachment-approved",
            data: Buffer.from("Approved rebate packet").toString("base64"),
          },
          {
            filename: "corrected-packet.txt",
            mimeType: "text/plain",
            size: 25,
            attachmentId: "attachment-corrected",
            data: Buffer.from("Corrected rebate packet").toString("base64"),
          },
        ],
        textBody: "Sharing the approved and corrected examples now.",
      },
      {
        id: "mock-message-checklist",
        threadId: "mock-thread-checklist",
        subject: "What should we send?",
        from: "Pat Office <packets@example.com>",
        fromEmail: "packets@example.com",
        fromName: "Pat Office",
        snippet: "Can you send the short checklist?",
        unread: true,
        internalDate: new Date().toISOString(),
        openHref: "https://mail.google.com/mail/u/0/#inbox/mock-thread-checklist",
        attachmentCount: 0,
        attachments: [],
        textBody: "Can you send the short checklist?",
      },
    ],
    drafts: [],
    sent: [],
  });
}

async function verifyPacketExampleRoute(targetId) {
  const response = await request("/api/gmail/messages/mock-message-packets", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      action: "log_packet_examples",
      targetId,
      saveAttachments: true,
    }),
  });
  assert.equal(response.status, 200, "Expected packet-example Gmail route triage to succeed.");
  assert.equal(response.json?.importStatus, "imported");
  assert.ok(response.json?.reviewJobId, "Expected packet-example triage to return a review job.");

  const jobResponse = await request(`/api/jobs/${response.json.reviewJobId}`);
  assert.equal(jobResponse.status, 200, "Expected imported review job to load.");
  const importedAssets = jobResponse.json?.job?.assets ?? [];
  assert.equal(importedAssets.length, 2, "Expected two imported packet-example assets.");
  assert.ok(
    importedAssets.every((asset) =>
      String(asset.importSourceLabel || "").includes("mock-message-packets"),
    ),
    "Expected imported packet assets to retain Gmail message provenance.",
  );

  const targetResponse = await request(`/api/targets/${targetId}`);
  assert.equal(targetResponse.status, 200, "Expected target to reload after Gmail packet review.");
  assert.equal(targetResponse.json?.target?.stage, "interested");
  assert.equal(
    targetResponse.json?.target?.onboardingChecklist?.find((item) => item.id === "sample_docs")
      ?.done,
    true,
    "Expected packet-example triage to advance sample_docs onboarding.",
  );

  const mockState = await fs.readFile(path.join(runtimeDir, "gmail-mock.json"), "utf8");
  const parsed = JSON.parse(mockState);
  const message = parsed.messages.find((entry) => entry.id === "mock-message-packets");
  assert.equal(message?.unread, false, "Expected packet-example Gmail message to be marked read.");
}

async function verifyChecklistDraftRoute(targetId) {
  const response = await request("/api/gmail/messages/mock-message-checklist", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      action: "queue_checklist_reply",
      targetId,
    }),
  });
  assert.equal(response.status, 200, "Expected checklist draft queue route to succeed.");

  const mockState = JSON.parse(await fs.readFile(path.join(runtimeDir, "gmail-mock.json"), "utf8"));
  assert.equal(mockState.drafts.length, 1, "Expected one mock Gmail draft to be created.");
  assert.match(mockState.drafts[0].subject, /checklist|rebate paperwork/i);

  const message = mockState.messages.find((entry) => entry.id === "mock-message-checklist");
  assert.equal(message?.unread, false, "Expected checklist-request Gmail message to be marked read.");
}

async function main() {
  const backup = await createRuntimeBackup();
  let server;

  try {
    await seedDemoRuntime();
    await seedMockGmailState();
    server = await startMockServer();
    logStep("Started a standalone server in mock Gmail mode.");

    const { targetId: blockedTargetId } = await createTargetAndJob({ grantConsent: false });
    await verifyPacketExampleRouteFailsWithoutConsent(blockedTargetId);
    logStep("Verified Gmail packet imports fail closed when packet-handling consent is missing.");

    const { targetId } = await createTargetAndJob({ grantConsent: true });
    logStep(`Prepared target ${targetId} for route rehearsal.`);

    await verifyPacketExampleRoute(targetId);
    logStep("Verified packet-example Gmail route triage imports files, updates target state, and records provenance.");

    await verifyChecklistDraftRoute(targetId);
    logStep("Verified checklist-request Gmail route queues a reply draft and marks the message read.");

    console.log("Gmail inbox route rehearsal passed.");
  } finally {
    await stopServer(server);
    await restoreRuntimeBackup(backup);
    logStep("Restored the local runtime after Gmail inbox route rehearsal.");
  }
}

main().catch((error) => {
  console.error("Gmail inbox route rehearsal failed.");
  console.error(error);
  process.exitCode = 1;
});
