import { Agent, run } from "@openai/agents";
import { z } from "zod";

import { getRoleDefinition } from "./config.mjs";
import {
  blockTask,
  claimNextPendingTask,
  completeTask,
  enqueueTask,
  failTask,
  loadAgentMemory,
  loadContextFiles,
  logRuntime,
  saveAgentMemory,
} from "./store.mjs";

const flagSchema = z.object({
  type: z.enum(["info", "risk", "blocked", "human_needed"]),
  message: z.string().min(1),
});

const followUpSchema = z.object({
  role: z.string().min(1),
  title: z.string().min(1),
  goal: z.string().min(1),
  context: z.string().min(0),
  contextFiles: z.array(z.string()),
  successCriteria: z.array(z.string()),
  priority: z.enum(["low", "medium", "high"]),
});

const outputSchema = z.object({
  summary: z.string().min(1),
  deliverable: z.string().min(1),
  memoryNotes: z.array(z.string()),
  flags: z.array(flagSchema),
  followUps: z.array(followUpSchema),
});

function parseArgs(argv) {
  const flags = new Set(argv.filter((value) => value.startsWith("--")));
  const positionals = argv.filter((value) => !value.startsWith("--"));
  return {
    positionals,
    once: flags.has("--once"),
    check: flags.has("--check"),
    intervalMs:
      Number.parseInt(
        argv.find((value) => value.startsWith("--interval="))?.split("=")[1] ?? "",
        10,
      ) || Number.parseInt(process.env.OPENAI_AGENT_INTERVAL_MS ?? "", 10) || 5000,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJson(value) {
  if (typeof value !== "string") {
    return value;
  }

  const fenced = value.match(/```json\s*([\s\S]*?)```/i) ?? value.match(/```\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : value;
  return JSON.parse(candidate.trim());
}

function normalizeOutputShape(value) {
  return outputSchema.parse({
    summary: value.summary,
    deliverable: value.deliverable,
    memoryNotes: value.memoryNotes ?? [],
    flags: value.flags ?? [],
    followUps: (value.followUps ?? []).map((followUp) => ({
      role: followUp.role,
      title: followUp.title,
      goal: followUp.goal,
      context: followUp.context ?? "",
      contextFiles: followUp.contextFiles ?? [],
      successCriteria: followUp.successCriteria ?? [],
      priority: followUp.priority ?? "medium",
    })),
  });
}

function formatContextFiles(contextFiles) {
  if (!contextFiles.length) {
    return "No context files were attached.";
  }

  return contextFiles
    .map((file) => {
      const suffix = file.truncated ? "\n[truncated to 12000 chars]" : "";
      return `File: ${file.filePath}${suffix}\n${file.content}`;
    })
    .join("\n\n---\n\n");
}

function buildPrompt(role, task, memory, contextFiles) {
  const memoryBlock =
    memory.notes?.length > 0
      ? memory.notes
          .map((note, index) => `${index + 1}. ${note.note}`)
          .join("\n")
      : "No prior memory notes yet.";

  const successCriteria =
    task.successCriteria?.length > 0
      ? task.successCriteria.map((item, index) => `${index + 1}. ${item}`).join("\n")
      : "No explicit success criteria were supplied.";

  return `You are ${role.name}.

Purpose:
${role.purpose}

Task:
Title: ${task.title}
Goal: ${task.goal}
Priority: ${task.priority}
Created by: ${task.createdBy}
${task.context ? `Additional context: ${task.context}` : "Additional context: none"}

Success criteria:
${successCriteria}

Recent memory:
${memoryBlock}

Attached context:
${formatContextFiles(contextFiles)}

Return output with this exact shape:
{
  "summary": "short executive summary",
  "deliverable": "the main work product in markdown",
  "memoryNotes": ["short durable note for future runs"],
  "flags": [
    { "type": "info|risk|blocked|human_needed", "message": "brief note" }
  ],
  "followUps": [
    {
      "role": "one of: program_intel, workflow_architect, pilot_operator, claims_guard, builder_agent",
      "title": "follow-up task title",
      "goal": "what needs to be done",
      "context": "short optional context",
      "contextFiles": ["docs/example.md"],
      "successCriteria": ["specific outcome"],
      "priority": "low|medium|high"
    }
  ]
}

Rules:
- Make the deliverable useful immediately inside the RebateOps workspace.
- Do not invent facts that are not present in the task or attached files.
- Keep follow-ups narrow and only include them when they unlock real next work.
- Use plain markdown inside "deliverable".
- Always include every top-level field. Use empty arrays when there is nothing to add.`;
}

function classifyError(error) {
  const message = error instanceof Error ? error.message : String(error);
  const quotaPattern =
    /exceeded your current quota|billing details|insufficient_quota|rate limit/i;

  if (quotaPattern.test(message)) {
    return {
      status: "blocked",
      message:
        "OpenAI API quota or billing is blocking this worker. Add credits or raise the spend limit, then requeue blocked tasks.",
      raw: message,
    };
  }

  return {
    status: "failed",
    message,
    raw: message,
  };
}

async function runCheck(roleId) {
  const role = getRoleDefinition(roleId);
  console.log(`role=${role.id}`);
  console.log(`name=${role.name}`);
  console.log(`model=${role.model}`);
  console.log(`api_key_present=${process.env.OPENAI_API_KEY ? "yes" : "no"}`);
}

async function workOne(roleId) {
  const role = getRoleDefinition(roleId);
  const claim = await claimNextPendingTask(roleId);

  if (!claim) {
    return false;
  }

  await logRuntime(roleId, `claimed task ${claim.task.id}: ${claim.task.title}`);

  try {
    const [memory, contextFiles] = await Promise.all([
      loadAgentMemory(roleId),
      loadContextFiles(claim.task),
    ]);

    const agent = new Agent({
      name: role.name,
      model: role.model,
      instructions: role.instructions,
      outputType: outputSchema,
    });

    const response = await run(agent, buildPrompt(role, claim.task, memory, contextFiles));
    const parsed = normalizeOutputShape(extractJson(response.finalOutput));

    for (const followUp of parsed.followUps) {
      await enqueueTask({
        ...followUp,
        createdBy: roleId,
        sourceTaskId: claim.task.id,
      });
    }

    await saveAgentMemory(roleId, [
      {
        taskId: claim.task.id,
        recordedAt: new Date().toISOString(),
        note: parsed.summary,
      },
      ...parsed.memoryNotes.map((note) => ({
        taskId: claim.task.id,
        recordedAt: new Date().toISOString(),
        note,
      })),
    ]);

    await completeTask(claim, parsed);
    await logRuntime(roleId, `completed task ${claim.task.id}`);
  } catch (error) {
    const classified = classifyError(error);

    if (classified.status === "blocked") {
      await blockTask(claim, `${classified.message} Raw error: ${classified.raw}`);
      await logRuntime(roleId, `blocked task ${claim.task.id}: ${classified.raw}`);
    } else {
      await failTask(claim, classified.message);
      await logRuntime(roleId, `failed task ${claim.task.id}: ${classified.message}`);
    }
  }

  return true;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const roleId = args.positionals[0];

  if (!roleId) {
    throw new Error("Usage: node scripts/agents/worker.mjs <role-id> [--once] [--check]");
  }

  if (args.check) {
    await runCheck(roleId);
    return;
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is not set. Create a project API key in the OpenAI dashboard and export it before starting workers.",
    );
  }

  if (args.once) {
    await workOne(roleId);
    return;
  }

  for (;;) {
    const didWork = await workOne(roleId);

    if (!didWork) {
      await sleep(args.intervalMs);
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
