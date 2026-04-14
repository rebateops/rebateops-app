import { enqueueTask } from "./store.mjs";

function takeFlag(argv, name) {
  const prefix = `--${name}=`;
  return argv
    .filter((value) => value.startsWith(prefix))
    .map((value) => value.slice(prefix.length))
    .filter(Boolean);
}

function takeSingle(argv, name) {
  return takeFlag(argv, name)[0] ?? "";
}

async function main() {
  const argv = process.argv.slice(2);
  const role = takeSingle(argv, "role");
  const title = takeSingle(argv, "title");
  const goal = takeSingle(argv, "goal");

  if (!role || !title || !goal) {
    throw new Error(
      "Usage: node scripts/agents/enqueue.mjs --role=<role> --title=<title> --goal=<goal> [--context=<text>] [--context-file=<path>] [--success=<criterion>] [--priority=low|medium|high]",
    );
  }

  const task = await enqueueTask({
    role,
    title,
    goal,
    context: takeSingle(argv, "context"),
    contextFiles: takeFlag(argv, "context-file"),
    successCriteria: takeFlag(argv, "success"),
    priority: takeSingle(argv, "priority") || "medium",
    createdBy: takeSingle(argv, "created-by") || "manual",
  });

  console.log(`enqueued ${task.id} for ${task.role}: ${task.title}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
