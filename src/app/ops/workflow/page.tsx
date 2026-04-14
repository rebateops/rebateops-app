import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import {
  automationLoop,
  internalChecklistGroups,
  workflowJobs,
  workflowStats,
} from "@/lib/workflow-data";

export const metadata: Metadata = {
  title: "Workflow Prototype",
  description:
    "Internal RebateOps prototype for jobs, packet readiness, missing items, and correction loops.",
};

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

function formatStatus(status: keyof typeof statusStyles) {
  return status.replaceAll("_", " ");
}

export default function WorkflowPage() {
  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Workflow prototype
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                RebateOps internal workflow modeled from public Illinois packet rules.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This is the first operational surface for the product: jobs,
                packet readiness, missing-item chasing, and correction loops
                derived from public Nicor and Illinois program materials.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to ops
              </Link>
              <a
                href="#jobs"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                View jobs
              </a>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {workflowStats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5"
              >
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  {stat.label}
                </p>
                <p className="font-display mt-3 text-5xl leading-none">
                  {stat.value}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                  {stat.note}
                </p>
              </div>
            ))}
          </div>
        </header>
      </section>

      <section
        id="jobs"
        className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12"
      >
        <SectionHeading
          eyebrow="Jobs"
          title="Sample packet pipeline"
          description="These jobs use public checklist logic to show how the first concierge workflow can represent readiness, blockers, and the next action."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {workflowJobs.map((job) => (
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
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${statusStyles[job.status]}`}
                >
                  {formatStatus(job.status)}
                </span>
              </div>

              <div className="mt-5 grid gap-3 text-sm text-[color:var(--muted)] sm:grid-cols-2">
                <p>Packet target: {job.packetTarget}</p>
                <p>Install date: {job.installDate}</p>
                <p>Equipment: {job.equipment}</p>
                <p>Timing: {job.dueWindow}</p>
                <p>Readiness score: {job.readinessScore}%</p>
              </div>

              <div className="mt-5 rounded-[1.3rem] border border-black/[0.08] bg-white/[0.5] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                  Current blocker
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                  {job.blocker}
                </p>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
                  Docs on hand
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {job.docsOnHand.map((doc) => (
                    <span
                      key={doc}
                      className="rounded-full border border-black/[0.08] bg-white/[0.62] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]"
                    >
                      {doc}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
                  Missing items
                </p>
                <div className="mt-3 space-y-3">
                  {job.missingItems.length === 0 ? (
                    <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                      No missing items. This job can move into packet assembly.
                    </p>
                  ) : (
                    job.missingItems.map((item) => (
                      <div
                        key={`${job.id}-${item.label}`}
                        className="rounded-[1rem] border border-black/[0.08] bg-white/[0.6] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-[color:var(--foreground)]">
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
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Checklist engine"
          title="The public-rule foundation"
          description="This is the first reusable packet-prep library built from public Illinois program materials and utility-facing invoice guidance."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {internalChecklistGroups.map((group) => (
            <article key={group.title} className="glass-panel rounded-[1.6rem] p-5">
              <p className="font-display text-3xl leading-tight">{group.title}</p>
              <div className="mt-4 space-y-3">
                {group.items.map((item) => (
                  <p
                    key={item}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm leading-6 text-[color:var(--foreground)]"
                  >
                    {item}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Automation loop"
          title="What the product should automate first"
          description="The first wedge is not full autonomous filing. It is removing the back-and-forth that keeps packets from ever becoming submission-ready."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-4">
          {automationLoop.map((step) => (
            <article key={step.title} className="glass-panel rounded-[1.6rem] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                RebateOps step
              </p>
              <h3 className="font-display mt-3 text-3xl leading-tight">
                {step.title}
              </h3>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {step.detail}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
