import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

import {
  adminExportsDir,
  pathExists,
  projectRoot,
  runtimeDir,
  timestampSlug,
  writeRuntimeJson,
} from "./runtime/_shared.mjs";

const runtimePort = 3200 + Math.floor(Math.random() * 200);
const runtimeBaseUrl = `http://127.0.0.1:${runtimePort}`;

const launchArtifacts = [
  { file: "marketing-site/index.html", type: "html", label: "homepage" },
  { file: "marketing-site/about/index.html", type: "html", label: "about page" },
  { file: "marketing-site/proof/index.html", type: "html", label: "proof page" },
  { file: "marketing-site/pilot-offer/index.html", type: "html", label: "pilot offer page" },
  { file: "marketing-site/payment/index.html", type: "html", label: "payment page" },
  {
    file: "marketing-site/packet-triage-checklist/index.html",
    type: "html",
    label: "packet triage checklist page",
  },
  {
    file: "marketing-site/assets/RebateOps-Proof-Overview.pdf",
    type: "pdf",
    label: "proof overview PDF",
  },
  {
    file: "marketing-site/assets/RebateOps-Founding-Pilot.pdf",
    type: "pdf",
    label: "founding pilot PDF",
  },
];

const steps = [
  { label: "Lint", cmd: "npm", args: ["run", "lint"] },
  { label: "Build", cmd: "npm", args: ["run", "build"] },
  { label: "Schema validation", cmd: "npm", args: ["run", "validate-schema"] },
  { label: "Mailbox readiness", cmd: "npm", args: ["run", "validate:mailbox"] },
  { label: "Seed demo runtime", cmd: "npm", args: ["run", "runtime:seed-demo"] },
];

function runStep(step) {
  return new Promise((resolve, reject) => {
    console.log(`\n== ${step.label} ==`);
    const child = spawn(step.cmd, step.args, {
      stdio: "inherit",
      env: step.env ?? process.env,
    });

    child.once("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${step.label} failed with exit code ${code ?? "unknown"}.`));
    });

    child.once("error", reject);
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

async function createRuntimeBackup() {
  const backupDir = path.join(adminExportsDir, `pre-validate-launch-${timestampSlug()}`);
  const hadRuntime = await pathExists(runtimeDir);

  if (hadRuntime) {
    await fs.mkdir(path.dirname(backupDir), { recursive: true });
    await fs.cp(runtimeDir, backupDir, { recursive: true, force: true });
  }

  return { hadRuntime, backupDir };
}

async function restoreRuntimeBackup(backup) {
  if (!backup?.hadRuntime) {
    return;
  }

  if (await pathExists(runtimeDir)) {
    await removePathWithRetry(runtimeDir);
  }

  if (await pathExists(backup.backupDir)) {
    await fs.mkdir(path.dirname(runtimeDir), { recursive: true });
    await fs.cp(backup.backupDir, runtimeDir, { recursive: true, force: true });
  }
}

async function verifyLaunchArtifact(artifact) {
  const filePath = path.join(projectRoot, artifact.file);

  if (!(await pathExists(filePath))) {
    throw new Error(`Missing launch artifact: ${artifact.file}`);
  }

  const stats = await fs.stat(filePath);
  if (stats.size <= 0) {
    throw new Error(`Launch artifact is empty: ${artifact.file}`);
  }

  if (artifact.type === "html") {
    const text = await fs.readFile(filePath, "utf8");
    if (!text.trim()) {
      throw new Error(`Launch artifact has only whitespace: ${artifact.file}`);
    }
    if (!/<html[\s>]/i.test(text)) {
      throw new Error(`Launch artifact does not look like HTML: ${artifact.file}`);
    }
  } else if (artifact.type === "pdf") {
    const buffer = await fs.readFile(filePath);
    if (buffer.subarray(0, 4).toString("utf8") !== "%PDF") {
      throw new Error(`Launch artifact does not look like a PDF: ${artifact.file}`);
    }
  }

  console.log(`Verified launch artifact: ${artifact.label} (${artifact.file})`);
}

async function waitForServerReady() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`${runtimeBaseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {}

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error("Timed out waiting for the launch-validation standalone server.");
}

async function startRuntimeServer() {
  console.log(`\n== Runtime server (${runtimeBaseUrl}) ==`);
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
    let settled = false;

    const finish = () => {
      if (settled) {
        return;
      }

      settled = true;
      resolve();
    };

    child.once("exit", finish);
    setTimeout(() => {
      if (child.exitCode === null) {
        child.kill("SIGTERM");
      }
      finish();
    }, 4000);
  });
}

async function fetchJson(route) {
  const response = await fetch(`${runtimeBaseUrl}${route}`);
  const text = await response.text();

  if (!response.ok) {
    throw new Error(`Request to ${route} failed with status ${response.status}.`);
  }

  return JSON.parse(text);
}

async function main() {
  let runtimeServer = null;
  let runtimeBackup = null;

  try {
    for (const step of steps.slice(0, 4)) {
      await runStep(step);
    }

    runtimeBackup = await createRuntimeBackup();
    try {
      await runStep(steps[4]);

      for (const artifact of launchArtifacts) {
        await verifyLaunchArtifact(artifact);
      }

      runtimeServer = await startRuntimeServer();

      await runStep({
        label: "App smoke",
        cmd: "npm",
        args: ["run", "smoke:app"],
        env: {
          ...process.env,
          REBATEOPS_BASE_URL: runtimeBaseUrl,
        },
      });
      await runStep({
        label: "Packet intake smoke",
        cmd: "npm",
        args: ["run", "smoke:packet-intake"],
        env: {
          ...process.env,
          REBATEOPS_BASE_URL: runtimeBaseUrl,
        },
      });
    } finally {
      await stopRuntimeServer(runtimeServer);
      runtimeServer = null;
      if (runtimeBackup) {
        await restoreRuntimeBackup(runtimeBackup);
        runtimeBackup = null;
      }
    }

    await runStep({
      label: "Gmail inbox route smoke",
      cmd: "npm",
      args: ["run", "smoke:gmail-inbox"],
    });
    await runStep({ label: "Human gates smoke", cmd: "npm", args: ["run", "smoke:human-gates"] });

    runtimeServer = await startRuntimeServer();
    const liveLaunchBefore = await fetchJson("/api/outreach-launch");
    const stateBefore = liveLaunchBefore.state ?? liveLaunchBefore;

    if (!stateBefore.systemChecks?.frozenWaveReady || (stateBefore.waveItems?.length ?? 0) === 0) {
      throw new Error(
        "Launch validation requires the real frozen launch wave. Restore the full live runtime before running validate:launch.",
      );
    }

    const mailboxFingerprint = [
      stateBefore.systemChecks.connectedEmail ?? "",
      stateBefore.systemChecks.configuredSenderEmail ?? "",
      stateBefore.systemChecks.configuredReplyTo ?? "",
      stateBefore.systemChecks.configuredSendingDomain ?? "",
    ].join("::");

    await writeRuntimeJson("launch-validation.json", {
      validatedAt: new Date().toISOString(),
      launchId: stateBefore.launch.id,
      frozenAt: stateBefore.launch.frozenAt,
      mailboxFingerprint,
      packetIntakeRehearsed: true,
      gmailInboxRouteRehearsed: true,
      firstLivePacketRehearsed: true,
      launchApiVerified: true,
    });

    const liveLaunchAfter = await fetchJson("/api/outreach-launch");
    const stateAfter = liveLaunchAfter.state ?? liveLaunchAfter;

    if (!stateAfter.systemChecks.packetIntakeRehearsed) {
      throw new Error("Launch API did not reflect packet-intake rehearsal on the current launch.");
    }

    if (!stateAfter.systemChecks.replyPlaybooksReady) {
      throw new Error("Launch API did not reflect Gmail inbox route readiness on the current launch.");
    }

    if (!stateAfter.systemChecks.firstLivePacketRehearsed) {
      throw new Error("Launch API did not reflect first-live-packet rehearsal on the current launch.");
    }

    if (!stateAfter.preSendReady) {
      throw new Error("Launch API is not pre-send ready for the current frozen launch.");
    }
  } finally {
    await stopRuntimeServer(runtimeServer);
    if (runtimeBackup) {
      await restoreRuntimeBackup(runtimeBackup);
    }
  }

  console.log("\nLaunch validation passed.");
}

main().catch((error) => {
  console.error("\nLaunch validation failed.");
  console.error(error);
  process.exitCode = 1;
});
