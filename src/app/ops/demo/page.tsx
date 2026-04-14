import type { Metadata } from "next";
import Link from "next/link";

import { SectionHeading } from "@/components/section-heading";
import { buildPilotClosePlaybook } from "@/lib/pilot-close-playbook";
import {
  buildDemoPackage,
  readLatestDemoPackageArtifact,
} from "@/lib/demo-package";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demo Package",
  description:
    "Reusable demo-to-pilot walkthrough package for showing RebateOps end to end.",
};

export default async function DemoPackagePage() {
  const latestArtifact = await readLatestDemoPackageArtifact();
  const pkg = latestArtifact?.package ?? buildDemoPackage();
  const playbook = buildPilotClosePlaybook("the demo contractor");

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Demo package
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Run the same walkthrough every time, then turn it into pilot motion.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This page keeps the pilot demo reproducible: same route order, same proof links,
                same rebuild commands, and the same handoff into a live pilot conversation.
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
                href="/ops/admin"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Runtime admin
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Base URL
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">{pkg.baseUrl}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Latest artifact
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {latestArtifact ? latestArtifact.artifactName : "No saved demo package yet"}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Last generated
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {latestArtifact?.updatedAt ?? pkg.generatedAt}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Walkthrough"
          title="Five-minute product story"
          description="Open these in order when showing a contractor how RebateOps moves from account context to packet proof."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="space-y-4">
              {pkg.walkthrough.map((item, index) => (
                <div
                  key={item.href}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                    Step {index + 1}
                  </p>
                  <p className="mt-2 text-lg font-semibold text-[color:var(--foreground)]">
                    {item.title}
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>
                  <a
                    href={item.href}
                    className="mt-4 inline-flex rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                  >
                    Open step
                  </a>
                </div>
              ))}
            </div>
          </article>

          <div className="space-y-5">
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Demo commands
              </p>
              <div className="mt-4 space-y-3">
                {pkg.commands.map((item) => (
                  <div
                    key={item.command}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">{item.label}</p>
                    <code className="mt-3 block rounded-[1rem] bg-[color:var(--foreground)]/95 px-4 py-3 text-sm text-white">
                      {item.command}
                    </code>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Proof links
              </p>
              <div className="mt-4 space-y-3">
                {pkg.proof.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="block rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                  >
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">{item.title}</p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{item.href}</p>
                  </a>
                ))}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Turn demo into pilot
              </p>
              <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                End the walkthrough on the target cockpit, show the guided flow, then move into the
                pilot conversion controls only after the contractor understands the blocked-job and
                packet-proof loop.
              </p>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                If you want a saved artifact of the current walkthrough, run{" "}
                <code>npm run runtime:demo-package</code> and use the latest file under{" "}
                <code>runtime/admin-exports</code>.
              </p>
              {latestArtifact ? (
                <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm text-[color:var(--foreground)]">
                  <p>Saved JSON: <code>{latestArtifact.relativeJsonPath}</code></p>
                  <p className="mt-2">Saved markdown: <code>{latestArtifact.relativeMarkdownPath}</code></p>
                </div>
              ) : null}
            </article>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Post-demo close sequence
            </p>
            <div className="mt-4 space-y-3">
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
                Objections and safe replies
              </p>
              <div className="mt-4 space-y-3">
                {playbook.objections.slice(0, 3).map((item) => (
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
                  </div>
                ))}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Claims-safe framing
              </p>
              <div className="mt-4 space-y-2">
                {playbook.claimsBoundaries.map((item) => (
                  <p key={item} className="text-sm leading-7 text-[color:var(--muted)]">
                    {item}
                  </p>
                ))}
              </div>
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
