import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import {
  buildGmailConnectionStatus,
  getGmailConnection,
  hasGmailOAuthCredentials,
} from "@/lib/gmail";
import {
  getAutomationRunnerStatus,
  type AutomationRunnerMode,
} from "@/lib/automation-runner-hosting";
import { readJsonFileWithRetry, writeJsonFileAtomic } from "@/lib/json-file";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getOutboundSettings, listOutboundQueue } from "@/lib/outbound-store";
import { sendOutboundCommunication, type OutboundSendReference } from "@/lib/outbound-send";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";

export type ScheduledOutboundBatchStatus =
  | "scheduled"
  | "running"
  | "completed"
  | "partial"
  | "failed"
  | "cancelled";

export type ScheduledOutboundBatchItem = OutboundSendReference & {
  targetName?: string;
  recipientEndpoint?: string;
  subject?: string;
  body?: string;
  senderName?: string;
  senderEmail?: string;
  replyTo?: string;
  detailHref?: string;
  snapshotHash?: string;
};

export type ScheduledOutboundBatchResult = OutboundSendReference & {
  status: "sent" | "failed";
  sentAt?: string;
  error?: string;
  gmailMessageId?: string;
  gmailThreadId?: string;
};

export type ScheduledOutboundBatch = {
  id: string;
  label: string;
  owner: "manual" | "autopilot";
  automationType?: "followup_autopilot" | "reply_autopilot";
  createdAt: string;
  updatedAt: string;
  scheduledFor: string;
  timeZone: string;
  createdBy: string;
  spacingSeconds: number;
  status: ScheduledOutboundBatchStatus;
  items: ScheduledOutboundBatchItem[];
  results: ScheduledOutboundBatchResult[];
  startedAt: string | null;
  completedAt: string | null;
  lastError: string | null;
};

type ScheduledOutboundDatabase = {
  batches: ScheduledOutboundBatch[];
};

export type ScheduledOutboundSystemStatus = {
  hasGoogleOAuthClientCredentials: boolean;
  liveEmailSendReady: boolean;
  connectedEmail: string | null;
  senderEmail: string | null;
  replyTo: string | null;
  senderName: string | null;
  runnerMode: AutomationRunnerMode;
  runnerLabel: string;
  runnerLoaded: boolean;
  runnerConfigured: boolean;
  runnerLastHeartbeatAt: string | null;
  runnerLastCheckAt: string | null;
  runnerLastExecutionAt: string | null;
  runnerLastError: string | null;
  missingReasons: string[];
};

type CreateScheduledOutboundBatchInput = {
  label?: string;
  scheduledFor: string;
  timeZone: string;
  createdBy: string;
  owner?: ScheduledOutboundBatch["owner"];
  automationType?: ScheduledOutboundBatch["automationType"];
  spacingSeconds?: number;
  items: OutboundSendReference[];
};

const runtimeDir = rebateStoreRuntimeDir;
const dbPath = path.join(runtimeDir, "outbound-schedules.json");
let writeChain = Promise.resolve();

function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function defaultDatabase(): ScheduledOutboundDatabase {
  return { batches: [] };
}

function normalizeBatch(batch: ScheduledOutboundBatch): ScheduledOutboundBatch {
  return {
    ...batch,
    owner: batch.owner ?? "manual",
    automationType: batch.automationType,
    items: batch.items.map((item) => ({
      ...item,
      snapshotHash: item.snapshotHash ?? buildScheduledItemSnapshotHash(item),
    })),
  };
}

async function ensureDatabase() {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(dbPath);
  } catch {
    await writeJsonFileAtomic(dbPath, `${JSON.stringify(defaultDatabase(), null, 2)}\n`);
  }
}

async function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeChain.then(task, task);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function readDatabase() {
  await ensureDatabase();
  const parsed = (await readJsonFileWithRetry<ScheduledOutboundDatabase>(dbPath)) ?? defaultDatabase();
  return {
    batches: parsed.batches.map((batch) => normalizeBatch(batch)),
  };
}

async function writeDatabase(database: ScheduledOutboundDatabase) {
  await ensureDatabase();
  await writeJsonFileAtomic(dbPath, `${JSON.stringify(database, null, 2)}\n`);
}

function normalizeSpacingSeconds(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 12;
  }

  return Math.max(0, Math.min(120, Math.round(value)));
}

function isActiveBatchStatus(status: ScheduledOutboundBatchStatus) {
  return status === "scheduled" || status === "running";
}

function formatDefaultBatchLabel(itemCount: number, scheduledFor: string) {
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(scheduledFor));

  return `${itemCount}-email send at ${formatted}`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildScheduledItemKey(item: OutboundSendReference) {
  return `${item.scope}:${item.communicationId}:${item.jobId ?? ""}:${item.targetId ?? ""}`;
}

function buildScheduledItemSnapshotHash(
  item: Pick<
    ScheduledOutboundBatchItem,
    "recipientEndpoint" | "subject" | "body" | "senderName" | "senderEmail" | "replyTo"
  >,
) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        recipientEndpoint: item.recipientEndpoint ?? "",
        subject: item.subject ?? "",
        body: item.body ?? "",
        senderName: item.senderName ?? "",
        senderEmail: item.senderEmail ?? "",
        replyTo: item.replyTo ?? "",
      }),
    )
    .digest("hex");
}

function buildScheduledItemSnapshot(
  item: OutboundSendReference,
  queue: Awaited<ReturnType<typeof listOutboundQueue>>,
  settings: Awaited<ReturnType<typeof getOutboundSettings>>,
  fallbackConnectedEmail: string | null,
  activeKeys?: Set<string>,
) {
  const queueItem = queue.find((entry) => {
    if (entry.scope !== item.scope || entry.communicationId !== item.communicationId) {
      return false;
    }

    if (item.scope === "job") {
      return entry.jobId === item.jobId;
    }

    return entry.targetId === item.targetId;
  });

  if (!queueItem) {
    throw new Error("One or more selected outbound emails are no longer open in the queue.");
  }

  if (queueItem.channel !== "email") {
    throw new Error("Only email rows can be scheduled for autonomous send.");
  }

  if (!queueItem.recipientEndpoint?.trim()) {
    throw new Error(
      `The selected email for ${queueItem.targetName ?? queueItem.customer} is missing a recipient address.`,
    );
  }

  if (queueItem.sendState !== "ready") {
    throw new Error(
      `The email for ${queueItem.targetName ?? queueItem.customer} is currently ${queueItem.sendState}, so it needs to be marked ready before it can be scheduled.`,
    );
  }

  const activeKey = buildScheduledItemKey(item);

  if (activeKeys?.has(activeKey)) {
    throw new Error(
      `The email for ${queueItem.targetName ?? queueItem.customer} is already part of an active scheduled batch.`,
    );
  }

  const snapshot = {
    ...item,
    targetName: queueItem.targetName,
    recipientEndpoint: queueItem.recipientEndpoint,
    subject: queueItem.copySubject,
    body: queueItem.copyBody,
    senderName: settings.senderName || "RebateOps",
    senderEmail: settings.senderEmail || fallbackConnectedEmail || "",
    replyTo: settings.replyTo || fallbackConnectedEmail || "",
    detailHref: queueItem.detailHref,
  } satisfies ScheduledOutboundBatchItem;

  return {
    ...snapshot,
    snapshotHash: buildScheduledItemSnapshotHash(snapshot),
  } satisfies ScheduledOutboundBatchItem;
}

export async function getScheduledOutboundSystemStatus(): Promise<ScheduledOutboundSystemStatus> {
  const [settings, connection, runnerStatus] = await Promise.all([
    getOutboundSettings(),
    getGmailConnection(),
    getAutomationRunnerStatus(),
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  const readiness = getLiveOutboundReadiness(settings, gmailStatus);
  const missingReasons: string[] = [];

  if (!hasGmailOAuthCredentials()) {
    missingReasons.push(
      "Google OAuth client credentials are not configured in the app environment.",
    );
  }

  if (!readiness.liveEmailSendReady) {
    missingReasons.push(
      "Live Gmail send is not ready. The connected inbox, sender email, and reply-to must line up.",
    );
  }

  if (!runnerStatus.loaded) {
    missingReasons.push(
      runnerStatus.mode === "cloud"
        ? "The hosted automation runner has not checked in yet. Deploy the Cloudflare cron worker and verify the first heartbeat."
        : "The scheduled-send background runner is not loaded on this Mac yet.",
    );
  }

  return {
    hasGoogleOAuthClientCredentials: hasGmailOAuthCredentials(),
    liveEmailSendReady: readiness.liveEmailSendReady,
    connectedEmail: readiness.connectedEmail,
    senderEmail: readiness.configuredSenderEmail,
    replyTo: readiness.configuredReplyTo,
    senderName: settings.senderName || null,
    runnerMode: runnerStatus.mode,
    runnerLabel: runnerStatus.label,
    runnerLoaded: runnerStatus.loaded,
    runnerConfigured: runnerStatus.configured,
    runnerLastHeartbeatAt: runnerStatus.lastHeartbeatAt,
    runnerLastCheckAt: runnerStatus.lastCheckAt,
    runnerLastExecutionAt: runnerStatus.lastExecutionAt,
    runnerLastError: runnerStatus.lastError,
    missingReasons,
  };
}

export async function listScheduledOutboundBatches() {
  const database = await readDatabase();
  return [...database.batches].sort(
    (left, right) =>
      new Date(left.scheduledFor).getTime() - new Date(right.scheduledFor).getTime(),
  );
}

export async function createScheduledOutboundBatch(input: CreateScheduledOutboundBatchInput) {
  return withWriteLock(async () => {
    const [systemStatus, settings] = await Promise.all([
      getScheduledOutboundSystemStatus(),
      getOutboundSettings(),
    ]);

    if (!systemStatus.hasGoogleOAuthClientCredentials) {
      throw new Error(
        "Google OAuth client credentials are not configured in the app environment, so autonomous scheduled sends are disabled until that is fixed.",
      );
    }

    if (!systemStatus.liveEmailSendReady) {
      throw new Error(systemStatus.missingReasons[0] || "Live Gmail send is not ready yet.");
    }

    const scheduledForDate = new Date(input.scheduledFor);

    if (Number.isNaN(scheduledForDate.getTime())) {
      throw new Error("Choose a valid send time.");
    }

    if (scheduledForDate.getTime() <= Date.now() + 30_000) {
      throw new Error("Scheduled sends must be at least 30 seconds in the future.");
    }

    if (!input.items.length) {
      throw new Error("Select at least one outbound email to schedule.");
    }

    const queue = await listOutboundQueue("all_open");
    const launchState = input.items.some((item) => item.scope === "target")
      ? await getOutreachLaunchState()
      : null;

    if (launchState && !launchState.preSendReady) {
      throw new Error(
        "Launch gates are not fully cleared, so first-wave target emails cannot be scheduled yet.",
      );
    }

    const database = await readDatabase();
    const activeKeys = new Set(
      database.batches
        .filter((batch) => isActiveBatchStatus(batch.status))
        .flatMap((batch) =>
          batch.items.map((item) =>
            `${item.scope}:${item.communicationId}:${item.jobId ?? ""}:${item.targetId ?? ""}`,
          ),
        ),
    );

    const scheduledItems = input.items.map((item) =>
      buildScheduledItemSnapshot(item, queue, settings, systemStatus.connectedEmail, activeKeys),
    );

    const now = new Date().toISOString();
    const batch: ScheduledOutboundBatch = {
      id: createId("sendbatch"),
      label:
        input.label?.trim() ||
        formatDefaultBatchLabel(scheduledItems.length, scheduledForDate.toISOString()),
      owner: input.owner ?? "manual",
      automationType: input.automationType,
      createdAt: now,
      updatedAt: now,
      scheduledFor: scheduledForDate.toISOString(),
      timeZone: input.timeZone.trim() || "America/Chicago",
      createdBy: input.createdBy.trim(),
      spacingSeconds: normalizeSpacingSeconds(input.spacingSeconds),
      status: "scheduled",
      items: scheduledItems,
      results: [],
      startedAt: null,
      completedAt: null,
      lastError: null,
    };

    database.batches.push(batch);
    await writeDatabase(database);
    return batch;
  });
}

export async function cancelScheduledOutboundBatch(batchId: string) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const batchIndex = database.batches.findIndex((batch) => batch.id === batchId);

    if (batchIndex === -1) {
      throw new Error("Scheduled send batch not found.");
    }

    const current = database.batches[batchIndex];

    if (current.status === "completed") {
      throw new Error("Completed scheduled sends cannot be cancelled.");
    }

    if (current.status === "cancelled") {
      return current;
    }

    const next: ScheduledOutboundBatch = {
      ...current,
      status: "cancelled",
      updatedAt: new Date().toISOString(),
      completedAt: current.completedAt ?? new Date().toISOString(),
    };

    database.batches[batchIndex] = next;
    await writeDatabase(database);
    return next;
  });
}

export async function rescheduleScheduledOutboundBatch(input: {
  batchId: string;
  label?: string;
  scheduledFor: string;
  spacingSeconds?: number;
}) {
  return withWriteLock(async () => {
    const [systemStatus, settings, queue] = await Promise.all([
      getScheduledOutboundSystemStatus(),
      getOutboundSettings(),
      listOutboundQueue("all_open"),
    ]);
    const database = await readDatabase();
    const batchIndex = database.batches.findIndex((batch) => batch.id === input.batchId);

    if (batchIndex === -1) {
      throw new Error("Scheduled send batch not found.");
    }

    const current = database.batches[batchIndex];

    if (current.status !== "scheduled" && current.status !== "failed") {
      throw new Error("Only scheduled or failed batches can be edited.");
    }

    const scheduledForDate = new Date(input.scheduledFor);

    if (Number.isNaN(scheduledForDate.getTime())) {
      throw new Error("Choose a valid send time.");
    }

    if (scheduledForDate.getTime() <= Date.now() + 30_000) {
      throw new Error("Scheduled sends must be at least 30 seconds in the future.");
    }

    const activeKeys = new Set(
      database.batches
        .filter((batch) => batch.id !== input.batchId && isActiveBatchStatus(batch.status))
        .flatMap((batch) => batch.items.map((item) => buildScheduledItemKey(item))),
    );

    const refreshedItems = current.items.map((item) =>
      buildScheduledItemSnapshot(item, queue, settings, systemStatus.connectedEmail, activeKeys),
    );

    const next: ScheduledOutboundBatch = {
      ...current,
      label: input.label?.trim() || current.label,
      scheduledFor: scheduledForDate.toISOString(),
      spacingSeconds: normalizeSpacingSeconds(input.spacingSeconds ?? current.spacingSeconds),
      items: refreshedItems,
      updatedAt: new Date().toISOString(),
      status: "scheduled",
      lastError: null,
      completedAt: null,
      startedAt: null,
      results: [],
    };

    database.batches[batchIndex] = next;
    await writeDatabase(database);
    return next;
  });
}

async function updateBatchProgress(
  batchId: string,
  updates: Partial<ScheduledOutboundBatch>,
) {
  return withWriteLock(async () => {
    const database = await readDatabase();
    const batchIndex = database.batches.findIndex((batch) => batch.id === batchId);

    if (batchIndex === -1) {
      throw new Error("Scheduled send batch not found.");
    }

    const next: ScheduledOutboundBatch = {
      ...database.batches[batchIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    database.batches[batchIndex] = next;
    await writeDatabase(database);
    return next;
  });
}

export async function runScheduledOutboundBatch(batchId: string) {
  const initialBatches = await listScheduledOutboundBatches();
  const batch = initialBatches.find((entry) => entry.id === batchId);

  if (!batch) {
    throw new Error("Scheduled send batch not found.");
  }

  if (batch.status === "cancelled") {
    throw new Error("Cancelled send batches cannot be run.");
  }

  if (batch.status === "completed") {
    return batch;
  }

  const systemStatus = await getScheduledOutboundSystemStatus();

  if (!systemStatus.hasGoogleOAuthClientCredentials || !systemStatus.liveEmailSendReady) {
    return updateBatchProgress(batch.id, {
      status: "failed",
      completedAt: new Date().toISOString(),
      lastError:
        systemStatus.missingReasons[0] ||
        "Scheduled send prerequisites are no longer satisfied.",
    });
  }

  if (batch.items.some((item) => item.scope === "target")) {
    const launchState = await getOutreachLaunchState();

    if (!launchState.preSendReady) {
      return updateBatchProgress(batch.id, {
        status: "failed",
        completedAt: new Date().toISOString(),
        lastError:
          "Launch gates are no longer fully cleared, so the scheduled first-wave batch was held.",
      });
    }
  }

  await updateBatchProgress(batch.id, {
    status: "running",
    startedAt: batch.startedAt ?? new Date().toISOString(),
    lastError: null,
  });

  const results = [...batch.results];
  let sentCount = 0;
  let failedCount = 0;

  for (let index = 0; index < batch.items.length; index += 1) {
    const item = batch.items[index];

    try {
      const queue = await listOutboundQueue("all_open");
      const settings = await getOutboundSettings();
      const currentSnapshot = buildScheduledItemSnapshot(
        item,
        queue,
        settings,
        systemStatus.connectedEmail,
      );
      const expectedSnapshotHash = item.snapshotHash ?? buildScheduledItemSnapshotHash(item);

      if (currentSnapshot.snapshotHash !== expectedSnapshotHash) {
        throw new Error(
          "The scheduled email drifted from the current queue or sender settings, so RebateOps held it for manual review instead of sending stale copy.",
        );
      }

      const result = await sendOutboundCommunication(item, {
        snapshot: {
          recipientEndpoint: item.recipientEndpoint ?? "",
          subject: item.subject ?? "",
          body: item.body ?? "",
          senderName: item.senderName ?? systemStatus.senderName ?? "RebateOps",
          senderEmail: item.senderEmail ?? systemStatus.senderEmail ?? systemStatus.connectedEmail ?? "",
          replyTo: item.replyTo ?? systemStatus.replyTo ?? systemStatus.connectedEmail ?? "",
        },
      });
      results.push({
        ...item,
        status: "sent",
        sentAt: new Date().toISOString(),
        gmailMessageId: result.gmailResponse.id,
        gmailThreadId: result.gmailResponse.threadId,
        error: result.reconciliationError,
      } satisfies ScheduledOutboundBatchResult);
      sentCount += 1;
    } catch (error) {
      results.push({
        ...item,
        status: "failed",
        error: error instanceof Error ? error.message : "Failed to send with Gmail.",
      });
      failedCount += 1;
    }

    await updateBatchProgress(batch.id, {
      results,
      lastError:
        failedCount > 0
          ? results.filter((entry) => entry.status === "failed").at(-1)?.error ?? null
          : null,
    });

    if (index < batch.items.length - 1 && batch.spacingSeconds > 0) {
      await sleep(batch.spacingSeconds * 1000);
    }
  }

  return updateBatchProgress(batch.id, {
    results,
    status:
      failedCount === 0
        ? "completed"
        : sentCount > 0
          ? "partial"
          : "failed",
    completedAt: new Date().toISOString(),
    lastError:
      failedCount > 0
        ? results.filter((entry) => entry.status === "failed").at(-1)?.error ?? null
        : null,
  });
}

export async function runDueScheduledOutboundBatches() {
  const batches = await listScheduledOutboundBatches();
  const due = batches.filter(
    (batch) =>
      batch.status === "scheduled" && new Date(batch.scheduledFor).getTime() <= Date.now(),
  );

  const processed = [];

  for (const batch of due) {
    processed.push(await runScheduledOutboundBatch(batch.id));
  }

  return processed;
}
