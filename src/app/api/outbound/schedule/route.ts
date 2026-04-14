import { NextResponse } from "next/server";
import { z } from "zod";

import {
  cancelScheduledOutboundBatch,
  createScheduledOutboundBatch,
  getScheduledOutboundSystemStatus,
  listScheduledOutboundBatches,
  rescheduleScheduledOutboundBatch,
  runDueScheduledOutboundBatches,
  runScheduledOutboundBatch,
} from "@/lib/outbound-schedule";

export const dynamic = "force-dynamic";

const scheduledItemSchema = z
  .object({
    scope: z.enum(["job", "target"]),
    communicationId: z.string().trim().min(1),
    jobId: z.string().trim().optional(),
    targetId: z.string().trim().optional(),
  })
  .refine((value) => (value.scope === "job" ? Boolean(value.jobId) : Boolean(value.targetId)), {
    message: "Each scheduled item needs its matching jobId or targetId.",
  });

const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_batch"),
    label: z.string().trim().optional(),
    scheduledFor: z.string().trim().min(1),
    timeZone: z.string().trim().min(1),
    createdBy: z.string().trim().min(1),
    owner: z.enum(["manual", "autopilot"]).optional(),
    automationType: z.enum(["followup_autopilot", "reply_autopilot"]).optional(),
    spacingSeconds: z.number().int().min(0).max(120).optional(),
    items: z.array(scheduledItemSchema).min(1),
  }),
  z.object({
    action: z.literal("cancel_batch"),
    batchId: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("reschedule_batch"),
    batchId: z.string().trim().min(1),
    label: z.string().trim().optional(),
    scheduledFor: z.string().trim().min(1),
    spacingSeconds: z.number().int().min(0).max(120).optional(),
  }),
  z.object({
    action: z.literal("run_now"),
    batchId: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("run_due"),
  }),
]);

export async function GET() {
  const [batches, systemStatus] = await Promise.all([
    listScheduledOutboundBatches(),
    getScheduledOutboundSystemStatus(),
  ]);

  return NextResponse.json({
    batches,
    systemStatus,
  });
}

export async function POST(request: Request) {
  const payload = await request.json();
  const parsed = mutationSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid scheduled send payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.action === "create_batch") {
      await createScheduledOutboundBatch({
        label: parsed.data.label,
        scheduledFor: parsed.data.scheduledFor,
        timeZone: parsed.data.timeZone,
        createdBy: parsed.data.createdBy,
        owner: parsed.data.owner,
        automationType: parsed.data.automationType,
        spacingSeconds: parsed.data.spacingSeconds,
        items: parsed.data.items,
      });
    } else if (parsed.data.action === "cancel_batch") {
      await cancelScheduledOutboundBatch(parsed.data.batchId);
    } else if (parsed.data.action === "reschedule_batch") {
      await rescheduleScheduledOutboundBatch({
        batchId: parsed.data.batchId,
        label: parsed.data.label,
        scheduledFor: parsed.data.scheduledFor,
        spacingSeconds: parsed.data.spacingSeconds,
      });
    } else if (parsed.data.action === "run_now") {
      await runScheduledOutboundBatch(parsed.data.batchId);
    } else {
      await runDueScheduledOutboundBatches();
    }

    const [batches, systemStatus] = await Promise.all([
      listScheduledOutboundBatches(),
      getScheduledOutboundSystemStatus(),
    ]);

    return NextResponse.json({
      ok: true,
      batches,
      systemStatus,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update scheduled sends right now.",
      },
      { status: 400 },
    );
  }
}
