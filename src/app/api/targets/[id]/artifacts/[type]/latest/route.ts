import fs from "node:fs/promises";

import { NextResponse } from "next/server";

import { listLatestTargetArtifacts, type TargetArtifactType } from "@/lib/target-artifacts";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
    type: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { id, type } = await context.params;
  const artifactType = type as TargetArtifactType;
  const format = new URL(request.url).searchParams.get("format") === "md" ? "md" : "json";
  const artifacts = await listLatestTargetArtifacts(id);
  const artifact = artifacts.find((item) => item.type === artifactType);

  if (!artifact) {
    return NextResponse.json({ error: "Artifact not found." }, { status: 404 });
  }

  const filePath = format === "md" ? artifact.markdownPath : artifact.jsonPath;
  const buffer = await fs.readFile(filePath);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "content-type": format === "md" ? "text/markdown; charset=utf-8" : "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
