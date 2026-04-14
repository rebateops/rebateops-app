import { NextResponse } from "next/server";
import { z } from "zod";

import { archiveGmailMessage, markGmailMessageRead } from "@/lib/gmail";
import { buildInboxReplyPlaybook } from "@/lib/inbox-reply-playbooks";
import { PacketHandlingPolicyError } from "@/lib/packet-handling-policy";
import {
  listEnrichedGmailInboxMessages,
  queueGmailInboxReplyDraft,
  triageGmailInboxMessage,
} from "@/lib/gmail-inbox";
import { getTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const gmailMessageActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.enum(["mark_read", "archive"]),
  }),
  z.object({
    action: z.enum([
      "log_checklist_request",
      "mark_interested",
      "log_packet_examples",
      "mark_no_fit",
      "log_wrong_contact",
      "queue_checklist_reply",
      "queue_walkthrough_invite",
    ]),
    targetId: z.string().trim().min(1),
    saveAttachments: z.boolean().optional(),
  }),
]);

type RouteProps = {
  params: Promise<{
    messageId: string;
  }>;
};

export async function GET(_request: Request, { params }: RouteProps) {
  const { messageId } = await params;
  const messages = await listEnrichedGmailInboxMessages({ maxResults: 50, unreadOnly: false });
  const message = messages.find((entry) => entry.id === messageId);

  if (!message) {
    return NextResponse.json({ error: "Gmail message not found." }, { status: 404 });
  }

  const target = message.matchedTargetId ? await getTarget(message.matchedTargetId) : null;
  const replyPlaybook = buildInboxReplyPlaybook({
    category: message.replyCategory,
    target: target
      ? {
          name: target.name,
          whyFit: target.whyFit,
          utilityTerritory:
            target.leadQualification?.utilityTerritory ?? target.defaultUtilityTerritory,
          teamSize: target.leadQualification?.teamSize,
          monthlyHeatPumpJobs: target.leadQualification?.monthlyHeatPumpJobs,
          biggestBlocker: target.leadQualification?.biggestBlocker,
        }
      : null,
    message: {
      fromName: message.fromName,
      fromEmail: message.fromEmail,
    },
  });

  return NextResponse.json({ message, replyPlaybook });
}

export async function POST(request: Request, { params }: RouteProps) {
  const payload = await request.json();
  const parsed = gmailMessageActionSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Gmail message action payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { messageId } = await params;

  if (parsed.data.action === "archive") {
    await archiveGmailMessage(messageId);
  } else if (parsed.data.action === "mark_read") {
    await markGmailMessageRead(messageId);
  } else if (
    parsed.data.action === "queue_checklist_reply" ||
    parsed.data.action === "queue_walkthrough_invite"
  ) {
    await queueGmailInboxReplyDraft({
      messageId,
      targetId: parsed.data.targetId,
      step:
        parsed.data.action === "queue_checklist_reply"
          ? "send_checklist"
          : "invite_walkthrough",
    });
  } else if ("targetId" in parsed.data) {
    try {
      const result = await triageGmailInboxMessage({
        messageId,
        targetId: parsed.data.targetId,
        action: parsed.data.action,
        saveAttachments: parsed.data.saveAttachments,
      });
      return NextResponse.json(result);
    } catch (error) {
      if (error instanceof PacketHandlingPolicyError) {
        return NextResponse.json(
          {
            error: error.message,
            guardSummary: error.decision.summary,
          },
          { status: error.statusCode },
        );
      }

      throw error;
    }
  }

  return NextResponse.json({ ok: true });
}
