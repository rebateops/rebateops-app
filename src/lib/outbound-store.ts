import fs from "node:fs/promises";
import path from "node:path";

import { readJsonFileWithRetry } from "./json-file";
import { rebateStoreRuntimeDir } from "./runtime-paths";
import type {
  CommunicationChannel,
  CommunicationLogEntry,
  CommunicationSendState,
  EvaluatedJobRecord,
} from "./rebate-records";
import { listEvaluatedJobs } from "./rebate-store";
import { getDisplayInternalOwner } from "./target-ownership";
import { listTargets } from "./target-store";
import { buildRouteWarning } from "./contact-quality";
import type { ContactRouteQuality } from "./contact-quality";

export type OutboundSettings = {
  senderName: string;
  senderEmail: string;
  replyTo: string;
  sendingDomain: string;
  smsSignature: string;
  footerNote: string;
  manualSendInstructions: string;
  lastUpdatedAt: string;
};

export type OutboundQueueFilter =
  | "all_open"
  | "ready"
  | "draft"
  | "failed"
  | "manual";

export type OutboundQueueItem = {
  scope: "job" | "target";
  jobId?: string;
  targetId?: string;
  targetName?: string;
  communicationId: string;
  templateId?: string;
  customer: string;
  contractor: string;
  packetTarget: string;
  jobStatus?: EvaluatedJobRecord["status"];
  assignee: string;
  nextTouchAt: string;
  slaState: EvaluatedJobRecord["slaState"];
  channel: CommunicationChannel;
  contact: string;
  recipientEndpoint?: string;
  routeQuality?: ContactRouteQuality | null;
  routeRecommendation?: string | null;
  routeWarning?: string;
  launchHref?: string;
  launchLabel?: string;
  summary: string;
  subject: string;
  body: string;
  sendState: CommunicationSendState;
  errorMessage?: string;
  actor: string;
  createdAt: string;
  requiresApproval?: boolean;
  approvalState?: CommunicationLogEntry["approvalState"];
  copySubject: string;
  copyBody: string;
  detailHref: string;
  detailLabel: string;
  contextLabel: string;
};

type StoredOutboundSettings = Partial<Omit<OutboundSettings, "lastUpdatedAt">> & {
  lastUpdatedAt?: string;
};

const runtimeDir = rebateStoreRuntimeDir;
const settingsPath = path.join(runtimeDir, "outbound-settings.json");

function defaultSettings(): OutboundSettings {
  return {
    senderName: "RebateOps",
    senderEmail: "",
    replyTo: "",
    sendingDomain: "",
    smsSignature: "RebateOps",
    footerNote: "Do not promise approval or rebate timing until the program confirms receipt.",
    manualSendInstructions:
      "Use the approved inbox or SMS line, paste the draft exactly once, then mark the result here.",
    lastUpdatedAt: new Date(0).toISOString(),
  };
}

async function ensureSettingsFile() {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(settingsPath);
  } catch {
    const seed = defaultSettings();
    await fs.writeFile(settingsPath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
  }
}

function normalizeSettings(input: StoredOutboundSettings | null | undefined): OutboundSettings {
  const defaults = defaultSettings();
  return {
    senderName: input?.senderName?.trim() || defaults.senderName,
    senderEmail: input?.senderEmail?.trim() || "",
    replyTo: input?.replyTo?.trim() || "",
    sendingDomain: input?.sendingDomain?.trim() || "",
    smsSignature: input?.smsSignature?.trim() || defaults.smsSignature,
    footerNote: input?.footerNote?.trim() || defaults.footerNote,
    manualSendInstructions:
      input?.manualSendInstructions?.trim() || defaults.manualSendInstructions,
    lastUpdatedAt: input?.lastUpdatedAt || defaults.lastUpdatedAt,
  };
}

export async function getOutboundSettings() {
  await ensureSettingsFile();
  const parsed = await readJsonFileWithRetry<StoredOutboundSettings>(settingsPath);
  return normalizeSettings(parsed);
}

export async function updateOutboundSettings(
  updates: Partial<Omit<OutboundSettings, "lastUpdatedAt">>,
) {
  const current = await getOutboundSettings();
  const next = normalizeSettings({
    ...current,
    ...updates,
    lastUpdatedAt: new Date().toISOString(),
  });

  await fs.writeFile(settingsPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return next;
}

function buildCopyBody(
  entry: CommunicationLogEntry,
  settings: OutboundSettings,
) {
  const trimmedBody = (entry.body ?? "").trim();

  if (entry.channel === "sms") {
    const signature = settings.smsSignature.trim();
    const footer = signature ? `\n\n- ${signature}` : "";
    return `${trimmedBody}${footer}`.trim();
  }

  return trimmedBody;
}

function buildLaunchAction(
  entry: CommunicationLogEntry,
) {
  const endpoint = entry.recipientEndpoint?.trim();

  if (!endpoint) {
    return {};
  }

  if (entry.channel === "email") {
    const params = new URLSearchParams();

    if (entry.subject?.trim()) {
      params.set("subject", entry.subject.trim());
    }

    if (entry.body?.trim()) {
      params.set("body", entry.body.trim());
    }

    return {
      launchHref: `mailto:${encodeURIComponent(endpoint)}?${params.toString()}`,
      launchLabel: "Launch email",
    };
  }

  if (entry.channel === "sms") {
    const separator = endpoint.includes("?") ? "&" : "?";
    const body = encodeURIComponent(entry.body?.trim() ?? "");

    return {
      launchHref: `sms:${endpoint}${body ? `${separator}body=${body}` : ""}`,
      launchLabel: "Launch SMS",
    };
  }

  return {
    launchHref: `tel:${endpoint}`,
    launchLabel: "Launch call",
  };
}

function isOpenSendState(state: CommunicationSendState) {
  return state !== "sent";
}

function normalizeSendState(
  state: CommunicationLogEntry["sendState"],
): CommunicationSendState {
  return state ?? "manual";
}

export async function listOutboundQueue(
  filter: OutboundQueueFilter = "all_open",
  targetId?: string,
) {
  const [settings, jobs, targets] = await Promise.all([
    getOutboundSettings(),
    listEvaluatedJobs(),
    listTargets(),
  ]);
  const targetsById = new Map(targets.map((target) => [target.id, target]));

  const jobRows = jobs
    .filter((job) => !targetId || job.targetId === targetId)
    .flatMap((job) =>
    job.communications
      .filter((entry) => entry.direction === "outbound")
      .map((entry) => {
        const sendState = normalizeSendState(entry.sendState);
        const target = job.targetId ? targetsById.get(job.targetId) : undefined;
        const routeState = target
          ? buildRouteWarning(target.contacts, entry.recipientEndpoint)
          : { routeQuality: null, routeRecommendation: null, routeWarning: undefined };

        return {
          scope: "job",
          jobId: job.id,
          targetId: job.targetId,
          targetName: job.targetName,
          communicationId: entry.id,
          templateId: entry.templateId,
          customer: job.customer,
          contractor: job.contractor,
          packetTarget: job.packetTarget,
          jobStatus: job.status,
          assignee: job.ownership.assignedTo,
          nextTouchAt: job.ownership.nextTouchAt,
          slaState: job.slaState,
          channel: entry.channel,
          contact: entry.contact,
          recipientEndpoint: entry.recipientEndpoint,
          routeQuality: routeState.routeQuality,
          routeRecommendation: routeState.routeRecommendation,
          routeWarning: routeState.routeWarning,
          summary: entry.summary,
          subject: entry.subject ?? "",
          body: entry.body ?? "",
          sendState,
          errorMessage: entry.errorMessage,
          actor: entry.actor,
          createdAt: entry.at,
          requiresApproval: entry.requiresApproval,
          approvalState: entry.approvalState,
          copySubject: entry.subject ?? "",
          copyBody: buildCopyBody(entry, settings),
          detailHref: `/ops/jobs/${job.id}`,
          detailLabel: "Open job",
          contextLabel: "Job context",
          ...buildLaunchAction(entry),
        } satisfies OutboundQueueItem;
      }),
  );

  const targetRows = targets
    .filter((target) => !targetId || target.id === targetId)
    .flatMap((target) =>
      (target.communications ?? [])
        .filter((entry) => entry.direction === "outbound")
        .map((entry) => {
          const sendState = normalizeSendState(entry.sendState);
          const routeState = buildRouteWarning(target.contacts, entry.recipientEndpoint);

          return {
            scope: "target",
            jobId: undefined,
            targetId: target.id,
            targetName: target.name,
            communicationId: entry.id,
            templateId: entry.templateId,
            customer: target.name,
            contractor: target.name,
            packetTarget: target.defaultPacketTarget ?? "Pre-pilot outreach",
            assignee: getDisplayInternalOwner(target.internalOwner),
            nextTouchAt: target.updatedAt,
            slaState: "on_track" as const,
            channel: entry.channel,
            contact: entry.contact,
            recipientEndpoint: entry.recipientEndpoint,
            routeQuality: routeState.routeQuality,
            routeRecommendation: routeState.routeRecommendation,
            routeWarning: routeState.routeWarning,
            summary: entry.summary,
            subject: entry.subject ?? "",
            body: entry.body ?? "",
            sendState,
            errorMessage: entry.errorMessage,
            actor: entry.actor,
            createdAt: entry.at,
            requiresApproval: entry.requiresApproval,
            approvalState: entry.approvalState,
            copySubject: entry.subject ?? "",
            copyBody: buildCopyBody(entry, settings),
            detailHref: `/ops/targets/${target.id}`,
            detailLabel: "Open target",
            contextLabel: "Target context",
            ...buildLaunchAction(entry),
          } satisfies OutboundQueueItem;
        }),
    );

  const rows = [...jobRows, ...targetRows];

  return rows
    .filter((row) => {
      if (filter === "ready") {
        return row.sendState === "ready";
      }

      if (filter === "draft") {
        return row.sendState === "draft";
      }

      if (filter === "failed") {
        return row.sendState === "failed";
      }

      if (filter === "manual") {
        return row.sendState === "manual";
      }

      return isOpenSendState(row.sendState);
    })
    .sort((left, right) => {
      const sendOrder: CommunicationSendState[] = [
        "ready",
        "failed",
        "draft",
        "manual",
        "sent",
      ];
      const sendDelta =
        sendOrder.indexOf(left.sendState) - sendOrder.indexOf(right.sendState);

      if (sendDelta !== 0) {
        return sendDelta;
      }

      return new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime();
    });
}
