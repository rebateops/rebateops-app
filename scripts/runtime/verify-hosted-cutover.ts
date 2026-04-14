import { getRuntimeStoreSummary } from "../../src/lib/runtime-transfer";

function parseNamedArg(name: string) {
  const direct = process.argv.find((value) => value.startsWith(`--${name}=`));
  return direct ? direct.slice(name.length + 3) : null;
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

function buildBasicAuthHeader() {
  const username = process.env.REBATEOPS_OPERATOR_USER?.trim();
  const password = process.env.REBATEOPS_OPERATOR_PASSWORD?.trim();

  if (!username || !password) {
    return null;
  }

  return `Basic ${Buffer.from(`${username}:${password}`, "utf8").toString("base64")}`;
}

async function fetchJson(baseUrl: string, pathname: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  const basicAuth = buildBasicAuthHeader();

  if (basicAuth && !headers.has("authorization")) {
    headers.set("authorization", basicAuth);
  }

  const response = await fetch(`${baseUrl}${pathname}`, {
    ...init,
    headers,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(`${pathname} failed with ${response.status}: ${JSON.stringify(payload)}`);
  }

  return payload;
}

const baseUrlArg = parseNamedArg("baseUrl");
const baseUrl = normalizeBaseUrl(
  baseUrlArg || process.env.REBATEOPS_BASE_URL || process.env.APP_URL || "",
);
const shouldRunCycle =
  process.argv.includes("--run-cycle") || process.env.REBATEOPS_VERIFY_RUN_CYCLE === "1";
const allowLocalRunner = process.argv.includes("--allow-local-runner");

if (!baseUrl) {
  throw new Error("Provide --baseUrl=<hosted-app-url> or set REBATEOPS_BASE_URL.");
}

async function main() {
  const localSummary = await getRuntimeStoreSummary();
  const health = await fetchJson(baseUrl, "/api/health");

  let runCycleResult: unknown = null;
  if (shouldRunCycle) {
    const token = process.env.REBATEOPS_AUTOMATION_TOKEN?.trim();

    if (!token) {
      throw new Error("Set REBATEOPS_AUTOMATION_TOKEN before using --run-cycle.");
    }

    runCycleResult = await fetchJson(baseUrl, "/api/automation/run-cycle", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
    });
  }

  const [targetsPayload, schedulePayload, launchPayload, watchdogPayload] = await Promise.all([
    fetchJson(baseUrl, "/api/targets"),
    fetchJson(baseUrl, "/api/outbound/schedule"),
    fetchJson(baseUrl, "/api/outreach-launch"),
    fetchJson(baseUrl, "/api/automation/run-watchdog", { method: "POST" }),
  ]);

  const hostedTargetCount = Array.isArray(targetsPayload.targets) ? targetsPayload.targets.length : 0;
  const hostedBatchCount = Array.isArray(schedulePayload.batches) ? schedulePayload.batches.length : 0;
  const runnerMode = schedulePayload.systemStatus?.runnerMode ?? null;
  const runnerLoaded = Boolean(schedulePayload.systemStatus?.runnerLoaded);
  const preSendReady = Boolean(launchPayload.preSendReady);
  const missingFirstWaveDraftCount = Number(
    launchPayload.systemChecks?.missingFirstWaveDraftCount ?? Number.NaN,
  );

  const failures: string[] = [];

  if (!health.ok || !health.runtimeReady) {
    failures.push("Hosted health check did not report runtimeReady=true.");
  }

  if (!runnerLoaded) {
    failures.push("Hosted scheduler status did not report runnerLoaded=true.");
  }

  if (!allowLocalRunner && runnerMode !== "cloud") {
    failures.push(`Expected runnerMode=cloud, received ${JSON.stringify(runnerMode)}.`);
  }

  if (hostedTargetCount !== localSummary.targetCount) {
    failures.push(
      `Hosted target count ${hostedTargetCount} does not match local runtime count ${localSummary.targetCount}.`,
    );
  }

  if (hostedBatchCount !== localSummary.scheduledBatchCount) {
    failures.push(
      `Hosted scheduled batch count ${hostedBatchCount} does not match local runtime count ${localSummary.scheduledBatchCount}.`,
    );
  }

  if (!preSendReady) {
    failures.push("Hosted outreach launch state is not preSendReady.");
  }

  if (missingFirstWaveDraftCount !== 0) {
    failures.push(
      `Hosted outreach launch still reports ${missingFirstWaveDraftCount} missing first-wave drafts.`,
    );
  }

  if (!watchdogPayload.ok || watchdogPayload.status?.healthy === false) {
    failures.push("Hosted watchdog did not report a healthy status.");
  }

  const result = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    baseUrl,
    localSummary,
    hosted: {
      health,
      targetCount: hostedTargetCount,
      scheduledBatchCount: hostedBatchCount,
      runnerMode,
      runnerLoaded,
      preSendReady,
      missingFirstWaveDraftCount,
      watchdog: watchdogPayload,
    },
    runCycleResult,
    failures,
  };

  if (failures.length > 0) {
    console.error(JSON.stringify(result, null, 2));
    process.exit(1);
  }

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
