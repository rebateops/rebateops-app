# Automation Audit Batch

## Goal

Run a bounded native-agent audit of the approval-gated autopilot layer so RebateOps can catch automation drift before it creates trust, workflow, or launch-readiness issues.

This batch is not for broad product ideation. It is for tight operational review of:

- customer-surface drift caused by automation output
- claims and approval-boundary drift in reply and follow-up logic
- inbox automation failure patterns
- docs-review and packet-intake bottlenecks introduced by autopilot

## Scope

Review only the parts of the product that matter to the automation loop:

- Gmail inbox triage and reply drafting
- packet intake and review-job creation
- review copilot output and docs-review surfaces
- follow-up automation and schedule ownership
- founder digest, watchdog, and approval queue visibility
- launch-board exposure of automation health

## Roles

### `pilot_operator`

Focus:

- does the automation feel trustworthy and readable to the founder/operator?
- do the inbox and automation boards make it obvious what happened and what still needs a human?
- are customer-facing outputs staying aligned with the approved launch path?

Deliver:

- trust or usability issues in the operator-facing automation path
- customer-surface drift that could leak automation internals into prospect communication
- the cleanest “human takeover” points when automation reaches a boundary

### `claims_guard`

Focus:

- does any automation copy, summary, or suggested next step overstate what RebateOps can do?
- are approval gates still protecting commercial terms, filing claims, and proof decisions?
- do digest or watchdog surfaces imply certainty where there is still ambiguity?

Deliver:

- wording and policy-boundary issues by severity
- safer phrasing for automation-generated summaries or approvals
- explicit guardrails for future automation features

### `workflow_architect`

Focus:

- where can inbox automation, packet import, review copilot, or follow-up logic fail or confuse the operator?
- are automation events, queue states, and job summaries sufficient for recovery?
- what is the minimum missing instrumentation or state model needed to keep the loop trustworthy?

Deliver:

- automation failure points and recovery gaps
- docs-review or packet-intake bottlenecks
- the smallest workflow refinements that materially increase confidence

### `builder_agent`

Focus:

- synthesize the audit into a small technical backlog
- prioritize fixes by trust and automation integrity, not by ambition

Deliver:

- top refinements in execution order
- what can wait until after launch
- explicit go / not-yet guidance for the automation layer

## Rules

- This is a fresh bounded batch. Do not rely on stale pending queue work.
- Agents may create findings only. They must not mutate runtime, send email, or approve anything.
- Prefer narrow, implementable fixes over broad platform expansion.
- Keep recommendations grounded in the current local-first architecture.

## Success Criteria

The batch is successful only if it produces:

- a concrete list of automation trust and usability issues
- a concrete list of automation claims-boundary issues
- a concrete list of inbox / packet-intake / docs-review automation failure points
- a small prioritized refinement sequence for the coding agent
- an explicit statement about whether the approval-gated autopilot is ready for launch use
