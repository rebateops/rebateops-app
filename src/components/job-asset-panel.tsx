"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { buildDocumentRequestTemplate } from "@/lib/document-request-templates";
import {
  isAssetAwaitingValidation,
  isAssetRealAccepted,
  isAssetRealRejected,
  type AssetValidationReasonCode,
  type DocumentAsset,
} from "@/lib/rebate-records";

type JobAssetPanelProps = {
  jobId: string;
  initialAssets: DocumentAsset[];
};

export function JobAssetPanel({ jobId, initialAssets }: JobAssetPanelProps) {
  const router = useRouter();
  const [assets, setAssets] = useState(initialAssets);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSaving, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [classificationDrafts, setClassificationDrafts] = useState<Record<string, DocumentAsset["classification"]>>({});
  const [validationNoteDrafts, setValidationNoteDrafts] = useState<Record<string, string>>({});
  const [rejectionReasonDrafts, setRejectionReasonDrafts] = useState<Record<string, AssetValidationReasonCode | "">>({});
  const [activeFilter, setActiveFilter] = useState<"all" | "review" | "shared" | "suggestions">("all");
  const rejectionReasonOptions: Array<{ value: AssetValidationReasonCode; label: string }> = [
    { value: "missing_pages", label: "Missing pages" },
    { value: "unreadable_scan", label: "Unreadable scan" },
    { value: "wrong_customer", label: "Wrong customer" },
    { value: "wrong_contractor", label: "Wrong contractor" },
    { value: "partial_invoice", label: "Partial invoice" },
    { value: "no_proof_of_payment", label: "No proof of payment" },
    { value: "mismatched_address", label: "Mismatched address" },
    { value: "missing_signature", label: "Missing signature" },
    { value: "other", label: "Other" },
  ];
  function suggestionDisposition(field: DocumentAsset["extractedFields"][number]) {
    return field.disposition ?? (field.accepted ? "accepted" : "pending");
  }

  function hasPendingSuggestion(asset: DocumentAsset) {
    return asset.extractedFields.some((field) => suggestionDisposition(field) === "pending");
  }

  function pendingSuggestionCount(asset: DocumentAsset) {
    return asset.extractedFields.filter((field) => suggestionDisposition(field) === "pending").length;
  }

  function confirmAcceptLiveProof(asset: DocumentAsset) {
    const unresolvedCount = pendingSuggestionCount(asset);

    if (unresolvedCount === 0) {
      return true;
    }

    return window.confirm(
      `This file still has ${unresolvedCount} unreconciled extraction suggestion${unresolvedCount === 1 ? "" : "s"}. Accepting it as live proof will not apply those suggestions automatically.\n\nContinue anyway?`,
    );
  }

  const sortedAssets = [...assets].sort((left, right) => {
    const leftPriority =
      Number(left.source === "shared_upload") * 3 +
      Number(left.extractionStatus === "needs_review") * 2 +
      Number(isAssetAwaitingValidation(left)) * 2 +
      Number(hasPendingSuggestion(left));
    const rightPriority =
      Number(right.source === "shared_upload") * 3 +
      Number(right.extractionStatus === "needs_review") * 2 +
      Number(isAssetAwaitingValidation(right)) * 2 +
      Number(hasPendingSuggestion(right));

    if (leftPriority !== rightPriority) {
      return rightPriority - leftPriority;
    }

    return new Date(right.uploadedAt).getTime() - new Date(left.uploadedAt).getTime();
  });
  const sharedUploadsPendingReview = sortedAssets.filter(
    (asset) =>
      asset.source === "shared_upload" &&
      (asset.extractionStatus !== "parsed" ||
        isAssetAwaitingValidation(asset)),
  );
  const suggestionsPending = sortedAssets.filter((asset) =>
    hasPendingSuggestion(asset),
  ).length;
  const filteredAssets = sortedAssets.filter((asset) => {
    if (activeFilter === "review") {
      return (
        asset.extractionStatus !== "parsed" ||
        asset.classification === "unknown" ||
        isAssetAwaitingValidation(asset) ||
        isAssetRealRejected(asset)
      );
    }

    if (activeFilter === "shared") {
      return asset.source === "shared_upload";
    }

    if (activeFilter === "suggestions") {
      return hasPendingSuggestion(asset);
    }

    return true;
  });

  function uploadFile() {
    if (!selectedFile) {
      setError("Choose a file before uploading.");
      setMessage(null);
      return;
    }

    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.append("file", selectedFile);

        const response = await fetch(`/api/jobs/${jobId}/files`, {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to upload file.");
        }

        const payload = (await response.json()) as { job: { assets: DocumentAsset[] } };
        setAssets(payload.job.assets);
        setSelectedFile(null);
        setMessage("File uploaded and classified.");
        router.refresh();
      } catch (uploadError) {
        setError(uploadError instanceof Error ? uploadError.message : "Failed to upload file.");
      }
    });
  }

  function deleteAsset(assetId: string) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}/files/${assetId}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          const payload = (await response.json()) as { error?: string };
          throw new Error(payload.error || "Failed to delete file.");
        }

        setAssets((current) => current.filter((asset) => asset.id !== assetId));
        setMessage("File removed.");
        router.refresh();
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : "Failed to delete file.");
      }
    });
  }

  function acceptSuggestion(assetId: string, field: string) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            assetSuggestionAccept: {
              assetId,
              field,
            },
          }),
        });
        const payload = (await response.json()) as {
          error?: string;
          job?: { assets: DocumentAsset[] };
        };

        if (!response.ok) {
          throw new Error(payload.error || "Failed to accept suggestion.");
        }

        if (payload.job?.assets) {
          setAssets(payload.job.assets);
        }
        setMessage("Suggestion applied to the job draft.");
        router.refresh();
      } catch (acceptError) {
        setError(
          acceptError instanceof Error ? acceptError.message : "Failed to accept suggestion.",
        );
      }
    });
  }

  function acceptAllSuggestions(assetId: string) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            assetSuggestionAcceptAll: {
              assetId,
            },
          }),
        });
        const payload = (await response.json()) as {
          error?: string;
          job?: { assets: DocumentAsset[] };
        };

        if (!response.ok) {
          throw new Error(payload.error || "Failed to accept extracted suggestions.");
        }

        if (payload.job?.assets) {
          setAssets(payload.job.assets);
        }
        setMessage("All extracted suggestions from this file were applied to the job draft.");
        router.refresh();
      } catch (acceptError) {
        setError(
          acceptError instanceof Error
            ? acceptError.message
            : "Failed to accept extracted suggestions.",
        );
      }
    });
  }

  function runAiReview(assetId: string) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}/files/${assetId}/extract`, {
          method: "POST",
        });

        const payload = (await response.json()) as {
          error?: string;
          job?: { assets: DocumentAsset[] };
        };

        if (!response.ok || !payload.job) {
          throw new Error(payload.error || "Failed to run AI extraction.");
        }

        setAssets(payload.job.assets);
        setMessage("Targeted AI extraction finished. Suggestions are still manual-review only.");
        router.refresh();
      } catch (extractError) {
        setError(
          extractError instanceof Error ? extractError.message : "Failed to run AI extraction.",
        );
      }
    });
  }

  function formatDateTime(value: string) {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  }

  function classificationValue(asset: DocumentAsset) {
    return classificationDrafts[asset.id] ?? asset.classification;
  }

  function reclassifyAsset(assetId: string, classification: DocumentAsset["classification"]) {
    updateAssetReview(assetId, { classification }, "File classification updated.");
  }

  function updateAssetReview(
    assetId: string,
    patch: Partial<
      Pick<
        DocumentAsset,
        "classification" | "validationStatus" | "validationNote" | "validationReasonCode" | "proofOrigin"
      >
    >,
    successMessage: string,
  ) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}/files/${assetId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(patch),
        });

        const payload = (await response.json()) as { error?: string; job?: { assets: DocumentAsset[] } };

        if (!response.ok || !payload.job) {
          throw new Error(payload.error || "Failed to reclassify file.");
        }

        setAssets(payload.job.assets);
        setClassificationDrafts((current) => {
          const next = { ...current };
          delete next[assetId];
          return next;
        });
        setValidationNoteDrafts((current) => {
          const next = { ...current };
          delete next[assetId];
          return next;
        });
        setMessage(successMessage);
        router.refresh();
      } catch (reclassifyError) {
        setError(
          reclassifyError instanceof Error ? reclassifyError.message : "Failed to update file review.",
        );
      }
    });
  }

  function reviewSuggestion(
    assetId: string,
    field: string,
    disposition: "accepted" | "rejected" | "ignored",
  ) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            assetSuggestionDisposition: {
              assetId,
              field,
              disposition,
            },
          }),
        });

        const payload = (await response.json()) as { error?: string; job?: { assets: DocumentAsset[] } };

        if (!response.ok || !payload.job) {
          throw new Error(payload.error || "Failed to review extracted suggestion.");
        }

        setAssets(payload.job.assets);
        setMessage(`Suggestion marked ${disposition.replaceAll("_", " ")}.`);
        router.refresh();
      } catch (reviewError) {
        setError(
          reviewError instanceof Error ? reviewError.message : "Failed to review suggestion.",
        );
      }
    });
  }

  function validationLabel(asset: DocumentAsset) {
    if (isAssetRealAccepted(asset)) {
      return "real-doc proof";
    }

    if (isAssetRealRejected(asset)) {
      return "real-doc rejected";
    }

    if (isAssetAwaitingValidation(asset)) {
      return "awaiting validation";
    }

    return asset.proofOrigin === "demo_seed" ? "demo seed" : "awaiting proof review";
  }

  return (
    <article
      id="job-asset-panel"
      className="glass-panel rounded-[1.75rem] p-6"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
        Uploaded files
      </p>
      <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
        Upload real packet files, review deterministic classifications, and optionally run
        targeted AI extraction. Nothing writes into the job draft unless an operator accepts
        a suggestion field by field.
      </p>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Uploaded files
          </p>
          <p className="font-display mt-2 text-4xl leading-none">{assets.length}</p>
        </div>
        <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Shared uploads to review
          </p>
          <p className="font-display mt-2 text-4xl leading-none">{sharedUploadsPendingReview.length}</p>
        </div>
        <div className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4">
          <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
            Suggestions pending
          </p>
          <p className="font-display mt-2 text-4xl leading-none">{suggestionsPending}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {[
          ["all", "All files"],
          ["review", "Needs review"],
          ["shared", "Shared uploads"],
          ["suggestions", "Pending suggestions"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setActiveFilter(value as "all" | "review" | "shared" | "suggestions")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              activeFilter === value
                ? "bg-[color:var(--foreground)] text-white"
                : "border border-black/[0.10] text-[color:var(--foreground)] hover:border-black/[0.20]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-3 md:flex-row">
        <input
          type="file"
          onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
          className="w-full rounded-2xl border border-black/[0.08] bg-white/[0.75] px-4 py-3 text-sm"
        />
        <button
          type="button"
          onClick={uploadFile}
          disabled={isSaving}
          className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Uploading..." : "Upload file"}
        </button>
      </div>

      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}
      {error ? (
        <p className="mt-4 rounded-[1rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      ) : null}

      <div className="mt-6 space-y-4">
        {filteredAssets.length === 0 ? (
          <p className="text-sm text-[color:var(--muted)]">No files match this filter yet.</p>
        ) : (
          filteredAssets.map((asset) => (
            <div
              key={asset.id}
              className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] p-4"
            >
              {(() => {
                const requestTemplate =
                  isAssetRealAccepted(asset) || isAssetAwaitingValidation(asset)
                    ? null
                    : buildDocumentRequestTemplate({
                        filename: asset.filename,
                        classification: asset.classification,
                        validationStatus: asset.validationStatus,
                        validationNote: asset.validationNote,
                        proofOrigin: asset.proofOrigin,
                      });

                return (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[color:var(--foreground)]">
                            {asset.filename}
                          </p>
                          {asset.source === "shared_upload" ? (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                              shared upload
                            </span>
                          ) : null}
                          {asset.extractionStatus === "needs_review" ? (
                            <span className="rounded-full bg-[rgba(255,214,195,0.55)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                              review first
                            </span>
                          ) : null}
                          <span className="rounded-full border border-black/[0.10] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--foreground)]">
                            {validationLabel(asset)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                          {asset.classification.replaceAll("_", " ")} · {asset.extractionStatus.replaceAll("_", " ")} · uploaded {formatDateTime(asset.uploadedAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`/api/jobs/${jobId}/files/${asset.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          Open file
                        </a>
                        <button
                          type="button"
                          onClick={() => deleteAsset(asset.id)}
                          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {asset.source === "shared_upload" ? (
                      <p className="mt-3 rounded-[0.9rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                        This file came from a contractor-facing secure upload link. Review it before the request falls off the queue.
                      </p>
                    ) : null}

                    {asset.importSourceLabel ? (
                      <p className="mt-3 rounded-[0.9rem] border border-black/[0.08] bg-white/[0.62] px-4 py-3 text-sm text-[color:var(--muted)]">
                        Source: {asset.importSourceLabel}
                      </p>
                    ) : null}

                    {pendingSuggestionCount(asset) > 0 ? (
                      <p className="mt-3 rounded-[0.9rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                        {pendingSuggestionCount(asset)} extracted suggestion{pendingSuggestionCount(asset) === 1 ? "" : "s"} still need review before this file feels fully reconciled.
                      </p>
                    ) : null}

                    {asset.proofOrigin === "demo_seed" ? (
                      <p className="mt-3 rounded-[0.9rem] border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
                        This file is demo-seeded proof and should not be treated as validated real contractor paperwork.
                      </p>
                    ) : null}

                    {requestTemplate ? (
                      <div className="mt-3 rounded-[0.9rem] border border-teal-200 bg-teal-50 px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-800">
                          Suggested contractor follow-up
                        </p>
                        <p className="mt-2 text-sm font-semibold text-teal-950">
                          {requestTemplate.title}
                        </p>
                        <p className="mt-2 text-sm leading-7 text-teal-900">
                          {requestTemplate.operatorReason}
                        </p>
                        <p className="mt-2 text-sm leading-7 text-teal-900">
                          {requestTemplate.requestText}
                        </p>
                        <a
                          href="#job-upload-request-panel"
                          className="mt-3 inline-flex rounded-full border border-teal-300 px-4 py-2 text-sm font-semibold text-teal-900 transition hover:border-teal-400"
                        >
                          Open request panel
                        </a>
                      </div>
                    ) : null}

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => runAiReview(asset.id)}
                        disabled={isSaving || !asset.extractedText}
                        className="rounded-full bg-[color:var(--foreground)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Run AI review
                      </button>
                      {!asset.extractedText ? (
                        <p className="text-sm text-[color:var(--muted)]">
                          No extractable text is available yet for AI review.
                        </p>
                      ) : null}
                      {asset.proofOrigin !== "demo_seed" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirmAcceptLiveProof(asset)) {
                                return;
                              }

                              updateAssetReview(
                                asset.id,
                                {
                                  validationStatus: "real_accepted",
                                  validationNote:
                                    validationNoteDrafts[asset.id]?.trim() || undefined,
                                },
                                "Asset now counts as accepted live proof.",
                              );
                            }}
                            disabled={isSaving}
                            className="rounded-full border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:border-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {pendingSuggestionCount(asset) > 0
                              ? `Accept live proof (${pendingSuggestionCount(asset)} unresolved)`
                              : "Accept live proof"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAssetReview(
                                asset.id,
                                {
                                  validationStatus: "real_rejected",
                                  validationReasonCode:
                                    rejectionReasonDrafts[asset.id] || undefined,
                                  validationNote:
                                    validationNoteDrafts[asset.id]?.trim() || undefined,
                                },
                                "Asset marked as rejected for live proof.",
                              )
                            }
                            disabled={isSaving || !rejectionReasonDrafts[asset.id]}
                            className="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-800 transition hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Reject live proof
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAssetReview(
                                asset.id,
                                {
                                  validationStatus: "pending_real_validation",
                                  validationNote:
                                    validationNoteDrafts[asset.id]?.trim() || undefined,
                                },
                                "Asset returned to pending live validation.",
                              )
                            }
                            disabled={isSaving}
                            className="rounded-full border border-amber-200 px-4 py-2 text-sm font-semibold text-amber-800 transition hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Keep pending
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            updateAssetReview(
                              asset.id,
                              { validationStatus: "demo_only" },
                              "Demo asset kept out of real-doc proof counts.",
                            )
                          }
                          disabled={isSaving}
                          className="rounded-full border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-800 transition hover:border-sky-300 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Keep demo-only
                        </button>
                      )}
                      {asset.proofOrigin !== "demo_seed" ? (
                        <button
                          type="button"
                          onClick={() => acceptAllSuggestions(asset.id)}
                          disabled={isSaving || !hasPendingSuggestion(asset)}
                          className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Apply all suggestions
                        </button>
                      ) : null}
                    </div>

                    {asset.proofOrigin !== "demo_seed" ? (
                      <div className="mt-4 grid gap-3 rounded-[0.9rem] border border-black/[0.08] bg-white/[0.62] px-4 py-3 md:grid-cols-[1.1fr,1.4fr]">
                        <label className="text-sm font-medium text-[color:var(--foreground)]">
                          Rejection reason
                          <select
                            value={rejectionReasonDrafts[asset.id] ?? asset.validationReasonCode ?? ""}
                            onChange={(event) =>
                              setRejectionReasonDrafts((current) => ({
                                ...current,
                                [asset.id]: event.target.value as AssetValidationReasonCode | "",
                              }))
                            }
                            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm outline-none"
                          >
                            <option value="">Choose a rejection code if needed</option>
                            {rejectionReasonOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-sm font-medium text-[color:var(--foreground)]">
                          Review note
                          <textarea
                            value={validationNoteDrafts[asset.id] ?? asset.validationNote ?? ""}
                            onChange={(event) =>
                              setValidationNoteDrafts((current) => ({
                                ...current,
                                [asset.id]: event.target.value,
                              }))
                            }
                            rows={3}
                            className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm outline-none"
                            placeholder="Capture what was missing, unclear, or accepted."
                          />
                        </label>
                      </div>
                    ) : null}

                    <div className="mt-4 flex flex-col gap-3 rounded-[0.9rem] border border-black/[0.08] bg-white/[0.62] px-4 py-3 md:flex-row md:items-end">
                      <label className="flex-1 text-sm font-medium text-[color:var(--foreground)]">
                        Classification
                        <select
                          value={classificationValue(asset)}
                          onChange={(event) =>
                            setClassificationDrafts((current) => ({
                              ...current,
                              [asset.id]: event.target.value as DocumentAsset["classification"],
                            }))
                          }
                          className="mt-2 w-full rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-sm outline-none"
                        >
                          <option value="invoice">Invoice</option>
                          <option value="utility_bill">Utility bill</option>
                          <option value="install_notes">Install notes</option>
                          <option value="proof_of_payment">Proof of payment</option>
                          <option value="equipment_proof">Equipment proof</option>
                          <option value="correction_notice">Correction notice</option>
                          <option value="unknown">Unknown</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        onClick={() => reclassifyAsset(asset.id, classificationValue(asset))}
                        disabled={isSaving || classificationValue(asset) === asset.classification}
                        className="rounded-full border border-black/[0.10] px-4 py-2 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Save classification
                      </button>
                    </div>

                    {asset.aiSummary ? (
                      <div className="mt-4 rounded-[0.9rem] border border-[color:var(--accent)]/20 bg-[rgba(255,214,195,0.28)] px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--accent)]">
                          AI summary
                        </p>
                        <p className="mt-2 text-sm leading-7 text-[color:var(--foreground)]">
                          {asset.aiSummary}
                        </p>
                      </div>
                    ) : null}

                    {asset.aiReviewError ? (
                      <p className="mt-4 rounded-[0.9rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                        {asset.aiReviewError}
                      </p>
                    ) : null}

                    {asset.extractedFields.length > 0 ? (
                      <div className="mt-4 space-y-3">
                        {asset.extractedFields.map((field) => (
                          <div
                            key={`${asset.id}-${field.field}`}
                            className="rounded-[0.9rem] border border-black/[0.08] bg-white/[0.62] px-4 py-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm text-[color:var(--foreground)]">
                                  <span className="font-semibold">{field.field}</span>: {field.value}
                                </p>
                                <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                                  {(field.source ?? "deterministic").replaceAll("_", " ")}
                                  {typeof field.confidence === "number"
                                    ? ` · ${Math.round(field.confidence * 100)}% confidence`
                                    : ""}
                                  {` · ${suggestionDisposition(field)}`}
                                </p>
                                {field.rationale ? (
                                  <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                                    {field.rationale}
                                  </p>
                                ) : null}
                                {field.note ? (
                                  <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                                    Review note: {field.note}
                                  </p>
                                ) : null}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={suggestionDisposition(field) === "accepted" || isSaving}
                                  onClick={() => acceptSuggestion(asset.id, field.field)}
                                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                                    suggestionDisposition(field) === "accepted"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-[color:var(--foreground)] text-white hover:opacity-90"
                                  }`}
                                >
                                  {suggestionDisposition(field) === "accepted" ? "Accepted" : "Apply"}
                                </button>
                                <button
                                  type="button"
                                  disabled={suggestionDisposition(field) === "rejected" || isSaving}
                                  onClick={() => reviewSuggestion(asset.id, field.field, "rejected")}
                                  className="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-800 transition hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  disabled={suggestionDisposition(field) === "ignored" || isSaving}
                                  onClick={() => reviewSuggestion(asset.id, field.field, "ignored")}
                                  className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Ignore
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 text-sm text-[color:var(--muted)]">
                        No structured suggestions yet. The file is still attached to the job for review.
                      </p>
                    )}
                  </>
                );
              })()}
            </div>
          ))
        )}
      </div>
    </article>
  );
}
