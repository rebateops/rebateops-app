import fs from "node:fs/promises";
import path from "node:path";

import {
  copyIfExists,
  parseNamedArg,
  readRuntimeJson,
  runtimeDir,
  snapshotsDir,
  timestampSlug,
} from "./_shared.mjs";

async function main() {
  const targetId = parseNamedArg("targetId");

  if (!targetId) {
    throw new Error("Missing --targetId=<id>.");
  }

  const targets = await readRuntimeJson("targets.json", { targets: [] });
  const jobs = await readRuntimeJson("jobs.json", { jobs: [] });
  const outboundSettings = await readRuntimeJson("outbound-settings.json", {});
  const target = targets.targets.find((candidate) => candidate.id === targetId);

  if (!target) {
    throw new Error(`Target ${targetId} not found.`);
  }

  const linkedJobs = jobs.jobs.filter(
    (job) => job.targetId === targetId || (target.exampleJobIds ?? []).includes(job.id),
  );
  const snapshotDir = path.join(snapshotsDir, `${targetId}-${timestampSlug()}`);
  await fs.mkdir(snapshotDir, { recursive: true });
  await fs.writeFile(
    path.join(snapshotDir, "snapshot.json"),
    `${JSON.stringify({ target, jobs: linkedJobs, outboundSettings }, null, 2)}\n`,
    "utf8",
  );

  for (const job of linkedJobs) {
    await copyIfExists(
      path.join(runtimeDir, "uploads", job.id),
      path.join(snapshotDir, "uploads", job.id),
    );
    await copyIfExists(
      path.join(runtimeDir, "exports", job.id),
      path.join(snapshotDir, "exports", job.id),
    );
  }

  console.log(snapshotDir);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
