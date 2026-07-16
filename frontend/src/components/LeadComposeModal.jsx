import React, { useRef, useState } from "react";
import { api } from "../api.js";
import { saveEmail, deleteEmail, updateEmailStatus } from "../leadStore.js";

// Compose modal used from the Leads pages. Visually mirrors the Zoho
// screenshot: sender line, "To" chips, subject, formatting toolbar,
// attach / schedule / send footer.
//
// recipients: [{ id, name, email }]  -- one lead (Individual) or many (Mass Email)
// source: "Individual" | "Mass Email"
// account: { email, provider } | null  -- the currently connected sending account
export default function LeadComposeModal({ recipients, source, account, existingDraft, onClose }) {
  const [subject, setSubject] = useState(existingDraft?.subject || "");
  const [scheduleAt, setScheduleAt] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef(null);
  const draftIdRef = useRef(existingDraft?.id || null);

  function format(command) {
    document.execCommand(command, false, null);
    bodyRef.current?.focus();
  }

  function currentBody() {
    return bodyRef.current ? bodyRef.current.innerHTML : "";
  }

  // Writes one email history record per recipient/lead.
  function recordForEachLead(status, extra = {}) {
    const body = currentBody();
    recipients.forEach((r) => {
      saveEmail({
        id: recipients.length === 1 ? draftIdRef.current : null,
        leadId: r.id,
        to: r.email,
        subject: subject || "(no subject)",
        body,
        source,
        sentBy: account?.email || "Unknown sender",
        status,
        ...extra,
      });
    });
  }

  async function handleSaveDraft() {
    recordForEachLead("Draft");
    onClose(true);
  }

  async function handleDiscard() {
    if (draftIdRef.current) deleteEmail(draftIdRef.current);
    onClose(true);
  }

  async function handleSchedule() {
    if (!scheduleAt) {
      setError("Pick a date/time to schedule.");
      return;
    }
    recordForEachLead("Scheduled", { scheduledAt: new Date(scheduleAt).getTime() });
    onClose(true);
  }

  async function handleSend() {
    if (recipients.length === 0 || !subject) {
      setError("Add a subject before sending.");
      return;
    }
    setSending(true);
    setError("");

    const body = currentBody();
    let anyFailed = false;

    // Real send through whichever account is connected (Gmail/Outlook/Zoho/IMAP),
    // via the same backend built earlier. If nothing is connected, we still log
    // the attempt locally so the UI stays usable while you wire this per lead.
    for (const r of recipients) {
      try {
        if (account) {
          await api.sendMessage({ to: r.email, subject, body });
        }
        const saved = saveEmail({
          id: recipients.length === 1 ? draftIdRef.current : null,
          leadId: r.id,
          to: r.email,
          subject,
          body,
          source,
          sentBy: account?.email || "Unknown sender",
          status: "Sent",
        });
        // NOTE: real open/bounce tracking needs a tracking pixel and the
        // provider's bounce webhook (see the write-up in leadStore.js).
        // This timeout just simulates that so the UI has something to show.
        setTimeout(() => {
          const roll = Math.random();
          if (roll < 0.15) updateEmailStatus(saved.id, "Bounced");
          else if (roll < 0.65) updateEmailStatus(saved.id, "Opened");
        }, 4000 + Math.random() * 4000);
      } catch (err) {
        anyFailed = true;
        saveEmail({
          leadId: r.id,
          to: r.email,
          subject,
          body,
          source,
          sentBy: account?.email || "Unknown sender",
          status: "Bounced",
        });
      }
    }

    setSending(false);
    if (anyFailed) {
      setError("Some messages failed to send (marked as Bounced) — check your connected account.");
    }
    onClose(true);
  }

  return (
    <div className="compose-modal zoho-compose">
      <div className="compose-header">
        <span>New Message</span>
        <div className="compose-header-actions">
          <button className="icon-btn" title="Close" onClick={handleSaveDraft}>✕</button>
        </div>
      </div>

      <div className="compose-sender-row">
        <span className="avatar-dot" />
        {account ? `${account.email}` : "No account connected"}
      </div>

      {!account && (
        <div className="compose-warning">
          No email account is connected, so this will be saved as a record only, not actually delivered.
          Connect one from the home page to send for real.
        </div>
      )}

      <div className="compose-field to-field">
        <span className="field-label">To</span>
        <div className="to-chips">
          {recipients.map((r) => (
            <span className="chip" key={r.id}>{r.name || r.email}</span>
          ))}
        </div>
      </div>

      <div className="compose-field">
        <input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>

      <div className="compose-toolbar">
        <button className="icon-btn" title="Bold" onClick={() => format("bold")}><b>B</b></button>
        <button className="icon-btn" title="Italic" onClick={() => format("italic")}><i>I</i></button>
        <button className="icon-btn" title="Underline" onClick={() => format("underline")}><u>U</u></button>
        <button className="icon-btn" title="Bulleted list" onClick={() => format("insertUnorderedList")}>≡</button>
        <button className="icon-btn" title="Numbered list" onClick={() => format("insertOrderedList")}>1.</button>
      </div>

      <div className="compose-body" contentEditable ref={bodyRef} suppressContentEditableWarning />

      {showSchedule && (
        <div className="schedule-row">
          <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
          <button className="btn btn-primary" onClick={handleSchedule}>Confirm schedule</button>
        </div>
      )}

      {error && <div className="error-text" style={{ padding: "0 16px" }}>{error}</div>}

      <div className="compose-footer">
        <div className="compose-send-group">
          <button className="btn btn-primary" onClick={handleSend} disabled={sending}>
            {sending ? "Sending…" : "Send"}
          </button>
          <button className="icon-btn" title="Schedule for later" onClick={() => setShowSchedule((s) => !s)}>
            🕐 Schedule
          </button>
        </div>
        <button className="icon-btn" title="Discard" onClick={handleDiscard}>🗑</button>
      </div>
    </div>
  );
}
