import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

import { readJsonFileWithRetry } from "./json-file";
import { rebateStoreRuntimeDir } from "./runtime-paths";
import { resolveAppOrigin } from "./share-links";

const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.modify";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_API_ROOT = "https://gmail.googleapis.com/gmail/v1/users/me";

const runtimeDir = rebateStoreRuntimeDir;
const connectionPath = path.join(runtimeDir, "gmail-oauth.json");
const gmailMockPath = path.join(runtimeDir, "gmail-mock.json");
const localOAuthCredentialsPath = path.join(runtimeDir, "gmail-client-oauth.json");

type StoredGmailConnection = {
  connectedEmail?: string | null;
  refreshToken?: string | null;
  accessToken?: string | null;
  tokenType?: string | null;
  scope?: string[] | null;
  expiryDate?: string | null;
  connectedAt?: string | null;
  lastRefreshedAt?: string | null;
  lastError?: string | null;
};

type StoredLocalOAuthCredentials = {
  clientId?: string | null;
  clientSecret?: string | null;
};

export function normalizeEmailAddress(value: string | null | undefined) {
  return value?.trim().toLowerCase() || "";
}

export type GmailConnection = {
  connectedEmail: string | null;
  refreshToken: string | null;
  accessToken: string | null;
  tokenType: string;
  scope: string[];
  expiryDate: string | null;
  connectedAt: string | null;
  lastRefreshedAt: string | null;
  lastError: string | null;
};

export type GmailConnectionStatus = {
  hasOAuthCredentials: boolean;
  isConnected: boolean;
  connectedEmail: string | null;
  configuredSenderEmail: string | null;
  configuredReplyTo: string | null;
  configuredSendingDomain: string | null;
  senderMatchesConnectedEmail: boolean;
  replyToMatchesConnectedEmail: boolean;
  scopes: string[];
  connectedAt: string | null;
  lastRefreshedAt: string | null;
  lastError: string | null;
  redirectUri: string;
  liveEmailSendReady: boolean;
  brandedSendReady: boolean;
  deliverabilityVerification: "not_checked_in_app" | "configured_unverified";
};

export type GmailMessageSummary = {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  fromEmail: string;
  fromName: string;
  snippet: string;
  unread: boolean;
  internalDate: string;
  openHref: string;
  attachmentCount: number;
  attachments: GmailAttachmentSummary[];
  textBody: string;
};

export type GmailAttachmentSummary = {
  filename: string;
  mimeType: string;
  size: number;
  attachmentId: string;
};

type GmailMessageDetail = {
  id: string;
  threadId: string;
  snippet?: string;
  labelIds?: string[];
  internalDate?: string;
  payload?: {
    mimeType?: string;
    filename?: string;
    body?: {
      size?: number;
      data?: string;
      attachmentId?: string;
    };
    headers?: Array<{ name: string; value: string }>;
    parts?: GmailMessagePart[];
  };
};

type GmailMessagePart = {
  mimeType?: string;
  filename?: string;
  body?: {
    size?: number;
    data?: string;
    attachmentId?: string;
  };
  parts?: GmailMessagePart[];
};

type MockGmailAttachment = GmailAttachmentSummary & {
  data?: string;
};

type MockGmailMessage = GmailMessageSummary & {
  archived?: boolean;
  attachments: MockGmailAttachment[];
};

type MockGmailDraft = {
  id: string;
  to: string;
  subject: string;
  body: string;
  senderName?: string | null;
  senderEmail?: string | null;
  replyTo?: string | null;
  createdAt: string;
};

type MockGmailStore = {
  messages: MockGmailMessage[];
  drafts: MockGmailDraft[];
  sent: MockGmailDraft[];
};

function isGmailMockEnabled() {
  return process.env.REBATEOPS_GMAIL_MOCK === "1";
}

function defaultMockStore(): MockGmailStore {
  return {
    messages: [],
    drafts: [],
    sent: [],
  };
}

async function ensureMockStoreFile() {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(gmailMockPath);
  } catch {
    await fs.writeFile(gmailMockPath, `${JSON.stringify(defaultMockStore(), null, 2)}\n`, "utf8");
  }
}

async function readMockStore() {
  await ensureMockStoreFile();
  return (await readJsonFileWithRetry<MockGmailStore>(gmailMockPath)) ?? defaultMockStore();
}

async function writeMockStore(store: MockGmailStore) {
  await ensureMockStoreFile();
  await fs.writeFile(gmailMockPath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
}

function cloneMockMessage(message: MockGmailMessage): GmailMessageSummary {
  return {
    ...message,
    attachments: message.attachments.map(({ filename, mimeType, size, attachmentId }) => ({
      filename,
      mimeType,
      size,
      attachmentId,
    })),
  };
}

function defaultConnection(): GmailConnection {
  return {
    connectedEmail: null,
    refreshToken: null,
    accessToken: null,
    tokenType: "Bearer",
    scope: [],
    expiryDate: null,
    connectedAt: null,
    lastRefreshedAt: null,
    lastError: null,
  };
}

function normalizeConnection(input: StoredGmailConnection | null | undefined): GmailConnection {
  return {
    connectedEmail: input?.connectedEmail?.trim() || null,
    refreshToken: input?.refreshToken?.trim() || null,
    accessToken: input?.accessToken?.trim() || null,
    tokenType: input?.tokenType?.trim() || "Bearer",
    scope: input?.scope ?? [],
    expiryDate: input?.expiryDate ?? null,
    connectedAt: input?.connectedAt ?? null,
    lastRefreshedAt: input?.lastRefreshedAt ?? null,
    lastError: input?.lastError?.trim() || null,
  };
}

async function ensureConnectionFile() {
  await fs.mkdir(runtimeDir, { recursive: true });

  try {
    await fs.access(connectionPath);
  } catch {
    const seed = defaultConnection();
    await fs.writeFile(connectionPath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
  }
}

async function writeConnection(connection: GmailConnection) {
  await ensureConnectionFile();
  await fs.writeFile(connectionPath, `${JSON.stringify(connection, null, 2)}\n`, "utf8");
}

export async function getGmailConnection() {
  await ensureConnectionFile();
  return normalizeConnection(await readJsonFileWithRetry<StoredGmailConnection>(connectionPath));
}

export async function clearGmailConnection() {
  await writeConnection(defaultConnection());
  return defaultConnection();
}

function getOAuthCredentials() {
  const localCredentials = (() => {
    try {
      if (!fsSync.existsSync(localOAuthCredentialsPath)) {
        return null;
      }

      const contents = fsSync.readFileSync(localOAuthCredentialsPath, "utf8");
      return JSON.parse(contents) as StoredLocalOAuthCredentials;
    } catch {
      return null;
    }
  })();

  return {
    clientId:
      process.env.GOOGLE_CLIENT_ID?.trim() || localCredentials?.clientId?.trim() || "",
    clientSecret:
      process.env.GOOGLE_CLIENT_SECRET?.trim() || localCredentials?.clientSecret?.trim() || "",
  };
}

export function hasGmailOAuthCredentials() {
  const { clientId, clientSecret } = getOAuthCredentials();
  return Boolean(clientId && clientSecret);
}

export function buildGmailRedirectUri(origin?: string | null) {
  return `${resolveAppOrigin(origin)}/api/gmail/oauth/callback`;
}

export function buildGmailConnectionStatus(input: {
  connection: GmailConnection;
  senderEmail?: string | null;
  replyTo?: string | null;
  sendingDomain?: string | null;
  origin?: string | null;
}): GmailConnectionStatus {
  const { connection, senderEmail, replyTo, sendingDomain, origin } = input;
  const sender = senderEmail?.trim() || "";
  const reply = replyTo?.trim() || "";
  const domain = sendingDomain?.trim() || "";
  const connected = Boolean(connection.refreshToken && connection.connectedEmail);
  const connectedEmail = connection.connectedEmail?.trim() || null;
  const senderMatchesConnectedEmail =
    connected && Boolean(sender) && normalizeEmailAddress(sender) === normalizeEmailAddress(connectedEmail);
  const replyToMatchesConnectedEmail =
    connected && Boolean(reply) && normalizeEmailAddress(reply) === normalizeEmailAddress(connectedEmail);
  const configuredCredentials = hasGmailOAuthCredentials();
  const liveEmailSendReady = connected && senderMatchesConnectedEmail && Boolean(reply);
  const brandedSendReady = liveEmailSendReady && Boolean(domain);

  return {
    hasOAuthCredentials: configuredCredentials || connected,
    isConnected: connected,
    connectedEmail,
    configuredSenderEmail: sender || null,
    configuredReplyTo: reply || null,
    configuredSendingDomain: domain || null,
    senderMatchesConnectedEmail,
    replyToMatchesConnectedEmail,
    scopes: connection.scope,
    connectedAt: connection.connectedAt,
    lastRefreshedAt: connection.lastRefreshedAt,
    lastError: connected ? null : connection.lastError,
    redirectUri: buildGmailRedirectUri(origin),
    liveEmailSendReady,
    brandedSendReady,
    deliverabilityVerification:
      senderMatchesConnectedEmail && Boolean(reply) ? "configured_unverified" : "not_checked_in_app",
  };
}

function requireOAuthCredentials() {
  const { clientId, clientSecret } = getOAuthCredentials();

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  return { clientId, clientSecret };
}

export function buildGmailAuthUrl(input: {
  origin?: string | null;
  state: string;
  loginHint?: string | null;
}) {
  const { clientId } = requireOAuthCredentials();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: buildGmailRedirectUri(input.origin),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: GMAIL_SCOPE,
    include_granted_scopes: "true",
    state: input.state,
  });

  if (input.loginHint?.trim()) {
    params.set("login_hint", input.loginHint.trim());
  }

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
  token_type: string;
};

async function exchangeCodeForTokens(code: string, origin?: string | null) {
  const { clientId, clientSecret } = requireOAuthCredentials();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: buildGmailRedirectUri(origin),
      grant_type: "authorization_code",
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Failed to exchange Google OAuth code. ${detail}`.trim());
  }

  return (await response.json()) as TokenResponse;
}

async function refreshAccessTokenInternal(
  refreshToken: string,
): Promise<TokenResponse> {
  const { clientId, clientSecret } = requireOAuthCredentials();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Failed to refresh Gmail token. ${detail}`.trim());
  }

  return (await response.json()) as TokenResponse;
}

function expiresInToIso(expiresInSeconds: number) {
  return new Date(Date.now() + expiresInSeconds * 1000).toISOString();
}

function isTokenFresh(expiryDate: string | null) {
  if (!expiryDate) {
    return false;
  }

  return new Date(expiryDate).getTime() - Date.now() > 60_000;
}

export async function getValidGmailAccessToken() {
  if (isGmailMockEnabled()) {
    return "mock-gmail-access-token";
  }

  const connection = await getGmailConnection();

  if (!connection.refreshToken) {
    throw new Error("Gmail is not connected yet.");
  }

  if (connection.accessToken && isTokenFresh(connection.expiryDate)) {
    return connection.accessToken;
  }

  try {
    const refreshed = await refreshAccessTokenInternal(connection.refreshToken);
    const next = normalizeConnection({
      ...connection,
      accessToken: refreshed.access_token,
      tokenType: refreshed.token_type,
      scope: refreshed.scope.split(" "),
      expiryDate: expiresInToIso(refreshed.expires_in),
      lastRefreshedAt: new Date().toISOString(),
      lastError: "",
    });

    await writeConnection(next);
    return next.accessToken!;
  } catch (error) {
    const next = normalizeConnection({
      ...connection,
      lastError: error instanceof Error ? error.message : "Unknown Gmail refresh error.",
    });
    await writeConnection(next);
    throw error;
  }
}

async function gmailApiFetch<T>(
  pathSuffix: string,
  init?: RequestInit,
): Promise<T> {
  const token = await getValidGmailAccessToken();
  const response = await fetch(`${GMAIL_API_ROOT}${pathSuffix}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gmail API request failed. ${detail}`.trim());
  }

  return (await response.json()) as T;
}

export async function finalizeGmailOAuthConnection(input: {
  code: string;
  origin?: string | null;
}) {
  const existing = await getGmailConnection();
  const tokens = await exchangeCodeForTokens(input.code, input.origin);
  const profile = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: {
      authorization: `Bearer ${tokens.access_token}`,
    },
  });

  if (!profile.ok) {
    const detail = await profile.text();
    throw new Error(`Failed to fetch Gmail profile. ${detail}`.trim());
  }

  const profilePayload = (await profile.json()) as { emailAddress?: string };
  const next = normalizeConnection({
    connectedEmail: profilePayload.emailAddress,
    refreshToken: tokens.refresh_token || existing.refreshToken || undefined,
    accessToken: tokens.access_token,
    tokenType: tokens.token_type,
    scope: tokens.scope.split(" "),
    expiryDate: expiresInToIso(tokens.expires_in),
    connectedAt: existing.connectedAt || new Date().toISOString(),
    lastRefreshedAt: new Date().toISOString(),
    lastError: "",
  });

  await writeConnection(next);
  return next;
}

function getHeaderValue(headers: Array<{ name: string; value: string }> | undefined, name: string) {
  return headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value || "";
}

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${padding}`, "base64");
}

function decodeBodyText(value?: string) {
  if (!value) {
    return "";
  }

  return decodeBase64Url(value).toString("utf8");
}

function stripHtml(value: string) {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmailAddress(value: string) {
  const match = value.match(/<([^>]+)>/);
  return (match?.[1] || value).trim().toLowerCase();
}

function extractDisplayName(value: string) {
  const name = value.replace(/<[^>]+>/g, "").replace(/"/g, "").trim();
  return name || extractEmailAddress(value);
}

function collectMessageParts(
  part: GmailMessagePart | undefined,
  collector: {
    plainText: string[];
    htmlText: string[];
    attachments: GmailAttachmentSummary[];
  },
) {
  if (!part) {
    return;
  }

  const mimeType = part.mimeType?.toLowerCase() || "";

  if (mimeType === "text/plain" && part.body?.data) {
    collector.plainText.push(decodeBodyText(part.body.data));
  }

  if (mimeType === "text/html" && part.body?.data) {
    collector.htmlText.push(stripHtml(decodeBodyText(part.body.data)));
  }

  if (part.filename && part.body?.attachmentId) {
    collector.attachments.push({
      filename: part.filename,
      mimeType: part.mimeType || "application/octet-stream",
      size: part.body.size || 0,
      attachmentId: part.body.attachmentId,
    });
  }

  for (const child of part.parts ?? []) {
    collectMessageParts(child, collector);
  }
}

function buildMessageSummary(message: GmailMessageDetail) {
  const labelIds = message.labelIds ?? [];
  const from = getHeaderValue(message.payload?.headers, "From") || "Unknown sender";
  const collector = {
    plainText: [] as string[],
    htmlText: [] as string[],
    attachments: [] as GmailAttachmentSummary[],
  };

  collectMessageParts(message.payload, collector);

  const textBody =
    collector.plainText.join("\n\n").trim() ||
    collector.htmlText.join("\n\n").trim() ||
    message.snippet ||
    "";

  return {
    id: message.id,
    threadId: message.threadId,
    subject: getHeaderValue(message.payload?.headers, "Subject") || "(No subject)",
    from,
    fromEmail: extractEmailAddress(from),
    fromName: extractDisplayName(from),
    snippet: message.snippet || "",
    unread: labelIds.includes("UNREAD"),
    internalDate: new Date(Number(message.internalDate ?? Date.now())).toISOString(),
    openHref: `https://mail.google.com/mail/u/0/#inbox/${message.threadId}`,
    attachmentCount: collector.attachments.length,
    attachments: collector.attachments,
    textBody,
  } satisfies GmailMessageSummary;
}

export async function listGmailInboxMessages(options?: {
  maxResults?: number;
  unreadOnly?: boolean;
}) {
  if (isGmailMockEnabled()) {
    const maxResults = options?.maxResults ?? 12;
    const unreadOnly = options?.unreadOnly ?? true;
    const store = await readMockStore();

    return store.messages
      .filter((message) => !message.archived)
      .filter((message) => (unreadOnly ? message.unread : true))
      .sort((left, right) => new Date(right.internalDate).getTime() - new Date(left.internalDate).getTime())
      .slice(0, maxResults)
      .map(cloneMockMessage);
  }

  const maxResults = options?.maxResults ?? 12;
  const unreadOnly = options?.unreadOnly ?? true;
  const search = new URLSearchParams({
    maxResults: String(maxResults),
    includeSpamTrash: "false",
  });

  if (unreadOnly) {
    search.set("labelIds", "UNREAD");
    search.set("q", "in:inbox");
  } else {
    search.set("q", "in:inbox");
  }

  const listing = await gmailApiFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    `/messages?${search.toString()}`,
  );
  const messages = listing.messages ?? [];

  const detailed = await Promise.all(
    messages.map((message) =>
      gmailApiFetch<GmailMessageDetail>(
        `/messages/${message.id}?format=full`,
      ),
    ),
  );

  return detailed.map(buildMessageSummary);
}

export async function getGmailMessageSummary(messageId: string) {
  if (isGmailMockEnabled()) {
    const store = await readMockStore();
    const message = store.messages.find((candidate) => candidate.id === messageId) as
      | MockGmailMessage
      | undefined;

    if (!message) {
      throw new Error("Mock Gmail message not found.");
    }

    return cloneMockMessage(message);
  }

  const detail = await gmailApiFetch<GmailMessageDetail>(`/messages/${messageId}?format=full`);
  return buildMessageSummary(detail);
}

export async function markGmailMessageRead(messageId: string) {
  if (isGmailMockEnabled()) {
    const store = await readMockStore();
    const index = store.messages.findIndex((candidate) => candidate.id === messageId);

    if (index === -1) {
      throw new Error("Mock Gmail message not found.");
    }

    store.messages[index] = {
      ...store.messages[index],
      unread: false,
    };
    await writeMockStore(store);
    return { id: messageId, unread: false };
  }

  return gmailApiFetch(`/messages/${messageId}/modify`, {
    method: "POST",
    body: JSON.stringify({
      removeLabelIds: ["UNREAD"],
    }),
  });
}

export async function archiveGmailMessage(messageId: string) {
  if (isGmailMockEnabled()) {
    const store = await readMockStore();
    const index = store.messages.findIndex((candidate) => candidate.id === messageId);

    if (index === -1) {
      throw new Error("Mock Gmail message not found.");
    }

    store.messages[index] = {
      ...store.messages[index],
      unread: false,
      archived: true,
    };
    await writeMockStore(store);
    return { id: messageId, archived: true };
  }

  return gmailApiFetch(`/messages/${messageId}/modify`, {
    method: "POST",
    body: JSON.stringify({
      removeLabelIds: ["INBOX", "UNREAD"],
    }),
  });
}

export async function downloadGmailMessageAttachments(
  messageId: string,
  destinationDir: string,
) {
  if (isGmailMockEnabled()) {
    const store = await readMockStore();
    const message = store.messages.find((candidate) => candidate.id === messageId);

    if (!message) {
      throw new Error("Mock Gmail message not found.");
    }

    await fs.mkdir(destinationDir, { recursive: true });

    const attachments = message.attachments as MockGmailAttachment[];
    const savedFiles = await Promise.all(
      attachments.map(async (attachment, index) => {
        const fileBuffer = attachment.data
          ? Buffer.from(attachment.data, "base64")
          : Buffer.alloc(0);
        const safeName =
          attachment.filename.replace(/[^a-zA-Z0-9._-]+/g, "-") || `attachment-${index + 1}`;
        const storedPath = path.join(destinationDir, `${index + 1}-${safeName}`);
        await fs.writeFile(storedPath, fileBuffer);
        return {
          filename: attachment.filename,
          mimeType: attachment.mimeType,
          storedPath,
          size: fileBuffer.length,
        };
      }),
    );

    return {
      message: cloneMockMessage(message),
      savedFiles,
    };
  }

  const detail = await gmailApiFetch<GmailMessageDetail>(`/messages/${messageId}?format=full`);
  const summary = buildMessageSummary(detail);

  await fs.mkdir(destinationDir, { recursive: true });

  const savedFiles = await Promise.all(
    summary.attachments.map(async (attachment, index) => {
      const payload = await gmailApiFetch<{ data?: string }>(
        `/messages/${messageId}/attachments/${attachment.attachmentId}`,
      );
      const fileBuffer = payload.data ? decodeBase64Url(payload.data) : Buffer.alloc(0);
      const safeName = attachment.filename.replace(/[^a-zA-Z0-9._-]+/g, "-") || `attachment-${index + 1}`;
      const storedPath = path.join(destinationDir, `${index + 1}-${safeName}`);
      await fs.writeFile(storedPath, fileBuffer);
      return {
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        storedPath,
        size: fileBuffer.length,
      };
    }),
  );

  return {
    message: summary,
    savedFiles,
  };
}

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export async function sendEmailViaGmail(input: {
  to: string;
  subject: string;
  body: string;
  senderName?: string | null;
  senderEmail?: string | null;
  replyTo?: string | null;
}) {
  if (isGmailMockEnabled()) {
    const store = await readMockStore();
    const id = `mock-sent-${Date.now()}`;
    const threadId = `mock-thread-${Date.now()}`;
    store.sent.push({
      id,
      to: input.to,
      subject: input.subject,
      body: input.body,
      senderName: input.senderName,
      senderEmail: input.senderEmail,
      replyTo: input.replyTo,
      createdAt: new Date().toISOString(),
    });
    await writeMockStore(store);
    return { id, threadId };
  }

  const lines = [
    input.senderName?.trim() || input.senderEmail?.trim()
      ? `From: ${(input.senderName?.trim() || input.senderEmail?.trim())}${input.senderEmail?.trim() ? ` <${input.senderEmail.trim()}>` : ""}`
      : "",
    `To: ${input.to.trim()}`,
    input.replyTo?.trim() ? `Reply-To: ${input.replyTo.trim()}` : "",
    `Subject: ${input.subject.trim()}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    input.body,
  ].filter(Boolean);

  return gmailApiFetch<{ id: string; threadId: string }>("/messages/send", {
    method: "POST",
    body: JSON.stringify({
      raw: encodeBase64Url(lines.join("\r\n")),
    }),
  });
}

export async function createEmailDraftViaGmail(input: {
  to: string;
  subject: string;
  body: string;
  senderName?: string | null;
  senderEmail?: string | null;
  replyTo?: string | null;
}) {
  if (isGmailMockEnabled()) {
    const store = await readMockStore();
    const draftId = `mock-draft-${Date.now()}`;
    const messageId = `mock-draft-message-${Date.now()}`;
    const threadId = `mock-draft-thread-${Date.now()}`;

    store.drafts.push({
      id: draftId,
      to: input.to,
      subject: input.subject,
      body: input.body,
      senderName: input.senderName,
      senderEmail: input.senderEmail,
      replyTo: input.replyTo,
      createdAt: new Date().toISOString(),
    });
    await writeMockStore(store);
    return { id: draftId, message: { id: messageId, threadId } };
  }

  const lines = [
    input.senderName?.trim() || input.senderEmail?.trim()
      ? `From: ${(input.senderName?.trim() || input.senderEmail?.trim())}${input.senderEmail?.trim() ? ` <${input.senderEmail.trim()}>` : ""}`
      : "",
    `To: ${input.to.trim()}`,
    input.replyTo?.trim() ? `Reply-To: ${input.replyTo.trim()}` : "",
    `Subject: ${input.subject.trim()}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    input.body,
  ].filter(Boolean);

  return gmailApiFetch<{ id: string; message: { id: string; threadId: string } }>("/drafts", {
    method: "POST",
    body: JSON.stringify({
      message: {
        raw: encodeBase64Url(lines.join("\r\n")),
      },
    }),
  });
}
