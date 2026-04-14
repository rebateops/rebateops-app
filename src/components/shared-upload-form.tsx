"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type SharedUploadFormProps = {
  token: string;
  requestedItem?: string;
  lastUsedAt?: string | null;
  helperText: string;
  buttonLabel: string;
  nextReviewAt?: string | null;
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function SharedUploadForm({
  token,
  requestedItem,
  lastUsedAt,
  helperText,
  buttonLabel,
  nextReviewAt,
}: SharedUploadFormProps) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isSaving, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function upload() {
    if (!file) {
      setError("Choose a file before uploading.");
      setMessage(null);
      return;
    }

    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch(`/api/share/${token}/upload`, {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to upload file.");
        }

        setFile(null);
        setMessage(
          requestedItem
            ? `Uploaded. RebateOps will review it against ${requestedItem}.`
            : "Uploaded. RebateOps will review it shortly.",
        );
        router.refresh();
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : "Failed to upload file.");
      }
    });
  }

  return (
    <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.62] p-5">
      {lastUsedAt ? (
        <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Upload already received on {formatDateTime(lastUsedAt)}.
        </p>
      ) : null}
      <p className="text-sm leading-7 text-[color:var(--muted)]">
        {helperText}
      </p>
      <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
        Upload one file at a time. PDF, image, or text exports all work for office review.
      </p>
      {nextReviewAt ? (
        <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
          Expected office review by {formatDateTime(nextReviewAt)}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 md:flex-row">
        <input
          type="file"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="w-full rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm"
        />
        <button
          type="button"
          onClick={upload}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Uploading..." : buttonLabel}
        </button>
      </div>

      {file ? (
        <p className="mt-3 text-sm text-[color:var(--foreground)]">
          Selected file: <span className="font-semibold">{file.name}</span>
        </p>
      ) : null}

      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}
      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
