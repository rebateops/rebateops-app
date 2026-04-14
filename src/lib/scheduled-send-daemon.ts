import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { projectRoot, runtimeRoot } from "@/lib/runtime-paths";

const execFileAsync = promisify(execFile);

export const scheduledSendDaemonLabel = "co.rebateops.outbound-send.scheduler";
const launchAgentsDir = path.join(os.homedir(), "Library", "LaunchAgents");
const daemonPlistPath = path.join(launchAgentsDir, `${scheduledSendDaemonLabel}.plist`);
const daemonLogsDir = path.join(runtimeRoot, "logs");
const daemonStdoutPath = path.join(daemonLogsDir, "scheduled-send-daemon.log");
const daemonStderrPath = path.join(daemonLogsDir, "scheduled-send-daemon.error.log");
const daemonStatusPath = path.join(runtimeRoot, "rebate-store", "scheduled-send-daemon-status.json");

type ScheduledSendDaemonHeartbeat = {
  lastHeartbeatAt?: string;
  lastCheckAt?: string;
  lastExecutionAt?: string;
  lastError?: string | null;
};

function shellEscape(value: string) {
  return value.replaceAll("'", `'\\''`);
}

function xmlEscape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function launchctlDomain() {
  return `gui/${process.getuid?.() ?? 501}`;
}

function buildDaemonCommand() {
  const escapedProjectRoot = shellEscape(projectRoot);
  return [
    "source ~/.zshrc >/dev/null 2>&1 || true",
    "export PATH='/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH'",
    `cd '${escapedProjectRoot}'`,
    "./node_modules/.bin/tsx scripts/outbound/run-due-scheduled-sends.ts",
  ].join("; ");
}

function buildDaemonPlist() {
  const command = buildDaemonCommand();

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    <string>${xmlEscape(scheduledSendDaemonLabel)}</string>
    <key>ProgramArguments</key>
    <array>
      <string>/bin/zsh</string>
      <string>-lc</string>
      <string>${xmlEscape(command)}</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>StartInterval</key>
    <integer>60</integer>
    <key>StandardOutPath</key>
    <string>${xmlEscape(daemonStdoutPath)}</string>
    <key>StandardErrorPath</key>
    <string>${xmlEscape(daemonStderrPath)}</string>
    <key>WorkingDirectory</key>
    <string>${xmlEscape(projectRoot)}</string>
  </dict>
</plist>
`;
}

async function runLaunchctl(args: string[], ignoreFailure = false) {
  try {
    await execFileAsync("launchctl", args);
    return true;
  } catch (error) {
    if (ignoreFailure) {
      return false;
    }
    throw error;
  }
}

export async function getScheduledSendDaemonStatus() {
  const [plistExists, heartbeat] = await Promise.all([
    fs
      .access(daemonPlistPath)
      .then(() => true)
      .catch(() => false),
    fs
      .readFile(daemonStatusPath, "utf8")
      .then((contents) => JSON.parse(contents) as ScheduledSendDaemonHeartbeat)
      .catch(() => null),
  ]);
  const loaded = await runLaunchctl(["print", `${launchctlDomain()}/${scheduledSendDaemonLabel}`], true);

  return {
    label: scheduledSendDaemonLabel,
    plistPath: daemonPlistPath,
    stdoutPath: daemonStdoutPath,
    stderrPath: daemonStderrPath,
    statusPath: daemonStatusPath,
    plistExists,
    loaded,
    lastHeartbeatAt: heartbeat?.lastHeartbeatAt ?? null,
    lastCheckAt: heartbeat?.lastCheckAt ?? null,
    lastExecutionAt: heartbeat?.lastExecutionAt ?? null,
    lastError: heartbeat?.lastError ?? null,
  };
}

export async function ensureScheduledSendDaemonInstalled() {
  await fs.mkdir(launchAgentsDir, { recursive: true });
  await fs.mkdir(daemonLogsDir, { recursive: true });
  await fs.writeFile(daemonPlistPath, buildDaemonPlist(), "utf8");

  const domain = launchctlDomain();
  await runLaunchctl(["bootout", domain, daemonPlistPath], true);
  await runLaunchctl(["bootout", `${domain}/${scheduledSendDaemonLabel}`], true);
  await runLaunchctl(["bootstrap", domain, daemonPlistPath]);
  await runLaunchctl(["enable", `${domain}/${scheduledSendDaemonLabel}`], true);
  await runLaunchctl(["kickstart", "-k", `${domain}/${scheduledSendDaemonLabel}`], true);

  return getScheduledSendDaemonStatus();
}

export async function removeScheduledSendDaemon() {
  const domain = launchctlDomain();
  await runLaunchctl(["bootout", domain, daemonPlistPath], true);
  await runLaunchctl(["bootout", `${domain}/${scheduledSendDaemonLabel}`], true);
  await fs.rm(daemonPlistPath, { force: true });
  return getScheduledSendDaemonStatus();
}
