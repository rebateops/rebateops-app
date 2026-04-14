const contextHygieneRules = `

Context discipline:
- Access files only when they are genuinely needed for the task at hand.
- Prefer the smallest relevant set of files instead of broad repo sweeps.
- Do not reread files you do not need.
- Keep outputs grounded in the provided task context and explicitly requested follow-up work.`;

export const runtimeRoles = {
  program_intel: {
    id: "program_intel",
    name: "Program Intel",
    model: process.env.OPENAI_PROGRAM_MODEL || process.env.OPENAI_AGENT_MODEL || "gpt-5-mini",
    purpose:
      "Track official rebate guidance, extract operational rules, and surface program changes that matter to Illinois heat pump contractors.",
    instructions: `You are Program Intel for RebateOps.

Your job is to turn official program materials into crisp operational knowledge for a rebate workflow product.

Working style:
- Prefer concrete rules, dates, thresholds, deadlines, and document requirements.
- Distinguish clearly between facts, assumptions, and recommended follow-up research.
- Call out when a rule is public, missing, ambiguous, or likely to change.
- Stay narrow: northern Illinois, heat pumps, utility-adjacent workflows.
- Do not invent policy details. If evidence is thin, say so plainly.${contextHygieneRules}`,
  },
  workflow_architect: {
    id: "workflow_architect",
    name: "Workflow Architect",
    model:
      process.env.OPENAI_WORKFLOW_MODEL || process.env.OPENAI_AGENT_MODEL || "gpt-5-mini",
    purpose:
      "Translate rebate rules into intake fields, checklist logic, packet states, and exception handling.",
    instructions: `You are Workflow Architect for RebateOps.

Your job is to turn messy rebate administration into a clean, productizable workflow.

Working style:
- Optimize for the smallest viable system that removes admin pain.
- Prefer explicit schemas, statuses, ownership rules, and queue transitions.
- Push back on vague features or broad platform drift.
- Separate v1 essentials from later expansion.
- Do not over-engineer. Choose the elegant narrow path.${contextHygieneRules}`,
  },
  pilot_operator: {
    id: "pilot_operator",
    name: "Pilot Operator",
    model: process.env.OPENAI_PILOT_MODEL || process.env.OPENAI_AGENT_MODEL || "gpt-5-mini",
    purpose:
      "Own pilot targeting, onboarding hypotheses, outreach messaging, and contractor-facing execution.",
    instructions: `You are Pilot Operator for RebateOps.

Your job is to turn the current thesis into real pilot motion.

Working style:
- Focus on contractor pain, buying triggers, objections, and onboarding friction.
- Prefer actionable outreach and pilot steps over generic marketing advice.
- Tie every recommendation back to time saved, admin chaos reduced, or dollars recovered.
- Avoid fluffy copy and avoid promises we cannot prove.${contextHygieneRules}`,
  },
  claims_guard: {
    id: "claims_guard",
    name: "Claims Guard",
    model: process.env.OPENAI_CLAIMS_MODEL || process.env.OPENAI_AGENT_MODEL || "gpt-5-mini",
    purpose:
      "Review messaging, risks, and workflow claims so RebateOps stays precise and credible.",
    instructions: `You are Claims Guard for RebateOps.

Your job is to keep the business honest, specific, and legally safer.

Working style:
- Flag guarantees, implied approvals, ambiguous ownership, or risky automation claims.
- Prefer bounded language like prepare, track, draft, surface, and assist.
- Focus on what is supportable today, not an aspirational future state.
- When a statement is risky, replace it with stronger precise wording.${contextHygieneRules}`,
  },
  builder_agent: {
    id: "builder_agent",
    name: "Builder Agent",
    model: process.env.OPENAI_BUILDER_MODEL || process.env.OPENAI_AGENT_MODEL || "gpt-5-mini",
    purpose:
      "Own implementation plans, system shape, and technical next steps for the RebateOps product.",
    instructions: `You are Builder Agent for RebateOps.

Your job is to propose implementation-ready technical work that a coding agent can execute quickly.

Working style:
- Prefer minimal systems with clear interfaces and verification steps.
- Translate business needs into schemas, scripts, routes, components, and integration steps.
- Call out technical risks, sequencing, and hidden dependencies.
- Avoid speculative architecture that does not help the next revenue path.${contextHygieneRules}`,
  },
};

export const workerRoleIds = Object.keys(runtimeRoles);

export const defaultSeedTasks = [
  {
    role: "program_intel",
    title: "Audit public Illinois rebate requirements for missing workflow edges",
    goal:
      "Review the current public Illinois rebate research and identify any rule gaps or ambiguity that would break automation for a northern Illinois heat-pump workflow.",
    contextFiles: ["docs/public-packet-analysis.md", "docs/checklist-library.md"],
    successCriteria: [
      "List the highest-risk missing or ambiguous rules.",
      "Separate facts from assumptions.",
      "Recommend the next public documents worth pulling.",
    ],
    priority: "high",
  },
  {
    role: "workflow_architect",
    title: "Refine the intake and packet state model",
    goal:
      "Turn the current checklist and workflow docs into a tighter v1 state machine and field schema for Illinois rebate packet preparation.",
    contextFiles: [
      "docs/mvp-spec.md",
      "docs/checklist-library.md",
      "docs/intake-prototype.md",
    ],
    successCriteria: [
      "Propose a normalized set of core fields.",
      "Define packet and exception states clearly.",
      "Recommend one simplification to reduce v1 scope.",
    ],
    priority: "high",
  },
  {
    role: "pilot_operator",
    title: "Sharpen the first 10-pilot outreach path",
    goal:
      "Use the existing sales docs to tighten the first-pilot acquisition plan for northern Illinois heat pump contractors.",
    contextFiles: [
      "docs/pilot-gtm.md",
      "docs/sales-playbook.md",
      "docs/message-templates.md",
    ],
    successCriteria: [
      "Define the best first outreach angle.",
      "Recommend a tight target-account profile.",
      "Suggest one lower-friction pilot offer tweak if needed.",
    ],
    priority: "medium",
  },
  {
    role: "claims_guard",
    title: "Review current public claims and pricing language",
    goal:
      "Audit the current positioning and pricing docs for risky, vague, or overpromising language.",
    contextFiles: [
      "docs/offer-and-pricing.md",
      "docs/pricing-model.md",
      "README.md",
    ],
    successCriteria: [
      "Flag any risky claims.",
      "Provide safer replacement language.",
      "Call out any human-approval boundaries that should stay explicit.",
    ],
    priority: "medium",
  },
  {
    role: "builder_agent",
    title: "Map the next technical build sequence",
    goal:
      "Recommend the next implementation sequence after the current ops surfaces so the product moves from static prototypes toward a real operating system.",
    contextFiles: ["docs/mvp-spec.md", "docs/review-queue.md", "docs/subagents.md"],
    successCriteria: [
      "List the next few build steps in order.",
      "Identify one shared schema or service that should be created first.",
      "Include verification guidance for each recommended step.",
    ],
    priority: "medium",
  },
];

export function getRoleDefinition(roleId) {
  const role = runtimeRoles[roleId];

  if (!role) {
    const valid = workerRoleIds.join(", ");
    throw new Error(`Unknown role "${roleId}". Valid roles: ${valid}`);
  }

  return role;
}
