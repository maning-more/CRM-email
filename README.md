# Email Connect App

React + Node/Express app that reproduces your wizard screenshot:
**Step 1: pick a provider (Google / Microsoft / Zoho / Yahoo / Other)** →
**Step 2: OAuth sign-in (Google/Microsoft) or app-password (Zoho/Yahoo/Other)** →
**Inbox: Received + Sent messages, and send new mail.**

```
email-connect-app/
  backend/     Express API: OAuth, IMAP/SMTP, session storage
  frontend/    React (Vite) wizard + inbox UI
```

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Fill in `.env`:

- **ENCRYPTION_KEY** — generate with:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- **Gmail**: create OAuth credentials at console.cloud.google.com → APIs & Services → Credentials.
  Add redirect URI `http://localhost:5000/api/auth/gmail/callback`. While developing, keep the
  OAuth consent screen in "Testing" and add your own Gmail as a test user — this avoids Google's
  verification process (the `gmail.readonly` / `gmail.send` scopes are otherwise "Restricted").
- **Outlook**: register an app at portal.azure.com → App registrations. Add redirect URI
  `http://localhost:5000/api/auth/outlook/callback` and enable `Mail.Read` / `Mail.Send` /
  `offline_access` under API permissions. Create a client secret.
- **Zoho**: register a "Server-based Application" at api-console.zoho.com. Add redirect URI
  `http://localhost:5000/api/auth/zoho/callback`. Set `ZOHO_ACCOUNTS_BASE` to match your data
  center (`.com`, `.eu`, `.in`, `.com.au`, `.jp`) — using the wrong one is the most common cause
  of "invalid client" errors. Scopes used: `ZohoMail.accounts.READ`, `ZohoMail.folders.READ`,
  `ZohoMail.messages.ALL`.
- Yahoo / Other need no setup here — users generate an **app password** from their provider's
  account security settings and enter it in the wizard.

```bash
npm run dev
```

## 2. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open **http://localhost:5173**.

## How it works

- **Home** → "Connect Email" → **/connect** wizard (step 1: provider grid, matches your screenshot).
- **Gmail / Microsoft / Zoho** → step 2 shows "Continue with Google/Microsoft/Zoho" → full-page
  redirect to the provider's real OAuth consent screen → backend exchanges the code for tokens
  (Zoho also resolves your `accountId` via `/api/accounts`) → session cookie stores the connected
  account → redirect to **/inbox**.
- **Yahoo / Other** → step 2 shows an email + app-password form (Other also asks for IMAP/SMTP
  host+port) → backend opens a real IMAP connection to verify the credentials before saving them
  (encrypted with AES-256-GCM) → redirect to **/inbox**.
- **/inbox** → tabs for Received / Sent, backend fetches live from Gmail API / Microsoft Graph /
  Zoho Mail API / IMAP depending on which provider is connected.

## Production notes (things to change before shipping to real clients)

1. **Storage**: accounts currently live in an in-memory `Map` keyed by session id (`backend/store.js`).
   Swap this for a real table, e.g. MySQL:
   `accounts(id, user_id, provider, email, access_token_enc, refresh_token_enc, app_password_enc, imap_host, imap_port, smtp_host, smtp_port, created_at)`.
   Keep using the same AES-256-GCM `encrypt`/`decrypt` helpers for anything secret.
2. **Sessions**: swap the default in-memory `express-session` store for `connect-redis` or a DB-backed
   store so sessions survive server restarts and scale across instances.
3. **HTTPS**: set `cookie.secure = true` and serve everything over HTTPS in production.
4. **Google verification**: once you go over 100 test users or want to remove the "unverified app"
   warning, submit the OAuth consent screen for verification.
5. **Rate limits / retries**: add basic retry/backoff around Gmail/Graph/IMAP calls for production
   reliability.
