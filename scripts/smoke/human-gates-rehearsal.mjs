import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { pathExists, projectRoot, runtimeDir } from "../runtime/_shared.mjs";

const runtimePort =
  Number(process.env.REBATEOPS_HUMAN_GATES_PORT || "") || 3200 + Math.floor(Math.random() * 200);
const baseUrl = `http://127.0.0.1:${runtimePort}`;
const evidenceSummary = "Synthetic validation gate evidence";
const evidenceBody =
  "Synthetic API + UI rehearsal only. Runtime state will be restored after this smoke test.";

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
    text,
    json,
  };
}

async function getLaunchState() {
  const response = await request("/api/outreach-launch");
  assert.equal(response.status, 200, "Expected outreach launch state endpoint to render.");
  return response.json;
}

async function createRuntimeBackup() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "rebateops-human-gates-smoke-"));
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

  throw new Error("Timed out waiting for the human-gates rehearsal server.");
}

async function startRuntimeServer() {
  const child = spawn("npm", ["run", "start", "--", "--port", String(runtimePort)], {
    stdio: "inherit",
    env: process.env,
  });

  await waitForServerReady();
  return child;
}

async function stopRuntimeServer(child) {
  if (!child || child.killed) {
    return;
  }

  child.kill("SIGINT");
  await new Promise((resolve) => {
    child.once("exit", () => resolve());
    setTimeout(resolve, 4000);
  });
}

async function main() {
  const backup = await createRuntimeBackup();
  const runtimeServer = await startRuntimeServer();

  try {
    await seedDemoRuntime();
    const beforeResponse = await getLaunchState();
    assert.equal(
      beforeResponse?.launch?.gateEvidence?.verifiedMailboxDeliverability ?? null,
      null,
      "Expected mailbox deliverability evidence to start empty in the rehearsal runtime.",
    );

    const invalidGateEvidenceResponse = await request("/api/outreach-launch", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        action: "save_gate_evidence",
        itemId: "verifiedMailboxDeliverability",
        checkedBy: "Codex validation",
        summary: "   ",
        evidence: "\n\t",
      }),
    });
    assert.equal(
      invalidGateEvidenceResponse.status,
      400,
      "Expected blank launch evidence to be rejected.",
    );
    assert.match(
      invalidGateEvidenceResponse.text,
      /Invalid outreach launch payload|Unable to update/i,
      "Expected blank launch evidence to fail closed.",
    );

    const afterInvalidEvidence = await getLaunchState();
    assert.equal(
      afterInvalidEvidence?.launch?.checklist?.verifiedMailboxDeliverability,
      false,
      "Expected blank evidence to leave the mailbox deliverability gate incomplete.",
    );
    assert.equal(
      afterInvalidEvidence?.launch?.gateEvidence?.verifiedMailboxDeliverability ?? null,
      null,
      "Expected blank evidence to leave no gate evidence recorded.",
    );

    const directGateToggle = await request("/api/outreach-launch", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        action: "update_checklist_item",
        itemId: "verifiedMailboxDeliverability",
        done: true,
      }),
    });
    assert.equal(
      directGateToggle.status,
      400,
      "Expected direct approval toggles to be blocked for evidence-backed gates.",
    );

    const saveResponse = await request("/api/outreach-launch", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        action: "save_gate_evidence",
        itemId: "verifiedMailboxDeliverability",
        checkedBy: "Codex validation",
        summary: evidenceSummary,
        evidence: evidenceBody,
      }),
    });
    assert.equal(saveResponse.status, 200, "Expected gate evidence save to succeed.");
    assert.equal(
      saveResponse.json?.state?.launch?.checklist?.verifiedMailboxDeliverability,
      true,
      "Expected saving evidence to also mark the checklist item complete.",
    );
    assert.equal(
      saveResponse.json?.state?.launch?.gateEvidence?.verifiedMailboxDeliverability?.summary,
      evidenceSummary,
      "Expected gate evidence summary to round-trip through the API.",
    );

    const pageResponse = await request("/ops/human-gates");
    assert.equal(pageResponse.status, 200, "Expected human gates page to render.");
    assert.match(
      pageResponse.text,
      /Record who checked each external blocker/i,
      "Expected the recorded approvals guidance to stay visible.",
    );
    assert.match(
      pageResponse.text,
      /Last recorded:/i,
      "Expected the UI to surface the recorded evidence timestamp.",
    );
    assert.match(
      pageResponse.text,
      new RegExp(evidenceSummary.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      "Expected the saved evidence summary to render on the human gates page.",
    );
  } finally {
    await stopRuntimeServer(runtimeServer);
    await restoreRuntimeBackup(backup);
  }

  console.log("Human-gates rehearsal passed.");
}

main().catch((error) => {
  console.error("Human-gates rehearsal failed.");
  console.error(error);
  process.exitCode = 1;
});
