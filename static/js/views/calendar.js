/**
 * Lumina LMS — Calendar View (Month, Week, Agenda + Interactive Mini-Calendar + Per-Course Toggles + ICS Feed)
 */

import { esc, formatShortDate } from "../api.js";
import { ICONS } from "../icons.js";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function toIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function renderCalendarView(ctx) {
  const { state, ui } = ctx;
  const viewMode = ui.calView || "month"; // week | month | agenda
  const cursorIso = ui.calCursor || state.server_today || "2026-12-03";
  const cursor = new Date(`${cursorIso}T00:00:00`);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayIso = state.server_today || "2026-12-03";

  const visibleCourses = new Set(
    state.courses.filter((c) => c.calendar_visible).map((c) => c.id)
  );
  const showPersonal = ui.calShowPersonal !== false;
  const courseMap = Object.fromEntries(state.courses.map((c) => [c.id, c]));

  // Merge visible assignments & custom events into unified items map by date
  const itemsByDate = {};
  const allItems = [];
  const addItem = (iso, item) => {
    itemsByDate[iso] = itemsByDate[iso] || [];
    itemsByDate[iso].push(item);
    allItems.push({ ...item, date: iso });
  };

  for (const a of state.assignments) {
    if (!visibleCourses.has(a.course_id)) continue;
    const c = courseMap[a.course_id] || { color: "#4F46E5", code: a.course_id };
    addItem(a.due_date, {
      kind: "assignment",
      id: a.id,
      title: a.title,
      time: a.due_time,
      color: c.color,
      courseCode: c.code.split("·")[0].trim(),
      isQuiz: !!a.is_quiz,
      completed: a.status === "submitted" || a.status === "graded",
      points: a.points_possible,
    });
  }

  for (const ev of state.calendar_events) {
    if (ev.course_id && !visibleCourses.has(ev.course_id)) continue;
    if (!ev.course_id && !showPersonal) continue;
    addItem(ev.event_date, {
      kind: "event",
      id: ev.id,
      title: ev.title,
      time: ev.start_time,
      color: ev.color || "#4F46E5",
      courseCode: ev.course_id ? (courseMap[ev.course_id]?.code.split("·")[0].trim() || "Event") : "Personal",
      location: ev.location,
      notes: ev.notes,
      completed: false,
    });
  }

  const toolbar = `
    <div class="cal-toolbar">
      <div class="cal-nav-group">
        <button class="btn" data-action="cal-today">Today</button>
        <div style="display:inline-flex;gap:4px;">
          <button class="btn btn-icon" data-action="cal-prev" title="Previous">${ICONS.chevLeft}</button>
          <button class="btn btn-icon" data-action="cal-next" title="Next">${ICONS.chevRight}</button>
        </div>
        <h1 class="cal-month-title">${MONTH_NAMES[month]} ${year}</h1>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <div class="seg-control" role="tablist">
          <button class="seg-btn ${viewMode === "week" ? "active" : ""}" data-action="cal-view" data-mode="week">Week</button>
          <button class="seg-btn ${viewMode === "month" ? "active" : ""}" data-action="cal-view" data-mode="month">Month</button>
          <button class="seg-btn ${viewMode === "agenda" ? "active" : ""}" data-action="cal-view" data-mode="agenda">Agenda</button>
        </div>
        <button class="btn btn-primary" data-action="open-new-event-modal" title="Create New Event">
          ${ICONS.plus} New Event
        </button>
      </div>
    </div>
  `;

  let mainCalHtml = "";
  if (viewMode === "month") {
    mainCalHtml = renderMonthGrid(year, month, todayIso, itemsByDate);
  } else if (viewMode === "week") {
    mainCalHtml = renderWeekGrid(cursor, todayIso, itemsByDate);
  } else {
    mainCalHtml = renderAgendaList(allItems, todayIso);
  }

  const sidebarHtml = `
    <aside style="display:flex;flex-direction:column;gap:16px;">
      <section class="card" style="padding:16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <button class="btn btn-ghost btn-icon" data-action="cal-prev">${ICONS.chevLeft}</button>
          <strong style="font-size:14px;">${MONTH_NAMES[month]} ${year}</strong>
          <button class="btn btn-ghost btn-icon" data-action="cal-next">${ICONS.chevRight}</button>
        </div>
        <div class="mini-cal-grid" style="margin-bottom:4px;">
          ${["S", "M", "T", "W", "T", "F", "S"]
            .map((d) => `<div style="font-size:11px;font-weight:800;color:var(--text-muted);">${d}</div>`)
            .join("")}
        </div>
        <div class="mini-cal-grid">
          ${renderMiniCalendarDays(year, month, todayIso, itemsByDate)}
        </div>
      </section>

      <section class="card" style="padding:16px;">
        <div style="font-size:12px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);margin-bottom:10px;">CALENDARS</div>
        <div class="cal-legend-item" data-action="cal-toggle-personal">
          <span class="cal-swatch" style="background:${showPersonal ? "var(--accent)" : "transparent"};border:2px solid var(--accent);">
            ${showPersonal ? ICONS.check : ""}
          </span>
          <span style="font-size:13px;font-weight:700;flex:1;">${esc(state.profile.name)}</span>
        </div>
        ${state.courses
          .map(
            (c) => `
          <div class="cal-legend-item" data-action="cal-toggle-course" data-course-id="${esc(c.id)}">
            <span class="cal-swatch" style="background:${c.calendar_visible ? c.color : "transparent"};border:2px solid ${c.color};">
              ${c.calendar_visible ? ICONS.check : ""}
            </span>
            <span style="font-size:12.5px;font-weight:600;flex:1;line-height:1.3;">${esc(c.nickname || c.title)}</span>
          </div>
        `
          )
          .join("")}
      </section>

      <section class="card" style="padding:14px 16px;">
        <button class="btn btn-soft" style="width:100%;" data-action="open-cal-feed-modal">
          ${ICONS.calendar} Calendar Feed (.ics)
        </button>
      </section>
    </aside>
  `;

  return `
    ${toolbar}
    <div class="calendar-layout">
      <div style="min-width:0;">${mainCalHtml}</div>
      ${sidebarHtml}
    </div>
  `;
}

function renderMonthGrid(year, month, todayIso, itemsByDate) {
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const gridStart = new Date(year, month, 1 - startOffset);

  const cells = [];
  for (let i = 0; i < 35; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const iso = toIso(d);
    const isOther = d.getMonth() !== month;
    const isToday = iso === todayIso;
    const dayItems = itemsByDate[iso] || [];

    cells.push(`
      <div class="cal-cell ${isOther ? "other-month" : ""} ${isToday ? "is-today" : ""}">
        <div class="cal-day-num">
          <span class="cal-day-badge">${d.getDate()}</span>
        </div>
        ${dayItems
          .slice(0, 5)
          .map((item) => renderCalPill(item))
          .join("")}
        ${
          dayItems.length > 5
            ? `<button class="btn btn-ghost btn-sm" style="height:22px;font-size:11px;justify-content:flex-start;padding:0 6px;color:var(--accent);" data-action="cal-jump-agenda">+${dayItems.length - 5} more</button>`
            : ""
        }
      </div>
    `);
  }

  return `
    <div class="cal-grid-wrap">
      <div class="cal-weekdays">
        ${WEEKDAYS.map((w) => `<div class="cal-weekday">${w}</div>`).join("")}
      </div>
      <div class="cal-days">${cells.join("")}</div>
    </div>
  `;
}

function renderWeekGrid(cursor, todayIso, itemsByDate) {
  const start = new Date(cursor);
  start.setDate(cursor.getDate() - cursor.getDay());
  const cols = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = toIso(d);
    const isToday = iso === todayIso;
    const items = itemsByDate[iso] || [];
    cols.push(`
      <div class="cal-cell ${isToday ? "is-today" : ""}" style="min-height:420px;">
        <div style="text-align:center;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);margin-bottom:8px;">
          <div style="font-size:11px;font-weight:800;color:var(--text-muted);">${WEEKDAYS[i]}</div>
          <div class="cal-day-badge" style="margin:4px auto 0;width:30px;height:30px;font-size:14px;">${d.getDate()}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${
            items.length
              ? items.map((item) => renderCalPill(item, true)).join("")
              : `<div style="font-size:11.5px;color:var(--text-muted);text-align:center;padding-top:20px;">No items</div>`
          }
        </div>
      </div>
    `);
  }

  return `
    <div class="cal-grid-wrap">
      <div class="cal-days">${cols.join("")}</div>
    </div>
  `;
}

function renderAgendaList(allItems, todayIso) {
  const sorted = [...allItems].sort((a, b) => a.date.localeCompare(b.date));
  const grouped = {};
  for (const item of sorted) {
    grouped[item.date] = grouped[item.date] || [];
    grouped[item.date].push(item);
  }
  const dates = Object.keys(grouped);
  if (!dates.length) {
    return `<div class="card" style="text-align:center;padding:40px;color:var(--text-muted);">No visible events or assignments. Enable a calendar on the right sidebar.</div>`;
  }

  return `
    <div class="card" style="display:flex;flex-direction:column;gap:18px;">
      ${dates
        .map((iso) => {
          const d = new Date(`${iso}T00:00:00`);
          const label = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
          const isToday = iso === todayIso;
          return `
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid var(--border-subtle);">
                <strong style="font-size:14px;">${esc(label)}</strong>
                ${isToday ? `<span class="badge badge-accent">Today</span>` : ""}
              </div>
              <div style="display:flex;flex-direction:column;gap:7px;">
                ${grouped[iso]
                  .map(
                    (it) => `
                  <div
                    class="work-item"
                    style="padding:10px 14px;cursor:pointer;"
                    data-action="${it.kind === "assignment" ? "open-assignment" : "open-event-detail"}"
                    data-id="${it.id}"
                  >
                    <span style="width:10px;height:10px;border-radius:3px;background:${it.color};flex-shrink:0;"></span>
                    <div style="flex:1;min-width:0;">
                      <div style="font-weight:700;${it.completed ? "text-decoration:line-through;opacity:0.7;" : ""}">${esc(it.title)}</div>
                      <div style="font-size:12px;color:var(--text-muted);">${esc(it.courseCode)} · ${esc(it.time)}${it.location ? ` · ${esc(it.location)}` : ""}</div>
                    </div>
                    <span class="badge ${it.completed ? "badge-success" : "badge-muted"}">${it.kind === "assignment" ? `${it.points} pts` : "Event"}</span>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderCalPill(item, detailed = false) {
  return `
    <div
      class="cal-pill ${item.completed ? "completed" : ""}"
      style="background:${item.color}16;color:${item.color};border-color:${item.color}38;"
      data-action="${item.kind === "assignment" ? "open-assignment" : "open-event-detail"}"
      data-id="${item.id}"
      title="${esc(item.title)} (${esc(item.time)})"
    >
      <span style="width:6px;height:6px;border-radius:50%;background:${item.color};flex-shrink:0;"></span>
      <span style="overflow:hidden;text-overflow:ellipsis;">${detailed ? `${esc(item.time)} · ` : ""}${esc(item.title)}</span>
    </div>
  `;
}

function renderMiniCalendarDays(year, month, todayIso, itemsByDate) {
  const firstDay = new Date(year, month, 1);
  const start = new Date(year, month, 1 - firstDay.getDay());
  const out = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = toIso(d);
    const isOther = d.getMonth() !== month;
    const isToday = iso === todayIso;
    const hasItems = (itemsByDate[iso] || []).length > 0;
    out.push(`
      <button
        class="mini-day ${isOther ? "other" : ""} ${isToday ? "today" : ""} ${hasItems ? "has-items" : ""}"
        data-action="cal-select-day"
        data-date="${iso}"
      >${d.getDate()}</button>
    `);
  }
  return out.join("");
}
