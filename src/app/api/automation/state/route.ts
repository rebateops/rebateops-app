import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getAutomationHealthSummary,
  getAutomationState,
  updateAutomationEvent,
  updateAutomationState,
} from "@/lib/automation-state";
import { getOutreachLaunchState } from "@/lib/outreach-launch";
import { updateJob } from "@/lib/rebate-store";
import { updateTarget } from "@/lib/target-store";

export const dynamic = "force-dynamic";

const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_state"),
    enabled: z.boolean().optional(),
    pauseReason: z.string().optional(),
    capabilities: z
      .object({
        replyAutopilot: z.boolean().optional(),
        packetIntakeAutopilot: z.boolean().optional(),
        reviewCopilot: z.boolean().optional(),
        followupAutopilot: z.boolean().optional(),
        digestAutopilot: z.boolean().optional(),
        watchdogAlerts: z.boolean().optional(),
      })
      .optional(),
    followupPolicy: z
      .object({
        maxAutomaticFollowups: z.number().int().min(0).max(3).optional(),
        autoSendFirstFollowup: z.boolean().optional(),
        delayHours: z.number().int().min(1).max(168).optional(),
      })
      .optional(),
    digestPolicy: z
      .object({
        hourLocal: z.number().int().min(0).max(23).optional(),
        urgentAlertsEmail: z.boolean().optional(),
      })
      .optional(),
    thresholds: z
      .object({
        replyAutopilotMaxMessages: z.number().int().min(1).max(100).optional(),
        targetMatchApprovalThreshold: z.number().min(0).max(1).optional(),
        checklistAutoSendMinConfidence: z.number().min(0).max(1).optional(),
        watchdogHeartbeatStaleMinutes: z.number().int().min(1).max(120).optional(),
        approvalQueueStaleHours: z.number().int().min(1).max(168).optional(),
        liveUploadDecisionSlaHours: z.number().int().min(1).max(168).optional(),
      })
      .optional(),
  }),
  z.object({
    action: z.literal("update_event_approval"),
    eventId: z.string().trim().min(1),
    approvalState: z.enum(["pending", "approved", "rejected", "not_required"]),
    approvalNote: z.string().trim().max(500).optional(),
  }),
]);

export async function GET() {
  const [state, health] = await Promise.all([
    getAutomationState(),
    getAutomationHealthSummary(),
  ]);

  return NextResponse.json({
    state,
    health,
  });
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = mutationSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid automation state payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.action === "update_state") {
      if (parsed.data.followupPolicy?.autoSendFirstFollowup === true) {
        const launchState = await getOutreachLaunchState();

        if (launchState.status === "draft" && launchState.waveItems.length > 0) {
          throw new Error(
            "Auto-send for the first follow-up stays disabled while the current frozen launch wave is still in draft. Keep follow-ups approval-gated until the first wave is truly live.",
          );
        }
      }

      await updateAutomationState({
        enabled: parsed.data.enabled,
        pauseReason: parsed.data.pauseReason,
        capabilities: parsed.data.capabilities,
        followupPolicy: parsed.data.followupPolicy,
        digestPolicy: parsed.data.digestPolicy,
        thresholds: parsed.data.thresholds,
      });
    } else {
      const updated = await updateAutomationEvent(parsed.data.eventId, {
        approvalState: parsed.data.approvalState,
        approvalNote: parsed.data.approvalNote,
        approvalUpdatedAt: new Date().toISOString(),
      });

      if (!updated) {
        throw new Error("Automation event not found.");
      }

      if (updated.communicationId) {
        const communicationUpdate = {
          id: updated.communicationId,
          approvalState: parsed.data.approvalState,
          requiresApproval: updated.requiresApproval,
        };

        if (updated.jobId) {
          await updateJob(updated.jobId, { communicationUpdate });
        } else if (updated.targetId) {
          await updateTarget(updated.targetId, { communicationUpdate });
        }
      }
    }

    const [state, health] = await Promise.all([
      getAutomationState(),
      getAutomationHealthSummary(),
    ]);

    return NextResponse.json({ ok: true, state, health });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update automation state right now.",
      },
      { status: 400 },
    );
  }
}
