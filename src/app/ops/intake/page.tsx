import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import { IntakePrototype } from "@/components/intake-prototype";

export const metadata: Metadata = {
  title: "Intake Prototype",
  description:
    "Internal RebateOps intake prototype with rebate packet review feedback.",
};

export default function IntakePage() {
  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Intake prototype
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Interactive job intake with rebate packet review feedback.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This is the first interactive product slice: a job can be
                represented, evaluated against shared rules, and pushed toward a
                packet-ready state with computed blockers instead of static
                placeholder logic.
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
          eyebrow="Interactive prototype"
          title="From raw job details to missing-item output"
          description="This intake now uses the shared packet-evaluation engine so the same logic can power future API, storage, and queue workflows."
        />

        <div className="mt-10">
          <IntakePrototype />
        </div>
      </section>
    </main>
  );
}
