import type { MissingItem, WorkflowStatus } from "./rebate-engine";
import { evaluateJobRecord, sampleJobRecords } from "./rebate-records";

export type WorkflowJob = {
  id: string;
  contractor: string;
  customer: string;
  city: string;
  utilityTerritory: string;
  installDate: string;
  dueWindow: string;
  status: WorkflowStatus;
  packetTarget: string;
  equipment: string;
  docsOnHand: string[];
  missingItems: MissingItem[];
  blocker: string;
  readinessScore: number;
};

export const workflowJobs: WorkflowJob[] = sampleJobRecords.map((record) =>
  evaluateJobRecord(record),
);

export const internalChecklistGroups = [
  {
    title: "Applicant and site",
    items: [
      "Account holder name",
      "Install address exactly as shown on utility bill",
      "Utility territory confirmed",
      "Submission window calculated",
    ],
  },
  {
    title: "Equipment",
    items: [
      "Equipment type",
      "Manufacturer and model",
      "Serial number flagged for manual review when missing",
      "Install date and operational date",
    ],
  },
  {
    title: "Invoice",
    items: [
      "Contractor name and phone",
      "Itemized installed cost",
      "Proof of payment or payment terms",
      "Invoice ready for reviewer inspection",
    ],
  },
  {
    title: "Attachments and signatures",
    items: [
      "Customer signature",
      "Landlord authorization when applicable",
      "Utility-account match confirmation",
      "Correction notice linked when resubmitting",
    ],
  },
] as const;

export const automationLoop = [
  {
    title: "Intake the job",
    detail:
      "Create one structured record from invoice data, install notes, equipment details, and utility context.",
  },
  {
    title: "Detect missing items",
    detail:
      "Run the rule engine to flag invoice gaps, missing signatures, mismatch risks, and correction-loop hazards before packet prep starts.",
  },
  {
    title: "Prepare the packet",
    detail:
      "Generate the checklist, attach available docs, and mark whether the packet is ready, blocked, or needs correction.",
  },
  {
    title: "Drive the next action",
    detail:
      "Route the next ask to the office, technician, homeowner, or utility contact instead of letting the job stall invisibly.",
  },
] as const;

function countJobsByStatus(status: WorkflowStatus) {
  return workflowJobs.filter((job) => job.status === status).length;
}

export const workflowStats = [
  {
    label: "Ready for packet",
    value: countJobsByStatus("ready_for_packet").toString(),
    note: "Jobs that can move into packet assembly immediately.",
  },
  {
    label: "Correction loops",
    value: countJobsByStatus("needs_correction").toString(),
    note: "Jobs already bouncing because something is missing or mismatched.",
  },
  {
    label: "Blocked by invoice",
    value: (
      countJobsByStatus("invoice_incomplete") + countJobsByStatus("awaiting_docs")
    ).toString(),
    note: "The highest-leverage category for automation and missing-item chasing.",
  },
] as const;
