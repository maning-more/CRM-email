// -----------------------------------------------------------------------
// Local-storage data layer for the Leads module.
// Two tables, each just a JSON array under one localStorage key:
//   crm_leads  -> [{ id, name, phone, email, company, createdAt }]
//   crm_emails -> [{ id, leadId, subject, body, to, source, sentBy,
//                     status, date, scheduledAt }]
//
// status: "Draft" | "Scheduled" | "Sent" | "Opened" | "Bounced"
// source: "Individual" | "Mass Email"
//
// NOTE: this is intentionally local-only for now (per your request).
// To move this to the database later: replace each function body with a
// fetch() to new backend endpoints (e.g. GET/POST /api/leads,
// GET/POST /api/leads/:id/emails) -- the function signatures below were
// kept deliberately simple so that swap is mechanical.
// -----------------------------------------------------------------------

const LEADS_KEY = "crm_leads";
const EMAILS_KEY = "crm_emails";

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function uid() {
  return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// ---------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------
export function getLeads() {
  return read(LEADS_KEY).sort((a, b) => b.createdAt - a.createdAt);
}

export function getLead(id) {
  return read(LEADS_KEY).find((l) => l.id === id) || null;
}

export function createLead({ name, phone, email, company = "" }) {
  const leads = read(LEADS_KEY);
  const lead = { id: uid(), name, phone, email, company, createdAt: Date.now() };
  leads.push(lead);
  write(LEADS_KEY, leads);
  return lead;
}

// ---------------------------------------------------------------------
// Emails (per lead)
// ---------------------------------------------------------------------
export function getEmailsForLead(leadId) {
  return read(EMAILS_KEY)
    .filter((e) => e.leadId === leadId)
    .sort((a, b) => b.date - a.date);
}

// Creates a new email record (no id) or updates one (id present).
export function saveEmail(record) {
  const emails = read(EMAILS_KEY);
  const id = record.id || uid();
  const idx = emails.findIndex((e) => e.id === id);
  const full = { ...record, id, date: record.date || Date.now() };
  if (idx >= 0) emails[idx] = { ...emails[idx], ...full };
  else emails.push(full);
  write(EMAILS_KEY, emails);
  return full;
}

export function deleteEmail(id) {
  write(EMAILS_KEY, read(EMAILS_KEY).filter((e) => e.id !== id));
}

export function updateEmailStatus(id, status) {
  const emails = read(EMAILS_KEY);
  const idx = emails.findIndex((e) => e.id === id);
  if (idx >= 0) {
    emails[idx].status = status;
    write(EMAILS_KEY, emails);
  }
}
