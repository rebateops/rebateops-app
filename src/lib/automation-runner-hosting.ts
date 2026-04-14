import fs from "node:fs/promises";
import path from "node:path";

import { getScheduledSendDaemonStatus } from "@/lib/scheduled-send-daemon";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";

export type AutomationRunnerMode = "local" | "cloud";
export type AutomationRunnerProvider = "launchd" | "cloudflare_cron";

export type AutomationRunnerHeartbeat = {
  mode: AutomationRunnerMode;
  provider: AutomationRunnerProvider;
  label: string;
  lastHeartbeatAt?: string;
  lastCheckAt?: string;
  lastExecutionAt?: string;
  lastError?: string | null;
};

export type AutomationRunnerStatus = {
  mode: AutomationRunnerMode;
  provider: AutomationRunnerProvider;
  label: string;
  configured: boolean;
  loaded: boolean;
  lastHeartbeatAt: string | null;
  lastCheckAt: string | null;
  lastExecutionAt: string | null;
  lastError: string | null;
  localDaemonLoaded?: boolean;
  localDaemonPlistExists?: boolean;
};

const automationRunnerStatusPath = path.join(
  rebateStoreRuntimeDir,
  "automation-runner-status.json",
);

function normalizeMode(value?: string | null): AutomationRunnerMode {
  return value?.trim().toLowerCase() === "cloud" ? "cloud" : "local";
}

function defaultProviderForMode(mode: AutomationRunnerMode): AutomationRunnerProvider {
  return mode === "cloud" ? "cloudflare_cron" : "launchd";
}

function defaultLabelForMode(mode: AutomationRunnerMode) {
  return mode === "cloud" ? "Cloudflare cron runner" : "Local launchd runner";
}

export function getConfiguredAutomationRunnerMode(): AutomationRunnerMode {
  return normalizeMode(process.env.REBATEOPS_AUTOMATION_RUNNER_MODE);
}

export async function readAutomationRunnerHeartbeat() {
  return fs
    .readFile(automationRunnerStatusPath, "utf8")
    .then((contents) => JSON.parse(contents) as AutomationRunnerHeartbeat)
    .catch(() => null);
}

export async function writeAutomationRunnerHeartbeat(
  updates: Partial<AutomationRunnerHeartbeat>,
) {
  await fs.mkdir(rebateStoreRuntimeDir, { recursive: true });
  const mode = getConfiguredAutomationRunnerMode();
  const current = (await readAutomationRunnerHeartbeat()) ?? {
    mode,
    provider: defaultProviderForMode(mode),
    label: defaultLabelForMode(mode),
  };
  const next: AutomationRunnerHeartbeat = {
    ...current,
    mode,
    provider: updates.provider ?? current.provider ?? defaultProviderForMode(mode),
    label: updates.label ?? current.label ?? defaultLabelForMode(mode),
    ...updates,
  };
  await fs.writeFile(
    automationRunnerStatusPath,
    `${JSON.stringify(next, null, 2)}\n`,
    "utf8",
  );
  return next;
}

export async function getAutomationRunnerStatus(): Promise<AutomationRunnerStatus> {
  const mode = getConfiguredAutomationRunnerMode();
  const heartbeat = await readAutomationRunnerHeartbeat();

  if (mode === "cloud") {
    return {
      mode,
      provider: heartbeat?.provider ?? "cloudflare_cron",
      label: heartbeat?.label ?? defaultLabelForMode(mode),
      configured: true,
      loaded: Boolean(heartbeat?.lastHeartbeatAt),
      lastHeartbeatAt: heartbeat?.lastHeartbeatAt ?? null,
      lastCheckAt: heartbeat?.lastCheckAt ?? null,
      lastExecutionAt: heartbeat?.lastExecutionAt ?? null,
      lastError: heartbeat?.lastError ?? null,
    };
  }

  const daemonStatus = await getScheduledSendDaemonStatus();
  return {
    mode,
    provider: "launchd",
    label: "Local launchd runner",
    configured: daemonStatus.plistExists,
    loaded: daemonStatus.loaded,
    lastHeartbeatAt: heartbeat?.lastHeartbeatAt ?? daemonStatus.lastHeartbeatAt,
    lastCheckAt: heartbeat?.lastCheckAt ?? daemonStatus.lastCheckAt,
    lastExecutionAt: heartbeat?.lastExecutionAt ?? daemonStatus.lastExecutionAt,
    lastError: heartbeat?.lastError ?? daemonStatus.lastError,
    localDaemonLoaded: daemonStatus.loaded,
    localDaemonPlistExists: daemonStatus.plistExists,
  };
}
