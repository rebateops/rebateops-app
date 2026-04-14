export type ProgramProfile = {
  id: string;
  name: string;
  utilityTerritory: string;
  packetTarget: string;
  defaultDueWindow: string;
  defaultEquipmentType: string;
  defaultOutboundSenderName: string;
  requiredDocs: string[];
  correctionHints: string[];
};

export const programProfiles: ProgramProfile[] = [
  {
    id: "nicor_residential_heat_pump",
    name: "Nicor Residential Heat Pump",
    utilityTerritory: "ComEd + Nicor",
    packetTarget: "Nicor residential heat pump rebate packet",
    defaultDueWindow: "Submit within 90 days of install",
    defaultEquipmentType: "Heat pump installation",
    defaultOutboundSenderName: "Cameron Sprenger",
    requiredDocs: [
      "Itemized invoice",
      "Install notes",
      "Utility bill",
      "Proof of payment",
      "Customer signature",
    ],
    correctionHints: [
      "Confirm account-holder and install-address match before packet review.",
      "Keep proof of payment and invoice itemization together in the packet bundle.",
    ],
  },
  {
    id: "northern_illinois_heat_pump_ops",
    name: "Northern Illinois Heat Pump Ops",
    utilityTerritory: "ComEd + Nicor",
    packetTarget: "Northern Illinois heat pump rebate packet",
    defaultDueWindow: "Submit within 60 days of install",
    defaultEquipmentType: "Heat pump installation",
    defaultOutboundSenderName: "Cameron Sprenger",
    requiredDocs: [
      "Invoice or install agreement",
      "Utility/account proof",
      "Equipment details",
      "Signature or install confirmation",
    ],
    correctionHints: [
      "Use this profile when the contractor is still between utility-specific workflows.",
      "Tighten into the Nicor packet target once real job docs confirm the exact path.",
    ],
  },
];

export function getProgramProfileById(id?: string | null) {
  return programProfiles.find((profile) => profile.id === id) ?? null;
}

export function getDefaultProgramProfile() {
  return programProfiles[0];
}
