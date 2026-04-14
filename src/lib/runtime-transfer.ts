import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { writeJsonFileAtomic } from "./json-file";
import { rebateStoreRuntimeDir, runtimeRoot } from "./runtime-paths";

const execFileAsync = promisify(execFile);
const adminExportsRoot = path.join(runtimeRoot, "admin-exports");

export type RuntimeStoreSummary = {
  targetCount: number;
  jobCount: number;
  scheduledBatchCount: number;
  uploadAssetCount: number;
  exportBundleCount: number;
  topLevelEntries: string[];
};

export type RuntimePackageManifest = {
  packageVersion: 1;
  createdAt: string;
  sourceRuntimeRoot: string;
  sourceStorePath: string;
  summary: RuntimeStoreSummary;
};

export type RuntimePackageResult = {
  packageDir: string;
  archivePath: string;
  manifestPath: string;
  readmePath: string;
  manifest: RuntimePackageManifest;
};

export type RuntimeImportResult = {
  importedAt: string;
  importedBy: string;
  archiveName: string;
  backupDir: string | null;
  previousSummary: RuntimeStoreSummary | null;
  importedSummary: RuntimeStoreSummary;
  manifest: RuntimePackageManifest | null;
};

function timestampSlug() {
  return new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
}

async function pathExists(targetPath: string) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function directoryEntriesSafe(dirPath: string) {
  try {
    return await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function countFilesRecursively(dirPath: string): Promise<number> {
  const entries = await directoryEntriesSafe(dirPath);
  let count = 0;

  for (const entry of entries) {
    const nextPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      count += await countFilesRecursively(nextPath);
      continue;
    }

    count += 1;
  }

  return count;
}

async function countExportBundles(storeDir: string) {
  const exportsRoot = path.join(storeDir, "exports");
  const jobDirectories = (await directoryEntriesSafe(exportsRoot)).filter((entry) => entry.isDirectory());
  let count = 0;

  for (const jobDirectory of jobDirectories) {
    const bundles = await directoryEntriesSafe(path.join(exportsRoot, jobDirectory.name));
    count += bundles.filter((entry) => entry.isDirectory()).length;
  }

  return count;
}

async function readJsonValue<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getRuntimeStoreSummary(
  storeDir = rebateStoreRuntimeDir,
): Promise<RuntimeStoreSummary> {
  const [targetsDb, jobsDb, schedulesDb, topLevelEntries, uploadAssetCount, exportBundleCount] =
    await Promise.all([
      readJsonValue<{ targets?: unknown[] }>(path.join(storeDir, "targets.json"), { targets: [] }),
      readJsonValue<{ jobs?: unknown[] }>(path.join(storeDir, "jobs.json"), { jobs: [] }),
      readJsonValue<{ batches?: unknown[] }>(path.join(storeDir, "outbound-schedules.json"), {
        batches: [],
      }),
      fs.readdir(storeDir).catch(() => []),
      countFilesRecursively(path.join(storeDir, "uploads")),
      countExportBundles(storeDir),
    ]);

  return {
    targetCount: Array.isArray(targetsDb.targets) ? targetsDb.targets.length : 0,
    jobCount: Array.isArray(jobsDb.jobs) ? jobsDb.jobs.length : 0,
    scheduledBatchCount: Array.isArray(schedulesDb.batches) ? schedulesDb.batches.length : 0,
    uploadAssetCount,
    exportBundleCount,
    topLevelEntries: [...topLevelEntries].sort(),
  };
}

function buildRuntimePackageReadme(result: RuntimePackageResult) {
  return [
    "# Hosted Runtime Package",
    "",
    `Created: ${result.manifest.createdAt}`,
    `Archive: ${path.basename(result.archivePath)}`,
    "",
    "## Summary",
    `- Targets: ${result.manifest.summary.targetCount}`,
    `- Jobs: ${result.manifest.summary.jobCount}`,
    `- Scheduled batches: ${result.manifest.summary.scheduledBatchCount}`,
    `- Upload assets: ${result.manifest.summary.uploadAssetCount}`,
    `- Export bundles: ${result.manifest.summary.exportBundleCount}`,
    "",
    "## Typical hosted restore",
    "1. Deploy the app on Render with a persistent disk mounted at `REBATEOPS_RUNTIME_ROOT`.",
    "2. Reconnect Gmail once on the hosted app after the runtime import completes.",
    "3. Upload this archive to `POST /api/admin/runtime/import` using operator Basic Auth.",
    "4. Run the hosted verification script against the public app URL.",
    "",
  ].join("\n");
}

export async function createRuntimePackage(): Promise<RuntimePackageResult> {
  await fs.mkdir(adminExportsRoot, { recursive: true });

  const slug = timestampSlug();
  const packageDir = path.join(adminExportsRoot, `runtime-package-${slug}`);
  const stagingDir = path.join(packageDir, "payload");
  const stagedStoreDir = path.join(stagingDir, "rebate-store");
  const archivePath = path.join(packageDir, "rebateops-runtime-package.tar.gz");
  const manifestPath = path.join(packageDir, "manifest.json");
  const readmePath = path.join(packageDir, "README.md");

  await fs.mkdir(stagingDir, { recursive: true });
  await fs.cp(rebateStoreRuntimeDir, stagedStoreDir, { recursive: true, force: true });

  const manifest: RuntimePackageManifest = {
    packageVersion: 1,
    createdAt: new Date().toISOString(),
    sourceRuntimeRoot: runtimeRoot,
    sourceStorePath: rebateStoreRuntimeDir,
    summary: await getRuntimeStoreSummary(rebateStoreRuntimeDir),
  };

  await fs.writeFile(
    path.join(stagingDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  await execFileAsync("tar", ["-czf", archivePath, "-C", stagingDir, "."]);

  const result: RuntimePackageResult = {
    packageDir,
    archivePath,
    manifestPath,
    readmePath,
    manifest,
  };

  await fs.writeFile(readmePath, `${buildRuntimePackageReadme(result)}\n`, "utf8");
  await fs.rm(stagingDir, { recursive: true, force: true });

  return result;
}

async function validateExtractedRuntimeStore(storeDir: string) {
  for (const requiredFile of ["targets.json", "jobs.json", "outbound-settings.json"]) {
    if (!(await pathExists(path.join(storeDir, requiredFile)))) {
      throw new Error(`Runtime package is missing ${requiredFile}.`);
    }
  }

  await fs.mkdir(path.join(storeDir, "uploads"), { recursive: true });
  await fs.mkdir(path.join(storeDir, "exports"), { recursive: true });
}

export async function importRuntimePackageArchive(options: {
  archivePath: string;
  archiveName?: string;
  importedBy?: string | null;
}): Promise<RuntimeImportResult> {
  const slug = timestampSlug();
  const workRoot = path.join(runtimeRoot, ".runtime-import-work", slug);
  const extractRoot = path.join(workRoot, "extracted");
  const backupDir = path.join(adminExportsRoot, `pre-runtime-import-${slug}`);
  const backupStoreDir = path.join(backupDir, "rebate-store");
  const extractedStoreDir = path.join(extractRoot, "rebate-store");
  const extractedManifestPath = path.join(extractRoot, "manifest.json");
  const previousStoreDir = path.join(workRoot, "previous-rebate-store");
  const importedBy = options.importedBy?.trim() || "operator";
  const archiveName = options.archiveName?.trim() || path.basename(options.archivePath);

  await fs.mkdir(adminExportsRoot, { recursive: true });
  await fs.mkdir(workRoot, { recursive: true });
  await fs.mkdir(extractRoot, { recursive: true });

  let manifest: RuntimePackageManifest | null = null;
  let previousSummary: RuntimeStoreSummary | null = null;
  let renamedExistingStore = false;

  try {
    await execFileAsync("tar", ["-xzf", options.archivePath, "-C", extractRoot]);
    await validateExtractedRuntimeStore(extractedStoreDir);

    if (await pathExists(extractedManifestPath)) {
      manifest = await readJsonValue<RuntimePackageManifest | null>(extractedManifestPath, null);
    }

    if (await pathExists(rebateStoreRuntimeDir)) {
      previousSummary = await getRuntimeStoreSummary(rebateStoreRuntimeDir);
      await fs.mkdir(backupDir, { recursive: true });
      await fs.cp(rebateStoreRuntimeDir, backupStoreDir, { recursive: true, force: true });
      await fs.rename(rebateStoreRuntimeDir, previousStoreDir);
      renamedExistingStore = true;
    }

    await fs.rename(extractedStoreDir, rebateStoreRuntimeDir);

    if (renamedExistingStore) {
      await fs.rm(previousStoreDir, { recursive: true, force: true });
    }

    const importedSummary = await getRuntimeStoreSummary(rebateStoreRuntimeDir);
    const report: RuntimeImportResult = {
      importedAt: new Date().toISOString(),
      importedBy,
      archiveName,
      backupDir: previousSummary ? backupDir : null,
      previousSummary,
      importedSummary,
      manifest,
    };

    if (report.backupDir) {
      await writeJsonFileAtomic(
        path.join(report.backupDir, "import-report.json"),
        `${JSON.stringify(report, null, 2)}\n`,
      );
    }

    return report;
  } catch (error) {
    if (renamedExistingStore && !(await pathExists(rebateStoreRuntimeDir)) && (await pathExists(previousStoreDir))) {
      await fs.rename(previousStoreDir, rebateStoreRuntimeDir);
    }
    throw error;
  } finally {
    await fs.rm(workRoot, { recursive: true, force: true });
  }
}
