import { NextResponse } from "next/server";

import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { listEnrichedGmailInboxMessages } from "@/lib/gmail-inbox";
import { getOutboundSettings } from "@/lib/outbound-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const [connection, settings] = await Promise.all([getGmailConnection(), getOutboundSettings()]);
  const status = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });

  let inbox: Awaited<ReturnType<typeof listEnrichedGmailInboxMessages>> = [];

  if (status.isConnected) {
    try {
      inbox = await listEnrichedGmailInboxMessages({ maxResults: 8, unreadOnly: true });
    } catch {
      inbox = [];
    }
  }

  return NextResponse.json({ status, inbox });
}
