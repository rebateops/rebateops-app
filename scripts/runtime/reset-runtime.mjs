import fs from "node:fs/promises";
import path from "node:path";

import {
  adminExportsDir,
  copyIfExists,
  ensureRuntimeDir,
  runtimeDir,
  timestampSlug,
} from "./_shared.mjs";

async function main() {
  await ensureRuntimeDir();
  const backupDir = path.join(adminExportsDir, `pre-reset-${timestampSlug()}`);
  await copyIfExists(runtimeDir, backupDir);
  await fs.rm(runtimeDir, { recursive: true, force: true });
  await fs.mkdir(runtimeDir, { recursive: true });
  console.log(backupDir);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
