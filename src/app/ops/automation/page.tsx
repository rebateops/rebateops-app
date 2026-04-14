import type { Metadata } from "next";
import Link from "next/link";

import { AutomationControlPanel } from "@/components/automation-control-panel";
import { SectionHeading } from "@/components/section-heading";
import {
  getLatestFounderDigest,
  getLatestAgentAuditSummary,
  listReviewCopilotSummaries,
  getWatchdogStatus,
  listApprovalRequiredAutomationEvents,
  listAutomationEvents,
  getAutomationHealthSummary,
  getAutomationState,
} from "@/lib/automation-state";
import { listOutboundQueue } from "@/lib/outbound-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Automation",
  description:
    "Approval-gated autopilot controls, event history, founder digest, and watchdog status for RebateOps.",
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function AutomationPage() {
  const [state, health, approvalQueue, events, latestDigest, latestAudit, watchdogStatus, outboundQueue, reviewCopilotSummaries] = await Promise.all([
    getAutomationState(),
    getAutomationHealthSummary(),
    listApprovalRequiredAutomationEvents(),
    listAutomationEvents(),
    getLatestFounderDigest(),
    getLatestAgentAuditSummary(),
    getWatchdogStatus(),
    listOutboundQueue("all_open"),
    listReviewCopilotSummaries(),
  ]);
  const recentEvents = events.slice(0, 8);
  const outboundPreviewByCommunicationId = Object.fromEntries(
    outboundQueue.map((item) => [
      item.communicationId,
      {
        subject: item.subject,
        body:
          item.body.length > 240
            ? `${item.body.slice(0, 237).trimEnd()}...`
            : item.body,
        detailHref: item.detailHref,
      },
    ]),
  );
  const reviewPreviewByJobId = Object.fromEntries(
    reviewCopilotSummaries.map((summary) => [
      summary.jobId,
      {
        summary: summary.summary,
        confidence: summary.confidence,
        packetIntake: summary.packetIntake,
      },
    ]),
  );

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Automation
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Approval-gated autopilot for replies, packet intake, follow-up, and founder visibility.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board keeps the automation layer honest: visible controls, event history,
                approval gates, digest output, and watchdog alerts in one place.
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
                href="/ops/outbound/inbox"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open Gmail inbox
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Automation
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {health.enabled ? "Enabled" : "Paused"}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Approval queue
              </p>
              <p className="font-display mt-3 text-4xl leading-none">{health.approvalQueueCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Watchdog
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {health.watchdogHealthy ? "Healthy" : `${health.watchdogAlertCount} alert(s)`}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Latest digest
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {health.latestDigestAt ? formatDateTime(health.latestDigestAt) : "Not generated yet"}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <AutomationControlPanel
          state={state}
          approvalQueue={approvalQueue}
          latestDigest={latestDigest}
          latestAudit={latestAudit}
          watchdogStatus={watchdogStatus}
          outboundPreviewByCommunicationId={outboundPreviewByCommunicationId}
          reviewPreviewByJobId={reviewPreviewByJobId}
        />
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-2 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Visibility"
          title="Recent automation output"
          description="The digest and watchdog should make it obvious what the system did, what still needs a human, and what is at risk of silently drifting."
        />

        <div className="mt-10 grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Latest founder digest
            </p>
            {latestDigest ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  Generated {formatDateTime(latestDigest.generatedAt)}
                </p>
                <p className="text-sm leading-7 text-[color:var(--foreground)]">
                  Digest delivery: {latestDigest.deliveryStatus ?? "pending"}
                  {latestDigest.deliveredAt ? ` · delivered ${formatDateTime(latestDigest.deliveredAt)}` : ""}
                </p>
                {latestDigest.deliveryError ? (
                  <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-7 text-rose-900">
                    Delivery issue: {latestDigest.deliveryError}
                  </p>
                ) : null}
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Replies</p>
                    <p className="font-display mt-3 text-3xl leading-none">{latestDigest.repliesReceived}</p>
                  </div>
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Packet imports</p>
                    <p className="font-display mt-3 text-3xl leading-none">{latestDigest.packetExamplesImported}</p>
                  </div>
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Jobs waiting</p>
                    <p className="font-display mt-3 text-3xl leading-none">{latestDigest.jobsAwaitingProofDecision}</p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Follow-ups prepared
                    </p>
                    <p className="font-display mt-3 text-3xl leading-none">
                      {latestDigest.followupsPreparedToday}
                    </p>
                  </div>
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Follow-ups suppressed
                    </p>
                    <p className="font-display mt-3 text-3xl leading-none">
                      {latestDigest.followupsSuppressedToday}
                    </p>
                  </div>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Urgent blockers
                  </p>
                  <div className="mt-3 space-y-2">
                    {latestDigest.urgentAlerts.length === 0 ? (
                      <p className="text-sm leading-7 text-emerald-800">No urgent alerts are active.</p>
                    ) : (
                      latestDigest.urgentAlerts.map((alert) => (
                        <p key={alert.id} className="text-sm leading-7 text-[color:var(--foreground)]">
                          {alert.message}
                        </p>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Stale approvals
                  </p>
                  <div className="mt-3 space-y-2">
                    {latestDigest.staleApprovals.length === 0 ? (
                      <p className="text-sm leading-7 text-emerald-800">
                        No approval items are aging out yet.
                      </p>
                    ) : (
                      latestDigest.staleApprovals.map((item) => (
                        <p key={item.eventId} className="text-sm leading-7 text-[color:var(--foreground)]">
                          {item.summary} Waiting about {item.ageHours} hour(s).
                        </p>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Suppressed follow-ups
                  </p>
                  <div className="mt-3 space-y-2">
                    {latestDigest.suppressedFollowups.length === 0 ? (
                      <p className="text-sm leading-7 text-emerald-800">
                        No follow-ups were suppressed in the latest digest window.
                      </p>
                    ) : (
                      latestDigest.suppressedFollowups.map((item, index) => (
                        <p
                          key={`${item.targetId ?? item.targetName}-${index}`}
                          className="text-sm leading-7 text-[color:var(--foreground)]"
                        >
                          {item.targetName}: {item.reason}
                        </p>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Jobs needing attention
                  </p>
                  <div className="mt-3 space-y-2">
                    {latestDigest.jobsNeedingAttention.length === 0 ? (
                      <p className="text-sm leading-7 text-emerald-800">
                        No jobs or packet-intake failures need attention right now.
                      </p>
                    ) : (
                      latestDigest.jobsNeedingAttention.map((item) => (
                        <p key={`${item.jobId}-${item.customer}`} className="text-sm leading-7 text-[color:var(--foreground)]">
                          {item.customer}: {item.reason}
                          {item.assignedTo ? ` Owner ${item.assignedTo}.` : ""}
                        </p>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Latest automation audit
                  </p>
                  {latestAudit ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm leading-7 text-[color:var(--foreground)]">
                        Generated {formatDateTime(latestAudit.generatedAt)}
                      </p>
                      <p className="text-sm leading-7 text-[color:var(--muted)]">
                        Latest repo-native automation audit summary is saved in the runtime audit batch.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                      No automation audit batch has been completed yet.
                    </p>
                  )}
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Learning recommendations
                  </p>
                  <div className="mt-3 space-y-2">
                    {(latestDigest.learningRecommendations ?? []).length === 0 ? (
                      <p className="text-sm leading-7 text-[color:var(--muted)]">
                        Not enough signal yet for a recommendation.
                      </p>
                    ) : (
                      latestDigest.learningRecommendations?.map((recommendation) => (
                        <p key={recommendation} className="text-sm leading-7 text-[color:var(--foreground)]">
                          {recommendation}
                        </p>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                No founder digest exists yet. Generate one from the control panel once the first automation cycle runs.
              </p>
            )}
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Recent events
            </p>
            <div className="mt-4 space-y-3">
              {recentEvents.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No automation events are recorded yet.
                </p>
              ) : (
                recentEvents.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.66] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {event.type.replaceAll("_", " ")}
                      </p>
                      <span className="rounded-full border border-black/[0.08] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                        {event.status.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                      {event.inputSummary}
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {event.resultSummary}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                      {formatDateTime(event.executedAt ?? event.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
