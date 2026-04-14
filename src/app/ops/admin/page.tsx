import type { Metadata } from "next";
import Link from "next/link";

import { SectionHeading } from "@/components/section-heading";
import { getAdminRuntimeSummary } from "@/lib/admin-runtime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  description:
    "Local runtime admin utilities for RebateOps demo seeding, export, reset, and account snapshot workflows.",
};

const adminCommands = [
  {
    label: "Seed demo account",
    command: "npm run runtime:seed-demo",
    note: "Creates one deterministic pilot account with linked jobs, uploads, drafts, and share links.",
  },
  {
    label: "Build demo package",
    command: "npm run runtime:demo-package",
    note: "Creates a timestamped JSON and markdown walkthrough package under runtime/admin-exports.",
  },
  {
    label: "Export runtime",
    command: "npm run runtime:export",
    note: "Creates a timestamped backup of the current local runtime directory.",
  },
  {
    label: "Package hosted runtime",
    command: "npm run runtime:package",
    note: "Creates a Render-ready runtime package archive, manifest, and README under runtime/admin-exports.",
  },
  {
    label: "Print Render cutover brief",
    command: "npm run runtime:render-brief",
    note: "Prints the exact Render dashboard settings, latest package path, and post-deploy commands from the current repo state.",
  },
  {
    label: "Reset runtime",
    command: "npm run runtime:reset",
    note: "Backs up the current runtime, then clears it for a clean local rebuild.",
  },
  {
    label: "Snapshot account",
    command: "npm run runtime:snapshot -- --targetId=target-demo-001",
    note: "Captures one target plus linked job uploads and exports for later restore.",
  },
  {
    label: "Restore account",
    command: "npm run runtime:restore -- --targetId=target-demo-001",
    note: "Restores the latest snapshot for a target into the local runtime.",
  },
  {
    label: "Import hosted runtime",
    command:
      "REBATEOPS_BASE_URL=https://app.rebateops.com REBATEOPS_OPERATOR_USER=... REBATEOPS_OPERATOR_PASSWORD=... npm run runtime:hosted-import -- --package=/absolute/path/to/rebateops-runtime-package.tar.gz",
    note: "Uploads a runtime package to the hosted app and restores it onto the mounted persistent disk.",
  },
  {
    label: "Verify hosted cutover",
    command:
      "REBATEOPS_BASE_URL=https://app.rebateops.com REBATEOPS_OPERATOR_USER=... REBATEOPS_OPERATOR_PASSWORD=... REBATEOPS_AUTOMATION_TOKEN=... npm run runtime:verify-hosted -- --run-cycle",
    note: "Confirms the hosted app is reading the imported runtime, shows cloud runner health, and exercises one automation tick.",
  },
] as const;

const deploymentCommands = [
  {
    label: "Production build",
    command: "npm run build",
    note: "Compiles the standalone server artifact used by production starts and container deploys.",
  },
  {
    label: "Standalone start",
    command:
      "APP_URL=http://localhost:3000 NEXT_PUBLIC_APP_URL=http://localhost:3000 npm run start -- --port 3000",
    note: "Boots the standalone server locally with the same path we use after deployment.",
  },
  {
    label: "Health check",
    command: "curl -s http://localhost:3000/api/health",
    note: "Confirms the app is reachable and that the file-backed runtime is writable.",
  },
  {
    label: "HTTP smoke test",
    command: "REBATEOPS_BASE_URL=http://localhost:3000 npm run smoke:app",
    note: "Runs the pilot-critical end-to-end smoke path, including public proof routes and referenced standalone JS/CSS asset checks.",
  },
  {
    label: "Packet-intake rehearsal",
    command: "REBATEOPS_BASE_URL=http://localhost:3000 npm run smoke:packet-intake",
    note: "Runs the first-live-packet rehearsal against a live server and verifies pending-real-validation, docs-review visibility, and rejection-reason enforcement.",
  },
  {
    label: "Browser console QA",
    command:
      "CODEX_HOME=${CODEX_HOME:-$HOME/.codex} $CODEX_HOME/skills/playwright/scripts/playwright_cli.sh open http://localhost:3000",
    note: "Use Playwright to spot real browser console errors on the deployed artifact when HTML-only checks are not enough.",
  },
] as const;

const runtimeExpectations = [
  "Keep the local runtime file-backed under runtime/rebate-store until live pilot load proves a harder backend is necessary.",
  "Use export or snapshot before any destructive local reset so demo-ready data is recoverable.",
  "Treat the seeded demo account as presentation-safe data only; it should never be used for live contractor work.",
  "For Render cutovers, package the source runtime and use the hosted import route instead of copying files into the mounted disk by hand.",
] as const;

const deploymentExpectations = [
  "Set APP_URL and NEXT_PUBLIC_APP_URL to the same public origin before using share links outside localhost.",
  "Mount runtime/ as writable persistent storage or local jobs, targets, exports, and share-link state will reset on restart.",
  "Treat health plus smoke verification as part of a deploy, not an optional follow-up check.",
  "If a production-style page looks healthy in curl but still feels suspect, run a browser console pass before sharing it.",
  "After any hosted runtime import, run the hosted verification script before relying on cloud automation or scheduled sends.",
] as const;

export default async function AdminPage() {
  const summary = await getAdminRuntimeSummary();
  const summaryCards = [
    {
      label: "Runtime ready",
      value: summary.runtimeReady ? "yes" : "no",
      detail: "Writable local rebate-store path",
    },
    {
      label: "Targets",
      value: String(summary.targetCount),
      detail: "Accounts currently in the local pipeline",
    },
    {
      label: "Jobs",
      value: String(summary.jobCount),
      detail: "Live rebate jobs in the runtime store",
    },
    {
      label: "Open outbound",
      value: String(summary.openOutboundCount),
      detail: "Ready, draft, manual, or failed threads still open",
    },
    {
      label: "Active requests",
      value: String(summary.activeRequestCount),
      detail: "Upload requests not yet fully resolved",
    },
    {
      label: "Upload assets",
      value: String(summary.uploadAssetCount),
      detail: "Files currently attached under runtime uploads",
    },
    {
      label: "Export bundles",
      value: String(summary.exportBundleCount),
      detail: "Packet export snapshots on disk",
    },
    {
      label: "Backups / snapshots",
      value: `${summary.recentBackups.length}/${summary.recentSnapshots.length}`,
      detail: "Recent admin exports and account snapshots available",
    },
  ] as const;

  return (
    <main className="relative overflow-hidden pb-20">
      <div className="mesh-overlay absolute inset-0 opacity-35" />

      <section className="relative mx-auto max-w-7xl px-6 pb-12 pt-8 sm:px-8 lg:px-12">
        <header className="glass-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--accent)]">
                Local admin
              </p>
              <h1 className="font-display mt-4 text-5xl leading-[0.96] tracking-[-0.04em] sm:text-6xl">
                Runtime controls for demo safety and pilot ops reliability.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-[color:var(--muted)] sm:text-lg">
                These utilities keep the local file-backed environment reproducible while we stay
                pre-database and pre-deployment.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ops"
                className="rounded-full border border-black/[0.10] px-5 py-3 text-sm font-semibold text-[color:var(--foreground)] transition hover:border-black/[0.20]"
              >
                Back to ops
              </Link>
              <Link
                href="/ops/human-gates"
                className="rounded-full bg-[color:var(--foreground)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Human gates
              </Link>
            </div>
          </div>
        </header>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-4 sm:px-8 lg:px-12">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((item) => (
            <article key={item.label} className="glass-panel rounded-[1.5rem] p-5">
              <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">
                {item.label}
              </p>
              <p className="mt-3 font-display text-4xl tracking-[-0.04em] text-[color:var(--foreground)]">
                {item.value}
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Admin commands"
          title="Deterministic local runtime operations"
          description="Run these from the repo root when you need a clean demo, a restorable account snapshot, or a safe local backup."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="space-y-4">
              {adminCommands.map((item) => (
                <div
                  key={item.command}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {item.label}
                  </p>
                  <code className="mt-3 block rounded-[1rem] bg-[color:var(--foreground)]/95 px-4 py-3 text-sm text-white">
                    {item.command}
                  </code>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Runtime expectations
            </p>
            <div className="mt-4 space-y-3">
              {runtimeExpectations.map((item) => (
                <div
                  key={item}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <p className="text-sm leading-7 text-[color:var(--foreground)]">{item}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                Runtime paths
              </p>
              <div className="mt-3 space-y-2 text-sm text-[color:var(--foreground)]">
                <p>`runtime/rebate-store/jobs.json`</p>
                <p>`runtime/rebate-store/targets.json`</p>
                <p>`runtime/rebate-store/outbound-settings.json`</p>
                <p>`runtime/rebate-store/gmail-oauth.json`</p>
                <p>`runtime/rebate-store/uploads/*`</p>
                <p>`runtime/rebate-store/exports/*`</p>
                <p>`runtime/admin-exports/*`</p>
                <p>`runtime/admin-snapshots/*`</p>
                <p>`/api/admin/runtime/import`</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Deployment checks"
          title="Prove the app is live the same way production will boot it"
          description="These commands mirror the standalone deployment path and give us a quick go or no-go signal before sharing the app."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <div className="space-y-4">
              {deploymentCommands.map((item) => (
                <div
                  key={item.command}
                  className="rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5"
                >
                  <p className="text-sm font-semibold text-[color:var(--foreground)]">
                    {item.label}
                  </p>
                  <code className="mt-3 block rounded-[1rem] bg-[color:var(--foreground)]/95 px-4 py-3 text-sm text-white">
                    {item.command}
                  </code>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{item.note}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Deployment expectations
            </p>
            <div className="mt-4 space-y-3">
              {deploymentExpectations.map((item) => (
                <div
                  key={item}
                  className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                >
                  <p className="text-sm leading-7 text-[color:var(--foreground)]">{item}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-[1.25rem] border border-black/[0.08] bg-white/[0.55] p-5">
              <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                Live routes to check
              </p>
              <div className="mt-3 space-y-2 text-sm text-[color:var(--foreground)]">
                <p>`/api/health`</p>
                <p>`/ops`</p>
                <p>`/ops/admin`</p>
                <p>`/ops/targets`</p>
                <p>`/ops/outbound`</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-12">
        <SectionHeading
          eyebrow="Runtime artifacts"
          title="Recent backups and account snapshots"
          description="These are the latest local recovery points already on disk, so you can confirm the demo/runtime safety net before making risky changes."
        />

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Recent backups
            </p>
            <div className="mt-4 space-y-3">
              {summary.recentBackups.length > 0 ? (
                summary.recentBackups.map((artifact) => (
                  <div
                    key={artifact.relativePath}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {artifact.name}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Updated {new Date(artifact.updatedAt).toLocaleString()}
                    </p>
                    <code className="mt-3 block rounded-[0.9rem] bg-[color:var(--foreground)]/95 px-3 py-2 text-xs text-white">
                      {artifact.relativePath}
                    </code>
                  </div>
                ))
              ) : (
                <div className="rounded-[1rem] border border-dashed border-black/[0.12] bg-white/[0.4] px-4 py-5 text-sm leading-7 text-[color:var(--muted)]">
                  No admin exports yet. Run <code>npm run runtime:export</code> before destructive local changes.
                </div>
              )}
            </div>
          </article>

          <article className="glass-panel rounded-[1.75rem] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--accent)]">
              Recent snapshots
            </p>
            <div className="mt-4 space-y-3">
              {summary.recentSnapshots.length > 0 ? (
                summary.recentSnapshots.map((artifact) => (
                  <div
                    key={artifact.relativePath}
                    className="rounded-[1rem] border border-black/[0.08] bg-white/[0.55] px-4 py-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--foreground)]">
                      {artifact.name}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Updated {new Date(artifact.updatedAt).toLocaleString()}
                    </p>
                    <code className="mt-3 block rounded-[0.9rem] bg-[color:var(--foreground)]/95 px-3 py-2 text-xs text-white">
                      {artifact.relativePath}
                    </code>
                  </div>
                ))
              ) : (
                <div className="rounded-[1rem] border border-dashed border-black/[0.12] bg-white/[0.4] px-4 py-5 text-sm leading-7 text-[color:var(--muted)]">
                  No account snapshots yet. Run <code>npm run runtime:snapshot -- --targetId=target-demo-001</code> to capture a restorable pilot account.
                </div>
              )}
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
