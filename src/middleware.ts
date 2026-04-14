import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { hasValidAutomationRunnerBearer } from "@/lib/automation-runner-auth";

function isLocalHost(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0"
  );
}

function decodeBasicAuth(header: string) {
  if (!header.startsWith("Basic ")) {
    return null;
  }

  try {
    const decoded = atob(header.slice("Basic ".length));
    const separator = decoded.indexOf(":");

    if (separator === -1) {
      return null;
    }

    return {
      username: decoded.slice(0, separator),
      password: decoded.slice(separator + 1),
    };
  } catch {
    return null;
  }
}

function isProtectedPath(pathname: string) {
  if (pathname.startsWith("/ops")) {
    return true;
  }

  if (!pathname.startsWith("/api")) {
    return false;
  }

  if (pathname === "/api/health") {
    return false;
  }

  if (pathname.startsWith("/api/share/")) {
    return false;
  }

  return true;
}

export function middleware(request: NextRequest) {
  const username = process.env.REBATEOPS_OPERATOR_USER?.trim();
  const password = process.env.REBATEOPS_OPERATOR_PASSWORD?.trim();
  const authorization = request.headers.get("authorization");

  if (
    request.nextUrl.pathname === "/api/automation/run-cycle" &&
    hasValidAutomationRunnerBearer(authorization)
  ) {
    return NextResponse.next();
  }

  if (!username || !password) {
    return NextResponse.next();
  }

  if (isLocalHost(request.nextUrl.hostname)) {
    return NextResponse.next();
  }

  if (!isProtectedPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const credentials = decodeBasicAuth(authorization ?? "");

  if (
    credentials &&
    credentials.username === username &&
    credentials.password === password
  ) {
    return NextResponse.next();
  }

  return new NextResponse("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="RebateOps Operator", charset="UTF-8"',
    },
  });
}

export const config = {
  matcher: ["/ops/:path*", "/api/:path*"],
};
