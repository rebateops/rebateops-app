import type { Metadata } from "next";
import Link from "next/link";
import { ConvertTargetToPilotButton } from "@/components/convert-target-to-pilot-button";
import { LaunchTargetStarterMotionButton } from "@/components/launch-target-starter-motion-button";
import { TargetBulkOutreachPanel } from "@/components/target-bulk-outreach-panel";
import { CreateTargetOutreachDraftButton } from "@/components/create-target-outreach-draft-button";
import { TargetBulkPipelinePanel } from "@/components/target-bulk-pipeline-panel";
import { SectionHeading } from "@/components/section-heading";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutboundSettings } from "@/lib/outbound-store";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getPacketExampleStepLabel } from "@/lib/packet-example-playbook";
import { getProgramProfileById } from "@/lib/program-profiles";
import { buildTargetJobPresets } from "@/lib/target-job-presets";
import { listOutboundQueue } from "@/lib/outbound-store";
import { listEvaluatedJobs, listUploadRequests } from "@/lib/rebate-store";
import { buildTargetCloseSummary } from "@/lib/target-close";
import { getTargetSourceHref, getTargetSourceLabel } from "@/lib/target-source";
import { buildTargetCockpitSummary } from "@/lib/target-insights";
import { getBestTargetContactRoute } from "@/lib/target-contact-routing";
import { buildTargetSendBatchCandidate } from "@/lib/target-send-batch";
import { getDisplayInternalOwner } from "@/lib/target-ownership";
import { listTargets } from "@/lib/target-store";

export const metadata: Metadata = {
  title: "Target Accounts",
  description:
    "Seed account list for RebateOps pilot outreach in northern Illinois.",
};

export const dynamic = "force-dynamic";

const segmentLabels = {
  residential: "Residential-heavy",
  mixed: "Mixed HVAC",
  electrification: "Electrification-forward",
} as const;

type PageProps = {
  searchParams?: Promise<{
    stage?: string;
  }>;
};

const stageFilters = [
  "all",
  "research",
  "queued",
  "contacted",
  "interested",
  "pilot",
  "pilot_ready",
  "go_live_soon",
  "high_fit",
  "needs_outreach",
  "send_batch",
  "pending_human_gates",
  "pilot_live_blocked",
] as const;

function normalizeStageFilter(value?: string) {
  return stageFilters.includes(value as (typeof stageFilters)[number])
    ? (value as (typeof stageFilters)[number])
    : "all";
}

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

function needsOutreach(
  account: {
    target: Awaited<ReturnType<typeof listTargets>>[number];
    cockpit: ReturnType<typeof buildTargetCockpitSummary>;
  },
) {
  return (
    account.target.contacts.length > 0 &&
    account.target.stage !== "pilot" &&
    account.target.stage !== "lost" &&
    account.cockpit.recentOutboundCount === 0
  );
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

export default async function TargetsPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeStage = normalizeStageFilter(resolvedSearchParams?.stage);
  const [targetAccounts, jobs, outboundQueue, requests, outboundSettings, gmailConnection, launchState] = await Promise.all([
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
  const accounts = targetAccounts
    .map((target) => {
      const bestContactRoute = getBestTargetContactRoute(target);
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
      const programProfile = getProgramProfileById(target.programProfileId);
      const starterPreset = buildTargetJobPresets({
        targetName: target.name,
        city: target.city,
        defaultEquipmentType:
          programProfile?.defaultEquipmentType ?? "Heat pump installation",
        defaultDueWindow:
          programProfile?.defaultDueWindow ?? "Submit within 60 days of install",
        leadQualification: target.leadQualification,
      })[0];

      return {
        target,
        linkedJobs,
        targetOutbound,
        targetRequests,
        cockpit,
        close,
        starterPreset,
        bestContactRoute,
        sendBatch: buildTargetSendBatchCandidate({
          target,
          cockpit,
          outboundQueue: targetOutbound,
          bestContactRoute,
        }),
      };
    })
    .sort(
      (left, right) =>
        closePriority(right.close.pilotConfidence) - closePriority(left.close.pilotConfidence) ||
        right.cockpit.fitScore - left.cockpit.fitScore ||
        new Date(right.target.updatedAt).getTime() - new Date(left.target.updatedAt).getTime(),
    );
  const filteredAccounts = accounts.filter((account) => {
    const { target, cockpit, close, sendBatch } = account;
    if (activeStage === "pilot_ready") {
      return (
        target.stage !== "pilot" &&
        cockpit.canEnterPilot &&
        close.humanGateBlockers.length === 0
      );
    }

    if (activeStage === "high_fit") {
      return cockpit.fitBand === "high";
    }

    if (activeStage === "go_live_soon") {
      return isGoLiveSoon(target.goLiveTargetAt);
    }

    if (activeStage === "needs_outreach") {
      return needsOutreach({ target, cockpit });
    }

    if (activeStage === "send_batch") {
      return sendBatch.isEligible;
    }

    if (activeStage === "pending_human_gates") {
      return target.stage !== "pilot" && close.pilotConfidence === "pilot-ready pending human gates";
    }

    if (activeStage === "pilot_live_blocked") {
      return target.stage === "pilot" && close.pilotConfidence === "pilot-live blocked";
    }

    if (activeStage === "all") {
      return true;
    }

    return target.stage === activeStage;
  });
  const pilotReadyCount = accounts.filter(
    ({ target, cockpit, close }) =>
      target.stage !== "pilot" && cockpit.canEnterPilot && close.humanGateBlockers.length === 0,
  ).length;
  const needsOutreachAccounts = accounts.filter((account) => needsOutreach(account));
  const focusOutreachAccounts = needsOutreachAccounts.slice(0, 3);
  const sendBatchAccounts = accounts
    .filter(({ sendBatch }) => sendBatch.isEligible)
    .sort((left, right) => right.sendBatch.score - left.sendBatch.score)
    .slice(0, 12);
  const closeNextAccounts = accounts
    .filter(
      ({ close }) =>
        close.pilotConfidence === "pilot-live blocked" ||
        close.pilotConfidence === "pilot-ready pending human gates",
    )
    .slice(0, 3);
  const contactReadyFilteredIds = filteredAccounts
    .filter(({ target, cockpit }) => needsOutreach({ target, cockpit }))
    .map(({ target }) => target.id);
  const filterCounts = {
    all: accounts.length,
    research: accounts.filter(({ target }) => target.stage === "research").length,
    queued: accounts.filter(({ target }) => target.stage === "queued").length,
    contacted: accounts.filter(({ target }) => target.stage === "contacted").length,
    interested: accounts.filter(({ target }) => target.stage === "interested").length,
    pilot: accounts.filter(({ target }) => target.stage === "pilot").length,
    pilot_ready: pilotReadyCount,
    go_live_soon: accounts.filter(({ target }) => isGoLiveSoon(target.goLiveTargetAt)).length,
    high_fit: accounts.filter(({ cockpit }) => cockpit.fitBand === "high").length,
    needs_outreach: accounts.filter((account) => needsOutreach(account)).length,
    send_batch: accounts.filter(({ sendBatch }) => sendBatch.isEligible).length,
    pending_human_gates: accounts.filter(
      ({ target, close }) =>
        target.stage !== "pilot" && close.pilotConfidence === "pilot-ready pending human gates",
    ).length,
    pilot_live_blocked: accounts.filter(
      ({ target, close }) =>
        target.stage === "pilot" && close.pilotConfidence === "pilot-live blocked",
    ).length,
  } as const;

  const fitStyles = {
    high: "bg-emerald-100 text-emerald-800",
    medium: "bg-amber-100 text-amber-800",
    low: "bg-slate-200 text-slate-700",
  } as const;

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Pilot sourcing
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Northern Illinois target accounts for the first RebateOps pilots.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                These are public-web seed targets, not validated customers. The
                goal is to give the Pilot Operator an immediately usable account
                pipeline once a live outreach channel is available.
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
                href="/ops/workflow"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open workflow
              </Link>
              <Link
                href="/ops/outreach-launch"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Outreach launch
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Target list"
          title="Live account pipeline for outreach, pilots, and proof"
          description="Each card now reflects actual account readiness, linked job activity, and outbound posture so the pipeline can be worked without opening every target blindly."
        />

        <div className="mt-8 grid gap-4 md:grid-cols-4 xl:grid-cols-6">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Total accounts
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{accounts.length}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Pilot-ready
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{pilotReadyCount}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Active pilots
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.pilot}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Go-live soon
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.go_live_soon}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Contacted
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.contacted}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Interested
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.interested}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Queued research
            </p>
            <p className="font-display mt-3 text-5xl leading-none">
              {filterCounts.queued + filterCounts.research}
            </p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              High fit
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.high_fit}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Needs outreach
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.needs_outreach}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Pending human gates
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.pending_human_gates}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Pilot-live blocked
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{filterCounts.pilot_live_blocked}</p>
          </article>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          {stageFilters.map((stage) => {
            const href = stage === "all" ? "/ops/targets" : `/ops/targets?stage=${stage}`;
            const isActive = activeStage === stage;
            const label =
              stage === "pilot_ready"
                ? "pilot ready"
                : stage === "high_fit"
                ? "high fit"
                : stage === "needs_outreach"
                  ? "needs outreach"
                  : stage === "send_batch"
                    ? "first send batch"
                  : stage === "pending_human_gates"
                      ? "pending human gates"
                      : stage === "pilot_live_blocked"
                        ? "pilot-live blocked"
                  : stage.replaceAll("_", " ");

            return (
              <Link
                key={stage}
                href={href}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[color:var(--foreground)] text-white"
                    : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
                }`}
              >
                {label} · {filterCounts[stage]}
              </Link>
            );
          })}
        </div>

        <TargetBulkPipelinePanel
          targetIds={filteredAccounts.map(({ target }) => target.id)}
          filterLabel={
            activeStage === "pilot_ready"
              ? "pilot ready"
              : activeStage === "high_fit"
                ? "high fit"
                : activeStage === "needs_outreach"
                  ? "needs outreach"
                  : activeStage === "send_batch"
                    ? "first send batch"
                  : activeStage.replaceAll("_", " ")
          }
        />

        {focusOutreachAccounts.length > 0 ? (
          <article className="glass-panel mt-5 rounded-[1.75rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Needs outreach now
                </p>
                <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
                  These are the best untouched accounts with a saved contact. Draft
                  first outreach here before working deeper pilot setup.
                </p>
              </div>
              <Link
                href="/ops/targets?stage=needs_outreach"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open outreach queue
              </Link>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              {focusOutreachAccounts.map(({ target, cockpit, linkedJobs, starterPreset, bestContactRoute }) => (
                <div
                  key={target.id}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {target.name}
                    </p>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${fitStyles[cockpit.fitBand]}`}
                    >
                      {cockpit.fitBand} fit
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {target.leadQualification?.utilityTerritory ?? target.city} ·{" "}
                    {bestContactRoute?.contact.name ?? "No contact"}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {cockpit.recommendedNextAction}
                  </p>
                  <div className="mt-4 flex flex-wrap items-start gap-3">
                    {linkedJobs.length === 0 && target.contacts.length > 0 && starterPreset ? (
                      <LaunchTargetStarterMotionButton
                        targetId={target.id}
                        preset={starterPreset}
                        label="Launch starter motion"
                      />
                    ) : null}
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
                      label="Draft first outreach"
                      disabledClassName="text-xs leading-6 text-[color:var(--muted)]"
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
            </div>
          </article>
        ) : null}

        {sendBatchAccounts.length > 0 ? (
          <article className="glass-panel mt-5 rounded-[1.75rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  First send batch
                </p>
                <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
                  These are the best untouched packet-example candidates right now. They have a usable
                  saved contact route, no existing outbound thread, and enough fit to justify the
                  first-wave ask once you approve live sending.
                </p>
              </div>
              <Link
                href="/ops/outreach-launch"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open launch board
              </Link>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              {sendBatchAccounts.slice(0, 6).map(
                ({ target, cockpit, bestContactRoute, sendBatch }) => (
                  <div
                    key={target.id}
                    className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {target.name}
                      </p>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${
                          sendBatch.priorityBand === "wave_1"
                            ? "bg-emerald-100 text-emerald-800"
                            : sendBatch.priorityBand === "wave_2"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {sendBatch.priorityBand.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {bestContactRoute?.contact.name ?? "No contact"} ·{" "}
                      {sendBatch.routeQuality === "email_ready"
                        ? "email ready"
                        : sendBatch.routeQuality === "phone_only"
                          ? "phone only"
                          : "no route"}
                    </p>
                    {bestContactRoute?.recipientEndpoint ? (
                      <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {bestContactRoute.recipientEndpoint}
                      </p>
                    ) : null}
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      fit {cockpit.fitScore} · score {sendBatch.score} · {getPacketExampleStepLabel("request_examples")}
                    </p>
                    <p
                      className={`mt-2 inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                        sendBatch.personalizationStatus === "ready"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {sendBatch.personalizationStatus === "ready"
                        ? "personalization ready"
                        : "review personalization"}
                    </p>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                      {target.leadQualification?.biggestBlocker ?? target.heatPumpSignal}
                    </p>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                      {sendBatch.reason}
                    </p>
                    <div className="mt-3 rounded-[1rem] border border-black/[0.06] bg-white/[0.65] p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Send readiness
                      </p>
                      <div className="mt-2 space-y-2 text-sm leading-7 text-[color:var(--foreground)]">
                        {sendBatch.readinessNotes.map((note, index) => (
                          <p key={`${target.id}-send-note-${index}`}>{note}</p>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-start gap-3">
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
                        step="request_examples"
                        label={sendBatch.recommendedLabel}
                        disabledClassName="text-xs leading-6 text-[color:var(--muted)]"
                      />
                      <Link
                        href={`/ops/targets/${target.id}`}
                        className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                      >
                        Open target
                      </Link>
                    </div>
                  </div>
                ),
              )}
            </div>
          </article>
        ) : null}

        {closeNextAccounts.length > 0 ? (
          <article className="glass-panel mt-5 rounded-[1.75rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Close next
                </p>
                <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
                  These accounts are closest to a real pilot close. Work their internal blocker,
                  contractor blocker, or true human gate before lower-signal pipeline tasks.
                </p>
              </div>
              <Link
                href="/ops/targets?stage=pending_human_gates"
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open close queue
              </Link>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              {closeNextAccounts.map(({ target, close }) => (
                <div
                  key={target.id}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {target.name}
                    </p>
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
                    real-doc proof {close.realDocProofCount} · exported {close.exportedPacketCount} · outbound {close.openOutboundCount}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link
                      href={`/ops/targets/${target.id}/close`}
                      className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                    >
                      Open close lane
                    </Link>
                    <Link
                      href={`/ops/targets/${target.id}`}
                      className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    >
                      Open target
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </article>
        ) : null}

        <TargetBulkOutreachPanel
          targetIds={contactReadyFilteredIds}
          queueLabel={
            activeStage === "needs_outreach"
              ? "needs outreach"
              : activeStage === "high_fit"
                ? "high fit"
                : activeStage.replaceAll("_", " ")
          }
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {filteredAccounts.map(({ target, cockpit, close, linkedJobs, targetOutbound, targetRequests, starterPreset, bestContactRoute }) => (
            <article key={target.name} className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                    {target.city}
                  </p>
                  <h2 className="font-display mt-2 text-3xl leading-tight">
                    {target.name}
                  </h2>
                </div>
                <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                  {segmentLabels[target.segment]} · {target.stage.replaceAll("_", " ")}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${fitStyles[cockpit.fitBand]}`}
                >
                  {cockpit.fitBand} fit
                </span>
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Fit score {cockpit.fitScore}
                </span>
                {target.leadQualification ? (
                  <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {target.leadQualification.utilityTerritory} · {target.leadQualification.teamSize}
                  </span>
                ) : null}
                {needsOutreach({ target, cockpit }) ? (
                  <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--accent)]">
                    needs outreach
                  </span>
                ) : null}
                {target.goLiveTargetAt ? (
                  <span className="text-xs uppercase tracking-[0.12em] text-emerald-700">
                    go live {formatDateTime(target.goLiveTargetAt)}
                  </span>
                ) : null}
                {target.stage !== "pilot" &&
                cockpit.canEnterPilot &&
                close.humanGateBlockers.length === 0 ? (
                  <span className="text-xs uppercase tracking-[0.12em] text-emerald-700">
                    pilot-ready
                  </span>
                ) : null}
                {target.stage !== "pilot" &&
                cockpit.canEnterPilot &&
                close.humanGateBlockers.length > 0 ? (
                  <span className="text-xs uppercase tracking-[0.12em] text-amber-700">
                    pending human gates
                  </span>
                ) : null}
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${confidenceBadgeClass(close.pilotConfidence)}`}
                >
                  {close.pilotConfidence}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-start gap-3">
                {linkedJobs.length === 0 && target.contacts.length > 0 && starterPreset ? (
                  <LaunchTargetStarterMotionButton
                    targetId={target.id}
                    preset={starterPreset}
                    label="Launch starter motion"
                  />
                ) : null}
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
                  label="Draft first outreach"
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

              <div className="mt-5 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                  Heat pump signal
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  {target.heatPumpSignal}
                </p>
              </div>

              <div className="mt-4 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.42] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                  Why this account
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {target.whyFit}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  {cockpit.recommendedNextAction}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  Close next: {close.nextBestMove.detail}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  Owner: {getDisplayInternalOwner(target.internalOwner)}
                  {target.goLiveTargetAt
                    ? ` · Go-live target ${formatDateTime(target.goLiveTargetAt)}`
                    : " · No go-live target yet"}
                </p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Jobs
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{linkedJobs.length}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Outbound
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{targetOutbound.length}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Requests
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{targetRequests.length}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Onboarding
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.onboardingProgress}%</p>
                </div>
              </div>

              <div className="mt-4 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.42] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                    Account health
                  </p>
                  <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {cockpit.canEnterPilot
                      ? close.humanGateBlockers.length === 0
                        ? "pilot-ready"
                        : "pending human gates"
                      : "in progress"}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  Linked jobs: {cockpit.linkedJobCount} · blocked: {cockpit.blockedJobCount} · ready:{" "}
                  {cockpit.readyJobCount} · exported: {cockpit.exportedJobCount}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  Updated {formatDateTime(target.updatedAt)} · internal owner{" "}
                  {getDisplayInternalOwner(target.internalOwner)}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  Avg readiness {cockpit.averageReadiness}% · send-ready threads {cockpit.sendReadyThreadCount} · real-doc proof {close.realDocProofCount}
                </p>
              </div>

              <div className="mt-4 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.42] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                    Latest account motion
                  </p>
                  <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {cockpit.mergedActivity[0]
                      ? formatDateTime(cockpit.mergedActivity[0].at)
                      : "no activity"}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  {cockpit.mergedActivity[0]?.body ?? "No account activity recorded yet."}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {cockpit.proofSummary}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href={`/ops/targets/${target.id}`}
                  className="inline-flex rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  Open target
                </Link>
                <Link
                  href={`/ops/targets/${target.id}/close`}
                  className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open close lane
                </Link>
                <Link
                  href={`/ops/outbound?targetId=${target.id}`}
                  className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open outbound
                </Link>
                {cockpit.latestExportSummaryHref ? (
                  <Link
                    href={cockpit.latestExportSummaryHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    Open summary PDF
                  </Link>
                ) : null}
                {cockpit.latestStatusShareHref ? (
                  <Link
                    href={cockpit.latestStatusShareHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    Open status share
                  </Link>
                ) : null}
                {cockpit.latestUploadRequestHref ? (
                  <Link
                    href={cockpit.latestUploadRequestHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    Open upload view
                  </Link>
                ) : null}
                <a
                  href={getTargetSourceHref(target.source)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  {getTargetSourceLabel(target.source)}
                </a>
              </div>
            </article>
          ))}
        </div>
        {filteredAccounts.length === 0 ? (
          <article className="glass-panel mt-5 rounded-[1.75rem] p-6">
            <p className="text-sm leading-7 text-[color:var(--muted)]">
              No accounts match the <span className="font-semibold text-[color:var(--foreground)]">{activeStage.replaceAll("_", " ")}</span> filter yet.
            </p>
          </article>
        ) : null}
      </section>
    </main>
  );
}
