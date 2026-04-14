"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type GmailMessageActionsProps = {
  messageId: string;
  targetId?: string | null;
  reviewJobHref?: string | null;
  hasAttachments?: boolean;
  matchConfidence?: "none" | "low" | "medium" | "high";
  matchExplanation?: string | null;
  matchedTargetName?: string | null;
  targetOptions?: Array<{
    id: string;
    name: string;
  }>;
};

type InboxAction =
  | "mark_read"
  | "archive"
  | "log_checklist_request"
  | "mark_interested"
  | "log_packet_examples"
  | "mark_no_fit"
  | "log_wrong_contact"
  | "queue_checklist_reply"
  | "queue_walkthrough_invite";

export function GmailMessageActions({
  messageId,
  targetId,
  reviewJobHref = null,
  hasAttachments = false,
  matchConfidence = "none",
  matchExplanation,
  matchedTargetName,
  targetOptions = [],
}: GmailMessageActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reviewRecoveryHref, setReviewRecoveryHref] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState(targetId ?? "");
  const [matchConfirmed, setMatchConfirmed] = useState(!["low", "medium"].includes(matchConfidence));
  const effectiveTargetId = targetId ?? selectedTargetId;
  const needsMatchConfirmation = Boolean(targetId) && ["low", "medium"].includes(matchConfidence);
  const blockRiskyActions = needsMatchConfirmation && !matchConfirmed;
  const matchWarningLabel =
    matchConfidence === "medium" ? "Review match before acting" : "Confirm target before acting";

  function runAction(action: InboxAction) {
    setError(null);
    setMessage(null);
    setReviewRecoveryHref(null);

    if (blockRiskyActions && action !== "mark_read" && action !== "archive" && action !== "log_wrong_contact") {
      setError(
        `Confirm the ${matchConfidence}-confidence target match before logging packet examples or queueing follow-up.`,
      );
      return;
    }

    if (action === "queue_walkthrough_invite" && !reviewJobHref) {
      setError(
        "Queue the walkthrough only after a packet import or review job exists so the conversation has real workflow proof behind it.",
      );
      return;
    }

    if (action === "mark_interested" && !reviewJobHref && !hasAttachments) {
      const confirmed = window.confirm(
        [
          "This thread is being promoted before any packet import or review job exists.",
          "Continue only if you are intentionally logging soft interest rather than moving the account into proof-backed follow-up.",
        ].join("\n\n"),
      );

      if (!confirmed) {
        return;
      }
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/gmail/messages/${messageId}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            action,
            targetId:
              action === "mark_read" || action === "archive" ? undefined : effectiveTargetId,
            saveAttachments: action === "log_packet_examples" ? hasAttachments : undefined,
          }),
        });

        const payload = (await response.json()) as {
          error?: string;
          importStatus?: "not_requested" | "no_attachments" | "imported" | "failed";
          importedCount?: number;
          duplicateCount?: number;
          reviewJobCreated?: boolean;
          importError?: string;
          reviewJobHref?: string | null;
        };

        if (!response.ok) {
          throw new Error(payload.error || "Failed to update Gmail message.");
        }

        if (action === "log_packet_examples") {
          if (payload.importStatus === "imported") {
            setReviewRecoveryHref(payload.reviewJobHref ?? null);
            setMessage(
              payload.reviewJobHref
                ? `Imported ${payload.importedCount ?? 0} file${payload.importedCount === 1 ? "" : "s"} into ${payload.reviewJobCreated ? "a new" : "the existing"} review job${payload.duplicateCount ? ` and skipped ${payload.duplicateCount} duplicate${payload.duplicateCount === 1 ? "" : "s"}.` : "."}`
                : `Imported ${payload.importedCount ?? 0} file${payload.importedCount === 1 ? "" : "s"} into review.`,
            );
          } else if (payload.importStatus === "failed") {
            if ((payload.duplicateCount ?? 0) > 0 && (payload.importedCount ?? 0) === 0) {
              setReviewRecoveryHref(payload.reviewJobHref ?? null);
              setError(
                `No new files were imported. ${payload.duplicateCount} attachment${payload.duplicateCount === 1 ? " was" : "s were"} already present in review. Open the review job to confirm the files are already there, or leave this thread unresolved if the packet still needs operator follow-up.`,
              );
            } else {
              setReviewRecoveryHref(payload.reviewJobHref ?? null);
              setError(payload.importError || "Attachment import failed. Retry from the inbox.");
            }
            return;
          } else if (payload.importStatus === "no_attachments") {
            setMessage("Reply logged. No attachments were found on this message.");
          } else {
            setMessage("Reply logged.");
          }
        } else {
          setMessage("Inbox action saved.");
        }

        router.refresh();
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "Failed to update Gmail message.",
        );
      }
    });
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {!targetId && targetOptions.length > 0 ? (
        <label className="flex min-w-[16rem] flex-col gap-2 rounded-[1rem] border border-black/[0.08] bg-white/[0.5] px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
          Match to target
          <select
            value={selectedTargetId}
            onChange={(event) => {
              setSelectedTargetId(event.target.value);
              setMatchConfirmed(false);
            }}
            className="rounded-[0.85rem] border border-black/[0.10] bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[color:var(--foreground)]"
          >
            <option value="">Choose target account</option>
            {targetOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {effectiveTargetId ? (
        <>
          {needsMatchConfirmation ? (
            <div className="w-full rounded-[0.9rem] border border-amber-200 bg-amber-50 px-3 py-3 text-xs leading-6 text-amber-900">
              <p className="font-semibold uppercase tracking-[0.12em]">{matchWarningLabel}</p>
              <p className="mt-1">
                Match confidence is {matchConfidence}. Confirm the account before logging packet examples or queueing follow-up.
              </p>
              {matchExplanation ? <p className="mt-1 text-amber-950">{matchExplanation}</p> : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending || matchConfirmed}
                  onClick={() => {
                    setError(null);
                    setMatchConfirmed(true);
                  }}
                  className="rounded-full border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-950 transition hover:border-amber-400 disabled:opacity-60"
                >
                  {matchConfirmed ? "Target confirmed" : "Confirm this target match"}
                </button>
                {matchedTargetName ? (
                  <span className="rounded-full border border-amber-200 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-900">
                    Acting on {matchedTargetName}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
          <button
            type="button"
            disabled={isPending || blockRiskyActions}
            onClick={() => runAction("log_checklist_request")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Log checklist request
          </button>
          <button
            type="button"
            disabled={isPending || blockRiskyActions}
            onClick={() => runAction("queue_checklist_reply")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Queue checklist draft
          </button>
          <button
            type="button"
            disabled={isPending || blockRiskyActions}
            onClick={() => runAction("mark_interested")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Mark interested
          </button>
          <button
            type="button"
            disabled={isPending || blockRiskyActions}
            onClick={() => runAction("queue_walkthrough_invite")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Queue walkthrough draft
          </button>
          <button
            type="button"
            disabled={isPending || blockRiskyActions}
            onClick={() => runAction("log_packet_examples")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            {hasAttachments ? "Log packet examples + import to review" : "Log packet examples"}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => runAction("log_wrong_contact")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Log wrong contact
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => runAction("mark_no_fit")}
            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-rose-800 transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Mark no fit
          </button>
        </>
      ) : null}
      <button
        type="button"
        disabled={isPending}
        onClick={() => runAction("mark_read")}
        className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
      >
        Mark read
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => runAction("archive")}
        className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
      >
        Archive
      </button>
      {message ? <p className="text-xs text-emerald-700">{message}</p> : null}
      {error ? <p className="text-xs text-rose-800">{error}</p> : null}
      {reviewRecoveryHref ? (
        <Link
          href={reviewRecoveryHref}
          className="text-xs font-semibold text-[color:var(--accent)] underline-offset-4 hover:underline"
        >
          Open review job
        </Link>
      ) : null}
    </div>
  );
}
