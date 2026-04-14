import { NextResponse } from "next/server";
import { z } from "zod";

import { createTarget, listTargets } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const createTargetSchema = z.object({
  name: z.string().trim().min(1),
  city: z.string().trim().min(1),
  segment: z.enum(["residential", "mixed", "electrification"]),
  heatPumpSignal: z.string().trim().min(1),
  whyFit: z.string().trim().min(1),
  source: z.string().trim().min(1),
});

export async function GET() {
  const targets = await listTargets();
  return NextResponse.json({ targets });
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = createTargetSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid target payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const target = await createTarget(parsed.data);
  return NextResponse.json({ target }, { status: 201 });
}
