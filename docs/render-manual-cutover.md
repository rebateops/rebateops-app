# Render Manual Cutover

Use this when you want to move RebateOps to the Option 1 always-on setup without guessing through the Render dashboard.

## 1. Create the Render web service

Use these exact values:

- Service type: `Web Service`
- Name: `rebateops-app`
- Runtime: `Docker`
- Plan: `Starter`
- Root directory: repo root
- Dockerfile path: `./Dockerfile`
- Auto deploy: `Off`
- Health check path: `/api/health`

## 2. Attach the persistent disk

- Disk name: `rebateops-runtime`
- Mount path: `/var/data/rebateops-runtime`
- Size: `10 GB`

This path matters because the app should read and write runtime state from the mounted disk, not the container filesystem.

## 3. Set app environment variables

Required:

- `NODE_ENV=production`
- `APP_URL=https://<your-render-host>`
- `NEXT_PUBLIC_APP_URL=https://<your-render-host>`
- `REBATEOPS_RUNTIME_ROOT=/var/data/rebateops-runtime`
- `REBATEOPS_AUTOMATION_RUNNER_MODE=cloud`
- `REBATEOPS_AUTOMATION_TOKEN=<shared-secret>`
- `GOOGLE_CLIENT_ID=<google-oauth-client-id>`
- `GOOGLE_CLIENT_SECRET=<google-oauth-client-secret>`
- `OPENAI_API_KEY=<openai-api-key>`
- `REBATEOPS_OPERATOR_USER=<basic-auth-user>`
- `REBATEOPS_OPERATOR_PASSWORD=<basic-auth-password>`

## 4. Package the local source runtime

From [~/Projects/nightshift](/Users/cameronsprenger/Projects/nightshift):

```bash
npm run runtime:package
```

This creates a timestamped package under `runtime/admin-exports/runtime-package-*`.

You can print the current live cutover brief any time with:

```bash
npm run runtime:render-brief
```

## 5. Import the runtime into the hosted app

Once the Render app is up and reachable:

```bash
REBATEOPS_BASE_URL=https://<your-render-host> \
REBATEOPS_OPERATOR_USER=... \
REBATEOPS_OPERATOR_PASSWORD=... \
npm run runtime:hosted-import -- --package=/absolute/path/to/rebateops-runtime-package.tar.gz
```

This uploads the archive to `POST /api/admin/runtime/import`, restores `runtime/rebate-store` onto the mounted disk, and creates a backup of whatever runtime was previously there.

## 6. Verify the hosted cutover

```bash
REBATEOPS_BASE_URL=https://<your-render-host> \
REBATEOPS_OPERATOR_USER=... \
REBATEOPS_OPERATOR_PASSWORD=... \
REBATEOPS_AUTOMATION_TOKEN=... \
npm run runtime:verify-hosted -- --run-cycle
```

Successful verification should show:

- `runnerMode: cloud`
- `runnerLoaded: true`
- hosted target count matching local target count
- hosted scheduled batch count matching local scheduled batch count
- `preSendReady: true`
- `missingFirstWaveDraftCount: 0`

## 7. Update Google OAuth

In Google Cloud Console, add:

- `https://<your-render-host>/api/gmail/oauth/callback`

Keep the localhost callback too for development.

Then reconnect Gmail once on the hosted app and confirm:

- connected inbox is `hello@rebateops.co`
- sender email is `hello@rebateops.co`
- reply-to is `hello@rebateops.co`

## 8. Deploy the Cloudflare cron worker

Under [cloudflare/automation-runner](/Users/cameronsprenger/Projects/nightshift/cloudflare/automation-runner):

- set `APP_BASE_URL=https://<your-render-host>`
- set Worker secret `REBATEOPS_AUTOMATION_TOKEN=<same app token>`

Then deploy:

```bash
npm run automation:worker:deploy
```

## 9. Disable the local scheduler

Only do this after the hosted verify step and one real Cloudflare worker tick succeed. This prevents duplicate automation execution between the Mac and the hosted app.

## 10. Rollback if needed

If the hosted cutover is unhealthy:

1. stop the Cloudflare worker
2. leave the local runtime as source of truth
3. restore the latest local runtime backup if needed
4. switch back to `REBATEOPS_AUTOMATION_RUNNER_MODE=local` on the machine you trust

This cutover is intentionally reversible because the runtime stays file-backed in this phase.
