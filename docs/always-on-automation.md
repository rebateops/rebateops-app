# Always-On Automation

RebateOps no longer has to depend on the local Mac scheduler.

The new hosted path is:

1. run the RebateOps app on an always-on host with writable `runtime/`
2. set `REBATEOPS_AUTOMATION_RUNNER_MODE=cloud`
3. set `REBATEOPS_AUTOMATION_TOKEN` on the app host
4. deploy the Cloudflare worker under [cloudflare/automation-runner](/Users/cameronsprenger/Projects/nightshift/cloudflare/automation-runner)
5. set the same `REBATEOPS_AUTOMATION_TOKEN` as a Worker secret
6. set `APP_BASE_URL` in the Worker to the public app URL

## Recommended host

For the current file-backed architecture, the safest always-on setup is:

1. host the app on Render with the existing [Dockerfile](/Users/cameronsprenger/Projects/nightshift/Dockerfile)
2. mount a persistent disk at `REBATEOPS_RUNTIME_ROOT`
3. restore the local runtime package onto that mounted path
4. let the Cloudflare worker call the hosted automation cycle every minute

## What changed

- local `launchd` is still supported
- hosted cron now calls `POST /api/automation/run-cycle`
- that route runs:
  - due scheduled sends
  - reply autopilot
  - follow-up autopilot
  - watchdog
  - founder digest
- heartbeat now writes to `runtime/rebate-store/automation-runner-status.json`
- ops surfaces now read a generic automation-runner status instead of assuming `launchd`

## Required app env

- `APP_URL`
- `NEXT_PUBLIC_APP_URL`
- `REBATEOPS_RUNTIME_ROOT`
- `REBATEOPS_AUTOMATION_RUNNER_MODE=cloud`
- `REBATEOPS_AUTOMATION_TOKEN`
- Gmail and outbound env already required for live sends

## Required Worker config

In [wrangler.jsonc](/Users/cameronsprenger/Projects/nightshift/cloudflare/automation-runner/wrangler.jsonc):

- `APP_BASE_URL`

As a Worker secret:

- `REBATEOPS_AUTOMATION_TOKEN`

## Deploy the Worker

```bash
npm run automation:worker:deploy
```

To test locally:

```bash
npm run automation:worker:dev
```

## Manual smoke check

Once the app is publicly hosted and the Worker is deployed:

1. `POST /api/automation/run-cycle` with `Authorization: Bearer <token>`
2. confirm `/api/automation/run-watchdog` returns a healthy heartbeat
3. confirm `/api/outbound/schedule` shows the runner as `cloud`
4. confirm `/api/outreach-launch` still reports `preSendReady: true`

## Runtime cutover flow

On the local source-of-truth repo:

```bash
npm run runtime:package
```

That creates a timestamped package under `runtime/admin-exports/runtime-package-*`.

On the hosted cutover:

```bash
REBATEOPS_BASE_URL=https://your-hosted-app \
REBATEOPS_OPERATOR_USER=... \
REBATEOPS_OPERATOR_PASSWORD=... \
npm run runtime:hosted-import -- --package=/absolute/path/to/rebateops-runtime-package.tar.gz
```

Then verify the hosted state:

```bash
REBATEOPS_BASE_URL=https://your-hosted-app \
REBATEOPS_OPERATOR_USER=... \
REBATEOPS_OPERATOR_PASSWORD=... \
REBATEOPS_AUTOMATION_TOKEN=... \
npm run runtime:verify-hosted -- --run-cycle
```

## Important limitation

This removes the Mac dependency only if the app itself is also hosted on an always-on environment with persistent runtime storage. If the app still runs only on the laptop, moving the cron trigger alone is not enough.
