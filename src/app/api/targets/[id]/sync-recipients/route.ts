import { NextResponse } from "next/server";
import { z } from "zod";

import { syncRecipientsToJob } from "@/lib/rebate-store";
import { getTarget, targetContactsToRecipients } from "@/lib/target-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const syncSchema = z.object({
  jobId: z.string().trim().min(1),
});

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = await request.json();
  const parsed = syncSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sync payload.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const target = await getTarget(id);

  if (!target) {
    return NextResponse.json({ error: "Target not found." }, { status: 404 });
  }

  const recipients = targetContactsToRecipients(target);
  const job = await syncRecipientsToJob(parsed.data.jobId, {
    sourceLabel: target.name,
    recipients,
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({ job, synced: recipients.length });
}
