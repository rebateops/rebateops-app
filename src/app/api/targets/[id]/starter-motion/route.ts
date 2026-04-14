import { NextResponse } from "next/server";
import { z } from "zod";

import { isRuntimeValidationError, listEvaluatedJobs } from "@/lib/rebate-store";
import { createLinkedJobFromTarget, buildTargetStarterOutreachUpdate } from "@/lib/target-job-actions";
import { getTarget, syncTargetOperationalSignals, updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const starterMotionSchema = z.object({
  customer: z.string().trim().min(1),
  city: z.string().trim().min(1),
  equipment: z.string().trim().min(1),
  dueWindow: z.string().trim().min(1).optional(),
  starterTemplateLabel: z.string().trim().min(1).optional(),
  prepareOutreach: z.boolean().optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json();
  const parsed = starterMotionSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid starter-motion payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  const existingLinkedJobs = (await listEvaluatedJobs())
    .filter((job) => job.targetId === target.id)
    .sort(
      (left, right) =>
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
    );
  const existingJob = existingLinkedJobs[0] ?? null;
  let job;

  try {
    job = existingJob ? existingJob : (await createLinkedJobFromTarget(target, parsed.data)).job;
  } catch (error) {
    if (isRuntimeValidationError(error)) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "Invalid starter-motion payload.",
        },
        { status: 400 },
      );
    }

    throw error;
  }
  const shouldPrepareOutreach = parsed.data.prepareOutreach !== false;
  const outreachPatch = shouldPrepareOutreach ? buildTargetStarterOutreachUpdate(target) : null;
  const outreachSkipReason =
    !shouldPrepareOutreach
      ? "Starter motion was launched without preparing outreach."
      : (target.communications ?? []).some((entry) => entry.direction === "outbound")
        ? "Starter motion skipped new outreach because the account already has target-level outreach history."
        : target.contacts.length === 0
          ? "Starter motion skipped new outreach because the account has no saved contact."
          : "Starter motion skipped new outreach because no usable contact endpoint was available.";
  const starterMotionNote = existingJob
    ? "Starter motion reused the existing linked job because this account already has live packet work."
    : `Starter motion launched from the target cockpit using ${parsed.data.starterTemplateLabel?.toLowerCase() ?? "the default starter template"}.`;

  const updatedTarget = outreachPatch
    ? await updateTarget(target.id, {
        ...outreachPatch,
        noteAppend: starterMotionNote,
      })
    : await updateTarget(target.id, {
        noteAppend: existingJob ? starterMotionNote : outreachSkipReason,
      });

  if (!existingJob) {
    await syncTargetOperationalSignals(target.id, {
      workflow_configured: true,
      first_jobs_loaded: true,
    });
  }

  return NextResponse.json(
    {
      job,
      target: updatedTarget,
      reusedExistingJob: Boolean(existingJob),
      outreachPrepared: Boolean(outreachPatch),
      outreachSkipReason: outreachPatch ? null : outreachSkipReason,
      communicationId: outreachPatch
        ? updatedTarget?.communications?.[updatedTarget.communications.length - 1]?.id ?? null
        : null,
    },
    { status: 201 },
  );
}
