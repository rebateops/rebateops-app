import { NextResponse } from "next/server";

import {
  listApprovalRequiredAutomationEvents,
  listAutomationEvents,
} from "@/lib/automation-state";

export const dynamic = "force-dynamic";

export async function GET() {
  const [events, approvalQueue] = await Promise.all([
    listAutomationEvents(),
    listApprovalRequiredAutomationEvents(),
  ]);

  return NextResponse.json({
    events,
    approvalQueue,
  });
}
