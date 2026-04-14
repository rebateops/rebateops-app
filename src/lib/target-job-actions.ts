import { getProgramProfileById } from "./program-profiles";
import { createJob, listEvaluatedJobs } from "./rebate-store";
import { buildInitialTargetOutreachPayload } from "./target-outreach";
import {
  getBestTargetContactRoute,
} from "./target-contact-routing";
import { getPreferredTargetSenderName } from "./target-ownership";
import type { TargetRecord } from "./target-store";
import { targetContactsToRecipients, updateTarget } from "./target-store";

export type CreateTargetLinkedJobPayload = {
  customer: string;
  city: string;
  equipment: string;
  dueWindow?: string;
  starterTemplateLabel?: string;
};

export async function createLinkedJobFromTarget(
  target: TargetRecord,
  input: CreateTargetLinkedJobPayload,
) {
  const today = new Date().toISOString().slice(0, 10);
  const programProfile = getProgramProfileById(target.programProfileId);
  const dueWindow =
    input.dueWindow ??
    programProfile?.defaultDueWindow ??
    "Submit within 60 days of install";
  const contractorPhone = target.contacts.find((contact) => contact.phone)?.phone ?? "000-000-0000";
  const installAddress = `${input.city}, IL`;

  const job = await createJob({
    contractor: target.name,
    customer: input.customer,
    city: input.city,
    targetId: target.id,
    targetName: target.name,
    dueWindow,
    packetTarget: target.defaultPacketTarget ?? programProfile?.packetTarget,
    equipment: input.equipment,
    draft: {
      accountHolder: input.customer,
      installAddress,
      utilityTerritory:
        target.defaultUtilityTerritory ?? programProfile?.utilityTerritory ?? "ComEd + Nicor",
      installDate: today,
      contractorName: target.name,
      contractorPhone,
      equipmentType:
        programProfile?.defaultEquipmentType ?? input.equipment ?? "Heat pump installation",
      manufacturer: "Pending",
      modelNumber: "Pending",
      serialNumber: "",
      installedCost: "10000",
      itemizedInvoice: false,
      installNotes: false,
      utilityBill: false,
      proofOfPayment: false,
      customerSignature: false,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    },
    recipientProfiles: targetContactsToRecipients(target),
    notes: [
      `Created from target ${target.name}.`,
      `Program profile: ${programProfile?.name ?? "custom account defaults"}.`,
      ...(input.starterTemplateLabel
      ? [`Starter template: ${input.starterTemplateLabel}.`]
      : []),
    ],
  });

  if (process.env.REBATEOPS_DEBUG_STARTER_MOTION === "1") {
    console.log(
      "[starter-motion draft]",
      JSON.stringify(
        {
          accountHolder: input.customer,
          installAddress,
          utilityTerritory:
            target.defaultUtilityTerritory ?? programProfile?.utilityTerritory ?? "ComEd + Nicor",
          installDate: today,
          contractorName: target.name,
          contractorPhone,
          equipmentType:
            programProfile?.defaultEquipmentType ?? input.equipment ?? "Heat pump installation",
          manufacturer: "Pending",
          modelNumber: "Pending",
          serialNumber: "",
          installedCost: "1.00",
          itemizedInvoice: false,
          installNotes: false,
          utilityBill: false,
          proofOfPayment: false,
          customerSignature: false,
          accountMatchConfirmed: false,
          tenantOccupied: false,
          landlordAuthorization: false,
          correctionNotice: false,
        },
        null,
        2,
      ),
    );
  }

  return { job, programProfile };
}

export async function ensureTargetSampleReviewJob(target: TargetRecord) {
  const existingJobs = await listEvaluatedJobs();
  const existingSampleJob =
    existingJobs.find(
      (job) =>
        job.targetId === target.id &&
        (job.equipment === "Sample packet review" ||
          job.notes.some((note) => note.includes("Sample packet review job."))),
    ) ?? null;

  if (existingSampleJob) {
    return {
      job: existingSampleJob,
      created: false,
    };
  }

  const { job } = await createLinkedJobFromTarget(target, {
    customer: `${target.name} sample packet review`,
    city: target.city,
    equipment: "Sample packet review",
    dueWindow: "Pilot sample packet review",
    starterTemplateLabel: "Gmail packet examples",
  });

  await updateTarget(target.id, {
    exampleJobIds: Array.from(new Set([...(target.exampleJobIds ?? []), job.id])),
    noteAppend:
      "Created a dedicated sample packet review job so Gmail packet-example attachments can move into the docs-review workflow.",
  });

  return {
    job,
    created: true,
  };
}

export function buildTargetStarterOutreachUpdate(target: TargetRecord) {
  if ((target.communications ?? []).some((entry) => entry.direction === "outbound")) {
    return null;
  }

  const bestRoute = getBestTargetContactRoute(target);

  if (!bestRoute) {
    return null;
  }

  return buildInitialTargetOutreachPayload({
    currentStage: target.stage,
    targetName: target.name,
    contactName: bestRoute.contact.name,
    utilityTerritory:
      target.leadQualification?.utilityTerritory ?? target.defaultUtilityTerritory,
    teamSize: target.leadQualification?.teamSize,
    monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
    biggestBlocker: target.leadQualification?.biggestBlocker,
    recipientEndpoint: bestRoute.recipientEndpoint,
    preferredChannel: bestRoute.preferredChannel,
    actor: getPreferredTargetSenderName(
      target.defaultOutboundSenderName,
      target.internalOwner,
    ),
  });
}
