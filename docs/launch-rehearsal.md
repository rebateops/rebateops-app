# Launch Rehearsal

Updated: April 6, 2026

## Objective

Run one founder-led pre-send review before any live outreach goes out.

This document is the practical handoff for launch readiness:

- what must be true before the first wave
- which targets are strongest right now
- which targets should wait for more review
- what should happen immediately after the first send

## Key call

Do **not** blindly send the current ranked `wave_1` export as-is.

Why:

- the current ranked top batch leans heavily toward MCA-listed commercial/mechanical firms
- those accounts may still be useful, but they are less obviously aligned with the current `northern Illinois HVAC rebate paperwork` wedge than the smaller contractor targets already staged in Gmail
- the strongest current live-send candidates are still the residential/light-commercial HVAC targets with:
  - explicit heat-pump or rebate relevance
  - office-manager style contact routes
  - staged drafts already sitting in Gmail

## Pre-Send Checklist

All of these should be true before the first live wave:

### 1. Message and offer

- the homepage, proof page, pilot offer, checklist page, and billing page all reflect current launch language
- the public offer still matches the live billing posture:
  - `30 days`
  - `up to 10 active jobs`
  - `$1,500`
- the first email still leads with the free packet-triage offer, not the paid pilot
- the CTA in the first email is still one simple ask:
  - send one approved packet and one rejected or corrected example

### 2. Inbox and send path

- Gmail is connected to `hello@rebateops.co`
- outbound settings show:
  - `hello@rebateops.co`
  - `reply-to = hello@rebateops.co`
  - `sendingDomain = rebateops.co`
- draft creation works through the branded inbox
- both `hello@rebateops.co` and `rebateops@gmail.com` still land in the active inbox
- mailbox verification is recorded separately:
  - SPF / DKIM / DMARC checked
  - external send / reply test checked
  - evidence captured in the mailbox verification runbook

### 3. Payment and close posture

- Stripe is live and able to accept payment
- the invoice wording matches the live pilot offer
- no public or private payment language implies approval guarantees or autonomous filing

### 4. Reply handling

- checklist requests can be answered from the inbox playbook
- packet-example replies can be logged and imported into the review flow
- wrong-contact replies can be logged without losing the thread
- interested replies can be promoted into walkthrough or pilot motion
- `npm run smoke:packet-intake` passes against the current local server
- the operator understands `importStatus`, `reviewJobHref`, and the rejection-reason requirement for live assets

### 5. Operator discipline

- the first wave is sent in one session
- the template does not change in the middle of the wave unless a real mistake is found
- all replies are triaged inside RebateOps before Gmail cleanup

## Recommended First Wave

### Group A: strongest current send candidates

These are the best current live-send candidates because they already have drafts staged, direct office-style emails, and clearer HVAC/heat-pump relevance.

1. `Eco Temp HVAC`
   Reason:
   public heat-pump page, rebate-language overlap, strong Illinois fit, and staged draft already present.

2. `A-All Temp Heating & Cooling`
   Reason:
   Naperville-area heat-pump fit, likely paperwork friction, staged draft already present.

3. `Mid-City Heating & HVAC`
   Reason:
   classic Chicago HVAC shop, useful for testing whether packet pain resonates beyond pure electrification branding.

4. `Knights HVAC`
   Reason:
   larger suburban operator with enough office volume to make paperwork drag believable.

5. `Eco Air Pros Heating & Cooling`
   Reason:
   explicit heat-pump positioning and public office email with staged draft already present.

6. `CHR Mechanical`
   Reason:
   solid Naperville-area fit with explicit heat-pump installation language and staged draft already present.

7. `Althoff Home Services`
   Reason:
   strongest home-services style fit in the current batch with explicit savings and heat-pump relevance.

### Group B: acceptable additions after one more manual review

These can round the wave to 10, but they should be read carefully before send because they are less clearly aligned than Group A.

8. `Northern Weathermakers HVAC`
   Reason:
   still HVAC-branded and office-contactable, but not as clearly packet-example-ready as the staged seven.

9. `Scheck Mechanical Corp.`
   Reason:
   HVAC-service relevance and direct email route, but broader commercial/mechanical posture means fit is less certain.

10. `Core Mechanical, Inc.`
    Reason:
    likely energy-efficiency overlap and direct email route, but still feels more exploratory than the staged HVAC/home-services targets.

## Targets To Hold Back

Hold these until later unless a stronger fit signal appears:

- `Kraemer Contracting Group, Inc.`
- `Hill Group`
- `Quality Control Systems, Inc.`
- `Premier Mechanical, Inc.`
- `Precision Control Systems`
- `Nooter Chicago`

Why:

- these feel more like broad commercial/mechanical directory targets than obvious first-wave HVAC rebate offices
- they may still matter later, especially if the packet ask resonates with larger operations
- they are weaker as the **first** live learning batch

## Launch Recommendation

Recommended first live wave:

- send Group A first
- only fill slots `8-10` from Group B after one last draft review

If that last review still feels shaky, it is better to send **7 high-confidence emails** than **10 mixed-quality emails**.

The goal of the first wave is learning quality, not arbitrary volume.

## Reply Review Standard

After the first live wave, review:

- who replied at all
- who asked for the checklist
- who sent packet examples
- who redirected us to the right contact
- who was clearly the wrong fit

Then answer these four questions:

1. Did the packet ask feel narrow enough?
2. Did the office-style contact route matter?
3. Did the smaller HVAC/home-services targets outperform the broad MCA firms?
4. Did the inbox workflow absorb the replies cleanly?

## Immediate Next Action

Before authorizing live send:

1. read the staged drafts for Group A
2. decide whether Group B slots `8-10` are strong enough
3. confirm the launch rule:
   `we send only the reviewed list, not the raw ranked export`
4. rerun `npm run smoke:packet-intake` after any packet-flow change and before the first live packet is handled
5. keep these runbooks current:
   - [mailbox-readiness-runbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/mailbox-readiness-runbook.md)
   - [packet-intake-rehearsal.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/packet-intake-rehearsal.md)
