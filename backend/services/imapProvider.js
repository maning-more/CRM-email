const { ImapFlow } = require("imapflow");
const nodemailer = require("nodemailer");
const { simpleParser } = require("mailparser");

// Known presets so the wizard doesn't need to ask Zoho/Yahoo users for
// host/port. "Other" always requires the user to supply these.
const PRESETS = {
  zoho: {
    imapHost: "imap.zoho.com",
    imapPort: 993,
    smtpHost: "smtp.zoho.com",
    smtpPort: 465,
  },
  yahoo: {
    imapHost: "imap.mail.yahoo.com",
    imapPort: 993,
    smtpHost: "smtp.mail.yahoo.com",
    smtpPort: 465,
  },
};

function resolveConfig(provider, custom = {}) {
  if (provider === "other") {
    if (!custom.imapHost || !custom.smtpHost) {
      throw new Error("imapHost and smtpHost are required for 'other' provider");
    }
    return {
      imapHost: custom.imapHost,
      imapPort: Number(custom.imapPort) || 993,
      smtpHost: custom.smtpHost,
      smtpPort: Number(custom.smtpPort) || 465,
    };
  }
  const preset = PRESETS[provider];
  if (!preset) throw new Error(`Unknown provider: ${provider}`);
  return preset;
}

// Verifies credentials work by opening (and closing) an IMAP connection.
async function verifyCredentials(provider, email, appPassword, custom) {
  const cfg = resolveConfig(provider, custom);
  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: true,
    auth: { user: email, pass: appPassword },
    logger: false,
  });
  await client.connect();
  await client.logout();
  return cfg;
}

async function fetchFolder(client, mailbox, maxResults) {
  const lock = await client.getMailboxLock(mailbox);
  const results = [];
  try {
    const status = await client.status(mailbox, { messages: true });
    const total = status.messages || 0;
    if (total === 0) return results;

    const start = Math.max(1, total - maxResults + 1);
    for await (const msg of client.fetch(`${start}:${total}`, {
      envelope: true,
      source: false,
    })) {
      results.push({
        id: String(msg.uid),
        subject: msg.envelope.subject || "(no subject)",
        from: (msg.envelope.from || []).map((f) => `${f.name || ""} <${f.address}>`).join(", "),
        to: (msg.envelope.to || []).map((t) => t.address).join(", "),
        date: msg.envelope.date,
        snippet: "",
      });
    }
  } finally {
    lock.release();
  }
  return results.reverse();
}

// Sent folder names differ per provider; try the common ones in order.
const SENT_FOLDER_CANDIDATES = ["Sent", "Sent Items", "Sent Mail", "INBOX.Sent"];

async function listMessages(account, { type = "inbox", maxResults = 20 } = {}) {
  const cfg = resolveConfig(account.provider, account.custom);
  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: true,
    auth: { user: account.email, pass: account.appPassword },
    logger: false,
  });
  await client.connect();

  try {
    if (type === "inbox") {
      return await fetchFolder(client, "INBOX", maxResults);
    }

    // Find whichever "Sent" mailbox name this provider actually uses.
    const boxes = await client.list();
    const names = boxes.map((b) => b.path);
    const sentBox = SENT_FOLDER_CANDIDATES.find((c) => names.includes(c)) || names.find((n) => /sent/i.test(n));
    if (!sentBox) return [];
    return await fetchFolder(client, sentBox, maxResults);
  } finally {
    await client.logout();
  }
}

async function sendMessage(account, { to, subject, body }) {
  const cfg = resolveConfig(account.provider, account.custom);
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: { user: account.email, pass: account.appPassword },
  });
  await transporter.sendMail({ from: account.email, to, subject, text: body });
}

module.exports = { resolveConfig, verifyCredentials, listMessages, sendMessage };
