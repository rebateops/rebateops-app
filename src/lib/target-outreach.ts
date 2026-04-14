import type { CommunicationChannel } from "./rebate-records";
import {
  buildPacketExampleDraft,
  type PacketExampleSequenceStep,
} from "./packet-example-playbook";
import type { TargetStage } from "./target-store";

type TargetOutreachInput = {
  targetName: string;
  contactName?: string;
  utilityTerritory?: string;
  teamSize?: string;
  monthlyHeatPumpJobs?: string;
  biggestBlocker?: string;
  senderName?: string;
  whyFit?: string;
  step?: PacketExampleSequenceStep;
};

type TargetOutreachDraftInput = TargetOutreachInput & {
  channel: CommunicationChannel;
};

export function buildInitialTargetOutreach(input: TargetOutreachDraftInput) {
  return buildPacketExampleDraft({
    targetName: input.targetName,
    contactName: input.contactName,
    utilityTerritory: input.utilityTerritory,
    teamSize: input.teamSize,
    monthlyHeatPumpJobs: input.monthlyHeatPumpJobs,
    biggestBlocker: input.biggestBlocker,
    senderName: input.senderName,
    whyFit: input.whyFit,
    channel: input.channel,
    step: input.step ?? "request_examples",
  });
}

export function inferTargetOutreachChannel(
  preferredChannel?: CommunicationChannel,
  recipientEndpoint?: string,
) {
  if (
    preferredChannel === "sms" ||
    preferredChannel === "call" ||
    preferredChannel === "email"
  ) {
    return preferredChannel;
  }

  return recipientEndpoint?.includes("@") ? "email" : "call";
}

export function getNextTargetStageForOutreach(currentStage: TargetStage) {
  return currentStage === "research" || currentStage === "queued"
    ? ("contacted" as const)
    : currentStage;
}

export function buildInitialTargetOutreachPayload(
  input: TargetOutreachInput & {
    currentStage: TargetStage;
    recipientEndpoint?: string;
    preferredChannel?: CommunicationChannel;
    actor?: string;
  },
) {
  const actor = input.actor?.trim() || "Cameron Sprenger";
  const channel = inferTargetOutreachChannel(
    input.preferredChannel,
    input.recipientEndpoint,
  );
  const draft = buildInitialTargetOutreach({
    targetName: input.targetName,
    contactName: input.contactName,
    utilityTerritory: input.utilityTerritory,
    teamSize: input.teamSize,
    monthlyHeatPumpJobs: input.monthlyHeatPumpJobs,
    biggestBlocker: input.biggestBlocker,
    senderName: actor,
    whyFit: input.whyFit,
    step: input.step,
    channel,
  });

  return {
    stage: getNextTargetStageForOutreach(input.currentStage),
    communicationAppend: {
      templateId: draft.templateId,
      channel,
      direction: "outbound" as const,
      contact: input.contactName?.trim() || "Primary contact",
      recipientEndpoint: input.recipientEndpoint || undefined,
      summary: draft.summary,
      outcome: "waiting" as const,
      actor,
      subject: draft.subject,
      body: draft.body,
      sendState: "ready" as const,
      automationSource: "manual" as const,
      autopilotEligible:
        channel === "email" && input.step === "request_examples",
      requiresApproval: false,
      approvalState: "not_required" as const,
    },
  };
}
