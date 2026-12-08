/**
 * Lumina LMS — Slide-Out Drawers (Account, Courses, Recent History, Help)
 */

import { esc } from "../api.js";
import { helpMascotSVG, ICONS } from "../icons.js";

const ACCENT_THEMES = [
  { id: "heritage", label: "Savanna Heritage", swatch: "#C84228" },
  { id: "teal", label: "Kente Teal", swatch: "#0D8A8A" },
  { id: "indigo", label: "Royal Indigo", swatch: "#4F46E5" },
  { id: "plum", label: "Velvet Plum", swatch: "#8B2FC9" },
  { id: "ocean", label: "Pacific Ocean", swatch: "#0284C7" },
];

export function renderDrawer(drawerType, state, ui) {
  if (drawerType === "account") return renderAccountDrawer(state);
  if (drawerType === "courses") return renderCoursesDrawer(state);
  if (drawerType === "history") return renderHistoryDrawer(state);
  if (drawerType === "help") return renderHelpDrawer(state, ui);
  return "";
}

function renderAccountDrawer(state) {
  const p = state.profile;
  const prefs = state.preferences;

  return `
    <div class="drawer-header">
      <h2 class="drawer-title">Account</h2>
      <button class="btn btn-ghost btn-icon" data-action="close-drawer" aria-label="Close">${ICONS.close}</button>
    </div>
    <div class="drawer-body">
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;padding-bottom:18px;border-bottom:1px solid var(--border-subtle);margin-bottom:16px;">
        <div class="avatar" style="width:68px;height:68px;background:${p.avatar_color};font-size:22px;margin-bottom:10px;box-shadow:var(--shadow-sm);">${esc(p.avatar_initials)}</div>
        <div style="font-size:17px;font-weight:800;">${esc(p.name)}</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">${esc(p.email)}</div>
        <span class="badge ${p.role === "instructor" ? "badge-warning" : "badge-accent"}" style="margin-bottom:12px;text-transform:uppercase;">${esc(p.role || "student")} · ${esc(p.student_id)}</span>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sm btn-soft" data-action="open-profile-modal">Edit Profile</button>
          <button class="btn btn-sm btn-danger" data-action="do-logout">Sign Out</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:4px;padding-bottom:16px;border-bottom:1px solid var(--border-subtle);margin-bottom:16px;">
        <button class="course-subnav-item" data-action="open-notifications-modal">${ICONS.bell} Notifications</button>
        <button class="course-subnav-item" data-action="open-profile-modal">${ICONS.users} Profile &amp; Bio</button>
        <button class="course-subnav-item" data-action="open-all-files-modal">${ICONS.folder} My Files</button>
        <button class="course-subnav-item" data-action="open-customize-modal">${ICONS.settings} Dashboard Settings</button>
        <button class="course-subnav-item" data-action="open-qr-modal">${ICONS.expand} QR for Mobile Login</button>
        <button class="course-subnav-item" data-action="restore-banner">${ICONS.megaphone} Global Announcements</button>
      </div>

      <div style="margin-bottom:18px;padding-bottom:16px;border-bottom:1px solid var(--border-subtle);">
        <div style="font-size:12px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);margin-bottom:12px;">APPEARANCE &amp; COLORS</div>
        <label class="switch-wrap" style="justify-content:space-between;width:100%;margin-bottom:14px;">
          <span>Dark Mode</span>
          <button type="button" class="switch ${prefs.theme_mode === "dark" ? "on" : ""}" data-action="toggle-theme-mode"></button>
        </label>
        <div style="font-size:12.5px;font-weight:700;color:var(--text-secondary);margin-bottom:8px;">Accent Palette</div>
        <div class="swatch-row">
          ${ACCENT_THEMES.map(
            (t) => `
            <button
              class="swatch-btn ${prefs.accent_theme === t.id ? "active" : ""}"
              style="background:${t.swatch};"
              data-action="set-accent-theme"
              data-theme="${t.id}"
              title="${t.label}"
            ></button>
          `
          ).join("")}
        </div>
      </div>

      <div>
        <div style="font-size:14px;font-weight:800;margin-bottom:12px;">Accessibility Settings</div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <label class="switch-wrap" style="justify-content:space-between;width:100%;">
            <span>Use High Contrast UI</span>
            <button type="button" class="switch ${prefs.high_contrast ? "on" : ""}" data-action="toggle-pref" data-pref="high_contrast"></button>
          </label>
          <label class="switch-wrap" style="justify-content:space-between;width:100%;">
            <span>Use a Dyslexia Friendly Font</span>
            <button type="button" class="switch ${prefs.dyslexia_font ? "on" : ""}" data-action="toggle-pref" data-pref="dyslexia_font"></button>
          </label>
        </div>
      </div>
    </div>
  `;
}

function renderCoursesDrawer(state) {
  const favCourses = state.courses.filter((c) => c.favorited);
  return `
    <div class="drawer-header">
      <h2 class="drawer-title">Courses</h2>
      <button class="btn btn-ghost btn-icon" data-action="close-drawer" aria-label="Close">${ICONS.close}</button>
    </div>
    <div class="drawer-body">
      <div style="padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--border-subtle);">
        <a href="#" data-action="open-all-courses" style="font-weight:800;font-size:14px;">All Courses →</a>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${favCourses
          .map(
            (c) => `
          <div style="padding:10px 12px;border-radius:12px;border:1px solid var(--border-subtle);border-left:4px solid ${c.color};background:var(--bg-surface-subtle);cursor:pointer;" data-action="open-course" data-course-id="${esc(c.id)}">
            <div style="font-weight:800;font-size:13.5px;color:var(--accent);line-height:1.3;">${esc(c.nickname || c.title)}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">${esc(c.code)}</div>
            <div style="font-size:11px;color:var(--text-muted);">Term: ${esc(c.term)}</div>
          </div>
        `
          )
          .join("")}
      </div>
      <p style="margin-top:18px;font-size:12.5px;color:var(--text-muted);line-height:1.55;">
        Welcome to your courses! To customize the list of pinned courses, click on the <strong>All Courses</strong> link and star the courses you want to display.
      </p>
    </div>
  `;
}

function renderHistoryDrawer(state) {
  const iconMap = {
    chat: ICONS.chat,
    grades: ICONS.award,
    assignment: ICONS.assignment,
    assignments: ICONS.assignment,
    file: ICONS.download,
    quiz: ICONS.quiz,
    module: ICONS.layers,
    home: ICONS.home,
  };

  return `
    <div class="drawer-header">
      <h2 class="drawer-title">Recent History</h2>
      <button class="btn btn-ghost btn-icon" data-action="close-drawer" aria-label="Close">${ICONS.close}</button>
    </div>
    <div class="drawer-body" style="padding-top:10px;">
      ${state.history
        .map(
          (h) => `
        <div
          style="display:flex;gap:12px;padding:12px 6px;border-bottom:1px solid var(--border-subtle);cursor:pointer;"
          data-action="open-history-item"
          data-view="${esc(h.target_view)}"
          data-target-id="${esc(h.target_id)}"
        >
          <span style="color:var(--accent);margin-top:2px;">${iconMap[h.item_type] || ICONS.history}</span>
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:13.5px;color:var(--accent);">${esc(h.title)}</div>
            <div style="font-size:11px;font-weight:700;color:var(--text-secondary);letter-spacing:0.02em;margin-top:2px;">${esc(h.context)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${esc(h.relative_label)}</div>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
  `;
}

function renderHelpDrawer(state, ui) {
  const prefs = state.preferences;
  const helpQuery = (ui.helpQuery || "").toLowerCase();
  const guides = [
    { q: "How do I use the What-If Grade Calculator?", a: "Open any course, click Grades in the left course menu, and type a hypothetical score directly into any assignment box." },
    { q: "How do I submit an assignment or upload files?", a: "Click any assignment on the Dashboard or inside Courses, enter your text or select a file, and click Submit Assignment." },
    { q: "How do I sync my deadlines with Google or Apple Calendar?", a: "Go to Calendar and click 'Calendar Feed (.ics)' in the right sidebar to download or copy your calendar subscription." },
    { q: "How do I change Lumina's colors or enable Dark Mode?", a: "Open Account in the left rail (or click Customize Dashboard) to switch between Light/Dark mode and 4 curated accent palettes." },
  ].filter((g) => !helpQuery || g.q.toLowerCase().includes(helpQuery) || g.a.toLowerCase().includes(helpQuery));

  return `
    <div class="drawer-header">
      <h2 class="drawer-title">Help</h2>
      <button class="btn btn-ghost btn-icon" data-action="close-drawer" aria-label="Close">${ICONS.close}</button>
    </div>
    <div class="drawer-body">
      <div style="text-align:center;padding-bottom:16px;border-bottom:1px solid var(--border-subtle);margin-bottom:16px;">
        ${helpMascotSVG()}
        <div style="font-size:16px;font-weight:800;margin-top:6px;">Little lost? Try here first!</div>
        <p style="margin:4px 0 12px;font-size:12.5px;color:var(--text-muted);">Search the Lumina Student Guides for quick answers.</p>
        <input class="input" type="search" placeholder="Search guides (e.g. grades, calendar)..." value="${esc(ui.helpQuery || "")}" data-action="help-search" />
      </div>

      ${
        helpQuery
          ? `<div style="margin-bottom:16px;display:flex;flex-direction:column;gap:10px;">
              ${guides
                .map(
                  (g) => `
                <div style="padding:10px 12px;border-radius:10px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);">
                  <div style="font-weight:700;font-size:13px;color:var(--accent);">${esc(g.q)}</div>
                  <div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px;">${esc(g.a)}</div>
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }

      <div style="margin-bottom:18px;">
        <div style="font-size:11.5px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);margin-bottom:10px;">OTHER RESOURCES</div>
        <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;">
          <div><a href="#" data-action="toast-link" data-label="Lumina Student Support Desk (24/7 Chat)" style="font-weight:700;">Lumina Support — Student Help</a><div style="font-size:12px;color:var(--text-muted);">Need help? Contact 24/7 Student Support.</div></div>
          <div><a href="#" data-action="toast-link" data-label="Campus Tutoring & Academic Center" style="font-weight:700;">Campus Tutoring &amp; STEM Center</a><div style="font-size:12px;color:var(--text-muted);">Drop-in Math, CS, and Writing tutors.</div></div>
          <div><a href="#" data-action="toast-link" data-label="Email IT Helpdesk: support@luminacampus.edu" style="font-weight:700;">IT &amp; NetLab Technical Help</a><div style="font-size:12px;color:var(--text-muted);">support@luminacampus.edu</div></div>
        </div>
      </div>

      <div style="border-top:1px solid var(--border-subtle);padding-top:16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <span style="font-size:11.5px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);">RELEASE NOTES</span>
          <button class="btn btn-sm btn-ghost" data-action="mark-notes-seen" style="font-size:11.5px;">Mark all seen</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:18px;">
          ${state.release_notes
            .map(
              (rn) => `
            <div style="padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <a href="#" data-action="toast-link" data-label="${esc(rn.title)}: ${esc(rn.details)}" style="font-weight:700;font-size:13px;line-height:1.3;">${esc(rn.title)}</a>
                <span style="font-size:11px;color:var(--text-muted);white-space:nowrap;">${esc(rn.date_label)}</span>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
                <span style="font-size:12px;color:var(--text-secondary);">${esc(rn.summary)}</span>
                ${rn.is_new && prefs.show_release_badges ? `<span class="badge badge-success" style="font-size:10px;">NEW</span>` : ""}
              </div>
            </div>
          `
            )
            .join("")}
        </div>
        <label class="switch-wrap" style="justify-content:space-between;width:100%;">
          <span style="font-size:12.5px;">Show badges for new release notes</span>
          <button type="button" class="switch ${prefs.show_release_badges ? "on" : ""}" data-action="toggle-pref" data-pref="show_release_badges"></button>
        </label>
      </div>
    </div>
  `;
}
