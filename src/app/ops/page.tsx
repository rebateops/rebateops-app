import type { Metadata } from "next";
import Link from "next/link";
import { ConvertTargetToPilotButton } from "@/components/convert-target-to-pilot-button";
import { CreateTargetOutreachDraftButton } from "@/components/create-target-outreach-draft-button";
import { SectionHeading } from "@/components/section-heading";
import { StatusPill } from "@/components/status-pill";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { buildInboundLeadSummaries } from "@/lib/inbound-leads";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutboundSettings } from "@/lib/outbound-store";
import { listOutboundQueue } from "@/lib/outbound-store";
import { listEvaluatedJobs, listUploadRequests } from "@/lib/rebate-store";
import {
  agentTeam,
  backlog,
  humanGates,
  sources,
  updatedAt,
} from "@/lib/site-data";
import { buildTargetCloseSummary } from "@/lib/target-close";
import { buildTargetCockpitSummary } from "@/lib/target-insights";
import { getBestTargetContactRoute } from "@/lib/target-contact-routing";
import { getDisplayInternalOwner } from "@/lib/target-ownership";
import { listTargets } from "@/lib/target-store";
import { getUploadRequestStatus } from "@/lib/upload-request-status";

export const metadata: Metadata = {
  title: "Ops",
  description:
    "Internal command center for the autonomous agent team building RebateOps.",
};

export const dynamic = "force-dynamic";

const blockedStatuses = new Set([
  "awaiting_docs",
  "invoice_incomplete",
  "identity_mismatch",
  "needs_correction",
]);

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function isGoLiveSoon(value?: string) {
  if (!value) {
    return false;
  }

  const now = Date.now();
  const dueAt = new Date(value).getTime();
  return dueAt >= now && dueAt - now <= 7 * 24 * 60 * 60 * 1000;
}

function confidenceBadgeClass(value: string) {
  if (value === "pilot-live blocked") {
    return "bg-rose-100 text-rose-800";
  }

  if (value === "pilot-ready pending human gates") {
    return "bg-amber-100 text-amber-900";
  }

  return "bg-emerald-100 text-emerald-800";
}

function closePriority(value: string) {
  if (value === "pilot-live blocked") {
    return 3;
  }

  if (value === "pilot-ready pending human gates") {
    return 2;
  }

  return 1;
}

export default async function OpsPage() {
  const [targets, jobs, outboundQueue, requests, outboundSettings, gmailConnection, launchState] = await Promise.all([
    listTargets(),
    listEvaluatedJobs(),
    listOutboundQueue("all_open"),
    listUploadRequests(),
    getOutboundSettings(),
    getGmailConnection(),
    getOutreachLaunchState(),
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection: gmailConnection,
    senderEmail: outboundSettings.senderEmail,
    replyTo: outboundSettings.replyTo,
    sendingDomain: outboundSettings.sendingDomain,
  });
  const outboundInfrastructureReady = getLiveOutboundReadiness(
    outboundSettings,
    gmailStatus,
  ).liveEmailSendReady;
  const inboundLeads = buildInboundLeadSummaries(targets);
  const blockedJobs = jobs
    .filter((job) => blockedStatuses.has(job.status))
    .sort(
      (left, right) =>
        new Date(left.ownership.nextTouchAt).getTime() -
        new Date(right.ownership.nextTouchAt).getTime(),
    );
  const readyOutbound = outboundQueue
    .filter((row) => row.sendState === "ready")
    .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());
  const failedOutbound = outboundQueue.filter((row) => row.sendState === "failed");
  const activePilots = targets.filter((target) => target.stage === "pilot");
  const goLiveTargets = [...targets]
    .filter((target) => target.goLiveTargetAt)
    .sort(
      (left, right) =>
        new Date(left.goLiveTargetAt ?? 0).getTime() -
        new Date(right.goLiveTargetAt ?? 0).getTime(),
    );
  const accountSummaries = targets
    .map((target) => {
      const linkedJobs = jobs.filter(
        (job) => job.targetId === target.id || target.exampleJobIds.includes(job.id),
      );
      const targetOutbound = outboundQueue.filter((row) => row.targetId === target.id);
      const targetRequests = requests.filter((request) => request.targetId === target.id);
      const cockpit = buildTargetCockpitSummary(target, linkedJobs, targetOutbound, targetRequests);
      const close = buildTargetCloseSummary({
        target,
        linkedJobs,
        cockpit,
        requests: targetRequests,
        outboundInfrastructureReady,
        launchApprovals: {
          mailboxDeliverabilityVerified: launchState.launch.checklist.verifiedMailboxDeliverability,
          commercialWordingApproved: launchState.launch.checklist.approvedCommercialWording,
          claimsBoundaryApproved: launchState.launch.checklist.approvedClaimsBoundary,
        },
      });

      return { target, cockpit, close };
    })
    .sort(
      (left, right) =>
        closePriority(right.close.pilotConfidence) - closePriority(left.close.pilotConfidence) ||
        new Date(right.target.updatedAt).getTime() - new Date(left.target.updatedAt).getTime(),
    );
  const pilotReadyAccounts = accountSummaries
    .filter(
      ({ target, cockpit, close }) =>
        target.stage !== "pilot" && cockpit.canEnterPilot && close.humanGateBlockers.length === 0,
    )
    .sort(
      (left, right) =>
        new Date(right.target.updatedAt).getTime() - new Date(left.target.updatedAt).getTime(),
    );
  const fitRankedAccounts = accountSummaries
    .map(({ target, cockpit, close }) => ({
      target,
      cockpit,
      close,
      bestContactRoute: getBestTargetContactRoute(target),
    }))
    .sort(
      (left, right) =>
        right.cockpit.fitScore - left.cockpit.fitScore ||
        new Date(right.target.updatedAt).getTime() - new Date(left.target.updatedAt).getTime(),
    );
  const highFitAccounts = fitRankedAccounts.filter(({ cockpit }) => cockpit.fitBand === "high");
  const topFitAccounts = fitRankedAccounts.slice(0, 4);
  const goLiveSoonCount = goLiveTargets.filter((target) => isGoLiveSoon(target.goLiveTargetAt)).length;
  const proofAccounts = fitRankedAccounts
    .filter(({ cockpit }) => cockpit.exportedJobCount > 0)
    .sort(
      (left, right) =>
        right.cockpit.exportedJobCount - left.cockpit.exportedJobCount ||
        right.cockpit.averageReadiness - left.cockpit.averageReadiness,
    );
  const closeNextAccounts = accountSummaries
    .filter(
      ({ close }) =>
        close.pilotConfidence === "pilot-live blocked" ||
        close.pilotConfidence === "pilot-ready pending human gates",
    )
    .slice(0, 4);
  const pendingHumanGateCount = accountSummaries.filter(
    ({ target, close }) =>
      target.stage !== "pilot" && close.pilotConfidence === "pilot-ready pending human gates",
  ).length;
  const fitStyles = {
    high: "bg-emerald-100 text-emerald-800",
    medium: "bg-amber-100 text-amber-800",
    low: "bg-slate-200 text-slate-700",
  } as const;

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="command-panel rounded-[2rem] p-6 text-white">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/[0.55]">
                Command center
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Autonomous build system for the first RebateOps revenue loop.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-white/[0.72] sm:text-lg">
                This board defines the agent roster, the active backlog, and the
                exact moments where a human still matters. Until those gates,
                the system should keep moving on research, workflow design, code,
                pilots, and launch preparation.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Back to product
              </Link>
              <Link
                href="/ops/workflow"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Workflow prototype
              </Link>
              <Link
                href="/ops/jobs"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Live jobs
              </Link>
              <Link
                href="/ops/targets"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Target accounts
              </Link>
              <Link
                href="/ops/outreach-launch"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Outreach launch
              </Link>
              <Link
                href="/ops/automation"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Automation
              </Link>
              <Link
                href="/ops/playbook"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Pilot playbook
              </Link>
              <Link
                href="/ops/templates"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Templates
              </Link>
              <Link
                href="/ops/pricing"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Pricing
              </Link>
              <Link
                href="/ops/intake"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Intake prototype
              </Link>
              <Link
                href="/ops/queue"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Review queue
              </Link>
              <Link
                href="/ops/docs-review"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Docs review
              </Link>
              <Link
                href="/ops/requests"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Upload requests
              </Link>
              <Link
                href="/ops/outbound"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Outbound queue
              </Link>
              <Link
                href="/ops/inbound"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Inbound leads
              </Link>
              <Link
                href="/ops/admin"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Runtime admin
              </Link>
              <Link
                href="/ops/demo"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Demo package
              </Link>
              <Link
                href="/ops/human-gates"
                className="rounded-full border border-white/[0.12] px-5 py-3 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
              >
                Human gates
              </Link>
              <a
                href="#human-gates"
                className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:opacity-92"
              >
                Human gates
              </a>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-white/[0.10] bg-white/[0.06] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-white/[0.45]">
                Current thesis
              </p>
              <p className="mt-3 text-sm leading-7 text-white/[0.78]">
                Sell an Illinois-first workflow that helps heat pump contractors
                prepare rebate packets, chase missing docs, and recover admin-lost dollars faster.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-white/[0.10] bg-white/[0.06] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-white/[0.45]">
                Delivery model
              </p>
              <p className="mt-3 text-sm leading-7 text-white/[0.78]">
                Concierge-first workflow product. We learn from real packet work,
                then convert repeatable steps into software and guided automation.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-white/[0.10] bg-white/[0.06] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-white/[0.45]">
                Updated
              </p>
              <p className="font-display mt-3 text-4xl leading-none">
                {updatedAt}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-white/[0.10] bg-white/[0.06] p-5 md:col-span-3">
              <p className="text-xs uppercase tracking-[0.18em] text-white/[0.45]">
                Inbound lead lane
              </p>
              <p className="mt-3 text-sm leading-7 text-white/[0.78]">
                {inboundLeads.length === 0
                  ? "No inbound contractors captured yet."
                  : `${inboundLeads.length} inbound account${inboundLeads.length === 1 ? "" : "s"} captured. The newest is ${inboundLeads[0]?.targetName} in ${inboundLeads[0]?.city}.`}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-4 sm:px-8 lg:px-12">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          {[
            {
              label: "Blocked jobs",
              value: blockedJobs.length,
              note:
                blockedJobs[0]
                  ? `Next: ${blockedJobs[0].customer} at ${formatDateTime(blockedJobs[0].ownership.nextTouchAt)}`
                  : "No blocked jobs right now.",
            },
            {
              label: "Ready outbound",
              value: readyOutbound.length,
              note:
                readyOutbound[0]
                  ? `Next: ${readyOutbound[0].contractor} · ${readyOutbound[0].channel}`
                  : "No send-ready drafts waiting.",
            },
            {
              label: "Upload requests",
              value: requests.length,
              note:
                requests[0]
                  ? `Latest: ${requests[0].requestedItem} for ${requests[0].customer} · ${getUploadRequestStatus({
                      lastUsedAt: requests[0].lastUsedAt,
                      sendState: requests[0].sendState,
                      requestedItem: requests[0].requestedItem,
                      linkedAssets: requests[0].linkedAssets,
                    }).shortLabel}`
                  : "No active upload requests.",
            },
            {
              label: "Inbound leads",
              value: inboundLeads.length,
              note:
                inboundLeads[0]
                  ? `Latest: ${inboundLeads[0].targetName} in ${inboundLeads[0].city}`
                  : "No inbound accounts captured yet.",
            },
            {
              label: "Pilot-ready accounts",
              value: pilotReadyAccounts.length,
              note:
                pilotReadyAccounts[0]
                  ? `Closest: ${pilotReadyAccounts[0].target.name}`
                  : "No non-pilot accounts are fully ready yet.",
            },
            {
              label: "High-fit accounts",
              value: highFitAccounts.length,
              note:
                topFitAccounts[0]
                  ? `Top fit: ${topFitAccounts[0].target.name} (${topFitAccounts[0].cockpit.fitScore})`
                  : "No fit-ranked accounts yet.",
            },
            {
              label: "Pending human gates",
              value: pendingHumanGateCount,
              note:
                closeNextAccounts[0]
                  ? `Closest close: ${closeNextAccounts[0].target.name}`
                  : "No accounts are waiting only on human gates right now.",
            },
            {
              label: "Export proof",
              value: proofAccounts.length,
              note:
                proofAccounts[0]
                  ? `Latest: ${proofAccounts[0].target.name}`
                  : "No exported packet proof yet.",
            },
            {
              label: "Failed sends",
              value: failedOutbound.length,
              note:
                failedOutbound[0]
                  ? `Needs rescue: ${failedOutbound[0].contractor}`
                  : "No failed outbound items right now.",
            },
          ].map((metric) => (
            <article key={metric.label} className="glass-panel rounded-[1.5rem] p-5">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                {metric.label}
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{metric.value}</p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{metric.note}</p>
            </article>
          ))}
        </div>

        <div className="glass-panel rounded-[1.75rem] p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                Prototype ready
              </p>
              <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
                The first internal workflow prototype is now modeled from public
                Illinois packet rules. It shows jobs, blockers, missing-item
                states, and checklist logic without waiting on proprietary contractor data.
              </p>
            </div>
            <Link
              href="/ops/workflow"
              className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Open workflow prototype
            </Link>
            <Link
              href="/ops/jobs"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open live jobs
            </Link>
            <Link
              href="/ops/targets"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open target accounts
            </Link>
            <Link
              href="/ops/playbook"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open pilot playbook
            </Link>
            <Link
              href="/ops/templates"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open templates
            </Link>
            <Link
              href="/ops/pricing"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open pricing
            </Link>
            <Link
              href="/ops/intake"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open intake prototype
            </Link>
            <Link
              href="/ops/queue"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open review queue
            </Link>
            <Link
              href="/ops/requests"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open upload requests
            </Link>
            <Link
              href="/ops/outbound"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open outbound queue
            </Link>
            <Link
              href="/ops/inbound"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open inbound leads
            </Link>
            <Link
              href="/ops/admin"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open runtime admin
            </Link>
            <Link
              href="/ops/human-gates"
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open human gates
            </Link>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Live system"
          title="What needs operator attention right now"
          description="This is the current operating surface across jobs, GTM outreach, inbound demand, and pilot conversion. It is intentionally biased toward what can move revenue or unblock proof fast."
        />

        <div className="mt-10 grid gap-5 xl:grid-cols-2">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Blocked jobs
              </p>
              <Link
                href="/ops/queue"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open review queue
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {blockedJobs.slice(0, 4).map((job) => (
                <Link
                  key={job.id}
                  href={`/ops/jobs/${job.id}`}
                  className="block rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {job.customer}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {job.blocker}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {job.contractor} · next touch {formatDateTime(job.ownership.nextTouchAt)}
                  </p>
                </Link>
              ))}
              {blockedJobs.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No blocked jobs right now.
                </p>
              ) : null}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Ready outbound
              </p>
              <Link
                href="/ops/outbound?filter=ready"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open ready queue
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {readyOutbound.slice(0, 4).map((row) => (
                <Link
                  key={row.communicationId}
                  href={row.detailHref}
                  className="block rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {row.contractor}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {row.subject}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {row.scope} · {row.channel} · {row.detailLabel.toLowerCase()}
                  </p>
                </Link>
              ))}
              {readyOutbound.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No send-ready drafts waiting right now.
                </p>
              ) : null}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Close next
              </p>
              <Link
                href="/ops/targets?stage=pending_human_gates"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open close queue
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {closeNextAccounts.slice(0, 4).map(({ target, close }) => (
                <div
                  key={target.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/ops/targets/${target.id}/close`}
                      className="text-sm font-semibold text-[color:var(--foreground)] transition hover:opacity-75"
                    >
                      {target.name}
                    </Link>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${confidenceBadgeClass(close.pilotConfidence)}`}
                    >
                      {close.pilotConfidence}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {close.nextBestMove.title}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {close.nextBestMove.detail}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {target.stage.replaceAll("_", " ")} · real-doc proof {close.realDocProofCount} · exported {close.exportedPacketCount}
                  </p>
                </div>
              ))}
              {closeNextAccounts.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No accounts are close enough to the pilot finish line yet.
                </p>
              ) : null}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Export proof
              </p>
              <Link
                href="/ops/targets"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open accounts
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {proofAccounts.slice(0, 3).map(({ target, cockpit }) => (
                <div
                  key={target.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/ops/targets/${target.id}`}
                      className="text-sm font-semibold text-[color:var(--foreground)] transition hover:opacity-80"
                    >
                      {target.name}
                    </Link>
                    <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {cockpit.exportedJobCount} exported
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {cockpit.proofSummary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {cockpit.latestExportedJobId ? (
                      <Link
                        href={`/ops/jobs/${cockpit.latestExportedJobId}/packet`}
                        className="rounded-full bg-[color:var(--foreground)] px-3 py-1 text-xs font-semibold text-white transition hover:opacity-90"
                      >
                        Open exported packet
                      </Link>
                    ) : null}
                    {cockpit.latestExportSummaryHref ? (
                      <Link
                        href={cockpit.latestExportSummaryHref}
                        className="rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open summary PDF
                      </Link>
                    ) : null}
                    {cockpit.latestStatusShareHref ? (
                      <Link
                        href={cockpit.latestStatusShareHref}
                        className="rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open status share
                      </Link>
                    ) : null}
                    {cockpit.latestUploadRequestHref ? (
                      <Link
                        href={cockpit.latestUploadRequestHref}
                        className="rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open upload view
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
              {proofAccounts.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No exported packet proof is available yet.
                </p>
              ) : null}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Inbound demand
              </p>
              <Link
                href="/ops/inbound"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open inbound leads
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {inboundLeads.slice(0, 4).map((lead) => (
                <Link
                  key={lead.targetId}
                  href={`/ops/targets/${lead.targetId}`}
                  className="block rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {lead.targetName}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {lead.note}
                  </p>
                  {lead.utilityTerritory || lead.teamSize ? (
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {lead.utilityTerritory ?? "utility unknown"}
                      {lead.teamSize ? ` · ${lead.teamSize}` : ""}
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {lead.city} · {lead.stage} · latest outreach {lead.latestCommunicationSendState ?? "none"}
                  </p>
                </Link>
              ))}
              {inboundLeads.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No inbound contractor accounts yet.
                </p>
              ) : null}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Top-fit accounts
              </p>
              <Link
                href="/ops/targets?stage=high_fit"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open high-fit targets
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {topFitAccounts.slice(0, 4).map(({ target, cockpit, close, bestContactRoute }) => (
                <div
                  key={target.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/ops/targets/${target.id}`}
                      className="text-sm font-semibold text-[color:var(--foreground)] transition hover:opacity-75"
                    >
                      {target.name}
                    </Link>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${fitStyles[cockpit.fitBand]}`}
                    >
                      {cockpit.fitBand} fit · {cockpit.fitScore}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {target.leadQualification
                      ? `${target.leadQualification.utilityTerritory} · ${target.leadQualification.teamSize} · ${target.leadQualification.monthlyHeatPumpJobs}`
                      : target.heatPumpSignal}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {target.city} · {target.stage.replaceAll("_", " ")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <CreateTargetOutreachDraftButton
                      targetId={target.id}
                      targetName={target.name}
                      currentStage={target.stage}
                      contactName={bestContactRoute?.contact.name}
                      recipientEndpoint={bestContactRoute?.recipientEndpoint}
                      preferredChannel={bestContactRoute?.preferredChannel}
                      utilityTerritory={target.leadQualification?.utilityTerritory}
                      teamSize={target.leadQualification?.teamSize}
                      monthlyHeatPumpJobs={target.leadQualification?.monthlyHeatPumpJobs}
                      biggestBlocker={target.leadQualification?.biggestBlocker}
                      whyFit={target.whyFit}
                      senderName={target.defaultOutboundSenderName}
                      internalOwner={target.internalOwner}
                      label="Draft outreach"
                      disabledClassName="text-xs leading-6 text-[color:var(--muted)]"
                    />
                    {target.stage !== "pilot" &&
                    cockpit.canEnterPilot &&
                    close.humanGateBlockers.length === 0 ? (
                      <ConvertTargetToPilotButton
                        targetId={target.id}
                        targetName={target.name}
                        defaultInternalOwner={target.internalOwner}
                        defaultGoLiveTargetAt={target.goLiveTargetAt}
                        label="Convert to pilot"
                        className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                        disabledClassName="text-xs leading-6 text-rose-700"
                      />
                    ) : null}
                  </div>
                </div>
              ))}
              {topFitAccounts.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No fit-ranked accounts available yet.
                </p>
              ) : null}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Pilot conversions
              </p>
              <Link
                href="/ops/targets"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open target accounts
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {pilotReadyAccounts.slice(0, 4).map(({ target, cockpit, close }) => (
                <div
                  key={target.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/ops/targets/${target.id}`}
                      className="text-sm font-semibold text-[color:var(--foreground)] transition hover:opacity-75"
                    >
                      {target.name}
                    </Link>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
                      pilot-ready
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {close.nextBestMove.detail}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {target.stage} · {cockpit.linkedJobCount} linked jobs · {cockpit.recentOutboundCount} outbound items
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <ConvertTargetToPilotButton
                      targetId={target.id}
                      targetName={target.name}
                      defaultInternalOwner={target.internalOwner}
                      defaultGoLiveTargetAt={target.goLiveTargetAt}
                      label="Convert now"
                      className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                      disabledClassName="text-xs leading-6 text-rose-700"
                    />
                    <Link
                      href={`/ops/targets/${target.id}`}
                      className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    >
                      Open target
                    </Link>
                  </div>
                </div>
              ))}
              {pilotReadyAccounts.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No non-pilot accounts are fully conversion-ready yet.
                </p>
              ) : null}
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.42] px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  Active pilots: {activePilots.length}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  These accounts are already in pilot mode and should be managed through their linked jobs, outbound drafts, and upload requests.
                </p>
              </div>
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Go-live commitments
              </p>
              <Link
                href="/ops/targets?stage=go_live_soon"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open go-live targets
              </Link>
            </div>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              Go-live soon: {goLiveSoonCount}
            </p>
            <div className="mt-4 space-y-3">
              {goLiveTargets.slice(0, 4).map((target) => (
                <div
                  key={target.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/ops/targets/${target.id}`}
                      className="text-sm font-semibold text-[color:var(--foreground)] transition hover:opacity-75"
                    >
                      {target.name}
                    </Link>
                    <span className="text-xs uppercase tracking-[0.12em] text-emerald-700">
                      {target.goLiveTargetAt ? formatDateTime(target.goLiveTargetAt) : "No date"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    Owner: {getDisplayInternalOwner(target.internalOwner)} · {target.stage.replaceAll("_", " ")}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {target.goLiveTargetAt && isGoLiveSoon(target.goLiveTargetAt)
                      ? "This go-live commitment is inside the next 7 days."
                      : "This account already has a go-live commitment recorded."}
                  </p>
                </div>
              ))}
              {goLiveTargets.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">
                  No go-live commitments have been scheduled yet.
                </p>
              ) : null}
            </div>
          </article>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Agents"
          title="Who owns what"
          description="Each role exists so work can proceed in parallel without fuzzy ownership. Status labels reflect what can move immediately, what is queued next, and what is waiting on a human-controlled dependency."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {agentTeam.map((agent) => (
            <article key={agent.name} className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                    {agent.role}
                  </p>
                  <h2 className="font-display mt-2 text-3xl leading-tight">
                    {agent.name}
                  </h2>
                </div>
                <StatusPill status={agent.status}>{agent.status}</StatusPill>
              </div>

              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {agent.mission}
              </p>

              <div className="mt-5 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                  Focus now
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  {agent.focus}
                </p>
              </div>

              <div className="mt-4 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.40] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                  Escalate when
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {agent.escalation}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Backlog"
          title="What the system should execute next"
          description="Ordered roughly by impact on time-to-revenue. These are intentionally narrow, revenue-facing tasks rather than generic startup theater."
        />

        <div className="mt-10 space-y-4">
          {backlog.map((task) => (
            <article
              key={`${task.owner}-${task.task}`}
              className="glass-panel rounded-[1.6rem] p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-4xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                      {task.owner}
                    </p>
                    <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                      {task.window}
                    </span>
                  </div>
                  <p className="mt-3 text-base font-semibold leading-7 text-[color:var(--foreground)]">
                    {task.task}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {task.detail}
                  </p>
                </div>
                <StatusPill status={task.status}>{task.status}</StatusPill>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        id="human-gates"
        className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12"
      >
        <SectionHeading
          eyebrow="Human gates"
          title="Where automation should pause and ask for a human"
          description="These are the narrow places where ownership, payments, account creation, or real customer data still belong to a person. Everything else can keep moving autonomously."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {humanGates.map((gate) => (
            <article key={gate.title} className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                    {gate.owner}
                  </p>
                  <h2 className="font-display mt-2 text-3xl leading-tight">
                    {gate.title}
                  </h2>
                </div>
                <StatusPill status={gate.status}>{gate.status}</StatusPill>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {gate.reason}
              </p>
              <p className="mt-4 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.50] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
                Unlocks: {gate.unlocks}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Evidence"
          title="What informed the decision"
          description="These links are the current market and program inputs behind the chosen wedge. The product recommendation itself is my inference."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {sources.map((source) => (
            <a
              key={source.href}
              href={source.href}
              target="_blank"
              rel="noreferrer"
              className="glass-panel rounded-[1.5rem] p-5 transition hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                {source.kind}
              </p>
              <p className="mt-3 text-lg font-semibold">{source.label}</p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                {source.note}
              </p>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
