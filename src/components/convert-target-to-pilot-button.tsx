"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { getEditableInternalOwner, isPlaceholderInternalOwner } from "@/lib/target-ownership";

type ConvertTargetToPilotButtonProps = {
  targetId: string;
  targetName: string;
  defaultInternalOwner?: string;
  defaultGoLiveTargetAt?: string;
  className?: string;
  disabledClassName?: string;
  label?: string;
};

function nextBusinessDayInputValue() {
  const next = new Date();
  next.setMinutes(0, 0, 0);
  next.setHours(10);
  next.setDate(next.getDate() + 1);

  while (next.getDay() === 0 || next.getDay() === 6) {
    next.setDate(next.getDate() + 1);
  }

  return new Date(next.getTime() - next.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export function ConvertTargetToPilotButton({
  targetId,
  targetName,
  defaultInternalOwner,
  defaultGoLiveTargetAt,
  className,
  disabledClassName,
  label = "Convert to pilot",
}: ConvertTargetToPilotButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [internalOwner, setInternalOwner] = useState(getEditableInternalOwner(defaultInternalOwner));
  const [goLiveTargetAt, setGoLiveTargetAt] = useState(
    defaultGoLiveTargetAt ? defaultGoLiveTargetAt.slice(0, 16) : nextBusinessDayInputValue(),
  );

  const buttonClassName =
    className ??
    "rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90";

  function handleConvert() {
    setError(null);
    setMessage(null);

    if (!showSetup && !defaultGoLiveTargetAt) {
      setShowSetup(true);
      return;
    }

    startTransition(async () => {
      try {
        if (!internalOwner.trim()) {
          throw new Error("Add an internal owner before converting this account to pilot.");
        }

        if (isPlaceholderInternalOwner(internalOwner)) {
          throw new Error(
            "Replace the default internal owner with the person who will actually run the pilot.",
          );
        }

        if (!goLiveTargetAt) {
          throw new Error("Set a go-live target before converting this account to pilot.");
        }

        const response = await fetch(`/api/targets/${targetId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            stage: "pilot",
            internalOwner: internalOwner.trim(),
            goLiveTargetAt: new Date(goLiveTargetAt).toISOString(),
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to convert target to pilot.");
        }

        setMessage(`${targetName} moved into pilot.`);
        setShowSetup(false);
        router.refresh();
      } catch (conversionError) {
        setError(
          conversionError instanceof Error
            ? conversionError.message
            : "Failed to convert target to pilot.",
        );
      }
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleConvert}
        disabled={isPending}
        className={buttonClassName}
      >
        {isPending
          ? "Converting..."
          : showSetup
            ? "Save pilot setup and convert"
            : label}
      </button>
      {showSetup ? (
        <div className="mt-3 space-y-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.6] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Pilot setup
          </p>
          <input
            className="w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={internalOwner}
            onChange={(event) => setInternalOwner(event.target.value)}
            placeholder="Internal owner"
          />
          <input
            className="w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            type="datetime-local"
            value={goLiveTargetAt}
            onChange={(event) => setGoLiveTargetAt(event.target.value)}
          />
          <p className="text-xs leading-6 text-[color:var(--muted)]">
            Pilot conversion captures who owns the account internally and when the team plans to
            go live. Replace the default placeholder with the real owner before converting.
          </p>
        </div>
      ) : null}
      {message ? (
        <p className="mt-2 text-xs leading-6 text-emerald-700">{message}</p>
      ) : null}
      {error ? (
        <p className={disabledClassName ?? "mt-2 text-xs leading-6 text-rose-700"}>{error}</p>
      ) : null}
    </div>
  );
}
