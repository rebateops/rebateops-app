import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JobAssetPanel } from "@/components/job-asset-panel";
import { JobPacketPanel } from "@/components/job-packet-panel";
import { SectionHeading } from "@/components/section-heading";
import { getEvaluatedJob } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const job = await getEvaluatedJob(id);

  return {
    title: job ? `${job.customer} Packet` : "Packet Workspace",
    description: "Packet assembly, export, and proof workspace for a live RebateOps job.",
  };
}

export default async function JobPacketWorkspacePage({ params }: PageProps) {
  const { id } = await params;
  const job = await getEvaluatedJob(id);

  if (!job) {
    notFound();
  }

  const completedChecklistItems = job.packetChecklist.filter((item) => item.done).length;
  const checklistProgress =
    job.packetChecklist.length === 0
      ? 0
      : Math.round((completedChecklistItems / job.packetChecklist.length) * 100);
  const canLock = job.packetChecklist.every((item) => item.done);
  const canExport = canLock && job.packetState === "locked";

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Packet workspace
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                {job.customer}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                Assemble, lock, export, and share the packet from one place.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href={`/ops/jobs/${job.id}`}
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to job detail
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Assembly"
          title="Operator-confirmed packet prep"
          description="Checklist completion and exports are handled separately from the rule engine so a human can control what is actually ready."
        />

        <div className="mt-8 grid gap-4 md:grid-cols-4">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Readiness score
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{job.readinessScore}%</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Checklist progress
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{checklistProgress}%</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Missing items
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{job.missingItems.length}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Export artifacts
            </p>
            <p className="font-display mt-3 text-5xl leading-none">{job.exportArtifacts.length}</p>
          </article>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <JobPacketPanel
            jobId={job.id}
            packetState={job.packetState}
            checklist={job.packetChecklist}
            exportArtifacts={job.exportArtifacts}
            shareLinks={job.shareLinks}
            readinessScore={job.readinessScore}
            blocker={job.blocker}
            missingItems={job.missingItems.map((item) => item.label)}
            assetsCount={job.assets.length}
            canLock={canLock}
            canExport={canExport}
          />
          <JobAssetPanel jobId={job.id} initialAssets={job.assets} />
        </div>
      </section>
    </main>
  );
}
