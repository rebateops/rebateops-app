export type WorkflowStatus =
  | "intake_started"
  | "awaiting_docs"
  | "invoice_incomplete"
  | "identity_mismatch"
  | "ready_for_packet"
  | "submitted"
  | "needs_correction"
  | "approved";

export type MissingItem = {
  code: string;
  label: string;
  owner: "office" | "tech" | "homeowner" | "utility";
  severity: "high" | "medium" | "low";
  note: string;
};

export type PacketDraft = {
  accountHolder: string;
  installAddress: string;
  utilityTerritory: string;
  installDate: string;
  contractorName: string;
  contractorPhone: string;
  equipmentType: string;
  manufacturer: string;
  modelNumber: string;
  serialNumber: string;
  installedCost: string;
  itemizedInvoice: boolean;
  installNotes: boolean;
  utilityBill: boolean;
  proofOfPayment: boolean;
  customerSignature: boolean;
  accountMatchConfirmed: boolean;
  tenantOccupied: boolean;
  landlordAuthorization: boolean;
  correctionNotice: boolean;
};

export type PacketEvaluation = {
  readinessScore: number;
  status: WorkflowStatus;
  missingItems: MissingItem[];
  docsOnHand: string[];
  blocker: string;
};

type RequiredTextField = {
  field: keyof PacketDraft;
  label: string;
  owner: MissingItem["owner"];
  note: string;
};

const requiredTextFields: RequiredTextField[] = [
  {
    field: "accountHolder",
    label: "Account holder name is missing",
    owner: "homeowner",
    note: "The packet needs the utility account holder name before review can begin.",
  },
  {
    field: "installAddress",
    label: "Install address is missing",
    owner: "homeowner",
    note: "Reviewer-ready packets need a complete install address tied to the utility record.",
  },
  {
    field: "installDate",
    label: "Install date is missing",
    owner: "office",
    note: "The install date is required to calculate submission timing and packet completeness.",
  },
  {
    field: "contractorName",
    label: "Contractor name is missing",
    owner: "office",
    note: "Public invoice guidance expects the installing contractor to be clearly identified.",
  },
  {
    field: "contractorPhone",
    label: "Contractor phone is missing",
    owner: "office",
    note: "Reviewer-ready invoices should include contact details for the installer.",
  },
  {
    field: "manufacturer",
    label: "Equipment manufacturer is missing",
    owner: "tech",
    note: "Equipment make is required before the packet can be checked for measure fit.",
  },
  {
    field: "modelNumber",
    label: "Model number is missing",
    owner: "tech",
    note: "Model details are needed before the office can prep the packet with confidence.",
  },
  {
    field: "installedCost",
    label: "Installed cost is missing",
    owner: "office",
    note: "Installed cost is a core invoice field for packet review and rebate calculations.",
  },
];

function isBlank(value: string) {
  return value.trim().length === 0;
}

function parseMoney(value: string) {
  const normalized = value.replace(/[^0-9.]/g, "");
  if (!normalized) {
    return Number.NaN;
  }

  return Number.parseFloat(normalized);
}

function pushMissing(
  items: MissingItem[],
  code: string,
  label: string,
  owner: MissingItem["owner"],
  severity: MissingItem["severity"],
  note: string,
) {
  items.push({ code, label, owner, severity, note });
}

export function getDocsOnHand(draft: PacketDraft) {
  const docs: string[] = [];

  if (draft.itemizedInvoice) {
    docs.push("invoice");
  }

  if (draft.installNotes) {
    docs.push("install notes");
  }

  if (!isBlank(draft.manufacturer) || !isBlank(draft.modelNumber)) {
    docs.push("equipment details");
  }

  if (draft.utilityBill) {
    docs.push("utility bill");
  }

  if (draft.proofOfPayment) {
    docs.push("proof of payment");
  }

  if (draft.customerSignature) {
    docs.push("customer signature");
  }

  if (draft.landlordAuthorization) {
    docs.push("landlord authorization");
  }

  if (draft.correctionNotice) {
    docs.push("correction notice");
  }

  return docs;
}

export function evaluatePacketDraft(draft: PacketDraft): PacketEvaluation {
  const missingItems: MissingItem[] = [];

  requiredTextFields.forEach((field) => {
    const value = draft[field.field];
    if (typeof value === "string" && isBlank(value)) {
      pushMissing(
        missingItems,
        String(field.field),
        field.label,
        field.owner,
        "high",
        field.note,
      );
    }
  });

  if (!draft.itemizedInvoice) {
    pushMissing(
      missingItems,
      "invoice_itemization",
      "Itemized invoice is missing",
      "office",
      "high",
      "The packet cannot move into review until the invoice is itemized enough for validation.",
    );
  }

  if (!draft.installNotes) {
    pushMissing(
      missingItems,
      "install_notes",
      "Install notes are missing",
      "tech",
      "medium",
      "Install notes help the office explain field conditions and correction loops.",
    );
  }

  if (!draft.utilityBill) {
    pushMissing(
      missingItems,
      "utility_bill",
      "Utility bill or account proof is missing",
      "homeowner",
      "medium",
      "We need the utility record before we can confirm account-holder and address matching.",
    );
  }

  if (draft.utilityBill && !draft.accountMatchConfirmed) {
    pushMissing(
      missingItems,
      "identity_mismatch",
      "Account-holder or address match is not confirmed",
      "office",
      "high",
      "Treat name and address matching as manual review until Nicor tolerances are clearer.",
    );
  }

  if (!draft.proofOfPayment) {
    pushMissing(
      missingItems,
      "proof_of_payment",
      "Proof of payment is missing",
      "homeowner",
      "medium",
      "Payment proof remains a common packet delay point in public rebate guidance.",
    );
  }

  if (!draft.customerSignature) {
    pushMissing(
      missingItems,
      "customer_signature",
      "Customer signature is missing",
      "homeowner",
      "medium",
      "Collected signatures reduce correction loops and unclear authorization states.",
    );
  }

  if (draft.tenantOccupied && !draft.landlordAuthorization) {
    pushMissing(
      missingItems,
      "landlord_authorization",
      "Landlord authorization is missing",
      "homeowner",
      "high",
      "Tenant-occupied installs should stay in manual review until landlord authorization is attached.",
    );
  }

  if (isBlank(draft.serialNumber)) {
    pushMissing(
      missingItems,
      "serial_number",
      "Serial number not captured",
      "tech",
      "low",
      "Public guidance is ambiguous here, so keep this as a low-severity manual review cue in v1.",
    );
  }

  const installedCost = parseMoney(draft.installedCost);
  if (!Number.isNaN(installedCost) && installedCost <= 0) {
    pushMissing(
      missingItems,
      "installed_cost_invalid",
      "Installed cost must be greater than zero",
      "office",
      "high",
      "Invalid invoice totals should block packet prep until corrected.",
    );
  }

  let status: WorkflowStatus = "ready_for_packet";

  if (draft.correctionNotice) {
    status = "needs_correction";
  } else if (missingItems.some((item) => item.code === "identity_mismatch")) {
    status = "identity_mismatch";
  } else if (
    missingItems.some((item) =>
      ["invoice_itemization", "contractorName", "contractorPhone", "installedCost"].includes(
        item.code,
      ),
    )
  ) {
    status = "invoice_incomplete";
  } else if (missingItems.length > 0) {
    status = "awaiting_docs";
  }

  const docsOnHand = getDocsOnHand(draft);
  const readinessScore = Math.max(0, 100 - missingItems.length * 12);

  const blockerByStatus: Record<WorkflowStatus, string> = {
    intake_started: "The job exists but the packet rules have not been evaluated yet.",
    awaiting_docs: "The packet is missing supporting documents before it can move to review.",
    invoice_incomplete:
      "The invoice or installer details are not complete enough for reviewer-ready packet prep.",
    identity_mismatch:
      "Account-holder or address details need manual confirmation before submission prep.",
    ready_for_packet: "No blocker. This job can move into packet assembly and human review.",
    submitted: "The packet has been submitted and is waiting on program feedback.",
    needs_correction:
      "The job is in a correction loop and needs a targeted response before it can move again.",
    approved: "The packet has cleared review and can be archived.",
  };

  return {
    readinessScore,
    status,
    missingItems,
    docsOnHand,
    blocker: blockerByStatus[status],
  };
}
