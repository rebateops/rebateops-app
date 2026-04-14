"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type TargetBulkOutreachPanelProps = {
  targetIds: string[];
  queueLabel: string;
};

export function TargetBulkOutreachPanel({
  targetIds,
  queueLabel,
}: TargetBulkOutreachPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function draftBulkOutreach() {
    setMessage(null);
    setError(null);

    if (targetIds.length === 0) {
      setError("No contact-ready accounts are available in this outreach queue.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/targets/bulk-outreach", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            targetIds,
          }),
        });

        const result = (await response.json()) as {
          error?: string;
          draftedCount?: number;
          skippedTargets?: Array<{ id: string; reason: string }>;
        };

        if (!response.ok) {
          throw new Error(result.error || "Bulk outreach drafting failed.");
        }

        const skippedCount = result.skippedTargets?.length ?? 0;
        setMessage(
          `Prepared ${result.draftedCount} outreach draft${
            result.draftedCount === 1 ? "" : "s"
          } for ${queueLabel}.${skippedCount > 0 ? ` Skipped ${skippedCount}.` : ""}`,
        );
        router.refresh();
      } catch (bulkError) {
        setError(
          bulkError instanceof Error
            ? bulkError.message
            : "Bulk outreach drafting failed.",
        );
      }
    });
  }

  return (
    <article className="glass-panel mt-5 rounded-[1.75rem] p-6">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
          Bulk first outreach
        </p>
        <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
          Create ready outbound drafts for the current outreach queue in one pass
          using the same target communication system that powers individual
          account drafting.
        </p>
        <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
          {targetIds.length} contact-ready targets in {queueLabel}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={draftBulkOutreach}
          disabled={isPending || targetIds.length === 0}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Drafting..." : "Draft outreach for filtered targets"}
        </button>
        <p className="text-sm leading-7 text-[color:var(--muted)]">
          Best for untouched queued or researched accounts that already have a
          saved contact.
        </p>
      </div>

      {message ? (
        <p className="mt-3 text-sm leading-7 text-emerald-700">{message}</p>
      ) : null}
      {error ? <p className="mt-3 text-sm leading-7 text-rose-700">{error}</p> : null}
    </article>
  );
}
