"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { JobOwnership, JobTeam } from "@/lib/rebate-records";

type JobOwnershipPanelProps = {
  jobId: string;
  initialOwnership: JobOwnership;
};

function toDateTimeLocalValue(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

function fromDateTimeLocalValue(value: string) {
  return new Date(value).toISOString();
}

const teamLabels: Record<JobTeam, string> = {
  office: "Office",
  pilot_operator: "Pilot operator",
  founder: "Founder",
};

export function JobOwnershipPanel({
  jobId,
  initialOwnership,
}: JobOwnershipPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [form, setForm] = useState({
    assignedTo: initialOwnership.assignedTo,
    team: initialOwnership.team,
    nextTouchAt: toDateTimeLocalValue(initialOwnership.nextTouchAt),
  });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  function saveOwnership() {
    if (!form.assignedTo.trim()) {
      setSaveError("Assignee is required.");
      setSaveMessage(null);
      return;
    }

    if (!form.nextTouchAt) {
      setSaveError("Next touch time is required.");
      setSaveMessage(null);
      return;
    }

    setSaveError(null);
    setSaveMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            ownership: {
              assignedTo: form.assignedTo.trim(),
              team: form.team,
              nextTouchAt: fromDateTimeLocalValue(form.nextTouchAt),
            },
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save ownership.");
        }

        setSaveMessage("Ownership and next touch saved.");
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to save ownership.");
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Ownership
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Assign the job, set the next touch time, and keep the queue honest
        about who owns the unblock.
      </p>

      <div className="mt-5 grid gap-4">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Assignee
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.assignedTo}
            onChange={(event) =>
              setForm((current) => ({ ...current, assignedTo: event.target.value }))
            }
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Team
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.team}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                team: event.target.value as JobTeam,
              }))
            }
          >
            {Object.entries(teamLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Next touch
          <input
            type="datetime-local"
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.nextTouchAt}
            onChange={(event) =>
              setForm((current) => ({ ...current, nextTouchAt: event.target.value }))
            }
          />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveOwnership}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving ownership..." : "Save ownership"}
        </button>
        {saveMessage ? <p className="text-sm text-emerald-700">{saveMessage}</p> : null}
      </div>

      {saveError ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </p>
      ) : null}
    </article>
  );
}
