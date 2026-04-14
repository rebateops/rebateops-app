import { NextResponse } from "next/server";
import { z } from "zod";

import { getAutomationLaunchSummary } from "@/lib/automation-runner";
import {
  getOutreachLaunchState,
  resetOutreachLaunchChecklist,
  refreshOutreachLaunchWave,
  updateOutreachLaunchGateEvidence,
  updateOutreachLaunchChecklistItem,
} from "@/lib/outreach-launch";

export const dynamic = "force-dynamic";

const checklistItemSchema = z.enum([
  "reviewedTargets",
  "checkedDrafts",
  "verifiedMailboxDeliverability",
  "approvedCommercialWording",
  "approvedClaimsBoundary",
  "sentInOneSession",
  "keptTemplateStable",
  "triagedRepliesInApp",
  "importedPacketAttachments",
  "loggedWrongContacts",
  "promotedRealInterestOnly",
]);

const evidenceBackedItemSchema = z.enum([
  "reviewedTargets",
  "checkedDrafts",
  "verifiedMailboxDeliverability",
  "approvedCommercialWording",
  "approvedClaimsBoundary",
]);

const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("refresh_wave"),
  }),
  z.object({
    action: z.literal("reset_checklist"),
  }),
  z.object({
    action: z.literal("update_checklist_item"),
    itemId: checklistItemSchema,
    done: z.boolean(),
  }),
  z.object({
    action: z.literal("save_gate_evidence"),
    itemId: evidenceBackedItemSchema,
    checkedBy: z.string().trim().min(1),
    summary: z.string().trim().min(1),
    evidence: z.string().trim().min(1),
  }),
]);

export async function GET() {
  const [state, automationHealth] = await Promise.all([
    getOutreachLaunchState(),
    getAutomationLaunchSummary(),
  ]);
  return NextResponse.json({
    ...state,
    automationHealth,
  });
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = mutationSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid outreach launch payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.action === "refresh_wave") {
      await refreshOutreachLaunchWave();
    } else if (parsed.data.action === "reset_checklist") {
      await resetOutreachLaunchChecklist();
    } else if (parsed.data.action === "save_gate_evidence") {
      await updateOutreachLaunchGateEvidence(parsed.data.itemId, {
        checkedBy: parsed.data.checkedBy,
        summary: parsed.data.summary,
        evidence: parsed.data.evidence,
      });
    } else {
      if (parsed.data.done && evidenceBackedItemSchema.safeParse(parsed.data.itemId).success) {
        throw new Error(
          "Save approval evidence to complete this launch gate. Direct checkbox approval is disabled for evidence-backed gates.",
        );
      }
      await updateOutreachLaunchChecklistItem(parsed.data.itemId, parsed.data.done);
    }

    const [state, automationHealth] = await Promise.all([
      getOutreachLaunchState(),
      getAutomationLaunchSummary(),
    ]);
    return NextResponse.json({ ok: true, state, automationHealth });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update the outreach launch right now.",
      },
      { status: 400 },
    );
  }
}
