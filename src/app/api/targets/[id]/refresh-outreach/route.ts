import { NextResponse } from "next/server";
import { z } from "zod";

import { getBestTargetContactRoute } from "@/lib/target-contact-routing";
import { buildInitialTargetOutreachPayload } from "@/lib/target-outreach";
import { getTarget, updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const refreshOutreachSchema = z.object({
  step: z
    .enum([
      "request_examples",
      "send_checklist",
      "follow_up_examples",
      "invite_walkthrough",
      "present_pilot",
    ])
    .optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json().catch(() => ({}));
  const parsed = refreshOutreachSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outreach refresh payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  const bestContactRoute = getBestTargetContactRoute(target);

  if (!bestContactRoute) {
    return NextResponse.json({ error: "No contact route available." }, { status: 400 });
  }

  const draftPayload = buildInitialTargetOutreachPayload({
    currentStage: target.stage,
    targetName: target.name,
    contactName: bestContactRoute.contact.name,
    recipientEndpoint: bestContactRoute.recipientEndpoint,
    preferredChannel: bestContactRoute.preferredChannel,
    utilityTerritory: target.leadQualification?.utilityTerritory,
    teamSize: target.leadQualification?.teamSize,
    monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
    biggestBlocker: target.leadQualification?.biggestBlocker,
    whyFit: target.whyFit,
    step: parsed.data.step,
    actor: "Cameron Sprenger",
  });

  const nextCommunication = draftPayload.communicationAppend;
  const existingOutbound = [...(target.communications ?? [])]
    .filter((entry) => entry.direction === "outbound")
    .sort((left, right) => right.at.localeCompare(left.at))[0];

  const updated = existingOutbound
    ? await updateTarget(id, {
        stage: draftPayload.stage,
        defaultOutboundSenderName: "Cameron Sprenger",
        communicationUpdate: {
          id: existingOutbound.id,
          contact: nextCommunication.contact,
          recipientEndpoint: nextCommunication.recipientEndpoint,
          summary: nextCommunication.summary,
          outcome: nextCommunication.outcome,
          actor: nextCommunication.actor,
          templateId: nextCommunication.templateId,
          subject: nextCommunication.subject,
          body: nextCommunication.body,
          sendState: "ready",
          errorMessage: "",
        },
      })
    : await updateTarget(id, {
        stage: draftPayload.stage,
        defaultOutboundSenderName: "Cameron Sprenger",
        communicationAppend: nextCommunication,
      });

  if (!updated) {
    return NextResponse.json({ error: "Failed to refresh target outreach." }, { status: 500 });
  }

  const communication =
    existingOutbound
      ? updated.communications?.find((entry) => entry.id === existingOutbound.id)
      : [...(updated.communications ?? [])]
          .filter((entry) => entry.direction === "outbound")
          .sort((left, right) => right.at.localeCompare(left.at))[0];

  if (!communication) {
    return NextResponse.json(
      { error: "Refreshed outreach row was not found after update." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    targetId: updated.id,
    targetName: updated.name,
    communicationId: communication.id,
    subject: communication.subject,
    recipientEndpoint: communication.recipientEndpoint,
  });
}
