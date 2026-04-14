import { moveAllTasks } from "./store.mjs";

function parseArgs(argv) {
  const [source = "blocked"] = argv;
  return { source };
}

async function main() {
  const { source } = parseArgs(process.argv.slice(2));

  if (!["blocked", "failed"].includes(source)) {
    throw new Error('Usage: node scripts/agents/requeue.mjs [blocked|failed]');
  }

  const count = await moveAllTasks(source, "pending");
  console.log(`moved ${count} task(s) from ${source} to pending`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
