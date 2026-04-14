# Task Plan

Updated: April 7, 2026

## Current Decision

- [x] Review `tasks/lessons.md` before starting this non-trivial product-direction task.
- [x] Verify the current AI receptionist / AI front-desk market and how crowded the category is.
- [x] Determine whether NightShift can be differentiated enough to win a narrow wedge.
- [x] If differentiation is weak, identify stronger fast-to-market alternatives with high automation potential.
- [x] Recommend a go / sharpen / pivot decision with explicit reasoning.

## Next Selection Pass

- [x] Capture the refined selection rule: the idea may exist already, but must still feel fresh enough to win.
- [x] Research less-saturated spaces with strong automation leverage and clear buyer pain.
- [x] Narrow to a shortlist of ideas that could plausibly hold up against current competition.
- [x] Pressure-test the shortlist for speed to market, monetization, and defensibility.
- [x] Recommend the strongest next idea.

## Execution Phase

- [x] Define the autonomous RebateOps agent team and operating cadence.
- [x] Pivot the product site and ops dashboard from NightShift to RebateOps.
- [x] Define the Illinois ICP, first offer, and pilot pricing structure.
- [x] Build the first execution assets needed before human-only gates.
- [ ] Escalate only when accounts, real contractor data, domain ownership, or payments are required.

## True Subagents

- [x] Review `tasks/lessons.md` before starting the true subagent build.
- [x] Inspect the current repo and package setup for the lightest viable agent runtime.
- [x] Add a real local multi-agent runtime with separate worker processes, role prompts, and file-based queues.
- [x] Add setup docs for the OpenAI API key handoff and local runtime commands.
- [x] Verify the agent scripts locally and re-run project verification after the runtime lands.

## Funded Live Run

- [x] Confirm the worker pool is now mini-first for cost-conscious early build mode.
- [x] Requeue blocked tasks after account funding.
- [x] Run one controlled live worker pass and inspect outputs before enabling continuous execution.
- [x] Review follow-up tasks, memory, and queue state after the first successful pass.
- [x] Decide the next operating mode based on output quality and remaining budget.

## Schema Foundation

- [x] Implement canonical JSON schemas for core RebateOps objects.
- [x] Add a schema validation harness and representative valid fixtures.
- [x] Verify schema validation, lint, and production build after the schema pass.

## Rule Engine

- [x] Inspect the intake and workflow prototype for the cleanest integration point.
- [x] Implement a shared rule-based packet evaluator for missing items and readiness.
- [x] Wire the evaluator into the intake prototype and workflow sample jobs.
- [x] Verify schema validation, lint, and production build after the rule-engine pass.

## Persisted Backend

- [x] Choose and implement a minimal persisted data layer for core RebateOps jobs.
- [x] Add API routes for listing, creating, reading, and updating jobs.
- [x] Build live jobs and job-detail ops views backed by persisted records.
- [x] Derive the review queue from live persisted jobs instead of static data.
- [x] Connect the intake prototype to save real jobs through the API.
- [x] Verify API reads, creates, updates, queue rendering, lint, and production build.

## Operator Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial operator workflow pass.
- [x] Update the persisted job model and API with the smallest safe support for operator notes.
- [x] Add operator note controls on the live job detail page without breaking the existing draft update flow.
- [x] Add lightweight filtering on the live jobs workspace so operators can focus on blocked or ready jobs faster.
- [x] Verify API note updates, UI rendering, lint, and production build.

## Document Review Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial document-review pass.
- [x] Refactor document derivation so reviewed states survive draft updates when the underlying doc is still present.
- [x] Add operator controls for marking received documents as reviewed from the live job detail page.
- [x] Verify document review updates through the API, rendered UI, lint, and production build.

## Ownership And Timeline Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial ownership/timeline pass.
- [x] Extend persisted job records and API validation with ownership and lightweight timeline support.
- [x] Add operator controls for assignment and next-touch timing plus a timeline view on the live job detail page.
- [x] Surface assignee and next-touch timing in the review queue.
- [x] Verify ownership updates, timeline rendering, lint, and production build.

## Follow-Up Discipline Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial follow-up discipline pass.
- [x] Extend persisted job records and API validation with communication logging and derived SLA state.
- [x] Add communication logging controls plus SLA/touch-state rendering on the live job detail and queue.
- [x] Verify communication logging, overdue rendering, lint, and production build.

## Full Buildout

- [x] Review `tasks/lessons.md` before starting this non-trivial multi-phase implementation pass.
- [x] Expand the shared persistence model for outbound workflow actions, document assets, packet assembly/export, targets, leads, and share links.
- [x] Implement outbound workflow automation with parameterized templates, message composer state, recommended-message logic, and queue filters.
- [x] Add real document intake with local file storage, classification, extraction suggestions, and accept-into-draft controls.
- [x] Build packet assembly/export with checklist tracking, packet states, snapshot locking, and local PDF/bundle export artifacts.
- [x] Add pilot GTM persistence and surfaces for targets, contacts, activities, inbound leads, outreach sequences, and onboarding checklists.
- [x] Add pilot-facing signed-link views plus requested-upload flows for shared status and missing-doc collection.
- [x] Verify API flows, runtime artifacts, lint, and production build across all five phases.

## Targeted AI Extraction

- [x] Review `tasks/lessons.md` before starting this non-trivial post-buildout pass.
- [x] Add operator-invoked AI extraction for uploaded documents with conservative model defaults and no automatic draft writes.
- [x] Surface AI extraction state and suggested fields in the job asset workflow without breaking deterministic extraction.
- [x] Add reusable outreach-sequence drafting on target records using the existing template system.
- [x] Verify extraction, targets, lint, and production build after the pass.

## Upload Request Flow

- [x] Review `tasks/lessons.md` before starting this non-trivial request-flow pass.
- [x] Add a single server-side upload-request action that creates a share link and saves a matching outbound draft together.
- [x] Expose a job-level UI for generating missing-doc requests without bouncing between packet and communication panels.
- [x] Add an ops view that surfaces active upload requests and their current follow-up state.
- [x] Verify the end-to-end request flow, lint, and production build after the pass.

## Send Readiness Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial send-readiness pass.
- [x] Add persisted outbound settings plus a narrow communication update path for send-state changes.
- [x] Build an outbound ops board with send-ready filtering, copy/send actions, and job links.
- [x] Add an outbound settings surface and wire it into ops navigation.
- [x] Verify the send-readiness workflow, lint, and production build after the pass.

## Recipient Endpoint Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial recipient-endpoint pass.
- [x] Extend the communication model and API with structured recipient endpoint metadata.
- [x] Update job communication and upload-request flows to capture real send destinations.
- [x] Upgrade the outbound queue with launch links and destination-aware copy/send handling.
- [x] Verify the recipient-endpoint workflow, lint, and production build after the pass.

## Recipient Profiles Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial recipient-profiles pass.
- [x] Extend job and target data models with reusable recipient profiles and preferred channels.
- [x] Update job communication and upload-request flows to select or save recipient profiles.
- [x] Surface recipient profiles on job and target detail without breaking existing outbound behavior.
- [x] Fix the local job-store write race exposed during verification and re-verify the flow.
- [x] Verify the recipient-profiles workflow, lint, and production build after the pass.

## Contact Sync Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial contact-sync pass.
- [x] Add a target-to-job recipient sync path in the data layer and APIs.
- [x] Surface contact-sync controls on target and job detail pages.
- [x] Reuse synced recipients in outbound/job workflows without duplicating contact state.
- [x] Verify the contact-sync workflow, lint, and production build after the pass.

## Account Graph Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial account-graph pass.
- [x] Add a durable target linkage on jobs so account ownership is not inferred only from target-side example lists.
- [x] Synchronize target example-job selections into job ownership metadata through the API layer.
- [x] Surface linked-account context on target and job detail plus the live jobs workspace.
- [x] Verify target/job account linking, lint, and production build after the pass.

## Target-Sourced Job Creation Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-sourced job creation pass.
- [x] Add a target-detail action that creates a new linked job with account context prefilled.
- [x] Seed new linked jobs with sensible default packet and contractor fields so they are immediately operable in ops.
- [x] Reuse target contacts during job creation so the new job can start with recipient profiles instead of an empty contact state.
- [x] Verify target-sourced job creation, lint, and production build after the pass.

## Pilot Onboarding Signals Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial onboarding-signals pass.
- [x] Advance target onboarding checklist items from live job creation and file-upload signals instead of only manual toggles.
- [x] Add write serialization to the target store so checklist/activity updates do not race each other.
- [x] Verify onboarding-signal promotion, lint, and production build after the pass.

## Account-Scoped Ops Views Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial account-scope pass.
- [x] Add target-aware filtering on the live jobs, queue, and outbound views.
- [x] Add target-detail jump links into those scoped operational views.
- [x] Verify the scoped ops views, lint, and production build after the pass.

## Pilot-Ready Solo Lane Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial solo-lane pass.
- [x] Finish the pilot account cockpit with account summaries, recommended next actions, requests navigation, and merged account activity.
- [x] Add contractor and program defaults so target-created jobs inherit local profile settings instead of hardcoded assumptions.
- [x] Harden sales-to-ops handoff with pilot-readiness checks and deterministic pilot conversion rules.
- [x] Add local runtime admin tooling for demo seed, export, reset, and account snapshot/restore.
- [x] Build a dedicated human-gate surface and documentation package for the true external blockers.
- [x] Verify the solo-lane workflow, lint, and production build after the pass.

## Inbound Lead Operations Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial inbound-leads pass.
- [x] Harden public lead capture with deterministic duplicate handling instead of always creating a new target.
- [x] Add a dedicated inbound-ops view so fresh marketing leads are visible and actionable without digging through all targets.
- [x] Add fast triage controls on the inbound board so operators can move a lead into contacted or interested without leaving the inbox.
- [x] Surface inbound lead metrics and fast links from the main ops command center.
- [x] Verify lead capture, duplicate handling, inbound rendering, lint, and production build after the pass.

## Target Communications Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-communications pass.
- [x] Add lightweight target-level communications so GTM outreach exists before live jobs do.
- [x] Add operator controls on target detail for drafting and logging contractor outreach.
- [x] Surface latest outreach state back on the inbound inbox so pre-pilot follow-up is visible at a glance.
- [x] Verify target communications through live API checks, lint, and production build.

## Website Spacing Polish

- [x] Review the live public-site layout and identify the crowded block/button clusters.
- [x] Normalize homepage spacing so buttons, cards, and section stacks match the rest of the page rhythm.
- [x] Verify the updated site locally or via visual capture, then rerun lint and build if needed.

## Pre-Launch Confidence Pass

- [x] Run the bounded subagent confidence batch and synthesize the highest-risk trust, clarity, and workflow gaps.
- [x] Harden live-document validation states, rejection reason enforcement, and schema invariants.
- [x] Add and verify the first-live-packet rehearsal with pending, rejected, and accepted queue transitions.
- [x] Clean up the public customer path so founder-only collateral is no longer part of the main trust flow.
- [x] Update launch-readiness and mailbox docs so they reflect the branded inbox cutover and remaining SPF/DKIM/DMARC work.
- [x] Realign the frozen outreach launch wave with the curated HVAC/home-services first wave.
- [ ] Record mailbox deliverability evidence in the new runbook.
- [ ] Approve the final indicative-pricing and legal-boundary wording.
- [ ] Obtain one real approved packet and one real rejected or corrected packet.


## Website Surface Audit

- [x] Audit the current public-site pages and classify them as primary customer-facing or collateral-only.
- [x] Update navigation and homepage entry points so the customer-facing journey is cleaner.
- [x] Add the right indexing/discovery treatment for collateral pages and verify the live site still works cleanly.



## Hero Spacing Adjustment

- [x] Loosen the homepage hero transition between the CTA row and the supporting signal cards.
- [x] Redeploy the marketing site and verify the updated spacing on the live build.



## Hero Premium Polish

- [x] Refine the hero left-column rhythm so the stacked support cards feel calmer and more premium.
- [x] Redeploy the marketing site and verify the updated hero polish on the live build.



## Typography Cleanup

- [x] Audit the marketing-site sans typography and clean up the awkward `f` glyph rendering.
- [x] Update the public-site font stack and typography settings so body and CTA text read more cleanly.
- [x] Redeploy the marketing site and verify the updated typography on the live build.



## Heading Typeface Swap

- [x] Replace the current display serif causing awkward `f` glyphs in large headings.
- [x] Update the marketing-site font imports and brand-kit copy to match the new heading typeface.
- [x] Redeploy the marketing site and verify the heading typography on the live build.



## Customer-Facing Content Audit

- [x] Review every public marketing page for customer-facing clarity, trust, and consistent claims-safe language.
- [x] Rewrite any copy that feels internal, demo-oriented, overly technical, or not polished enough for prospects.
- [x] Verify the refreshed site content on the live marketing pages and rerun lint before closing out.



## Launch Rehearsal

- [x] Review the current first-wave send assets and confirm the top 10 targets, drafts, and readiness signals.
- [x] Create a concrete pre-send checklist that covers outreach, payment, reply handling, and proof posture.
- [x] Capture first-wave review notes and the exact remaining blockers before live send approval.



## Draft Polish

- [x] Review the current first-wave outreach template and staged draft language for the recommended send group.
- [x] Tighten the first-wave email copy so it feels more specific, human, and credible before live send.
- [x] Verify the updated draft path and capture the recommended first-wave copy in the repo.


## Unified Outbound Queue Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial unified-outbound pass.
- [x] Extend the outbound queue model so target-level outreach can appear alongside job-level communications.
- [x] Verify that target-level send-state updates persist correctly through the API and local runtime store.
- [x] Verify that `/ops/outbound` renders mixed job and target rows correctly across filters.
- [x] Add the next highest-value outbound improvement only after the mixed queue is verified cleanly.

## Branding Refresh

- [x] Review `tasks/lessons.md` before starting this non-trivial branding pass.
- [x] Define a sharper public brand direction that feels trustworthy, operational, and launch-ready.
- [x] Apply the refreshed brand system to the live marketing site at `marketing-site/*`.
- [x] Align the app-facing public homepage and shared visual tokens with the refreshed identity.
- [x] Verify lint, production build, and the public-site preview after the branding pass.

## Brand System Buildout

- [x] Review `tasks/lessons.md` before starting this non-trivial brand-system pass.
- [x] Create reusable brand constants and signature language for public copy and outbound messages.
- [x] Build a mini brand kit with logo usage, colors, tone, and collateral rules.
- [x] Create polished public collateral pages for the pilot offer and free packet-triage checklist.
- [x] Upgrade outbound templates and signatures to use the refreshed brand voice consistently.
- [x] Verify lint, production build, and live/public collateral rendering after the pass.

## Proof And Collateral Brand Pass

- [x] Extend the public site with a proof layer and founder/about page.
- [x] Generate downloadable branded collateral in PPTX and PDF formats.
- [x] Push the refreshed trust assets into live pages and downloadable resources on `rebateops.co`.
- [x] Add a small product UI brand pass on contractor-facing or founder-facing surfaces.
- [x] Verify lint, production build, and live asset URLs after the pass.

## Case Study And Billing Brand Pass

- [x] Review `tasks/lessons.md` before starting this non-trivial trust-and-brand follow-up pass.
- [x] Create a demo-safe case-study shell so future proof has a branded format to land in.
- [x] Add a branded payment and invoice explainer surface that matches the launch site.
- [x] Strengthen the public visual motif layer with reusable iconography and richer resource cards.
- [x] Verify lint, production build, and live/public routes after the pass.

## Invoice And Receipt Brand Pass

- [x] Review `tasks/lessons.md` before starting this non-trivial billing-brand follow-up pass.
- [x] Create branded invoice and receipt specimen assets that match the live site and founding pilot offer.
- [x] Add a public billing-assets surface that organizes those specimen assets and usage guidance.
- [x] Push a small payment-brand pass into operator-facing pricing or launch surfaces.
- [x] Verify lint, production build, generated assets, and live/public routes after the pass.

## Press Kit Brand Pass

- [x] Review `tasks/lessons.md` before starting this non-trivial press-kit follow-up pass.
- [x] Create a simple public press or media kit page with logos, descriptors, and contact references.
- [x] Add lightweight downloadable boilerplate assets that match the current brand language.
- [x] Link the press kit into the public brand and resource surfaces.
- [x] Verify lint, production build, and live/public routes after the pass.

## Social Metadata Brand Pass

- [x] Review `tasks/lessons.md` before starting this non-trivial social-share follow-up pass.
- [x] Create branded social card assets for the public site and launch materials.
- [x] Add Open Graph and Twitter metadata to the key static marketing pages.
- [x] Verify live asset delivery and key pages with the updated metadata in place.

## Tooling Readiness Pass

- [x] Review `tasks/lessons.md` before starting this non-trivial tooling pass.
- [x] Audit the local toolchain for likely remaining PDF, image, and deploy gaps.
- [x] Install the smallest useful missing dependencies for the next work.
- [x] Verify the new tools are available and record the result.

## Stripe Brand Asset Export

- [x] Review `tasks/lessons.md` before starting this non-trivial Stripe-branding support pass.
- [x] Export PNG logo assets from the current SVG brand system for Stripe upload compatibility.
- [x] Verify the generated PNG assets and hand the exact files back to the user.

## Target Pipeline Acceleration Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-pipeline pass.
- [x] Finish the targets board outreach slice with explicit `needs outreach` visibility and filtering.
- [x] Add one-click pilot conversion controls where the system already knows an account is pilot-ready.
- [x] Surface pilot-ready motion on the targets and ops boards so account action matches account insight.
- [x] Verify targets/ops rendering, live pilot conversion, lint, and production build after the pass.

## Grounded Pricing Recommendation Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pricing-and-founder-guidance pass.
- [x] Recheck the pricing recommendation against current market evidence and current product scope.
- [x] Align offer, pricing, founder-input, sales, and human-gate docs around one affordable pilot recommendation.
- [x] Replace stale founder asks with only the remaining true human-owned items.
- [x] Verify lint and production build after the documentation pass.

## Pilot Offer And Founder-Ask Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial offer-sheet and founder-guidance pass.
- [x] Create a concrete pilot offer sheet grounded in the adopted pricing and scope.
- [x] Add a reusable outbound pitch sequence for packet-example sourcing, demo booking, and pilot close.
- [x] Recommend the lightest viable payment path using current official pricing and business-registration guidance.
- [x] Align founder-facing docs so the remaining asks are concrete and minimized.
- [x] Verify lint and production build after the documentation and template pass.

## Public Lead Batch And Gmail Draft Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial lead-batch and draft-prep pass.
- [x] Add a Gmail draft-save path so outbound emails can be staged safely without being sent.
- [x] Build a documented public Illinois lead batch with public-source evidence and contact routing where available.
- [x] Load the first email-ready batch into RebateOps and prepare unsent outreach drafts.
- [x] Verify lint, production build, and the live lead/draft workflow after the pass.

## Lead Expansion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial lead-expansion pass.
- [x] Research additional current northern Illinois heat-pump contractor leads from public sources.
- [x] Classify the expansion batch into email-ready versus research-only contact routes.
- [x] Document the expanded public lead pool with source-backed fit notes.

## Gmail Inbox Deepening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial inbox-hardening pass.
- [x] Enrich Gmail inbox messages with reply classification, target matching, attachment awareness, and structured inbox actions.
- [x] Add inbox filters and thread context so operators can triage replies faster without opening Gmail first.
- [x] Connect saved Gmail packet-example attachments into the existing job asset and docs-review workflow.
- [x] Tighten the Gmail-to-target matching logic with communication-history and domain-aware fallbacks.
- [x] Verify lint, production build, and the live inbox-to-review flow after the pass.

### Review

- Result: the Gmail inbox now has real operator filters and a `Focus now` lane in [src/app/ops/outbound/inbox/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/outbound/inbox/page.tsx), with filter chips for matched, unmatched, attachments, packet examples, checklist asks, interested replies, and needs-review threads.
- Result: matched inbox rows now surface recent account context, current target stage, linked-job counts, and a direct `Open review job` path using the enriched message model in [src/lib/gmail-inbox.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail-inbox.ts).
- Result: Gmail-to-target matching is now stronger because it checks saved contacts first, then prior communication recipient endpoints, then unique company-domain matches, before falling back to name similarity in [src/lib/gmail-inbox.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail-inbox.ts).
- Result: packet-example replies with attachments now create or reuse a dedicated sample review job via [src/lib/target-job-actions.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-job-actions.ts) and import the saved Gmail attachments straight into the existing asset workflow using [src/lib/rebate-store.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/rebate-store.ts).
- Result: the inbox action copy now reflects that attachment handling imports files into review instead of only saving them to a raw folder in [src/components/gmail-message-actions.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/gmail-message-actions.tsx).
- Verification: `npm run lint` passed after the inbox-deepening pass.
- Verification: `npm run build` passed after the inbox-deepening pass.
- Verification: live route checks confirmed `/ops/outbound/inbox` renders the new filterable inbox surface and `/ops/docs-review` still renders the review board and request handoff surfaces cleanly.

## Launch Readiness Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial launch-readiness pass.
- [x] Add reply playbooks directly into the inbox so common responses are easy to handle consistently.
- [x] Add unmatched-thread recovery so inbox replies can be attached to the right target without leaving the inbox lane.
- [x] Tighten the first-send-batch surface so operators can review the top wave with clearer send rationale.
- [x] Verify lint, production build, and targeted live route checks after the pass.

## First Live Outreach Launch

- [x] Review the existing send-batch, outbound, and inbox workflow before implementing the launch layer.
- [x] Add a runtime-backed first-wave launch record that freezes the top 10 eligible email-ready targets.
- [x] Add operator controls for launch checklist progress and frozen-wave refresh/reset.
- [x] Build a dedicated outreach-launch ops view with the frozen wave, checklist, and review metrics.
- [x] Link the launch surface into existing ops navigation and preserve the manual Gmail send model.
- [x] Verify lint, production build, and targeted live route checks for the launch workflow.

### Review

- Added the first-wave launch runtime store and metrics layer in `src/lib/outreach-launch.ts`, backed by `runtime/rebate-store/outreach-launch.json`.
- Added launch mutations and state retrieval in `src/app/api/outreach-launch/route.ts`.
- Added the operator launch checklist controls in `src/components/outreach-launch-controls.tsx`.
- Added the dedicated launch board in `src/app/ops/outreach-launch/page.tsx` with a frozen 10-target wave, checklist progress, send gate, and reply/review metrics.
- Linked the launch board from `src/app/ops/page.tsx` and `src/app/ops/targets/page.tsx`.
- Verification passed with `npm run lint`, `npm run build`, live checks on `/ops/outreach-launch`, `/ops/targets?stage=send_batch`, and API mutations for checklist update/reset.

### Review

- Result: added a shared inbox reply-playbook layer in [src/lib/inbox-reply-playbooks.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/inbox-reply-playbooks.ts) so checklist requests, packet-example replies, interested replies, wrong-contact responses, and ambiguous replies all use consistent next-step guidance and reusable draft language.
- Result: the Gmail inbox now shows that reply playbook directly on each thread card in [src/app/ops/outbound/inbox/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/outbound/inbox/page.tsx), so the operator can see the recommended response wording without leaving the inbox workflow.
- Result: unmatched inbox replies can now be attached to the right target from inside [src/components/gmail-message-actions.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/gmail-message-actions.tsx) using an inline target selector before logging or drafting the next step.
- Result: the first-send-batch model now includes personalization readiness and send-readiness notes in [src/lib/target-send-batch.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-send-batch.ts), and the targets board surfaces those cues in [src/app/ops/targets/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/targets/page.tsx) with recipient endpoint visibility, personalization status, and a short send-readiness checklist.
- Result: the target outreach draft button now accepts explicit packet-example sequence steps in [src/components/create-target-outreach-draft-button.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/create-target-outreach-draft-button.tsx), which keeps inbox playbooks and send-batch actions aligned on the same outreach engine.
- Verification: `npm run lint` passed after the launch-readiness pass.
- Verification: `npm run build` passed after the launch-readiness pass.
- Verification: targeted live route checks confirmed `/ops/outbound/inbox` still renders the Gmail inbox surface cleanly and `/ops/targets?stage=send_batch` renders the updated first-send-batch lane and readiness copy.
- [x] Load the strongest new public leads into RebateOps without sending outreach.
- [x] Verify lint, production build, and the lead data workflow after the pass.

## 75 Contactable Leads Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial scale-up pass.
- [x] Find a scalable, source-backed contractor directory path instead of only hand-curating one lead at a time.
- [x] Build a repeatable import path for relevant contactable Illinois contractors.
- [x] Import enough vetted public contractors to push the contactable lead pool past 75.
- [x] Verify the final contactable count, lint, and production build after the import.

## Outreach Tightening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial outreach-tightening pass.
- [x] Add a shared packet-example playbook with a tighter ask, checklist, and follow-up structure.
- [x] Upgrade target outreach generation so operators can load sequence-specific drafts instead of one generic first-touch message.
- [x] Improve the target communication workflow with clearer sequence controls and packet-checklist access.
- [x] Align sales and sourcing docs with the tightened pitch and verify lint and production build after the pass.

## First Send Batch Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial first-send-batch pass.
- [x] Add a derived send-batch scoring layer so the best first-wave targets are ranked explicitly.
- [x] Add a dedicated first-send filter and lane on the targets board so the operator can work that wave directly.
- [x] Create a concrete founder-facing first-send batch brief backed by the current runtime targets.
- [x] Verify lint and production build after the send-batch pass.

## Gmail Reply Triage Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial Gmail-reply-triage pass.
- [x] Enrich Gmail inbox messages with sender matching, reply classification, and attachment visibility.
- [x] Add inbox actions for checklist requests, interested replies, packet-example replies, and no-fit outcomes.
- [x] Save Gmail attachments locally for matched targets and log the result back into target activity.
- [x] Verify lint and production build after the Gmail-reply-triage pass.

## Review

- Lead expansion pass verified with `npm run lint`, `npm run build`, and live API checks on `http://localhost:3035`.
- Expanded [public-lead-batch-2026-03-25.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/public-lead-batch-2026-03-25.md) with a new batch split between email-ready and form/phone-only targets.
- Added two new email-ready public targets to the runtime and staged unsent Gmail drafts for both: `Knights HVAC` and `Eco Air Pros Heating & Cooling`.
- Added three additional research-only public targets to the runtime without outreach: `All Temp Heating & Air Conditioning`, `King Heating, Cooling & Plumbing`, and `Deljo Heating & Cooling`.
- API verification confirmed the two email-ready targets are now in `contacted` stage with one outbound draft each, while the research-only targets remain in `research` with no outbound activity yet.
- Continued the deep-research pass with MCA directory sourcing, adding `Althoff Home Services` as another draftable lead and `Air-Rite Heating & Cooling` as a high-priority rebate-focused research lead.
- Current runtime posture after the continuation: `15` total targets, `8` with email contacts, and `7` with unsent outbound drafts ready in Gmail.

## Review

- 75-contactable-leads pass verified with `npm run lint`, `npm run build`, and a direct runtime count from [targets.json](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/runtime/rebate-store/targets.json).
- Added the repeatable MCA importer at [import-mca-leads.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/runtime/import-mca-leads.mjs).
- The importer pulled relevant `HVAC Service`, `Clean Energy`, and `Residential` MCA contractors with direct contact emails into RebateOps without sending outreach.
- Final runtime posture after the pass: `89` total targets, `82` contactable targets, and `7` unsent outbound drafts already staged in Gmail.

## Review

- Outreach-tightening pass verified with `npm run lint` and `npm run build`.
- Added the shared packet-example sequence and checklist logic in [packet-example-playbook.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/packet-example-playbook.ts).
- Tightened the target outreach generator in [target-outreach.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-outreach.ts) so first-touch, checklist-send, follow-up, walkthrough, and pilot-offer drafts now come from one shared playbook.
- Upgraded [target-communication-panel.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/target-communication-panel.tsx) with sequence-step controls and an in-panel packet-example checklist so operators can load the right draft faster.
- Added the operator-facing checklist doc at [packet-example-checklist.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/packet-example-checklist.md) and aligned [outbound-pitch-sequence.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/outbound-pitch-sequence.md), [packet-example-sourcing.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/packet-example-sourcing.md), [sales-playbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/sales-playbook.md), [pilot-gtm.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/pilot-gtm.md), and [public-lead-batch-2026-03-25.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/public-lead-batch-2026-03-25.md).

## Review

- First-send-batch pass verified with `npm run runtime:first-send-batch`, `npm run lint`, and `npm run build`.
- Added the derived send-batch ranking layer in [target-send-batch.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-send-batch.ts) and surfaced it on [targets/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/targets/page.tsx) with a dedicated `first send batch` filter and lane.
- Added the founder-facing batch process doc in [first-send-batch.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/first-send-batch.md) plus the runtime export generator in [build-first-send-batch.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/runtime/build-first-send-batch.mjs) and [package.json](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/package.json).
- Generated the latest first-wave brief at [summary.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/runtime/admin-exports/first-send-batch-2026-03-26T01-45-29-174Z/summary.md), which currently lists `74` untouched eligible candidates and a reviewed top `15`.
- Fixed a real UX issue by decoding HTML-entity-encoded contact values in [target-store.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-store.ts), [import-mca-leads.mjs](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/scripts/runtime/import-mca-leads.mjs), and the batch export script so saved emails and exported briefs render cleanly.

## Review

- Gmail-reply-triage pass verified with `npm run lint` and `npm run build`.
- Enriched Gmail inbox messages in [gmail.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail.ts) and [gmail-inbox.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail-inbox.ts) with sender parsing, text extraction, attachment counts, target matching, and reply classification.
- Upgraded the inbox UI in [ops/outbound/inbox/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/outbound/inbox/page.tsx) and [gmail-message-actions.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/gmail-message-actions.tsx) so operators can see matched targets, reply type, recommended next action, and attachment presence before leaving the inbox.
- Extended [api/gmail/messages/[messageId]/route.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/api/gmail/messages/%5BmessageId%5D/route.ts) to log checklist requests, interested replies, packet-example replies, wrong-contact notes, and no-fit outcomes back into matched targets.
- Added local Gmail attachment capture under `runtime/rebate-store/gmail-attachments/...` for matched packet-example replies, and triage now marks the target `sample_docs` onboarding step complete when attachments are saved.
- Added one-click inbox-to-queue draft actions for checklist replies and walkthrough invites through [gmail-inbox.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail-inbox.ts) and [gmail-message-actions.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/gmail-message-actions.tsx), so operators can queue the next outbound step directly from the Gmail inbox.

## Review

- Public lead batch and Gmail draft workflow verified with `npm run lint`, `npm run build`, and live API checks on `http://localhost:3035`.
- Added [public-lead-batch-2026-03-25.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/public-lead-batch-2026-03-25.md) and linked it from [packet-example-sourcing.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/packet-example-sourcing.md).
- Added a real Gmail draft-save path in [gmail.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/gmail.ts), [route.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/api/outbound/draft/route.ts), and [outbound-queue-actions.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/outbound-queue-actions.tsx).
- Loaded the first public email-ready targets into the runtime store: `Eco Temp HVAC`, `A-All Temp Heating & Cooling`, and `Mid-City Heating & HVAC`, each with a saved Gmail draft and no live send.
- Added research-only public targets without direct email routes yet: `Northwind Chicago`, `Hurst HVAC`, and `Harmonic Heating & Air Conditioning`.

## Review

- Pilot offer and founder-ask pass verified with `npm run lint` and `npm run build`.
- Added [pilot-offer-sheet.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/pilot-offer-sheet.md), [outbound-pitch-sequence.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/outbound-pitch-sequence.md), and [payment-path.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/payment-path.md).
- Updated [target-outreach.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-outreach.ts) so live target outreach drafts now lead with the free packet-triage offer instead of a generic walkthrough ask.
- Updated [templates-data.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/templates-data.ts) and [message-templates.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/message-templates.md) with demo-invite, pilot-offer, and post-offer follow-up templates.
- Founder guidance now standardizes on Stripe as the first payment rail, a free IRS EIN if needed before the first paid pilot, and a minimized remaining-founder-ask list in [founder-inputs.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/founder-inputs.md).

## Review

- Grounded pricing recommendation pass verified with `npm run lint` and `npm run build`.
- Updated [offer-and-pricing.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/offer-and-pricing.md), [pricing-model.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/pricing-model.md), [sales-playbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/sales-playbook.md), [founder-inputs.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/founder-inputs.md), and [human-gates-package.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/human-gates-package.md) to reflect one affordable pilot recommendation.
- Pricing recommendation now standardizes on free packet triage, a 30-day `$1,500` pilot for up to 10 active jobs, and a post-pilot direction of `$500/month + $50 per active packet`.
- The remaining founder-owned asks are now narrowed to real packet examples, payment rails/entity, and a later branded domain, with default claims boundaries adopted in the repo.

## Review

- Target pipeline acceleration verified with `npm run lint` and `npm run build`.
- Verified `/ops/targets?stage=pilot_ready` renders `North Shore Qualification HVAC`, `pilot-ready`, and `Convert to pilot`.
- Verified `/ops` renders the pilot-conversion lane with direct conversion actions.
- Verified live API flow by creating `job-ffefad1c` for `target-341d26ea`, drafting outbound readiness, and converting the target from `contacted` to `pilot`.

## Jobs Bulk Triage Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial jobs-bulk pass.
- [x] Add a filtered-jobs bulk triage API for assignment, team, next-touch, and shared note updates.
- [x] Add a jobs-workbench bulk action panel that applies operator triage to the current filtered set.
- [x] Verify bulk triage through live API/UI checks, lint, and production build.

## Target Source Link Hygiene

- [x] Review `tasks/lessons.md` before starting this non-trivial source-link bugfix.
- [x] Normalize target source links for inbound-email records without breaking duplicate-detection logic.
- [x] Update target surfaces to use the normalized source href and label.
- [x] Verify target pages render mailto-style source links for inbound records plus lint/build.

## Review

- Jobs bulk triage verified with `POST /api/jobs/bulk`, `npm run lint`, and `npm run build`.
- Verified `/ops/jobs?targetId=target-demo-001` renders the bulk triage panel and persisted `Pilot sprint desk` ownership after the bulk update.
- Verified `/ops/targets` and `/ops/targets/target-341d26ea` now render `Open lead email` with `mailto:` links for inbound-source records instead of invalid raw-email hrefs.

## Outbound Bulk Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial outbound-bulk pass.
- [x] Add a mixed-scope outbound bulk API for send-state updates across job and target communications.
- [x] Add operator bulk controls on the outbound board for the filtered queue.
- [x] Verify mixed-scope send-state updates, outbound rendering, lint, and production build.

## Targets Bulk Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial targets-bulk pass.
- [x] Add a filtered-targets bulk pipeline API for stage, owner, and shared note updates.
- [x] Add bulk pipeline controls on the targets board and inbound inbox.
- [x] Verify target bulk updates through live API/UI checks, lint, and production build.

## Pilot Share Experience Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial shared-upload pass.
- [x] Add clearer request-state rendering to the shared status/upload page using existing share-link usage data.
- [x] Improve the shared upload form so already-used links and fulfilled requests are communicated clearly.
- [x] Tighten the requests board and related operator summaries so they mirror the external request lifecycle more explicitly.
- [x] When a shared upload arrives, move operator attention back to the job and log the receipt clearly in the workflow history.
- [x] Collapse shared-upload ingestion into one store operation so file attachment and request receipt cannot drift apart.
- [x] Verify share-page rendering, shared upload behavior, requests-board rendering, lint, and production build.

## Review

- Pilot share experience verified with `POST /api/share/demo-upload-token-ashland/upload`, `npm run lint`, and `npm run build`.
- Verified `/share/demo-upload-token-ashland` flips to `Upload received`, shows replacement-upload messaging, and renders the receipt event in history.
- Verified `/ops/requests` flips the request from waiting to uploaded, shows `Upload received`, and moves the linked job into `due soon` follow-up with the latest upload timestamp.
- Fixed a real quality issue during this pass by collapsing shared-upload ingestion into one store operation, eliminating the earlier split-write path where file attachment and request receipt could drift apart.

## Asset Review Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial asset-review pass.
- [x] Add a secure file-open path for uploaded job assets so operators can inspect the actual uploaded file.
- [x] Prioritize fresh shared uploads and pending-review assets in the job asset panel with clearer review-first treatment.
- [x] Add a narrow apply-all action for clean extracted suggestions from one uploaded file.
- [x] Add manual asset reclassification so generic shared uploads can be turned into useful document signals.
- [x] Verify asset download/open behavior, job-detail rendering, lint, and production build.

## Review

- Asset review workflow verified with `GET /api/jobs/job-demo-001/files/asset-f8f3fecefd`, `PATCH /api/jobs/job-demo-001/files/asset-f8f3fecefd`, `PATCH /api/jobs/job-demo-001`, `npm run lint`, and `npm run build`.
- Verified uploaded files now open directly from the operator workflow through the secure local file route.
- Verified the latest shared upload could be manually reclassified from `unknown` to `utility_bill`, which generated a deterministic `utilityBill` suggestion.
- Verified applying that reclassified suggestion moved the demo job from `awaiting_docs` into `identity_mismatch`, added `utility bill` to docs on hand, and updated the job detail state accordingly.

## Request Completion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial request-completion pass.
- [x] Distinguish between uploaded, partially resolved, and fulfilled upload requests using requested-item coverage instead of raw link usage alone.
- [x] Thread that richer request state through the shared upload page and operator request surfaces.
- [x] Verify the request-completion workflow with the current demo upload request plus lint and production build.

## Targets Board Starter Motion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial targets-board starter-motion pass.
- [x] Surface starter-motion actions directly on the targets board for accounts that already have a contact but no live linked job yet.
- [x] Reuse the existing target preset logic so board-level starter motion stays aligned with the cockpit.
- [x] Verify targets-board starter motion, lint, and production build.
- [x] Record review results for the targets-board starter-motion pass.

### Review

- Result: the targets board now surfaces `Launch starter motion` directly on qualifying account cards, so the founder desk can turn a contacted target into real packet work without opening the cockpit first.
- Result: board-level starter motion reuses the same preset builder as the target cockpit, which keeps account qualification, program defaults, and first-job suggestions aligned across both surfaces.
- Result: the inbound board now exposes the same starter-motion shortcut for fresh leads that have a contact but no linked job yet, which collapses response and activation into one place.
- Verification: `npm run lint` passed after the board-level starter-motion pass.
- Verification: `npm run build` passed after the board-level starter-motion pass.
- Verification: `/ops/inbound?filter=contacted` rendered `Harbor Quickstart HVAC`, `packet prep and checklist assembly`, and the new `Launch starter motion` action for the fresh no-job inbound account `target-53e8689b`.

## Target Outreach Deduplication Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-outreach dedupe pass.
- [x] Prevent duplicate initial target-outreach drafts when the same operator shortcut is triggered more than once.
- [x] Apply the guard in the shared target update path so board actions, cockpit actions, starter motion, and bulk outreach all inherit the same protection.
- [x] Verify duplicate-draft prevention plus lint and production build.
- [x] Record review results for the target-outreach dedupe pass.

## Starter Motion Idempotency Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial starter-motion idempotency pass.
- [x] Make starter motion reuse the current linked job when the account already has live packet work instead of creating another duplicate "first workflow" job.
- [x] Preserve the safe outreach behavior while preventing duplicate starter-motion job creation.
- [x] Verify starter-motion job reuse plus lint and production build.
- [x] Record review results for the starter-motion idempotency pass.

## Deployment Readiness Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial deployment-readiness pass.
- [x] Add explicit app environment documentation for production host configuration, especially `APP_URL` / `NEXT_PUBLIC_APP_URL`.
- [x] Add a simple production container path so RebateOps can run outside the local terminal without bespoke setup.
- [x] Verify deployment-readiness artifacts plus lint and production build.
- [x] Record review results for the deployment-readiness pass.

### Review

- Result: production host configuration is now documented in `.env.example`, `README.md`, and `docs/deployment.md`, with explicit guidance for `APP_URL` and `NEXT_PUBLIC_APP_URL` so share links can resolve correctly outside local dev.
- Result: the app now builds with Next.js standalone output and includes a production `Dockerfile` plus `.dockerignore`, which gives us a concrete container path when we move to real hosting.
- Verification: `npm run lint` passed after the deployment-readiness pass.
- Verification: `npm run build` passed after the deployment-readiness pass.
- Verification: the build now emits `.next/standalone/server.js`, confirming the standalone deployment path is actually generated.
- Verification: `docker --version` failed with `command not found` in this environment, so I could not prove a full container build locally here.

## Share Link Host Safety Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial share-link host-safety pass.
- [x] Stop operator-facing request boards from hardcoding `http://localhost:3000` when rendering secure share links.
- [x] Keep outbound request messages using the explicit request origin while internal operator views use host-safe share paths.
- [x] Verify share-link host safety plus lint and production build.
- [x] Record review results for the share-link host-safety pass.

## Smoke Test Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial smoke-test pass.
- [ ] Add a repeatable app smoke test that exercises lead creation, pilot activation, starter-motion idempotency, and target-outreach dedupe through real HTTP routes.
- [ ] Wire the smoke test into package scripts with a configurable base URL.
- [ ] Verify the smoke test against a live local server plus lint and production build.
- [ ] Record review results for the smoke-test pass.

## Health Endpoint Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial health-endpoint pass.
- [ ] Add a lightweight health/readiness route for deployment checks and smoke-test baselines.
- [ ] Include runtime-store visibility in the health response without leaking sensitive contents.
- [ ] Verify the health route plus lint and production build.
- [ ] Record review results for the health-endpoint pass.

### Review

- Result: internal request surfaces now use relative `/share/...` links instead of rebuilding absolute URLs with a `localhost:3000` fallback, so operator links stay correct on any host or port.
- Result: outbound request messages still use the explicit request origin captured at creation time, which preserves absolute URLs where they are actually needed.
- Verification: `npm run lint` passed after the share-link host-safety pass.
- Verification: `npm run build` passed after the share-link host-safety pass.
- Verification: on `http://localhost:3011/ops/requests?filter=partially_resolved`, the `Open secure link` action rendered `href=\"/share/demo-upload-token-ashland\"` and no longer contained `localhost:3000`.

### Review

- Result: initial target-outreach drafts now carry a stable `templateId`, and the shared target update path suppresses duplicate open drafts for the same contact/channel/recipient instead of appending noisy copies.
- Result: the guard lives at the server data layer, so the cockpit, inbound board, targets board, starter motion, and bulk-outreach flows all inherit the same duplicate protection automatically.
- Verification: `npm run lint` passed after the target-outreach dedupe pass.
- Verification: `npm run build` passed after the target-outreach dedupe pass.
- Verification: on `http://localhost:3009`, two consecutive `POST /api/targets/bulk-outreach` calls for `target-53e8689b` moved the target communication count from `0` to `1` and then kept it at `1`, confirming duplicate first-outreach drafts are no longer appended.
- Result: starter motion is now idempotent at the job layer, so if an account already has live packet work the route reuses the newest linked job instead of creating another duplicate "first workflow" record.
- Result: the safe outreach behavior remains in place during reuse: the route still evaluates whether a first outreach draft should be created, but it no longer mints extra jobs for already-active accounts.
- Verification: `npm run lint` passed after the starter-motion idempotency pass.
- Verification: `npm run build` passed after the starter-motion idempotency pass.
- Verification: on `http://localhost:3010`, `POST /api/targets/target-db6250e5/starter-motion` kept the linked job count flat at `3`, returned `reusedExistingJob: true`, and reused `job-e155b037` instead of creating another starter-motion job.

## Targets Bulk Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial targets-bulk pass.
- [x] Add a filtered-targets bulk API for stage, internal owner, and shared note updates.
- [x] Add a targets-board bulk pipeline panel that applies changes to the current filtered account set.
- [x] Verify target bulk updates through live API/UI checks, lint, and production build.

## Queue Bulk Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial queue-bulk pass.
- [x] Reuse the jobs bulk triage panel on the review queue so filtered queue slices can be reassigned together.
- [x] Verify queue rendering, bulk-panel scope, lint, and production build.

## Inbound Bulk Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial inbound-bulk pass.
- [x] Reuse the targets bulk pipeline panel on the inbound board for filtered inbound lead sets.
- [x] Verify inbound rendering, bulk-panel scope, lint, and production build.

## Review

- Outbound bulk workflow verified with `POST /api/outbound/bulk`, live mixed-scope state changes, `npm run lint`, and `npm run build`.
- Verified `/ops/outbound?targetId=target-demo-001` renders the bulk send-state panel and updates both the job and target communications from `ready` to `manual`.
- Targets bulk workflow verified with `POST /api/targets/bulk`, `npm run lint`, and `npm run build`.
- Verified `/ops/targets?stage=contacted` renders the bulk pipeline panel and shows `Prairie Signal HVAC` with internal owner `Pilot desk` after the bulk update.
- Queue bulk workflow verified with `/ops/queue?targetId=target-demo-001`, `npm run lint`, and `npm run build`.
- Verified the review queue now reuses the bulk triage panel with the correct account-scoped filtered set and persisted `Pilot sprint desk` ownership context.
- Inbound bulk workflow verified with `/ops/inbound?filter=contacted`, `npm run lint`, and `npm run build`.
- Verified the inbound board now reuses the bulk pipeline panel and shows the contacted filtered set with `Prairie Signal HVAC` and `Lakefront Pilot HVAC`.
- [x] Verify lint and production build after the pass.

## Ops Command Center Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial ops-dashboard pass.
- [x] Compute live cross-system metrics across jobs, outbound, requests, inbound leads, and pilot readiness.
- [x] Upgrade `/ops` so the command center highlights urgent queues and next-action summaries instead of mostly static narrative.
- [x] Verify dashboard rendering plus lint and production build.
- [x] Record review results for the command-center pass.

## Target Pipeline Board Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-board pass.
- [x] Compute per-target account health summaries for the list view.
- [x] Upgrade `/ops/targets` with stage filters and live readiness metrics.
- [x] Verify the target-board rendering plus lint and production build.
- [x] Record review results for the target-board pass.

## Jobs Workbench Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial jobs-workbench pass.
- [x] Inspect the current jobs workspace and identify the smallest high-leverage filter and prioritization improvements.
- [x] Add sharper jobs workbench filters and "work today" visibility without overcomplicating the page.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the jobs-workbench pass.

## Review Queue Workbench Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial review-queue pass.
- [x] Inspect the current review queue and identify the smallest high-leverage triage improvements.
- [x] Add sharper queue routing views and a small "focus now" surface without overcomplicating the page.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the review-queue pass.

## Packet Workspace Hardening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial packet-workspace pass.
- [x] Inspect the current packet workspace and identify the smallest high-leverage review/export improvements.
- [x] Add clearer packet readiness guidance and safer export behavior in the packet workspace.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the packet-workspace pass.

## Target Cockpit Guidance Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-cockpit guidance pass.
- [x] Inspect the current target detail workflow and identify the smallest high-leverage guidance improvements.
- [x] Add a more guided target cockpit flow for pilot conversion and first-live-work motion.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the target-cockpit guidance pass.

## Product Prototype

- [x] Use public packet materials as the workflow foundation instead of waiting on proprietary examples.
- [x] Design the first internal RebateOps workflow surface around jobs, missing items, packets, and status states.
- [x] Implement the workflow prototype in the app using realistic sample data from public research.
- [x] Verify the prototype with lint and production build.

## Workflow Setup

- [x] Inspect the repo for existing task-tracking and lesson files.
- [x] Create `tasks/` to hold the working plan and review notes.
- [x] Capture the user's workflow orchestration rules in this plan.
- [x] Add a lessons file and record the current correction.
- [x] Confirm the operating pattern for future non-trivial tasks.

## Working Rules

1. For non-trivial work, write a plan here before implementation.
2. For non-trivial work, verify the plan before calling the task done.
3. Track progress by marking items complete as work advances.
4. Add a review section for verification outcomes and remaining risks.
5. Update `tasks/lessons.md` after user corrections so the same mistake is less likely to repeat.

## Review

- Result: The packet workspace now gives operators a clearer review gate with readiness, checklist progress, asset count, and explicit export readiness signals instead of only raw controls.
- Result: Packet share links are now directly openable from the workspace, and export history now surfaces lock timestamps to make artifacts feel more auditable.
- Result: Export is now server-guarded. `POST /api/jobs/[id]/packet/export` rejects packets that are not locked or still have incomplete checklist items, so the browser is no longer the only gatekeeper.
- Verification: `/ops/jobs/job-demo-002/packet` rendered `Review gate`, `Packet actions`, `Uploaded assets`, `Readiness`, and `Checklist`.
- Verification: `POST /api/jobs/job-demo-002/packet/export` returned `400` with `{\"error\":\"Packet must be locked before export.\"}` for an unlocked packet.
- Verification: `npm run lint` passed after the packet-workspace pass.
- Verification: `npm run build` passed after the packet-workspace pass.
- Result: `/ops/queue` now behaves more like a routing workbench than a flat list. It adds `critical`, `due soon`, `office team`, and `utility-owned` filters, plus a `Focus now` strip for the most immediate queue items.
- Result: Queue cards now surface clearer routing metadata inline, including team, blocker owner, outreach need, send-ready state, and faster direct links into the underlying job or send-ready queue.
- Verification: `npx tsx -e "..."` against the current runtime reported `total: 2`, `critical: 0`, `dueSoon: 0`, `office: 2`, `utility: 0`, and `readyToSend: 1`, which matches the current review-queue posture.
- Verification: `/ops/queue`, `/ops/queue?filter=critical`, and `/ops/queue?filter=office` rendered `Focus now`, `Critical`, `Due soon`, `Office team`, `Utility-owned`, and `Open critical view`.
- Verification: `npm run lint` passed after the review-queue pass.
- Verification: `npm run build` passed after the review-queue pass.
- Result: `/ops/jobs` now behaves more like an operator workbench. It adds `today`, `needs outreach`, and `ready to send` filters, sorts records by SLA pressure and next-touch timing, and surfaces a dedicated `Work today` strip above the full job list.
- Result: Job cards now expose operator-critical metadata inline: SLA state, assignee, next-touch timing, outreach need, and send-ready state, so operators can prioritize without opening every record.
- Verification: `npx tsx -e "..."` against the current runtime reported `total: 2`, `today: 0`, `readyToSend: 1`, `needsOutreach: 1`, and `overdue: 0`, which matches the current workbench posture.
- Verification: `/ops/jobs`, `/ops/jobs?filter=today`, and `/ops/jobs?filter=ready_to_send` rendered `Work today`, `Ready to send`, `Needs outreach`, `Open ready-to-send view`, and SLA metadata as expected.
- Verification: `npm run lint` passed after the jobs-workbench pass.
- Verification: `npm run build` passed after the jobs-workbench pass.
- Result: `/ops/targets` is now a live pilot pipeline board instead of a static seed list. Each account card shows actual linked-job, outbound, request, and onboarding state plus the recommended next move.
- Result: The target board now supports stage filters for `all`, `research`, `queued`, `contacted`, `interested`, `pilot`, and `pilot ready`, with an explicit empty state when a slice has no accounts yet.
- Verification: `npx tsx -e "..."` confirmed the current list data matches the runtime store: `Lakefront Pilot HVAC` is `contacted` with `0` jobs, `0` outbound, `0%` onboarding, while `Northwind Demo Pilot` is `pilot` with `2` jobs, `2` outbound items, and `75%` onboarding.
- Verification: `/ops/targets` rendered `pilot ready`, `Account health`, `Open outbound`, `Onboarding`, and `Northwind Demo Pilot`, while `/ops/targets?stage=pilot_ready` rendered the new empty-state message.
- Verification: `npm run lint` passed after the target-board pass.
- Verification: `npm run build` passed after the target-board pass.
- Result: `/ops` is now a live command center instead of a mostly static narrative hub. It computes real cross-system metrics from jobs, outbound drafts, upload requests, inbound leads, and pilot-readiness state.
- Result: The command center now highlights four active lanes: blocked jobs, ready outbound, inbound demand, and pilot conversions, each with direct links into the relevant operational surface.
- Verification: `npx tsx -e "..."` against the current runtime reported `targets: 2`, `jobs: 2`, `outbound: 2`, `requests: 1`, and `pilotReady: 0`, which matches the dashboard’s current posture.
- Verification: `/ops` rendered `Live system`, `Blocked jobs`, `Ready outbound`, `Inbound demand`, `Pilot conversions`, `Open ready queue`, `Open inbound leads`, and `Open target accounts`.
- Verification: `npm run lint` passed after the ops-dashboard pass.
- Verification: `npm run build` passed after the ops-dashboard pass.
- Result: The outbound queue now supports both job-level and target-level communications, so pre-pilot outreach can be worked from the same manual send board as live packet follow-up.
- Result: Sequential verification confirmed that target-level communications persist to `runtime/rebate-store/targets.json`; the earlier mismatch was a stale verification artifact, not a lasting data-loss bug.
- Result: The target cockpit now reuses outbound queue actions inline for open pre-pilot drafts, so operators can launch, copy, and mark target-level outreach without leaving the account page.
- Verification: `PATCH /api/targets/target-demo-001` created a ready target-level email draft, `npx tsx -e "..."` confirmed the ready queue contains both `target` and `job` rows for the same account, and `/ops/outbound?filter=ready&targetId=target-demo-001` rendered the target-row strings `pre-pilot target`, `Target context`, and `Open target`.
- Verification: `/ops/targets/target-demo-001` rendered `Open scoped outbound queue`, `Operator actions`, `Launch email`, `Copy subject`, and `Mark sent` for the open target-level draft.
- Verification: `npm run lint` passed after the unified-outbound pass.
- Verification: `npm run build` passed after the unified-outbound pass.
- Result: `tasks/todo.md` and `tasks/lessons.md` now exist and will be used as the default workflow spine for future non-trivial work in this repo.
- Verification: Files created successfully in the project workspace.
- Residual risk: The app-level browser snapshot tooling timed out earlier, so visual QA may still need a separate environment-level follow-up when UI verification matters.
- Result: The broad AI receptionist / AI front-desk category is too crowded for a generic play. Current incumbents include Smith.ai, Goodcall, CallRail, ServiceTitan, and Housecall Pro, with native AI call handling already live in the trades.
- Result: A narrow NightShift wedge could still work as a services-heavy agency, but it is not differentiated enough to be my preferred product bet.
- Result: Under a stricter "space should not be crowded" rule, AI permitting and inspection coordination should also be treated as too active to be the first bet. PermitFlow, ePermitHub, PermitZIP, and Permit Saige are all visibly operating in that lane.
- Verification: Recommendation is based on current competitor and platform research from official product pages and recent published materials.
- Residual risk: We need another round of idea selection for a space that is both automatable and less occupied.
- Result: The best current wedge is not a brand-new category but a narrower workflow inside a fragmented one: rebate paperwork and status automation for HVAC / electrification contractors.
- Result: Official program sources show meaningful 2026 complexity and volatility, including Oregon HOMES/HEAR rollout and California TECH / HEEHRA reservation changes, while competitor coverage appears fragmented across generic form-fill tools, niche automation vendors, and partial incumbent integrations.
- Result: Recommended concept is a trade-and-region-specific `rebate operations autopilot` that handles eligibility, document collection, form generation, submission packets, status tracking, and correction responses.
- Result: The active path is now documented in `docs/rebateops-path.md`, with northern Illinois heat pump rebate and documentation workflows as the first launch wedge.
- Result: After comparing Massachusetts and Illinois, Illinois looks better for initial go-to-market if we optimize for founder access and pilot acquisition, but the wedge should be narrowed to northern Illinois heat pump contractors in ComEd/Nicor territory rather than "Illinois" broadly.
- Result: Massachusetts still appears stronger on mature volume and centralized rebate infrastructure, while Illinois appears stronger on local sales access and fragmented paperwork pain. That means Illinois is likely the better pilot market for us, even if Massachusetts remains a stronger abstract market.
- Result: Final call: launch in northern Illinois first. For this stage, founder proximity, access to contractors, and faster pilot learning matter more than the cleaner Massachusetts program structure.
- Verification: Recommendation is based on current official program pages, current incumbent materials, and live competitor research.
- Residual risk: To stay fresh enough, launch must be extremely narrow at first, such as one program family and one contractor segment rather than a national all-rebates platform.
- Result: The app and ops dashboard now reflect RebateOps instead of NightShift, and the shared venture data model has been rewritten around the Illinois-first rebate workflow thesis.
- Result: New execution assets now exist in `docs/agent-system.md`, `docs/offer-and-pricing.md`, and `docs/mvp-spec.md`.
- Result: Pilot acquisition prep now exists in `docs/pilot-gtm.md`, including positioning, a seed target list, and a first outreach draft.
- Result: Public packet research now exists in `docs/public-packet-analysis.md` and `docs/checklist-library.md`, so the workflow no longer depends on waiting for sample forms before we can build.
- Result: A new internal route at `/ops/workflow` now models jobs, packet readiness, missing-item chasing, checklist logic, and correction loops using realistic Illinois sample data.
- Result: A new internal route at `/ops/targets` now structures the northern Illinois pilot account pipeline into a reusable target list with fit signals and public source links.
- Result: A new internal route at `/ops/playbook` now operationalizes qualification, outreach, objections, discovery, pilot framing, and claims boundaries for early GTM.
- Result: A new internal route at `/ops/templates` now provides reusable missing-item and correction-response drafts for homeowners, techs, office admins, and utility-facing replies.
- Result: A new internal route at `/ops/pricing` now gives the team a simple pilot pricing model and ROI framing tied to admin pain and trapped rebate dollars.
- Result: A new internal route at `/ops/intake` now provides an interactive job-intake prototype with packet-readiness and missing-item feedback based on public checklist rules.
- Result: A new internal route at `/ops/queue` now prioritizes active jobs by urgency, owner, and recommended next action so the workflow can operate as a queue instead of a static board.
- Verification: `npm run lint` passed.
- Verification: `npm run build` passed and generated static routes for `/` and `/ops`.
- Verification: after the public-packet research pass, `npm run lint` passed again.
- Verification: after the public-packet research pass, `npm run build` passed again.
- Verification: after the workflow prototype pass, `npm run lint` passed again.
- Verification: after the workflow prototype pass, `npm run build` passed again and generated `/ops/workflow`.
- Verification: after the target-account pass, `npm run lint` passed again.
- Verification: after the target-account pass, `npm run build` passed again and generated `/ops/targets`.
- Verification: after the pilot-playbook pass, `npm run lint` passed again.
- Verification: after the pilot-playbook pass, `npm run build` passed again and generated `/ops/playbook`.
- Verification: after the templates pass, `npm run lint` passed again.
- Result: Target detail is now a true pilot account cockpit with account summaries, readiness scoring, recommended next action, merged activity, and scoped links into jobs, queue, outbound, and requests.
- Result: A local `ProgramProfile` layer now drives target defaults for utility territory, packet target, outbound sender hints, and target-created job seeding.
- Result: Pilot conversion is now deterministic. Moving a target into `pilot` is blocked until linked-job, contact, onboarding, and outbound-readiness checks pass.
- Result: Local runtime admin tooling now exists for demo seeding, runtime export, runtime reset, and target snapshot/restore through package scripts and runtime helpers.
- Result: Internal ops now includes dedicated `/ops/admin` and `/ops/human-gates` views, plus docs in `docs/runtime-admin.md` and `docs/human-gates-package.md`, so true external blockers are separated from build work.
- Result: A reliability issue in the first admin-script pass was caught during verification: export/reset backups were nesting inside the runtime being copied. The backup paths were moved to sibling runtime admin directories before closeout.
- Verification: `npm run runtime:export` passed and created a timestamped backup under `runtime/admin-exports`.
- Verification: `npm run runtime:seed-demo` passed and created the deterministic demo account `target-demo-001`.
- Verification: `npm run runtime:snapshot -- --targetId=target-demo-001` passed and created a restorable account snapshot.
- Verification: `npm run runtime:restore -- --targetId=target-demo-001` passed against the latest snapshot.
- Verification: `npm run runtime:reset` passed and created a pre-reset backup before clearing the local runtime.
- Verification: `npm run lint` passed after the solo-lane pass.
- Verification: `npm run build` passed after the solo-lane pass, generating `/ops/admin` and `/ops/human-gates`.
- Result: Public lead capture now deduplicates against existing inbound accounts by email or contractor-plus-city instead of blindly creating a new target.
- Result: A dedicated `/ops/inbound` inbox now surfaces marketing-site captures with metrics, latest notes, and direct links into the target cockpit and outbound lane.
- Result: The inbound inbox now supports direct stage transitions into `contacted` or `interested` without leaving the board.
- Result: The main ops command center now includes inbound-lead metrics and navigation so fresh interest is visible from the top-level workspace.
- Verification: `POST /api/leads` created a new inbound account for `Lakefront Pilot HVAC` with `duplicate: false`.
- Verification: a second `POST /api/leads` with the same email returned the same target id with `duplicate: true`, and runtime data confirmed only one matching target existed.
- Verification: `PATCH /api/targets/target-c9fe68d3` moved the inbound account from `queued` to `contacted`, and `/ops/inbound` reflected the new stage and latest activity.
- Verification: `npm run lint` passed after the inbound-leads pass.
- Verification: `npm run build` passed after the inbound-leads pass, generating `/ops/inbound`.
- Result: Targets now support lightweight pre-pilot communications, so contractor outreach can be drafted and logged before live rebate jobs exist.
- Result: Target detail now includes a dedicated outreach panel for saving contractor-facing drafts and reviewing recent touches.
- Result: The inbound inbox now shows the latest target-level outreach state and summary, making GTM follow-up visible without opening each account.
- Verification: `PATCH /api/targets/target-c9fe68d3` saved a target-level email communication with `sendState: ready`.
- Verification: runtime target data persisted the new communication and matching `communication` activity entry.
- Verification: `/ops/inbound` reflected `Latest outreach: email · ready · Saved first discovery email draft.`
- Verification: `npm run lint` passed after the target-communications pass.
- Verification: `npm run build` passed after the target-communications pass.
- Verification: after the templates pass, `npm run build` passed again and generated `/ops/templates`.
- Verification: after the pricing pass, `npm run lint` passed again.
- Verification: after the pricing pass, `npm run build` passed again and generated `/ops/pricing`.
- Verification: after the intake-prototype pass, `npm run lint` passed again.
- Verification: after the intake-prototype pass, `npm run build` passed again and generated `/ops/intake`.
- Verification: after the review-queue pass, `npm run lint` passed again.
- Verification: after the review-queue pass, `npm run build` passed again and generated `/ops/queue`.
- Result: a true local multi-agent runtime now exists in `scripts/agents/`, with a file-based queue, per-role memory, role-specific prompts, worker processes, and default seeded tasks for RebateOps.
- Result: setup instructions now exist in `docs/subagents.md`, and `.env.example` plus package scripts now document the exact handoff for running the workers locally.
- Verification: `npm run agents:worker -- program_intel --check` passed and reported the configured role, default model, and API-key presence.
- Verification: `npm run agents:init` seeded five default tasks into `runtime/agents/pending`.
- Verification: `npm run agents:status` reported the seeded queue correctly after initialization.
- Verification: `npm run agents:start -- --once` now exits non-zero with a clear error when `OPENAI_API_KEY` is absent, which confirms the runtime fails honestly instead of silently succeeding.
- Result: after adding an API key, the first live worker pass reached the OpenAI API but returned `429 exceeded your current quota`, which confirms the remaining blocker is account billing or quota rather than code or authentication.
- Result: the runtime now classifies quota and billing failures as `blocked` tasks instead of generic failures, and `npm run agents:requeue` can move blocked work back to pending after billing is fixed.
- Verification: the queue now shows five `blocked` tasks and zero `failed` tasks after a live pass against the API.
- Result: after funding the account, a controlled `gpt-5-mini` pass completed 5 agent tasks successfully and generated a follow-up backlog of 23 pending tasks.
- Result: the first live agent pass produced concrete, usable outputs across program research, workflow design, pilot GTM, claims review, and technical sequencing.
- Result: based on output quality and budget discipline, the recommended operating mode is curated batch runs, not an always-on loop, until we trim and prioritize the new task backlog.
- Result: canonical JSON schemas now exist in `schemas/` for `job`, `document`, `missing_item`, `packet`, `checklist_entry`, and `review_queue_entry`.
- Result: representative valid fixtures now exist in `tests/fixtures/`, and `npm run validate-schema` enforces the schema layer with real date and date-time format validation.
- Result: a shared packet-evaluation engine now exists in `src/lib/rebate-engine.ts`, and both the intake prototype and workflow board consume computed missing-item and readiness logic instead of static placeholder rules.
- Result: the intake prototype now captures richer packet signals such as invoice completeness, utility-bill presence, account-match confirmation, tenant/landlord status, and correction-loop state.
- Result: the workflow sample jobs are now generated from structured draft inputs and evaluated through the same rule engine used by the intake prototype.
- Result: a persisted local data layer now exists in `src/lib/rebate-store.ts`, seeded from shared sample job records and stored in `runtime/rebate-store/jobs.json`.
- Result: dynamic API routes now exist at `/api/jobs` and `/api/jobs/[id]` for list/create/read/update flows.
- Result: a live internal jobs workspace now exists at `/ops/jobs` and `/ops/jobs/[id]`, backed by persisted records instead of static demo data.
- Result: the review queue at `/ops/queue` is now derived from live persisted jobs, so queue priority changes as records change.
- Result: the intake prototype can now create real saved jobs through the API and link directly to the persisted record after success.
- Verification: `npm run lint` passed after the runtime changes.
- Verification: `npm run build` passed after the runtime changes.
- Verification: after the funded pass, `node scripts/agents/status.mjs` reported `completed: 5`, `pending: 23`, `blocked: 0`, `failed: 0`.
- Verification: after the schema pass, `npm run validate-schema` passed for all 6 fixtures.
- Verification: after the schema pass, `npm run lint` passed.
- Verification: after the schema pass, `npm run build` passed.
- Verification: after the rule-engine pass, `npm run validate-schema` passed again.
- Verification: after the rule-engine pass, `npm run lint` passed.
- Verification: after the rule-engine pass, `npm run build` passed.
- Verification: `GET /api/jobs` returned the persisted evaluated job list.
- Verification: `GET /api/jobs/job-003` returned the expected ready-for-packet detail.
- Verification: `POST /api/jobs` created a new job record (`job-a11b5c8b`) through the API.
- Verification: `PATCH /api/jobs/job-a11b5c8b` updated the draft and moved the saved job from `awaiting_docs` to `ready_for_packet`.
- Verification: `/ops/jobs`, `/ops/jobs/job-003`, and `/ops/queue` rendered successfully from the local dev server.
- Verification: after the persisted-backend pass, `npm run lint` passed.
- Verification: after the persisted-backend pass, `npm run build` passed.
- Result: the live job detail view now supports persisted note appends through the existing `/api/jobs/[id]` update path, without creating a separate notes-only endpoint or a second source of truth.
- Result: `/ops/jobs/[id]` now includes an operator notes panel next to the draft controls so internal context can be captured directly on the record.
- Result: `/ops/jobs` now supports lightweight server-side filters for `all`, `blocked`, `ready`, and `corrections`, which makes the persisted job workspace faster to use during review.
- Verification: `PATCH /api/jobs/job-003` successfully appended a new note and returned the updated persisted note list.
- Verification: `/ops/jobs?filter=blocked` rendered the filtered jobs workspace with the blocked filter active.
- Verification: `/ops/jobs/job-003` rendered both the new operator notes panel and the saved note in the notes list.
- Verification: after the operator-workflow pass, `npm run validate-schema` passed.
- Verification: after the operator-workflow pass, `npm run lint` passed.
- Verification: after the operator-workflow pass, `npm run build` passed.
- Result: the job document model is now normalized from the packet draft and preserves `reviewed` state when the underlying document is still present.
- Result: `equipment_details` is now represented in the live document map so the operator can review a core rebate packet input that was previously only implied through the readiness engine.
- Result: `/ops/jobs/[id]` now includes interactive document review controls that let the office mark received docs as reviewed and persist those updates through the existing jobs API.
- Verification: `PATCH /api/jobs/job-003` successfully marked `invoice` and `equipment_details` as `reviewed`.
- Verification: a subsequent `PATCH /api/jobs/job-003` draft update preserved those reviewed document states in the persisted store.
- Verification: after restarting the stale dev server, `/ops/jobs/job-003` rendered the updated contractor phone plus reviewed document states, which matched the persisted API payload.
- Verification: after the document-review pass, `npm run lint` passed.
- Verification: after the document-review pass, `npm run build` passed.
- Result: persisted jobs now normalize ownership and lightweight timeline data, so older saved records gain default assignment and next-touch state without a manual migration.
- Result: `/ops/jobs/[id]` now supports assignment and next-touch updates through a dedicated ownership panel and renders a reverse-chronological timeline of key internal events.
- Result: `/ops/queue` now surfaces assignee, team, blocker owner, and next-touch timing instead of only generic urgency.
- Result: file-backed ops pages and job APIs are now explicitly `force-dynamic`, which prevents stale route output when the local JSON store changes.
- Verification: `GET /api/jobs/job-001` returned normalized ownership and timeline data for a pre-existing persisted job.
- Verification: `PATCH /api/jobs/job-001` successfully reassigned the job to `Ava - Office` with a `2026-03-25T15:30:00.000Z` next-touch time and appended an assignment timeline event.
- Verification: `/ops/queue` rendered the reassigned job with `Ava - Office` and a March 25 next-touch time.
- Verification: `/ops/jobs/job-001` rendered the updated ownership panel values, queue ownership summary, and assignment timeline event.
- Verification: after the ownership/timeline pass, `npm run lint` passed.
- Verification: after the ownership/timeline pass, `npm run build` passed.
- Result: persisted jobs now carry a communication log, and evaluated jobs derive a shared SLA state of `overdue`, `due_soon`, or `on_track` from `nextTouchAt`.
- Result: `/ops/jobs/[id]` now includes a communication logging panel that records channel, direction, contact, summary, outcome, and next-touch time in one save.
- Result: `/ops/jobs/[id]` now surfaces follow-up SLA, recent communication activity, and timeline entries for both communication events and next-touch deadline changes.
- Result: `/ops/queue` now shows SLA badges alongside priority, and queue ordering now breaks ties by earliest next-touch time.
- Result: timeline generation was refined so next-touch-only changes create a `follow up` event instead of a misleading assignment event.
- Verification: `PATCH /api/jobs/job-002` logged an outbound call to `Morgan Greene`, persisted the communication entry, and moved the job into an `overdue` SLA state.
- Verification: `GET /api/jobs/job-002` and the underlying `runtime/rebate-store/jobs.json` both reflected the saved communication log, overdue SLA, and timeline entries.
- Verification: `/ops/queue` rendered `Greene Two-Flat` as `critical` and `overdue` with the updated next-touch time.
- Verification: `/ops/jobs/job-002` rendered the communication log, overdue SLA summary, recent follow-up card, and communication timeline entry.
- Verification: `PATCH /api/jobs/job-005` created a `follow up` timeline event, not an assignment event, when only the next-touch time changed during SMS logging.
- Verification: `/ops/jobs/job-005` rendered `due soon` SLA, the new SMS log, and the corrected `follow up` timeline label.
- Verification: after the follow-up discipline pass, `npm run lint` passed.
- Verification: after the follow-up discipline pass, `npm run build` passed.
- Result: job records now support draftable outbound messages with template IDs, subject/body payloads, explicit send states, recommended template selection, and queue filters for `overdue`, `needs_outreach`, and `ready_to_send`.
- Result: real document assets now persist under `runtime/rebate-store/uploads`, are deterministically classified, surface extraction suggestions, and require explicit operator acceptance before updating the job draft.
- Result: packet assembly now has explicit checklist tracking, packet-state controls, tokenized share-link creation, a dedicated packet workspace, and local export artifacts including a PDF summary, asset bundle, manifest, and snapshot.
- Result: pilot GTM now uses a persistent local targets store with stages, contacts, activities, onboarding checklist state, linked example jobs, and inbound lead capture from the public site.
- Result: pilot-facing external views now exist at `/share/[token]` with status-safe history and upload-mode links that attach requested files directly to the correct job.
- Verification: `POST /api/jobs/job-001/files` stored a real text upload, classified it as `invoice`, and generated reviewable field suggestions.
- Verification: `PATCH /api/jobs/job-001` accepted an extracted `itemizedInvoice` suggestion and created an `upload` share link for requested docs.
- Verification: `POST /api/jobs/job-001/packet/export` generated a local export bundle at `runtime/rebate-store/exports/job-001/export-84ed4c529f/` with `summary.pdf`, `snapshot.json`, and copied assets.
- Verification: extracted text from the generated summary PDF confirmed packet overview, checklist, missing items, and notes were present in the artifact.
- Verification: `POST /api/leads` created a new target from the marketing-site lead path, and `PATCH /api/targets/target-001` persisted stage, contact, onboarding, and example-job updates.
- Verification: `POST /api/share/[token]/upload` accepted a file through a tokenized upload link and attached it to `job-001`.
- Verification: after the full buildout pass, `npm run validate-schema` passed.
- Verification: after the full buildout pass, `npm run lint` passed.
- Verification: after the full buildout pass, `npm run build` passed.
- Result: uploaded assets now support operator-invoked AI review through `/api/jobs/[id]/files/[fileId]/extract`, using `gpt-5-mini` by default and preserving the manual apply-to-draft workflow.
- Result: local text extraction now works for plain-text uploads and PDFs through `scripts/extract-document-text.py`, which makes targeted AI review usable on more realistic pilot documents without charging for every upload.
- Result: asset suggestions now track source, confidence, rationale, AI summary, and AI review errors so operators can distinguish deterministic hints from paid model output.
- Result: target records now support editable outreach sequences, and target detail renders selected templates against linked example-job context instead of showing only raw CRM metadata.
- Verification: `python3 scripts/extract-document-text.py /tmp/rebateops-invoice.txt` returned the expected extracted text payload for a sample invoice file.
- Verification: a live `POST /api/jobs/job-002/files/asset-d13dd5ca7e/extract` call against a temporary `next start` server with `OPENAI_API_KEY` set returned AI suggestions for `accountHolder`, `installDate`, and `installedCost`, plus an AI summary.
- Verification: after the first live AI pass surfaced an overly aggressive `accountMatchConfirmed` suggestion, the extraction guard was tightened and a second live pass confirmed that field is no longer returned by AI.
- Verification: `PATCH /api/targets/target-001` persisted an outreach sequence update to `ready` with two template IDs, and `/ops/targets/target-001` rendered the corresponding sequence drafts against linked job context.
- Verification: after the targeted-extraction pass, `npm run lint` passed.
- Verification: after the targeted-extraction pass, `npm run build` passed.
- Result: jobs now support a single upload-request action that creates a secure upload link, saves a matching outbound communication draft, and updates next-touch timing together.
- Result: the live job detail now includes a dedicated missing-doc request panel, so operators no longer have to jump between packet controls and the communication composer to chase a document.
- Result: active upload requests now have a dedicated ops board at `/ops/requests`, with request label, recipient, draft state, SLA, and last-upload usage state.
- Result: share-link usage is now tracked when a recipient uploads through `/share/[token]`, which lets the request board show whether the request has actually been acted on.
- Verification: `POST /api/jobs/job-005/request-upload` created a new upload link, saved a `ready` SMS draft, and embedded the absolute share URL in the message body.
- Verification: `POST /api/share/7f21e112f4557d5492152bbb6be5a29d0c76/upload` successfully accepted a shared upload and updated the persisted `lastUsedAt` timestamp on the corresponding upload request.
- Verification: the persisted store at `runtime/rebate-store/jobs.json` recorded `communicationId` and `lastUsedAt` for the request link on `job-005`.
- Verification: `/ops/requests` rendered the new `Kim utility-bill request` with `Jin Kim`, `ready`, and a populated last-upload timestamp.
- Verification: after the request-flow pass, `npm run lint` passed.
- Verification: after the request-flow pass, `npm run build` passed and generated `/api/jobs/[id]/request-upload` and `/ops/requests`.
- Result: outbound sender settings now persist in `runtime/rebate-store/outbound-settings.json`, with a dedicated API route at `/api/outbound-settings` and an operator-facing settings page at `/ops/outbound/settings`.
- Result: job updates now support a narrow `communicationUpdate` path, so individual outbound messages can move between `draft`, `ready`, `manual`, `failed`, and `sent` without rewriting whole communication lists.
- Result: a new outbound operator board now exists at `/ops/outbound`, with send-state filters, copy-ready subject/body kits, per-message send actions, and direct links back to the owning job.
- Result: ops navigation and the review queue now link cleanly into the outbound workflow, so ready drafts are one click away from the rest of the job system.
- Verification: `GET /api/outbound-settings` returned the default outbound configuration payload successfully.
- Verification: `PATCH /api/outbound-settings` persisted sender identity, reply-to, sending domain, SMS signature, footer note, and manual send instructions.
- Verification: `/ops/outbound` rendered the saved sender inbox and sending-domain settings plus the filtered outbound queue.
- Verification: `PATCH /api/jobs/job-005` updated `job-005-communication-2026-03-25T01:39:42.114Z` from `ready` to `sent` and appended a communication timeline event instead of rewriting the job record wholesale.
- Verification: after the send-readiness pass, `npm run lint` passed.
- Verification: after the send-readiness pass, `npm run build` passed and generated `/api/outbound-settings`, `/ops/outbound`, and `/ops/outbound/settings`.
- Result: outbound communications now support a separate `recipientEndpoint` field, so RebateOps can preserve a human-readable contact name while also storing the actual email address or phone number needed to send.
- Result: the job communication composer and upload-request flow now capture structured destination data directly at message creation time instead of leaving manual send operators to infer or retype it later.
- Result: the outbound queue now renders destination-aware launch links like `mailto:` for ready email drafts and shows when a draft still lacks a usable destination.
- Result: the upload-requests board now surfaces destination data alongside contact name and draft state, so operators can spot whether a request is actually sendable.
- Verification: `POST /api/jobs/job-003/request-upload` created `job-003-communication-2026-03-25T01:55:09.987Z` with `recipientEndpoint: alex.rivera@example.com` and a matching upload request link.
- Verification: `/ops/outbound?filter=ready` rendered `Alex Rivera`, showed `Destination: alex.rivera@example.com`, and exposed a working `mailto:alex.rivera%40example.com...` launch link for the ready draft.
- Verification: `/ops/requests` rendered `Alex payment request` with `Alex Rivera` plus the saved `alex.rivera@example.com` destination.
- Verification: `GET /api/jobs/job-003` returned the persisted `recipientEndpoint` on the new outbound communication record.
- Verification: after the recipient-endpoint pass, `npm run lint` passed.
- Verification: after the recipient-endpoint pass, `npm run build` passed.
- Result: jobs now support reusable `recipientProfiles`, which lets operators save homeowner, office, or utility contacts once and reuse them across outbound drafts and upload requests.
- Result: target contacts now carry a `preferredChannel`, so the GTM pipeline and the live operations side use the same richer contact shape instead of treating every contact as just name-plus-email text.
- Result: job detail now includes a saved-recipient panel, and both the communication composer and missing-doc request form can prefill contact name plus destination from those saved profiles.
- Result: the local JSON job store now serializes write mutations through a write lock, which prevents overlapping updates from clobbering recipient profiles, communications, or share links during near-simultaneous actions.
- Result: the corrupted `runtime/rebate-store/jobs.json` artifact left over from the earlier race was repaired so the app could boot cleanly again before re-verification.
- Verification: `PATCH /api/jobs/job-002` saved a recipient profile for `Morgan Greene`, and `GET /api/jobs/job-002` returned it under `recipientProfiles`.
- Verification: `PATCH /api/targets/target-001` saved `Sarah Lopez` with `preferredChannel: email`, and `GET /api/targets/target-001` returned both existing and new contacts normalized with preferred channels.
- Verification: a back-to-back `PATCH /api/jobs/job-004` recipient-profile save and `POST /api/jobs/job-004/request-upload` request creation both succeeded, and `GET /api/jobs/job-004` confirmed that the saved profile, outbound communication, and share link all persisted together after the lock fix.
- Verification: `/ops/jobs/job-002` rendered the saved-recipient panel with `Morgan Greene`, `morgan.greene@example.com`, and `8475550199`.
- Verification: after the recipient-profiles pass, `npm run lint` passed.
- Verification: after the recipient-profiles pass, `npm run build` passed.
- Result: targets can now push their saved contacts directly into linked jobs through a dedicated `/api/targets/[id]/sync-recipients` path, so GTM contacts can become live ops recipients without re-entry.
- Result: target detail now includes an explicit recipient-sync panel, and synced job recipients are visually labeled on job detail to distinguish imported account contacts from job-native ones.
- Result: synced recipients are reused by the existing outbound composer and upload-request workflow because they land in the same `recipientProfiles` shape as manually saved contacts.
- Verification: `POST /api/targets/target-001/sync-recipients` synced 2 contacts into `job-001` and appended `job-001-recipient-sync-2026-03-25T02:08:42.522Z` to the persisted timeline.
- Verification: `GET /api/jobs/job-001` returned synced recipients for `Jamie Northwind` and `Sarah Lopez`, plus the persisted recipient-sync timeline event.
- Verification: `/ops/jobs/job-001` rendered both synced contacts and the `Synced from target contact` badge.
- Verification: after the contact-sync pass, `npm run lint` passed.
- Verification: after the contact-sync pass, `npm run build` passed and generated `/api/targets/[id]/sync-recipients`.
- Result: jobs now carry durable `targetId` and `targetName` metadata, so account ownership is stored directly on the job record instead of inferred only from target-side example-job lists.
- Result: saving linked jobs on a target now synchronizes those links into the job store through `syncJobTargetLinks`, which keeps the GTM account graph and the live ops graph aligned.
- Result: the live jobs workspace, job detail, and target detail now surface linked-account context, turning target pages into real account workspaces instead of isolated CRM records.
- Verification: `PATCH /api/targets/target-001` with `exampleJobIds: [\"job-001\"]` linked `job-001` back to `target-001` in the persisted job store.
- Verification: `GET /api/jobs/job-001` returned `targetId: target-001`, `targetName: Northwind Chicago`, and a `Linked job to target account Northwind Chicago.` timeline event.
- Verification: `/ops/jobs/job-001` rendered the linked-account card and `/ops/targets/target-001` rendered the linked-account portfolio plus the linked live job.
- Verification: after the account-graph pass, `npm run lint` passed.
- Verification: after the account-graph pass, `npm run build` passed.
- Result: target detail now includes a `Create linked job` action that creates a new live job with target-linked account metadata, default packet fields, and a direct handoff into the ops workspace.
- Result: target-created jobs now inherit saved target contacts as recipient profiles, so outbound and upload-request workflows can start from account context instead of blank contact state.
- Result: target onboarding now advances from live operational signals instead of manual-only toggles: creating a linked job promotes `workflow configured` and `first jobs loaded`, and uploading a file promotes `sample docs received`.
- Result: the target store now serializes writes through its own lock, which prevents onboarding activity and checklist updates from stepping on each other during multi-step account actions.
- Verification: `POST /api/targets/target-002/create-job` created `job-78962ba3` linked to `target-002`, and `POST /api/targets/target-001/create-job` created `job-06174b3f` with 2 seeded recipient profiles from the target contacts.
- Verification: `GET /api/jobs/job-06174b3f` returned `Jamie Northwind` and `Sarah Lopez` under `recipientProfiles`, and `/ops/jobs/job-06174b3f` rendered those seeded contacts on the linked job.
- Verification: `POST /api/targets/target-006/create-job` advanced the target checklist so `workflow_configured` and `first_jobs_loaded` became `true`, with an operational-signal activity note.
- Verification: `POST /api/jobs/job-7b08bbad/files` followed by `GET /api/targets/target-006` promoted `sample_docs` to `true`, and `/ops/targets/target-006` rendered all three automated onboarding signals.
- Verification: after the target-sourced and onboarding-signal passes, `npm run lint` passed.
- Verification: after the target-sourced and onboarding-signal passes, `npm run build` passed and generated `/api/targets/[id]/create-job`.
- Result: the live jobs board, review queue, and outbound board now all accept a `targetId` scope, so operators can work a single pilot account without scanning the global system.
- Result: target detail now links directly into account-scoped jobs, queue, and outbound views, which makes the target page a real operating hub instead of a disconnected CRM record.
- Verification: `/ops/jobs?targetId=target-006` rendered `Lakeview Residence`, the `Clear account scope` action, and the scoped account label for `Nortek Environmental`.
- Verification: `/ops/queue?targetId=target-006` rendered only the account-scoped queue slice with `Lakeview Residence` plus the scoped account label and clear action.
- Verification: `/ops/outbound?targetId=target-006` rendered the account-scoped outbound view with the scoped account label and the empty-state message when no drafts existed for that target.
- Verification: after the account-scope pass, `npm run lint` passed.
- Verification: after the account-scope pass, `npm run build` passed.
- Residual risk: The next major quality unlock now requires proprietary contractor packets or real rejected-case examples from the target market. The next GTM unlock requires a sending domain or live outreach path.
- Residual risk: Live worker execution is unblocked on billing, but should stay in curated paid batches until we trim the task queue and remove lower-leverage follow-ups.
- Residual risk: The new agent-generated backlog includes tasks that are not all equally valuable; it should be pruned before the next paid run so we do not spend credits on lower-leverage work.
- Residual risk: document extraction is intentionally deterministic and conservative for now; OCR and model-assisted extraction should be added only against real pilot documents and with tight spend controls.

## Target Cockpit Guidance Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-cockpit pass.
- [x] Inspect the current target-detail workflow and identify the smallest high-leverage guidance improvements.
- [x] Add a guided account flow so target detail suggests the next best operator action based on stage, linked jobs, and pilot readiness.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the target-cockpit pass.

### Review

- Result: target detail now includes a `Guided flow` card that turns account state into ordered next-step actions like `Create linked job`, `Open outreach`, `Convert to pilot`, or `Open account queue`.
- Result: target-detail panels now expose stable anchor points (`#target-setup`, `#linked-job-create`, `#contact-sync`, `#pre-pilot-outreach`) so the guided flow can move operators directly to the right panel instead of just describing what to do.
- Verification: after restarting a stale local Next dev process, `curl http://localhost:3001/ops/targets/target-c9fe68d3` and `curl http://localhost:3001/ops/targets/target-demo-001` both returned the new `Guided flow` content and the expected account-specific action labels.
- Verification: after the target-cockpit guidance pass, `npm run lint` passed.
- Verification: after the target-cockpit guidance pass, `npm run build` passed.

## Target Ops Snapshot Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-ops snapshot pass.
- [x] Inspect the current target cockpit and identify the smallest high-leverage live-ops visibility improvement.
- [x] Add account-level live ops snapshots for linked job blockers, open outbound items, and active upload requests with direct action links.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the target-ops snapshot pass.

### Review

- Result: target detail now includes a `Live ops snapshot` card that surfaces the highest-priority linked jobs, open outbound threads, and active upload requests for the current account without leaving the cockpit.
- Result: each snapshot lane now has direct links into the correct scoped surface (`/ops/jobs`, `/ops/outbound`, `/ops/requests`) plus drill-down links into the specific job or communication context.
- Verification: `curl http://localhost:3001/ops/targets/target-demo-001` returned `Live ops snapshot`, `Open outbound`, `Open requests`, `Work the blocked pilot queue`, and `Ridge Residence`, confirming the new account snapshot rendered against live runtime data.
- Verification: after the target-ops snapshot pass, `npm run lint` passed.
- Verification: after the target-ops snapshot pass, `npm run build` passed.

## Requests Workbench Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial requests-workbench pass.
- [x] Inspect the current requests board and identify the smallest high-leverage triage improvements.
- [x] Add sharper request filters and a small follow-up focus surface without overcomplicating the page.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the requests-workbench pass.

### Review

- Result: `/ops/requests` now acts like a real workbench with summary cards, a `Focus now` strip, and filters for `waiting upload`, `ready to send`, `overdue`, `due soon`, and `uploaded`.
- Result: request rows are now priority-sorted and show `Next touch` alongside request state, which makes the board more useful for follow-up management instead of just static visibility.
- Verification: `curl http://localhost:3001/ops/requests`, `curl http://localhost:3001/ops/requests?filter=ready_to_send`, and `curl http://localhost:3001/ops/requests?filter=waiting_upload` all returned the new `Focus now`, `Ready to send`, and `Waiting on upload` board elements.
- Verification: after the requests-workbench pass, `npm run lint` passed.
- Verification: after the requests-workbench pass, `npm run build` passed.

## Outbound Workbench Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial outbound-workbench pass.
- [x] Inspect the current outbound board and identify the smallest high-leverage triage improvements.
- [x] Add a small work-today layer with summary metrics and prioritized outbound ordering without changing the send model.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the outbound-workbench pass.

### Review

- Result: `/ops/outbound` now includes summary cards for `open messages`, `ready now`, `need follow-up`, and `missing destination`, which makes the board easier to scan before an operator starts sending.
- Result: the outbound board now has a `Work now` strip plus priority sorting, so ready, overdue, failed, and destination-missing messages rise to the top without changing the underlying send-state model.
- Verification: `curl http://localhost:3001/ops/outbound` and `curl http://localhost:3001/ops/outbound?filter=ready` both returned the new `Work now`, `Ready now`, and `Missing destination` board elements.
- Verification: after the outbound-workbench pass, `npm run lint` passed.
- Verification: after the outbound-workbench pass, `npm run build` passed.

## Inbound Workbench Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial inbound-workbench pass.
- [x] Inspect the current inbound board and identify the smallest high-leverage triage improvements.
- [x] Add lightweight filters and a small response-priority strip without changing inbound storage or the pipeline model.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the inbound-workbench pass.

### Review

- Result: `/ops/inbound` now includes a `Respond first` strip and lightweight filters for `queued`, `contacted`, `interested / pilot`, and `no outreach yet`, which makes first-response work much easier to triage.
- Result: inbound leads are now priority-sorted so fresh queued accounts and untouched leads rise above older or already-worked records without changing the underlying target model.
- Verification: `curl http://localhost:3001/ops/inbound` and `curl http://localhost:3001/ops/inbound?filter=no_outreach` both returned the new `Respond first`, `No outreach yet`, and `Queued` board elements.
- Verification: after the inbound-workbench pass, `npm run lint` passed.
- Verification: after the inbound-workbench pass, `npm run build` passed.

## Public Conversion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial public-conversion pass.
- [x] Inspect the current landing page and lead capture for the smallest high-leverage conversion improvements.
- [x] Add clearer pilot-fit and first-week process framing without introducing unverified promises.
- [x] Tighten the lead-capture section so the handoff into the local pilot queue feels more concrete and trustworthy.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the public-conversion pass.

### Review

- Result: the public site now has explicit `Pilot fit` and `First week` sections, which makes the offer feel more like a real concierge pilot and less like a generic automation concept.
- Result: the lead intake section now explains the handoff more clearly with trust notes and a stronger capture panel, including dedupe behavior and review-first boundaries.
- Verification: `curl http://localhost:3001/` returned `Pilot fit`, `First week`, `Illinois-first pilot queue`, and `Start a pilot intake`, confirming the new conversion framing rendered on the live landing page.
- Verification: after the public-conversion pass, `npm run lint` passed.
- Verification: after the public-conversion pass, `npm run build` passed.

## Lead Qualification Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial lead-qualification pass.
- [x] Inspect the current lead form and intake API for the smallest high-leverage qualification improvement.
- [x] Add structured pilot-fit fields to the public intake form without turning it into a heavy enterprise form.
- [x] Persist those new qualifiers into clearer lead notes and account signals on intake.
- [x] Verify lead submission, rendered behavior, lint, and production build.
- [x] Record review results for the lead-qualification pass.

### Review

- Result: the public intake form now captures utility territory, team size, estimated heat-pump volume, and the biggest rebate blocker, which gives RebateOps much better pilot-fit context without making the form feel heavy.
- Result: `/api/leads` now converts those fields into clearer `heatPumpSignal`, `whyFit`, and account-note text, so inbound targets arrive with more actionable qualification data.
- Result: the inbound inbox now prefers substantive qualification notes over low-signal bookkeeping events like `Added contact`, which makes the richer intake data visible to operators immediately.
- Verification: `POST /api/leads` created `target-db6250e5` for `Prairie Signal HVAC` with the new structured qualification fields.
- Verification: `GET /api/targets/target-db6250e5` returned `heatPumpSignal` containing `ComEd + Nicor` and `whyFit` containing `Biggest blocker: status tracking and follow-up ownership`.
- Verification: after restarting a stale local dev server, `curl http://localhost:3001/ops/inbound` rendered `Prairie Signal HVAC`, `status tracking and follow-up ownership`, `ComEd + Nicor`, and `5-15 techs`.
- Verification: after the lead-qualification pass, `npm run lint` passed.
- Verification: after the lead-qualification pass, `npm run build` passed.

## Pilot Offer Clarity Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-offer pass.
- [x] Inspect the current public site for the smallest high-leverage clarity improvement after qualification.
- [x] Add a clearer public explanation of what the concierge pilot includes and what it does not promise yet.
- [x] Add a small FAQ or boundary layer that reduces ambiguity without overclaiming automation.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the pilot-offer pass.

### Review

- Result: the homepage now has a `Pilot package` section that explains the actual concierge workflow we are offering today instead of leaving contractors to infer the scope from product modules alone.
- Result: the public site now has a `Boundaries` block and a compact FAQ, which makes the current non-promises explicit and reduces ambiguity around autonomous filing or guaranteed approvals.
- Verification: `curl http://localhost:3001/` returned `Pilot package`, `Clear scope beats inflated promises.`, `FAQ`, and `Does RebateOps file rebates automatically?`, confirming the new clarity layer rendered on the live homepage.
- Verification: after the pilot-offer pass, `npm run lint` passed.
- Verification: after the pilot-offer pass, `npm run build` passed.

## Qualification Surface Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial qualification-surface pass.
- [x] Inspect the new intake qualification flow and identify the smallest high-leverage way to make it operationally visible.
- [x] Persist structured lead qualification on target records instead of only burying it in note text.
- [x] Surface qualification fields on inbound triage and target detail.
- [x] Verify the new qualification data on a fresh post-change lead plus lint and production build.
- [x] Record review results for the qualification-surface pass.

### Review

- Result: target records now persist a first-class `leadQualification` object with utility territory, team size, estimated heat-pump volume, and biggest blocker instead of relying only on free-form note text.
- Result: the inbound inbox now shows those qualification fields directly, and target detail now includes a dedicated `Lead qualification` card for inbound-sourced accounts.
- Verification: `POST /api/leads` created `target-341d26ea` for `North Shore Qualification HVAC` using the new structured qualification path.
- Verification: `GET /api/targets/target-341d26ea` returned `leadQualification` with `Nicor only`, `16-50 techs`, `16+ heat-pump jobs/month`, and `packet prep and checklist assembly`.
- Verification: `curl http://localhost:3001/ops/inbound` rendered `North Shore Qualification HVAC`, `Nicor only`, `16-50 techs`, and `Biggest blocker: packet prep and checklist assembly`.
- Verification: `curl http://localhost:3001/ops/targets/target-341d26ea` rendered `Lead qualification`, `Nicor only`, `16+ heat-pump jobs/month`, and `packet prep and checklist assembly`.
- Verification: after the qualification-surface pass, `npm run lint` passed.
- Verification: after the qualification-surface pass, `npm run build` passed.

## Qualification Ranking Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial qualification-ranking pass.
- [x] Inspect the target list and insight layer for the smallest high-leverage fit-prioritization improvement.
- [x] Add a simple pilot-fit score and band derived from existing qualification data and live account posture.
- [x] Surface that fit signal on the targets board and use it to improve ordering/filtering.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the qualification-ranking pass.

### Review

- Result: target insights now compute a simple `fitScore` and `fitBand` from qualification data plus live account posture, which makes the Illinois pilot pipeline sortable by likely fit instead of only by recency.
- Result: `/ops/targets` now sorts by fit first, shows `high/medium/low fit` badges plus `Fit score`, and adds a `high fit` filter for the strongest accounts.
- Verification: `curl http://localhost:3001/ops/targets` rendered `High fit`, `Fit score`, and `high fit`.
- Verification: `curl http://localhost:3001/ops/targets?stage=high_fit` rendered the new `high fit` filter state.
- Verification: after the qualification-ranking pass, `npm run lint` passed.
- Verification: after the qualification-ranking pass, `npm run build` passed.

## Command Center Fit Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial command-center-fit pass.
- [x] Inspect the ops dashboard for the smallest high-leverage way to expose fit-prioritized accounts.
- [x] Surface high-fit account metrics and a top-fit lane on `/ops` using the existing insight layer.
- [x] Verify rendered behavior plus lint and production build.
- [x] Record review results for the command-center-fit pass.

### Review

- Result: `/ops` now surfaces `High-fit accounts` as a top-level metric and adds a dedicated `Top-fit accounts` lane, so the best Illinois pilot candidates are visible from the command center without opening the targets board first.
- Result: the inbound demand lane on `/ops` now carries qualification context like utility territory and team size, which makes the dashboard more useful as a real GTM operating surface.
- Verification: `curl http://localhost:3001/ops` rendered `High-fit accounts`, `Top-fit accounts`, `Open high-fit targets`, and `North Shore Qualification HVAC`.
- Verification: after the command-center-fit pass, `npm run lint` passed.
- Verification: after the command-center-fit pass, `npm run build` passed.

## Inbound Outreach Automation Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial inbound-outreach pass.
- [x] Inspect the inbound board and target communication flow for the smallest high-leverage automation step.
- [x] Add a one-click first-outreach draft action from the inbound lane using existing target contacts and qualification context.
- [x] Route that draft into the existing outbound queue and stage progression without adding a second outreach system.
- [x] Verify rendered behavior, draft creation, lint, and production build.
- [x] Record review results for the inbound-outreach pass.

### Review

- Result: the inbound inbox now supports a one-click `Draft outreach` action that creates a ready outbound communication through the existing target communication path instead of introducing a second GTM workflow.
- Result: the same quick-draft action is now reusable from `/ops/targets` and the command center’s `Top-fit accounts` lane, so high-fit accounts can move into the outbound queue from multiple operator surfaces.
- Verification: a `PATCH /api/targets/target-341d26ea` communication append created a ready outbound draft with summary `First pilot outreach draft prepared from the inbound queue.` and it rendered on `/ops/outbound?targetId=target-341d26ea`.
- Verification: `curl http://localhost:3001/ops/targets?stage=high_fit` rendered `Draft first outreach` and `North Shore Qualification HVAC`.
- Verification: `curl http://localhost:3001/ops` rendered `Top-fit accounts`, `Draft outreach`, and `North Shore Qualification HVAC`.
- Verification: after the inbound-outreach pass, `npm run lint` passed.
- Verification: after the inbound-outreach pass, `npm run build` passed.

## Targets Outreach Queue Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial targets-outreach-queue pass.
- [x] Inspect the targets board for the smallest high-leverage GTM filter improvement after quick-draft support.
- [x] Add a stronger `needs outreach` queue surface and prioritization layer so untouched accounts are easy to work in one pass.
- [x] Add a bulk first-outreach draft path for filtered targets using the existing target communication flow.
- [x] Verify rendered behavior, bulk draft creation, lint, and production build.
- [x] Record review results for the targets-outreach-queue pass.

### Review

- Result: `/ops/targets` now has a stronger outreach queue with a `Needs outreach now` focus strip, direct links into the filtered outreach queue, and more obvious prioritization for untouched contact-ready accounts.
- Result: the single-target and bulk-target first-outreach flows now share the same payload builder, so the GTM system cannot drift between individual draft actions and filtered bulk drafting.
- Result: the new bulk first-outreach action uses the existing target communication model and stages, which keeps all outbound work in one queue instead of creating a second outreach system.
- Verification: `POST /api/targets/bulk-outreach` with `target-db6250e5` returned `{"draftedCount":1,"skippedTargets":[]}`.
- Verification: `GET /api/targets/target-db6250e5` returned `stage: contacted`, `communications: 1`, `lastSummary: "First pilot outreach draft prepared from the inbound queue."`, and `lastState: "ready"`.
- Verification: `curl http://localhost:3001/ops/outbound?targetId=target-db6250e5` rendered `Prairie Signal HVAC`, `First pilot outreach draft prepared from the inbound queue.`, and `ready`, confirming the bulk-created draft landed in the live outbound board.
- Verification: `curl http://localhost:3001/ops/targets?stage=needs_outreach` rendered the new outreach-queue surface including `Needs outreach now`, `Bulk first outreach`, `Open outreach queue`, and `Draft outreach for filtered targets`.
- Verification: after the targets-outreach-queue pass, `npm run lint` passed.
- Verification: after the targets-outreach-queue pass, `npm run build` passed.

## Blocker Resolution Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial blocker-resolution pass.
- [x] Inspect the live job detail surfaces for the smallest high-leverage way to clear missing-item blockers faster.
- [x] Add a guided blocker-resolution panel that maps evaluator missing items into focused next actions.
- [x] Add direct jump targets to the most relevant downstream job sections so unresolved items can move into upload, communication, or asset review without hunting.
- [x] Verify the blocker-resolution flow against a live demo job plus lint and production build.
- [x] Record review results for the blocker-resolution pass.

### Review

- Result: job detail now includes a `Guided resolution` panel that turns each evaluator missing item into a specific inline action or a direct jump into the right follow-up surface instead of forcing operators to hunt through the page.
- Result: the job communication, upload request, operator controls, asset review, and document review sections now expose stable jump targets, so blocker actions can route directly into downstream workflows.
- Result: the upload-request panel now inherits the current blocker context and defaults to the right missing-doc request, and both communication and upload-request forms now auto-seed the best saved recipient profile when one already exists.
- Verification: `curl http://localhost:3001/ops/jobs/job-demo-001` rendered `Guided resolution`, `Next best move`, `Mark payment proof received`, `Payment proof request`, `Proof of payment (paid invoice, receipt, or financing confirmation)`, and the anchored downstream sections.
- Verification: `PATCH /api/jobs/job-demo-001` with `{"draft":{"accountMatchConfirmed":true}}` moved the demo job from `identity_mismatch` to `awaiting_docs`, improved readiness from `64` to `76`, and reduced the missing-item list to `proof_of_payment` and `serial_number`.
- Verification: `curl http://localhost:3001/api/jobs/job-demo-001 | jq '.job.status, .job.missingItems[].code'` returned `awaiting_docs`, `proof_of_payment`, and `serial_number` after the live blocker-resolution update.
- Verification: after the blocker-resolution pass, `npm run lint` passed.
- Verification: after the blocker-resolution pass, `npm run build` passed.

## Pilot Proof Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-proof pass.
- [x] Inspect the target cockpit and insight layer for the smallest high-leverage way to surface live proof-of-value.
- [x] Add account-level proof metrics and milestone summaries derived from linked jobs, requests, and outbound activity.
- [x] Surface a pilot-proof card and proof ladder on target detail with direct links into the strongest evidence threads.
- [x] Verify rendered behavior on live target accounts plus lint and production build.
- [x] Record review results for the pilot-proof pass.

### Review

- Result: the target insight layer now computes proof-oriented account metrics including average job readiness, docs-ready jobs, send-ready threads, proof milestones, and a proof summary that explains the current evidence state in plain language.
- Result: target detail now has a dedicated `Pilot proof` card with a proof ladder, concrete evidence metrics, and direct links into linked jobs, outbound, and requests so pilot confidence can be grounded in actual work inside the system.
- Result: during verification I found a real compatibility bug on older target records. The fix was to normalize missing target defaults in [target-store.ts](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/lib/target-store.ts) so target detail cannot break when legacy records are missing fields like `outreachSequence`, `onboardingChecklist`, `defaultContactRoles`, or `roiSummary`.
- Verification: a direct `tsx` call to `buildTargetCockpitSummary` for `target-demo-001` returned populated `proofMilestones`, `readinessChecklist`, `mergedActivityCount`, and `averageReadiness`, confirming the shared insight layer was healthy.
- Verification: a direct `tsx` call to `buildTargetCockpitSummary` for `target-db6250e5` returned the expected pre-proof milestone state with `averageReadiness: 0` and no linked-job proof yet.
- Verification: on a fresh production server at `http://localhost:3002`, `/ops/targets/target-demo-001` rendered `Pilot proof`, `Avg readiness`, `Docs ready jobs`, `Send-ready threads`, `Exported packets`, plus proof-ladder states like `proved` and `next`.
- Verification: on the same production server, `/ops/targets/target-db6250e5` rendered the pre-pilot proof state with `Pilot proof`, the pre-proof metrics, and the expected next proof milestones.
- Verification: after the pilot-proof pass, `npm run lint` passed.
- Verification: after the pilot-proof pass, `npm run build` passed.

## Pilot Activation Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-activation pass.
- [x] Inspect the target cockpit and linked-job creation flow for the smallest high-leverage way to reduce first-job friction.
- [x] Add opinionated starter job presets tied to program profile and qualification context.
- [x] Make target-linked job creation faster from the cockpit without adding a separate activation system.
- [x] Verify starter-job behavior, rendered target detail, lint, and production build.
- [x] Record review results for the pilot-activation pass.

## Starter Motion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial starter-motion pass.
- [x] Add a one-click target starter-motion action that creates the first linked job and, when possible, the first outbound draft together.
- [x] Reuse shared target/job helpers so starter motion does not fork the target activation logic.
- [x] Upgrade the target cockpit and linked-job creation panel to surface the recommended starter-motion path clearly.
- [x] Verify starter-motion behavior, rendered target detail, lint, and production build.
- [x] Record review results for the starter-motion pass.

### Review

- Result: target-linked job creation now supports opinionated starter presets tied to account qualification and program defaults, which reduces first-job setup friction inside the pilot cockpit.
- Result: a new one-click starter-motion path now creates the first linked job and, when a usable contact endpoint exists, prepares the first contractor-facing outreach draft in the same action.
- Result: starter-motion and standard linked-job creation now share the same target-job helper, so activation logic stays consistent across both routes instead of forking into two different job builders.
- Result: target detail and the linked-job create panel now explicitly surface `Launch starter motion` and `Recommended starter motion`, making the activation path obvious for contacted accounts that already have a saved contact.
- Result: starter motion now skips preparing a new target-level outreach draft when the account already has outreach history, which prevents duplicate ready threads from piling up in the outbound queue.
- Verification: `POST /api/targets/target-c9fe68d3/create-job` returned a new linked job whose notes included `Starter template: First install packet.` on the fresh production build.
- Verification: `POST /api/targets/target-db6250e5/starter-motion` returned `job-f743d991`, `outreachPrepared: true`, and a new ready outbound communication for the target.
- Verification: a follow-up `POST /api/targets/target-db6250e5/starter-motion` on the updated build returned `outreachPrepared: false`, `outreachSkipReason: "Starter motion skipped new outreach because the account already has target-level outreach history."`, and the target communication count stayed flat at `2`.
- Verification: `GET /api/targets/target-db6250e5` showed the starter-motion activity note, the new ready communication, and persisted onboarding signals after the one-click flow.
- Verification: `/ops/targets/target-db6250e5` rendered `Recommended starter motion`, the new `Launch starter motion` action, and the updated guided activation copy on the fresh production build.
- Verification: `npm run lint` passed after the pilot-activation and starter-motion passes.
- Verification: `npm run build` passed after the pilot-activation and starter-motion passes.

## Request Completion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial request-completion pass.
- [x] Distinguish between uploaded, partially resolved, and fulfilled upload requests using requested-item coverage instead of raw link usage alone.
- [x] Thread that richer request state through the shared upload page and operator request surfaces.
- [x] Verify the request-completion workflow with the current demo upload request plus lint and production build.

### Review

- Result: upload requests now distinguish `upload received`, `partially resolved`, and `fulfilled` using requested-item coverage from the live packet data instead of treating any link use as a completed request.
- Result: the requests board now exposes dedicated lifecycle filters and summary counts for `Upload received`, `Partially resolved`, and `Fulfilled`, which makes follow-up and review work much clearer for operators.
- Result: the shared upload page now shows `Requested coverage` and `Resolved now`, and the upload CTA changes to context-aware labels like `Upload remaining file` when a request is only partially resolved.
- Verification: `npx tsx -e "..."` against `listUploadRequests()` returned `resolution: \"partial\"` for the current `Ashland Residence` request because `utility bill` is satisfied while `proof_of_payment` remains unresolved.
- Verification: `/ops/requests` rendered `Upload received`, `Partially resolved`, `Fulfilled`, and showed `Ashland Residence` as `Partially resolved` with `Coverage: 1/2 requested items now reflected in packet data`.
- Verification: `/share/demo-upload-token-ashland` rendered `Partially resolved`, `Requested coverage`, `Resolved now`, and the context-aware CTA label `Upload remaining file`.
- Verification: `npm run lint` passed after the request-completion pass.
- Verification: `npm run build` passed after the request-completion pass.

## Standalone Start Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial standalone-start pass.
- [x] Verify the new standalone `npm run start` path with the health route and full smoke test.
- [x] Fix any remaining deployment-path friction uncovered during verification instead of treating the first successful boot as sufficient proof.
- [x] Update deployment docs and operator-facing admin guidance to reflect the verified standalone path.
- [x] Record review results for the standalone-start pass.

### Review

- Result: `npm run start` now launches the standalone server artifact cleanly without the old `next start` warning, and the start wrapper now supports explicit CLI flags like `npm run start -- --port 3014`.
- Result: deployment docs and the admin surface now include the exact standalone start, health, and smoke commands needed to prove a production-style boot path.
- Verification: `APP_URL=http://localhost:3013 NEXT_PUBLIC_APP_URL=http://localhost:3013 npm run start` launched the standalone server successfully on `http://localhost:3013`.
- Verification: `curl http://localhost:3013/api/health` returned `{"ok":true,"service":"rebateops","runtimeReady":true,...}` against the standalone server.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3013 npm run smoke:app` passed against the standalone server.
- Verification: `APP_URL=http://localhost:3014 NEXT_PUBLIC_APP_URL=http://localhost:3014 npm run start -- --port 3014` launched the standalone server successfully on the requested port.
- Verification: `curl http://localhost:3014/api/health` returned a healthy readiness payload after the explicit-port start.
- Verification: `npm run lint` passed after the standalone-start pass.
- Verification: `npm run build` passed after the standalone-start pass.

## Admin Runtime Visibility Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial admin-runtime-visibility pass.
- [x] Turn `/ops/admin` into a live runtime dashboard instead of a static command list only.
- [x] Surface deployment verification commands and recent backup/snapshot artifact paths directly on the admin page.
- [x] Verify the admin dashboard renders the new live runtime summary plus lint and production build.
- [x] Record review results for the admin-runtime-visibility pass.

### Review

- Result: `/ops/admin` now shows live file-backed runtime counts for readiness, targets, jobs, open outbound, active requests, upload assets, export bundles, and available backups/snapshots.
- Result: `/ops/admin` now includes a dedicated deployment-check section with the exact build, standalone start, health, and smoke commands used to validate the app before sharing or deploying it.
- Result: the admin page now lists the latest backup and snapshot artifact folders already on disk, which makes recovery posture visible without shelling into `runtime/`.
- Verification: on `http://localhost:3015`, `/ops/admin` rendered `Runtime ready`, `Open outbound`, `Recent backups`, `Recent snapshots`, and `npm run start -- --port 3000`.
- Verification: `curl http://localhost:3015/api/health` returned `runtimeReady: true` while the updated admin dashboard was live.
- Verification: `npm run lint` passed after the admin-runtime-visibility pass.
- Verification: `npm run build` passed after the admin-runtime-visibility pass.

## Smoke Cleanup Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial smoke-cleanup pass.
- [x] Stop the HTTP smoke test from polluting the local runtime with extra targets and jobs.
- [x] Reuse local runtime backup/restore logic so smoke verification remains deterministic and recoverable.
- [x] Verify the smoke script still passes and that runtime counts stay stable before and after the run.
- [x] Record review results for the smoke-cleanup pass.

### Review

- Result: `npm run smoke:app` now snapshots the local file-backed runtime to a temporary backup before verification and restores it afterward, so the smoke path is safe to rerun without cluttering the demo workspace.
- Result: runtime-admin and deployment docs now explicitly call out that smoke verification is self-cleaning.
- Verification: runtime counts were `{"jobs":9,"targets":7}` before the smoke-cleanup pass.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3015 npm run smoke:app` still passed end to end after the cleanup change.
- Verification: runtime counts were still `{"jobs":9,"targets":7}` after the smoke-cleanup run, confirming the restore behavior.
- Verification: `npm run lint` passed after the smoke-cleanup pass.
- Verification: `npm run build` passed after the smoke-cleanup pass.

## Demo Seed Hardening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial demo-seed-hardening pass.
- [x] Strengthen the default seeded pilot account so it demonstrates packet export and status sharing without extra setup.
- [x] Keep the demo seed deterministic and file-backed instead of requiring a live export action after every reset.
- [x] Verify the reseeded runtime, export artifact validity, and live status-link behavior plus lint and production build.
- [x] Record review results for the demo-seed-hardening pass.

### Review

- Result: `npm run runtime:seed-demo` now produces a cleaner default runtime with one exported packet bundle on `job-demo-002` plus a live tokenized status-share link for that same packet.
- Result: the seeded demo packet now includes a completed packet checklist, export history, and a valid one-page PDF summary artifact, which makes the default pilot walkthrough much stronger.
- Verification: `npm run runtime:seed-demo` completed successfully and reset the runtime to the seeded demo account.
- Verification: `/ops/admin` rendered `Targets: 1`, `Jobs: 2`, and `Export bundles: 1` after reseeding.
- Verification: `/ops/jobs/job-demo-002/packet` rendered `Export history`, `export-demo-001`, `Ridge status link`, and `Export artifacts: 1`.
- Verification: `/share/demo-status-token-ridge` rendered the live read-only packet status view for `Ridge Residence`.
- Verification: `file runtime/rebate-store/exports/job-demo-002/export-demo-001/job-demo-002-export-demo-001-summary.pdf` reported a valid one-page PDF document.
- Verification: `python3` with `pypdf` extracted `RebateOps Demo Packet Summary` text from the seeded PDF artifact.
- Verification: `npm run lint` passed after the demo-seed-hardening pass.
- Verification: `npm run build` passed after the demo-seed-hardening pass.

## Proof Surface Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial proof-surface pass.
- [x] Turn exported packet proof into one-click actions from the target cockpit instead of metrics only.
- [x] Add an operator-safe summary-PDF route so export artifacts can be opened from the app instead of only shown as raw file paths.
- [x] Clean up packet-workspace and command-center proof UX after the stronger demo/export state exposed misleading or incomplete views.
- [x] Verify the proof surfaces on fresh standalone boots plus lint and production build.
- [x] Record review results for the proof-surface pass.

### Review

- Result: the target cockpit `Pilot proof` card now includes direct actions for the latest exported packet and the latest live status-share link when proof exists.
- Result: `/api/jobs/[id]/exports/[exportId]/summary` now serves the packet summary PDF safely from the app, and the packet workspace exposes it with an `Open summary PDF` action instead of making the operator work from a raw path alone.
- Result: while verifying that route, I found a real bug in the first path guard implementation. The final fix uses job/export bundle invariants instead of a brittle cwd-based prefix check, which works correctly in standalone runs.
- Result: the packet workspace now shows the correct review-gate state for exported packets and a cleaner export-history card, and the main `/ops` command center now surfaces `Export proof` metrics plus a dedicated proof lane with direct links.
- Verification: on `http://localhost:3016`, `/ops/targets/target-demo-001` rendered `Open exported packet`, `Open status share`, and the correct export-proof state.
- Verification: on `http://localhost:3019`, `GET /api/jobs/job-demo-002/exports/export-demo-001/summary` returned `200 OK` with `content-type: application/pdf`, and `pypdf` extracted seeded summary text from the response body.
- Verification: on `http://localhost:3020`, `/ops/jobs/job-demo-002/packet` rendered `Review gate` as `exported`, plus `Open summary PDF` and `job-demo-002-export-demo-001-summary.pdf`.
- Verification: on `http://localhost:3021`, `/ops` rendered `Export proof`, `Open exported packet`, `Open status share`, and `Northwind Demo Pilot` in the command-center proof lane.
- Verification: `npm run lint` passed after the proof-surface pass.
- Verification: `npm run build` passed after the proof-surface pass.

## Contractor-Facing Status And Target-Proof Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial contractor-facing-status-and-target-proof pass.
- [x] Make shared contractor views clearer about next steps and current coordination context.
- [x] Add stronger proof shortcuts to packet and target surfaces so the latest summary PDF, status share, and upload view are one click away.
- [x] Make merged account activity actionable from the target cockpit instead of a dead-end timeline.
- [x] Verify the updated share, packet, target, and ops proof surfaces on a fresh standalone build plus lint and production build.

### Review

- Result: the shared contractor page now includes `What happens next`, a coordination summary, and stronger request context so pilot recipients understand both the current blocker and the next operational step.
- Result: the packet workspace now exposes top-level proof shortcuts, including the latest summary PDF, latest status share, and a copyable export path for operators.
- Result: the target cockpit now surfaces the latest summary PDF, latest upload view, and contractor-facing request label directly inside `Pilot proof`, and merged account activity now includes direct links back into the relevant target or job.
- Result: the main `/ops` command center now mirrors those stronger proof shortcuts so export proof can be opened without drilling into the target first.
- Verification: on `http://localhost:3022`, `/share/demo-upload-token-ashland` rendered `What happens next`, `Coordination summary`, `Current owner`, `Latest communication`, and `Latest update`.
- Verification: on `http://localhost:3022`, `/ops/jobs/job-demo-002/packet` rendered `Proof shortcuts`, `Open latest summary PDF`, `Open latest status share`, and `Copy path`.
- Verification: on `http://localhost:3022`, `/ops/targets/target-demo-001` rendered `Open summary PDF`, `Open latest upload view`, `Latest contractor-facing request`, and multiple `Open job` actions inside merged account activity.
- Verification: on `http://localhost:3022`, `HEAD /api/jobs/job-demo-002/exports/export-demo-001/summary` returned `200 OK` with `content-type: application/pdf`.
- Verification: on `http://localhost:3022`, `/ops` rendered `Export proof`, `Open summary PDF`, and `Open upload view` in the command-center proof lane.
- Verification: `npm run lint` passed after the contractor-facing-status-and-target-proof pass.
- Verification: `npm run build` passed after the contractor-facing-status-and-target-proof pass.

## Target Board Proof Visibility Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-board-proof-visibility pass.
- [x] Bring target-detail proof visibility up to the multi-account targets board so exported proof and latest motion are visible without opening each account.
- [x] Add quick account-level proof links for summary PDFs, status shares, and upload views directly on target cards.
- [x] Verify the updated targets board on a fresh standalone build plus lint and production build.

### Review

- Result: `/ops/targets` now shows `Avg readiness`, `Latest account motion`, and proof-summary context on each target card, which makes it much easier to spot demo-ready or pilot-ready accounts in the pipeline view.
- Result: target cards now expose direct actions for `Open summary PDF`, `Open status share`, and `Open upload view` whenever those proof assets exist, so the board itself functions as a lightweight demo launcher.
- Verification: on `http://localhost:3022`, `/ops/targets` rendered `Avg readiness`, `Latest account motion`, `Open summary PDF`, `Open status share`, and `Open upload view` on the demo account card.
- Verification: `npm run lint` passed after the target-board-proof-visibility pass.
- Verification: `npm run build` passed after the target-board-proof-visibility pass.

## Public Proof Conversion Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial public-proof-conversion pass.
- [x] Surface safe demo proof directly on the public landing page so a contractor can inspect the workflow without a live tour.
- [x] Keep the public proof artifacts intentionally narrow and aligned with current scope boundaries.
- [x] Verify the updated homepage and linked demo assets on a fresh standalone build plus lint and production build.

### Review

- Result: the homepage now includes a dedicated `Safe demo proof` section with direct public links to the sample status view, sample upload request, and sample packet summary PDF.
- Result: the homepage now includes a `Proof ladder` section that explains how the pilot earns trust in stages without overclaiming autonomous filing or unsupported automation.
- Result: the public site metadata trail is current again, with `Strategy and execution system updated March 25, 2026.` reflected on the landing page.
- Verification: on `http://localhost:3022/`, the homepage rendered `Safe demo proof`, `Open status view`, `Open upload request`, `Open summary PDF`, and `Proof ladder`.
- Verification: on `http://localhost:3022`, `HEAD /api/jobs/job-demo-002/exports/export-demo-001/summary` returned `200 OK` for the public proof artifact linked from the homepage.
- Verification: `npm run lint` passed after the public-proof-conversion pass.
- Verification: `npm run build` passed after the public-proof-conversion pass.

## Standalone Asset Integrity Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial standalone-asset-integrity pass.
- [x] Run real browser QA against the standalone build instead of trusting HTML-only checks.
- [x] Fix any production-path asset issues uncovered by that browser pass at the root cause, not by papering over them.
- [x] Extend the smoke path so standalone `_next/static` asset regressions are caught automatically.
- [x] Verify the fixed standalone build with browser console checks, smoke, lint, and production build.

### Review

- Result: browser QA uncovered a real standalone production bug: the app HTML loaded, but multiple `_next/static` JS, CSS, and font assets were 404ing, which would break the real browser experience even though curl-based route checks looked healthy.
- Result: `scripts/start-standalone.mjs` now provisions the standalone `.next/static` and `public/` links before boot so the standalone server serves the same assets the HTML references.
- Result: `scripts/smoke/app-smoke.mjs` now verifies referenced homepage JS and CSS assets in addition to route HTML, so this class of standalone regression is now covered automatically.
- Result: `docs/deployment.md` now documents the standalone asset-link behavior and the stronger smoke coverage.
- Verification: the initial browser pass logged 404 console errors for missing `_next/static` assets; after the fix and restart, the homepage, `/ops/targets`, `/ops/targets/target-demo-001`, and `/share/demo-upload-token-ashland` all showed `Total messages: 0 (Errors: 0, Warnings: 0)` in Playwright console logs.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3022 npm run smoke:app` passed and logged `Verified standalone JS and CSS assets resolve from the homepage HTML.`
- Verification: `npm run lint` passed after the standalone-asset-integrity pass.
- Verification: `npm run build` passed after the standalone-asset-integrity pass.

## Admin Deployment Guidance Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial admin-deployment-guidance pass.
- [x] Reflect the stronger standalone smoke and browser-QA posture on the admin page where demo/deploy checks live.
- [x] Verify the admin surface renders the new deployment guidance after a fresh standalone boot.

### Review

- Result: `/ops/admin` now calls out that the HTTP smoke test covers public proof routes plus standalone JS/CSS asset checks, and it now includes a dedicated `Browser console QA` command for real browser verification.
- Result: deployment expectations on the admin page now explicitly note that curl-success is not always enough and that suspicious production pages should get a browser console pass before sharing.
- Verification: on `http://localhost:3022/ops/admin`, the page rendered `Browser console QA`, `public proof routes and referenced standalone JS/CSS asset checks`, and `If a production-style page looks healthy in curl but still feels suspect`.
- Verification: `npm run lint` passed after the admin-deployment-guidance pass.
- Verification: `npm run build` passed after the admin-deployment-guidance pass.

## Route Metadata Hardening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial route-metadata-hardening pass.
- [x] Add route-specific metadata to key demo, shared, and proof pages that still fell back to the generic homepage title.
- [x] Extend automated smoke coverage so route-title regressions are caught automatically.
- [x] Verify the new titles in a real browser plus smoke, lint, and production build.

### Review

- Result: the target cockpit, packet workspace, and shared upload pages now expose route-specific titles instead of inheriting the generic homepage title.
- Result: secure share pages now explicitly set `robots: noindex, nofollow`, which is a better default for tokenized workflow links.
- Result: the smoke path now asserts the expected HTML `<title>` values for the target cockpit, packet workspace, and shared upload page, so metadata regressions are covered alongside the rest of the production flow.
- Verification: Playwright reported `Northwind Demo Pilot Target | RebateOps`, `Ridge Residence Packet | RebateOps`, and `Ashland Residence Upload Request | RebateOps` as the live page titles on `http://localhost:3022`.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3022 npm run smoke:app` passed and logged `Verified route-specific metadata for target, packet, and shared-upload pages.`
- Verification: `npm run lint` passed after the route-metadata-hardening pass.
- Verification: `npm run build` passed after the route-metadata-hardening pass.

## Lead Capture Flexibility Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial lead-capture-flexibility pass.
- [x] Remove unnecessary email-only friction from the public pilot intake.
- [x] Preserve duplicate protection and target usability for phone-first inbound leads.
- [x] Verify phone-only lead creation and duplicate matching, then restore the demo runtime baseline.

### Review

- Result: the public intake form now captures an optional contact name and accepts either work email or phone, which is a better fit for an early concierge pilot funnel.
- Result: inbound lead creation now uses the contact person when provided, and duplicate matching now supports phone-based identity as well as email and contractor/city matching.
- Result: intake copy now explicitly tells the user that only one reliable follow-up path is required.
- Verification: a sequential API check on `http://localhost:3022/api/leads` with a unique phone-only payload returned `201` on the first submission and `200 duplicate: true` on the second identical submission, both pointing at the same `targetId`.
- Verification: `npm run runtime:seed-demo` was run afterward and the workspace runtime returned to the clean single-account demo baseline (`targetCount: 1`, `target-demo-001`).
- Verification: `npm run lint` passed after the lead-capture-flexibility pass.
- Verification: `npm run build` passed after the lead-capture-flexibility pass.

## Shared Runtime Verification Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial shared-runtime-verification pass.
- [x] Eliminate the split-brain local data path between the standalone server and the workspace runtime.
- [x] Verify the standalone runtime now points at the shared workspace `runtime/` directory and that smoke still passes on that shared path.

### Review

- Result: `scripts/start-standalone.mjs` now links `.next/standalone/runtime` back to the workspace `runtime/` directory, so local production verification, admin scripts, and the ops workspace all operate on the same data.
- Result: deployment and runtime-admin docs now explicitly note that local standalone starts share the workspace runtime.
- Verification: `ls -ld .next/standalone/runtime && readlink .next/standalone/runtime` returned a symlink to `../../runtime`.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3022 npm run smoke:app` passed after the shared-runtime change.
- Verification: `npm run lint` passed after the shared-runtime-verification pass.
- Verification: `npm run build` passed after the shared-runtime-verification pass.

## Inbound Contact Path Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial inbound-contact-path pass.
- [x] Lock the phone-first intake path into automated smoke coverage.
- [x] Surface the actual preferred follow-up path in the inbound inbox so operators can act directly from the lead board.
- [x] Verify the new inbound contact-path UI and restore the clean demo runtime baseline afterward.

### Review

- Result: the smoke suite now verifies a phone-only inbound lead can be created once and then deduped back to the same target on a repeated submission.
- Result: the inbound inbox now shows `Preferred path: ...` and a direct `Email contact` or `Call contact` action when a usable recipient endpoint exists.
- Result: I found and resolved a verification-order issue while doing this pass: smoke must run against a freshly restarted standalone build after source edits, not a stale server artifact.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3022 npm run smoke:app` passed and logged `Verified phone-only lead capture and duplicate matching.`
- Verification: on `http://localhost:3022/ops/inbound`, a temporary phone-only inbound lead rendered `Morgan West`, `Preferred path: call`, and `Call contact`.
- Verification: `npm run runtime:seed-demo` was run after verification so the workspace returned to the clean demo baseline.
- Verification: `npm run lint` passed after the inbound-contact-path pass.
- Verification: `npm run build` passed after the inbound-contact-path pass.

## Phone-First Outreach Handoff Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial phone-first-outreach-handoff pass.
- [x] Make first-touch target outreach drafts channel-aware so email, SMS, and call paths produce different operator-ready copy.
- [x] Route target outreach through the best saved contact and preferred endpoint instead of assuming `contacts[0]` or `email ?? phone`.
- [x] Improve the target communication panel so operators can load suggested outreach copy for the selected contact/channel without rewriting it manually.
- [x] Verify target, inbound, and bulk outreach flows for phone-first accounts, then run lint and build.

### Review

- Result: initial target outreach is now channel-aware, with email drafts, SMS drafts, and call plans producing different summaries and body copy instead of sharing one email-shaped template.
- Result: target outreach entry points now honor the best saved contact and the saved preferred channel across the targets board, top-fit dashboard lane, inbound handoff, and bulk outreach route.
- Result: the target communication panel now defaults to the best contact, switches channels with the selected contact, and lets operators reload suggested copy for the current contact/channel pair.
- Result: outbound actions now hide `Copy subject` for call and SMS work and relabel the body copy action as `Copy sms` or `Copy call plan` where appropriate.
- Verification: `npm run lint` passed after the phone-first-outreach-handoff pass.
- Verification: `npm run build` passed after the phone-first-outreach-handoff pass.
- Verification: on `http://localhost:3023`, a temporary phone-first inbound lead drafted a `call` communication with no subject and a `Call plan for ...` body through `/api/targets/bulk-outreach`.
- Verification: on `http://localhost:3023`, a temporary SMS-preference target drafted an `sms` communication with no subject, `/ops/inbound` rendered `Text contact`, `/ops/outbound?targetId=...` rendered `Launch SMS`, and the outbound operator actions omitted `Copy subject`.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Target Cockpit Activation Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial target-cockpit-activation pass.
- [x] Turn the highest-value guided target-cockpit steps into direct actions instead of anchor-only navigation where the path is deterministic.
- [x] Reuse the best saved contact and the starter-motion preset inside the target cockpit so outreach and first-job activation are one click from the recommended flow.
- [x] Verify the guided cockpit actions on a fresh standalone run, then rerun lint and build.

### Review

- Result: the guided flow on target detail now renders real one-click actions for the deterministic activation steps instead of only linking operators deeper into the page.
- Result: when a target has a usable contact and no linked jobs, the guided flow now launches starter motion directly from the recommended step using the primary starter preset.
- Result: when a target already has a linked job but no target-level outreach, the guided flow now drafts the first outbound touch directly from the recommended step using the best saved contact and preferred channel.
- Verification: `npm run lint` passed after the target-cockpit-activation pass.
- Verification: `npm run build` passed after the target-cockpit-activation pass.
- Verification: on `http://localhost:3023`, a fresh contact-ready target detail page rendered `Step 1: Launch starter motion` with a direct `<button>` action in the guided flow.
- Verification: on `http://localhost:3023`, a fresh target with a linked job but no target-level outreach rendered `Draft the first outbound touch` with a direct `Open outreach` button in the guided flow.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Smoke Coverage Hardening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial smoke-coverage-hardening pass.
- [x] Add smoke coverage for the new phone-first outreach behavior and the direct guided target-cockpit actions.
- [x] Keep the smoke path self-cleaning so the runtime returns to the demo baseline after verification.
- [x] Verify the strengthened smoke run on standalone, then rerun lint and build.

### Review

- Result: the standalone smoke flow now covers direct starter-motion guidance, direct first-outreach guidance, phone-first call drafting, and SMS-preference drafting in addition to the earlier proof, asset, and route checks.
- Result: the smoke path still restores the runtime afterward, so these broader checks do not leave the local demo data dirty.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3023 npm run smoke:app` passed after the smoke-coverage-hardening pass and logged all new target-cockpit and phone-first checks.
- Verification: `npm run lint` passed after the smoke-coverage-hardening pass.
- Verification: `npm run build` passed after the smoke-coverage-hardening pass.

## Pilot Conversion Discipline Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-conversion-discipline pass.
- [x] Require pilot conversion to capture a go-live target and carry the internal owner at the moment of conversion.
- [x] Upgrade the pilot-conversion controls so operators can satisfy those fields inline from the convert action instead of having to bounce around the page.
- [x] Verify conversion behavior, lint, and build, then restore the demo baseline if temporary runtime data is created.

### Review

- Result: pilot conversion now requires a go-live target date at the API layer, so accounts cannot silently advance into `pilot` without an actual go-live commitment.
- Result: the convert-to-pilot control now expands into an inline setup panel when the go-live target is missing, pre-fills an internal owner and next-business-day go-live suggestion, and submits the full conversion in one place.
- Result: the target operator panel now carries `internalOwner` along with stage saves and explicitly tells operators that pilot conversion requires a go-live target.
- Verification: `npm run lint` passed after the pilot-conversion-discipline pass.
- Verification: `npm run build` passed after the pilot-conversion-discipline pass.
- Verification: on `http://localhost:3023`, `PATCH /api/targets/<pilot-ready-target>` with only `{ "stage": "pilot" }` returned `400` with `Pilot conversion requires a go-live target date.`
- Verification: in a real browser on `http://localhost:3023/ops/targets/<pilot-ready-target>`, clicking `Convert to pilot` opened the inline `Pilot setup` panel, and clicking `Save pilot setup and convert` advanced the account to `Chicago · pilot · mixed` with a saved `Go-live target: Mar 26, 2026, 10:00 AM`.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Pilot Conversion Smoke Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-conversion-smoke pass.
- [x] Add smoke coverage for the new pilot-conversion requirement and the happy-path conversion with a go-live target.
- [x] Keep the smoke path self-cleaning after the stronger conversion checks.
- [x] Verify the smoke run, lint, and build after the new conversion coverage lands.

### Review

- Result: the standalone smoke flow now asserts both sides of the new pilot-conversion rule: it must reject a pilot-ready account without a go-live target, and it must accept the same account once a go-live target is supplied.
- Result: these conversion checks now run inside the same self-cleaning runtime backup/restore path as the rest of the smoke suite, so the stronger coverage does not leave demo data behind.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3023 npm run smoke:app` passed after the pilot-conversion-smoke pass and logged `Verified guarded pilot conversion and successful pilot activation.`
- Verification: `npm run lint` passed after the pilot-conversion-smoke pass.
- Verification: `npm run build` passed after the pilot-conversion-smoke pass.

## Go-Live Commitment Visibility Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial go-live-commitment-visibility pass.
- [x] Surface go-live timing and owner on the main target and ops boards so the new pilot-conversion data becomes actionable.
- [x] Add at least one board-level view or filter that lets operators focus on upcoming go-live commitments.
- [x] Verify the updated boards, lint, and build.

### Review

- Result: the target board now surfaces owner and go-live timing directly on account cards and adds a `go live soon` filter for commitments inside the next 7 days.
- Result: the ops dashboard now has a dedicated `Go-live commitments` lane so scheduled pilots rise to the top with owner and timing context instead of hiding only on target detail pages.
- Verification: `npm run lint` passed after the go-live-commitment-visibility pass.
- Verification: `npm run build` passed after the go-live-commitment-visibility pass.
- Verification: on `http://localhost:3023`, a temporary scheduled pilot appeared on `/ops` with its internal owner in the new go-live lane and on `/ops/targets?stage=go_live_soon` inside the new filtered board view.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Pilot-Closing System Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-closing-system pass.
- [x] Turn the outbound queue into a stronger live-handoff board with channel-specific send guidance and operator-ready delivery context.
- [x] Polish contractor-facing shared pages so status, recent motion, and next-step expectations feel safer for real pilot use.
- [x] Create a demo-to-pilot package flow with a reusable runtime export and an internal ops surface for running the walkthrough.
- [x] Improve real-document readiness with a review-first cross-job asset board and clearer asset-review prioritization.
- [x] Upgrade the human-gates board so it reflects actual runtime readiness and the exact next external asks.
- [x] Verify the full batch with smoke, focused route checks, lint, and build, then restore the clean demo baseline.

### Review

- Pilot-closing-system workflow verified with `npm run lint`, `npm run build`, `APP_URL=http://localhost:3023 npm run runtime:demo-package`, `REBATEOPS_BASE_URL=http://localhost:3023 npm run smoke:app`, and `npm run runtime:seed-demo`.
- Verified `/ops/outbound` renders the new live-handoff board plus per-message guidance and launch-link copy actions.
- Verified `/share/demo-upload-token-ashland` renders `Expected next review`, `Safe progress ladder`, and `Recent safe updates`.
- Verified `/ops/demo`, `/ops/docs-review`, and `/ops/human-gates` render the new pilot-closing surfaces and runtime-readiness messaging.
- Generated a reusable demo package artifact at `runtime/admin-exports/demo-package-2026-03-25T20-39-20-827Z`.

## First-Pilot Close Lane Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial first-pilot-close pass.
- [x] Add a dedicated target-level close workspace with proof snapshot, blocker grouping, confidence status, and next-best-move routing.
- [x] Add deterministic target artifact generation plus an operator surface for meeting brief, pilot offer, go-live checklist, and human-gate packet artifacts.
- [x] Harden document review so demo proof and real-doc proof are separated, with explicit validation status and suggestion dispositions.
- [x] Upgrade the human-gates board into an action board with copy-ready request packets and runtime-grounded readiness detail.
- [x] Enqueue one bounded task for each runtime subagent and run the queue once.
- [x] Verify the full pass with lint, build, targeted route checks, smoke, and demo-baseline restore.

### Review

- First-pilot-close lane verified with `npm run lint`, `npm run build`, targeted live route checks on `/ops/targets/target-demo-001/close`, `/ops/docs-review?filter=demo_only`, `/ops/human-gates`, and the new target-artifact APIs, plus `REBATEOPS_BASE_URL=http://localhost:3023 npm run smoke:app`.
- Verified deterministic target artifact generation by calling `POST /api/targets/target-demo-001/artifacts` and opening both JSON and markdown for the latest `meeting_brief` artifact.
- Verified the real-doc proof path end to end by uploading a live test file to `job-demo-001`, marking it `real_doc_reviewed`, confirming `/api/jobs/job-demo-001` flipped `realDocProof` to `true`, then restoring the demo baseline.
- Ran one bounded subagent pass for `program_intel`, `workflow_architect`, `pilot_operator`, `claims_guard`, and `builder_agent`; the batch completed and produced follow-up guidance plus new pending tasks without leaving the worker pool running continuously.
- Restored the local runtime to the clean demo baseline with `npm run runtime:seed-demo` after verification.

## Pilot-Close Playbook Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-close-playbook pass.
- [x] Turn the completed subagent guidance into a reusable close playbook with follow-up sequence, pilot offer contents, objections, and real-doc request guidance.
- [x] Surface that playbook inside the target close workspace and demo flow so the operator can use it directly while closing a pilot.
- [x] Enrich target-generated close artifacts with the new playbook content and claims-safe language.
- [x] Verify the playbook surfaces, artifact output, lint, build, targeted route checks, and demo-baseline restore.

### Review

- Result: added a shared close-playbook source in `src/lib/pilot-close-playbook.ts` so the operator uses one consistent post-demo sequence, pilot offer shape, objection handling set, real-doc request guide, and human-gate request language.
- Result: the target close workspace now includes the new operator-facing playbook sections for post-demo close steps, minimum pilot offer, copy-ready language, objections, and real-doc request guidance.
- Result: the demo package page now carries the same close playbook so the walkthrough and the follow-up motion stay aligned instead of living in separate operator contexts.
- Result: target-generated artifacts now include the new close positioning, playbook sections, human-gate request packets, and claims-safe boundaries in markdown output.
- Verification: `npm run lint` passed after the pilot-close-playbook pass.
- Verification: `npm run build` passed after the pilot-close-playbook pass.
- Verification: `POST /api/targets/target-demo-001/artifacts` generated all four artifacts after the playbook pass.
- Verification: `/ops/targets/target-demo-001/close` rendered `Post-demo close sequence`, `Minimum pilot offer`, `Objection handling`, `Real-doc request guidance`, and `Copy-ready close language`.
- Verification: `/ops/demo` rendered `Post-demo close sequence`, `Minimum pilot offer`, `Objections and safe replies`, and `Claims-safe framing`.
- Verification: the latest `pilot_offer` artifact markdown now includes `Close positioning`, `Pilot offer`, and `Common objections`, and the latest `human_gate_packet` markdown includes `Human-gate request packets`, `Claims-safe boundaries`, and `Real-doc request guidance`.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Real-Doc Request Templates Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial real-doc-request-templates pass.
- [x] Turn the real-doc proof rubric into reusable operator request templates for the most common rejection or replacement cases.
- [x] Surface those templates in the asset-review and docs-review workflows so operators can act without inventing copy.
- [x] Keep the language aligned with the claims-safe and redaction-safe boundaries already used in the close playbook.
- [x] Verify the new request-template surfaces, lint, build, targeted route checks, and demo-baseline restore.

### Review

- Result: added a shared real-doc follow-up helper in `src/lib/document-request-templates.ts` so the most common replacement asks now use consistent, claims-safe, redaction-safe wording.
- Result: the job asset panel now shows a suggested contractor follow-up block next to non-approved assets, which gives the operator a ready replacement ask while they review files.
- Result: the cross-job docs-review board now shows the same suggested contractor follow-up language so operators can triage review work without opening each job first.
- Verification: `npm run lint` passed after the real-doc-request-templates pass.
- Verification: `npm run build` passed after the real-doc-request-templates pass.
- Verification: `/ops/docs-review` rendered `Suggested contractor follow-up` and `Request a live packet document` on the seeded demo baseline.
- Verification: `/ops/jobs/job-demo-001` rendered `Suggested contractor follow-up` and `Request a live packet document` inside the asset-review workflow.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Pilot Close Prioritization Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pilot-close-prioritization pass.
- [x] Surface target-level pilot confidence and next best move on the main targets board so close readiness is visible without opening each account.
- [x] Add at least one close-focused filter or lane for accounts that are demo-ready, pending human gates, or blocked inside an active pilot.
- [x] Reuse the existing close-summary logic instead of creating a second readiness model.
- [x] Verify the prioritization surfaces, lint, build, targeted route checks, and demo-baseline restore.

### Review

- Result: the targets board now reuses `buildTargetCloseSummary` directly, so each account card shows pilot confidence, close-next guidance, real-doc proof context, and direct access to the close lane.
- Result: `/ops/targets` now includes close-focused filters and counts for `pending human gates` and `pilot-live blocked`, plus a new `Close next` lane that surfaces the strongest near-close accounts first.
- Result: `/ops` now includes a `Pending human gates` top metric and a `Close next` lane so the command center surfaces first-pilot close work instead of only fit or conversion work.
- Verification: `npm run lint` passed after the pilot-close-prioritization pass.
- Verification: `npm run build` passed after the pilot-close-prioritization pass.
- Verification: `/ops/targets?stage=pending_human_gates` rendered `Close next`, `pending human gates`, and `Open close lane`.
- Verification: `/ops` rendered `Pending human gates`, `Close next`, `Open close queue`, and `pilot-live blocked`.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Review-To-Request Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial review-to-request pass.
- [x] Connect document-review guidance to the existing upload-request workflow so operators can move from proof review into contractor follow-up faster.
- [x] Surface direct jump links from both the docs-review board and the job asset panel into the relevant request action.
- [x] Verify the new review-to-request path, lint, build, targeted route checks, and demo-baseline restore.

### Review

- Result: the docs-review board now links directly into each job’s upload-request panel, so operators can act on a review decision without manually hunting for the next step.
- Result: the job asset panel now includes the same jump action inside the suggested contractor follow-up block, which shortens the path from proof review to document chase.
- Verification: `npm run lint` passed after the review-to-request pass.
- Verification: `npm run build` passed after the review-to-request pass.
- Verification: `/ops/docs-review` rendered `Open request panel` on the new review cards.
- Verification: `/ops/jobs/job-demo-001` rendered both `Open request panel` and the `#job-upload-request-panel` anchor path.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## UX Hardening Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial UX hardening pass.
- [x] Audit the main landing page, target close lane, and docs-review workflow for interaction friction instead of only visual polish.
- [x] Implement the highest-value UX fixes that shorten the path to the primary action on those surfaces.
- [x] Verify the updated UX with lint, build, targeted route checks, and a browser pass; restore the demo baseline afterward.

### Review

- Pain point: the landing page explained the product well, but the user had to scan too far before getting a short “is this for me and what do I do next?” answer.
- Result: the homepage now adds a concise `Pilot in one glance` strip, a `Fastest next step` card, a proof shortcut, and a clearer intake form with labeled fields and lower-friction framing in [src/app/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/page.tsx) and [src/components/lead-capture-form.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/components/lead-capture-form.tsx).
- Pain point: the close lane had strong content but weak scanability; the operator had to read too much before finding the one action that mattered right now.
- Result: the close lane now has a top-level `Focus now` action rail, faster jump links, cleaner confidence labeling, and human-readable go-live timing in [src/app/ops/targets/[id]/close/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/targets/%5Bid%5D/close/page.tsx).
- Pain point: docs review showed queue data before showing the next operator move.
- Result: the docs-review board now has a `Focus now` card for the highest-priority file, and both docs review and asset review surface direct follow-up/request actions in [src/app/ops/docs-review/page.tsx](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/src/app/ops/docs-review/page.tsx).
- Verification: `npm run lint` passed after the UX hardening pass.
- Verification: `npm run build` passed after the UX hardening pass.
- Verification: browser and route checks confirmed `/` renders `Pilot in one glance`, `Fastest next step`, `Jump to intake`, and `Open sample status view`.
- Verification: browser and route checks confirmed `/ops/targets/target-demo-001/close` renders `Focus now`, `Work linked jobs`, `Open playbook`, and `Open artifacts`.
- Verification: browser and route checks confirmed `/ops/docs-review` renders `Focus now`, `Open job review`, and `Open request panel`.
- Verification: `npm run runtime:seed-demo` was run afterward so the workspace returned to the clean demo baseline.

## Gmail Integration Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial Gmail integration pass.
- [x] Add a local Gmail OAuth/token runtime layer that stores connection state without storing the account password.
- [x] Add OAuth start/callback, status, disconnect, inbox-triage, and live-send API routes.
- [x] Wire Gmail connection and inbox status into outbound settings, human-gates, and operator-facing outbound actions.
- [x] Allow email outbound rows to send directly through Gmail and record send-state updates safely.
- [x] Document the one-time Google Cloud credential setup and verify the full integration path with lint, build, targeted route checks, and runtime-safe local tests.

### Review

- Result: added a local Gmail integration layer in `src/lib/gmail.ts` with runtime token storage under `runtime/rebate-store/gmail-oauth.json`, OAuth start/callback handling, access-token refresh, inbox listing, message triage, and direct Gmail send support.
- Result: added live API routes for Gmail status, OAuth start/callback, disconnect, inbox message actions, and outbound send in `src/app/api/gmail/**` and `src/app/api/outbound/send/route.ts`.
- Result: added operator surfaces for Gmail connection and inbox triage in `src/app/ops/outbound/settings/page.tsx`, `src/app/ops/outbound/inbox/page.tsx`, and `src/components/gmail-connection-panel.tsx`.
- Result: outbound email rows can now send through Gmail from the queue and from target-level outreach surfaces via `Send with Gmail` when the inbox is connected.
- Result: updated the human-gates and pilot-close logic so live email readiness now reflects the Gmail connection instead of only a branded domain assumption.
- Result: `npm run runtime:seed-demo` now preserves existing outbound settings and Gmail runtime state instead of wiping them back to demo values.
- Result: documented the one-time setup in `docs/gmail-integration.md` and linked it from `README.md`.
- Verification: `npm run lint` passed after the Gmail integration pass.
- Verification: `npm run build` passed after the Gmail integration pass.
- Verification: `curl -s http://localhost:3031/api/gmail/status` returned the disconnected-but-ready shape cleanly with no OAuth credentials configured yet.
- Verification: route checks confirmed `/ops/outbound/settings`, `/ops/outbound/inbox`, `/ops/outbound`, and `/ops/human-gates` render the new Gmail connection and readiness surfaces.
- Verification: `POST /api/outbound/send` now fails safely with a clear error when Gmail is not connected instead of mutating queue state incorrectly.
- Verification: `npm run runtime:seed-demo` preserved the real `rebateops@gmail.com` outbound settings after the demo reset.
- Verification: `REBATEOPS_BASE_URL=http://localhost:3031 npm run smoke:app` passed and restored the local runtime afterward.

## Packet Example Sourcing Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial packet-sourcing pass.
- [x] Turn the earlier rebate-packet acquisition guidance into a concrete first lead list for Illinois contractor outreach.
- [x] Add claims-safe request copy for asking prospects for redacted approved/rejected packet examples in exchange for packet triage.
- [x] Surface the sourcing plan in repo docs and, where helpful, in existing operator messaging assets.
- [x] Verify the new sourcing assets for consistency with the current Gmail-enabled outbound flow.

### Review

- Result: added a concrete first-batch sourcing doc in `docs/packet-example-sourcing.md` with public lead pools, first-contact targets, exact asks, and the free-triage exchange framing.
- Result: added two prospect-facing packet-example request templates to `src/lib/templates-data.ts`, which makes the ask visible in the existing internal template library.
- Result: updated `docs/message-templates.md` and `docs/pilot-gtm.md` so packet-example sourcing is part of the main GTM lane instead of living as an orphan note.
- Verification: `npm run lint` passed after the packet-sourcing pass.
- Verification: `npm run build` passed after the packet-sourcing pass.
- Verification: code/content checks confirmed the new prospect packet-example templates exist in `src/lib/templates-data.ts` and the sourcing offer now appears in `docs/pilot-gtm.md`.
- Verification: Gmail remained connected and the runtime outbound settings still point at `rebateops@gmail.com` after the pass.

## Pitch Refinement Workflow

- [x] Review `tasks/lessons.md` before starting this non-trivial pitch-refinement pass.
- [x] Tighten the core RebateOps pitch so it is more concrete, less generic, and easier to say in one breath.
- [x] Add a sharper founder-ready talk track for demo, discovery, objection handling, and the packet-example ask.
- [x] Turn the remaining user-owned asks into one clean checklist so we only ask for what directly unlocks progress.
- [x] Surface the refined pitch in the core docs and operator assets, then verify consistency with the current app and Gmail-enabled outbound path.

### Review

- Result: tightened the core positioning and pilot structure in `docs/offer-and-pricing.md` with a one-line pitch, 30-second explanation, best-fit cases, weak-fit cases, and clearer free-versus-paid pilot framing.
- Result: upgraded `docs/sales-playbook.md` with concrete talk tracks, a sharper packet-example ask, and safer objection handling that is easier to use in real conversations.
- Result: added `docs/founder-inputs.md` so the remaining requests to you are now one concise checklist instead of scattered across multiple surfaces.
- Result: updated `docs/human-gates-package.md` to reflect the new Gmail-connected state and narrowed the real remaining outbound ask to branded sending identity rather than generic inbox setup.
- Result: updated `src/lib/pilot-close-playbook.ts` so close-lane language and human-gate requests match the current Gmail-ready reality and stronger packet-triage positioning.
- Verification: `npm run lint` passed after the pitch-refinement pass.
- Verification: `npm run build` passed after the pitch-refinement pass.
- Verification: content checks confirmed the new pitch assets, founder checklist, and branded-sending language exist in the updated docs and close playbook.

## Branded Inbox Cutover

- [x] Review `tasks/lessons.md` before starting this non-trivial branded-inbox cutover pass.
- [x] Update docs, operator copy, and human-gate references to reflect `hello@rebateops.co` as the future primary inbox.
- [x] Preserve `rebateops@gmail.com` as the explicit fallback/admin inbox in product messaging during the transition window.
- [x] Add a cutover checklist doc so the remaining Google Workspace, OAuth reconnect, and forwarding steps are executable in one pass later.
- [x] Verify lint, build, and targeted content checks after the cutover-prep pass.

### Review

- Result: updated Gmail/cutover docs in `docs/gmail-integration.md`, `docs/human-gates-package.md`, `docs/packet-example-sourcing.md`, and `docs/founder-inputs.md` so the repo now consistently treats `hello@rebateops.co` as the future primary inbox and `rebateops@gmail.com` as the temporary fallback/admin inbox.
- Result: added the executable cutover runbook in `docs/email-cutover-checklist.md` covering Workspace readiness, OAuth reconnect, outbound settings changes, overlap forwarding, and final verification.
- Result: updated operator-facing copy in `src/components/gmail-connection-panel.tsx` and `src/app/ops/human-gates/page.tsx` so the app reflects the temporary-to-branded inbox transition accurately.
- Result: updated the sending-domain placeholder in `src/components/outbound-settings-panel.tsx` to the new `.co` brand path.
- Verification: `npm run lint` passed after the branded-inbox cutover-prep pass.
- Verification: `npm run build` passed after the branded-inbox cutover-prep pass.
- Verification: targeted content checks confirmed the new `.co` inbox references and cutover checklist are present across the Gmail integration, human-gates, sourcing, and founder-input docs.

## Post-Cutover Draft Verification

- [x] Review `tasks/lessons.md` before starting this non-trivial draft-path verification pass.
- [x] Validate that the branded Gmail connection is active for `hello@rebateops.co`.
- [x] Create a safe test draft through the RebateOps Gmail draft route without sending live email.
- [x] Confirm the saved Gmail draft carries the branded sender settings and expected recipient/subject.
- [x] Record the verification results and any follow-up fix if the branded draft path is not behaving correctly.

### Review

- Result: verified the cutover state through the live APIs, including `connectedEmail=hello@rebateops.co`, `liveEmailSendReady=true`, and branded outbound settings pointing at `hello@rebateops.co` / `rebateops.co`.
- Result: created a safe Gmail draft via `POST /api/outbound/draft` for the existing Mid-City outreach row without sending any live email.
- Result: inspected the saved Gmail draft directly through the Gmail API and confirmed the branded headers and payload: `To: midcity@midcityhvac.com`, `Subject: Free rebate packet triage for Mid-City Heating & HVAC`, `From: RebateOps <hello@rebateops.co>`, and `Reply-To: hello@rebateops.co`.
- Result: tightened the outbound settings copy in `src/app/ops/outbound/settings/page.tsx` so operators know the preview only shows unread inbox threads and will not show saved drafts.
- Verification: `npm run lint` passed after the draft-path verification pass.
- Verification: `npm run build` passed after the draft-path verification pass.

## Public Website Deployment

- [x] Review `tasks/lessons.md` before starting this non-trivial public website deployment pass.
- [x] Create a lightweight public marketing site in-repo that is safe to deploy independently from the internal ops app.
- [x] Add repeatable Cloudflare Pages deployment instructions/scripts for the marketing site.
- [x] Verify the static site locally and document the remaining one-time Cloudflare auth/domain steps if I cannot complete them directly.
- [x] Record the deployment readiness result and any blocker in this review section.

### Review

- Result: added a dedicated public marketing site in `marketing-site/` with a safe one-page business website for RebateOps that does not expose the internal ops app.
- Result: added `marketing-site/index.html`, `marketing-site/styles.css`, and `marketing-site/_headers` with public-facing offer, fit, boundaries, and contact content centered on `hello@rebateops.co`.
- Result: added repeatable deployment guidance in `docs/website-deploy.md` plus `site:preview` and `site:deploy` scripts in `package.json`.
- Verification: local preview via `npm run site:preview` served the marketing site successfully on `http://localhost:4173`.
- Verification: `npm run lint` passed after the website-deployment pass.
- Verification: `npm run build` passed after the website-deployment pass.
- Result: authenticated Wrangler with the Cloudflare account tied to `hello@rebateops.co`, created the `rebateops-site` Pages project, and deployed the static marketing site successfully.
- Result: the live temporary website URL is `https://b1dfbb78.rebateops-site.pages.dev`.
- Follow-up: attach `rebateops.co` to the Pages project in Cloudflare so the branded domain becomes the primary website URL.

## First-Wave Draft Refresh

- [x] Review `tasks/lessons.md` before starting this non-trivial first-wave draft refresh pass.
- [x] Fix the remaining stale outreach generation path that still uses `Founder desk`.
- [x] Add a narrow refresh flow for existing target outreach rows so staged drafts can be regenerated without creating duplicate send history.
- [x] Refresh the recommended first-wave target rows and save fresh Gmail drafts from `hello@rebateops.co` without sending anything live.
- [x] Verify the refreshed runtime rows, Gmail draft creation attempt, lint, and production build after the pass.

### Review

- Result: updated `src/app/api/targets/bulk-outreach/route.ts` so new target outreach rows now use `Cameron Sprenger` instead of the stale `Founder desk` actor.
- Result: extended the target communication update path in `src/lib/target-store.ts` and `src/app/api/targets/[id]/route.ts` so existing outreach rows can be refreshed in place with new subject/body/actor/contact metadata rather than appending duplicate outbound history.
- Result: added `src/app/api/targets/[id]/refresh-outreach/route.ts` as the narrow server-side refresh flow for the staged first-wave contractor targets.
- Result: added `scripts/runtime/refresh-first-wave-drafts.mjs` plus the `runtime:refresh-first-wave-drafts` package script so the staged first-wave can be refreshed repeatably from the local app API.
- Result: refreshed the 7 recommended first-wave target rows in runtime, and each now carries the new founder-led subject/body and `sendState=ready`:
  - Eco Temp HVAC
  - A-All Temp Heating & Cooling
  - Mid-City Heating & HVAC
  - Knights HVAC
  - Eco Air Pros Heating & Cooling
  - CHR Mechanical
  - Althoff Home Services
- Verification: `npm run runtime:refresh-first-wave-drafts -- --refresh-only` succeeded against the local app API and confirmed all 7 rows were refreshed with the new “Quick question about rebate paperwork…” subject line.
- Verification: after reconnecting Gmail, `npm run runtime:refresh-first-wave-drafts` succeeded and saved fresh Gmail drafts for all 7 recommended first-wave targets from `hello@rebateops.co` with no send action taken.
- Verification: direct runtime checks confirmed each refreshed first-wave communication now shows `actor=Cameron Sprenger`, the new subject, and `sendState=ready`.
- Verification: `npm run lint` passed after the refresh-flow pass.
- Verification: `npm run build` passed after the refresh-flow pass.
- Resolution: the Gmail draft-save blocker was cleared by reconnecting `hello@rebateops.co` from `/ops/outbound/settings`, which replaced the revoked Google refresh token.

## Proof PDF Repair

- [x] Review `tasks/lessons.md` before starting this non-trivial proof-PDF repair pass.
- [x] Inspect the current `RebateOps-Proof-Overview.pdf` artifact and verify whether the file itself is blank or malformed.
- [x] Replace the fragile proof PDF artifact with a dedicated generated PDF source in-repo.
- [x] Rebuild the proof PDF, render it visually, and verify the result before redeploying.
- [x] Redeploy the marketing site so `rebateops.co` serves the repaired proof PDF.

### Review

- Result: confirmed the original `marketing-site/assets/RebateOps-Proof-Overview.pdf` was a malformed browser-print artifact of the local `/proof` page rather than a proper branded PDF. Text extraction showed `127.0.0.1` browser-print headers and nearly empty middle pages.
- Result: added a dedicated proof PDF generator at `branding/proof-pdf/build-proof-pdf.py` and a matching `branding:proof-pdf` package script so the proof asset is now generated in-repo instead of being carried as a fragile manual export.
- Result: replaced the broken proof PDF with a new 3-page ReportLab document covering proof scope, sample views, and safe claims boundaries.
- Verification: local file metadata now shows a fresh ReportLab-generated PDF at `marketing-site/assets/RebateOps-Proof-Overview.pdf` with `Title=RebateOps Proof Overview` and `Author=RebateOps`.
- Verification: `pdfplumber` extracted structured text from all 3 pages of the rebuilt PDF instead of the prior blank browser-print output.
- Verification: Poppler rendered the rebuilt PDF into populated PNG pages under `tmp/pdfs/proof-check-fixed/`, confirming the file is visually non-blank.
- Verification: `npm run site:deploy` published the repaired asset to Cloudflare Pages at `https://47b04296.rebateops-site.pages.dev`.
- Verification: live checks against `https://rebateops.co/assets/RebateOps-Proof-Overview.pdf` returned the new 7,928-byte PDF, and `pypdf` extracted the rebuilt Page 1 proof text from the downloaded live file.

## Public Surface Cleanup

- [x] Review `tasks/lessons.md` before starting this non-trivial public-surface cleanup pass.
- [ ] Tighten the proof PDF layout so the content reads cleanly in a normal browser PDF viewer.
- [ ] Reduce the public marketing path to the pages a prospect should actually see first.
- [ ] Push founder-only or on-demand collateral out of the primary public journey.
- [ ] Redeploy the site and verify the updated public navigation and proof PDF.

## Agent-Assisted Confidence Pass

- [x] Review `tasks/lessons.md` before starting this non-trivial agent-assisted confidence pass.
- [ ] Define a bounded subagent batch for pre-launch confidence work instead of broad continuous execution.
- [ ] Use subagents to audit the website, collateral surface, and customer-facing trust issues.
- [ ] Use subagents to audit product readiness for real packet intake and identify the highest-risk “first live packet” gaps.
- [ ] Turn the subagent findings into a concrete refinement sequence that raises confidence before any live outreach send.
