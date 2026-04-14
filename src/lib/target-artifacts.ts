import fs from "node:fs/promises";
import path from "node:path";

import { getAdminRuntimeSummary } from "./admin-runtime";
import { buildGmailConnectionStatus, getGmailConnection } from "./gmail";
import { getLiveOutboundReadiness } from "./live-outbound";
import { getOutreachLaunchState } from "./outreach-launch";
import { getOutboundSettings } from "./outbound-store";
import { buildPilotClosePlaybook } from "./pilot-close-playbook";
import { listOutboundQueue } from "./outbound-store";
import { listEvaluatedJobs, listUploadRequests } from "./rebate-store";
import { buildTargetCloseSummary } from "./target-close";
import { buildTargetCockpitSummary } from "./target-insights";
import { getTarget } from "./target-store";
import { runtimeRoot } from "./runtime-paths";

export type TargetArtifactType =
  | "meeting_brief"
  | "pilot_offer"
  | "go_live_checklist"
  | "human_gate_packet";

export type TargetArtifact = {
  id: string;
  targetId: string;
  type: TargetArtifactType;
  generatedAt: string;
  jsonPath: string;
  markdownPath: string;
  metadata: {
    targetName: string;
    pilotConfidence: string;
  };
};

const artifactsRoot = path.join(runtimeRoot, "admin-exports", "target-artifacts");

function artifactDir(targetId: string, type: TargetArtifactType) {
  return path.join(artifactsRoot, targetId, type);
}

function artifactLabel(type: TargetArtifactType) {
  if (type === "meeting_brief") return "Meeting brief";
  if (type === "pilot_offer") return "Pilot offer summary";
  if (type === "go_live_checklist") return "Go-live checklist";
  return "Human-gate request packet";
}

async function buildArtifactPayload(targetId: string, type: TargetArtifactType) {
  const [target, jobs, runtimeSummary, outboundSettings, gmailConnection, launchState] = await Promise.all([
    getTarget(targetId),
    listEvaluatedJobs(),
    getAdminRuntimeSummary(),
    getOutboundSettings(),
    getGmailConnection(),
    getOutreachLaunchState(),
  ]);

  if (!target) {
    throw new Error("Target not found.");
  }

  const [outboundQueue, requests] = await Promise.all([
    listOutboundQueue("all_open", target.id),
    listUploadRequests(target.id),
  ]);
  const linkedJobs = jobs.filter(
    (job) => job.targetId === target.id || target.exampleJobIds.includes(job.id),
  );
  const cockpit = buildTargetCockpitSummary(target, linkedJobs, outboundQueue, requests);
  const gmailStatus = buildGmailConnectionStatus({
    connection: gmailConnection,
    senderEmail: outboundSettings.senderEmail,
    replyTo: outboundSettings.replyTo,
    sendingDomain: outboundSettings.sendingDomain,
  });
  const liveOutboundReadiness = getLiveOutboundReadiness(outboundSettings, gmailStatus);
  const close = buildTargetCloseSummary({
    target,
    linkedJobs,
    cockpit,
    requests,
    outboundInfrastructureReady: liveOutboundReadiness.liveEmailSendReady,
    launchApprovals: {
      mailboxDeliverabilityVerified: launchState.launch.checklist.verifiedMailboxDeliverability,
      commercialWordingApproved: launchState.launch.checklist.approvedCommercialWording,
      claimsBoundaryApproved: launchState.launch.checklist.approvedClaimsBoundary,
    },
  });
  const playbook = buildPilotClosePlaybook(target.name);

  return {
    generatedAt: new Date().toISOString(),
    type,
    label: artifactLabel(type),
    target: {
      id: target.id,
      name: target.name,
      city: target.city,
      stage: target.stage,
      internalOwner: target.internalOwner,
      goLiveTargetAt: target.goLiveTargetAt,
      roiSummary: target.roiSummary,
    },
    proof: {
      linkedJobs: close.linkedJobCount,
      blockedJobs: close.blockedJobCount,
      averageReadiness: close.averageReadiness,
      exportedPackets: close.exportedPacketCount,
      openOutbound: close.openOutboundCount,
      uploadRequests: close.uploadRequestCount,
      realDocProofCount: close.realDocProofCount,
      pilotConfidence: close.pilotConfidence,
    },
    close,
    playbook,
    runtime: {
      senderInbox: outboundSettings.senderEmail || "Missing",
      replyTo: outboundSettings.replyTo || "Missing",
      sendingDomain: outboundSettings.sendingDomain || "Missing",
      gmailConnectedEmail: gmailStatus.connectedEmail || "Missing",
      liveEmailSendReady: liveOutboundReadiness.liveEmailSendReady,
      exportBundleCount: runtimeSummary.exportBundleCount,
      uploadAssetCount: runtimeSummary.uploadAssetCount,
    },
  };
}

function buildMarkdown(payload: Awaited<ReturnType<typeof buildArtifactPayload>>) {
  const sections: string[] = [
    `# ${payload.label}`,
    "",
    `Generated: ${payload.generatedAt}`,
    "",
    `## Target`,
    `- Name: ${payload.target.name}`,
    `- City: ${payload.target.city}`,
    `- Stage: ${payload.target.stage}`,
    `- Internal owner: ${payload.target.internalOwner ?? "Unassigned"}`,
    `- Go-live target: ${payload.target.goLiveTargetAt ?? "Not set"}`,
    "",
    `## Proof snapshot`,
    `- Linked jobs: ${payload.proof.linkedJobs}`,
    `- Blocked jobs: ${payload.proof.blockedJobs}`,
    `- Average readiness: ${payload.proof.averageReadiness}%`,
    `- Exported packets: ${payload.proof.exportedPackets}`,
    `- Open outbound: ${payload.proof.openOutbound}`,
    `- Upload requests: ${payload.proof.uploadRequests}`,
    `- Real-doc proof count: ${payload.proof.realDocProofCount}`,
    `- Pilot confidence: ${payload.proof.pilotConfidence}`,
    "",
    `## Internal blockers`,
    ...(payload.close.internalBlockers.length > 0
      ? payload.close.internalBlockers.map((item) => `- ${item}`)
      : ["- None"]),
    "",
    `## Contractor blockers`,
    ...(payload.close.contractorBlockers.length > 0
      ? payload.close.contractorBlockers.map((item) => `- ${item}`)
      : ["- None"]),
    "",
    `## Human gates`,
    ...payload.close.humanGateBlockers.map((item) => `- ${item}`),
    "",
    `## Next move`,
    `- Lane: ${payload.close.nextBestMove.lane}`,
    `- Title: ${payload.close.nextBestMove.title}`,
    `- Detail: ${payload.close.nextBestMove.detail}`,
    "",
    `## Close positioning`,
    `- Headline: ${payload.playbook.positioning.headline}`,
    `- Summary: ${payload.playbook.positioning.summary}`,
    `- Safe promise: ${payload.playbook.positioning.safePromise}`,
    "",
    `## Runtime ask context`,
    `- Sender inbox: ${payload.runtime.senderInbox}`,
    `- Reply path: ${payload.runtime.replyTo}`,
    `- Sending domain: ${payload.runtime.sendingDomain}`,
  ];

  if (payload.type === "meeting_brief") {
    sections.push(
      "",
      "## Post-demo follow-up sequence",
      ...payload.playbook.followUpSequence.flatMap((step) => [
        `### ${step.dayLabel} - ${step.title}`,
        `- Detail: ${step.detail}`,
        ...(step.explicitAsk ? [`- Explicit ask: ${step.explicitAsk}`] : []),
      ]),
      "",
      "## Copy blocks",
      `- Recap subject: ${payload.playbook.copyBlocks.recapSubject}`,
      `- Follow-up subject: ${payload.playbook.copyBlocks.followUpSubject}`,
      `- Pilot ask: ${payload.playbook.copyBlocks.pilotAsk}`,
    );
  }

  if (payload.type === "pilot_offer") {
    sections.push(
      "",
      "## Pilot offer",
      ...payload.playbook.pilotOffer.flatMap((section) => [
        `### ${section.title}`,
        ...section.items.map((item) => `- ${item}`),
      ]),
      `- Account ROI summary: ${payload.target.roiSummary}`,
      "",
      "## Common objections",
      ...payload.playbook.objections.flatMap((objection) => [
        `### ${objection.objection}`,
        `- Safe response: ${objection.response}`,
        `- Next action: ${objection.nextAction}`,
      ]),
    );
  }

  if (payload.type === "go_live_checklist") {
    sections.push(
      "",
      "## Go-live checklist",
      "- Internal owner confirmed",
      "- Go-live target date set",
      "- First linked job live",
      "- First outbound thread prepared",
      "- First live contractor doc reviewed",
      "- Human gates packet sent",
      "",
      "## Real-doc proof checklist",
      ...payload.playbook.realDocGuidance.proofChecklist.map((item) => `- ${item}`),
    );
  }

  if (payload.type === "human_gate_packet") {
    sections.push(
      "",
      "## Human-gate request packets",
      ...payload.playbook.humanGateRequests.flatMap((gate) => [
        `### ${gate.title}`,
        `- Owner: ${gate.owner}`,
        `- Why it matters: ${gate.why}`,
        `- Unlocks: ${gate.unlocks}`,
        `- Request template: ${gate.requestTemplate}`,
      ]),
      "",
      "## Claims-safe boundaries",
      ...payload.playbook.claimsBoundaries.map((item) => `- ${item}`),
      "",
      "## Real-doc request guidance",
      ...payload.playbook.realDocGuidance.requestList.map((item) => `- ${item}`),
    );
  }

  return `${sections.join("\n")}\n`;
}

export async function generateTargetArtifact(targetId: string, type: TargetArtifactType) {
  const payload = await buildArtifactPayload(targetId, type);
  const generatedAtSlug = payload.generatedAt.replaceAll(":", "-").replaceAll(".", "-");
  const dir = artifactDir(targetId, type);
  const jsonPath = path.join(dir, `${generatedAtSlug}.json`);
  const markdownPath = path.join(dir, `${generatedAtSlug}.md`);

  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(jsonPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  await fs.writeFile(markdownPath, buildMarkdown(payload), "utf8");

  return {
    id: `${type}-${generatedAtSlug}`,
    targetId,
    type,
    generatedAt: payload.generatedAt,
    jsonPath,
    markdownPath,
    metadata: {
      targetName: payload.target.name,
      pilotConfidence: payload.proof.pilotConfidence,
    },
  } satisfies TargetArtifact;
}

export async function generateAllTargetArtifacts(targetId: string) {
  const types: TargetArtifactType[] = [
    "meeting_brief",
    "pilot_offer",
    "go_live_checklist",
    "human_gate_packet",
  ];

  return Promise.all(types.map((type) => generateTargetArtifact(targetId, type)));
}

export async function listLatestTargetArtifacts(targetId: string) {
  const types: TargetArtifactType[] = [
    "meeting_brief",
    "pilot_offer",
    "go_live_checklist",
    "human_gate_packet",
  ];

  return Promise.all(
    types.map(async (type) => {
      const dir = artifactDir(targetId, type);

      try {
        const entries = (await fs.readdir(dir))
          .filter((entry) => entry.endsWith(".json"))
          .sort()
          .reverse();
        const latest = entries[0];

        if (!latest) {
          return null;
        }

        const jsonPath = path.join(dir, latest);
        const raw = await fs.readFile(jsonPath, "utf8");
        const payload = JSON.parse(raw) as Awaited<ReturnType<typeof buildArtifactPayload>>;

        return {
          id: `${type}-${latest.replace(/\.json$/, "")}`,
          targetId,
          type,
          generatedAt: payload.generatedAt,
          jsonPath,
          markdownPath: jsonPath.replace(/\.json$/, ".md"),
          metadata: {
            targetName: payload.target.name,
            pilotConfidence: payload.proof.pilotConfidence,
          },
        } satisfies TargetArtifact;
      } catch {
        return null;
      }
    }),
  ).then((items) => items.filter((item) => item !== null));
}
