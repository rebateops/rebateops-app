import { NextResponse } from "next/server";

import { getAutomationHealthSummary } from "@/lib/automation-state";
import { runWatchdog } from "@/lib/automation-runner";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const watchdogStatus = await runWatchdog();
    const health = await getAutomationHealthSummary();

    return NextResponse.json({
      ok: true,
      watchdogStatus,
      health,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to run the watchdog.",
      },
      { status: 400 },
    );
  }
}
