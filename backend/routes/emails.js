const express = require("express");
const gmailService = require("../services/gmailService");
const outlookService = require("../services/outlookService");
const zohoService = require("../services/zohoService");
const imapProvider = require("../services/imapProvider");
const { getAccount, saveAccount, decrypt, listDrafts, saveDraft, deleteDraft } = require("../store");

const router = express.Router();

function requireAccount(req, res, next) {
  const account = getAccount(req.session.id);
  if (!account) return res.status(401).json({ error: "Not connected" });
  req.account = account;
  next();
}

// Refresh Outlook access token if it's older than ~50 minutes.
async function ensureOutlookToken(req, account) {
  const age = Date.now() - (account.tokenIssuedAt || 0);
  if (age < 50 * 60 * 1000) return account.tokens.access_token;

  const fresh = await outlookService.refreshTokens(account.tokens.refresh_token);
  const updated = {
    ...account,
    tokens: { ...account.tokens, ...fresh },
    tokenIssuedAt: Date.now(),
  };
  saveAccount(req.session.id, updated);
  return updated.tokens.access_token;
}

// Refresh Zoho access token if it's older than ~50 minutes.
async function ensureZohoAccount(req, account) {
  const age = Date.now() - (account.tokenIssuedAt || 0);
  if (age < 50 * 60 * 1000) return account;

  const fresh = await zohoService.refreshTokens(account.tokens.refresh_token);
  const updated = {
    ...account,
    tokens: { ...account.tokens, ...fresh },
    tokenIssuedAt: Date.now(),
  };
  saveAccount(req.session.id, updated);
  return updated;
}

router.get("/", requireAccount, async (req, res) => {
  try {
    const type = req.query.type === "sent" ? "sent" : "inbox";
    const account = req.account;
    let messages = [];

    if (account.provider === "gmail") {
      messages = await gmailService.listMessages(account.tokens, { type });
    } else if (account.provider === "outlook") {
      const accessToken = await ensureOutlookToken(req, account);
      messages = await outlookService.listMessages(accessToken, { type });
    } else if (account.provider === "zoho" && account.authType === "oauth") {
      const fresh = await ensureZohoAccount(req, account);
      messages = await zohoService.listMessages(
        {
          accessToken: fresh.tokens.access_token,
          apiDomain: fresh.apiDomain,
          accountId: fresh.accountId,
        },
        { type }
      );
    } else {
      // zoho-via-app-password / yahoo / other
      const plainAccount = { ...account, appPassword: decrypt(account.appPassword) };
      messages = await imapProvider.listMessages(plainAccount, { type });
    }

    res.json({ messages });
  } catch (err) {
    console.error("List messages error:", err.message);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

router.post("/send", requireAccount, async (req, res) => {
  try {
    const { to, subject, body, draftId } = req.body;
    if (!to || !subject) return res.status(400).json({ error: "to and subject are required" });

    const account = req.account;

    if (account.provider === "gmail") {
      await gmailService.sendMessage(account.tokens, { to, subject, body });
    } else if (account.provider === "outlook") {
      const accessToken = await ensureOutlookToken(req, account);
      await outlookService.sendMessage(accessToken, { to, subject, body });
    } else if (account.provider === "zoho" && account.authType === "oauth") {
      const fresh = await ensureZohoAccount(req, account);
      await zohoService.sendMessage(
        {
          accessToken: fresh.tokens.access_token,
          apiDomain: fresh.apiDomain,
          accountId: fresh.accountId,
          email: fresh.email,
        },
        { to, subject, body }
      );
    } else {
      const plainAccount = { ...account, appPassword: decrypt(account.appPassword) };
      await imapProvider.sendMessage(plainAccount, { to, subject, body });
    }

    // A sent draft is no longer a draft.
    if (draftId) deleteDraft(req.session.id, draftId);

    res.json({ ok: true });
  } catch (err) {
    console.error("Send message error:", err.message);
    res.status(500).json({ error: "Failed to send message" });
  }
});

// ---------------------------------------------------------------------------
// DRAFTS
// ---------------------------------------------------------------------------
router.get("/drafts", requireAccount, (req, res) => {
  res.json({ drafts: listDrafts(req.session.id) });
});

// Creates a new draft (no id in body) or updates an existing one (id present).
router.post("/drafts", requireAccount, (req, res) => {
  const { id, to, subject, body } = req.body;
  const draft = saveDraft(req.session.id, { id, to, subject, body });
  res.json({ draft });
});

router.delete("/drafts/:id", requireAccount, (req, res) => {
  deleteDraft(req.session.id, req.params.id);
  res.json({ ok: true });
});

module.exports = router;
