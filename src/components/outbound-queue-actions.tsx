"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CommunicationChannel } from "@/lib/rebate-records";
import type { CommunicationSendState } from "@/lib/rebate-records";

type OutboundQueueActionsProps = {
  scope: "job" | "target";
  jobId?: string;
  targetId?: string;
  communicationId: string;
  sendState: CommunicationSendState;
  subject: string;
  body: string;
  launchHref?: string;
  launchLabel?: string;
  errorMessage?: string;
  channel?: CommunicationChannel;
  canSendWithGmail?: boolean;
};

export function OutboundQueueActions({
  scope,
  jobId,
  targetId,
  communicationId,
  sendState,
  subject,
  body,
  launchHref,
  launchLabel,
  errorMessage,
  channel = "email",
  canSendWithGmail = false,
}: OutboundQueueActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [failureReason, setFailureReason] = useState(errorMessage ?? "");
  const hasSubject = subject.trim().length > 0;
  const messageLabel =
    launchLabel === "Launch call" ? "Call plan" : launchLabel === "Launch SMS" ? "SMS" : "Message";
  const scheduleHref =
    channel === "email"
      ? (() => {
          const params = new URLSearchParams();

          params.set("scope", scope);
          params.set("communicationId", communicationId);

          if (jobId) {
            params.set("jobId", jobId);
          }

          if (targetId) {
            params.set("targetId", targetId);
          }

          return `/ops/outbound/schedule?${params.toString()}`;
        })()
      : null;

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyMessage(`${label} copied.`);
      setSaveError(null);
    } catch {
      setSaveError(`Could not copy ${label.toLowerCase()}.`);
      setCopyMessage(null);
    }
  }

  function updateSendState(nextState: CommunicationSendState) {
    setSaveError(null);
    setCopyMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outbound/bulk", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            items: [
              {
                scope,
                jobId,
                targetId,
                communicationId,
              },
            ],
            sendState: nextState,
            errorMessage: nextState === "failed" ? failureReason.trim() : "",
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update send state.");
        }

        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to update send state.");
      }
    });
  }

  function sendWithGmail() {
    setSaveError(null);
    setCopyMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outbound/send", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            scope,
            jobId,
            targetId,
            communicationId,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to send with Gmail.");
        }

        const payload = (await response.json()) as {
          warning?: string;
        };

        setCopyMessage(payload.warning || "Sent through Gmail.");
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to send with Gmail.");
      }
    });
  }

  function saveDraftWithGmail() {
    setSaveError(null);
    setCopyMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outbound/draft", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            scope,
            jobId,
            targetId,
            communicationId,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save Gmail draft.");
        }

        setCopyMessage("Saved to Gmail drafts.");
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to save Gmail draft.");
      }
    });
  }

  return (
    <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.42] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
        Operator actions
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {canSendWithGmail && launchLabel === "Launch email" ? (
          <button
            type="button"
            onClick={saveDraftWithGmail}
            disabled={isPending}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            {isPending ? "Saving..." : "Save Gmail draft"}
          </button>
        ) : null}
        {canSendWithGmail && launchLabel === "Launch email" ? (
          <button
            type="button"
            onClick={sendWithGmail}
            disabled={isPending}
            className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {isPending ? "Sending..." : "Send with Gmail"}
          </button>
        ) : null}
        {launchHref && launchLabel ? (
          <a
            href={launchHref}
            className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            {launchLabel}
          </a>
        ) : null}
        {launchHref ? (
          <button
            type="button"
            onClick={() => copyText(launchHref, "Launch link")}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
          >
            Copy launch link
          </button>
        ) : null}
        {scheduleHref ? (
          <Link
            href={scheduleHref}
            className="rounded-full border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-900 transition hover:border-sky-300"
          >
            Schedule send
          </Link>
        ) : null}
        {hasSubject ? (
          <button
            type="button"
            onClick={() => copyText(subject, "Subject")}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
          >
            Copy subject
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => copyText(body, messageLabel)}
          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          {`Copy ${messageLabel.toLowerCase()}`}
        </button>
      </div>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Send issue note
        <input
          className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={failureReason}
          onChange={(event) => setFailureReason(event.target.value)}
          placeholder="Optional note if the send fails or bounces."
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        {sendState !== "ready" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => updateSendState("ready")}
            className="rounded-full border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:border-emerald-400 disabled:opacity-60"
          >
            Mark ready
          </button>
        ) : null}
        {sendState !== "sent" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => updateSendState("sent")}
            className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            Mark sent
          </button>
        ) : null}
        {sendState !== "manual" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => updateSendState("manual")}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            Mark manual
          </button>
        ) : null}
        {sendState !== "failed" ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => updateSendState("failed")}
            className="rounded-full border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-800 transition hover:border-rose-400 disabled:opacity-60"
          >
            Mark failed
          </button>
        ) : null}
      </div>

      {copyMessage ? <p className="mt-3 text-sm text-emerald-700">{copyMessage}</p> : null}
      {saveError ? (
        <p className="mt-3 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </p>
      ) : null}
    </div>
  );
}
