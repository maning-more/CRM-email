import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";

// A Gmail-style "New Message" compose window:
// - header bar with minimize / close
// - Recipients + Subject fields
// - rich-text body (bold/italic/underline/lists via execCommand)
// - footer toolbar: Send, attach (UI only), discard
//
// Behavior:
// - Typing autosaves a draft every couple of seconds (like Gmail).
// - Closing (X) without sending keeps the draft saved.
// - The trash icon discards the draft entirely.
// - Sending removes the draft (it's no longer a draft once sent).
export default function ComposeModal({ draft, onClose, onSent }) {
  const [to, setTo] = useState(draft?.to || "");
  const [subject, setSubject] = useState(draft?.subject || "");
  const [minimized, setMinimized] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef(null);
  const draftIdRef = useRef(draft?.id || null);
  const saveTimer = useRef(null);

  useEffect(() => {
    if (bodyRef.current && draft?.body) {
      bodyRef.current.innerHTML = draft.body;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function scheduleAutosave() {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(saveDraftNow, 1200);
  }

  async function saveDraftNow() {
    const body = bodyRef.current ? bodyRef.current.innerHTML : "";
    if (!to && !subject && !body) return; // nothing to save
    try {
      const res = await api.saveDraft({ id: draftIdRef.current, to, subject, body });
      draftIdRef.current = res.draft.id;
    } catch {
      // Draft autosave failing shouldn't interrupt composing.
    }
  }

  async function handleClose() {
    await saveDraftNow();
    onClose(true); // true = refresh drafts list
  }

  async function handleDiscard() {
    clearTimeout(saveTimer.current);
    if (draftIdRef.current) {
      try {
        await api.deleteDraft(draftIdRef.current);
      } catch {
        /* ignore */
      }
    }
    onClose(true);
  }

  async function handleSend() {
    const body = bodyRef.current ? bodyRef.current.innerHTML : "";
    if (!to || !subject) {
      setError("Please add a recipient and subject.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await api.sendMessage({ to, subject, body, draftId: draftIdRef.current });
      onSent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function format(command) {
    document.execCommand(command, false, null);
    bodyRef.current?.focus();
    scheduleAutosave();
  }

  if (minimized) {
    return (
      <div className="compose-minimized" onClick={() => setMinimized(false)}>
        <span>{subject || "New Message"}</span>
        <div className="compose-minimized-actions">
          <button
            className="icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleClose();
            }}
            title="Close"
          >
            ✕
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="compose-modal">
      <div className="compose-header">
        <span>New Message</span>
        <div className="compose-header-actions">
          <button className="icon-btn" title="Minimize" onClick={() => setMinimized(true)}>
            &#8211;
          </button>
          <button className="icon-btn" title="Discard" onClick={handleDiscard}>
            ✕
          </button>
        </div>
      </div>

      <div className="compose-field">
        <input
          placeholder="Recipients"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            scheduleAutosave();
          }}
        />
      </div>
      <div className="compose-field">
        <input
          placeholder="Subject"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            scheduleAutosave();
          }}
        />
      </div>

      <div
        className="compose-body"
        contentEditable
        ref={bodyRef}
        onInput={scheduleAutosave}
        suppressContentEditableWarning
      />

      {error && <div className="error-text" style={{ padding: "0 16px" }}>{error}</div>}

      <div className="compose-toolbar">
        <button className="icon-btn" title="Bold" onClick={() => format("bold")}><b>B</b></button>
        <button className="icon-btn" title="Italic" onClick={() => format("italic")}><i>I</i></button>
        <button className="icon-btn" title="Underline" onClick={() => format("underline")}><u>U</u></button>
        <button className="icon-btn" title="Bulleted list" onClick={() => format("insertUnorderedList")}>≡</button>
        <button className="icon-btn" title="Numbered list" onClick={() => format("insertOrderedList")}>1.</button>
        <button className="icon-btn" title="Strikethrough" onClick={() => format("strikeThrough")}><s>S</s></button>
      </div>

      <div className="compose-footer">
        <div className="compose-send-group">
          <button className="btn btn-primary" onClick={handleSend} disabled={sending}>
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
        <button className="icon-btn" title="Delete draft" onClick={handleDiscard}>🗑</button>
      </div>
    </div>
  );
}
