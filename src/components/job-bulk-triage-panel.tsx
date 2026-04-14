"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { JobTeam } from "@/lib/rebate-records";

type JobBulkTriagePanelProps = {
  jobIds: string[];
  filterLabel: string;
  targetName?: string | null;
};

export function JobBulkTriagePanel({
  jobIds,
  filterLabel,
  targetName,
}: JobBulkTriagePanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [assignedTo, setAssignedTo] = useState("");
  const [team, setTeam] = useState<JobTeam | "">("");
  const [nextTouchAt, setNextTouchAt] = useState("");
  const [noteAppend, setNoteAppend] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasJobs = jobIds.length > 0;

  function applyBulkUpdate() {
    setError(null);
    setMessage(null);

    if (!hasJobs) {
      setError("No jobs are available in the current filtered set.");
      return;
    }

    const payload: {
      jobIds: string[];
      ownership?: {
        assignedTo?: string;
        team?: JobTeam;
        nextTouchAt?: string;
      };
      noteAppend?: string;
    } = {
      jobIds,
    };

    if (assignedTo.trim() || nextTouchAt || team) {
      payload.ownership = {};

      if (assignedTo.trim()) {
        payload.ownership.assignedTo = assignedTo.trim();
      }

      if (team) {
        payload.ownership.team = team;
      }

      if (nextTouchAt) {
        payload.ownership.nextTouchAt = new Date(nextTouchAt).toISOString();
      }
    }

    if (noteAppend.trim()) {
      payload.noteAppend = noteAppend.trim();
    }

    const hasChange =
      Boolean(payload.noteAppend) ||
      Boolean(payload.ownership?.assignedTo) ||
      Boolean(payload.ownership?.team) ||
      Boolean(payload.ownership?.nextTouchAt);

    if (!hasChange) {
      setError("Set at least one triage value before applying the bulk update.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/jobs/bulk", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const result = (await response.json()) as { error?: string };
          throw new Error(result.error || "Bulk triage failed.");
        }

        const result = (await response.json()) as { updatedCount: number };
        setMessage(
          `Updated ${result.updatedCount} job${result.updatedCount === 1 ? "" : "s"} in the ${filterLabel} view.`,
        );
        router.refresh();
      } catch (bulkError) {
        setError(bulkError instanceof Error ? bulkError.message : "Bulk triage failed.");
      }
    });
  }

  return (
    <div className="glass-panel rounded-[1.75rem] p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
            Bulk triage
          </p>
          <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
            Apply one operator decision across the current filtered set instead of opening each job
            one by one.
          </p>
          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            {jobIds.length} jobs in {filterLabel}
            {targetName ? ` · account scope ${targetName}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={assignedTo}
          onChange={(event) => setAssignedTo(event.target.value)}
          placeholder="Assign to"
        />
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={team}
          onChange={(event) => setTeam(event.target.value as JobTeam | "")}
        >
          <option value="">Leave team unchanged</option>
          <option value="office">Team: office</option>
          <option value="pilot_operator">Team: pilot operator</option>
          <option value="founder">Team: founder</option>
        </select>
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          type="datetime-local"
          value={nextTouchAt}
          onChange={(event) => setNextTouchAt(event.target.value)}
        />
        <button
          type="button"
          onClick={applyBulkUpdate}
          disabled={isPending || !hasJobs}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Applying..." : "Apply to filtered jobs"}
        </button>
      </div>

      <textarea
        className="mt-3 min-h-24 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
        value={noteAppend}
        onChange={(event) => setNoteAppend(event.target.value)}
        placeholder="Optional shared note to append to every job in this filtered set"
      />

      {message ? (
        <p className="mt-3 text-sm leading-7 text-emerald-700">{message}</p>
      ) : null}
      {error ? <p className="mt-3 text-sm leading-7 text-rose-700">{error}</p> : null}
    </div>
  );
}
