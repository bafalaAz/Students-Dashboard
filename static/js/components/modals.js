/**
 * Lumina LMS — Modals & Quick Command Palette (Ctrl+K)
 */

import { esc, formatDueBadge, formatShortDate } from "../api.js";
import { ICONS } from "../icons.js";

const COURSE_SWATCHES = ["#C84228", "#EA7E1B", "#0D8A8A", "#1D8358", "#1B2840", "#8B2FC9", "#0284C7", "#B93224"];
const ACCENTS = [
  { id: "heritage", name: "Savanna Heritage", hex: "#C84228" },
  { id: "teal", name: "Kente Teal", hex: "#0D8A8A" },
  { id: "indigo", name: "Royal Indigo", hex: "#4F46E5" },
  { id: "plum", name: "Velvet Plum", hex: "#8B2FC9" },
  { id: "ocean", name: "Pacific Ocean", hex: "#0284C7" },
];

export function renderModal(ctx) {
  const { state, ui } = ctx;
  const modal = ui.modal;
  if (!modal) return "";

  if (modal.type === "assignment") return renderAssignmentModal(state, modal.id);
  if (modal.type === "customize") return renderCustomizeDashboardModal(state);
  if (modal.type === "course-customize") return renderCourseCustomizeModal(state, modal.courseId);
  if (modal.type === "new-task") return renderNewTaskModal(state, modal.courseId);
  if (modal.type === "new-event") return renderNewEventModal(state);
  if (modal.type === "event-detail") return renderEventDetailModal(state, modal.id);
  if (modal.type === "cal-feed") return renderCalendarFeedModal();
  if (modal.type === "compose") return renderComposeModal(state, modal);
  if (modal.type === "file-preview") return renderFilePreviewModal(state, modal.id);
  if (modal.type === "add-media") return renderAddMediaModal(state, modal.collectionId);
  if (modal.type === "new-collection") return renderNewCollectionModal();
  if (modal.type === "media-player") return renderMediaPlayerModal(state, modal.id);
  if (modal.type === "profile") return renderProfileModal(state);
  if (modal.type === "notifications") return renderNotificationsModal();
  if (modal.type === "qr") return renderQrModal(state);
  if (modal.type === "all-files") return renderAllFilesModal(state);
  if (modal.type === "logout") return renderLogoutModal(state);
  if (modal.type === "speedgrader") return renderSpeedGraderModal(state, modal.assignmentId, modal.studentId);
  if (modal.type === "post-announcement") return renderPostAnnouncementModal(state);
  return "";
}

function renderAssignmentModal(state, id) {
  const a = state.assignments.find((x) => x.id === Number(id));
  if (!a) return "";
  const course = state.courses.find((c) => c.id === a.course_id) || { title: a.course_id, color: "#4F46E5" };
  const badge = formatDueBadge(a.due_date, a.due_time, a.status, state.server_today);
  const canSubmit = a.status !== "graded";

  return `
    <div class="modal-card wide">
      <div class="modal-head">
        <div>
          <div style="font-size:12px;font-weight:800;color:${course.color};">${esc(course.nickname || course.title)} · ${esc(a.category)}</div>
          <h3>${esc(a.title)}</h3>
        </div>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
          <span class="due-pill ${badge.cls}">${ICONS.calendar} ${esc(badge.text)}</span>
          <span class="badge badge-muted">${a.points_possible} Points Possible</span>
          <span class="badge badge-accent">${esc(a.module_name)}</span>
          ${a.score !== null ? `<span class="badge badge-success">Graded: ${a.score} / ${a.points_possible}</span>` : ""}
        </div>

        <div style="padding:14px 16px;border-radius:12px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);margin-bottom:18px;">
          <div style="font-size:12px;font-weight:800;color:var(--text-muted);margin-bottom:6px;">INSTRUCTIONS</div>
          <p style="margin:0;color:var(--text-primary);line-height:1.6;">${esc(a.description || "Complete and submit before the deadline.")}</p>
        </div>

        ${
          a.submitted_at
            ? `<div style="padding:12px 14px;border-radius:10px;background:var(--success-soft);border:1px solid var(--success-border);color:var(--success);font-size:13px;font-weight:700;margin-bottom:16px;">
                Submitted on ${esc(a.submitted_at)}${a.submission_file ? ` · Attachment: ${esc(a.submission_file)}` : ""}
              </div>`
            : ""
        }

        ${
          a.feedback
            ? `<div style="padding:12px 14px;border-radius:10px;background:var(--accent-soft);border:1px solid var(--accent-border);color:var(--text-primary);font-size:13px;margin-bottom:16px;">
                <div style="font-size:11px;font-weight:800;color:var(--accent-text);text-transform:uppercase;margin-bottom:4px;">Instructor Feedback ${a.graded_at ? `· ${esc(a.graded_at)}` : ""}</div>
                <div>${esc(a.feedback)}</div>
              </div>`
            : ""
        }

        <form id="assignment-submit-form" data-action="submit-assignment-form" data-id="${a.id}">
          <div style="margin-bottom:14px;">
            <label class="field-label">Submission Text / Notes</label>
            <textarea class="textarea" name="submission_text" placeholder="Type your response, paste a GitHub link, or add submission notes...">${esc(a.submission_text || "")}</textarea>
          </div>
          <div style="margin-bottom:10px;">
            <label class="field-label">Attach File (Optional)</label>
            <input class="input" type="file" name="submission_file_input" />
            ${a.submission_file ? `<div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Current file: <strong>${esc(a.submission_file)}</strong></div>` : ""}
          </div>
        </form>
      </div>
      <div class="modal-foot">
        <button class="btn" data-action="open-course" data-course-id="${esc(course.id)}">Go to Course</button>
        <button class="btn" data-action="close-modal">Close</button>
        ${
          canSubmit
            ? `<button class="btn btn-primary" type="submit" form="assignment-submit-form">${ICONS.upload} ${a.status === "submitted" ? "Resubmit Assignment" : "Submit Assignment"}</button>`
            : ""
        }
      </div>
    </div>
  `;
}

function renderCustomizeDashboardModal(state) {
  const prefs = state.preferences;
  const visible = new Set(prefs.visible_widgets || []);
  const widgetList = [
    { id: "snapshot", label: "Academic Pulse Strip (GPA, Deadlines, Completion)" },
    { id: "coursework", label: "Course work & KPI Summary Counts" },
    { id: "announcements", label: "Announcements Feed" },
    { id: "grades", label: "Course grades Cards" },
    { id: "people", label: "People & Quick Messaging" },
  ];

  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Customize Dashboard &amp; Theme</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:18px;">
        <div>
          <div style="font-size:12px;font-weight:800;color:var(--text-muted);margin-bottom:10px;">ACCENT COLOR PALETTE</div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
            ${ACCENTS.map(
              (ac) => `
              <button
                class="btn ${prefs.accent_theme === ac.id ? "btn-soft" : ""}"
                style="justify-content:flex-start;"
                data-action="set-accent-theme"
                data-theme="${ac.id}"
              >
                <span style="width:16px;height:16px;border-radius:50%;background:${ac.hex};"></span>
                <span>${ac.name}</span>
              </button>
            `
            ).join("")}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;padding-top:12px;border-top:1px solid var(--border-subtle);">
          <div style="font-size:12px;font-weight:800;color:var(--text-muted);">VISIBLE DASHBOARD WIDGETS</div>
          ${widgetList
            .map(
              (w) => `
            <label class="switch-wrap" style="justify-content:space-between;width:100%;">
              <span>${w.label}</span>
              <button type="button" class="switch ${visible.has(w.id) ? "on" : ""}" data-action="toggle-widget" data-widget="${w.id}"></button>
            </label>
          `
            )
            .join("")}
        </div>

        <div style="padding-top:12px;border-top:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:13px;font-weight:600;color:var(--text-secondary);">Campus Next Steps Alert Banner</span>
          <button class="btn btn-sm" data-action="toggle-pref" data-pref="banner_dismissed">
            ${prefs.banner_dismissed ? "Show Banner" : "Hide Banner"}
          </button>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" data-action="close-modal">Done</button>
      </div>
    </div>
  `;
}

function renderCourseCustomizeModal(state, courseId) {
  const c = state.courses.find((x) => x.id === courseId);
  if (!c) return "";
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Customize Course Card</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="save-course-customize" data-course-id="${esc(c.id)}">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:16px;">
          <div>
            <label class="field-label">Course Nickname (Optional)</label>
            <input class="input" name="nickname" value="${esc(c.nickname || "")}" placeholder="${esc(c.title)}" />
          </div>
          <div>
            <label class="field-label">Card &amp; Calendar Color</label>
            <input type="hidden" name="color" id="course-color-val" value="${esc(c.color)}" />
            <div class="swatch-row">
              ${COURSE_SWATCHES.map(
                (hex) => `
                <button
                  type="button"
                  class="swatch-btn ${c.color.toLowerCase() === hex.toLowerCase() ? "active" : ""}"
                  style="background:${hex};"
                  data-action="pick-course-swatch"
                  data-color="${hex}"
                ></button>
              `
              ).join("")}
            </div>
          </div>
          <label class="switch-wrap" style="justify-content:space-between;">
            <span>Pin to Dashboard &amp; Courses Drawer</span>
            <input type="checkbox" name="favorited" ${c.favorited ? "checked" : ""} />
          </label>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </div>
      </form>
    </div>
  `;
}

function renderNewTaskModal(state, defaultCourseId) {
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Add Coursework / Study Task</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="create-task-form">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="field-label">Task Title</label>
            <input class="input" name="title" required placeholder="e.g., Review x86-64 Bitwise Practice Sheet" />
          </div>
          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Course</label>
              <select class="select" name="course_id">
                ${state.courses
                  .map(
                    (c) => `<option value="${esc(c.id)}" ${defaultCourseId === c.id ? "selected" : ""}>${esc(c.nickname || c.title)}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div>
              <label class="field-label">Category</label>
              <select class="select" name="category">
                <option value="Homework">Homework</option>
                <option value="Lab">Lab</option>
                <option value="Study">Study Task</option>
                <option value="Project">Project</option>
              </select>
            </div>
          </div>
          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Due Date</label>
              <input class="input" type="date" name="due_date" value="2026-12-05" required />
            </div>
            <div>
              <label class="field-label">Points</label>
              <input class="input" type="number" name="points_possible" value="20" min="0" />
            </div>
          </div>
          <div>
            <label class="field-label">Notes / Instructions</label>
            <textarea class="textarea" name="description" placeholder="Optional details..."></textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Create Task</button>
        </div>
      </form>
    </div>
  `;
}

function renderNewEventModal(state) {
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Create Calendar Event</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="create-event-form">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="field-label">Event Title</label>
            <input class="input" name="title" required placeholder="e.g., Library Study Group for Calculus II" />
          </div>
          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Date</label>
              <input class="input" type="date" name="event_date" value="2026-12-04" required />
            </div>
            <div>
              <label class="field-label">Time</label>
              <input class="input" name="start_time" value="4:00 PM" />
            </div>
          </div>
          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Calendar</label>
              <select class="select" name="course_id">
                <option value="">Personal (${esc(state.profile.name)})</option>
                ${state.courses.map((c) => `<option value="${esc(c.id)}">${esc(c.nickname || c.title)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="field-label">Location</label>
              <input class="input" name="location" placeholder="Room 1011 or Zoom" />
            </div>
          </div>
          <div>
            <label class="field-label">Notes</label>
            <textarea class="textarea" name="notes" placeholder="Agenda or study links..."></textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Add to Calendar</button>
        </div>
      </form>
    </div>
  `;
}

function renderEventDetailModal(state, id) {
  const ev = state.calendar_events.find((x) => x.id === Number(id));
  if (!ev) return "";
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>${esc(ev.title)}</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
        <div><strong>Date:</strong> ${formatShortDate(ev.event_date)} · ${esc(ev.start_time)} – ${esc(ev.end_time)}</div>
        ${ev.location ? `<div><strong>Location:</strong> ${esc(ev.location)}</div>` : ""}
        ${ev.notes ? `<p style="margin:6px 0 0;color:var(--text-secondary);">${esc(ev.notes)}</p>` : ""}
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger" data-action="delete-event" data-id="${ev.id}">${ICONS.trash} Delete Event</button>
        <button class="btn btn-primary" data-action="close-modal">Close</button>
      </div>
    </div>
  `;
}

function renderCalendarFeedModal() {
  const feedUrl = `${window.location.origin}/api/calendar/feed.ics`;
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Calendar Feed Subscription (.ics)</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <p style="margin-top:0;color:var(--text-secondary);">Subscribe to your Lumina deadlines and study sessions in Apple Calendar, Google Calendar, or Outlook:</p>
        <input class="input" readonly value="${esc(feedUrl)}" style="font-family:var(--font-mono);font-size:12.5px;margin-bottom:14px;" />
        <a class="btn btn-primary" href="/api/calendar/feed.ics" download="lumina-calendar.ics" style="text-decoration:none;">
          ${ICONS.download} Download lumina-calendar.ics
        </a>
      </div>
      <div class="modal-foot">
        <button class="btn" data-action="close-modal">Close</button>
      </div>
    </div>
  `;
}

function renderComposeModal(state, modal) {
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Compose Message</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="compose-message-form">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="field-label">Course</label>
            <select class="select" name="course_id">
              <option value="">General / Campus</option>
              ${state.courses
                .map(
                  (c) => `<option value="${esc(c.id)}" ${modal.courseId === c.id ? "selected" : ""}>${esc(c.nickname || c.title)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div>
            <label class="field-label">To</label>
            <input class="input" name="recipient" required value="${esc(modal.recipient || "")}" list="lumina-people-list" placeholder="Type instructor or classmate name..." />
            <datalist id="lumina-people-list">
              ${state.people.map((p) => `<option value="${esc(p.name)}"></option>`).join("")}
            </datalist>
          </div>
          <div>
            <label class="field-label">Subject</label>
            <input class="input" name="subject" required placeholder="e.g., Question about Homework 9" />
          </div>
          <div>
            <label class="field-label">Message</label>
            <textarea class="textarea" name="body" required rows="5" placeholder="Write your message..."></textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${ICONS.send} Send Message</button>
        </div>
      </form>
    </div>
  `;
}

function renderFilePreviewModal(state, itemId) {
  const allItems = state.modules.flatMap((m) => m.items || []);
  const item = allItems.find((x) => x.id === Number(itemId));
  if (!item) return "";
  return `
    <div class="modal-card wide">
      <div class="modal-head">
        <div>
          <div style="font-size:12px;color:var(--text-muted);font-weight:700;">${esc(item.meta)}</div>
          <h3>${esc(item.title)}</h3>
        </div>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        ${
          item.item_type === "code"
            ? `<pre class="code-preview">${esc(item.content)}</pre>`
            : `<div style="padding:20px;border-radius:12px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);white-space:pre-wrap;line-height:1.7;font-size:14px;">${esc(item.content)}</div>`
        }
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" data-action="close-modal">Done Reading</button>
      </div>
    </div>
  `;
}

function renderAddMediaModal(state, collectionId) {
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Add Video to Studio</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="add-studio-media-form">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="field-label">Video Title</label>
            <input class="input" name="title" required placeholder="e.g., Lab 12 Firewall Demo Walkthrough" />
          </div>
          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Collection</label>
              <select class="select" name="collection_id">
                ${state.studio_collections
                  .map(
                    (c) => `<option value="${c.id}" ${Number(collectionId) === c.id ? "selected" : ""}>${esc(c.name)}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div>
              <label class="field-label">Duration</label>
              <input class="input" name="duration" value="05:15" />
            </div>
          </div>
          <div>
            <label class="field-label">Upload Local Video File (Optional — MP4 / WebM)</label>
            <input class="input" type="file" name="video_file" accept="video/*" />
          </div>
          <div>
            <label class="field-label">Cover Color</label>
            <select class="select" name="thumbnail_color">
              <option value="#4F46E5">Royal Indigo</option>
              <option value="#0D9488">Emerald Teal</option>
              <option value="#7C3AED">Velvet Plum</option>
              <option value="#0284C7">Pacific Sky</option>
              <option value="#E11D48">Crimson Rose</option>
            </select>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${ICONS.upload} Save to Studio</button>
        </div>
      </form>
    </div>
  `;
}

function renderNewCollectionModal() {
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Create New Studio Collection</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="create-collection-form">
        <div class="modal-body">
          <label class="field-label">Collection Name</label>
          <input class="input" name="name" required placeholder="e.g., Finals Review Clips" />
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Create Folder</button>
        </div>
      </form>
    </div>
  `;
}

function renderMediaPlayerModal(state, id) {
  const m = (state.studio_media || []).find((x) => x.id === Number(id));
  if (!m) return "";
  const notes = m.notes || [];
  return `
    <div class="modal-card wide">
      <div class="modal-head">
        <div>
          <div style="font-size:12px;color:var(--text-muted);font-weight:700;">Lumina Studio · ${esc(m.created_at)} · ${m.views} views</div>
          <h3>${esc(m.title)}</h3>
        </div>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        ${
          m.file_path
            ? `<video controls style="width:100%;max-height:360px;border-radius:12px;background:#000;margin-bottom:18px;" src="${esc(m.file_path)}"></video>`
            : `<div style="height:260px;border-radius:14px;background:linear-gradient(135deg, ${m.thumbnail_color}, #0f172a);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;margin-bottom:18px;position:relative;">
                <div class="media-play-btn" style="width:66px;height:66px;margin-bottom:12px;">${ICONS.play}</div>
                <div style="font-weight:800;font-size:15px;">${esc(m.title)}</div>
                <div style="font-size:12px;opacity:0.8;margin-top:4px;">Interactive Study Clip · Duration ${esc(m.duration)}</div>
              </div>`
        }
        <h4 style="margin:0 0 10px;">Timestamped Study Notes (${notes.length})</h4>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
          ${
            notes.length
              ? notes
                  .map(
                    (n) => `
                <div style="display:flex;gap:10px;padding:10px 12px;border-radius:10px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);">
                  <span class="badge badge-accent" style="font-family:var(--font-mono);">${esc(n.time)}</span>
                  <span style="font-size:13px;">${esc(n.text)}</span>
                </div>
              `
                  )
                  .join("")
              : `<div style="font-size:13px;color:var(--text-muted);">No notes yet. Add a timestamped bookmark below!</div>`
          }
        </div>
        <form data-action="add-media-note-form" data-id="${m.id}" style="display:flex;gap:8px;">
          <input class="input" name="note_time" style="width:90px;font-family:var(--font-mono);" value="01:20" required />
          <input class="input" name="note_text" style="flex:1;" placeholder="Add a study note at this timestamp..." required />
          <button class="btn btn-primary" type="submit">Add Note</button>
        </form>
      </div>
    </div>
  `;
}

function renderProfileModal(state) {
  const p = state.profile;
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Student Profile</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="save-profile-form">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="field-label">Full Name</label>
            <input class="input" name="name" value="${esc(p.name)}" required />
          </div>
          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Email</label>
              <input class="input" name="email" value="${esc(p.email)}" required />
            </div>
            <div>
              <label class="field-label">Campus</label>
              <input class="input" name="campus" value="${esc(p.campus)}" required />
            </div>
          </div>
          <div>
            <label class="field-label">Major / Program</label>
            <input class="input" name="major" value="${esc(p.major)}" />
          </div>
          <div>
            <label class="field-label">Bio</label>
            <textarea class="textarea" name="bio">${esc(p.bio)}</textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Profile</button>
        </div>
      </form>
    </div>
  `;
}

function renderNotificationsModal() {
  const prefs = [
    "Due Date Reminders (24 hours before)",
    "New Grade Posted",
    "Course Announcements",
    "Inbox Messages & Replies",
    "Pulse Class Chat @mentions",
  ];
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Notification Preferences</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
        ${prefs
          .map(
            (label) => `
          <label class="switch-wrap" style="justify-content:space-between;width:100%;">
            <span>${label}</span>
            <button type="button" class="switch on" data-action="toast-link" data-label="Updated preference: ${label}"></button>
          </label>
        `
          )
          .join("")}
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" data-action="close-modal">Done</button>
      </div>
    </div>
  `;
}

function renderQrModal(state) {
  // Deterministic clean QR-style matrix SVG
  const cells = [];
  for (let r = 0; r < 11; r++) {
    for (let c = 0; c < 11; c++) {
      const corner = (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      const fill = corner || ((r * 7 + c * 13 + r * c) % 3 === 0);
      if (fill) cells.push(`<rect x="${12 + c * 14}" y="${12 + r * 14}" width="11" height="11" rx="2" fill="#0f172a"/>`);
    }
  }
  return `
    <div class="modal-card" style="width:420px;text-align:center;">
      <div class="modal-head">
        <h3>QR for Mobile Login</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <p style="margin-top:0;font-size:13px;color:var(--text-secondary);">Scan this one-time code in the <strong>Lumina Student Mobile</strong> app to sign in instantly as <strong>${esc(state.profile.name)}</strong>.</p>
        <div style="display:inline-block;padding:14px;background:#fff;border-radius:16px;border:1px solid var(--border-subtle);box-shadow:var(--shadow-sm);">
          <svg width="178" height="178" viewBox="0 0 178 178">${cells.join("")}</svg>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-top:12px;">Expires in 10:00 · Student ID ${esc(state.profile.student_id)}</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" data-action="close-modal">Done</button>
      </div>
    </div>
  `;
}

function renderAllFilesModal(state) {
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));
  const items = state.modules.flatMap((m) =>
    (m.items || []).map((it) => ({ ...it, course: courseMap[m.course_id] }))
  );
  return `
    <div class="modal-card wide">
      <div class="modal-head">
        <h3>My Course Files</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <table class="grade-table">
          <thead><tr><th>File</th><th>Course</th><th>Type</th><th></th></tr></thead>
          <tbody>
            ${items
              .map(
                (f) => `
              <tr>
                <td style="font-weight:700;">${esc(f.title)}</td>
                <td>${esc(f.course?.code.split("·")[0].trim() || "")}</td>
                <td><span class="badge badge-muted">${esc(f.meta)}</span></td>
                <td><button class="btn btn-sm btn-soft" data-action="preview-module-item" data-id="${f.id}">Preview</button></td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLogoutModal(state) {
  return `
    <div class="modal-card" style="width:440px;text-align:center;">
      <div class="modal-head">
        <h3>Switch Account / Reset</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div class="avatar" style="width:62px;height:62px;background:${state.profile.avatar_color};font-size:20px;margin:0 auto 12px;">${esc(state.profile.avatar_initials)}</div>
        <h4 style="margin:0 0 6px;">Signed in as ${esc(state.profile.name)}</h4>
        <p style="margin:0 0 18px;font-size:13px;color:var(--text-secondary);">Sign out to switch to another student or faculty account, or reset the demo school database.</p>
        <div style="display:flex;justify-content:center;gap:10px;">
          <button class="btn btn-primary" data-action="do-logout">Sign Out</button>
          <button class="btn btn-danger" data-action="reset-demo-data">Reset School Demo DB</button>
        </div>
      </div>
    </div>
  `;
}

function renderSpeedGraderModal(state, assignmentId, studentId) {
  const rec = (state.instructor_submissions || []).find(
    (r) => r.assignment_id === Number(assignmentId) && r.student_user_id === Number(studentId)
  );
  if (!rec) return "";
  return `
    <div class="modal-card wide">
      <div class="modal-head">
        <div>
          <div style="font-size:12px;font-weight:800;color:var(--accent);">SpeedGrader · ${esc(rec.assignment_title)}</div>
          <h3>${esc(rec.student_name)} <span style="font-weight:500;font-size:14px;color:var(--text-muted);">(${esc(rec.student_email)})</span></h3>
        </div>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="submit-speedgrader-form" data-assignment-id="${rec.assignment_id}" data-student-id="${rec.student_user_id}">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:16px;">
          <div style="padding:14px 16px;border-radius:12px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
              <span style="font-size:11.5px;font-weight:800;color:var(--text-muted);">STUDENT SUBMISSION</span>
              <span class="badge ${rec.status === "submitted" ? "badge-warning" : rec.status === "graded" ? "badge-success" : "badge-muted"}">${esc(rec.status)}</span>
            </div>
            ${rec.submitted_at ? `<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">Submitted: ${esc(rec.submitted_at)}${rec.submission_file ? ` · Attachment: <strong>${esc(rec.submission_file)}</strong>` : ""}</div>` : ""}
            <div style="font-size:13.5px;line-height:1.6;white-space:pre-wrap;">${esc(rec.submission_text || "No text submitted yet.")}</div>
          </div>

          <div class="filter-row" style="margin-bottom:0;">
            <div>
              <label class="field-label">Score (out of ${rec.points_possible} pts)</label>
              <input class="input" type="number" step="0.5" min="0" max="${rec.points_possible * 1.2}" name="score" value="${rec.score !== null && rec.score !== undefined ? rec.score : rec.points_possible}" required />
            </div>
            <div>
              <label class="field-label">Max Points</label>
              <input class="input" readonly value="${rec.points_possible} points" />
            </div>
          </div>

          <div>
            <label class="field-label">Instructor Feedback (visible immediately to student)</label>
            <textarea class="textarea" name="feedback" placeholder="Write helpful grading comments...">${esc(rec.feedback || "")}</textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${ICONS.check} Post Grade &amp; Feedback</button>
        </div>
      </form>
    </div>
  `;
}

function renderPostAnnouncementModal(state) {
  const taught = state.courses.filter((c) => c.role_in_course === "instructor");
  return `
    <div class="modal-card">
      <div class="modal-head">
        <h3>Post Course Announcement</h3>
        <button class="btn btn-ghost btn-icon" data-action="close-modal">${ICONS.close}</button>
      </div>
      <form data-action="post-announcement-form">
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <label class="field-label">Course</label>
            <select class="select" name="course_id">
              ${taught.map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="field-label">Headline</label>
            <input class="input" name="title" required placeholder="e.g., Practice Final Solutions Posted" />
          </div>
          <div>
            <label class="field-label">Announcement Message</label>
            <textarea class="textarea" name="body" required rows="4" placeholder="Message all enrolled students..."></textarea>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${ICONS.megaphone} Publish to Students</button>
        </div>
      </form>
    </div>
  `;
}

export function renderCommandPalette(ctx) {
  const { state, ui } = ctx;
  const q = (ui.cmdQuery || "").trim().toLowerCase();
  const hits = [];

  for (const c of state.courses) {
    if (!q || c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
      hits.push({ kind: "Course", title: c.nickname || c.title, sub: c.code, action: "cmd-open-course", id: c.id, color: c.color });
    }
  }
  for (const a of state.assignments) {
    if (!q || a.title.toLowerCase().includes(q)) {
      hits.push({ kind: "Assignment", title: a.title, sub: `Due ${formatShortDate(a.due_date)} · ${a.points_possible} pts`, action: "open-assignment", id: a.id, color: "var(--accent)" });
    }
  }
  for (const ann of state.announcements) {
    if (q && (ann.title.toLowerCase().includes(q) || ann.body.toLowerCase().includes(q))) {
      hits.push({ kind: "Announcement", title: ann.title, sub: ann.author, action: "cmd-open-dashboard", id: ann.id, color: "var(--warning)" });
    }
  }
  for (const m of state.modules) {
    for (const it of m.items || []) {
      if (q && it.title.toLowerCase().includes(q)) {
        hits.push({ kind: "File", title: it.title, sub: it.meta, action: "preview-module-item", id: it.id, color: "var(--info)" });
      }
    }
  }

  return `
    <div class="cmd-card">
      <div class="cmd-input-row">
        <span style="color:var(--accent);">${ICONS.search}</span>
        <input id="cmd-palette-input" class="cmd-input" type="search" placeholder="Jump to any course, assignment, file, or announcement..." value="${esc(ui.cmdQuery || "")}" data-action="cmd-input" autofocus />
        <span class="kbd-hint">ESC</span>
      </div>
      <div class="cmd-results">
        ${
          hits.length
            ? hits
                .slice(0, 10)
                .map(
                  (h) => `
              <button class="cmd-row" data-action="${h.action}" data-id="${esc(h.id)}">
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:13.5px;">${esc(h.title)}</div>
                  <div style="font-size:12px;color:var(--text-muted);">${esc(h.sub)}</div>
                </div>
                <span class="badge badge-muted">${h.kind}</span>
              </button>
            `
                )
                .join("")
            : `<div style="padding:26px;text-align:center;color:var(--text-muted);">No matches for "${esc(ui.cmdQuery)}".</div>`
        }
      </div>
    </div>
  `;
}
