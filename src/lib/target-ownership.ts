export const TARGET_INTERNAL_OWNER_PLACEHOLDER = "Founder desk";

const placeholderSenderNames = new Set([
  TARGET_INTERNAL_OWNER_PLACEHOLDER.toLowerCase(),
  "rebateops pilot desk",
  "rebateops operations",
]);

export function isPlaceholderInternalOwner(value?: string | null) {
  return (value ?? "").trim().toLowerCase() === TARGET_INTERNAL_OWNER_PLACEHOLDER.toLowerCase();
}

export function isPlaceholderSenderName(value?: string | null) {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized.length > 0 && placeholderSenderNames.has(normalized);
}

export function getEditableInternalOwner(value?: string | null) {
  return isPlaceholderInternalOwner(value) ? "" : value?.trim() ?? "";
}

export function getDisplayInternalOwner(value?: string | null) {
  const normalized = value?.trim();
  if (!normalized || isPlaceholderInternalOwner(normalized)) {
    return "Unassigned";
  }

  return normalized;
}

export function getPreferredTargetSenderName(
  preferredSenderName?: string | null,
  internalOwner?: string | null,
) {
  const preferred = preferredSenderName?.trim();
  if (preferred && !isPlaceholderSenderName(preferred)) {
    return preferred;
  }

  const owner = internalOwner?.trim();
  if (owner && !isPlaceholderInternalOwner(owner)) {
    return owner;
  }

  return "Cameron Sprenger";
}
