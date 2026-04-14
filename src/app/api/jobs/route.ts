import { NextResponse } from "next/server";

import { createJobSchema } from "@/lib/rebate-api";
import { createJob, isRuntimeValidationError, listEvaluatedJobs } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const jobs = await listEvaluatedJobs();
  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = createJobSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid job payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  let job;

  try {
    job = await createJob(parsed.data);
  } catch (error) {
    if (isRuntimeValidationError(error)) {
      return NextResponse.json(
        {
          error: error instanceof Error ? error.message : "Invalid job create payload.",
        },
        { status: 400 },
      );
    }

    throw error;
  }

  return NextResponse.json({ job }, { status: 201 });
}
