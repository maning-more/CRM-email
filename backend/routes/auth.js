const express = require("express");
const { v4: uuid } = require("uuid");
const gmailService = require("../services/gmailService");
const outlookService = require("../services/outlookService");
const zohoService = require("../services/zohoService");
const imapProvider = require("../services/imapProvider");
const { encrypt, saveAccount, getAccount, clearAccount } = require("../store");

const router = express.Router();
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

// ---------------------------------------------------------------------------
// GMAIL OAUTH
// ---------------------------------------------------------------------------
router.get("/gmail", (req, res) => {
  const state = uuid();
  req.session.oauthState = state;
  res.redirect(gmailService.getAuthUrl(state));
});

router.get("/google/callback", async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!state || state !== req.session.oauthState) {
      return res.redirect(`${FRONTEND_URL}/connect?error=state_mismatch`);
    }
    const { tokens, email } = await gmailService.exchangeCodeForTokens(code);

    saveAccount(req.session.id, {
      provider: "gmail",
      authType: "oauth",
      email,
      tokens, // { access_token, refresh_token, expiry_date, ... }
    });

    res.redirect(`${FRONTEND_URL}/inbox`);
  } catch (err) {
    console.error("Gmail OAuth error:", err.message);
    res.redirect(`${FRONTEND_URL}/connect?error=gmail_oauth_failed`);
  }
});

// ---------------------------------------------------------------------------
// OUTLOOK / MICROSOFT OAUTH
// ---------------------------------------------------------------------------
router.get("/outlook", (req, res) => {
  const state = uuid();
  req.session.oauthState = state;
  res.redirect(outlookService.getAuthUrl(state));
});

router.get("/outlook/callback", async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!state || state !== req.session.oauthState) {
      return res.redirect(`${FRONTEND_URL}/connect?error=state_mismatch`);
    }
    const { tokens, email } = await outlookService.exchangeCodeForTokens(code);

    saveAccount(req.session.id, {
      provider: "outlook",
      authType: "oauth",
      email,
      tokens, // { access_token, refresh_token, expires_in, ... }
      tokenIssuedAt: Date.now(),
    });

    res.redirect(`${FRONTEND_URL}/inbox`);
  } catch (err) {
    console.error("Outlook OAuth error:", err.response?.data || err.message);
    res.redirect(`${FRONTEND_URL}/connect?error=outlook_oauth_failed`);
  }
});

// ---------------------------------------------------------------------------
// ZOHO OAUTH
// ---------------------------------------------------------------------------
router.get("/zoho", (req, res) => {
  const state = uuid();
  req.session.oauthState = state;
  res.redirect(zohoService.getAuthUrl(state));
});

router.get("/zoho/callback", async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!state || state !== req.session.oauthState) {
      return res.redirect(`${FRONTEND_URL}/connect?error=state_mismatch`);
    }
    const { tokens, apiDomain, accountId, email } = await zohoService.exchangeCodeForTokens(code);

    saveAccount(req.session.id, {
      provider: "zoho",
      authType: "oauth",
      email,
      accountId,
      apiDomain,
      tokens, // { access_token, refresh_token, expires_in, ... }
      tokenIssuedAt: Date.now(),
    });

    res.redirect(`${FRONTEND_URL}/inbox`);
  } catch (err) {
    console.error("Zoho OAuth error:", err.response?.data || err.message);
    res.redirect(`${FRONTEND_URL}/connect?error=zoho_oauth_failed`);
  }
});

// ---------------------------------------------------------------------------
// APP-PASSWORD PROVIDERS (Yahoo, Other, or Zoho-via-app-password) -- IMAP/SMTP
// ---------------------------------------------------------------------------
router.post("/password", async (req, res) => {
  try {
    const { provider, email, appPassword, imapHost, imapPort, smtpHost, smtpPort } = req.body;

    if (!provider || !email || !appPassword) {
      return res.status(400).json({ error: "provider, email and appPassword are required" });
    }

    const custom = { imapHost, imapPort, smtpHost, smtpPort };

    // This actually opens a real IMAP connection to confirm the
    // credentials work before we store anything -- fail fast, don't
    // silently save bad creds.
    await imapProvider.verifyCredentials(provider, email, appPassword, custom);

    saveAccount(req.session.id, {
      provider,
      authType: "password",
      email,
      appPassword: encrypt(appPassword), // encrypted at rest
      custom,
    });

    res.json({ ok: true, email });
  } catch (err) {
    console.error("Password auth error:", err.message);
    res.status(401).json({ error: "Could not connect. Check the email/app password and try again." });
  }
});

// ---------------------------------------------------------------------------
router.get("/me", (req, res) => {
  const account = getAccount(req.session.id);
  if (!account) return res.json({ connected: false });
  res.json({ connected: true, provider: account.provider, email: account.email });
});

router.post("/logout", (req, res) => {
  clearAccount(req.session.id);
  req.session.destroy(() => res.json({ ok: true }));
});

module.exports = router;
