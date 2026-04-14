type DocumentRequestTemplateInput = {
  filename: string;
  classification: string;
  validationStatus?: string;
  validationNote?: string;
  proofOrigin?: string;
};

export type DocumentRequestTemplate = {
  title: string;
  operatorReason: string;
  requestText: string;
};

function normalized(value?: string) {
  return (value ?? "").trim().toLowerCase();
}

function includesAny(value: string, candidates: string[]) {
  return candidates.some((candidate) => value.includes(candidate));
}

export function buildDocumentRequestTemplate(
  input: DocumentRequestTemplateInput,
): DocumentRequestTemplate {
  const note = normalized(input.validationNote);
  const classification = normalized(input.classification);
  const validationStatus = normalized(input.validationStatus);
  const proofOrigin = normalized(input.proofOrigin);

  if (
    proofOrigin === "demo_seed" ||
    validationStatus === "demo_only" ||
    includesAny(note, ["sample", "demo"])
  ) {
    return {
      title: "Request a live packet document",
      operatorReason:
        "This file looks like sample or demo material, so it cannot count as live proof for the pilot.",
      requestText:
        "Please send the live job document for this packet instead of a sample or example file. Redactions are acceptable, but the document needs to come from the real customer job so we can validate the workflow.",
    };
  }

  if (
    classification === "equipment_proof" ||
    includesAny(note, ["equipment", "model", "serial", "blurry", "unreadable"])
  ) {
    return {
      title: "Request a clearer equipment proof",
      operatorReason:
        "The current equipment proof does not clearly identify the installed system well enough for operator review.",
      requestText:
        "Please send a clearer equipment photo or install document that shows the make, model, or equipment label for this job. A close-up phone photo is fine as long as the label is readable.",
    };
  }

  if (
    classification === "proof_of_payment" ||
    includesAny(note, ["payment", "receipt", "paid in full", "paid"])
  ) {
    return {
      title: "Request payment proof",
      operatorReason:
        "The packet still needs a document that shows the install was paid or paid in full.",
      requestText:
        "Please send proof of payment for this job, such as a paid receipt, paid-in-full invoice, or another payment confirmation that can be tied to the install. Redactions are acceptable if the job details stay visible.",
    };
  }

  if (
    classification === "utility_bill" ||
    includesAny(note, ["utility", "account", "service address", "address mismatch"])
  ) {
    return {
      title: "Request the matching utility bill",
      operatorReason:
        "The file set still needs the utility account document that matches the service address or account holder for the job.",
      requestText:
        "Please send the utility bill or account page that matches this install address so we can confirm the account details on the packet. Redactions are acceptable if the service address and account holder remain visible.",
    };
  }

  if (
    classification === "invoice" ||
    includesAny(note, ["invoice", "customer", "install date", "address", "name"])
  ) {
    return {
      title: "Request a corrected invoice",
      operatorReason:
        "The current invoice does not yet show enough job-identifying detail to count as strong packet proof.",
      requestText:
        "Please send the invoice for this job showing the customer name or install address, install date, contractor name, and the installed equipment line item. A redacted copy is fine as long as those fields remain visible.",
    };
  }

  return {
    title: "Request the missing live document",
    operatorReason:
      "This file still needs operator follow-up before it can count toward live packet proof.",
    requestText:
      "Please send the live job document that best supports this packet so we can finish review. Redactions are acceptable, but the file needs to be tied to the actual install.",
  };
}
