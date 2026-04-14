"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { ProgramProfile } from "@/lib/program-profiles";
import type { TargetRecord, TargetStage } from "@/lib/target-store";
import type { MessageTemplate } from "@/lib/templates-data";
import {
  getEditableInternalOwner,
  getPreferredTargetSenderName,
} from "@/lib/target-ownership";

type TargetOperatorPanelProps = {
  target: TargetRecord;
  availableJobIds: { id: string; label: string }[];
  availableTemplates: MessageTemplate[];
  availableProgramProfiles: ProgramProfile[];
};

const stageOptions: TargetStage[] = [
  "research",
  "queued",
  "contacted",
  "interested",
  "pilot",
  "lost",
];

export function TargetOperatorPanel({
  target,
  availableJobIds,
  availableTemplates,
  availableProgramProfiles,
}: TargetOperatorPanelProps) {
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<TargetStage>(target.stage);
  const [roiSummary, setRoiSummary] = useState(target.roiSummary);
  const [contact, setContact] = useState({
    name: "",
    role: "",
    email: "",
    phone: "",
    preferredChannel: "email" as TargetRecord["contacts"][number]["preferredChannel"],
  });
  const [note, setNote] = useState("");
  const [exampleJobIds, setExampleJobIds] = useState<string[]>(target.exampleJobIds);
  const [internalOwner, setInternalOwner] = useState(getEditableInternalOwner(target.internalOwner));
  const [pilotNotes, setPilotNotes] = useState(target.pilotNotes ?? "");
  const [packetHandlingUpdatedBy, setPacketHandlingUpdatedBy] = useState(
    target.packetHandlingConsent?.lastUpdatedBy ?? "",
  );
  const [packetHandlingNotes, setPacketHandlingNotes] = useState(
    target.packetHandlingConsent?.notes ?? "",
  );
  const [redactedPacketExamplesApproved, setRedactedPacketExamplesApproved] = useState(
    target.packetHandlingConsent?.redactedPacketExamplesApproved ?? false,
  );
  const [authorizedSenderConfirmed, setAuthorizedSenderConfirmed] = useState(
    target.packetHandlingConsent?.authorizedSenderConfirmed ?? false,
  );
  const [dpaSigned, setDpaSigned] = useState(target.packetHandlingConsent?.dpaSigned ?? false);
  const [unredactedFilesApproved, setUnredactedFilesApproved] = useState(
    target.packetHandlingConsent?.unredactedFilesApproved ?? false,
  );
  const [goLiveTargetAt, setGoLiveTargetAt] = useState(target.goLiveTargetAt ?? "");
  const [programProfileId, setProgramProfileId] = useState(target.programProfileId ?? "");
  const [defaultUtilityTerritory, setDefaultUtilityTerritory] = useState(
    target.defaultUtilityTerritory ?? "",
  );
  const [defaultPacketTarget, setDefaultPacketTarget] = useState(target.defaultPacketTarget ?? "");
  const [defaultOutboundSenderName, setDefaultOutboundSenderName] = useState(
    getPreferredTargetSenderName(target.defaultOutboundSenderName, target.internalOwner),
  );
  const [defaultContactRoles, setDefaultContactRoles] = useState(
    (target.defaultContactRoles ?? []).join(", "),
  );
  const [outreachTemplateIds, setOutreachTemplateIds] = useState<string[]>(
    target.outreachSequence.templateIds,
  );
  const [outreachStatus, setOutreachStatus] = useState(target.outreachSequence.status);

  function save(patch: Record<string, unknown>) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/targets/${target.id}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(
            Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)),
          ),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to update target.");
        }

        setMessage("Target updated.");
        router.refresh();
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "Failed to update target.");
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Pipeline controls
      </p>

      <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
        Stage
        <select
          className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={stage}
          onChange={(event) => setStage(event.target.value as TargetStage)}
        >
          {stageOptions.map((option) => (
            <option key={option} value={option}>
              {option.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={() =>
          save({
            stage,
            internalOwner: internalOwner.trim() || undefined,
            goLiveTargetAt: goLiveTargetAt || undefined,
          })
        }
        disabled={isSaving}
        className="mt-3 rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
      >
        Save stage / convert to pilot
      </button>
      <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
        Pilot conversion requires a go-live target date. The inline convert action can capture it
        for you if it is still missing.
      </p>

      <div className="mt-6 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          Account defaults
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={internalOwner}
            onChange={(event) => setInternalOwner(event.target.value)}
            placeholder="Internal owner"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            type="datetime-local"
            value={goLiveTargetAt ? goLiveTargetAt.slice(0, 16) : ""}
            onChange={(event) =>
              setGoLiveTargetAt(
                event.target.value ? new Date(event.target.value).toISOString() : "",
              )
            }
          />
          <select
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={programProfileId}
            onChange={(event) => {
              const nextId = event.target.value;
              const profile = availableProgramProfiles.find((candidate) => candidate.id === nextId);

              setProgramProfileId(nextId);
              if (profile) {
                setDefaultUtilityTerritory(profile.utilityTerritory);
                setDefaultPacketTarget(profile.packetTarget);
                setDefaultOutboundSenderName(
                  getPreferredTargetSenderName(profile.defaultOutboundSenderName, internalOwner),
                );
              }
            }}
          >
            {availableProgramProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={defaultUtilityTerritory}
            onChange={(event) => setDefaultUtilityTerritory(event.target.value)}
            placeholder="Default utility territory"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={defaultOutboundSenderName}
            onChange={(event) => setDefaultOutboundSenderName(event.target.value)}
            placeholder="Default outbound sender"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={defaultPacketTarget}
            onChange={(event) => setDefaultPacketTarget(event.target.value)}
            placeholder="Default packet target"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={defaultContactRoles}
            onChange={(event) => setDefaultContactRoles(event.target.value)}
            placeholder="Default contact roles (comma separated)"
          />
          <textarea
            className="min-h-24 rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={pilotNotes}
            onChange={(event) => setPilotNotes(event.target.value)}
            placeholder="Pilot notes, setup details, or operator instructions"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            save({
              internalOwner: internalOwner.trim() || undefined,
              pilotNotes,
              goLiveTargetAt: goLiveTargetAt || undefined,
              programProfileId,
              defaultUtilityTerritory,
              defaultPacketTarget,
              defaultOutboundSenderName: defaultOutboundSenderName.trim() || undefined,
              defaultContactRoles: defaultContactRoles
                .split(",")
                .map((role) => role.trim())
                .filter(Boolean),
            })
          }
          disabled={isSaving}
          className="mt-3 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          Save account defaults
        </button>
      </div>

      <div className="mt-6 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          Packet handling permissions
        </p>
        <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
          Use this to tell the approval-gated autopilot what this target is actually allowed to send
          and what RebateOps is allowed to process.
        </p>
        <div className="mt-4 space-y-3">
          <label className="flex items-center justify-between gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 text-sm">
            <span className="font-medium text-[color:var(--foreground)]">
              Redacted packet examples are approved for review
            </span>
            <input
              type="checkbox"
              checked={redactedPacketExamplesApproved}
              onChange={(event) => setRedactedPacketExamplesApproved(event.target.checked)}
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 text-sm">
            <span className="font-medium text-[color:var(--foreground)]">
              Sender authorization has been confirmed
            </span>
            <input
              type="checkbox"
              checked={authorizedSenderConfirmed}
              onChange={(event) => setAuthorizedSenderConfirmed(event.target.checked)}
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 text-sm">
            <span className="font-medium text-[color:var(--foreground)]">
              Signed DPA is on file
            </span>
            <input
              type="checkbox"
              checked={dpaSigned}
              onChange={(event) => setDpaSigned(event.target.checked)}
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 text-sm">
            <span className="font-medium text-[color:var(--foreground)]">
              Unredacted files are explicitly approved for processing
            </span>
            <input
              type="checkbox"
              checked={unredactedFilesApproved}
              onChange={(event) => setUnredactedFilesApproved(event.target.checked)}
            />
          </label>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={packetHandlingUpdatedBy}
            onChange={(event) => setPacketHandlingUpdatedBy(event.target.value)}
            placeholder="Confirmed by"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={target.packetHandlingConsent?.lastUpdatedAt ? new Date(target.packetHandlingConsent.lastUpdatedAt).toLocaleString() : "Not recorded yet"}
            disabled
          />
          <textarea
            className="min-h-24 rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={packetHandlingNotes}
            onChange={(event) => setPacketHandlingNotes(event.target.value)}
            placeholder="Notes on redaction expectations, sender authority, DPA status, or file-handling boundaries"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            save({
              packetHandlingConsent: {
                redactedPacketExamplesApproved,
                authorizedSenderConfirmed,
                dpaSigned,
                unredactedFilesApproved,
                notes: packetHandlingNotes,
                lastUpdatedAt: new Date().toISOString(),
                lastUpdatedBy: packetHandlingUpdatedBy.trim() || undefined,
              },
            })
          }
          disabled={isSaving}
          className="mt-3 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          Save packet handling permissions
        </button>
      </div>

      <label className="mt-5 block text-sm font-medium text-[color:var(--foreground)]">
        ROI summary
        <textarea
          className="mt-2 min-h-24 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={roiSummary}
          onChange={(event) => setRoiSummary(event.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={() => save({ roiSummary, exampleJobIds })}
        disabled={isSaving}
        className="mt-3 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
      >
        Save ROI and linked jobs
      </button>

      <label className="mt-5 block text-sm font-medium text-[color:var(--foreground)]">
        Linked jobs
        <select
          multiple
          className="mt-2 min-h-28 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={exampleJobIds}
          onChange={(event) =>
            setExampleJobIds(Array.from(event.target.selectedOptions).map((option) => option.value))
          }
        >
          {availableJobIds.map((job) => (
            <option key={job.id} value={job.id}>
              {job.label}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
        Saving this selection now links the chosen jobs back to this account across the live ops
        workspace.
      </p>

      <div className="mt-6 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        {target.contacts.length > 0 ? (
          <div className="mb-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
              Saved contacts
            </p>
            {target.contacts.map((savedContact) => (
              <div
                key={savedContact.id}
                className="rounded-[1rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3"
              >
                <p className="text-sm font-semibold text-[color:var(--foreground)]">
                  {savedContact.name}
                </p>
                <p className="mt-1 text-sm leading-7 text-[color:var(--muted)]">
                  {savedContact.role}
                  {savedContact.email ? ` · ${savedContact.email}` : ""}
                  {savedContact.phone ? ` · ${savedContact.phone}` : ""}
                </p>
                {savedContact.contactQuality ? (
                  <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    Route {savedContact.contactQuality.quality} · score {savedContact.contactQuality.score}
                  </p>
                ) : null}
                {savedContact.contactQuality?.reasonCodes.length ? (
                  <p className="mt-2 text-xs leading-6 text-[color:var(--muted)]">
                    {savedContact.contactQuality.reasonCodes.join(" · ")}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          Add contact
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={contact.name}
            onChange={(event) => setContact((current) => ({ ...current, name: event.target.value }))}
            placeholder="Name"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={contact.role}
            onChange={(event) => setContact((current) => ({ ...current, role: event.target.value }))}
            placeholder="Role"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={contact.email}
            onChange={(event) => setContact((current) => ({ ...current, email: event.target.value }))}
            placeholder="Email"
          />
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={contact.phone}
            onChange={(event) => setContact((current) => ({ ...current, phone: event.target.value }))}
            placeholder="Phone"
          />
          <select
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={contact.preferredChannel}
            onChange={(event) =>
              setContact((current) => ({
                ...current,
                preferredChannel: event.target.value as TargetRecord["contacts"][number]["preferredChannel"],
              }))
            }
          >
            <option value="email">Preferred channel: Email</option>
            <option value="sms">Preferred channel: SMS</option>
            <option value="call">Preferred channel: Call</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() =>
            save({
              contactAppend: {
                name: contact.name,
                role: contact.role,
                email: contact.email || undefined,
                phone: contact.phone || undefined,
                preferredChannel: contact.preferredChannel,
              },
            })
          }
          disabled={isSaving}
          className="mt-3 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          Add contact
        </button>
      </div>

      <label className="mt-5 block text-sm font-medium text-[color:var(--foreground)]">
        Activity note
        <textarea
          className="mt-2 min-h-24 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Discovery notes, objections, pilot learnings"
        />
      </label>
      <button
        type="button"
        onClick={() => save({ noteAppend: note })}
        disabled={isSaving}
        className="mt-3 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
      >
        Save note
      </button>

      <div className="mt-6 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          Outreach sequence
        </p>
        <label className="mt-3 block text-sm font-medium text-[color:var(--foreground)]">
          Sequence status
          <select
            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={outreachStatus}
            onChange={(event) =>
              setOutreachStatus(event.target.value as TargetRecord["outreachSequence"]["status"])
            }
          >
            <option value="draft">Draft</option>
            <option value="ready">Ready</option>
          </select>
        </label>

        <label className="mt-4 block text-sm font-medium text-[color:var(--foreground)]">
          Sequence templates
          <select
            multiple
            className="mt-2 min-h-28 w-full rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
            value={outreachTemplateIds}
            onChange={(event) =>
              setOutreachTemplateIds(
                Array.from(event.target.selectedOptions).map((option) => option.value),
              )
            }
          >
            {availableTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.scenario} · {template.audience.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() =>
            save({
              outreachSequence: {
                templateIds: outreachTemplateIds,
                status: outreachStatus,
              },
            })
          }
          disabled={isSaving}
          className="mt-3 rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          Save sequence
        </button>
      </div>

      <div className="mt-6 rounded-[1.2rem] border border-black/[0.08] bg-white/[0.52] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--muted)]">
          Pilot onboarding
        </p>
        <div className="mt-3 space-y-3">
          {target.onboardingChecklist.map((item) => (
            <label
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-[1rem] border border-black/[0.08] bg-white/[0.7] px-4 py-3 text-sm"
            >
              <span className="font-medium text-[color:var(--foreground)]">{item.label}</span>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  save({
                    onboardingToggle: {
                      itemId: item.id,
                      done: !item.done,
                    },
                  })
                }
              />
            </label>
          ))}
        </div>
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
