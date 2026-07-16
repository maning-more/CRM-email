const { google } = require("googleapis");

function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

// gmail.readonly + gmail.send are enough to list/read + send mail without
// requesting the full mailbox scope. These are still "restricted" scopes
// for the Google verification process once you go past 100 test users --
// keep the OAuth consent screen in Testing mode with test users added
// while you build, and only submit for verification when you're ready
// to ship to real clients.
const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
];

function getAuthUrl(state) {
  const oauth2Client = getOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: "offline", // needed to receive a refresh_token
    prompt: "consent", // force refresh_token on every connect
    scope: SCOPES,
    state,
  });
}

async function exchangeCodeForTokens(code) {
  const oauth2Client = getOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);
  const oauth2 = google.oauth2({ auth: oauth2Client, version: "v2" });
  const { data: profile } = await oauth2.userinfo.get();
  return { tokens, email: profile.email };
}

function clientFromTokens(tokens) {
  const oauth2Client = getOAuthClient();
  oauth2Client.setCredentials(tokens);
  return oauth2Client;
}

function decodeHeader(headers, name) {
  const h = headers.find((x) => x.name.toLowerCase() === name.toLowerCase());
  return h ? h.value : "";
}

async function listMessages(tokens, { type = "inbox", maxResults = 20 } = {}) {
  const auth = clientFromTokens(tokens);
  const gmail = google.gmail({ version: "v1", auth });
  const q = type === "sent" ? "in:sent" : "in:inbox";

  const { data } = await gmail.users.messages.list({
    userId: "me",
    q,
    maxResults,
  });

  if (!data.messages) return [];

  const detailed = await Promise.all(
    data.messages.map(async (m) => {
      const { data: msg } = await gmail.users.messages.get({
        userId: "me",
        id: m.id,
        format: "metadata",
        metadataHeaders: ["Subject", "From", "To", "Date"],
      });
      const headers = msg.payload.headers;
      return {
        id: msg.id,
        subject: decodeHeader(headers, "Subject") || "(no subject)",
        from: decodeHeader(headers, "From"),
        to: decodeHeader(headers, "To"),
        date: decodeHeader(headers, "Date"),
        snippet: msg.snippet,
      };
    })
  );

  return detailed;
}

async function sendMessage(tokens, { to, subject, body }) {
  const auth = clientFromTokens(tokens);
  const gmail = google.gmail({ version: "v1", auth });

  const raw = Buffer.from(
    `To: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}`
  )
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
}

module.exports = { getAuthUrl, exchangeCodeForTokens, listMessages, sendMessage };
