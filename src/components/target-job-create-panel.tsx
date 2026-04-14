"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { TargetJobPreset } from "@/lib/target-job-presets";

type TargetJobCreatePanelProps = {
  targetId: string;
  targetName: string;
  defaultCity: string;
  contactCount: number;
  presets: TargetJobPreset[];
};

export function TargetJobCreatePanel({
  targetId,
  targetName,
  defaultCity,
  contactCount,
  presets,
}: TargetJobCreatePanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    customer: "",
    city: defaultCity,
    equipment: "Heat pump installation",
    dueWindow: "Submit within 60 days of install",
  });

  function applyPreset(preset: TargetJobPreset) {
    setForm({
      customer: preset.customer,
      city: preset.city,
      equipment: preset.equipment,
      dueWindow: preset.dueWindow,
    });
    setError(null);
    setMessage(`Loaded ${preset.title.toLowerCase()} preset.`);
  }

  function createLinkedJob(input = form, preset?: TargetJobPreset) {
    if (!input.customer.trim() || !input.city.trim() || !input.equipment.trim()) {
      setError("Customer, city, and equipment are required.");
      setMessage(null);
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/targets/${targetId}/create-job`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            customer: input.customer.trim(),
            city: input.city.trim(),
            equipment: input.equipment.trim(),
            dueWindow: input.dueWindow.trim(),
            starterTemplateLabel: preset?.title,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to create linked job.");
        }

        const payload = (await response.json()) as { job: { id: string } };
        setMessage(
          `Created linked job for ${input.customer.trim()}${
            preset ? ` from the ${preset.title.toLowerCase()} preset` : ""
          }.`,
        );
        setError(null);
        router.push(`/ops/jobs/${payload.job.id}`);
        router.refresh();
      } catch (createError) {
        setError(createError instanceof Error ? createError.message : "Failed to create linked job.");
        setMessage(null);
      }
    });
  }

  function launchStarterMotion(preset: TargetJobPreset) {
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

        const payload = (await response.json()) as {
          job: { id: string };
          reusedExistingJob: boolean;
          outreachPrepared: boolean;
          outreachSkipReason: string | null;
        };
        setMessage(
          payload.reusedExistingJob
            ? payload.outreachPrepared
              ? `Reused the existing linked job and prepared the first outreach draft for ${preset.title.toLowerCase()}.`
              : `Reused the existing linked job. ${payload.outreachSkipReason ?? "Prepare outreach next."}`
            : payload.outreachPrepared
              ? `Launched ${preset.title.toLowerCase()} starter motion and prepared the first outreach draft.`
              : `Launched ${preset.title.toLowerCase()} starter motion. ${payload.outreachSkipReason ?? "Prepare outreach next."}`,
        );
        setError(null);
        router.push(`/ops/jobs/${payload.job.id}`);
        router.refresh();
      } catch (createError) {
        setError(
          createError instanceof Error ? createError.message : "Failed to launch starter motion.",
        );
        setMessage(null);
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Create linked job
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Start a live packet workflow directly from {targetName}. Saved target contacts will be
        carried into the new job as recipient profiles.
      </p>

      {presets[0] ? (
        <div className="mt-5 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
                Recommended starter motion
              </p>
              <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                {presets[0].title}
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                Create the first linked job and, when a contact endpoint is available, prepare the
                first contractor-facing outreach draft in one move.
              </p>
            </div>
            <button
              type="button"
              onClick={() => launchStarterMotion(presets[0])}
              disabled={isSaving}
              className="rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSaving ? "Launching..." : "Launch starter motion"}
            </button>
          </div>
          <p className="mt-3 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            {contactCount > 0
              ? `${contactCount} saved contact${contactCount === 1 ? "" : "s"} available for outbound prep`
              : "No saved contact endpoint yet. The action will still create the job, then stop at outreach prep."}
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                Step 1
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                Create the first linked rebate job from this account context.
              </p>
            </div>
            <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                Step 2
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                Prepare the first contractor-facing draft when a sendable contact exists.
              </p>
            </div>
            <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                Step 3
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                Move the account from GTM context into live packet proof faster.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-5 grid gap-3">
        {presets.map((preset) => (
          <div
            key={preset.id}
            className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  {preset.title}
                </p>
                <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                  {preset.description}
                </p>
                <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  {preset.customer} · {preset.equipment}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => applyPreset(preset)}
                  disabled={isSaving}
                  className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:opacity-60"
                >
                  Use preset
                </button>
                <button
                  type="button"
                  onClick={() =>
                    createLinkedJob(
                      {
                        customer: preset.customer,
                        city: preset.city,
                        equipment: preset.equipment,
                        dueWindow: preset.dueWindow,
                      },
                      preset,
                    )
                  }
                  disabled={isSaving}
                  className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {isSaving ? "Creating..." : "Create now"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.customer}
          onChange={(event) => setForm((current) => ({ ...current, customer: event.target.value }))}
          placeholder="Customer or site name"
        />
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.city}
          onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
          placeholder="City"
        />
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
          value={form.equipment}
          onChange={(event) => setForm((current) => ({ ...current, equipment: event.target.value }))}
          placeholder="Equipment"
        />
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
          value={form.dueWindow}
          onChange={(event) => setForm((current) => ({ ...current, dueWindow: event.target.value }))}
          placeholder="Due window"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => createLinkedJob()}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {isSaving ? "Creating linked job..." : "Create linked job"}
        </button>
        <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
          {contactCount} target contact{contactCount === 1 ? "" : "s"} will be seeded
        </p>
      </div>

      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}
      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </article>
  );
}
