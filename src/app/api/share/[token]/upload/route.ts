import { NextResponse } from "next/server";

import { PacketHandlingPolicyError } from "@/lib/packet-handling-policy";
import { ingestSharedUpload } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    token: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { token } = await context.params;
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "A file is required." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let job;

  try {
    job = await ingestSharedUpload(token, {
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      buffer,
    });
  } catch (error) {
    if (error instanceof PacketHandlingPolicyError) {
      return NextResponse.json(
        { error: error.message, guardSummary: error.decision.summary },
        { status: error.statusCode },
      );
    }

    throw error;
  }

  if (!job) {
    return NextResponse.json({ error: "Upload link not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, jobId: job.id }, { status: 201 });
}
