import type { Metadata } from "next";
import Link from "next/link";
import { JobBulkTriagePanel } from "@/components/job-bulk-triage-panel";
import { SectionHeading } from "@/components/section-heading";
import { listEvaluatedJobs } from "@/lib/rebate-store";
import { deriveReviewQueue, summarizeQueue } from "@/lib/review-queue-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Review Queue",
  description:
    "Internal RebateOps review queue showing urgency and next actions across active jobs.",
};

type QueueFilter = "all" | "overdue" | "needs_outreach" | "ready_to_send";
type ExtendedQueueFilter =
  | QueueFilter
  | "critical"
  | "due_soon"
  | "office"
  | "utility";

type PageProps = {
  searchParams?: Promise<{
    filter?: string;
    targetId?: string;
  }>;
};

const priorityStyles = {
  critical: "bg-rose-100 text-rose-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-emerald-100 text-emerald-800",
} as const;

const slaStyles = {
  overdue: "bg-rose-100 text-rose-800",
  due_soon: "bg-amber-100 text-amber-800",
  on_track: "bg-emerald-100 text-emerald-800",
} as const;

function normalizeFilter(value?: string): ExtendedQueueFilter {
  if (
    value === "overdue" ||
    value === "needs_outreach" ||
    value === "ready_to_send" ||
    value === "critical" ||
    value === "due_soon" ||
    value === "office" ||
    value === "utility"
  ) {
    return value;
  }

  return "all";
}

function filterQueue(
  queue: ReturnType<typeof deriveReviewQueue>,
  filter: ExtendedQueueFilter,
) {
  if (filter === "overdue") {
    return queue.filter((item) => item.slaState === "overdue");
  }

  if (filter === "needs_outreach") {
    return queue.filter((item) => item.needsOutreach);
  }

  if (filter === "ready_to_send") {
    return queue.filter((item) => item.readyToSend);
  }

  if (filter === "critical") {
    return queue.filter((item) => item.priority === "critical");
  }

  if (filter === "due_soon") {
    return queue.filter((item) => item.slaState === "due_soon");
  }

  if (filter === "office") {
    return queue.filter((item) => item.team === "office");
  }

  if (filter === "utility") {
    return queue.filter((item) => item.owner === "utility");
  }

  return queue;
}

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

export default async function QueuePage({ searchParams }: PageProps) {
  const jobs = await listEvaluatedJobs();
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeFilter = normalizeFilter(resolvedSearchParams?.filter);
  const targetId = resolvedSearchParams?.targetId?.trim() || undefined;
  const scopedJobs = targetId ? jobs.filter((job) => job.targetId === targetId) : jobs;
  const targetName = targetId ? scopedJobs[0]?.targetName ?? "Linked account" : null;
  const fullQueue = deriveReviewQueue(scopedJobs);
  const reviewQueue = filterQueue(fullQueue, activeFilter);
  const prioritySummary = summarizeQueue(fullQueue);
  const focusNow = fullQueue.filter(
    (item) =>
      item.priority === "critical" ||
      item.slaState === "due_soon" ||
      item.readyToSend,
  ).slice(0, 4);
  const dueSoonCount = fullQueue.filter((item) => item.slaState === "due_soon").length;
  const officeCount = fullQueue.filter((item) => item.team === "office").length;
  const utilityCount = fullQueue.filter((item) => item.owner === "utility").length;
  const readyToSendCount = fullQueue.filter((item) => item.readyToSend).length;
  const needsOutreachCount = fullQueue.filter((item) => item.needsOutreach).length;

  function buildFilterHref(filter: ExtendedQueueFilter) {
    const params = new URLSearchParams();

    if (filter !== "all") {
      params.set("filter", filter);
    }

    if (targetId) {
      params.set("targetId", targetId);
    }

    const query = params.toString();
    return query ? `/ops/queue?${query}` : "/ops/queue";
  }

  const filterLinks = [
    { key: "all" as const, label: "All", value: fullQueue.length },
    {
      key: "critical" as const,
      label: "Critical",
      value: fullQueue.filter((item) => item.priority === "critical").length,
    },
    {
      key: "overdue" as const,
      label: "Overdue",
      value: fullQueue.filter((item) => item.slaState === "overdue").length,
    },
    {
      key: "due_soon" as const,
      label: "Due soon",
      value: dueSoonCount,
    },
    {
      key: "needs_outreach" as const,
      label: "Needs outreach",
      value: needsOutreachCount,
    },
    {
      key: "ready_to_send" as const,
      label: "Ready to send",
      value: readyToSendCount,
    },
    {
      key: "office" as const,
      label: "Office team",
      value: officeCount,
    },
    {
      key: "utility" as const,
      label: "Utility-owned",
      value: utilityCount,
    },
  ];
  const activeFilterLabel =
    filterLinks.find((filterLink) => filterLink.key === activeFilter)?.label ?? "All";

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Review queue
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Operational queue for deciding what gets touched next.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                The queue converts status labels into action. It prioritizes
                blocked jobs, correction loops, and the fastest wins so the
                office team or pilot operator knows what to do next.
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
                href="/ops/outbound"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open outbound queue
              </Link>
              <Link
                href="/ops/workflow"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open workflow
              </Link>
              {targetId ? (
                <Link
                  href="/ops/queue"
                  className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Clear account scope
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {prioritySummary.map((item) => (
              <div
                key={item.label}
                className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5"
              >
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  {item.label}
                </p>
                <p className="font-display mt-3 text-5xl leading-none">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-4">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Due soon
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{dueSoonCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Needs outreach
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{needsOutreachCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Office-owned
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{officeCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Utility blockers
              </p>
              <p className="font-display mt-3 text-5xl leading-none">{utilityCount}</p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-4 sm:px-8 lg:px-12">
        <div className="glass-panel rounded-[1.75rem] p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                Focus now
              </p>
              <p className="mt-2 text-base leading-8 text-[color:var(--muted)]">
                These are the queue items with the most immediate operational pressure based on priority, due-soon timing, or a send-ready draft.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={buildFilterHref("critical")}
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open critical view
              </Link>
              <Link
                href={buildFilterHref("ready_to_send")}
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open send-ready view
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-4">
            {focusNow.length === 0 ? (
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                Nothing is spiking right now. New job activity will appear here once the queue heats up.
              </p>
            ) : (
              focusNow.map((item) => (
                <Link
                  key={item.jobId}
                  href={`/ops/jobs/${item.jobId}`}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4 transition hover:border-black/[0.18]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {item.customer}
                    </p>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${priorityStyles[item.priority]}`}
                    >
                      {item.priority}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{item.reason}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {item.assignee} · {item.dueLabel}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Action queue"
          title="What should happen next"
          description="This queue makes the workflow operational by attaching urgency, ownership, and one recommended action to each active job."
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
            jobIds={reviewQueue.map((item) => item.jobId)}
            filterLabel={activeFilterLabel}
            targetName={targetName}
          />
        </div>

        <div className="mt-10 space-y-4">
          {reviewQueue.map((item) => (
            <article key={item.jobId} className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-4xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                      {item.contractor}
                    </p>
                    <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                      {item.customer}
                    </span>
                    <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                      {formatLabel(item.status)}
                    </span>
                    <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                      {formatLabel(item.packetState)}
                    </span>
                  </div>
                  <p className="mt-3 text-base font-semibold leading-7 text-[color:var(--foreground)]">
                    {item.reason}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    Recommended next action: {item.recommendedAction}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]">
                      Team · {formatLabel(item.team)}
                    </span>
                    <span className="rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]">
                      Owner · {item.owner}
                    </span>
                    {item.needsOutreach ? (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                        Needs outreach
                      </span>
                    ) : null}
                    {item.readyToSend ? (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                        Ready draft available
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-col items-start gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${priorityStyles[item.priority]}`}
                  >
                    {item.priority}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${slaStyles[item.slaState]}`}
                  >
                    {formatLabel(item.slaState)}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Assignee: {item.assignee}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Team: {item.team.replaceAll("_", " ")}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Blocker owner: {item.owner}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Next touch: {item.dueLabel}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/ops/jobs/${item.jobId}`}
                      className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                    >
                      Open job
                    </Link>
                    {item.readyToSend ? (
                      <Link
                        href={buildFilterHref("ready_to_send")}
                        className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                      >
                        Send queue
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
