"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type TargetRecipientSyncPanelProps = {
  targetId: string;
  linkedJobs: { id: string; label: string }[];
  contactCount: number;
};

export function TargetRecipientSyncPanel({
  targetId,
  linkedJobs,
  contactCount,
}: TargetRecipientSyncPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedJobId, setSelectedJobId] = useState(linkedJobs[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function syncRecipients() {
    if (!selectedJobId) {
      setError("Choose a linked job first.");
      setMessage(null);
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/targets/${targetId}/sync-recipients`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ jobId: selectedJobId }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to sync recipients.");
        }

        setMessage(`Synced ${contactCount} contact(s) into the linked job.`);
        setError(null);
        router.refresh();
      } catch (syncError) {
        setError(syncError instanceof Error ? syncError.message : "Failed to sync recipients.");
        setMessage(null);
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Sync to jobs
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Push the target&apos;s saved contacts into a live job as reusable recipient profiles.
      </p>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Linked job
        <select
          className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={selectedJobId}
          onChange={(event) => setSelectedJobId(event.target.value)}
          disabled={linkedJobs.length === 0}
        >
          {linkedJobs.length === 0 ? (
            <option value="">No linked jobs yet</option>
          ) : (
            linkedJobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.label}
              </option>
            ))
          )}
        </select>
      </label>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={syncRecipients}
          disabled={isPending || linkedJobs.length === 0 || contactCount === 0}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {isPending ? "Syncing..." : "Sync contacts into job"}
        </button>
        <p className="text-sm text-[color:var(--muted)]">
          {contactCount} saved contact{contactCount === 1 ? "" : "s"}
        </p>
      </div>

      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}
      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </article>
  );
}
