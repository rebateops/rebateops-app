import { listAutomationEvents } from "@/lib/automation-state";
import { listTargets } from "@/lib/target-store";

export type LearningSnapshot = {
  id: string;
  generatedAt: string;
  windowLabel: string;
  funnel: {
    sent: number;
    replied: number;
    interested: number;
    packetExamplesReceived: number;
    wrongContact: number;
    notFit: number;
    pilotClosed: number;
  };
  breakdowns: {
    routeQuality: Record<string, { sent: number; replies: number }>;
    replyCategory: Record<string, number>;
    sendWindow: Record<string, { sent: number; replies: number }>;
    template: Record<string, { sent: number; replies: number }>;
  };
  recommendations: string[];
};

function categorizeSendWindow(at: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    hour12: false,
  });
  const hour = Number.parseInt(formatter.format(new Date(at)), 10);

  if (hour < 9) {
    return "before_9";
  }
  if (hour < 11) {
    return "9_to_11";
  }
  if (hour < 14) {
    return "11_to_14";
  }
  return "after_14";
}

function increment(map: Record<string, number>, key: string) {
  map[key] = (map[key] ?? 0) + 1;
}

function incrementPair(
  map: Record<string, { sent: number; replies: number }>,
  key: string,
  field: "sent" | "replies",
) {
  map[key] = map[key] ?? { sent: 0, replies: 0 };
  map[key][field] += 1;
}

function buildRecommendations(snapshot: LearningSnapshot) {
  const recommendations: string[] = [];
  const namedStrong = snapshot.breakdowns.routeQuality.strong?.replies ?? 0;
  const riskyReplies = snapshot.breakdowns.routeQuality.risky?.replies ?? 0;

  if (namedStrong > riskyReplies) {
    recommendations.push("Named or strong contact routes are outperforming risky routes. Keep preferring named humans over generic inboxes.");
  }

  if (
    (snapshot.breakdowns.sendWindow["9_to_11"]?.replies ?? 0) >
    (snapshot.breakdowns.sendWindow["after_14"]?.replies ?? 0)
  ) {
    recommendations.push("Morning sends are producing more replies than later windows. Keep first-wave sends concentrated between 9:00 and 11:00 AM Central.");
  }

  if (
    (snapshot.breakdowns.template.prospect_packet_examples_request?.replies ?? 0) >=
    (snapshot.breakdowns.template.prospect_send_checklist?.replies ?? 0)
  ) {
    recommendations.push("The packet-review ask is holding up at least as well as checklist-first outreach. Keep the narrower packet-review CTA as the lead ask.");
  }

  if (recommendations.length === 0) {
    recommendations.push("Keep collecting launch data. There is not enough divergence yet to justify a routing or copy change.");
  }

  return recommendations;
}

export async function generateLearningSnapshot(): Promise<LearningSnapshot> {
  const [events, targets] = await Promise.all([listAutomationEvents(), listTargets()]);
  const generatedAt = new Date().toISOString();
  const funnel = {
    sent: 0,
    replied: 0,
    interested: 0,
    packetExamplesReceived: 0,
    wrongContact: 0,
    notFit: 0,
    pilotClosed: targets.filter((target) => target.stage === "pilot").length,
  };
  const breakdowns: LearningSnapshot["breakdowns"] = {
    routeQuality: {},
    replyCategory: {},
    sendWindow: {},
    template: {},
  };

  for (const target of targets) {
    for (const communication of target.communications ?? []) {
      if (communication.direction === "outbound" && communication.channel === "email") {
        if (communication.sendState === "sent") {
          funnel.sent += 1;
          incrementPair(
            breakdowns.sendWindow,
            categorizeSendWindow(communication.at),
            "sent",
          );
          incrementPair(
            breakdowns.routeQuality,
            target.contacts.find(
              (contact) =>
                contact.email?.trim().toLowerCase() ===
                communication.recipientEndpoint?.trim().toLowerCase(),
            )?.contactQuality?.quality ?? "unknown",
            "sent",
          );
          incrementPair(
            breakdowns.template,
            communication.templateId ?? "manual_template",
            "sent",
          );
        }
      }

      if (communication.direction === "inbound") {
        funnel.replied += 1;
        increment(
          breakdowns.replyCategory,
          target.latestReplyCategory ?? "unknown",
        );
      }
    }

    if (target.latestReplyCategory === "interested") {
      funnel.interested += 1;
    }
    if (target.latestReplyCategory === "packet_examples") {
      funnel.packetExamplesReceived += 1;
    }
    if (target.latestReplyCategory === "wrong_contact") {
      funnel.wrongContact += 1;
    }
    if (target.latestReplyCategory === "not_interested") {
      funnel.notFit += 1;
    }
  }

  for (const event of events) {
    if (event.type === "reply_autopilot" && event.status !== "blocked") {
      if (event.pilotLikelihood) {
        increment(breakdowns.replyCategory, event.pilotLikelihood);
      }
      if (event.targetRouteQuality) {
        incrementPair(breakdowns.routeQuality, event.targetRouteQuality, "replies");
      }
      if (event.templateId) {
        incrementPair(breakdowns.template, event.templateId, "replies");
      }
    }
  }

  const snapshot: LearningSnapshot = {
    id: `learning-${generatedAt.slice(0, 10)}`,
    generatedAt,
    windowLabel: "all_time_to_date",
    funnel,
    breakdowns,
    recommendations: [],
  };
  snapshot.recommendations = buildRecommendations(snapshot);
  return snapshot;
}
