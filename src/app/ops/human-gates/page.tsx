import path from "node:path";

import type { Metadata } from "next";
import Link from "next/link";

import { HumanGateChecklistControls } from "@/components/human-gate-checklist-controls";
import { SectionHeading } from "@/components/section-heading";
import { getAdminRuntimeSummary } from "@/lib/admin-runtime";
import { buildGmailConnectionStatus, getGmailConnection } from "@/lib/gmail";
import { readJsonFileWithRetry } from "@/lib/json-file";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutboundSettings } from "@/lib/outbound-store";
import { getOutreachLaunchChecklistMeta, getOutreachLaunchState } from "@/lib/outreach-launch";
import { rebateStoreRuntimeDir } from "@/lib/runtime-paths";
import { humanGates } from "@/lib/site-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Human Gates",
  description:
    "True external blockers for RebateOps that still require human ownership before pilot launch.",
};

const humanGateChecklist = [
  {
    title: "Mailbox verification",
    items: [
      "Confirm SPF, DKIM, and DMARC",
      "Record deliverability evidence",
      "Confirm reply ownership",
      "Confirm the connected inbox matches the configured sender email",
    ],
  },
  {
    title: "Live pilot validation",
    items: [
      "Provide real contractor packet samples",
      "Provide rejection or correction examples",
      "Record a passing packet-intake rehearsal before live docs arrive",
      "Record a first-live-packet rehearsal before the first wave is sent",
    ],
  },
  {
    title: "Commercial readiness",
    items: ["Confirm Stripe live status", "Approve the live offer and billing path"],
  },
  {
    title: "Claims and legal boundary",
    items: ["Approve public-facing claims", "Approve live submission-language boundaries"],
  },
] as const;

export default async function HumanGatesPage() {
  const mailboxReadinessPath = path.join(rebateStoreRuntimeDir, "mailbox-readiness.json");
  const [runtimeSummary, outboundSettings, gmailConnection, outreachLaunchState, mailboxReadiness] =
    await Promise.all([
      getAdminRuntimeSummary(),
      getOutboundSettings(),
      getGmailConnection(),
      getOutreachLaunchState(),
      readJsonFileWithRetry<{
        ready?: boolean;
        checkedAt?: string;
        issues?: string[];
        checks?: {
          spf?: { ok?: boolean };
          dkim?: { ok?: boolean };
          dmarc?: { ok?: boolean };
          mx?: { ok?: boolean };
        };
      }>(mailboxReadinessPath).catch(() => null),
    ]);
  const launchChecklistMeta = getOutreachLaunchChecklistMeta();
  const gmailStatus = buildGmailConnectionStatus({
    connection: gmailConnection,
    senderEmail: outboundSettings.senderEmail,
    replyTo: outboundSettings.replyTo,
    sendingDomain: outboundSettings.sendingDomain,
  });
  const outboundReadiness = getLiveOutboundReadiness(outboundSettings, gmailStatus);
  const runtimeSignals = [
    {
      label: "Sender inbox",
      value: outboundSettings.senderEmail.trim() || "Missing",
    },
    {
      label: "Reply path",
      value: outboundSettings.replyTo.trim() || "Missing",
    },
    {
      label: "Sending domain",
      value: outboundSettings.sendingDomain.trim() || "Missing",
    },
    {
      label: "Gmail connection",
      value: gmailStatus.connectedEmail || "Missing",
    },
    {
      label: "Sender / inbox match",
      value: gmailStatus.senderMatchesConnectedEmail ? "Matched" : "Mismatch",
    },
    {
      label: "SPF",
      value: mailboxReadiness?.checks?.spf?.ok ? "Passed" : "Needs work",
    },
    {
      label: "DKIM",
      value: mailboxReadiness?.checks?.dkim?.ok ? "Passed" : "Needs work",
    },
    {
      label: "DMARC",
      value: mailboxReadiness?.checks?.dmarc?.ok ? "Passed" : "Missing",
    },
    {
      label: "MX posture",
      value: mailboxReadiness?.checks?.mx?.ok ? "Passed" : "Needs work",
    },
    {
      label: "Upload assets",
      value: String(runtimeSummary.uploadAssetCount),
    },
    {
      label: "Export bundles",
      value: String(runtimeSummary.exportBundleCount),
    },
    {
      label: "Open outbound",
      value: String(runtimeSummary.openOutboundCount),
    },
  ] as const;
  const exactAsks = [
    {
      title: "Outbound infrastructure ask",
      detail: outboundReadiness.brandedSendReady
        ? mailboxReadiness?.ready
          ? "The branded inbox is configured in-product and DNS posture looks healthy. What still remains is one sent-message header check recorded as evidence before treating deliverability as externally verified."
          : `The branded inbox is configured in-product, and the connected inbox matches the sender email. DNS still needs work before launch: ${(mailboxReadiness?.issues ?? ["SPF, DKIM, DMARC, and MX posture still need verification."]).join(" ")}`
        : outboundReadiness.liveEmailSendReady
          ? "Live Gmail send is already working, but the branded sending domain still needs to be configured before the launch board can call it branded-ready."
          : gmailStatus.hasOAuthCredentials
            ? "Complete the one-time Gmail OAuth connection for the active inbox so the outbound queue can send live email directly."
            : "Provide Google OAuth client credentials and connect Gmail once so the outbound queue can move into live-send operation.",
    },
    {
      title: "Real-doc validation ask",
      detail:
        runtimeSummary.uploadAssetCount > 0
          ? `The runtime already has ${runtimeSummary.uploadAssetCount} uploaded asset(s), but we still need confirmed real contractor packet samples and rejection examples before claiming live workflow validity.`
          : "Provide one real contractor packet sample and one real rejection or correction example so the document-review workflow can be validated against non-demo paperwork.",
    },
    {
      title: "Commercial ask",
      detail:
        "Confirm the exact live invoice wording, indicative pricing language, and pilot boundaries that should be used now that Stripe is live.",
    },
    {
      title: "Legal ask",
      detail:
        "Approve the live claims boundary around filing, approval timing, and submission language before any outbound or public copy crosses from demo-safe to live-safe.",
    },
  ] as const;
  const requestPackets = [
    {
      title: "Mailbox verification packet",
      owner: "Founder / business owner",
      why: outboundReadiness.liveEmailSendReady
        ? "Live Gmail send is connected and the branded inbox is configured, but deliverability evidence still needs to be confirmed outside the app."
        : "Without Gmail OAuth plus a reply path and sender identity, the outbound board stays in manual-handoff mode only.",
      unlocks: outboundReadiness.liveEmailSendReady
        ? "Higher confidence that branded pilot messages will land cleanly once the first wave starts."
        : "Live outbound delivery, reply handling, and direct email send from the existing queue.",
      template: outboundReadiness.liveEmailSendReady
        ? `Need deliverability verification for RebateOps pilot outreach.\n\nCurrent state:\n- hello@rebateops.co is connected in the product\n- rebateops.co is the configured sending domain\n- the sender inbox matches the connected Gmail inbox\n- live email send already works from the queue\n- the Gmail inbox action route now passes the repo-backed rehearsal\n\nWhat we still need:\n- SPF verification\n- DKIM verification\n- DMARC policy recorded\n- one sent-message header check documenting pass/fail\n\nThis moves the branded inbox from configured to externally verified without changing the queue workflow.`
        : `Need Gmail live-send setup for RebateOps pilot outreach.\n\nPlease provide or complete:\n- Google OAuth client credentials for the app\n- one-time Gmail OAuth approval for the active inbox\n- reply-to owner confirmation\n- branded mailbox reconnect when hello@rebateops.co is ready\n\nThis unlocks live outbound from the existing queue without changing the workflow.`,
    },
    {
      title: "Real-doc request packet",
      owner: "Pilot contractor contact",
      why: "We need at least one real packet sample and one rejection or correction example to validate the workflow beyond demo proof.",
      unlocks: "Real-doc proof, stronger extraction validation, realistic edge-case handling.",
      template: `To validate the pilot on real paperwork, please send:\n- one real heat-pump rebate packet sample\n- one rejection or correction example if available\n\nWe will use these only to validate checklist, document review, and correction handling inside the existing workflow.`,
    },
    {
      title: "Commercial wording packet",
      owner: "Founder / finance owner",
      why: "We need approved wording for indicative pricing, invoice language, and pilot boundaries before treating the close path as final.",
      unlocks: "Charging for pilots, invoicing, and cleaner commercial close readiness.",
      template: `Please confirm the live billing and wording path for RebateOps pilots:\n- the exact live offer to bill against\n- how the invoice should describe scope and boundaries\n- whether indicative pricing language is approved as written\n\nThis unlocks paid pilot conversion without changing the current product workflow.`,
    },
    {
      title: "Legal review packet",
      owner: "Founder / legal reviewer",
      why: "Live pilot messaging still needs an approved claims boundary around filing, approvals, and rebate recovery language.",
      unlocks: "Safer live outreach, safer public copy, lower trust/compliance risk.",
      template: `Please approve the live claims boundary for RebateOps.\n\nWe need confirmation on what we can say about:\n- filing support\n- approval timing\n- rebate recovery\n- submission handling\n\nUntil this is approved, we will keep using bounded language like prepare, track, draft, collect, and assist.`,
    },
  ] as const;
  const recordedApprovals = [
    {
      id: "reviewedTargets" as const,
      label: launchChecklistMeta.reviewedTargets.label,
      done: outreachLaunchState.launch.checklist.reviewedTargets,
      evidence: outreachLaunchState.launch.gateEvidence.reviewedTargets,
    },
    {
      id: "checkedDrafts" as const,
      label: launchChecklistMeta.checkedDrafts.label,
      done: outreachLaunchState.launch.checklist.checkedDrafts,
      evidence: outreachLaunchState.launch.gateEvidence.checkedDrafts,
    },
    {
      id: "verifiedMailboxDeliverability" as const,
      label: launchChecklistMeta.verifiedMailboxDeliverability.label,
      done: outreachLaunchState.launch.checklist.verifiedMailboxDeliverability,
      evidence: outreachLaunchState.launch.gateEvidence.verifiedMailboxDeliverability,
    },
    {
      id: "approvedCommercialWording" as const,
      label: launchChecklistMeta.approvedCommercialWording.label,
      done: outreachLaunchState.launch.checklist.approvedCommercialWording,
      evidence: outreachLaunchState.launch.gateEvidence.approvedCommercialWording,
    },
    {
      id: "approvedClaimsBoundary" as const,
      label: launchChecklistMeta.approvedClaimsBoundary.label,
      done: outreachLaunchState.launch.checklist.approvedClaimsBoundary,
      evidence: outreachLaunchState.launch.gateEvidence.approvedClaimsBoundary,
    },
  ] as const;

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                True external blockers
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Human gates only, with the noise stripped away.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                This board exists so we only escalate when the blocker is genuinely outside the
                local build lane.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to ops
              </Link>
              <Link
                href="/ops/admin"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Runtime admin
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Blocked by human"
          title="The remaining gates before live pilot operations"
          description="Everything below is a real ownership boundary. Everything else should stay in the autonomous build lane."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            {humanGates.map((gate) => (
              <article key={gate.title} className="glass-panel rounded-[1.75rem] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">{gate.title}</p>
                  <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                    {gate.status}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{gate.reason}</p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  Unlocks: {gate.unlocks}
                </p>
                <p className="mt-3 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Owner: {gate.owner}
                </p>
              </article>
            ))}
          </div>

          <div className="space-y-5">
            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Recorded launch approvals
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                Record who checked each external blocker, what was approved, and the exact
                evidence. Saving evidence also marks the corresponding launch gate complete.
                These feed the same launch-readiness checklist used by the first-wave board.
              </p>
              {mailboxReadiness ? (
                <div className="mt-4 rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    Latest mailbox DNS report
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">
                    {mailboxReadiness.ready
                      ? "SPF, DKIM, DMARC, and MX posture all passed the latest automated DNS check."
                      : (mailboxReadiness.issues ?? ["Mailbox DNS has not been checked yet."]).join(" ")}
                  </p>
                  {mailboxReadiness.checkedAt ? (
                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Checked {new Date(mailboxReadiness.checkedAt).toLocaleString()}
                    </p>
                  ) : null}
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                    Use the mailbox runbook in{" "}
                    <span className="font-semibold text-[color:var(--foreground)]">
                      docs/mailbox-readiness-runbook.md
                    </span>{" "}
                    for the exact Cloudflare record changes and the follow-up header check.
                  </p>
                </div>
              ) : null}
              <div className="mt-4">
                <HumanGateChecklistControls items={recordedApprovals} />
              </div>
            </article>

            <article className="glass-panel rounded-[1.75rem] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
                Operator checklist
              </p>
              <div className="mt-4 space-y-4">
              {humanGateChecklist.map((group) => (
                <div
                  key={group.title}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">{group.title}</p>
                  <div className="mt-3 space-y-2">
                    {group.items.map((item) => (
                      <p key={item} className="text-sm leading-7 text-[color:var(--muted)]">
                        {item}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
              </div>
            </article>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Runtime signals
            </p>
            <div className="mt-4 space-y-3">
              {runtimeSignals.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                    {item.label}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">{item.value}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Exact next asks
            </p>
            <div className="mt-4 space-y-3">
              {exactAsks.map((item) => (
                <div
                  key={item.title}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">{item.title}</p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--muted)]">{item.detail}</p>
                </div>
              ))}
            </div>
          </article>
        </div>

        <article className="glass-panel mt-10 rounded-[1.75rem] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
            Copy-ready request packets
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {requestPackets.map((packet) => (
              <div
                key={packet.title}
                className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
              >
                <p className="text-sm font-semibold text-[color:var(--foreground)]">{packet.title}</p>
                <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                  Who should provide it: {packet.owner}
                </p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{packet.why}</p>
                <p className="mt-3 text-sm leading-7 text-[color:var(--foreground)]">
                  Unlocks: {packet.unlocks}
                </p>
                <code className="mt-4 block whitespace-pre-wrap rounded-[1rem] bg-[color:var(--foreground)]/95 px-4 py-3 text-sm text-white">
                  {packet.template}
                </code>
              </div>
            ))}
          </div>
        </article>
      </section>
    </main>
  );
}
