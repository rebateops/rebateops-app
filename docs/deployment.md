# Deployment Readiness

RebateOps is still file-backed by design, so deployment needs two things:

- a stable public app URL for share links
- writable persistent storage for `runtime/rebate-store`

## Required environment variables

- `APP_URL`
  Use the full public origin for the running app, for example `https://app.rebateops.com`.
- `NEXT_PUBLIC_APP_URL`
  Keep this aligned with `APP_URL` so server-rendered and client-generated share links use the same host.

## Optional environment variables

- `OPENAI_API_KEY`
  Only needed for targeted AI extraction and the local subagent runtime.
- `REBATEOPS_AUTOMATION_RUNNER_MODE`
  Set to `cloud` when the automation cycle should be driven by a hosted cron worker instead of the local Mac scheduler. Defaults to `local`.
- `REBATEOPS_AUTOMATION_TOKEN`
  Required for hosted automation. The Cloudflare cron worker sends this bearer token to `POST /api/automation/run-cycle`.
- `REBATEOPS_OPERATOR_USER`
  If set together with `REBATEOPS_OPERATOR_PASSWORD`, RebateOps will require HTTP Basic Auth for `/ops` and non-public `/api` routes on non-local hosts.
- `REBATEOPS_OPERATOR_PASSWORD`
  Pair with `REBATEOPS_OPERATOR_USER` to protect the operator app and mutating APIs on public deployments.
- `OPENAI_AGENT_MODEL`
  Defaults to `gpt-5-mini` for the worker runtime.
- `OPENAI_AGENT_INTERVAL_MS`
  Controls local subagent polling cadence.

## Container path

The repo now builds with Next.js standalone output and includes a production `Dockerfile`.

Build:

```bash
docker build -t rebateops .
```

Run locally:

```bash
docker run \
  --rm \
  -p 3000:3000 \
  -e APP_URL=http://localhost:3000 \
  -e NEXT_PUBLIC_APP_URL=http://localhost:3000 \
  -v "$(pwd)/runtime:/app/runtime" \
  rebateops
```

Local production start after `npm run build`:

```bash
APP_URL=http://localhost:3000 \
NEXT_PUBLIC_APP_URL=http://localhost:3000 \
npm run start
```

You can also choose the port explicitly:

```bash
APP_URL=http://localhost:3013 \
NEXT_PUBLIC_APP_URL=http://localhost:3013 \
npm run start -- --port 3013
```

## Runtime notes

- Mount `runtime/` as a writable volume if you want jobs, targets, exports, and share-link activity to survive restarts.
- For Render cutovers, set `REBATEOPS_RUNTIME_ROOT` to the mounted persistent disk path, not the container filesystem.
- If `APP_URL` is missing, outbound request messages can still fall back to the request origin when the link is created from a live request route, but background/server-generated operator views may not know the right host.
- Internal operator boards now use relative `/share/...` links so they stay correct even when the app is not running on `localhost:3000`.
- `GET /api/health` now returns a lightweight readiness payload with `runtimeReady`, which is suitable for basic deployment checks and smoke-test baselines.
- `npm run start -- --port 3013` now maps through to the standalone server correctly, so local production boots can mirror deployment port settings instead of relying on `next start`.
- `npm run start` now provisions the standalone `.next/static` and `public/` asset links automatically before boot, which prevents browser-facing JS/CSS/font 404s on local production runs.
- For local production verification, the standalone server now links back to the workspace `runtime/` directory instead of maintaining a separate `.next/standalone/runtime` data tree. That keeps `npm run start`, smoke runs, admin scripts, and the local ops workspace on the same persisted data.
- `npm run smoke:app` now snapshots and restores the local runtime automatically, and it verifies both HTML routes and referenced standalone `_next/static` assets so production-style regressions are caught earlier.

## Pre-deploy checklist

- Set `APP_URL` and `NEXT_PUBLIC_APP_URL` to the final public origin.
- If the app will be reachable on a public host, set `REBATEOPS_OPERATOR_USER` and `REBATEOPS_OPERATOR_PASSWORD` before exposing `/ops`.
- Decide where `runtime/rebate-store` will persist.
- Decide whether automation will run in `local` or `cloud` mode.
- If using `cloud` mode, deploy the Worker in [cloudflare/automation-runner](/Users/cameronsprenger/Projects/nightshift/cloudflare/automation-runner) and set the same `REBATEOPS_AUTOMATION_TOKEN` on both the app host and the Worker.
- Package the source-of-truth local runtime with `npm run runtime:package`.
- Import that archive into the hosted app with `npm run runtime:hosted-import -- --baseUrl=<hosted-url> --package=<archive>`.
- Verify the hosted cutover with `npm run runtime:verify-hosted -- --baseUrl=<hosted-url> --run-cycle`.
- Confirm a sending domain/inbox before turning manual outbound drafts into real sends.
- Add real contractor documents before relying on AI extraction for pilot work.

## Render blueprint notes

The repo now includes [render.yaml](/Users/cameronsprenger/Projects/nightshift/render.yaml) for the Option 1 cutover:

- Docker web service
- starter plan
- `/api/health` health check
- persistent disk mounted at `/var/data/rebateops-runtime`
- `REBATEOPS_RUNTIME_ROOT=/var/data/rebateops-runtime`
- `REBATEOPS_AUTOMATION_RUNNER_MODE=cloud`

Important nuance: Render Blueprints still need a Git-backed repo. If this workspace is not yet pushed to GitHub/GitLab/Bitbucket, create the Render service in the Dashboard after pushing a remote or use the Dashboard’s Docker/image flow.

For the manual dashboard path, use [render-manual-cutover.md](/Users/cameronsprenger/Projects/nightshift/docs/render-manual-cutover.md) and `npm run runtime:render-brief`.
