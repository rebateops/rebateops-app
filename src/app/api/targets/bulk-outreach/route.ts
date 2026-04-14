import { NextResponse } from "next/server";
import { z } from "zod";

import { getBestTargetContactRoute } from "@/lib/target-contact-routing";
import { buildInitialTargetOutreachPayload } from "@/lib/target-outreach";
import { getTarget, updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const bulkOutreachSchema = z.object({
  targetIds: z.array(z.string().trim().min(1)).min(1),
});

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = bulkOutreachSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bulk outreach payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  let draftedCount = 0;
  const skippedTargets: Array<{ id: string; reason: string }> = [];

  for (const targetId of parsed.data.targetIds) {
    const target = await getTarget(targetId);

    if (!target) {
      skippedTargets.push({ id: targetId, reason: "Target not found." });
      continue;
    }

    const bestContactRoute = getBestTargetContactRoute(target);

    if (!bestContactRoute) {
      skippedTargets.push({ id: targetId, reason: "No contact available." });
      continue;
    }

    const hasOutboundAlready = (target.communications ?? []).some(
      (entry) => entry.direction === "outbound",
    );

    if (hasOutboundAlready) {
      skippedTargets.push({ id: targetId, reason: "Outbound already exists." });
      continue;
    }

    const updated = await updateTarget(
      targetId,
      buildInitialTargetOutreachPayload({
        currentStage: target.stage,
        targetName: target.name,
        contactName: bestContactRoute.contact.name,
        recipientEndpoint: bestContactRoute.recipientEndpoint,
        preferredChannel: bestContactRoute.preferredChannel,
        utilityTerritory: target.leadQualification?.utilityTerritory,
        teamSize: target.leadQualification?.teamSize,
        monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
        biggestBlocker: target.leadQualification?.biggestBlocker,
        actor: "Cameron Sprenger",
      }),
    );

    if (!updated) {
      skippedTargets.push({ id: targetId, reason: "Update failed." });
      continue;
    }

    draftedCount += 1;
  }

  if (draftedCount === 0) {
    return NextResponse.json(
      { error: "No outreach drafts were created.", skippedTargets },
      { status: 400 },
    );
  }

  return NextResponse.json({
    draftedCount,
    skippedTargets,
  });
}
