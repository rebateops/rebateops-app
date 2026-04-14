# Mailbox Readiness Runbook

Updated: April 8, 2026

Use this after OAuth and sender settings are already working.

## What this runbook proves

- the inbox is configured in-product
- the domain passes mailbox-side checks outside the product
- one real internal send produced usable deliverability evidence

## Checks

### 1. DNS records

- `SPF` present for `rebateops.co`
- `DKIM` enabled for `hello@rebateops.co`
- `DMARC` policy published

Record:

- pass / fail
- where checked
- timestamp

### 2. Internal send

- send one internal email from `hello@rebateops.co`
- confirm it arrives
- inspect headers for authentication results

Record:

- recipient
- subject
- `SPF` pass / fail
- `DKIM` pass / fail
- `DMARC` pass / fail
- notes

### 3. RebateOps surfaces

- `/ops/outbound/settings` shows `hello@rebateops.co`
- `/ops/outbound/inbox` loads correctly
- `/ops/human-gates` is updated with the current evidence state

## Current expected status

- OAuth and sender settings: done
- fallback inbox overlap: done
- DNS / header evidence: manual check still required

## Current automated DNS findings

Last automated check:
- see `runtime/rebate-store/mailbox-readiness.json`

Current status:
- `SPF`: passing
- `DKIM`: passing
- `DMARC`: missing
- `MX posture`: failing because the domain currently mixes `smtp.google.com` with the legacy `aspmx` Google MX set

## Exact fixes to apply in Cloudflare

1. Publish a DMARC TXT record

- `Type`: `TXT`
- `Name`: `_dmarc`
- `Content`: `v=DMARC1; p=none; rua=mailto:hello@rebateops.co`

2. Choose one Google Workspace MX mode and remove the other

Preferred modern setup:
- keep only `smtp.google.com` at priority `1`
- remove:
  - `aspmx.l.google.com`
  - `alt1.aspmx.l.google.com`
  - `alt2.aspmx.l.google.com`
  - `alt3.aspmx.l.google.com`
  - `alt4.aspmx.l.google.com`

Supported legacy setup instead:
- remove `smtp.google.com`
- keep only the `aspmx` set

Do not mix the two modes.

## After DNS changes

1. Wait for propagation.
2. Run:
   - `npm run validate:mailbox`
3. Send one internal test email from `hello@rebateops.co`.
4. Record the header results:
   - `SPF`
   - `DKIM`
   - `DMARC`
5. Save the evidence in `/ops/human-gates`.
