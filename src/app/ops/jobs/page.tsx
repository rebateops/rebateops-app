import type { Metadata } from "next";
import Link from "next/link";

import { JobBulkTriagePanel } from "@/components/job-bulk-triage-panel";
import { SectionHeading } from "@/components/section-heading";
import { listEvaluatedJobs } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Jobs",
  description: "Persisted RebateOps jobs powered by the local data layer.",
};

const slaStyles = {
  overdue: "bg-rose-100 text-rose-800",
  due_soon: "bg-amber-100 text-amber-800",
  on_track: "bg-emerald-100 text-emerald-800",
} as const;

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

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

type JobsFilter =
  | "all"
  | "blocked"
  | "ready"
  | "corrections"
  | "today"
  | "needs_outreach"
  | "ready_to_send";

type PageProps = {
  searchParams?: Promise<{
    filter?: string;
    targetId?: string;
  }>;
};

function isBlockedStatus(status: keyof typeof statusStyles) {
  return ["awaiting_docs", "invoice_incomplete", "identity_mismatch"].includes(status);
}

function isNextTouchTodayOrEarlier(value: string) {
  const nextTouch = new Date(value);
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  return nextTouch.getTime() <= endOfToday.getTime();
}

function hasReadyOutbound(job: Awaited<ReturnType<typeof listEvaluatedJobs>>[number]) {
  return job.communications.some(
    (entry) => entry.direction === "outbound" && entry.sendState === "ready",
  );
}

function sortJobs(jobs: Awaited<ReturnType<typeof listEvaluatedJobs>>) {
  const slaOrder = {
    overdue: 0,
    due_soon: 1,
    on_track: 2,
  } as const;

  return [...jobs].sort((left, right) => {
    const slaDelta = slaOrder[left.slaState] - slaOrder[right.slaState];

    if (slaDelta !== 0) {
      return slaDelta;
    }

    if (left.needsOutreach !== right.needsOutreach) {
      return left.needsOutreach ? -1 : 1;
    }

    if (hasReadyOutbound(left) !== hasReadyOutbound(right)) {
      return hasReadyOutbound(left) ? -1 : 1;
    }

    return (
      new Date(left.ownership.nextTouchAt).getTime() -
      new Date(right.ownership.nextTouchAt).getTime()
    );
  });
}

function normalizeFilter(value?: string): JobsFilter {
  if (
    value === "blocked" ||
    value === "ready" ||
    value === "corrections" ||
    value === "today" ||
    value === "needs_outreach" ||
    value === "ready_to_send"
  ) {
    return value;
  }

  return "all";
}

function filterJobs(
  jobs: Awaited<ReturnType<typeof listEvaluatedJobs>>,
  filter: JobsFilter,
) {
  if (filter === "blocked") {
    return sortJobs(jobs.filter((job) => isBlockedStatus(job.status)));
  }

  if (filter === "ready") {
    return sortJobs(jobs.filter((job) => job.status === "ready_for_packet"));
  }

  if (filter === "corrections") {
    return sortJobs(jobs.filter((job) => job.status === "needs_correction"));
  }

  if (filter === "today") {
    return sortJobs(jobs.filter((job) => isNextTouchTodayOrEarlier(job.ownership.nextTouchAt)));
  }

  if (filter === "needs_outreach") {
    return sortJobs(jobs.filter((job) => job.needsOutreach));
  }

  if (filter === "ready_to_send") {
    return sortJobs(jobs.filter((job) => hasReadyOutbound(job)));
  }

  return sortJobs(jobs);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function JobsPage({ searchParams }: PageProps) {
  const jobs = await listEvaluatedJobs();
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeFilter = normalizeFilter(resolvedSearchParams?.filter);
  const targetId = resolvedSearchParams?.targetId?.trim() || undefined;
  const scopedJobs = targetId ? jobs.filter((job) => job.targetId === targetId) : jobs;
  const targetName = targetId ? scopedJobs[0]?.targetName ?? "Linked account" : null;
  const readyCount = scopedJobs.filter((job) => job.status === "ready_for_packet").length;
  const blockedCount = scopedJobs.filter((job) => isBlockedStatus(job.status)).length;
  const correctionCount = scopedJobs.filter((job) => job.status === "needs_correction").length;
  const todayCount = scopedJobs.filter((job) => isNextTouchTodayOrEarlier(job.ownership.nextTouchAt)).length;
  const outreachCount = scopedJobs.filter((job) => job.needsOutreach).length;
  const readyToSendCount = scopedJobs.filter((job) => hasReadyOutbound(job)).length;
  const overdueCount = scopedJobs.filter((job) => job.slaState === "overdue").length;
  const filteredJobs = filterJobs(scopedJobs, activeFilter);
  const workTodayJobs = sortJobs(
    scopedJobs.filter(
      (job) =>
        job.slaState === "overdue" ||
        job.slaState === "due_soon" ||
        isNextTouchTodayOrEarlier(job.ownership.nextTouchAt),
    ),
  ).slice(0, 3);

  function buildFilterHref(filter: JobsFilter) {
    const params = new URLSearchParams();

    if (filter !== "all") {
      params.set("filter", filter);
    }

    if (targetId) {
      params.set("targetId", targetId);
    }

    const query = params.toString();
    return query ? `/ops/jobs?${query}` : "/ops/jobs";
  }
  const filterLinks = [
    { key: "all" as const, label: "All jobs", value: scopedJobs.length },
    { key: "today" as const, label: "Today", value: todayCount },
    { key: "blocked" as const, label: "Blocked", value: blockedCount },
    { key: "ready" as const, label: "Ready", value: readyCount },
    { key: "corrections" as const, label: "Corrections", value: correctionCount },
    { key: "needs_outreach" as const, label: "Needs outreach", value: outreachCount },
    { key: "ready_to_send" as const, label: "Ready to send", value: readyToSendCount },
  ];
  const activeFilterLabel =
    filterLinks.find((filterLink) => filterLink.key === activeFilter)?.label ?? "All jobs";

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Live jobs
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Persisted packet pipeline powered by the local data layer.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                These jobs are no longer static demo cards. They come from the
                persisted RebateOps store and are evaluated through the same
                rule engine used by the intake prototype and API.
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
                href="/ops/intake"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open intake
              </Link>
              {targetId ? (
                <Link
                  href="/ops/jobs"
                  className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Clear account scope
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Total jobs
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{scopedJobs.length}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Work today
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{todayCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Overdue
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{overdueCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Ready to send
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{readyToSendCount}</p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-4 sm:px-8 lg:px-12">
        <div className="glass-panel rounded-[1.75rem] p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                Work today
              </p>
              <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
                The list below is ordered for operator triage, but these are the highest-pressure jobs right now based on SLA, outreach need, and next-touch timing.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={buildFilterHref("today")}
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open today view
              </Link>
              <Link
                href={buildFilterHref("ready_to_send")}
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open ready-to-send view
              </Link>
            </div>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {workTodayJobs.length === 0 ? (
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                Nothing is due today yet. New intake or follow-up work will appear here once the queue heats up.
              </p>
            ) : (
              workTodayJobs.map((job) => (
                <Link
                  key={job.id}
                  href={`/ops/jobs/${job.id}`}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4 transition hover:border-black/[0.18]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {job.customer}
                    </p>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${slaStyles[job.slaState]}`}
                    >
                      {formatLabel(job.slaState)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{job.blocker}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {job.contractor} · {formatDateTime(job.ownership.nextTouchAt)}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Persistent records"
          title="Jobs the system can actually work"
          description="This view is now tuned for operator throughput. Filters surface what needs action today, what is blocked, and what can move with outbound follow-up immediately."
        />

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

        <div className="mt-8">
          <JobBulkTriagePanel
            jobIds={filteredJobs.map((job) => job.id)}
            filterLabel={activeFilterLabel}
            targetName={targetName}
          />
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {filteredJobs.length === 0 ? (
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No jobs match the current filter yet. Switch filters or create a
                new intake record to seed the queue.
              </p>
            </article>
          ) : (
            filteredJobs.map((job) => (
              <article key={job.id} className="glass-panel rounded-[1.75rem] p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                      {job.contractor}
                    </p>
                    <h2 className="font-display mt-2 text-3xl leading-tight">
                      {job.customer}
                    </h2>
                    <p className="mt-2 text-sm text-[color:var(--muted)]">
                      {job.city} · {job.utilityTerritory}
                    </p>
                    {job.targetId && job.targetName ? (
                      <Link
                        href={`/ops/targets/${job.targetId}`}
                        className="mt-3 inline-flex rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)] transition hover:border-black/[0.18]"
                      >
                        Account · {job.targetName}
                      </Link>
                    ) : (
                      <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Unlinked account
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${statusStyles[job.status]}`}
                  >
                    {formatLabel(job.status)}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 text-sm text-[color:var(--muted)] sm:grid-cols-2">
                  <p>Readiness score: {job.readinessScore}%</p>
                  <p>Missing items: {job.missingItems.length}</p>
                  <p>Docs on hand: {job.docsOnHand.length}</p>
                  <p>Timing: {job.dueWindow}</p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${slaStyles[job.slaState]}`}
                  >
                    SLA · {formatLabel(job.slaState)}
                  </span>
                  <span className="rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]">
                    Assignee · {job.ownership.assignedTo}
                  </span>
                  <span className="rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]">
                    Next touch · {formatDateTime(job.ownership.nextTouchAt)}
                  </span>
                  {job.needsOutreach ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                      Needs outreach
                    </span>
                  ) : null}
                  {hasReadyOutbound(job) ? (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                      Ready to send
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 rounded-[1.3rem] border border-black/[0.08] bg-white/[0.5] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                    Current blocker
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {job.blocker}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {job.docsOnHand.map((doc) => (
                    <span
                      key={doc}
                      className="rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]"
                    >
                      {doc}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex gap-3">
                  <Link
                    href={`/ops/jobs/${job.id}`}
                    className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                  >
                    Open job detail
                  </Link>
                  <Link
                    href={`/ops/jobs/${job.id}/packet`}
                    className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    Packet workspace
                  </Link>
                  <a
                    href={`/api/jobs/${job.id}`}
                    className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    View API JSON
                  </a>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
