import { NextResponse } from "next/server";
import { z } from "zod";

import { updateJob } from "@/lib/rebate-store";
import { updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const outboundBulkSchema = z.object({
  items: z
    .array(
      z.object({
        scope: z.enum(["job", "target"]),
        jobId: z.string().trim().min(1).optional(),
        targetId: z.string().trim().min(1).optional(),
        communicationId: z.string().trim().min(1),
      }),
    )
    .min(1),
  sendState: z.enum(["draft", "ready", "sent", "manual", "failed"]),
  errorMessage: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = outboundBulkSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outbound bulk payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updatedItems = [];
  const missingItems = [];

  for (const item of parsed.data.items) {
    const communicationUpdate = {
      id: item.communicationId,
      sendState: parsed.data.sendState,
      errorMessage: parsed.data.sendState === "failed" ? parsed.data.errorMessage ?? "" : "",
      outcome:
        parsed.data.sendState === "sent" || parsed.data.sendState === "manual"
          ? ("waiting" as const)
          : undefined,
    };

    const updated =
      item.scope === "job"
        ? item.jobId
          ? await updateJob(item.jobId, { communicationUpdate })
          : null
        : item.targetId
          ? await updateTarget(item.targetId, { communicationUpdate })
          : null;

    if (!updated) {
      missingItems.push(item);
      continue;
    }

    updatedItems.push(item);
  }

  if (updatedItems.length === 0) {
    return NextResponse.json(
      { error: "No outbound items were updated.", missingItems },
      { status: 404 },
    );
  }

  return NextResponse.json({
    updatedCount: updatedItems.length,
    missingItems,
  });
}
