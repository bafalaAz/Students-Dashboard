/**
 * Lumina LMS — API Client & Formatting Utilities (Multi-User Auth Enabled)
 */

async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({ error: res.statusText }));
  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  getSession: () => request("/api/auth/session"),
  login: (identifier, password) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify({ identifier, password }) }),
  register: (data) =>
    request("/api/auth/register", { method: "POST", body: JSON.stringify(data) }),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  bootstrap: () => request("/api/bootstrap"),
  updateProfile: (data) => request("/api/profile", { method: "PATCH", body: JSON.stringify(data) }),
  updatePreferences: (data) => request("/api/preferences", { method: "PATCH", body: JSON.stringify(data) }),
  updateCourse: (id, data) => request(`/api/courses/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) }),
  createAssignment: (data) => request("/api/assignments", { method: "POST", body: JSON.stringify(data) }),
  updateAssignment: (id, data) => request(`/api/assignments/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  gradeSubmission: (data) => request("/api/instructor/grade", { method: "POST", body: JSON.stringify(data) }),
  postAnnouncement: (data) => request("/api/instructor/announcements", { method: "POST", body: JSON.stringify(data) }),
  toggleModuleItem: (id, completed) => request(`/api/module-items/${id}`, { method: "PATCH", body: JSON.stringify({ completed }) }),
  toggleAnnouncementRead: (id, is_read) => request(`/api/announcements/${id}`, { method: "PATCH", body: JSON.stringify({ is_read }) }),
  markAllAnnouncementsRead: () => request("/api/announcements/mark-all-read", { method: "POST", body: "{}" }),
  createCalendarEvent: (data) => request("/api/calendar/events", { method: "POST", body: JSON.stringify(data) }),
  deleteCalendarEvent: (id) => request(`/api/calendar/events/${id}`, { method: "DELETE" }),
  createConversation: (data) => request("/api/conversations", { method: "POST", body: JSON.stringify(data) }),
  replyConversation: (id, body) => request(`/api/conversations/${id}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
  updateConversation: (id, data) => request(`/api/conversations/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteConversation: (id) => request(`/api/conversations/${id}`, { method: "DELETE" }),
  createStudioCollection: (name) => request("/api/studio/collections", { method: "POST", body: JSON.stringify({ name }) }),
  createStudioMedia: (data) => request("/api/studio/media", { method: "POST", body: JSON.stringify(data) }),
  updateStudioMedia: (id, data) => request(`/api/studio/media/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteStudioMedia: (id) => request(`/api/studio/media/${id}`, { method: "DELETE" }),
  sendChatMessage: (channelId, body) => request(`/api/chat/${encodeURIComponent(channelId)}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
  updateChatChannel: (channelId, data) => request(`/api/chat/${encodeURIComponent(channelId)}`, { method: "PATCH", body: JSON.stringify(data) }),
  logHistory: (data) => request("/api/history", { method: "POST", body: JSON.stringify(data) }),
  markReleaseNotesSeen: () => request("/api/release-notes/mark-seen", { method: "POST", body: "{}" }),
  resetDemo: () => request("/api/reset", { method: "POST", body: "{}" }),
};

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDueBadge(dueDate, dueTime, status, todayStr = "2026-12-03") {
  if (status === "submitted") return { text: "Submitted", cls: "done" };
  if (status === "graded") return { text: "Graded", cls: "done" };
  if (status === "missing") return { text: `Missing · ${formatShortDate(dueDate)}`, cls: "missing" };
  const today = new Date(`${todayStr}T00:00:00`);
  const target = new Date(`${dueDate}T00:00:00`);
  const diffDays = Math.round((target - today) / 86400000);
  if (diffDays === 0) return { text: `Today ${dueTime}`, cls: "urgent" };
  if (diffDays === 1) return { text: `Tomorrow ${dueTime}`, cls: "urgent" };
  return { text: `${formatShortDate(dueDate)} ${dueTime}`, cls: "" };
}

export function formatShortDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${m}/${d}/${y}`;
}

export function computeOverallGPA(courses) {
  const graded = courses.filter((c) => c.is_graded && c.current_pct !== null && c.credits > 0);
  if (!graded.length) return "—";
  let pts = 0;
  let creds = 0;
  for (const c of graded) {
    const p = c.current_pct;
    let gp = 0;
    if (p >= 93) gp = 4.0;
    else if (p >= 90) gp = 3.7;
    else if (p >= 87) gp = 3.3;
    else if (p >= 83) gp = 3.0;
    else if (p >= 80) gp = 2.7;
    else if (p >= 77) gp = 2.3;
    else if (p >= 73) gp = 2.0;
    else if (p >= 70) gp = 1.7;
    else if (p >= 60) gp = 1.0;
    pts += gp * c.credits;
    creds += c.credits;
  }
  return creds > 0 ? (pts / creds).toFixed(2) : "—";
}
