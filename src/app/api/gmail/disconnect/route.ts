import { NextResponse } from "next/server";

import { clearGmailConnection } from "@/lib/gmail";

export const dynamic = "force-dynamic";

export async function POST() {
  const connection = await clearGmailConnection();
  return NextResponse.json({ connection });
}
