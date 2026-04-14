import type { EvaluatedJobRecord } from "./rebate-records";

export type QueuePriority = "critical" | "high" | "medium" | "low";

export type ReviewQueueItem = {
  jobId: string;
  contractor: string;
  customer: string;
  status: string;
  packetState: EvaluatedJobRecord["packetState"];
  priority: QueuePriority;
  reason: string;
  recommendedAction: string;
  owner: "office" | "tech" | "homeowner" | "utility" | "internal";
  assignee: string;
  team: EvaluatedJobRecord["ownership"]["team"];
  nextTouchAt: string;
  slaState: EvaluatedJobRecord["slaState"];
  needsOutreach: boolean;
  readyToSend: boolean;
  dueLabel: string;
};

function mapOwner(owner: EvaluatedJobRecord["missingItems"][number]["owner"]): ReviewQueueItem["owner"] {
  if (owner === "office" || owner === "tech" || owner === "homeowner" || owner === "utility") {
    return owner;
  }

  return "internal";
}

function derivePriority(job: EvaluatedJobRecord): QueuePriority {
  if (job.slaState === "overdue" && job.status !== "ready_for_packet") {
    return "critical";
  }

  if (job.status === "needs_correction") {
    return "critical";
  }

  if (job.slaState === "due_soon") {
    return "high";
  }

  if (job.status === "identity_mismatch" || job.status === "invoice_incomplete") {
    return "high";
  }

  if (job.status === "awaiting_docs") {
    return "medium";
  }

  return "low";
}

function deriveRecommendedAction(job: EvaluatedJobRecord): string {
  if (job.status === "needs_correction") {
    return "Respond to the correction loop first and collect the missing authorization or support doc today.";
  }

  if (job.status === "identity_mismatch") {
    return "Verify the utility-bill account-holder and address match before packet assembly moves forward.";
  }

  if (job.status === "invoice_incomplete") {
    return "Repair the invoice and installer details before the office wastes time on packet assembly.";
  }

  if (job.status === "awaiting_docs") {
    return "Request the highest-severity missing document and keep the homeowner or office on a short follow-up loop.";
  }

  return "Move the packet into human review and assembly while it is still clean.";
}

function deriveDueLabel(job: EvaluatedJobRecord): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(job.ownership.nextTouchAt));
}

export function deriveReviewQueue(jobs: EvaluatedJobRecord[]): ReviewQueueItem[] {
  return jobs
    .map((job) => {
      const firstMissing = job.missingItems[0];

      return {
        jobId: job.id,
        contractor: job.contractor,
        customer: job.customer,
        status: job.status,
        packetState: job.packetState,
        priority: derivePriority(job),
        reason: firstMissing ? firstMissing.label : job.blocker,
        recommendedAction: deriveRecommendedAction(job),
        owner: firstMissing ? mapOwner(firstMissing.owner) : "internal",
        assignee: job.ownership.assignedTo,
        team: job.ownership.team,
        nextTouchAt: job.ownership.nextTouchAt,
        slaState: job.slaState,
        needsOutreach: job.needsOutreach,
        readyToSend: job.communications.some(
          (entry) => entry.direction === "outbound" && entry.sendState === "ready",
        ),
        dueLabel: deriveDueLabel(job),
      };
    })
    .sort((left, right) => {
      const priorityOrder: QueuePriority[] = ["critical", "high", "medium", "low"];
      const priorityDelta =
        priorityOrder.indexOf(left.priority) - priorityOrder.indexOf(right.priority);

      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return new Date(left.nextTouchAt).getTime() - new Date(right.nextTouchAt).getTime();
    });
}

export function summarizeQueue(queue: ReviewQueueItem[]) {
  return [
    {
      label: "Critical",
      value: queue.filter((item) => item.priority === "critical").length.toString(),
    },
    {
      label: "High",
      value: queue.filter((item) => item.priority === "high").length.toString(),
    },
    {
      label: "Medium",
      value: queue.filter((item) => item.priority === "medium").length.toString(),
    },
    {
      label: "Low",
      value: queue.filter((item) => item.priority === "low").length.toString(),
    },
  ] as const;
}
