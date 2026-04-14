export type TargetAccount = {
  name: string;
  city: string;
  segment: "residential" | "mixed" | "electrification";
  heatPumpSignal: string;
  whyFit: string;
  source: string;
};

export const targetAccounts: TargetAccount[] = [
  {
    name: "Northwind Chicago",
    city: "Chicago",
    segment: "electrification",
    heatPumpSignal: "Dedicated heat pump service page and electrification-forward positioning.",
    whyFit:
      "Likely to see enough heat-pump volume and enough office complexity for rebate/admin pain to be real.",
    source: "https://www.northwindchicago.com/heat-pumps",
  },
  {
    name: "Eco Temp HVAC",
    city: "Chicago",
    segment: "electrification",
    heatPumpSignal: "Public heat pump page with explicit mention of rebates and Chicago-area installs.",
    whyFit:
      "Strong candidate for a pilot because the company already markets the exact category where paperwork friction compounds.",
    source: "https://ecotemphvac.com/heat-pumps/",
  },
  {
    name: "American Vintage Home",
    city: "Chicago / Evanston / Oak Park",
    segment: "mixed",
    heatPumpSignal: "Heat pump service page covering multiple north and west suburban markets.",
    whyFit:
      "Multi-market footprint and broad service mix suggest meaningful office workflow volume without obvious enterprise tooling.",
    source: "https://ai.americanvintagehome.com/services/HVAC/Heat-Pump",
  },
  {
    name: "Hurst HVAC",
    city: "North suburban Illinois",
    segment: "mixed",
    heatPumpSignal: "Public heat pump installation page targeting northern Illinois homeowners.",
    whyFit:
      "Direct fit for the Illinois-first wedge and likely close to Nicor/ComEd workflow pain.",
    source: "https://www.hursthvac.com/hvac/heat-pump-installation",
  },
  {
    name: "A-All Temp Heating & Cooling",
    city: "Naperville",
    segment: "mixed",
    heatPumpSignal: "Naperville-area heat pump installation page.",
    whyFit:
      "Local utility and municipal rebate overlap may create more paperwork and stronger operational pain for office staff.",
    source: "https://aalltemp.com/heating/heat-pump-installation/",
  },
  {
    name: "Nortek Environmental",
    city: "Naperville",
    segment: "mixed",
    heatPumpSignal: "Heat pump conversion and service pages in a western-suburbs market.",
    whyFit:
      "Potentially strong fit for a concierge pilot because conversion projects create richer packet and document needs.",
    source: "https://www.nortekenvironmental.com/heat-pump-conversion",
  },
  {
    name: "Dutchman Heating & Cooling",
    city: "Naperville",
    segment: "residential",
    heatPumpSignal: "Long-running contractor with a dedicated heat pump installation page.",
    whyFit:
      "Established shop with likely office/admin process maturity but still plausible paperwork drag.",
    source: "https://www.dutchmanheating.com/webapp/p/720/heat-pump-installation",
  },
  {
    name: "Heatmasters",
    city: "Chicago",
    segment: "mixed",
    heatPumpSignal: "Chicago heat pump installation and service page.",
    whyFit:
      "Potential fit if the business handles meaningful retrofit volume where rebates and documentation can slow office throughput.",
    source: "https://www.heatmasters.com/heating/heat-pumps/",
  },
  {
    name: "Mid-City Heating & HVAC",
    city: "Chicago",
    segment: "mixed",
    heatPumpSignal: "Publicly markets heat pump sales, installation, replacement, and service in Chicago.",
    whyFit:
      "A strong research target for testing how traditional HVAC shops talk about heat pumps and incentives.",
    source: "https://midcityhvac.com/services-installations/heat-pump/",
  },
  {
    name: "Harmonic Heating & Air Conditioning",
    city: "Naperville",
    segment: "residential",
    heatPumpSignal: "Dedicated heat pump installation and replacement page in Naperville.",
    whyFit:
      "Useful western-suburbs target in a market where utility and city rebate materials may create extra packet complexity.",
    source: "https://www.harmonichvac.com/installation/heat-pump",
  },
] as const;
