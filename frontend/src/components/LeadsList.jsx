import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getLeads } from "../leadStore.js";
import { api } from "../api.js";
import LeadComposeModal from "./LeadComposeModal.jsx";

export default function LeadsList() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [account, setAccount] = useState(null);
  const [compose, setCompose] = useState(null); // { recipients, source } | null

  function refresh() {
    setLeads(getLeads());
  }

  useEffect(() => {
    refresh();
    api.me().then((res) => (res.connected ? setAccount(res) : null)).catch(() => {});
  }, []);

  function toggle(id) {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  }

  function toggleAll() {
    setSelected(selected.size === leads.length ? new Set() : new Set(leads.map((l) => l.id)));
  }

  function sendToSelected() {
    const recipients = leads.filter((l) => selected.has(l.id)).map((l) => ({ id: l.id, name: l.name, email: l.email }));
    if (recipients.length === 0) return;
    setCompose({
      recipients,
      source: recipients.length > 1 ? "Mass Email" : "Individual",
    });
  }

  return (
    <div className="leads-page">
      <div className="leads-toolbar">
        <button className="btn btn-primary" onClick={() => navigate("/leads/new")}>+ New Lead</button>
        {selected.size > 0 && (
          <button className="btn btn-ghost" onClick={sendToSelected}>
            Send Email ({selected.size})
          </button>
        )}
      </div>

      <table className="leads-table">
        <thead>
          <tr>
            <th className="checkbox-col">
              <input type="checkbox" checked={leads.length > 0 && selected.size === leads.length} onChange={toggleAll} />
            </th>
            <th>Lead Name</th>
            <th>Company</th>
            <th>Email</th>
            <th>Phone</th>
          </tr>
        </thead>
        <tbody>
          {leads.length === 0 && (
            <tr><td colSpan={5} className="muted" style={{ padding: 16 }}>No leads yet — create your first one.</td></tr>
          )}
          {leads.map((l) => (
            <tr key={l.id}>
              <td className="checkbox-col">
                <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggle(l.id)} />
              </td>
              <td>
                <button className="link-btn" onClick={() => navigate(`/leads/${l.id}`)}>{l.name}</button>
              </td>
              <td>{l.company || "—"}</td>
              <td>{l.email}</td>
              <td>{l.phone || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {compose && (
        <LeadComposeModal
          recipients={compose.recipients}
          source={compose.source}
          account={account}
          onClose={() => {
            setCompose(null);
            setSelected(new Set());
          }}
        />
      )}
    </div>
  );
}
