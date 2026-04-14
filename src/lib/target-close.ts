import type { EvaluatedJobRecord } from "./rebate-records";
import type { TargetCockpitSummary } from "./target-insights";
import type { TargetRecord } from "./target-store";

type UploadRequestSummary = {
  requestedItem: string;
  lastUsedAt: string | null;
  sendState: string | null;
};

export type PilotConfidence =
  | "demo-ready"
  | "pilot-ready pending human gates"
  | "pilot-live blocked";

export type CloseLaneNextMove = {
  lane: "internal" | "contractor" | "human";
  title: string;
  detail: string;
};

export type TargetCloseSummary = {
  pilotConfidence: PilotConfidence;
  linkedJobCount: number;
  blockedJobCount: number;
  averageReadiness: number;
  exportedPacketCount: number;
  openOutboundCount: number;
  uploadRequestCount: number;
  realDocProofCount: number;
  hasRealDocProof: boolean;
  internalBlockers: string[];
  contractorBlockers: string[];
  humanGateBlockers: string[];
  nextBestMove: CloseLaneNextMove;
};

export type TargetLaunchApprovals = {
  mailboxDeliverabilityVerified: boolean;
  commercialWordingApproved: boolean;
  claimsBoundaryApproved: boolean;
};

export function buildTargetCloseSummary(input: {
  target: TargetRecord;
  linkedJobs: EvaluatedJobRecord[];
  cockpit: TargetCockpitSummary;
  requests: UploadRequestSummary[];
  outboundInfrastructureReady: boolean;
  launchApprovals?: Partial<TargetLaunchApprovals>;
}) {
  const { target, linkedJobs, cockpit, requests, outboundInfrastructureReady } = input;
  const launchApprovals: TargetLaunchApprovals = {
    mailboxDeliverabilityVerified:
      input.launchApprovals?.mailboxDeliverabilityVerified ?? false,
    commercialWordingApproved: input.launchApprovals?.commercialWordingApproved ?? false,
    claimsBoundaryApproved: input.launchApprovals?.claimsBoundaryApproved ?? false,
  };
  const internalBlockers: string[] = [];
  const contractorBlockers: string[] = [];
  const humanGateBlockers: string[] = [];
  const realDocProofCount = linkedJobs.filter((job) => job.realDocProof).length;
  const hasOpenDocRequests = requests.some(
    (request) => request.lastUsedAt === null || request.sendState !== "sent",
  );

  if (!target.internalOwner?.trim()) {
    internalBlockers.push("Assign an internal owner before treating this like a closeable pilot.");
  }

  if (!target.goLiveTargetAt) {
    internalBlockers.push("Set a go-live target date so the pilot has a real operator commitment.");
  }

  if (linkedJobs.length === 0) {
    internalBlockers.push("Create the first linked live job so the account has proof inside the product.");
  }

  if (cockpit.blockedJobCount > 0) {
    internalBlockers.push("Clear the blocked linked job work so the account shows reliable packet motion.");
  }

  if (target.contacts.length === 0) {
    contractorBlockers.push("Add a contractor-side contact who can receive requests and follow-up.");
  }

  if (hasOpenDocRequests) {
    contractorBlockers.push("The contractor still owes at least one requested document or response.");
  }

  if (!outboundInfrastructureReady) {
    humanGateBlockers.push("Provide the live sending inbox, reply path, and sending domain.");
  }

  if (!launchApprovals.mailboxDeliverabilityVerified) {
    humanGateBlockers.push(
      "Verify SPF, DKIM, DMARC, and one external send / reply before treating this as pilot-ready.",
    );
  }

  if (realDocProofCount === 0) {
    humanGateBlockers.push("Provide at least one real contractor document that can be reviewed as live proof.");
  }

  if (!launchApprovals.commercialWordingApproved) {
    humanGateBlockers.push(
      "Approve indicative pricing, invoice language, and pilot boundaries before close motion.",
    );
  }

  if (!launchApprovals.claimsBoundaryApproved) {
    humanGateBlockers.push(
      "Approve the live claims boundary before using pilot-close language in outreach.",
    );
  }

  const pilotConfidence: PilotConfidence =
    target.stage === "pilot" && humanGateBlockers.length > 0
      ? "pilot-live blocked"
      : cockpit.canEnterPilot && humanGateBlockers.length > 0
        ? "pilot-ready pending human gates"
        : "demo-ready";

  const nextBestMove: CloseLaneNextMove =
    internalBlockers.length > 0
      ? {
          lane: "internal",
          title: "Clear the internal proof gap first",
          detail: internalBlockers[0],
        }
      : contractorBlockers.length > 0
        ? {
            lane: "contractor",
            title: "Chase the contractor-side blocker",
            detail: contractorBlockers[0],
          }
        : {
            lane: "human",
            title: "Request the next true human gate",
            detail: humanGateBlockers[0],
          };

  return {
    pilotConfidence,
    linkedJobCount: linkedJobs.length,
    blockedJobCount: cockpit.blockedJobCount,
    averageReadiness: cockpit.averageReadiness,
    exportedPacketCount: cockpit.exportedJobCount,
    openOutboundCount: cockpit.recentOutboundCount,
    uploadRequestCount: cockpit.activeRequestCount,
    realDocProofCount,
    hasRealDocProof: realDocProofCount > 0,
    internalBlockers,
    contractorBlockers,
    humanGateBlockers,
    nextBestMove,
  } satisfies TargetCloseSummary;
}
