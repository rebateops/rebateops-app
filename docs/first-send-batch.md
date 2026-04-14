# First Send Batch

Updated: March 25, 2026

## Goal

Turn the researched target pool into a ranked first-wave outreach list before any live emails are sent.

## What qualifies

A target belongs in the first-send batch when it has:

- a usable saved contact route
- no open outbound thread yet
- an active pre-pilot stage
- enough fit and blocker signals to justify the packet-example ask

## Command

```bash
npm run runtime:first-send-batch
```

This generates a founder-facing batch brief under `runtime/admin-exports/first-send-batch-...` with:

- `summary.json`
- `summary.md`

## Current usage

Use the generated brief to review the top untouched targets before approving any live send batch.

Do not treat the raw ranked export as the final send list by itself.

Before any live send:

- compare the ranked batch against the actual staged-draft targets
- prefer clearer HVAC/home-services fits over broader commercial directory entries when the goal is first-wave learning
- use the current launch rehearsal notes here:
  - [docs/launch-rehearsal.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/launch-rehearsal.md)
