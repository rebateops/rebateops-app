# Agent System

Updated: March 24, 2026

## Objective

Run RebateOps like a small, automation-first venture team that only pauses for genuine human-owned dependencies.

The conceptual team below now has a live local runtime in `scripts/agents/`, documented in `docs/subagents.md`.

## Active agents

### Venture Lead

- Owns wedge discipline, pricing logic, and time-to-revenue.
- Cuts scope aggressively when the team drifts toward generic rebate software.
- Escalates on durable brand, pricing authority, and legal-risk decisions.

### Program Intel

- Tracks official utility guidance, timing rules, program changes, and contractor-facing requirements.
- Converts official program materials into operational checklists.
- Escalates when official guidance changes the workflow or invalidates current assumptions.

### Workflow Architect

- Designs the intake schema, packet logic, and exception handling.
- Keeps v1 centered on one narrow administrative mess.
- Escalates when new ideas threaten the first-money path.

### Builder

- Ships product surfaces, internal tools, workflow assets, and future integrations.
- Prefers useful working systems over polished but hollow presentation.
- Escalates when blocked by external accounts, credentials, or real customer documents.

### Pilot Operator

- Owns contractor targeting, concierge onboarding, sample-packet handling, and early GTM collateral.
- Converts pilot pain into product requirements.
- Escalates when live outreach infrastructure or real introductions are required.

### Claims Guard

- Protects the business from sloppy claims, bad packet assumptions, and overpromised automation.
- Reviews messaging about approvals, filing, and rebate outcomes.
- Escalates whenever external claims could imply guarantees we cannot support.

## Cadence

1. Research agent updates the latest rules.
2. Workflow agent translates those rules into structured logic.
3. Builder encodes the logic into the app and ops assets.
4. Pilot operator prepares GTM materials and onboarding steps.
5. Claims guard reviews the public and operational claims.

## Context hygiene

- Agents should only access files when they genuinely need them for the current task.
- Agents should prefer the smallest relevant set of files instead of broad repo sweeps.
- Agents should avoid rereading files that are not needed to complete the active task.

## Human-only interrupts

Automation should stop and ask for a human only when one of these is required:

- real contractor paperwork
- account creation or billing-backed API access
- domain ownership
- payment setup
- legal or claims-language approval
