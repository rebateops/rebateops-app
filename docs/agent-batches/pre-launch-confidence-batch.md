# Pre-Launch Confidence Batch

## Core Problem

RebateOps is close enough to launch that the remaining blocker is no longer raw infrastructure. The blocker is confidence.

Before any live outreach is sent, this batch should answer two questions:

1. Does the public brand and website feel fully customer-ready, with a clean prospect path and no founder-only collateral leaking into the main experience?
2. Is the product truly ready for the first real packet reply, attachment import, review workflow, and next-step decision without manual rescue?

## Batch Goal

Run a bounded confidence pass across brand, messaging, and first-live-packet workflow readiness.

This batch is not for growth, lead generation, or broad feature ideation. It is for finding the narrowest set of issues that would undermine trust or cause the first live packet experience to fail.

## Constraints

- No live outreach should be sent during this batch.
- Do not recommend growth experiments as the next step unless confidence is already high.
- Do not recommend major platform expansion unless it directly improves:
  - customer trust
  - first-packet readiness
  - operator confidence
- Preserve the safe-claims boundary:
  - allowed language centers on `prepare`, `track`, `collect`, `draft`, `surface`, and `assist`
  - avoid guarantees about approval, approval timing, rebate recovery, or autonomous filing

## Role-Specific Problems To Solve

### `pilot_operator`

Audit the full public website and collateral surface as a prospect journey.

Required outputs:
- classify each public page or asset as:
  - `keep public and primary`
  - `keep public but secondary/share-only`
  - `remove from customer path`
- identify confusing, internal, or credibility-reducing pages, links, downloads, and CTAs
- recommend the cleanest customer-facing `golden path` from first visit to first conversation

### `claims_guard`

Audit the customer-facing language and trust posture.

Required outputs:
- identify awkward phrasing, internal jargon, over-claims, or trust-reducing wording
- review homepage, proof, pilot offer, about, payment, checklist, first-wave outreach copy, and public collateral language
- preserve the safe-claims boundary while recommending stronger wording
- produce a short brand-voice guardrail for future edits

### `workflow_architect`

Audit the first real packet lifecycle.

Required outputs:
- describe the expected happy path from Gmail reply to packet review
- identify the highest-risk failure points in:
  - target matching
  - attachment saving/import
  - sample review job creation
  - document review handoff
  - next-step playbooks
  - operator visibility
- recommend the minimum refinements needed before first live packet intake

### `builder_agent`

Synthesize the findings into one small implementation sequence.

Required outputs:
- top 5-8 refinements before outreach
- exact execution order
- what can wait until after first replies
- explicit `go / not yet` launch recommendation

## Acceptance Criteria

This batch is successful only if it produces all of the following:

- a clear split between customer-facing pages, share-only collateral, and founder-only materials
- a concrete list of wording and trust issues across the site, PDFs, and outreach copy
- a concrete first-live-packet readiness assessment with real failure points
- a prioritized refinement sequence small enough to execute before launch
- an explicit recommendation answering:
  - `Are we confident enough to send the first wave yet?`
  - if not, `what exact refinements must happen first?`
