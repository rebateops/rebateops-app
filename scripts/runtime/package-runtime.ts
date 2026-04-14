import { createRuntimePackage } from "../../src/lib/runtime-transfer";

async function main() {
  const result = await createRuntimePackage();

  console.log(
    JSON.stringify(
      {
        ok: true,
        packageDir: result.packageDir,
        archivePath: result.archivePath,
        manifestPath: result.manifestPath,
        readmePath: result.readmePath,
        summary: result.manifest.summary,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
