"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type {
  CommunicationChannel,
  CommunicationDirection,
  CommunicationLogEntry,
  RecipientProfile,
} from "@/lib/rebate-records";
import type { MessageTemplate } from "@/lib/templates-data";

type JobCommunicationPanelProps = {
  jobId: string;
  assignedTo: string;
  initialNextTouchAt: string;
  initialCommunications: CommunicationLogEntry[];
  recipientProfiles: RecipientProfile[];
  recommendedTemplate: MessageTemplate;
  availableTemplates: MessageTemplate[];
};

function endpointForProfile(
  profile: RecipientProfile,
  channel: CommunicationChannel,
) {
  if (channel === "email") {
    return profile.email ?? profile.phone ?? "";
  }

  return profile.phone ?? profile.email ?? "";
}

function getDefaultProfile(
  profiles: RecipientProfile[],
  channel: CommunicationChannel,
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

function fromDateTimeLocalValue(value: string) {
  return new Date(value).toISOString();
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function JobCommunicationPanel({
  jobId,
  assignedTo,
  initialNextTouchAt,
  initialCommunications,
  recipientProfiles,
  recommendedTemplate,
  availableTemplates,
}: JobCommunicationPanelProps) {
  const router = useRouter();
  const defaultProfile = getDefaultProfile(
    recipientProfiles,
    recommendedTemplate.channel as CommunicationChannel,
  );
  const [isSaving, startTransition] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    templateId: recommendedTemplate.id,
    recipientProfileId: defaultProfile?.id ?? "",
    channel: recommendedTemplate.channel as CommunicationChannel,
    direction: "outbound" as CommunicationDirection,
    contact: defaultProfile?.name ?? "",
    recipientEndpoint: defaultProfile
      ? endpointForProfile(
          defaultProfile,
          recommendedTemplate.channel as CommunicationChannel,
        )
      : "",
    outcome: "left_message" as CommunicationLogEntry["outcome"],
    sendState: "draft" as NonNullable<CommunicationLogEntry["sendState"]>,
    subject: recommendedTemplate.subject,
    body: recommendedTemplate.body,
    summary: recommendedTemplate.subject,
    nextTouchAt: toDateTimeLocalValue(initialNextTouchAt),
  });

  function selectedProfile(profileId: string) {
    return recipientProfiles.find((profile) => profile.id === profileId) ?? null;
  }

  function applyTemplate(templateId: string) {
    const template = availableTemplates.find((candidate) => candidate.id === templateId);

    if (!template) {
      return;
    }

    const currentProfile = selectedProfile(form.recipientProfileId);

    setForm((current) => ({
      ...current,
      templateId: template.id,
      channel: template.channel as CommunicationChannel,
      recipientEndpoint: currentProfile
        ? endpointForProfile(currentProfile, template.channel as CommunicationChannel)
        : current.recipientEndpoint,
      subject: template.subject,
      body: template.body,
      summary: template.subject,
    }));
  }

  function applyRecipientProfile(profileId: string) {
    const profile = selectedProfile(profileId);

    if (!profile) {
      setForm((current) => ({
        ...current,
        recipientProfileId: "",
      }));
      return;
    }

    const channel = profile.preferredChannel;
    setForm((current) => ({
      ...current,
      recipientProfileId: profile.id,
      channel,
      contact: profile.name,
      recipientEndpoint: endpointForProfile(profile, channel),
    }));
  }

  function saveCommunication() {
    if (
      !form.contact.trim() ||
      !form.summary.trim() ||
      !form.nextTouchAt ||
      !form.body.trim()
    ) {
      setSaveError("Contact, summary, body, and next touch are required.");
      setSaveMessage(null);
      return;
    }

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
            communicationAppend: {
              channel: form.channel,
              direction: form.direction,
              contact: form.contact.trim(),
              recipientEndpoint: form.recipientEndpoint.trim() || undefined,
              summary: form.summary.trim(),
              outcome: form.outcome,
              actor: assignedTo,
              templateId: form.templateId,
              subject: form.subject.trim(),
              body: form.body.trim(),
              sendState: form.sendState,
            },
            ownership: {
              nextTouchAt: fromDateTimeLocalValue(form.nextTouchAt),
            },
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to log communication.");
        }

        setForm((current) => ({
          ...current,
          contact: "",
          recipientEndpoint: "",
          summary: current.subject,
        }));
        setSaveMessage("Communication saved with send state and next touch updated.");
        router.refresh();
      } catch (error) {
        setSaveError(
          error instanceof Error ? error.message : "Failed to log communication.",
        );
      }
    });
  }

  return (
    <article
      id="job-communication-panel"
      className="glass-panel rounded-[1.75rem] p-6"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Communication log
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Draft reusable follow-ups, save them with a send state, and pair every
        touch with the next touch time so the queue can distinguish active work
        from drift.
      </p>

      <div className="mt-5 rounded-[1.2rem] border border-[color:var(--accent)]/20 bg-[rgba(255,214,195,0.32)] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
          Recommended message
        </p>
        <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
          {recommendedTemplate.scenario}
        </p>
        <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
          Audience: {recommendedTemplate.audience.replaceAll("_", " ")} · Channel:{" "}
          {recommendedTemplate.channel}
        </p>
      </div>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Template
        <select
          className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.templateId}
          onChange={(event) => applyTemplate(event.target.value)}
        >
          {availableTemplates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.scenario} · {template.audience.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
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

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Channel
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.channel}
            onChange={(event) =>
              setForm((current) => {
                const profile = current.recipientProfileId
                  ? selectedProfile(current.recipientProfileId)
                  : null;

                return {
                  ...current,
                  channel: event.target.value as CommunicationChannel,
                  recipientEndpoint: profile
                    ? endpointForProfile(profile, event.target.value as CommunicationChannel)
                    : current.recipientEndpoint,
                };
              })
            }
          >
            <option value="call">Call</option>
            <option value="sms">SMS</option>
            <option value="email">Email</option>
          </select>
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Direction
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.direction}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                direction: event.target.value as CommunicationDirection,
              }))
            }
          >
            <option value="outbound">Outbound</option>
            <option value="inbound">Inbound</option>
          </select>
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
          Contact
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.contact}
            onChange={(event) =>
              setForm((current) => ({ ...current, contact: event.target.value }))
            }
            placeholder="Homeowner, office admin, utility rep"
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Destination
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.recipientEndpoint}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                recipientEndpoint: event.target.value,
              }))
            }
            placeholder={form.channel === "email" ? "name@example.com" : "(847) 555-0110"}
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Outcome
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.outcome}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                outcome: event.target.value as CommunicationLogEntry["outcome"],
              }))
            }
          >
            <option value="left_message">Left message</option>
            <option value="reached">Reached</option>
            <option value="no_answer">No answer</option>
            <option value="replied">Replied</option>
            <option value="waiting">Waiting</option>
          </select>
        </label>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Subject
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.subject}
            onChange={(event) =>
              setForm((current) => ({ ...current, subject: event.target.value }))
            }
            placeholder="Subject line or SMS summary"
          />
        </label>

        <label className="text-sm font-medium text-[color:var(--foreground)]">
          Summary
          <input
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={form.summary}
            onChange={(event) =>
              setForm((current) => ({ ...current, summary: event.target.value }))
            }
            placeholder="Short queue-friendly description"
          />
        </label>
      </div>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Message body
        <textarea
          className="mt-2 min-h-32 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={form.body}
          onChange={(event) =>
            setForm((current) => ({ ...current, body: event.target.value }))
          }
          placeholder="Editable draft generated from the selected template."
        />
      </label>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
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

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveCommunication}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Saving communication..." : "Save communication"}
        </button>
        {saveMessage ? <p className="text-sm text-emerald-700">{saveMessage}</p> : null}
      </div>

      {saveError ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </p>
      ) : null}

      <div className="mt-8 space-y-3">
        {initialCommunications.length === 0 ? (
          <p className="text-sm text-[color:var(--muted)]">No communication logged yet.</p>
        ) : (
          [...initialCommunications].reverse().map((entry) => (
            <div
              key={entry.id}
              className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium text-[color:var(--foreground)]">
                  {entry.direction} {entry.channel} · {entry.contact}
                </p>
                <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  {(entry.sendState ?? entry.outcome).replaceAll("_", " ")}
                </span>
              </div>
              {entry.subject ? (
                <p className="mt-2 text-sm font-semibold text-[color:var(--foreground)]">
                  {entry.subject}
                </p>
              ) : null}
              <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">{entry.summary}</p>
              {entry.recipientEndpoint ? (
                <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Destination: {entry.recipientEndpoint}
                </p>
              ) : null}
              {entry.body ? (
                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[color:var(--muted)]">
                  {entry.body}
                </p>
              ) : null}
              <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                {entry.actor} · {formatDateTime(entry.at)}
              </p>
            </div>
          ))
        )}
      </div>
    </article>
  );
}
