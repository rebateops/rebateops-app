"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { OutboundQueueActions } from "@/components/outbound-queue-actions";
import {
  getPacketExampleStepLabel,
  packetExampleChecklistItems,
  type PacketExampleSequenceStep,
} from "@/lib/packet-example-playbook";
import type { CommunicationChannel, CommunicationSendState } from "@/lib/rebate-records";
import type { OutboundQueueItem } from "@/lib/outbound-store";
import { getBestTargetContact } from "@/lib/target-contact-routing";
import { getPreferredTargetSenderName } from "@/lib/target-ownership";
import { buildInitialTargetOutreach } from "@/lib/target-outreach";
import type { TargetCommunication, TargetContact } from "@/lib/target-store";

type TargetCommunicationPanelProps = {
  targetId: string;
  targetName: string;
  defaultSenderName: string;
  contacts: TargetContact[];
  communications: TargetCommunication[];
  outboundRows: OutboundQueueItem[];
  utilityTerritory?: string;
  teamSize?: string;
  monthlyHeatPumpJobs?: string;
  biggestBlocker?: string;
  whyFit?: string;
  canSendEmailWithGmail?: boolean;
};

function endpointFor(contact: TargetContact | undefined, channel: CommunicationChannel) {
  if (!contact) {
    return "";
  }

  if (channel === "email") {
    return contact.email ?? "";
  }

  if (channel === "sms" || channel === "call") {
    return contact.phone ?? "";
  }

  return "";
}

export function TargetCommunicationPanel({
  targetId,
  targetName,
  defaultSenderName,
  contacts,
  communications,
  outboundRows,
  utilityTerritory,
  teamSize,
  monthlyHeatPumpJobs,
  biggestBlocker,
  whyFit,
  canSendEmailWithGmail = false,
}: TargetCommunicationPanelProps) {
  const bestContact = getBestTargetContact({ contacts });
  const resolvedSenderName = getPreferredTargetSenderName(defaultSenderName);
  const router = useRouter();
  const [isSaving, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedContactId, setSelectedContactId] = useState(bestContact?.id ?? contacts[0]?.id ?? "");
  const [channel, setChannel] = useState<CommunicationChannel>(
    bestContact?.preferredChannel ?? contacts[0]?.preferredChannel ?? "email",
  );
  const [sequenceStep, setSequenceStep] = useState<PacketExampleSequenceStep>("request_examples");
  const [sendState, setSendState] = useState<CommunicationSendState>("draft");
  const initialDraft = buildInitialTargetOutreach({
    targetName,
    contactName: bestContact?.name ?? contacts[0]?.name,
    utilityTerritory,
    teamSize,
    monthlyHeatPumpJobs,
    biggestBlocker,
    senderName: resolvedSenderName,
    whyFit,
    step: "request_examples",
    channel: bestContact?.preferredChannel ?? contacts[0]?.preferredChannel ?? "email",
  });
  const [summary, setSummary] = useState(() =>
    initialDraft.summary,
  );
  const [subject, setSubject] = useState(() =>
    initialDraft.subject ?? "",
  );
  const [body, setBody] = useState(() =>
    initialDraft.body,
  );

  const selectedContact = contacts.find((contact) => contact.id === selectedContactId);
  const recipientEndpoint = endpointFor(selectedContact, channel);

  function loadSuggestedDraft() {
    const draft = buildInitialTargetOutreach({
      targetName,
      contactName: selectedContact?.name,
      utilityTerritory,
      teamSize,
      monthlyHeatPumpJobs,
      biggestBlocker,
      senderName: resolvedSenderName,
      whyFit,
      step: sequenceStep,
      channel,
    });

    setSummary(draft.summary);
    setSubject(draft.subject ?? "");
    setBody(draft.body);
    setMessage("Suggested outreach loaded.");
    setError(null);
  }

  function saveCommunication() {
    if (!selectedContact) {
      setError("Add a contact first so outreach has a recipient.");
      setMessage(null);
      return;
    }

    if (!summary.trim()) {
      setError("Summary is required.");
      setMessage(null);
      return;
    }

    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/targets/${targetId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            communicationAppend: {
              channel,
              direction: "outbound",
              contact: selectedContact.name,
              recipientEndpoint: recipientEndpoint || undefined,
              summary: summary.trim(),
              outcome: "waiting",
              actor: resolvedSenderName,
              subject: subject.trim() || undefined,
              body: body.trim() || undefined,
              sendState,
            },
          }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to save target communication.");
        }

        setMessage("Target communication saved.");
        router.refresh();
      } catch (saveError) {
        setError(
          saveError instanceof Error ? saveError.message : "Failed to save target communication.",
        );
      }
    });
  }

  return (
    <article className="glass-panel rounded-[1.75rem] p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Pre-pilot outreach
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Draft and log contractor outreach before live jobs exist so pre-pilot follow-up stays in
        the same account record.
      </p>
      <div className="mt-5 rounded-[1.35rem] border border-black/[0.08] bg-white/[0.58] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--accent)]">
          Packet-example checklist
        </p>
        <ul className="mt-3 space-y-2 text-sm leading-7 text-[color:var(--muted)]">
          {packetExampleChecklistItems.map((item) => (
            <li key={item}>- {item}</li>
          ))}
        </ul>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href={`/ops/outbound?targetId=${targetId}`}
          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
        >
          Open scoped outbound queue
        </Link>
        <button
          type="button"
          onClick={loadSuggestedDraft}
          disabled={contacts.length === 0}
          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:cursor-not-allowed disabled:opacity-55"
        >
          Load suggested copy
        </button>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
          value={sequenceStep}
          onChange={(event) => setSequenceStep(event.target.value as PacketExampleSequenceStep)}
        >
          {(
            [
              "request_examples",
              "send_checklist",
              "follow_up_examples",
              "invite_walkthrough",
              "present_pilot",
            ] as PacketExampleSequenceStep[]
          ).map((step) => (
            <option key={step} value={step}>
              {getPacketExampleStepLabel(step)}
            </option>
          ))}
        </select>
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={selectedContactId}
          onChange={(event) => {
            const nextContactId = event.target.value;
            const nextContact = contacts.find((contact) => contact.id === nextContactId);
            setSelectedContactId(nextContactId);
            if (nextContact?.preferredChannel) {
              setChannel(nextContact.preferredChannel);
            }
          }}
        >
          {contacts.length === 0 ? (
            <option value="">No contacts available</option>
          ) : (
            contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.name} · {contact.role}
              </option>
            ))
          )}
        </select>
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={channel}
          onChange={(event) => {
            const nextChannel = event.target.value as CommunicationChannel;
            setChannel(nextChannel);
          }}
        >
          <option value="email">Email</option>
          <option value="sms">SMS</option>
          <option value="call">Call</option>
        </select>
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={recipientEndpoint}
          readOnly
          placeholder="Recipient endpoint"
        />
        <select
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none"
          value={sendState}
          onChange={(event) => setSendState(event.target.value as CommunicationSendState)}
        >
          <option value="draft">Draft</option>
          <option value="ready">Ready</option>
          <option value="manual">Manual</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </select>
        <input
          className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          placeholder="Summary"
        />
        {channel === "email" ? (
          <input
            className="rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Subject"
          />
        ) : (
          <div className="rounded-[1.25rem] border border-dashed border-black/[0.10] bg-white/[0.45] px-4 py-4 text-sm leading-7 text-[color:var(--muted)] md:col-span-2">
            {channel === "sms"
              ? "SMS drafts do not use a subject line. Save the message body and send state instead."
              : "Call plans do not use a subject line. Save the call script and send state instead."}
          </div>
        )}
        <textarea
          className="min-h-28 rounded-[1.5rem] border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm outline-none md:col-span-2"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Message body"
        />
      </div>

      <button
        type="button"
        onClick={saveCommunication}
        disabled={isSaving || contacts.length === 0}
        className="mt-4 rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSaving ? "Saving outreach..." : "Save outreach"}
      </button>

      <div className="mt-5 space-y-3">
        {communications.length === 0 ? (
          <p className="text-sm leading-7 text-[color:var(--muted)]">
            No target-level outreach logged yet.
          </p>
        ) : (
          [...communications]
            .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
            .slice(0, 4)
            .map((entry) => (
              (() => {
                const outboundRow = outboundRows.find((row) => row.communicationId === entry.id);

                return (
                  <div
                    key={entry.id}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[color:var(--foreground)]">
                        {entry.contact} · {entry.channel}
                      </p>
                      <span className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                        {entry.direction} · {entry.sendState ?? "manual"}
                      </span>
                    </div>
                    {entry.recipientEndpoint ? (
                      <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                        Destination: {entry.recipientEndpoint}
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                      {entry.summary}
                    </p>
                    {entry.body ? (
                      <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[color:var(--muted)]">
                        {entry.body}
                      </p>
                    ) : null}
                    {outboundRow ? (
                      <div className="mt-4">
                        <OutboundQueueActions
                          scope="target"
                          targetId={targetId}
                          communicationId={outboundRow.communicationId}
                          sendState={outboundRow.sendState}
                          subject={outboundRow.copySubject}
                          body={outboundRow.copyBody}
                          launchHref={outboundRow.launchHref}
                          launchLabel={outboundRow.launchLabel}
                          errorMessage={outboundRow.errorMessage}
                          channel={outboundRow.channel}
                          canSendWithGmail={
                            canSendEmailWithGmail && outboundRow.channel === "email"
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })()
            ))
        )}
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
