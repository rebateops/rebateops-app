function isHttpUrl(value: string) {
  return /^https?:\/\//i.test(value.trim());
}

function isEmailLike(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function getTargetSourceHref(source: string) {
  const normalized = source.trim();

  if (isHttpUrl(normalized)) {
    return normalized;
  }

  if (isEmailLike(normalized)) {
    return `mailto:${normalized}`;
  }

  return normalized;
}

export function getTargetSourceLabel(source: string) {
  if (isHttpUrl(source)) {
    return "Open source page";
  }

  if (isEmailLike(source)) {
    return "Open lead email";
  }

  return "Open source";
}
