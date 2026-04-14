import type { FounderDigest } from "@/lib/automation-state";

function renderAlertLine(alert: FounderDigest["urgentAlerts"][number]) {
  return `${alert.severity.toUpperCase()}: ${alert.message}${alert.detail ? ` (${alert.detail})` : ""}`;
}

export function buildFounderDigestEmail(digest: FounderDigest) {
  const subject = `RebateOps daily digest · ${digest.date}`;
  const lines = [
    `Daily RebateOps digest for ${digest.date}`,
    "",
    `Replies received: ${digest.repliesReceived}`,
    `Packet examples imported: ${digest.packetExamplesImported}`,
    `Follow-ups prepared: ${digest.followupsPreparedToday}`,
    `Follow-ups suppressed: ${digest.followupsSuppressedToday}`,
    `Jobs awaiting proof decision: ${digest.jobsAwaitingProofDecision}`,
    `Scheduled sends due today: ${digest.scheduledSendsDueToday}`,
    `Sends completed today: ${digest.sendsCompletedToday}`,
    `Sends failed today: ${digest.sendsFailedToday}`,
    `Approval queue count: ${digest.approvalQueueCount}`,
    "",
    "Urgent alerts:",
    ...(digest.urgentAlerts.length > 0
      ? digest.urgentAlerts.map((alert) => `- ${renderAlertLine(alert)}`)
      : ["- none"]),
    "",
    "Stale approvals:",
    ...(digest.staleApprovals.length > 0
      ? digest.staleApprovals.map(
          (approval) => `- ${approval.summary} (${approval.ageHours}h waiting)`,
        )
      : ["- none"]),
    "",
    "Suppressed follow-ups:",
    ...(digest.suppressedFollowups.length > 0
      ? digest.suppressedFollowups.map(
          (item) => `- ${item.targetName}: ${item.reason}`,
        )
      : ["- none"]),
    "",
    "Jobs needing attention:",
    ...(digest.jobsNeedingAttention.length > 0
      ? digest.jobsNeedingAttention.map(
          (job) =>
            `- ${job.customer}: ${job.reason}${job.assignedTo ? ` (owner: ${job.assignedTo}` : ""}${job.nextTouchAt ? `${job.assignedTo ? " · " : " ("}next touch ${job.nextTouchAt}` : ""}${job.assignedTo || job.nextTouchAt ? ")" : ""}`,
        )
      : ["- none"]),
  ];

  if ((digest.learningRecommendations ?? []).length > 0) {
    lines.push(
      "",
      "Learning recommendations:",
      ...(digest.learningRecommendations ?? []).map((recommendation) => `- ${recommendation}`),
    );
  }

  if (digest.latestAgentAudit) {
    lines.push(
      "",
      `Latest automation audit: ${digest.latestAgentAudit.generatedAt}`,
      digest.latestAgentAudit.summary.split("\n").slice(0, 6).join("\n"),
    );
  }

  lines.push("", "Open /ops/automation for the full board.");

  return {
    subject,
    body: lines.join("\n"),
  };
}
