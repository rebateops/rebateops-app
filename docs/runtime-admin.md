# Runtime Admin

Updated: April 7, 2026

## Purpose

These commands keep the local RebateOps runtime deterministic while we stay file-backed and pilot-first.

The `/ops/admin` surface now mirrors this with live runtime counts, deployment verification commands, and the latest backup/snapshot artifact paths already on disk.

## Commands

- `npm run runtime:seed-demo`
  Creates a clean demo account with linked jobs, one upload asset, outbound drafts, a seeded exported packet bundle, and a live status share link.

- `npm run runtime:export`
  Copies the current `runtime/rebate-store` directory into a timestamped backup under `runtime/admin-exports`.

- `npm run runtime:package`
  Creates a hosted-runtime package under `runtime/admin-exports/runtime-package-*` with:
  - `rebateops-runtime-package.tar.gz`
  - `manifest.json`
  - `README.md`

- `npm run runtime:hosted-import -- --baseUrl=<hosted-url> --package=<archive-path>`
  Uploads a packaged runtime archive to the hosted app at `POST /api/admin/runtime/import`.
  This route is intended for Render cutovers and restores onto the mounted persistent disk.

- `npm run runtime:verify-hosted -- --baseUrl=<hosted-url> --run-cycle`
  Verifies the hosted app is reading the imported runtime, reports `runnerMode`, checks frozen-wave readiness, and optionally exercises the hosted automation cycle with the bearer token.

- `npm run runtime:reset`
  Creates a pre-reset backup, clears the local runtime, and recreates the base directory.

- `npm run runtime:snapshot -- --targetId=<id>`
  Captures one target, its linked jobs, related uploads, and export artifacts into `runtime/admin-snapshots`.

- `npm run runtime:restore -- --targetId=<id>`
  Restores the latest snapshot for the target back into the local runtime. Use `--snapshot=<folder>` to restore a specific snapshot folder.

- `npm run smoke:app`
  Runs the pilot-critical HTTP smoke path against a live server and restores the local runtime afterward so the check does not pollute demo data.
- `npm run smoke:packet-intake`
  Runs the first-live-packet rehearsal: upload a live-style file, confirm `pending_real_validation`, verify rejection reason enforcement, and verify queue transitions after accept/reject.
- `npm run start -- --port 3000`
  Uses the standalone artifact but points it back at the shared workspace `runtime/` directory, so local production verification and operator workflows stay on the same data.

## Runtime Paths

- `runtime/rebate-store/jobs.json`
- `runtime/rebate-store/targets.json`
- `runtime/rebate-store/outbound-settings.json`
- `runtime/rebate-store/uploads`
- `runtime/rebate-store/exports`
- `runtime/admin-exports`
- `runtime/admin-snapshots`
- hosted import route: `/api/admin/runtime/import`

## Defaults

- Stay file-backed until live pilot load proves we need a database.
- Snapshot or export before destructive resets.
- Use `runtime:package` plus `runtime:hosted-import` for Render cutovers instead of copying JSON files manually.
- Treat the seeded demo account as presentation-only data.
- Use [packet-intake-rehearsal.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/packet-intake-rehearsal.md) when the goal is first-live-packet confidence, not just generic app smoke coverage.
