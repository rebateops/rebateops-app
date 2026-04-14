import { NextResponse } from "next/server";

import { getLatestFounderDigest, listFounderDigests } from "@/lib/automation-state";
import { generateFounderDigest } from "@/lib/automation-runner";

export const dynamic = "force-dynamic";

export async function GET() {
  const [latest, digests] = await Promise.all([
    getLatestFounderDigest(),
    listFounderDigests(),
  ]);

  return NextResponse.json({
    latest,
    digests,
  });
}

export async function POST() {
  try {
    const latest = await generateFounderDigest(true);
    const digests = await listFounderDigests();
    return NextResponse.json({
      ok: true,
      latest,
      digests,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to generate the founder digest.",
      },
      { status: 400 },
    );
  }
}
