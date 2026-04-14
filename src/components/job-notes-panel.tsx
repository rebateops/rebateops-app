"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type JobNotesPanelProps = {
  jobId: string;
};

export function JobNotesPanel({ jobId }: JobNotesPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [note, setNote] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  function saveNote() {
    const nextNote = note.trim();

    if (!nextNote) {
      setSaveError("Add a note before saving.");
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
            noteAppend: nextNote,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save note.");
        }

        setNote("");
        setSaveMessage("Note saved to the live job record.");
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to save note.");
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Operator notes
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Capture call outcomes, mismatch findings, and next-step context directly
        on the persisted job so the queue and detail view stay aligned.
      </p>

      <label className="mt-5 block text-sm font-medium text-[color:var(--foreground)]">
        New note
        <textarea
          className="mt-2 min-h-32 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Example: Called homeowner, requested updated utility bill showing the exact service address."
        />
      </label>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveNote}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving note..." : "Save note"}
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
