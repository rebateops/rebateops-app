import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { listJobRecords } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
    exportId: string;
  }>;
};

export async function GET(_: Request, context: RouteContext) {
  const { id, exportId } = await context.params;
  const jobs = await listJobRecords();
  const job = jobs.find((candidate) => candidate.id === id);

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const artifact = (job.exportArtifacts ?? []).find((candidate) => candidate.id === exportId);

  if (!artifact) {
    return NextResponse.json({ error: "Export artifact not found." }, { status: 404 });
  }

  const bundlePath = path.resolve(artifact.bundlePath);
  const summaryPath = path.resolve(artifact.summaryPath);
  const bundleMatchesJob =
    path.basename(bundlePath) === exportId && path.basename(path.dirname(bundlePath)) === id;
  const summaryInsideBundle = path.dirname(summaryPath) === bundlePath;
  const isPdf = path.extname(summaryPath).toLowerCase() === ".pdf";

  if (!bundleMatchesJob || !summaryInsideBundle || !isPdf) {
    return NextResponse.json({ error: "Export path is not allowed." }, { status: 400 });
  }

  try {
    const file = await fs.readFile(summaryPath);
    const filename = path.basename(summaryPath);

    return new NextResponse(file, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Summary file not found." }, { status: 404 });
  }
}
