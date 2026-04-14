"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { MissingItem } from "@/lib/rebate-engine";
import type { CommunicationLogEntry, RecipientProfile } from "@/lib/rebate-records";
import type { MessageTemplate } from "@/lib/templates-data";

type JobUploadRequestPanelProps = {
  jobId: string;
  initialNextTouchAt: string;
  recipientProfiles: RecipientProfile[];
  missingItems: MissingItem[];
  recommendedTemplate: MessageTemplate;
  availableTemplates: MessageTemplate[];
};

function endpointForProfile(
  profile: RecipientProfile,
  channel: MessageTemplate["channel"],
) {
  if (channel === "email") {
    return profile.email ?? profile.phone ?? "";
  }

  return profile.phone ?? profile.email ?? "";
}

function getDefaultProfile(
  profiles: RecipientProfile[],
  channel: MessageTemplate["channel"],
) {
  return (
    profiles.find((profile) => endpointForProfile(profile, channel).trim().length > 0) ??
    profiles[0] ??
    null
  );
}

function toDateTimeLocalValue(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

function getRequestPrefill(missingItems: MissingItem[]) {
  const requested = missingItems.find((item) =>
    [
      "proof_of_payment",
      "utility_bill",
      "customer_signature",
      "landlord_authorization",
      "identity_mismatch",
      "serial_number",
      "install_notes",
    ].includes(item.code),
  );

  switch (requested?.code) {
    case "proof_of_payment":
      return {
        requestedItem: "Proof of payment (paid invoice, receipt, or financing confirmation)",
        label: "Payment proof request",
      };
    case "utility_bill":
      return {
        requestedItem: "Latest utility bill or account screenshot",
        label: "Utility bill request",
      };
    case "customer_signature":
      return {
        requestedItem: "Signed customer authorization or rebate form",
        label: "Signature request",
      };
    case "landlord_authorization":
      return {
        requestedItem: "Landlord authorization form or signed approval",
        label: "Landlord authorization request",
      };
    case "identity_mismatch":
      return {
        requestedItem: "Utility bill showing the account holder and install address",
        label: "Account-match follow-up",
      };
    case "serial_number":
      return {
        requestedItem: "Photo or note showing the equipment serial number",
        label: "Serial number request",
      };
    case "install_notes":
      return {
        requestedItem: "Install notes or field photos from the crew",
        label: "Install notes request",
      };
    default:
      return {
        requestedItem: "utility bill PDF or screenshot",
        label: "Homeowner upload request",
      };
  }
}

export function JobUploadRequestPanel({
  jobId,
  initialNextTouchAt,
  recipientProfiles,
  missingItems,
  recommendedTemplate,
  availableTemplates,
}: JobUploadRequestPanelProps) {
  const router = useRouter();
  const requestPrefill = getRequestPrefill(missingItems);
  const defaultProfile = getDefaultProfile(recipientProfiles, recommendedTemplate.channel);
  const [isSaving, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestInfo, setRequestInfo] = useState<{
    uploadUrl: string;
    subject: string;
  } | null>(null);
  const [form, setForm] = useState({
    templateId: recommendedTemplate.id,
    recipientProfileId: defaultProfile?.id ?? "",
    contact: defaultProfile?.name ?? "",
    recipientEndpoint: defaultProfile
      ? endpointForProfile(defaultProfile, recommendedTemplate.channel)
      : "",
    requestedItem: requestPrefill.requestedItem,
    label: requestPrefill.label,
    nextTouchAt: toDateTimeLocalValue(initialNextTouchAt),
    sendState: (
      (defaultProfile
        ? endpointForProfile(defaultProfile, recommendedTemplate.channel)
        : "")
        ? "ready"
        : "draft"
    ) as NonNullable<CommunicationLogEntry["sendState"]>,
  });

  function createRequest() {
    setError(null);
    setMessage(null);
    setRequestInfo(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}/request-upload`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            ...form,
            nextTouchAt: new Date(form.nextTouchAt).toISOString(),
          }),
        });

        const payload = (await response.json()) as {
          error?: string;
          uploadUrl?: string;
          communication?: { subject?: string };
        };

        if (!response.ok) {
          throw new Error(payload.error || "Failed to create upload request.");
        }

        setMessage("Upload request created and draft communication saved.");
        setRequestInfo({
          uploadUrl: payload.uploadUrl ?? "",
          subject: payload.communication?.subject ?? "",
        });
        router.refresh();
      } catch (createError) {
        setError(
          createError instanceof Error ? createError.message : "Failed to create upload request.",
        );
      }
    });
  }

  function applyRecipientProfile(profileId: string) {
    const template =
      availableTemplates.find((candidate) => candidate.id === form.templateId) ?? recommendedTemplate;
    const profile = recipientProfiles.find((candidate) => candidate.id === profileId);

    if (!profile) {
      setForm((current) => ({
        ...current,
        recipientProfileId: "",
      }));
      return;
    }

    setForm((current) => ({
      ...current,
      recipientProfileId: profile.id,
      contact: profile.name,
      recipientEndpoint: endpointForProfile(profile, template.channel),
      sendState:
        endpointForProfile(profile, template.channel) ? current.sendState : "draft",
    }));
  }

  return (
    <article
      id="job-upload-request-panel"
      className="glass-panel rounded-[1.75rem] p-6"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Missing-doc request
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Create a secure upload link and matching outbound draft in one action. This is the
        fastest way to turn a blocker into a trackable follow-up.
      </p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Template
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.templateId}
            onChange={(event) => {
              const template =
                availableTemplates.find((candidate) => candidate.id === event.target.value) ??
                recommendedTemplate;
              const profile = recipientProfiles.find(
                (candidate) => candidate.id === form.recipientProfileId,
              );

              setForm((current) => ({
                ...current,
                templateId: event.target.value,
                recipientEndpoint: profile
                  ? endpointForProfile(profile, template.channel)
                  : current.recipientEndpoint,
                sendState:
                  (profile ? endpointForProfile(profile, template.channel) : current.recipientEndpoint)
                    ? current.sendState
                    : "draft",
              }));
            }}
          >
            {availableTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.scenario} · {template.audience.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Saved recipient
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.recipientProfileId}
            onChange={(event) => applyRecipientProfile(event.target.value)}
          >
            <option value="">Custom recipient</option>
            {recipientProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name} · {profile.role}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Contact
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.contact}
            onChange={(event) =>
              setForm((current) => ({ ...current, contact: event.target.value }))
            }
            placeholder="Homeowner or office admin"
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Destination
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.recipientEndpoint}
            onChange={(event) =>
              setForm((current) => ({ ...current, recipientEndpoint: event.target.value }))
            }
            placeholder={recommendedTemplate.channel === "email" ? "name@example.com" : "(847) 555-0110"}
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Requested item
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.requestedItem}
            onChange={(event) =>
              setForm((current) => ({ ...current, requestedItem: event.target.value }))
            }
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Link label
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.label}
            onChange={(event) =>
              setForm((current) => ({ ...current, label: event.target.value }))
            }
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Send state
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.sendState}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                sendState: event.target.value as NonNullable<CommunicationLogEntry["sendState"]>,
              }))
            }
          >
            <option value="draft">Draft</option>
            <option value="ready">Ready</option>
            <option value="manual">Manual</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Next touch
          <input
            type="datetime-local"
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.nextTouchAt}
            onChange={(event) =>
              setForm((current) => ({ ...current, nextTouchAt: event.target.value }))
            }
          />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={createRequest}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Creating request..." : "Create upload request"}
        </button>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      </div>

      {requestInfo ? (
        <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4 text-sm">
          <p className="font-semibold text-[color:var(--foreground)]">{requestInfo.subject}</p>
          <p className="mt-2 break-all text-[color:var(--muted)]">{requestInfo.uploadUrl}</p>
        </div>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </article>
  );
}
