"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { TargetJobPreset } from "@/lib/target-job-presets";

type LaunchTargetStarterMotionButtonProps = {
  targetId: string;
  preset: TargetJobPreset;
  label?: string;
  className?: string;
};

export function LaunchTargetStarterMotionButton({
  targetId,
  preset,
  label = "Launch starter motion",
  className,
}: LaunchTargetStarterMotionButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function launchStarterMotion() {
    setError(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/targets/${targetId}/starter-motion`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            customer: preset.customer,
            city: preset.city,
            equipment: preset.equipment,
            dueWindow: preset.dueWindow,
            starterTemplateLabel: preset.title,
            prepareOutreach: true,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to launch starter motion.");
        }

        const payload = (await response.json()) as { job: { id: string } };
        router.push(`/ops/jobs/${payload.job.id}`);
        router.refresh();
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : "Failed to launch starter motion.");
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={launchStarterMotion}
        disabled={isPending}
        className={
          className ??
          "rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        }
      >
        {isPending ? "Launching..." : label}
      </button>
      {error ? (
        <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
