import type { Metadata } from "next";
import Link from "next/link";

import { SectionHeading } from "@/components/section-heading";
import { listUploadRequests } from "@/lib/rebate-store";
import { getUploadRequestStatus } from "@/lib/upload-request-status";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Upload Requests",
  description:
    "Operational board for active RebateOps missing-doc upload requests and follow-up state.",
};

type PageProps = {
  searchParams?: Promise<{
    targetId?: string;
    filter?: string;
  }>;
};

type RequestBoardFilter =
  | "all"
  | "waiting_upload"
  | "upload_received"
  | "partially_resolved"
  | "fulfilled"
  | "ready_to_send"
  | "overdue"
  | "due_soon";

const slaStyles = {
  overdue: "bg-rose-100 text-rose-800",
  due_soon: "bg-amber-100 text-amber-800",
  on_track: "bg-emerald-100 text-emerald-800",
} as const;

function formatDateTime(value: string | null) {
  if (!value) {
    return "Not yet used";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function RequestsPage({ searchParams }: PageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const targetId = resolvedSearchParams?.targetId?.trim() || undefined;
  const activeFilter = (resolvedSearchParams?.filter?.trim() as RequestBoardFilter | undefined) ?? "all";
  const requests = await listUploadRequests(targetId);
  const targetName = targetId ? requests[0]?.targetName ?? "Linked account" : null;
  const enrichedRequests = requests.map((request) => {
    const requestStatus = getUploadRequestStatus({
      lastUsedAt: request.lastUsedAt,
      sendState: request.sendState,
      requestedItem: request.requestedItem,
      linkedAssets: request.linkedAssets,
    });

    return {
      ...request,
      requestStatus,
    };
  });
  const sortedRequests = [...enrichedRequests].sort((left, right) => {
    const leftPriority =
      Number(left.slaState === "overdue") * 4 +
      Number(left.sendState === "ready") * 3 +
      Number(
        left.requestStatus.id === "upload_received_unreviewed" ||
          left.requestStatus.id === "under_review",
      ) * 2 +
      Number(left.requestStatus.id === "partially_resolved") * 2 +
      Number(left.requestStatus.id === "needs_send") * 2 +
      Number(left.slaState === "due_soon");
    const rightPriority =
      Number(right.slaState === "overdue") * 4 +
      Number(right.sendState === "ready") * 3 +
      Number(
        right.requestStatus.id === "upload_received_unreviewed" ||
          right.requestStatus.id === "under_review",
      ) * 2 +
      Number(right.requestStatus.id === "partially_resolved") * 2 +
      Number(right.requestStatus.id === "needs_send") * 2 +
      Number(right.slaState === "due_soon");

    if (leftPriority !== rightPriority) {
      return rightPriority - leftPriority;
    }

    return new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime();
  });
  const filteredRequests = sortedRequests.filter((request) => {
    if (activeFilter === "waiting_upload") {
      return request.requestStatus.id === "waiting_on_recipient";
    }

    if (activeFilter === "upload_received") {
      return (
        request.requestStatus.id === "upload_received_unreviewed" ||
        request.requestStatus.id === "under_review"
      );
    }

    if (activeFilter === "partially_resolved") {
      return request.requestStatus.id === "partially_resolved";
    }

    if (activeFilter === "fulfilled") {
      return request.requestStatus.id === "fulfilled";
    }

    if (activeFilter === "ready_to_send") {
      return request.sendState === "ready";
    }

    if (activeFilter === "overdue") {
      return request.slaState === "overdue";
    }

    if (activeFilter === "due_soon") {
      return request.slaState === "due_soon";
    }

    return true;
  });
  const focusRequests = sortedRequests.filter(
    (request) =>
      request.slaState !== "on_track" ||
      request.sendState === "ready" ||
      request.requestStatus.id === "upload_received_unreviewed" ||
      request.requestStatus.id === "under_review" ||
      request.requestStatus.id === "partially_resolved" ||
      request.requestStatus.id === "needs_send",
  ).slice(0, 3);
  const filterCounts: Record<RequestBoardFilter, number> = {
    all: requests.length,
    waiting_upload: enrichedRequests.filter((request) => request.requestStatus.id === "waiting_on_recipient").length,
    upload_received: enrichedRequests.filter(
      (request) =>
        request.requestStatus.id === "upload_received_unreviewed" ||
        request.requestStatus.id === "under_review",
    ).length,
    partially_resolved: enrichedRequests.filter((request) => request.requestStatus.id === "partially_resolved").length,
    fulfilled: enrichedRequests.filter((request) => request.requestStatus.id === "fulfilled").length,
    ready_to_send: enrichedRequests.filter((request) => request.sendState === "ready").length,
    overdue: enrichedRequests.filter((request) => request.slaState === "overdue").length,
    due_soon: enrichedRequests.filter((request) => request.slaState === "due_soon").length,
  };
  const filters: Array<{ id: RequestBoardFilter; label: string }> = [
    { id: "all", label: "All requests" },
    { id: "waiting_upload", label: "Waiting on upload" },
    { id: "upload_received", label: "Upload received" },
    { id: "partially_resolved", label: "Partially resolved" },
    { id: "fulfilled", label: "Fulfilled" },
    { id: "ready_to_send", label: "Ready to send" },
    { id: "overdue", label: "Overdue" },
    { id: "due_soon", label: "Due soon" },
  ];

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Upload requests
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Active missing-doc requests with follow-up state.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board shows which secure upload requests are live, whether a draft is ready,
                whether a file actually arrived for that specific request, and what the next
                request-specific review touch is.
              </p>
              {targetId && targetName ? (
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                  Scoped to account: {targetName}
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
                href="/ops/queue"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Open queue
              </Link>
              {targetId ? (
                <Link
                  href="/ops/requests"
                  className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                >
                  Clear account scope
                </Link>
              ) : null}
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Request board"
          title="Who still needs to upload something"
          description="Use this board to manage the gap between draft creation and actual requested-document receipt."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-5">
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Total requests</p>
            <p className="font-display mt-3 text-4xl leading-none">{requests.length}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Waiting on upload</p>
            <p className="font-display mt-3 text-4xl leading-none">{filterCounts.waiting_upload}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Upload received</p>
            <p className="font-display mt-3 text-4xl leading-none">{filterCounts.upload_received}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Partially resolved</p>
            <p className="font-display mt-3 text-4xl leading-none">{filterCounts.partially_resolved}</p>
          </article>
          <article className="glass-panel rounded-[1.5rem] p-5">
            <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">Fulfilled</p>
            <p className="font-display mt-3 text-4xl leading-none">{filterCounts.fulfilled}</p>
          </article>
        </div>

        <article className="glass-panel mt-8 rounded-[1.75rem] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Focus now
            </p>
            <Link
              href={targetId ? `/ops/outbound?targetId=${targetId}` : "/ops/outbound"}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open outbound
            </Link>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {focusRequests.length === 0 ? (
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No requests need immediate attention right now.
              </p>
            ) : (
              focusRequests.map((request) => (
                (() => {
                  const requestStatus = request.requestStatus;

                  return (
                    <Link
                      key={`focus-${request.jobId}-${request.createdAt}-${request.label}`}
                      href={`/ops/jobs/${request.jobId}`}
                      className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 transition hover:border-black/[0.18]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-[color:var(--foreground)]">
                          {request.requestedItem}
                        </p>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${requestStatus.badgeClassName}`}
                        >
                          {requestStatus.label}
                        </span>
                      </div>
                      <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {request.contact} · {request.slaState.replaceAll("_", " ")}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {requestStatus.description}
                      </p>
                    </Link>
                  );
                })()
              ))
            )}
          </div>
        </article>

        <div className="mt-8 flex flex-wrap gap-3">
          {filters.map((filter) => {
            const href =
              filter.id === "all"
                ? targetId
                  ? `/ops/requests?targetId=${targetId}`
                  : "/ops/requests"
                : targetId
                  ? `/ops/requests?targetId=${targetId}&filter=${filter.id}`
                  : `/ops/requests?filter=${filter.id}`;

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
                {filter.label} ({filterCounts[filter.id]})
              </Link>
            );
          })}
        </div>

        <div className="mt-10 space-y-4">
          {filteredRequests.length === 0 ? (
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-sm leading-7 text-[color:var(--muted)]">
                No upload requests match this filter yet.
              </p>
            </article>
          ) : (
            filteredRequests.map((request) => {
              const requestStatus = request.requestStatus;

              return (
                <article key={`${request.jobId}-${request.createdAt}-${request.label}`} className="glass-panel rounded-[1.75rem] p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-4xl">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--teal)]">
                          {request.contractor}
                        </p>
                        <span className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                          {request.customer}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${requestStatus.badgeClassName}`}
                        >
                          {requestStatus.label}
                        </span>
                      </div>
                      <p className="mt-3 text-base font-semibold leading-7 text-[color:var(--foreground)]">
                        {request.requestedItem}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        {requestStatus.description}
                      </p>
                      {request.requestProgress.requestedSignals.length > 0 ? (
                        <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                          Coverage: {request.requestProgress.satisfiedSignals.length}/
                          {request.requestProgress.requestedSignals.length} requested items now reflected in packet data
                        </p>
                      ) : null}
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        Contact: {request.contact} · Draft state: {request.sendState ?? "not saved"}
                      </p>
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        Destination: {request.recipientEndpoint ?? "No email or phone saved yet"}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-3">
                        <Link
                          href={request.uploadUrl}
                          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          Open secure link
                        </Link>
                        <Link
                          href={`/ops/jobs/${request.jobId}`}
                          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          Open job
                        </Link>
                      </div>
                    </div>
                    <div className="flex flex-col items-start gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${slaStyles[request.slaState]}`}
                      >
                        {request.slaState.replaceAll("_", " ")}
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Created: {formatDateTime(request.createdAt)}
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Last upload: {formatDateTime(request.lastUsedAt)}
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        Next touch: {formatDateTime(request.nextTouchAt)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}
