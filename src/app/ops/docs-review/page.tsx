import type { Metadata } from "next";
import Link from "next/link";

import { SectionHeading } from "@/components/section-heading";
import { listReviewCopilotSummaries } from "@/lib/automation-state";
import { buildDocumentRequestTemplate } from "@/lib/document-request-templates";
import {
  buildDocumentReviewNextAction,
  listDocumentReviewQueue,
  type DocumentReviewFilter,
} from "@/lib/document-review";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Docs Review",
  description:
    "Cross-job asset review board for uploaded paperwork, extraction review, and classification cleanup.",
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatTeamLabel(value: string) {
  return value.replaceAll("_", " ");
}

function formatClassificationLabel(value: string) {
  if (value === "equipment_proof") {
    return "equipment proof";
  }

  return value.replaceAll("_", " ");
}

function formatExtractionStatusLabel(value: string) {
  if (value === "needs_review") {
    return "needs extraction review";
  }

  return value.replaceAll("_", " ");
}

function formatValidationStatusLabel(value: string) {
  if (value === "pending_real_validation") {
    return "pending proof decision";
  }

  if (value === "real_accepted") {
    return "accepted for live proof";
  }

  if (value === "real_rejected") {
    return "rejected for live proof";
  }

  return value.replaceAll("_", " ");
}

function formatBlockerCategoryLabel(value: string) {
  return value.replaceAll("_", " ");
}

type PageProps = {
  searchParams?: Promise<{
    filter?: string;
  }>;
};

function normalizeFilter(value?: string): DocumentReviewFilter {
  if (
    value === "real_docs" ||
    value === "demo_only" ||
    value === "pending_validation" ||
    value === "rejected" ||
    value === "ai_issues" ||
    value === "corrections" ||
    value === "pending"
  ) {
    return value;
  }

  return "all";
}

export default async function DocsReviewPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeFilter = normalizeFilter(resolvedSearchParams?.filter);
  const [allRows, reviewCopilotSummaries] = await Promise.all([
    listDocumentReviewQueue(),
    listReviewCopilotSummaries(),
  ]);
  const rows =
    activeFilter === "all" ? allRows : await listDocumentReviewQueue(activeFilter);
  const reviewCopilotByJobId = new Map(
    reviewCopilotSummaries.map((summary) => [summary.jobId, summary]),
  );
  const reviewNow = rows.filter((row) => row.priorityLabel === "review now").length;
  const sharedUploads = rows.filter((row) => row.source === "shared_upload").length;
  const unknownDocs = rows.filter((row) => row.classification === "unknown").length;
  const pendingSuggestions = rows.filter((row) => row.suggestionsPending > 0).length;
  const filterLinks = [
    { key: "all" as const, label: "All", value: allRows.length },
    { key: "real_docs" as const, label: "Real docs", value: allRows.filter((row) => row.proofOrigin === "live_upload").length },
    { key: "demo_only" as const, label: "Demo only", value: allRows.filter((row) => row.validationStatus === "demo_only").length },
    { key: "pending_validation" as const, label: "Pending validation", value: allRows.filter((row) => row.validationStatus === "pending_real_validation").length },
    { key: "rejected" as const, label: "Rejected", value: allRows.filter((row) => row.validationStatus === "real_rejected").length },
    { key: "ai_issues" as const, label: "AI issues", value: allRows.filter((row) => Boolean(row.aiReviewError)).length },
    { key: "corrections" as const, label: "Corrections", value: allRows.filter((row) => row.correctionNotice).length },
    { key: "pending" as const, label: "Pending decision", value: allRows.filter((row) => row.pendingOperatorDecision).length },
  ];
  const focusRow = rows[0];

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Docs review
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Review uploaded paperwork before it quietly becomes packet debt.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board is the cross-job asset queue for shared uploads, unknown docs, and
                extracted fields that still need operator acceptance.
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
                href="/ops/jobs"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open jobs
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Review queue"
          title="Files that still need a human decision"
          description="Unknown classifications, shared uploads, extraction suggestions, and AI review failures all roll up here so the office can clear them in one place."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Review now</p>
            <p className="font-display mt-3 text-4xl leading-none">{reviewNow}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Shared uploads</p>
            <p className="font-display mt-3 text-4xl leading-none">{sharedUploads}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Unknown docs</p>
            <p className="font-display mt-3 text-4xl leading-none">{unknownDocs}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Pending suggestions</p>
            <p className="font-display mt-3 text-4xl leading-none">{pendingSuggestions}</p>
          </article>
        </div>

        {focusRow ? (
          <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Focus now
                </p>
                <p className="mt-3 text-2xl font-semibold text-[color:var(--foreground)]">
                  Review {focusRow.filename} for {focusRow.customer}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  {focusRow.validationNote
                    ? focusRow.validationNote
                    : `This ${formatClassificationLabel(focusRow.classification)} file is the cleanest next review item in the queue.`}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  Queue owner: {focusRow.assignee} · team {formatTeamLabel(focusRow.team)} · next touch{" "}
                  {formatDateTime(focusRow.nextTouchAt)}
                </p>
                {reviewCopilotByJobId.get(focusRow.jobId) ? (
                  <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.6] px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Copilot summary
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {reviewCopilotByJobId.get(focusRow.jobId)?.summary}
                    </p>
                    {reviewCopilotByJobId.get(focusRow.jobId)?.likelyBlockerCategories.length ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                            {reviewCopilotByJobId.get(focusRow.jobId)?.likelyBlockerCategories.map((category) => (
                              <span
                                key={category}
                                className="rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]"
                              >
                            {formatBlockerCategoryLabel(category)}
                              </span>
                            ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={focusRow.detailHref}
                  className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  Open job review
                </Link>
                <Link
                  href={`${focusRow.detailHref}#job-upload-request-panel`}
                  className="rounded-full border border-teal-300 px-5 py-3 text-sm font-semibold text-teal-900 transition hover:border-teal-400"
                >
                  Open request panel
                </Link>
              </div>
            </div>
          </article>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          {filterLinks.map((filterLink) => (
            <Link
              key={filterLink.key}
              href={
                filterLink.key === "all"
                  ? "/ops/docs-review"
                  : `/ops/docs-review?filter=${filterLink.key}`
              }
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                activeFilter === filterLink.key
                  ? "bg-[color:var(--foreground)] text-white"
                  : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
              }`}
            >
              {filterLink.label} · {filterLink.value}
            </Link>
          ))}
        </div>

        <div className="mt-10 space-y-4">
          {rows.length === 0 ? (
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No document-review work is waiting right now.
              </p>
            </article>
          ) : (
            rows.map((row) => (
              <article key={row.assetId} className="glass-panel rounded-[1.75rem] p-6">
                {(() => {
                  const nextAction = buildDocumentReviewNextAction(row);
                  const reviewCopilot = reviewCopilotByJobId.get(row.jobId);
                  const requestTemplate =
                    row.validationStatus === "real_accepted" ||
                    row.validationStatus === "pending_real_validation"
                      ? null
                      : buildDocumentRequestTemplate({
                          filename: row.filename,
                          classification: row.classification,
                          validationStatus: row.validationStatus,
                          validationNote: row.validationNote,
                          proofOrigin: row.proofOrigin,
                        });

                  return (
                    <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                      <div className="max-w-4xl">
                        <div className="flex flex-wrap items-center gap-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                            {row.contractor}
                          </p>
                          <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                            {row.customer}
                          </span>
                          <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                            {row.priorityLabel}
                          </span>
                        </div>

                        <p className="mt-4 text-base font-semibold leading-7 text-[color:var(--foreground)]">
                          {row.filename}
                        </p>
                        <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                          {formatClassificationLabel(row.classification)} · {formatExtractionStatusLabel(row.extractionStatus)} · uploaded {formatDateTime(row.uploadedAt)}
                        </p>
                        <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                          Suggestions pending: {row.suggestionsPending} · Job readiness: {row.readinessScore}%
                        </p>
                        <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                          Queue owner: {row.assignee} · team {formatTeamLabel(row.team)} · next touch{" "}
                          {formatDateTime(row.nextTouchAt)}
                        </p>
                        <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                          Proof: {row.proofOrigin.replaceAll("_", " ")} · {formatValidationStatusLabel(row.validationStatus)}
                        </p>
                        {row.importSourceLabel ? (
                          <p className="mt-2 rounded-[0.9rem] border border-black/[0.08] bg-white/[0.62] px-4 py-3 text-sm leading-7 text-[color:var(--muted)]">
                            Source: {row.importSourceLabel}
                          </p>
                        ) : null}
                        {row.validationNote ? (
                          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                            Review note: {row.validationNote}
                          </p>
                        ) : null}
                        {reviewCopilot ? (
                          <div className="mt-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.62] px-4 py-3">
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                              Copilot summary
                            </p>
                            <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                              {reviewCopilot.summary}
                            </p>
                            {reviewCopilot.recommendedNextActions.length > 0 ? (
                              <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                                Suggested next action: {reviewCopilot.recommendedNextActions[0]}
                              </p>
                            ) : null}
                            {reviewCopilot.presenceMatrix.length > 0 ? (
                              <div className="mt-3 space-y-1">
                                {reviewCopilot.presenceMatrix.slice(0, 2).map((matrixRow) => (
                                  <p key={matrixRow.documentType} className="text-xs leading-6 text-[color:var(--muted)]">
                                    {formatBlockerCategoryLabel(matrixRow.documentType)}: approved {matrixRow.approvedExample}, corrected {matrixRow.correctedExample}
                                  </p>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                        <div className="mt-4 rounded-[1rem] border border-amber-200 bg-amber-50 px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-800">
                            Next action
                          </p>
                          <p className="mt-2 text-sm font-semibold text-amber-950">
                            {nextAction.title}
                          </p>
                          <p className="mt-2 text-sm leading-7 text-amber-900">
                            {nextAction.detail}
                          </p>
                          <p className="mt-2 text-sm leading-7 text-amber-950">
                            {nextAction.cue}
                          </p>
                        </div>
                        {requestTemplate ? (
                          <div className="mt-4 rounded-[1rem] border border-teal-200 bg-teal-50 px-4 py-3">
                            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-800">
                              Suggested contractor follow-up
                            </p>
                            <p className="mt-2 text-sm font-semibold text-teal-950">
                              {requestTemplate.title}
                            </p>
                            <p className="mt-2 text-sm leading-7 text-teal-900">
                              {requestTemplate.requestText}
                            </p>
                            <Link
                              href={`${row.detailHref}#job-upload-request-panel`}
                              className="mt-3 inline-flex rounded-full border border-teal-300 px-4 py-2 text-sm font-semibold text-teal-900 transition hover:border-teal-400"
                            >
                              Open request panel
                            </Link>
                          </div>
                        ) : null}
                        {row.aiReviewError ? (
                          <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                            AI review issue: {row.aiReviewError}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-col items-start gap-3">
                        <Link
                          href={row.detailHref}
                          className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                        >
                          Open job
                        </Link>
                        <Link
                          href={`${row.detailHref}#job-upload-request-panel`}
                          className="rounded-full border border-teal-300 px-4 py-2 text-sm font-semibold text-teal-900 transition hover:border-teal-400"
                        >
                          Open request panel
                        </Link>
                        <a
                          href={row.fileHref}
                          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          Open file
                        </a>
                      </div>
                    </div>
                  );
                })()}
              </article>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
