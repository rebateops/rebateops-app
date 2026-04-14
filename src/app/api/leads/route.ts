import { NextResponse } from "next/server";
import { z } from "zod";

import { findInboundLeadDuplicate } from "@/lib/inbound-leads";
import { createTarget, listTargets, updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const createLeadSchema = z.object({
  contractorName: z.string().trim().min(1),
  contactName: z.string().trim().optional(),
  city: z.string().trim().min(1),
  email: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  utilityTerritory: z.enum(["comEd_nicor", "comEd_only", "nicor_only", "unsure"]).optional(),
  teamSize: z.enum(["1_4", "5_15", "16_50", "50_plus"]).optional(),
  monthlyHeatPumpJobs: z.enum(["1_5", "6_15", "16_plus", "unsure"]).optional(),
  biggestBlocker: z
    .enum(["missing_docs", "invoice_quality", "packet_prep", "status_tracking", "corrections"])
    .optional(),
  note: z.string().trim().optional(),
}).superRefine((value, context) => {
  const hasEmail = value.email && value.email.length > 0;
  const hasPhone = value.phone && value.phone.length > 0;

  if (!hasEmail && !hasPhone) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Either a work email or phone number is required.",
      path: ["email"],
    });
  }

  if (hasEmail) {
    const emailResult = z.string().email().safeParse(value.email);

    if (!emailResult.success) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A valid work email is required when email is provided.",
        path: ["email"],
      });
    }
  }
});

const utilityLabels = {
  comEd_nicor: "ComEd + Nicor",
  comEd_only: "ComEd only",
  nicor_only: "Nicor only",
  unsure: "Utility territory still unclear",
} as const;

const teamSizeLabels = {
  "1_4": "1-4 techs",
  "5_15": "5-15 techs",
  "16_50": "16-50 techs",
  "50_plus": "50+ techs",
} as const;

const volumeLabels = {
  "1_5": "1-5 heat-pump jobs/month",
  "6_15": "6-15 heat-pump jobs/month",
  "16_plus": "16+ heat-pump jobs/month",
  unsure: "monthly heat-pump volume unclear",
} as const;

const blockerLabels = {
  missing_docs: "missing docs and homeowner chase",
  invoice_quality: "invoice quality and rebate-required fields",
  packet_prep: "packet prep and checklist assembly",
  status_tracking: "status tracking and follow-up ownership",
  corrections: "corrections and kicked-back submissions",
} as const;

function buildLeadQualification(parsed: z.infer<typeof createLeadSchema>) {
  const utilityTerritory = utilityLabels[parsed.utilityTerritory ?? "comEd_nicor"];
  const teamSize = teamSizeLabels[parsed.teamSize ?? "5_15"];
  const volume = volumeLabels[parsed.monthlyHeatPumpJobs ?? "6_15"];
  const blocker = blockerLabels[parsed.biggestBlocker ?? "missing_docs"];

  const heatPumpSignal = `Inbound lead for ${utilityTerritory}; team size ${teamSize}; estimated volume ${volume}.`;
  const summary = `Inbound qualification: ${utilityTerritory} · ${teamSize} · ${volume} · Biggest blocker: ${blocker}.`;
  const whyFit = parsed.note
    ? `${summary} ${parsed.note}`
    : `${summary} Expressed interest through RebateOps inbound lead form.`;

  return {
    heatPumpSignal,
    summary,
    whyFit,
    leadQualification: {
      utilityTerritory,
      teamSize,
      monthlyHeatPumpJobs: volume,
      biggestBlocker: blocker,
    },
  };
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = createLeadSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid lead payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const targets = await listTargets();
  const existingTarget = findInboundLeadDuplicate(targets, parsed.data);
  const qualification = buildLeadQualification(parsed.data);
  const contactName = parsed.data.contactName?.trim() || parsed.data.contractorName;
  const leadSource = parsed.data.email?.trim() || parsed.data.phone?.trim() || parsed.data.contractorName;

  if (existingTarget) {
    const matchingContact = existingTarget.contacts.find(
      (contact) =>
        (parsed.data.email &&
          contact.email?.trim().toLowerCase() === parsed.data.email.trim().toLowerCase()) ||
        (parsed.data.phone && contact.phone?.trim() === parsed.data.phone.trim()),
    );

    const nextStage = existingTarget.stage === "research" ? "queued" : existingTarget.stage;
    const duplicateNote = parsed.data.note
      ? `Inbound lead matched existing account. ${qualification.summary} New note: ${parsed.data.note}`
      : `Inbound lead matched existing account from the marketing site. ${qualification.summary}`;

    await updateTarget(existingTarget.id, {
      stage: nextStage,
      contacts: matchingContact
        ? existingTarget.contacts
        : [
            ...existingTarget.contacts,
            {
              id: `contact-inbound-${Date.now()}`,
              name: contactName,
              role: "Inbound lead",
              email: parsed.data.email,
              phone: parsed.data.phone,
              preferredChannel: parsed.data.email ? "email" : "call",
            },
          ],
      noteAppend: duplicateNote,
    });

    return NextResponse.json(
      { ok: true, targetId: existingTarget.id, duplicate: true },
      { status: 200 },
    );
  }

  const target = await createTarget({
    name: parsed.data.contractorName,
    city: parsed.data.city,
    segment: "mixed",
    heatPumpSignal: qualification.heatPumpSignal,
    whyFit: qualification.whyFit,
    source: leadSource,
    leadQualification: qualification.leadQualification,
  });

  await updateTarget(target.id, {
    contactAppend: {
      name: contactName,
      role: "Inbound lead",
      email: parsed.data.email,
      phone: parsed.data.phone,
      preferredChannel: parsed.data.email ? "email" : "call",
    },
    stage: "queued",
    noteAppend: parsed.data.note
      ? `${qualification.summary} ${parsed.data.note}`
      : `${qualification.summary} Inbound lead created from marketing site.`,
    leadQualification: qualification.leadQualification,
  });

  return NextResponse.json({ ok: true, targetId: target.id, duplicate: false }, { status: 201 });
}
