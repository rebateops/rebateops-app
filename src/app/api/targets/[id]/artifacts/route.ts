import { NextResponse } from "next/server";
import { z } from "zod";

import {
  generateAllTargetArtifacts,
  generateTargetArtifact,
  listLatestTargetArtifacts,
} from "@/lib/target-artifacts";
import { getTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const generateSchema = z.object({
  type: z
    .enum(["meeting_brief", "pilot_offer", "go_live_checklist", "human_gate_packet", "all"])
    .default("all"),
});

export async function GET(_: Request, context: RouteContext) {
  const { id } = await context.params;
  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  const artifacts = await listLatestTargetArtifacts(id);
  return NextResponse.json({ artifacts });
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  const payload = await request.json().catch(() => ({}));
  const parsed = generateSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid artifact request.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const artifacts =
    parsed.data.type === "all"
      ? await generateAllTargetArtifacts(id)
      : [await generateTargetArtifact(id, parsed.data.type)];

  return NextResponse.json({ artifacts });
}
