import { NextResponse } from "next/server";

import {
  getLatestLearningSnapshot,
  listLearningSnapshots,
  saveLearningSnapshot,
} from "@/lib/automation-state";
import { generateLearningSnapshot } from "@/lib/automation-learning";

export const dynamic = "force-dynamic";

export async function GET() {
  const [latest, snapshots] = await Promise.all([
    getLatestLearningSnapshot(),
    listLearningSnapshots(),
  ]);

  return NextResponse.json({
    latest,
    snapshots,
  });
}

export async function POST() {
  try {
    const snapshot = await generateLearningSnapshot();
    await saveLearningSnapshot(snapshot);
    const snapshots = await listLearningSnapshots();

    return NextResponse.json({
      ok: true,
      latest: snapshot,
      snapshots,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to generate learning insights.",
      },
      { status: 400 },
    );
  }
}
