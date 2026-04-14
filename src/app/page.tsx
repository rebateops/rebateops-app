import Link from "next/link";
import { LeadCaptureForm } from "@/components/lead-capture-form";
import { SectionHeading } from "@/components/section-heading";
import { StatusPill } from "@/components/status-pill";
import {
  agentTeam,
  backlog,
  firstWeekPlan,
  heroMetrics,
  humanGates,
  intakeTrustNotes,
  launchRoadmap,
  marketSignals,
  pilotBoundaries,
  pilotPackage,
  pilotFitChecklist,
  productModules,
  publicProofExamples,
  publicFaq,
  sources,
  strategyPrinciples,
  updatedAt,
} from "@/lib/site-data";

const previewAgents = agentTeam.slice(0, 4);
const previewTasks = backlog.slice(0, 4);
const heroQuickFacts = [
  {
    label: "Best fit",
    detail: "Northern Illinois HVAC teams with real rebate volume and office staff already buried in packet follow-up.",
  },
  {
    label: "What we solve",
    detail: "The point where a finished install still gets stuck on missing paperwork, unclear follow-up, and packet review delays.",
  },
  {
    label: "What the pilot proves",
    detail: "A clearer paperwork loop with stronger ownership before any filing or approval claims.",
  },
] as const;

export default function Home() {
  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-x-0 top-0 h-[42rem] opacity-45" />

      <section className="relative mx-auto max-w-7xl px-6 pb-20 pt-8 sm:px-8 lg:px-12">
        <header className="flex flex-col gap-4 rounded-[2rem] border border-black/[0.08] bg-white/[0.60] px-5 py-4 shadow-[0_20px_60px_rgba(16,22,31,0.06)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#10161f_0%,#165f6c_100%)] text-sm font-bold uppercase tracking-[0.24em] text-white">
              RO
            </div>
            <div>
              <p className="font-display text-2xl leading-none">RebateOps</p>
              <p className="text-sm text-[color:var(--muted)]">
                Paperwork support for HVAC rebate contractors.
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-3 text-sm font-semibold text-[color:var(--muted)]">
            <a href="#why-now" className="transition hover:text-[color:var(--foreground)]">
              Why now
            </a>
            <a href="#offer" className="transition hover:text-[color:var(--foreground)]">
              Offer
            </a>
            <a href="#pilot-intake" className="transition hover:text-[color:var(--foreground)]">
              Intake
            </a>
            <a href="#proof" className="transition hover:text-[color:var(--foreground)]">
              Proof
            </a>
            <a href="#team" className="transition hover:text-[color:var(--foreground)]">
              How it runs
            </a>
            <a href="#sources" className="transition hover:text-[color:var(--foreground)]">
              Sources
            </a>
            <Link
              href="/ops"
              className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-white transition hover:opacity-90"
            >
              Open Ops
            </Link>
          </nav>
        </header>

        <div className="grid gap-8 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="rise-up max-w-3xl">
            <span className="eyebrow">Field signal for rebate paperwork</span>
            <p className="signal-kicker mt-5">Built for the point where finished installs still get stuck in paperwork</p>
            <h1 className="font-display mt-5 text-5xl leading-[0.95] tracking-[-0.04em] text-balance text-[color:var(--foreground)] sm:text-6xl lg:text-8xl">
              Make rebate paperwork easier to finish and easier to track.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-[color:var(--muted)] sm:text-xl">
              RebateOps helps northern Illinois HVAC teams collect missing
              documents, assemble cleaner packets, and keep the next blocker
              obvious from install completion through packet review. We start
              where the paperwork drag is real: local utility rules, missing
              documents, and office teams that already feel the follow-up load.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#pilot-intake"
                className="rounded-full bg-[color:var(--accent)] px-6 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(240,108,56,0.26)] transition hover:-translate-y-0.5"
              >
                Start a pilot intake
              </a>
              <a
                href="#proof"
                className="rounded-full border border-black/[0.10] bg-white/[0.70] px-6 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Review live proof
              </a>
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] bg-white/[0.70] px-6 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open operations desk
              </Link>
            </div>
          </div>

          <aside className="command-panel rise-up rounded-[2rem] p-6 text-white [animation-delay:120ms]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/[0.60]">
                  Founding brand stance
                </p>
                <h2 className="font-display mt-3 text-3xl leading-tight">
                  A disciplined signal desk for rebate paperwork that breaks between the truck and the back office.
                </h2>
              </div>
              <StatusPill status="live">Path locked</StatusPill>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {heroMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-[1.4rem] border border-white/[0.10] bg-white/[0.06] p-4"
                >
                  <p className="text-xs uppercase tracking-[0.18em] text-white/[0.50]">
                    {metric.label}
                  </p>
                  <p className="mt-3 font-display text-4xl leading-none">
                    {metric.value}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-white/[0.70]">
                    {metric.note}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-[1.5rem] border border-white/[0.10] bg-white/[0.06] p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-white/[0.50]">
                Brand promise
              </p>
              <p className="mt-3 text-sm leading-7 text-white/[0.78]">
                RebateOps does not win by sounding magical. It wins by making
                the next missing document, the next request, and the current
                packet blocker feel obvious.
              </p>
            </div>
          </aside>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[1.12fr_0.88fr]">
          <div className="glass-panel rounded-[1.75rem] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Pilot in one glance
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {heroQuickFacts.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] px-4 py-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--teal)]">
                    {item.label}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-[1.75rem] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Fastest next step
            </p>
            <p className="mt-3 text-lg font-semibold text-[color:var(--foreground)]">
              Start the pilot intake if your office already feels this paperwork drag.
            </p>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              You only need a contractor name, city, and one follow-up path to land in the local
              review queue. The rest just helps us qualify the fit faster.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href="#pilot-intake"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Jump to intake
              </a>
              <Link
                href="/share/demo-status-token-ridge"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Open sample status view
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-10 xl:grid-cols-[0.82fr_1.18fr]">
          <div className="glass-panel rounded-[2rem] p-7">
            <span className="eyebrow">Pilot fit</span>
            <h2 className="font-display mt-5 text-4xl leading-tight">
              Best for contractors who already feel the paperwork drag.
            </h2>
            <div className="mt-6 space-y-4">
              {pilotFitChecklist.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[1.35rem] border border-black/[0.08] bg-white/[0.50] p-4"
                >
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
                    {item.title}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <SectionHeading
              eyebrow="First week"
              title="The pilot should feel concrete almost immediately."
              description="We are not asking a contractor to buy a giant transformation project. The early promise is a cleaner workflow, clearer missing-item ownership, and faster packet prep on real work."
            />

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {firstWeekPlan.map((step, index) => (
                <article
                  key={step.title}
                  className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(80ms*var(--delay))]"
                  style={{ ["--delay" as string]: index + 1 }}
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                    {step.window}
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
          </div>
        </div>
      </section>

      <section
        id="why-now"
        className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12"
      >
        <SectionHeading
          eyebrow="Why this wedge"
          title="Program money exists, but the office workflow is still a mess."
          description="That is exactly the kind of pain we want: document-heavy, repetitive, expensive to mishandle, and narrow enough to automate in stages."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {marketSignals.map((signal, index) => (
            <article
              key={signal.stat}
              className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(90ms*var(--delay))]"
              style={{ ["--delay" as string]: index + 1 }}
            >
              <p className="font-display text-5xl leading-none text-[color:var(--foreground)]">
                {signal.stat}
              </p>
              <p className="mt-4 text-lg font-semibold">{signal.title}</p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                {signal.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="offer"
        className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12"
      >
        <div className="grid gap-10 xl:grid-cols-[0.78fr_1.22fr]">
          <div className="glass-panel rounded-[2rem] p-7">
            <span className="eyebrow">Operating principles</span>
            <h2 className="font-display mt-5 text-4xl leading-tight">
              Win one painful workflow before widening.
            </h2>
            <div className="mt-6 space-y-4">
              {strategyPrinciples.map((principle) => (
                <div
                  key={principle.title}
                  className="rounded-[1.35rem] border border-black/[0.08] bg-white/[0.50] p-4"
                >
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
                    {principle.title}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {principle.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {productModules.map((module, index) => (
              <article
                key={module.title}
                className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(80ms*var(--delay))]"
                style={{ ["--delay" as string]: index + 1 }}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                  {module.phase}
                </p>
                <h3 className="font-display mt-3 text-3xl leading-tight">
                  {module.title}
                </h3>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                  {module.detail}
                </p>
                <p className="mt-5 rounded-2xl bg-[rgba(255,214,195,0.45)] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
                  {module.outcome}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-10 xl:grid-cols-[1.02fr_0.98fr]">
          <div>
            <SectionHeading
              eyebrow="Pilot package"
              title="What the concierge pilot includes right now."
              description="The goal is a credible first operating system for rebate paperwork, not inflated automation claims. This is the useful work we are prepared to own in the pilot."
            />

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {pilotPackage.map((item, index) => (
                <article
                  key={item.title}
                  className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(70ms*var(--delay))]"
                  style={{ ["--delay" as string]: index + 1 }}
                >
                  <h3 className="font-display text-3xl leading-tight">{item.title}</h3>
                  <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-[2rem] p-7">
            <span className="eyebrow">Boundaries</span>
            <h2 className="font-display mt-5 text-4xl leading-tight">
              Clear scope beats inflated promises.
            </h2>
            <div className="mt-6 space-y-4">
              {pilotBoundaries.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.35rem] border border-black/[0.08] bg-white/[0.50] px-4 py-4 text-sm font-medium text-[color:var(--foreground)]"
                >
                  {item}
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm leading-7 text-[color:var(--muted)]">
              That boundary is intentional. We would rather win trust with a cleaner packet-prep
              workflow than overstate what is automated before live pilots prove it.
            </p>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Launch sequence"
          title="Four weeks to a credible concierge pilot."
          description="The point is not to build a national rebates platform. The point is to get one narrow Illinois workflow moving well enough to charge for it."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-4">
          {launchRoadmap.map((item, index) => (
            <article
              key={item.window}
              className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(90ms*var(--delay))]"
              style={{ ["--delay" as string]: index + 1 }}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                {item.window}
              </p>
              <h3 className="font-display mt-3 text-3xl leading-tight">
                {item.title}
              </h3>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="proof"
        className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12"
      >
        <div className="grid gap-10 xl:grid-cols-[0.88fr_1.12fr]">
          <div className="glass-panel rounded-[2rem] p-7">
            <span className="eyebrow">Safe demo proof</span>
            <h2 className="font-display mt-5 text-4xl leading-tight">
              Show the workflow before asking for a live pilot.
            </h2>
            <p className="mt-6 text-sm leading-7 text-[color:var(--muted)]">
              These demo artifacts are intentionally narrow: they show the status view, upload request,
              and packet summary without exposing the internal operator workspace or making filing claims.
            </p>
            <div className="mt-6 space-y-4">
              {publicProofExamples.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[1.35rem] border border-black/[0.08] bg-white/[0.50] p-4"
                >
                  <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
                    {item.title}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {item.detail}
                  </p>
                  <Link
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    {item.label}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <div>
            <SectionHeading
              eyebrow="Proof ladder"
              title="The pilot earns trust in stages."
              description="We do not need a giant claims surface to sell the first pilot. We need proof that the workflow is real, legible, and materially better than scattered email follow-up."
            />
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  title: "Status visibility",
                  detail:
                    "A contractor can see packet state, latest update, and the current blocker without opening the internal ops system.",
                },
                {
                  title: "Requested upload",
                  detail:
                    "The next missing document is explicit, tokenized, and tied to the right job so the office does not chase the same item twice.",
                },
                {
                  title: "Packet proof",
                  detail:
                    "A summary PDF makes the work tangible before any live filing integration exists, which is the right trust boundary for early pilots.",
                },
              ].map((item, index) => (
                <article
                  key={item.title}
                  className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(70ms*var(--delay))]"
                  style={{ ["--delay" as string]: index + 1 }}
                >
                  <h3 className="font-display text-3xl leading-tight">{item.title}</h3>
                  <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        id="pilot-intake"
        className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12"
      >
        <div className="grid gap-10 xl:grid-cols-[0.95fr_1.05fr]">
          <div>
            <SectionHeading
              eyebrow="Pilot capture"
              title="Let interested contractors fall straight into the local pipeline."
              description="The first GTM system stays simple: capture interest, route it into the target store, and let the pilot operator take it from there."
            />
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {intakeTrustNotes.map((note) => (
                <div
                  key={note}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm font-medium text-[color:var(--foreground)]"
                >
                  {note}
                </div>
              ))}
            </div>
          </div>
          <LeadCaptureForm />
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="FAQ"
          title="Answer the obvious trust questions early."
          description="A narrow pilot sells better when the scope is explicit. These are the questions a cautious contractor or office manager is likely to ask first."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {publicFaq.map((item, index) => (
            <article
              key={item.question}
              className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(70ms*var(--delay))]"
              style={{ ["--delay" as string]: index + 1 }}
            >
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                {item.question}
              </p>
              <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                {item.answer}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="team"
        className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12"
      >
        <div className="grid gap-10 xl:grid-cols-[1.05fr_0.95fr]">
          <div>
            <SectionHeading
              eyebrow="Agent team"
              title="A venture team designed to keep moving without daily founder input."
              description="Each agent owns a distinct lane, output, and escalation rule. Human involvement appears only at the narrow places where ownership, payments, or real customer data are required."
            />

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {previewAgents.map((agent, index) => (
                <article
                  key={agent.name}
                  className="glass-panel rise-up rounded-[1.75rem] p-6 [animation-delay:calc(70ms*var(--delay))]"
                  style={{ ["--delay" as string]: index + 1 }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                        {agent.role}
                      </p>
                      <h3 className="font-display mt-2 text-3xl leading-tight">
                        {agent.name}
                      </h3>
                    </div>
                    <StatusPill status={agent.status}>{agent.status}</StatusPill>
                  </div>

                  <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
                    {agent.mission}
                  </p>
                  <p className="mt-5 rounded-2xl bg-white/[0.65] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
                    Current focus: {agent.focus}
                  </p>
                </article>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="command-panel rounded-[2rem] p-6 text-white">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/[0.55]">
                    Active backlog
                  </p>
                  <h3 className="font-display mt-3 text-3xl leading-tight">
                    Work that can continue without you right now.
                  </h3>
                </div>
                <Link
                  href="/ops"
                  className="rounded-full border border-white/[0.12] px-4 py-2 text-sm font-semibold text-white/[0.85] transition hover:bg-white/[0.08]"
                >
                  Full board
                </Link>
              </div>

              <div className="mt-7 space-y-4">
                {previewTasks.map((task) => (
                  <div
                    key={task.task}
                    className="rounded-[1.4rem] border border-white/[0.10] bg-white/[0.06] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-white/[0.45]">
                          {task.owner}
                        </p>
                        <p className="mt-2 text-sm font-medium leading-6 text-white/[0.86]">
                          {task.task}
                        </p>
                      </div>
                      <StatusPill status={task.status}>{task.status}</StatusPill>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-[2rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                Human-only gates
              </p>
              <div className="mt-5 space-y-4">
                {humanGates.slice(0, 3).map((gate) => (
                  <div
                    key={gate.title}
                    className="rounded-[1.35rem] border border-black/[0.08] bg-white/[0.55] p-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-sm font-semibold">{gate.title}</p>
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                        {gate.owner}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {gate.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="sources"
        className="relative mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-12"
      >
        <SectionHeading
          eyebrow="Sources"
          title="Current evidence and launch inputs."
          description="These links informed the Illinois-first wedge, the first product promise, and the decision to stay narrow. Recommendation notes in the docs are my inference on top of these sources."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {sources.map((source) => (
            <a
              key={source.href}
              href={source.href}
              target="_blank"
              rel="noreferrer"
              className="glass-panel rounded-[1.5rem] p-5 transition hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                {source.kind}
              </p>
              <p className="mt-3 text-lg font-semibold">{source.label}</p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                {source.note}
              </p>
            </a>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-4 rounded-[2rem] border border-black/[0.08] bg-white/[0.60] px-6 py-5 text-sm text-[color:var(--muted)] shadow-[0_16px_50px_rgba(16,22,31,0.05)] sm:flex-row sm:items-center sm:justify-between">
          <p>Strategy and execution system updated {updatedAt}.</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/ops"
              className="rounded-full bg-[color:var(--foreground)] px-4 py-2 font-semibold text-white transition hover:opacity-90"
            >
              Open the command center
            </Link>
            <a
              href="#team"
              className="rounded-full border border-black/[0.10] px-4 py-2 font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Review the agent team
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
