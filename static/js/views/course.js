/**
 * Lumina LMS — Full Course Workspace (Home, Modules, Assignments, Interactive What-If Grades, Announcements, Files, People, Syllabus)
 */

import { esc, formatDueBadge, formatShortDate } from "../api.js";
import { courseBannerSVG, ICONS } from "../icons.js";

function computeLetter(pct) {
  if (pct === null || Number.isNaN(pct)) return "—";
  if (pct >= 93) return "A";
  if (pct >= 90) return "A-";
  if (pct >= 87) return "B+";
  if (pct >= 83) return "B";
  if (pct >= 80) return "B-";
  if (pct >= 77) return "C+";
  if (pct >= 73) return "C";
  if (pct >= 70) return "C-";
  if (pct >= 60) return "D";
  return "F";
}

export function renderCourseView(ctx) {
  const { state, ui } = ctx;
  const course = state.courses.find((c) => c.id === ui.activeCourseId) || state.courses[0];
  if (!course) return `<div class="card">Course not found.</div>`;

  const tab = ui.courseTab || "home";
  const courseAssignments = state.assignments.filter((a) => a.course_id === course.id);
  const courseModules = state.modules.filter((m) => m.course_id === course.id);
  const courseAnns = state.announcements.filter((a) => a.course_id === course.id);
  const coursePeople = state.people.filter((p) => p.course_id === course.id);
  const allFiles = courseModules.flatMap((m) =>
    (m.items || []).map((it) => ({ ...it, moduleTitle: m.title }))
  );

  const navItems = [
    { id: "home", label: "Home", icon: ICONS.home },
    { id: "modules", label: "Modules", icon: ICONS.layers },
    { id: "assignments", label: "Assignments", icon: ICONS.assignment },
    { id: "grades", label: "Grades", icon: ICONS.award },
    { id: "announcements", label: "Announcements", icon: ICONS.megaphone },
    { id: "files", label: "Files", icon: ICONS.folder },
    { id: "people", label: "People", icon: ICONS.users },
    { id: "syllabus", label: "Syllabus", icon: ICONS.courses },
  ];

  const hero = `
    <div class="course-hero">
      <div class="course-hero-banner">
        ${courseBannerSVG(course.banner_style, course.color)}
        <div class="course-hero-overlay">
          <div>
            <div class="course-hero-code">${esc(course.code)} · ${esc(course.term)}</div>
            <h1 class="course-hero-title">${esc(course.nickname || course.title)}</h1>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            ${
              course.current_pct !== null
                ? `<span class="badge" style="background:rgba(15,23,42,0.75);color:#fff;padding:6px 12px;font-size:13px;">Current Grade: ${course.current_pct}% (${course.letter_grade})</span>`
                : ""
            }
            <button class="btn btn-sm" style="background:rgba(255,255,255,0.92);color:#0f172a;border:none;" data-action="open-course-chat" data-course-id="${esc(course.id)}">
              ${ICONS.chat} Open Course Chat
            </button>
          </div>
        </div>
      </div>
      <div style="padding:12px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:13px;color:var(--text-secondary);">
        <span><strong>Instructor:</strong> ${esc(course.instructor)} · ${esc(course.meeting_info)}</span>
        <button class="btn btn-sm btn-ghost" data-action="open-course-customize" data-course-id="${esc(course.id)}">${ICONS.sliders} Customize Course</button>
      </div>
    </div>
  `;

  let bodyHtml = "";
  if (tab === "home") {
    const upcoming = courseAssignments.filter((a) => a.status === "not_submitted" || a.status === "missing");
    bodyHtml = `
      <div style="display:grid;grid-template-columns:minmax(0,1.4fr) minmax(260px,1fr);gap:20px;align-items:start;">
        <div style="display:flex;flex-direction:column;gap:18px;">
          <section class="card">
            <h2 class="card-title" style="margin-bottom:10px;">Course Overview</h2>
            <p style="margin:0;color:var(--text-secondary);line-height:1.65;">${esc(course.syllabus)}</p>
          </section>
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">Recent Modules</h2>
              <button class="btn btn-sm btn-soft" data-action="course-tab" data-tab="modules">All Modules</button>
            </div>
            ${
              courseModules.length
                ? courseModules.map((m) => renderModuleCard(m)).join("")
                : `<p style="color:var(--text-muted);margin:0;">Modules for this course are archived or open-ended.</p>`
            }
          </section>
        </div>
        <div style="display:flex;flex-direction:column;gap:18px;">
          <section class="card">
            <h3 class="card-title" style="font-size:16px;margin-bottom:12px;">Upcoming in ${esc(course.code.split("·")[0].trim())}</h3>
            ${
              upcoming.length
                ? upcoming
                    .map((a) => {
                      const b = formatDueBadge(a.due_date, a.due_time, a.status, state.server_today);
                      return `
                        <div style="padding:10px 0;border-bottom:1px solid var(--border-subtle);">
                          <a href="#" data-action="open-assignment" data-id="${a.id}" style="font-weight:700;font-size:13.5px;">${esc(a.title)}</a>
                          <div style="margin-top:5px;display:flex;align-items:center;justify-content:space-between;">
                            <span class="due-pill ${b.cls}" style="font-size:11.5px;padding:3px 8px;">${esc(b.text)}</span>
                            <span style="font-size:12px;color:var(--text-muted);font-weight:700;">${a.points_possible} pts</span>
                          </div>
                        </div>
                      `;
                    })
                    .join("")
                : `<p style="color:var(--text-muted);margin:0;">All assignments submitted!</p>`
            }
          </section>
          <section class="card">
            <h3 class="card-title" style="font-size:16px;margin-bottom:10px;">Latest Announcements</h3>
            ${
              courseAnns.length
                ? courseAnns
                    .slice(0, 2)
                    .map(
                      (ann) => `
                  <div style="padding:9px 0;border-bottom:1px solid var(--border-subtle);">
                    <div style="font-weight:700;font-size:13.5px;">${esc(ann.title)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:4px;">${esc(ann.posted_date)}</div>
                    <div style="font-size:12.5px;color:var(--text-secondary);">${esc(ann.body.slice(0, 120))}...</div>
                  </div>
                `
                    )
                    .join("")
                : `<p style="color:var(--text-muted);margin:0;">No announcements posted yet.</p>`
            }
          </section>
        </div>
      </div>
    `;
  } else if (tab === "modules") {
    bodyHtml = `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Course Modules</h2>
          <span class="badge badge-accent">${courseModules.length} modules</span>
        </div>
        ${
          courseModules.length
            ? courseModules.map((m) => renderModuleCard(m)).join("")
            : `<p style="color:var(--text-muted);">No weekly modules configured for this course.</p>`
        }
      </section>
    `;
  } else if (tab === "assignments") {
    bodyHtml = `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Assignments &amp; Assessments</h2>
          <button class="btn btn-sm btn-primary" data-action="open-new-task-modal" data-course-id="${esc(course.id)}">${ICONS.plus} Add Personal Task</button>
        </div>
        <div class="work-list">
          ${
            courseAssignments.length
              ? courseAssignments
                  .map((a) => {
                    const b = formatDueBadge(a.due_date, a.due_time, a.status, state.server_today);
                    return `
                      <div class="work-item">
                        <div class="work-icon-box" style="background:${course.color}18;color:${course.color};">${a.is_quiz ? ICONS.quiz : ICONS.assignment}</div>
                        <div class="work-meta">
                          <a href="#" class="work-title" data-action="open-assignment" data-id="${a.id}">${esc(a.title)}</a>
                          <div class="work-sub">
                            <span class="badge badge-muted">${esc(a.category)}</span>
                            <span>${esc(a.module_name)}</span>
                            <span>·</span>
                            <span><strong>${a.points_possible} pts</strong></span>
                          </div>
                        </div>
                        <div class="work-right">
                          <span class="due-pill ${b.cls}">${esc(b.text)}</span>
                          ${
                            a.score !== null
                              ? `<span class="badge badge-success">Score: ${a.score} / ${a.points_possible}</span>`
                              : `<button class="btn btn-sm btn-soft" data-action="open-assignment" data-id="${a.id}">${a.status === "submitted" ? "View Submission" : "Open & Submit"}</button>`
                          }
                        </div>
                      </div>
                    `;
                  })
                  .join("")
              : `<p style="color:var(--text-muted);">No assignments yet.</p>`
          }
        </div>
      </section>
    `;
  } else if (tab === "grades") {
    bodyHtml = renderGradebook(course, courseAssignments, ui);
  } else if (tab === "announcements") {
    bodyHtml = `
      <section class="card">
        <h2 class="card-title" style="margin-bottom:14px;">Course Announcements</h2>
        ${
          courseAnns.length
            ? courseAnns
                .map(
                  (a) => `
              <div class="ann-item">
                <div class="avatar" style="width:42px;height:42px;background:${a.author_color};font-size:13px;">${esc(a.author_initials)}</div>
                <div class="ann-content">
                  <div class="ann-title" style="font-size:15px;">${esc(a.title)}</div>
                  <div class="ann-meta">${esc(a.author)} · ${esc(a.posted_date)}</div>
                  <p style="margin:8px 0 0;color:var(--text-secondary);line-height:1.6;">${esc(a.body)}</p>
                </div>
              </div>
            `
                )
                .join("")
            : `<p style="color:var(--text-muted);">No announcements in this course yet.</p>`
        }
      </section>
    `;
  } else if (tab === "files") {
    bodyHtml = `
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">Course Files &amp; Resources</h2>
          <span class="badge badge-muted">${allFiles.length} items</span>
        </div>
        ${
          allFiles.length
            ? `<table class="grade-table">
                <thead><tr><th>Name</th><th>Module</th><th>Format</th><th>Action</th></tr></thead>
                <tbody>
                  ${allFiles
                    .map(
                      (f) => `
                    <tr>
                      <td>
                        <div style="display:flex;align-items:center;gap:10px;font-weight:700;">
                          <span style="color:var(--accent);">${f.item_type === "code" ? ICONS.code : ICONS.file}</span>
                          <a href="#" data-action="preview-module-item" data-id="${f.id}">${esc(f.title)}</a>
                        </div>
                      </td>
                      <td style="color:var(--text-muted);">${esc(f.moduleTitle)}</td>
                      <td><span class="badge badge-muted">${esc(f.meta)}</span></td>
                      <td><button class="btn btn-sm btn-soft" data-action="preview-module-item" data-id="${f.id}">Preview</button></td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>`
            : `<p style="color:var(--text-muted);">No downloadable files uploaded for this course yet.</p>`
        }
      </section>
    `;
  } else if (tab === "people") {
    bodyHtml = `
      <section class="card">
        <h2 class="card-title" style="margin-bottom:14px;">People in ${esc(course.nickname || course.title)}</h2>
        <div class="people-list">
          ${
            coursePeople.length
              ? coursePeople
                  .map(
                    (p) => `
                <div class="person-row" style="border:1px solid var(--border-subtle);padding:12px 14px;">
                  <div class="avatar" style="width:42px;height:42px;background:${p.avatar_color};">${esc(p.initials)}</div>
                  <div class="person-info">
                    <div class="person-name">${esc(p.name)}</div>
                    <div class="person-sub">${esc(p.email)} · ${esc(p.office_hours)}</div>
                  </div>
                  <span class="badge badge-accent">${esc(p.role)}</span>
                  <button class="btn btn-sm btn-soft" data-action="compose-to-person" data-name="${esc(p.name)}" data-course-id="${esc(course.id)}">${ICONS.mail} Message</button>
                </div>
              `
                  )
                  .join("")
              : `<p style="color:var(--text-muted);">No roster entries listed.</p>`
          }
        </div>
      </section>
    `;
  } else if (tab === "syllabus") {
    bodyHtml = `
      <section class="card">
        <h2 class="card-title" style="margin-bottom:10px;">Course Syllabus</h2>
        <p style="color:var(--text-secondary);line-height:1.7;margin-bottom:20px;">${esc(course.syllabus)}</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-bottom:22px;">
          <div style="padding:14px;border-radius:12px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:12px;color:var(--text-muted);font-weight:700;">INSTRUCTOR</div>
            <div style="font-weight:800;margin-top:4px;">${esc(course.instructor)}</div>
          </div>
          <div style="padding:14px;border-radius:12px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:12px;color:var(--text-muted);font-weight:700;">SCHEDULE</div>
            <div style="font-weight:800;margin-top:4px;">${esc(course.meeting_info)}</div>
          </div>
          <div style="padding:14px;border-radius:12px;background:var(--bg-surface-subtle);border:1px solid var(--border-subtle);">
            <div style="font-size:12px;color:var(--text-muted);font-weight:700;">CREDITS</div>
            <div style="font-weight:800;margin-top:4px;">${course.credits} Units</div>
          </div>
        </div>
        <h3 style="margin:0 0 10px;">Course Summary Schedule</h3>
        <table class="grade-table">
          <thead><tr><th>Date</th><th>Details</th><th>Due</th></tr></thead>
          <tbody>
            ${courseAssignments
              .map(
                (a) => `
              <tr>
                <td style="font-weight:700;white-space:nowrap;">${formatShortDate(a.due_date)}</td>
                <td><a href="#" data-action="open-assignment" data-id="${a.id}" style="font-weight:700;">${esc(a.title)}</a></td>
                <td style="color:var(--text-muted);">${esc(a.due_time)} · ${a.points_possible} pts</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </section>
    `;
  }

  return `
    ${hero}
    <div class="course-shell">
      <nav class="course-subnav" aria-label="Course Sections">
        ${navItems
          .map(
            (n) => `
          <button class="course-subnav-item ${tab === n.id ? "active" : ""}" data-action="course-tab" data-tab="${n.id}">
            ${n.icon}<span>${n.label}</span>
          </button>
        `
          )
          .join("")}
      </nav>
      <div style="min-width:0;">${bodyHtml}</div>
    </div>
  `;
}

function renderModuleCard(mod) {
  const items = mod.items || [];
  const doneCount = items.filter((i) => i.completed).length;
  return `
    <div class="module-card">
      <div class="module-head">
        <span>${esc(mod.title)}</span>
        <span class="badge ${doneCount === items.length && items.length > 0 ? "badge-success" : "badge-muted"}">${doneCount}/${items.length} done</span>
      </div>
      <div>
        ${items
          .map(
            (it) => `
          <div class="module-item-row">
            <button
              class="read-dot-btn ${it.completed ? "read" : "unread"}"
              data-action="toggle-module-item"
              data-id="${it.id}"
              data-completed="${it.completed ? "0" : "1"}"
              title="Toggle completion"
            >${it.completed ? ICONS.check : ""}</button>
            <span style="color:var(--accent);">${it.item_type === "code" ? ICONS.code : ICONS.file}</span>
            <div style="flex:1;min-width:0;">
              <a href="#" data-action="preview-module-item" data-id="${it.id}" style="font-weight:700;font-size:13.5px;">${esc(it.title)}</a>
              <div style="font-size:12px;color:var(--text-muted);">${esc(it.meta)}</div>
            </div>
            <button class="btn btn-sm btn-ghost" data-action="preview-module-item" data-id="${it.id}">View</button>
          </div>
        `
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderGradebook(course, assignments, ui) {
  const whatIf = ui.whatIfScores || {};
  let earned = 0;
  let possible = 0;
  let hasSimulation = false;

  for (const a of assignments) {
    const sim = whatIf[a.id];
    const hasSim = sim !== undefined && sim !== "";
    if (hasSim) hasSimulation = true;
    const effective = hasSim ? parseFloat(sim) : a.score;
    if (effective !== null && effective !== undefined && !Number.isNaN(effective)) {
      earned += Number(effective);
      possible += Number(a.points_possible);
    }
  }

  const pct = possible > 0 ? Math.round((earned / possible) * 1000) / 10 : null;
  const letter = computeLetter(pct);

  return `
    <section class="card">
      <div class="card-header" style="flex-wrap:wrap;">
        <div>
          <h2 class="card-title">Grades &amp; Interactive "What-If" Simulator</h2>
          <p style="margin:4px 0 0;font-size:13px;color:var(--text-muted);">Type any hypothetical score into a row to test how upcoming exams or homework affect your final grade.</p>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="text-align:right;padding:8px 14px;border-radius:12px;background:${hasSimulation ? "var(--warning-soft)" : "var(--success-soft)"};border:1px solid ${hasSimulation ? "var(--warning-border)" : "var(--success-border)"};">
            <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:${hasSimulation ? "var(--warning)" : "var(--success)"};">
              ${hasSimulation ? "Simulated What-If Total" : "Current Official Total"}
            </div>
            <div style="font-size:21px;font-weight:800;color:var(--text-primary);">
              ${pct !== null ? `${pct}% (${letter})` : "No grades yet"}
            </div>
          </div>
          ${
            hasSimulation
              ? `<button class="btn btn-sm" data-action="reset-whatif">Revert What-If</button>`
              : ""
          }
        </div>
      </div>

      <div style="overflow-x:auto;">
        <table class="grade-table">
          <thead>
            <tr>
              <th>Assignment</th>
              <th>Due Date</th>
              <th>Status</th>
              <th>Score (Try What-If)</th>
              <th>Out of</th>
            </tr>
          </thead>
          <tbody>
            ${assignments
              .map((a) => {
                const simVal = whatIf[a.id];
                const isSim = simVal !== undefined && simVal !== "";
                const displayVal = isSim ? simVal : a.score !== null ? a.score : "";
                return `
                  <tr>
                    <td>
                      <a href="#" data-action="open-assignment" data-id="${a.id}" style="font-weight:700;">${esc(a.title)}</a>
                      <div style="font-size:11.5px;color:var(--text-muted);">${esc(a.category)} · ${esc(a.module_name)}</div>
                    </td>
                    <td style="white-space:nowrap;color:var(--text-secondary);">${formatShortDate(a.due_date)}</td>
                    <td>
                      ${
                        a.status === "graded"
                          ? `<span class="badge badge-success">Graded</span>`
                          : a.status === "submitted"
                          ? `<span class="badge badge-accent">Submitted</span>`
                          : a.status === "missing"
                          ? `<span class="badge badge-danger">Missing</span>`
                          : `<span class="badge badge-muted">Upcoming</span>`
                      }
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="${a.points_possible * 1.2}"
                        class="whatif-input ${isSim ? "simulated" : ""}"
                        value="${esc(displayVal)}"
                        placeholder="—"
                        data-action="whatif-input"
                        data-id="${a.id}"
                      />
                    </td>
                    <td style="font-weight:700;color:var(--text-secondary);">/ ${a.points_possible}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}
