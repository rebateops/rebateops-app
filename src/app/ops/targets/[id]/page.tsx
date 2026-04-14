import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ConvertTargetToPilotButton } from "@/components/convert-target-to-pilot-button";
import { CreateTargetOutreachDraftButton } from "@/components/create-target-outreach-draft-button";
import { LaunchTargetStarterMotionButton } from "@/components/launch-target-starter-motion-button";
import { listUploadRequests, listEvaluatedJobs } from "@/lib/rebate-store";
import { SectionHeading } from "@/components/section-heading";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getBestTargetContactRoute } from "@/lib/target-contact-routing";
import { buildTargetJobPresets } from "@/lib/target-job-presets";
import { TargetCommunicationPanel } from "@/components/target-communication-panel";
import { TargetJobCreatePanel } from "@/components/target-job-create-panel";
import { TargetOperatorPanel } from "@/components/target-operator-panel";
import { TargetRecipientSyncPanel } from "@/components/target-recipient-sync-panel";
import { buildTargetCloseSummary } from "@/lib/target-close";
import { buildTargetCockpitSummary } from "@/lib/target-insights";
import { getOutboundSettings, listOutboundQueue } from "@/lib/outbound-store";
import { getProgramProfileById, programProfiles } from "@/lib/program-profiles";
import { getTargetSourceHref, getTargetSourceLabel } from "@/lib/target-source";
import {
  getDisplayInternalOwner,
  getPreferredTargetSenderName,
} from "@/lib/target-ownership";
import { getUploadRequestStatus } from "@/lib/upload-request-status";
import { getTemplateById, getTemplatesForJob, templateGroups } from "@/lib/templates-data";
import { getTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const target = await getTarget(id);

  return {
    title: target ? `${target.name} Target` : "Target Detail",
    description: "Pilot account cockpit for outreach, onboarding, and proof in RebateOps.",
  };
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function getActivityJobLabel(activity: { source: "target" | "job"; jobLabel?: string }) {
  return activity.source === "job" ? activity.jobLabel : undefined;
}

type GuidedAction = {
  id: string;
  title: string;
  detail: string;
  href: string;
  label: string;
};

const blockedStatuses = new Set([
  "awaiting_docs",
  "invoice_incomplete",
  "identity_mismatch",
  "needs_correction",
]);

export default async function TargetDetailPage({ params }: PageProps) {
  const { id } = await params;
  const [target, jobs, outboundQueue, requests, outboundSettings, gmailConnection, launchState] = await Promise.all([
    getTarget(id),
    listEvaluatedJobs(),
    listOutboundQueue("all_open", id),
    listUploadRequests(id),
    getOutboundSettings(),
    getGmailConnection(),
    getOutreachLaunchState(),
  ]);

  if (!target) {
    notFound();
  }

  const availableJobIds = jobs.map((job) => ({
    id: job.id,
    label: `${job.customer} · ${job.contractor}`,
  }));
  const linkedJobs = jobs.filter(
    (job) => job.targetId === target.id || target.exampleJobIds.includes(job.id),
  );
  const linkedReadyCount = linkedJobs.filter((job) => job.status === "ready_for_packet").length;
  const sequencePreviewJob = linkedJobs[0] ?? null;
  const programProfile = getProgramProfileById(target.programProfileId);
  const cockpit = buildTargetCockpitSummary(target, linkedJobs, outboundQueue, requests);
  const bestContactRoute = getBestTargetContactRoute(target);
  const gmailStatus = buildGmailConnectionStatus({
    connection: gmailConnection,
    senderEmail: outboundSettings.senderEmail,
    replyTo: outboundSettings.replyTo,
    sendingDomain: outboundSettings.sendingDomain,
  });
  const liveOutboundReadiness = getLiveOutboundReadiness(outboundSettings, gmailStatus);
  const close = buildTargetCloseSummary({
    target,
    linkedJobs,
    cockpit,
    requests,
    outboundInfrastructureReady: liveOutboundReadiness.liveEmailSendReady,
    launchApprovals: {
      mailboxDeliverabilityVerified: launchState.launch.checklist.verifiedMailboxDeliverability,
      commercialWordingApproved: launchState.launch.checklist.approvedCommercialWording,
      claimsBoundaryApproved: launchState.launch.checklist.approvedClaimsBoundary,
    },
  });
  const targetOutboundRows = outboundQueue.filter((row) => row.scope === "target");
  const renderedTemplates = sequencePreviewJob ? getTemplatesForJob(sequencePreviewJob) : [];
  const starterJobPresets = buildTargetJobPresets({
    targetName: target.name,
    city: target.city,
    defaultEquipmentType:
      programProfile?.defaultEquipmentType ?? "Heat pump installation",
    defaultDueWindow: programProfile?.defaultDueWindow ?? "Submit within 60 days of install",
    leadQualification: target.leadQualification,
  });
  const primaryStarterPreset = starterJobPresets[0];
  const sequenceTemplates = target.outreachSequence.templateIds
    .map((templateId) =>
      sequencePreviewJob
        ? renderedTemplates.find((template) => template.id === templateId) ?? null
        : getTemplateById(templateId),
    )
    .filter((template) => template !== null);
  const guidedActions: GuidedAction[] = [];
  const liveOpsJobs = [...linkedJobs]
    .filter(
      (job) =>
        blockedStatuses.has(job.status) ||
        job.slaState !== "on_track" ||
        job.needsOutreach ||
        job.communications.some((entry) => entry.sendState === "ready"),
    )
    .sort((left, right) => {
      const leftPriority =
        Number(left.slaState === "overdue") * 4 +
        Number(blockedStatuses.has(left.status)) * 3 +
        Number(left.needsOutreach) * 2 +
        Number(left.communications.some((entry) => entry.sendState === "ready"));
      const rightPriority =
        Number(right.slaState === "overdue") * 4 +
        Number(blockedStatuses.has(right.status)) * 3 +
        Number(right.needsOutreach) * 2 +
        Number(right.communications.some((entry) => entry.sendState === "ready"));

      if (leftPriority !== rightPriority) {
        return rightPriority - leftPriority;
      }

      return new Date(left.ownership.nextTouchAt).getTime() - new Date(right.ownership.nextTouchAt).getTime();
    })
    .slice(0, 3);
  const liveOpsOutbound = [...outboundQueue]
    .sort((left, right) => new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime())
    .slice(0, 3);
  const liveOpsRequests = [...requests]
    .sort((left, right) => new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime())
    .slice(0, 3);
  const operatorOwnerLabel = getDisplayInternalOwner(target.internalOwner);
  const preferredTargetSenderName = getPreferredTargetSenderName(
    target.defaultOutboundSenderName,
    target.internalOwner,
  );
  const guidedSummary =
    close.internalBlockers.length > 0 ||
    close.contractorBlockers.length > 0 ||
    close.humanGateBlockers.length > 0
      ? close.nextBestMove.detail
      : cockpit.recommendedNextAction;

  if (target.contacts.length === 0) {
    guidedActions.push({
      id: "add-contact",
      title: "Add the first contractor contact",
      detail:
        "The account cannot move into real pilot motion until someone on the contractor side can receive outreach and document requests.",
      href: "#target-setup",
      label: "Open pipeline controls",
    });
  }

  if (linkedJobs.length === 0) {
    guidedActions.push({
      id: "create-job",
      title:
        target.contacts.length > 0
          ? "Launch starter motion"
          : "Create the first linked job",
      detail:
        target.contacts.length > 0
          ? "This creates the first linked job and prepares the first contractor-facing draft in one move, which is the fastest way to turn GTM context into live pilot motion."
          : "This is the fastest way to turn GTM context into live packet work and prove the workflow on something real.",
      href: "#linked-job-create",
      label: target.contacts.length > 0 ? "Launch starter motion" : "Create linked job",
    });
  }

  if (target.contacts.length > 0 && linkedJobs.length > 0 && targetOutboundRows.length === 0) {
    guidedActions.push({
      id: "draft-outreach",
      title: "Draft the first outbound touch",
      detail:
        "Prepare a real contractor-facing message or upload request so the account shows visible operational motion.",
      href: "#pre-pilot-outreach",
      label: "Open outreach",
    });
  }

  if (
    linkedJobs.length > 0 &&
    target.contacts.length > 0 &&
    target.stage !== "pilot" &&
    cockpit.canEnterPilot &&
    close.humanGateBlockers.length === 0
  ) {
    guidedActions.push({
      id: "convert-pilot",
      title: "Convert this account to pilot",
      detail:
        "The readiness gate is already satisfied, so the next move is setting the go-live commitment and moving the stage into pilot.",
      href: "#target-setup",
      label: "Convert to pilot",
    });
  }

  if (
    linkedJobs.length > 0 &&
    target.contacts.length > 0 &&
    target.stage !== "pilot" &&
    cockpit.canEnterPilot &&
    close.humanGateBlockers.length > 0
  ) {
    guidedActions.push({
      id: "clear-human-gates",
      title: "Clear the remaining human gates",
      detail: close.humanGateBlockers[0],
      href: "/ops/human-gates",
      label: "Open human gates",
    });
  }

  if (target.stage === "pilot" && cockpit.blockedJobCount > 0) {
    guidedActions.push({
      id: "run-queue",
      title: "Work the blocked pilot queue",
      detail:
        "This account already has live proof-of-value work attached. The next leverage point is unblocking the jobs that are stuck.",
      href: `/ops/queue?targetId=${target.id}`,
      label: "Open account queue",
    });
  }

  if (guidedActions.length === 0) {
      guidedActions.push({
        id: "keep-moving",
        title: "Keep the account in active motion",
        detail: guidedSummary,
        href: `/ops/jobs?targetId=${target.id}`,
        label: "Open linked jobs",
      });
  }

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Target detail
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                {target.name}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                {target.city} · {target.stage.replaceAll("_", " ")} · {target.segment}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops/targets"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to targets
              </Link>
              <Link
                href={`/ops/targets/${target.id}/close`}
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Close pilot
              </Link>
              <a
                href={getTargetSourceHref(target.source)}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                {getTargetSourceLabel(target.source)}
              </a>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Best route
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {bestContactRoute
                  ? `${bestContactRoute.contact.name} · ${bestContactRoute.contactQuality?.quality ?? "unrated"}`
                  : "No saved contact route yet"}
              </p>
              {bestContactRoute?.recipientEndpoint ? (
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {bestContactRoute.recipientEndpoint}
                </p>
              ) : null}
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Latest reply memory
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {target.latestReplySummary || "No meaningful reply stored yet."}
              </p>
              {target.latestReplyCategory ? (
                <p className="mt-2 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--accent)]">
                  {target.latestReplyCategory.replaceAll("_", " ")}
                </p>
              ) : null}
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Founder review
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {target.needsFounderReview ? "Founder review is currently recommended." : "No founder review flag is active right now."}
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                Pilot likelihood: {target.pilotLikelihood ?? "low"}{target.recommendedNextStep ? ` · Next: ${target.recommendedNextStep}` : ""}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Pipeline"
          title="Manage outreach, onboarding, and pilot evidence"
          description="This is a minimal local CRM for the first RebateOps pilots. It ties contact activity to live product examples and onboarding readiness."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1fr_1fr]">
          <div id="target-setup">
            <TargetOperatorPanel
              target={target}
              availableJobIds={availableJobIds}
              availableTemplates={templateGroups}
              availableProgramProfiles={programProfiles}
            />
          </div>

          <div className="space-y-5">
            <article className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Guided flow
                </p>
                <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                  {target.stage.replaceAll("_", " ")}
                </span>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                {guidedSummary}
              </p>
              <div className="mt-5 space-y-3">
                {guidedActions.map((action, index) => {
                  const isInternalAnchor = action.href.startsWith("#");

                  return (
                    <div
                      key={action.id}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-[color:var(--foreground)]">
                          Step {index + 1}: {action.title}
                        </p>
                        {isInternalAnchor ? (
                          action.id === "convert-pilot" ? (
                            <ConvertTargetToPilotButton
                              targetId={target.id}
                              targetName={target.name}
                              defaultInternalOwner={target.internalOwner}
                              defaultGoLiveTargetAt={target.goLiveTargetAt}
                              label={action.label}
                              className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                              disabledClassName="text-xs leading-6 text-rose-700"
                            />
                          ) : action.id === "create-job" && target.contacts.length > 0 && primaryStarterPreset ? (
                            <LaunchTargetStarterMotionButton
                              targetId={target.id}
                              preset={primaryStarterPreset}
                              label={action.label}
                              className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
                            />
                          ) : action.id === "draft-outreach" && bestContactRoute ? (
                            <CreateTargetOutreachDraftButton
                              targetId={target.id}
                              targetName={target.name}
                              currentStage={target.stage}
                              contactName={bestContactRoute.contact.name}
                              recipientEndpoint={bestContactRoute.recipientEndpoint}
                              preferredChannel={bestContactRoute.preferredChannel}
                              utilityTerritory={target.leadQualification?.utilityTerritory}
                              teamSize={target.leadQualification?.teamSize}
                              monthlyHeatPumpJobs={target.leadQualification?.monthlyHeatPumpJobs}
                              biggestBlocker={target.leadQualification?.biggestBlocker}
                              whyFit={target.whyFit}
                              senderName={target.defaultOutboundSenderName}
                              internalOwner={target.internalOwner}
                              label={action.label}
                              className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                              disabledClassName="text-xs leading-6 text-[color:var(--muted)]"
                            />
                          ) : (
                            <a
                              href={action.href}
                              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                            >
                              {action.label}
                            </a>
                          )
                        ) : (
                          <Link
                            href={action.href}
                            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                          >
                            {action.label}
                          </Link>
                        )}
                      </div>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {action.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </article>

            <div id="linked-job-create">
              <TargetJobCreatePanel
                targetId={target.id}
                targetName={target.name}
                defaultCity={target.city}
                contactCount={target.contacts.length}
                presets={starterJobPresets}
              />
            </div>

            <div id="contact-sync">
              <TargetRecipientSyncPanel
                targetId={target.id}
                linkedJobs={linkedJobs.map((job) => ({
                  id: job.id,
                  label: `${job.customer} · ${job.contractor}`,
                }))}
                contactCount={target.contacts.length}
              />
            </div>

            <div id="pre-pilot-outreach">
              <TargetCommunicationPanel
              targetId={target.id}
              targetName={target.name}
              defaultSenderName={preferredTargetSenderName}
              contacts={target.contacts}
                communications={target.communications ?? []}
                outboundRows={targetOutboundRows}
                utilityTerritory={target.leadQualification?.utilityTerritory}
                teamSize={target.leadQualification?.teamSize}
                monthlyHeatPumpJobs={target.leadQualification?.monthlyHeatPumpJobs}
                biggestBlocker={target.leadQualification?.biggestBlocker}
                whyFit={target.whyFit}
                canSendEmailWithGmail={liveOutboundReadiness.liveEmailSendReady}
              />
            </div>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Pilot cockpit
                </p>
                <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                  {cockpit.canEnterPilot
                    ? close.humanGateBlockers.length === 0
                      ? "pilot-ready"
                      : "pending human gates"
                    : "not pilot-ready"}
                </span>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                {close.nextBestMove.detail}
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Onboarding
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.onboardingProgress}%</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Outbound drafts
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.recentOutboundCount}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Upload requests
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.activeRequestCount}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Internal owner
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">{operatorOwnerLabel}</p>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {cockpit.readinessChecklist.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">{item.label}</p>
                      <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {item.done ? "ready" : "missing"}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Pilot proof
                </p>
                <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                  {cockpit.exportedJobCount > 0
                    ? "export proof"
                    : cockpit.readyJobCount > 0
                      ? "packet proof"
                      : cockpit.linkedJobCount > 0
                        ? "workflow proof"
                        : "pre-proof"}
                </span>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                {cockpit.proofSummary}
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Avg readiness
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.averageReadiness}%</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Docs ready jobs
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.docsReadyJobCount}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Send-ready threads
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.sendReadyThreadCount}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Exported packets
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.exportedJobCount}</p>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {cockpit.proofMilestones.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {item.label}
                      </p>
                      <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {item.done ? "proved" : "next"}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                {cockpit.latestExportedJobId ? (
                  <Link
                    href={`/ops/jobs/${cockpit.latestExportedJobId}/packet`}
                    className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                  >
                    Open exported packet
                  </Link>
                ) : null}
                {cockpit.latestExportSummaryHref ? (
                  <Link
                    href={cockpit.latestExportSummaryHref}
                    className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open summary PDF
                  </Link>
                ) : null}
                {cockpit.latestStatusShareHref ? (
                  <Link
                    href={cockpit.latestStatusShareHref}
                    className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open status share
                  </Link>
                ) : null}
                {cockpit.latestUploadRequestHref ? (
                  <Link
                    href={cockpit.latestUploadRequestHref}
                    className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open latest upload view
                  </Link>
                ) : null}
                <Link
                  href={`/ops/jobs?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open linked jobs
                </Link>
                <Link
                  href={`/ops/outbound?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open outbound
                </Link>
                <Link
                  href={`/ops/requests?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open requests
                </Link>
              </div>
              {cockpit.latestUploadRequestLabel ? (
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                  Latest contractor-facing request: {cockpit.latestUploadRequestLabel}.
                </p>
              ) : null}
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Live ops snapshot
                </p>
                <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                  {liveOpsJobs.length + liveOpsOutbound.length + liveOpsRequests.length} active threads
                </span>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                This keeps the account-level picture visible without leaving the cockpit. Work the live jobs,
                outbound, and document requests from here, then drill down only when needed.
              </p>
              <div className="mt-5 grid gap-4 xl:grid-cols-3">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">Live jobs</p>
                    <Link
                      href={`/ops/jobs?targetId=${target.id}`}
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--accent)]"
                    >
                      Open jobs
                    </Link>
                  </div>
                  <div className="mt-3 space-y-3">
                    {liveOpsJobs.length === 0 ? (
                      <p className="text-sm leading-7 text-[color:var(--muted)]">
                        No linked jobs need active attention right now.
                      </p>
                    ) : (
                      liveOpsJobs.map((job) => (
                        <Link
                          key={job.id}
                          href={`/ops/jobs/${job.id}`}
                          className="block rounded-[0.95rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 transition hover:border-black/[0.18]"
                        >
                          <p className="text-sm font-semibold text-[color:var(--foreground)]">
                            {job.customer}
                          </p>
                          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            {job.status.replaceAll("_", " ")} · SLA {job.slaState.replaceAll("_", " ")}
                          </p>
                          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{job.blocker}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">Open outbound</p>
                    <Link
                      href={`/ops/outbound?targetId=${target.id}`}
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--accent)]"
                    >
                      Open outbound
                    </Link>
                  </div>
                  <div className="mt-3 space-y-3">
                    {liveOpsOutbound.length === 0 ? (
                      <p className="text-sm leading-7 text-[color:var(--muted)]">
                        No active outbound drafts or send follow-ups for this account.
                      </p>
                    ) : (
                      liveOpsOutbound.map((row) => (
                        <Link
                          key={row.communicationId}
                          href={row.detailHref}
                          className="block rounded-[0.95rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 transition hover:border-black/[0.18]"
                        >
                          <p className="text-sm font-semibold text-[color:var(--foreground)]">
                            {row.contact || row.customer}
                          </p>
                          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            {row.channel} · {row.sendState} · next touch {formatDateTime(row.nextTouchAt)}
                          </p>
                          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{row.summary}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">Upload requests</p>
                    <Link
                      href={`/ops/requests?targetId=${target.id}`}
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--accent)]"
                    >
                      Open requests
                    </Link>
                  </div>
                  <div className="mt-3 space-y-3">
                    {liveOpsRequests.length === 0 ? (
                      <p className="text-sm leading-7 text-[color:var(--muted)]">
                        No live upload requests are waiting on this account.
                      </p>
                    ) : (
                      liveOpsRequests.map((request) => (
                        (() => {
                          const requestStatus = getUploadRequestStatus({
                            lastUsedAt: request.lastUsedAt,
                            sendState: request.sendState,
                            requestedItem: request.requestedItem,
                            linkedAssets: request.linkedAssets,
                          });

                          return (
                            <Link
                              key={`${request.jobId}-${request.createdAt}`}
                              href={`/ops/jobs/${request.jobId}`}
                              className="block rounded-[0.95rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 transition hover:border-black/[0.18]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                                  {request.requestedItem}
                                </p>
                                <span
                                  className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${requestStatus.badgeClassName}`}
                                >
                                  {requestStatus.shortLabel}
                                </span>
                              </div>
                              <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                                {request.contact} · next touch {formatDateTime(request.nextTouchAt)}
                              </p>
                              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                                {requestStatus.description}
                              </p>
                            </Link>
                          );
                        })()
                      ))
                    )}
                  </div>
                </div>
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Why this account
              </p>
              <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                {target.whyFit}
              </p>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {target.roiSummary}
              </p>
            </article>

            {target.leadQualification ? (
              <article className="glass-panel rounded-[1.75rem] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                    Lead qualification
                  </p>
                  <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                    inbound
                  </span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Utility territory
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {target.leadQualification.utilityTerritory}
                    </p>
                  </div>
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Team size
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {target.leadQualification.teamSize}
                    </p>
                  </div>
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Estimated volume
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {target.leadQualification.monthlyHeatPumpJobs}
                    </p>
                  </div>
                  <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Biggest blocker
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {target.leadQualification.biggestBlocker}
                    </p>
                  </div>
                </div>
              </article>
            ) : null}

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Linked account portfolio
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Linked jobs
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.linkedJobCount}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Blocked
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.blockedJobCount}</p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Exported
                  </p>
                  <p className="font-display mt-2 text-4xl leading-none">{cockpit.exportedJobCount}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                Ready for review: {linkedReadyCount}. Linking jobs here now also assigns the job-level
                account metadata used across the ops workspace.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href={`/ops/jobs?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open linked jobs
                </Link>
                <Link
                  href={`/ops/queue?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open account queue
                </Link>
                <Link
                  href={`/ops/outbound?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open account outbound
                </Link>
                <Link
                  href={`/ops/requests?targetId=${target.id}`}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Open account requests
                </Link>
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Account defaults
              </p>
              <div className="mt-4 space-y-3 text-sm text-[color:var(--foreground)]">
                <p>Program profile: {programProfile?.name ?? "Custom"}</p>
                <p>Packet target: {target.defaultPacketTarget}</p>
                <p>Utility territory: {target.defaultUtilityTerritory}</p>
                <p>Outbound sender hint: {preferredTargetSenderName}</p>
                <p>Go-live target: {target.goLiveTargetAt ? formatDateTime(target.goLiveTargetAt) : "Not set"}</p>
                <p>Role presets: {target.defaultContactRoles?.join(", ")}</p>
              </div>
              {programProfile ? (
                <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Profile requirements
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {programProfile.requiredDocs.join(" · ")}
                  </p>
                </div>
              ) : null}
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Contacts
              </p>
              <div className="mt-4 space-y-3">
                {target.contacts.length === 0 ? (
                  <p className="text-sm text-[color:var(--muted)]">No contacts added yet.</p>
                ) : (
                  target.contacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                    >
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {contact.name}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {contact.role}
                        {contact.email ? ` · ${contact.email}` : ""}
                        {contact.phone ? ` · ${contact.phone}` : ""}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Preferred channel: {contact.preferredChannel}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Outreach sequence
                </p>
                <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                  {target.outreachSequence.status}
                </span>
              </div>
              {sequencePreviewJob ? (
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                  Rendered against {sequencePreviewJob.customer} at {sequencePreviewJob.contractor}.
                </p>
              ) : (
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                  Link an example job to render sequence drafts with live packet context.
                </p>
              )}
              <div className="mt-4 space-y-3">
                {sequenceTemplates.length === 0 ? (
                  <p className="text-sm text-[color:var(--muted)]">No sequence templates selected yet.</p>
                ) : (
                  sequenceTemplates.map((template) => (
                    <div
                      key={template.id}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                    >
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {template.scenario}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {template.audience.replaceAll("_", " ")} · {template.channel}
                      </p>
                      <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                        {template.subject}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[color:var(--muted)]">
                        {template.body}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Linked live jobs
                </p>
              <div className="mt-4 space-y-3">
                {linkedJobs.length === 0 ? (
                  <p className="text-sm text-[color:var(--muted)]">No jobs linked to this account yet.</p>
                ) : (
                  linkedJobs.map((job) => (
                    <Link
                      key={job.id}
                      href={`/ops/jobs/${job.id}`}
                      className="block rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                    >
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {job.customer}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {job.contractor} · {job.packetState.replaceAll("_", " ")} · {job.readinessScore}%
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {job.status.replaceAll("_", " ")} · SLA {job.slaState.replaceAll("_", " ")}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Merged account activity
              </p>
              <div className="mt-4 space-y-3">
                {cockpit.mergedActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="text-sm font-medium text-[color:var(--foreground)]">
                        {activity.body}
                      </p>
                      {activity.href ? (
                        activity.href.startsWith("/ops") ? (
                          <Link
                            href={activity.href}
                            className="rounded-full border border-black/[0.10] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                          >
                            {activity.actionLabel ?? "Open"}
                          </Link>
                        ) : (
                          <Link
                            href={activity.href}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-black/[0.10] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                          >
                            {activity.actionLabel ?? "Open"}
                          </Link>
                        )
                      ) : null}
                    </div>
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {activity.source}
                      {getActivityJobLabel(activity) ? ` · ${getActivityJobLabel(activity)}` : ""}
                      {" · "}
                      {activity.kind.replaceAll("_", " ")} · {formatDateTime(activity.at)}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
