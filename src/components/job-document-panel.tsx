"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { JobDocument } from "@/lib/rebate-records";

type JobDocumentPanelProps = {
  jobId: string;
  initialDocuments: JobDocument[];
};

export function JobDocumentPanel({
  jobId,
  initialDocuments,
}: JobDocumentPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [documents, setDocuments] = useState(initialDocuments);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  function toggleReview(documentId: string) {
    setDocuments((current) =>
      current.map((document) => {
        if (document.id !== documentId || document.status === "missing") {
          return document;
        }

        return {
          ...document,
          status: document.status === "reviewed" ? "received" : "reviewed",
        };
      }),
    );
  }

  function saveDocuments() {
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
            documents,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save document review state.");
        }

        setSaveMessage("Document review state saved.");
        router.refresh();
      } catch (error) {
        setSaveError(
          error instanceof Error ? error.message : "Failed to save document review state.",
        );
      }
    });
  }

  return (
    <article
      id="job-document-panel"
      className="glass-panel rounded-[1.75rem] p-6"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Document review
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Mark received documents as reviewed so the record reflects what the
        office has actually validated, not just what has been collected.
      </p>

      <div className="mt-5 space-y-3">
        {documents.map((document) => {
          const canReview = document.status !== "missing";
          const isReviewed = document.status === "reviewed";

          return (
            <div
              key={document.id}
              className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[color:var(--foreground)]">
                    {document.type.replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {document.source} · {document.status}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canReview}
                  onClick={() => toggleReview(document.id)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    canReview
                      ? isReviewed
                        ? "bg-emerald-100 text-emerald-800 hover:opacity-85"
                        : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
                      : "cursor-not-allowed border border-black/[0.08] text-[color:var(--muted)] opacity-60"
                  }`}
                >
                  {document.status === "missing"
                    ? "Missing"
                    : isReviewed
                      ? "Reviewed"
                      : "Mark reviewed"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveDocuments}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving document state..." : "Save document review state"}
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
