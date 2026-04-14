import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import { listEvaluatedJobs } from "@/lib/rebate-store";
import {
  getRecommendedTemplateForJob,
  getTemplatesForJob,
  templateGroups,
  templateRules,
} from "@/lib/templates-data";

export const metadata: Metadata = {
  title: "Templates",
  description:
    "Internal RebateOps communication templates for missing-item chasing and correction loops.",
};

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const jobs = await listEvaluatedJobs();
  const previewJob = jobs[0] ?? null;
  const renderedTemplates = previewJob ? getTemplatesForJob(previewJob) : templateGroups;
  const recommendedTemplate = previewJob ? getRecommendedTemplateForJob(previewJob) : null;

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Templates
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                RebateOps communication templates for the next action in the workflow.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                These templates operationalize the missing-item and correction
                logic from the workflow prototype so the team can move jobs
                instead of just labeling them.
              </p>
              {previewJob ? (
                <p className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm leading-7 text-[color:var(--foreground)]">
                  Rendering with live context from {previewJob.customer} at {previewJob.contractor}.
                  Recommended template: {recommendedTemplate?.scenario}.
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
                href="/ops/workflow"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open workflow
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Writing rules"
          title="How every operational message should behave"
          description="The templates are meant to be actionable, narrow, and safe. They should move a job forward without creating risky claims or vague asks."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {templateRules.map((rule) => (
            <p
              key={rule}
              className="glass-panel rounded-[1.2rem] px-4 py-4 text-sm leading-7 text-[color:var(--foreground)]"
            >
              {rule}
            </p>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Template library"
          title="Ready-to-use drafts"
          description="These messages cover the first high-frequency scenarios surfaced by the Illinois checklist and packet analysis."
        />

        <div className="mt-10 space-y-5">
          {renderedTemplates.map((template) => (
            <article key={`${template.audience}-${template.scenario}`} className="glass-panel rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                    {template.audience}
                  </p>
                  <h2 className="font-display mt-2 text-3xl leading-tight">
                    {template.scenario}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                    {template.channel}
                  </span>
                  {recommendedTemplate?.id === template.id ? (
                    <span className="rounded-full bg-[rgba(22,95,108,0.14)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--teal)]">
                      Recommended
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.55] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                  Subject
                </p>
                <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                  {template.subject}
                </p>
              </div>

              <div className="mt-4 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.42] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                  Body
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[color:var(--muted)]">
                  {template.body}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
