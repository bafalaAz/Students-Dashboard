/**
 * Lumina LMS — Instructor Command Dashboard & Live SpeedGrader Queue
 */

import { esc, formatShortDate } from "../api.js";
import { courseBannerSVG, ICONS } from "../icons.js";

export function renderInstructorDashboard(ctx) {
  const { state, ui } = ctx;
  const profile = state.profile;
  const queue = state.instructor_submissions || [];
  const courseFilter = ui.instCourseFilter || "all";
  const statusFilter = ui.instStatusFilter || "submitted";
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  const needsGrading = queue.filter((s) => s.status === "submitted").length;
  const gradedCount = queue.filter((s) => s.status === "graded").length;
  const uniqueStudents = new Set(queue.map((s) => s.student_user_id)).size;

  const filtered = queue.filter((s) => {
    if (courseFilter !== "all" && s.course_id !== courseFilter) return false;
    if (statusFilter === "submitted") return s.status === "submitted";
    if (statusFilter === "graded") return s.status === "graded";
    if (statusFilter === "not_submitted") return s.status === "not_submitted" || s.status === "missing";
    return true;
  });

  return `
    <div class="dash-hero">
      <div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
          <span class="badge badge-warning" style="text-transform:uppercase;letter-spacing:0.05em;">Faculty Portal</span>
          <span class="badge badge-muted">${esc(profile.campus)}</span>
        </div>
        <h1 class="dash-greeting">Hello, ${esc(profile.name)}!</h1>
        <p class="dash-subtitle">${esc(profile.major)} · Live submissions, SpeedGrader &amp; course publishing</p>
      </div>
      <div class="dash-actions">
        <button class="btn btn-soft" data-action="open-post-announcement-modal">${ICONS.megaphone} Post Announcement</button>
        <button class="btn btn-primary" data-action="open-new-task-modal">${ICONS.plus} Publish Assignment</button>
      </div>
    </div>

    <section class="pulse-strip" style="margin-top:16px;">
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--warning-soft);color:var(--warning);">${ICONS.assignment}</div>
        <div>
          <div class="pulse-value">${needsGrading}</div>
          <div class="pulse-label">Submissions to Grade</div>
        </div>
      </div>
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--success-soft);color:var(--success);">${ICONS.award}</div>
        <div>
          <div class="pulse-value">${gradedCount}</div>
          <div class="pulse-label">Graded Submissions</div>
        </div>
      </div>
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--accent-soft);color:var(--accent);">${ICONS.courses}</div>
        <div>
          <div class="pulse-value">${state.courses.length}</div>
          <div class="pulse-label">Active Taught Courses</div>
        </div>
      </div>
      <div class="pulse-stat">
        <div class="pulse-icon" style="background:var(--info-soft);color:var(--info);">${ICONS.users}</div>
        <div>
          <div class="pulse-value">${uniqueStudents}</div>
          <div class="pulse-label">Enrolled Students</div>
        </div>
      </div>
    </section>

    <div class="dash-grid">
      <div class="dash-col">
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">SpeedGrader Queue</h2>
              <p style="margin:3px 0 0;font-size:12.5px;color:var(--text-muted);">Grades &amp; feedback posted here immediately appear on each student's private dashboard.</p>
            </div>
            <span class="badge badge-warning">${needsGrading} pending</span>
          </div>

          <div class="filter-row">
            <div>
              <label class="field-label">Course:</label>
              <select class="select" data-action="inst-course-filter">
                <option value="all" ${courseFilter === "all" ? "selected" : ""}>All Taught Courses</option>
                ${state.courses
                  .map((c) => `<option value="${esc(c.id)}" ${courseFilter === c.id ? "selected" : ""}>${esc(c.title)}</option>`)
                  .join("")}
              </select>
            </div>
            <div>
              <label class="field-label">Queue Filter:</label>
              <select class="select" data-action="inst-status-filter">
                <option value="submitted" ${statusFilter === "submitted" ? "selected" : ""}>Needs Grading (${needsGrading})</option>
                <option value="all" ${statusFilter === "all" ? "selected" : ""}>All Student Records</option>
                <option value="graded" ${statusFilter === "graded" ? "selected" : ""}>Already Graded (${gradedCount})</option>
                <option value="not_submitted" ${statusFilter === "not_submitted" ? "selected" : ""}>Not Yet Submitted</option>
              </select>
            </div>
          </div>

          <div class="work-list">
            ${
              filtered.length
                ? filtered
                    .slice(0, 12)
                    .map((s) => {
                      const c = courseMap[s.course_id] || { code: s.course_id, color: "#4F46E5" };
                      return `
                        <div class="work-item">
                          <div class="avatar" style="width:42px;height:42px;background:${s.student_color};font-size:13px;">${esc(s.student_initials)}</div>
                          <div class="work-meta">
                            <div style="font-weight:800;font-size:14px;">${esc(s.student_name)} <span style="font-weight:600;color:var(--text-muted);">· ${esc(s.assignment_title)}</span></div>
                            <div class="work-sub">
                              <span style="color:${c.color};font-weight:700;">${esc(c.code.split("·")[0].trim())}</span>
                              <span>·</span>
                              <span>Due ${formatShortDate(s.due_date)}</span>
                              ${s.submission_file ? `<span>·</span><span>File: <strong>${esc(s.submission_file)}</strong></span>` : ""}
                            </div>
                          </div>
                          <div class="work-right">
                            ${
                              s.status === "submitted"
                                ? `<span class="badge badge-warning">Ready to Grade</span>`
                                : s.status === "graded"
                                ? `<span class="badge badge-success">${s.score} / ${s.points_possible}</span>`
                                : `<span class="badge badge-muted">Not submitted</span>`
                            }
                            <button
                              class="btn btn-sm ${s.status === "submitted" ? "btn-primary" : "btn-soft"}"
                              data-action="open-speedgrader"
                              data-assignment-id="${s.assignment_id}"
                              data-student-id="${s.student_user_id}"
                            >${s.status === "graded" ? "Edit Grade" : "Grade Now"}</button>
                          </div>
                        </div>
                      `;
                    })
                    .join("")
                : `<div style="padding:28px;text-align:center;color:var(--text-muted);background:var(--bg-surface-subtle);border-radius:12px;">
                    All caught up! Switch the queue filter to "All Student Records" to view graded or upcoming work.
                   </div>`
            }
          </div>
        </section>
      </div>

      <div class="dash-col">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Courses You Teach</h2>
          </div>
          <div style="display:flex;flex-direction:column;gap:14px;">
            ${state.courses
              .map(
                (c) => `
              <article class="course-card">
                <div class="course-banner" style="height:106px;">
                  ${courseBannerSVG(c.banner_style, c.color)}
                  <span class="grade-privacy-pill" style="cursor:default;">${c.enrolled_students || 0} Students · ${c.pending_grading || 0} To Grade</span>
                </div>
                <div class="course-card-body">
                  <h3 class="course-card-title" data-action="open-course" data-course-id="${esc(c.id)}">${esc(c.title)}</h3>
                  <div class="course-card-sub">${esc(c.code)} · ${esc(c.meeting_info)}</div>
                </div>
                <div class="course-card-footer">
                  <a data-action="open-course" data-course-id="${esc(c.id)}" data-tab="assignments">Manage Assignments</a>
                  <span class="sep">|</span>
                  <a data-action="open-course" data-course-id="${esc(c.id)}" data-tab="home">Open Course</a>
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </section>
      </div>
    </div>
  `;
}
