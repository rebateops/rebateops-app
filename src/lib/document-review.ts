import {
  isAssetAwaitingValidation,
  normalizeAssetValidationStatus,
} from "./rebate-records";
import { listEvaluatedJobs } from "./rebate-store";

export type DocumentReviewRow = {
  jobId: string;
  customer: string;
  contractor: string;
  assignee: string;
  team: string;
  nextTouchAt: string;
  targetId?: string;
  targetName?: string;
  status: string;
  readinessScore: number;
  assetId: string;
  filename: string;
  classification: string;
  extractionStatus: string;
  source: string;
  proofOrigin: string;
  importSourceLabel?: string;
  validationStatus: string;
  validationNote?: string;
  uploadedAt: string;
  aiReviewedAt?: string;
  aiReviewError?: string;
  suggestionsPending: number;
  correctionNotice: boolean;
  pendingOperatorDecision: boolean;
  priorityScore: number;
  priorityLabel: string;
  detailHref: string;
  fileHref: string;
};

export type DocumentReviewFilter =
  | "all"
  | "real_docs"
  | "demo_only"
  | "pending_validation"
  | "rejected"
  | "ai_issues"
  | "corrections"
  | "pending";

export async function listDocumentReviewQueue(filter: DocumentReviewFilter = "all") {
  const jobs = await listEvaluatedJobs();

  const rows = jobs
    .flatMap((job) =>
      job.assets.map((asset) => {
        const suggestionsPending = asset.extractedFields.filter(
          (field) => !field.disposition && !field.accepted,
        ).length;
        const priorityScore =
          Number(asset.source === "shared_upload") * 4 +
          Number(asset.extractionStatus === "needs_review") * 3 +
          Number(asset.classification === "unknown") * 2 +
          Number(isAssetAwaitingValidation(asset)) * 2 +
          Number(suggestionsPending > 0);

        const priorityLabel =
          priorityScore >= 6 ? "review now" : priorityScore >= 4 ? "high" : "queued";

        return {
          jobId: job.id,
          customer: job.customer,
          contractor: job.contractor,
          assignee: job.ownership.assignedTo,
          team: job.ownership.team,
          nextTouchAt: job.ownership.nextTouchAt,
          targetId: job.targetId,
          targetName: job.targetName,
          status: job.status,
          readinessScore: job.readinessScore,
          assetId: asset.id,
          filename: asset.filename,
          classification: asset.classification,
          extractionStatus: asset.extractionStatus,
          source: asset.source,
          proofOrigin: asset.proofOrigin ?? "live_upload",
          importSourceLabel: asset.importSourceLabel,
          validationStatus: normalizeAssetValidationStatus(asset.validationStatus),
          validationNote: asset.validationNote,
          uploadedAt: asset.uploadedAt,
          aiReviewedAt: asset.aiReviewedAt,
          aiReviewError: asset.aiReviewError,
          suggestionsPending,
          correctionNotice: asset.classification === "correction_notice",
          pendingOperatorDecision:
            suggestionsPending > 0 ||
            asset.classification === "unknown" ||
            isAssetAwaitingValidation(asset),
          priorityScore,
          priorityLabel,
          detailHref: `/ops/jobs/${job.id}`,
          fileHref: `/api/jobs/${job.id}/files/${asset.id}`,
        } satisfies DocumentReviewRow;
      }),
    )
    .filter(
      (row) =>
        row.extractionStatus !== "parsed" ||
        row.classification === "unknown" ||
        row.suggestionsPending > 0 ||
        Boolean(row.aiReviewError) ||
        (row.proofOrigin === "live_upload" && row.validationStatus === "pending_real_validation") ||
        row.validationStatus === "real_rejected",
    )
    .sort((left, right) => {
      if (left.priorityScore !== right.priorityScore) {
        return right.priorityScore - left.priorityScore;
      }

      return new Date(right.uploadedAt).getTime() - new Date(left.uploadedAt).getTime();
    });

  if (filter === "real_docs") {
    return rows.filter((row) => row.proofOrigin === "live_upload");
  }

  if (filter === "demo_only") {
    return rows.filter((row) => row.validationStatus === "demo_only");
  }

  if (filter === "pending_validation") {
    return rows.filter((row) => row.validationStatus === "pending_real_validation");
  }

  if (filter === "rejected") {
    return rows.filter((row) => row.validationStatus === "real_rejected");
  }

  if (filter === "ai_issues") {
    return rows.filter((row) => Boolean(row.aiReviewError));
  }

  if (filter === "corrections") {
    return rows.filter((row) => row.correctionNotice);
  }

  if (filter === "pending") {
    return rows.filter((row) => row.pendingOperatorDecision);
  }

  return rows;
}

export function buildDocumentReviewNextAction(row: DocumentReviewRow) {
  if (row.validationStatus === "real_rejected") {
    return {
      title: "Request a corrected replacement",
      detail:
        "This file is already rejected. Confirm the reason is specific, then send the contractor request for a corrected replacement before doing anything else.",
      cue: "Reject reason must stay explicit and customer-actionable.",
    };
  }

  if (row.validationStatus === "pending_real_validation") {
    return {
      title: "Choose accept or reject",
      detail:
        "This live-uploaded file is waiting on a proof decision. Accept it only if the file is usable as real proof. Reject it only with a reason code the office can act on.",
      cue: "Rejecting a live file requires a reason code.",
    };
  }

  if (row.classification === "unknown") {
    return {
      title: "Classify the file first",
      detail:
        "Set the document type before trusting extraction output or sending a follow-up. The rest of the review flow depends on a clean classification.",
      cue: "Unknown docs should not move forward as proof yet.",
    };
  }

  if (row.suggestionsPending > 0) {
    return {
      title: "Resolve the extraction suggestions",
      detail:
        "Review the extracted fields and decide what to accept or ignore so the job draft does not silently drift away from the source document.",
      cue: `${row.suggestionsPending} extracted suggestion${row.suggestionsPending === 1 ? "" : "s"} still needs an operator decision.`,
    };
  }

  if (row.aiReviewError) {
    return {
      title: "Review the file manually",
      detail:
        "AI review did not finish cleanly. Open the job, inspect the file directly, and make the validation decision without waiting on automation.",
      cue: "Do not assume the extraction output is trustworthy here.",
    };
  }

  return {
    title: "Open the job and clear the queue item",
    detail:
      "This file is still in the review board because it needs an operator decision before the packet can move forward cleanly.",
    cue: "Use the job review surface to finish the decision.",
  };
}
