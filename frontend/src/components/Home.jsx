import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function Home() {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);

  useEffect(() => {
    api.me().then((res) => (res.connected ? setAccount(res) : null)).catch(() => {});
  }, []);

  return (
    <div className="page-center">
      <div className="home-card">
        <h1>Mailbox Manager</h1>
        <p className="muted">Connect an email account to view and send messages.</p>

        {account ? (
          <div className="connected-banner">
            <span>Connected as <strong>{account.email}</strong> ({account.provider})</span>
            <button className="btn btn-primary" onClick={() => navigate("/inbox")}>
              Go to Inbox
            </button>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={() => navigate("/connect")}>
            + Connect Email
          </button>
        )}
      </div>
    </div>
  );
}
