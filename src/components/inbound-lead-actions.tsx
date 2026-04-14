"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CommunicationChannel } from "@/lib/rebate-records";
import { CreateTargetOutreachDraftButton } from "@/components/create-target-outreach-draft-button";

type InboundLeadActionsProps = {
  targetId: string;
  targetName: string;
  currentStage: "research" | "queued" | "contacted" | "interested" | "pilot" | "lost";
  contactName?: string;
  recipientEndpoint?: string;
  preferredChannel?: CommunicationChannel;
  utilityTerritory?: string;
  teamSize?: string;
  monthlyHeatPumpJobs?: string;
  biggestBlocker?: string;
};

const quickActions = [
  {
    stage: "contacted" as const,
    label: "Mark contacted",
    note: "Inbound lead moved to contacted from the inbound inbox.",
  },
  {
    stage: "interested" as const,
    label: "Mark interested",
    note: "Inbound lead qualified as interested from the inbound inbox.",
  },
] as const;

export function InboundLeadActions({
  targetId,
  targetName,
  currentStage,
  contactName,
  recipientEndpoint,
  preferredChannel,
  utilityTerritory,
  teamSize,
  monthlyHeatPumpJobs,
  biggestBlocker,
}: InboundLeadActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function runAction(nextStage: (typeof quickActions)[number]["stage"], noteAppend: string) {
    setError(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/targets/${targetId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            stage: nextStage,
            noteAppend,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update inbound lead.");
        }

        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "Failed to update inbound lead.");
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex flex-wrap gap-2">
        <CreateTargetOutreachDraftButton
          targetId={targetId}
          targetName={targetName}
          currentStage={currentStage}
          contactName={contactName}
          recipientEndpoint={recipientEndpoint}
          preferredChannel={preferredChannel}
          utilityTerritory={utilityTerritory}
          teamSize={teamSize}
          monthlyHeatPumpJobs={monthlyHeatPumpJobs}
          biggestBlocker={biggestBlocker}
        />
        {quickActions.map((action) => (
          <button
            key={action.stage}
            type="button"
            disabled={isPending || currentStage === action.stage}
            onClick={() => runAction(action.stage, action.note)}
            className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {action.label}
          </button>
        ))}
      </div>
      {error ? (
        <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
