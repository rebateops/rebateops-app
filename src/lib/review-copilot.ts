import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";

import {
  type PacketIntakeSummary,
  saveReviewCopilotSummary,
  type ReviewCopilotSummary,
} from "@/lib/automation-state";
import { getEvaluatedJob, getJobRecord } from "@/lib/rebate-store";

const reviewCopilotSchema = z.object({
  summary: z.string().min(1),
  packetAssessments: z
    .array(
      z.object({
        label: z.string().min(1),
        findings: z.array(z.string().min(1)).max(4),
        nextOfficeAction: z.string().min(1),
      }),
    )
    .max(3),
  recommendedNextActions: z.array(z.string().min(1)).max(4),
  confidence: z.number().min(0).max(1),
  unresolvedQuestions: z.array(z.string().min(1)).max(4),
  documentProfiles: z
    .array(
      z.object({
        filename: z.string().min(1),
        inferredType: z.enum([
          "invoice",
          "equipment_proof",
          "rebate_form",
          "homeowner_proof",
          "correction_notice",
          "unknown",
        ]),
        packetRole: z.enum([
          "approved_example",
          "corrected_example",
          "supporting_doc",
          "unknown",
        ]),
        confidence: z.number().min(0).max(1),
        cues: z.array(z.string().min(1)).max(4),
      }),
    )
    .max(6),
  presenceMatrix: z
    .array(
      z.object({
        documentType: z.string().min(1),
        approvedExample: z.enum(["present", "missing", "unknown"]),
        correctedExample: z.enum(["present", "missing", "unknown"]),
        notes: z.string().min(1),
      }),
    )
    .max(6),
  likelyBlockerCategories: z.array(z.string().min(1)).max(5),
});

type ReviewCopilotModelOutput = z.infer<typeof reviewCopilotSchema>;

function getClient() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return null;
  }

  return new OpenAI({ apiKey });
}

function summarizePacketRole(role: PacketIntakeSummary["likelyPacketRoles"][number]) {
  return `${role.filename}: ${role.role} (${role.rationale})`;
}

function buildPrompt(input: {
  customer: string;
  contractor: string;
  blocker: string;
  missingItems: string[];
  liveAssets: string[];
  pendingSuggestions: string[];
  packetIntake?: PacketIntakeSummary;
}) {
  return [
    "You are preparing a founder-facing review copilot summary for HVAC rebate paperwork.",
    "Do not promise approval, timing, or filing outcomes.",
    "Focus on missing packet items, likely correction loops, and one practical next office action per packet.",
    "Also infer likely document roles and a simple present/missing packet comparison across the approved and corrected examples.",
    "",
    `Customer: ${input.customer}`,
    `Contractor: ${input.contractor}`,
    `Current blocker: ${input.blocker}`,
    "",
    "Missing items:",
    input.missingItems.length > 0 ? input.missingItems.map((item) => `- ${item}`).join("\n") : "- none",
    "",
    "Live-upload assets:",
    input.liveAssets.length > 0 ? input.liveAssets.map((item) => `- ${item}`).join("\n") : "- none",
    "",
    "Outstanding extraction suggestions:",
    input.pendingSuggestions.length > 0
      ? input.pendingSuggestions.map((item) => `- ${item}`).join("\n")
      : "- none",
    "",
    input.packetIntake
      ? [
          "Packet-intake summary:",
          `- outcome: ${input.packetIntake.importOutcome}`,
          `- attachment count: ${input.packetIntake.attachmentCount}`,
          `- imported files: ${input.packetIntake.importedFiles.map((file) => file.filename).join(", ") || "none"}`,
          `- likely roles: ${input.packetIntake.likelyPacketRoles.map(summarizePacketRole).join("; ") || "none"}`,
          `- blocking questions: ${input.packetIntake.blockingQuestions.join("; ") || "none"}`,
          "",
        ].join("\n")
      : "",
  ].join("\n");
}

function inferDocumentTypeFromFilename(filename: string) {
  const normalized = filename.toLowerCase();

  if (normalized.includes("invoice") || normalized.includes("receipt")) {
    return "invoice" as const;
  }
  if (
    normalized.includes("ahri") ||
    normalized.includes("equipment") ||
    normalized.includes("model") ||
    normalized.includes("serial")
  ) {
    return "equipment_proof" as const;
  }
  if (
    normalized.includes("rebate") ||
    normalized.includes("application") ||
    normalized.includes("form")
  ) {
    return "rebate_form" as const;
  }
  if (
    normalized.includes("homeowner") ||
    normalized.includes("address") ||
    normalized.includes("license") ||
    normalized.includes("utility")
  ) {
    return "homeowner_proof" as const;
  }
  if (
    normalized.includes("correction") ||
    normalized.includes("reject") ||
    normalized.includes("deficiency")
  ) {
    return "correction_notice" as const;
  }

  return "unknown" as const;
}

function inferPacketRole(
  filename: string,
  packetIntake?: PacketIntakeSummary,
) {
  const matchedRole = packetIntake?.likelyPacketRoles.find((role) => role.filename === filename);

  if (matchedRole) {
    return matchedRole.role;
  }

  if (packetIntake?.suspectedApprovedExample === filename) {
    return "approved_example" as const;
  }

  if (packetIntake?.suspectedCorrectedExample === filename) {
    return "corrected_example" as const;
  }

  return "unknown" as const;
}

function buildPresenceMatrix(
  documentProfiles: ReviewCopilotSummary["documentProfiles"],
): ReviewCopilotSummary["presenceMatrix"] {
  const documentTypes = [
    "invoice",
    "equipment_proof",
    "rebate_form",
    "homeowner_proof",
    "correction_notice",
  ];

  return documentTypes.map((documentType) => {
    const approvedPresent = documentProfiles.some(
      (profile) =>
        profile.inferredType === documentType &&
        profile.packetRole === "approved_example",
    );
    const correctedPresent = documentProfiles.some(
      (profile) =>
        profile.inferredType === documentType &&
        profile.packetRole === "corrected_example",
    );

    return {
      documentType,
      approvedExample: (approvedPresent ? "present" : "unknown") as
        | "present"
        | "unknown",
      correctedExample: (correctedPresent ? "present" : "unknown") as
        | "present"
        | "unknown",
      notes:
        approvedPresent && !correctedPresent
          ? "Shows up in the stronger packet example but not clearly in the corrected example."
          : correctedPresent && !approvedPresent
            ? "Shows up in the corrected example but not clearly in the approved example."
            : approvedPresent && correctedPresent
              ? "Appears in both packet examples."
              : "Not confidently detected in either packet example yet.",
    };
  });
}

function buildLikelyBlockerCategories(
  documentProfiles: ReviewCopilotSummary["documentProfiles"],
  missingItems: string[],
) {
  const categories = new Set<string>();

  if (missingItems.some((item) => /invoice|proof of payment/i.test(item))) {
    categories.add("invoice completeness");
  }
  if (missingItems.some((item) => /customer|homeowner|address|identity/i.test(item))) {
    categories.add("homeowner identity / address proof");
  }
  if (documentProfiles.some((profile) => profile.inferredType === "correction_notice")) {
    categories.add("correction-loop paperwork");
  }
  if (!documentProfiles.some((profile) => profile.inferredType === "rebate_form")) {
    categories.add("rebate form completeness");
  }
  if (!documentProfiles.some((profile) => profile.inferredType === "equipment_proof")) {
    categories.add("equipment proof");
  }

  return [...categories];
}

function buildDeterministicFallback(input: {
  customer: string;
  blocker: string;
  missingItems: string[];
  pendingLiveAssets: string[];
  packetIntake?: PacketIntakeSummary;
}): Omit<ReviewCopilotSummary, "jobId" | "targetId" | "generatedAt" | "inputSummary"> {
  const documentProfiles = (input.packetIntake?.importedFiles ?? []).map((file) => ({
    filename: file.filename,
    inferredType: inferDocumentTypeFromFilename(file.filename),
    packetRole: inferPacketRole(file.filename, input.packetIntake),
    confidence: 0.62,
    cues: [`Filename signal from "${file.filename}"`],
  }));
  const presenceMatrix = buildPresenceMatrix(documentProfiles);
  const likelyBlockerCategories = buildLikelyBlockerCategories(
    documentProfiles,
    input.missingItems,
  );
  const recommendedNextActions = [
    input.pendingLiveAssets.length > 0
      ? `Review ${input.pendingLiveAssets[0]} first and decide accept or reject with a reason code.`
      : "Confirm the cleanest uploaded proof item before moving the packet forward.",
    input.missingItems.length > 0
      ? `Ask the office for ${input.missingItems[0].toLowerCase()} next so the packet does not stall in corrections.`
      : "Resolve any remaining extraction suggestions before calling the packet review-complete.",
  ].filter(Boolean);

  const unresolvedQuestions = [
    input.packetIntake?.suspectedApprovedExample
      ? ""
      : "Which uploaded file is the best approved-example packet?",
    input.packetIntake?.suspectedCorrectedExample
      ? ""
      : "Which uploaded file shows the clearest rejected or corrected example?",
    input.missingItems.length > 1
      ? `Which missing item matters first: ${input.missingItems.slice(0, 2).join(" or ")}?`
      : "",
  ].filter(Boolean);

  return {
    summary:
      input.packetIntake?.attachmentCount
        ? `${input.packetIntake.attachmentCount} packet example file(s) are in review for ${input.customer}. The current blocker is still ${input.blocker.toLowerCase()}, so the next step is to confirm which file is usable proof and which missing item should be chased next.`
        : `${input.customer} has review activity, but the packet still needs an operator decision before the next office action is clear.`,
    packetAssessments: [
      {
        label: "Current packet signal",
        findings: [
          input.blocker,
          input.pendingLiveAssets.length > 0
            ? `${input.pendingLiveAssets.length} live-upload file(s) still need proof review.`
            : "No live-upload proof is currently pending.",
        ],
        nextOfficeAction: recommendedNextActions[0] ?? "Open the job and confirm the next proof decision.",
      },
    ],
    recommendedNextActions,
    confidence: input.packetIntake?.attachmentCount ? 0.72 : 0.55,
    unresolvedQuestions,
    documentProfiles,
    presenceMatrix,
    likelyBlockerCategories,
    reminder:
      "Human must still accept or reject live proof. Copilot suggestions are preparation, not a filing or approval decision.",
    packetIntake: input.packetIntake,
  };
}

async function generateAiSummary(input: {
  customer: string;
  contractor: string;
  blocker: string;
  missingItems: string[];
  liveAssets: string[];
  pendingSuggestions: string[];
  packetIntake?: PacketIntakeSummary;
}) {
  const client = getClient();

  if (!client) {
    return null;
  }

  const response = await client.responses.parse({
    model: process.env.OPENAI_AUTOMATION_MODEL || "gpt-5-mini",
    input: [
      {
        role: "system",
        content:
          "Return a concise review-copilot summary for a rebate-packet operator. Stay grounded in the provided workflow data only.",
      },
      {
        role: "user",
        content: buildPrompt(input),
      },
    ],
    text: {
      format: zodTextFormat(reviewCopilotSchema, "review_copilot_summary"),
    },
  });

  if (!response.output_parsed) {
    return null;
  }

  return response.output_parsed as ReviewCopilotModelOutput;
}

export async function generateReviewCopilotSummary(
  jobId: string,
  options?: {
    targetId?: string;
    packetIntake?: PacketIntakeSummary;
  },
) {
  const [job, record] = await Promise.all([getEvaluatedJob(jobId), getJobRecord(jobId)]);

  if (!job || !record) {
    throw new Error("Job not found for review copilot generation.");
  }

  const assets = record.assets ?? [];
  const pendingLiveAssets = assets
    .filter((asset) => (asset.proofOrigin ?? "live_upload") === "live_upload")
    .map((asset) => `${asset.filename} (${asset.validationStatus ?? "pending_real_validation"})`);
  const pendingSuggestions = assets.flatMap((asset) =>
    asset.extractedFields
      .filter((field) => !field.disposition && !field.accepted)
      .map((field) => `${asset.filename}: ${field.field}`),
  );
  const missingItems = job.missingItems.map((item) => item.label);
  const fallback = buildDeterministicFallback({
    customer: job.customer,
    blocker: job.blocker,
    missingItems,
    pendingLiveAssets,
    packetIntake: options?.packetIntake,
  });

  let aiSummary: ReviewCopilotModelOutput | null = null;

  try {
    aiSummary = await generateAiSummary({
      customer: job.customer,
      contractor: job.contractor,
      blocker: job.blocker,
      missingItems,
      liveAssets: pendingLiveAssets,
      pendingSuggestions,
      packetIntake: options?.packetIntake,
    });
  } catch {
    aiSummary = null;
  }

  const summary: ReviewCopilotSummary = {
    jobId,
    targetId: options?.targetId ?? job.targetId,
    generatedAt: new Date().toISOString(),
    inputSummary: `Review copilot built from ${pendingLiveAssets.length} live asset(s), ${missingItems.length} missing item(s), and ${pendingSuggestions.length} pending extraction suggestion(s).`,
    summary: aiSummary?.summary ?? fallback.summary,
    packetAssessments: aiSummary?.packetAssessments ?? fallback.packetAssessments,
    recommendedNextActions:
      aiSummary?.recommendedNextActions ?? fallback.recommendedNextActions,
    confidence: aiSummary?.confidence ?? fallback.confidence,
    unresolvedQuestions: aiSummary?.unresolvedQuestions ?? fallback.unresolvedQuestions,
    documentProfiles: aiSummary?.documentProfiles ?? fallback.documentProfiles,
    presenceMatrix: aiSummary?.presenceMatrix ?? fallback.presenceMatrix,
    likelyBlockerCategories:
      aiSummary?.likelyBlockerCategories ?? fallback.likelyBlockerCategories,
    reminder: fallback.reminder,
    packetIntake: options?.packetIntake,
  };

  await saveReviewCopilotSummary(summary);
  return summary;
}
