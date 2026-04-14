import { getStatusSnapshot } from "./store.mjs";

function formatTasks(tasks) {
  if (tasks.length === 0) {
    return "  (none)";
  }

  return tasks
    .slice(0, 5)
    .map((task) => `  - [${task.role}] ${task.title} (${task.priority})`)
    .join("\n");
}

async function main() {
  const snapshot = await getStatusSnapshot();
  const { pending, active, blocked, completed, failed } = snapshot;

  console.log(`pending: ${pending.length}`);
  console.log(formatTasks(pending));
  console.log(`active: ${active.length}`);
  console.log(formatTasks(active));
  console.log(`blocked: ${blocked.length}`);
  console.log(formatTasks(blocked));
  console.log(`completed: ${completed.length}`);
  console.log(formatTasks(completed));
  console.log(`failed: ${failed.length}`);
  console.log(formatTasks(failed));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
