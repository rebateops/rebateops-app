import { NextResponse } from "next/server";
import { z } from "zod";

import { buildGmailConnectionStatus, createEmailDraftViaGmail, getGmailConnection } from "@/lib/gmail";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutboundSettings, listOutboundQueue } from "@/lib/outbound-store";
import { updateJob } from "@/lib/rebate-store";
import { updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const saveDraftSchema = z
  .object({
    scope: z.enum(["job", "target"]),
    communicationId: z.string().trim().min(1),
    jobId: z.string().trim().optional(),
    targetId: z.string().trim().optional(),
  })
  .refine((value) => (value.scope === "job" ? Boolean(value.jobId) : Boolean(value.targetId)), {
    message: "The selected outbound item is missing its record identifier.",
  });

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = saveDraftSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outbound draft payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { scope, communicationId, jobId, targetId } = parsed.data;
  const [settings, connection, queue] = await Promise.all([
    getOutboundSettings(),
    getGmailConnection(),
    listOutboundQueue("all_open"),
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  const readiness = getLiveOutboundReadiness(settings, gmailStatus);

  if (!readiness.liveEmailSendReady) {
    return NextResponse.json(
      {
        error:
          "Gmail is not connected for draft creation yet. Connect the inbox first from outbound settings.",
      },
      { status: 400 },
    );
  }

  const item = queue.find((entry) => {
    if (entry.communicationId !== communicationId || entry.scope !== scope) {
      return false;
    }

    if (scope === "job") {
      return entry.jobId === jobId;
    }

    return entry.targetId === targetId;
  });

  if (!item) {
    return NextResponse.json({ error: "Outbound item not found." }, { status: 404 });
  }

  if (item.channel !== "email") {
    return NextResponse.json(
      { error: "Gmail drafts are currently available for email rows only." },
      { status: 400 },
    );
  }

  if (!item.recipientEndpoint?.trim()) {
    return NextResponse.json(
      { error: "This outbound row does not have a recipient email address yet." },
      { status: 400 },
    );
  }

  try {
    const gmailResponse = await createEmailDraftViaGmail({
      to: item.recipientEndpoint,
      subject: item.copySubject,
      body: item.copyBody,
      senderName: settings.senderName || "RebateOps",
      senderEmail: settings.senderEmail || connection.connectedEmail,
      replyTo: settings.replyTo || connection.connectedEmail,
    });

    if (scope === "job" && jobId) {
      await updateJob(jobId, {
        communicationUpdate: {
          id: communicationId,
          sendState: "draft",
          errorMessage: "",
        },
      });
    }

    if (scope === "target" && targetId) {
      await updateTarget(targetId, {
        communicationUpdate: {
          id: communicationId,
          sendState: "draft",
          errorMessage: "",
        },
      });
    }

    return NextResponse.json({ ok: true, gmailResponse });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save Gmail draft.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
