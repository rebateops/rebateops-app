import { NextResponse } from "next/server";

import {
  buildGmailConnectionStatus,
  finalizeGmailOAuthConnection,
} from "@/lib/gmail";
import { getOutboundSettings, updateOutboundSettings } from "@/lib/outbound-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const storedState = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("rebateops_gmail_oauth_state="))
    ?.split("=")[1];
  const redirectCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("rebateops_gmail_redirect_to="))
    ?.split("=")[1];
  const redirectTo = decodeURIComponent(redirectCookie || "/ops/outbound/settings");

  function buildRedirect(target: string) {
    const response = NextResponse.redirect(new URL(target, url.origin));
    response.cookies.set("rebateops_gmail_oauth_state", "", {
      path: "/",
      maxAge: 0,
    });
    response.cookies.set("rebateops_gmail_redirect_to", "", {
      path: "/",
      maxAge: 0,
    });

    return response;
  }

  if (!code) {
    return buildRedirect(`${redirectTo}?gmail=missing_code`);
  }

  if (!storedState || returnedState !== storedState) {
    return buildRedirect(`${redirectTo}?gmail=state_mismatch`);
  }

  try {
    const connection = await finalizeGmailOAuthConnection({
      code,
      origin: url.origin,
    });
    const settings = await getOutboundSettings();
    const nextEmail = connection.connectedEmail ?? settings.senderEmail;
    const gmailStatus = buildGmailConnectionStatus({
      connection,
      senderEmail: nextEmail,
      replyTo: settings.replyTo || nextEmail,
      sendingDomain: settings.sendingDomain,
      origin: url.origin,
    });

    await updateOutboundSettings({
      senderEmail: settings.senderEmail || connection.connectedEmail || "",
      replyTo: settings.replyTo || connection.connectedEmail || "",
      manualSendInstructions: gmailStatus.liveEmailSendReady
        ? "Use the connected Gmail inbox for live pilot email sends. SMS and call work still follow manual handoff."
        : settings.manualSendInstructions,
    });

    return buildRedirect(`${redirectTo}?gmail=connected`);
  } catch (error) {
    const message =
      error instanceof Error ? encodeURIComponent(error.message) : "unknown_oauth_error";
    return buildRedirect(`${redirectTo}?gmail=error&detail=${message}`);
  }
}
