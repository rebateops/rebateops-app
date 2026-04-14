import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { importRuntimePackageArchive } from "@/lib/runtime-transfer";
import { runtimeRoot } from "@/lib/runtime-paths";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function sanitizeFilename(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");
  const importedByValue = formData.get("importedBy");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "A runtime package file is required." }, { status: 400 });
  }

  const importedBy =
    typeof importedByValue === "string" && importedByValue.trim()
      ? importedByValue.trim()
      : "operator";
  const uploadDir = path.join(
    runtimeRoot,
    ".runtime-import-upload",
    `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
  );
  const archivePath = path.join(uploadDir, sanitizeFilename(file.name || "runtime-package.tar.gz"));

  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(archivePath, Buffer.from(await file.arrayBuffer()));

  try {
    const result = await importRuntimePackageArchive({
      archivePath,
      archiveName: file.name,
      importedBy,
    });

    return NextResponse.json({
      ok: true,
      result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to import the hosted runtime package.",
      },
      { status: 400 },
    );
  } finally {
    await fs.rm(uploadDir, { recursive: true, force: true });
  }
}
