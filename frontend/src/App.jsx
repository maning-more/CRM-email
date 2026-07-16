import React from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import Home from "./components/Home.jsx";
import ConnectWizard from "./components/ConnectWizard.jsx";
import Inbox from "./components/Inbox.jsx";
import LeadsList from "./components/LeadsList.jsx";
import CreateLead from "./components/CreateLead.jsx";
import LeadDetail from "./components/LeadDetail.jsx";

function TopNav() {
  const location = useLocation();
  const isActive = (prefix) => location.pathname === prefix || location.pathname.startsWith(prefix + "/");
  return (
    <nav className="top-nav">
      <Link to="/" className={`top-nav-link ${location.pathname === "/" ? "active" : ""}`}>Mailbox</Link>
      <Link to="/inbox" className={`top-nav-link ${isActive("/inbox") ? "active" : ""}`}>Inbox</Link>
      <Link to="/leads" className={`top-nav-link ${isActive("/leads") ? "active" : ""}`}>Leads</Link>
    </nav>
  );
}

export default function App() {
  return (
    <>
      <TopNav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/connect" element={<ConnectWizard />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/leads" element={<LeadsList />} />
        <Route path="/leads/new" element={<CreateLead />} />
        <Route path="/leads/:id" element={<LeadDetail />} />
      </Routes>
    </>
  );
}
