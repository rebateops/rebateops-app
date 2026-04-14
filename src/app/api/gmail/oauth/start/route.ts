import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { buildGmailAuthUrl, hasGmailOAuthCredentials } from "@/lib/gmail";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const redirectTo = url.searchParams.get("redirectTo") || "/ops/outbound/settings";

  if (!hasGmailOAuthCredentials()) {
    return NextResponse.redirect(
      new URL(`${redirectTo}?gmail=missing_oauth_credentials`, url.origin),
    );
  }

  const state = randomBytes(24).toString("hex");
  const loginHint = url.searchParams.get("loginHint");
  const authUrl = buildGmailAuthUrl({
    origin: url.origin,
    state,
    loginHint,
  });
  const response = NextResponse.redirect(authUrl);
  response.cookies.set("rebateops_gmail_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: 60 * 10,
  });
  response.cookies.set("rebateops_gmail_redirect_to", redirectTo, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: 60 * 10,
  });

  return response;
}
