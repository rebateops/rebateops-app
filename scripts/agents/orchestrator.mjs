import { spawn } from "node:child_process";
import path from "node:path";

import { defaultSeedTasks, workerRoleIds } from "./config.mjs";
import { ensureRuntime, enqueueTask, getStatusSnapshot, workspaceRoot } from "./store.mjs";

function parseArgs(argv) {
  const [command = "help", ...rest] = argv;
  return {
    command,
    seed: rest.includes("--seed"),
    once: rest.includes("--once"),
    force: rest.includes("--force"),
  };
}

async function seedDefaults(force) {
  const snapshot = await getStatusSnapshot();
  const hasAnyTasks =
    snapshot.pending.length > 0 ||
    snapshot.active.length > 0 ||
    snapshot.completed.length > 0 ||
    snapshot.failed.length > 0;

  if (hasAnyTasks && !force) {
    console.log("Runtime already has tasks. Skipping default seed. Use --force to seed anyway.");
    return;
  }

  for (const task of defaultSeedTasks) {
    await enqueueTask({
      ...task,
      createdBy: "orchestrator",
    });
  }

  console.log(`Seeded ${defaultSeedTasks.length} default tasks.`);
}

async function startWorkers({ seed, once }) {
  await ensureRuntime();

  if (seed) {
    await seedDefaults(false);
  }

  const workerPath = path.join(workspaceRoot, "scripts", "agents", "worker.mjs");
  const children = workerRoleIds.map((roleId) =>
    spawn(process.execPath, [workerPath, roleId, ...(once ? ["--once"] : [])], {
      cwd: workspaceRoot,
      stdio: "inherit",
      env: process.env,
    }),
  );

  const shutdown = () => {
    for (const child of children) {
      child.kill("SIGTERM");
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  if (once) {
    const exitCodes = await Promise.all(
      children.map(
        (child) =>
          new Promise((resolve) =>
            child.on("exit", (code) => {
              resolve(code ?? 1);
            }),
          ),
      ),
    );

    if (exitCodes.some((code) => code !== 0)) {
      throw new Error(`One or more workers exited unsuccessfully: ${exitCodes.join(", ")}`);
    }

    return;
  }

  console.log(`Started ${children.length} workers.`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  await ensureRuntime();

  switch (args.command) {
    case "init":
      await seedDefaults(args.force);
      break;
    case "seed":
      await seedDefaults(args.force);
      break;
    case "start":
      await startWorkers(args);
      break;
    default:
      console.log("Usage:");
      console.log("  node scripts/agents/orchestrator.mjs init [--force]");
      console.log("  node scripts/agents/orchestrator.mjs seed [--force]");
      console.log("  node scripts/agents/orchestrator.mjs start [--seed] [--once]");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
