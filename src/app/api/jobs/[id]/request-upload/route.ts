import { NextResponse } from "next/server";
import { z } from "zod";

import { createJobUploadRequest } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const requestUploadSchema = z.object({
  templateId: z.string().trim().optional(),
  contact: z.string().trim().min(1),
  recipientEndpoint: z.string().trim().optional(),
  requestedItem: z.string().trim().min(1),
  label: z.string().trim().min(1),
  nextTouchAt: z.string().datetime(),
  sendState: z.enum(["draft", "ready", "sent", "manual", "failed"]).optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json();
  const parsed = requestUploadSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload request payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await createJobUploadRequest(id, {
    ...parsed.data,
    origin: new URL(request.url).origin,
  });

  if (!result) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json(result, { status: 201 });
}
