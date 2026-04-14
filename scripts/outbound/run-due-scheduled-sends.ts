import fs from "node:fs/promises";
import path from "node:path";

import {
  runAutomationTick,
  withAutomationRunnerLock,
} from "@/lib/automation-job-runner";
import { writeAutomationRunnerHeartbeat } from "@/lib/automation-runner-hosting";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";

const statusPath = path.join(rebateStoreRuntimeDir, "scheduled-send-daemon-status.json");

async function writeHeartbeat(
  updates: Partial<{
    lastHeartbeatAt: string;
    lastCheckAt: string;
    lastExecutionAt: string;
    lastError: string | null;
  }>,
) {
  await fs.mkdir(rebateStoreRuntimeDir, { recursive: true });

  const current = await fs
    .readFile(statusPath, "utf8")
    .then((contents) => JSON.parse(contents) as Record<string, unknown>)
    .catch(() => ({}));

  const next = {
    ...current,
    ...updates,
  };

  await fs.writeFile(statusPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  await writeAutomationRunnerHeartbeat({
    provider: "launchd",
    label: "Local launchd runner",
    ...updates,
  });
}

async function main() {
  const startedAt = new Date().toISOString();
  await writeHeartbeat({
    lastHeartbeatAt: startedAt,
  });

  const processed = await withAutomationRunnerLock(async () => {
    return runAutomationTick();
  });

  if ("skipped" in processed) {
    await writeHeartbeat({
      lastHeartbeatAt: new Date().toISOString(),
      lastCheckAt: new Date().toISOString(),
    });
    console.log(JSON.stringify(processed));
    process.exit(0);
  }

  const finishedAt = new Date().toISOString();
  const failedCount = processed.dueBatches.filter(
    (batch) => batch.status === "failed" || batch.status === "partial",
  ).length;

  await writeHeartbeat({
    lastHeartbeatAt: finishedAt,
    lastCheckAt: finishedAt,
    lastExecutionAt:
      processed.dueBatches.length > 0 ||
      processed.automation.replyAutopilot.processed > 0 ||
      processed.automation.followupAutopilot.scanned > 0
        ? finishedAt
        : undefined,
    lastError:
      failedCount > 0
        ? processed.dueBatches.find((batch) => batch.status === "failed" || batch.status === "partial")
            ?.lastError ?? "One or more scheduled sends failed."
        : null,
  });

  console.log(
    JSON.stringify(
      {
        checkedAt: finishedAt,
        dueCount: processed.dueBatches.length,
        executed: processed.dueBatches.map((batch) => ({
          id: batch.id,
          label: batch.label,
          status: batch.status,
        })),
        automation: processed.automation,
      },
      null,
      2,
    ),
  );

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  void writeHeartbeat({
    lastHeartbeatAt: new Date().toISOString(),
    lastCheckAt: new Date().toISOString(),
    lastError: error instanceof Error ? error.message : "Scheduled send daemon failed.",
  });
  console.error(error);
  process.exit(1);
});
