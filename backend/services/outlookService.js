const axios = require("axios");

const TENANT = process.env.MS_TENANT || "common";
const AUTH_BASE = `https://login.microsoftonline.com/${TENANT}/oauth2/v2.0`;
const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

const SCOPES = [
  "offline_access",
  "openid",
  "email",
  "Mail.Read",
  "Mail.Send",
].join(" ");

function getAuthUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.MS_CLIENT_ID,
    response_type: "code",
    redirect_uri: process.env.MS_REDIRECT_URI,
    response_mode: "query",
    scope: SCOPES,
    state,
  });
  return `${AUTH_BASE}/authorize?${params.toString()}`;
}

async function exchangeCodeForTokens(code) {
  const params = new URLSearchParams({
    client_id: process.env.MS_CLIENT_ID,
    client_secret: process.env.MS_CLIENT_SECRET,
    grant_type: "authorization_code",
    code,
    redirect_uri: process.env.MS_REDIRECT_URI,
    scope: SCOPES,
  });

  const { data } = await axios.post(`${AUTH_BASE}/token`, params, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  const profile = await axios.get(`${GRAPH_BASE}/me`, {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });

  return { tokens: data, email: profile.data.mail || profile.data.userPrincipalName };
}

async function refreshTokens(refreshToken) {
  const params = new URLSearchParams({
    client_id: process.env.MS_CLIENT_ID,
    client_secret: process.env.MS_CLIENT_SECRET,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    scope: SCOPES,
  });
  const { data } = await axios.post(`${AUTH_BASE}/token`, params, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return data;
}

async function listMessages(accessToken, { type = "inbox", maxResults = 20 } = {}) {
  const folder = type === "sent" ? "sentitems" : "inbox";
  const { data } = await axios.get(
    `${GRAPH_BASE}/me/mailFolders/${folder}/messages`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: {
        $top: maxResults,
        $select: "subject,from,toRecipients,receivedDateTime,bodyPreview",
        $orderby: "receivedDateTime desc",
      },
    }
  );

  return data.value.map((m) => ({
    id: m.id,
    subject: m.subject || "(no subject)",
    from: m.from ? `${m.from.emailAddress.name} <${m.from.emailAddress.address}>` : "",
    to: (m.toRecipients || []).map((r) => r.emailAddress.address).join(", "),
    date: m.receivedDateTime,
    snippet: m.bodyPreview,
  }));
}

async function sendMessage(accessToken, { to, subject, body }) {
  await axios.post(
    `${GRAPH_BASE}/me/sendMail`,
    {
      message: {
        subject,
        body: { contentType: "Text", content: body },
        toRecipients: [{ emailAddress: { address: to } }],
      },
    },
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
}

module.exports = {
  getAuthUrl,
  exchangeCodeForTokens,
  refreshTokens,
  listMessages,
  sendMessage,
};
