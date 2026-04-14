import fs from "node:fs/promises";
import path from "node:path";

import { adminExportsDir, timestampSlug } from "./_shared.mjs";

function buildDemoPackage(baseUrl = "http://localhost:3023") {
  const normalizedBaseUrl = baseUrl.replace(/\/$/, "");

  return {
    generatedAt: new Date().toISOString(),
    baseUrl: normalizedBaseUrl,
    walkthrough: [
      {
        title: "Target cockpit",
        href: `${normalizedBaseUrl}/ops/targets/target-demo-001`,
        note: "Start with the pilot account, guided flow, and proof ladder.",
      },
      {
        title: "Blocked job",
        href: `${normalizedBaseUrl}/ops/jobs/job-demo-001`,
        note: "Show missing items, doc chase, and the review queue pattern.",
      },
      {
        title: "Packet workspace",
        href: `${normalizedBaseUrl}/ops/jobs/job-demo-002/packet`,
        note: "Show packet readiness, export history, and proof artifacts.",
      },
      {
        title: "Contractor upload request",
        href: `${normalizedBaseUrl}/share/demo-upload-token-ashland`,
        note: "Show the contractor-facing missing-doc request experience.",
      },
      {
        title: "Contractor status share",
        href: `${normalizedBaseUrl}/share/demo-status-token-ridge`,
        note: "Show the safe progress view for a packet already moving toward export.",
      },
    ],
    commands: [
      {
        label: "Seed demo",
        command: "npm run runtime:seed-demo",
        note: "Restore the deterministic demo account and linked jobs.",
      },
      {
        label: "Standalone start",
        command: "PORT=3023 npm run start",
        note: "Boot the demo on the production-style standalone path.",
      },
      {
        label: "Smoke test",
        command: "REBATEOPS_BASE_URL=http://localhost:3023 npm run smoke:app",
        note: "Verify the demo path before sharing the walkthrough.",
      },
    ],
    proof: [
      {
        title: "Packet summary PDF",
        href: `${normalizedBaseUrl}/api/jobs/job-demo-002/exports/export-demo-001/summary`,
      },
      {
        title: "Ops dashboard",
        href: `${normalizedBaseUrl}/ops`,
      },
      {
        title: "Outbound queue",
        href: `${normalizedBaseUrl}/ops/outbound`,
      },
    ],
  };
}

function toMarkdown(pkg) {
  return [
    "# RebateOps Demo Package",
    "",
    `Generated: ${pkg.generatedAt}`,
    `Base URL: ${pkg.baseUrl}`,
    "",
    "## Walkthrough",
    ...pkg.walkthrough.flatMap((item, index) => [
      `${index + 1}. ${item.title}`,
      `   - URL: ${item.href}`,
      `   - Note: ${item.note}`,
    ]),
    "",
    "## Commands",
    ...pkg.commands.flatMap((item) => [
      `- ${item.label}`,
      `  - Command: \`${item.command}\``,
      `  - Note: ${item.note}`,
    ]),
    "",
    "## Proof Links",
    ...pkg.proof.map((item) => `- ${item.title}: ${item.href}`),
    "",
  ].join("\n");
}

const baseUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3023";
const packageData = buildDemoPackage(baseUrl);
const slug = timestampSlug();
const outputDir = path.join(adminExportsDir, `demo-package-${slug}`);

await fs.mkdir(outputDir, { recursive: true });
await fs.writeFile(
  path.join(outputDir, "demo-package.json"),
  `${JSON.stringify(packageData, null, 2)}\n`,
  "utf8",
);
await fs.writeFile(path.join(outputDir, "demo-package.md"), toMarkdown(packageData), "utf8");

console.log(outputDir);
