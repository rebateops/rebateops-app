export function getAutomationRunnerToken() {
  return process.env.REBATEOPS_AUTOMATION_TOKEN?.trim() || "";
}

export function hasValidAutomationRunnerBearer(
  authorizationHeader?: string | null,
) {
  const token = getAutomationRunnerToken();

  if (!token || !authorizationHeader?.startsWith("Bearer ")) {
    return false;
  }

  return authorizationHeader.slice("Bearer ".length).trim() === token;
}

export function assertAutomationRunnerAuthorized(
  authorizationHeader?: string | null,
) {
  if (!getAutomationRunnerToken()) {
    throw new Error(
      "REBATEOPS_AUTOMATION_TOKEN is not configured, so hosted automation calls are disabled.",
    );
  }

  if (!hasValidAutomationRunnerBearer(authorizationHeader)) {
    throw new Error("Automation runner authorization failed.");
  }
}
