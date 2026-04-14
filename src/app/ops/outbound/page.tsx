import type { Metadata } from "next";
import Link from "next/link";

import { OutboundBulkActions } from "@/components/outbound-bulk-actions";
import { OutboundQueueActions } from "@/components/outbound-queue-actions";
import { SectionHeading } from "@/components/section-heading";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import {
  buildOutboundHandoffGuide,
  getOutboundInfrastructureStatus,
} from "@/lib/outbound-handoff";
import { getOutboundSettings, listOutboundQueue, type OutboundQueueFilter } from "@/lib/outbound-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Outbound Queue",
  description:
    "Manual send board for RebateOps drafts, ready messages, and failed outbound follow-ups.",
};

type PageProps = {
  searchParams?: Promise<{
    filter?: string;
    targetId?: string;
  }>;
};

const sendStateStyles = {
  ready: "bg-emerald-100 text-emerald-800",
  draft: "bg-amber-100 text-amber-800",
  failed: "bg-rose-100 text-rose-800",
  manual: "bg-slate-200 text-slate-700",
  sent: "bg-sky-100 text-sky-800",
} as const;

const slaStyles = {
  overdue: "bg-rose-100 text-rose-800",
  due_soon: "bg-amber-100 text-amber-800",
  on_track: "bg-emerald-100 text-emerald-800",
} as const;

function normalizeFilter(value?: string): OutboundQueueFilter {
  if (value === "ready" || value === "draft" || value === "failed" || value === "manual") {
    return value;
  }

  return "all_open";
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function OutboundPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeFilter = normalizeFilter(resolvedSearchParams?.filter);
  const targetId = resolvedSearchParams?.targetId?.trim() || undefined;
  const [settings, queue, gmailConnection] = await Promise.all([
    getOutboundSettings(),
    listOutboundQueue(activeFilter, targetId),
    getGmailConnection(),
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection: gmailConnection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  const fullQueue =
    activeFilter === "all_open" ? queue : await listOutboundQueue("all_open", targetId);
  const targetName = targetId ? fullQueue[0]?.targetName ?? "Linked account" : null;
  const prioritizedQueue = [...queue].sort((left, right) => {
    const leftPriority =
      Number(left.sendState === "ready") * 4 +
      Number(left.slaState === "overdue") * 3 +
      Number(left.sendState === "failed") * 2 +
      Number(!left.recipientEndpoint) +
      Number(left.slaState === "due_soon");
    const rightPriority =
      Number(right.sendState === "ready") * 4 +
      Number(right.slaState === "overdue") * 3 +
      Number(right.sendState === "failed") * 2 +
      Number(!right.recipientEndpoint) +
      Number(right.slaState === "due_soon");

    if (leftPriority !== rightPriority) {
      return rightPriority - leftPriority;
    }

    return new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime();
  });
  const focusRows = [...fullQueue]
    .sort((left, right) => {
      const leftPriority =
        Number(left.sendState === "ready") * 4 +
        Number(left.slaState === "overdue") * 3 +
        Number(left.sendState === "failed") * 2 +
        Number(!left.recipientEndpoint) +
        Number(left.slaState === "due_soon");
      const rightPriority =
        Number(right.sendState === "ready") * 4 +
        Number(right.slaState === "overdue") * 3 +
        Number(right.sendState === "failed") * 2 +
        Number(!right.recipientEndpoint) +
        Number(right.slaState === "due_soon");

      if (leftPriority !== rightPriority) {
        return rightPriority - leftPriority;
      }

      return new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime();
    })
    .slice(0, 3);

  function buildFilterHref(filter: OutboundQueueFilter) {
    const params = new URLSearchParams();

    if (filter !== "all_open") {
      params.set("filter", filter);
    }

    if (targetId) {
      params.set("targetId", targetId);
    }

    const query = params.toString();
    return query ? `/ops/outbound?${query}` : "/ops/outbound";
  }

  const filterLinks = [
    { key: "all_open" as const, label: "Open", value: fullQueue.length },
    { key: "ready" as const, label: "Ready", value: fullQueue.filter((row) => row.sendState === "ready").length },
    { key: "draft" as const, label: "Drafts", value: fullQueue.filter((row) => row.sendState === "draft").length },
    { key: "failed" as const, label: "Failed", value: fullQueue.filter((row) => row.sendState === "failed").length },
    { key: "manual" as const, label: "Manual", value: fullQueue.filter((row) => row.sendState === "manual").length },
  ];
  const activeFilterLabel =
    filterLinks.find((filterLink) => filterLink.key === activeFilter)?.label ?? "Open";
  const hasConfiguredInbox = Boolean(settings.senderEmail.trim());
  const hasConfiguredDomain = Boolean(settings.sendingDomain.trim());
  const infrastructureStatus = getOutboundInfrastructureStatus(settings, gmailStatus);
  const liveOutboundReadiness = getLiveOutboundReadiness(settings, gmailStatus);

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Outbound queue
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Manual send board for messages that are ready to leave the building.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board sits between internal draft creation and live pilot delivery.
                Gmail-connected email rows can leave directly from this queue, while SMS and call
                flows still use the manual operator handoff.
              </p>
              {targetId && targetName ? (
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Scoped to account: {targetName}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to ops
              </Link>
              <Link
                href="/ops/outbound/settings"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Outbound settings
              </Link>
              <Link
                href="/ops/outbound/inbox"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Gmail inbox
              </Link>
              <Link
                href="/ops/outbound/schedule"
                className="rounded-full border border-sky-200 px-5 py-3 text-sm font-semibold text-sky-900 transition hover:border-sky-300"
              >
                Scheduled sends
              </Link>
              {targetId ? (
                <Link
                  href="/ops/outbound"
                  className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Clear account scope
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Sender inbox
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {hasConfiguredInbox ? settings.senderEmail : "Not configured yet"}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Sending domain
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {hasConfiguredDomain ? settings.sendingDomain : "No domain set yet"}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Manual send rule
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {settings.manualSendInstructions}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Send filters"
          title="Focus the operator on what actually needs to move"
          description="Ready drafts go first, failed sends get rescued quickly, and half-finished drafts stay visible without crowding the rest of the workflow."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Open messages</p>
            <p className="font-display mt-3 text-4xl leading-none">{fullQueue.length}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Ready now</p>
            <p className="font-display mt-3 text-4xl leading-none">
              {fullQueue.filter((row) => row.sendState === "ready").length}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Need follow-up</p>
            <p className="font-display mt-3 text-4xl leading-none">
              {fullQueue.filter((row) => row.slaState !== "on_track" || row.sendState === "failed").length}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Missing destination</p>
            <p className="font-display mt-3 text-4xl leading-none">
              {fullQueue.filter((row) => !row.recipientEndpoint).length}
            </p>
          </article>
        </div>

        <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Live handoff
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/ops/outbound/schedule"
                className="rounded-full border border-sky-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-sky-900 transition hover:border-sky-300"
              >
                Open schedule board
              </Link>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${infrastructureStatus.badgeClassName}`}
              >
                {infrastructureStatus.label}
              </span>
            </div>
          </div>
          <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
            {infrastructureStatus.note}
          </p>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Sender</p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                {settings.senderName} · {settings.senderEmail || "not configured"}
              </p>
            </div>
            <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Reply path</p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                {settings.replyTo || "not configured"}
              </p>
            </div>
            <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Domain</p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                {settings.sendingDomain || "not configured"}
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
            {settings.manualSendInstructions}
          </p>
        </article>

        <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Work now
            </p>
            <Link
              href={targetId ? `/ops/queue?targetId=${targetId}` : "/ops/queue"}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open review queue
            </Link>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {focusRows.length === 0 ? (
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No outbound items need action right now.
              </p>
            ) : (
              focusRows.map((row) => (
                <Link
                  key={`focus-${row.communicationId}`}
                  href={row.detailHref}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {row.contact}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {row.channel} · {row.sendState} · {row.slaState.replaceAll("_", " ")}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{row.summary}</p>
                  {row.routeWarning ? (
                    <p className="mt-2 text-xs leading-6 text-amber-900">
                      {row.routeWarning}
                    </p>
                  ) : null}
                </Link>
              ))
            )}
          </div>
        </article>

        <div className="mt-8 flex flex-wrap gap-3">
          {filterLinks.map((filterLink) => {
            const isActive = filterLink.key === activeFilter;

            return (
              <Link
                key={filterLink.key}
                href={buildFilterHref(filterLink.key)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[color:var(--foreground)] text-white"
                    : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
                }`}
              >
                {filterLink.label} · {filterLink.value}
              </Link>
            );
          })}
        </div>

        <OutboundBulkActions
          items={prioritizedQueue.map((item) => ({
            scope: item.scope,
            jobId: item.jobId,
            targetId: item.targetId,
            communicationId: item.communicationId,
          }))}
          filterLabel={activeFilterLabel}
          targetName={targetName}
        />

        <div className="mt-10 space-y-5">
          {prioritizedQueue.length === 0 ? (
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No outbound drafts match this filter right now.
              </p>
            </article>
          ) : (
            prioritizedQueue.map((item) => (
              (() => {
                const handoffGuide = buildOutboundHandoffGuide(item, settings);

                return (
              <article key={item.communicationId} className="glass-panel rounded-[1.75rem] p-6">
                <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                  <div className="max-w-4xl">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                        {item.contractor}
                      </p>
                      <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                        {item.scope === "job" ? item.customer : "pre-pilot target"}
                      </span>
                      <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                        {item.channel}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${sendStateStyles[item.sendState]}`}
                      >
                        {item.sendState}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${slaStyles[item.slaState]}`}
                      >
                        {item.slaState.replaceAll("_", " ")}
                      </span>
                    </div>

                    <p className="mt-4 text-sm font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Contact
                    </p>
                    <p className="mt-1 text-base font-semibold leading-7 text-[color:var(--foreground)]">
                      {item.contact}
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      Destination: {item.recipientEndpoint ?? "No email or phone saved yet"}
                    </p>
                    {item.routeQuality ? (
                      <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                        Route quality: {item.routeQuality}
                        {item.routeRecommendation ? ` · Recommended route: ${item.routeRecommendation}` : ""}
                      </p>
                    ) : null}
                    {item.routeWarning ? (
                      <p className="mt-2 rounded-[0.9rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-950">
                        {item.routeWarning}
                      </p>
                    ) : null}

                    {item.subject ? (
                      <>
                        <p className="mt-4 text-sm font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                          Subject
                        </p>
                        <p className="mt-1 text-base font-semibold leading-7 text-[color:var(--foreground)]">
                          {item.subject}
                        </p>
                      </>
                    ) : null}

                    <p className="mt-4 text-sm font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Message
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[color:var(--foreground)]">
                      {item.copyBody}
                    </p>

                    {item.errorMessage ? (
                      <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                        Last issue: {item.errorMessage}
                      </p>
                    ) : null}
                  </div>

                  <div className="w-full max-w-md space-y-4">
                    <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.42] p-4 text-sm text-[color:var(--foreground)]">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                        {item.contextLabel}
                      </p>
                      <p className="mt-3 leading-7">Summary: {item.summary}</p>
                      <p className="mt-2 leading-7">Packet target: {item.packetTarget}</p>
                      <p className="mt-2 leading-7">Assignee: {item.assignee}</p>
                      <p className="mt-2 leading-7">Created: {formatDateTime(item.createdAt)}</p>
                      <p className="mt-2 leading-7">Next touch: {formatDateTime(item.nextTouchAt)}</p>
                    </div>

                    <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.42] p-4 text-sm text-[color:var(--foreground)]">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                        {handoffGuide.title}
                      </p>
                      <p className="mt-3 leading-7">{handoffGuide.launchNote}</p>
                      <div className="mt-4 space-y-2">
                        {handoffGuide.checklist.map((step) => (
                          <p key={step} className="text-sm leading-7 text-[color:var(--foreground)]">
                            {step}
                          </p>
                        ))}
                      </div>
                      <div className="mt-4 space-y-2">
                        {handoffGuide.requirements.map((line) => (
                          <p key={line} className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            {line}
                          </p>
                        ))}
                      </div>
                    </div>

                    <OutboundQueueActions
                      scope={item.scope}
                      jobId={item.jobId}
                      targetId={item.targetId}
                      communicationId={item.communicationId}
                      sendState={item.sendState}
                      subject={item.copySubject}
                      body={item.copyBody}
                      launchHref={item.launchHref}
                      launchLabel={item.launchLabel}
                      errorMessage={item.errorMessage}
                      channel={item.channel}
                      canSendWithGmail={
                        liveOutboundReadiness.liveEmailSendReady && item.channel === "email"
                      }
                    />

                    <Link
                      href={item.detailHref}
                      className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    >
                      {item.detailLabel}
                    </Link>
                  </div>
                </div>
              </article>
                );
              })()
            ))
          )}
        </div>
      </section>
    </main>
  );
}
