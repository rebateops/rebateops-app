import type { PacketHandlingConsent, TargetRecord } from "./target-store";

export type PacketHandlingDecisionCode =
  | "no_target_policy"
  | "missing_sender_authority"
  | "missing_redacted_approval"
  | "missing_unredacted_approval"
  | "missing_dpa"
  | "allowed";

export type PacketHandlingDecision = {
  allowed: boolean;
  code: PacketHandlingDecisionCode;
  reason: string;
  summary: string;
};

export class PacketHandlingPolicyError extends Error {
  readonly statusCode = 409;
  readonly decision: PacketHandlingDecision;

  constructor(decision: PacketHandlingDecision) {
    super(decision.reason);
    this.name = "PacketHandlingPolicyError";
    this.decision = decision;
  }
}

type PacketHandlingIntent = {
  target: Pick<TargetRecord, "name" | "packetHandlingConsent"> | null;
  declaredUnredacted?: boolean;
  contextLabel?: string;
};

function describeContext(contextLabel?: string) {
  return contextLabel?.trim() || "packet handling";
}

function missingTargetDecision(contextLabel?: string): PacketHandlingDecision {
  const context = describeContext(contextLabel);
  return {
    allowed: false,
    code: "no_target_policy",
    reason: `RebateOps cannot continue ${context} until the job is linked to a target account with packet-handling consent on file.`,
    summary: "No linked target packet-handling policy is available for this workflow.",
  };
}

function normalizeConsent(consent?: PacketHandlingConsent | null) {
  return {
    redactedPacketExamplesApproved: consent?.redactedPacketExamplesApproved ?? false,
    authorizedSenderConfirmed: consent?.authorizedSenderConfirmed ?? false,
    unredactedFilesApproved: consent?.unredactedFilesApproved ?? false,
    dpaSigned: consent?.dpaSigned ?? false,
  };
}

export function evaluatePacketHandlingPolicy(
  input: PacketHandlingIntent,
): PacketHandlingDecision {
  if (!input.target) {
    return missingTargetDecision(input.contextLabel);
  }

  const context = describeContext(input.contextLabel);
  const consent = normalizeConsent(input.target.packetHandlingConsent);

  if (!consent.authorizedSenderConfirmed) {
    return {
      allowed: false,
      code: "missing_sender_authority",
      reason: `RebateOps cannot continue ${context} until sender authority is confirmed for ${input.target.name}.`,
      summary: "Sender authority has not been confirmed for this target yet.",
    };
  }

  if (input.declaredUnredacted) {
    if (!consent.unredactedFilesApproved) {
      return {
        allowed: false,
        code: "missing_unredacted_approval",
        reason: `RebateOps cannot continue ${context} because unredacted-file handling is not approved for ${input.target.name}.`,
        summary: "Unredacted-file handling approval is missing for this target.",
      };
    }

    if (!consent.dpaSigned) {
      return {
        allowed: false,
        code: "missing_dpa",
        reason: `RebateOps cannot continue ${context} because the signed DPA requirement is not satisfied for ${input.target.name}.`,
        summary: "Signed DPA coverage is missing for unredacted processing.",
      };
    }
  } else if (!consent.redactedPacketExamplesApproved) {
    return {
      allowed: false,
      code: "missing_redacted_approval",
      reason: `RebateOps cannot continue ${context} until redacted packet-example review is approved for ${input.target.name}.`,
      summary: "Redacted packet-example handling is not approved for this target yet.",
    };
  }

  return {
    allowed: true,
    code: "allowed",
    reason: input.declaredUnredacted
      ? "Sender authority, explicit unredacted-file approval, and DPA coverage are on file."
      : "Sender authority and redacted packet-example handling approval are on file.",
    summary: input.declaredUnredacted
      ? "Unredacted packet handling is explicitly approved for this target."
      : "Redacted packet-example handling is approved for this target.",
  };
}

export function assertPacketHandlingPolicy(input: PacketHandlingIntent) {
  const decision = evaluatePacketHandlingPolicy(input);

  if (!decision.allowed) {
    throw new PacketHandlingPolicyError(decision);
  }

  return decision;
}
