import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import PptxGenJS from "pptxgenjs";

const require = createRequire(import.meta.url);
const {
  warnIfSlideHasOverlaps,
  warnIfSlideElementsOutOfBounds,
} = require("./pptxgenjs_helpers/layout.js");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..", "..");
const marketingAssetsDir = path.join(rootDir, "marketing-site", "assets");
const founderAssetsDir = path.join(rootDir, "founder-collateral", "assets");

const deckPath = path.join(founderAssetsDir, "RebateOps-Launch-Deck.pptx");
let shapeType;

const palette = {
  ink: "11222C",
  slate: "214555",
  orange: "E36A2F",
  green: "1F7064",
  brass: "B98E4B",
  paper: "FBF3E8",
  cream: "FFF9EF",
  muted: "5B6872",
  white: "FFFFFF",
  line: "D7CCBE",
};

const fonts = {
  display: "Fraunces",
  body: "Space Grotesk",
  mono: "IBM Plex Mono",
};

const logoDark = path.join(marketingAssetsDir, "logo-lockup-dark.svg");
const logoLight = path.join(marketingAssetsDir, "logo-lockup-light.svg");

function addSlideChrome(slide, options = {}) {
  const dark = options.dark ?? false;
  const accent = options.accent ?? palette.orange;

  slide.addShape(shapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 7.5,
    line: { color: dark ? palette.slate : palette.paper, transparency: 100 },
    fill: { color: dark ? palette.ink : palette.paper },
  });

  slide.addShape(shapeType.line, {
    x: 0.7,
    y: 0.62,
    w: 0.6,
    h: 0,
    line: { color: accent, width: 2.5 },
  });

  slide.addText("REBATEOPS", {
    x: 0.7,
    y: 0.36,
    w: 2.2,
    h: 0.25,
    fontFace: fonts.mono,
    fontSize: 10,
    bold: true,
    charSpace: 2.2,
    color: dark ? palette.paper : palette.muted,
    margin: 0,
  });

  slide.addText("Submission-readiness workflow for HVAC rebate paperwork", {
    x: 0.7,
    y: 7.0,
    w: 4.8,
    h: 0.2,
    fontFace: fonts.body,
    fontSize: 10,
    color: dark ? "D8E0E4" : palette.muted,
    margin: 0,
  });
}

function addTitle(slide, eyebrow, title, subtitle, options = {}) {
  const dark = options.dark ?? false;
  const accent = options.accent ?? palette.orange;
  const ink = dark ? palette.white : palette.ink;
  const muted = dark ? "D8E0E4" : palette.muted;

  slide.addText(eyebrow.toUpperCase(), {
    x: 0.9,
    y: 0.95,
    w: 4,
    h: 0.2,
    fontFace: fonts.mono,
    fontSize: 11,
    bold: true,
    charSpace: 2,
    color: accent,
    margin: 0,
  });

  slide.addText(title, {
    x: 0.9,
    y: 1.28,
    w: 7.4,
    h: 1.6,
    fontFace: fonts.display,
    fontSize: 25,
    bold: false,
    color: ink,
    breakLine: false,
    margin: 0,
    fit: "resize",
  });

  slide.addText(subtitle, {
    x: 0.92,
    y: 2.95,
    w: 6.8,
    h: 0.8,
    fontFace: fonts.body,
    fontSize: 12.5,
    color: muted,
    margin: 0,
    breakLine: false,
  });
}

function addMetricCard(slide, x, y, label, value, note, color) {
  slide.addShape(shapeType.roundRect, {
    x,
    y,
    w: 2.42,
    h: 1.6,
    rectRadius: 0.16,
    fill: { color: palette.white, transparency: 6 },
    line: { color: palette.line, width: 1 },
    shadow: { type: "outer", color: "B7A48F", blur: 1, angle: 45, distance: 1, opacity: 0.14 },
  });
  slide.addText(label.toUpperCase(), {
    x: x + 0.18,
    y: y + 0.16,
    w: 1.8,
    h: 0.2,
    fontFace: fonts.mono,
    fontSize: 9,
    bold: true,
    charSpace: 1.5,
    color,
    margin: 0,
  });
  slide.addText(value, {
    x: x + 0.18,
    y: y + 0.48,
    w: 1.95,
    h: 0.46,
    fontFace: fonts.display,
    fontSize: 22,
    color: palette.ink,
    margin: 0,
  });
  slide.addText(note, {
    x: x + 0.18,
    y: y + 0.98,
    w: 2.05,
    h: 0.45,
    fontFace: fonts.body,
    fontSize: 9.5,
    color: palette.muted,
    margin: 0,
  });
}

function addBulletCard(slide, x, y, w, h, title, bullets, options = {}) {
  const dark = options.dark ?? false;
  slide.addShape(shapeType.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.16,
    fill: { color: dark ? palette.slate : palette.white, transparency: dark ? 0 : 6 },
    line: { color: dark ? "3A5C6E" : palette.line, width: 1 },
  });
  slide.addText(title, {
    x: x + 0.2,
    y: y + 0.16,
    w: w - 0.4,
    h: 0.28,
    fontFace: fonts.display,
    fontSize: 16,
    color: dark ? palette.white : palette.ink,
    margin: 0,
  });

  slide.addText(
    bullets.map((text) => ({
      text,
      options: { bullet: { indent: 14 } },
    })),
    {
      x: x + 0.2,
      y: y + 0.52,
      w: w - 0.45,
      h: h - 0.7,
      fontFace: fonts.body,
      fontSize: 11,
      color: dark ? "EDF3F6" : palette.muted,
      breakLine: false,
      valign: "top",
      margin: 0,
      paraSpaceAfterPt: 8,
    },
  );
}

function addDeck() {
  const pptx = new PptxGenJS();
  shapeType = pptx.ShapeType;
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "OpenAI Codex";
  pptx.company = "RebateOps";
  pptx.subject = "RebateOps launch brand deck";
  pptx.title = "RebateOps Launch Deck";
  pptx.lang = "en-US";
  pptx.theme = {
    headFontFace: fonts.display,
    bodyFontFace: fonts.body,
    lang: "en-US",
  };

  const s1 = pptx.addSlide();
  addSlideChrome(s1);
  s1.addImage({ path: logoDark, x: 0.92, y: 0.9, w: 4.9, h: 1.1 });
  s1.addText("Make rebate paperwork feel like an operating system, not a scavenger hunt.", {
    x: 0.92,
    y: 2.15,
    w: 6.8,
    h: 1.8,
    fontFace: fonts.display,
    fontSize: 26,
    color: palette.ink,
    margin: 0,
  });
  s1.addText(
    "RebateOps helps northern Illinois HVAC teams collect missing documents, prepare cleaner packets, and keep submission blockers visible.",
    {
      x: 0.95,
      y: 4.15,
      w: 5.8,
      h: 0.75,
      fontFace: fonts.body,
      fontSize: 13,
      color: palette.muted,
      margin: 0,
    },
  );
  s1.addShape(shapeType.roundRect, {
    x: 8.05,
    y: 1.0,
    w: 4.1,
    h: 5.55,
    rectRadius: 0.22,
    fill: { color: palette.ink },
    line: { color: palette.ink, width: 1 },
  });
  s1.addImage({ path: logoLight, x: 8.45, y: 1.35, w: 3.15, h: 0.72 });
  s1.addText("Field signal for rebate paperwork", {
    x: 8.45,
    y: 2.48,
    w: 2.8,
    h: 0.3,
    fontFace: fonts.mono,
    fontSize: 10,
    bold: true,
    charSpace: 1.7,
    color: palette.orange,
    margin: 0,
  });
  s1.addText(
    [
      { text: "Submission-readiness workflow\n", options: { breakLine: false } },
      { text: "for HVAC rebate paperwork", options: { breakLine: false } },
    ],
    {
      x: 8.45,
      y: 2.86,
      w: 3.05,
      h: 0.8,
      fontFace: fonts.display,
      fontSize: 20,
      color: palette.white,
      margin: 0,
    },
  );
  s1.addText(
    "Brand principles:\n• disciplined\n• local-first\n• human-guided\n• safe claims only",
    {
      x: 8.45,
      y: 4.05,
      w: 2.9,
      h: 1.4,
      fontFace: fonts.body,
      fontSize: 11.5,
      color: "E7EEF1",
      margin: 0,
    },
  );
  warnIfSlideHasOverlaps(s1, pptx);
  warnIfSlideElementsOutOfBounds(s1, pptx);

  const s2 = pptx.addSlide();
  addSlideChrome(s2);
  addTitle(
    s2,
    "Market wedge",
    "Why this brand can feel sharper than a generic rebates tool",
    "The brand works because the product is narrowly focused on the field-to-office paperwork handoff, not vague nationwide rebate automation.",
  );
  addMetricCard(s2, 0.92, 4.05, "Illinois rebate funds", "$263M", "Allocated to Illinois HOMES and HEAR programs.", palette.orange);
  addMetricCard(s2, 3.53, 4.05, "Ideal buyer", "5-50 techs", "Enough admin pain to matter, small enough to feel the workflow drag.", palette.green);
  addMetricCard(s2, 6.14, 4.05, "Submission window", "90 days", "Operational timing pressure turns paperwork delays into real risk.", palette.brass);
  addBulletCard(
    s2,
    8.75,
    1.08,
    3.55,
    5.2,
    "Brand posture",
    [
      "Own one ugly paperwork mess.",
      "Sell clarity before automation theater.",
      "Make blockers visible and follow-up tighter.",
      "Stay credible by refusing approval promises.",
    ],
  );
  warnIfSlideHasOverlaps(s2, pptx);
  warnIfSlideElementsOutOfBounds(s2, pptx);

  const s3 = pptx.addSlide();
  addSlideChrome(s3);
  addTitle(
    s3,
    "Proof layer",
    "What RebateOps can already show safely",
    "Trust comes from evidence framing: secure share pages, packet-proof artifacts, and an operator demo path that matches the product.",
  );
  addBulletCard(s3, 0.92, 4.0, 3.65, 2.2, "Status share", [
    "Contractor-safe status surface.",
    "Shows packet progress and blocker context.",
    "No full ops access required.",
  ]);
  addBulletCard(s3, 4.82, 4.0, 3.65, 2.2, "Upload request", [
    "One requested item at a time.",
    "Clear next action for the contractor.",
    "Keeps missing-doc asks narrow.",
  ]);
  addBulletCard(s3, 8.72, 4.0, 3.65, 2.2, "Packet summary", [
    "Structured review artifact.",
    "Cleaner proof before filing claims.",
    "Useful for office sign-off.",
  ]);
  warnIfSlideHasOverlaps(s3, pptx);
  warnIfSlideElementsOutOfBounds(s3, pptx);

  const s4 = pptx.addSlide();
  addSlideChrome(s4, { dark: true, accent: palette.orange });
  addTitle(
    s4,
    "Collateral system",
    "What the launch materials now do",
    "The site now behaves like a lightweight sales system: homepage, proof page, brand kit, packet checklist, pilot offer, and founder signature all reinforce one story.",
    { dark: true, accent: palette.orange },
  );
  addBulletCard(
    s4,
    0.92,
    4.0,
    3.8,
    2.1,
    "Public pages",
    [
      "Homepage with resource hub.",
      "Proof page for safe trust signals.",
      "About page for founder and thesis context.",
    ],
    { dark: true },
  );
  addBulletCard(
    s4,
    4.92,
    4.0,
    3.8,
    2.1,
    "Close assets",
    [
      "Polished pilot offer page.",
      "Branded packet-triage checklist.",
      "Email signature system for Gmail outreach.",
    ],
    { dark: true },
  );
  addBulletCard(
    s4,
    8.92,
    4.0,
    3.45,
    2.1,
    "Consistency",
    [
      "Shared tagline and safe promise.",
      "Logo lockups for dark and light surfaces.",
      "Field-signal palette across site and product.",
    ],
    { dark: true },
  );
  warnIfSlideHasOverlaps(s4, pptx);
  warnIfSlideElementsOutOfBounds(s4, pptx);

  const s5 = pptx.addSlide();
  addSlideChrome(s5);
  addTitle(
    s5,
    "Pilot offer",
    "How the brand supports commercial close",
    "The offer is intentionally short, bounded, and local: enough to feel credible, not so large that it sounds like enterprise software theater.",
  );
  addBulletCard(s5, 0.92, 4.02, 4.0, 2.05, "Founding pilot", [
    "30 days.",
    "Up to 10 active jobs.",
    "$1,500 flat.",
  ]);
  addBulletCard(s5, 5.18, 4.02, 3.95, 2.05, "Free first step", [
    "Triage 2 redacted packet examples.",
    "Return blockers, likely correction loops, and next actions.",
  ]);
  addBulletCard(s5, 9.38, 4.02, 2.95, 2.05, "Safe claims", [
    "No approval guarantees.",
    "No fixed timelines.",
    "No autonomous filing claims.",
  ]);
  warnIfSlideHasOverlaps(s5, pptx);
  warnIfSlideElementsOutOfBounds(s5, pptx);

  const s6 = pptx.addSlide();
  addSlideChrome(s6);
  addTitle(
    s6,
    "Launch ready",
    "What is true before the first real outreach wave",
    "The brand, inbox, website, offer, and payment path are live. The next learning comes from real replies, not more abstract polishing.",
  );
  addBulletCard(s6, 0.92, 4.02, 3.9, 2.15, "Now live", [
    "hello@rebateops.co inbox",
    "rebateops.co website",
    "Bluevine + Stripe setup",
    "Branded collateral pages",
  ]);
  addBulletCard(s6, 5.0, 4.02, 3.7, 2.15, "Keep doing", [
    "Use proof-first language.",
    "Send the checklist only after interest.",
    "Promote walkthroughs before pilot close.",
  ]);
  addBulletCard(s6, 8.88, 4.02, 3.45, 2.15, "Do not do", [
    "Do not promise approvals.",
    "Do not overstate automation.",
    "Do not send without explicit approval.",
  ]);
  warnIfSlideHasOverlaps(s6, pptx);
  warnIfSlideElementsOutOfBounds(s6, pptx);

  return pptx;
}

await fs.mkdir(founderAssetsDir, { recursive: true });
const deck = addDeck();
await deck.writeFile({ fileName: deckPath });
console.log(`Wrote ${deckPath}`);
