const axios = require("axios");

// Zoho has multiple regional data centers, each with its own accounts/API
// domain (.com, .eu, .in, .com.au, .jp). Set ZOHO_ACCOUNTS_BASE to match
// wherever your Zoho org actually lives -- getting this wrong is the #1
// cause of "invalid client" errors during the OAuth exchange.
const ACCOUNTS_BASE = process.env.ZOHO_ACCOUNTS_BASE || "https://accounts.zoho.com";

const SCOPES = [
  "ZohoMail.accounts.READ",
  "ZohoMail.folders.READ",
  "ZohoMail.messages.ALL",
].join(",");

function getAuthUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.ZOHO_CLIENT_ID,
    response_type: "code",
    redirect_uri: process.env.ZOHO_REDIRECT_URI,
    scope: SCOPES,
    access_type: "offline", // required to get a refresh_token
    prompt: "consent",
    state,
  });
  return `${ACCOUNTS_BASE}/oauth/v2/auth?${params.toString()}`;
}

async function exchangeCodeForTokens(code) {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: process.env.ZOHO_CLIENT_ID,
    client_secret: process.env.ZOHO_CLIENT_SECRET,
    redirect_uri: process.env.ZOHO_REDIRECT_URI,
    code,
  });

  const { data } = await axios.post(`${ACCOUNTS_BASE}/oauth/v2/token`, params, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });

  if (data.error) {
    throw new Error(`Zoho token exchange failed: ${data.error}`);
  }

  // Zoho tells us which regional API domain to actually call.
  const apiDomain = data.api_domain || "https://mail.zoho.com";
  const { accountId, email } = await getAccountInfo(data.access_token, apiDomain);

  return { tokens: data, apiDomain, accountId, email };
}

async function refreshTokens(refreshToken) {
  const params = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: process.env.ZOHO_CLIENT_ID,
    client_secret: process.env.ZOHO_CLIENT_SECRET,
    refresh_token: refreshToken,
  });
  const { data } = await axios.post(`${ACCOUNTS_BASE}/oauth/v2/token`, params, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  if (data.error) throw new Error(`Zoho token refresh failed: ${data.error}`);
  return data;
}

function authHeader(accessToken) {
  return { Authorization: `Zoho-oauthtoken ${accessToken}` };
}

async function getAccountInfo(accessToken, apiDomain) {
  const { data } = await axios.get(`${apiDomain}/api/accounts`, {
    headers: authHeader(accessToken),
  });
  const account = data.data?.[0];
  if (!account) throw new Error("Could not resolve Zoho account info");
  return { accountId: account.accountId, email: account.mailboxAddress || account.primaryEmailAddress };
}

async function getFolderId(accessToken, apiDomain, accountId, type) {
  const { data } = await axios.get(`${apiDomain}/api/accounts/${accountId}/folders`, {
    headers: authHeader(accessToken),
  });
  const folders = data.data || [];
  const wanted = type === "sent" ? "sent" : "inbox";
  const match = folders.find((f) => (f.folderType || "").toLowerCase() === wanted)
    || folders.find((f) => (f.folderName || "").toLowerCase().includes(wanted));
  if (!match) throw new Error(`Could not find Zoho "${wanted}" folder`);
  return match.folderId;
}

async function listMessages(account, { type = "inbox", maxResults = 20 } = {}) {
  const { accessToken, apiDomain, accountId } = account;
  const folderId = await getFolderId(accessToken, apiDomain, accountId, type);

  const { data } = await axios.get(
    `${apiDomain}/api/accounts/${accountId}/messages/view`,
    {
      headers: authHeader(accessToken),
      params: { folderId, limit: maxResults, sortorder: "false" },
    }
  );

  return (data.data || []).map((m) => ({
    id: m.messageId,
    subject: m.subject || "(no subject)",
    from: m.sender || "",
    to: m.toAddress || "",
    date: m.receivedTime ? new Date(Number(m.receivedTime)).toISOString() : "",
    snippet: m.summary || "",
  }));
}

async function sendMessage(account, { to, subject, body }) {
  const { accessToken, apiDomain, accountId, email } = account;
  await axios.post(
    `${apiDomain}/api/accounts/${accountId}/messages`,
    {
      fromAddress: email,
      toAddress: to,
      subject,
      content: body,
      mailFormat: "plaintext",
    },
    { headers: { ...authHeader(accessToken), "Content-Type": "application/json" } }
  );
}

module.exports = {
  getAuthUrl,
  exchangeCodeForTokens,
  refreshTokens,
  listMessages,
  sendMessage,
};
