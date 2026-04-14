import { NextResponse } from "next/server";
import { z } from "zod";

import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { listUploadRequests, listEvaluatedJobs, syncJobTargetLinks } from "@/lib/rebate-store";
import { buildTargetCloseSummary } from "@/lib/target-close";
import { buildTargetCockpitSummary } from "@/lib/target-insights";
import { listOutboundQueue } from "@/lib/outbound-store";
import { getTarget, syncTargetOperationalSignals, updateTarget } from "@/lib/target-store";
import { isPlaceholderInternalOwner } from "@/lib/target-ownership";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const updateTargetSchema = z
  .object({
    stage: z.enum(["research", "queued", "contacted", "interested", "pilot", "lost"]).optional(),
    contacts: z
      .array(
        z.object({
          id: z.string(),
          name: z.string(),
          role: z.string(),
          email: z.string().optional(),
          phone: z.string().optional(),
          preferredChannel: z.enum(["call", "sms", "email"]),
          contactQuality: z
            .object({
              quality: z.enum(["strong", "acceptable", "weak", "risky"]),
              score: z.number(),
              reasonCodes: z.array(z.string()),
              recommendation: z.string(),
              preferredChannel: z.enum(["call", "sms", "email"]),
              preferredEndpoint: z.string().optional(),
              lastEvaluatedAt: z.string(),
            })
            .optional(),
        }),
      )
      .optional(),
    contactAppend: z
      .object({
        name: z.string().trim().min(1),
        role: z.string().trim().min(1),
        email: z.string().trim().optional(),
        phone: z.string().trim().optional(),
        preferredChannel: z.enum(["call", "sms", "email"]),
      })
      .optional(),
    communicationAppend: z
      .object({
        channel: z.enum(["call", "sms", "email"]),
        direction: z.enum(["outbound", "inbound"]),
        contact: z.string().trim().min(1),
        recipientEndpoint: z.string().trim().optional(),
        summary: z.string().trim().min(1),
        outcome: z.enum(["left_message", "reached", "no_answer", "replied", "waiting"]),
        actor: z.string().trim().min(1),
        templateId: z.string().trim().optional(),
        subject: z.string().trim().optional(),
        body: z.string().trim().optional(),
        sendState: z.enum(["draft", "ready", "sent", "manual", "failed"]).optional(),
        errorMessage: z.string().trim().optional(),
      })
      .optional(),
    communicationUpdate: z
      .object({
        id: z.string().trim().min(1),
        sendState: z.enum(["draft", "ready", "sent", "manual", "failed"]).optional(),
        errorMessage: z.string().trim().optional(),
        outcome: z.enum(["left_message", "reached", "no_answer", "replied", "waiting"]).optional(),
        contact: z.string().trim().min(1).optional(),
        recipientEndpoint: z.string().trim().optional(),
        summary: z.string().trim().min(1).optional(),
        actor: z.string().trim().min(1).optional(),
        templateId: z.string().trim().optional(),
        subject: z.string().trim().optional(),
        body: z.string().trim().optional(),
      })
      .optional(),
    noteAppend: z.string().trim().min(1).optional(),
    internalOwner: z.string().trim().min(1).optional(),
    pilotNotes: z.string().optional(),
    latestReplySummary: z.string().optional(),
    latestReplyCategory: z
      .enum([
        "packet_examples",
        "checklist_request",
        "interested",
        "wrong_contact",
        "not_interested",
        "needs_review",
      ])
      .optional(),
    needsFounderReview: z.boolean().optional(),
    pilotLikelihood: z.enum(["low", "medium", "high"]).optional(),
    recommendedNextStep: z.string().optional(),
    lastMeaningfulInboundAt: z.string().datetime().optional(),
    lastReplyContactRoute: z.string().optional(),
    goLiveTargetAt: z.string().datetime().optional(),
    packetHandlingConsent: z
      .object({
        redactedPacketExamplesApproved: z.boolean().optional(),
        authorizedSenderConfirmed: z.boolean().optional(),
        unredactedFilesApproved: z.boolean().optional(),
        dpaSigned: z.boolean().optional(),
        notes: z.string().optional(),
        lastUpdatedAt: z.string().datetime().optional(),
        lastUpdatedBy: z.string().trim().optional(),
      })
      .optional(),
    programProfileId: z.string().trim().min(1).optional(),
    defaultUtilityTerritory: z.string().trim().min(1).optional(),
    defaultPacketTarget: z.string().trim().min(1).optional(),
    defaultOutboundSenderName: z.string().trim().min(1).optional(),
    defaultContactRoles: z.array(z.string().trim().min(1)).optional(),
    onboardingToggle: z
      .object({
        itemId: z.string().trim().min(1),
        done: z.boolean(),
      })
      .optional(),
    exampleJobIds: z.array(z.string()).optional(),
    roiSummary: z.string().trim().min(1).optional(),
    outreachSequence: z
      .object({
        templateIds: z.array(z.string()),
        status: z.enum(["draft", "ready"]),
      })
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided for update.",
  });

export async function GET(_: Request, context: RouteContext) {
  const { id } = await context.params;
  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  return NextResponse.json({ target });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json();
  const parsed = updateTargetSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid target update payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const currentTarget = await getTarget(id);

  if (!currentTarget) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  if (parsed.data.stage === "pilot") {
    const projectedTarget = {
      ...currentTarget,
      stage: "pilot" as const,
      internalOwner: parsed.data.internalOwner ?? currentTarget.internalOwner,
      goLiveTargetAt: parsed.data.goLiveTargetAt ?? currentTarget.goLiveTargetAt,
      contacts: parsed.data.contacts
        ? parsed.data.contacts
        : parsed.data.contactAppend
          ? [
              ...currentTarget.contacts,
              {
                id: "pending-contact",
                ...parsed.data.contactAppend,
              },
            ]
          : currentTarget.contacts,
      onboardingChecklist: parsed.data.onboardingToggle
        ? currentTarget.onboardingChecklist.map((item) =>
            item.id === parsed.data.onboardingToggle?.itemId
              ? { ...item, done: parsed.data.onboardingToggle.done }
              : item,
          )
        : currentTarget.onboardingChecklist,
      exampleJobIds: parsed.data.exampleJobIds ?? currentTarget.exampleJobIds,
    };

    if (!projectedTarget.goLiveTargetAt) {
      return NextResponse.json(
        { error: "Pilot conversion requires a go-live target date." },
        { status: 400 },
      );
    }

    if (isPlaceholderInternalOwner(projectedTarget.internalOwner)) {
      return NextResponse.json(
        {
          error:
            "Pilot conversion requires a real internal owner, not the default placeholder.",
        },
        { status: 400 },
      );
    }

    const [jobs, outboundQueue, requests, launchState] = await Promise.all([
      listEvaluatedJobs(),
      listOutboundQueue("all_open", id),
      listUploadRequests(id),
      getOutreachLaunchState(),
    ]);
    const linkedJobs = jobs.filter(
      (job) => job.targetId === id || projectedTarget.exampleJobIds.includes(job.id),
    );
    const cockpit = buildTargetCockpitSummary(projectedTarget, linkedJobs, outboundQueue, requests);
    const close = buildTargetCloseSummary({
      target: projectedTarget,
      linkedJobs,
      cockpit,
      requests,
      outboundInfrastructureReady: launchState.systemChecks.liveEmailSendReady,
      launchApprovals: {
        mailboxDeliverabilityVerified: launchState.launch.checklist.verifiedMailboxDeliverability,
        commercialWordingApproved: launchState.launch.checklist.approvedCommercialWording,
        claimsBoundaryApproved: launchState.launch.checklist.approvedClaimsBoundary,
      },
    });

    if (!cockpit.canEnterPilot || close.humanGateBlockers.length > 0) {
      return NextResponse.json(
        {
          error:
            close.humanGateBlockers.length > 0
              ? "Target still has unresolved human-gate blockers."
              : "Target is not pilot-ready yet.",
          checklist: cockpit.readinessChecklist,
          humanGateBlockers: close.humanGateBlockers,
        },
        { status: 400 },
      );
    }
  }

  if (parsed.data.communicationUpdate) {
    return NextResponse.json(
      {
        error:
          "Direct communication state edits are not allowed in the generic target update route. Use the dedicated outbound draft/send/schedule flows instead.",
      },
      { status: 400 },
    );
  }

  if (
    parsed.data.communicationAppend?.direction === "outbound" &&
    (parsed.data.communicationAppend.sendState === "ready" ||
      parsed.data.communicationAppend.sendState === "sent")
  ) {
    return NextResponse.json(
      {
        error:
          "Outbound target communications cannot be marked ready or sent through the generic update route. Use the dedicated outbound flows instead.",
      },
      { status: 400 },
    );
  }

  const target = await updateTarget(id, parsed.data);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  if (parsed.data.exampleJobIds) {
    await syncJobTargetLinks(target.id, target.name, target.exampleJobIds);
    if (parsed.data.exampleJobIds.length > 0) {
      await syncTargetOperationalSignals(target.id, {
        workflow_configured: true,
        first_jobs_loaded: true,
      });
    }
  }

  return NextResponse.json({ target });
}
