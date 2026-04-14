import { NextResponse } from "next/server";

import { runReplyAutopilot } from "@/lib/automation-runner";
import {
  listApprovalRequiredAutomationEvents,
  listAutomationEvents,
} from "@/lib/automation-state";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await runReplyAutopilot();
    const [events, approvalQueue] = await Promise.all([
      listAutomationEvents(),
      listApprovalRequiredAutomationEvents(),
    ]);

    return NextResponse.json({
      ok: true,
      result,
      events,
      approvalQueue,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to run reply autopilot right now.",
      },
      { status: 400 },
    );
  }
}
