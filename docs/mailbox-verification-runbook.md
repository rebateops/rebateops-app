# Mailbox Verification Runbook

Updated: April 7, 2026

## Purpose

Separate what RebateOps already proves in-app from what still needs external mailbox and DNS verification.

Use this before live outreach.

## Already automated in RebateOps

The app currently proves:

- Gmail OAuth is connected
- the connected inbox is `hello@rebateops.co`
- drafts can be created from `/ops/outbound`
- live sends can be initiated through Gmail APIs
- inbox replies can be read and triaged from `/ops/outbound/inbox`
- sender email, reply-to, and sending domain are configured in runtime
- the Gmail inbox action route can be rehearsed in mock mode with:

```bash
npm run smoke:gmail-inbox
```

Reference runtime state:

- `runtime/rebate-store/gmail-oauth.json`
- `runtime/rebate-store/outbound-settings.json`

## Not verified in-app

The app still does not prove:

- SPF pass
- DKIM pass
- DMARC pass
- deliverability into a real external inbox
- reply routing from a real external inbox

Do not treat “configured in-app” or “mock-rehearsed in-app” as equivalent to “mailbox verified.”

## Verification steps

### 1. Confirm local app state

Check:

- `/ops/outbound/settings` shows `hello@rebateops.co`
- sender email is `hello@rebateops.co`
- reply-to is `hello@rebateops.co`
- sending domain is `rebateops.co`

### 2. Check DNS and mailbox auth outside the app

Verify:

- SPF for `rebateops.co`
- DKIM for the Google Workspace mailbox
- DMARC for `rebateops.co`

Record pass / fail and where it was checked.

### 3. Send a real external deliverability test

Send one test from `hello@rebateops.co` to a personal inbox that is not on the same Workspace.

Confirm:

- the message arrives
- spam placement is acceptable
- sender and reply-to are correct
- headers show SPF / DKIM / DMARC pass if the inbox exposes them

### 4. Confirm reply routing

Reply from that external inbox and confirm:

- the reply lands in `hello@rebateops.co`
- the reply appears in `/ops/outbound/inbox`

### 5. Confirm overlap inbox still works

Send one email to `rebateops@gmail.com` and confirm it still lands in the active inbox during overlap.

## Evidence to record

Capture this before live send:

- date checked
- who checked it
- SPF result
- DKIM result
- DMARC result
- external send result
- external reply result
- overlap inbox result

## Launch rule

Mailbox status is only `verified` when both are true:

1. app-side sender configuration is ready
2. external DNS / deliverability checks are recorded as passed

Until then, treat mailbox work as:

- `automated in app`
- but `externally unverified`
