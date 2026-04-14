import { NextResponse } from "next/server";

import { buildRouteWarning } from "@/lib/contact-quality";
import { listTargets } from "@/lib/target-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const targets = await listTargets();

  return NextResponse.json({
    targets: targets.map((target) => {
      const routeState = buildRouteWarning(target.contacts);

      return {
        targetId: target.id,
        targetName: target.name,
        preferredRecommendation: routeState.routeRecommendation,
        routeWarning: routeState.routeWarning,
        contacts: target.contacts.map((contact) => ({
          id: contact.id,
          name: contact.name,
          role: contact.role,
          email: contact.email,
          phone: contact.phone,
          contactQuality: contact.contactQuality,
        })),
      };
    }),
  });
}
