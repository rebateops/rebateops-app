"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CommunicationChannel, RecipientProfile } from "@/lib/rebate-records";

type JobRecipientPanelProps = {
  jobId: string;
  recipientProfiles: RecipientProfile[];
};

export function JobRecipientPanel({
  jobId,
  recipientProfiles,
}: JobRecipientPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    role: "",
    email: "",
    phone: "",
    preferredChannel: "email" as CommunicationChannel,
  });

  function saveRecipient() {
    if (!form.name.trim() || !form.role.trim()) {
      setSaveError("Name and role are required.");
      setSaveMessage(null);
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            recipientProfileAppend: {
              name: form.name.trim(),
              role: form.role.trim(),
              email: form.email.trim() || undefined,
              phone: form.phone.trim() || undefined,
              preferredChannel: form.preferredChannel,
            },
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save recipient.");
        }

        setForm({
          name: "",
          role: "",
          email: "",
          phone: "",
          preferredChannel: "email",
        });
        setSaveMessage("Recipient saved.");
        setSaveError(null);
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to save recipient.");
        setSaveMessage(null);
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Saved recipients
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Save the homeowner, office, or utility contacts once here, then reuse them in outbound drafts.
      </p>

      <div className="mt-5 space-y-3">
        {recipientProfiles.length === 0 ? (
          <p className="text-sm text-[color:var(--muted)]">No saved recipients yet.</p>
        ) : (
          recipientProfiles.map((profile) => (
            <div
              key={profile.id}
              className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
            >
              <p className="text-sm font-semibold text-[color:var(--foreground)]">
                {profile.name}
              </p>
              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                {profile.role} · prefers {profile.preferredChannel}
              </p>
              {profile.role.includes("·") ? (
                <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--accent)]">
                  Synced from target contact
                </p>
              ) : null}
              <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                {profile.email || "No email"}{profile.email && profile.phone ? " · " : ""}{profile.phone || "No phone"}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.name}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          placeholder="Name"
        />
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.role}
          onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
          placeholder="Role"
        />
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          placeholder="Email"
        />
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.phone}
          onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
          placeholder="Phone"
        />
        <label className="text-sm font-medium text-[color:var(--foreground)] md:col-span-2">
          Preferred channel
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.preferredChannel}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                preferredChannel: event.target.value as CommunicationChannel,
              }))
            }
          >
            <option value="email">Email</option>
            <option value="sms">SMS</option>
            <option value="call">Call</option>
          </select>
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveRecipient}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {isSaving ? "Saving recipient..." : "Save recipient"}
        </button>
        {saveMessage ? <p className="text-sm text-emerald-700">{saveMessage}</p> : null}
      </div>

      {saveError ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </p>
      ) : null}
    </article>
  );
}
