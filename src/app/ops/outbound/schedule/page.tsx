import type { Metadata } from "next";
import Link from "next/link";

import { OutboundSchedulePanel } from "@/components/outbound-schedule-panel";
import { SectionHeading } from "@/components/section-heading";
import { getOutboundSettings, listOutboundQueue } from "@/lib/outbound-store";
import {
  getScheduledOutboundSystemStatus,
  listScheduledOutboundBatches,
} from "@/lib/outbound-schedule";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Scheduled Sends",
  description:
    "Timed outbound board for RebateOps email waves that need to leave at a specific local time.",
};

type PageProps = {
  searchParams?: Promise<{
    communicationId?: string;
    scope?: string;
    jobId?: string;
    targetId?: string;
  }>;
};

export default async function OutboundSchedulePage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const initialTargetId = resolvedSearchParams?.targetId?.trim() || undefined;
  const [settings, queue, batches, systemStatus] = await Promise.all([
    getOutboundSettings(),
    listOutboundQueue("all_open", initialTargetId),
    listScheduledOutboundBatches(),
    getScheduledOutboundSystemStatus(),
  ]);
  const emailQueue = queue.filter(
    (item) =>
      item.scope === "target" &&
      item.channel === "email" &&
      Boolean(item.recipientEndpoint) &&
      Boolean(item.targetId),
  );
  const activeQueueCount = emailQueue.filter((item) => item.sendState !== "sent").length;
  const initialSelectedKeys = emailQueue
    .filter((item) => {
      if (resolvedSearchParams?.communicationId?.trim() !== item.communicationId) {
        return false;
      }

      if (resolvedSearchParams?.scope === "job") {
        return resolvedSearchParams.jobId?.trim() === item.jobId;
      }

      if (resolvedSearchParams?.scope === "target") {
        return resolvedSearchParams.targetId?.trim() === item.targetId;
      }

      return Boolean(resolvedSearchParams?.communicationId?.trim());
    })
    .map((item) => `${item.scope}:${item.communicationId}:${item.jobId ?? ""}:${item.targetId ?? ""}`);
  const scheduleItems = emailQueue.map((item) => ({
    selectionKey: `${item.scope}:${item.communicationId}:${item.jobId ?? ""}:${item.targetId ?? ""}`,
    scope: item.scope,
    jobId: item.jobId,
    targetId: item.targetId!,
    targetName: item.targetName ?? item.customer,
    customerLabel: item.targetName ?? item.customer,
    contactName: item.contact,
    recipientEndpoint: item.recipientEndpoint ?? "",
    sendState: item.sendState,
    communicationId: item.communicationId,
    routeQuality: item.routeQuality,
    routeRecommendation: item.routeRecommendation,
    routeWarning: item.routeWarning,
    subject: item.copySubject,
    bodyPreview: item.copyBody.slice(0, 160),
    detailHref: item.detailHref,
  }));

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Scheduled sends
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Set an exact send time without leaving the outbound workflow.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                Use this board to line up timed email sends, review what is waiting to go out, and
                cancel anything that no longer belongs in the wave.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops/outbound"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Back to outbound
              </Link>
              <Link
                href="/ops/outbound/settings"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Outbound settings
              </Link>
              <Link
                href="/ops/outbound/inbox"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Gmail inbox
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Ready to schedule
              </p>
              <p className="font-display mt-3 text-4xl leading-none">{activeQueueCount}</p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Live send
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {systemStatus.liveEmailSendReady ? "Ready" : "Not ready"}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Current sender
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                {settings.senderEmail || "Not configured"}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Time control"
          title="Choose the row, choose the time, and keep the send trail visible"
          description="The automation runner checks for due batches every minute and sends the frozen Gmail snapshot you schedule here, either from the local Mac or from the hosted cron worker."
        />

        <div className="mt-10">
          <OutboundSchedulePanel
            items={scheduleItems}
            batches={batches}
            systemStatus={systemStatus}
            defaultCreatedBy="Cameron Sprenger"
            initialSelectedKeys={initialSelectedKeys}
            showWaveShortcuts={false}
          />
        </div>
      </section>
    </main>
  );
}
