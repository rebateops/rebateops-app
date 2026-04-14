import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

import { enqueueTask, ensureRuntime, runtimeDirs, workspaceRoot } from "./store.mjs";

const sharedContextFile = "docs/agent-batches/pre-launch-confidence-batch.md";
const batchPrefix = "pre-launch-confidence-batch";

const siteSurfaceFiles = [
  "marketing-site/index.html",
  "marketing-site/proof/index.html",
  "marketing-site/pilot-offer/index.html",
  "marketing-site/about/index.html",
  "marketing-site/payment/index.html",
  "marketing-site/packet-triage-checklist/index.html",
  "marketing-site/brand/index.html",
  "marketing-site/billing-assets/index.html",
  "marketing-site/email-signature/index.html",
  "marketing-site/press-kit/index.html",
  "marketing-site/case-study/index.html",
];

const claimsFiles = [
  "marketing-site/index.html",
  "marketing-site/proof/index.html",
  "marketing-site/pilot-offer/index.html",
  "marketing-site/about/index.html",
  "marketing-site/payment/index.html",
  "marketing-site/packet-triage-checklist/index.html",
  "docs/first-wave-draft-copy.md",
  "docs/pilot-offer-sheet.md",
  "docs/email-signature.md",
];

const workflowFiles = [
  "docs/mvp-spec.md",
  "docs/launch-rehearsal.md",
  "src/lib/gmail.ts",
  "src/lib/gmail-inbox.ts",
  "src/lib/rebate-store.ts",
  "src/lib/target-job-actions.ts",
  "src/lib/inbox-reply-playbooks.ts",
  "src/components/gmail-message-actions.tsx",
  "src/app/ops/outbound/inbox/page.tsx",
  "src/app/ops/docs-review/page.tsx",
  "src/app/api/gmail/messages/[messageId]/route.ts",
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
      title: "Audit customer-facing site and collateral boundaries",
      goal:
        "Classify every public page and linked collateral surface into primary customer-facing, share-only, or founder-only so the public path feels trustworthy and clean before launch.",
      context:
        "This is a confidence pass, not a growth pass. Focus on what a first-time prospect sees, what feels internal, and what should leave the public path.",
      contextFiles: [sharedContextFile, ...siteSurfaceFiles],
      successCriteria: [
        "List approved public pages and surfaces that should stay primary.",
        "List pages or assets that should become share-only, noindex, or unlinked.",
        "Recommend the cleanest first-visit golden path from homepage to first conversation.",
      ],
      priority: "high",
      createdBy: batchId,
    },
    {
      role: "claims_guard",
      title: "Audit trust, claims, and customer-facing messaging",
      goal:
        "Review the current public site, collateral copy, and first-wave outreach language for awkward phrasing, trust issues, internal jargon, or risky claims that would reduce launch confidence.",
      context:
        "Preserve the current safe-claims boundary. Improve precision and trust without adding hype or guarantees.",
      contextFiles: [sharedContextFile, ...claimsFiles],
      successCriteria: [
        "List the top wording problems by severity across public pages and outreach copy.",
        "Provide safer and better replacement phrasing grounded in the current brand voice.",
        "Produce a short brand voice guardrail for future edits.",
      ],
      priority: "high",
      createdBy: batchId,
    },
    {
      role: "workflow_architect",
      title: "Audit first live packet readiness",
      goal:
        "Assess whether the current Gmail reply, attachment import, review job, and next-step workflow is ready for the first real packet without manual rescue.",
      context:
        "Treat the first real packet lifecycle as the core scenario. Focus on failure points, missing visibility, and the minimum refinements needed before first live packet intake.",
      contextFiles: [sharedContextFile, ...workflowFiles],
      successCriteria: [
        "Describe the expected happy path from Gmail reply to packet review and next-step decision.",
        "Identify the highest-risk failure points or confusing operator steps.",
        "Recommend the minimum refinements needed before first live packet intake.",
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
    title: "Synthesize pre-launch confidence findings",
    goal:
      "Turn the pilot operator, claims guard, and workflow architect confidence audits into a single prioritized refinement sequence with explicit go / not yet launch guidance.",
    context:
      "Prioritize confidence impact over scope. Keep the implementation sequence small enough to finish before launch. Do not recommend broad platform expansion unless it directly improves trust or first-packet readiness.",
    contextFiles: await filterExistingWorkspaceFiles([sharedContextFile, ...reportFiles]),
    successCriteria: [
      "Produce the top 5-8 refinements to make before outreach in exact execution order.",
      "Call out which refinements can wait until after first replies.",
      "End with explicit go / not yet launch criteria.",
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
    "# Pre-Launch Confidence Batch",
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
      "OPENAI_API_KEY is not set. Export it before running the confidence batch.",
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
        `Confidence batch stopped early. Missing completed reports for: ${missingRoles.join(", ")}`,
      );
    }

    const phaseOneSourceTaskIds = phaseOne.map((task) => task.id);
    const quarantinedPhaseOneFollowUps = await moveTasksBySourceTaskIds(
      runtimeDirs.pending,
      path.join(batchDir, "quarantined-followups", "phase-one-pending"),
      phaseOneSourceTaskIds,
    );

    const reportFiles = phaseOneCompleted.map(({ filePath }) => path.relative(workspaceRoot, filePath));
    const builderTask = await enqueueBuilderTask(batchId, reportFiles);
    await spawnWorker("builder_agent");

    const completed = await loadCompletedByCreator(batchId);
    const builderCompleted = completed.find(
      ({ task }) => task.role === "builder_agent" && task.id === builderTask.id,
    );

    if (!builderCompleted) {
      throw new Error("Confidence batch stopped early. Builder synthesis report was not completed.");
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
        "Review the four completed reports in the batch directory, then execute only the refinements that materially increase trust or first-live-packet confidence before any outreach send.",
    });

    console.log(`confidence batch complete: ${path.relative(workspaceRoot, batchDir)}`);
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
