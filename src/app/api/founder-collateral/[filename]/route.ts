import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const founderAssetsDir = path.join(process.cwd(), "founder-collateral", "assets");
const allowedFiles = new Set([
  "RebateOps-Launch-Deck.pptx",
  "RebateOps-Founding-Pilot-Invoice-Specimen.pdf",
  "RebateOps-Founding-Pilot-Receipt-Specimen.pdf",
]);

function contentTypeFor(filename: string) {
  if (filename.endsWith(".pdf")) {
    return "application/pdf";
  }
  if (filename.endsWith(".pptx")) {
    return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  }
  return "application/octet-stream";
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;

  if (!allowedFiles.has(filename)) {
    return NextResponse.json({ error: "Founder collateral not found." }, { status: 404 });
  }

  const filePath = path.join(founderAssetsDir, filename);

  try {
    const file = await fs.readFile(filePath);
    return new NextResponse(file, {
      headers: {
        "content-type": contentTypeFor(filename),
        "content-disposition": `inline; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Founder collateral not found." }, { status: 404 });
  }
}
