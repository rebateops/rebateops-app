import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
export const workspaceRoot = path.resolve(scriptDir, "../..");
export const runtimeRoot = path.join(workspaceRoot, "runtime", "agents");

export const runtimeDirs = {
  pending: path.join(runtimeRoot, "pending"),
  active: path.join(runtimeRoot, "active"),
  blocked: path.join(runtimeRoot, "blocked"),
  completed: path.join(runtimeRoot, "completed"),
  failed: path.join(runtimeRoot, "failed"),
  memory: path.join(runtimeRoot, "memory"),
  logs: path.join(runtimeRoot, "logs"),
};

function normalizeList(values) {
  return (values ?? []).filter(Boolean);
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function taskFilename(task) {
  const timestamp = task.createdAt.replace(/[:.]/g, "-");
  return `${timestamp}__${task.role}__${slugify(task.title)}__${task.id}.json`;
}

async function readJson(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return fallback;
    }

    throw error;
  }
}

async function writeJson(filePath, data) {
  await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function appendText(filePath, text) {
  await fs.appendFile(filePath, text, "utf8");
}

async function listStatusFiles(status) {
  const files = await fs.readdir(runtimeDirs[status], { withFileTypes: true });
  return files
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
}

export async function ensureRuntime() {
  await Promise.all(Object.values(runtimeDirs).map((dir) => fs.mkdir(dir, { recursive: true })));
}

export function resolveWorkspacePath(filePath) {
  return path.isAbsolute(filePath) ? filePath : path.join(workspaceRoot, filePath);
}

export async function enqueueTask(taskInput) {
  await ensureRuntime();

  if (!taskInput.role || !taskInput.title || !taskInput.goal) {
    throw new Error("Task role, title, and goal are required.");
  }

  if (!["low", "medium", "high"].includes(taskInput.priority ?? "medium")) {
    throw new Error('Task priority must be "low", "medium", or "high".');
  }

  const createdAt = new Date().toISOString();
  const task = {
    id: taskInput.id ?? crypto.randomUUID(),
    title: taskInput.title,
    role: taskInput.role,
    goal: taskInput.goal,
    context: taskInput.context ?? "",
    contextFiles: normalizeList(taskInput.contextFiles),
    successCriteria: normalizeList(taskInput.successCriteria),
    priority: taskInput.priority ?? "medium",
    createdAt,
    createdBy: taskInput.createdBy ?? "manual",
    sourceTaskId: taskInput.sourceTaskId ?? null,
    status: "pending",
  };

  const filePath = path.join(runtimeDirs.pending, taskFilename(task));
  await writeJson(filePath, task);
  return task;
}

export async function claimNextPendingTask(roleId) {
  await ensureRuntime();

  const files = await listStatusFiles("pending");

  for (const fileName of files) {
    const pendingPath = path.join(runtimeDirs.pending, fileName);
    const task = await readJson(pendingPath, null);

    if (!task || task.role !== roleId) {
      continue;
    }

    const activePath = path.join(runtimeDirs.active, fileName);

    try {
      await fs.rename(pendingPath, activePath);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        continue;
      }

      throw error;
    }

    const claimedTask = {
      ...task,
      status: "active",
      startedAt: new Date().toISOString(),
    };

    await writeJson(activePath, claimedTask);

    return {
      fileName,
      filePath: activePath,
      task: claimedTask,
    };
  }

  return null;
}

export async function completeTask(claim, outcome) {
  const completedTask = {
    ...claim.task,
    status: "completed",
    completedAt: new Date().toISOString(),
    outcome,
  };

  const completedPath = path.join(runtimeDirs.completed, claim.fileName);
  await writeJson(completedPath, completedTask);
  await fs.rm(claim.filePath, { force: true });
  return completedTask;
}

export async function blockTask(claim, reason) {
  const blockedTask = {
    ...claim.task,
    status: "blocked",
    blockedAt: new Date().toISOString(),
    blockedReason: reason,
  };

  const blockedPath = path.join(runtimeDirs.blocked, claim.fileName);
  await writeJson(blockedPath, blockedTask);
  await fs.rm(claim.filePath, { force: true });
  return blockedTask;
}

export async function failTask(claim, errorMessage) {
  const failedTask = {
    ...claim.task,
    status: "failed",
    failedAt: new Date().toISOString(),
    error: errorMessage,
  };

  const failedPath = path.join(runtimeDirs.failed, claim.fileName);
  await writeJson(failedPath, failedTask);
  await fs.rm(claim.filePath, { force: true });
  return failedTask;
}

export async function loadAgentMemory(roleId) {
  await ensureRuntime();
  const filePath = path.join(runtimeDirs.memory, `${roleId}.json`);
  return (
    (await readJson(filePath, {
      role: roleId,
      updatedAt: null,
      notes: [],
    })) ?? { role: roleId, updatedAt: null, notes: [] }
  );
}

export async function saveAgentMemory(roleId, updates) {
  const current = await loadAgentMemory(roleId);
  const next = {
    role: roleId,
    updatedAt: new Date().toISOString(),
    notes: [...(current.notes ?? []), ...(updates ?? [])].slice(-20),
  };

  const filePath = path.join(runtimeDirs.memory, `${roleId}.json`);
  await writeJson(filePath, next);
  return next;
}

export async function loadContextFiles(task) {
  const bundle = [];

  for (const filePath of task.contextFiles ?? []) {
    const absolutePath = resolveWorkspacePath(filePath);
    const raw = await fs.readFile(absolutePath, "utf8");
    bundle.push({
      filePath,
      absolutePath,
      content: raw.slice(0, 12000),
      truncated: raw.length > 12000,
    });
  }

  return bundle;
}

export async function logRuntime(roleId, message) {
  await ensureRuntime();
  const line = `[${new Date().toISOString()}] ${message}\n`;
  await appendText(path.join(runtimeDirs.logs, `${roleId}.log`), line);
}

export async function listTasks(status) {
  const files = await listStatusFiles(status);
  const tasks = await Promise.all(
    files.map((fileName) => readJson(path.join(runtimeDirs[status], fileName), null)),
  );

  return tasks.filter(Boolean);
}

export async function getStatusSnapshot() {
  await ensureRuntime();

  const [pending, active, blocked, completed, failed] = await Promise.all([
    listTasks("pending"),
    listTasks("active"),
    listTasks("blocked"),
    listTasks("completed"),
    listTasks("failed"),
  ]);

  return { pending, active, blocked, completed, failed };
}

export async function moveAllTasks(fromStatus, toStatus) {
  await ensureRuntime();
  const files = await listStatusFiles(fromStatus);

  for (const fileName of files) {
    const fromPath = path.join(runtimeDirs[fromStatus], fileName);
    const task = await readJson(fromPath, null);

    if (!task) {
      continue;
    }

    const nextTask = {
      ...task,
      status: toStatus,
    };

    delete nextTask.startedAt;
    delete nextTask.failedAt;
    delete nextTask.error;
    delete nextTask.blockedAt;
    delete nextTask.blockedReason;
    delete nextTask.completedAt;
    delete nextTask.outcome;

    const toPath = path.join(runtimeDirs[toStatus], fileName);
    await writeJson(toPath, nextTask);
    await fs.rm(fromPath, { force: true });
  }

  return files.length;
}
