import fs from "node:fs/promises";
import path from "node:path";

import { getRuntimeStoreSummary } from "../../src/lib/runtime-transfer";
import { projectRoot, runtimeRoot } from "../../src/lib/runtime-paths";

type EnvStatus = {
  key: string;
  required: boolean;
  status: "set" | "missing";
  note?: string;
};

async function findLatestRuntimePackage() {
  const exportsRoot = path.join(runtimeRoot, "admin-exports");
  const entries = await fs.readdir(exportsRoot, { withFileTypes: true }).catch(() => []);
  const candidates = entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("runtime-package-"))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  if (candidates.length === 0) {
    return null;
  }

  const packageDir = path.join(exportsRoot, candidates[0]);
  return {
    packageDir,
    archivePath: path.join(packageDir, "rebateops-runtime-package.tar.gz"),
    manifestPath: path.join(packageDir, "manifest.json"),
    readmePath: path.join(packageDir, "README.md"),
  };
}

function envStatus(key: string, required = true, note?: string): EnvStatus {
  return {
    key,
    required,
    status: process.env[key]?.trim() ? "set" : "missing",
    note,
  };
}

async function main() {
  const runtimeSummary = await getRuntimeStoreSummary();
  const latestPackage = await findLatestRuntimePackage();
  const envs: EnvStatus[] = [
    envStatus("APP_URL"),
    envStatus("NEXT_PUBLIC_APP_URL"),
    envStatus("REBATEOPS_AUTOMATION_TOKEN"),
    envStatus("GOOGLE_CLIENT_ID"),
    envStatus("GOOGLE_CLIENT_SECRET"),
    envStatus("OPENAI_API_KEY"),
    envStatus("REBATEOPS_OPERATOR_USER"),
    envStatus("REBATEOPS_OPERATOR_PASSWORD"),
    envStatus("REBATEOPS_RUNTIME_ROOT", false, "Render should set this to /var/data/rebateops-runtime."),
  ];

  const lines = [
    "# Render Cutover Brief",
    "",
    `Generated: ${new Date().toISOString()}`,
    `Project root: ${projectRoot}`,
    "",
    "## Render service settings",
    "- Name: `rebateops-app`",
    "- Type: `Web Service`",
    "- Runtime: `Docker`",
    "- Dockerfile path: `./Dockerfile`",
    "- Plan: `Starter`",
    "- Auto deploy: `Off`",
    "- Health check path: `/api/health`",
    "",
    "## Persistent disk",
    "- Name: `rebateops-runtime`",
    "- Mount path: `/var/data/rebateops-runtime`",
    "- Size: `10 GB`",
    "",
    "## Required app env on Render",
    "- `NODE_ENV=production`",
    "- `REBATEOPS_RUNTIME_ROOT=/var/data/rebateops-runtime`",
    "- `REBATEOPS_AUTOMATION_RUNNER_MODE=cloud`",
    "- `APP_URL=<your-hosted-origin>`",
    "- `NEXT_PUBLIC_APP_URL=<same-hosted-origin>`",
    "- `REBATEOPS_AUTOMATION_TOKEN=<shared-secret>`",
    "- `GOOGLE_CLIENT_ID=<google-oauth-client-id>`",
    "- `GOOGLE_CLIENT_SECRET=<google-oauth-client-secret>`",
    "- `OPENAI_API_KEY=<openai-api-key>`",
    "- `REBATEOPS_OPERATOR_USER=<basic-auth-username>`",
    "- `REBATEOPS_OPERATOR_PASSWORD=<basic-auth-password>`",
    "",
    "## Local env readiness",
    ...envs.map((entry) => {
      const suffix = entry.note ? ` (${entry.note})` : "";
      return `- \`${entry.key}\`: ${entry.status}${suffix}`;
    }),
    "",
    "## Current source runtime summary",
    `- Targets: ${runtimeSummary.targetCount}`,
    `- Jobs: ${runtimeSummary.jobCount}`,
    `- Scheduled batches: ${runtimeSummary.scheduledBatchCount}`,
    `- Upload assets: ${runtimeSummary.uploadAssetCount}`,
    `- Export bundles: ${runtimeSummary.exportBundleCount}`,
    "",
    "## Latest runtime package",
    ...(latestPackage
      ? [
          `- Package dir: \`${latestPackage.packageDir}\``,
          `- Archive: \`${latestPackage.archivePath}\``,
          `- Manifest: \`${latestPackage.manifestPath}\``,
          `- README: \`${latestPackage.readmePath}\``,
        ]
      : ["- No packaged runtime found yet. Run `npm run runtime:package` first."]),
    "",
    "## Post-deploy commands",
    ...(latestPackage
      ? [
          "```bash",
          `REBATEOPS_BASE_URL=https://your-hosted-app \\`,
          "REBATEOPS_OPERATOR_USER=... \\",
          "REBATEOPS_OPERATOR_PASSWORD=... \\",
          `npm run runtime:hosted-import -- --package=${latestPackage.archivePath}`,
          "```",
          "",
        ]
      : []),
    "```bash",
    "REBATEOPS_BASE_URL=https://your-hosted-app \\",
    "REBATEOPS_OPERATOR_USER=... \\",
    "REBATEOPS_OPERATOR_PASSWORD=... \\",
    "REBATEOPS_AUTOMATION_TOKEN=... \\",
    "npm run runtime:verify-hosted -- --run-cycle",
    "```",
    "",
    "## Cloudflare worker follow-up",
    "- Set `APP_BASE_URL=<your-hosted-origin>`",
    "- Set Worker secret `REBATEOPS_AUTOMATION_TOKEN=<same app token>`",
    "- Deploy with `npm run automation:worker:deploy`",
    "",
  ];

  console.log(lines.join("\n"));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
