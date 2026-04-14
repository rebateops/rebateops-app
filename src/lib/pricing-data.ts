export const pricingPackages = [
  {
    name: "Concierge pilot",
    price: "$1,500 setup + $750/mo",
    fit: "Best for the first local pilot with light-to-moderate packet volume.",
    includes: [
      "Workflow setup",
      "Job intake structure",
      "Missing-item chasing",
      "Packet readiness tracking",
      "Correction-response drafting",
    ],
  },
  {
    name: "Ops partner",
    price: "$2,500 setup + $1,500/mo",
    fit: "For busier offices with enough heat pump volume to justify a tighter operational loop.",
    includes: [
      "Everything in concierge pilot",
      "Higher-touch packet support",
      "Status review cadence",
      "Custom exception handling",
      "Priority iteration feedback",
    ],
  },
] as const;

export const roiScenarios = [
  {
    title: "Office time recovered",
    assumption: "8-12 admin hours saved per month",
    value: "$240-$480/mo",
    detail:
      "At roughly $30-$40/hr fully loaded office labor, even modest time recovery creates meaningful value before counting avoided rebate losses.",
  },
  {
    title: "Stalled packet recovery",
    assumption: "1-2 jobs rescued per month",
    value: "$500-$2,000+",
    detail:
      "If one or two jobs per month avoid failure or long delay because missing items are surfaced faster, the pilot can justify itself quickly.",
  },
  {
    title: "Manager visibility",
    assumption: "Fewer forgotten jobs",
    value: "Operational leverage",
    detail:
      "Better visibility into blocked packets reduces silent loss, rework, and owner interruption even when the exact dollar recovery is not immediate.",
  },
] as const;

export const pricingPrinciples = [
  "Price against admin pain and trapped rebate dollars, not generic SaaS comps.",
  "Use setup fees because the early product is operationally hands-on.",
  "Keep the first plans simple enough to explain in one breath.",
  "Do not underprice the concierge work just because the software is young.",
] as const;
