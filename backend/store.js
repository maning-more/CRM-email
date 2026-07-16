const crypto = require("crypto");

// ---------------------------------------------------------------------------
// In-memory store, keyed by session id.
// In production, replace this with a real DB table (see notes below) --
// e.g. MySQL: accounts(id, user_id, provider, email, access_token_enc,
// refresh_token_enc, imap_host, imap_port, smtp_host, smtp_port,
// password_enc, created_at). Encrypt every secret at rest exactly like
// the helpers below and never log raw tokens/passwords.
// ---------------------------------------------------------------------------
const accounts = new Map();

const ALGO = "aes-256-gcm";

function getKey() {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error(
      "ENCRYPTION_KEY must be a 64-character hex string (32 bytes). See .env.example."
    );
  }
  return Buffer.from(hex, "hex");
}

function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

function decrypt(payload) {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = crypto.createDecipheriv(ALGO, getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}

function saveAccount(sessionId, account) {
  accounts.set(sessionId, account);
}

function getAccount(sessionId) {
  return accounts.get(sessionId) || null;
}

function clearAccount(sessionId) {
  accounts.delete(sessionId);
  drafts.delete(sessionId);
}

// ---------------------------------------------------------------------------
// Drafts, keyed by session id -> Map(draftId -> draft). In production this
// belongs in the same DB as accounts, e.g. drafts(id, user_id, to_address,
// subject, body, updated_at). Kept in-memory here to match the accounts store.
// ---------------------------------------------------------------------------
const drafts = new Map();

function listDrafts(sessionId) {
  const map = drafts.get(sessionId);
  if (!map) return [];
  return [...map.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

function saveDraft(sessionId, draft) {
  if (!drafts.has(sessionId)) drafts.set(sessionId, new Map());
  const map = drafts.get(sessionId);
  const id = draft.id || crypto.randomUUID();
  const record = { ...draft, id, updatedAt: Date.now() };
  map.set(id, record);
  return record;
}

function deleteDraft(sessionId, id) {
  const map = drafts.get(sessionId);
  if (map) map.delete(id);
}

module.exports = {
  encrypt,
  decrypt,
  saveAccount,
  getAccount,
  clearAccount,
  listDrafts,
  saveDraft,
  deleteDraft,
};
