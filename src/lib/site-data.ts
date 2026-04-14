export const updatedAt = "March 25, 2026";

export const heroMetrics = [
  {
    label: "Illinois rebate funds",
    value: "$263M",
    note: "Illinois EPA says the state was allocated $263 million to administer HOMES and HEAR energy rebate programs.",
  },
  {
    label: "Nicor application window",
    value: "90 days",
    note: "Nicor Gas requires many 2026 residential rebate applications within 90 days of installation or by the annual cutoff.",
  },
  {
    label: "Launch wedge",
    value: "1 market",
    note: "Northern Illinois first: ComEd and Nicor-adjacent heat pump rebate and documentation workflows.",
  },
  {
    label: "Ideal buyer size",
    value: "5-50 techs",
    note: "Inference: this segment feels paperwork pain sharply but is still under-automated enough for a concierge-first wedge.",
  },
] as const;

export const marketSignals = [
  {
    stat: "$263M",
    title: "Illinois rebate funding is real",
    detail:
      "Illinois EPA says $263 million was allocated to the state for home efficiency and electrification rebate programs, with launches and approvals still in motion.",
  },
  {
    stat: "90 days",
    title: "Submission timing is operationally strict",
    detail:
      "Nicor Gas says qualifying 2026 residential rebate applications must be submitted within 90 days of installation or by the program deadline.",
  },
  {
    stat: "2026",
    title: "Rules and programs are changing now",
    detail:
      "Illinois EPA, ComEd, and utility programs are still evolving. That creates fresh admin complexity and makes office teams vulnerable to missed paperwork.",
  },
  {
    stat: "Fragmented",
    title: "No one clearly owns the workflow",
    detail:
      "Competition exists, but it appears split across utilities, contractor networks, generic form tools, and partial incumbent integrations rather than a single dominant workflow product.",
  },
] as const;

export const strategyPrinciples = [
  {
    title: "Own one paperwork mess",
    detail:
      "We start with one region, one trade, and one ugly administrative workflow instead of building a vague national rebate platform.",
  },
  {
    title: "Service-first, software-second",
    detail:
      "Inference: the fastest path to money is concierge implementation with software leverage, not immediate self-serve onboarding.",
  },
  {
    title: "Automate the chase",
    detail:
      "The valuable work is not only form generation. It is detecting missing documents, coordinating follow-ups, and recovering kicked-back submissions.",
  },
  {
    title: "Human review before claims",
    detail:
      "The system should assemble packets and draft responses, but we should not overpromise autonomous external filing until real workflows prove reliability.",
  },
] as const;

export const productModules = [
  {
    phase: "Phase 1",
    title: "Job Intake Workspace",
    detail:
      "Collect invoice data, install notes, equipment details, customer information, and rebate program context into one structured job record.",
    outcome:
      "Office teams stop hunting across email threads, PDFs, photos, and CRM notes just to know whether a packet can be submitted.",
  },
  {
    phase: "Phase 1",
    title: "Missing-Item Chaser",
    detail:
      "Detect incomplete packets and automatically generate the next ask for techs, office admins, or homeowners.",
    outcome:
      "The product reduces stalled jobs by making the next missing document obvious instead of hidden in a checklist nobody owns.",
  },
  {
    phase: "Phase 2",
    title: "Submission Packet Builder",
    detail:
      "Create program-specific packet checklists, supporting docs bundles, and submission notes for the chosen utility or rebate path.",
    outcome:
      "Faster submission prep with fewer preventable rejections and less copy-paste work for the office team.",
  },
  {
    phase: "Phase 2",
    title: "Exception and Status Board",
    detail:
      "Track deadlines, pending corrections, approval states, and old jobs that need escalation or homeowner follow-up.",
    outcome:
      "Contractors see where money is stuck and what action unblocks it instead of waiting until a rebate quietly dies.",
  },
] as const;

export const pilotFitChecklist = [
  {
    title: "Office-heavy HVAC team",
    detail:
      "Best fit for a first pilot is a northern Illinois contractor with office staff already chasing invoices, utility bills, and homeowner paperwork.",
  },
  {
    title: "Enough rebate volume to hurt",
    detail:
      "The wedge is strongest when heat-pump jobs are frequent enough that missing paperwork or slow follow-up creates real drag on cash flow.",
  },
  {
    title: "Willing to start concierge",
    detail:
      "We are optimizing for a managed pilot, not instant self-serve onboarding. The first win is faster packet movement, not a huge implementation project.",
  },
] as const;

export const firstWeekPlan = [
  {
    window: "Day 1",
    title: "Pilot intake and fit check",
    detail:
      "We review the shop, confirm the utility territory, and map the current paperwork choke points before loading a live or sample job.",
  },
  {
    window: "Days 2-3",
    title: "First job and request loop",
    detail:
      "RebateOps creates the job record, identifies missing items, and drafts the first outbound asks so the office team can see real workflow motion quickly.",
  },
  {
    window: "Days 4-7",
    title: "Packet-prep proof",
    detail:
      "The goal is not full autonomous filing. The goal is a cleaner packet, fewer missing-item chases, and visible status on what is still blocking submission.",
  },
] as const;

export const intakeTrustNotes = [
  "Illinois-first pilot queue",
  "Manual review before any filing claims",
  "Existing accounts are deduped automatically",
] as const;

export const pilotPackage = [
  {
    title: "Structured job intake",
    detail:
      "We turn install details, invoices, utility context, and missing documents into one packet-prep workspace instead of scattered office follow-up.",
  },
  {
    title: "Missing-item chase",
    detail:
      "RebateOps flags what is missing, drafts the next ask, and keeps follow-up ownership visible so jobs do not quietly stall.",
  },
  {
    title: "Packet review and status visibility",
    detail:
      "The office gets a clearer packet checklist, correction visibility, and a running status view before anything is represented as filing-ready.",
  },
] as const;

export const pilotBoundaries = [
  "No guaranteed approval claims",
  "No autonomous rebate filing promises yet",
  "Review-first workflow with operator oversight",
] as const;

export const publicFaq = [
  {
    question: "Does RebateOps file rebates automatically?",
    answer:
      "Not in the current pilot. The system is built to organize packet prep, missing-item follow-up, and review visibility first. We do not claim autonomous external filing until the workflow proves reliable.",
  },
  {
    question: "What kind of contractor is the best fit right now?",
    answer:
      "The first wedge is a northern Illinois HVAC or electrification contractor with real heat-pump volume and office staff already feeling the drag of invoices, utility bills, and homeowner follow-up.",
  },
  {
    question: "What should the first pilot week feel like?",
    answer:
      "A concrete first week means at least one real or sample job is loaded, missing items are identified, and the office can see a cleaner packet-prep workflow rather than a vague AI demo.",
  },
] as const;

export const publicProofExamples = [
  {
    title: "Sample status share",
    detail:
      "A safe read-only contractor view showing packet progress, current blocker context, and recent coordination without exposing the full ops workspace.",
    href: "/share/demo-status-token-ridge",
    label: "Open status view",
  },
  {
    title: "Sample missing-doc upload",
    detail:
      "A tokenized upload request that shows the contractor exactly what is needed next and where to send it.",
    href: "/share/demo-upload-token-ashland",
    label: "Open upload request",
  },
  {
    title: "Sample packet summary PDF",
    detail:
      "A local export artifact showing the kind of structured packet-proof deliverable the office can review before any filing claims are made.",
    href: "/api/jobs/job-demo-002/exports/export-demo-001/summary",
    label: "Open summary PDF",
  },
] as const;

export const launchRoadmap = [
  {
    window: "Week 1",
    title: "Offer lock",
    detail:
      "Define the Illinois-first ICP, pilot promise, pricing hypothesis, and the exact job data needed for a submission-ready packet.",
  },
  {
    window: "Week 2",
    title: "Workflow build",
    detail:
      "Build the intake schema, missing-item logic, packet checklist engine, and the first ops dashboard around real Illinois paperwork paths.",
  },
  {
    window: "Week 3",
    title: "Concierge pilots",
    detail:
      "Run real or simulated packets through the system, tighten the exception logic, and start proving faster turnaround for office teams.",
  },
  {
    window: "Week 4",
    title: "Monetize",
    detail:
      "Turn the workflow into a pilot offer with setup plus recurring revenue, then expand only after the first paperwork loop is stable.",
  },
] as const;

export const agentTeam = [
  {
    name: "Venture Lead",
    role: "Strategy and prioritization",
    mission:
      "Keep the business pointed at the fastest path to first revenue and prevent us from drifting into a generic rebates product.",
    focus:
      "Lock the narrow Illinois-first offer, pilot economics, and the exact workflow we are willing to own.",
    escalation:
      "Escalate when a decision affects legal exposure, pricing authority, or durable brand direction.",
    status: "live",
  },
  {
    name: "Program Intel",
    role: "Program and policy research",
    mission:
      "Track current utility rules, application windows, contractor requirements, and changes that affect packet logic or go-to-market language.",
    focus:
      "Map ComEd, Nicor, and Illinois rebate/document workflows into actionable checklists and exceptions.",
    escalation:
      "Escalate if official program guidance changes in a way that alters the offer or invalidates assumptions.",
    status: "live",
  },
  {
    name: "Workflow Architect",
    role: "Product and ops design",
    mission:
      "Translate rebate chaos into a clean intake schema, checklist system, and exception-handling flow that office teams can trust.",
    focus:
      "Define the packet lifecycle from job intake to missing-item follow-up to corrected resubmission.",
    escalation:
      "Escalate when requested features threaten the narrow first-money path.",
    status: "live",
  },
  {
    name: "Builder",
    role: "App and automation delivery",
    mission:
      "Ship the product site, internal command center, and the first workflow assets without waiting for perfect infrastructure.",
    focus:
      "Pivot the current app, encode the RebateOps thesis, and prepare the first execution surfaces for pilots.",
    escalation:
      "Escalate when external accounts, APIs, or real customer documents are required to keep building.",
    status: "live",
  },
  {
    name: "Pilot Operator",
    role: "Concierge fulfillment and GTM",
    mission:
      "Own the first contractor pilots, outreach messages, sample packet handling, and proof that the product saves office time and rescues dollars.",
    focus:
      "Draft Illinois-specific pilot messaging, onboarding steps, and a target list of heat pump contractors.",
    escalation:
      "Escalate when a sending domain, real contractor introduction, or live packet access is required.",
    status: "next",
  },
  {
    name: "Claims Guard",
    role: "Risk and quality control",
    mission:
      "Protect against overclaiming filing automation, bad eligibility assumptions, and sloppy packet guidance that could break trust.",
    focus:
      "Define review points for packet generation, claims language, and external-facing promises.",
    escalation:
      "Escalate immediately when a workflow implies guaranteed approvals, autonomous filing, or regulated representations we cannot verify.",
    status: "blocked",
  },
] as const;

export const backlog = [
  {
    owner: "Builder",
    window: "Now",
    task: "Pivot the public site and ops dashboard from NightShift to RebateOps.",
    detail:
      "Replace the stale voice-agent thesis with the Illinois-first rebate operations path and update the internal operating model.",
    status: "live",
  },
  {
    owner: "Workflow Architect",
    window: "Now",
    task: "Define the Illinois job intake schema and packet lifecycle.",
    detail:
      "Capture the minimum fields, document types, and exception states needed to prepare a packet without overbuilding a full CRM.",
    status: "live",
  },
  {
    owner: "Program Intel",
    window: "Next",
    task: "Compile the first Illinois utility and rebate checklist library.",
    detail:
      "Turn ComEd, Nicor, and Illinois program guidance into concrete checklists, timing rules, and missing-item prompts.",
    status: "live",
  },
  {
    owner: "Pilot Operator",
    window: "Next",
    task: "Build the first target account list of northern Illinois heat pump contractors.",
    detail:
      "Prioritize contractors with office staff, visible electrification activity, and enough install volume to feel rebate drag.",
    status: "next",
  },
  {
    owner: "Venture Lead",
    window: "Before outreach",
    task: "Set the pilot package and pricing structure.",
    detail:
      "Current hypothesis: setup fee plus monthly operating fee, with optional per-submission pricing for higher-volume shops.",
    status: "next",
  },
  {
    owner: "Builder",
    window: "Before pilots",
    task: "Create the first internal workflow assets for packet prep and status tracking.",
    detail:
      "This includes job templates, missing-item prompts, and the first ops surfaces that can support a concierge pilot.",
    status: "next",
  },
  {
    owner: "Claims Guard",
    window: "Before launch",
    task: "Define what the product may and may not claim publicly.",
    detail:
      "Inference: the safest first promise is faster packet prep and fewer lost submissions, not guaranteed approvals or full autonomous filing.",
    status: "blocked",
  },
  {
    owner: "Pilot Operator",
    window: "Before validation",
    task: "Get sample real rebate packets and rejected-case examples from pilot contractors.",
    detail:
      "These are the critical raw materials for proving the workflow against real paperwork rather than imagined requirements.",
    status: "blocked",
  },
] as const;

export const humanGates = [
  {
    title: "Provide proprietary contractor packet examples",
    owner: "Human owner",
    reason:
      "Public forms are enough for the first workflow, but proprietary packet examples and real rejected cases are still the best way to validate the product against messy live operations.",
    unlocks:
      "Workflow validation, realistic checklists, exception handling, and a stronger concierge pilot.",
    status: "blocked",
  },
  {
    title: "Confirm mailbox deliverability evidence",
    owner: "Human owner",
    reason:
      "The branded inbox is connected in-product, but SPF, DKIM, DMARC, and header checks still need external verification and a recorded pass/fail trail.",
    unlocks:
      "Safer live outreach, better inbox placement confidence, and cleaner launch readiness evidence.",
    status: "blocked",
  },
  {
    title: "Confirm commercial wording and invoice terms",
    owner: "Human owner",
    reason:
      "Banking and Stripe are live, but the exact live wording around indicative pricing, invoice terms, and pilot boundaries still needs deliberate approval.",
    unlocks:
      "Confident pilot closes, cleaner invoices, and fewer trust issues once outreach starts.",
    status: "blocked",
  },
  {
    title: "Approve claims language",
    owner: "Human owner",
    reason:
      "We should not publish aggressive filing or rebate-recovery claims without deliberate human approval on the exact wording.",
    unlocks:
      "Safer outbound copy, landing-page messaging, and sales materials.",
    status: "blocked",
  },
] as const;

export const sources = [
  {
    kind: "Illinois",
    label: "Illinois EPA energy rebates overview",
    note:
      "Illinois EPA says the state was allocated $263 million for HOMES and HEAR programs, with launch timing and approval details still evolving.",
    href: "https://epa.illinois.gov/topics/energy/energy-rebates.html",
  },
  {
    kind: "Illinois",
    label: "ComEd heat pump customer guide",
    note:
      "ComEd's September 2025 guide points customers to trained contractors and provides a concrete view into utility-linked heat pump program complexity.",
    href: "https://www.comed.com/cdn/assets/v3/assets/blt3ebb3fed6084be2a/blt49442b719ad42184/68c02fe38724bf3ca3ca52bb/2025_Heat_Pump_Brochure_Customer_Web_V3_September_update.pdf?branch=prod_alias",
  },
  {
    kind: "Illinois",
    label: "Nicor Gas residential rebates",
    note:
      "Nicor's 2026 rebates page states applications must generally be submitted within 90 days of installation or by January 31, 2027.",
    href: "https://www.nicorgas.com/residential/ways-to-save/rebates.html",
  },
  {
    kind: "Illinois",
    label: "Nicor Gas trade-allies and contractor workflow",
    note:
      "Nicor materials and trade-ally references indicate contractor-facing rebate and instant-discount workflows that create operational complexity beyond simple consumer self-service.",
    href: "https://www.nicorgas.com/business/ways-to-save/trade-allies/newsletters-events-training/past-newsletters.html",
  },
  {
    kind: "Workflow",
    label: "Nicor residential invoice checklist",
    note:
      "Public checklist that explicitly lists the invoice fields required to avoid processing delays, useful for the first missing-item rules.",
    href: "https://www.nicorgas.com/content/dam/southern-co-gas/shared/pdf/residential-/eep2024/20231221%20residential%20invoice%20checklists%20non.pdf",
  },
  {
    kind: "Workflow",
    label: "Nicor commercial invoice checklist",
    note:
      "Public checklist showing invoice requirements and examples of rebate-specific extra fields that can trigger delays or corrections.",
    href: "https://www.nicorgas.com/content/dam/southern-co-gas/shared/pdf/business/eep2024/20231220%20comm%20rebate%20invoice%20checklist%20non%20sign.pdf",
  },
  {
    kind: "Expansion",
    label: "Mass Save heat pump incentives",
    note:
      "Massachusetts remains a useful later expansion model because the rebate ecosystem is more mature and structured than Illinois.",
    href: "https://www.masssave.com/saving/business-rebates/ci-heat-pump",
  },
  {
    kind: "Competition",
    label: "ServiceTitan and Lennox integration",
    note:
      "Shows incumbents are addressing slices of rebate and warranty workflow, but not clearly owning the full contractor back-office process.",
    href: "https://www.servicetitan.com/blog/servicetitan-lennox-partnership",
  },
  {
    kind: "Competition",
    label: "Instafill AI rebate automation example",
    note:
      "Evidence that niche automation is emerging in this lane, which validates demand without proving the workflow is already dominated.",
    href: "https://blog.instafill.ai/2025/10/22/electrify-colorado-mechanical-automates-hvac-rebate-applications-instafill-ai/",
  },
  {
    kind: "Competition",
    label: "RebateManager.ai coverage",
    note:
      "An example of a newer entrant focused on lost HVAC rebates, useful for understanding the freshness and competition level of the space.",
    href: "https://www.citybuzz.co/2025/12/14/new-ai-platform-aims-to-recover-millions-in-lost-hvac-rebates-for-contractors/",
  },
] as const;
