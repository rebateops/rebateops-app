import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import {
  updateJobAssetReviewSchema,
} from "@/lib/rebate-api";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";
import { deleteJobFile, getJobAsset, updateJobAssetReview } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

function isSafeAssetPath(filePath: string, jobId: string) {
  const expectedRoot = path.resolve(rebateStoreRuntimeDir, "uploads", jobId);
  const resolved = path.resolve(filePath);
  const relative = path.relative(expectedRoot, resolved);

  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

type RouteContext = {
  params: Promise<{
    id: string;
    fileId: string;
  }>;
};

export async function GET(_: Request, context: RouteContext) {
  const { id, fileId } = await context.params;
  const asset = await getJobAsset(id, fileId);

  if (asset === null) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  if (asset === false) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  if (!isSafeAssetPath(asset.storedPath, id)) {
    return NextResponse.json(
      { error: "Stored file path is outside the allowed uploads directory." },
      { status: 400 },
    );
  }

  const buffer = await fs.readFile(asset.storedPath);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "content-type": asset.mimeType || "application/octet-stream",
      "content-disposition": `inline; filename="${asset.filename}"`,
      "cache-control": "no-store",
    },
  });
}

export async function DELETE(_: Request, context: RouteContext) {
  const { id, fileId } = await context.params;
  const result = await deleteJobFile(id, fileId);

  if (result === null) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  if (result === false) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id, fileId } = await context.params;
  const payload = await request.json();
  const parsed = updateJobAssetReviewSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid file update payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  let job;
  try {
    job = await updateJobAssetReview(id, fileId, parsed.data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update file review." },
      { status: 400 },
    );
  }

  if (job === null) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  if (job === false) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  return NextResponse.json({ job });
}
