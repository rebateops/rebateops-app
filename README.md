# RebateOps Workspace

This workspace is now focused on `RebateOps`: rebate paperwork and submission automation for heat pump contractors, starting with northern Illinois heat pump rebate and documentation workflows.

This repo now contains:

- A public-facing product site at `/`
- An internal command center at `/ops`
- Research and operating docs in `docs/`
- A local true-subagent runtime in `scripts/agents/`

## Why this product

The current thesis is that rebate operations are painful enough to monetize quickly and structured enough to automate heavily:

- programs change and create real admin overhead
- missing paperwork delays money contractors already earned
- the workflow is repetitive, document-heavy, and rules-driven
- back-office automation is easier to make reliable than live customer-facing automation

The active path is documented in `docs/rebateops-path.md`.

## Getting Started

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

Copy `.env.example` to your real env file before production-style runs if you want share links and outbound request URLs to use the correct host.

## Project structure

- `src/app/page.tsx`: product site and venture thesis
- `src/app/ops/page.tsx`: agent team, backlog, and human-gated blockers
- `src/lib/site-data.ts`: shared content and operating data
- `docs/rebateops-path.md`: current wedge, buyer, offer, and launch path
- `docs/agent-system.md`: autonomous team roles and escalation points
- `docs/offer-and-pricing.md`: ICP, offer shape, and pricing hypothesis
- `docs/mvp-spec.md`: first product scope and workflow model
- `docs/pilot-gtm.md`: pilot positioning, seed targets, and first outreach draft
- `docs/public-packet-analysis.md`: public rebate forms, checklists, and exception patterns
- `docs/checklist-library.md`: first internal checklist library for packet prep
- `docs/subagents.md`: true local worker setup, commands, and API key handoff
- `docs/deployment.md`: app URL, runtime persistence, and container deployment notes
- `docs/gmail-integration.md`: Gmail OAuth setup, runtime token storage, and outbound/inbox workflow
- `tasks/todo.md`: active planning and review log
- `tasks/lessons.md`: reusable lessons and workflow rules

## Current status

The repo is intentionally biased toward speed:

- the market wedge is chosen
- the agent operating system is defined
- the local multi-agent runtime is scaffolded
- the worker pool has completed its first live paid pass
- the current strategy path is documented
- the app and ops surfaces now reflect the RebateOps thesis
- the next disciplined step is pruning the agent-generated backlog before the next paid run

## Verification

```bash
npm run lint
npm run build
npm run smoke:app
npm run agents:init
npm run agents:status
```

`npm run smoke:app` is safe to rerun against a live local server because it restores the file-backed runtime after verification instead of leaving behind extra smoke-test targets and jobs.
`npm run runtime:seed-demo` now resets the runtime to a cleaner pilot demo with a live upload request, one exported packet bundle, and a tokenized status-share example.

## Deployment readiness

The app now supports Next.js standalone builds and includes a production `Dockerfile`. See `docs/deployment.md` for:

- required host env vars like `APP_URL`
- persistent runtime storage expectations
- local container build/run commands
- the lightweight `GET /api/health` route for readiness checks

After `npm run build`, `npm run start` now launches the standalone server artifact instead of `next start`, which matches the production deployment path.
It also supports explicit port flags, for example `npm run start -- --port 3013`.

## Gmail automation

RebateOps can now connect a Gmail inbox for pilot email work. See `docs/gmail-integration.md` for:

- Google OAuth client setup
- the callback URL
- local runtime token storage
- direct send from `/ops/outbound`
- inbox triage from `/ops/outbound/inbox`

## Always-on automation

RebateOps now supports two automation-runner modes:

- `local`: the existing macOS scheduler
- `cloud`: a token-protected hosted automation cycle driven by the Cloudflare worker in `cloudflare/automation-runner`

See [docs/always-on-automation.md](/Users/cameronsprenger/Projects/nightshift/docs/always-on-automation.md) for the cutover path.

For the current Option 1 cutover, the intended production topology is:

- Render-hosted app using [render.yaml](/Users/cameronsprenger/Projects/nightshift/render.yaml)
- persistent disk mounted via `REBATEOPS_RUNTIME_ROOT`
- Cloudflare cron worker under [cloudflare/automation-runner](/Users/cameronsprenger/Projects/nightshift/cloudflare/automation-runner)
- hosted runtime migration using:
  - `npm run runtime:package`
  - `npm run runtime:hosted-import`
  - `npm run runtime:verify-hosted`

## Notes

- This app uses the Next.js App Router.
- The generated project `AGENTS.md` warns that this Next.js version has breaking changes, so local Next docs in `node_modules/next/dist/docs/` were consulted before editing the app files.

For framework details, check the [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying).
