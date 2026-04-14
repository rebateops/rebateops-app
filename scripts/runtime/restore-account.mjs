import fs from "node:fs/promises";
import path from "node:path";

import {
  copyIfExists,
  parseNamedArg,
  pathExists,
  readRuntimeJson,
  runtimeDir,
  snapshotsDir,
  writeRuntimeJson,
} from "./_shared.mjs";

async function main() {
  const targetId = parseNamedArg("targetId");
  const snapshot = parseNamedArg("snapshot");

  if (!targetId) {
    throw new Error("Missing --targetId=<id>.");
  }

  const snapshotDir = snapshot
    ? path.join(snapshotsDir, snapshot)
    : path.join(snapshotsDir, `${targetId}-latest`);

  if (!(await pathExists(snapshotDir))) {
    const entries = await fs.readdir(snapshotsDir, { withFileTypes: true }).catch(() => []);
    const candidates = entries
      .filter((entry) => entry.isDirectory() && entry.name.startsWith(`${targetId}-`))
      .map((entry) => entry.name)
      .sort()
      .reverse();

    if (candidates.length === 0) {
      throw new Error(`No snapshot found for ${targetId}.`);
    }

    return restoreFromDirectory(path.join(snapshotsDir, candidates[0]), targetId);
  }

  return restoreFromDirectory(snapshotDir, targetId);
}

async function restoreFromDirectory(snapshotDir, targetId) {
  const snapshotPath = path.join(snapshotDir, "snapshot.json");

  if (!(await pathExists(snapshotPath))) {
    throw new Error(`Snapshot payload missing in ${snapshotDir}.`);
  }

  const payload = JSON.parse(await fs.readFile(snapshotPath, "utf8"));
  const jobsDatabase = await readRuntimeJson("jobs.json", { jobs: [] });
  const targetsDatabase = await readRuntimeJson("targets.json", { targets: [] });

  targetsDatabase.targets = targetsDatabase.targets.filter((target) => target.id !== targetId);
  targetsDatabase.targets.unshift(payload.target);

  const restoredJobIds = new Set(payload.jobs.map((job) => job.id));
  jobsDatabase.jobs = [
    ...jobsDatabase.jobs.filter((job) => !restoredJobIds.has(job.id)),
    ...payload.jobs,
  ];

  await writeRuntimeJson("targets.json", targetsDatabase);
  await writeRuntimeJson("jobs.json", jobsDatabase);

  for (const job of payload.jobs) {
    await copyIfExists(
      path.join(snapshotDir, "uploads", job.id),
      path.join(runtimeDir, "uploads", job.id),
    );
    await copyIfExists(
      path.join(snapshotDir, "exports", job.id),
      path.join(runtimeDir, "exports", job.id),
    );
  }

  console.log(snapshotDir);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
