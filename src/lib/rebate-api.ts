import { z } from "zod";

const packetDraftSchema = z.object({
  accountHolder: z.string(),
  installAddress: z.string(),
  utilityTerritory: z.string(),
  installDate: z.string(),
  contractorName: z.string(),
  contractorPhone: z.string(),
  equipmentType: z.string(),
  manufacturer: z.string(),
  modelNumber: z.string(),
  serialNumber: z.string(),
  installedCost: z.string(),
  itemizedInvoice: z.boolean(),
  installNotes: z.boolean(),
  utilityBill: z.boolean(),
  proofOfPayment: z.boolean(),
  customerSignature: z.boolean(),
  accountMatchConfirmed: z.boolean(),
  tenantOccupied: z.boolean(),
  landlordAuthorization: z.boolean(),
  correctionNotice: z.boolean(),
});

const jobDocumentSchema = z.object({
  id: z.enum([
    "invoice",
    "install_notes",
    "utility_bill",
    "proof_of_payment",
    "customer_signature",
    "landlord_authorization",
    "correction_notice",
    "equipment_details",
  ]),
  type: z.enum([
    "invoice",
    "install_notes",
    "utility_bill",
    "proof_of_payment",
    "customer_signature",
    "landlord_authorization",
    "correction_notice",
    "equipment_details",
  ]),
  status: z.enum(["missing", "received", "reviewed"]),
  source: z.enum(["office", "tech", "homeowner", "system"]),
});

const jobOwnershipSchema = z.object({
  assignedTo: z.string().trim().min(1),
  team: z.enum(["office", "pilot_operator", "founder"]),
  nextTouchAt: z.string().datetime(),
  lastTouchedAt: z.string().datetime(),
});

const communicationLogEntrySchema = z.object({
  id: z.string().min(1),
  at: z.string().datetime(),
  channel: z.enum(["call", "sms", "email"]),
  direction: z.enum(["outbound", "inbound"]),
  contact: z.string().trim().min(1),
  recipientEndpoint: z.string().trim().optional(),
  summary: z.string().trim().min(1),
  outcome: z.enum(["left_message", "reached", "no_answer", "replied", "waiting"]),
  actor: z.string().trim().min(1),
  templateId: z.string().optional(),
  subject: z.string().optional(),
  body: z.string().optional(),
  sendState: z.enum(["draft", "ready", "sent", "manual", "failed"]).optional(),
  errorMessage: z.string().optional(),
  automationSource: z
    .enum([
      "manual",
      "reply_autopilot",
      "packet_intake_autopilot",
      "followup_autopilot",
      "digest_autopilot",
      "watchdog",
    ])
    .optional(),
  autopilotEligible: z.boolean().optional(),
  requiresApproval: z.boolean().optional(),
  approvalState: z
    .enum(["not_required", "pending", "approved", "rejected"])
    .optional(),
  followupDueAt: z.string().datetime().optional(),
  followupAttemptedAt: z.string().datetime().optional(),
  followupSuppressedReason: z.string().optional(),
});

const recipientProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  role: z.string().trim().min(1),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  preferredChannel: z.enum(["call", "sms", "email"]),
});

const communicationUpdateSchema = z
  .object({
    id: z.string().min(1),
    summary: z.string().trim().min(1).optional(),
    subject: z.string().trim().optional(),
    body: z.string().trim().optional(),
    contact: z.string().trim().min(1).optional(),
    recipientEndpoint: z.string().trim().optional(),
    outcome: z.enum(["left_message", "reached", "no_answer", "replied", "waiting"]).optional(),
    sendState: z.enum(["draft", "ready", "sent", "manual", "failed"]).optional(),
    errorMessage: z.string().trim().optional(),
    automationSource: z
      .enum([
        "manual",
        "reply_autopilot",
        "packet_intake_autopilot",
        "followup_autopilot",
        "digest_autopilot",
        "watchdog",
      ])
      .optional(),
    autopilotEligible: z.boolean().optional(),
    requiresApproval: z.boolean().optional(),
    approvalState: z
      .enum(["not_required", "pending", "approved", "rejected"])
      .optional(),
    followupDueAt: z.string().datetime().optional(),
    followupAttemptedAt: z.string().datetime().optional(),
    followupSuppressedReason: z.string().trim().optional(),
  })
  .refine((value) => Object.keys(value).length > 1, {
    message: "At least one communication field must be provided for update.",
  });

const extractedFieldSuggestionSchema = z.object({
  field: z.enum([
    "accountHolder",
    "installAddress",
    "utilityTerritory",
    "installDate",
    "contractorName",
    "contractorPhone",
    "equipmentType",
    "manufacturer",
    "modelNumber",
    "serialNumber",
    "installedCost",
    "itemizedInvoice",
    "installNotes",
    "utilityBill",
    "proofOfPayment",
    "customerSignature",
    "accountMatchConfirmed",
    "tenantOccupied",
    "landlordAuthorization",
    "correctionNotice",
  ]),
  value: z.string(),
  accepted: z.boolean().optional(),
  disposition: z.enum(["accepted", "rejected", "ignored"]).optional(),
  source: z.enum(["deterministic", "ai"]).optional(),
  confidence: z.number().min(0).max(1).optional(),
  rationale: z.string().optional(),
  note: z.string().optional(),
});

export const assetValidationStatusSchema = z.enum([
  "demo_only",
  "pending_real_validation",
  "real_accepted",
  "real_rejected",
]);

export const assetValidationReasonCodeSchema = z.enum([
  "missing_pages",
  "unreadable_scan",
  "wrong_customer",
  "wrong_contractor",
  "partial_invoice",
  "no_proof_of_payment",
  "mismatched_address",
  "missing_signature",
  "other",
]);

function addDocumentAssetInvariantIssues(
  asset: {
    validationStatus?: z.infer<typeof assetValidationStatusSchema>;
    validationReasonCode?: z.infer<typeof assetValidationReasonCodeSchema>;
    proofOrigin?: "demo_seed" | "live_upload";
  },
  ctx: z.RefinementCtx,
) {
  if (asset.validationStatus === "real_rejected" && !asset.validationReasonCode) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["validationReasonCode"],
      message: "A rejection reason code is required when rejecting a live document.",
    });
  }

  if (
    asset.proofOrigin === "demo_seed" &&
    asset.validationStatus &&
    asset.validationStatus !== "demo_only"
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["validationStatus"],
      message: "Demo-seeded assets cannot use live-review validation states.",
    });
  }

  if (asset.proofOrigin === "live_upload" && asset.validationStatus === "demo_only") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["validationStatus"],
      message: "Live-upload assets cannot fall back to demo_only validation.",
    });
  }
}

export const documentAssetSchema = z.object({
  id: z.string().min(1),
  jobId: z.string().min(1),
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  storedPath: z.string().min(1),
  classification: z.enum([
    "invoice",
    "utility_bill",
    "install_notes",
    "proof_of_payment",
    "equipment_proof",
    "correction_notice",
    "unknown",
  ]),
  extractionStatus: z.enum(["queued", "parsed", "needs_review", "failed"]),
  uploadedAt: z.string().datetime(),
  source: z.enum(["operator", "shared_upload"]),
  extractedFields: z.array(extractedFieldSuggestionSchema),
  extractedText: z.string().optional(),
  aiSummary: z.string().optional(),
  aiReviewedAt: z.string().datetime().optional(),
  aiReviewError: z.string().optional(),
  validationStatus: assetValidationStatusSchema.optional(),
  validationNote: z.string().optional(),
  validationReasonCode: assetValidationReasonCodeSchema.optional(),
  proofOrigin: z.enum(["demo_seed", "live_upload"]).optional(),
  importSourceLabel: z.string().optional(),
  shareLinkId: z.string().optional(),
}).superRefine(addDocumentAssetInvariantIssues);

export const updateJobAssetReviewSchema = z
  .object({
    classification: z
      .enum([
        "invoice",
        "utility_bill",
        "install_notes",
        "proof_of_payment",
        "equipment_proof",
        "correction_notice",
        "unknown",
      ])
      .optional(),
    validationStatus: assetValidationStatusSchema.optional(),
    validationNote: z.string().trim().optional(),
    validationReasonCode: assetValidationReasonCodeSchema.optional(),
    proofOrigin: z.enum(["demo_seed", "live_upload"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided for update.",
  })
  .superRefine(addDocumentAssetInvariantIssues);

const packetChecklistItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  done: z.boolean(),
  note: z.string().optional(),
});

const exportArtifactSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().datetime(),
  format: z.enum(["pdf_bundle"]),
  summaryPath: z.string().min(1),
  bundlePath: z.string().min(1),
  lockedAt: z.string().datetime(),
});

const shareLinkSchema = z.object({
  id: z.string().min(1),
  token: z.string().min(1),
  mode: z.enum(["status", "upload"]),
  label: z.string().min(1),
  requestedItem: z.string().optional(),
  createdAt: z.string().datetime(),
  active: z.boolean(),
  communicationId: z.string().optional(),
  lastUsedAt: z.string().datetime().optional(),
  nextTouchAt: z.string().datetime().optional(),
});

export const createJobSchema = z.object({
  contractor: z.string().min(1),
  customer: z.string().min(1),
  city: z.string().min(1),
  targetId: z.string().trim().min(1).optional(),
  targetName: z.string().trim().min(1).optional(),
  dueWindow: z.string().min(1),
  packetTarget: z.string().optional(),
  equipment: z.string().min(1),
  draft: packetDraftSchema,
  recipientProfiles: z.array(recipientProfileSchema.omit({ id: true })).optional(),
  notes: z.array(z.string()).optional(),
});

export const updateJobSchema = z
  .object({
    contractor: z.string().min(1).optional(),
    customer: z.string().min(1).optional(),
    city: z.string().min(1).optional(),
    targetId: z.string().trim().min(1).optional(),
    targetName: z.string().trim().min(1).optional(),
    dueWindow: z.string().min(1).optional(),
    packetTarget: z.string().min(1).optional(),
    equipment: z.string().min(1).optional(),
    draft: packetDraftSchema.partial().optional(),
    documents: z.array(jobDocumentSchema).optional(),
    recipientProfiles: z.array(recipientProfileSchema).optional(),
    ownership: jobOwnershipSchema.partial().optional(),
    packetState: z.enum(["intake", "assembling", "ready_for_review", "locked", "exported"]).optional(),
    packetChecklist: z.array(packetChecklistItemSchema).optional(),
    exportArtifacts: z.array(exportArtifactSchema).optional(),
    shareLinks: z.array(shareLinkSchema).optional(),
    communicationAppend: communicationLogEntrySchema.omit({ id: true, at: true }).optional(),
    communicationUpdate: communicationUpdateSchema.optional(),
    recipientProfileAppend: recipientProfileSchema.omit({ id: true }).optional(),
    checklistToggle: z
      .object({
        itemId: z.string().min(1),
        done: z.boolean(),
      })
      .optional(),
    assetSuggestionAccept: z
      .object({
        assetId: z.string().min(1),
        field: extractedFieldSuggestionSchema.shape.field,
      })
      .optional(),
    assetSuggestionAcceptAll: z
      .object({
        assetId: z.string().min(1),
      })
      .optional(),
    assetSuggestionDisposition: z
      .object({
        assetId: z.string().min(1),
        field: extractedFieldSuggestionSchema.shape.field,
        disposition: z.enum(["accepted", "rejected", "ignored"]),
        note: z.string().trim().optional(),
      })
      .optional(),
    shareLinkCreate: z
      .object({
        mode: z.enum(["status", "upload"]),
        label: z.string().trim().min(1),
        requestedItem: z.string().trim().optional(),
      })
      .optional(),
    notes: z.array(z.string()).optional(),
    noteAppend: z.string().trim().min(1).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided for update.",
  });
