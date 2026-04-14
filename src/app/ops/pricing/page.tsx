import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/section-heading";
import { brandTagline } from "@/lib/brand";
import {
  pricingPackages,
  pricingPrinciples,
  roiScenarios,
} from "@/lib/pricing-data";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Internal RebateOps pricing and ROI framing for early contractor pilots.",
};

export default function PricingPage() {
  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Pricing and ROI
              </p>
              <p className="signal-kicker mt-4">{brandTagline}</p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Price the first pilots like real operating help, not generic SaaS seats.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                The goal is not a perfect long-term pricing strategy yet. The
                goal is a credible pilot offer that reflects real admin pain and
                the value of keeping rebate dollars from stalling.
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
                href="/ops/playbook"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open playbook
              </Link>
              <Link
                href="/ops/human-gates"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open human gates
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Pricing packages"
          title="The first two offers"
          description="These are intentionally simple so the pilot can be explained quickly and sold against pain instead of feature checklists."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {pricingPackages.map((pkg) => (
            <article key={pkg.name} className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                {pkg.name}
              </p>
              <h2 className="font-display mt-3 text-4xl leading-tight">
                {pkg.price}
              </h2>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {pkg.fit}
              </p>
              <div className="mt-5 space-y-3">
                {pkg.includes.map((item) => (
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
          eyebrow="ROI framing"
          title="How to justify the pilot"
          description="The best ROI story combines labor recovery with reduced packet loss and better visibility into where money is stuck."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {roiScenarios.map((scenario) => (
            <article key={scenario.title} className="glass-panel rounded-[1.6rem] p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                {scenario.assumption}
              </p>
              <h2 className="font-display mt-3 text-4xl leading-tight">
                {scenario.value}
              </h2>
              <p className="mt-4 text-sm font-semibold text-[color:var(--foreground)]">
                {scenario.title}
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                {scenario.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Pricing rules"
          title="What the team should remember"
          description="The early product is operationally hands-on, so the pricing needs to reflect real work instead of pretending we are already pure software."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {pricingPrinciples.map((principle) => (
            <p
              key={principle}
              className="glass-panel rounded-[1.2rem] px-4 py-4 text-sm leading-7 text-[color:var(--foreground)]"
            >
              {principle}
            </p>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Billing surfaces"
          title="Keep billing references aligned without turning founder collateral into the customer path"
          description="Use share-only payment references to keep Stripe invoices, receipts, and follow-up emails aligned with the same scope, sender, and safe-claims posture."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <article className="glass-panel rounded-[1.6rem] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
              Payment explainer
            </p>
            <h2 className="font-display mt-3 text-3xl leading-tight">
              Share-only billing page
            </h2>
            <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
              Use the public payment explainer only when a contractor needs a direct-share summary of how the first paid pilot is invoiced.
            </p>
            <Link
              href="https://rebateops.co/payment/"
              className="mt-5 inline-flex rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Open payment page
            </Link>
          </article>

          <article className="glass-panel rounded-[1.6rem] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
              Invoice specimen
            </p>
            <h2 className="font-display mt-3 text-3xl leading-tight">
              Share-only invoice specimen
            </h2>
            <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
              Match the first live Stripe invoice to the specimen wording, sender identity, and scope shown publicly.
            </p>
            <Link
              href="/api/founder-collateral/RebateOps-Founding-Pilot-Invoice-Specimen.pdf"
              className="mt-5 inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open invoice PDF
            </Link>
          </article>

          <article className="glass-panel rounded-[1.6rem] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
              Receipt specimen
            </p>
            <h2 className="font-display mt-3 text-3xl leading-tight">
              Share-only receipt specimen
            </h2>
            <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
              Keep post-payment confirmation as polished as the offer, and keep the safe-claims language just as narrow.
            </p>
            <Link
              href="/api/founder-collateral/RebateOps-Founding-Pilot-Receipt-Specimen.pdf"
              className="mt-5 inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open receipt PDF
            </Link>
          </article>
        </div>
      </section>
    </main>
  );
}
