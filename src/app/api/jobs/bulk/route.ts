import { NextResponse } from "next/server";
import { z } from "zod";

import { bulkUpdateJobs, isRuntimeValidationError } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

const bulkUpdateSchema = z
  .object({
    jobIds: z.array(z.string().trim().min(1)).min(1),
    ownership: z
      .object({
        assignedTo: z.string().trim().min(1).optional(),
        team: z.enum(["office", "pilot_operator", "founder"]).optional(),
        nextTouchAt: z.string().datetime().optional(),
      })
      .optional(),
    noteAppend: z.string().trim().min(1).optional(),
  })
  .refine(
    (value) =>
      Boolean(value.noteAppend) ||
      Boolean(value.ownership?.assignedTo) ||
      Boolean(value.ownership?.team) ||
      Boolean(value.ownership?.nextTouchAt),
    {
      message: "At least one bulk update field must be provided.",
      path: ["ownership"],
    },
  );

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = bulkUpdateSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bulk job update payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  let result;

  try {
    result = await bulkUpdateJobs({
      jobIds: parsed.data.jobIds,
      ownership: parsed.data.ownership,
      noteAppend: parsed.data.noteAppend,
    });
  } catch (error) {
    if (isRuntimeValidationError(error)) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "Invalid bulk job update.",
        },
        { status: 400 },
      );
    }

    throw error;
  }

  if (result.updatedJobs.length === 0) {
    return NextResponse.json(
      { error: "No matching jobs were updated.", missingJobIds: result.missingJobIds },
      { status: 404 },
    );
  }

  return NextResponse.json({
    updatedCount: result.updatedJobs.length,
    missingJobIds: result.missingJobIds,
    jobs: result.updatedJobs,
  });
}
