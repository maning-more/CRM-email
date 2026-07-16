import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getLead, getEmailsForLead } from "../leadStore.js";
import { api } from "../api.js";
import LeadComposeModal from "./LeadComposeModal.jsx";

const TABS = [
  { id: "mails", label: "Mails", match: (s) => s === "Sent" || s === "Opened" || s === "Bounced" },
  { id: "drafts", label: "Drafts", match: (s) => s === "Draft" },
  { id: "scheduled", label: "Scheduled", match: (s) => s === "Scheduled" },
];

function statusClass(status) {
  if (status === "Opened") return "status-opened";
  if (status === "Bounced") return "status-bounced";
  if (status === "Sent") return "status-sent";
  return "status-neutral";
}

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lead, setLead] = useState(null);
  const [emails, setEmails] = useState([]);
  const [tab, setTab] = useState("mails");
  const [account, setAccount] = useState(null);
  const [compose, setCompose] = useState(null); // null | {} (new) | draft record (edit)

  function refresh() {
    const l = getLead(id);
    if (!l) {
      navigate("/leads");
      return;
    }
    setLead(l);
    setEmails(getEmailsForLead(id));
  }

  useEffect(() => {
    refresh();
    api.me().then((res) => (res.connected ? setAccount(res) : null)).catch(() => {});
  }, [id]);

  if (!lead) return null;

  const activeTabDef = TABS.find((t) => t.id === tab);
  const rows = emails.filter((e) => activeTabDef.match(e.status));

  function openNewCompose() {
    setCompose({ recipients: [{ id: lead.id, name: lead.name, email: lead.email }], source: "Individual" });
  }

  function openDraftCompose(record) {
    setCompose({
      recipients: [{ id: lead.id, name: lead.name, email: lead.email }],
      source: record.source,
      existingDraft: record,
    });
  }

  return (
    <div className="lead-detail-page">
      <div className="lead-detail-header">
        <div>
          <button className="link-btn muted" onClick={() => navigate("/leads")}>&larr; Leads</button>
          <h2>{lead.name} {lead.company ? `- ${lead.company}` : ""}</h2>
        </div>
        <button className="btn btn-primary" onClick={openNewCompose}>Send Email</button>
      </div>

      <div className="lead-overview-card">
        <div className="overview-row"><span className="overview-label">Email</span><span>{lead.email}</span></div>
        <div className="overview-row"><span className="overview-label">Phone</span><span>{lead.phone || "—"}</span></div>
        <div className="overview-row"><span className="overview-label">Company</span><span>{lead.company || "—"}</span></div>
      </div>

      <div className="emails-section">
        <div className="emails-section-header">
          <h3>Emails</h3>
          <button className="btn btn-ghost" onClick={openNewCompose}>Compose Email</button>
        </div>

        <div className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        <table className="emails-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Date</th>
              <th>Source</th>
              <th>Sent By</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={5} className="muted" style={{ padding: 16 }}>Nothing here yet.</td></tr>
            )}
            {rows.map((e) => (
              <tr
                key={e.id}
                className={tab === "drafts" ? "clickable-row" : ""}
                onClick={() => tab === "drafts" && openDraftCompose(e)}
              >
                <td>{e.subject || "(no subject)"}</td>
                <td>{new Date(e.scheduledAt || e.date).toLocaleString()}</td>
                <td>{e.source}</td>
                <td>{e.sentBy}</td>
                <td><span className={`status-pill ${statusClass(e.status)}`}>{e.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {compose && (
        <LeadComposeModal
          recipients={compose.recipients}
          source={compose.source}
          existingDraft={compose.existingDraft}
          account={account}
          onClose={() => {
            setCompose(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}
