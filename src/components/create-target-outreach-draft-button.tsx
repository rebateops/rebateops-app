"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CommunicationChannel } from "@/lib/rebate-records";
import type { PacketExampleSequenceStep } from "@/lib/packet-example-playbook";
import { getPreferredTargetSenderName } from "@/lib/target-ownership";
import { buildInitialTargetOutreachPayload } from "@/lib/target-outreach";

type CreateTargetOutreachDraftButtonProps = {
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
  whyFit?: string;
  senderName?: string;
  internalOwner?: string;
  step?: PacketExampleSequenceStep;
  className?: string;
  disabledClassName?: string;
  label?: string;
};

export function CreateTargetOutreachDraftButton({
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
  whyFit,
  senderName,
  internalOwner,
  step,
  className,
  disabledClassName,
  label = "Draft outreach",
}: CreateTargetOutreachDraftButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function draftOutreach() {
    setError(null);

    startTransition(async () => {
      try {
        if (!contactName) {
          throw new Error("Add a contact first so a draft has a recipient.");
        }

        const payload = buildInitialTargetOutreachPayload({
          currentStage,
          targetName,
          contactName,
          recipientEndpoint,
          preferredChannel,
          utilityTerritory,
          teamSize,
          monthlyHeatPumpJobs,
          biggestBlocker,
          whyFit,
          step,
          actor: getPreferredTargetSenderName(senderName, internalOwner),
        });
        const response = await fetch(`/api/targets/${targetId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save outreach draft.");
        }

        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "Failed to save outreach draft.");
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={isPending || !contactName}
        onClick={draftOutreach}
        className={
          className ??
          "rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
        }
      >
        {isPending ? "Drafting..." : label}
      </button>
      {!contactName && disabledClassName ? (
        <p className={disabledClassName}>Add a contact first.</p>
      ) : null}
      {error ? (
        <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
