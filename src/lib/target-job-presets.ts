import type { LeadQualification } from "./target-store";

export type TargetJobPreset = {
  id: string;
  title: string;
  description: string;
  customer: string;
  city: string;
  equipment: string;
  dueWindow: string;
};

type BuildTargetJobPresetsInput = {
  targetName: string;
  city: string;
  defaultEquipmentType: string;
  defaultDueWindow: string;
  leadQualification?: LeadQualification;
};

function primaryPresetFromBlocker(
  input: BuildTargetJobPresetsInput,
): TargetJobPreset {
  const blocker = input.leadQualification?.biggestBlocker;

  if (blocker === "missing docs and homeowner chase") {
    return {
      id: "missing_docs_rescue",
      title: "Missing-doc rescue",
      description:
        "Best when the first value proof is document chase, upload requests, and clearer packet ownership.",
      customer: `${input.targetName} Missing Docs Pilot`,
      city: input.city,
      equipment: `${input.defaultEquipmentType} missing-doc follow-up`,
      dueWindow: input.defaultDueWindow,
    };
  }

  if (blocker === "corrections and kicked-back submissions") {
    return {
      id: "correction_rescue",
      title: "Correction rescue",
      description:
        "Best when the first proof should show correction handling, response drafting, and clean packet recovery.",
      customer: `${input.targetName} Correction Pilot`,
      city: input.city,
      equipment: `${input.defaultEquipmentType} correction follow-up`,
      dueWindow: input.defaultDueWindow,
    };
  }

  if (blocker === "status tracking and follow-up ownership") {
    return {
      id: "status_tracking_pilot",
      title: "Status-tracking pilot",
      description:
        "Best when the first proof should show queue ownership, next-touch discipline, and cleaner office follow-up.",
      customer: `${input.targetName} Status Pilot`,
      city: input.city,
      equipment: `${input.defaultEquipmentType} status follow-up`,
      dueWindow: input.defaultDueWindow,
    };
  }

  return {
    id: "first_install_packet",
    title: "First install packet",
    description:
      "Best when the goal is to prove intake, checklist assembly, and packet readiness on a fresh install.",
    customer: `${input.targetName} Pilot Install`,
    city: input.city,
    equipment: input.defaultEquipmentType,
    dueWindow: input.defaultDueWindow,
  };
}

export function buildTargetJobPresets(
  input: BuildTargetJobPresetsInput,
): TargetJobPreset[] {
  const primary = primaryPresetFromBlocker(input);

  const presets: TargetJobPreset[] = [
    primary,
    {
      id: "standard_install_packet",
      title: "Standard install packet",
      description:
        "Use this when you want a clean default job that mirrors the normal packet-prep workflow.",
      customer: `${input.targetName} Standard Packet`,
      city: input.city,
      equipment: input.defaultEquipmentType,
      dueWindow: input.defaultDueWindow,
    },
    {
      id: "homeowner_follow_up",
      title: "Homeowner follow-up packet",
      description:
        "Use this when the first proof should emphasize missing-doc chase, homeowner follow-up, and upload requests.",
      customer: `${input.targetName} Homeowner Follow-Up`,
      city: input.city,
      equipment: `${input.defaultEquipmentType} homeowner follow-up`,
      dueWindow: input.defaultDueWindow,
    },
  ];

  return presets.filter(
    (preset, index, all) => all.findIndex((candidate) => candidate.id === preset.id) === index,
  );
}
