# Scheduled Sends

RebateOps can now queue exact-time outbound email batches and send them automatically through the
existing Gmail path.

## Where to use it

- `/ops/outreach-launch`
  - best for the frozen first-wave launch batch
- `/ops/outbound/schedule`
  - best for any ready email row in the outbound queue

## How it works

- scheduled batches are saved under `runtime/rebate-store/outbound-schedules.json`
- the automation cycle can run in two modes:
  - `local`: the macOS `launchd` worker `co.rebateops.outbound-send.scheduler`
  - `cloud`: the Cloudflare cron worker under [cloudflare/automation-runner](/Users/cameronsprenger/Projects/nightshift/cloudflare/automation-runner)
- both modes drive the same automation tick:
  - due scheduled sends
  - reply autopilot
  - follow-up autopilot
  - watchdog
  - founder digest
- when a batch is due, it sends each selected email through the same Gmail send path used by
  `/api/outbound/send`

## Current operating contract

- only `ready` email rows can be scheduled
- first-wave target emails still require `preSendReady`
- scheduling is blocked until Google OAuth client credentials are configured in the app environment
- cloud mode removes the “keep the Mac awake” requirement, but only if the app itself is also hosted on an always-on environment with persistent runtime storage

## Required environment

The delayed-send worker uses the app's Gmail OAuth refresh flow. That means these variables
must be available to the app process:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

Hosted automation also requires:

- `REBATEOPS_AUTOMATION_RUNNER_MODE=cloud`
- `REBATEOPS_AUTOMATION_TOKEN`

Without them, the scheduler UI stays visible, but batch creation is blocked on purpose so delayed
sends do not fail silently or run without an authenticated automation caller.

## Typical workflow

1. Review the batch in `/ops/outreach-launch` or `/ops/outbound`.
2. Open the schedule panel.
3. Select the emails to include.
4. Choose the exact local send time.
5. Save the batch.
6. Confirm the automation runner is healthy.
7. If the app was just migrated to a hosted runtime, verify the hosted runner with `npm run runtime:verify-hosted -- --baseUrl=<hosted-url> --run-cycle`.

## Notes

- spacing between emails is configurable per batch
- scheduled batches can be cancelled before they run
- failed batches can be re-run from the schedule panel
- sent rows still update the normal outbound communication state
- the hosted worker calls `POST /api/automation/run-cycle` with a bearer token, so public deployments should set both the app token and the worker secret to the same value
