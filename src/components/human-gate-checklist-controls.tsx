"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type {
  ExternalLaunchGateEvidence,
  LaunchGateEvidenceItemId,
  OutreachLaunchChecklistItemId,
} from "@/lib/outreach-launch";

type HumanGateChecklistControlsProps = {
  items: ReadonlyArray<{
    id: OutreachLaunchChecklistItemId;
    label: string;
    done: boolean;
    evidence?: ExternalLaunchGateEvidence | undefined;
  }>;
};

export function HumanGateChecklistControls({
  items,
}: HumanGateChecklistControlsProps) {
  const evidenceBackedGateIds = new Set<LaunchGateEvidenceItemId>([
    "reviewedTargets",
    "checkedDrafts",
    "verifiedMailboxDeliverability",
    "approvedCommercialWording",
    "approvedClaimsBoundary",
  ]);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { checkedBy: string; summary: string; evidence: string }>
  >(
    Object.fromEntries(
      items.map((item) => [
        item.id,
        {
          checkedBy: item.evidence?.checkedBy ?? "",
          summary: item.evidence?.summary ?? "",
          evidence: item.evidence?.evidence ?? "",
        },
      ]),
    ),
  );

  function updateItem(itemId: OutreachLaunchChecklistItemId, done: boolean) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outreach-launch", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            action: "update_checklist_item",
            itemId,
            done,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update the human gate.");
        }

        router.refresh();
      } catch (mutationError) {
        setError(
          mutationError instanceof Error
            ? mutationError.message
            : "Failed to update the human gate.",
        );
      }
    });
  }

  function updateDraft(
    itemId: string,
    field: "checkedBy" | "summary" | "evidence",
    value: string,
  ) {
    setDrafts((current) => ({
      ...current,
      [itemId]: {
        checkedBy: current[itemId]?.checkedBy ?? "",
        summary: current[itemId]?.summary ?? "",
        evidence: current[itemId]?.evidence ?? "",
        [field]: value,
      },
    }));
  }

  function saveEvidence(itemId: LaunchGateEvidenceItemId) {
    const draft = drafts[itemId];
    if (!draft?.checkedBy.trim() || !draft.summary.trim() || !draft.evidence.trim()) {
      setError("Add checker, summary, and evidence before saving this approval.");
      return;
    }

    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outreach-launch", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            action: "save_gate_evidence",
            itemId,
            checkedBy: draft.checkedBy,
            summary: draft.summary,
            evidence: draft.evidence,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save the gate evidence.");
        }

        setMessage("Gate evidence saved.");
        router.refresh();
      } catch (mutationError) {
        setError(
          mutationError instanceof Error
            ? mutationError.message
            : "Failed to save the gate evidence.",
        );
      }
    });
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div
          key={item.id}
          className="rounded-[1rem] border border-black/[0.06] bg-white/[0.72] px-4 py-3"
        >
          {evidenceBackedGateIds.has(item.id as LaunchGateEvidenceItemId) ? (
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={item.done}
                disabled={isPending || !item.done}
                onChange={(event) => updateItem(item.id, event.currentTarget.checked)}
                className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
              />
              <div>
                <p className="text-sm leading-7 text-[color:var(--foreground)]">{item.label}</p>
                <p className="mt-1 text-xs leading-6 text-[color:var(--muted)]">
                  Save evidence below to mark this gate complete. Use the checkbox only to reopen
                  the gate after evidence has already been recorded.
                </p>
              </div>
            </div>
          ) : (
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={item.done}
              disabled={isPending}
              onChange={(event) => updateItem(item.id, event.currentTarget.checked)}
              className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
            />
            <span className="text-sm leading-7 text-[color:var(--foreground)]">{item.label}</span>
          </label>
          )}

          <div className="mt-3 grid gap-3 md:grid-cols-[0.8fr,1.2fr]">
            <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Checked by
              <input
                type="text"
                value={drafts[item.id]?.checkedBy ?? ""}
                onChange={(event) => updateDraft(item.id, "checkedBy", event.target.value)}
                disabled={isPending}
                className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[color:var(--foreground)]"
                placeholder="Who verified this?"
              />
            </label>
            <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
              Summary
              <input
                type="text"
                value={drafts[item.id]?.summary ?? ""}
                onChange={(event) => updateDraft(item.id, "summary", event.target.value)}
                disabled={isPending}
                className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[color:var(--foreground)]"
                placeholder="What was confirmed?"
              />
            </label>
          </div>

          <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Evidence
            <textarea
              value={drafts[item.id]?.evidence ?? ""}
              onChange={(event) => updateDraft(item.id, "evidence", event.target.value)}
              disabled={isPending}
              rows={3}
              className="mt-2 w-full rounded-[0.9rem] border border-black/[0.08] bg-white px-3 py-2 text-sm leading-6 normal-case tracking-normal text-[color:var(--foreground)]"
              placeholder="Headers checked, approver note, links, or exact boundary wording."
            />
          </label>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[color:var(--muted)]">
            <button
              type="button"
              disabled={isPending}
              onClick={() => saveEvidence(item.id as LaunchGateEvidenceItemId)}
              className="rounded-full border border-black/[0.10] px-3 py-2 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
            >
              Save evidence
            </button>
            {item.evidence?.checkedAt ? (
              <span>Last recorded: {new Date(item.evidence.checkedAt).toLocaleString()}</span>
            ) : null}
          </div>
        </div>
      ))}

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
