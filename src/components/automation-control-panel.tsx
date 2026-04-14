"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type {
  AutomationEvent,
  ReviewCopilotSummary,
  AutomationState,
  FounderDigest,
  WatchdogStatus,
} from "@/lib/automation-state";

type ApprovalDraftPreview = {
  subject: string;
  body: string;
  detailHref: string;
};

type AutomationControlPanelProps = {
  state: AutomationState;
  approvalQueue: AutomationEvent[];
  latestDigest: FounderDigest | null;
  latestAudit: {
    generatedAt: string;
    summary: string;
    reportPath: string;
  } | null;
  watchdogStatus: WatchdogStatus | null;
  outboundPreviewByCommunicationId: Record<string, ApprovalDraftPreview>;
  reviewPreviewByJobId: Record<
    string,
    Pick<ReviewCopilotSummary, "summary" | "confidence" | "packetIntake">
  >;
};

export function AutomationControlPanel({
  state,
  approvalQueue,
  latestDigest,
  latestAudit,
  watchdogStatus,
  outboundPreviewByCommunicationId,
  reviewPreviewByJobId,
}: AutomationControlPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pauseReason, setPauseReason] = useState(state.pauseReason);
  const [followupDelayHours, setFollowupDelayHours] = useState(state.followupPolicy.delayHours);
  const [maxAutomaticFollowups, setMaxAutomaticFollowups] = useState(
    state.followupPolicy.maxAutomaticFollowups,
  );
  const [autoSendFirstFollowup, setAutoSendFirstFollowup] = useState(
    state.followupPolicy.autoSendFirstFollowup,
  );
  const [approvalQueueStaleHours, setApprovalQueueStaleHours] = useState(
    state.thresholds.approvalQueueStaleHours,
  );
  const [liveUploadDecisionSlaHours, setLiveUploadDecisionSlaHours] = useState(
    state.thresholds.liveUploadDecisionSlaHours,
  );
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});

  const capabilityLabels: Record<keyof AutomationState["capabilities"], string> = {
    replyAutopilot: "Reply triage",
    packetIntakeAutopilot: "Packet intake",
    reviewCopilot: "Review copilot",
    followupAutopilot: "Follow-up drafting",
    digestAutopilot: "Founder digest",
    watchdogAlerts: "Watchdog alerts",
  };

  function runMutation(url: string, body?: Record<string, unknown>) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        const payload = (await response.json()) as { error?: string };

        if (!response.ok) {
          throw new Error(payload.error || "Automation update failed.");
        }

        setMessage("Automation update saved.");
        router.refresh();
      } catch (mutationError) {
        setError(
          mutationError instanceof Error
            ? mutationError.message
            : "Automation update failed.",
        );
      }
    });
  }

  function updateCapability(
    key: keyof AutomationState["capabilities"],
    value: boolean,
  ) {
    runMutation("/api/automation/state", {
      action: "update_state",
      capabilities: {
        [key]: value,
      },
    });
  }

  function updateEnabled(nextEnabled: boolean) {
    runMutation("/api/automation/state", {
      action: "update_state",
      enabled: nextEnabled,
      pauseReason: nextEnabled ? "" : pauseReason,
    });
  }

  function savePauseReason() {
    runMutation("/api/automation/state", {
      action: "update_state",
      pauseReason,
      enabled: state.enabled,
    });
  }

  function saveFollowupPolicy() {
    runMutation("/api/automation/state", {
      action: "update_state",
      followupPolicy: {
        delayHours: followupDelayHours,
        maxAutomaticFollowups,
        autoSendFirstFollowup,
      },
      thresholds: {
        approvalQueueStaleHours,
        liveUploadDecisionSlaHours,
      },
    });
  }

  function updateApproval(eventId: string, approvalState: "approved" | "rejected") {
    runMutation("/api/automation/state", {
      action: "update_event_approval",
      eventId,
      approvalState,
      approvalNote: approvalNotes[eventId]?.trim() || undefined,
    });
  }

  return (
    <div className="space-y-6">
      <article className="glass-panel rounded-[1.75rem] p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Control plane
            </p>
            <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
              Pause the entire automation layer, tighten one capability at a time, or run the
              inbox/watchdog loop on demand before you trust the active automation runner.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isPending}
              onClick={() => updateEnabled(!state.enabled)}
              className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {state.enabled ? "Pause automation" : "Resume automation"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => runMutation("/api/automation/run-reply-autopilot")}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Run reply autopilot now
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => runMutation("/api/automation/run-watchdog")}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Run watchdog now
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => runMutation("/api/automation/digest")}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Generate digest
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => runMutation("/api/automation/run-agent-audit")}
              className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Run automation audit
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(
            Object.entries(state.capabilities) as Array<
              [keyof AutomationState["capabilities"], boolean]
            >
          ).map(([key, enabled]) => (
            <label
              key={key}
              className="rounded-[1rem] border border-black/[0.08] bg-white/[0.68] px-4 py-4 text-sm leading-7 text-[color:var(--foreground)]"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-semibold">
                  {capabilityLabels[key]}
                </span>
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={isPending}
                  onChange={(event) => updateCapability(key, event.currentTarget.checked)}
                  className="h-4 w-4 accent-[color:var(--accent)]"
                />
              </span>
            </label>
          ))}
        </div>

        <div className="mt-6 rounded-[1rem] border border-black/[0.08] bg-white/[0.68] p-4">
          <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Pause reason
            <textarea
              rows={3}
              value={pauseReason}
              onChange={(event) => setPauseReason(event.target.value)}
              className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2 text-sm leading-6 normal-case tracking-normal text-[color:var(--foreground)]"
              placeholder="Why is automation paused or restricted?"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[color:var(--muted)]">
            <button
              type="button"
              disabled={isPending}
              onClick={savePauseReason}
              className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Save control-plane note
            </button>
            <span>
              Latest digest: {latestDigest ? new Date(latestDigest.generatedAt).toLocaleString() : "not generated yet"}
            </span>
            <span>
              Latest audit: {latestAudit ? new Date(latestAudit.generatedAt).toLocaleString() : "not generated yet"}
            </span>
            <span>
              Watchdog: {watchdogStatus?.healthy === false ? "alerts active" : "healthy"}
            </span>
          </div>
        </div>

        <div className="mt-6 rounded-[1rem] border border-black/[0.08] bg-white/[0.68] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Follow-up and alert policy
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <label className="text-sm text-[color:var(--foreground)]">
              Follow-up delay (hours)
              <input
                type="number"
                min={1}
                max={168}
                value={followupDelayHours}
                onChange={(event) => setFollowupDelayHours(Number(event.target.value) || 1)}
                className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm text-[color:var(--foreground)]">
              Max automatic follow-ups
              <input
                type="number"
                min={0}
                max={3}
                value={maxAutomaticFollowups}
                onChange={(event) =>
                  setMaxAutomaticFollowups(Math.max(0, Math.min(3, Number(event.target.value) || 0)))
                }
                className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3 text-sm text-[color:var(--foreground)]">
              <span className="font-medium">Auto-send first follow-up</span>
              <input
                type="checkbox"
                checked={autoSendFirstFollowup}
                onChange={(event) => setAutoSendFirstFollowup(event.target.checked)}
                className="h-4 w-4 accent-[color:var(--accent)]"
              />
            </label>
            <label className="text-sm text-[color:var(--foreground)]">
              Stale approval alert (hours)
              <input
                type="number"
                min={1}
                max={168}
                value={approvalQueueStaleHours}
                onChange={(event) =>
                  setApprovalQueueStaleHours(Math.max(1, Math.min(168, Number(event.target.value) || 1)))
                }
                className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm text-[color:var(--foreground)]">
              Live upload SLA (hours)
              <input
                type="number"
                min={1}
                max={168}
                value={liveUploadDecisionSlaHours}
                onChange={(event) =>
                  setLiveUploadDecisionSlaHours(
                    Math.max(1, Math.min(168, Number(event.target.value) || 1)),
                  )
                }
                className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[color:var(--muted)]">
            <button
              type="button"
              disabled={isPending}
              onClick={saveFollowupPolicy}
              className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Save follow-up policy
            </button>
            <span>
              Auto-send is {autoSendFirstFollowup ? "enabled" : "approval-gated"}
            </span>
          </div>
        </div>
      </article>

      <article className="glass-panel rounded-[1.75rem] p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
          Approval queue
        </p>
        <div className="mt-4 space-y-3">
          {approvalQueue.length === 0 ? (
            <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              No automation items are currently waiting on approval.
            </p>
          ) : (
            approvalQueue.map((event) => (
              <div
                key={event.id}
                className="rounded-[1rem] border border-black/[0.08] bg-white/[0.68] px-4 py-4"
              >
                {event.draftPreview ? (
                  <div className="mb-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Draft preview
                    </p>
                    {event.draftPreview.subject ? (
                      <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                        {event.draftPreview.subject}
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                      {event.draftPreview.body}
                    </p>
                  </div>
                ) : event.communicationId
                  ? (() => {
                      const preview = outboundPreviewByCommunicationId[event.communicationId];

                      if (!preview) {
                        return null;
                      }

                      return (
                        <div className="mb-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            Draft preview
                          </p>
                          {preview.subject ? (
                            <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                              {preview.subject}
                            </p>
                          ) : null}
                          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                            {preview.body}
                          </p>
                        </div>
                      );
                    })()
                  : null}
                {event.jobId
                  ? (() => {
                      const preview = reviewPreviewByJobId[event.jobId];

                      const packetIntakePreview = event.packetIntake ?? preview?.packetIntake;

                      if (!packetIntakePreview) {
                        return null;
                      }

                      return (
                        <div className="mb-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            Packet intake context
                          </p>
                          <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                            {preview?.summary ?? "Packet-intake context is attached to this approval item."}
                          </p>
                          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            Confidence {Math.round((preview?.confidence ?? 0.5) * 100)}%
                          </p>
                          <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                            Import outcome {packetIntakePreview.importOutcome.replaceAll("_", " ")}
                          </p>
                          {packetIntakePreview.importedFiles.length > 0 ? (
                            <div className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                              <p className="font-semibold text-[color:var(--foreground)]">
                                Imported files
                              </p>
                              {packetIntakePreview.importedFiles.map((file) => (
                                <p key={`${event.id}-${file.filename}`}>{file.filename}</p>
                              ))}
                            </div>
                          ) : null}
                          {packetIntakePreview.blockingQuestions.length > 0 ? (
                            <div className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                              <p className="font-semibold text-[color:var(--foreground)]">
                                Open questions
                              </p>
                              {packetIntakePreview.blockingQuestions.map((question) => (
                                <p key={`${event.id}-${question}`}>{question}</p>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })()
                  : null}
                {event.attachmentSummaries?.length ? (
                  <div className="mb-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Attachment context
                    </p>
                    <div className="mt-2 space-y-1">
                      {event.attachmentSummaries.map((attachment) => (
                        <p
                          key={`${event.id}-${attachment.filename}`}
                          className="text-sm leading-7 text-[color:var(--foreground)]"
                        >
                          {attachment.filename}
                          {attachment.mimeType ? ` · ${attachment.mimeType}` : ""}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {!event.jobId && event.packetIntake ? (
                  <div className="mb-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Packet-intake hold
                    </p>
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Import outcome {event.packetIntake.importOutcome.replaceAll("_", " ")}
                    </p>
                    {event.packetIntake.blockingQuestions.length > 0 ? (
                      <div className="mt-2 space-y-1">
                        {event.packetIntake.blockingQuestions.map((question) => (
                          <p
                            key={`${event.id}-${question}`}
                            className="text-sm leading-7 text-[color:var(--foreground)]"
                          >
                            {question}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  {event.type.replaceAll("_", " ")}
                </p>
                <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                  {event.inputSummary}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {event.resultSummary}
                </p>
                <p className="mt-3 text-xs leading-6 text-[color:var(--muted)]">
                  {event.communicationId
                    ? "Approving keeps the linked draft eligible for the next send step. Rejecting keeps that draft blocked until it is revised."
                    : "Approving clears the handoff for the operator. Rejecting holds the automation path until a human revises it."}
                </p>
                {event.operatorHints?.length ? (
                  <div className="mt-3 rounded-[0.9rem] border border-black/[0.08] bg-white px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Operator hints
                    </p>
                    <div className="mt-2 space-y-1">
                      {event.operatorHints.map((hint) => (
                        <p key={`${event.id}-${hint}`} className="text-sm leading-7 text-[color:var(--foreground)]">
                          {hint}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {(event.pilotLikelihood || event.targetRouteQuality || event.decisionConfidence !== undefined) ? (
                  <p className="mt-3 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {event.pilotLikelihood ? `Pilot likelihood ${event.pilotLikelihood}` : ""}
                    {event.targetRouteQuality ? `${event.pilotLikelihood ? " · " : ""}Route ${event.targetRouteQuality}` : ""}
                    {event.decisionConfidence !== undefined
                      ? `${event.pilotLikelihood || event.targetRouteQuality ? " · " : ""}Confidence ${Math.round(event.decisionConfidence * 100)}%`
                      : ""}
                  </p>
                ) : null}
                <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Approval note
                  <textarea
                    rows={2}
                    value={approvalNotes[event.id] ?? event.approvalNote ?? ""}
                    onChange={(actionEvent) =>
                      setApprovalNotes((current) => ({
                        ...current,
                        [event.id]: actionEvent.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2 text-sm leading-6 normal-case tracking-normal text-[color:var(--foreground)]"
                    placeholder="Why are you approving or rejecting this handoff?"
                  />
                </label>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-[color:var(--muted)]">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => updateApproval(event.id, "approved")}
                    className="rounded-full border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:border-emerald-400 disabled:opacity-60"
                  >
                    Approve handoff
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => updateApproval(event.id, "rejected")}
                    className="rounded-full border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-900 transition hover:border-rose-400 disabled:opacity-60"
                  >
                    Reject and hold
                  </button>
                  {event.approvalNote ? (
                    <span className="rounded-full bg-white px-3 py-2 text-xs text-[color:var(--muted)]">
                      Last note: {event.approvalNote}
                    </span>
                  ) : null}
                  {event.detailHref ? (
                    <a
                      href={
                        event.communicationId
                          ? (outboundPreviewByCommunicationId[event.communicationId]?.detailHref ?? event.detailHref)
                          : event.detailHref
                      }
                      className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    >
                      {event.communicationId ? "Open draft" : "Open detail"}
                    </a>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </article>

      {message ? (
        <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
