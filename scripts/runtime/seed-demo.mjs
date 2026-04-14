import fs from "node:fs/promises";
import path from "node:path";

import {
  adminExportsDir,
  copyIfExists,
  ensureRuntimeDir,
  exportsDir,
  pathExists,
  readRuntimeJson,
  runtimeDir,
  timestampSlug,
  uploadsDir,
  writeRuntimeJson,
} from "./_shared.mjs";

const createdAt = "2026-03-24T18:45:00.000Z";
const exportedAt = "2026-03-24T19:20:00.000Z";
const demoExportId = "export-demo-001";

function buildMinimalPdf(lines) {
  const escapePdfText = (value) =>
    value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
  const content = [
    "BT",
    "/F1 14 Tf",
    "36 756 Td",
    ...lines.flatMap((line, index) =>
      index === 0
        ? [`(${escapePdfText(line)}) Tj`]
        : ["0 -20 Td", `(${escapePdfText(line)}) Tj`],
    ),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

  for (let index = 1; index < offsets.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return pdf;
}

const targets = {
  targets: [
    {
      id: "target-demo-001",
      name: "Northwind Demo Pilot",
      city: "Chicago / Evanston",
      segment: "electrification",
      heatPumpSignal: "Demo pilot account for Illinois heat pump rebate workflow.",
      whyFit: "Used to demonstrate the full RebateOps account cockpit without relying on live contractor data.",
      source: "https://example.com/demo-pilot",
      stage: "pilot",
      contacts: [
        {
          id: "contact-demo-001",
          name: "Jamie Northwind",
          role: "Office manager",
          email: "jamie@northwind.demo",
          phone: "8475550100",
          preferredChannel: "email",
        },
      ],
      activities: [
        {
          id: "activity-demo-001",
          at: createdAt,
          kind: "note",
          body: "Demo pilot seeded for operator walkthroughs.",
        },
      ],
      internalOwner: "Cameron Sprenger",
      pilotNotes: "Use this account for product demos and workflow smoke tests.",
      goLiveTargetAt: "2026-03-28T15:00:00.000Z",
      programProfileId: "nicor_residential_heat_pump",
      defaultUtilityTerritory: "ComEd + Nicor",
      defaultPacketTarget: "Nicor residential heat pump rebate packet",
      defaultOutboundSenderName: "Cameron Sprenger",
      defaultContactRoles: ["Owner / GM", "Office manager", "Dispatcher"],
      outreachSequence: {
        templateIds: ["office_invoice_repair", "homeowner_identity_followup"],
        status: "ready",
      },
      onboardingChecklist: [
        { id: "sample_docs", label: "Sample docs received", done: true },
        { id: "workflow_configured", label: "Workflow configured", done: true },
        { id: "team_trained", label: "Team trained", done: false },
        { id: "first_jobs_loaded", label: "First jobs loaded", done: true },
      ],
      exampleJobIds: ["job-demo-001", "job-demo-002"],
      roiSummary: "Demo account showing packet prep, missing-doc chase, and pilot-ready workflow.",
      createdAt,
      updatedAt: createdAt,
    },
  ],
};

const jobs = {
  jobs: [
    {
      id: "job-demo-001",
      contractor: "Northwind Demo Pilot",
      customer: "Ashland Residence",
      city: "Evanston",
      targetId: "target-demo-001",
      targetName: "Northwind Demo Pilot",
      dueWindow: "Submit within 90 days of install",
      packetTarget: "Nicor residential heat pump rebate packet",
      equipment: "Mitsubishi cold-climate replacement",
      draft: {
        accountHolder: "Marisol Ashland",
        installAddress: "1424 Maple Ave, Evanston, IL",
        utilityTerritory: "ComEd + Nicor",
        installDate: "2026-03-12",
        contractorName: "Northwind Demo Pilot",
        contractorPhone: "847-555-0100",
        equipmentType: "Heat pump installation",
        manufacturer: "Mitsubishi",
        modelNumber: "PUZ-HA36NKA",
        serialNumber: "",
        installedCost: "15890",
        itemizedInvoice: true,
        installNotes: true,
        utilityBill: false,
        proofOfPayment: false,
        customerSignature: true,
        accountMatchConfirmed: false,
        tenantOccupied: false,
        landlordAuthorization: false,
        correctionNotice: false,
      },
      documents: [],
      assets: [
        {
          id: "asset-demo-001",
          jobId: "job-demo-001",
          filename: "demo-invoice.txt",
          mimeType: "text/plain",
          storedPath: path.join(uploadsDir, "job-demo-001", "asset-demo-001-demo-invoice.txt"),
          classification: "invoice",
          extractionStatus: "needs_review",
          uploadedAt: createdAt,
          source: "operator",
          validationStatus: "demo_only",
          proofOrigin: "demo_seed",
          extractedFields: [{ field: "itemizedInvoice", value: "true", source: "deterministic" }],
          extractedText: "Invoice for Ashland Residence\nInstall Date: 2026-03-12\nTotal: 15890\n",
        },
      ],
      notes: ["Demo job seeded with a blocked missing-doc loop."],
      recipientProfiles: [
        {
          id: "job-demo-001-recipient-001",
          name: "Jamie Northwind",
          role: "Northwind Demo Pilot · Office manager",
          email: "jamie@northwind.demo",
          preferredChannel: "email",
        },
      ],
      ownership: {
        assignedTo: "Founder desk",
        team: "office",
        nextTouchAt: "2026-03-25T15:30:00.000Z",
        lastTouchedAt: createdAt,
      },
      communications: [
        {
          id: "job-demo-001-communication-001",
          at: createdAt,
          channel: "email",
          direction: "outbound",
          contact: "Jamie Northwind",
          recipientEndpoint: "jamie@northwind.demo",
          summary: "Requested utility bill and proof of payment.",
          outcome: "waiting",
          actor: "Founder desk",
          templateId: "office_invoice_repair",
          subject: "Need utility bill for Ashland Residence rebate packet",
          body: "Please upload the latest utility bill and payment proof for the Ashland Residence packet.",
          sendState: "ready",
        },
      ],
      packetState: "assembling",
      packetChecklist: [],
      exportArtifacts: [],
      shareLinks: [
        {
          id: "job-demo-001-share-001",
          token: "demo-upload-token-ashland",
          mode: "upload",
          label: "Ashland missing-doc request",
          requestedItem: "Utility bill and proof of payment",
          createdAt,
          active: true,
          communicationId: "job-demo-001-communication-001",
        },
      ],
      timeline: [
        {
          id: "job-demo-001-created",
          at: createdAt,
          actor: "Founder desk",
          kind: "created",
          label: "Demo job record created in RebateOps.",
        },
      ],
      createdAt,
      updatedAt: createdAt,
    },
    {
      id: "job-demo-002",
      contractor: "Northwind Demo Pilot",
      customer: "Ridge Residence",
      city: "Wilmette",
      targetId: "target-demo-001",
      targetName: "Northwind Demo Pilot",
      dueWindow: "Submit within 90 days of install",
      packetTarget: "Nicor residential heat pump rebate packet",
      equipment: "Daikin whole-home heat pump",
      draft: {
        accountHolder: "Kavya Ridge",
        installAddress: "48 Linden Ave, Wilmette, IL",
        utilityTerritory: "ComEd + Nicor",
        installDate: "2026-03-10",
        contractorName: "Northwind Demo Pilot",
        contractorPhone: "847-555-0100",
        equipmentType: "Heat pump installation",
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
      documents: [],
      assets: [],
      notes: ["Demo job seeded as packet-ready."],
      recipientProfiles: [],
      ownership: {
        assignedTo: "Founder desk",
        team: "office",
        nextTouchAt: "2026-03-26T18:00:00.000Z",
        lastTouchedAt: createdAt,
      },
      communications: [],
      packetState: "exported",
      packetChecklist: [
        {
          id: "job-demo-002-checklist-001",
          label: "Invoice reviewed and matched to install scope",
          done: true,
        },
        {
          id: "job-demo-002-checklist-002",
          label: "Utility account match confirmed",
          done: true,
        },
        {
          id: "job-demo-002-checklist-003",
          label: "Packet locked for export",
          done: true,
          note: "Locked during demo seed to provide an exportable proof path.",
        },
      ],
      exportArtifacts: [
        {
          id: demoExportId,
          createdAt: exportedAt,
          format: "pdf_bundle",
          summaryPath: path.join(
            exportsDir,
            "job-demo-002",
            demoExportId,
            `job-demo-002-${demoExportId}-summary.pdf`,
          ),
          bundlePath: path.join(exportsDir, "job-demo-002", demoExportId),
          lockedAt: exportedAt,
        },
      ],
      shareLinks: [
        {
          id: "job-demo-002-share-001",
          token: "demo-status-token-ridge",
          mode: "status",
          label: "Ridge status link",
          createdAt: exportedAt,
          active: true,
        },
      ],
      timeline: [
        {
          id: "job-demo-002-created",
          at: createdAt,
          actor: "Founder desk",
          kind: "created",
          label: "Demo packet-ready job created in RebateOps.",
        },
        {
          id: "job-demo-002-exported",
          at: exportedAt,
          actor: "Founder desk",
          kind: "review",
          label: `Exported packet bundle ${demoExportId}.`,
        },
      ],
      createdAt,
      updatedAt: exportedAt,
    },
  ],
};

const outboundSettings = {
  senderName: "RebateOps Pilot Desk",
  senderEmail: "pilot@rebateops.demo",
  replyTo: "pilot@rebateops.demo",
  sendingDomain: "rebateops.demo",
  smsSignature: "RebateOps",
  footerNote: "Demo environment only. Do not use for live outreach.",
  manualSendInstructions: "Use the demo account only for walkthroughs.",
  lastUpdatedAt: createdAt,
};

async function main() {
  const preservedOutboundSettings = await readRuntimeJson("outbound-settings.json", null);
  const preservedGmailConnection = await readRuntimeJson("gmail-oauth.json", null);

  if (await pathExists(runtimeDir)) {
    const backupDir = path.join(adminExportsDir, `pre-seed-demo-${timestampSlug()}`);
    await copyIfExists(runtimeDir, backupDir);
  }

  await fs.rm(runtimeDir, { recursive: true, force: true });
  await ensureRuntimeDir();
  await fs.mkdir(path.join(uploadsDir, "job-demo-001"), { recursive: true });
  const demoExportDir = path.join(exportsDir, "job-demo-002", demoExportId);
  const demoSummaryPath = path.join(demoExportDir, `job-demo-002-${demoExportId}-summary.pdf`);
  await fs.mkdir(demoExportDir, { recursive: true });
  await fs.writeFile(
    path.join(uploadsDir, "job-demo-001", "asset-demo-001-demo-invoice.txt"),
    "Invoice for Ashland Residence\nInstall Date: 2026-03-12\nTotal: 15890\n",
    "utf8",
  );
  await fs.writeFile(
    path.join(demoExportDir, "snapshot.json"),
    `${JSON.stringify(
      {
        exportedAt,
        job: {
          id: "job-demo-002",
          contractor: "Northwind Demo Pilot",
          customer: "Ridge Residence",
          city: "Wilmette",
          packetTarget: "Nicor residential heat pump rebate packet",
          equipment: "Daikin whole-home heat pump",
          status: "ready_to_submit",
          readinessScore: 100,
          blocker: "Packet ready for submission prep.",
          checklist: jobs.jobs[1].packetChecklist,
        },
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  await fs.writeFile(
    path.join(demoExportDir, "manifest.json"),
    `${JSON.stringify(
      {
        exportId: demoExportId,
        summaryPath: demoSummaryPath,
        assets: [],
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  await fs.writeFile(
    demoSummaryPath,
    buildMinimalPdf([
      "RebateOps Demo Packet Summary",
      "Contractor: Northwind Demo Pilot",
      "Customer: Ridge Residence",
      "Packet target: Nicor residential heat pump rebate packet",
      "Status: Ready to submit",
    ]),
    "utf8",
  );
  await writeRuntimeJson("targets.json", targets);
  await writeRuntimeJson("jobs.json", jobs);
  await writeRuntimeJson("outbound-settings.json", preservedOutboundSettings ?? outboundSettings);

  if (preservedGmailConnection) {
    await writeRuntimeJson("gmail-oauth.json", preservedGmailConnection);
  }

  console.log("target-demo-001");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
