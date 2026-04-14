import type { Metadata } from "next";
import Link from "next/link";

import { InboundLeadActions } from "@/components/inbound-lead-actions";
import { LaunchTargetStarterMotionButton } from "@/components/launch-target-starter-motion-button";
import { TargetBulkPipelinePanel } from "@/components/target-bulk-pipeline-panel";
import { SectionHeading } from "@/components/section-heading";
import { buildInboundLeadSummaries } from "@/lib/inbound-leads";
import { getProgramProfileById } from "@/lib/program-profiles";
import { listEvaluatedJobs } from "@/lib/rebate-store";
import { buildTargetJobPresets } from "@/lib/target-job-presets";
import { listTargets } from "@/lib/target-store";

export const metadata: Metadata = {
  title: "Inbound Leads",
  description:
    "Inbound lead board for RebateOps marketing-site captures and early follow-up actions.",
};

export const dynamic = "force-dynamic";

type InboundFilter = "all" | "queued" | "contacted" | "interested_or_pilot" | "no_outreach";

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function buildContactHref(input: { email?: string; phone?: string }) {
  if (input.email) {
    return `mailto:${input.email}`;
  }

  if (input.phone) {
    const normalized = input.phone.replace(/[^\d+]/g, "");
    return `tel:${normalized}`;
  }

  return null;
}

function buildPreferredContactAction(input: {
  email?: string;
  phone?: string;
  preferredChannel?: "call" | "sms" | "email";
}) {
  if (input.preferredChannel === "email" && input.email) {
    return {
      href: `mailto:${input.email}`,
      label: "Email contact",
    };
  }

  if (input.preferredChannel === "sms" && input.phone) {
    const normalized = input.phone.replace(/[^\d+]/g, "");
    return {
      href: `sms:${normalized}`,
      label: "Text contact",
    };
  }

  if (input.preferredChannel === "call" && input.phone) {
    const normalized = input.phone.replace(/[^\d+]/g, "");
    return {
      href: `tel:${normalized}`,
      label: "Call contact",
    };
  }

  const fallbackHref = buildContactHref(input);

  if (!fallbackHref) {
    return null;
  }

  return {
    href: fallbackHref,
    label: fallbackHref.startsWith("mailto:") ? "Email contact" : "Call contact",
  };
}

type PageProps = {
  searchParams?: Promise<{
    filter?: string;
  }>;
};

function normalizeFilter(value?: string): InboundFilter {
  if (
    value === "queued" ||
    value === "contacted" ||
    value === "interested_or_pilot" ||
    value === "no_outreach"
  ) {
    return value;
  }

  return "all";
}

export default async function InboundPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const activeFilter = normalizeFilter(resolvedSearchParams?.filter);
  const [targets, jobs] = await Promise.all([listTargets(), listEvaluatedJobs()]);
  const leads = buildInboundLeadSummaries(targets).map((lead) => {
    const target = targets.find((candidate) => candidate.id === lead.targetId);
    const linkedJobCount = jobs.filter((job) => job.targetId === lead.targetId).length;
    const programProfile = target ? getProgramProfileById(target.programProfileId) : null;
    const starterPreset = target
      ? buildTargetJobPresets({
          targetName: target.name,
          city: target.city,
          defaultEquipmentType:
            programProfile?.defaultEquipmentType ?? "Heat pump installation",
          defaultDueWindow:
            programProfile?.defaultDueWindow ?? "Submit within 60 days of install",
          leadQualification: target.leadQualification,
        })[0]
      : null;

    return {
      ...lead,
      linkedJobCount,
      starterPreset,
    };
  });
  const prioritizedLeads = [...leads].sort((left, right) => {
    const stagePriority = (stage: typeof left.stage) => {
      if (stage === "queued") return 4;
      if (stage === "contacted") return 3;
      if (stage === "interested") return 2;
      if (stage === "pilot") return 1;
      return 0;
    };
    const leftPriority =
      stagePriority(left.stage) * 3 +
      Number(!left.latestCommunicationSummary) * 2 +
      Number(left.latestCommunicationSendState === "ready");
    const rightPriority =
      stagePriority(right.stage) * 3 +
      Number(!right.latestCommunicationSummary) * 2 +
      Number(right.latestCommunicationSendState === "ready");

    if (leftPriority !== rightPriority) {
      return rightPriority - leftPriority;
    }

    return new Date(right.latestLeadAt).getTime() - new Date(left.latestLeadAt).getTime();
  });
  const filteredLeads = prioritizedLeads.filter((lead) => {
    if (activeFilter === "queued") {
      return lead.stage === "queued";
    }

    if (activeFilter === "contacted") {
      return lead.stage === "contacted";
    }

    if (activeFilter === "interested_or_pilot") {
      return lead.stage === "interested" || lead.stage === "pilot";
    }

    if (activeFilter === "no_outreach") {
      return !lead.latestCommunicationSummary;
    }

    return true;
  });
  const focusLeads = prioritizedLeads.slice(0, 3);
  const freshQueuedCount = leads.filter((lead) => lead.stage === "queued").length;
  const contactedCount = leads.filter((lead) => lead.stage === "contacted").length;
  const activePipelineCount = leads.filter((lead) =>
    ["queued", "contacted", "interested", "pilot"].includes(lead.stage),
  ).length;
  const noOutreachCount = leads.filter((lead) => !lead.latestCommunicationSummary).length;
  const filters: Array<{ id: InboundFilter; label: string; count: number }> = [
    { id: "all", label: "All inbound", count: leads.length },
    { id: "queued", label: "Queued", count: freshQueuedCount },
    { id: "contacted", label: "Contacted", count: contactedCount },
    {
      id: "interested_or_pilot",
      label: "Interested / pilot",
      count: leads.filter((lead) => lead.stage === "interested" || lead.stage === "pilot").length,
    },
    { id: "no_outreach", label: "No outreach yet", count: noOutreachCount },
  ];
  const activeFilterLabel =
    filters.find((filter) => filter.id === activeFilter)?.label ?? "All inbound";

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Inbound lead inbox
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Fresh contractor interest routed into an actionable queue.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board keeps marketing-site responses visible, deduplicated, and one click
                away from the full target cockpit.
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
                Open target accounts
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Inbound pipeline"
          title="Fast triage for contractor interest"
          description="Keep response speed high without creating duplicate accounts or losing new interest inside the broader target list."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Inbound accounts</p>
            <p className="font-display mt-3 text-5xl leading-none">{leads.length}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Queued for first response</p>
            <p className="font-display mt-3 text-5xl leading-none">{freshQueuedCount}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Active pipeline</p>
            <p className="font-display mt-3 text-5xl leading-none">{activePipelineCount}</p>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              Contacted: {contactedCount}
            </p>
          </article>
        </div>

        <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Respond first
            </p>
            <Link
              href="/ops/targets"
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open target pipeline
            </Link>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {focusLeads.length === 0 ? (
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No inbound leads need attention right now.
              </p>
            ) : (
              focusLeads.map((lead) => (
                <Link
                  key={`focus-${lead.targetId}`}
                  href={`/ops/targets/${lead.targetId}`}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {lead.targetName}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {lead.stage.replaceAll("_", " ")} ·{" "}
                    {lead.latestCommunicationSummary ? "outreach started" : "no outreach yet"}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{lead.note}</p>
                </Link>
              ))
            )}
          </div>
        </article>

        <div className="mt-8 flex flex-wrap gap-3">
          {filters.map((filter) => {
            const href =
              filter.id === "all" ? "/ops/inbound" : `/ops/inbound?filter=${filter.id}`;
            const isActive = activeFilter === filter.id;

            return (
              <Link
                key={filter.id}
                href={href}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[color:var(--foreground)] text-white"
                    : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
                }`}
              >
                {filter.label} ({filter.count})
              </Link>
            );
          })}
        </div>

        <TargetBulkPipelinePanel
          targetIds={filteredLeads.map((lead) => lead.targetId)}
          filterLabel={activeFilterLabel}
        />

        <div className="mt-10 space-y-4">
          {filteredLeads.length === 0 ? (
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No inbound leads match this filter right now.
              </p>
            </article>
          ) : (
            filteredLeads.map((lead) => (
              <article key={lead.targetId} className="glass-panel rounded-[1.75rem] p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="max-w-4xl">
                    {(() => {
                      const preferredContactAction = buildPreferredContactAction({
                        email: lead.primaryEmail,
                        phone: lead.primaryPhone,
                        preferredChannel: lead.primaryPreferredChannel,
                      });

                      return (
                        <>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                        {lead.city}
                      </p>
                      <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                        {lead.stage.replaceAll("_", " ")}
                      </span>
                    </div>
                    <h2 className="font-display mt-3 text-3xl leading-tight">{lead.targetName}</h2>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{lead.note}</p>
                    <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                      {lead.primaryContactName ?? "No contact name"} · {lead.primaryContactRole ?? "No role"}
                    </p>
                    <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                      {lead.primaryEmail ?? "No email"} {lead.primaryPhone ? `· ${lead.primaryPhone}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Preferred path: {lead.primaryPreferredChannel ?? "manual review"}
                      </p>
                      {preferredContactAction ? (
                        <a
                          href={preferredContactAction.href}
                          className="rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          {preferredContactAction.label}
                        </a>
                      ) : null}
                    </div>
                    {lead.utilityTerritory || lead.teamSize || lead.monthlyHeatPumpJobs ? (
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {lead.utilityTerritory ?? "Utility unknown"}
                        {lead.teamSize ? ` · ${lead.teamSize}` : ""}
                        {lead.monthlyHeatPumpJobs ? ` · ${lead.monthlyHeatPumpJobs}` : ""}
                      </p>
                    ) : null}
                    {lead.biggestBlocker ? (
                      <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                        Biggest blocker: {lead.biggestBlocker}
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      Latest outreach:{" "}
                      {lead.latestCommunicationSummary
                        ? `${lead.latestCommunicationChannel} · ${lead.latestCommunicationSendState ?? "manual"} · ${lead.latestCommunicationSummary}`
                        : "No target-level outreach logged yet"}
                    </p>
                        </>
                      );
                    })()}
                  </div>

                  <div className="flex flex-col items-start gap-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Lead captured: {formatDateTime(lead.latestLeadAt)}
                    </p>
                    <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Last activity: {formatDateTime(lead.latestActivityAt)}
                    </p>
                    {lead.linkedJobCount === 0 && lead.primaryContactName && lead.starterPreset ? (
                      <LaunchTargetStarterMotionButton
                        targetId={lead.targetId}
                        preset={lead.starterPreset}
                        label="Launch starter motion"
                      />
                    ) : null}
                    <Link
                      href={`/ops/targets/${lead.targetId}`}
                      className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                    >
                      Open target cockpit
                    </Link>
                    <Link
                      href={`/ops/outbound?targetId=${lead.targetId}`}
                      className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    >
                      Open outbound
                    </Link>
                    <InboundLeadActions
                      targetId={lead.targetId}
                      targetName={lead.targetName}
                      currentStage={lead.stage}
                      contactName={lead.primaryContactName}
                      recipientEndpoint={
                        lead.primaryPreferredChannel === "email"
                          ? lead.primaryEmail
                          : lead.primaryPhone ?? lead.primaryEmail
                      }
                      preferredChannel={lead.primaryPreferredChannel}
                      utilityTerritory={lead.utilityTerritory}
                      teamSize={lead.teamSize}
                      monthlyHeatPumpJobs={lead.monthlyHeatPumpJobs}
                      biggestBlocker={lead.biggestBlocker}
                    />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
