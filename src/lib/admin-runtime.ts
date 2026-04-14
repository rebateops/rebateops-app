import fs from "node:fs/promises";
import path from "node:path";

import { listOutboundQueue } from "./outbound-store";
import { listEvaluatedJobs, listUploadRequests } from "./rebate-store";
import { projectRoot, runtimeRoot } from "./runtime-paths";
import { listTargets } from "./target-store";
import { getUploadRequestStatus } from "./upload-request-status";

type RuntimeArtifact = {
  name: string;
  updatedAt: string;
  relativePath: string;
};

export type AdminRuntimeSummary = {
  runtimeReady: boolean;
  targetCount: number;
  jobCount: number;
  uploadAssetCount: number;
  exportBundleCount: number;
  openOutboundCount: number;
  activeRequestCount: number;
  recentBackups: RuntimeArtifact[];
  recentSnapshots: RuntimeArtifact[];
};

const runtimeStoreRoot = path.join(runtimeRoot, "rebate-store");
const uploadsRoot = path.join(runtimeStoreRoot, "uploads");
const exportsRoot = path.join(runtimeStoreRoot, "exports");
const adminExportsRoot = path.join(runtimeRoot, "admin-exports");
const adminSnapshotsRoot = path.join(runtimeRoot, "admin-snapshots");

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

async function countExportBundles() {
  const jobDirectories = (await directoryEntriesSafe(exportsRoot)).filter((entry) => entry.isDirectory());
  let count = 0;

  for (const jobDirectory of jobDirectories) {
    const bundles = await directoryEntriesSafe(path.join(exportsRoot, jobDirectory.name));
    count += bundles.filter((entry) => entry.isDirectory()).length;
  }

  return count;
}

async function listRecentArtifacts(root: string, limit = 4): Promise<RuntimeArtifact[]> {
  const entries = (await directoryEntriesSafe(root)).filter((entry) => entry.isDirectory());
  const withStats = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(root, entry.name);
      const stats = await fs.stat(fullPath);

      return {
        name: entry.name,
        updatedAt: stats.mtime.toISOString(),
        relativePath: path.relative(projectRoot, fullPath),
      } satisfies RuntimeArtifact;
    }),
  );

  return withStats.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)).slice(0, limit);
}

export async function getAdminRuntimeSummary(): Promise<AdminRuntimeSummary> {
  let runtimeReady = false;

  try {
    await fs.mkdir(runtimeStoreRoot, { recursive: true });
    await fs.access(runtimeStoreRoot);
    runtimeReady = true;
  } catch {
    runtimeReady = false;
  }

  const [targets, jobs, outbound, requests, uploadAssetCount, exportBundleCount, recentBackups, recentSnapshots] =
    await Promise.all([
      listTargets(),
      listEvaluatedJobs(),
      listOutboundQueue("all_open"),
      listUploadRequests(),
      countFilesRecursively(uploadsRoot),
      countExportBundles(),
      listRecentArtifacts(adminExportsRoot),
      listRecentArtifacts(adminSnapshotsRoot),
    ]);

  const activeRequestCount = requests.filter((request) => {
    const status = getUploadRequestStatus({
      lastUsedAt: request.lastUsedAt,
      sendState: request.sendState,
      requestedItem: request.requestedItem,
      linkedAssets: request.linkedAssets,
    });

    return status.id !== "fulfilled";
  }).length;

  return {
    runtimeReady,
    targetCount: targets.length,
    jobCount: jobs.length,
    uploadAssetCount,
    exportBundleCount,
    openOutboundCount: outbound.length,
    activeRequestCount,
    recentBackups,
    recentSnapshots,
  };
}
