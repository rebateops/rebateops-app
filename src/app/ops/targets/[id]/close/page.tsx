import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { GenerateTargetArtifactsButton } from "@/components/generate-target-artifacts-button";
import { SectionHeading } from "@/components/section-heading";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getOutboundSettings, listOutboundQueue } from "@/lib/outbound-store";
import { buildPilotClosePlaybook } from "@/lib/pilot-close-playbook";
import { listEvaluatedJobs, listUploadRequests } from "@/lib/rebate-store";
import { listLatestTargetArtifacts } from "@/lib/target-artifacts";
import { buildTargetCloseSummary } from "@/lib/target-close";
import { buildTargetCockpitSummary } from "@/lib/target-insights";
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
    title: target ? `${target.name} Close Pilot` : "Close Pilot",
    description: "Pilot close workspace for proof, blockers, and human-gate requests in RebateOps.",
  };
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

function formatDateTime(value?: string) {
  if (!value) {
    return "Not set";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function confidenceLabel(value: string) {
  return value.replaceAll("-", " ");
}

export default async function TargetClosePage({ params }: PageProps) {
  const { id } = await params;
  const [target, jobs, outboundSettings, gmailConnection, launchState] = await Promise.all([
    getTarget(id),
    listEvaluatedJobs(),
    getOutboundSettings(),
    getGmailConnection(),
    getOutreachLaunchState(),
  ]);

  if (!target) {
    notFound();
  }

  const [outboundQueue, requests, artifacts] = await Promise.all([
    listOutboundQueue("all_open", id),
    listUploadRequests(id),
    listLatestTargetArtifacts(id),
  ]);
  const linkedJobs = jobs.filter(
    (job) => job.targetId === target.id || target.exampleJobIds.includes(job.id),
  );
  const cockpit = buildTargetCockpitSummary(target, linkedJobs, outboundQueue, requests);
  const gmailStatus = buildGmailConnectionStatus({
    connection: gmailConnection,
    senderEmail: outboundSettings.senderEmail,
    replyTo: outboundSettings.replyTo,
    sendingDomain: outboundSettings.sendingDomain,
  });
  const close = buildTargetCloseSummary({
    target,
    linkedJobs,
    cockpit,
    requests,
    outboundInfrastructureReady: getLiveOutboundReadiness(
      outboundSettings,
      gmailStatus,
    ).liveEmailSendReady,
    launchApprovals: {
      mailboxDeliverabilityVerified: launchState.launch.checklist.verifiedMailboxDeliverability,
      commercialWordingApproved: launchState.launch.checklist.approvedCommercialWording,
      claimsBoundaryApproved: launchState.launch.checklist.approvedClaimsBoundary,
    },
  });
  const playbook = buildPilotClosePlaybook(target.name);
  const primaryActionHref =
    close.nextBestMove.lane === "internal"
      ? `/ops/jobs?targetId=${target.id}`
      : close.nextBestMove.lane === "contractor"
        ? `/ops/requests?targetId=${target.id}`
        : "/ops/human-gates";
  const primaryActionLabel =
    close.nextBestMove.lane === "internal"
      ? "Work linked jobs"
      : close.nextBestMove.lane === "contractor"
        ? "Open request queue"
        : "Open human gates";

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Close pilot
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                {target.name}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                Final close workspace for proof, blockers, artifacts, and true human-gate requests.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href="#close-focus"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Focus now
              </a>
              <Link
                href={`/ops/targets/${target.id}`}
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to target
              </Link>
              <Link
                href="/ops/human-gates"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Human gates
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Close lane"
          title="Everything needed to move from demoable account to closeable pilot"
          description="This workspace groups internal blockers, contractor blockers, human gates, and reusable close artifacts in one place."
        />

        <article
          id="close-focus"
          className="glass-panel mt-10 rounded-[1.75rem] p-6"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Focus now
              </p>
              <p className="mt-3 text-2xl font-semibold text-[color:var(--foreground)]">
                {close.nextBestMove.title}
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                {close.nextBestMove.detail}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={primaryActionHref}
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                {primaryActionLabel}
              </Link>
              <a
                href="#close-playbook"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open playbook
              </a>
              <a
                href="#close-artifacts"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open artifacts
              </a>
            </div>
          </div>
        </article>

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          <article className="glass-panel rounded-[1.5rem] p-5 md:col-span-2">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Pilot confidence</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="font-display text-3xl leading-none">{confidenceLabel(close.pilotConfidence)}</p>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${confidenceBadgeClass(close.pilotConfidence)}`}>
                {confidenceLabel(close.pilotConfidence)}
              </span>
            </div>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Real-doc proof</p>
            <p className="font-display mt-3 text-4xl leading-none">{close.realDocProofCount}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Exported packets</p>
            <p className="font-display mt-3 text-4xl leading-none">{close.exportedPacketCount}</p>
          </article>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Proof snapshot
              </p>
              <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                {target.stage.replaceAll("_", " ")}
              </span>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Linked jobs</p>
                <p className="font-display mt-2 text-4xl leading-none">{close.linkedJobCount}</p>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Blocked jobs</p>
                <p className="font-display mt-2 text-4xl leading-none">{close.blockedJobCount}</p>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Average readiness</p>
                <p className="font-display mt-2 text-4xl leading-none">{close.averageReadiness}%</p>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Open outbound</p>
                <p className="font-display mt-2 text-4xl leading-none">{close.openOutboundCount}</p>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Upload requests</p>
                <p className="font-display mt-2 text-4xl leading-none">{close.uploadRequestCount}</p>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Go-live target</p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  {formatDateTime(target.goLiveTargetAt)}
                </p>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Internal owner</p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  {target.internalOwner ?? "Not assigned"}
                </p>
              </div>
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Next best move
            </p>
            <p className="mt-4 text-lg font-semibold text-[color:var(--foreground)]">
              {close.nextBestMove.title}
            </p>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              {close.nextBestMove.detail}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/ops/jobs?targetId=${target.id}`} className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]">
                Linked jobs
              </Link>
              <Link href={`/ops/outbound?targetId=${target.id}`} className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]">
                Outbound
              </Link>
              <Link href={`/ops/requests?targetId=${target.id}`} className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]">
                Requests
              </Link>
              <Link href="/ops/demo" className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]">
                Demo package
              </Link>
            </div>
          </article>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {[
            { title: "Internal action", items: close.internalBlockers },
            { title: "Waiting on contractor", items: close.contractorBlockers },
            { title: "Waiting on true human gate", items: close.humanGateBlockers },
          ].map(({ title, items }) => (
            <article key={title} className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                {title}
              </p>
              <div className="mt-4 space-y-3">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div key={item} className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--foreground)]">
                      {item}
                    </div>
                  ))
                ) : (
                  <p className="text-sm leading-7 text-[color:var(--muted)]">None right now.</p>
                )}
              </div>
            </article>
          ))}
        </div>

        <div id="close-artifacts" className="mt-10 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Artifact generation
            </p>
            <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
              Generate deterministic close artifacts for this account and open the latest JSON or markdown version directly.
            </p>
            <div className="mt-5">
              <GenerateTargetArtifactsButton targetId={target.id} />
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Latest artifacts
            </p>
            <div className="mt-4 space-y-3">
              {artifacts.length === 0 ? (
                <p className="text-sm leading-7 text-[color:var(--muted)]">No close artifacts generated yet.</p>
              ) : (
                artifacts.map((artifact) => (
                  <div key={artifact.id} className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {artifact.type.replaceAll("_", " ")}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {artifact.generatedAt}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <a
                        href={`/api/targets/${target.id}/artifacts/${artifact.type}/latest`}
                        className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                      >
                        Open JSON
                      </a>
                      <a
                        href={`/api/targets/${target.id}/artifacts/${artifact.type}/latest?format=md`}
                        className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                      >
                        Open Markdown
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </article>
        </div>

        <div id="close-playbook" className="mt-10 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Post-demo close sequence
            </p>
            <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
              {playbook.positioning.summary}
            </p>
            <div className="mt-5 space-y-3">
              {playbook.followUpSequence.map((step) => (
                <div
                  key={step.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--accent)]">
                    {step.dayLabel}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                    {step.title}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{step.detail}</p>
                  {step.explicitAsk ? (
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      Ask: {step.explicitAsk}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </article>

          <div className="space-y-5">
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Minimum pilot offer
              </p>
              <div className="mt-4 space-y-3">
                {playbook.pilotOffer.map((section) => (
                  <div
                    key={section.title}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {section.title}
                    </p>
                    <div className="mt-3 space-y-2">
                      {section.items.map((item) => (
                        <p key={item} className="text-sm leading-7 text-[color:var(--muted)]">
                          {item}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Copy-ready close language
              </p>
              <div className="mt-4 space-y-3">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Recap subject
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {playbook.copyBlocks.recapSubject}
                  </p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Pilot ask
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {playbook.copyBlocks.pilotAsk}
                  </p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Safe promise
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {playbook.positioning.safePromise}
                  </p>
                </div>
              </div>
            </article>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Objection handling
            </p>
            <div className="mt-4 space-y-3">
              {playbook.objections.map((item) => (
                <div
                  key={item.objection}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {item.objection}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {item.response}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    Next action: {item.nextAction}
                  </p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Real-doc request guidance
            </p>
            <div className="mt-4 space-y-4">
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  Ask for these packet examples
                </p>
                <div className="mt-3 space-y-2">
                  {playbook.realDocGuidance.requestList.map((item) => (
                    <p key={item} className="text-sm leading-7 text-[color:var(--muted)]">
                      {item}
                    </p>
                  ))}
                </div>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  Minimal proof checklist
                </p>
                <div className="mt-3 space-y-2">
                  {playbook.realDocGuidance.proofChecklist.map((item) => (
                    <p key={item} className="text-sm leading-7 text-[color:var(--muted)]">
                      {item}
                    </p>
                  ))}
                </div>
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  Rejection reason codes
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {playbook.realDocGuidance.rejectionReasonCodes.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
