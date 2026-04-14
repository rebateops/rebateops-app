import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

import { enqueueTask, ensureRuntime, runtimeDirs, workspaceRoot } from "./store.mjs";

const sharedContextFile = "docs/agent-batches/automation-audit-batch.md";
const batchPrefix = "automation-audit-batch";

const pilotFiles = [
  "src/app/ops/automation/page.tsx",
  "src/components/automation-control-panel.tsx",
  "src/app/ops/outbound/inbox/page.tsx",
  "src/app/ops/outreach-launch/page.tsx",
  "src/lib/gmail-inbox.ts",
  "src/lib/automation-runner.ts",
];

const claimsFiles = [
  "src/lib/automation-runner.ts",
  "src/lib/automation-state.ts",
  "src/lib/templates-data.ts",
  "src/lib/packet-example-playbook.ts",
  "src/app/ops/automation/page.tsx",
  "src/app/ops/outbound/inbox/page.tsx",
];

const workflowFiles = [
  "src/lib/automation-runner.ts",
  "src/lib/automation-state.ts",
  "src/lib/gmail-inbox.ts",
  "src/lib/review-copilot.ts",
  "src/lib/outbound-send.ts",
  "src/lib/outbound-schedule.ts",
  "src/app/api/automation/state/route.ts",
  "src/app/api/automation/events/route.ts",
  "src/app/api/automation/digest/route.ts",
  "src/app/api/automation/run-reply-autopilot/route.ts",
  "src/app/api/automation/run-watchdog/route.ts",
  "scripts/outbound/run-due-scheduled-sends.ts",
];

function parseArgs(argv) {
  const flags = new Set(argv.filter((value) => value.startsWith("--")));
  return {
    check: flags.has("--check"),
  };
}

function sanitizeTimestamp(value) {
  return value.replace(/[:.]/g, "-");
}

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function filterExistingWorkspaceFiles(filePaths) {
  const results = await Promise.all(
    filePaths.map(async (filePath) => {
      const absolutePath = path.join(workspaceRoot, filePath);

      try {
        await fs.access(absolutePath);
        return filePath;
      } catch {
        return null;
      }
    }),
  );

  return results.filter(Boolean);
}

async function listTaskFiles(statusDir) {
  const files = await fs.readdir(statusDir, { withFileTypes: true });
  return files
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => path.join(statusDir, entry.name))
    .sort();
}

async function loadTasksWithFiles(statusDir) {
  const files = await listTaskFiles(statusDir);
  const tasks = [];

  for (const filePath of files) {
    tasks.push({
      filePath,
      task: await readJson(filePath),
    });
  }

  return tasks;
}

async function moveTasksBySourceTaskIds(fromDir, toDir, sourceTaskIds) {
  await fs.mkdir(toDir, { recursive: true });
  const taskFiles = await loadTasksWithFiles(fromDir);
  const moved = [];

  for (const entry of taskFiles) {
    if (!sourceTaskIds.includes(entry.task.sourceTaskId)) {
      continue;
    }

    const destination = path.join(toDir, path.basename(entry.filePath));
    await fs.rename(entry.filePath, destination);
    moved.push({
      from: entry.filePath,
      to: destination,
      task: entry.task,
    });
  }

  return moved;
}

async function stashPendingTasks(batchDir) {
  const stashDir = path.join(batchDir, "stashed-pending");
  await fs.mkdir(stashDir, { recursive: true });

  const pendingFiles = await listTaskFiles(runtimeDirs.pending);

  for (const filePath of pendingFiles) {
    const destination = path.join(stashDir, path.basename(filePath));
    await fs.rename(filePath, destination);
  }

  return {
    stashDir,
    count: pendingFiles.length,
    files: pendingFiles.map((filePath) => path.basename(filePath)),
  };
}

async function restorePendingTasks(stashDir) {
  const stashedFiles = await listTaskFiles(stashDir);

  for (const filePath of stashedFiles) {
    const destination = path.join(runtimeDirs.pending, path.basename(filePath));
    await fs.rename(filePath, destination);
  }

  return stashedFiles.length;
}

async function spawnWorker(roleId) {
  const workerPath = path.join(workspaceRoot, "scripts", "agents", "worker.mjs");

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [workerPath, roleId, "--once"], {
      cwd: workspaceRoot,
      stdio: "inherit",
      env: process.env,
    });

    child.on("exit", (code) => {
      if ((code ?? 1) === 0) {
        resolve();
        return;
      }

      reject(new Error(`Worker ${roleId} exited with code ${code ?? 1}.`));
    });

    child.on("error", reject);
  });
}

function buildPhaseOneTasks(batchId) {
  return [
    {
      role: "pilot_operator",
      title: "Audit automation trust and operator visibility",
      goal:
        "Review the automation surfaces for trust, readability, customer-surface drift, and clear human takeover points so the autopilot remains legible before launch.",
      context:
        "Focus on the operator-facing inbox, approval queue, launch board, and automation board. Prefer concrete trust or usability issues over broad redesign ideas.",
      contextFiles: [sharedContextFile, ...pilotFiles],
      successCriteria: [
        "List the highest-risk trust or usability issues in the automation path.",
        "Identify any customer-surface drift or internal details that should not leak into prospect workflows.",
        "Recommend the cleanest human takeover points when automation hits a boundary.",
      ],
      priority: "high",
      createdBy: batchId,
    },
    {
      role: "claims_guard",
      title: "Audit automation claims and approval boundaries",
      goal:
        "Review the automation layer for risky language, implied certainty, or approval-boundary drift across reply drafting, packet summaries, follow-up logic, and founder digest output.",
      context:
        "Protect the current launch-safe claims boundary. Automation should prepare and suggest, not imply approval guarantees or autonomous filing authority.",
      contextFiles: [sharedContextFile, ...claimsFiles],
      successCriteria: [
        "List the top automation wording and policy-boundary issues by severity.",
        "Provide safer phrasing or guardrails where the automation layer sounds too certain.",
        "State whether any current automation path risks crossing a human-approval boundary.",
      ],
      priority: "high",
      createdBy: batchId,
    },
    {
      role: "workflow_architect",
      title: "Audit inbox automation, packet intake, and docs-review bottlenecks",
      goal:
        "Assess whether the approval-gated autopilot can handle inbound replies, packet imports, review preparation, and follow-up timing without creating silent failure or recovery gaps.",
      context:
        "Focus on failure modes, queue visibility, retry safety, and the smallest missing instrumentation that would materially increase trust in the automation loop.",
      contextFiles: [sharedContextFile, ...workflowFiles],
      successCriteria: [
        "Describe the highest-risk automation failure points across reply autopilot, packet intake, review copilot, and follow-up.",
        "Identify missing recovery or visibility gaps for the operator.",
        "Recommend the smallest workflow refinements needed before relying on the autopilot in production.",
      ],
      priority: "high",
      createdBy: batchId,
    },
  ];
}

async function enqueuePhaseOne(batchId) {
  const tasks = buildPhaseOneTasks(batchId);
  const created = [];

  for (const task of tasks) {
    created.push(
      await enqueueTask({
        ...task,
        contextFiles: await filterExistingWorkspaceFiles(task.contextFiles),
      }),
    );
  }

  return created;
}

async function loadCompletedByCreator(batchId) {
  const completed = await loadTasksWithFiles(runtimeDirs.completed);
  return completed.filter(({ task }) => task.createdBy === batchId);
}

function findCompletedTask(completedTasks, roleId) {
  return completedTasks.find(({ task }) => task.role === roleId);
}

async function enqueueBuilderTask(batchId, reportFiles) {
  return enqueueTask({
    role: "builder_agent",
    title: "Synthesize automation-audit findings",
    goal:
      "Turn the automation trust, claims, and workflow audits into a single prioritized refinement sequence that keeps the autopilot approval-gated and launch-safe.",
    context:
      "Prioritize trust, recoverability, and operator confidence over platform expansion. Keep the sequence tight and implementation-ready.",
    contextFiles: await filterExistingWorkspaceFiles([sharedContextFile, ...reportFiles]),
    successCriteria: [
      "Produce the top automation refinements in execution order.",
      "Call out what can wait until after launch.",
      "End with explicit go / not yet guidance for the approval-gated autopilot.",
    ],
    priority: "high",
    createdBy: batchId,
  });
}

async function writeManifest(batchDir, payload) {
  const filePath = path.join(batchDir, "manifest.json");
  await fs.writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

async function writeSummary(batchDir, payload) {
  const lines = [
    "# Automation Audit Batch",
    "",
    `- Batch id: \`${payload.batchId}\``,
    `- Created at: \`${payload.createdAt}\``,
    `- Stashed pending tasks: \`${payload.stashedPendingCount}\``,
    `- Restored pending tasks: \`${payload.restoredPendingCount ?? 0}\``,
    "",
    "## Completed Reports",
    "",
  ];

  for (const report of payload.completedReports) {
    lines.push(`- \`${report.role}\`: ${report.summary}`);
    lines.push(`  - file: \`${report.file}\``);
  }

  if (payload.flags.length > 0) {
    lines.push("");
    lines.push("## Flags");
    lines.push("");

    for (const flag of payload.flags) {
      lines.push(`- [${flag.type}] ${flag.message}`);
    }
  }

  lines.push("");
  lines.push("## Result");
  lines.push("");
  lines.push(payload.result);
  lines.push("");

  await fs.writeFile(path.join(batchDir, "summary.md"), `${lines.join("\n")}\n`, "utf8");
}

async function runBatch() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is not set. Export it before running the automation audit batch.",
    );
  }

  await ensureRuntime();

  const createdAt = new Date().toISOString();
  const batchId = `${batchPrefix}-${sanitizeTimestamp(createdAt)}`;
  const batchDir = path.join(workspaceRoot, "runtime", "agents", "batches", batchId);
  await fs.mkdir(batchDir, { recursive: true });

  let stash;
  let restoredPendingCount = 0;

  try {
    stash = await stashPendingTasks(batchDir);
    const phaseOne = await enqueuePhaseOne(batchId);

    await writeManifest(batchDir, {
      batchId,
      createdAt,
      sharedContextFile,
      phaseOneTaskIds: phaseOne.map((task) => task.id),
      phaseOneRoles: phaseOne.map((task) => task.role),
      stashedPendingCount: stash.count,
      stashedPendingFiles: stash.files,
    });

    await Promise.all(["pilot_operator", "claims_guard", "workflow_architect"].map(spawnWorker));

    const phaseOneCompleted = await loadCompletedByCreator(batchId);
    const missingRoles = ["pilot_operator", "claims_guard", "workflow_architect"].filter(
      (roleId) => !findCompletedTask(phaseOneCompleted, roleId),
    );

    if (missingRoles.length > 0) {
      throw new Error(
        `Automation audit stopped early. Missing completed reports for: ${missingRoles.join(", ")}`,
      );
    }

    const phaseOneSourceTaskIds = phaseOne.map((task) => task.id);
    const quarantinedPhaseOneFollowUps = await moveTasksBySourceTaskIds(
      runtimeDirs.pending,
      path.join(batchDir, "quarantined-followups", "phase-one-pending"),
      phaseOneSourceTaskIds,
    );

    const reportFiles = phaseOneCompleted.map(({ filePath }) =>
      path.relative(workspaceRoot, filePath),
    );
    const builderTask = await enqueueBuilderTask(batchId, reportFiles);
    await spawnWorker("builder_agent");

    const completed = await loadCompletedByCreator(batchId);
    const builderCompleted = completed.find(
      ({ task }) => task.role === "builder_agent" && task.id === builderTask.id,
    );

    if (!builderCompleted) {
      throw new Error("Automation audit stopped early. Builder synthesis report was not completed.");
    }

    const quarantinedBuilderFollowUps = await moveTasksBySourceTaskIds(
      runtimeDirs.pending,
      path.join(batchDir, "quarantined-followups", "builder-pending"),
      [builderTask.id],
    );

    const completedReports = completed.map(({ filePath, task }) => ({
      role: task.role,
      file: path.relative(workspaceRoot, filePath),
      summary: task.outcome?.summary ?? "No summary recorded.",
      flags: task.outcome?.flags ?? [],
    }));

    const allFlags = completed.flatMap(({ task }) => task.outcome?.flags ?? []);

    await writeSummary(batchDir, {
      batchId,
      createdAt,
      stashedPendingCount: stash.count,
      restoredPendingCount,
      quarantinedFollowUpCount:
        quarantinedPhaseOneFollowUps.length + quarantinedBuilderFollowUps.length,
      completedReports,
      flags: allFlags,
      result:
        "Review the automation audit summary and apply only the refinements that materially improve trust, recoverability, or approval-gated launch confidence.",
    });

    console.log(`automation audit complete: ${path.relative(workspaceRoot, batchDir)}`);
  } finally {
    if (stash) {
      restoredPendingCount = await restorePendingTasks(stash.stashDir);

      const manifestPath = path.join(batchDir, "manifest.json");
      const manifest = await readJson(manifestPath);
      manifest.restoredPendingCount = restoredPendingCount;
      await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    }
  }
}

async function runCheck() {
  await ensureRuntime();
  const pending = await listTaskFiles(runtimeDirs.pending);

  console.log(`openai_api_key_present=${process.env.OPENAI_API_KEY ? "yes" : "no"}`);
  console.log(`shared_context=${sharedContextFile}`);
  console.log(`stale_pending_tasks=${pending.length}`);
  console.log("phase_one_roles=pilot_operator,claims_guard,workflow_architect");
  console.log("phase_two_role=builder_agent");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.check) {
    await runCheck();
    return;
  }

  await runBatch();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
