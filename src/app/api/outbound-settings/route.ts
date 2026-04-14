import { NextResponse } from "next/server";
import { z } from "zod";

import { getOutboundSettings, updateOutboundSettings } from "@/lib/outbound-store";

export const dynamic = "force-dynamic";

const outboundSettingsSchema = z
  .object({
    senderName: z.string().trim().min(1).optional(),
    senderEmail: z.string().trim().optional(),
    replyTo: z.string().trim().optional(),
    sendingDomain: z.string().trim().optional(),
    smsSignature: z.string().trim().min(1).optional(),
    footerNote: z.string().trim().min(1).optional(),
    manualSendInstructions: z.string().trim().min(1).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one outbound setting must be provided.",
  });

export async function GET() {
  const settings = await getOutboundSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const payload = await request.json();
  const parsed = outboundSettingsSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outbound settings payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const settings = await updateOutboundSettings(parsed.data);
  return NextResponse.json({ settings });
}
