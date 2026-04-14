# Human Gates Package

Updated: April 7, 2026

## Purpose

This package defines the only blockers that should trigger human escalation before live pilot operations.

## True External Gates

### 1. Mailbox verification

Current state:

- Gmail inbox is connected for `hello@rebateops.co`
- `rebateops.co` is owned and live
- live email send is available from the outbound queue
- branded sending is configured in-product

What is still needed:

- confirm `SPF`, `DKIM`, and `DMARC`
- record one sent-message header verification
- confirm reply ownership once deliverability is verified
- keep `rebateops@gmail.com` as the backup/admin inbox during overlap

Unlocks:
- branded contractor communications
- cleaner deliverability and trust
- lower perceived risk on outbound pilot outreach

### 2. Real Contractor Documents

- Provide real packet samples from target contractors.
- Provide rejection or correction examples when available.

Unlocks:
- stronger extraction validation
- realistic checklist edge cases
- better pilot confidence

### 3. Commercial wording

Unlocks:
- safer closes
- cleaner invoice language
- fewer pricing/trust surprises once outreach starts

### 4. Claims And Legal Boundaries

- Formally approve live sales and site language.
- Formally approve what we can say about filing, approvals, and rebate recovery.

Unlocks:
- safer outbound copy
- safer landing-page messaging
- lower trust and compliance risk

## Operating Rule

If a task does not require one of the four gates above, it should stay in the autonomous build lane.

## Exact Founder Checklist

### Highest priority now

1. Real packet examples

- one approved packet
- one rejected or corrected packet
- optional edge-case packet

2. Commercial wording

- approve indicative pricing wording
- approve live invoice and pilot-scope language

3. Legal boundary approval

- what we can say about filing help
- what we can say about approvals and timelines
- what we can say about rebate recovery

### Required before live outreach

4. Mailbox verification

- confirm SPF / DKIM / DMARC
- record one header-level deliverability check
- confirm the overlap plan from `rebateops@gmail.com`

The app-side Gmail cutover is already done.
What remains is external deliverability verification and documentation before live outreach.
Use:

- [email-cutover-checklist.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/email-cutover-checklist.md)
- [mailbox-readiness-runbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/mailbox-readiness-runbook.md)

## Default recommendations now adopted

### Pricing

- free triage on `2 redacted packet examples`
- first paid pilot: `30 days`, `up to 10 active jobs`, `indicative $1,500 with final terms in the signed pilot agreement`
- post-pilot direction: `$500/month + $50 per active packet`

### Claims boundary

Allowed:

- prepare
- organize
- track
- draft
- collect
- assist

Not allowed:

- guarantee approval
- guarantee timeline
- guarantee rebate recovery
- imply autonomous end-to-end filing
