export function resolveAppOrigin(origin?: string | null) {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;

  if (configured) {
    if (configured.startsWith("http://") || configured.startsWith("https://")) {
      return configured;
    }

    return `https://${configured}`;
  }

  if (origin) {
    return origin;
  }

  return "http://localhost:3000";
}

export function buildShareUrl(token: string, origin?: string | null) {
  return `${resolveAppOrigin(origin)}/share/${token}`;
}
