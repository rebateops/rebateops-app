import path from "node:path";
import { spawn } from "node:child_process";

import { NextResponse } from "next/server";

import { getAutomationHealthSummary, getLatestAgentAuditSummary } from "@/lib/automation-state";
import { generateFounderDigest } from "@/lib/automation-runner";
import { projectRoot } from "@/lib/runtime-paths";

export const dynamic = "force-dynamic";

function runAutomationAuditBatch() {
  const scriptPath = path.join(projectRoot, "scripts", "agents", "run-automation-audit-batch.mjs");

  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      cwd: projectRoot,
      env: process.env,
      stdio: "pipe",
    });

    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("exit", (code) => {
      if ((code ?? 1) === 0) {
        resolve();
        return;
      }

      reject(new Error(stderr.trim() || `Automation audit failed with code ${code ?? 1}.`));
    });

    child.on("error", reject);
  });
}

export async function POST() {
  try {
    await runAutomationAuditBatch();
    const [latestAgentAudit, digest, health] = await Promise.all([
      getLatestAgentAuditSummary(),
      generateFounderDigest(true),
      getAutomationHealthSummary(),
    ]);

    return NextResponse.json({
      ok: true,
      latestAgentAudit,
      digest,
      health,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to run the automation audit.",
      },
      { status: 400 },
    );
  }
}
