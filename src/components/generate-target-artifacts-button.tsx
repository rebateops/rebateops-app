"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type GenerateTargetArtifactsButtonProps = {
  targetId: string;
};

export function GenerateTargetArtifactsButton({
  targetId,
}: GenerateTargetArtifactsButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => {
          setError(null);
          setMessage(null);
          startTransition(async () => {
            try {
              const response = await fetch(`/api/targets/${targetId}/artifacts`, {
                method: "POST",
                headers: {
                  "content-type": "application/json",
                },
                body: JSON.stringify({ type: "all" }),
              });

              const payload = (await response.json()) as { error?: string };

              if (!response.ok) {
                throw new Error(payload.error || "Failed to generate target artifacts.");
              }

              setMessage("Latest close-lane artifacts generated.");
              router.refresh();
            } catch (generationError) {
              setError(
                generationError instanceof Error
                  ? generationError.message
                  : "Failed to generate target artifacts.",
              );
            }
          });
        }}
        disabled={isPending}
        className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Generating..." : "Generate all artifacts"}
      </button>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? (
        <p className="rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
