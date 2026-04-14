import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getTarget,
  syncTargetOperationalSignals,
} from "@/lib/target-store";
import { createLinkedJobFromTarget } from "@/lib/target-job-actions";
import { isRuntimeValidationError } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const createTargetJobSchema = z.object({
  customer: z.string().trim().min(1),
  city: z.string().trim().min(1),
  equipment: z.string().trim().min(1),
  dueWindow: z.string().trim().min(1).optional(),
  starterTemplateLabel: z.string().trim().min(1).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json();
  const parsed = createTargetJobSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid target job payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  let job;

  try {
    ({ job } = await createLinkedJobFromTarget(target, parsed.data));
  } catch (error) {
    if (isRuntimeValidationError(error)) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "Invalid linked job payload.",
        },
        { status: 400 },
      );
    }

    throw error;
  }

  await syncTargetOperationalSignals(target.id, {
    workflow_configured: true,
    first_jobs_loaded: true,
  });

  return NextResponse.json({ job }, { status: 201 });
}
