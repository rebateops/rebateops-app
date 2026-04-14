"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { PacketDraft } from "@/lib/rebate-engine";

type JobOperatorPanelProps = {
  jobId: string;
  initialDraft: PacketDraft;
};

export function JobOperatorPanel({
  jobId,
  initialDraft,
}: JobOperatorPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    contractorPhone: initialDraft.contractorPhone,
    serialNumber: initialDraft.serialNumber,
    installedCost: initialDraft.installedCost,
    itemizedInvoice: initialDraft.itemizedInvoice,
    installNotes: initialDraft.installNotes,
    utilityBill: initialDraft.utilityBill,
    proofOfPayment: initialDraft.proofOfPayment,
    customerSignature: initialDraft.customerSignature,
    accountMatchConfirmed: initialDraft.accountMatchConfirmed,
    tenantOccupied: initialDraft.tenantOccupied,
    landlordAuthorization: initialDraft.landlordAuthorization,
    correctionNotice: initialDraft.correctionNotice,
  });

  function updateText(
    field: "contractorPhone" | "serialNumber" | "installedCost",
    value: string,
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateBoolean(
    field:
      | "itemizedInvoice"
      | "installNotes"
      | "utilityBill"
      | "proofOfPayment"
      | "customerSignature"
      | "accountMatchConfirmed"
      | "tenantOccupied"
      | "landlordAuthorization"
      | "correctionNotice",
    value: boolean,
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function saveChanges() {
    setSaveError(null);
    setSaveMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            draft: form,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update job.");
        }

        setSaveMessage("Operator updates saved.");
        router.refresh();
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to update job.");
      }
    });
  }

  return (
    <article
      id="job-operator-panel"
      className="glass-panel rounded-[1.75rem] p-6"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Operator controls
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Use this panel for safe internal updates that change packet readiness
        and missing-item evaluation without touching raw API tools.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Contractor phone
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.contractorPhone}
            onChange={(event) => updateText("contractorPhone", event.target.value)}
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Serial number
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.serialNumber}
            onChange={(event) => updateText("serialNumber", event.target.value)}
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Installed cost
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.installedCost}
            onChange={(event) => updateText("installedCost", event.target.value)}
          />
        </label>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.itemizedInvoice}
            onChange={(event) => updateBoolean("itemizedInvoice", event.target.checked)}
          />
          Itemized invoice
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.installNotes}
            onChange={(event) => updateBoolean("installNotes", event.target.checked)}
          />
          Install notes
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.utilityBill}
            onChange={(event) => updateBoolean("utilityBill", event.target.checked)}
          />
          Utility bill
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.proofOfPayment}
            onChange={(event) => updateBoolean("proofOfPayment", event.target.checked)}
          />
          Proof of payment
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.customerSignature}
            onChange={(event) => updateBoolean("customerSignature", event.target.checked)}
          />
          Customer signature
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.accountMatchConfirmed}
            onChange={(event) =>
              updateBoolean("accountMatchConfirmed", event.target.checked)
            }
          />
          Account match confirmed
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.tenantOccupied}
            onChange={(event) => updateBoolean("tenantOccupied", event.target.checked)}
          />
          Tenant occupied
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.landlordAuthorization}
            onChange={(event) =>
              updateBoolean("landlordAuthorization", event.target.checked)
            }
          />
          Landlord authorization
        </label>
        <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
          <input
            type="checkbox"
            checked={form.correctionNotice}
            onChange={(event) => updateBoolean("correctionNotice", event.target.checked)}
          />
          Correction loop active
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveChanges}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving changes..." : "Save operator updates"}
        </button>
        {saveMessage ? (
          <p className="text-sm text-emerald-700">{saveMessage}</p>
        ) : null}
      </div>

      {saveError ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </p>
      ) : null}
    </article>
  );
}
