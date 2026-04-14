# Pre-Launch Review Task List

Updated: April 7, 2026

This task list synthesizes the multi-agent review sweep across:

- core product architecture
- operator UX
- public site / customer-facing surfaces
- messaging / commercial positioning
- launch ops / billing / outbound readiness
- QA and rehearsal coverage

The goal is not more feature work. The goal is disciplined launch confidence.

## Hard blockers before launch

1. Make runtime JSON persistence atomic

- `jobs.json` and related runtime writes should use temp-file + rename semantics instead of direct overwrite writes.
- This is the clearest data-integrity blocker from the architecture review.
- Primary files:
  - [src/lib/json-file.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/json-file.ts)
  - [src/lib/rebate-store.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/rebate-store.ts)

2. Validate full job and packet payloads before persistence

- `document` validation exists, but normalized `job` and `packet` records still need schema validation before every write path.
- This should fail closed, not fail later in the UI.
- Primary files:
  - [src/lib/artifact-validation.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/artifact-validation.ts)
  - [src/lib/rebate-store.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/rebate-store.ts)
  - [src/app/api/jobs/[id]/route.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/api/jobs/%5Bid%5D/route.ts)

3. Remove raw asset injection from generic job PATCH

- The generic job update path should not accept caller-supplied `assets` with arbitrary `storedPath` values.
- File reads must only serve paths rooted under the expected job uploads directory.
- Primary files:
  - [src/lib/rebate-api.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/rebate-api.ts)
  - [src/app/api/jobs/[id]/files/[fileId]/route.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/api/jobs/%5Bid%5D/files/%5BfileId%5D/route.ts)

4. Tighten live-send readiness so sender and connected inbox actually match

- `liveEmailSendReady` should require either:
  - `connectedEmail === senderEmail`
  - or an explicit verified send-as alias record
- The UI should block or clearly warn on mismatch.
- Primary files:
  - [src/lib/gmail.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail.ts)
  - [src/lib/live-outbound.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/live-outbound.ts)
  - [src/components/gmail-connection-panel.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/gmail-connection-panel.tsx)

5. Make launch gates depend on current evidence, not optimistic flags

- `preSendReady` should not go green unless the current frozen wave actually has the required drafts and evidence.
- Add a distinct first-live-packet rehearsal gate.
- Add a distinct deliverability verification gate.
- Primary files:
  - [src/lib/outreach-launch.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/outreach-launch.ts)
  - [src/app/ops/outreach-launch/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/outreach-launch/page.tsx)
  - [src/app/ops/human-gates/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/human-gates/page.tsx)

## High-priority fixes before first wave

6. Make single-file upload cleanup transactional

- If upload validation or persistence fails after writing a file, clean up the file instead of leaving orphaned disk state behind.
- Mirror the rollback behavior already used in saved-Gmail attachment import.
- Primary files:
  - [src/lib/rebate-store.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/rebate-store.ts)
  - [src/app/api/jobs/[id]/files/route.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/api/jobs/%5Bid%5D/files/route.ts)

7. Make the inbox-to-review handoff more explicit

- Turn import outcomes into clear operator states:
  - `Imported -> Open review job`
  - `Duplicate only -> Review existing files`
  - `No attachments -> Queue checklist`
  - `Failed -> Retry import`
- The current flow still assumes too much product familiarity.
- Primary files:
  - [src/app/ops/outbound/inbox/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/outbound/inbox/page.tsx)
  - [src/components/gmail-message-actions.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/gmail-message-actions.tsx)
  - [src/lib/gmail-inbox.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail-inbox.ts)

8. Show Gmail provenance directly in docs-review

- Gmail-imported assets should be visibly marked in the review queue, not only inside deeper asset detail.
- This matters for the first real packet because it helps the operator trust continuity from reply to review.
- Primary files:
  - [src/app/ops/docs-review/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/docs-review/page.tsx)
  - [src/lib/document-review.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/document-review.ts)

9. Add a `Current operator motion` block to the target cockpit

- The target page is powerful, but the next action is still too implicit.
- Add a compact block that answers:
  - latest reply state
  - whether packet examples were imported
  - whether review is pending
  - exact next action
- Primary file:
  - [src/app/ops/targets/[id]/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/targets/%5Bid%5D/page.tsx)

10. Strengthen review acceptance when extraction suggestions remain unresolved

- Accepting live proof with unresolved extraction suggestions should feel deliberate, not casual.
- Require either:
  - resolving suggestions first
  - or a stronger acknowledgement step
- Primary file:
  - [src/components/job-asset-panel.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/job-asset-panel.tsx)

11. Require real first-wave draft coverage for launch readiness

- Every frozen first-wave target should have the correct request draft in `draft` or `ready` state before the send gate can clear.
- Curated targets should also respect real personalization readiness.
- Primary files:
  - [src/lib/outreach-launch.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/outreach-launch.ts)
  - [src/lib/target-send-batch.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-send-batch.ts)

## Messaging and public-surface cleanup

12. Remove or truly hide founder/support collateral from the public host

- Main concern: public boundary discipline, not copy quality.
- Founder-only routes should not look intentionally public.
- Strong candidates to remove from public host or isolate more aggressively:
  - `/brand/`
  - `/email-signature/`
  - `/press-kit/`
  - `/billing-assets/`
  - `/case-study/`
- Primary files:
  - [marketing-site/_redirects](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/marketing-site/_redirects)
  - affected pages under [marketing-site](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/marketing-site)

13. Rewrite the About hero to sound less founder-internal

- The About page is close, but still reads like launch-stage product framing instead of contractor-facing trust language.
- Primary file:
  - [marketing-site/about/index.html](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/marketing-site/about/index.html)

14. Unify commercial scope across close playbooks and public materials

- Canonical live offer should remain:
  - `30 days`
  - `up to 10 active jobs`
  - `indicative $1,500`
- Any stale `two weeks` / `3-10 jobs` references need to be removed.
- Primary files:
  - [src/lib/pilot-close-playbook.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/pilot-close-playbook.ts)
  - related pricing / close docs

15. Keep one canonical customer-facing descriptor

- Current recommended descriptor:
  - `Paperwork support for HVAC rebate contractors`
- Keep using the plainer customer-facing version rather than drifting back into more internal-sounding “submission-readiness” language.
- Primary files:
  - [src/lib/brand.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/brand.ts)
  - launch-facing pages, PDFs, social cards, and signatures

## QA and validation improvements

16. Make `validate:launch` include schema validation

- `npm run validate-schema` should be part of the standard launch validator.
- Failure should be treated as a hard blocker.
- Primary files:
  - [scripts/validate-launch.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/validate-launch.mjs)
  - [package.json](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/package.json)

17. Add a real-world mailbox evidence gate

- Keep mock Gmail rehearsals, but require saved evidence for:
  - one real branded send
  - one real reply
  - deliverability/header verification
- This should live as a human gate that launch validation checks.

18. Make packet-intake rehearsal more realistic

- Add mixed fixtures:
  - one PDF
  - one image
  - one multi-file packet bundle
- Rehearse partial imports and cleanup behavior, not just single text upload.
- Primary file:
  - [scripts/smoke/packet-intake-rehearsal.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/smoke/packet-intake-rehearsal.mjs)

19. Add negative-path evidence checks for human gates

- Prove that empty / malformed / placeholder evidence does not clear a gate.
- Primary files:
  - [scripts/smoke/human-gates-rehearsal.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/smoke/human-gates-rehearsal.mjs)
  - [scripts/validate-launch.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/validate-launch.mjs)

20. Validate non-empty public artifacts in launch checks

- Add a lightweight artifact check for:
  - public HTML surfaces
  - pilot PDF
  - proof PDF
  - key asset existence / non-empty output
- Primary file:
  - [scripts/validate-launch.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/validate-launch.mjs)

## Recommended execution order

1. Fix runtime integrity blockers:
   - atomic JSON writes
   - full job/packet validation
   - remove raw asset injection path
2. Tighten launch/send gates:
   - inbox/sender match
   - real draft coverage
   - current evidence-based launch readiness
3. Make first-live-packet operator flow clearer:
   - explicit inbox outcomes
   - Gmail provenance in docs-review
   - target `Current operator motion`
4. Improve validation and rehearsals:
   - schema in `validate:launch`
   - more realistic packet fixtures
   - negative-path gate validation
   - public artifact checks
5. Final public/commercial cleanup:
   - founder collateral boundary
   - about hero
   - pilot-close scope alignment

## Current launch recommendation

`Not yet.`

The project is materially stronger than before, and the public language is now mostly launch-safe. But there are still a few real product and validation blockers that should be addressed before the first wave goes out:

- runtime persistence integrity
- stricter job/packet validation
- safer asset update/read boundaries
- tighter live-send readiness rules
- more realistic launch evidence and rehearsal gates
