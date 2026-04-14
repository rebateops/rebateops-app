"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type {
  ExportArtifact,
  JobShareLink,
  PacketChecklistItem,
  PacketState,
} from "@/lib/rebate-records";

type JobPacketPanelProps = {
  jobId: string;
  packetState: PacketState;
  checklist: PacketChecklistItem[];
  exportArtifacts: ExportArtifact[];
  shareLinks: JobShareLink[];
  readinessScore: number;
  blocker: string;
  missingItems: string[];
  assetsCount: number;
  canLock: boolean;
  canExport: boolean;
};

const packetStates: PacketState[] = [
  "intake",
  "assembling",
  "ready_for_review",
  "locked",
  "exported",
];

export function JobPacketPanel({
  jobId,
  packetState,
  checklist,
  exportArtifacts,
  shareLinks,
  readinessScore,
  blocker,
  missingItems,
  assetsCount,
  canLock,
  canExport,
}: JobPacketPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareForm, setShareForm] = useState({
    mode: "status" as JobShareLink["mode"],
    label: "Office status view",
    requestedItem: "",
  });
  const checklistDoneCount = checklist.filter((item) => item.done).length;
  const checklistProgress =
    checklist.length === 0 ? 0 : Math.round((checklistDoneCount / checklist.length) * 100);
  const latestExportArtifact = exportArtifacts[exportArtifacts.length - 1] ?? null;
  const latestStatusShare = [...shareLinks].reverse().find((link) => link.mode === "status" && link.active);

  function updatePacketState(nextState: PacketState) {
    setError(null);
    setMessage(null);

    if (nextState === "locked" && !canLock) {
      setError("Finish every checklist item before locking the packet.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({ packetState: nextState }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update packet state.");
        }

        setMessage(`Packet state updated to ${nextState.replaceAll("_", " ")}.`);
        router.refresh();
      } catch (updateError) {
        setError(
          updateError instanceof Error ? updateError.message : "Failed to update packet state.",
        );
      }
    });
  }

  function toggleChecklist(itemId: string, done: boolean) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            checklistToggle: {
              itemId,
              done: !done,
            },
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update checklist.");
        }

        router.refresh();
      } catch (toggleError) {
        setError(toggleError instanceof Error ? toggleError.message : "Failed to update checklist.");
      }
    });
  }

  function createShareLink() {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            shareLinkCreate: {
              mode: shareForm.mode,
              label: shareForm.label,
              requestedItem: shareForm.requestedItem.trim() || undefined,
            },
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to create share link.");
        }

        setMessage("Share link created.");
        router.refresh();
      } catch (shareError) {
        setError(shareError instanceof Error ? shareError.message : "Failed to create share link.");
      }
    });
  }

  function exportPacket() {
    setError(null);
    setMessage(null);

    if (!canExport) {
      setError("Lock the packet after completing every checklist item before exporting.");
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}/packet/export`, {
          method: "POST",
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to export packet.");
        }

        setMessage("Packet exported locally with summary PDF and bundle.");
        router.refresh();
      } catch (exportError) {
        setError(exportError instanceof Error ? exportError.message : "Failed to export packet.");
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Packet assembly
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Confirm checklist progress, lock the packet, generate a local export, and create
        tokenized views for pilot stakeholders.
      </p>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Readiness
          </p>
          <p className="font-display mt-2 text-4xl leading-none">{readinessScore}%</p>
        </div>
        <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Checklist
          </p>
          <p className="font-display mt-2 text-4xl leading-none">{checklistProgress}%</p>
        </div>
        <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Uploaded assets
          </p>
          <p className="font-display mt-2 text-4xl leading-none">{assetsCount}</p>
        </div>
      </div>

      <div className="mt-5 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
            Review gate
          </p>
          <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            {packetState === "exported"
              ? "exported"
              : canExport
                ? "ready to export"
                : canLock
                  ? "ready to lock"
                  : "needs review"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">{blocker}</p>
        {missingItems.length > 0 ? (
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
            Still missing: {missingItems.slice(0, 3).join(" · ")}
            {missingItems.length > 3 ? ` · +${missingItems.length - 3} more` : ""}
          </p>
        ) : (
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
            No rule-engine missing items are open right now.
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {packetStates.map((state) => (
          <button
            key={state}
            type="button"
            onClick={() => updatePacketState(state)}
            disabled={isSaving}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              state === packetState
                ? "bg-[color:var(--foreground)] text-white"
                : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
            }`}
          >
            {state.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      {latestExportArtifact || latestStatusShare ? (
        <div className="mt-5 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
            Proof shortcuts
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {latestExportArtifact ? (
              <a
                href={`/api/jobs/${jobId}/exports/${latestExportArtifact.id}/summary`}
                className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                target="_blank"
                rel="noreferrer"
              >
                Open latest summary PDF
              </a>
            ) : null}
            {latestStatusShare ? (
              <a
                href={`/share/${latestStatusShare.token}`}
                className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                target="_blank"
                rel="noreferrer"
              >
                Open latest status share
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {checklist.map((item) => (
          <label
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm"
          >
            <span className="font-medium text-[color:var(--foreground)]">{item.label}</span>
            <input
              type="checkbox"
              checked={item.done}
              onChange={() => toggleChecklist(item.id, item.done)}
            />
          </label>
        ))}
      </div>

      <div className="mt-6 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          Packet actions
        </p>
        <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
          Share links can be created anytime, but export is intentionally gated behind a locked packet so the artifact reflects a deliberate operator review.
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <select
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={shareForm.mode}
            onChange={(event) =>
              setShareForm((current) => ({
                ...current,
                mode: event.target.value as JobShareLink["mode"],
                label:
                  event.target.value === "upload"
                    ? "Requested upload"
                    : current.label,
              }))
            }
          >
            <option value="status">Status view</option>
            <option value="upload">Missing-doc upload</option>
          </select>
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={shareForm.label}
            onChange={(event) =>
              setShareForm((current) => ({ ...current, label: event.target.value }))
            }
            placeholder="Label"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={shareForm.requestedItem}
            onChange={(event) =>
              setShareForm((current) => ({
                ...current,
                requestedItem: event.target.value,
              }))
            }
            placeholder="Requested item"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={createShareLink}
            disabled={isSaving}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
          >
            Create link
          </button>
          <button
            type="button"
            onClick={exportPacket}
            disabled={isSaving || !canExport}
            className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Export packet
          </button>
        </div>
      </div>

      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}
      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="mt-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
            Share links
          </p>
          <div className="mt-3 space-y-3">
            {shareLinks.length === 0 ? (
              <p className="text-sm text-[color:var(--muted)]">No share links yet.</p>
            ) : (
              shareLinks.map((link) => (
                <div
                  key={link.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm"
                >
                  <p className="font-semibold text-[color:var(--foreground)]">{link.label}</p>
                  <p className="mt-1 text-[color:var(--muted)]">
                    /share/{link.token} · {link.mode}
                    {link.requestedItem ? ` · ${link.requestedItem}` : ""}
                  </p>
                  <a
                    href={`/share/${link.token}`}
                    className="mt-3 inline-flex rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open share view
                  </a>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
            Export history
          </p>
          <div className="mt-3 space-y-3">
            {exportArtifacts.length === 0 ? (
              <p className="text-sm text-[color:var(--muted)]">No export artifacts yet.</p>
            ) : (
              [...exportArtifacts].reverse().map((artifact) => (
                <div
                  key={artifact.id}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm"
                >
                  <p className="font-semibold text-[color:var(--foreground)]">{artifact.id}</p>
                  <p className="mt-1 text-[color:var(--foreground)]">
                    {artifact.summaryPath.split("/").pop()}
                  </p>
                  <p className="mt-1 break-all text-xs text-[color:var(--muted)]">
                    {artifact.summaryPath}
                  </p>
                  <p className="mt-1 text-[color:var(--muted)]">
                    Locked at {new Date(artifact.lockedAt).toLocaleString()}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={`/api/jobs/${jobId}/exports/${artifact.id}/summary`}
                      className="inline-flex rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open summary PDF
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== "undefined" && navigator.clipboard) {
                          navigator.clipboard.writeText(artifact.summaryPath).catch(() => null);
                          setMessage("Copied export path.");
                          return;
                        }

                        setMessage("Copy path is not available in this browser.");
                      }}
                      className="inline-flex rounded-full border border-black/[0.10] px-3 py-1 text-xs font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                    >
                      Copy path
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
