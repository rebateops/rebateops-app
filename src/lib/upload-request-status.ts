import type { CommunicationSendState } from "./rebate-records";

export type UploadRequestLifecycle =
  | "needs_send"
  | "waiting_on_recipient"
  | "delivery_issue"
  | "upload_received_unreviewed"
  | "under_review"
  | "partially_resolved"
  | "fulfilled";

type RequestSignal =
  | "utility_bill"
  | "proof_of_payment"
  | "install_notes"
  | "invoice"
  | "equipment_details"
  | "correction_notice";

export type UploadRequestStatus = {
  id: UploadRequestLifecycle;
  label: string;
  shortLabel: string;
  description: string;
  badgeClassName: string;
};

type SharedUploadStatus = {
  label: string;
  description: string;
  badgeClassName: string;
  buttonLabel: string;
  helperText: string;
};

export type RequestProgress = {
  requestedSignals: RequestSignal[];
  satisfiedSignals: RequestSignal[];
  resolution: "none" | "partial" | "fulfilled";
};

export type UploadRequestAssetSnapshot = {
  classification:
    | "invoice"
    | "utility_bill"
    | "install_notes"
    | "proof_of_payment"
    | "equipment_proof"
    | "correction_notice"
    | "unknown";
  validationStatus:
    | "demo_only"
    | "pending_real_validation"
    | "real_accepted"
    | "real_rejected";
  aiReviewedAt?: string;
};

const requestSignalMatchers: Array<{ signal: RequestSignal; patterns: string[] }> = [
  {
    signal: "utility_bill",
    patterns: ["utility", "bill", "comed", "nicor", "account proof"],
  },
  {
    signal: "proof_of_payment",
    patterns: ["payment", "paid", "receipt", "proof of payment"],
  },
  {
    signal: "install_notes",
    patterns: ["install note", "scope", "tech note"],
  },
  {
    signal: "invoice",
    patterns: ["invoice", "itemized"],
  },
  {
    signal: "equipment_details",
    patterns: ["equipment", "model", "serial", "ahri"],
  },
  {
    signal: "correction_notice",
    patterns: ["correction", "rejection", "notice"],
  },
];

function signalIsSatisfied(signal: RequestSignal, assets: UploadRequestAssetSnapshot[]) {
  return assets.some((asset) => {
    if (asset.validationStatus !== "real_accepted") {
      return false;
    }

    if (signal === "utility_bill") {
      return asset.classification === "utility_bill";
    }

    if (signal === "proof_of_payment") {
      return asset.classification === "proof_of_payment";
    }

    if (signal === "install_notes") {
      return asset.classification === "install_notes";
    }

    if (signal === "invoice") {
      return asset.classification === "invoice";
    }

    if (signal === "equipment_details") {
      return asset.classification === "equipment_proof";
    }

    return asset.classification === "correction_notice";
  });
}

export function getUploadRequestProgress(
  requestedItem: string | undefined,
  assets: UploadRequestAssetSnapshot[],
): RequestProgress {
  if (!requestedItem) {
    return {
      requestedSignals: [],
      satisfiedSignals: [],
      resolution: "none",
    };
  }

  const value = requestedItem.toLowerCase();
  const requestedSignals = requestSignalMatchers
    .filter((matcher) => matcher.patterns.some((pattern) => value.includes(pattern)))
    .map((matcher) => matcher.signal);
  const uniqueRequestedSignals = [...new Set(requestedSignals)];
  const satisfiedSignals = uniqueRequestedSignals.filter((signal) => signalIsSatisfied(signal, assets));

  if (uniqueRequestedSignals.length === 0) {
    return {
      requestedSignals: [],
      satisfiedSignals: [],
      resolution: "none",
    };
  }

  if (satisfiedSignals.length === 0) {
    return {
      requestedSignals: uniqueRequestedSignals,
      satisfiedSignals,
      resolution: "none",
    };
  }

  if (satisfiedSignals.length === uniqueRequestedSignals.length) {
    return {
      requestedSignals: uniqueRequestedSignals,
      satisfiedSignals,
      resolution: "fulfilled",
    };
  }

  return {
    requestedSignals: uniqueRequestedSignals,
    satisfiedSignals,
    resolution: "partial",
  };
}

export function getUploadRequestStatus(input: {
  lastUsedAt?: string | null;
  sendState?: CommunicationSendState | null;
  requestedItem?: string;
  linkedAssets?: UploadRequestAssetSnapshot[];
}): UploadRequestStatus {
  const linkedAssets = input.linkedAssets ?? [];
  const requestProgress = getUploadRequestProgress(input.requestedItem, linkedAssets);

  if (requestProgress.resolution === "fulfilled") {
    return {
      id: "fulfilled",
      label: "Request fulfilled",
      shortLabel: "fulfilled",
      description: "The requested items are now reflected in the packet data, so this upload request has been satisfied.",
      badgeClassName: "bg-emerald-100 text-emerald-800",
    };
  }

  if (requestProgress.resolution === "partial") {
    return {
      id: "partially_resolved",
      label: "Partially resolved",
      shortLabel: "partial",
      description: "The latest upload resolved part of the request, but additional requested items still need review or follow-up.",
      badgeClassName: "bg-[rgba(255,214,195,0.55)] text-[color:var(--foreground)]",
    };
  }

  if (input.lastUsedAt) {
    const hasReviewedLinkedAsset = linkedAssets.some(
      (asset) =>
        asset.validationStatus !== "pending_real_validation" || Boolean(asset.aiReviewedAt),
    );

    return {
      id: hasReviewedLinkedAsset ? "under_review" : "upload_received_unreviewed",
      label: hasReviewedLinkedAsset ? "Under review" : "Upload received",
      shortLabel: hasReviewedLinkedAsset ? "under review" : "received",
      description: hasReviewedLinkedAsset
        ? "A file was uploaded through this secure request and is now in active office review for this specific request."
        : "A file was uploaded through this secure request and is waiting for office review to start on this specific request.",
      badgeClassName: "bg-emerald-100 text-emerald-800",
    };
  }

  if (input.sendState === "failed") {
    return {
      id: "delivery_issue",
      label: "Delivery issue",
      shortLabel: "delivery issue",
      description: "The request hit a send problem and should be corrected before the team expects a response.",
      badgeClassName: "bg-rose-100 text-rose-800",
    };
  }

  if (input.sendState === "manual" || input.sendState === "sent") {
    return {
      id: "waiting_on_recipient",
      label: "Waiting on recipient",
      shortLabel: "waiting",
      description: "The request has been sent or handled manually and is now waiting on the contractor-side upload.",
      badgeClassName: "bg-amber-100 text-amber-800",
    };
  }

  return {
    id: "needs_send",
    label: "Needs send",
    shortLabel: "needs send",
    description: "The request exists, but the operator still needs to send or finalize the outreach draft.",
    badgeClassName: "bg-slate-200 text-slate-700",
  };
}

export function getSharedUploadStatus(input: {
  lastUsedAt?: string | null;
  requestStatus: UploadRequestStatus;
}): SharedUploadStatus {
  if (input.requestStatus.id === "fulfilled") {
    return {
      label: "Request fulfilled",
      description:
        "The requested item is already reflected in the packet data. Only upload again if you need to replace or add supporting material.",
      badgeClassName: "bg-emerald-100 text-emerald-800",
      buttonLabel: "Upload additional file",
      helperText:
        "This request is already fulfilled in the packet workflow. A new file will be attached as an extra supporting upload for operator review.",
    };
  }

  if (input.requestStatus.id === "partially_resolved") {
    return {
      label: "Partially resolved",
      description:
        "Part of the requested information is already reflected, but the request is not fully satisfied yet.",
      badgeClassName: "bg-[rgba(255,214,195,0.55)] text-[color:var(--foreground)]",
      buttonLabel: "Upload remaining file",
      helperText:
        "This request is only partially resolved. Upload the remaining requested material and it will be attached for operator review without overwriting packet data automatically.",
    };
  }

  if (
    input.requestStatus.id === "upload_received_unreviewed" ||
    input.requestStatus.id === "under_review"
  ) {
    return {
      label:
        input.requestStatus.id === "under_review" ? "Under review" : "Upload received",
      description:
        input.requestStatus.id === "under_review"
          ? "We received a file through this secure link and the office is actively reviewing it against this request now."
          : "We already received a file through this secure link and the office has it queued for review against this request.",
      badgeClassName: "bg-emerald-100 text-emerald-800",
      buttonLabel: "Upload update",
      helperText:
        "A new file will be attached to this same request for operator review. It will not overwrite packet data automatically.",
    };
  }

  return {
    label: "Awaiting upload",
    description:
      "This secure request is still open and waiting on the requested document so the packet can keep moving.",
    badgeClassName: "bg-amber-100 text-amber-800",
    buttonLabel: "Upload file",
    helperText:
      "Upload the requested file directly to this job. It will be attached for operator review and will never overwrite packet data automatically.",
  };
}
