import type { Metadata } from "next";
import Link from "next/link";

import { GmailConnectionPanel } from "@/components/gmail-connection-panel";
import { GmailMessageActions } from "@/components/gmail-message-actions";
import { SectionHeading } from "@/components/section-heading";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import {
  filterEnrichedGmailInboxMessages,
  listEnrichedGmailInboxMessages,
  type GmailInboxFilter,
} from "@/lib/gmail-inbox";
import { buildInboxReplyPlaybook } from "@/lib/inbox-reply-playbooks";
import { getOutboundSettings } from "@/lib/outbound-store";
import { listTargets } from "@/lib/target-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Gmail Inbox",
  description:
    "Unread Gmail inbox triage for RebateOps pilot email responses and operator handoff.",
};

type PageProps = {
  searchParams?: Promise<{
    filter?: string;
  }>;
};

function normalizeFilter(value?: string): GmailInboxFilter {
  if (
    value === "matched" ||
    value === "unmatched" ||
    value === "attachments" ||
    value === "packet_examples" ||
    value === "checklist_request" ||
    value === "interested" ||
    value === "needs_review"
  ) {
    return value;
  }

  return "all";
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatAutopilotDecisionLine(confidence: number, proposedAction: string, requiresApproval: boolean) {
  return `Confidence ${Math.round(confidence * 100)}% · proposed action ${proposedAction.replaceAll("_", " ")}${requiresApproval ? " · approval required" : " · ready for internal automation path"}`;
}

export default async function GmailInboxPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeFilter = normalizeFilter(resolvedSearchParams?.filter);
  const [settings, connection, targets] = await Promise.all([
    getOutboundSettings(),
    getGmailConnection(),
    listTargets(),
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  let allInbox: Awaited<ReturnType<typeof listEnrichedGmailInboxMessages>> = [];
  let inboxLoadError: string | null = null;

  if (gmailStatus.isConnected) {
    try {
      allInbox = await listEnrichedGmailInboxMessages({ maxResults: 30, unreadOnly: false });
    } catch (error) {
      allInbox = [];
      inboxLoadError =
        error instanceof Error
          ? error.message
          : "RebateOps could not load Gmail threads right now.";
    }
  }

  const inbox = filterEnrichedGmailInboxMessages(allInbox, activeFilter);
  const focusMessage =
    filterEnrichedGmailInboxMessages(allInbox, "attachments")[0] ??
    filterEnrichedGmailInboxMessages(allInbox, "interested")[0] ??
    filterEnrichedGmailInboxMessages(allInbox, "checklist_request")[0] ??
    allInbox[0] ??
    null;
  const filters = [
    { id: "all", label: "All", count: allInbox.length },
    {
      id: "matched",
      label: "Matched",
      count: filterEnrichedGmailInboxMessages(allInbox, "matched").length,
    },
    {
      id: "unmatched",
      label: "Unmatched",
      count: filterEnrichedGmailInboxMessages(allInbox, "unmatched").length,
    },
    {
      id: "attachments",
      label: "Has attachments",
      count: filterEnrichedGmailInboxMessages(allInbox, "attachments").length,
    },
    {
      id: "packet_examples",
      label: "Packet examples",
      count: filterEnrichedGmailInboxMessages(allInbox, "packet_examples").length,
    },
    {
      id: "checklist_request",
      label: "Checklist ask",
      count: filterEnrichedGmailInboxMessages(allInbox, "checklist_request").length,
    },
    {
      id: "interested",
      label: "Interested",
      count: filterEnrichedGmailInboxMessages(allInbox, "interested").length,
    },
    {
      id: "needs_review",
      label: "Needs review",
      count: filterEnrichedGmailInboxMessages(allInbox, "needs_review").length,
    },
  ] as const;
  const targetOptions = targets
    .map((target) => ({
      id: target.id,
      name: target.name,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
  const preparedInbox = inbox.map((message) => {
    const matchedTarget =
      message.matchedTargetId
        ? targets.find((target) => target.id === message.matchedTargetId) ?? null
        : null;
    const replyPlaybook = buildInboxReplyPlaybook({
      category: message.replyCategory,
      message: {
        fromName: message.fromName,
        fromEmail: message.fromEmail,
      },
      target: matchedTarget
        ? {
            name: matchedTarget.name,
            whyFit: matchedTarget.whyFit,
            utilityTerritory:
              matchedTarget.leadQualification?.utilityTerritory ??
              matchedTarget.defaultUtilityTerritory,
            teamSize: matchedTarget.leadQualification?.teamSize,
            monthlyHeatPumpJobs: matchedTarget.leadQualification?.monthlyHeatPumpJobs,
            biggestBlocker: matchedTarget.leadQualification?.biggestBlocker,
          }
        : null,
    });

    return {
      message,
      matchedTarget,
      replyPlaybook,
    };
  });

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        {inboxLoadError ? (
          <article className="mb-6 rounded-[1.25rem] border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
            Gmail inbox load failed: {inboxLoadError} Open outbound settings, reconnect Gmail if needed, then refresh this page.
          </article>
        ) : null}
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Gmail inbox
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Keep pilot email replies inside the same operator surface.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This is a lightweight inbox lens for pilot follow-up. It is here to keep triage,
                archive, and reply awareness close to the outbound queue without pretending to be a
                full email client.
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
                href="/ops/outbound/settings"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Gmail settings
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Connection"
          title="Gmail status and inbox triage"
          description="Unread threads come first, but the operator can still review the recent inbox without leaving the RebateOps workflow."
        />

        <div className="mt-10 space-y-6">
          <GmailConnectionPanel
            status={gmailStatus}
            loginHint={settings.senderEmail || connection.connectedEmail || undefined}
          />

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  First live packet checklist
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  Use this before you treat any reply as a real packet intake.
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {[
                    "Confirm the target match before logging packet examples.",
                    "Only medium or low-confidence matches should need manual confirmation.",
                    "Imported files should report importStatus and open into a review job.",
                    "Each imported file should show its Gmail-origin source note.",
                    "Rejecting live proof must include a reason code.",
                    "Accepting live proof with pending suggestions should be deliberate, not silent.",
                  ].map((item) => (
                    <p
                      key={item}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--muted)]"
                    >
                      {item}
                    </p>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/ops/docs-review?filter=pending_validation"
                  className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  Open docs review
                </Link>
                <Link
                  href="/ops/playbook"
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open playbook
                </Link>
              </div>
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            {focusMessage ? (
              <div className="mb-5 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.7] p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                  Focus now
                </p>
                <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                  {focusMessage.subject}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {focusMessage.recommendedAction}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  <span>{focusMessage.replyCategoryLabel}</span>
                  <span>autopilot {focusMessage.autopilotStatus.replaceAll("_", " ")}</span>
                  {focusMessage.attachmentCount > 0 ? (
                    <span>{focusMessage.attachmentCount} attachment{focusMessage.attachmentCount === 1 ? "" : "s"}</span>
                  ) : null}
                  {focusMessage.matchedTargetName ? <span>{focusMessage.matchedTargetName}</span> : null}
                  <span>match {focusMessage.matchConfidence}</span>
                </div>
                <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                  {focusMessage.matchExplanation}
                </p>
                <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                  {formatAutopilotDecisionLine(
                    focusMessage.autopilotDecision.confidence,
                    focusMessage.autopilotDecision.proposedAction,
                    focusMessage.autopilotDecision.requiresApproval,
                  )}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Recent inbox
              </p>
              <span className="rounded-full bg-white/[0.65] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                {inbox.length} thread{inbox.length === 1 ? "" : "s"}
              </span>
            </div>

            {!gmailStatus.isConnected ? (
              <p className="mt-5 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--muted)]">
                Connect Gmail from the settings view first to load inbox threads here.
              </p>
            ) : inbox.length === 0 ? (
              <p className="mt-5 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--muted)]">
                No inbox threads available right now.
              </p>
            ) : (
              <div className="mt-5">
                <div className="mb-5 flex flex-wrap gap-2">
                  {filters.map((filter) => {
                    const isActive = filter.id === activeFilter;
                    const href =
                      filter.id === "all"
                        ? "/ops/outbound/inbox"
                        : `/ops/outbound/inbox?filter=${filter.id}`;

                    return (
                      <Link
                        key={filter.id}
                        href={href}
                        className={`rounded-full px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition ${
                          isActive
                            ? "bg-[color:var(--foreground)] text-white"
                            : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
                        }`}
                      >
                        {filter.label} · {filter.count}
                      </Link>
                    );
                  })}
                </div>
                <div className="grid gap-4">
                {preparedInbox.map(({ message, matchedTarget, replyPlaybook }) => (
                  <div
                    key={message.id}
                    className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2">
                          {message.unread ? (
                            <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                              Unread
                            </span>
                          ) : null}
                          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            {formatDateTime(message.internalDate)}
                          </p>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                          {message.subject}
                        </p>
                        <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                          From: {message.from}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className="rounded-full bg-slate-200 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-700">
                            {message.replyCategoryLabel}
                          </span>
                          {message.matchedTargetStage ? (
                            <span className="rounded-full bg-sky-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-800">
                              {message.matchedTargetStage}
                            </span>
                          ) : null}
                          {message.attachmentCount > 0 ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-800">
                              {message.attachmentCount} attachment{message.attachmentCount === 1 ? "" : "s"}
                            </span>
                          ) : null}
                          {message.matchedTargetName ? (
                            <Link
                              href={`/ops/targets/${message.matchedTargetId}`}
                              className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-900"
                            >
                              Matched: {message.matchedTargetName}
                            </Link>
                          ) : (
                            <span className="rounded-full bg-rose-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-rose-800">
                              No target match
                            </span>
                          )}
                          <span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            match {message.matchConfidence}
                          </span>
                          <span className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            autopilot {message.autopilotStatus.replaceAll("_", " ")}
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                          {message.snippet}
                        </p>
                        <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                          {message.matchExplanation}
                        </p>
                        {matchedTarget ? (
                          <div className="mt-3 rounded-[1rem] border border-black/[0.06] bg-white/[0.55] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                              Target memory
                            </p>
                            <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                              {matchedTarget.latestReplySummary || "No prior reply memory saved yet."}
                            </p>
                            <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                              Pilot likelihood {matchedTarget.pilotLikelihood ?? "low"}
                              {matchedTarget.needsFounderReview ? " · founder review flagged" : ""}
                            </p>
                            {matchedTarget.recommendedNextStep ? (
                              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                                Recommended next step: {matchedTarget.recommendedNextStep}
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                        <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                          {message.recommendedAction}
                        </p>
                        <div className="mt-3 rounded-[1rem] border border-black/[0.06] bg-white/[0.55] p-4">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            Autopilot decision
                          </p>
                          <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                            {message.autopilotDecision.category === "packet_examples"
                              ? "This looks like packet examples and should stay inside the approval-gated intake flow."
                              : message.autopilotDecision.category === "checklist_request"
                                ? "This looks like a checklist request, so RebateOps can prepare the checklist draft without sending it."
                                : message.autopilotDecision.category === "interested"
                                  ? "This looks interested, so the next response should be drafted and approved by a human."
                                  : message.autopilotDecision.category === "wrong_contact"
                                    ? "This looks like a wrong-contact reply and should be logged without adding follow-up pressure."
                                    : message.autopilotDecision.category === "not_interested"
                                      ? "This looks like a no-fit reply and should be logged without continuing outbound follow-up."
                                      : "This thread still needs a human review before RebateOps should do anything else."}
                          </p>
                          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                            {message.autopilotDecision.reasoningSummary}
                          </p>
                          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            {formatAutopilotDecisionLine(
                              message.autopilotDecision.confidence,
                              message.autopilotDecision.proposedAction,
                              message.autopilotDecision.requiresApproval,
                            )}
                          </p>
                        </div>
                        {message.recentContext.length > 0 ? (
                          <div className="mt-4 rounded-[1rem] border border-black/[0.06] bg-white/[0.55] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                              Recent account context
                            </p>
                            <div className="mt-2 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
                              {message.recentContext.map((item, index) => (
                                <p key={`${message.id}-context-${index}`}>{item}</p>
                              ))}
                            </div>
                            {message.linkedJobCount > 0 ? (
                              <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                                {message.linkedJobCount} linked job{message.linkedJobCount === 1 ? "" : "s"} in product
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                        {replyPlaybook.length > 0 ? (
                          <div className="mt-4 rounded-[1rem] border border-black/[0.06] bg-white/[0.6] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                              Reply playbook
                            </p>
                            <div className="mt-3 space-y-4">
                              {replyPlaybook.map((playbook, index) => (
                                <div key={`${message.id}-playbook-${index}`} className="space-y-2">
                                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                                    {playbook.label}
                                  </p>
                                  <p className="text-sm leading-7 text-[color:var(--muted)]">
                                    {playbook.nextAction}
                                  </p>
                                  {playbook.subject ? (
                                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                                      Subject: {playbook.subject}
                                    </p>
                                  ) : null}
                                  <p className="rounded-[0.9rem] border border-black/[0.06] bg-white/[0.7] px-3 py-3 text-sm leading-7 text-[color:var(--foreground)]">
                                    {playbook.body}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-start gap-2">
                        {message.reviewJobHref ? (
                          <Link
                            href={message.reviewJobHref}
                            className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                          >
                            Open review job
                          </Link>
                        ) : null}
                        <a
                          href={message.openHref}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          Open in Gmail
                        </a>
                      </div>
                    </div>
                    <GmailMessageActions
                      messageId={message.id}
                      targetId={message.matchedTargetId}
                      reviewJobHref={message.reviewJobHref}
                      hasAttachments={message.attachmentCount > 0}
                      matchConfidence={message.matchConfidence}
                      matchExplanation={message.matchExplanation}
                      matchedTargetName={message.matchedTargetName}
                      targetOptions={targetOptions}
                    />
                  </div>
                ))}
                </div>
              </div>
            )}
          </article>
        </div>
      </section>
    </main>
  );
}
