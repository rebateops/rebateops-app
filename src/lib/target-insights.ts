import type { EvaluatedJobRecord } from "./rebate-records";
import type { OutboundQueueItem } from "./outbound-store";
import type { TargetRecord } from "./target-store";

type UploadRequestSummary = {
  jobId: string;
  createdAt: string;
  requestedItem: string;
  contact: string;
  uploadUrl: string;
  customer: string;
  lastUsedAt: string | null;
};

export type PilotReadinessItem = {
  id: "linked_job" | "contact" | "onboarding" | "outbound";
  label: string;
  done: boolean;
  note: string;
};

export type TargetActivityItem = {
  id: string;
  at: string;
  kind: string;
  body: string;
  source: "target" | "job";
  jobId?: string;
  jobLabel?: string;
  href?: string;
  actionLabel?: string;
};

export type TargetCockpitSummary = {
  linkedJobCount: number;
  blockedJobCount: number;
  readyJobCount: number;
  exportedJobCount: number;
  recentOutboundCount: number;
  activeRequestCount: number;
  onboardingProgress: number;
  fitScore: number;
  fitBand: "high" | "medium" | "low";
  averageReadiness: number;
  docsReadyJobCount: number;
  sendReadyThreadCount: number;
  latestExportedJobId: string | null;
  latestExportedJobCustomer: string | null;
  latestStatusShareHref: string | null;
  latestExportSummaryHref: string | null;
  latestUploadRequestHref: string | null;
  latestUploadRequestLabel: string | null;
  proofSummary: string;
  proofMilestones: Array<{
    id:
      | "contact_ready"
      | "outbound_ready"
      | "live_job"
      | "docs_in_hand"
      | "packet_ready"
      | "packet_exported";
    label: string;
    done: boolean;
    note: string;
  }>;
  readinessChecklist: PilotReadinessItem[];
  canEnterPilot: boolean;
  recommendedNextAction: string;
  mergedActivity: TargetActivityItem[];
};

function isBlocked(job: EvaluatedJobRecord) {
  return [
    "awaiting_docs",
    "invoice_incomplete",
    "identity_mismatch",
    "needs_correction",
  ].includes(job.status);
}

function buildPilotReadinessChecklist(
  target: TargetRecord,
  linkedJobs: EvaluatedJobRecord[],
  outboundQueue: OutboundQueueItem[],
  requests: UploadRequestSummary[],
): PilotReadinessItem[] {
  const onboardingStarted = target.onboardingChecklist.some((item) => item.done);
  const outboundPrepared = outboundQueue.length > 0 || requests.length > 0;

  return [
    {
      id: "linked_job",
      label: "At least one linked job",
      done: linkedJobs.length > 0,
      note:
        linkedJobs.length > 0
          ? "The account already has live packet work attached."
          : "Create or link the first live job before converting to pilot.",
    },
    {
      id: "contact",
      label: "At least one saved contact",
      done: target.contacts.length > 0,
      note:
        target.contacts.length > 0
          ? "A contractor-side contact exists for outreach and ops handoff."
          : "Add an owner, office manager, or dispatcher contact first.",
    },
    {
      id: "onboarding",
      label: "Onboarding has started",
      done: onboardingStarted,
      note:
        onboardingStarted
          ? "The onboarding checklist has at least one confirmed step."
          : "Collect the first operational signal before calling this a pilot.",
    },
    {
      id: "outbound",
      label: "Outbound draft or request prepared",
      done: outboundPrepared,
      note:
        outboundPrepared
          ? "There is already an outbound draft or upload request for this account."
          : "Draft the first outbound or upload request to prove the account workflow is live.",
    },
  ];
}

function deriveRecommendedNextAction(
  target: TargetRecord,
  linkedJobs: EvaluatedJobRecord[],
  outboundQueue: OutboundQueueItem[],
  requests: UploadRequestSummary[],
  readinessChecklist: PilotReadinessItem[],
) {
  if (target.contacts.length === 0) {
    return "Add a primary owner or office contact so the account can move from research into active follow-up.";
  }

  if (linkedJobs.length === 0) {
    return "Launch starter motion to create the first linked job and the first outbound touch from this account in one pass.";
  }

  const blockedJob = linkedJobs.find((job) => isBlocked(job));

  if (blockedJob) {
    return `Unblock ${blockedJob.customer} first; it is the fastest way to prove value on this account.`;
  }

  if (outboundQueue.length === 0 && requests.length === 0) {
    return "Prepare the first outbound draft or missing-doc request so the contractor sees live workflow motion.";
  }

  if (target.stage !== "pilot" && readinessChecklist.every((item) => item.done)) {
    return "Convert this account to pilot and set a go-live target so the team treats it like active work.";
  }

  if (!target.goLiveTargetAt) {
    return "Set a go-live target date and internal owner so the pilot account has a clear operator commitment.";
  }

  return "Keep the account in active follow-up, watch the linked queue, and move the cleanest packet toward export.";
}

function computeFitScore(
  target: TargetRecord,
  linkedJobs: EvaluatedJobRecord[],
  outboundQueue: OutboundQueueItem[],
) {
  let score = 0;
  const qualification = target.leadQualification;

  if (qualification) {
    if (qualification.utilityTerritory === "ComEd + Nicor") {
      score += 3;
    } else if (
      qualification.utilityTerritory === "ComEd only" ||
      qualification.utilityTerritory === "Nicor only"
    ) {
      score += 2;
    } else {
      score += 1;
    }

    if (
      qualification.teamSize === "5-15 techs" ||
      qualification.teamSize === "16-50 techs"
    ) {
      score += 3;
    } else if (qualification.teamSize === "1-4 techs") {
      score += 1;
    } else {
      score += 2;
    }

    if (qualification.monthlyHeatPumpJobs === "16+ heat-pump jobs/month") {
      score += 3;
    } else if (qualification.monthlyHeatPumpJobs === "6-15 heat-pump jobs/month") {
      score += 2;
    } else {
      score += 1;
    }

    if (
      qualification.biggestBlocker === "missing docs and homeowner chase" ||
      qualification.biggestBlocker === "packet prep and checklist assembly" ||
      qualification.biggestBlocker === "status tracking and follow-up ownership" ||
      qualification.biggestBlocker === "corrections and kicked-back submissions"
    ) {
      score += 2;
    } else {
      score += 1;
    }
  } else {
    score += 3;
  }

  if (target.contacts.length > 0) {
    score += 1;
  }

  if (linkedJobs.length > 0) {
    score += 1;
  }

  if (outboundQueue.length > 0) {
    score += 1;
  }

  return score;
}

function fitBandFromScore(score: number): "high" | "medium" | "low" {
  if (score >= 10) {
    return "high";
  }

  if (score >= 7) {
    return "medium";
  }

  return "low";
}

function buildProofMilestones(
  target: TargetRecord,
  linkedJobs: EvaluatedJobRecord[],
  outboundQueue: OutboundQueueItem[],
) {
  const docsReadyJobCount = linkedJobs.filter((job) => job.docsOnHand.length >= 3).length;
  const sendReadyThreadCount = outboundQueue.filter((item) => item.sendState === "ready").length;
  const packetReadyJobs = linkedJobs.filter(
    (job) => job.status === "ready_for_packet" || job.packetState === "ready_for_review",
  ).length;
  const exportedJobs = linkedJobs.filter((job) => job.packetState === "exported").length;

  return [
    {
      id: "contact_ready" as const,
      label: "Saved contractor contact",
      done: target.contacts.length > 0,
      note:
        target.contacts.length > 0
          ? "A real contact exists for pilot follow-up and request handling."
          : "Add a contractor-side contact before expecting the account to move.",
    },
    {
      id: "outbound_ready" as const,
      label: "Outbound thread prepared",
      done: outboundQueue.length > 0,
      note:
        outboundQueue.length > 0
          ? `${sendReadyThreadCount} send-ready thread${sendReadyThreadCount === 1 ? "" : "s"} are available to move this account forward.`
          : "Draft the first outbound touch so the account has visible motion.",
    },
    {
      id: "live_job" as const,
      label: "Live job linked",
      done: linkedJobs.length > 0,
      note:
        linkedJobs.length > 0
          ? `${linkedJobs.length} live job${linkedJobs.length === 1 ? "" : "s"} are attached to this account.`
          : "Create the first linked job to start generating proof inside the product.",
    },
    {
      id: "docs_in_hand" as const,
      label: "Docs in hand",
      done: docsReadyJobCount > 0,
      note:
        docsReadyJobCount > 0
          ? `${docsReadyJobCount} linked job${docsReadyJobCount === 1 ? "" : "s"} already have enough docs on hand to demonstrate packet progress.`
          : "Collect a few core docs on at least one job to make the workflow tangible.",
    },
    {
      id: "packet_ready" as const,
      label: "Packet ready for review",
      done: packetReadyJobs > 0,
      note:
        packetReadyJobs > 0
          ? `${packetReadyJobs} job${packetReadyJobs === 1 ? "" : "s"} have reached reviewer-ready packet state.`
          : "Move one job far enough that the contractor can see real packet preparation progress.",
    },
    {
      id: "packet_exported" as const,
      label: "Exported packet artifact",
      done: exportedJobs > 0,
      note:
        exportedJobs > 0
          ? `${exportedJobs} packet export artifact${exportedJobs === 1 ? "" : "s"} now exist for this account.`
          : "Exporting the first packet is the strongest current proof milestone in the product.",
    },
  ];
}

function deriveProofSummary(
  linkedJobs: EvaluatedJobRecord[],
  outboundQueue: OutboundQueueItem[],
  proofMilestones: ReturnType<typeof buildProofMilestones>,
) {
  if (proofMilestones.find((item) => item.id === "packet_exported")?.done) {
    return "This account already has exported packet proof, which is the clearest evidence that RebateOps is doing real work.";
  }

  if (proofMilestones.find((item) => item.id === "packet_ready")?.done) {
    return "This account has at least one reviewer-ready packet, so the proof story has moved beyond outreach into actual rebate execution.";
  }

  if (proofMilestones.find((item) => item.id === "docs_in_hand")?.done) {
    return "The account has live docs inside the system, which is enough to demonstrate missing-item chase and packet progress on a real job.";
  }

  if (linkedJobs.length > 0) {
    return "The account has live jobs linked, but the next proof jump comes from getting docs into one of them and pushing it toward packet readiness.";
  }

  if (outboundQueue.length > 0) {
    return "The GTM side is active, but the next proof milestone is turning outreach into the first linked job.";
  }

  return "This account still needs its first live proof thread. Start by linking a job or drafting the first contractor-facing touch.";
}

export function buildTargetCockpitSummary(
  target: TargetRecord,
  linkedJobs: EvaluatedJobRecord[],
  outboundQueue: OutboundQueueItem[],
  requests: UploadRequestSummary[],
) {
  const readinessChecklist = buildPilotReadinessChecklist(target, linkedJobs, outboundQueue, requests);
  const mergedActivity = [
    ...target.activities.map(
      (activity) =>
        ({
          id: activity.id,
          at: activity.at,
          kind: activity.kind,
          body: activity.body,
          source: "target" as const,
          href:
            activity.kind === "communication"
              ? `/ops/outbound?targetId=${target.id}`
              : activity.kind === "stage_change"
                ? `/ops/targets/${target.id}#target-setup`
                : `/ops/targets/${target.id}`,
          actionLabel:
            activity.kind === "communication"
              ? "Open outbound"
              : activity.kind === "stage_change"
                ? "Open pipeline controls"
                : "Open target",
        }) satisfies TargetActivityItem,
    ),
    ...linkedJobs.flatMap((job) =>
      job.timeline.slice(-4).map(
        (event) =>
          ({
            id: event.id,
            at: event.at,
            kind: event.kind,
            body: event.label,
            source: "job" as const,
            jobId: job.id,
            jobLabel: job.customer,
            href: `/ops/jobs/${job.id}`,
            actionLabel: "Open job",
          }) satisfies TargetActivityItem,
      ),
    ),
  ]
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
    .slice(0, 10);

  const onboardingDone = target.onboardingChecklist.filter((item) => item.done).length;
  const fitScore = computeFitScore(target, linkedJobs, outboundQueue);
  const averageReadiness =
    linkedJobs.length === 0
      ? 0
      : Math.round(
          linkedJobs.reduce((sum, job) => sum + job.readinessScore, 0) / linkedJobs.length,
        );
  const docsReadyJobCount = linkedJobs.filter((job) => job.docsOnHand.length >= 3).length;
  const sendReadyThreadCount = outboundQueue.filter(
    (item) => item.sendState === "ready",
  ).length;
  const latestExportedJob =
    linkedJobs
      .filter((job) => job.packetState === "exported" && job.exportArtifacts.length > 0)
      .sort((left, right) => {
        const leftTimestamp =
          left.latestPacketExportAt ??
          left.exportArtifacts[left.exportArtifacts.length - 1]?.createdAt ??
          left.updatedAt;
        const rightTimestamp =
          right.latestPacketExportAt ??
          right.exportArtifacts[right.exportArtifacts.length - 1]?.createdAt ??
          right.updatedAt;

        return rightTimestamp.localeCompare(leftTimestamp);
      })[0] ?? null;
  const latestStatusShareLink =
    latestExportedJob?.shareLinks.find((link) => link.mode === "status" && link.active) ?? null;
  const latestExportArtifact =
    latestExportedJob?.exportArtifacts[latestExportedJob.exportArtifacts.length - 1] ?? null;
  const latestUploadRequest =
    [...requests].sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    )[0] ?? null;
  const proofMilestones = buildProofMilestones(target, linkedJobs, outboundQueue);
  const proofSummary = deriveProofSummary(linkedJobs, outboundQueue, proofMilestones);

  return {
    linkedJobCount: linkedJobs.length,
    blockedJobCount: linkedJobs.filter((job) => isBlocked(job)).length,
    readyJobCount: linkedJobs.filter((job) => job.status === "ready_for_packet").length,
    exportedJobCount: linkedJobs.filter((job) => job.packetState === "exported").length,
    recentOutboundCount: outboundQueue.length,
    activeRequestCount: requests.length,
    onboardingProgress:
      target.onboardingChecklist.length === 0
        ? 0
        : Math.round((onboardingDone / target.onboardingChecklist.length) * 100),
    fitScore,
    fitBand: fitBandFromScore(fitScore),
    averageReadiness,
    docsReadyJobCount,
    sendReadyThreadCount,
    latestExportedJobId: latestExportedJob?.id ?? null,
    latestExportedJobCustomer: latestExportedJob?.customer ?? null,
    latestStatusShareHref: latestStatusShareLink ? `/share/${latestStatusShareLink.token}` : null,
    latestExportSummaryHref:
      latestExportedJob && latestExportArtifact
        ? `/api/jobs/${latestExportedJob.id}/exports/${latestExportArtifact.id}/summary`
        : null,
    latestUploadRequestHref: latestUploadRequest?.uploadUrl ?? null,
    latestUploadRequestLabel: latestUploadRequest
      ? `${latestUploadRequest.requestedItem} for ${latestUploadRequest.customer}`
      : null,
    proofSummary,
    proofMilestones,
    readinessChecklist,
    canEnterPilot: readinessChecklist.every((item) => item.done),
    recommendedNextAction: deriveRecommendedNextAction(
      target,
      linkedJobs,
      outboundQueue,
      requests,
      readinessChecklist,
    ),
    mergedActivity,
  } satisfies TargetCockpitSummary;
}
