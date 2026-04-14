"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { MissingItem, PacketDraft } from "@/lib/rebate-engine";

type JobBlockerResolutionPanelProps = {
  jobId: string;
  initialDraft: PacketDraft;
  missingItems: MissingItem[];
};

type BooleanDraftField =
  | "itemizedInvoice"
  | "installNotes"
  | "utilityBill"
  | "proofOfPayment"
  | "customerSignature"
  | "accountMatchConfirmed"
  | "landlordAuthorization";

type TextDraftField =
  | "accountHolder"
  | "installAddress"
  | "installDate"
  | "contractorName"
  | "contractorPhone"
  | "manufacturer"
  | "modelNumber"
  | "serialNumber"
  | "installedCost";

type ResolutionAction =
  | {
      kind: "boolean";
      field: BooleanDraftField;
      actionLabel: string;
      jumpHref?: string;
      jumpLabel?: string;
    }
  | {
      kind: "text";
      field: TextDraftField;
      actionLabel: string;
      placeholder: string;
      jumpHref?: string;
      jumpLabel?: string;
    }
  | {
      kind: "link";
      jumpHref: string;
      jumpLabel: string;
    };

const resolutionActions: Record<string, ResolutionAction> = {
  accountHolder: {
    kind: "text",
    field: "accountHolder",
    actionLabel: "Save account holder",
    placeholder: "Utility account holder name",
    jumpHref: "#job-upload-request-panel",
    jumpLabel: "Request homeowner confirmation",
  },
  installAddress: {
    kind: "text",
    field: "installAddress",
    actionLabel: "Save install address",
    placeholder: "Install address on the utility record",
    jumpHref: "#job-upload-request-panel",
    jumpLabel: "Request address proof",
  },
  installDate: {
    kind: "text",
    field: "installDate",
    actionLabel: "Save install date",
    placeholder: "YYYY-MM-DD",
    jumpHref: "#job-operator-panel",
    jumpLabel: "Open operator controls",
  },
  contractorName: {
    kind: "text",
    field: "contractorName",
    actionLabel: "Save contractor name",
    placeholder: "Installing contractor",
    jumpHref: "#job-operator-panel",
    jumpLabel: "Open operator controls",
  },
  contractorPhone: {
    kind: "text",
    field: "contractorPhone",
    actionLabel: "Save contractor phone",
    placeholder: "(847) 555-0110",
    jumpHref: "#job-operator-panel",
    jumpLabel: "Open operator controls",
  },
  manufacturer: {
    kind: "text",
    field: "manufacturer",
    actionLabel: "Save manufacturer",
    placeholder: "Equipment make",
    jumpHref: "#job-asset-panel",
    jumpLabel: "Review uploaded equipment docs",
  },
  modelNumber: {
    kind: "text",
    field: "modelNumber",
    actionLabel: "Save model number",
    placeholder: "Model number",
    jumpHref: "#job-asset-panel",
    jumpLabel: "Review uploaded equipment docs",
  },
  serial_number: {
    kind: "text",
    field: "serialNumber",
    actionLabel: "Save serial number",
    placeholder: "Serial number",
    jumpHref: "#job-asset-panel",
    jumpLabel: "Review uploaded equipment docs",
  },
  installedCost: {
    kind: "text",
    field: "installedCost",
    actionLabel: "Save installed cost",
    placeholder: "$0.00",
    jumpHref: "#job-operator-panel",
    jumpLabel: "Open operator controls",
  },
  installed_cost_invalid: {
    kind: "text",
    field: "installedCost",
    actionLabel: "Correct installed cost",
    placeholder: "$0.00",
    jumpHref: "#job-operator-panel",
    jumpLabel: "Open operator controls",
  },
  invoice_itemization: {
    kind: "boolean",
    field: "itemizedInvoice",
    actionLabel: "Mark invoice itemized",
    jumpHref: "#job-asset-panel",
    jumpLabel: "Review invoice asset",
  },
  install_notes: {
    kind: "boolean",
    field: "installNotes",
    actionLabel: "Mark install notes received",
    jumpHref: "#job-asset-panel",
    jumpLabel: "Review install notes asset",
  },
  utility_bill: {
    kind: "boolean",
    field: "utilityBill",
    actionLabel: "Mark utility bill received",
    jumpHref: "#job-upload-request-panel",
    jumpLabel: "Send upload request",
  },
  proof_of_payment: {
    kind: "boolean",
    field: "proofOfPayment",
    actionLabel: "Mark payment proof received",
    jumpHref: "#job-upload-request-panel",
    jumpLabel: "Send upload request",
  },
  customer_signature: {
    kind: "boolean",
    field: "customerSignature",
    actionLabel: "Mark customer signature collected",
    jumpHref: "#job-upload-request-panel",
    jumpLabel: "Send signature request",
  },
  identity_mismatch: {
    kind: "boolean",
    field: "accountMatchConfirmed",
    actionLabel: "Confirm account match",
    jumpHref: "#job-asset-panel",
    jumpLabel: "Review utility bill first",
  },
  landlord_authorization: {
    kind: "boolean",
    field: "landlordAuthorization",
    actionLabel: "Mark landlord authorization received",
    jumpHref: "#job-upload-request-panel",
    jumpLabel: "Send upload request",
  },
};

function getActionForMissingItem(item: MissingItem): ResolutionAction {
  return (
    resolutionActions[item.code] ?? {
      kind: "link",
      jumpHref: "#job-communication-panel",
      jumpLabel: "Log next follow-up",
    }
  );
}

export function JobBlockerResolutionPanel({
  jobId,
  initialDraft,
  missingItems,
}: JobBlockerResolutionPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [draft, setDraft] = useState(initialDraft);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function savePatch(patch: Partial<PacketDraft>, successMessage: string) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            draft: patch,
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to resolve blocker.");
        }

        setDraft((current) => ({
          ...current,
          ...patch,
        }));
        setMessage(successMessage);
        router.refresh();
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "Failed to resolve blocker.");
      }
    });
  }

  function updateText(field: TextDraftField, value: string) {
    setDraft((current) => ({
      ...current,
      [field]: value,
    }));
  }

  const nextAction = missingItems[0];

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Guided resolution
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Resolve the top blocker inline when the answer is already known, or jump
        directly into the right request, communication, or asset-review surface
        when more evidence is still needed.
      </p>

      {nextAction ? (
        <div className="mt-5 rounded-[1.2rem] border border-[color:var(--accent)]/20 bg-[rgba(255,214,195,0.32)] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
            Next best move
          </p>
          <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
            {nextAction.label}
          </p>
          <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{nextAction.note}</p>
        </div>
      ) : (
        <div className="mt-5 rounded-[1.2rem] border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-semibold text-emerald-800">
            No guided blocker actions are left. This job is ready for packet work.
          </p>
        </div>
      )}

      <div className="mt-5 space-y-4">
        {missingItems.length === 0 ? null : missingItems.map((item) => {
          const action = getActionForMissingItem(item);

          return (
            <div
              key={item.code}
              className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[color:var(--foreground)]">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {item.owner} · {item.severity}
                  </p>
                </div>
              </div>

              <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {action.kind === "boolean" ? (
                  <button
                    type="button"
                    disabled={isSaving || draft[action.field]}
                    onClick={() =>
                      savePatch(
                        { [action.field]: true } as Partial<PacketDraft>,
                        `${item.label} resolved in the draft.`,
                      )
                    }
                    className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {draft[action.field] ? "Already marked" : action.actionLabel}
                  </button>
                ) : null}

                {action.kind === "text" ? (
                  <>
                    <input
                      className="min-w-[14rem] flex-1 rounded-full border border-black/[0.08] bg-white/[0.8] px-4 py-2 text-sm outline-none"
                      value={draft[action.field]}
                      onChange={(event) => updateText(action.field, event.target.value)}
                      placeholder={action.placeholder}
                    />
                    <button
                      type="button"
                      disabled={isSaving || !String(draft[action.field]).trim()}
                      onClick={() =>
                        savePatch(
                          { [action.field]: draft[action.field] } as Partial<PacketDraft>,
                          `${item.label} resolved in the draft.`,
                        )
                      }
                      className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {action.actionLabel}
                    </button>
                  </>
                ) : null}

                {"jumpHref" in action && action.jumpHref ? (
                  <a
                    href={action.jumpHref}
                    className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                  >
                    {action.jumpLabel}
                  </a>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {message ? (
        <p className="mt-4 text-sm text-emerald-700">{message}</p>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </article>
  );
}
