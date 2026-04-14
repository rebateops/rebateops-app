# Gmail Integration

RebateOps now supports a local Gmail OAuth connection for pilot email work.

What this unlocks:

- connect the active RebateOps Gmail inbox with one browser consent flow
- send email rows from `/ops/outbound` directly through Gmail
- preview and triage inbox threads from `/ops/outbound/inbox`
- keep refresh-token state in the local runtime instead of the repo

## Current state

- active connected inbox: `hello@rebateops.co`
- fallback/admin inbox: `rebateops@gmail.com`
- sending domain: `rebateops.co`
- deliverability verification is still a separate manual step

## Required environment variables

Add these before starting the app:

```bash
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
APP_URL=http://localhost:3023
NEXT_PUBLIC_APP_URL=http://localhost:3023
```

Use the same public origin for `APP_URL` and `NEXT_PUBLIC_APP_URL`.

## One-time Google setup

1. Create a Google Cloud project.
2. Enable the Gmail API.
3. Create an OAuth client for a web application.
4. Add the app callback URL:

```text
http://localhost:3023/api/gmail/oauth/callback
```

5. Put the client ID and client secret in the app environment.
6. Start the app and open `/ops/outbound/settings`.
7. Click `Connect Gmail` and approve access for the active sender inbox.

Use the active sender inbox, currently `hello@rebateops.co`.

## Runtime storage

The Gmail token state is stored locally in:

```text
runtime/rebate-store/gmail-oauth.json
```

That file is runtime state only. It should not be committed or copied into docs.

## Current scope

The Gmail integration is intentionally narrow:

- read inbox state
- mark a message read
- archive a message
- send prepared outbound email rows

It does not yet:

- auto-reply
- sync contacts into Gmail
- create labels
- run background inbox polling

## Operator flow

- Configure sender identity in `/ops/outbound/settings`
- Connect Gmail from the same settings page
- Review queue items in `/ops/outbound`
- Use `Send with Gmail` on email rows
- Review incoming threads in `/ops/outbound/inbox`

## Mailbox verification after cutover

OAuth and sender settings are not the full deliverability story. After the cutover:

1. confirm `SPF`
2. confirm `DKIM`
3. confirm `DMARC`
4. send one live internal message and inspect the headers
5. record the result in [mailbox-readiness-runbook.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/mailbox-readiness-runbook.md)

The full operator checklist is in [email-cutover-checklist.md](/Users/cameronsprenger/Desktop/Project%20Explore/nightshift/docs/email-cutover-checklist.md).

## Safety notes

- Gmail passwords are not stored in RebateOps.
- The integration uses OAuth with a locally stored refresh token.
- If the token is revoked or expires, reconnect from `/ops/outbound/settings`.
