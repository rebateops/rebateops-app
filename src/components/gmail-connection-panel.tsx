"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { GmailConnectionStatus } from "@/lib/gmail";

type GmailConnectionPanelProps = {
  status: GmailConnectionStatus;
  loginHint?: string;
  stateMessage?: string | null;
  stateError?: string | null;
};

export function GmailConnectionPanel({
  status,
  loginHint,
  stateMessage,
  stateError,
}: GmailConnectionPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const connectHref = useMemo(() => {
    const params = new URLSearchParams({
      redirectTo: "/ops/outbound/settings",
    });

    if (loginHint?.trim()) {
      params.set("loginHint", loginHint.trim());
    }

    return `/api/gmail/oauth/start?${params.toString()}`;
  }, [loginHint]);

  function disconnect() {
    setDisconnectError(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/gmail/disconnect", {
          method: "POST",
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to disconnect Gmail.");
        }

        router.refresh();
      } catch (error) {
        setDisconnectError(
          error instanceof Error ? error.message : "Failed to disconnect Gmail.",
        );
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
            Gmail connection
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[color:var(--foreground)]">
            Connect the active RebateOps inbox once, then let the queue send through it.
          </h2>
          <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
            This uses Google OAuth and stores a refresh token locally under the runtime folder.
            No Gmail password is stored in the repo or in chat. The active inbox is{" "}
            <code className="rounded bg-black/[0.06] px-1.5 py-0.5 font-mono text-[0.95em] text-[color:var(--foreground)]">
              {status.connectedEmail || status.configuredSenderEmail || "not connected yet"}
            </code>
            . OAuth and sender settings are configured inside the product; SPF, DKIM, and DMARC
            verification still need to be tracked outside this panel.
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${
            status.isConnected
              ? "bg-emerald-100 text-emerald-800"
              : status.hasOAuthCredentials
                ? "bg-amber-100 text-amber-800"
                : "bg-rose-100 text-rose-800"
          }`}
        >
          {status.isConnected
            ? "Connected"
            : status.hasOAuthCredentials
              ? "Ready to connect"
              : "Missing OAuth credentials"}
        </span>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Connected inbox
          </p>
          <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
            {status.connectedEmail || "Not connected yet"}
          </p>
        </div>
        <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Live email send
          </p>
          <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
            {status.liveEmailSendReady
              ? "Ready for live Gmail sends from the connected inbox. Deliverability is configured in-app, but not externally verified yet."
              : "Still waiting on OAuth connection, sender settings, or sender / inbox alignment."}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-[1.25rem] border border-amber-200 bg-amber-50 px-4 py-4 text-sm leading-7 text-amber-900">
        Mailbox deliverability is{" "}
        <span className="font-semibold">
          {status.deliverabilityVerification === "configured_unverified"
            ? "configured in-app, not externally verified"
            : "not checked in-app"}
        </span>
        . Verify SPF, DKIM, DMARC, and an external send / reply test before treating launch email
        as fully ready.
      </div>

      {status.isConnected && !status.senderMatchesConnectedEmail ? (
        <div className="mt-4 rounded-[1.25rem] border border-rose-200 bg-rose-50 px-4 py-4 text-sm leading-7 text-rose-900">
          The connected inbox does not match the configured sender email yet. Reconnect Gmail or
          update the sender setting so the live send path stays honest.
        </div>
      ) : null}

      {!status.hasOAuthCredentials && !status.isConnected ? (
        <div className="mt-5 rounded-[1.25rem] border border-amber-200 bg-amber-50 px-4 py-4 text-sm leading-7 text-amber-900">
          Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to the app environment first, then
          come back here and click connect.
          <div className="mt-3 rounded-[1rem] bg-[color:var(--foreground)] px-4 py-3 font-mono text-xs text-white">
            GOOGLE_CLIENT_ID=...{"\n"}GOOGLE_CLIENT_SECRET=...{"\n"}APP_URL=http://localhost:3023
          </div>
        </div>
      ) : null}

      {stateMessage ? (
        <p className="mt-5 rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {stateMessage}
        </p>
      ) : null}

      {stateError ? (
        <p className="mt-5 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {stateError}
        </p>
      ) : null}

      {status.lastError && !status.isConnected ? (
        <p className="mt-5 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Last Gmail error: {status.lastError}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        {!status.isConnected ? (
          <a
            href={connectHref}
            className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Connect Gmail
          </a>
        ) : null}
        {status.isConnected ? (
          <button
            type="button"
            onClick={disconnect}
            disabled={isPending}
            className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
          >
            {isPending ? "Disconnecting..." : "Disconnect Gmail"}
          </button>
        ) : null}
        <a
          href="/ops/outbound/inbox"
          className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          Open Gmail inbox
        </a>
      </div>

      {disconnectError ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {disconnectError}
        </p>
      ) : null}
    </article>
  );
}
