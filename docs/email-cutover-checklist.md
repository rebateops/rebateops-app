# RebateOps Email Cutover Checklist

Updated: April 7, 2026

## Goal

Move the live sender from `rebateops@gmail.com` to `hello@rebateops.co` without breaking
draft mode, inbox triage, or reply continuity, and record what still needs manual deliverability
verification afterward.

## Current state

- primary live sender in-product: `hello@rebateops.co`
- branded domain owned: `rebateops.co`
- fallback/admin inbox: `rebateops@gmail.com`
- product integration model: Gmail API + OAuth
- remaining manual check: SPF, DKIM, DMARC, and one header-level send verification

## Cutover steps

### 1. Verify the Workspace mailbox

- create `hello@rebateops.co`
- confirm you can log into Gmail as `hello@rebateops.co`
- send one test email out from the mailbox
- receive one test email into the mailbox

Status:

- done

### 2. Reconnect RebateOps to the branded inbox

- open `/ops/outbound/settings`
- disconnect the current Gmail connection
- click `Connect Gmail`
- complete the OAuth flow using `hello@rebateops.co`

Success condition:

- the Gmail connection panel shows `hello@rebateops.co` as the connected inbox

Status:

- done

### 3. Update outbound settings

Set:

- `senderEmail = hello@rebateops.co`
- `replyTo = hello@rebateops.co`
- `sendingDomain = rebateops.co`

Leave `rebateops@gmail.com` active outside the app during overlap.

Status:

- done

### 4. Verify the branded inbox inside RebateOps

- create a Gmail draft from `/ops/outbound`
- send one internal test email through `/api/outbound/send`
- confirm `/ops/outbound/inbox` loads the branded inbox
- confirm in-product sender configuration is ready on readiness surfaces

Status:

- done

### 5. Preserve the overlap path

- add forwarding from `rebateops@gmail.com` to `hello@rebateops.co`
- send a test email to `rebateops@gmail.com`
- confirm it arrives in `hello@rebateops.co`
- keep `rebateops@gmail.com` as backup/admin/recovery

Status:

- done

### 6. Update public and operational references

After the branded inbox is verified:

- update Stripe contact email if desired
- update any docs or product copy that still present `rebateops@gmail.com` as the primary sender
- keep `rebateops@gmail.com` documented as fallback/admin during the overlap window

## Remaining manual deliverability checks

These are not proved by OAuth or sender settings alone:

- confirm `SPF` for `rebateops.co`
- confirm `DKIM` for `hello@rebateops.co`
- confirm `DMARC` policy exists and is recorded
- send one live internal message and inspect headers for pass/fail evidence
- record the results in [mailbox-readiness-runbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/mailbox-readiness-runbook.md)

## Do not do these too early

- do not disconnect `rebateops@gmail.com` before `hello@rebateops.co` sends and receives mail
- do not update public references before the branded inbox is verified in RebateOps
- do not stop checking `rebateops@gmail.com` until forwarding is confirmed

## Final success condition

RebateOps sends and receives through `hello@rebateops.co`, `rebateops.co` is the sending domain,
`rebateops@gmail.com` remains available as the backup/admin inbox, and the remaining
deliverability checks are recorded separately.
