import { NextResponse } from "next/server";
import { z } from "zod";

import { validateArtifactPayload } from "@/lib/artifact-validation";

export const dynamic = "force-dynamic";

const artifactValidationSchema = z.object({
  kind: z.enum(["document", "job", "packet"]),
  payload: z.unknown(),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = artifactValidationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { valid: false, errors: ["Invalid artifact validation payload."] },
      { status: 400 },
    );
  }

  const result = await validateArtifactPayload(parsed.data.kind, parsed.data.payload);

  return NextResponse.json(result, {
    status: result.valid ? 200 : 422,
  });
}
