const port = process.env.PORT || "3000";
const host = process.env.REBATEOPS_SCHEDULER_HOST || "127.0.0.1";
const pollMs = Math.max(
  5_000,
  Number.parseInt(process.env.REBATEOPS_SCHEDULER_POLL_MS || "5000", 10) || 5_000,
);
const baseUrl = `http://${host}:${port}`;

let stopping = false;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runDueBatches() {
  const response = await fetch(`${baseUrl}/api/outbound/schedule`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      action: "run_due",
    }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `Scheduled outbound tick failed (${response.status}).`);
  }
}

async function tickLoop() {
  while (!stopping) {
    try {
      await runDueBatches();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown scheduled outbound error.";
      console.error(`[rebateops-scheduler] ${message}`);
    }

    if (!stopping) {
      await delay(pollMs);
    }
  }
}

process.on("SIGINT", () => {
  stopping = true;
});

process.on("SIGTERM", () => {
  stopping = true;
});

await tickLoop();
