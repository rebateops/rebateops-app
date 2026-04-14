"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type {
  ScheduledOutboundBatch,
  ScheduledOutboundSystemStatus,
} from "@/lib/outbound-schedule";

type WaveScheduleItem = {
  selectionKey: string;
  scope: "job" | "target";
  jobId?: string;
  targetId?: string;
  targetName?: string;
  customerLabel: string;
  contactName: string;
  recipientEndpoint: string;
  routeQuality?: "strong" | "acceptable" | "weak" | "risky" | null;
  routeRecommendation?: string | null;
  routeWarning?: string;
  sendState: "draft" | "ready" | "manual" | "failed" | "sent" | null;
  communicationId: string | null;
  subject?: string;
  bodyPreview?: string;
  detailHref?: string;
};

type OutboundSchedulePanelProps = {
  items: WaveScheduleItem[];
  batches: ScheduledOutboundBatch[];
  systemStatus: ScheduledOutboundSystemStatus;
  defaultCreatedBy: string;
  initialSelectedKeys?: string[];
  showWaveShortcuts?: boolean;
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function defaultScheduledDate() {
  const value = new Date();
  value.setDate(value.getDate() + 1);
  value.setHours(8, 30, 0, 0);
  return value;
}

function toLocalInputValue(value: Date) {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function OutboundSchedulePanel({
  items,
  batches,
  systemStatus,
  defaultCreatedBy,
  initialSelectedKeys = [],
  showWaveShortcuts = false,
}: OutboundSchedulePanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>(initialSelectedKeys);
  const [label, setLabel] = useState("");
  const [createdBy, setCreatedBy] = useState(defaultCreatedBy);
  const [spacingSeconds, setSpacingSeconds] = useState("12");
  const [scheduledForLocal, setScheduledForLocal] = useState(
    toLocalInputValue(defaultScheduledDate()),
  );
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [editingSpacingSeconds, setEditingSpacingSeconds] = useState("12");
  const [editingScheduledForLocal, setEditingScheduledForLocal] = useState(
    toLocalInputValue(defaultScheduledDate()),
  );

  const sendableItems = items.filter(
    (item) => item.communicationId && item.sendState === "ready",
  );

  function mutate(
    payload: Record<string, unknown>,
    onSuccess?: (response: { batches: ScheduledOutboundBatch[] }) => void,
  ) {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outbound/schedule", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        const next = (await response.json()) as {
          error?: string;
          batches: ScheduledOutboundBatch[];
        };

        if (!response.ok) {
          throw new Error(next.error || "Failed to update scheduled sends.");
        }

        onSuccess?.(next);
        router.refresh();
      } catch (mutationError) {
        setError(
          mutationError instanceof Error
            ? mutationError.message
            : "Failed to update scheduled sends.",
        );
      }
    });
  }

  function createBatch() {
    const selectedItems = sendableItems.filter((item) => selectedKeys.includes(item.selectionKey));

    if (!selectedItems.length) {
      setError("Select at least one email from the frozen wave.");
      return;
    }

    if (!scheduledForLocal) {
      setError("Choose a send time.");
      return;
    }

    const scheduledDate = new Date(scheduledForLocal);

    if (Number.isNaN(scheduledDate.getTime())) {
      setError("Choose a valid send time.");
      return;
    }

    mutate(
      {
        action: "create_batch",
        label,
        createdBy,
        scheduledFor: scheduledDate.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago",
        spacingSeconds: Number.parseInt(spacingSeconds || "12", 10) || 0,
        items: selectedItems.map((item) => ({
          scope: item.scope,
          jobId: item.jobId,
          targetId: item.targetId,
          communicationId: item.communicationId,
        })),
      },
      () => {
        setSuccess("Scheduled send created.");
        setSelectedKeys([]);
        setLabel("");
      },
    );
  }

  function toggleSelection(selectionKey: string) {
    setSelectedKeys((current) =>
      current.includes(selectionKey)
        ? current.filter((value) => value !== selectionKey)
        : [...current, selectionKey],
    );
  }

  const activeBatchCount = batches.filter(
    (batch) => batch.status === "scheduled" || batch.status === "running",
  ).length;
  const runnerStatusLine = systemStatus.runnerLoaded
    ? systemStatus.runnerLastHeartbeatAt
      ? `healthy · last check ${formatDateTime(systemStatus.runnerLastHeartbeatAt)}`
      : "loaded"
    : "not loaded";

  function startEditing(batch: ScheduledOutboundBatch) {
    setEditingBatchId(batch.id);
    setEditingLabel(batch.label);
    setEditingSpacingSeconds(String(batch.spacingSeconds));
    setEditingScheduledForLocal(toLocalInputValue(new Date(batch.scheduledFor)));
    setError(null);
    setSuccess(null);
  }

  function saveBatchEdits() {
    if (!editingBatchId) {
      return;
    }

    const scheduledDate = new Date(editingScheduledForLocal);

    if (Number.isNaN(scheduledDate.getTime())) {
      setError("Choose a valid rescheduled send time.");
      return;
    }

    mutate(
      {
        action: "reschedule_batch",
        batchId: editingBatchId,
        label: editingLabel,
        scheduledFor: scheduledDate.toISOString(),
        spacingSeconds: Number.parseInt(editingSpacingSeconds || "12", 10) || 0,
      },
      () => {
        setSuccess("Scheduled send updated.");
        setEditingBatchId(null);
      },
    );
  }

  return (
    <div className="space-y-5">
      <article className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.55] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Autonomous send
            </p>
            <h3 className="mt-3 text-lg font-semibold text-[color:var(--foreground)]">
              Schedule exact-time Gmail sends from the frozen wave
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-[color:var(--muted)]">
              This automation runner sends the exact subject/body snapshot you schedule
              here. In local mode it runs on this Mac; in cloud mode it runs through the
              hosted cron worker. Only schedule batches after the final review is complete.
            </p>
          </div>
          <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.72] px-4 py-3 text-sm leading-7 text-[color:var(--foreground)]">
            <p>Active batches: {activeBatchCount}</p>
            <p>Connected inbox: {systemStatus.connectedEmail || "missing"}</p>
            <p>Sender / reply-to: {systemStatus.senderEmail || "missing"} / {systemStatus.replyTo || "missing"}</p>
            <p>Runner mode: {systemStatus.runnerMode === "cloud" ? "cloud" : "local"}</p>
            <p>{systemStatus.runnerLabel}: {runnerStatusLine}</p>
          </div>
        </div>

        {systemStatus.missingReasons.length ? (
          <div className="mt-4 rounded-[1rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {systemStatus.missingReasons.map((reason, index) => (
              <p key={`schedule-warning-${index}`}>{reason}</p>
            ))}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          {showWaveShortcuts ? (
            <>
              <button
                type="button"
                onClick={() =>
                  setSelectedKeys(sendableItems.slice(0, 7).map((item) => item.selectionKey))
                }
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Select first 7
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedKeys(sendableItems.slice(7).map((item) => item.selectionKey))
                }
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Select last 3
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => setSelectedKeys(sendableItems.map((item) => item.selectionKey))}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
          >
            Select all sendable
          </button>
          <button
            type="button"
            onClick={() => setSelectedKeys([])}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
          >
            Clear
          </button>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {items.map((item) => {
            const disabled = !item.communicationId || item.sendState !== "ready";
            const checked = selectedKeys.includes(item.selectionKey);

            return (
              <label
                key={item.selectionKey}
                className={`flex items-start gap-3 rounded-[1rem] border px-4 py-3 ${
                  disabled
                    ? "border-black/[0.06] bg-black/[0.03] opacity-60"
                    : "border-black/[0.08] bg-white/[0.72]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleSelection(item.selectionKey)}
                  className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
                />
                <span className="text-sm leading-7 text-[color:var(--foreground)]">
                  <span className="block font-semibold">
                    {item.targetName || item.customerLabel}
                  </span>
                  <span className="block text-[color:var(--muted)]">
                    {item.contactName} · {item.recipientEndpoint}
                  </span>
                  {item.routeQuality ? (
                    <span className="mt-1 block text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Route {item.routeQuality}
                      {item.routeRecommendation ? ` · ${item.routeRecommendation}` : ""}
                    </span>
                  ) : null}
                  {item.routeWarning ? (
                    <span className="mt-2 block rounded-[0.8rem] border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-6 text-amber-900">
                      {item.routeWarning}
                    </span>
                  ) : null}
                  {item.subject ? (
                    <span className="mt-1 block text-xs font-semibold text-[color:var(--foreground)]">
                      {item.subject}
                    </span>
                  ) : null}
                  {item.bodyPreview ? (
                    <span className="mt-1 block text-xs leading-6 text-[color:var(--muted)]">
                      {item.bodyPreview}
                    </span>
                  ) : null}
                  <span className="block text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {item.sendState ? item.sendState : "no draft"}
                  </span>
                  {item.detailHref ? (
                    <span className="mt-2 block">
                      <Link
                        href={item.detailHref}
                        onClick={(event) => event.stopPropagation()}
                        className="text-xs font-semibold text-sky-800 underline-offset-2 hover:underline"
                      >
                        Open row before send
                      </Link>
                    </span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-medium text-[color:var(--foreground)]">
            Batch label
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="First 7 - Thursday morning"
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            />
          </label>
          <label className="block text-sm font-medium text-[color:var(--foreground)]">
            Scheduled send time
            <input
              type="datetime-local"
              value={scheduledForLocal}
              onChange={(event) => setScheduledForLocal(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            />
          </label>
          <label className="block text-sm font-medium text-[color:var(--foreground)]">
            Scheduled by
            <input
              value={createdBy}
              onChange={(event) => setCreatedBy(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            />
          </label>
          <label className="block text-sm font-medium text-[color:var(--foreground)]">
            Seconds between emails
            <input
              type="number"
              min={0}
              max={120}
              value={spacingSeconds}
              onChange={(event) => setSpacingSeconds(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={isPending || systemStatus.missingReasons.length > 0}
            onClick={createBatch}
            className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isPending ? "Scheduling..." : "Schedule selected batch"}
          </button>
        </div>

        {success ? (
          <p className="mt-4 rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {success}
          </p>
        ) : null}
        {error ? (
          <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </p>
        ) : null}
      </article>

      <article className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.55] p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
          Scheduled batches
        </p>
        <div className="mt-4 space-y-4">
          {batches.length ? (
            batches.map((batch) => (
              <div
                key={batch.id}
                className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.72] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {batch.label}
                    </p>
                    <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                      {formatDateTime(batch.scheduledFor)} · {batch.timeZone} · {batch.items.length} emails
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-700">
                    {batch.status}
                  </span>
                </div>
                <div className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  <p>
                    Created by {batch.createdBy} · spacing {batch.spacingSeconds}s
                  </p>
                  {batch.lastError ? (
                    <p className="text-rose-700">Last error: {batch.lastError}</p>
                  ) : null}
                  <p className="text-[color:var(--muted)]">
                    {batch.items
                      .map((item) => item.targetName || item.recipientEndpoint)
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {batch.items[0]?.subject ? (
                    <p className="text-[color:var(--foreground)]">Subject: {batch.items[0].subject}</p>
                  ) : null}
                </div>
                {editingBatchId === batch.id ? (
                  <div className="mt-4 grid gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.82] p-4 md:grid-cols-3">
                    <label className="block text-sm font-medium text-[color:var(--foreground)]">
                      Label
                      <input
                        value={editingLabel}
                        onChange={(event) => setEditingLabel(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
                      />
                    </label>
                    <label className="block text-sm font-medium text-[color:var(--foreground)]">
                      New send time
                      <input
                        type="datetime-local"
                        value={editingScheduledForLocal}
                        onChange={(event) => setEditingScheduledForLocal(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
                      />
                    </label>
                    <label className="block text-sm font-medium text-[color:var(--foreground)]">
                      Seconds between emails
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={editingSpacingSeconds}
                        onChange={(event) => setEditingSpacingSeconds(event.target.value)}
                        className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
                      />
                    </label>
                    <div className="md:col-span-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={saveBatchEdits}
                        className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-55"
                      >
                        Save changes
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setEditingBatchId(null)}
                        className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-55"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  {(batch.status === "scheduled" || batch.status === "failed") ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => startEditing(batch)}
                      className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-55"
                    >
                      Edit batch
                    </button>
                  ) : null}
                  {(batch.status === "scheduled" || batch.status === "failed") ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        mutate(
                          {
                            action: "run_now",
                            batchId: batch.id,
                          },
                          () => setSuccess(`Started ${batch.label}.`),
                        )
                      }
                      className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-55"
                    >
                      Run now
                    </button>
                  ) : null}
                  {(batch.status === "scheduled" || batch.status === "failed") ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        mutate(
                          {
                            action: "cancel_batch",
                            batchId: batch.id,
                          },
                          () => setSuccess(`Cancelled ${batch.label}.`),
                        )
                      }
                      className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-55"
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <p className="rounded-[1rem] border border-black/[0.06] bg-white/[0.72] px-4 py-3 text-sm text-[color:var(--muted)]">
              No autonomous send batches are scheduled yet.
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
