# Packet Intake Rehearsal

Updated: April 7, 2026

## Purpose

Run one repeatable rehearsal of the first-live-packet flow before outreach.

This closes the gap between “the code path exists” and “the operator has seen it work.”

## What this rehearsal covers

- live-style upload enters the system as `pending_real_validation`
- docs-review shows the asset in the pending validation queue
- rejecting a live asset requires a reason code
- accepting a live asset persists a real-accepted state
- Gmail inbox triage can import packet-example attachments through the real inbox action route
- Gmail checklist replies can queue a follow-up draft through the real inbox action route

## Fast repo-backed rehearsal

From the repo root:

```bash
REBATEOPS_BASE_URL=http://localhost:3000 npm run smoke:packet-intake
```

This script creates a throwaway target/job, uploads rehearsal files, checks docs-review visibility, verifies the reject guard, and restores runtime afterward.

Source:

- `scripts/smoke/packet-intake-rehearsal.mjs`

For the inbox-route rehearsal:

```bash
npm run smoke:gmail-inbox
```

Source:

- `scripts/smoke/gmail-inbox-route-rehearsal.mjs`

For the full software-side launch confidence pass:

```bash
npm run validate:launch
```

## What a successful run proves

- uploaded live assets default to `pending_real_validation`
- docs-review can surface them
- reject-without-reason is blocked
- reject-with-reason succeeds
- accept flow succeeds
- Gmail message triage can import attachments into a review job and preserve Gmail provenance
- Gmail checklist requests can create the next-step draft without touching the live inbox

## What this rehearsal still does not prove

- operator target-matching judgment
- external mailbox deliverability
- legal approval for unredacted-file handling

Those still need separate verification.

## Manual operator walkthrough

After the scripted rehearsal, the operator should be able to explain this path:

1. open `/ops/outbound/inbox`
2. match the reply to a target if needed
3. click `Log packet examples + import to review`
4. confirm the result:
   - `imported`
   - `no_attachments`
   - `failed`
5. if imported, open the returned review job
6. review each asset in `/ops/docs-review`
7. accept valid assets or reject with a required reason code

## Terms to recognize

- `importStatus`
  - `imported`: files landed in the review flow
  - `no_attachments`: reply logged, but there were no files
  - `failed`: import did not complete; operator should retry after checking the error

- `reviewJobHref`
  - the job link that should open after a successful import

- `pending_real_validation`
  - the default state for a live-uploaded asset until an operator accepts or rejects it

## Launch rule

Do not treat first-live-packet handling as ready until:

1. the scripted rehearsal passes
2. the operator walkthrough above is understood
3. mailbox verification is complete in [mailbox-readiness-runbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/mailbox-readiness-runbook.md)
