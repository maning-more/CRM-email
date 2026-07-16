const BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const api = {
  base: BASE_URL,
  me: () => request("/api/auth/me"),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  connectWithPassword: (payload) =>
    request("/api/auth/password", { method: "POST", body: JSON.stringify(payload) }),
  listMessages: (type) => request(`/api/emails?type=${type}`),
  sendMessage: (payload) =>
    request("/api/emails/send", { method: "POST", body: JSON.stringify(payload) }),
  listDrafts: () => request("/api/emails/drafts"),
  saveDraft: (payload) =>
    request("/api/emails/drafts", { method: "POST", body: JSON.stringify(payload) }),
  deleteDraft: (id) => request(`/api/emails/drafts/${id}`, { method: "DELETE" }),
};
