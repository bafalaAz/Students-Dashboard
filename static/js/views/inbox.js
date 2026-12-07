/**
 * Lumina LMS — Inbox (Conversations) Split-Pane View
 */

import { esc } from "../api.js";
import { ICONS } from "../icons.js";

export function renderInboxView(ctx) {
  const { state, ui } = ctx;
  const courseFilter = ui.inboxCourseFilter || "all";
  const folderFilter = ui.inboxFolder || "inbox";
  const query = (ui.inboxQuery || "").toLowerCase();
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  const filtered = state.conversations.filter((c) => {
    if (courseFilter !== "all" && c.course_id !== courseFilter) return false;
    if (folderFilter === "inbox" && c.folder !== "inbox") return false;
    if (folderFilter === "unread" && (!c.is_unread || c.folder === "archived")) return false;
    if (folderFilter === "starred" && !c.is_starred) return false;
    if (folderFilter === "sent" && c.folder !== "sent") return false;
    if (folderFilter === "archived" && c.folder !== "archived") return false;
    if (query) {
      const hay = `${c.subject} ${c.participants} ${(c.messages || []).map((m) => m.body).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const selected = state.conversations.find((c) => c.id === ui.selectedConversationId) || null;

  const toolbar = `
    <div class="inbox-toolbar">
      <div class="inbox-filters">
        <select class="select" style="width:220px;" data-action="inbox-course-filter">
          <option value="all" ${courseFilter === "all" ? "selected" : ""}>All Courses</option>
          ${state.courses
            .map(
              (c) => `<option value="${esc(c.id)}" ${courseFilter === c.id ? "selected" : ""}>${esc(c.nickname || c.title)}</option>`
            )
            .join("")}
        </select>

        <select class="select" style="width:170px;" data-action="inbox-folder-filter">
          <option value="inbox" ${folderFilter === "inbox" ? "selected" : ""}>Inbox</option>
          <option value="unread" ${folderFilter === "unread" ? "selected" : ""}>Unread</option>
          <option value="starred" ${folderFilter === "starred" ? "selected" : ""}>Starred</option>
          <option value="sent" ${folderFilter === "sent" ? "selected" : ""}>Sent</option>
          <option value="archived" ${folderFilter === "archived" ? "selected" : ""}>Archived</option>
        </select>

        <div style="position:relative;flex:1;min-width:190px;max-width:340px;">
          <input class="input" type="search" placeholder="Search conversations..." value="${esc(ui.inboxQuery || "")}" data-action="inbox-search" />
        </div>
      </div>

      <div class="inbox-actions">
        <button class="btn btn-primary" data-action="open-compose-modal" title="Compose a new message">
          ${ICONS.compose} Compose
        </button>
        ${
          selected
            ? `
          <button class="btn btn-icon" data-action="inbox-toggle-unread" data-id="${selected.id}" title="${selected.is_unread ? "Mark Read" : "Mark Unread"}">${ICONS.mail}</button>
          <button class="btn btn-icon" data-action="inbox-archive" data-id="${selected.id}" title="${selected.folder === "archived" ? "Move to Inbox" : "Archive"}">${ICONS.archive}</button>
          <button class="btn btn-icon btn-danger" data-action="inbox-delete" data-id="${selected.id}" title="Delete conversation">${ICONS.trash}</button>
        `
            : ""
        }
      </div>
    </div>
  `;

  const listHtml = filtered.length
    ? filtered
        .map((c) => {
          const lastMsg = (c.messages || [])[c.messages.length - 1];
          const snippet = lastMsg ? lastMsg.body : "";
          const course = c.course_id ? courseMap[c.course_id] : null;
          const isSelected = selected && selected.id === c.id;
          return `
            <div class="conv-row ${isSelected ? "selected" : ""}" data-action="select-conversation" data-id="${c.id}">
              <span class="conv-unread-dot ${c.is_unread ? "unread" : ""}"></span>
              <div class="conv-body">
                <div class="conv-top">
                  <span class="conv-date">${esc(c.updated_date)}</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <span class="conv-count">${(c.messages || []).length}</span>
                    <button
                      class="star-btn ${c.is_starred ? "starred" : ""}"
                      data-action="inbox-toggle-star"
                      data-id="${c.id}"
                      title="${c.is_starred ? "Unstar" : "Star"}"
                    >${c.is_starred ? ICONS.starFilled : ICONS.star}</button>
                  </div>
                </div>
                <div class="conv-participants">${esc(c.participants)}</div>
                <div class="conv-subject">${esc(c.subject)}</div>
                <div class="conv-snippet">${esc(snippet)}</div>
                ${
                  course
                    ? `<div style="margin-top:5px;"><span class="badge badge-muted" style="font-size:10.5px;border-left:3px solid ${course.color};">${esc(course.code.split("·")[0].trim())}</span></div>`
                    : ""
                }
              </div>
            </div>
          `;
        })
        .join("")
    : `<div style="padding:40px 20px;text-align:center;color:var(--text-muted);">No conversations in this view.</div>`;

  let detailHtml = "";
  if (!selected) {
    detailHtml = `
      <div class="inbox-empty">
        <div style="width:76px;height:76px;border-radius:20px;background:var(--bg-surface);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:center;color:var(--text-muted);box-shadow:var(--shadow-sm);">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
        </div>
        <h3 style="margin:0;color:var(--text-secondary);">No Conversations Selected</h3>
        <p style="margin:0;font-size:13px;">Choose a thread on the left or compose a new message to your instructor or classmates.</p>
      </div>
    `;
  } else {
    const course = selected.course_id ? courseMap[selected.course_id] : null;
    detailHtml = `
      <div class="inbox-thread-header">
        <div>
          <h2 style="margin:0;font-size:18px;font-weight:800;">${esc(selected.subject)}</h2>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">
            ${esc(selected.participants)}
            ${course ? ` · <strong style="color:${course.color};">${esc(course.nickname || course.title)}</strong>` : ""}
          </div>
        </div>
        <button class="star-btn ${selected.is_starred ? "starred" : ""}" data-action="inbox-toggle-star" data-id="${selected.id}">
          ${selected.is_starred ? ICONS.starFilled : ICONS.star}
        </button>
      </div>
      <div class="inbox-thread-messages">
        ${(selected.messages || [])
          .map(
            (m) => `
          <article class="thread-msg-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="avatar" style="width:34px;height:34px;background:${m.sender_color};font-size:12px;">${esc(m.sender_initials)}</div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;">${esc(m.sender)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">${esc(m.sent_at)}</div>
                </div>
              </div>
            </div>
            <div style="font-size:13.5px;line-height:1.6;color:var(--text-primary);white-space:pre-wrap;">${esc(m.body)}</div>
          </article>
        `
          )
          .join("")}
      </div>
      <form class="inbox-reply-box" data-action="inbox-reply-form" data-id="${selected.id}">
        <textarea class="textarea" name="replyBody" rows="2" style="min-height:46px;flex:1;" placeholder="Write a reply to ${esc(selected.participants)}..."></textarea>
        <button class="btn btn-primary" type="submit">${ICONS.send} Send</button>
      </form>
    `;
  }

  return `
    <div class="inbox-shell">
      ${toolbar}
      <div class="inbox-split">
        <div class="inbox-list">${listHtml}</div>
        <div class="inbox-detail">${detailHtml}</div>
      </div>
    </div>
  `;
}
