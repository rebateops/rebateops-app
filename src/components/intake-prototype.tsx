"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  evaluatePacketDraft,
  type PacketDraft,
} from "@/lib/rebate-engine";

type FormState = PacketDraft;

const initialState: FormState = {
  accountHolder: "",
  installAddress: "",
  utilityTerritory: "ComEd + Nicor",
  installDate: "",
  contractorName: "",
  contractorPhone: "",
  equipmentType: "Cold-climate heat pump",
  manufacturer: "",
  modelNumber: "",
  serialNumber: "",
  installedCost: "",
  itemizedInvoice: false,
  installNotes: false,
  utilityBill: false,
  proofOfPayment: false,
  customerSignature: false,
  accountMatchConfirmed: false,
  tenantOccupied: false,
  landlordAuthorization: false,
  correctionNotice: false,
};

export function IntakePrototype() {
  const [form, setForm] = useState<FormState>(initialState);
  const [isSaving, startTransition] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedJobId, setSavedJobId] = useState<string | null>(null);
  const evaluation = useMemo(() => evaluatePacketDraft(form), [form]);

  function updateText(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateBoolean(field: keyof FormState, value: boolean) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function saveJob() {
    setSaveError(null);
    setSavedJobId(null);

    startTransition(async () => {
      try {
        const response = await fetch("/api/jobs", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            contractor: form.contractorName || "Unassigned contractor",
            customer: form.accountHolder || "Unnamed customer",
            city: form.installAddress.split(",")[1]?.trim() || "Unknown city",
            dueWindow: form.installDate
              ? "Submit within 90 days of install"
              : "Submission window pending install date",
            equipment: [form.manufacturer, form.modelNumber, form.equipmentType]
              .filter(Boolean)
              .join(" · "),
            draft: form,
            notes: ["Created from the internal intake prototype."],
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save job.");
        }

        const payload = (await response.json()) as { job: { id: string } };
        setSavedJobId(payload.job.id);
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Failed to save job.");
      }
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <div className="glass-panel rounded-[1.75rem] p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
          Job intake
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Account holder
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.accountHolder}
              onChange={(event) => updateText("accountHolder", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Install address
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.installAddress}
              onChange={(event) => updateText("installAddress", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Utility territory
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.utilityTerritory}
              onChange={(event) => updateText("utilityTerritory", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Install date
            <input
              type="date"
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.installDate}
              onChange={(event) => updateText("installDate", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Contractor name
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.contractorName}
              onChange={(event) => updateText("contractorName", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Contractor phone
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.contractorPhone}
              onChange={(event) => updateText("contractorPhone", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Equipment type
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.equipmentType}
              onChange={(event) => updateText("equipmentType", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Manufacturer
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.manufacturer}
              onChange={(event) => updateText("manufacturer", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium text-[color:var(--foreground)]">
            Model number
            <input
              className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
              value={form.modelNumber}
              onChange={(event) => updateText("modelNumber", event.target.value)}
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

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
            <input
              type="checkbox"
              checked={form.itemizedInvoice}
              onChange={(event) => updateBoolean("itemizedInvoice", event.target.checked)}
            />
            Itemized invoice attached
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
            <input
              type="checkbox"
              checked={form.installNotes}
              onChange={(event) => updateBoolean("installNotes", event.target.checked)}
            />
            Install notes attached
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
            <input
              type="checkbox"
              checked={form.utilityBill}
              onChange={(event) => updateBoolean("utilityBill", event.target.checked)}
            />
            Utility bill attached
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
            <input
              type="checkbox"
              checked={form.proofOfPayment}
              onChange={(event) => updateBoolean("proofOfPayment", event.target.checked)}
            />
            Proof of payment attached
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
            <input
              type="checkbox"
              checked={form.customerSignature}
              onChange={(event) => updateBoolean("customerSignature", event.target.checked)}
            />
            Customer signature collected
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
            Tenant-occupied job
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)]">
            <input
              type="checkbox"
              checked={form.landlordAuthorization}
              onChange={(event) =>
                updateBoolean("landlordAuthorization", event.target.checked)
              }
            />
            Landlord authorization attached
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/[0.55] px-4 py-3 text-sm font-medium text-[color:var(--foreground)] md:col-span-2">
            <input
              type="checkbox"
              checked={form.correctionNotice}
              onChange={(event) => updateBoolean("correctionNotice", event.target.checked)}
            />
            Job is already in a correction loop
          </label>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={saveJob}
            disabled={isSaving}
            className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "Saving job..." : "Save to live jobs"}
          </button>
          {savedJobId ? (
            <Link
              href={`/ops/jobs/${savedJobId}`}
              className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
            >
              Open saved job
            </Link>
          ) : null}
        </div>

        {saveError ? (
          <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {saveError}
          </p>
        ) : null}

        {savedJobId ? (
          <p className="mt-4 rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Job saved successfully. Continue in the live jobs workspace to review the persisted packet record.
          </p>
        ) : null}
      </div>

      <div className="space-y-6">
        <div className="glass-panel rounded-[1.75rem] p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
                Packet readiness
              </p>
              <h3 className="font-display mt-2 text-3xl leading-tight">
                {evaluation.status === "ready_for_packet"
                  ? "Ready for packet assembly"
                  : "Blocked on missing items"}
              </h3>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] ${
                evaluation.status === "ready_for_packet"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {evaluation.status.replaceAll("_", " ")}
            </span>
          </div>

          <div className="mt-5 grid gap-3 text-sm text-[color:var(--muted)] sm:grid-cols-2">
            <p>Utility territory: {form.utilityTerritory || "Not set"}</p>
            <p>Equipment: {form.equipmentType || "Not set"}</p>
            <p>Manufacturer: {form.manufacturer || "Not set"}</p>
            <p>Install date: {form.installDate || "Not set"}</p>
            <p>Readiness score: {evaluation.readinessScore}%</p>
            <p>Docs on hand: {evaluation.docsOnHand.length}</p>
          </div>
        </div>

        <div className="glass-panel rounded-[1.75rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
            Current blocker
          </p>
          <p className="mt-4 text-sm leading-7 text-[color:var(--foreground)]">
            {evaluation.blocker}
          </p>
        </div>

        <div className="glass-panel rounded-[1.75rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
            Missing-item output
          </p>
          <div className="mt-5 space-y-3">
            {evaluation.missingItems.length === 0 ? (
              <p className="rounded-[1rem] border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-7 text-emerald-800">
                No missing items detected. This job has the minimum public-rule data to move into packet assembly review.
              </p>
            ) : (
              evaluation.missingItems.map((item) => (
                <div
                  key={item.code}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-medium text-[color:var(--foreground)]">
                      {item.label}
                    </p>
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      {item.owner} · {item.severity}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {item.note}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-panel rounded-[1.75rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
            Detected docs on hand
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {evaluation.docsOnHand.length === 0 ? (
              <p className="text-sm text-[color:var(--muted)]">
                No supporting documents detected yet.
              </p>
            ) : (
              evaluation.docsOnHand.map((doc) => (
                <span
                  key={doc}
                  className="rounded-full border border-black/[0.08] bg-white/[0.6] px-3 py-1 text-xs font-medium text-[color:var(--foreground)]"
                >
                  {doc}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
