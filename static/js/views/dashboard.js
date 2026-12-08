/**
 * Lumina LMS — Dashboard View (Modern Widget Dashboard + Classic Card View + All Courses Tab)
 */

import { computeOverallGPA, esc, formatDueBadge } from "../api.js";
import { courseBannerSVG, ICONS } from "../icons.js";

export function renderDashboard(ctx) {
  const { state, ui } = ctx;
  const prefs = state.preferences;
  const profile = state.profile;
  const isClassic = prefs.dashboard_view === "classic";
  const activeSubTab = ui.dashSubTab || "dashboard";
  const visibleWidgets = new Set(prefs.visible_widgets || ["snapshot", "coursework", "announcements", "grades", "people"]);

  const dueCount = state.assignments.filter((a) => a.status === "not_submitted").length;
  const missingCount = state.assignments.filter((a) => a.status === "missing").length;
  const submittedCount = state.assignments.filter((a) => a.status === "submitted" || a.status === "graded").length;
  const unreadAnnCount = state.announcements.filter((a) => !a.is_read).length;
  const gpa = computeOverallGPA(state.courses);
  const completionRate = state.assignments.length
    ? Math.round((submittedCount / state.assignments.length) * 100)
    : 100;

  // Institutional Alert Banner (dismissible, matching video frame 0)
  const bannerHtml = !prefs.banner_dismissed
    ? `
    <section class="alert-banner" aria-label="Campus Announcements">
      <div class="alert-banner-inner">
        <div class="alert-banner-stripe">${ICONS.info}</div>
        <div class="alert-banner-content">
          <div class="alert-banner-top">
            <div class="alert-banner-heading">Your Next Steps <span class="badge badge-success">Action Needed</span></div>
            <button class="btn btn-ghost btn-icon" data-action="dismiss-banner" title="Dismiss banner" aria-label="Dismiss banner">${ICONS.close}</button>
          </div>
          <div class="alert-columns">
            <div class="alert-panel">
              <div class="alert-panel-head deadlines">${ICONS.calendar} Important Deadlines</div>
              <div class="alert-panel-body">
                Did you <a href="#" data-action="toast-link" data-label="Winter/Spring Class Registration">register for classes</a> in the Winter or Spring? Don't risk losing your spot!
                <ul>
                  <li><strong>12/3/26:</strong> Payments due for Winter/Spring classes.</li>
                  <li><strong>12/4/26:</strong> Students who haven't paid or confirmed Financial Aid arrangements are dropped from classes.</li>
                </ul>
              </div>
            </div>
            <div class="alert-panel">
              <div class="alert-panel-head payments">${ICONS.award} Make Payments</div>
              <div class="alert-panel-body">
                You can make payment or confirm your Financial Aid arrangements in <a href="#" data-action="toast-link" data-label="MyPortal Account Summary">MyPortal</a>:
                <ul>
                  <li>Check your <strong>Account Summary</strong> for details regarding fees.</li>
                  <li><strong>Need help?</strong> Learn more about <a href="#" data-action="toast-link" data-label="Tuition & Payment Guide">Tuition &amp; Payment</a> or <a href="#" data-action="toast-link" data-label="Financial Aid Office">Financial Aid</a>.</li>
                </ul>
              </div>
            </div>
          </div>
          <div class="alert-banner-foot">
            <span>Message from <strong>${esc(profile.campus)}</strong></span>
            <a href="#" data-action="open-calendar" style="font-weight:700;">View full academic calendar →</a>
          </div>
        </div>
      </div>
    </section>`
    : "";

  const heroHtml = `
    <div class="dash-hero">
      <div>
        <h1 class="dash-greeting">Hello, ${esc(profile.name)}!</h1>
        <p class="dash-subtitle">${esc(profile.campus)} · ${esc(profile.major)} · Fall 2026</p>
      </div>
      <div class="dash-actions">
        <button class="btn" data-action="toggle-dashboard-view">
          ${isClassic ? "Switch to new dashboard view" : "Switch to old dashboard view"}
        </button>
        <button class="btn btn-soft" data-action="open-customize-modal">
          ${ICONS.sliders} Customize dashboard
        </button>
        <button class="btn btn-primary" data-action="open-new-task-modal">
          ${ICONS.plus} Add Task
        </button>
      </div>
    </div>
    <div class="sub-tabs" role="tablist">
      <button class="sub-tab ${activeSubTab === "dashboard" ? "active" : ""}" data-action="dash-subtab" data-tab="dashboard" role="tab">Dashboard</button>
      <button class="sub-tab ${activeSubTab === "courses" ? "active" : ""}" data-action="dash-subtab" data-tab="courses" role="tab">Courses <span class="badge badge-muted" style="margin-left:6px;">${state.courses.length}</span></button>
    </div>
  `;

  if (activeSubTab === "courses") {
    return `${bannerHtml}${heroHtml}${renderAllCoursesTab(ctx)}`;
  }

  if (isClassic) {
    return `${bannerHtml}${heroHtml}${renderClassicDashboard(ctx)}`;
  }

  // Academic Pulse Snapshot Strip (Upgrade over stock Canvas!)
  const pulseHtml = visibleWidgets.has("snapshot")
    ? `
    <section class="pulse-strip" aria-label="Academic Summary">
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--accent-soft);color:var(--accent);">${ICONS.trophy}</div>
        <div>
          <div class="pulse-value">${gpa}</div>
          <div class="pulse-label">Estimated Term GPA</div>
        </div>
      </div>
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--warning-soft);color:var(--warning);">${ICONS.clock}</div>
        <div>
          <div class="pulse-value">${dueCount}</div>
          <div class="pulse-label">Upcoming Deadlines</div>
        </div>
      </div>
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--success-soft);color:var(--success);">${ICONS.flame}</div>
        <div>
          <div class="pulse-value">${completionRate}%</div>
          <div class="pulse-label">Coursework Completed</div>
        </div>
      </div>
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--info-soft);color:var(--info);">${ICONS.megaphone}</div>
        <div>
          <div class="pulse-value">${unreadAnnCount}</div>
          <div class="pulse-label">Unread Announcements</div>
        </div>
      </div>
    </section>`
    : "";

  const leftCol = `
    <div class="dash-col">
      ${visibleWidgets.has("coursework") ? renderCourseworkWidget(ctx, { dueCount, missingCount, submittedCount }) : ""}
      ${visibleWidgets.has("grades") ? renderCourseGradesWidget(ctx) : ""}
    </div>
  `;

  const rightCol = `
    <div class="dash-col">
      ${visibleWidgets.has("announcements") ? renderAnnouncementsWidget(ctx) : ""}
      ${visibleWidgets.has("people") ? renderPeopleWidget(ctx) : ""}
    </div>
  `;

  return `${bannerHtml}${heroHtml}${pulseHtml}<div class="dash-grid">${leftCol}${rightCol}</div>`;
}

function renderCourseworkWidget(ctx, counts) {
  const { state, ui } = ctx;
  const prefs = state.preferences;
  const courseFilter = ui.workCourseFilter || "all";
  const statusFilter = ui.workStatusFilter || "not_submitted";
  const page = ui.workPage || 1;
  const pageSize = 5;

  // Scope counts to selected course
  const scoped = state.assignments.filter((a) => courseFilter === "all" || a.course_id === courseFilter);
  const cDue = scoped.filter((a) => a.status === "not_submitted").length;
  const cMissing = scoped.filter((a) => a.status === "missing").length;
  const cSubmitted = scoped.filter((a) => a.status === "submitted" || a.status === "graded").length;

  const filtered = scoped.filter((a) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "submitted") return a.status === "submitted" || a.status === "graded";
    return a.status === statusFilter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  const rowsHtml = slice.length
    ? slice
        .map((a) => {
          const course = courseMap[a.course_id] || { title: a.course_id, code: a.course_id, color: "#4F46E5" };
          const badge = formatDueBadge(a.due_date, a.due_time, a.status, state.server_today);
          return `
            <div class="work-item">
              <div class="work-icon-box" style="background:${course.color}18;color:${course.color};">
                ${a.is_quiz ? ICONS.quiz : ICONS.assignment}
              </div>
              <div class="work-meta">
                <a href="#" class="work-title" data-action="open-assignment" data-id="${a.id}">${esc(a.title)}</a>
                <div class="work-sub">
                  <span style="display:inline-flex;align-items:center;gap:5px;">
                    <span style="width:7px;height:7px;border-radius:50%;background:${course.color};display:inline-block;"></span>
                    ${esc(course.nickname || course.title)}
                  </span>
                  <span>·</span>
                  <a href="#" data-action="open-course" data-course-id="${course.id}" style="font-weight:600;">Go to course</a>
                  <span>·</span>
                  <span><strong>${a.points_possible} pts</strong></span>
                </div>
              </div>
              <div class="work-right">
                <span class="due-pill ${badge.cls}">${ICONS.calendar} ${esc(badge.text)}</span>
                ${
                  a.status === "not_submitted" || a.status === "missing"
                    ? `<button class="btn btn-sm btn-soft" data-action="open-assignment" data-id="${a.id}">Submit</button>`
                    : a.score !== null
                    ? `<span class="badge badge-success">${a.score} / ${a.points_possible}</span>`
                    : `<span class="badge badge-muted">Pending grade</span>`
                }
              </div>
            </div>
          `;
        })
        .join("")
    : `<div style="padding:28px;text-align:center;color:var(--text-muted);background:var(--bg-surface-subtle);border-radius:12px;">
        No assignments match this filter. Great job staying on top of your coursework!
       </div>`;

  return `
    <section class="card" aria-label="Course work">
      <div class="card-header">
        <h2 class="card-title">Course work</h2>
        <label class="switch-wrap">
          <button type="button" class="switch ${prefs.show_summary_counts ? "on" : ""}" data-action="toggle-pref" data-pref="show_summary_counts" role="switch" aria-checked="${!!prefs.show_summary_counts}"></button>
          <span>Show summary counts</span>
        </label>
      </div>

      <div class="filter-row">
        <div>
          <label class="field-label" for="work-course-filter">Course filter:</label>
          <select id="work-course-filter" class="select" data-action="work-course-filter">
            <option value="all" ${courseFilter === "all" ? "selected" : ""}>All Courses</option>
            ${state.courses
              .map(
                (c) => `<option value="${esc(c.id)}" ${courseFilter === c.id ? "selected" : ""}>${esc(c.nickname || c.title)}</option>`
              )
              .join("")}
          </select>
        </div>
        <div>
          <label class="field-label" for="work-status-filter">Submission status:</label>
          <select id="work-status-filter" class="select" data-action="work-status-filter">
            <option value="not_submitted" ${statusFilter === "not_submitted" ? "selected" : ""}>Not submitted</option>
            <option value="missing" ${statusFilter === "missing" ? "selected" : ""}>Missing</option>
            <option value="submitted" ${statusFilter === "submitted" ? "selected" : ""}>Submitted &amp; Graded</option>
            <option value="all" ${statusFilter === "all" ? "selected" : ""}>All assignments</option>
          </select>
        </div>
      </div>

      ${
        prefs.show_summary_counts
          ? `
        <div class="kpi-grid">
          <button type="button" class="kpi-tile due ${statusFilter === "not_submitted" ? "selected" : ""}" data-action="kpi-filter" data-status="not_submitted">
            <div class="kpi-num">${cDue}</div>
            <div class="kpi-lbl">Due</div>
          </button>
          <button type="button" class="kpi-tile missing ${statusFilter === "missing" ? "selected" : ""}" data-action="kpi-filter" data-status="missing">
            <div class="kpi-num">${cMissing}</div>
            <div class="kpi-lbl">Missing</div>
          </button>
          <button type="button" class="kpi-tile submitted ${statusFilter === "submitted" ? "selected" : ""}" data-action="kpi-filter" data-status="submitted">
            <div class="kpi-num">${cSubmitted}</div>
            <div class="kpi-lbl">Submitted</div>
          </button>
        </div>`
          : ""
      }

      <div class="work-list">${rowsHtml}</div>
      ${renderPagination(safePage, totalPages, "work-page")}
    </section>
  `;
}

function renderAnnouncementsWidget(ctx) {
  const { state, ui } = ctx;
  const readFilter = ui.annReadFilter || "unread";
  const page = ui.annPage || 1;
  const pageSize = 3;
  const expandedSet = ui.expandedAnns || new Set();
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  const filtered = state.announcements.filter((a) => {
    if (readFilter === "unread") return !a.is_read;
    if (readFilter === "read") return !!a.is_read;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const itemsHtml = slice.length
    ? slice
        .map((a) => {
          const course = courseMap[a.course_id] || { code: a.course_id, title: a.course_id, color: "#4F46E5" };
          const isExpanded = expandedSet.has(a.id);
          return `
            <div class="ann-item">
              <div class="avatar" style="width:40px;height:40px;background:${a.author_color};font-size:13px;">${esc(a.author_initials)}</div>
              <div class="ann-content">
                <div class="ann-top">
                  <div>
                    <div class="ann-title">${esc(a.title)}</div>
                    <div class="ann-meta">Sent by <strong>${esc(a.author)}</strong> · ${esc(a.posted_date)}</div>
                    <div class="ann-meta" style="color:${course.color};font-weight:700;">${esc(course.nickname || course.title)}</div>
                  </div>
                  <button
                    class="read-dot-btn ${a.is_read ? "read" : "unread"}"
                    data-action="toggle-ann-read"
                    data-id="${a.id}"
                    data-read="${a.is_read ? "0" : "1"}"
                    title="${a.is_read ? "Mark as unread" : "Mark as read"}"
                    aria-label="${a.is_read ? "Mark as unread" : "Mark as read"}"
                  >${a.is_read ? ICONS.check : ""}</button>
                </div>
                <p class="ann-snippet ${isExpanded ? "expanded" : ""}">${esc(a.body)}</p>
                <a href="#" data-action="toggle-ann-expand" data-id="${a.id}" style="font-size:12.5px;font-weight:700;">
                  ${isExpanded ? "Show less" : "Read more"}
                </a>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div style="padding:26px;text-align:center;color:var(--text-muted);background:var(--bg-surface-subtle);border-radius:12px;">
        You're all caught up! No ${readFilter === "unread" ? "unread " : ""}announcements right now.
       </div>`;

  return `
    <section class="card" aria-label="Announcements">
      <div class="card-header">
        <h2 class="card-title">Announcements</h2>
        ${
          state.announcements.some((a) => !a.is_read)
            ? `<button class="btn btn-sm btn-ghost" data-action="mark-all-ann-read">Mark all read</button>`
            : ""
        }
      </div>
      <div style="margin-bottom:12px;max-width:190px;">
        <label class="field-label" for="ann-read-filter">Read filter:</label>
        <select id="ann-read-filter" class="select" data-action="ann-read-filter">
          <option value="unread" ${readFilter === "unread" ? "selected" : ""}>Unread</option>
          <option value="read" ${readFilter === "read" ? "selected" : ""}>Read</option>
          <option value="all" ${readFilter === "all" ? "selected" : ""}>All announcements</option>
        </select>
      </div>
      <div class="ann-list">${itemsHtml}</div>
      ${renderPagination(safePage, totalPages, "ann-page")}
    </section>
  `;
}

function renderCourseGradesWidget(ctx) {
  const { state, ui } = ctx;
  const prefs = state.preferences;
  const page = ui.gradesPage || 1;
  const pageSize = 4;
  const gradedCourses = state.courses.filter((c) => c.favorited);
  const totalPages = Math.max(1, Math.ceil(gradedCourses.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = gradedCourses.slice((safePage - 1) * pageSize, safePage * pageSize);

  const cardsHtml = slice
    .map((c) => {
      const showGrade = !!prefs.show_all_grades || !!c.grade_visible;
      const gradeLabel =
        c.current_pct !== null ? `${c.current_pct}% · ${c.letter_grade}` : "Community";
      return `
        <article class="course-card">
          <div class="course-banner">
            ${courseBannerSVG(c.banner_style, c.color)}
            <button
              class="grade-privacy-pill"
              data-action="toggle-course-grade"
              data-course-id="${esc(c.id)}"
              title="${showGrade ? "Hide grade" : "Reveal grade"}"
            >
              <span>${showGrade ? esc(gradeLabel) : "•••"}</span>
              ${showGrade ? ICONS.eye : ICONS.eyeOff}
            </button>
            <button
              class="course-menu-btn"
              data-action="open-course-customize"
              data-course-id="${esc(c.id)}"
              title="Customize course color & nickname"
            >${ICONS.more}</button>
          </div>
          <div class="course-card-body">
            <h3 class="course-card-title" data-action="open-course" data-course-id="${esc(c.id)}">${esc(c.nickname || c.title)}</h3>
            <div class="course-card-sub">${esc(c.code)}</div>
            <div class="course-card-sub">${esc(c.term)} · ${esc(c.updated_label)}</div>
          </div>
          <div class="course-card-footer">
            <a data-action="open-course" data-course-id="${esc(c.id)}" data-tab="grades">View Gradebook</a>
            <span class="sep">|</span>
            <a data-action="open-course" data-course-id="${esc(c.id)}" data-tab="home">Go to course</a>
          </div>
        </article>
      `;
    })
    .join("");

  return `
    <section class="card" aria-label="Course grades">
      <div class="card-header">
        <h2 class="card-title">Course grades</h2>
        <label class="switch-wrap">
          <button type="button" class="switch ${prefs.show_all_grades ? "on" : ""}" data-action="toggle-pref" data-pref="show_all_grades" role="switch" aria-checked="${!!prefs.show_all_grades}"></button>
          <span>Show all grades</span>
        </label>
      </div>
      <div class="grades-grid">${cardsHtml}</div>
      ${renderPagination(safePage, totalPages, "grades-page")}
    </section>
  `;
}

function renderPeopleWidget(ctx) {
  const { state, ui } = ctx;
  const courseFilter = ui.peopleCourseFilter || "all";
  const roleFilter = ui.peopleRoleFilter || "all";
  const page = ui.peoplePage || 1;
  const pageSize = 5;
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  const filtered = state.people.filter((p) => {
    const okCourse = courseFilter === "all" || p.course_id === courseFilter;
    const okRole = roleFilter === "all" || p.role === roleFilter;
    return okCourse && okRole;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const listHtml = slice.length
    ? slice
        .map((p) => {
          const course = courseMap[p.course_id] || { title: p.course_id };
          return `
            <div class="person-row">
              <div class="avatar" style="width:40px;height:40px;background:${p.avatar_color};font-size:13px;">${esc(p.initials)}</div>
              <div class="person-info">
                <div class="person-name">${esc(p.name)}</div>
                <div class="person-sub">${esc(course.nickname || course.title)}</div>
                <div class="person-sub" style="font-weight:600;color:var(--accent-text);">${esc(p.role)}</div>
              </div>
              <button
                class="btn btn-icon"
                data-action="compose-to-person"
                data-name="${esc(p.name)}"
                data-course-id="${esc(p.course_id)}"
                title="Message ${esc(p.name)}"
              >${ICONS.mail}</button>
            </div>
          `;
        })
        .join("")
    : `<div style="padding:20px;text-align:center;color:var(--text-muted);">No people match these filters.</div>`;

  return `
    <section class="card" aria-label="People">
      <div class="card-header">
        <h2 class="card-title">People</h2>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
        <div>
          <label class="field-label" for="people-course-filter">Course filter:</label>
          <select id="people-course-filter" class="select" data-action="people-course-filter">
            <option value="all" ${courseFilter === "all" ? "selected" : ""}>All Courses</option>
            ${state.courses
              .map(
                (c) => `<option value="${esc(c.id)}" ${courseFilter === c.id ? "selected" : ""}>${esc(c.nickname || c.title)}</option>`
              )
              .join("")}
          </select>
        </div>
        <div>
          <label class="field-label" for="people-role-filter">Role filter:</label>
          <select id="people-role-filter" class="select" data-action="people-role-filter">
            <option value="all" ${roleFilter === "all" ? "selected" : ""}>All Roles</option>
            <option value="Teacher" ${roleFilter === "Teacher" ? "selected" : ""}>Teacher</option>
            <option value="Instructional Assistant" ${roleFilter === "Instructional Assistant" ? "selected" : ""}>Instructional Assistant</option>
            <option value="Student" ${roleFilter === "Student" ? "selected" : ""}>Student</option>
          </select>
        </div>
      </div>
      <div class="people-list">${listHtml}</div>
      ${renderPagination(safePage, totalPages, "people-page")}
    </section>
  `;
}

function renderClassicDashboard(ctx) {
  const { state } = ctx;
  const favCourses = state.courses.filter((c) => c.favorited);
  const upcoming = state.assignments
    .filter((a) => a.status === "not_submitted" || a.status === "missing")
    .slice(0, 7);
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  return `
    <div class="classic-layout">
      <div>
        <div class="classic-grid">
          ${favCourses
            .map(
              (c) => `
            <article class="course-card">
              <div class="course-banner">
                ${courseBannerSVG(c.banner_style, c.color)}
                ${
                  c.current_pct !== null
                    ? `<span class="grade-privacy-pill" style="cursor:default;">${c.current_pct}% (${c.letter_grade})</span>`
                    : ""
                }
                <button class="course-menu-btn" data-action="open-course-customize" data-course-id="${esc(c.id)}">${ICONS.more}</button>
              </div>
              <div class="course-card-body">
                <h3 class="course-card-title" style="color:${c.color};" data-action="open-course" data-course-id="${esc(c.id)}">${esc(c.nickname || c.title)}</h3>
                <div class="course-card-sub">${esc(c.code)}</div>
                <div class="course-card-sub">${esc(c.term)} · ${esc(c.instructor)}</div>
              </div>
              <div class="course-card-footer">
                <button class="btn btn-ghost btn-icon" title="Announcements" data-action="open-course" data-course-id="${esc(c.id)}" data-tab="announcements">${ICONS.megaphone}</button>
                <button class="btn btn-ghost btn-icon" title="Assignments" data-action="open-course" data-course-id="${esc(c.id)}" data-tab="assignments">${ICONS.assignment}</button>
                <button class="btn btn-ghost btn-icon" title="Grades" data-action="open-course" data-course-id="${esc(c.id)}" data-tab="grades">${ICONS.award}</button>
                <button class="btn btn-ghost btn-icon" title="Files" data-action="open-course" data-course-id="${esc(c.id)}" data-tab="files">${ICONS.folder}</button>
              </div>
            </article>
          `
            )
            .join("")}
        </div>
      </div>

      <aside class="card">
        <div class="card-header" style="margin-bottom:12px;">
          <h2 class="card-title" style="font-size:17px;">To Do</h2>
          <span class="badge badge-accent">${upcoming.length}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${upcoming
            .map((a) => {
              const c = courseMap[a.course_id] || { code: a.course_id, color: "#4F46E5" };
              const badge = formatDueBadge(a.due_date, a.due_time, a.status, state.server_today);
              return `
                <div style="display:flex;gap:10px;align-items:flex-start;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
                  <span style="color:${c.color};margin-top:2px;">${a.is_quiz ? ICONS.quiz : ICONS.assignment}</span>
                  <div style="flex:1;min-width:0;">
                    <a href="#" data-action="open-assignment" data-id="${a.id}" style="font-weight:700;font-size:13px;display:block;">${esc(a.title)}</a>
                    <div style="font-size:11.5px;color:var(--text-muted);">${esc(c.code)}</div>
                    <div style="font-size:11.5px;margin-top:3px;font-weight:700;color:${badge.cls === "missing" ? "var(--danger)" : "var(--text-secondary)"};">${esc(badge.text)} · ${a.points_possible} pts</div>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
        <button class="btn btn-soft" style="width:100%;margin-top:14px;" data-action="open-calendar">View Calendar</button>
      </aside>
    </div>
  `;
}

function renderAllCoursesTab(ctx) {
  const { state, ui } = ctx;
  const q = (ui.allCoursesQuery || "").toLowerCase();
  const filtered = state.courses.filter(
    (c) =>
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.term.toLowerCase().includes(q) ||
      c.instructor.toLowerCase().includes(q)
  );

  return `
    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">All Enrolled Courses</h2>
          <p style="margin:4px 0 0;font-size:13px;color:var(--text-muted);">Star courses to pin them to your Dashboard &amp; Courses drawer.</p>
        </div>
        <div style="width:280px;">
          <input class="input" type="search" placeholder="Filter courses, terms, instructors..." value="${esc(ui.allCoursesQuery || "")}" data-action="filter-all-courses" />
        </div>
      </div>
      <div style="overflow-x:auto;">
        <table class="grade-table">
          <thead>
            <tr>
              <th style="width:48px;">Pin</th>
              <th>Course</th>
              <th>Term</th>
              <th>Instructor</th>
              <th>Current Grade</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (c) => `
              <tr>
                <td>
                  <button class="star-btn ${c.favorited ? "starred" : ""}" data-action="toggle-course-star" data-course-id="${esc(c.id)}" title="${c.favorited ? "Unpin from Dashboard" : "Pin to Dashboard"}">
                    ${c.favorited ? ICONS.starFilled : ICONS.star}
                  </button>
                </td>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span style="width:12px;height:12px;border-radius:4px;background:${c.color};flex-shrink:0;"></span>
                    <div>
                      <a href="#" data-action="open-course" data-course-id="${esc(c.id)}" style="font-weight:800;">${esc(c.nickname || c.title)}</a>
                      <div style="font-size:12px;color:var(--text-muted);">${esc(c.code)}</div>
                    </div>
                  </div>
                </td>
                <td><span class="badge badge-muted">${esc(c.term)}</span></td>
                <td>${esc(c.instructor)}</td>
                <td>${c.current_pct !== null ? `<span class="badge badge-success">${c.current_pct}% (${c.letter_grade})</span>` : `<span class="badge badge-muted">Community</span>`}</td>
                <td>
                  <div style="display:flex;gap:8px;">
                    <button class="btn btn-sm btn-soft" data-action="open-course" data-course-id="${esc(c.id)}" data-tab="home">Open</button>
                    <button class="btn btn-sm" data-action="open-course" data-course-id="${esc(c.id)}" data-tab="grades">Grades</button>
                  </div>
                </td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderPagination(current, total, actionName) {
  if (total <= 1) return "";
  const buttons = [];
  for (let i = 1; i <= total; i++) {
    buttons.push(
      `<button class="page-btn ${i === current ? "active" : ""}" data-action="${actionName}" data-page="${i}">${i}</button>`
    );
  }
  return `<div class="pagination">${buttons.join("")}</div>`;
}
