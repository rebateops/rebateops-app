"use client";

import { useState, useTransition } from "react";

export function LeadCaptureForm() {
  const [isSaving, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    contractorName: "",
    contactName: "",
    city: "",
    email: "",
    phone: "",
    utilityTerritory: "comEd_nicor",
    teamSize: "5_15",
    monthlyHeatPumpJobs: "6_15",
    biggestBlocker: "missing_docs",
    note: "",
  });

  function submitLead() {
    setError(null);
    setMessage(null);

    if (!form.contractorName.trim() || !form.city.trim()) {
      setError("Contractor name and city are required.");
      return;
    }

    if (!form.email.trim() && !form.phone.trim()) {
      setError("Leave either a work email or phone number so we have one follow-up path.");
      return;
    }

    if (form.email.trim()) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(form.email.trim())) {
        setError("Enter a valid work email or leave email blank and use phone instead.");
        return;
      }
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/leads", {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(form),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to submit lead.");
        }

        const payload = (await response.json()) as { duplicate?: boolean };
        setMessage(
          payload.duplicate
            ? "This matched an existing account, so the lead was attached to the current pilot follow-up trail."
            : "Lead captured and queued for manual pilot follow-up.",
        );
        setForm({
          contractorName: "",
          contactName: "",
          city: "",
          email: "",
          phone: "",
          utilityTerritory: "comEd_nicor",
          teamSize: "5_15",
          monthlyHeatPumpJobs: "6_15",
          biggestBlocker: "missing_docs",
          note: "",
        });
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Failed to submit lead.");
      }
    });
  }

  return (
    <div className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
        Pilot intake
      </p>
      <h3 className="font-display mt-3 text-3xl leading-tight">
        Capture interested contractors directly into the pipeline.
      </h3>
      <p className="mt-4 text-sm leading-7 text-[color:var(--muted)]">
        Best fit is a northern Illinois HVAC team with real rebate volume and an office workflow
        that already feels strained by missing invoices, utility bills, and follow-up churn.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[1.2rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
            1. Capture
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
            Your lead goes straight into the local pilot queue.
          </p>
        </div>
        <div className="rounded-[1.2rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
            2. Deduped
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
            Existing accounts are matched instead of creating CRM clutter.
          </p>
        </div>
        <div className="rounded-[1.2rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
            3. Reviewed
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
            The early pilot stays review-first. No autonomous filing promises.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-[1.1rem] border border-black/[0.08] bg-[rgba(255,214,195,0.38)] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
            What to send
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
            Contractor name, city, and one reliable follow-up path.
          </p>
        </div>
        <div className="rounded-[1.1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
            Time required
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
            About 2 minutes if you already know your utility territory and team size.
          </p>
        </div>
        <div className="rounded-[1.1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--teal)]">
            What happens next
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
            The lead is deduped into the pilot queue and reviewed before any follow-up or claims.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Contractor name <span className="text-[color:var(--accent)]">*</span>
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.contractorName}
            onChange={(event) =>
              setForm((current) => ({ ...current, contractorName: event.target.value }))
            }
            placeholder="North Shore HVAC"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Contact name
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.contactName}
            onChange={(event) =>
              setForm((current) => ({ ...current, contactName: event.target.value }))
            }
            placeholder="Alex Rivera"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          City <span className="text-[color:var(--accent)]">*</span>
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.city}
            onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
            placeholder="Evanston"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Work email
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            placeholder="alex@company.com"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Phone
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.phone}
            onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
            placeholder="(312) 555-0198"
          />
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Utility territory
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.utilityTerritory}
            onChange={(event) =>
              setForm((current) => ({ ...current, utilityTerritory: event.target.value }))
            }
          >
            <option value="comEd_nicor">ComEd + Nicor</option>
            <option value="comEd_only">ComEd only</option>
            <option value="nicor_only">Nicor only</option>
            <option value="unsure">Not sure yet</option>
          </select>
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Team size
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.teamSize}
            onChange={(event) => setForm((current) => ({ ...current, teamSize: event.target.value }))}
          >
            <option value="1_4">1-4 techs</option>
            <option value="5_15">5-15 techs</option>
            <option value="16_50">16-50 techs</option>
            <option value="50_plus">50+ techs</option>
          </select>
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Heat-pump jobs per month
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.monthlyHeatPumpJobs}
            onChange={(event) =>
              setForm((current) => ({ ...current, monthlyHeatPumpJobs: event.target.value }))
            }
          >
            <option value="1_5">1-5 heat-pump jobs / month</option>
            <option value="6_15">6-15 heat-pump jobs / month</option>
            <option value="16_plus">16+ heat-pump jobs / month</option>
            <option value="unsure">Not sure yet</option>
          </select>
        </label>
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Biggest blocker
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
            value={form.biggestBlocker}
            onChange={(event) =>
              setForm((current) => ({ ...current, biggestBlocker: event.target.value }))
            }
          >
            <option value="missing_docs">Missing docs and homeowner chase</option>
            <option value="invoice_quality">Invoices missing rebate-required fields</option>
            <option value="packet_prep">Packet assembly and checklist work</option>
            <option value="status_tracking">Status tracking and follow-up ownership</option>
            <option value="corrections">Corrections and kicked-back submissions</option>
          </select>
        </label>
      </div>

      <p className="mt-3 text-xs leading-6 text-[color:var(--muted)]">
        Leave either a work email or a phone number. We only need one reliable follow-up path for the pilot queue.
      </p>

      <label className="mt-3 block text-sm font-medium text-[color:var(--foreground)]">
        Extra context
        <textarea
          className="mt-2 min-h-28 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.8] px-4 py-3 text-sm outline-none"
          value={form.note}
          onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
          placeholder="Anything else about rebate pain, office workflow, or pilot timing"
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={submitLead}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Capture lead"}
        </button>
        <p className="text-sm text-[color:var(--muted)]">
          Two required fields, one follow-up path, no autonomous filing claims.
        </p>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      </div>

      <p className="mt-4 text-xs leading-6 text-[color:var(--muted)]">
        This intake feeds the local pilot workflow already running inside RebateOps. It does not
        trigger automated filing or external submissions.
      </p>

      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
