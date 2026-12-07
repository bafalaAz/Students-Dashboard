/**
 * Lumina LMS — Floating Pulse (Pronto) Class Chat Widget (Frames 54–59)
 */

import { esc } from "../api.js";
import { ICONS } from "../icons.js";

export function renderChatWidget(ctx) {
  const { state, ui } = ctx;
  if (!ui.chatOpen) return "";

  const channels = state.chat_channels || [];
  const activeId = ui.activeChatChannelId || (channels[0] ? channels[0].id : null);
  const channel = channels.find((c) => c.id === activeId) || channels[0];
  if (!channel) return "";

  const dueCount = state.assignments.filter((a) => a.status === "not_submitted").length;
  const unreadAnn = state.announcements.filter((a) => !a.is_read).length;

  const drawerHtml = ui.chatDrawerOpen
    ? `
    <div class="chat-drawer-overlay">
      <div class="chat-drawer-panel">
        <div style="padding:14px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <div class="avatar" style="width:36px;height:36px;background:var(--accent);font-size:13px;">SV</div>
            <div style="min-width:0;">
              <div style="font-weight:800;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(state.profile.campus)}</div>
              <div style="font-size:11.5px;color:var(--success);font-weight:700;">● ${esc(state.profile.name)}</div>
            </div>
          </div>
          <button class="btn btn-ghost btn-icon" data-action="chat-toggle-drawer">${ICONS.close}</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;border-bottom:1px solid var(--border-subtle);">
          <div style="padding:8px 10px;border-radius:10px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);font-size:11.5px;">
            <div style="font-weight:800;">Tasks</div>
            <div style="color:var(--text-muted);">${dueCount === 0 ? "Complete" : `${dueCount} upcoming`}</div>
          </div>
          <div style="padding:8px 10px;border-radius:10px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);font-size:11.5px;">
            <div style="font-weight:800;">Announcements</div>
            <div style="color:var(--text-muted);">${unreadAnn === 0 ? "Up to date" : `${unreadAnn} unread`}</div>
          </div>
        </div>

        <div style="padding:10px 8px;display:flex;flex-direction:column;gap:4px;">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);padding:4px 8px;">COURSE CHANNELS</div>
          ${channels
            .map(
              (ch) => `
            <button
              class="course-subnav-item ${ch.id === channel.id ? "active" : ""}"
              style="justify-content:space-between;padding:10px;"
              data-action="chat-select-channel"
              data-channel-id="${esc(ch.id)}"
            >
              <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                <span style="width:9px;height:9px;border-radius:50%;background:${ch.color};flex-shrink:0;"></span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;">${esc(ch.name)}</span>
              </span>
              ${ch.unread_count > 0 ? `<span class="badge badge-accent" style="font-size:10px;">${ch.unread_count}</span>` : ""}
            </button>
          `
            )
            .join("")}
        </div>
      </div>
      <div class="chat-drawer-scrim" data-action="chat-toggle-drawer"></div>
    </div>
  `
    : "";

  const searchFilter = (ui.chatSearchQuery || "").toLowerCase();
  const visibleMsgs = (channel.messages || []).filter(
    (m) => !searchFilter || m.body.toLowerCase().includes(searchFilter) || m.sender.toLowerCase().includes(searchFilter)
  );

  return `
    <div class="chat-window ${ui.chatExpanded ? "expanded" : ""}">
      <div class="chat-top-chrome">
        <div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:var(--success);">
          <span style="width:20px;height:20px;border-radius:6px;background:var(--success);color:#fff;display:inline-flex;align-items:center;justify-content:center;">${ICONS.chat}</span>
          <span>Pulse Chat</span>
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          <button class="btn btn-ghost btn-icon" style="width:26px;height:26px;" data-action="chat-toggle-expand" title="Expand / Resize">${ICONS.expand}</button>
          <button class="btn btn-ghost btn-icon" style="width:26px;height:26px;" data-action="chat-close" title="Close chat">${ICONS.close}</button>
        </div>
      </div>

      <div class="chat-channel-bar" style="border-bottom-color:${channel.color};">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
          <button class="btn btn-ghost btn-icon" style="width:30px;height:30px;" data-action="chat-toggle-drawer" title="Switch channel">${ICONS.chevLeft}</button>
          <div style="width:32px;height:32px;border-radius:9px;background:${channel.color}20;color:${channel.color};display:flex;align-items:center;justify-content:center;flex-shrink:0;">${ICONS.users}</div>
          <div style="min-width:0;">
            <div style="font-size:10.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(channel.short_code)}</div>
            <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(channel.name)}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:2px;">
          <button class="btn btn-ghost btn-icon" style="width:30px;height:30px;color:var(--success);" data-action="chat-video-call" data-channel="${esc(channel.name)}" title="Start Study Call">${ICONS.video}</button>
          <button class="btn btn-ghost btn-icon" style="width:30px;height:30px;" data-action="chat-toggle-search" title="Search messages">${ICONS.search}</button>
          <button class="btn btn-ghost btn-icon" style="width:30px;height:30px;" data-action="chat-toggle-mute" data-channel-id="${esc(channel.id)}" title="${channel.muted ? "Unmute notifications" : "Mute notifications"}">${ICONS.bell}</button>
        </div>
      </div>

      ${
        ui.chatSearchOpen
          ? `<div style="padding:8px 12px;background:var(--bg-surface-subtle);border-bottom:1px solid var(--border-subtle);">
              <input class="input" style="height:32px;font-size:12.5px;" type="search" placeholder="Search messages in this channel..." value="${esc(ui.chatSearchQuery || "")}" data-action="chat-search-input" />
            </div>`
          : ""
      }

      <div class="chat-messages" id="chat-messages-scroll">
        <div class="chat-intro">
          <div style="font-size:15px;font-weight:800;margin-bottom:4px;">${esc(channel.name)}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">${esc(channel.created_label)} · Course Study Group</div>
          <span class="badge ${channel.muted ? "badge-muted" : "badge-success"}">${channel.muted ? "Notifications Muted" : "Notifications Active"}</span>
        </div>

        ${visibleMsgs
          .map(
            (m) => `
          <div class="chat-bubble-row ${m.is_me ? "me" : ""}">
            <div class="avatar" style="width:30px;height:30px;background:${m.sender_color};font-size:11px;">${esc(m.sender_initials)}</div>
            <div style="min-width:0;max-width:78%;">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;${m.is_me ? "text-align:right;" : ""}">
                <strong>${esc(m.sender)}</strong> · ${esc(m.sent_at)}
              </div>
              <div class="chat-bubble" style="max-width:100%;">${esc(m.body)}</div>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <form class="chat-composer" data-action="chat-send-form" data-channel-id="${esc(channel.id)}">
        <input
          class="input"
          name="chatInput"
          style="height:36px;border-radius:999px;padding:0 14px;"
          placeholder="Type a message. Use @ to mention..."
          autocomplete="off"
        />
        <button class="btn btn-primary btn-icon" style="border-radius:50%;width:36px;height:36px;" type="submit" title="Send">${ICONS.send}</button>
      </form>

      ${drawerHtml}
    </div>
  `;
}
