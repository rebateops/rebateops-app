import { NextResponse } from "next/server";

import { exportJobPacket, getEvaluatedJob } from "@/lib/rebate-store";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(_: Request, context: RouteContext) {
  const { id } = await context.params;
  const job = await getEvaluatedJob(id);

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  if (job.packetState !== "locked") {
    return NextResponse.json(
      { error: "Packet must be locked before export." },
      { status: 400 },
    );
  }

  if (job.packetChecklist.some((item) => !item.done)) {
    return NextResponse.json(
      { error: "Complete every packet checklist item before export." },
      { status: 400 },
    );
  }

  const result = await exportJobPacket(id);

  if (!result) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json(result, { status: 201 });
}
