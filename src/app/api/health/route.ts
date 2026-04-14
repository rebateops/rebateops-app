import fs from "node:fs/promises";

import { NextResponse } from "next/server";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";

export const dynamic = "force-dynamic";

export async function GET() {
  let runtimeReady = false;

  try {
    await fs.mkdir(rebateStoreRuntimeDir, { recursive: true });
    await fs.access(rebateStoreRuntimeDir);
    runtimeReady = true;
  } catch {
    runtimeReady = false;
  }

  return NextResponse.json({
    ok: true,
    service: "rebateops",
    checkedAt: new Date().toISOString(),
    runtimeReady,
  });
}
