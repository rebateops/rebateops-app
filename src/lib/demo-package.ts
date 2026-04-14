import fs from "node:fs/promises";
import path from "node:path";

import { runtimeRoot } from "./runtime-paths";

const adminExportsRoot = path.join(runtimeRoot, "admin-exports");

export type DemoPackage = {
  generatedAt: string;
  baseUrl: string;
  walkthrough: Array<{
    title: string;
    href: string;
    note: string;
  }>;
  commands: Array<{
    label: string;
    command: string;
    note: string;
  }>;
  proof: Array<{
    title: string;
    href: string;
  }>;
};

export function buildDemoPackage(baseUrl = "http://localhost:3023"): DemoPackage {
  const normalizedBaseUrl = baseUrl.replace(/\/$/, "");

  return {
    generatedAt: new Date().toISOString(),
    baseUrl: normalizedBaseUrl,
    walkthrough: [
      {
        title: "Open the target cockpit",
        href: `${normalizedBaseUrl}/ops/targets/target-demo-001`,
        note: "Start with the pilot account, guided flow, proof ladder, and operator controls.",
      },
      {
        title: "Open the blocked job",
        href: `${normalizedBaseUrl}/ops/jobs/job-demo-001`,
        note: "Show missing-item logic, document chase, and the review workflow.",
      },
      {
        title: "Open the packet workspace",
        href: `${normalizedBaseUrl}/ops/jobs/job-demo-002/packet`,
        note: "Show packet progress, export history, and proof artifacts.",
      },
      {
        title: "Open the contractor upload request",
        href: `${normalizedBaseUrl}/share/demo-upload-token-ashland`,
        note: "Show the contractor-facing missing-doc view.",
      },
      {
        title: "Open the contractor status share",
        href: `${normalizedBaseUrl}/share/demo-status-token-ridge`,
        note: "Show the safe status view for a packet already moving toward export.",
      },
    ],
    commands: [
      {
        label: "Seed demo baseline",
        command: "npm run runtime:seed-demo",
        note: "Restores the deterministic demo account, jobs, uploads, and share links.",
      },
      {
        label: "Build standalone app",
        command: "npm run build",
        note: "Rebuild before a product demo or production-style verification run.",
      },
      {
        label: "Start standalone app",
        command: "PORT=3023 npm run start",
        note: "Boot the same standalone path used for smoke and browser checks.",
      },
      {
        label: "Generate demo package",
        command: "npm run runtime:demo-package",
        note: "Creates a timestamped JSON + markdown package with the current walkthrough and proof links.",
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

export async function readLatestDemoPackageArtifact() {
  try {
    const entries = await fs.readdir(adminExportsRoot, { withFileTypes: true });
    const candidates = entries.filter(
      (entry) => entry.isDirectory() && entry.name.startsWith("demo-package-"),
    );

    if (candidates.length === 0) {
      return null;
    }

    const withStats = await Promise.all(
      candidates.map(async (entry) => {
        const fullPath = path.join(adminExportsRoot, entry.name);
        const stats = await fs.stat(fullPath);
        return {
          name: entry.name,
          fullPath,
          updatedAt: stats.mtime.toISOString(),
        };
      }),
    );
    const latest = withStats.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
    const jsonPath = path.join(latest.fullPath, "demo-package.json");
    const markdownPath = path.join(latest.fullPath, "demo-package.md");
    const raw = await fs.readFile(jsonPath, "utf8");

    return {
      artifactName: latest.name,
      updatedAt: latest.updatedAt,
      relativeJsonPath: path.relative(process.cwd(), jsonPath),
      relativeMarkdownPath: path.relative(process.cwd(), markdownPath),
      package: JSON.parse(raw) as DemoPackage,
    };
  } catch {
    return null;
  }
}
