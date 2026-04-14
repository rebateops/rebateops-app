# Packet Intake Runbook

Updated: April 7, 2026

Use this for the first real packet-example reply.

## Expected operator path

1. Open `/ops/outbound/inbox`
2. Confirm the target match:
   - `high` confidence can move forward directly
   - `medium` or `low` confidence should be manually confirmed before logging packet examples or queueing follow-up
3. Match the reply to the correct target if needed
4. Use the packet-example action with attachment saving enabled
5. Confirm:
   - `importStatus = imported`
   - `reviewJobHref` is present
   - imported files show a Gmail-origin source note inside the review job
   - the target note mentions the import
6. Open the linked review job
7. Review files in `/ops/docs-review?filter=pending_validation`
8. For each live file:
   - keep pending, or
   - accept as `real_accepted`, or
   - reject as `real_rejected` with a reason code
9. If a file still has pending extraction suggestions, decide whether to apply them before accepting the file as live proof

## Failure handling

If `importStatus = failed`:

- do not mark the message handled
- do not assume `sample_docs` is complete
- retry the import after reviewing the error

If a live file is rejected:

- a `validationReasonCode` is required
- the file should leave `pending_validation`
- the file should appear in `rejected`

## Confidence checks

Before launch, verify:

- `npm run smoke:packet-intake`
- one manual review of the inbox action copy
- one manual review of the docs-review filters
