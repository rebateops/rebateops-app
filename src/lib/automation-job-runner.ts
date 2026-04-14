import fs from "node:fs/promises";
import path from "node:path";

import { runAutomationCycle } from "@/lib/automation-runner";
import { runDueScheduledOutboundBatches } from "@/lib/outbound-schedule";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";

export type AutomationTickResult = {
  dueBatches: Awaited<ReturnType<typeof runDueScheduledOutboundBatches>>;
  automation: Awaited<ReturnType<typeof runAutomationCycle>>;
};

const lockPath = path.join(rebateStoreRuntimeDir, "scheduled-sends-runner.lock");
const staleLockMs = 10 * 60 * 1000;

export async function runAutomationTick(): Promise<AutomationTickResult> {
  const dueBatches = await runDueScheduledOutboundBatches();
  const automation = await runAutomationCycle();

  return {
    dueBatches,
    automation,
  };
}

export async function withAutomationRunnerLock<T>(task: () => Promise<T>) {
  await fs.mkdir(rebateStoreRuntimeDir, { recursive: true });

  let handle: fs.FileHandle | undefined;

  try {
    handle = await fs.open(lockPath, "wx");
    await handle.writeFile(
      JSON.stringify(
        {
          pid: process.pid,
          startedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "EEXIST"
    ) {
      try {
        const stat = await fs.stat(lockPath);
        const age = Date.now() - stat.mtimeMs;

        if (age > staleLockMs) {
          await fs.rm(lockPath, { force: true });
          return withAutomationRunnerLock(task);
        }
      } catch {}

      return {
        skipped: true,
        reason: "runner_locked",
      } as const;
    }

    throw error;
  }

  try {
    return await task();
  } finally {
    await handle?.close();
    await fs.rm(lockPath, { force: true });
  }
}
