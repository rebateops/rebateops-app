import fs from "node:fs/promises";
import path from "node:path";

import { adminExportsDir, ensureRuntimeDir, runtimeDir, timestampSlug } from "./_shared.mjs";

async function main() {
  await ensureRuntimeDir();
  const exportDir = path.join(adminExportsDir, `runtime-export-${timestampSlug()}`);
  await fs.mkdir(path.dirname(exportDir), { recursive: true });
  await fs.cp(runtimeDir, exportDir, { recursive: true, force: true });
  console.log(exportDir);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
