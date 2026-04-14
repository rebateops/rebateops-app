import { NextResponse } from "next/server";

import { PacketHandlingPolicyError } from "@/lib/packet-handling-policy";
import { runJobAssetAiExtraction } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
    fileId: string;
  }>;
};

export async function POST(_: Request, context: RouteContext) {
  const { id, fileId } = await context.params;

  try {
    const result = await runJobAssetAiExtraction(id, fileId);

    if (result === null) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    if (result === false) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof PacketHandlingPolicyError) {
      return NextResponse.json(
        { error: error.message, guardSummary: error.decision.summary },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "AI extraction failed.",
      },
      { status: 500 },
    );
  }
}
