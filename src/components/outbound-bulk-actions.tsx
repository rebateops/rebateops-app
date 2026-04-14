"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CommunicationSendState } from "@/lib/rebate-records";

type OutboundBulkActionsProps = {
  items: Array<{
    scope: "job" | "target";
    jobId?: string;
    targetId?: string;
    communicationId: string;
  }>;
  filterLabel: string;
  targetName?: string | null;
};

export function OutboundBulkActions({
  items,
  filterLabel,
  targetName,
}: OutboundBulkActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [sendState, setSendState] = useState<CommunicationSendState>("manual");
  const [errorMessage, setErrorMessage] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasItems = items.length > 0;

  function applyBulkState() {
    setError(null);
    setMessage(null);

    if (!hasItems) {
      setError("No outbound items are available in the current filtered set.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/outbound/bulk", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            items,
            sendState,
            errorMessage: sendState === "failed" ? errorMessage.trim() : undefined,
          }),
        });

        if (!response.ok) {
          const result = (await response.json()) as { error?: string };
          throw new Error(result.error || "Bulk outbound update failed.");
        }

        const result = (await response.json()) as { updatedCount: number };
        setMessage(
          `Updated ${result.updatedCount} outbound item${result.updatedCount === 1 ? "" : "s"} in ${filterLabel}.`,
        );
        router.refresh();
      } catch (bulkError) {
        setError(
          bulkError instanceof Error ? bulkError.message : "Bulk outbound update failed.",
        );
      }
    });
  }

  return (
    <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
            Bulk send state
          </p>
          <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
            Apply one send-state decision across the current filtered outbound set when the work is
            operationally the same.
          </p>
          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            {items.length} items in {filterLabel}
            {targetName ? ` · account scope ${targetName}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,220px)_1fr_auto]">
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={sendState}
          onChange={(event) => setSendState(event.target.value as CommunicationSendState)}
        >
          <option value="ready">Mark ready</option>
          <option value="manual">Mark manual</option>
          <option value="sent">Mark sent</option>
          <option value="failed">Mark failed</option>
          <option value="draft">Mark draft</option>
        </select>
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={errorMessage}
          onChange={(event) => setErrorMessage(event.target.value)}
          placeholder={
            sendState === "failed"
              ? "Failure note for all selected items"
              : "Optional note used only for failed bulk updates"
          }
        />
        <button
          type="button"
          onClick={applyBulkState}
          disabled={isPending || !hasItems}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Applying..." : "Apply to filtered outbound"}
        </button>
      </div>

      {message ? (
        <p className="mt-3 text-sm leading-7 text-emerald-700">{message}</p>
      ) : null}
      {error ? <p className="mt-3 text-sm leading-7 text-rose-700">{error}</p> : null}
    </article>
  );
}
