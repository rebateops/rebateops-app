import { NextResponse } from "next/server";

import {
  runAutomationTick,
  withAutomationRunnerLock,
} from "@/lib/automation-job-runner";
import { assertAutomationRunnerAuthorized } from "@/lib/automation-runner-auth";
import { writeAutomationRunnerHeartbeat } from "@/lib/automation-runner-hosting";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertAutomationRunnerAuthorized(request.headers.get("authorization"));

    const startedAt = new Date().toISOString();
    await writeAutomationRunnerHeartbeat({
      provider: "cloudflare_cron",
      label: "Cloudflare cron runner",
      lastHeartbeatAt: startedAt,
    });

    const processed = await withAutomationRunnerLock(async () => runAutomationTick());

    if ("skipped" in processed) {
      await writeAutomationRunnerHeartbeat({
        provider: "cloudflare_cron",
        label: "Cloudflare cron runner",
        lastHeartbeatAt: new Date().toISOString(),
        lastCheckAt: new Date().toISOString(),
      });
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: processed.reason,
      });
    }

    const finishedAt = new Date().toISOString();
    const failedCount = processed.dueBatches.filter(
      (batch) => batch.status === "failed" || batch.status === "partial",
    ).length;

    await writeAutomationRunnerHeartbeat({
      provider: "cloudflare_cron",
      label: "Cloudflare cron runner",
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
          ? processed.dueBatches.find(
              (batch) => batch.status === "failed" || batch.status === "partial",
            )?.lastError ?? "One or more scheduled sends failed."
          : null,
    });

    return NextResponse.json({
      ok: true,
      checkedAt: finishedAt,
      dueCount: processed.dueBatches.length,
      executed: processed.dueBatches.map((batch) => ({
        id: batch.id,
        label: batch.label,
        status: batch.status,
      })),
      automation: processed.automation,
    });
  } catch (error) {
    const failedAt = new Date().toISOString();
    await writeAutomationRunnerHeartbeat({
      provider: "cloudflare_cron",
      label: "Cloudflare cron runner",
      lastHeartbeatAt: failedAt,
      lastCheckAt: failedAt,
      lastError: error instanceof Error ? error.message : "Hosted automation run failed.",
    });
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to execute the hosted automation cycle.",
      },
      { status: 400 },
    );
  }
}
