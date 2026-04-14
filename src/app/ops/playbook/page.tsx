import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import {
  claimsBoundaries,
  discoveryQuestions,
  objectionHandling,
  outreachDrafts,
  outreachSequence,
  pilotPackage,
  qualificationSignals,
} from "@/lib/playbook-data";

export const metadata: Metadata = {
  title: "Pilot Playbook",
  description:
    "Internal GTM playbook for RebateOps pilot outreach and qualification.",
};

export default function PlaybookPage() {
  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Pilot playbook
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Internal GTM system for the first RebateOps contractor pilots.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This is the operating playbook for qualification, outreach,
                objections, discovery, and pilot framing. It is designed to be
                ready before a live inbox or domain exists.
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
                href="/ops/targets"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open targets
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Qualification"
          title="How to know an account is worth pursuing"
          description="The best pilot customers are not just any HVAC companies. They are shops where heat pump volume and office paperwork drag are both visible."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {qualificationSignals.map((signal) => (
            <article key={signal.title} className="glass-panel rounded-[1.6rem] p-5">
              <h2 className="font-display text-3xl leading-tight">{signal.title}</h2>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {signal.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Sequence"
          title="Recommended outreach flow"
          description="The playbook leads with observed operational pain, then moves into a narrow concierge pilot rather than a broad software pitch."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-4">
          {outreachSequence.map((step) => (
            <article key={step.step} className="glass-panel rounded-[1.6rem] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                {step.channel}
              </p>
              <h2 className="font-display mt-3 text-3xl leading-tight">{step.step}</h2>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {step.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <div className="grid gap-10 xl:grid-cols-[0.95fr_1.05fr]">
          <div>
            <SectionHeading
              eyebrow="Discovery"
              title="Questions that reveal real pain"
              description="These questions are meant to expose the messy operational reality behind rebate paperwork, not just collect polite surface-level interest."
            />
            <div className="mt-8 space-y-3">
              {discoveryQuestions.map((question) => (
                <p
                  key={question}
                  className="glass-panel rounded-[1.2rem] px-4 py-4 text-sm leading-7 text-[color:var(--foreground)]"
                >
                  {question}
                </p>
              ))}
            </div>
          </div>

          <div>
            <SectionHeading
              eyebrow="Pilot package"
              title="How to frame the pilot"
              description="The first sale is a tightly scoped operational pilot, not a generic long-term software commitment."
            />
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {pilotPackage.map((item) => (
                <article key={item.title} className="glass-panel rounded-[1.4rem] p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                    {item.title}
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Objections"
          title="How to respond without overclaiming"
          description="The strongest posture here is operational clarity, not hype. These responses keep the promise narrow and credible."
        />

        <div className="mt-10 space-y-4">
          {objectionHandling.map((item) => (
            <article key={item.objection} className="glass-panel rounded-[1.6rem] p-5">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
                {item.objection}
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                {item.response}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <div className="grid gap-10 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="glass-panel rounded-[2rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
              Outreach draft
            </p>
            <div className="mt-5 space-y-5">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  Subject
                </p>
                <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                  {outreachDrafts.subject}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  Email
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[color:var(--muted)]">
                  {outreachDrafts.email}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                  Call open
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {outreachDrafts.callOpen}
                </p>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-[2rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
              Claims boundaries
            </p>
            <div className="mt-5 space-y-3">
              {claimsBoundaries.map((rule) => (
                <p
                  key={rule}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm leading-7 text-[color:var(--foreground)]"
                >
                  {rule}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
