import { NextResponse } from "next/server";

import {
  outboundSendReferenceSchema,
  sendOutboundCommunication,
} from "@/lib/outbound-send";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = outboundSendReferenceSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outbound send payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await sendOutboundCommunication(parsed.data);

    return NextResponse.json({
      ok: true,
      gmailResponse: result.gmailResponse,
      warning: result.reconciliationError,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send with Gmail.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
