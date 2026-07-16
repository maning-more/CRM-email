import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createLead } from "../leadStore.js";

export default function CreateLead() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "", email: "", company: "" });
  const [error, setError] = useState("");

  function handleChange(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  function handleSave(andNew) {
    if (!form.name || !form.email) {
      setError("Name and Email are required.");
      return;
    }
    createLead(form);
    if (andNew) {
      setForm({ name: "", phone: "", email: "", company: "" });
      setError("");
    } else {
      navigate("/leads");
    }
  }

  return (
    <div className="page-center">
      <div className="lead-form-card">
        <div className="lead-form-header">
          <h2>Create Lead</h2>
          <div className="wizard-footer" style={{ marginTop: 0 }}>
            <button className="btn btn-ghost" onClick={() => navigate("/leads")}>Cancel</button>
            <button className="btn btn-ghost" onClick={() => handleSave(true)}>Save and New</button>
            <button className="btn btn-primary" onClick={() => handleSave(false)}>Save</button>
          </div>
        </div>

        {error && <div className="error-text" style={{ marginBottom: 12 }}>{error}</div>}

        <label className="field">
          Name *
          <input value={form.name} onChange={handleChange("name")} placeholder="Full name" />
        </label>

        <label className="field">
          Phone number
          <input value={form.phone} onChange={handleChange("phone")} placeholder="+91 98765 43210" />
        </label>

        <label className="field">
          Email *
          <input type="email" value={form.email} onChange={handleChange("email")} placeholder="name@example.com" />
        </label>

        <label className="field">
          Company
          <input value={form.company} onChange={handleChange("company")} placeholder="(optional)" />
        </label>
      </div>
    </div>
  );
}
