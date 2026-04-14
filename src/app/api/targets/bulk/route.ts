import { NextResponse } from "next/server";
import { z } from "zod";

import { updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const targetBulkSchema = z
  .object({
    targetIds: z.array(z.string().trim().min(1)).min(1),
    stage: z.enum(["research", "queued", "contacted", "interested", "pilot", "lost"]).optional(),
    internalOwner: z.string().trim().min(1).optional(),
    noteAppend: z.string().trim().min(1).optional(),
  })
  .refine(
    (value) => Boolean(value.stage) || Boolean(value.internalOwner) || Boolean(value.noteAppend),
    {
      message: "At least one target bulk field must be provided.",
    },
  );

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = targetBulkSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid target bulk payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updatedTargets = [];
  const missingTargetIds = [];

  for (const targetId of parsed.data.targetIds) {
    const updated = await updateTarget(targetId, {
      stage: parsed.data.stage,
      internalOwner: parsed.data.internalOwner,
      noteAppend: parsed.data.noteAppend,
    });

    if (!updated) {
      missingTargetIds.push(targetId);
      continue;
    }

    updatedTargets.push(updated);
  }

  if (updatedTargets.length === 0) {
    return NextResponse.json(
      { error: "No matching targets were updated.", missingTargetIds },
      { status: 404 },
    );
  }

  return NextResponse.json({
    updatedCount: updatedTargets.length,
    missingTargetIds,
  });
}
