import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SharedUploadForm } from "@/components/shared-upload-form";
import { SectionHeading } from "@/components/section-heading";
import { brandName, brandTagline } from "@/lib/brand";
import { findJobByShareToken } from "@/lib/rebate-store";
import {
  getSharedUploadStatus,
  getUploadRequestProgress,
  getUploadRequestStatus,
} from "@/lib/upload-request-status";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    token: string;
  }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const shared = await findJobByShareToken(token);

  if (!shared) {
    return {
      title: "Secure Share",
      description: "Secure RebateOps shared workflow view.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const { job, link } = shared;

  return {
    title:
      link.mode === "upload"
        ? `${job.customer} Upload Request`
        : `${job.customer} Status Share`,
    description: `Secure RebateOps ${link.mode} view for ${job.customer} at ${job.contractor}.`,
    robots: {
      index: false,
      follow: false,
    },
  };
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function describePacketProgress(packetState: string) {
  if (packetState === "exported") {
    return "Packet exported";
  }

  if (packetState === "locked") {
    return "Packet locked";
  }

  if (packetState === "ready_for_review") {
    return "Ready for review";
  }

  if (packetState === "assembling") {
    return "Assembling packet";
  }

  return "Collecting packet details";
}

function describeNextStep(input: {
  mode: "status" | "upload";
  requestStatusLabel: string;
  packetState: string;
  missingCount: number;
  lastUsedAt?: string | null;
}) {
  if (input.mode === "upload") {
    if (input.requestStatusLabel === "Request fulfilled") {
      return "No immediate action is needed unless you need to replace or add supporting paperwork.";
    }

    if (input.requestStatusLabel === "Partially resolved") {
      return "Upload the remaining requested item so the office can close the packet gap without another follow-up cycle.";
    }

    if (input.lastUsedAt) {
      return "The latest upload is in review now. The office will compare it against the requested packet item before asking for anything else.";
    }

    return "Upload the requested file and the office will review it against the current packet blocker.";
  }

  if (input.packetState === "exported") {
    return "The packet has already been exported locally, so the next step is office-side submission handling or final filing follow-up.";
  }

  if (input.packetState === "ready_for_review" || input.packetState === "locked") {
    return "The packet is in final office review, and the next update should be about export or submission readiness.";
  }

  if (input.missingCount > 0) {
    return "The office is still clearing one or more missing items before this packet can move into final review.";
  }

  return "The packet is moving through office preparation, and the next update should come when review or export status changes.";
}

export default async function SharedJobPage({ params }: PageProps) {
  const { token } = await params;
  const shared = await findJobByShareToken(token);

  if (!shared) {
    notFound();
  }

  const { job, link } = shared;
  const requestStatus = getUploadRequestStatus({
    lastUsedAt: link.lastUsedAt ?? null,
    sendState: job.communications.find((entry) => entry.id === link.communicationId)?.sendState ?? null,
    requestedItem: link.requestedItem,
    linkedAssets: job.assets
      .filter((asset) => asset.shareLinkId === link.id)
      .map((asset) => ({
        classification: asset.classification,
        validationStatus: asset.validationStatus ?? "pending_real_validation",
        aiReviewedAt: asset.aiReviewedAt,
      })),
  });
  const requestProgress = getUploadRequestProgress(
    link.requestedItem,
    job.assets
      .filter((asset) => asset.shareLinkId === link.id)
      .map((asset) => ({
        classification: asset.classification,
        validationStatus: asset.validationStatus ?? "pending_real_validation",
      })),
  );
  const sharedUploadStatus = getSharedUploadStatus({
    lastUsedAt: link.lastUsedAt,
    requestStatus,
  });
  const latestCommunication = [...job.communications].reverse()[0] ?? null;
  const latestTimeline = [...job.timeline].reverse()[0] ?? null;
  const safeTimeline = [...job.timeline]
    .reverse()
    .filter((event) => ["communication", "follow_up", "review", "correction"].includes(event.kind))
    .slice(0, 4);
  const progressLabel = describePacketProgress(job.packetState);
  const nextStep = describeNextStep({
    mode: link.mode,
    requestStatusLabel: requestStatus.label,
    packetState: job.packetState,
    missingCount: job.missingItems.length,
    lastUsedAt: link.lastUsedAt ?? null,
  });

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-5xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
            {brandName} secure share
          </p>
          <p className="signal-kicker mt-4">{brandTagline}</p>
          <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
            {job.customer}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
            {job.contractor} · {job.packetTarget}
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Packet state
              </p>
              <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                {progressLabel}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Readiness
              </p>
              <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                {job.readinessScore}%
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Current view
              </p>
              <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                {link.label}
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-black/[0.08] bg-white/[0.58] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Latest update
              </p>
              <p className="mt-3 text-sm font-semibold text-[color:var(--foreground)]">
                {latestTimeline ? formatDateTime(latestTimeline.at) : "No update yet"}
              </p>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-5xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Status"
          title="Safe operational status for this packet"
          description="This view is intentionally limited to packet progress, requested items, and recent coordination history."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Requested item
                </p>
                <p className="mt-4 text-lg font-semibold leading-8 text-[color:var(--foreground)]">
                  {link.requestedItem || "Secure packet status view"}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${requestStatus.badgeClassName}`}
              >
                {requestStatus.label}
              </span>
            </div>
            <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
              {requestStatus.description}
            </p>

            <div className="mt-6 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                What happens next
              </p>
              <p className="mt-3 text-base leading-8 text-[color:var(--foreground)]">{nextStep}</p>
            </div>

            {requestProgress.requestedSignals.length > 0 ? (
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                    Requested coverage
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                    {requestProgress.requestedSignals
                      .map((signal) => signal.replaceAll("_", " "))
                      .join(", ")}
                  </p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                    Resolved now
                  </p>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                    {requestProgress.satisfiedSignals.length > 0
                      ? requestProgress.satisfiedSignals
                          .map((signal) => signal.replaceAll("_", " "))
                          .join(", ")
                      : "Nothing requested is reflected in the packet yet."}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mt-6 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
                Current blocker
              </p>
              <p className="mt-3 text-base leading-8 text-[color:var(--foreground)]">{job.blocker}</p>
            </div>

            <div className="mt-6 space-y-3">
              {job.missingItems.length === 0 ? (
                <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-800">
                  No missing items are currently flagged.
                </p>
              ) : (
                job.missingItems.map((item) => (
                  <div
                    key={item.code}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-medium text-[color:var(--foreground)]">
                      {item.label}
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {item.note}
                    </p>
                  </div>
                ))
              )}
            </div>
          </article>

          <div className="space-y-5">
            {link.mode === "upload" ? (
              <SharedUploadForm
                token={token}
                requestedItem={link.requestedItem}
                lastUsedAt={link.lastUsedAt ?? null}
                helperText={sharedUploadStatus.helperText}
                buttonLabel={sharedUploadStatus.buttonLabel}
                nextReviewAt={link.nextTouchAt ?? job.ownership.nextTouchAt}
              />
            ) : (
              <article className="glass-panel rounded-[1.75rem] p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Requested item
                </p>
                <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
                  {link.requestedItem || "No specific item was attached to this link."}
                </p>
                {link.lastUsedAt ? (
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Last upload received {formatDateTime(link.lastUsedAt)}
                  </p>
                ) : null}
              </article>
            )}

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Coordination summary
              </p>
              <div className="mt-4 space-y-3">
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Current owner
                  </p>
                  <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                    {job.ownership.assignedTo}
                  </p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Latest communication
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {latestCommunication ? latestCommunication.summary : "No communication logged yet."}
                  </p>
                </div>
                <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Expected next review
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                    {formatDateTime(link.nextTouchAt ?? job.ownership.nextTouchAt)}
                  </p>
                </div>
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Safe progress ladder
              </p>
              <div className="mt-4 space-y-3">
                {[
                  { label: "Packet prep", done: true },
                  {
                    label: "Requested item review",
                    done:
                      requestStatus.id === "upload_received_unreviewed" ||
                      requestStatus.id === "under_review" ||
                      requestStatus.id === "partially_resolved" ||
                      requestStatus.id === "fulfilled" ||
                      link.mode === "status",
                  },
                  {
                    label: "Final office review",
                    done:
                      job.packetState === "ready_for_review" ||
                      job.packetState === "locked" ||
                      job.packetState === "exported",
                  },
                  {
                    label: "Local export proof",
                    done: job.packetState === "exported",
                  },
                ].map(({ label, done }) => (
                  <div
                    key={label}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-medium text-[color:var(--foreground)]">{label}</p>
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {done ? "Visible in the current workflow." : "Not reached yet in the current workflow."}
                    </p>
                  </div>
                ))}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Recent communication
              </p>
              <div className="mt-4 space-y-3">
                {job.communications.length === 0 ? (
                  <p className="text-sm text-[color:var(--muted)]">No communication logged yet.</p>
                ) : (
                  [...job.communications].reverse().slice(0, 4).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                    >
                      <p className="text-sm font-medium text-[color:var(--foreground)]">
                        {entry.direction} {entry.channel}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {entry.summary}
                      </p>
                      <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {formatDateTime(entry.at)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Recent safe updates
              </p>
              <div className="mt-4 space-y-3">
                {safeTimeline.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-medium text-[color:var(--foreground)]">
                      {event.label}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {event.actor}
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {formatDateTime(event.at)}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
