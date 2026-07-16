import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

const PROVIDERS = [
  { id: "gmail", label: "Google", desc: "Gmail or Google Workspace", icon: "🟢", auth: "oauth" },
  { id: "outlook", label: "Microsoft", desc: "Outlook or Office 365", icon: "🟦", auth: "oauth" },
  { id: "zoho", label: "Zoho", desc: "Zoho Mail", icon: "🅉", auth: "oauth" },
  { id: "yahoo", label: "Yahoo", desc: "Yahoo Mail", icon: "🟪", auth: "password" },
  { id: "other", label: "Other", desc: "Any other provider", icon: "✉️", auth: "password" },
];

export default function ConnectWizard() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    email: "",
    appPassword: "",
    imapHost: "",
    imapPort: "993",
    smtpHost: "",
    smtpPort: "465",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const provider = PROVIDERS.find((p) => p.id === selected);

  function handleContinue() {
    if (!selected) return;
    setStep(2);
  }

  function startOAuth() {
    // Full page redirect -- the backend will bounce the browser to
    // Google/Microsoft's consent screen and back to /inbox on success.
    window.location.href = `${api.base}/api/auth/${provider.id}`;
  }

  async function submitPassword(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.connectWithPassword({
        provider: provider.id,
        email: form.email,
        appPassword: form.appPassword,
        imapHost: form.imapHost,
        imapPort: form.imapPort,
        smtpHost: form.smtpHost,
        smtpPort: form.smtpPort,
      });
      navigate("/inbox");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-center">
      <div className="wizard-card">
        <div className="stepper">
          <div className={`step ${step === 1 ? "active" : "done"}`}>
            <span className="step-badge">1</span> Email provider
          </div>
          <div className="step-line" />
          <div className={`step ${step === 2 ? "active" : ""}`}>
            <span className="step-badge">2</span>{" "}
            {provider?.auth === "oauth" ? "Sign in" : "App password"}
          </div>
        </div>

        {step === 1 && (
          <>
            <h2>Who is your email provider?</h2>
            <div className="provider-grid">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  className={`provider-card ${selected === p.id ? "selected" : ""}`}
                  onClick={() => setSelected(p.id)}
                  type="button"
                >
                  <div className="provider-row">
                    <span className="provider-icon">{p.icon}</span>
                    <span className="provider-label">{p.label}</span>
                    <span className={`radio ${selected === p.id ? "checked" : ""}`} />
                  </div>
                  <div className="provider-desc">{p.desc}</div>
                </button>
              ))}
            </div>
            <div className="wizard-footer">
              <button className="btn btn-primary" disabled={!selected} onClick={handleContinue}>
                Continue
              </button>
            </div>
          </>
        )}

        {step === 2 && provider?.auth === "oauth" && (
          <div className="oauth-step">
            <h2>Sign in with {provider.label}</h2>
            <p className="muted">
              You'll be redirected to {provider.label} to securely sign in. We never see your password.
            </p>
            <div className="wizard-footer">
              <button className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
              <button className="btn btn-primary" onClick={startOAuth}>
                Continue with {provider.label}
              </button>
            </div>
          </div>
        )}

        {step === 2 && provider?.auth === "password" && (
          <form onSubmit={submitPassword}>
            <h2>Connect {provider.label}</h2>
            <p className="muted">
              Use an app-specific password, not your regular login password.
            </p>

            <label className="field">
              Email address
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>

            <label className="field">
              App password
              <input
                type="password"
                required
                value={form.appPassword}
                onChange={(e) => setForm({ ...form, appPassword: e.target.value })}
              />
            </label>

            {provider.id === "other" && (
              <>
                <div className="field-row">
                  <label className="field">
                    IMAP host
                    <input
                      required
                      placeholder="imap.example.com"
                      value={form.imapHost}
                      onChange={(e) => setForm({ ...form, imapHost: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    IMAP port
                    <input
                      value={form.imapPort}
                      onChange={(e) => setForm({ ...form, imapPort: e.target.value })}
                    />
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    SMTP host
                    <input
                      required
                      placeholder="smtp.example.com"
                      value={form.smtpHost}
                      onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    SMTP port
                    <input
                      value={form.smtpPort}
                      onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
                    />
                  </label>
                </div>
              </>
            )}

            {error && <div className="error-text">{error}</div>}

            <div className="wizard-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
                Back
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? "Connecting…" : "Connect"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
