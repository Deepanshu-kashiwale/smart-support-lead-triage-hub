const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
  } catch {
    throw new Error("Cannot reach the backend. Check that the API is running and VITE_API_URL is correct.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export const api = {
  list: () => request("/api/inquiries"),
  create: body => request("/api/inquiries", { method: "POST", body: JSON.stringify(body) }),
  updateStatus: (id, status) => request(`/api/inquiries/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  remove: id => request(`/api/inquiries/${id}`, { method: "DELETE" })
};
