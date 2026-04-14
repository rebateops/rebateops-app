"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type {
  OutreachLaunchChecklist,
  OutreachLaunchChecklistItemId,
} from "@/lib/outreach-launch";

type ChecklistGroup = {
  title: string;
  description: string;
  items: Array<{
    id: OutreachLaunchChecklistItemId;
    label: string;
  }>;
};

type OutreachLaunchControlsProps = {
  checklist: OutreachLaunchChecklist;
  checklistGroups: ChecklistGroup[];
  disableRefresh: boolean;
};

export function OutreachLaunchControls({
  checklist,
  checklistGroups,
  disableRefresh,
}: OutreachLaunchControlsProps) {
  const evidenceBackedItems = new Set<OutreachLaunchChecklistItemId>([
    "reviewedTargets",
    "checkedDrafts",
    "verifiedMailboxDeliverability",
    "approvedCommercialWording",
    "approvedClaimsBoundary",
  ]);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function mutate(payload: Record<string, unknown>) {
    setError(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outreach-launch", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const next = (await response.json()) as { error?: string };
          throw new Error(next.error || "Failed to update the outreach launch.");
        }

        router.refresh();
      } catch (mutationError) {
        setError(
          mutationError instanceof Error
            ? mutationError.message
            : "Failed to update the outreach launch.",
        );
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isPending || disableRefresh}
          onClick={() => mutate({ action: "refresh_wave" })}
          className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isPending ? "Updating..." : "Refresh frozen wave"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => mutate({ action: "reset_checklist" })}
          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:cursor-not-allowed disabled:opacity-55"
        >
          Reset checklist
        </button>
      </div>

      {disableRefresh ? (
        <p className="rounded-[1rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Refresh is locked once live sends begin so reply attribution and review metrics stay clean.
        </p>
      ) : null}

      {checklistGroups.map((group) => (
        <article
          key={group.title}
          className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-4"
        >
          <h3 className="text-sm font-semibold text-[color:var(--foreground)]">{group.title}</h3>
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{group.description}</p>
          <div className="mt-4 space-y-3">
            {group.items.map((item) => (
              <label
                key={item.id}
                className="flex items-start gap-3 rounded-[1rem] border border-black/[0.06] bg-white/[0.72] px-4 py-3"
              >
                <input
                  type="checkbox"
                  checked={checklist[item.id]}
                  disabled={isPending || evidenceBackedItems.has(item.id)}
                  onChange={(event) =>
                    mutate({
                      action: "update_checklist_item",
                      itemId: item.id,
                      done: event.currentTarget.checked,
                    })
                  }
                  className="mt-1 h-4 w-4 accent-[color:var(--accent)]"
                />
                <span className="text-sm leading-7 text-[color:var(--foreground)]">
                  {item.label}
                  {evidenceBackedItems.has(item.id) ? (
                    <span className="mt-1 block text-xs leading-6 text-[color:var(--muted)]">
                      Record evidence in Human Gates to complete this item.
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
        </article>
      ))}

      {error ? (
        <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
