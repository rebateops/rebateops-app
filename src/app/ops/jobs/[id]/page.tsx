import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JobAssetPanel } from "@/components/job-asset-panel";
import { JobCommunicationPanel } from "@/components/job-communication-panel";
import { JobBlockerResolutionPanel } from "@/components/job-blocker-resolution-panel";
import { JobDocumentPanel } from "@/components/job-document-panel";
import { JobNotesPanel } from "@/components/job-notes-panel";
import { JobOwnershipPanel } from "@/components/job-ownership-panel";
import { JobOperatorPanel } from "@/components/job-operator-panel";
import { JobPacketPanel } from "@/components/job-packet-panel";
import { JobRecipientPanel } from "@/components/job-recipient-panel";
import { JobUploadRequestPanel } from "@/components/job-upload-request-panel";
import { SectionHeading } from "@/components/section-heading";
import { getReviewCopilotSummary } from "@/lib/automation-state";
import { getEvaluatedJob, getJobRecord } from "@/lib/rebate-store";
import { getRecommendedTemplateForJob, getTemplatesForJob } from "@/lib/templates-data";
import { getTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const job = await getEvaluatedJob(id);

  return {
    title: job ? `${job.customer} Job` : "Job Detail",
    description: "Persisted RebateOps job detail view.",
  };
}

const statusStyles = {
  intake_started: "bg-slate-200 text-slate-700",
  awaiting_docs: "bg-amber-100 text-amber-800",
  invoice_incomplete: "bg-rose-100 text-rose-800",
  identity_mismatch: "bg-orange-100 text-orange-800",
  ready_for_packet: "bg-emerald-100 text-emerald-800",
  submitted: "bg-sky-100 text-sky-800",
  needs_correction: "bg-fuchsia-100 text-fuchsia-800",
  approved: "bg-teal-100 text-teal-800",
} as const;

const slaStyles = {
  overdue: "bg-rose-100 text-rose-800",
  due_soon: "bg-amber-100 text-amber-800",
  on_track: "bg-emerald-100 text-emerald-800",
} as const;

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function JobDetailPage({ params }: PageProps) {
  const { id } = await params;
  const [job, record, reviewCopilot] = await Promise.all([
    getEvaluatedJob(id),
    getJobRecord(id),
    getReviewCopilotSummary(id),
  ]);

  if (!job || !record) {
    notFound();
  }

  const recommendedTemplate = getRecommendedTemplateForJob(job);
  const availableTemplates = getTemplatesForJob(job);
  const linkedTarget = job.targetId ? await getTarget(job.targetId) : null;
  const completedChecklistItems = job.packetChecklist.filter((item) => item.done).length;
  const canLock = job.packetChecklist.every((item) => item.done);
  const canExport = canLock && job.packetState === "locked";

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Job detail
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                {job.customer}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                {job.contractor} · {job.city} · {job.packetTarget}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${statusStyles[job.status]}`}
              >
                {job.status.replaceAll("_", " ")}
              </span>
              <Link
                href="/ops/jobs"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to jobs
              </Link>
              <Link
                href={`/ops/jobs/${job.id}/packet`}
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Packet workspace
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Readiness
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{job.readinessScore}%</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Missing items
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{job.missingItems.length}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Docs on hand
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{job.docsOnHand.length}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Install date
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">{job.installDate}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5 md:col-span-2">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Follow-up SLA
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${slaStyles[job.slaState]}`}
                >
                  {job.slaState.replaceAll("_", " ")}
                </span>
                <p className="text-sm leading-7 text-[color:var(--foreground)]">
                  Next touch {formatDateTime(job.ownership.nextTouchAt)}
                </p>
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5 md:col-span-2">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Linked account
              </p>
              {job.targetId && job.targetName ? (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <p className="text-sm leading-7 text-[color:var(--foreground)]">
                    {job.targetName}
                    {linkedTarget ? ` · ${linkedTarget.stage.replaceAll("_", " ")}` : ""}
                  </p>
                  <Link
                    href={`/ops/targets/${job.targetId}`}
                    className="rounded-full border border-black/[0.10] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    Open target
                  </Link>
                </div>
              ) : (
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  This job is not linked to a pilot account yet.
                </p>
              )}
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <div className="grid gap-5 xl:grid-cols-[1.05fr_0.85fr_0.85fr_1.05fr]">
          <JobOperatorPanel jobId={job.id} initialDraft={record.draft} />
          <JobOwnershipPanel jobId={job.id} initialOwnership={job.ownership} />
          <JobNotesPanel jobId={job.id} />
          <JobRecipientPanel jobId={job.id} recipientProfiles={job.recipientProfiles} />
        </div>
      </section>

      {reviewCopilot ? (
        <section className="relative mx-auto max-w-7xl px-6 py-2 sm:px-8 lg:px-12">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-4xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Review copilot
                </p>
                <p className="mt-3 text-base leading-8 text-[color:var(--foreground)]">
                  {reviewCopilot.summary}
                </p>
                {reviewCopilot.recommendedNextActions.length > 0 ? (
                  <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.62] px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Suggested next action
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {reviewCopilot.recommendedNextActions[0]}
                    </p>
                  </div>
                ) : null}
                {reviewCopilot.unresolvedQuestions.length > 0 ? (
                  <div className="mt-4 rounded-[1rem] border border-amber-200 bg-amber-50 px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-800">
                      Outstanding uncertainty
                    </p>
                    <div className="mt-2 space-y-2">
                      {reviewCopilot.unresolvedQuestions.map((question) => (
                        <p key={question} className="text-sm leading-7 text-amber-950">
                          {question}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {reviewCopilot.likelyBlockerCategories.length > 0 ? (
                  <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.62] px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Likely blocker categories
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {reviewCopilot.likelyBlockerCategories.map((category) => (
                        <span
                          key={category}
                          className="rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]"
                        >
                          {category}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                {reviewCopilot.presenceMatrix.length > 0 ? (
                  <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.62] px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Packet comparison
                    </p>
                    <div className="mt-3 space-y-3">
                      {reviewCopilot.presenceMatrix.map((row) => (
                        <div key={row.documentType} className="rounded-[0.9rem] border border-black/[0.06] bg-white px-3 py-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            <span>{row.documentType.replaceAll("_", " ")}</span>
                            <span>Approved: {row.approvedExample}</span>
                            <span>Corrected: {row.correctedExample}</span>
                          </div>
                          <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                            {row.notes}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.62] px-4 py-4 text-sm leading-7 text-[color:var(--muted)]">
                <p>Generated {formatDateTime(reviewCopilot.generatedAt)}</p>
                <p className="mt-2">
                  Confidence {(reviewCopilot.confidence * 100).toFixed(0)}%
                </p>
                <p className="mt-2">{reviewCopilot.reminder}</p>
                {reviewCopilot.documentProfiles.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Detected documents
                    </p>
                    {reviewCopilot.documentProfiles.map((profile) => (
                      <p key={`${profile.filename}-${profile.inferredType}`} className="text-xs leading-6 text-[color:var(--foreground)]">
                        {profile.filename}: {profile.inferredType.replaceAll("_", " ")} · {profile.packetRole.replaceAll("_", " ")} · {(profile.confidence * 100).toFixed(0)}%
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </article>
        </section>
      ) : null}

      <section className="relative mx-auto max-w-7xl px-6 py-2 sm:px-8 lg:px-12">
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <JobCommunicationPanel
            jobId={job.id}
            assignedTo={job.ownership.assignedTo}
            initialNextTouchAt={job.ownership.nextTouchAt}
            initialCommunications={job.communications}
            recipientProfiles={job.recipientProfiles}
            recommendedTemplate={recommendedTemplate}
            availableTemplates={availableTemplates}
          />
          <JobUploadRequestPanel
            jobId={job.id}
            initialNextTouchAt={job.ownership.nextTouchAt}
            recipientProfiles={job.recipientProfiles}
            missingItems={job.missingItems}
            recommendedTemplate={recommendedTemplate}
            availableTemplates={availableTemplates}
          />
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Blocker"
          title="What is stopping this job right now"
          description="The job detail view makes the evaluator's current conclusion explicit so the office or operator can respond quickly."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Current blocker
            </p>
            <p className="mt-4 text-base leading-8 text-[color:var(--foreground)]">
              {job.blocker}
            </p>

            <div className="mt-6 space-y-3">
              {job.missingItems.length === 0 ? (
                <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
                  No missing items remain. This packet can move into human review and assembly.
                </p>
              ) : (
                job.missingItems.map((item) => (
                  <div
                    key={item.code}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-medium text-[color:var(--foreground)]">
                        {item.label}
                      </p>
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {item.owner} · {item.severity}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {item.note}
                    </p>
                  </div>
                ))
              )}
            </div>
          </article>

          <div className="space-y-5">
            <JobBlockerResolutionPanel
              jobId={job.id}
              initialDraft={record.draft}
              missingItems={job.missingItems}
            />
            <JobPacketPanel
              jobId={job.id}
              packetState={job.packetState}
              checklist={job.packetChecklist}
              exportArtifacts={job.exportArtifacts}
              shareLinks={job.shareLinks}
              readinessScore={job.readinessScore}
              blocker={job.blocker}
              missingItems={job.missingItems.map((item) => item.label)}
              assetsCount={job.assets.length}
              canLock={canLock}
              canExport={canExport}
            />

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Queue ownership
              </p>
              <div className="mt-4 space-y-3 text-sm text-[color:var(--foreground)]">
                <p>Assigned to: {job.ownership.assignedTo}</p>
                <p>Team: {job.ownership.team.replaceAll("_", " ")}</p>
                <p>SLA: {job.slaState.replaceAll("_", " ")}</p>
                <p>Next touch: {formatDateTime(job.ownership.nextTouchAt)}</p>
                <p>Last touched: {formatDateTime(job.ownership.lastTouchedAt)}</p>
                <p>Checklist progress: {job.packetChecklist.length === 0 ? 0 : Math.round((completedChecklistItems / job.packetChecklist.length) * 100)}%</p>
              </div>
            </article>

            <JobDocumentPanel jobId={job.id} initialDocuments={job.documents} />
            <JobAssetPanel jobId={job.id} initialAssets={job.assets} />

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Recent follow-up
              </p>
              <div className="mt-4 space-y-3">
                {job.communications.length === 0 ? (
                  <p className="text-sm text-[color:var(--muted)]">No communication logged yet.</p>
                ) : (
                  [...job.communications].reverse().slice(0, 3).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-medium text-[color:var(--foreground)]">
                          {entry.direction} {entry.channel} · {entry.contact}
                        </p>
                        <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                          {entry.outcome.replaceAll("_", " ")}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {entry.summary}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Notes
              </p>
              <div className="mt-4 space-y-3">
                {job.notes.length === 0 ? (
                  <p className="text-sm text-[color:var(--muted)]">No notes yet.</p>
                ) : (
                  job.notes.map((note) => (
                    <p
                      key={note}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm leading-7 text-[color:var(--foreground)]"
                    >
                      {note}
                    </p>
                  ))
                )}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Timeline
              </p>
              <div className="mt-4 space-y-3">
                {[...job.timeline].reverse().map((event) => (
                  <div
                    key={event.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-medium text-[color:var(--foreground)]">
                        {event.label}
                      </p>
                      <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {event.kind.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {event.actor} · {formatDateTime(event.at)}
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
