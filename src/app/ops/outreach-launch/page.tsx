import type { Metadata } from "next";
import Link from "next/link";

import { CreateTargetOutreachDraftButton } from "@/components/create-target-outreach-draft-button";
import { OutboundSchedulePanel } from "@/components/outbound-schedule-panel";
import { OutreachLaunchControls } from "@/components/outreach-launch-controls";
import { SectionHeading } from "@/components/section-heading";
import { StatusPill } from "@/components/status-pill";
import { getAutomationLaunchSummary } from "@/lib/automation-runner";
import {
  getScheduledOutboundSystemStatus,
  listScheduledOutboundBatches,
} from "@/lib/outbound-schedule";
import {
  getOutreachLaunchChecklistMeta,
  getOutreachLaunchState,
} from "@/lib/outreach-launch";

export const metadata: Metadata = {
  title: "Outreach Launch",
  description:
    "Frozen first-wave launch control center for RebateOps packet-example outreach.",
};

export const dynamic = "force-dynamic";

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusTone(value: string) {
  if (value === "completed") {
    return "live" as const;
  }

  if (value === "review_ready") {
    return "next" as const;
  }

  if (value === "sending") {
    return "next" as const;
  }

  return "next" as const;
}

function sendStateLabel(value: "draft" | "ready" | "manual" | "failed" | "sent" | null) {
  if (!value) {
    return "No request_examples draft yet";
  }

  if (value === "draft") {
    return "Draft saved";
  }

  if (value === "ready") {
    return "Draft ready";
  }

  if (value === "manual") {
    return "Manual send";
  }

  if (value === "failed") {
    return "Send failed";
  }

  return "Sent";
}

function sendStateClass(value: "draft" | "ready" | "manual" | "failed" | "sent" | null) {
  if (value === "sent") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (value === "failed") {
    return "bg-rose-100 text-rose-800";
  }

  if (value === "ready") {
    return "bg-sky-100 text-sky-800";
  }

  if (value === "draft") {
    return "bg-slate-200 text-slate-700";
  }

  if (value === "manual") {
    return "bg-amber-100 text-amber-900";
  }

  return "bg-slate-200 text-slate-700";
}

export default async function OutreachLaunchPage() {
  const [state, scheduledBatches, scheduledSystemStatus, automationSummary] = await Promise.all([
    getOutreachLaunchState(),
    listScheduledOutboundBatches(),
    getScheduledOutboundSystemStatus(),
    getAutomationLaunchSummary(),
  ]);
  const checklistMeta = getOutreachLaunchChecklistMeta();
  const checklistGroups = [
    {
      title: "Pre-send checklist",
      description:
        "Do these before the first live send so the wave is clean and reviewable.",
      items: [
        {
          id: "reviewedTargets" as const,
          label: checklistMeta.reviewedTargets.label,
        },
        {
          id: "checkedDrafts" as const,
          label: checklistMeta.checkedDrafts.label,
        },
        {
          id: "verifiedMailboxDeliverability" as const,
          label: checklistMeta.verifiedMailboxDeliverability.label,
        },
        {
          id: "approvedCommercialWording" as const,
          label: checklistMeta.approvedCommercialWording.label,
        },
        {
          id: "approvedClaimsBoundary" as const,
          label: checklistMeta.approvedClaimsBoundary.label,
        },
      ],
    },
    {
      title: "During-send checklist",
      description:
        "Keep the first wave stable and comparable while the emails go out.",
      items: [
        {
          id: "sentInOneSession" as const,
          label: checklistMeta.sentInOneSession.label,
        },
        {
          id: "keptTemplateStable" as const,
          label: checklistMeta.keptTemplateStable.label,
        },
      ],
    },
    {
      title: "Post-send checklist",
      description:
        "Use the inbox and docs-review lanes as the source of truth once replies arrive.",
      items: [
        {
          id: "triagedRepliesInApp" as const,
          label: checklistMeta.triagedRepliesInApp.label,
        },
        {
          id: "importedPacketAttachments" as const,
          label: checklistMeta.importedPacketAttachments.label,
        },
        {
          id: "loggedWrongContacts" as const,
          label: checklistMeta.loggedWrongContacts.label,
        },
        {
          id: "promotedRealInterestOnly" as const,
          label: checklistMeta.promotedRealInterestOnly.label,
        },
      ],
    },
  ];

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-10 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Outreach launch
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Freeze the first 10 targets, keep the ask stable, and learn from the replies.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board keeps the first live email wave intentionally small.
                The goal is to capture real contractor responses, packet-example
                materials, and objections without losing attribution or operator
                discipline.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to ops
              </Link>
              <Link
                href="/ops/targets?stage=send_batch"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open first-send queue
              </Link>
              <Link
                href="/ops/outbound/inbox"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open reply inbox
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <StatusPill status={statusTone(state.status)}>
              {state.status.replaceAll("_", " ")}
            </StatusPill>
            <span className="rounded-full bg-white/[0.72] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
              frozen {formatDateTime(state.launch.frozenAt)}
            </span>
            <span className="rounded-full bg-white/[0.72] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
              {state.launch.channel} only
            </span>
            <span className="rounded-full bg-white/[0.72] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
              manual approval + live Gmail
            </span>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-6 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Wave status"
          title="One frozen wave, one sequence, one clean review standard"
          description="The system keeps Gmail send-state as the source of truth, uses the inbox triage lane for replies, and only promotes real interest into walkthrough or pilot motion."
        />

        <div className="mt-8 grid gap-4 md:grid-cols-3 xl:grid-cols-4">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Frozen targets
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.launch.frozenTargets.length}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Emails sent
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.emailsSent}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Replies received
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.repliesReceived}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Checklist asks
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.checklistRequests}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Packet examples
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.packetExampleReplies}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Wrong contact
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.wrongContactReplies}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              No fit
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.noFitReplies}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Walkthrough-worthy
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {state.metrics.walkthroughWorthyConversations}
            </p>
          </article>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              System checks
            </p>
            <div className="mt-4 space-y-3 text-sm leading-7 text-[color:var(--foreground)]">
              <p>
                Gmail live send:{" "}
                <span className="font-semibold">
                  {state.systemChecks.liveEmailSendReady
                    ? `ready${state.systemChecks.connectedEmail ? ` (${state.systemChecks.connectedEmail})` : ""}`
                    : "not ready"}
                </span>
              </p>
              <p>
                Sender / inbox match:{" "}
                <span className="font-semibold">
                  {state.systemChecks.senderMatchesConnectedEmail ? "matched" : "not matched"}
                </span>
              </p>
              <p>
                Configured sender:{" "}
                <span className="font-semibold">
                  {state.systemChecks.configuredSenderEmail || "missing"}
                </span>
              </p>
              <p>
                Branded send:{" "}
                <span className="font-semibold">
                  {state.systemChecks.brandedSendReady
                    ? "configured in-app"
                    : "sender identity or domain incomplete"}
                </span>
              </p>
              <p>
                Mailbox deliverability:{" "}
                <span className="font-semibold">
                  {state.systemChecks.deliverabilityVerification === "verified"
                    ? "verified with recorded header evidence"
                    : state.systemChecks.deliverabilityVerification === "configured_unverified"
                      ? "configured in-app, not externally verified"
                      : "not configured in-app yet"}
                </span>
              </p>
              <p>
                Automation runner:{" "}
                <span className="font-semibold">
                  {scheduledSystemStatus.runnerMode === "cloud" ? "cloud" : "local"} ·{" "}
                  {scheduledSystemStatus.runnerLoaded
                    ? scheduledSystemStatus.runnerLastHeartbeatAt
                      ? `healthy (${formatDateTime(scheduledSystemStatus.runnerLastHeartbeatAt)})`
                      : "loaded"
                    : "not loaded"}
                </span>
              </p>
              <p>
                First-wave drafts:{" "}
                <span className="font-semibold">
                  {state.systemChecks.firstWaveDraftCoverageReady
                    ? "complete"
                    : `${state.systemChecks.missingFirstWaveDraftCount} missing`}
                </span>
              </p>
              <p>
                Frozen wave:{" "}
                <span className="font-semibold">
                  {state.systemChecks.frozenWaveReady
                    ? `${state.launch.frozenTargets.length} targets locked`
                    : "incomplete"}
                </span>
              </p>
              <p>
                Reply playbooks:{" "}
                <span className="font-semibold">
                  {state.systemChecks.replyPlaybooksReady ? "visible in inbox" : "not ready"}
                </span>
              </p>
              <p>
                Attachment import:{" "}
                <span className="font-semibold">
                  {state.systemChecks.attachmentImportReady
                    ? "review-job path ready"
                    : "not ready"}
                </span>
              </p>
              <p>
                Packet rehearsal:{" "}
                <span className="font-semibold">
                  {state.systemChecks.packetIntakeRehearsed
                    ? `passed${state.systemChecks.lastLaunchValidationAt ? ` (${formatDateTime(state.systemChecks.lastLaunchValidationAt)})` : ""}`
                    : "not yet validated"}
                </span>
              </p>
              <p>
                First-live-packet rehearsal:{" "}
                <span className="font-semibold">
                  {state.systemChecks.firstLivePacketRehearsed
                    ? `passed${state.systemChecks.lastLaunchValidationAt ? ` (${formatDateTime(state.systemChecks.lastLaunchValidationAt)})` : ""}`
                    : "not yet validated"}
                </span>
              </p>
              <p>
                Automation health:{" "}
                <span className="font-semibold">
                  {automationSummary.watchdogHealthy
                    ? automationSummary.approvalQueueCount > 0
                      ? `healthy with ${automationSummary.approvalQueueCount} approval item(s)`
                      : "healthy"
                    : `${automationSummary.watchdogAlertCount} active alert(s)`}
                </span>
              </p>
            </div>

            <div className="mt-5 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.72] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                Send gate
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                {state.preSendReady
                  ? "The first wave is fully cleared for live send. Use the scheduler below to time the frozen batches, or send manually from the outbound queue if you want to stay fully hands-on."
                  : "Keep the wave frozen until the pre-send checks, mailbox verification, wording approvals, and the packet-intake rehearsal are all explicitly cleared."}
              </p>
              <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                This board now treats inbox / sender alignment, external mailbox verification,
                wording approvals, first-wave draft coverage, and first-live-packet rehearsal as
                real launch gates, not informal reminders.
              </p>
              <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                Automation health is surfaced here as an operational warning layer, so stale approvals or watchdog alerts stay visible even when the core pre-send gates are green.
              </p>
            </div>
          </article>

          <OutreachLaunchControls
            checklist={state.launch.checklist}
            checklistGroups={checklistGroups}
            disableRefresh={state.metrics.emailsSent > 0}
          />
        </div>

        <div className="mt-6">
          <OutboundSchedulePanel
            items={state.waveItems.map((item) => ({
              selectionKey: item.targetId,
              scope: "target" as const,
              targetId: item.targetId,
              targetName: item.targetName,
              customerLabel: item.targetName,
              contactName: item.contactName,
              recipientEndpoint: item.recipientEndpoint,
              sendState: item.currentCommunication?.sendState ?? null,
              communicationId: item.currentCommunication?.communicationId ?? null,
              subject: item.currentCommunication?.subject ?? undefined,
              bodyPreview: item.currentCommunication?.summary ?? undefined,
              detailHref: item.detailHref,
            }))}
            batches={scheduledBatches}
            systemStatus={scheduledSystemStatus}
            defaultCreatedBy="Cameron Sprenger"
            showWaveShortcuts
          />
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-8 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Frozen wave"
          title="Top 10 email-ready contractors, locked for the first live run"
          description="These rows are frozen so send-state and replies can be reviewed cleanly. Drafts still happen through the existing target/outbound workflow, and replies still flow back through the Gmail inbox triage lane."
        />

        <div className="mt-8 grid gap-5 xl:grid-cols-2">
          {state.waveItems.map((item) => (
            <article key={item.targetId} className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {item.targetName}
                  </p>
                  <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                    {item.contactName} · {item.recipientEndpoint}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-700">
                    {item.priorityBand.replaceAll("_", " ")}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${sendStateClass(
                      item.currentCommunication?.sendState ?? null,
                    )}`}
                  >
                    {sendStateLabel(item.currentCommunication?.sendState ?? null)}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                {item.biggestBlocker}
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                {item.reason}
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.72] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Snapshot
                  </p>
                  <div className="mt-2 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
                    <p>Frozen stage: {item.targetStage}</p>
                    <p>Current stage: {item.currentStage}</p>
                    <p>Batch score: {item.score}</p>
                    {item.currentCommunication ? (
                      <p className="text-[color:var(--muted)]">
                        Existing staged outreach is already present, so treat the score as historical
                        context only.
                      </p>
                    ) : null}
                    {item.currentCommunication ? (
                      <p>
                        Draft created: {formatDateTime(item.currentCommunication.createdAt)}
                      </p>
                    ) : null}
                    <p>
                      Replies: {item.responseCount}
                      {item.latestReplyLabel ? ` · latest ${item.latestReplyLabel}` : ""}
                    </p>
                  </div>
                </div>

                <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.72] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Readiness notes
                  </p>
                  <div className="mt-2 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {item.readinessNotes.map((note, index) => (
                      <p key={`${item.targetId}-readiness-${index}`}>{note}</p>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-start gap-3">
                {!item.currentCommunication ? (
                  <CreateTargetOutreachDraftButton
                    targetId={item.targetId}
                    targetName={item.targetName}
                    currentStage={item.targetStage}
                    contactName={item.contactName}
                    recipientEndpoint={item.recipientEndpoint}
                    preferredChannel="email"
                    biggestBlocker={item.biggestBlocker}
                    whyFit={item.whyFit}
                    step="request_examples"
                    label="Create launch draft"
                  />
                ) : null}
                <Link
                  href={item.detailHref}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open target
                </Link>
                <Link
                  href={item.outboundHref}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open outbound
                </Link>
                <Link
                  href={item.inboxHref}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open inbox
                </Link>
                {item.reviewJobHref ? (
                  <Link
                    href={item.reviewJobHref}
                    className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    Open review job
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-8 sm:px-8 lg:px-12">
        <div className="glass-panel rounded-[1.75rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
            Review standard
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.72] p-4">
              <p className="text-sm font-semibold text-[color:var(--foreground)]">
                What to judge after the first 10 sends
              </p>
              <div className="mt-3 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
                <p>Which subject and body pattern triggered the cleanest replies.</p>
                <p>Whether the packet-example ask is too broad or too narrow.</p>
                <p>Whether the inbox reply lane handled the first conversations without friction.</p>
                <p>Whether imported files created useful internal proof in docs review.</p>
              </div>
            </div>
            <div className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.72] p-4">
              <p className="text-sm font-semibold text-[color:var(--foreground)]">
                Guardrails for wave one
              </p>
              <div className="mt-3 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
                <p>No SMS or call mixed into the first batch.</p>
                <p>No automatic follow-up timer or sequence engine.</p>
                <p>No pilot-offer send until a walkthrough or clear interest exists.</p>
                <p>No second wave until this one has enough reply data to learn from.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
