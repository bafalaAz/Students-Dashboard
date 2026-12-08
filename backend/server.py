"""Lumina LMS Multi-User HTTP Server & Role-Scoped SQLite REST API."""
from __future__ import annotations

import base64
import json
import mimetypes
import os
import re
import sqlite3
import sys
import urllib.parse
from datetime import datetime
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from db import (
    BASE_DIR,
    UPLOADS_DIR,
    create_default_user_studio,
    create_session,
    get_connection,
    get_user_by_session,
    hash_password,
    init_db,
    rows_to_dicts,
    verify_password,
)

STATIC_DIR = BASE_DIR / "static"
SESSION_COOKIE = "lumina_session"


def letter_grade(pct: float | None) -> str:
    if pct is None:
        return "—"
    if pct >= 93:
        return "A"
    if pct >= 90:
        return "A-"
    if pct >= 87:
        return "B+"
    if pct >= 83:
        return "B"
    if pct >= 80:
        return "B-"
    if pct >= 77:
        return "C+"
    if pct >= 73:
        return "C"
    if pct >= 70:
        return "C-"
    if pct >= 60:
        return "D"
    return "F"


def safe_profile(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "role": user["role"],
        "name": user["name"],
        "campus": user["campus"],
        "major": user["major"],
        "student_id": user["student_id"],
        "bio": user["bio"],
        "avatar_initials": user["avatar_initials"],
        "avatar_color": user["avatar_color"],
    }


def get_public_auth_info(conn: sqlite3.Connection) -> dict[str, Any]:
    courses = rows_to_dicts(
        conn.execute("SELECT id, code, title, term, color, is_graded FROM courses ORDER BY rowid ASC").fetchall()
    )
    return {
        "authenticated": False,
        "campus": "Sierra Valley College",
        "demo_accounts": [
            {
                "username": "amorgan",
                "email": "amorgan@luminacampus.edu",
                "password_hint": "lumina2026",
                "name": "Alex Morgan",
                "role": "student",
                "summary": "CS & Networking · 7 courses · Savanna Heritage theme",
                "avatar_initials": "AM",
                "avatar_color": "#C84228",
            },
            {
                "username": "shaddad",
                "email": "shaddad@luminacampus.edu",
                "password_hint": "lumina2026",
                "name": "Samira Haddad",
                "role": "student",
                "summary": "Bioinformatics & Math · 6 courses · Kente Teal theme",
                "avatar_initials": "SH",
                "avatar_color": "#0D8A8A",
            },
            {
                "username": "alindqvist",
                "email": "alindqvist@luminacampus.edu",
                "password_hint": "faculty2026",
                "name": "Prof. Arthur Lindqvist",
                "role": "instructor",
                "summary": "CS Faculty · Teaches CS 21 & DS 30 · Live SpeedGrader",
                "avatar_initials": "AL",
                "avatar_color": "#EA7E1B",
            },
        ],
        "available_courses": courses,
    }


def compute_bootstrap(conn: sqlite3.Connection, user: dict[str, Any]) -> dict[str, Any]:
    uid = user["id"]
    is_instructor = user["role"] == "instructor"

    pref_row = conn.execute("SELECT * FROM preferences WHERE user_id = ?", (uid,)).fetchone()
    if not pref_row:
        conn.execute("INSERT INTO preferences (user_id) VALUES (?)", (uid,))
        conn.commit()
        pref_row = conn.execute("SELECT * FROM preferences WHERE user_id = ?", (uid,)).fetchone()
    prefs = dict(pref_row)
    try:
        prefs["visible_widgets"] = json.loads(prefs["visible_widgets"])
    except Exception:
        prefs["visible_widgets"] = ["snapshot", "coursework", "announcements", "grades", "people"]

    # Enrolled courses ONLY for this user
    courses = rows_to_dicts(
        conn.execute(
            """
            SELECT c.id, c.code, c.title, c.term, c.instructor, c.instructor_user_id,
                   COALESCE(e.color_override, c.color) AS color,
                   c.banner_style, c.updated_label, c.credits, c.is_graded,
                   c.syllabus, c.meeting_info,
                   e.role_in_course, e.favorited, e.calendar_visible, e.grade_visible, e.nickname
            FROM enrollments e
            JOIN courses c ON c.id = e.course_id
            WHERE e.user_id = ?
            ORDER BY c.rowid ASC
            """,
            (uid,),
        ).fetchall()
    )
    enrolled_ids = [c["id"] for c in courses]
    ph = ",".join("?" for _ in enrolled_ids) if enrolled_ids else "''"

    # Assignments for enrolled courses + this user's own submission state
    assignments: list[dict[str, Any]] = []
    if enrolled_ids:
        assignments = rows_to_dicts(
            conn.execute(
                f"""
                SELECT a.id, a.course_id, a.owner_user_id, a.title, a.category, a.due_date,
                       a.due_time, a.points_possible, a.description, a.module_name, a.is_quiz,
                       COALESCE(s.status, 'not_submitted') AS status,
                       s.score,
                       COALESCE(s.submission_text, '') AS submission_text,
                       COALESCE(s.submission_file, '') AS submission_file,
                       s.submitted_at,
                       COALESCE(s.feedback, '') AS feedback,
                       s.graded_at
                FROM assignments a
                LEFT JOIN submissions s ON s.assignment_id = a.id AND s.user_id = ?
                WHERE a.course_id IN ({ph}) AND (a.owner_user_id IS NULL OR a.owner_user_id = ?)
                ORDER BY a.due_date ASC, a.id ASC
                """,
                [uid, *enrolled_ids, uid],
            ).fetchall()
        )

    # Compute course grade stats per enrolled course
    for course in courses:
        cid = course["id"]
        c_assigns = [a for a in assignments if a["course_id"] == cid]
        if is_instructor and course["role_in_course"] == "instructor":
            enrolled_students = conn.execute(
                "SELECT COUNT(*) FROM enrollments WHERE course_id = ? AND role_in_course = 'student'",
                (cid,),
            ).fetchone()[0]
            pending_grading = conn.execute(
                """
                SELECT COUNT(*) FROM submissions s
                JOIN assignments a ON a.id = s.assignment_id
                WHERE a.course_id = ? AND s.status = 'submitted'
                """,
                (cid,),
            ).fetchone()[0]
            course["current_pct"] = None
            course["letter_grade"] = f"{enrolled_students} students"
            course["enrolled_students"] = enrolled_students
            course["pending_grading"] = pending_grading
        else:
            graded = [a for a in c_assigns if a["score"] is not None and a["points_possible"] > 0]
            if course["is_graded"] and graded:
                earned = sum(float(a["score"]) for a in graded)
                possible = sum(float(a["points_possible"]) for a in graded)
                pct = round((earned / possible) * 100, 1) if possible > 0 else None
            else:
                pct = None
            course["current_pct"] = pct
            course["letter_grade"] = letter_grade(pct)
        course["due_count"] = sum(1 for a in c_assigns if a["status"] == "not_submitted")
        course["missing_count"] = sum(1 for a in c_assigns if a["status"] == "missing")
        course["submitted_count"] = sum(1 for a in c_assigns if a["status"] in ("submitted", "graded"))

    # Modules & items + per-user completion state
    modules: list[dict[str, Any]] = []
    if enrolled_ids:
        modules = rows_to_dicts(
            conn.execute(
                f"SELECT * FROM modules WHERE course_id IN ({ph}) ORDER BY course_id, position ASC",
                enrolled_ids,
            ).fetchall()
        )
        m_items = rows_to_dicts(
            conn.execute(
                f"""
                SELECT mi.*, COALESCE(mc.completed, 0) AS completed
                FROM module_items mi
                LEFT JOIN module_item_completions mc ON mc.module_item_id = mi.id AND mc.user_id = ?
                WHERE mi.course_id IN ({ph})
                ORDER BY mi.module_id, mi.id ASC
                """,
                [uid, *enrolled_ids],
            ).fetchall()
        )
        by_mod: dict[int, list[dict[str, Any]]] = {}
        for it in m_items:
            by_mod.setdefault(it["module_id"], []).append(it)
        for m in modules:
            m["items"] = by_mod.get(m["id"], [])

    # Announcements for enrolled courses + per-user read status
    announcements: list[dict[str, Any]] = []
    if enrolled_ids:
        announcements = rows_to_dicts(
            conn.execute(
                f"""
                SELECT a.*, COALESCE(ar.is_read, 0) AS is_read
                FROM announcements a
                LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
                WHERE a.course_id IN ({ph})
                ORDER BY a.pinned DESC, a.id DESC
                """,
                [uid, *enrolled_ids],
            ).fetchall()
        )

    # People in enrolled courses
    people: list[dict[str, Any]] = []
    if enrolled_ids:
        people = rows_to_dicts(
            conn.execute(
                f"SELECT * FROM people WHERE course_id IN ({ph}) ORDER BY id ASC",
                enrolled_ids,
            ).fetchall()
        )

    # Calendar events (course-wide for enrolled courses + personal events for this user)
    calendar_events: list[dict[str, Any]] = []
    if enrolled_ids:
        calendar_events = rows_to_dicts(
            conn.execute(
                f"""
                SELECT * FROM calendar_events
                WHERE user_id = ? OR (user_id IS NULL AND course_id IN ({ph}))
                ORDER BY event_date ASC, id ASC
                """,
                [uid, *enrolled_ids],
            ).fetchall()
        )
    else:
        calendar_events = rows_to_dicts(
            conn.execute("SELECT * FROM calendar_events WHERE user_id = ? ORDER BY event_date ASC", (uid,)).fetchall()
        )

    # Conversations visible to this user
    conversations = rows_to_dicts(
        conn.execute(
            """
            SELECT c.id, c.course_id, c.subject, c.participants, c.updated_date, c.updated_sort,
                   cus.folder, cus.is_unread, cus.is_starred
            FROM conversation_user_state cus
            JOIN conversations c ON c.id = cus.conversation_id
            WHERE cus.user_id = ?
            ORDER BY c.updated_sort DESC, c.id DESC
            """,
            (uid,),
        ).fetchall()
    )
    if conversations:
        cids = [c["id"] for c in conversations]
        cph = ",".join("?" for _ in cids)
        cmsgs = rows_to_dicts(
            conn.execute(
                f"SELECT * FROM conversation_messages WHERE conversation_id IN ({cph}) ORDER BY conversation_id, id ASC",
                cids,
            ).fetchall()
        )
        by_conv: dict[int, list[dict[str, Any]]] = {}
        for cm in cmsgs:
            by_conv.setdefault(cm["conversation_id"], []).append(cm)
        for c in conversations:
            c["messages"] = by_conv.get(c["id"], [])

    # Studio collections (this user's + global Shared Library)
    studio_collections = rows_to_dicts(
        conn.execute(
            """
            SELECT * FROM studio_collections
            WHERE owner_user_id = ? OR section = 'shared'
            ORDER BY CASE section WHEN 'my_library' THEN 1 WHEN 'my_library_sub' THEN 2 WHEN 'shared' THEN 3 ELSE 4 END, id ASC
            """,
            (uid,),
        ).fetchall()
    )
    sc_ids = [sc["id"] for sc in studio_collections]
    studio_media: list[dict[str, Any]] = []
    if sc_ids:
        sph = ",".join("?" for _ in sc_ids)
        studio_media = rows_to_dicts(
            conn.execute(
                f"SELECT * FROM studio_media WHERE collection_id IN ({sph}) ORDER BY id DESC",
                sc_ids,
            ).fetchall()
        )
        for m in studio_media:
            try:
                m["notes"] = json.loads(m.get("notes_json") or "[]")
            except Exception:
                m["notes"] = []

    # Recent History (this user only)
    history = rows_to_dicts(
        conn.execute(
            "SELECT * FROM history_entries WHERE user_id = ? ORDER BY id DESC LIMIT 30",
            (uid,),
        ).fetchall()
    )

    # Pulse Chat Channels (for enrolled courses only!)
    chat_channels: list[dict[str, Any]] = []
    if enrolled_ids:
        chat_channels = rows_to_dicts(
            conn.execute(
                f"""
                SELECT ch.*, COALESCE(cus.unread_count, 0) AS unread_count, COALESCE(cus.muted, 0) AS muted
                FROM chat_channels ch
                LEFT JOIN chat_user_state cus ON cus.channel_id = ch.id AND cus.user_id = ?
                WHERE ch.course_id IN ({ph})
                ORDER BY ch.rowid ASC
                """,
                [uid, *enrolled_ids],
            ).fetchall()
        )
        ch_ids = [ch["id"] for ch in chat_channels]
        if ch_ids:
            chph = ",".join("?" for _ in ch_ids)
            ch_msgs = rows_to_dicts(
                conn.execute(
                    f"SELECT * FROM chat_messages WHERE channel_id IN ({chph}) ORDER BY id ASC",
                    ch_ids,
                ).fetchall()
            )
            by_ch: dict[str, list[dict[str, Any]]] = {}
            for cm in ch_msgs:
                cm["is_me"] = 1 if cm["sender_user_id"] == uid else 0
                by_ch.setdefault(cm["channel_id"], []).append(cm)
            for ch in chat_channels:
                ch["messages"] = by_ch.get(ch["id"], [])

    # Release Notes with per-user seen flag
    release_notes = rows_to_dicts(
        conn.execute(
            """
            SELECT rn.id, rn.title, rn.date_label, rn.summary, rn.details,
                   CASE WHEN rnr.note_id IS NOT NULL THEN 0 ELSE rn.is_new_default END AS is_new
            FROM release_notes rn
            LEFT JOIN release_note_reads rnr ON rnr.note_id = rn.id AND rnr.user_id = ?
            ORDER BY rn.id ASC
            """,
            (uid,),
        ).fetchall()
    )

    # Instructor SpeedGrader Queue (ONLY for instructors teaching courses!)
    instructor_submissions: list[dict[str, Any]] = []
    if is_instructor:
        taught_ids = [c["id"] for c in courses if c["role_in_course"] == "instructor"]
        if taught_ids:
            tph = ",".join("?" for _ in taught_ids)
            instructor_submissions = rows_to_dicts(
                conn.execute(
                    f"""
                    SELECT a.id AS assignment_id, a.course_id, a.title AS assignment_title,
                           a.due_date, a.points_possible, a.category,
                           u.id AS student_user_id, u.name AS student_name, u.email AS student_email,
                           u.avatar_initials AS student_initials, u.avatar_color AS student_color,
                           COALESCE(s.status, 'not_submitted') AS status,
                           s.score,
                           COALESCE(s.submission_text, '') AS submission_text,
                           COALESCE(s.submission_file, '') AS submission_file,
                           s.submitted_at,
                           COALESCE(s.feedback, '') AS feedback,
                           s.graded_at
                    FROM assignments a
                    JOIN enrollments e ON e.course_id = a.course_id AND e.role_in_course = 'student'
                    JOIN users u ON u.id = e.user_id
                    LEFT JOIN submissions s ON s.assignment_id = a.id AND s.user_id = u.id
                    WHERE a.course_id IN ({tph}) AND a.owner_user_id IS NULL
                    ORDER BY
                      CASE COALESCE(s.status, 'not_submitted')
                        WHEN 'submitted' THEN 1
                        WHEN 'missing' THEN 2
                        WHEN 'not_submitted' THEN 3
                        ELSE 4
                      END,
                      a.due_date ASC, u.name ASC
                    """,
                    taught_ids,
                ).fetchall()
            )

    return {
        "profile": safe_profile(user),
        "preferences": prefs,
        "courses": courses,
        "modules": modules,
        "assignments": assignments,
        "announcements": announcements,
        "people": people,
        "calendar_events": calendar_events,
        "conversations": conversations,
        "studio_collections": studio_collections,
        "studio_media": studio_media,
        "history": history,
        "chat_channels": chat_channels,
        "release_notes": release_notes,
        "instructor_submissions": instructor_submissions,
        "server_today": "2026-12-03",
    }


def generate_ics(conn: sqlite3.Connection, user: dict[str, Any]) -> str:
    boot = compute_bootstrap(conn, user)
    courses = {c["id"]: c["code"] for c in boot["courses"]}
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Lumina LMS//Student Calendar//EN",
        f"X-WR-CALNAME:Lumina Calendar - {user['name']}",
    ]
    for a in boot["assignments"]:
        dt = a["due_date"].replace("-", "")
        ccode = courses.get(a["course_id"], "")
        summary = f"[{ccode}] {a['title']}".replace(",", "\\,")
        lines.extend([
            "BEGIN:VEVENT",
            f"UID:lumina-assignment-{a['id']}-u{user['id']}@luminacampus.edu",
            f"DTSTART;VALUE=DATE:{dt}",
            f"SUMMARY:{summary}",
            f"DESCRIPTION:Due {a['due_time']} · {a['points_possible']} pts",
            "END:VEVENT",
        ])
    for ev in boot["calendar_events"]:
        dt = ev["event_date"].replace("-", "")
        summary = ev["title"].replace(",", "\\,")
        lines.extend([
            "BEGIN:VEVENT",
            f"UID:lumina-event-{ev['id']}@luminacampus.edu",
            f"DTSTART;VALUE=DATE:{dt}",
            f"SUMMARY:{summary}",
            f"LOCATION:{ev['location']}",
            f"DESCRIPTION:{ev['notes']}",
            "END:VEVENT",
        ])
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def sanitize_filename(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", name.strip())
    return cleaned[:96] or "upload.bin"


class LuminaHandler(BaseHTTPRequestHandler):
    server_version = "LuminaLMS/2.5"

    def log_message(self, fmt: str, *args: Any) -> None:
        sys.stderr.write(f"[Lumina] {self.command} {self.path} -> {args[1] if len(args) > 1 else ''}\n")

    def _get_session_token(self) -> str | None:
        raw = self.headers.get("Cookie", "")
        if not raw:
            return None
        for part in raw.split(";"):
            k, sep, v = part.strip().partition("=")
            if sep and k.strip() == SESSION_COOKIE:
                return v.strip().strip('"')
        return None

    def _send_json(self, data: Any, status: int = HTTPStatus.OK, set_cookie: str | None = None) -> None:
        payload = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        if set_cookie is not None:
            self.send_header("Set-Cookie", set_cookie)
        self.end_headers()
        self.wfile.write(payload)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        if length > 25 * 1024 * 1024:
            raise ValueError("Payload too large (max 25 MB)")
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def _serve_file(self, file_path: Path) -> None:
        if not file_path.exists() or not file_path.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return
        mime, _ = mimetypes.guess_type(str(file_path))
        if file_path.suffix == ".js":
            mime = "application/javascript; charset=utf-8"
        elif file_path.suffix == ".css":
            mime = "text/css; charset=utf-8"
        elif file_path.suffix == ".html":
            mime = "text/html; charset=utf-8"
        elif file_path.suffix == ".svg":
            mime = "image/svg+xml"
        data = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def _require_user(self, conn: sqlite3.Connection) -> dict[str, Any] | None:
        user = get_user_by_session(conn, self._get_session_token())
        if not user:
            self._send_json({"error": "Authentication required", "authenticated": False}, HTTPStatus.UNAUTHORIZED)
            return None
        return user

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/health":
            self._send_json({"status": "ok", "app": "Lumina LMS", "version": "2.5"})
            return

        if path == "/api/auth/session":
            conn = get_connection()
            try:
                user = get_user_by_session(conn, self._get_session_token())
                if not user:
                    self._send_json(get_public_auth_info(conn))
                else:
                    self._send_json({"authenticated": True, "state": compute_bootstrap(conn, user)})
            finally:
                conn.close()
            return

        if path == "/api/bootstrap":
            conn = get_connection()
            try:
                user = self._require_user(conn)
                if not user:
                    return
                self._send_json(compute_bootstrap(conn, user))
            finally:
                conn.close()
            return

        if path == "/api/calendar/feed.ics":
            conn = get_connection()
            try:
                user = self._require_user(conn)
                if not user:
                    return
                ics = generate_ics(conn, user).encode("utf-8")
            finally:
                conn.close()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/calendar; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="lumina-calendar.ics"')
            self.send_header("Content-Length", str(len(ics)))
            self.end_headers()
            self.wfile.write(ics)
            return

        if path.startswith("/uploads/"):
            fname = os.path.basename(urllib.parse.unquote(path[len("/uploads/"):]))
            target = (UPLOADS_DIR / fname).resolve()
            if UPLOADS_DIR.resolve() not in target.parents:
                self.send_error(HTTPStatus.FORBIDDEN)
                return
            self._serve_file(target)
            return

        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        candidate = (STATIC_DIR / rel).resolve()
        if STATIC_DIR.resolve() not in candidate.parents and candidate != STATIC_DIR.resolve():
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        if candidate.exists() and candidate.is_file():
            self._serve_file(candidate)
        else:
            self._serve_file(STATIC_DIR / "index.html")

    def do_PATCH(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        try:
            body = self._read_json()
        except Exception as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_connection()
        try:
            user = self._require_user(conn)
            if not user:
                return
            uid = user["id"]

            if path == "/api/profile":
                allowed = ["name", "email", "campus", "major", "bio", "avatar_color"]
                updates = {k: body[k] for k in allowed if k in body}
                if "name" in updates:
                    parts = [p for p in str(updates["name"]).strip().split() if p]
                    updates["avatar_initials"] = "".join(p[0] for p in parts[:2]).upper() if parts else "ST"
                if updates:
                    set_sql = ", ".join(f"{k} = ?" for k in updates)
                    conn.execute(f"UPDATE users SET {set_sql} WHERE id = ?", [*updates.values(), uid])
                    conn.commit()
                    user = dict(conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone())
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            if path == "/api/preferences":
                allowed = [
                    "dashboard_view", "theme_mode", "accent_theme", "high_contrast",
                    "dyslexia_font", "show_summary_counts", "show_all_grades",
                    "sidebar_collapsed", "banner_dismissed", "show_release_badges",
                    "visible_widgets",
                ]
                updates = {}
                for k in allowed:
                    if k in body:
                        val = body[k]
                        if k == "visible_widgets" and isinstance(val, list):
                            val = json.dumps(val)
                        elif isinstance(val, bool):
                            val = 1 if val else 0
                        updates[k] = val
                if updates:
                    set_sql = ", ".join(f"{k} = ?" for k in updates)
                    conn.execute(f"UPDATE preferences SET {set_sql} WHERE user_id = ?", [*updates.values(), uid])
                    conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/courses/([a-zA-Z0-9_-]+)", path)
            if m:
                cid = m.group(1)
                col_map = {
                    "favorited": "favorited",
                    "calendar_visible": "calendar_visible",
                    "grade_visible": "grade_visible",
                    "color": "color_override",
                    "nickname": "nickname",
                }
                updates = {}
                for k, col in col_map.items():
                    if k in body:
                        val = body[k]
                        if isinstance(val, bool):
                            val = 1 if val else 0
                        updates[col] = val
                if updates:
                    set_sql = ", ".join(f"{col} = ?" for col in updates)
                    conn.execute(
                        f"UPDATE enrollments SET {set_sql} WHERE user_id = ? AND course_id = ?",
                        [*updates.values(), uid, cid],
                    )
                    conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/assignments/(\d+)", path)
            if m:
                aid = int(m.group(1))
                # Verify student is enrolled in the assignment's course
                arow = conn.execute(
                    """
                    SELECT a.id FROM assignments a
                    JOIN enrollments e ON e.course_id = a.course_id AND e.user_id = ?
                    WHERE a.id = ?
                    """,
                    (uid, aid),
                ).fetchone()
                if not arow:
                    self._send_json({"error": "Assignment not accessible"}, HTTPStatus.FORBIDDEN)
                    return

                status = body.get("status", "submitted")
                sub_text = body.get("submission_text", "")
                sub_file = body.get("submission_file")
                now_str = datetime.now().strftime("%b %d, %Y · %I:%M %p")

                existing = conn.execute(
                    "SELECT * FROM submissions WHERE assignment_id = ? AND user_id = ?", (aid, uid)
                ).fetchone()
                if existing:
                    final_file = sub_file if sub_file is not None else existing["submission_file"]
                    conn.execute(
                        """
                        UPDATE submissions
                        SET status = ?, submission_text = ?, submission_file = ?, submitted_at = ?
                        WHERE assignment_id = ? AND user_id = ?
                        """,
                        (status, sub_text, final_file, now_str, aid, uid),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO submissions (assignment_id, user_id, status, submission_text, submission_file, submitted_at)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (aid, uid, status, sub_text, sub_file or "", now_str),
                    )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/module-items/(\d+)", path)
            if m:
                mid = int(m.group(1))
                completed = 1 if body.get("completed") else 0
                conn.execute(
                    """
                    INSERT INTO module_item_completions (user_id, module_item_id, completed)
                    VALUES (?, ?, ?)
                    ON CONFLICT(user_id, module_item_id) DO UPDATE SET completed = excluded.completed
                    """,
                    (uid, mid, completed),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/announcements/(\d+)", path)
            if m:
                ann_id = int(m.group(1))
                is_read = 1 if body.get("is_read") else 0
                conn.execute(
                    """
                    INSERT INTO announcement_reads (user_id, announcement_id, is_read)
                    VALUES (?, ?, ?)
                    ON CONFLICT(user_id, announcement_id) DO UPDATE SET is_read = excluded.is_read
                    """,
                    (uid, ann_id, is_read),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/conversations/(\d+)", path)
            if m:
                conv_id = int(m.group(1))
                allowed = ["is_unread", "is_starred", "folder"]
                updates = {}
                for k in allowed:
                    if k in body:
                        val = body[k]
                        if isinstance(val, bool):
                            val = 1 if val else 0
                        updates[k] = val
                if updates:
                    set_sql = ", ".join(f"{k} = ?" for k in updates)
                    conn.execute(
                        f"UPDATE conversation_user_state SET {set_sql} WHERE conversation_id = ? AND user_id = ?",
                        [*updates.values(), conv_id, uid],
                    )
                    conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/studio/media/(\d+)", path)
            if m:
                media_id = int(m.group(1))
                if "notes" in body and isinstance(body["notes"], list):
                    conn.execute("UPDATE studio_media SET notes_json = ? WHERE id = ?", (json.dumps(body["notes"]), media_id))
                if body.get("increment_view"):
                    conn.execute("UPDATE studio_media SET views = views + 1 WHERE id = ?", (media_id,))
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/chat/([a-zA-Z0-9_-]+)", path)
            if m:
                ch_id = m.group(1)
                existing = conn.execute(
                    "SELECT * FROM chat_user_state WHERE channel_id = ? AND user_id = ?", (ch_id, uid)
                ).fetchone()
                unread = int(body["unread_count"]) if "unread_count" in body else (existing["unread_count"] if existing else 0)
                muted = (1 if body["muted"] else 0) if "muted" in body else (existing["muted"] if existing else 0)
                conn.execute(
                    """
                    INSERT INTO chat_user_state (channel_id, user_id, unread_count, muted)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT(channel_id, user_id) DO UPDATE SET unread_count = excluded.unread_count, muted = excluded.muted
                    """,
                    (ch_id, uid, unread, muted),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)
        finally:
            conn.close()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        try:
            body = self._read_json()
        except Exception as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        conn = get_connection()
        try:
            # --- Public Authentication Endpoints ---
            if path == "/api/auth/login":
                ident = str(body.get("identifier", "")).strip().lower()
                pw = str(body.get("password", ""))
                row = conn.execute(
                    "SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
                    (ident, ident),
                ).fetchone()
                if not row or not verify_password(pw, row["password_hash"]):
                    self._send_json({"error": "Invalid school username/email or password."}, HTTPStatus.UNAUTHORIZED)
                    return
                user = dict(row)
                token = create_session(conn, user["id"])
                cookie = f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800"
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, set_cookie=cookie)
                return

            if path == "/api/auth/register":
                name = str(body.get("name", "")).strip()
                username = re.sub(r"[^a-z0-9._-]", "", str(body.get("username", "")).strip().lower())
                email = str(body.get("email", "")).strip().lower()
                password = str(body.get("password", ""))
                major = str(body.get("major", "Computer Science")).strip() or "General Studies"
                course_ids = body.get("course_ids") or ["cs-21", "math-2", "scholars"]

                if not name or not username or not email or len(password) < 6:
                    self._send_json(
                        {"error": "Please provide your name, username, school email, and a password (min 6 characters)."},
                        HTTPStatus.BAD_REQUEST,
                    )
                    return

                dup = conn.execute(
                    "SELECT id FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?", (username, email)
                ).fetchone()
                if dup:
                    self._send_json({"error": "That username or email is already registered."}, HTTPStatus.CONFLICT)
                    return

                parts = [p for p in name.split() if p]
                initials = "".join(p[0] for p in parts[:2]).upper() if parts else "ST"
                sid = f"L-{datetime.now().strftime('%m%d%H%M')}"
                cur = conn.execute(
                    """
                    INSERT INTO users (username, email, password_hash, role, name, campus, major, student_id, bio, avatar_initials, avatar_color, created_at)
                    VALUES (?, ?, ?, 'student', ?, 'Sierra Valley College', ?, ?, '', ?, '#4F46E5', ?)
                    """,
                    (username, email, hash_password(password), name, major, sid, initials, datetime.now().isoformat(timespec="seconds")),
                )
                new_uid = cur.lastrowid
                conn.execute("INSERT INTO preferences (user_id) VALUES (?)", (new_uid,))
                create_default_user_studio(conn, new_uid)

                valid_courses = {r["id"] for r in conn.execute("SELECT id FROM courses").fetchall()}
                chosen = [c for c in course_ids if c in valid_courses] or ["cs-21", "math-2", "scholars"]
                for cid in chosen:
                    conn.execute(
                        "INSERT OR IGNORE INTO enrollments (user_id, course_id, role_in_course) VALUES (?, ?, 'student')",
                        (new_uid, cid),
                    )
                    conn.execute(
                        "INSERT INTO people (user_id, name, initials, avatar_color, email, course_id, role, office_hours) VALUES (?, ?, ?, '#4F46E5', ?, ?, 'Student', 'Enrolled Student')",
                        (new_uid, name, initials, email, cid),
                    )

                # Welcome message in Inbox
                now_label = datetime.now().strftime("%b %d, %Y")
                now_sort = datetime.now().isoformat(timespec="seconds")
                ccur = conn.execute(
                    "INSERT INTO conversations (course_id, subject, participants, updated_date, updated_sort) VALUES (NULL, ?, ?, ?, ?)",
                    ("Welcome to Lumina Student Hub!", f"Sierra Valley College, {name}", now_label, now_sort),
                )
                conv_id = ccur.lastrowid
                conn.execute(
                    "INSERT INTO conversation_user_state (conversation_id, user_id, folder, is_unread, is_starred) VALUES (?, ?, 'inbox', 1, 0)",
                    (conv_id, new_uid),
                )
                conn.execute(
                    "INSERT INTO conversation_messages (conversation_id, sender, sender_initials, sender_color, sent_at, body) VALUES (?, 'Student Onboarding', 'SV', '#4F46E5', ?, ?)",
                    (conv_id, "Just now", f"Welcome to Sierra Valley College, {name}! Your personal student dashboard, calendar, courses, and Pulse chat channels are ready."),
                )

                conn.commit()
                user = dict(conn.execute("SELECT * FROM users WHERE id = ?", (new_uid,)).fetchone())
                token = create_session(conn, new_uid)
                cookie = f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800"
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED, set_cookie=cookie)
                return

            if path == "/api/auth/logout":
                tok = self._get_session_token()
                if tok:
                    conn.execute("DELETE FROM sessions WHERE token = ?", (tok,))
                    conn.commit()
                clear_cookie = f"{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
                self._send_json({"ok": True, "auth": get_public_auth_info(conn)}, set_cookie=clear_cookie)
                return

            # --- Authenticated Routes ---
            user = self._require_user(conn)
            if not user:
                return
            uid = user["id"]

            if path == "/api/assignments":
                # Student personal task (scoped to owner_user_id = uid)
                cid = body.get("course_id")
                enrolled = conn.execute(
                    "SELECT role_in_course FROM enrollments WHERE user_id = ? AND course_id = ?", (uid, cid)
                ).fetchone()
                if not enrolled:
                    self._send_json({"error": "Not enrolled in selected course"}, HTTPStatus.FORBIDDEN)
                    return
                owner_id = None if enrolled["role_in_course"] == "instructor" else uid
                conn.execute(
                    """
                    INSERT INTO assignments (course_id, owner_user_id, title, category, due_date, due_time, points_possible, description, module_name)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        cid,
                        owner_id,
                        str(body.get("title", "New Study Task")).strip(),
                        body.get("category", "Homework"),
                        body.get("due_date", "2026-12-05"),
                        body.get("due_time", "11:59 PM"),
                        float(body.get("points_possible", 10)),
                        body.get("description", ""),
                        "Published by Instructor" if owner_id is None else "Personal & Upcoming",
                    ),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            if path == "/api/instructor/grade":
                if user["role"] != "instructor":
                    self._send_json({"error": "Instructor access required"}, HTTPStatus.FORBIDDEN)
                    return
                aid = int(body["assignment_id"])
                student_uid = int(body["student_user_id"])
                score = float(body["score"])
                feedback = str(body.get("feedback", "")).strip()
                # Verify instructor teaches this assignment's course
                teaches = conn.execute(
                    """
                    SELECT a.id FROM assignments a
                    JOIN enrollments e ON e.course_id = a.course_id AND e.user_id = ? AND e.role_in_course = 'instructor'
                    WHERE a.id = ?
                    """,
                    (uid, aid),
                ).fetchone()
                if not teaches:
                    self._send_json({"error": "Not authorized to grade this course"}, HTTPStatus.FORBIDDEN)
                    return
                graded_at = datetime.now().strftime("%b %d, %Y · %I:%M %p")
                existing = conn.execute(
                    "SELECT id FROM submissions WHERE assignment_id = ? AND user_id = ?", (aid, student_uid)
                ).fetchone()
                if existing:
                    conn.execute(
                        "UPDATE submissions SET status = 'graded', score = ?, feedback = ?, graded_at = ? WHERE assignment_id = ? AND user_id = ?",
                        (score, feedback, graded_at, aid, student_uid),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO submissions (assignment_id, user_id, status, score, feedback, graded_at)
                        VALUES (?, ?, 'graded', ?, ?, ?)
                        """,
                        (aid, student_uid, score, feedback, graded_at),
                    )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            if path == "/api/instructor/announcements":
                if user["role"] != "instructor":
                    self._send_json({"error": "Instructor access required"}, HTTPStatus.FORBIDDEN)
                    return
                cid = body.get("course_id")
                teaches = conn.execute(
                    "SELECT 1 FROM enrollments WHERE user_id = ? AND course_id = ? AND role_in_course = 'instructor'",
                    (uid, cid),
                ).fetchone()
                if not teaches:
                    self._send_json({"error": "Not authorized for this course"}, HTTPStatus.FORBIDDEN)
                    return
                conn.execute(
                    """
                    INSERT INTO announcements (course_id, title, author, author_initials, author_color, posted_date, body, pinned)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                    """,
                    (
                        cid,
                        str(body.get("title", "")).strip(),
                        user["name"],
                        user["avatar_initials"],
                        user["avatar_color"],
                        datetime.now().strftime("%b %d, %Y"),
                        str(body.get("body", "")).strip(),
                    ),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            if path == "/api/announcements/mark-all-read":
                rows = conn.execute(
                    """
                    SELECT a.id FROM announcements a
                    JOIN enrollments e ON e.course_id = a.course_id AND e.user_id = ?
                    """,
                    (uid,),
                ).fetchall()
                for r in rows:
                    conn.execute(
                        """
                        INSERT INTO announcement_reads (user_id, announcement_id, is_read)
                        VALUES (?, ?, 1)
                        ON CONFLICT(user_id, announcement_id) DO UPDATE SET is_read = 1
                        """,
                        (uid, r["id"]),
                    )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            if path == "/api/calendar/events":
                cid = body.get("course_id") or None
                color = body.get("color", "#4F46E5")
                if cid:
                    row = conn.execute("SELECT color FROM courses WHERE id = ?", (cid,)).fetchone()
                    if row:
                        color = row["color"]
                conn.execute(
                    """
                    INSERT INTO calendar_events (user_id, title, event_date, start_time, end_time, course_id, location, notes, color)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(body.get("title", "Study Session")).strip(),
                        body.get("event_date", "2026-12-04"),
                        body.get("start_time", "3:00 PM"),
                        body.get("end_time", "4:00 PM"),
                        cid,
                        body.get("location", ""),
                        body.get("notes", ""),
                        color,
                    ),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            if path == "/api/conversations":
                to_name = str(body.get("recipient", "Instructor")).strip()
                subject = str(body.get("subject", "(No subject)")).strip() or "(No subject)"
                msg_body = str(body.get("body", "")).strip()
                course_id = body.get("course_id") or None
                now_label = datetime.now().strftime("%b %d, %Y")
                now_sort = datetime.now().isoformat(timespec="seconds")

                cur = conn.execute(
                    "INSERT INTO conversations (course_id, subject, participants, updated_date, updated_sort) VALUES (?, ?, ?, ?, ?)",
                    (course_id, subject, f"{user['name']}, {to_name}", now_label, now_sort),
                )
                conv_id = cur.lastrowid
                conn.execute(
                    "INSERT INTO conversation_user_state (conversation_id, user_id, folder, is_unread, is_starred) VALUES (?, ?, 'sent', 0, 0)",
                    (conv_id, uid),
                )
                # Real cross-account delivery if recipient is a registered user!
                rec_row = conn.execute(
                    "SELECT id FROM users WHERE (LOWER(name) = LOWER(?) OR LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)) AND id != ?",
                    (to_name, to_name, to_name, uid),
                ).fetchone()
                if rec_row:
                    conn.execute(
                        "INSERT OR IGNORE INTO conversation_user_state (conversation_id, user_id, folder, is_unread, is_starred) VALUES (?, ?, 'inbox', 1, 0)",
                        (conv_id, rec_row["id"]),
                    )
                conn.execute(
                    "INSERT INTO conversation_messages (conversation_id, sender_user_id, sender, sender_initials, sender_color, sent_at, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (conv_id, uid, user["name"], user["avatar_initials"], user["avatar_color"], f"Today · {datetime.now().strftime('%I:%M %p').lstrip('0')}", msg_body),
                )
                conn.commit()
                self._send_json({"ok": True, "conversation_id": conv_id, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            m = re.fullmatch(r"/api/conversations/(\d+)/messages", path)
            if m:
                conv_id = int(m.group(1))
                member = conn.execute(
                    "SELECT 1 FROM conversation_user_state WHERE conversation_id = ? AND user_id = ?", (conv_id, uid)
                ).fetchone()
                if not member:
                    self._send_json({"error": "Not authorized"}, HTTPStatus.FORBIDDEN)
                    return
                msg_body = str(body.get("body", "")).strip()
                if not msg_body:
                    self._send_json({"error": "Message cannot be empty"}, HTTPStatus.BAD_REQUEST)
                    return
                now_label = datetime.now().strftime("%b %d, %Y")
                now_sort = datetime.now().isoformat(timespec="seconds")
                conn.execute(
                    "INSERT INTO conversation_messages (conversation_id, sender_user_id, sender, sender_initials, sender_color, sent_at, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (conv_id, uid, user["name"], user["avatar_initials"], user["avatar_color"], f"Today · {datetime.now().strftime('%I:%M %p').lstrip('0')}", msg_body),
                )
                conn.execute("UPDATE conversations SET updated_date = ?, updated_sort = ? WHERE id = ?", (now_label, now_sort, conv_id))
                conn.execute("UPDATE conversation_user_state SET is_unread = 0 WHERE conversation_id = ? AND user_id = ?", (conv_id, uid))
                conn.execute(
                    "UPDATE conversation_user_state SET is_unread = 1, folder = 'inbox' WHERE conversation_id = ? AND user_id != ?",
                    (conv_id, uid),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            if path == "/api/studio/collections":
                name = str(body.get("name", "")).strip()
                if not name:
                    self._send_json({"error": "Collection name required"}, HTTPStatus.BAD_REQUEST)
                    return
                conn.execute(
                    "INSERT INTO studio_collections (owner_user_id, name, section, created_at) VALUES (?, ?, 'my_library_sub', ?)",
                    (uid, name, datetime.now().strftime("%Y-%m-%d")),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            if path == "/api/studio/media":
                title = str(body.get("title", "Untitled Recording")).strip() or "Untitled Recording"
                collection_id = int(body.get("collection_id", 1))
                duration = body.get("duration", "03:45")
                media_type = body.get("media_type", "video")
                color = body.get("thumbnail_color", "#4F46E5")
                source_url = body.get("source_url", "")
                file_path = ""

                if body.get("file_data_b64") and body.get("file_name"):
                    fname = f"{int(datetime.now().timestamp())}_{sanitize_filename(body['file_name'])}"
                    raw = base64.b64decode(body["file_data_b64"])
                    (UPLOADS_DIR / fname).write_bytes(raw)
                    file_path = f"/uploads/{fname}"

                conn.execute(
                    """
                    INSERT INTO studio_media (collection_id, owner_user_id, title, duration, media_type, thumbnail_color, source_url, file_path, views, created_at, notes_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, '[]')
                    """,
                    (collection_id, uid, title, duration, media_type, color, source_url, file_path, datetime.now().strftime("%b %d, %Y")),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            m = re.fullmatch(r"/api/chat/([a-zA-Z0-9_-]+)/messages", path)
            if m:
                ch_id = m.group(1)
                msg_body = str(body.get("body", "")).strip()
                if not msg_body:
                    self._send_json({"error": "Empty message"}, HTTPStatus.BAD_REQUEST)
                    return
                now_time = f"Today · {datetime.now().strftime('%I:%M %p').lstrip('0')}"
                conn.execute(
                    "INSERT INTO chat_messages (channel_id, sender_user_id, sender, sender_initials, sender_color, sent_at, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (ch_id, uid, user["name"], user["avatar_initials"], user["avatar_color"], now_time, msg_body),
                )
                # Bump unread for other enrolled members of that channel!
                ch_row = conn.execute("SELECT course_id FROM chat_channels WHERE id = ?", (ch_id,)).fetchone()
                if ch_row:
                    others = conn.execute(
                        "SELECT user_id FROM enrollments WHERE course_id = ? AND user_id != ?",
                        (ch_row["course_id"], uid),
                    ).fetchall()
                    for o in others:
                        conn.execute(
                            """
                            INSERT INTO chat_user_state (channel_id, user_id, unread_count, muted)
                            VALUES (?, ?, 1, 0)
                            ON CONFLICT(channel_id, user_id) DO UPDATE SET unread_count = unread_count + 1
                            """,
                            (ch_id, o["user_id"]),
                        )
                conn.execute(
                    """
                    INSERT INTO chat_user_state (channel_id, user_id, unread_count, muted)
                    VALUES (?, ?, 0, 0)
                    ON CONFLICT(channel_id, user_id) DO UPDATE SET unread_count = 0
                    """,
                    (ch_id, uid),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)}, HTTPStatus.CREATED)
                return

            if path == "/api/history":
                title = str(body.get("title", "")).strip()
                if title:
                    last = conn.execute(
                        "SELECT title, target_view FROM history_entries WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                        (uid,),
                    ).fetchone()
                    if not (last and last["title"] == title and last["target_view"] == body.get("target_view", "")):
                        conn.execute(
                            """
                            INSERT INTO history_entries (user_id, title, context, item_type, target_view, target_id, visited_at, relative_label)
                            VALUES (?, ?, ?, ?, ?, ?, ?, 'Just now')
                            """,
                            (
                                uid,
                                title,
                                str(body.get("context", "LUMINA CAMPUS")).upper(),
                                body.get("item_type", "page"),
                                body.get("target_view", "dashboard"),
                                str(body.get("target_id", "")),
                                datetime.now().isoformat(timespec="seconds"),
                            ),
                        )
                        conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            if path == "/api/release-notes/mark-seen":
                notes = conn.execute("SELECT id FROM release_notes").fetchall()
                for n in notes:
                    conn.execute("INSERT OR IGNORE INTO release_note_reads (user_id, note_id) VALUES (?, ?)", (uid, n["id"]))
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            if path == "/api/reset":
                conn.close()
                init_db(force_reset=True)
                conn = get_connection()
                clear_cookie = f"{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
                self._send_json({"ok": True, "auth": get_public_auth_info(conn)}, set_cookie=clear_cookie)
                return

            self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)
        finally:
            conn.close()

    def do_DELETE(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        conn = get_connection()
        try:
            user = self._require_user(conn)
            if not user:
                return
            uid = user["id"]

            m = re.fullmatch(r"/api/calendar/events/(\d+)", path)
            if m:
                conn.execute("DELETE FROM calendar_events WHERE id = ? AND user_id = ?", (int(m.group(1)), uid))
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/conversations/(\d+)", path)
            if m:
                conn.execute(
                    "DELETE FROM conversation_user_state WHERE conversation_id = ? AND user_id = ?",
                    (int(m.group(1)), uid),
                )
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            m = re.fullmatch(r"/api/studio/media/(\d+)", path)
            if m:
                conn.execute("DELETE FROM studio_media WHERE id = ? AND (owner_user_id = ? OR owner_user_id IS NULL)", (int(m.group(1)), uid))
                conn.commit()
                self._send_json({"ok": True, "state": compute_bootstrap(conn, user)})
                return

            self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)
        finally:
            conn.close()


class LuminaHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def run_server(host: str = "0.0.0.0", port: int = 8910) -> None:
    init_db()
    server = LuminaHTTPServer((host, port), LuminaHandler)
    print(f"Lumina LMS v2.5 running at http://{host}:{port} (local: http://127.0.0.1:{port})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Lumina LMS...")
        server.server_close()


if __name__ == "__main__":
    h = os.environ.get("HOST", "0.0.0.0")
    p = int(os.environ.get("PORT", sys.argv[1] if len(sys.argv) > 1 else 8910))
    run_server(h, p)
