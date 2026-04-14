"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { OutboundSettings } from "@/lib/outbound-store";

type OutboundSettingsPanelProps = {
  initialSettings: OutboundSettings;
};

export function OutboundSettingsPanel({
  initialSettings,
}: OutboundSettingsPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState({
    senderName: initialSettings.senderName,
    senderEmail: initialSettings.senderEmail,
    replyTo: initialSettings.replyTo,
    sendingDomain: initialSettings.sendingDomain,
    smsSignature: initialSettings.smsSignature,
    footerNote: initialSettings.footerNote,
    manualSendInstructions: initialSettings.manualSendInstructions,
  });

  function saveSettings() {
    setSaveError(null);
    setSaveMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/outbound-settings", {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(form),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save outbound settings.");
        }

        setSaveMessage("Outbound settings saved.");
        router.refresh();
      } catch (error) {
        setSaveError(
          error instanceof Error ? error.message : "Failed to save outbound settings.",
        );
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Outbound settings
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-[color:var(--muted)]">
        Keep the live sender identity, reply path, and manual-send wording consistent.
        These settings shape the copy kits the operator board generates and should match the branded inbox already connected.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Sender name
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.senderName}
            onChange={(event) =>
              setForm((current) => ({ ...current, senderName: event.target.value }))
            }
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Sender email
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.senderEmail}
            onChange={(event) =>
              setForm((current) => ({ ...current, senderEmail: event.target.value }))
            }
            placeholder="ops@yourdomain.com"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Reply-to
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.replyTo}
            onChange={(event) =>
              setForm((current) => ({ ...current, replyTo: event.target.value }))
            }
            placeholder="office@yourdomain.com"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Sending domain
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.sendingDomain}
            onChange={(event) =>
              setForm((current) => ({ ...current, sendingDomain: event.target.value }))
            }
            placeholder="send.rebateops.co"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)] md:col-span-2">
          SMS signature
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.smsSignature}
            onChange={(event) =>
              setForm((current) => ({ ...current, smsSignature: event.target.value }))
            }
          />
        </label>
      </div>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Footer note
        <textarea
          className="mt-2 min-h-24 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.footerNote}
          onChange={(event) =>
            setForm((current) => ({ ...current, footerNote: event.target.value }))
          }
        />
      </label>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Manual send instructions
        <textarea
          className="mt-2 min-h-24 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.manualSendInstructions}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              manualSendInstructions: event.target.value,
            }))
          }
        />
      </label>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveSettings}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {isSaving ? "Saving settings..." : "Save outbound settings"}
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
