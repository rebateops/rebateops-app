import {
  evaluatePacketDraft,
  type MissingItem,
  type PacketDraft,
  type WorkflowStatus,
} from "./rebate-engine";

export type JobDocument = {
  id: string;
  type:
    | "invoice"
    | "install_notes"
    | "utility_bill"
    | "proof_of_payment"
    | "customer_signature"
    | "landlord_authorization"
    | "correction_notice"
    | "equipment_details";
  status: "missing" | "received" | "reviewed";
  source: "office" | "tech" | "homeowner" | "system";
};

export type JobTeam = "office" | "pilot_operator" | "founder";

export type JobOwnership = {
  assignedTo: string;
  team: JobTeam;
  nextTouchAt: string;
  lastTouchedAt: string;
};

export type CommunicationChannel = "call" | "sms" | "email";

export type CommunicationDirection = "outbound" | "inbound";

export type CommunicationSendState =
  | "draft"
  | "ready"
  | "sent"
  | "manual"
  | "failed";

export type RecipientProfile = {
  id: string;
  name: string;
  role: string;
  email?: string;
  phone?: string;
  preferredChannel: CommunicationChannel;
};

export type CommunicationLogEntry = {
  id: string;
  at: string;
  channel: CommunicationChannel;
  direction: CommunicationDirection;
  contact: string;
  recipientEndpoint?: string;
  summary: string;
  outcome: "left_message" | "reached" | "no_answer" | "replied" | "waiting";
  actor: string;
  templateId?: string;
  subject?: string;
  body?: string;
  sendState?: CommunicationSendState;
  errorMessage?: string;
  automationSource?:
    | "manual"
    | "reply_autopilot"
    | "packet_intake_autopilot"
    | "followup_autopilot"
    | "digest_autopilot"
    | "watchdog";
  autopilotEligible?: boolean;
  requiresApproval?: boolean;
  approvalState?: "not_required" | "pending" | "approved" | "rejected";
  followupDueAt?: string;
  followupAttemptedAt?: string;
  followupSuppressedReason?: string;
};

export type DocumentClassification =
  | "invoice"
  | "utility_bill"
  | "install_notes"
  | "proof_of_payment"
  | "equipment_proof"
  | "correction_notice"
  | "unknown";

export type ExtractionStatus = "queued" | "parsed" | "needs_review" | "failed";

export type SuggestionDisposition = "accepted" | "rejected" | "ignored";

export type AssetValidationStatus =
  | "demo_only"
  | "pending_real_validation"
  | "real_accepted"
  | "real_rejected";

export type LegacyAssetValidationStatus = "real_doc_reviewed" | "real_doc_rejected";

export type AssetValidationReasonCode =
  | "missing_pages"
  | "unreadable_scan"
  | "wrong_customer"
  | "wrong_contractor"
  | "partial_invoice"
  | "no_proof_of_payment"
  | "mismatched_address"
  | "missing_signature"
  | "other";

export type AssetProofOrigin = "demo_seed" | "live_upload";

export type ExtractedFieldSuggestion = {
  field: keyof PacketDraft;
  value: string;
  accepted?: boolean;
  disposition?: SuggestionDisposition;
  source?: "deterministic" | "ai";
  confidence?: number;
  rationale?: string;
  note?: string;
};

export type DocumentAsset = {
  id: string;
  jobId: string;
  filename: string;
  mimeType: string;
  storedPath: string;
  classification: DocumentClassification;
  extractionStatus: ExtractionStatus;
  uploadedAt: string;
  source: "operator" | "shared_upload";
  extractedFields: ExtractedFieldSuggestion[];
  extractedText?: string;
  aiSummary?: string;
  aiReviewedAt?: string;
  aiReviewError?: string;
  validationStatus?: AssetValidationStatus;
  validationNote?: string;
  validationReasonCode?: AssetValidationReasonCode;
  proofOrigin?: AssetProofOrigin;
  importSourceLabel?: string;
  shareLinkId?: string;
};

export type PacketState =
  | "intake"
  | "assembling"
  | "ready_for_review"
  | "locked"
  | "exported";

export type PacketChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  note?: string;
};

export type ExportArtifact = {
  id: string;
  createdAt: string;
  format: "pdf_bundle";
  summaryPath: string;
  bundlePath: string;
  lockedAt: string;
};

export type JobShareLink = {
  id: string;
  token: string;
  mode: "status" | "upload";
  label: string;
  requestedItem?: string;
  createdAt: string;
  active: boolean;
  communicationId?: string;
  lastUsedAt?: string;
  nextTouchAt?: string;
};

export type JobTimelineEvent = {
  id: string;
  at: string;
  actor: string;
  kind:
    | "created"
    | "assignment"
    | "communication"
    | "follow_up"
    | "doc_chase"
    | "review"
    | "correction"
    | "internal_note";
  label: string;
};

export type JobRecord = {
  id: string;
  contractor: string;
  customer: string;
  city: string;
  targetId?: string;
  targetName?: string;
  dueWindow: string;
  packetTarget: string;
  equipment: string;
  draft: PacketDraft;
  documents: JobDocument[];
  assets?: DocumentAsset[];
  notes: string[];
  recipientProfiles?: RecipientProfile[];
  ownership?: JobOwnership;
  communications?: CommunicationLogEntry[];
  packetState?: PacketState;
  packetChecklist?: PacketChecklistItem[];
  exportArtifacts?: ExportArtifact[];
  shareLinks?: JobShareLink[];
  timeline?: JobTimelineEvent[];
  createdAt: string;
  updatedAt: string;
};

export type SlaState = "overdue" | "due_soon" | "on_track";

export type EvaluatedJobRecord = {
  id: string;
  contractor: string;
  customer: string;
  city: string;
  targetId?: string;
  targetName?: string;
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
  documents: JobDocument[];
  assets: DocumentAsset[];
  notes: string[];
  recipientProfiles: RecipientProfile[];
  ownership: JobOwnership;
  communications: CommunicationLogEntry[];
  slaState: SlaState;
  needsOutreach: boolean;
  latestCommunicationAt: string | null;
  latestPacketExportAt: string | null;
  realDocProof: boolean;
  packetState: PacketState;
  packetChecklist: PacketChecklistItem[];
  exportArtifacts: ExportArtifact[];
  shareLinks: JobShareLink[];
  timeline: JobTimelineEvent[];
  createdAt: string;
  updatedAt: string;
};

type DocumentDefinition = {
  id: JobDocument["id"];
  type: JobDocument["type"];
  source: JobDocument["source"];
  available: (draft: PacketDraft) => boolean;
};

const documentDefinitions: DocumentDefinition[] = [
  {
    id: "invoice",
    type: "invoice",
    source: "office",
    available: (draft) => draft.itemizedInvoice,
  },
  {
    id: "install_notes",
    type: "install_notes",
    source: "tech",
    available: (draft) => draft.installNotes,
  },
  {
    id: "equipment_details",
    type: "equipment_details",
    source: "tech",
    available: (draft) => draft.manufacturer.trim().length > 0 || draft.modelNumber.trim().length > 0,
  },
  {
    id: "utility_bill",
    type: "utility_bill",
    source: "homeowner",
    available: (draft) => draft.utilityBill,
  },
  {
    id: "proof_of_payment",
    type: "proof_of_payment",
    source: "homeowner",
    available: (draft) => draft.proofOfPayment,
  },
  {
    id: "customer_signature",
    type: "customer_signature",
    source: "homeowner",
    available: (draft) => draft.customerSignature,
  },
  {
    id: "landlord_authorization",
    type: "landlord_authorization",
    source: "homeowner",
    available: (draft) => draft.landlordAuthorization,
  },
  {
    id: "correction_notice",
    type: "correction_notice",
    source: "system",
    available: (draft) => draft.correctionNotice,
  },
];

export function buildDocumentsFromDraft(
  draft: PacketDraft,
  existingDocuments: JobDocument[] = [],
): JobDocument[] {
  const existingById = new Map(existingDocuments.map((document) => [document.id, document]));

  return documentDefinitions.map((definition) => {
    const existing = existingById.get(definition.id);
    const isAvailable = definition.available(draft);

    if (!isAvailable) {
      return {
        id: definition.id,
        type: definition.type,
        status: "missing",
        source: definition.source,
      };
    }

    return {
      id: definition.id,
      type: definition.type,
      status: existing?.status === "reviewed" ? "reviewed" : "received",
      source: definition.source,
    };
  });
}

function addHours(timestamp: string, hours: number) {
  return new Date(new Date(timestamp).getTime() + hours * 60 * 60 * 1000).toISOString();
}

function inferDefaultTeam(status: WorkflowStatus): JobTeam {
  if (status === "needs_correction") {
    return "pilot_operator";
  }

  return "office";
}

function inferDefaultAssignee(team: JobTeam) {
  if (team === "pilot_operator") {
    return "Pilot operator queue";
  }

  if (team === "founder") {
    return "Founder desk";
  }

  return "Office queue";
}

export function inferDefaultNextTouch(status: WorkflowStatus, updatedAt: string) {
  if (status === "needs_correction") {
    return addHours(updatedAt, 4);
  }

  if (status === "identity_mismatch" || status === "invoice_incomplete") {
    return addHours(updatedAt, 8);
  }

  if (status === "awaiting_docs") {
    return addHours(updatedAt, 24);
  }

  return addHours(updatedAt, 48);
}

function deriveSlaState(nextTouchAt: string): SlaState {
  const now = Date.now();
  const nextTouch = new Date(nextTouchAt).getTime();

  if (Number.isNaN(nextTouch) || nextTouch <= now) {
    return "overdue";
  }

  const hoursUntilTouch = (nextTouch - now) / (60 * 60 * 1000);

  if (hoursUntilTouch <= 6) {
    return "due_soon";
  }

  return "on_track";
}

function inferDefaultChecklist(record: JobRecord): PacketChecklistItem[] {
  return [
    {
      id: "confirm_program_path",
      label: "Confirm program path and target packet",
      done: true,
    },
    {
      id: "verify_invoice_fields",
      label: "Verify invoice, install, and cost fields",
      done: record.draft.itemizedInvoice,
    },
    {
      id: "confirm_support_docs",
      label: "Confirm support documents are on hand",
      done: record.draft.utilityBill && record.draft.proofOfPayment,
    },
    {
      id: "resolve_identity_review",
      label: "Resolve account-holder and address review",
      done: record.draft.accountMatchConfirmed,
    },
    {
      id: "ready_for_packet_review",
      label: "Packet ready for internal review",
      done: false,
    },
  ];
}

function inferPacketState(record: JobRecord): PacketState {
  const evaluation = evaluatePacketDraft(record.draft);

  if ((record.exportArtifacts?.length ?? 0) > 0) {
    return "exported";
  }

  if (record.packetState === "locked") {
    return "locked";
  }

  if (evaluation.status === "ready_for_packet" || evaluation.status === "approved") {
    return "ready_for_review";
  }

  return "assembling";
}

export function normalizeJobRecord(record: JobRecord): JobRecord {
  const evaluation = evaluatePacketDraft(record.draft);
  const documents = buildDocumentsFromDraft(record.draft, record.documents);
  const defaultTeam = inferDefaultTeam(evaluation.status);
  const ownership: JobOwnership = {
    assignedTo: record.ownership?.assignedTo?.trim() || inferDefaultAssignee(defaultTeam),
    team: record.ownership?.team ?? defaultTeam,
    nextTouchAt:
      record.ownership?.nextTouchAt ?? inferDefaultNextTouch(evaluation.status, record.updatedAt),
    lastTouchedAt: record.ownership?.lastTouchedAt ?? record.updatedAt,
  };
  const timeline: JobTimelineEvent[] =
    record.timeline && record.timeline.length > 0
      ? record.timeline
      : [
          {
            id: `${record.id}-created`,
            at: record.createdAt,
            actor: ownership.assignedTo,
            kind: "created",
            label: "Job record created in RebateOps.",
          },
        ];
  const communications = record.communications ?? [];
  const assets = (record.assets ?? []).map((asset) => ({
    ...asset,
    validationStatus: normalizeAssetValidationStatus(asset.validationStatus),
    validationNote: asset.validationNote ?? undefined,
    validationReasonCode: asset.validationReasonCode ?? undefined,
    proofOrigin: asset.proofOrigin ?? "live_upload",
    shareLinkId: asset.shareLinkId ?? undefined,
    extractedFields: asset.extractedFields.map((suggestion) => ({
      ...suggestion,
      disposition:
        suggestion.disposition ?? (suggestion.accepted ? "accepted" : undefined),
    })),
  }));
  const recipientProfiles = record.recipientProfiles ?? [];
  const packetChecklist = record.packetChecklist ?? inferDefaultChecklist(record);
  const packetState = record.packetState ?? inferPacketState(record);
  const exportArtifacts = record.exportArtifacts ?? [];
  const shareLinks = (record.shareLinks ?? []).map((link) => ({
    ...link,
    nextTouchAt:
      link.mode === "upload" ? link.nextTouchAt ?? ownership.nextTouchAt : link.nextTouchAt,
  }));

  return {
    ...record,
    targetId: record.targetId?.trim() || undefined,
    targetName: record.targetName?.trim() || undefined,
    documents,
    assets,
    recipientProfiles,
    ownership,
    communications,
    packetState,
    packetChecklist,
    exportArtifacts,
    shareLinks,
    timeline,
  };
}

const createdAt = "2026-03-24T18:45:00.000Z";

export const sampleJobRecords: JobRecord[] = [
  {
    id: "job-001",
    contractor: "Northwind Chicago",
    customer: "Lopez Residence",
    city: "Evanston",
    targetId: "target-001",
    targetName: "Northwind Chicago",
    dueWindow: "Submit by May 31, 2026",
    packetTarget: "Nicor residential heat pump rebate packet",
    equipment: "Mitsubishi cold-climate split system",
    draft: {
      accountHolder: "Marisol Lopez",
      installAddress: "1424 Maple Ave, Evanston, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-03-02",
      contractorName: "Northwind Chicago",
      contractorPhone: "847-555-0144",
      equipmentType: "Cold-climate heat pump",
      manufacturer: "Mitsubishi",
      modelNumber: "PUZ-HA36NKA",
      serialNumber: "",
      installedCost: "15890",
      itemizedInvoice: false,
      installNotes: true,
      utilityBill: false,
      proofOfPayment: false,
      customerSignature: true,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    },
    documents: buildDocumentsFromDraft({
      accountHolder: "Marisol Lopez",
      installAddress: "1424 Maple Ave, Evanston, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-03-02",
      contractorName: "Northwind Chicago",
      contractorPhone: "847-555-0144",
      equipmentType: "Cold-climate heat pump",
      manufacturer: "Mitsubishi",
      modelNumber: "PUZ-HA36NKA",
      serialNumber: "",
      installedCost: "15890",
      itemizedInvoice: false,
      installNotes: true,
      utilityBill: false,
      proofOfPayment: false,
      customerSignature: true,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    }),
    notes: ["Invoice needs itemization before review."],
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "job-002",
    contractor: "Eco Temp HVAC",
    customer: "Greene Two-Flat",
    city: "Oak Park",
    targetId: "target-002",
    targetName: "Eco Temp HVAC",
    dueWindow: "Submit by May 18, 2026",
    packetTarget: "Nicor residential heat pump rebate packet",
    equipment: "Bosch inverter heat pump",
    draft: {
      accountHolder: "Morgan Greene",
      installAddress: "611 Chicago Ave, Oak Park, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-02-18",
      contractorName: "Eco Temp HVAC",
      contractorPhone: "708-555-0182",
      equipmentType: "Whole-home heat pump",
      manufacturer: "Bosch",
      modelNumber: "BOVA20HDN1M20G",
      serialNumber: "SN-11482",
      installedCost: "13950",
      itemizedInvoice: true,
      installNotes: true,
      utilityBill: true,
      proofOfPayment: true,
      customerSignature: true,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    },
    documents: buildDocumentsFromDraft({
      accountHolder: "Morgan Greene",
      installAddress: "611 Chicago Ave, Oak Park, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-02-18",
      contractorName: "Eco Temp HVAC",
      contractorPhone: "708-555-0182",
      equipmentType: "Whole-home heat pump",
      manufacturer: "Bosch",
      modelNumber: "BOVA20HDN1M20G",
      serialNumber: "SN-11482",
      installedCost: "13950",
      itemizedInvoice: true,
      installNotes: true,
      utilityBill: true,
      proofOfPayment: true,
      customerSignature: true,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    }),
    notes: ["Manual review needed for account-holder match."],
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "job-003",
    contractor: "American Vintage Home",
    customer: "Patel Residence",
    city: "Wilmette",
    targetId: "target-003",
    targetName: "American Vintage Home",
    dueWindow: "Submit by June 10, 2026",
    packetTarget: "Nicor residential heat pump rebate packet",
    equipment: "Daikin heat pump replacement",
    draft: {
      accountHolder: "Kavya Patel",
      installAddress: "48 Linden Ave, Wilmette, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-03-12",
      contractorName: "American Vintage Home",
      contractorPhone: "847-555-0177",
      equipmentType: "Heat pump replacement",
      manufacturer: "Daikin",
      modelNumber: "DZ6VSA3610",
      serialNumber: "SN-88402",
      installedCost: "12440",
      itemizedInvoice: true,
      installNotes: true,
      utilityBill: true,
      proofOfPayment: true,
      customerSignature: true,
      accountMatchConfirmed: true,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    },
    documents: buildDocumentsFromDraft({
      accountHolder: "Kavya Patel",
      installAddress: "48 Linden Ave, Wilmette, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-03-12",
      contractorName: "American Vintage Home",
      contractorPhone: "847-555-0177",
      equipmentType: "Heat pump replacement",
      manufacturer: "Daikin",
      modelNumber: "DZ6VSA3610",
      serialNumber: "SN-88402",
      installedCost: "12440",
      itemizedInvoice: true,
      installNotes: true,
      utilityBill: true,
      proofOfPayment: true,
      customerSignature: true,
      accountMatchConfirmed: true,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    }),
    notes: ["Ready for packet assembly."],
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "job-004",
    contractor: "A-All Temp Heating & Cooling",
    customer: "Miller Residence",
    city: "Naperville",
    targetId: "target-005",
    targetName: "A-All Temp Heating & Cooling",
    dueWindow: "Correction due in 4 days",
    packetTarget: "Nicor residential heat pump rebate packet",
    equipment: "Carrier variable-speed heat pump",
    draft: {
      accountHolder: "June Miller",
      installAddress: "931 Summit Ct, Naperville, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-01-21",
      contractorName: "A-All Temp Heating & Cooling",
      contractorPhone: "630-555-0102",
      equipmentType: "Variable-speed heat pump",
      manufacturer: "Carrier",
      modelNumber: "25VNA8",
      serialNumber: "SN-61021",
      installedCost: "17750",
      itemizedInvoice: true,
      installNotes: true,
      utilityBill: true,
      proofOfPayment: true,
      customerSignature: true,
      accountMatchConfirmed: true,
      tenantOccupied: true,
      landlordAuthorization: false,
      correctionNotice: true,
    },
    documents: buildDocumentsFromDraft({
      accountHolder: "June Miller",
      installAddress: "931 Summit Ct, Naperville, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-01-21",
      contractorName: "A-All Temp Heating & Cooling",
      contractorPhone: "630-555-0102",
      equipmentType: "Variable-speed heat pump",
      manufacturer: "Carrier",
      modelNumber: "25VNA8",
      serialNumber: "SN-61021",
      installedCost: "17750",
      itemizedInvoice: true,
      installNotes: true,
      utilityBill: true,
      proofOfPayment: true,
      customerSignature: true,
      accountMatchConfirmed: true,
      tenantOccupied: true,
      landlordAuthorization: false,
      correctionNotice: true,
    }),
    notes: ["Correction loop opened; landlord authorization still missing."],
    createdAt,
    updatedAt: createdAt,
  },
  {
    id: "job-005",
    contractor: "Hurst HVAC",
    customer: "Kim Residence",
    city: "Libertyville",
    targetId: "target-004",
    targetName: "Hurst HVAC",
    dueWindow: "Submit by June 18, 2026",
    packetTarget: "Nicor residential heat pump rebate packet",
    equipment: "Lennox dual-fuel heat pump",
    draft: {
      accountHolder: "Minji Kim",
      installAddress: "703 Parkside Ln, Libertyville, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-03-20",
      contractorName: "Hurst HVAC",
      contractorPhone: "",
      equipmentType: "Dual-fuel heat pump",
      manufacturer: "Lennox",
      modelNumber: "XP25",
      serialNumber: "",
      installedCost: "",
      itemizedInvoice: false,
      installNotes: true,
      utilityBill: false,
      proofOfPayment: false,
      customerSignature: false,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    },
    documents: buildDocumentsFromDraft({
      accountHolder: "Minji Kim",
      installAddress: "703 Parkside Ln, Libertyville, IL",
      utilityTerritory: "ComEd + Nicor",
      installDate: "2026-03-20",
      contractorName: "Hurst HVAC",
      contractorPhone: "",
      equipmentType: "Dual-fuel heat pump",
      manufacturer: "Lennox",
      modelNumber: "XP25",
      serialNumber: "",
      installedCost: "",
      itemizedInvoice: false,
      installNotes: true,
      utilityBill: false,
      proofOfPayment: false,
      customerSignature: false,
      accountMatchConfirmed: false,
      tenantOccupied: false,
      landlordAuthorization: false,
      correctionNotice: false,
    }),
    notes: ["Office follow-up needed for contractor phone, invoice details, and signature."],
    createdAt,
    updatedAt: createdAt,
  },
];

export function evaluateJobRecord(record: JobRecord): EvaluatedJobRecord {
  const normalized = normalizeJobRecord(record);
  const evaluation = evaluatePacketDraft(normalized.draft);
  const realDocProof = normalized.assets!.some(
    (asset) =>
      asset.proofOrigin === "live_upload" &&
      asset.validationStatus === "real_accepted",
  );

  return {
    id: normalized.id,
    contractor: normalized.contractor,
    customer: normalized.customer,
    city: normalized.city,
    targetId: normalized.targetId,
    targetName: normalized.targetName,
    utilityTerritory: normalized.draft.utilityTerritory,
    installDate: normalized.draft.installDate,
    dueWindow: normalized.dueWindow,
    status: evaluation.status,
    packetTarget: normalized.packetTarget,
    equipment: normalized.equipment,
    docsOnHand: evaluation.docsOnHand,
    missingItems: evaluation.missingItems,
    blocker: evaluation.blocker,
    readinessScore: evaluation.readinessScore,
    documents: normalized.documents,
    assets: normalized.assets!,
    notes: normalized.notes,
    recipientProfiles: normalized.recipientProfiles!,
    ownership: normalized.ownership!,
    communications: normalized.communications!,
    slaState: deriveSlaState(normalized.ownership!.nextTouchAt),
    needsOutreach:
      deriveSlaState(normalized.ownership!.nextTouchAt) !== "on_track" ||
      normalized.communications!.some((entry) => (entry.sendState ?? "manual") !== "sent"),
    latestCommunicationAt:
      normalized.communications!.length > 0
        ? normalized.communications![normalized.communications!.length - 1].at
        : null,
    latestPacketExportAt:
      normalized.exportArtifacts!.length > 0
        ? normalized.exportArtifacts![normalized.exportArtifacts!.length - 1].createdAt
        : null,
    realDocProof,
    packetState: normalized.packetState!,
    packetChecklist: normalized.packetChecklist!,
    exportArtifacts: normalized.exportArtifacts!,
    shareLinks: normalized.shareLinks!,
    timeline: normalized.timeline!,
    createdAt: normalized.createdAt,
    updatedAt: normalized.updatedAt,
  };
}

export function normalizeAssetValidationStatus(
  status?: AssetValidationStatus | LegacyAssetValidationStatus,
): AssetValidationStatus {
  if (status === "real_doc_reviewed") {
    return "real_accepted";
  }

  if (status === "real_doc_rejected") {
    return "real_rejected";
  }

  if (status === "pending_real_validation" || status === "real_accepted" || status === "real_rejected") {
    return status;
  }

  return "demo_only";
}

export function isAssetAwaitingValidation(asset: Pick<DocumentAsset, "proofOrigin" | "validationStatus">) {
  return (
    (asset.proofOrigin ?? "live_upload") === "live_upload" &&
    normalizeAssetValidationStatus(asset.validationStatus) === "pending_real_validation"
  );
}

export function isAssetRealAccepted(asset: Pick<DocumentAsset, "proofOrigin" | "validationStatus">) {
  return (
    (asset.proofOrigin ?? "live_upload") === "live_upload" &&
    normalizeAssetValidationStatus(asset.validationStatus) === "real_accepted"
  );
}

export function isAssetRealRejected(asset: Pick<DocumentAsset, "proofOrigin" | "validationStatus">) {
  return normalizeAssetValidationStatus(asset.validationStatus) === "real_rejected";
}
