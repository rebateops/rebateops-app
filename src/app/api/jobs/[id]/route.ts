import { NextResponse } from "next/server";

import { validateArtifactPayload } from "@/lib/artifact-validation";
import { updateJobSchema } from "@/lib/rebate-api";
import { getEvaluatedJob, getJobRecord, isRuntimeValidationError, updateJob } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_: Request, context: RouteContext) {
  const { id } = await context.params;
  const job = await getEvaluatedJob(id);

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json();

  if (
    payload &&
    typeof payload === "object" &&
    !Array.isArray(payload) &&
    Object.prototype.hasOwnProperty.call(payload, "assets")
  ) {
    return NextResponse.json(
      {
        error:
          "Direct asset updates are not allowed in the generic job update route. Use the file upload/import and file review routes instead.",
      },
      { status: 400 },
    );
  }

  const parsed = updateJobSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid job update payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (parsed.data.draft) {
    const currentJob = await getJobRecord(id);

    if (!currentJob) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    const nextDraft = {
      ...currentJob.draft,
      ...parsed.data.draft,
    };
    const draftValidation = await validateArtifactPayload("packet", nextDraft);

    if (!draftValidation.valid) {
      return NextResponse.json(
        {
          error: "Invalid packet draft payload.",
          issues: draftValidation.errors,
        },
        { status: 400 },
      );
    }
  }

  if (parsed.data.communicationUpdate) {
    return NextResponse.json(
      {
        error:
          "Direct communication state edits are not allowed in the generic job update route. Use the dedicated outbound draft/send/schedule flows instead.",
      },
      { status: 400 },
    );
  }

  if (
    parsed.data.communicationAppend?.direction === "outbound" &&
    (parsed.data.communicationAppend.sendState === "ready" ||
      parsed.data.communicationAppend.sendState === "sent")
  ) {
    return NextResponse.json(
      {
        error:
          "Outbound job communications cannot be marked ready or sent through the generic job update route. Use the dedicated outbound flows instead.",
      },
      { status: 400 },
    );
  }

  let job;

  try {
    job = await updateJob(id, parsed.data);
  } catch (error) {
    if (isRuntimeValidationError(error)) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "Invalid job update.",
        },
        { status: 400 },
      );
    }

    throw error;
  }

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({ job });
}
