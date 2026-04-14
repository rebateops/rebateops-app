import { NextResponse } from "next/server";

import { PacketHandlingPolicyError } from "@/lib/packet-handling-policy";
import { getEvaluatedJob, isRuntimeValidationError, listJobAssets, uploadJobFile } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_: Request, context: RouteContext) {
  const { id } = await context.params;
  const assets = await listJobAssets(id);

  if (!assets) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({ assets });
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const formData = await request.formData();
  const file = formData.get("file");
  const sourceValue = formData.get("source");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "A file is required." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let job;

  try {
    job = await uploadJobFile(id, {
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      source: sourceValue === "shared_upload" ? "shared_upload" : "operator",
      buffer,
    });
  } catch (error) {
    if (error instanceof PacketHandlingPolicyError) {
      return NextResponse.json(
        { error: error.message, guardSummary: error.decision.summary },
        { status: error.statusCode },
      );
    }

    if (isRuntimeValidationError(error)) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid upload." },
        { status: 400 },
      );
    }

    throw error;
  }

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const refreshed = await getEvaluatedJob(id);
  return NextResponse.json({ job: refreshed ?? job }, { status: 201 });
}
