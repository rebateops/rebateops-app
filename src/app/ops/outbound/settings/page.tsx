import type { Metadata } from "next";
import Link from "next/link";

import { GmailConnectionPanel } from "@/components/gmail-connection-panel";
import { GmailMessageActions } from "@/components/gmail-message-actions";
import { OutboundSettingsPanel } from "@/components/outbound-settings-panel";
import { SectionHeading } from "@/components/section-heading";
import { buildGmailConnectionStatus, getGmailConnection, listGmailInboxMessages } from "@/lib/gmail";
import { getOutboundSettings } from "@/lib/outbound-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Outbound Settings",
  description:
    "Manual send configuration, Gmail connection, and operator guidance for RebateOps outbound work.",
};

type PageProps = {
  searchParams?: Promise<{
    gmail?: string;
    detail?: string;
  }>;
};

function mapGmailStateMessage(
  code: string | undefined,
  detail: string | undefined,
) {
  switch (code) {
    case "connected":
      return {
        message: "Gmail connected. Live email send is now available from the outbound queue.",
        error: null,
      };
    case "missing_oauth_credentials":
      return {
        message: null,
        error: "Google OAuth credentials are missing from the app environment.",
      };
    case "state_mismatch":
      return {
        message: null,
        error: "The Gmail OAuth session expired or did not match. Start the connection again.",
      };
    case "missing_code":
      return {
        message: null,
        error: "Google did not return an authorization code.",
      };
    case "error":
      return {
        message: null,
        error: detail ? decodeURIComponent(detail) : "The Gmail OAuth flow failed.",
      };
    default:
      return {
        message: null,
        error: null,
      };
  }
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function OutboundSettingsPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const [settings, connection] = await Promise.all([getOutboundSettings(), getGmailConnection()]);
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  let inbox: Awaited<ReturnType<typeof listGmailInboxMessages>> = [];

  if (gmailStatus.isConnected) {
    try {
      inbox = await listGmailInboxMessages({ maxResults: 6, unreadOnly: true });
    } catch {
      inbox = [];
    }
  }
  const stateFeedback = mapGmailStateMessage(
    resolvedSearchParams?.gmail,
    resolvedSearchParams?.detail,
  );
  const effectiveStateFeedback =
    gmailStatus.isConnected && gmailStatus.connectedEmail
      ? { message: stateFeedback.message, error: null }
      : stateFeedback;

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Outbound settings
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Configure the sender identity before real outbound goes live.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                These settings keep manual sends consistent today and become the
                handoff point for future inbox or SMS integrations later.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops/outbound"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open outbound queue
              </Link>
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to ops
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Configuration"
          title="Keep the manual send layer disciplined"
          description="The goal is a low-error handoff today, plus a Gmail bridge that can move real pilot email without inventing a second messaging system."
        />

        <div className="mt-10 space-y-6">
          <GmailConnectionPanel
            status={gmailStatus}
            loginHint={settings.senderEmail || connection.connectedEmail || undefined}
            stateMessage={effectiveStateFeedback.message}
            stateError={effectiveStateFeedback.error}
          />
          <OutboundSettingsPanel initialSettings={settings} />

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Gmail inbox preview
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  Recent unread inbox threads from the connected Gmail account. This gives the
                  operator one place to confirm incoming pilot responses without leaving RebateOps.
                  Saved Gmail drafts do not appear here because this preview only shows unread
                  inbox threads.
                </p>
              </div>
              <Link
                href="/ops/outbound/inbox"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open full inbox
              </Link>
            </div>

            {!gmailStatus.isConnected ? (
              <p className="mt-5 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--muted)]">
                Connect Gmail first to load unread pilot responses here.
              </p>
            ) : inbox.length === 0 ? (
              <p className="mt-5 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--muted)]">
                No unread Gmail threads right now.
              </p>
            ) : (
              <div className="mt-5 grid gap-4">
                {inbox.map((message) => (
                  <div
                    key={message.id}
                    className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                          {formatDateTime(message.internalDate)}
                        </p>
                        <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                          {message.subject}
                        </p>
                        <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                          From: {message.from}
                        </p>
                      </div>
                      <a
                        href={message.openHref}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                      >
                        Open in Gmail
                      </a>
                    </div>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                      {message.snippet}
                    </p>
                    <GmailMessageActions messageId={message.id} />
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      </section>
    </main>
  );
}
