import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import ComposeModal from "./ComposeModal.jsx";

function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = html || "";
  return div.textContent || "";
}

export default function Inbox() {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);
  const [tab, setTab] = useState("inbox"); // inbox | sent | drafts
  const [messages, setMessages] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [compose, setCompose] = useState(null); // null = closed, {} = new, {...draft} = editing

  useEffect(() => {
    api
      .me()
      .then((res) => {
        if (!res.connected) {
          navigate("/connect");
          return;
        }
        setAccount(res);
      })
      .catch(() => navigate("/connect"));
  }, []);

  function loadMessages() {
    setLoading(true);
    setError("");
    if (tab === "drafts") {
      api
        .listDrafts()
        .then((res) => setDrafts(res.drafts))
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    } else {
      api
        .listMessages(tab)
        .then((res) => setMessages(res.messages))
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }
  }

  useEffect(() => {
    if (!account) return;
    loadMessages();
  }, [account, tab]);

  async function handleLogout() {
    await api.logout();
    navigate("/");
  }

  function handleComposeClose(shouldRefresh) {
    setCompose(null);
    if (shouldRefresh && tab === "drafts") loadMessages();
  }

  function handleSent() {
    setCompose(null);
    loadMessages();
  }

  if (!account) return null;

  return (
    <div className="inbox-page">
      <header className="inbox-header">
        <div>
          <strong>{account.email}</strong>
          <span className="muted"> · {account.provider}</span>
        </div>
        <button className="btn btn-ghost" onClick={handleLogout}>Disconnect</button>
      </header>

      <div className="inbox-body">
        <div className="inbox-sidebar">
          <button className="compose-btn" onClick={() => setCompose({})}>
            <span className="compose-btn-icon">✎</span> Compose
          </button>

          <div className="side-tabs">
            <button className={`side-tab ${tab === "inbox" ? "active" : ""}`} onClick={() => setTab("inbox")}>
              Received
            </button>
            <button className={`side-tab ${tab === "sent" ? "active" : ""}`} onClick={() => setTab("sent")}>
              Sent
            </button>
            <button className={`side-tab ${tab === "drafts" ? "active" : ""}`} onClick={() => setTab("drafts")}>
              Drafts {drafts.length > 0 ? `(${drafts.length})` : ""}
            </button>
          </div>
        </div>

        <div className="inbox-main">
          {loading && <div className="muted" style={{ padding: 16 }}>Loading…</div>}
          {error && <div className="error-text" style={{ padding: 16 }}>{error}</div>}

          {!loading && !error && tab !== "drafts" && (
            <ul className="message-list">
              {messages.length === 0 && <li className="muted" style={{ padding: 16 }}>No messages found.</li>}
              {messages.map((m) => (
                <li key={m.id} className="message-item">
                  <div className="message-top">
                    <span className="message-from">{tab === "inbox" ? m.from : m.to}</span>
                    <span className="message-date">{m.date ? new Date(m.date).toLocaleString() : ""}</span>
                  </div>
                  <div className="message-subject">{m.subject}</div>
                  {m.snippet && <div className="message-snippet">{m.snippet}</div>}
                </li>
              ))}
            </ul>
          )}

          {!loading && !error && tab === "drafts" && (
            <ul className="message-list">
              {drafts.length === 0 && <li className="muted" style={{ padding: 16 }}>No drafts.</li>}
              {drafts.map((d) => (
                <li key={d.id} className="message-item draft-item" onClick={() => setCompose(d)}>
                  <div className="message-top">
                    <span className="message-from">{d.to || "(no recipient)"}</span>
                    <span className="message-date">{new Date(d.updatedAt).toLocaleString()}</span>
                  </div>
                  <div className="message-subject">
                    <span className="draft-label">Draft</span> {d.subject || "(no subject)"}
                  </div>
                  {d.body && <div className="message-snippet">{stripHtml(d.body).slice(0, 120)}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {compose && (
        <ComposeModal draft={compose.id ? compose : null} onClose={handleComposeClose} onSent={handleSent} />
      )}
    </div>
  );
}
