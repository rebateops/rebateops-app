"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { TargetStage } from "@/lib/target-store";

type TargetBulkPipelinePanelProps = {
  targetIds: string[];
  filterLabel: string;
};

export function TargetBulkPipelinePanel({
  targetIds,
  filterLabel,
}: TargetBulkPipelinePanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [stage, setStage] = useState<TargetStage | "">("");
  const [internalOwner, setInternalOwner] = useState("");
  const [noteAppend, setNoteAppend] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasTargets = targetIds.length > 0;

  function applyBulkUpdate() {
    setError(null);
    setMessage(null);

    if (!hasTargets) {
      setError("No targets are available in the current filtered set.");
      return;
    }

    if (!stage && !internalOwner.trim() && !noteAppend.trim()) {
      setError("Set at least one pipeline value before applying the bulk update.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/targets/bulk", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            targetIds,
            stage: stage || undefined,
            internalOwner: internalOwner.trim() || undefined,
            noteAppend: noteAppend.trim() || undefined,
          }),
        });

        if (!response.ok) {
          const result = (await response.json()) as { error?: string };
          throw new Error(result.error || "Bulk target update failed.");
        }

        const result = (await response.json()) as { updatedCount: number };
        setMessage(
          `Updated ${result.updatedCount} target${result.updatedCount === 1 ? "" : "s"} in ${filterLabel}.`,
        );
        router.refresh();
      } catch (bulkError) {
        setError(bulkError instanceof Error ? bulkError.message : "Bulk target update failed.");
      }
    });
  }

  return (
    <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
          Bulk pipeline update
        </p>
        <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
          Move the current filtered account set together when the next pipeline step is the same.
        </p>
        <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
          {targetIds.length} targets in {filterLabel}
        </p>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,220px)_minmax(0,240px)_auto]">
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={stage}
          onChange={(event) => setStage(event.target.value as TargetStage | "")}
        >
          <option value="">Leave stage unchanged</option>
          <option value="research">Stage: research</option>
          <option value="queued">Stage: queued</option>
          <option value="contacted">Stage: contacted</option>
          <option value="interested">Stage: interested</option>
          <option value="pilot">Stage: pilot</option>
          <option value="lost">Stage: lost</option>
        </select>
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={internalOwner}
          onChange={(event) => setInternalOwner(event.target.value)}
          placeholder="Optional internal owner for all filtered targets"
        />
        <button
          type="button"
          onClick={applyBulkUpdate}
          disabled={isPending || !hasTargets}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Applying..." : "Apply to filtered targets"}
        </button>
      </div>

      <textarea
        className="mt-3 min-h-24 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
        value={noteAppend}
        onChange={(event) => setNoteAppend(event.target.value)}
        placeholder="Optional shared note to append to every target in this filtered set"
      />

      {message ? (
        <p className="mt-3 text-sm leading-7 text-emerald-700">{message}</p>
      ) : null}
      {error ? <p className="mt-3 text-sm leading-7 text-rose-700">{error}</p> : null}
    </article>
  );
}
