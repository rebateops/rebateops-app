import fs from "node:fs/promises";
import path from "node:path";

const targetsPath = path.join(process.cwd(), "runtime", "rebate-store", "targets.json");

const MCA_DIRECTORY_URL = "https://www.mca.org/find-a-contractor/";
const MCA_API_URL = "https://www.mca.org/wp-json/wp/v2/wpbdp_listing?per_page=100&page=";

function decodeHtmlEntities(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll(/&#(\d+);/g, (_, code) => String.fromCharCode(Number.parseInt(code, 10)));
}

function createId(prefix) {
  return `${prefix}-${Math.random().toString(16).slice(2, 10)}`;
}

function inferSegment(categories) {
  if (
    categories.includes("Residential") ||
    categories.includes("Residential-Single Family") ||
    categories.includes("Residential-Multi Family")
  ) {
    return "mixed";
  }

  if (categories.includes("Clean Energy")) {
    return "electrification";
  }

  return "mixed";
}

function inferHeatPumpSignal(categories, website) {
  if (categories.includes("Clean Energy")) {
    return "MCA directory listing includes Clean Energy expertise and HVAC service capability.";
  }

  if (
    categories.includes("Residential") ||
    categories.includes("Residential-Single Family") ||
    categories.includes("Residential-Multi Family")
  ) {
    return "MCA directory listing includes residential HVAC capability and direct service contact.";
  }

  return `MCA directory listing includes HVAC service capability and a direct contact route${website ? ` via ${website}` : ""}.`;
}

function inferWhyFit(categories) {
  if (categories.includes("Clean Energy") && categories.includes("HVAC Service")) {
    return "Likely to overlap with energy-efficiency and electrification workflows where rebate paperwork and office follow-up create real admin drag.";
  }

  if (
    categories.includes("Residential") ||
    categories.includes("Residential-Single Family") ||
    categories.includes("Residential-Multi Family")
  ) {
    return "Residential HVAC capability makes this a plausible fit for packet-triage outreach even if the public heat-pump positioning is less explicit.";
  }

  return "HVAC-service expertise makes this a useful research and outreach lead for office workflow pain in the broader Chicagoland contractor base.";
}

function inferLeadQualification(categories) {
  return {
    utilityTerritory: "Northern Illinois utilities",
    teamSize: categories.includes("Commercial") ? "16-50 techs" : "5-15 techs",
    monthlyHeatPumpJobs: categories.includes("Clean Energy")
      ? "6-15 heat-pump jobs/month"
      : "1-5 heat-pump jobs/month",
    biggestBlocker: categories.includes("Clean Energy")
      ? "rebate paperwork and office follow-up on energy-efficient installs"
      : "packet prep and missing-document follow-up",
  };
}

function buildSourceNote(listing) {
  return `Imported from MCA Chicago contractor directory. Categories: ${listing.categories.join(", ")}.`;
}

async function fetchAllMcaListings() {
  const pageOne = await fetch(`${MCA_API_URL}1`);
  if (!pageOne.ok) {
    throw new Error(`Failed to fetch MCA listings page 1: ${pageOne.status}`);
  }

  const totalPages = Number(pageOne.headers.get("x-wp-totalpages") || "1");
  const allRows = [...(await pageOne.json())];

  for (let page = 2; page <= totalPages; page += 1) {
    const response = await fetch(`${MCA_API_URL}${page}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch MCA listings page ${page}: ${response.status}`);
    }
    allRows.push(...(await response.json()));
  }

  return allRows;
}

async function parseListing(link) {
  const response = await fetch(link);
  if (!response.ok) {
    throw new Error(`Failed to fetch listing page ${link}: ${response.status}`);
  }

  const page = await response.text();
  const emailMatch = page.match(/field-email.*?>([^<]+@[^<]+)<\/a>/s);
  const websiteMatch = page.match(/field-website.*?<a [^>]*href="([^"]+)"/s);
  const phoneMatch = page.match(/field-phone.*?<div class="value">([^<]+)<\/div>/s);
  const addressMatch = page.match(/address-info[\s\S]*?<div>([\s\S]*?)<\/div>/);
  const categoryMatches = [...page.matchAll(/rel="tag">([^<]+)<\/a>/g)].map((match) =>
    decodeHtmlEntities(match[1]),
  );

  const addressText = addressMatch
    ? decodeHtmlEntities(addressMatch[1].replaceAll(/<br\s*\/?>/g, " ").replaceAll(/\s+/g, " ").trim())
    : "";

  return {
    email: emailMatch ? decodeHtmlEntities(emailMatch[1].trim()) : "",
    website: websiteMatch ? websiteMatch[1].trim() : "",
    phone: phoneMatch ? decodeHtmlEntities(phoneMatch[1].trim()) : "",
    address: addressText,
    categories: [...new Set(categoryMatches)],
  };
}

function isRelevantListing(parsed) {
  return parsed.email && parsed.categories.some((category) =>
    [
      "HVAC Service",
      "Clean Energy",
      "Residential",
      "Residential-Single Family",
      "Residential-Multi Family",
    ].includes(category),
  );
}

async function readTargets() {
  return JSON.parse(await fs.readFile(targetsPath, "utf8"));
}

async function writeTargets(data) {
  await fs.writeFile(targetsPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

const existingDraftableNames = new Set([
  "Eco Temp HVAC",
  "A-All Temp Heating & Cooling",
  "Mid-City Heating & HVAC",
  "Knights HVAC",
  "Eco Air Pros Heating & Cooling",
  "CHR Mechanical",
  "Althoff Home Services",
]);

async function main() {
  const database = await readTargets();
  const existingByName = new Map(database.targets.map((target) => [target.name, target]));
  const listings = await fetchAllMcaListings();

  let imported = 0;
  let skippedExisting = 0;
  let filteredOut = 0;

  for (const listing of listings) {
    const name = decodeHtmlEntities(listing.title.rendered.trim());

    if (existingByName.has(name) || existingDraftableNames.has(name)) {
      skippedExisting += 1;
      continue;
    }

    const parsed = await parseListing(listing.link);

    if (!isRelevantListing(parsed)) {
      filteredOut += 1;
      continue;
    }

    const now = new Date().toISOString();
    const target = {
      id: createId("target"),
      name,
      city: parsed.address || "Chicagoland",
      segment: inferSegment(parsed.categories),
      heatPumpSignal: inferHeatPumpSignal(parsed.categories, parsed.website),
      whyFit: inferWhyFit(parsed.categories),
      source: MCA_DIRECTORY_URL,
      stage: "research",
      contacts: [
        {
          id: createId("contact"),
          name,
          role: "Office / directory contact",
          email: parsed.email,
          phone: parsed.phone ? parsed.phone.replaceAll(/[^0-9]/g, "") : undefined,
          preferredChannel: "email",
        },
      ],
      activities: [
        {
          id: createId("activity"),
          at: now,
          kind: "note",
          body: buildSourceNote(parsed),
        },
      ],
      communications: [],
      internalOwner: "Founder desk",
      pilotNotes: "",
      goLiveTargetAt: undefined,
      leadQualification: inferLeadQualification(parsed.categories),
      programProfileId: "nicor_residential_heat_pump",
      defaultUtilityTerritory: "Northern Illinois utilities",
      defaultPacketTarget: "Nicor residential heat pump rebate packet",
      defaultOutboundSenderName: "RebateOps",
      defaultContactRoles: ["Owner / GM", "Office manager", "Dispatcher"],
      outreachSequence: {
        templateIds: ["prospect_packet_examples_request", "prospect_packet_examples_followup"],
        status: "draft",
      },
      onboardingChecklist: [
        { id: "sample_docs", label: "Sample docs received", done: false },
        { id: "workflow_configured", label: "Workflow configured", done: false },
        { id: "team_trained", label: "Team trained", done: false },
        { id: "first_jobs_loaded", label: "First jobs loaded", done: false },
      ],
      exampleJobIds: [],
      roiSummary:
        "Estimated value: validate packet-prep and office follow-up pain on energy and HVAC service workflows.",
      createdAt: now,
      updatedAt: now,
    };

    database.targets.push(target);
    existingByName.set(name, target);
    imported += 1;
  }

  await writeTargets(database);

  const finalTargets = database.targets;
  const contactable = finalTargets.filter(
    (target) => (target.contacts || []).some((contact) => contact.email || contact.phone),
  );

  console.log(
    JSON.stringify(
      {
        imported,
        skippedExisting,
        filteredOut,
        totalTargets: finalTargets.length,
        contactableTargets: contactable.length,
      },
      null,
      2,
    ),
  );
}

await main();
