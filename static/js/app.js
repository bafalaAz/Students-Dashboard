/**
 * Lumina LMS — Main Multi-User Application Controller & Reactive Shell
 */

import { api, esc } from "./api.js";
import { ICONS } from "./icons.js";
import { renderAuthScreen } from "./views/auth.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderInstructorDashboard } from "./views/instructor.js";
import { renderCourseView } from "./views/course.js";
import { renderCalendarView } from "./views/calendar.js";
import { renderInboxView } from "./views/inbox.js";
import { renderStudioView } from "./views/studio.js";
import { renderDrawer } from "./components/drawers.js";
import { renderChatWidget } from "./components/chat.js";
import { renderCommandPalette, renderModal } from "./components/modals.js";

let state = null;
let authInfo = null;

function createFreshUI() {
  return {
    authTab: "login",
    authError: "",
    loginPrefill: "",
    view: "dashboard", // dashboard | course | calendar | inbox | studio
    drawer: null,
    dashSubTab: "dashboard",
    workCourseFilter: "all",
    workStatusFilter: "not_submitted",
    workPage: 1,
    annReadFilter: "unread",
    annPage: 1,
    expandedAnns: new Set(),
    gradesPage: 1,
    peopleCourseFilter: "all",
    peopleRoleFilter: "all",
    peoplePage: 1,
    allCoursesQuery: "",
    instCourseFilter: "all",
    instStatusFilter: "submitted",
    activeCourseId: "",
    courseTab: "home",
    whatIfScores: {},
    calView: "month",
    calCursor: "2026-12-03",
    calShowPersonal: true,
    inboxCourseFilter: "all",
    inboxFolder: "inbox",
    inboxQuery: "",
    selectedConversationId: null,
    studioSubTab: "library",
    studioCollectionId: null,
    studioSort: "recent",
    studioSearch: "",
    helpQuery: "",
    chatOpen: false,
    chatExpanded: false,
    chatDrawerOpen: false,
    chatSearchOpen: false,
    chatSearchQuery: "",
    activeChatChannelId: null,
    modal: null,
    cmdOpen: false,
    cmdQuery: "",
  };
}

let ui = createFreshUI();

function applyThemeAttributes() {
  const root = document.documentElement;
  if (!state) {
    root.setAttribute("data-theme", "light");
    root.setAttribute("data-accent", "heritage");
    root.setAttribute("data-contrast", "normal");
    root.setAttribute("data-dyslexia", "false");
    return;
  }
  const prefs = state.preferences;
  root.setAttribute("data-theme", prefs.theme_mode || "light");
  root.setAttribute("data-accent", prefs.accent_theme || "heritage");
  root.setAttribute("data-contrast", prefs.high_contrast ? "high" : "normal");
  root.setAttribute("data-dyslexia", prefs.dyslexia_font ? "true" : "false");
  const shell = document.getElementById("app");
  if (shell) shell.classList.toggle("rail-collapsed", !!prefs.sidebar_collapsed);
}

function showToast(message) {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3300);
}

async function handleApiError(err) {
  if (err && err.status === 401) {
    try {
      const info = await api.getSession();
      if (!info.authenticated) {
        enterAuthScreen(info);
        showToast("Your session expired or was signed out — please sign in again.");
        return;
      }
      enterAuthenticatedState(info.state);
      return;
    } catch {
      // Fallback
    }
  }
  showToast(`Error: ${err?.message || "Something went wrong"}`);
}

function enterAuthenticatedState(nextState, resetView = false) {
  state = nextState;
  authInfo = null;
  if (resetView) {
    ui = createFreshUI();
  }
  if (!ui.activeCourseId && state.courses?.length) {
    ui.activeCourseId = state.courses[0].id;
  }
  if (!ui.studioCollectionId && state.studio_collections?.length) {
    ui.studioCollectionId = state.studio_collections[0].id;
  }
  if (!ui.activeChatChannelId && state.chat_channels?.length) {
    ui.activeChatChannelId = state.chat_channels[0].id;
  }
  applyThemeAttributes();
  renderAll();
}

function enterAuthScreen(nextAuthInfo) {
  state = null;
  authInfo = nextAuthInfo;
  ui = createFreshUI();
  applyThemeAttributes();
  renderAll();
}

function renderNavRail() {
  const rail = document.getElementById("nav-rail");
  const p = state.profile;
  const prefs = state.preferences;
  const unreadInbox = state.conversations.filter((c) => c.is_unread && c.folder !== "archived").length;
  const newReleaseCount = prefs.show_release_badges
    ? state.release_notes.filter((r) => r.is_new).length
    : 0;
  const chatUnread = state.chat_channels.reduce((sum, ch) => sum + (ch.unread_count || 0), 0);

  const isRailActive = (key) => {
    if (ui.drawer) return ui.drawer === key;
    if (key === "courses" && ui.view === "course") return true;
    return ui.view === key;
  };

  rail.innerHTML = `
    <button class="rail-brand" data-action="nav-view" data-view="dashboard" title="Lumina Learning Hub">
      <div class="rail-brand-mark">${ICONS.luminaLogo}</div>
      <span class="rail-brand-name">Lumina</span>
    </button>

    <div class="rail-nav-list">
      <button class="rail-item ${isRailActive("account") ? "active" : ""}" data-action="toggle-drawer" data-drawer="account" title="Account">
        <span class="rail-item-icon">
          <span class="rail-avatar" style="background:${p.avatar_color};">${esc(p.avatar_initials)}</span>
        </span>
        <span class="rail-label">Account</span>
      </button>

      <button class="rail-item ${isRailActive("dashboard") ? "active" : ""}" data-action="nav-view" data-view="dashboard" title="Dashboard">
        <span class="rail-item-icon">${ICONS.dashboard}</span>
        <span class="rail-label">Dashboard</span>
      </button>

      <button class="rail-item ${isRailActive("courses") ? "active" : ""}" data-action="toggle-drawer" data-drawer="courses" title="Courses">
        <span class="rail-item-icon">${ICONS.courses}</span>
        <span class="rail-label">Courses</span>
      </button>

      <button class="rail-item ${isRailActive("calendar") ? "active" : ""}" data-action="nav-view" data-view="calendar" title="Calendar">
        <span class="rail-item-icon">${ICONS.calendar}</span>
        <span class="rail-label">Calendar</span>
      </button>

      <button class="rail-item ${isRailActive("inbox") ? "active" : ""}" data-action="nav-view" data-view="inbox" title="Inbox">
        <span class="rail-item-icon">
          ${ICONS.inbox}
          ${unreadInbox > 0 ? `<span class="rail-badge">${unreadInbox}</span>` : ""}
        </span>
        <span class="rail-label">Inbox</span>
      </button>

      <button class="rail-item ${isRailActive("history") ? "active" : ""}" data-action="toggle-drawer" data-drawer="history" title="Recent History">
        <span class="rail-item-icon">${ICONS.history}</span>
        <span class="rail-label">History</span>
      </button>

      <button class="rail-item ${isRailActive("studio") ? "active" : ""}" data-action="nav-view" data-view="studio" title="Studio">
        <span class="rail-item-icon">${ICONS.studio}</span>
        <span class="rail-label">Studio</span>
      </button>

      <button class="rail-item ${isRailActive("help") ? "active" : ""}" data-action="toggle-drawer" data-drawer="help" title="Help &amp; Release Notes">
        <span class="rail-item-icon">
          ${ICONS.help}
          ${newReleaseCount > 0 ? `<span class="rail-badge">${newReleaseCount}</span>` : ""}
        </span>
        <span class="rail-label">Help</span>
      </button>

      <button class="rail-item ${ui.chatOpen ? "active" : ""}" data-action="toggle-chat" title="Pulse Course Chat">
        <span class="rail-item-icon">
          ${ICONS.chat}
          ${chatUnread > 0 && !ui.chatOpen ? `<span class="rail-badge pulse-dot">${chatUnread}</span>` : ""}
        </span>
        <span class="rail-label">Pulse</span>
      </button>
    </div>

    <div class="rail-footer">
      <button class="rail-collapse-btn" data-action="toggle-pref" data-pref="sidebar_collapsed" title="${prefs.sidebar_collapsed ? "Expand navigation" : "Collapse navigation"}">
        ${prefs.sidebar_collapsed ? ICONS.expandRight : ICONS.collapseLeft}
      </button>
    </div>
  `;
}

function renderUtilityBar() {
  const bar = document.getElementById("utility-bar");
  const prefs = state.preferences;
  const p = state.profile;
  let crumb = p.role === "instructor" ? "Faculty Dashboard" : "Dashboard";
  if (ui.view === "calendar") crumb = "Calendar";
  else if (ui.view === "inbox") crumb = "Inbox";
  else if (ui.view === "studio") crumb = "Lumina Studio";
  else if (ui.view === "course") {
    const c = state.courses.find((x) => x.id === ui.activeCourseId);
    crumb = `${c ? c.code.split("·")[0].trim() : "Course"} · ${ui.courseTab.charAt(0).toUpperCase() + ui.courseTab.slice(1)}`;
  }

  bar.innerHTML = `
    <div class="utility-left">
      <div class="breadcrumb-pill">
        <span>Lumina</span>
        <span class="crumb-sep">/</span>
        <span class="crumb-current">${esc(crumb)}</span>
      </div>
    </div>

    <button class="cmd-trigger" data-action="open-cmd" title="Quick jump search">
      ${ICONS.search}
      <span class="cmd-trigger-text">Jump to course, assignment, file...</span>
      <span class="kbd-hint">Ctrl K</span>
    </button>

    <div class="utility-right">
      <span class="term-chip"><span class="term-dot"></span> ${esc(p.name)}</span>
      <button class="btn btn-sm" data-action="do-logout" title="Sign out and switch student or faculty account">Switch User</button>
      <button class="btn btn-icon" data-action="toggle-theme-mode" title="Toggle Dark / Light Mode">
        ${prefs.theme_mode === "dark" ? ICONS.sun : ICONS.moon}
      </button>
    </div>
  `;
}

function renderMainContent() {
  const main = document.getElementById("main-content");
  const isFlush = ui.view === "inbox" || ui.view === "studio";
  main.classList.toggle("flush-view", isFlush);

  const ctx = { state, ui };
  if (ui.view === "dashboard") {
    main.innerHTML =
      state.profile.role === "instructor" ? renderInstructorDashboard(ctx) : renderDashboard(ctx);
  } else if (ui.view === "course") main.innerHTML = renderCourseView(ctx);
  else if (ui.view === "calendar") main.innerHTML = renderCalendarView(ctx);
  else if (ui.view === "inbox") main.innerHTML = renderInboxView(ctx);
  else if (ui.view === "studio") main.innerHTML = renderStudioView(ctx);
}

function renderDrawerHost() {
  const backdrop = document.getElementById("drawer-backdrop");
  const drawer = document.getElementById("slide-drawer");
  if (!ui.drawer) {
    backdrop.classList.add("hidden");
    drawer.classList.add("hidden");
    drawer.innerHTML = "";
    return;
  }
  backdrop.classList.remove("hidden");
  drawer.classList.remove("hidden");
  drawer.innerHTML = renderDrawer(ui.drawer, state, ui);
}

function renderChatHost() {
  const root = document.getElementById("chat-widget-root");
  root.innerHTML = renderChatWidget({ state, ui });
  const scroller = document.getElementById("chat-messages-scroll");
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
}

function renderModalHost() {
  const root = document.getElementById("modal-root");
  if (!ui.modal) {
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }
  root.classList.remove("hidden");
  root.innerHTML = renderModal({ state, ui });
}

function renderCmdHost() {
  const root = document.getElementById("cmd-root");
  if (!ui.cmdOpen) {
    root.classList.add("hidden");
    root.innerHTML = "";
    return;
  }
  root.classList.remove("hidden");
  root.innerHTML = renderCommandPalette({ state, ui });
  const inp = document.getElementById("cmd-palette-input");
  if (inp) {
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }
}

function renderAll() {
  const authRoot = document.getElementById("auth-root");
  const appShell = document.getElementById("app");

  if (!state) {
    appShell.classList.add("hidden");
    authRoot.classList.remove("hidden");
    authRoot.innerHTML = renderAuthScreen(authInfo, ui);
    return;
  }

  authRoot.classList.add("hidden");
  authRoot.innerHTML = "";
  appShell.classList.remove("hidden");

  renderNavRail();
  renderUtilityBar();
  renderMainContent();
  renderDrawerHost();
  renderChatHost();
  renderModalHost();
  renderCmdHost();
}

async function recordHistory(title, context, item_type, target_view, target_id = "") {
  try {
    const res = await api.logHistory({ title, context, item_type, target_view, target_id });
    if (res.state) state = res.state;
  } catch {
    // Non-blocking
  }
}

async function openCourse(courseId, tab = "home") {
  ui.activeCourseId = courseId;
  ui.courseTab = tab;
  ui.view = "course";
  ui.drawer = null;
  ui.modal = null;
  ui.cmdOpen = false;
  ui.whatIfScores = {};
  renderAll();
  const c = state.courses.find((x) => x.id === courseId);
  if (c) {
    const labelMap = {
      home: "Course Home",
      modules: "Course Modules",
      assignments: "Course Assignments",
      grades: "Course Grades",
      files: "Course Files",
      announcements: "Course Announcements",
      people: "Course People",
      syllabus: "Course Syllabus",
    };
    await recordHistory(
      labelMap[tab] || "Course Home",
      c.title,
      tab === "grades" ? "grades" : tab === "modules" ? "module" : "home",
      `course_${tab}`,
      c.id
    );
  }
}

// =========================================================================
// Unified Event Delegation
// =========================================================================

document.addEventListener("click", async (e) => {
  if (e.target.id === "drawer-backdrop") {
    ui.drawer = null;
    renderAll();
    return;
  }
  if (e.target.id === "modal-root") {
    ui.modal = null;
    renderModalHost();
    return;
  }
  if (e.target.id === "cmd-root") {
    ui.cmdOpen = false;
    renderCmdHost();
    return;
  }

  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  if (el.tagName === "A" && el.getAttribute("href") === "#") {
    e.preventDefault();
  }

  if (["inbox-toggle-star", "open-new-collection-modal", "open-course-customize", "toggle-course-grade"].includes(action)) {
    e.stopPropagation();
  }

  try {
    switch (action) {
      // --- Auth Actions ---
      case "auth-tab": {
        ui.authTab = el.dataset.tab;
        ui.authError = "";
        renderAll();
        break;
      }
      case "auth-demo-login": {
        ui.authError = "";
        const res = await api.login(el.dataset.username, el.dataset.password);
        enterAuthenticatedState(res.state, true);
        showToast(`Signed in as ${res.state.profile.name}`);
        break;
      }
      case "do-logout": {
        const res = await api.logout();
        enterAuthScreen(res.auth);
        showToast("Signed out cleanly");
        break;
      }

      // --- Navigation & Shell ---
      case "nav-view": {
        ui.view = el.dataset.view;
        ui.drawer = null;
        if (ui.view === "dashboard") ui.dashSubTab = "dashboard";
        renderAll();
        break;
      }
      case "toggle-drawer": {
        const target = el.dataset.drawer;
        ui.drawer = ui.drawer === target ? null : target;
        renderAll();
        break;
      }
      case "close-drawer": {
        ui.drawer = null;
        renderAll();
        break;
      }
      case "close-modal": {
        ui.modal = null;
        renderModalHost();
        break;
      }
      case "open-cmd": {
        ui.cmdOpen = true;
        ui.cmdQuery = "";
        renderCmdHost();
        break;
      }
      case "toggle-theme-mode": {
        const next = state.preferences.theme_mode === "dark" ? "light" : "dark";
        const res = await api.updatePreferences({ theme_mode: next });
        enterAuthenticatedState(res.state);
        showToast(`Switched to ${next === "dark" ? "Dark" : "Light"} Mode`);
        break;
      }
      case "set-accent-theme": {
        const res = await api.updatePreferences({ accent_theme: el.dataset.theme });
        enterAuthenticatedState(res.state);
        showToast("Accent palette updated");
        break;
      }
      case "toggle-pref": {
        const key = el.dataset.pref;
        const nextVal = !state.preferences[key];
        const res = await api.updatePreferences({ [key]: nextVal });
        enterAuthenticatedState(res.state);
        break;
      }
      case "dismiss-banner": {
        const res = await api.updatePreferences({ banner_dismissed: true });
        enterAuthenticatedState(res.state);
        showToast("Banner dismissed (restore anytime from Account → Global Announcements)");
        break;
      }
      case "restore-banner": {
        const res = await api.updatePreferences({ banner_dismissed: false });
        ui.drawer = null;
        ui.view = "dashboard";
        enterAuthenticatedState(res.state);
        showToast("Campus alert banner restored");
        break;
      }
      case "toggle-dashboard-view": {
        const next = state.preferences.dashboard_view === "classic" ? "modern" : "classic";
        const res = await api.updatePreferences({ dashboard_view: next });
        enterAuthenticatedState(res.state);
        showToast(`Switched to ${next === "classic" ? "Classic Card" : "Modern Widget"} Dashboard`);
        break;
      }
      case "dash-subtab": {
        ui.dashSubTab = el.dataset.tab;
        renderMainContent();
        break;
      }
      case "open-all-courses": {
        ui.view = "dashboard";
        ui.dashSubTab = "courses";
        ui.drawer = null;
        renderAll();
        break;
      }
      case "open-calendar": {
        ui.view = "calendar";
        ui.drawer = null;
        renderAll();
        break;
      }
      case "kpi-filter": {
        ui.workStatusFilter = el.dataset.status;
        ui.workPage = 1;
        renderMainContent();
        break;
      }
      case "work-page": {
        ui.workPage = Number(el.dataset.page);
        renderMainContent();
        break;
      }
      case "ann-page": {
        ui.annPage = Number(el.dataset.page);
        renderMainContent();
        break;
      }
      case "grades-page": {
        ui.gradesPage = Number(el.dataset.page);
        renderMainContent();
        break;
      }
      case "people-page": {
        ui.peoplePage = Number(el.dataset.page);
        renderMainContent();
        break;
      }
      case "toggle-ann-expand": {
        const id = Number(el.dataset.id);
        if (ui.expandedAnns.has(id)) ui.expandedAnns.delete(id);
        else ui.expandedAnns.add(id);
        renderMainContent();
        break;
      }
      case "toggle-ann-read": {
        const id = Number(el.dataset.id);
        const nextRead = el.dataset.read === "1";
        const res = await api.toggleAnnouncementRead(id, nextRead);
        enterAuthenticatedState(res.state);
        showToast(nextRead ? "Announcement marked as read" : "Marked as unread");
        break;
      }
      case "mark-all-ann-read": {
        const res = await api.markAllAnnouncementsRead();
        enterAuthenticatedState(res.state);
        showToast("All announcements marked as read");
        break;
      }
      case "toggle-course-grade": {
        const cid = el.dataset.courseId;
        const c = state.courses.find((x) => x.id === cid);
        if (c) {
          const res = await api.updateCourse(cid, { grade_visible: !c.grade_visible });
          enterAuthenticatedState(res.state);
        }
        break;
      }
      case "toggle-course-star": {
        const cid = el.dataset.courseId;
        const c = state.courses.find((x) => x.id === cid);
        if (c) {
          const res = await api.updateCourse(cid, { favorited: !c.favorited });
          enterAuthenticatedState(res.state);
          showToast(c.favorited ? "Course unpinned from Dashboard" : "Course pinned to Dashboard");
        }
        break;
      }
      case "open-course": {
        await openCourse(el.dataset.courseId, el.dataset.tab || "home");
        break;
      }
      case "cmd-open-course": {
        await openCourse(el.dataset.id, "home");
        break;
      }
      case "cmd-open-dashboard": {
        ui.cmdOpen = false;
        ui.view = "dashboard";
        ui.dashSubTab = "dashboard";
        renderAll();
        break;
      }
      case "course-tab": {
        await openCourse(ui.activeCourseId, el.dataset.tab);
        break;
      }
      case "toggle-module-item": {
        const res = await api.toggleModuleItem(Number(el.dataset.id), el.dataset.completed === "1");
        enterAuthenticatedState(res.state);
        break;
      }
      case "preview-module-item": {
        ui.cmdOpen = false;
        ui.modal = { type: "file-preview", id: Number(el.dataset.id) };
        renderAll();
        break;
      }
      case "reset-whatif": {
        ui.whatIfScores = {};
        renderMainContent();
        showToast("What-If scores reverted to official grades");
        break;
      }
      case "open-assignment": {
        ui.cmdOpen = false;
        ui.modal = { type: "assignment", id: Number(el.dataset.id) };
        renderAll();
        const a = state.assignments.find((x) => x.id === Number(el.dataset.id));
        if (a) recordHistory(a.title, a.course_id.toUpperCase(), a.is_quiz ? "quiz" : "assignment", "assignment", a.id);
        break;
      }
      case "open-speedgrader": {
        ui.modal = {
          type: "speedgrader",
          assignmentId: Number(el.dataset.assignmentId),
          studentId: Number(el.dataset.studentId),
        };
        renderModalHost();
        break;
      }
      case "open-post-announcement-modal": {
        ui.modal = { type: "post-announcement" };
        renderModalHost();
        break;
      }
      case "open-customize-modal": {
        ui.drawer = null;
        ui.modal = { type: "customize" };
        renderAll();
        break;
      }
      case "toggle-widget": {
        const wid = el.dataset.widget;
        const curr = new Set(state.preferences.visible_widgets || []);
        if (curr.has(wid)) curr.delete(wid);
        else curr.add(wid);
        const res = await api.updatePreferences({ visible_widgets: [...curr] });
        enterAuthenticatedState(res.state);
        break;
      }
      case "open-course-customize": {
        ui.modal = { type: "course-customize", courseId: el.dataset.courseId };
        renderModalHost();
        break;
      }
      case "pick-course-swatch": {
        const hidden = document.getElementById("course-color-val");
        if (hidden) hidden.value = el.dataset.color;
        el.parentElement.querySelectorAll(".swatch-btn").forEach((b) => b.classList.remove("active"));
        el.classList.add("active");
        break;
      }
      case "open-new-task-modal": {
        ui.modal = { type: "new-task", courseId: el.dataset.courseId || "" };
        renderModalHost();
        break;
      }
      case "open-new-event-modal": {
        ui.modal = { type: "new-event" };
        renderModalHost();
        break;
      }
      case "open-event-detail": {
        ui.modal = { type: "event-detail", id: Number(el.dataset.id) };
        renderModalHost();
        break;
      }
      case "delete-event": {
        const res = await api.deleteCalendarEvent(Number(el.dataset.id));
        ui.modal = null;
        enterAuthenticatedState(res.state);
        showToast("Calendar event deleted");
        break;
      }
      case "open-cal-feed-modal": {
        ui.modal = { type: "cal-feed" };
        renderModalHost();
        break;
      }
      case "cal-view": {
        ui.calView = el.dataset.mode;
        renderMainContent();
        break;
      }
      case "cal-jump-agenda": {
        ui.calView = "agenda";
        renderMainContent();
        break;
      }
      case "cal-today": {
        ui.calCursor = state.server_today || "2026-12-03";
        renderMainContent();
        break;
      }
      case "cal-prev":
      case "cal-next": {
        const d = new Date(`${ui.calCursor}T00:00:00`);
        const dir = action === "cal-next" ? 1 : -1;
        if (ui.calView === "week") d.setDate(d.getDate() + dir * 7);
        else d.setMonth(d.getMonth() + dir);
        ui.calCursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        renderMainContent();
        break;
      }
      case "cal-select-day": {
        ui.calCursor = el.dataset.date;
        renderMainContent();
        break;
      }
      case "cal-toggle-personal": {
        ui.calShowPersonal = !ui.calShowPersonal;
        renderMainContent();
        break;
      }
      case "cal-toggle-course": {
        const cid = el.dataset.courseId;
        const c = state.courses.find((x) => x.id === cid);
        if (c) {
          const res = await api.updateCourse(cid, { calendar_visible: !c.calendar_visible });
          enterAuthenticatedState(res.state);
        }
        break;
      }
      case "select-conversation": {
        const cid = Number(el.dataset.id);
        ui.selectedConversationId = cid;
        const conv = state.conversations.find((c) => c.id === cid);
        if (conv && conv.is_unread) {
          const res = await api.updateConversation(cid, { is_unread: false });
          enterAuthenticatedState(res.state);
        } else {
          renderMainContent();
        }
        break;
      }
      case "inbox-toggle-star": {
        const cid = Number(el.dataset.id);
        const conv = state.conversations.find((c) => c.id === cid);
        if (conv) {
          const res = await api.updateConversation(cid, { is_starred: !conv.is_starred });
          enterAuthenticatedState(res.state);
        }
        break;
      }
      case "inbox-toggle-unread": {
        const cid = Number(el.dataset.id);
        const conv = state.conversations.find((c) => c.id === cid);
        if (conv) {
          const res = await api.updateConversation(cid, { is_unread: !conv.is_unread });
          enterAuthenticatedState(res.state);
        }
        break;
      }
      case "inbox-archive": {
        const cid = Number(el.dataset.id);
        const conv = state.conversations.find((c) => c.id === cid);
        if (conv) {
          const nextFolder = conv.folder === "archived" ? "inbox" : "archived";
          const res = await api.updateConversation(cid, { folder: nextFolder });
          ui.selectedConversationId = null;
          enterAuthenticatedState(res.state);
          showToast(nextFolder === "archived" ? "Conversation archived" : "Moved back to Inbox");
        }
        break;
      }
      case "inbox-delete": {
        const res = await api.deleteConversation(Number(el.dataset.id));
        ui.selectedConversationId = null;
        enterAuthenticatedState(res.state);
        showToast("Conversation deleted");
        break;
      }
      case "open-compose-modal": {
        ui.modal = { type: "compose", recipient: "", courseId: "" };
        renderModalHost();
        break;
      }
      case "compose-to-person": {
        ui.modal = { type: "compose", recipient: el.dataset.name, courseId: el.dataset.courseId };
        renderModalHost();
        break;
      }
      case "studio-subtab": {
        ui.studioSubTab = el.dataset.tab;
        renderMainContent();
        break;
      }
      case "studio-select-coll": {
        ui.studioCollectionId = Number(el.dataset.id);
        renderMainContent();
        break;
      }
      case "open-new-collection-modal": {
        ui.modal = { type: "new-collection" };
        renderModalHost();
        break;
      }
      case "open-add-media-modal": {
        ui.modal = { type: "add-media", collectionId: Number(el.dataset.collectionId || ui.studioCollectionId) };
        renderModalHost();
        break;
      }
      case "open-media-player": {
        const mid = Number(el.dataset.id);
        const res = await api.updateStudioMedia(mid, { increment_view: true });
        state = res.state;
        ui.modal = { type: "media-player", id: mid };
        renderAll();
        break;
      }
      case "delete-studio-media": {
        const res = await api.deleteStudioMedia(Number(el.dataset.id));
        enterAuthenticatedState(res.state);
        showToast("Video removed from Studio");
        break;
      }
      case "open-history-item": {
        const targetView = el.dataset.view;
        const targetId = el.dataset.targetId;
        ui.drawer = null;
        if (targetView === "assignment") {
          ui.modal = { type: "assignment", id: Number(targetId) };
          renderAll();
        } else if (targetView === "chat") {
          ui.chatOpen = true;
          renderAll();
        } else if (targetView.startsWith("course_")) {
          await openCourse(targetId, targetView.replace("course_", ""));
        } else {
          ui.view = "dashboard";
          renderAll();
        }
        break;
      }
      case "mark-notes-seen": {
        const res = await api.markReleaseNotesSeen();
        enterAuthenticatedState(res.state);
        showToast("All release notes marked as seen");
        break;
      }
      case "toggle-chat": {
        ui.chatOpen = !ui.chatOpen;
        if (ui.chatOpen) {
          const ch = state.chat_channels.find((c) => c.id === ui.activeChatChannelId) || state.chat_channels[0];
          if (ch) {
            ui.activeChatChannelId = ch.id;
            if (ch.unread_count > 0) {
              const res = await api.updateChatChannel(ch.id, { unread_count: 0 });
              state = res.state;
            }
          }
        }
        renderAll();
        break;
      }
      case "open-course-chat": {
        const ch = state.chat_channels.find((c) => c.course_id === el.dataset.courseId);
        if (ch) ui.activeChatChannelId = ch.id;
        ui.chatOpen = true;
        ui.chatDrawerOpen = false;
        renderAll();
        break;
      }
      case "chat-close": {
        ui.chatOpen = false;
        renderAll();
        break;
      }
      case "chat-toggle-expand": {
        ui.chatExpanded = !ui.chatExpanded;
        renderChatHost();
        break;
      }
      case "chat-toggle-drawer": {
        ui.chatDrawerOpen = !ui.chatDrawerOpen;
        renderChatHost();
        break;
      }
      case "chat-select-channel": {
        ui.activeChatChannelId = el.dataset.channelId;
        ui.chatDrawerOpen = false;
        const res = await api.updateChatChannel(ui.activeChatChannelId, { unread_count: 0 });
        enterAuthenticatedState(res.state);
        break;
      }
      case "chat-toggle-search": {
        ui.chatSearchOpen = !ui.chatSearchOpen;
        if (!ui.chatSearchOpen) ui.chatSearchQuery = "";
        renderChatHost();
        break;
      }
      case "chat-toggle-mute": {
        const ch = state.chat_channels.find((c) => c.id === el.dataset.channelId);
        if (ch) {
          const res = await api.updateChatChannel(ch.id, { muted: !ch.muted });
          enterAuthenticatedState(res.state);
          showToast(ch.muted ? "Channel notifications enabled" : "Channel muted");
        }
        break;
      }
      case "chat-video-call": {
        showToast(`Starting study video room for ${el.dataset.channel}...`);
        break;
      }
      case "open-profile-modal": {
        ui.drawer = null;
        ui.modal = { type: "profile" };
        renderAll();
        break;
      }
      case "open-notifications-modal": {
        ui.drawer = null;
        ui.modal = { type: "notifications" };
        renderAll();
        break;
      }
      case "open-qr-modal": {
        ui.drawer = null;
        ui.modal = { type: "qr" };
        renderAll();
        break;
      }
      case "open-all-files-modal": {
        ui.drawer = null;
        ui.modal = { type: "all-files" };
        renderAll();
        break;
      }
      case "open-logout-modal": {
        ui.drawer = null;
        ui.modal = { type: "logout" };
        renderAll();
        break;
      }
      case "reset-demo-data": {
        const res = await api.resetDemo();
        enterAuthScreen(res.auth);
        showToast("School demo database reset to fresh defaults");
        break;
      }
      case "toast-link": {
        showToast(el.dataset.label || "Opened");
        break;
      }
    }
  } catch (err) {
    await handleApiError(err);
  }
});

// Select & Filter handlers
document.addEventListener("change", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  if (action === "work-course-filter") {
    ui.workCourseFilter = el.value;
    ui.workPage = 1;
    renderMainContent();
  } else if (action === "work-status-filter") {
    ui.workStatusFilter = el.value;
    ui.workPage = 1;
    renderMainContent();
  } else if (action === "ann-read-filter") {
    ui.annReadFilter = el.value;
    ui.annPage = 1;
    renderMainContent();
  } else if (action === "people-course-filter") {
    ui.peopleCourseFilter = el.value;
    ui.peoplePage = 1;
    renderMainContent();
  } else if (action === "people-role-filter") {
    ui.peopleRoleFilter = el.value;
    ui.peoplePage = 1;
    renderMainContent();
  } else if (action === "inst-course-filter") {
    ui.instCourseFilter = el.value;
    renderMainContent();
  } else if (action === "inst-status-filter") {
    ui.instStatusFilter = el.value;
    renderMainContent();
  } else if (action === "inbox-course-filter") {
    ui.inboxCourseFilter = el.value;
    renderMainContent();
  } else if (action === "inbox-folder-filter") {
    ui.inboxFolder = el.value;
    ui.selectedConversationId = null;
    renderMainContent();
  } else if (action === "studio-sort") {
    ui.studioSort = el.value;
    renderMainContent();
  }
});

document.addEventListener("input", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  if (action === "whatif-input") {
    ui.whatIfScores[Number(el.dataset.id)] = el.value;
    renderMainContent();
    const again = document.querySelector(`[data-action="whatif-input"][data-id="${el.dataset.id}"]`);
    if (again) {
      again.focus();
      if (again.type !== "number" && typeof again.setSelectionRange === "function") {
        again.setSelectionRange(again.value.length, again.value.length);
      }
    }
  } else if (action === "filter-all-courses") {
    ui.allCoursesQuery = el.value;
    renderMainContent();
    document.querySelector(`[data-action="filter-all-courses"]`)?.focus();
  } else if (action === "inbox-search") {
    ui.inboxQuery = el.value;
    renderMainContent();
    document.querySelector(`[data-action="inbox-search"]`)?.focus();
  } else if (action === "studio-search") {
    ui.studioSearch = el.value;
    renderMainContent();
    document.querySelector(`[data-action="studio-search"]`)?.focus();
  } else if (action === "help-search") {
    ui.helpQuery = el.value;
    renderDrawerHost();
    document.querySelector(`[data-action="help-search"]`)?.focus();
  } else if (action === "chat-search-input") {
    ui.chatSearchQuery = el.value;
    renderChatHost();
    document.querySelector(`[data-action="chat-search-input"]`)?.focus();
  } else if (action === "cmd-input") {
    ui.cmdQuery = el.value;
    renderCmdHost();
  }
});

// Form Submissions
document.addEventListener("submit", async (e) => {
  const form = e.target.closest("form[data-action]");
  if (!form) return;
  e.preventDefault();
  const action = form.dataset.action;
  const fd = new FormData(form);

  try {
    if (action === "auth-login-form") {
      ui.authError = "";
      try {
        const res = await api.login(fd.get("identifier"), fd.get("password"));
        enterAuthenticatedState(res.state, true);
        showToast(`Welcome back, ${res.state.profile.name}!`);
      } catch (err) {
        ui.authError = err.message;
        ui.loginPrefill = String(fd.get("identifier") || "");
        renderAll();
      }
    } else if (action === "auth-register-form") {
      ui.authError = "";
      const courseIds = fd.getAll("course_ids");
      try {
        const res = await api.register({
          name: fd.get("name"),
          username: fd.get("username"),
          email: fd.get("email"),
          password: fd.get("password"),
          major: fd.get("major"),
          course_ids: courseIds,
        });
        enterAuthenticatedState(res.state, true);
        showToast(`Account created! Welcome to Lumina, ${res.state.profile.name}!`);
      } catch (err) {
        ui.authError = err.message;
        renderAll();
      }
    } else if (action === "submit-assignment-form") {
      const aid = Number(form.dataset.id);
      const fileObj = fd.get("submission_file_input");
      const fileName = fileObj && fileObj.name ? fileObj.name : undefined;
      const payload = {
        status: "submitted",
        submission_text: fd.get("submission_text") || "",
      };
      if (fileName) payload.submission_file = fileName;
      const res = await api.updateAssignment(aid, payload);
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Assignment submitted successfully!");
    } else if (action === "submit-speedgrader-form") {
      const res = await api.gradeSubmission({
        assignment_id: Number(form.dataset.assignmentId),
        student_user_id: Number(form.dataset.studentId),
        score: Number(fd.get("score")),
        feedback: fd.get("feedback") || "",
      });
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Grade & feedback posted to student's Gradebook!");
    } else if (action === "post-announcement-form") {
      const res = await api.postAnnouncement({
        course_id: fd.get("course_id"),
        title: fd.get("title"),
        body: fd.get("body"),
      });
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Announcement published to enrolled students!");
    } else if (action === "save-course-customize") {
      const cid = form.dataset.courseId;
      const res = await api.updateCourse(cid, {
        nickname: fd.get("nickname") || "",
        color: fd.get("color") || "#4F46E5",
        favorited: form.querySelector('[name="favorited"]')?.checked ?? true,
      });
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Course appearance updated");
    } else if (action === "create-task-form") {
      const res = await api.createAssignment({
        title: fd.get("title"),
        course_id: fd.get("course_id"),
        category: fd.get("category"),
        due_date: fd.get("due_date"),
        points_possible: Number(fd.get("points_possible") || 10),
        description: fd.get("description") || "",
      });
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast(
        state.profile.role === "instructor"
          ? "Assignment published to all students in this course!"
          : "Task added to your Course work & Calendar"
      );
    } else if (action === "create-event-form") {
      const res = await api.createCalendarEvent({
        title: fd.get("title"),
        event_date: fd.get("event_date"),
        start_time: fd.get("start_time") || "3:00 PM",
        course_id: fd.get("course_id") || null,
        location: fd.get("location") || "",
        notes: fd.get("notes") || "",
      });
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Event added to Calendar");
    } else if (action === "compose-message-form") {
      const res = await api.createConversation({
        course_id: fd.get("course_id") || null,
        recipient: fd.get("recipient"),
        subject: fd.get("subject"),
        body: fd.get("body"),
      });
      ui.modal = null;
      ui.view = "inbox";
      ui.inboxFolder = "sent";
      ui.selectedConversationId = res.conversation_id;
      enterAuthenticatedState(res.state);
      showToast("Message sent!");
    } else if (action === "inbox-reply-form") {
      const body = String(fd.get("replyBody") || "").trim();
      if (!body) return;
      const res = await api.replyConversation(Number(form.dataset.id), body);
      enterAuthenticatedState(res.state);
      showToast("Reply sent");
    } else if (action === "create-collection-form") {
      const res = await api.createStudioCollection(String(fd.get("name") || "").trim());
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Studio collection created");
    } else if (action === "add-studio-media-form") {
      const fileObj = fd.get("video_file");
      const payload = {
        title: fd.get("title"),
        collection_id: Number(fd.get("collection_id")),
        duration: fd.get("duration") || "04:00",
        thumbnail_color: fd.get("thumbnail_color") || "#4F46E5",
      };
      if (fileObj && fileObj.size > 0 && fileObj.size < 18 * 1024 * 1024) {
        const buf = await fileObj.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        payload.file_data_b64 = btoa(bin);
        payload.file_name = fileObj.name;
      }
      const res = await api.createStudioMedia(payload);
      ui.modal = null;
      ui.studioCollectionId = payload.collection_id;
      enterAuthenticatedState(res.state);
      showToast("Video added to Lumina Studio!");
    } else if (action === "add-media-note-form") {
      const mid = Number(form.dataset.id);
      const m = state.studio_media.find((x) => x.id === mid);
      const notes = [...(m?.notes || []), { time: fd.get("note_time"), text: fd.get("note_text") }];
      const res = await api.updateStudioMedia(mid, { notes });
      enterAuthenticatedState(res.state);
      showToast("Study bookmark added");
    } else if (action === "chat-send-form") {
      const text = String(fd.get("chatInput") || "").trim();
      if (!text) return;
      const res = await api.sendChatMessage(form.dataset.channelId, text);
      enterAuthenticatedState(res.state);
    } else if (action === "save-profile-form") {
      const res = await api.updateProfile({
        name: fd.get("name"),
        email: fd.get("email"),
        campus: fd.get("campus"),
        major: fd.get("major"),
        bio: fd.get("bio"),
      });
      ui.modal = null;
      enterAuthenticatedState(res.state);
      showToast("Profile updated");
    }
  } catch (err) {
    await handleApiError(err);
  }
});

// Keyboard shortcuts
document.addEventListener("keydown", (e) => {
  if (!state) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    ui.cmdOpen = !ui.cmdOpen;
    ui.cmdQuery = "";
    renderCmdHost();
    return;
  }
  if (e.key === "Escape") {
    if (ui.cmdOpen) {
      ui.cmdOpen = false;
      renderCmdHost();
    } else if (ui.modal) {
      ui.modal = null;
      renderModalHost();
    } else if (ui.drawer) {
      ui.drawer = null;
      renderAll();
    }
  }
});

// Bootstrap via Session Check
async function init() {
  try {
    const res = await api.getSession();
    if (res.authenticated && res.state) {
      enterAuthenticatedState(res.state, true);
    } else {
      enterAuthScreen(res);
    }
  } catch (err) {
    document.body.innerHTML = `<div style="padding:48px;text-align:center;font-family:sans-serif;"><h2>Unable to reach Lumina server</h2><p>${esc(err.message)}</p></div>`;
  }
}

init();
