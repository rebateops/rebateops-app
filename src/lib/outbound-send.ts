import { z } from "zod";

import { getAutomationState } from "@/lib/automation-state";
import {
  buildGmailConnectionStatus,
  getGmailConnection,
  sendEmailViaGmail,
} from "@/lib/gmail";
import { getLiveOutboundReadiness } from "@/lib/live-outbound";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { getOutboundSettings, listOutboundQueue } from "@/lib/outbound-store";
import { updateJob } from "@/lib/rebate-store";
import { updateTarget } from "@/lib/target-store";

export const outboundSendReferenceSchema = z
  .object({
    scope: z.enum(["job", "target"]),
    communicationId: z.string().trim().min(1),
    jobId: z.string().trim().optional(),
    targetId: z.string().trim().optional(),
  })
  .refine((value) => (value.scope === "job" ? Boolean(value.jobId) : Boolean(value.targetId)), {
    message: "The selected outbound item is missing its record identifier.",
  });

export type OutboundSendReference = z.infer<typeof outboundSendReferenceSchema>;

export type OutboundSendResult = {
  gmailResponse: {
    id: string;
    threadId: string;
  };
  reconciliationError?: string;
};

export type OutboundSendSnapshot = {
  recipientEndpoint: string;
  subject: string;
  body: string;
  senderName: string;
  senderEmail: string;
  replyTo: string;
};

async function markCommunicationState(
  reference: OutboundSendReference,
  updates: {
    sendState?: "draft" | "ready" | "manual" | "failed" | "sent";
    errorMessage?: string;
    outcome?: "waiting";
    followupDueAt?: string;
  },
) {
  if (reference.scope === "job" && reference.jobId) {
    await updateJob(reference.jobId, {
      communicationUpdate: {
        id: reference.communicationId,
        ...updates,
      },
    });
    return;
  }

  if (reference.scope === "target" && reference.targetId) {
    await updateTarget(reference.targetId, {
      communicationUpdate: {
        id: reference.communicationId,
        ...updates,
      },
    });
  }
}

async function markCommunicationStateWithRetry(
  reference: OutboundSendReference,
  updates: Parameters<typeof markCommunicationState>[1],
) {
  try {
    await markCommunicationState(reference, updates);
  } catch (error) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      await markCommunicationState(reference, updates);
    } catch {
      throw error;
    }
  }
}

export async function sendOutboundCommunication(
  input: OutboundSendReference,
  options?: {
    snapshot?: OutboundSendSnapshot;
  },
): Promise<OutboundSendResult> {
  const reference = outboundSendReferenceSchema.parse(input);
  const [settings, connection, queue, automationState] = await Promise.all([
    getOutboundSettings(),
    getGmailConnection(),
    listOutboundQueue("all_open"),
    getAutomationState(),
  ]);
  const gmailStatus = buildGmailConnectionStatus({
    connection,
    senderEmail: settings.senderEmail,
    replyTo: settings.replyTo,
    sendingDomain: settings.sendingDomain,
  });
  const readiness = getLiveOutboundReadiness(settings, gmailStatus);

  if (!readiness.liveEmailSendReady) {
    throw new Error(
      "Gmail is not connected for live email sending yet. Connect the inbox first from outbound settings.",
    );
  }

  const item = queue.find((entry) => {
    if (entry.communicationId !== reference.communicationId || entry.scope !== reference.scope) {
      return false;
    }

    if (reference.scope === "job") {
      return entry.jobId === reference.jobId;
    }

    return entry.targetId === reference.targetId;
  });

  if (!item) {
    throw new Error("Outbound item not found.");
  }

  if (item.channel !== "email") {
    throw new Error("Direct Gmail send is currently available for email rows only.");
  }

  if (!item.recipientEndpoint?.trim()) {
    throw new Error("This outbound row does not have a recipient email address yet.");
  }

  if (item.requiresApproval && item.approvalState !== "approved") {
    throw new Error(
      item.approvalState === "rejected"
        ? "This outbound row was rejected in the approval queue and cannot be sent until it is revised."
        : "This outbound row still requires explicit approval before it can be sent.",
    );
  }

  if (reference.scope === "target") {
    const launchState = await getOutreachLaunchState();

    if (!launchState.preSendReady) {
      throw new Error(
        "The first-wave launch gates are not all cleared yet. Finish the outreach launch pre-send checklist before sending live packet-example outreach.",
      );
    }
  }

  const snapshot = options?.snapshot;
  const senderName = snapshot?.senderName?.trim() || settings.senderName || "RebateOps";
  const senderEmail =
    snapshot?.senderEmail?.trim() || settings.senderEmail || connection.connectedEmail;
  const replyTo =
    snapshot?.replyTo?.trim() || settings.replyTo || connection.connectedEmail;
  const to = snapshot?.recipientEndpoint?.trim() || item.recipientEndpoint;
  const subject = snapshot?.subject?.trim() || item.copySubject;
  const body = snapshot?.body?.trim() ? snapshot.body : item.copyBody;

  if (!to?.trim()) {
    throw new Error("This outbound row does not have a recipient email address yet.");
  }

  let gmailResponse: OutboundSendResult["gmailResponse"];

  try {
    gmailResponse = await sendEmailViaGmail({
      to,
      subject,
      body,
      senderName,
      senderEmail,
      replyTo,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send with Gmail.";

    await markCommunicationStateWithRetry(reference, {
      sendState: "failed",
      errorMessage: message,
    }).catch(() => undefined);

    throw error;
  }

  try {
    await markCommunicationStateWithRetry(reference, {
      sendState: "sent",
      outcome: "waiting",
      errorMessage: "",
      followupDueAt:
        reference.scope === "target"
          ? new Date(
              Date.now() +
                automationState.followupPolicy.delayHours * 60 * 60 * 1000,
            ).toISOString()
          : undefined,
    });
    return { gmailResponse };
  } catch (error) {
    const reconciliationError =
      error instanceof Error
        ? error.message
        : "The app could not update the queue after Gmail sent the email.";

    return {
      gmailResponse,
      reconciliationError: `Email sent via Gmail (${gmailResponse.id}), but RebateOps could not mark it as sent automatically. Refresh and reconcile this row before trying again. ${reconciliationError}`,
    };
  }
}
