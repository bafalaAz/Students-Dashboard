"""Multi-user SQLite database schema, password hashing, and school seed data for Lumina LMS."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("LUMINA_DATA_DIR", str(BASE_DIR / "data")))
DB_PATH = DATA_DIR / "lumina.db"
UPLOADS_DIR = DATA_DIR / "uploads"

SCHEMA_VERSION = 2


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"pbkdf2_sha256${salt.hex()}${digest.hex()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algo, salt_hex, hash_hex = encoded.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def get_connection() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    name TEXT NOT NULL,
    campus TEXT NOT NULL DEFAULT 'Sierra Valley College',
    major TEXT NOT NULL DEFAULT 'General Studies',
    student_id TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar_initials TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT '#4F46E5',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preferences (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    dashboard_view TEXT NOT NULL DEFAULT 'modern',
    theme_mode TEXT NOT NULL DEFAULT 'light',
    accent_theme TEXT NOT NULL DEFAULT 'heritage',
    high_contrast INTEGER NOT NULL DEFAULT 0,
    dyslexia_font INTEGER NOT NULL DEFAULT 0,
    show_summary_counts INTEGER NOT NULL DEFAULT 1,
    show_all_grades INTEGER NOT NULL DEFAULT 0,
    sidebar_collapsed INTEGER NOT NULL DEFAULT 0,
    banner_dismissed INTEGER NOT NULL DEFAULT 0,
    show_release_badges INTEGER NOT NULL DEFAULT 1,
    visible_widgets TEXT NOT NULL DEFAULT '["snapshot","coursework","announcements","grades","people"]'
);

CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    term TEXT NOT NULL,
    instructor TEXT NOT NULL,
    instructor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    color TEXT NOT NULL,
    banner_style TEXT NOT NULL,
    updated_label TEXT NOT NULL,
    credits REAL NOT NULL DEFAULT 3.0,
    is_graded INTEGER NOT NULL DEFAULT 1,
    syllabus TEXT NOT NULL DEFAULT '',
    meeting_info TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS enrollments (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    role_in_course TEXT NOT NULL DEFAULT 'student',
    favorited INTEGER NOT NULL DEFAULT 1,
    calendar_visible INTEGER NOT NULL DEFAULT 1,
    grade_visible INTEGER NOT NULL DEFAULT 0,
    color_override TEXT,
    nickname TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS modules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS module_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    item_type TEXT NOT NULL,
    meta TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS module_item_completions (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module_item_id INTEGER NOT NULL REFERENCES module_items(id) ON DELETE CASCADE,
    completed INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, module_item_id)
);

CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Assignment',
    due_date TEXT NOT NULL,
    due_time TEXT NOT NULL DEFAULT '11:59 PM',
    points_possible REAL NOT NULL DEFAULT 10,
    description TEXT NOT NULL DEFAULT '',
    module_name TEXT NOT NULL DEFAULT 'General',
    is_quiz INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'not_submitted',
    score REAL,
    submission_text TEXT NOT NULL DEFAULT '',
    submission_file TEXT NOT NULL DEFAULT '',
    submitted_at TEXT,
    feedback TEXT NOT NULL DEFAULT '',
    graded_at TEXT,
    UNIQUE (assignment_id, user_id)
);

CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    author_initials TEXT NOT NULL,
    author_color TEXT NOT NULL,
    posted_date TEXT NOT NULL,
    body TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS announcement_reads (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    is_read INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, announcement_id)
);

CREATE TABLE IF NOT EXISTS people (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    initials TEXT NOT NULL,
    avatar_color TEXT NOT NULL,
    email TEXT NOT NULL,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    office_hours TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    event_date TEXT NOT NULL,
    start_time TEXT NOT NULL DEFAULT '2:00 PM',
    end_time TEXT NOT NULL DEFAULT '3:00 PM',
    course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
    location TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#4F46E5'
);

CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id TEXT REFERENCES courses(id) ON DELETE SET NULL,
    subject TEXT NOT NULL,
    participants TEXT NOT NULL,
    updated_date TEXT NOT NULL,
    updated_sort TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversation_user_state (
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    folder TEXT NOT NULL DEFAULT 'inbox',
    is_unread INTEGER NOT NULL DEFAULT 0,
    is_starred INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS conversation_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    sender TEXT NOT NULL,
    sender_initials TEXT NOT NULL,
    sender_color TEXT NOT NULL,
    sent_at TEXT NOT NULL,
    body TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    section TEXT NOT NULL DEFAULT 'my_library',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_id INTEGER NOT NULL REFERENCES studio_collections(id) ON DELETE CASCADE,
    owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    duration TEXT NOT NULL DEFAULT '04:12',
    media_type TEXT NOT NULL DEFAULT 'video',
    thumbnail_color TEXT NOT NULL DEFAULT '#4F46E5',
    source_url TEXT NOT NULL DEFAULT '',
    file_path TEXT NOT NULL DEFAULT '',
    views INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    notes_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS history_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    context TEXT NOT NULL,
    item_type TEXT NOT NULL,
    target_view TEXT NOT NULL,
    target_id TEXT NOT NULL DEFAULT '',
    visited_at TEXT NOT NULL,
    relative_label TEXT NOT NULL DEFAULT 'Just now'
);

CREATE TABLE IF NOT EXISTS chat_channels (
    id TEXT PRIMARY KEY,
    course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    short_code TEXT NOT NULL,
    color TEXT NOT NULL,
    created_label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_user_state (
    channel_id TEXT NOT NULL REFERENCES chat_channels(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    unread_count INTEGER NOT NULL DEFAULT 0,
    muted INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (channel_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id TEXT NOT NULL REFERENCES chat_channels(id) ON DELETE CASCADE,
    sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    sender TEXT NOT NULL,
    sender_initials TEXT NOT NULL,
    sender_color TEXT NOT NULL,
    sent_at TEXT NOT NULL,
    body TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS release_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date_label TEXT NOT NULL,
    summary TEXT NOT NULL,
    details TEXT NOT NULL,
    is_new_default INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS release_note_reads (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note_id INTEGER NOT NULL REFERENCES release_notes(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, note_id)
);
"""


def create_default_user_studio(conn: sqlite3.Connection, user_id: int) -> dict[str, int]:
    cur = conn.cursor()
    colls = [
        (user_id, "My Library", "my_library", "2026-09-01"),
        (user_id, "homework", "my_library_sub", "2026-11-15"),
        (user_id, "Archive", "archive", "2026-05-20"),
    ]
    out: dict[str, int] = {}
    for uid, name, sec, dt in colls:
        cur.execute(
            "INSERT INTO studio_collections (owner_user_id, name, section, created_at) VALUES (?, ?, ?, ?)",
            (uid, name, sec, dt),
        )
        out[name] = cur.lastrowid
    return out


def seed_database(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    now_iso = datetime.now().isoformat(timespec="seconds")

    cur.execute("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', ?)", (str(SCHEMA_VERSION),))

    # 1. Seed Users (2 distinct Students + 1 Instructor)
    student_pw = hash_password("lumina2026")
    faculty_pw = hash_password("faculty2026")

    users_seed = [
        (
            "amorgan",
            "amorgan@luminacampus.edu",
            student_pw,
            "student",
            "Alex Morgan",
            "Sierra Valley College",
            "Computer Science & Network Systems",
            "L-00482917",
            "Sophomore focusing on systems programming, cloud networking, and cybersecurity. Always happy to form study groups!",
            "AM",
            "#0EA5E9",
            now_iso,
        ),
        (
            "shaddad",
            "shaddad@luminacampus.edu",
            student_pw,
            "student",
            "Samira Haddad",
            "Sierra Valley College",
            "Bioinformatics & Applied Mathematics",
            "L-00519402",
            "Pre-transfer student combining computational biology, data structures, and calculus.",
            "SH",
            "#0D9488",
            now_iso,
        ),
        (
            "alindqvist",
            "alindqvist@luminacampus.edu",
            faculty_pw,
            "instructor",
            "Prof. Arthur Lindqvist",
            "Sierra Valley College",
            "Computer Science Faculty",
            "FAC-00104",
            "Associate Professor of Computer Architecture, Assembly Systems, and Algorithms. Office Hours: Tue/Thu 1:00–2:30 PM in Room 1011.",
            "AL",
            "#4F46E5",
            now_iso,
        ),
    ]
    user_ids: dict[str, int] = {}
    for row in users_seed:
        cur.execute(
            """
            INSERT INTO users (username, email, password_hash, role, name, campus, major, student_id, bio, avatar_initials, avatar_color, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            row,
        )
        user_ids[row[0]] = cur.lastrowid

    alex_id = user_ids["amorgan"]
    samira_id = user_ids["shaddad"]
    prof_id = user_ids["alindqvist"]

    # Preferences per user (distinct themes so switching accounts feels immediately personal!)
    cur.execute(
        "INSERT INTO preferences (user_id, accent_theme, theme_mode) VALUES (?, 'heritage', 'light')",
        (alex_id,),
    )
    cur.execute(
        "INSERT INTO preferences (user_id, accent_theme, theme_mode) VALUES (?, 'teal', 'light')",
        (samira_id,),
    )
    cur.execute(
        "INSERT INTO preferences (user_id, accent_theme, theme_mode) VALUES (?, 'heritage', 'light')",
        (prof_id,),
    )

    # 2. Seed Courses (Curated African Heritage palette: Terracotta, Savanna Teal, Burnt Amber, Obsidian, Acacia Green)
    courses = [
        (
            "cnt-69", "CNT 69 · Sec A01 (20772)", "Computer Networking Technology 69", "Fall 2026",
            "Prof. Tariq Mansour", None, "#C84228", "network", "Updated Friday", 4.0, 1,
            "Comprehensive hands-on study of enterprise routing, VLAN segmentation, firewall policies, IDS/IPS security architecture, and VPN tunneling.",
            "Mon & Wed · 1:00 PM – 3:15 PM · Room 804 & NetLab",
        ),
        (
            "cs-21", "CS 21 · Sec D01 (20921)", "Computer Science 21 — Assembly & Architecture", "Fall 2026",
            "Prof. Arthur Lindqvist", prof_id, "#0D8A8A", "assembly", "Updated Today, 7:10 PM", 4.0, 1,
            "Machine organization, x86-64 and ARM assembly language, memory hierarchy, stack frames, bitwise optimization, and CPU pipelining.",
            "Tue & Thu · 11:20 AM – 12:35 PM · Room 1011",
        ),
        (
            "cnt-55", "CNT 55 · Sec A01 (21367)", "Windows Server & Cloud Infrastructure (CNT 55)", "Fall 2026",
            "Prof. Garrett Hayes", None, "#EA7E1B", "server", "Updated Nov 30, 2026", 3.0, 1,
            "Active Directory Domain Services, Hyper-V virtualization, Routing and Remote Access, Group Policy automation, and Azure hybrid identity.",
            "Online Asynchronous · Weekly Labs due Sunday 11:59 PM",
        ),
        (
            "math-2", "MATH 2 · Sec 001 (20251)", "Calculus II — Series & Integration", "Fall 2026",
            "Prof. Claire Moreau", None, "#1B2840", "calculus", "Updated Yesterday", 5.0, 1,
            "Techniques of integration, polar & parametric equations, infinite sequences and Taylor series, and introductory differential equations.",
            "Mon, Wed, Fri · 9:30 AM – 11:05 AM · Science Bldg 202",
        ),
        (
            "ds-30", "CS 30 · Sec B02 (21840)", "Data Structures & Algorithms", "Fall 2026",
            "Prof. Arthur Lindqvist", prof_id, "#D96B27", "flowchart", "Updated Today, 4:00 PM", 4.0, 1,
            "Balanced search trees, hash tables, priority queues, graph traversal, shortest paths, dynamic programming, and asymptotic analysis.",
            "Mon & Wed · 11:00 AM – 12:45 PM · Room 1015",
        ),
        (
            "bio-10", "BIO 10 · Sec C01 (22115)", "Cell Biology & Genomics", "Fall 2026",
            "Dr. Elena Morales", None, "#1D8358", "literature", "Updated 2 days ago", 4.0, 1,
            "Eukaryotic cell architecture, gene expression regulation, CRISPR editing principles, and introductory genomic sequence analysis.",
            "Tue & Thu · 2:00 PM – 4:15 PM · BioLab 304",
        ),
        (
            "cs-1", "CS 1 · Sec E01 (20216)", "Computer Science 1 — Computing Foundations", "Fall 2025",
            "Prof. Elena Rostova", None, "#8B2FC9", "flowchart", "Completed Dec 2025", 4.0, 1,
            "Structured programming in C++ and Python, algorithm design, recursion, debugging methodologies, and software testing fundamentals.",
            "Completed Term · Archived Reference Access",
        ),
        (
            "eng-121", "ENG 121A · Sec D01 (30296)", "Academic Writing & Communication", "Spring 2026",
            "Prof. Hannah Alvarez", None, "#D48806", "literature", "Updated May 28, 2026", 3.0, 1,
            "Critical reading, rhetorical analysis, technical argumentation, research synthesis, and peer workshopping for STEM majors.",
            "Completed Term · Portfolio Reference",
        ),
        (
            "scholars", "Scholars Hub · Campus", "Campus Scholars Village", "Ongoing",
            "Dr. Naomi Osei", None, "#B93224", "community", "Updated 2 days ago", 0.0, 0,
            "Mentorship, academic workshops, peer tutoring, transfer counseling, and campus cultural events for our student community.",
            "Student Success Center · Open Mon–Fri 9:00 AM – 5:00 PM",
        ),
    ]
    cur.executemany(
        """
        INSERT INTO courses (id, code, title, term, instructor, instructor_user_id, color, banner_style, updated_label, credits, is_graded, syllabus, meeting_info)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        courses,
    )

    # 3. Enrollments (Different schedules per student + Instructor teaching assignments!)
    alex_courses = ["cnt-69", "cs-21", "cnt-55", "math-2", "cs-1", "eng-121", "scholars"]
    samira_courses = ["cs-21", "ds-30", "bio-10", "math-2", "eng-121", "scholars"]
    prof_courses = ["cs-21", "ds-30"]

    for cid in alex_courses:
        cur.execute(
            "INSERT INTO enrollments (user_id, course_id, role_in_course) VALUES (?, ?, 'student')",
            (alex_id, cid),
        )
    for cid in samira_courses:
        cur.execute(
            "INSERT INTO enrollments (user_id, course_id, role_in_course) VALUES (?, ?, 'student')",
            (samira_id, cid),
        )
    for cid in prof_courses:
        cur.execute(
            "INSERT INTO enrollments (user_id, course_id, role_in_course) VALUES (?, ?, 'instructor')",
            (prof_id, cid),
        )

    # 4. Assignments (Course-level definitions; statuses & scores live in `submissions` per student!)
    assignments_seed = [
        # key, course_id, title, category, due_date, due_time, points, desc, module_name, is_quiz
        ("math-hw9", "math-2", "Homework 9 — Taylor & Maclaurin Series", "Homework", "2026-12-04", "11:59 PM", 37,
         "Complete problems 1–18 in Section 11.10. Show all convergence radius proofs and remainder bounds clearly.", "Week 15: Power Series", 0),
        ("cnt55-1364", "cnt-55", "13.6.4 — Practice Questions: Remote Access", "Practice", "2026-12-06", "11:59 PM", 10,
         "Review VPN protocols (IKEv2, SSTP, L2TP/IPsec) and answer all 10 configuration scenarios.", "Module 13: Routing & Remote Access", 0),
        ("cnt55-1347", "cnt-55", "13.4.7 — Practice Questions: NAT & Routing", "Practice", "2026-12-06", "11:59 PM", 10,
         "Evaluate static vs. dynamic routing tables, NAT translation rules, and subnet gateway metrics.", "Module 13: Routing & Remote Access", 0),
        ("cnt55-1314", "cnt-55", "13.1.4 — Add the Routing and Remote Access Role", "Lab", "2026-12-06", "11:59 PM", 15,
         "Install the Remote Access server role with DirectAccess/VPN and Routing features on CorpServer-01.", "Module 13: Routing & Remote Access", 0),
        ("cnt55-1324", "cnt-55", "13.2.4 — Practice Questions: IPv6 Tunneling", "Practice", "2026-12-06", "11:59 PM", 10,
         "Check your understanding of Teredo, 6to4, and ISATAP transition technologies.", "Module 13: Routing & Remote Access", 0),
        ("cnt55-13512", "cnt-55", "13.5.12 — Configure a VPN Server & NPS Policy", "Lab", "2026-12-06", "11:59 PM", 20,
         "Configure a Windows VPN server with RADIUS authentication via Network Policy Server.", "Module 13: Routing & Remote Access", 0),
        ("cs21-hw16", "cs-21", "HW16 — Linked List Traversal in x86-64 Assembly", "Homework", "2026-12-03", "11:59 PM", 40,
         "Implement iterative and recursive node traversal over a 64-bit struct linked list preserving callee-saved registers.", "Week 15: Dynamic Structures in Assembly", 0),
        ("cs21-final", "cs-21", "Final Exam — Comprehensive Systems & Assembly", "Exam", "2026-12-09", "11:20 AM", 150,
         "In-person exam in Room 1011 (11:20 AM – 12:35 PM). Classroom machines only; ISA reference sheet provided.", "Week 16: Final Review & Exam", 1),
        ("cnt69-lab12", "cnt-69", "Lab 12 — Multi-Zone Firewall & DMZ Hardening", "Lab", "2026-12-08", "11:59 PM", 50,
         "Configure stateful packet inspection rules isolating the public web DMZ from the internal corporate LAN.", "Week 15: Perimeter Defense", 0),
        ("math-hw10", "math-2", "Homework 10 — Polar Area & Parametric Curves", "Homework", "2026-12-11", "11:59 PM", 35,
         "Compute arc length and enclosed area for cardioid and rose curves.", "Week 16: Parametric & Polar Coordinates", 0),
        ("cnt55-84", "cnt-55", "8.4 — Microsoft Azure AD Hybrid Identity Lab", "Lab", "2026-12-13", "11:59 PM", 25,
         "Deploy Azure AD Connect simulation and verify password hash synchronization.", "Module 14: Cloud Hybrid Identity", 0),
        ("cnt69-cap", "cnt-69", "Capstone Presentation — Zero-Trust Network Blueprint", "Project", "2026-12-14", "11:59 PM", 100,
         "Submit your architectural diagram, threat model, and 5-minute Studio walkthrough.", "Week 16: Capstone", 0),
        ("math-final", "math-2", "Final Exam — Calculus II Cumulative", "Exam", "2026-12-16", "9:30 AM", 200,
         "Covers integration techniques, improper integrals, series convergence tests, and polar coordinates.", "Week 16: Final Exam", 1),
        ("cnt69-lab11", "cnt-69", "Lab 11 — Intrusion Detection Signature Tuning", "Lab", "2026-12-01", "11:59 PM", 30,
         "Write custom Snort/Suricata alert rules to detect port scans and anomalous DNS tunneling.", "Week 14: IDS & Threat Hunting", 0),
        ("cs21-q6", "cs-21", "Q6 F26 — Floating-Point & SIMD Quiz", "Quiz", "2026-12-02", "11:40 AM", 25,
         "Timed 20-minute quiz on IEEE-754 precision representation and XMM instructions.", "Week 15: Dynamic Structures in Assembly", 1),
        ("cs21-q5", "cs-21", "Q5 F26 — Stack Frames & Calling Conventions", "Quiz", "2026-11-30", "11:40 AM", 25,
         "Assessment covering System V AMD64 ABI argument registers and stack unwinding.", "Week 14: Procedures & Stack Frames", 1),
        ("math-nt8", "math-2", "Notetaking 8 — Power Series Representations", "Homework", "2026-11-29", "11:59 PM", 15,
         "Structured lecture notes and worked examples for geometric series manipulation.", "Week 14: Infinite Series", 0),
        ("cnt55-1285", "cnt-55", "12.8.5 — Practice Questions: Hyper-V Networking", "Practice", "2026-11-29", "11:59 PM", 10,
         "Configure external, internal, and private virtual switches in Hyper-V.", "Module 12: Virtualization", 0),
        ("cnt55-1275", "cnt-55", "12.7.5 — Create and Manage Checkpoints", "Lab", "2026-11-29", "11:59 PM", 15,
         "Create production checkpoints for domain controller VMs and test rollback recovery.", "Module 12: Virtualization", 0),
        ("cnt55-1246", "cnt-55", "12.4.6 — Create Virtual Hard Disks (VHDX)", "Lab", "2026-11-29", "11:59 PM", 15,
         "Provision dynamically expanding and differencing VHDX volumes with PowerShell.", "Module 12: Virtualization", 0),
        ("cnt69-mid", "cnt-69", "Midterm Exam — Enterprise Routing & Security", "Exam", "2026-11-18", "3:00 PM", 100,
         "Practical + theory midterm on OSPF areas, ACLs, VLAN trunking, and site-to-site IPsec tunnels.", "Week 12: Midterm Assessment", 1),
        ("cnt69-lab10", "cnt-69", "Lab 10 — Site-to-Site IPsec VPN Tunnel", "Lab", "2026-11-22", "11:59 PM", 50,
         "Establish an encrypted IKEv2 IPsec tunnel between HQ and Branch routers.", "Week 13: Cryptography & VPNs", 0),
        ("cs21-hw15", "cs-21", "HW15 — Recursive Quicksort in Assembly", "Homework", "2026-11-25", "11:59 PM", 40,
         "Implement in-place quicksort over a 32-bit integer array using recursive assembly routines.", "Week 14: Procedures & Stack Frames", 0),
        ("cs21-mid2", "cs-21", "Midterm 2 — Memory & Bitwise Architecture", "Exam", "2026-11-12", "12:35 PM", 100,
         "Covers cache associativity, bitwise masking, pointer arithmetic, and conditional jumps.", "Week 11: Midterm 2", 1),
        ("math-mid3", "math-2", "Midterm 3 — Infinite Sequences & Series", "Exam", "2026-11-20", "11:05 AM", 100,
         "Ratio, root, alternating, integral, and comparison convergence tests.", "Week 13: Series Convergence", 1),
        ("math-hw8", "math-2", "Homework 8 — Ratio & Root Tests", "Homework", "2026-11-16", "11:59 PM", 30,
         "Complete exercises 1–24 on absolute vs. conditional convergence.", "Week 13: Series Convergence", 0),
        ("cs1-proj", "cs-1", "Final Project — Command-Line Graph Pathfinder", "Project", "2025-12-12", "11:59 PM", 100,
         "Implement Dijkstra and BFS shortest-path algorithms with unit tests.", "Final Project", 0),
        ("eng-paper", "eng-121", "Research Paper — Ethics of Autonomous Systems", "Essay", "2026-05-18", "11:59 PM", 100,
         "8-page peer-reviewed research essay synthesizing at least 6 scholarly sources.", "Final Research Portfolio", 0),
        # DS 30 & BIO 10 assignments (Samira's & Prof. Lindqvist's unique courses!)
        ("ds30-lab7", "ds-30", "Lab 7 — Dijkstra & A* Graph Routing Engine", "Lab", "2026-12-05", "11:59 PM", 50,
         "Implement binary heap priority queues and benchmark Dijkstra vs. A* on a 10,000-node road graph.", "Week 15: Shortest Path Algorithms", 0),
        ("ds30-mid2", "ds-30", "Midterm 2 — Balanced Trees & Hashing", "Exam", "2026-11-19", "12:45 PM", 100,
         "AVL rotations, Red-Black invariants, open addressing, and amortized complexity proofs.", "Week 13: Trees & Hashing", 1),
        ("ds30-hw6", "ds-30", "HW6 — Dynamic Programming Sequence Alignment", "Homework", "2026-11-28", "11:59 PM", 40,
         "Implement Needleman-Wunsch global alignment with O(min(n,m)) space optimization.", "Week 14: Dynamic Programming", 0),
        ("bio10-lab9", "bio-10", "Lab 9 — CRISPR Guide RNA Design & PCR Analysis", "Lab", "2026-12-06", "11:59 PM", 45,
         "Design two off-target-checked sgRNA candidates for the GFP reporter locus and submit gel electrophoresis interpretations.", "Week 15: Gene Editing", 0),
        ("bio10-quiz5", "bio-10", "Quiz 5 — Transcriptional Regulation & Epigenetics", "Quiz", "2026-11-26", "3:30 PM", 30,
         "Covers lac/trp operons, chromatin remodeling, and histone acetylation.", "Week 14: Gene Expression", 1),
        ("bio10-mid2", "bio-10", "Midterm 2 — Cellular Respiration & Mitosis", "Exam", "2026-11-14", "4:00 PM", 100,
         "Bioenergetics, oxidative phosphorylation, and cell cycle checkpoints.", "Week 12: Midterm 2", 1),
    ]
    aid_map: dict[str, int] = {}
    for row in assignments_seed:
        key = row[0]
        cur.execute(
            """
            INSERT INTO assignments (course_id, title, category, due_date, due_time, points_possible, description, module_name, is_quiz)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            row[1:],
        )
        aid_map[key] = cur.lastrowid

    # 5. Per-Student Submissions & Grades!
    # Alex Morgan's submissions (1 missing, 13 upcoming, 14 graded/submitted -> ~3.91 GPA)
    alex_subs = [
        ("cnt69-lab11", "missing", None, "", "", None, "", None),
        ("cs21-q6", "graded", 23.5, "Completed online assessment.", "", "2026-12-02 11:36 AM", "Strong IEEE-754 bit packing!", "Dec 2, 2026"),
        ("cs21-q5", "graded", 24, "Completed online assessment.", "", "2026-11-30 11:32 AM", "Clean stack diagram.", "Nov 30, 2026"),
        ("math-nt8", "graded", 15, "Uploaded annotated lecture notes.", "Notetaking8_AlexMorgan.pdf", "2026-11-29 8:14 PM", "Very well organized.", "Nov 30, 2026"),
        ("cnt55-1285", "graded", 9, "Completed all 10 questions.", "", "2026-11-29 6:40 PM", "", "Nov 30, 2026"),
        ("cnt55-1275", "graded", 14, "Attached lab completion report.", "Lab12_7_5_Checkpoints.pdf", "2026-11-29 5:12 PM", "", "Nov 30, 2026"),
        ("cnt55-1246", "graded", 13.5, "Submitted PowerShell transcript.", "vhdx_provision.ps1", "2026-11-28 9:20 PM", "", "Nov 29, 2026"),
        ("cnt69-mid", "graded", 94, "Completed in NetLab.", "", "2026-11-18 2:45 PM", "Top 5% in section.", "Nov 20, 2026"),
        ("cnt69-lab10", "graded", 46, "Uploaded Wireshark trace and config.", "ipsec_lab10.pkt", "2026-11-22 4:10 PM", "", "Nov 24, 2026"),
        ("cs21-hw15", "graded", 37, "Submitted 1123.asm source.", "1123.asm", "2026-11-25 10:02 PM", "Clean recursion; minor comment tweak on pivot swap.", "Nov 27, 2026"),
        ("cs21-mid2", "graded", 90, "Completed in Room 1011.", "", "2026-11-12 12:30 PM", "Great work on cache mapping.", "Nov 15, 2026"),
        ("math-mid3", "graded", 95, "Completed in class.", "", "2026-11-20 11:00 AM", "Flawless ratio test proofs.", "Nov 22, 2026"),
        ("math-hw8", "graded", 29, "Uploaded PDF.", "Math2_HW8.pdf", "2026-11-16 7:55 PM", "", "Nov 18, 2026"),
        ("cs1-proj", "graded", 97, "Submitted repository archive.", "pathfinder_final.zip", "2025-12-11 9:15 PM", "Excellent test coverage.", "Dec 15, 2025"),
        ("eng-paper", "graded", 94, "Submitted final draft.", "Autonomous_Ethics_Final.pdf", "2026-05-18 6:22 PM", "Compelling synthesis.", "May 22, 2026"),
    ]
    for akey, st, sc, txt, fn, sat, fb, gat in alex_subs:
        cur.execute(
            """
            INSERT INTO submissions (assignment_id, user_id, status, score, submission_text, submission_file, submitted_at, feedback, graded_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (aid_map[akey], alex_id, st, sc, txt, fn, sat, fb, gat),
        )

    # Samira Haddad's submissions (completely distinct progress + 2 ready-to-grade items for Prof. Lindqvist!)
    samira_subs = [
        ("cs21-hw16", "submitted", None, "Implemented both list_length and list_find_max with 16-byte stack alignment and null-list guards. Verified with gcc test harness.", "hw16_samira.asm", "Dec 3, 2026 · 6:15 PM", "", None),
        ("ds30-hw6", "submitted", None, "Needleman-Wunsch dynamic programming table implemented with rolling two-row space optimization and DNA FASTA benchmark.", "align_dp.py", "Dec 2, 2026 · 9:40 PM", "", None),
        ("cs21-q6", "graded", 22, "Completed online quiz.", "", "2026-12-02 11:38 AM", "Good job on NaN encoding!", "Dec 2, 2026"),
        ("cs21-q5", "graded", 21, "Completed online quiz.", "", "2026-11-30 11:35 AM", "Watch callee-saved register restoration.", "Nov 30, 2026"),
        ("cs21-hw15", "graded", 35, "Submitted quicksort_sh.asm.", "quicksort_sh.asm", "2026-11-25 8:10 PM", "Passes all random arrays!", "Nov 27, 2026"),
        ("cs21-mid2", "graded", 86, "Completed in Room 1011.", "", "2026-11-12 12:34 PM", "Solid pointer tracing.", "Nov 15, 2026"),
        ("ds30-mid2", "graded", 93, "Completed in Room 1015.", "", "2026-11-19 12:40 PM", "Spotless AVL double rotation!", "Nov 21, 2026"),
        ("bio10-quiz5", "graded", 29, "Completed online quiz.", "", "2026-11-26 3:25 PM", "Nearly perfect!", "Nov 27, 2026"),
        ("bio10-mid2", "graded", 96, "Completed in BioLab 304.", "", "2026-11-14 3:55 PM", "Outstanding essay on ATP synthase.", "Nov 16, 2026"),
        ("math-nt8", "graded", 15, "Uploaded power series notes.", "Series_Notes_Samira.pdf", "2026-11-29 4:10 PM", "", "Nov 30, 2026"),
        ("math-mid3", "graded", 91, "Completed in class.", "", "2026-11-20 11:02 AM", "Great convergence proofs.", "Nov 22, 2026"),
        ("math-hw8", "graded", 28, "Uploaded PDF.", "HW8_Samira.pdf", "2026-11-16 6:30 PM", "", "Nov 18, 2026"),
        ("eng-paper", "graded", 96, "Submitted final essay.", "Genomics_Privacy_Essay.pdf", "2026-05-18 5:15 PM", "Publication-grade clarity.", "May 22, 2026"),
    ]
    for akey, st, sc, txt, fn, sat, fb, gat in samira_subs:
        cur.execute(
            """
            INSERT INTO submissions (assignment_id, user_id, status, score, submission_text, submission_file, submitted_at, feedback, graded_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (aid_map[akey], samira_id, st, sc, txt, fn, sat, fb, gat),
        )

    # 6. Modules & Module Items
    modules_data = [
        ("cs-21", "Week 14: Procedures & Stack Frames", 1),
        ("cs-21", "Week 15: Dynamic Structures in Assembly", 2),
        ("cs-21", "Week 16: Final Review & Exam", 3),
        ("cnt-69", "Week 15: Perimeter Defense & Firewalls", 1),
        ("cnt-55", "Module 13: Routing & Remote Access", 1),
        ("math-2", "Week 15: Taylor & Maclaurin Power Series", 1),
        ("ds-30", "Week 15: Shortest Path & Graph Algorithms", 1),
        ("bio-10", "Week 15: CRISPR & Genomic Editing", 1),
    ]
    mod_ids: dict[tuple[str, str], int] = {}
    for cid, mtitle, pos in modules_data:
        cur.execute("INSERT INTO modules (course_id, title, position) VALUES (?, ?, ?)", (cid, mtitle, pos))
        mod_ids[(cid, mtitle)] = cur.lastrowid

    module_items = [
        (mod_ids[("cs-21", "Week 14: Procedures & Stack Frames")], "cs-21", "Lecture Notes: System V AMD64 Calling Convention.pdf", "file", "PDF · 1.4 MB",
         "SYSTEM V AMD64 CALLING CONVENTION SUMMARY\n\n• Integer Arguments: RDI, RSI, RDX, RCX, R8, R9\n• Return Value: RAX\n• Callee-Saved Registers: RBX, RBP, R12, R13, R14, R15\n• Stack Alignment: 16-byte aligned before CALL"),
        (mod_ids[("cs-21", "Week 14: Procedures & Stack Frames")], "cs-21", "1123.asm — Quicksort Reference Template", "code", "ASM · 4.2 KB",
         "; CS 21 — x86-64 NASM Quicksort Template\nsection .text\nglobal quicksort\n\nquicksort:\n    push rbp\n    mov  rbp, rsp\n    cmp  rsi, rdx\n    jge  .done\n.done:\n    pop  rbp\n    ret"),
        (mod_ids[("cs-21", "Week 15: Dynamic Structures in Assembly")], "cs-21", "1130LL.asm — Linked List Starter Code", "code", "ASM · 3.8 KB",
         "; CS 21 — Linked List Node Layout (16 bytes)\nsection .text\nglobal sum_list\n\nsum_list:\n    xor  rax, rax\n.loop:\n    test rdi, rdi\n    jz   .end\n    add  rax, [rdi]\n    mov  rdi, [rdi + 8]\n    jmp  .loop\n.end:\n    ret"),
        (mod_ids[("cs-21", "Week 15: Dynamic Structures in Assembly")], "cs-21", "HW16.pdf — Assignment Specification", "file", "PDF · 820 KB",
         "HW16 SPECIFICATION — LINKED LIST TRAVERSAL\n\n1. list_length(Node* head) -> uint64_t\n2. list_find_max(Node* head) -> int64_t\nGrading Rubric (40 pts): Correctness 20, ABI alignment 10, Tests 10."),
        (mod_ids[("cs-21", "Week 16: Final Review & Exam")], "cs-21", "Final Exam Study Guide & Practice Problems.pdf", "file", "PDF · 2.1 MB",
         "FINAL EXAM REVIEW CHECKLIST\n\n1. IEEE-754 floating point conversion\n2. Addressing modes [base + index*scale + disp]\n3. Stack frames & cache hit/miss tracing"),
        (mod_ids[("cnt-69", "Week 15: Perimeter Defense & Firewalls")], "cnt-69", "DMZ Architecture Reference Topology.pdf", "file", "PDF · 3.1 MB",
         "THREE-LEGGED FIREWALL & DMZ ARCHITECTURE\n\n• Outside: WAN 203.0.113.0/24\n• DMZ: 172.16.10.0/24 (HTTPS 443)\n• Inside: 10.10.0.0/16 (Corporate LAN)"),
        (mod_ids[("cnt-55", "Module 13: Routing & Remote Access")], "cnt-55", "Windows Server RRAS & VPN Guide.pdf", "file", "PDF · 1.9 MB",
         "RRAS & VPN DEPLOYMENT GUIDE\n\n1. Add Roles -> Remote Access (DirectAccess/VPN + Routing)\n2. Configure static IPv4 pool 192.168.50.100–150\n3. Link NPS RADIUS policy."),
        (mod_ids[("math-2", "Week 15: Taylor & Maclaurin Power Series")], "math-2", "Lecture 29 — Taylor Series & Error Bounds.pdf", "file", "PDF · 1.6 MB",
         "KEY MACLAURIN SERIES\n\n• e^x = sum x^n / n!\n• sin(x) = sum (-1)^n x^(2n+1) / (2n+1)!\n• cos(x) = sum (-1)^n x^(2n) / (2n)!"),
        (mod_ids[("ds-30", "Week 15: Shortest Path & Graph Algorithms")], "ds-30", "dijkstra_astar.py — Graph Engine Reference", "code", "PY · 5.1 KB",
         "# CS 30 — Priority Queue Dijkstra Skeleton\nimport heapq\n\ndef shortest_path(graph, start, goal):\n    pq = [(0, start)]\n    dist = {start: 0}\n    while pq:\n        cost, u = heapq.heappop(pq)\n        if u == goal:\n            return cost\n        for v, w in graph[u]:\n            if cost + w < dist.get(v, float('inf')):\n                dist[v] = cost + w\n                heapq.heappush(pq, (cost + w, v))"),
        (mod_ids[("bio-10", "Week 15: CRISPR & Genomic Editing")], "bio-10", "CRISPR-Cas9 Protocol & Off-Target Scoring.pdf", "file", "PDF · 2.4 MB",
         "CRISPR-CAS9 GUIDE DESIGN PROTOCOL\n\n• Locate 5'-NGG-3' PAM sequence near target exon\n• Verify GC content between 40–60%\n• Run off-target mismatch score >= 85."),
    ]
    mi_ids = []
    for row in module_items:
        cur.execute(
            "INSERT INTO module_items (module_id, course_id, title, item_type, meta, content) VALUES (?, ?, ?, ?, ?, ?)",
            row,
        )
        mi_ids.append((cur.lastrowid, row[1]))

    for mid, cid in mi_ids[:4]:
        cur.execute("INSERT INTO module_item_completions (user_id, module_item_id, completed) VALUES (?, ?, 1)", (alex_id, mid))
    for mid, cid in mi_ids:
        if cid in ("cs-21", "ds-30", "bio-10"):
            cur.execute("INSERT OR IGNORE INTO module_item_completions (user_id, module_item_id, completed) VALUES (?, ?, 1)", (samira_id, mid))

    # 7. Announcements
    anns_seed = [
        ("cnt-55", "10 days left in the Fall term!", "Prof. Garrett Hayes", "GH", "#7C3AED", "Dec 3, 2026",
         "Hi everyone! All Module 13 Routing & Remote Access labs are due this Sunday at 11:59 PM. Double-check your lab screenshots before submitting.", 1),
        ("cs-21", "Final exam logistics & Room 1011 info", "Prof. Arthur Lindqvist", "AL", "#0D9488", "Dec 3, 2026",
         "The final exam will be held Wed Dec 9 from 11:20 AM – 12:35 PM in Room 1011. Classroom machines only, no personal laptops. Scratch paper and ISA reference sheets are provided.", 1),
        ("scholars", "End-of-Year Cultural Potluck & Study Night", "Maya Richardson", "MR", "#E11D48", "Nov 30, 2026",
         "Join the Scholars Village & STEM Transfer Club in the Student Center lounge for free coffee, food, and drop-in math/CS tutors from 4–8 PM!", 0),
        ("cnt-69", "NetLab maintenance window Saturday 2 AM – 4 AM", "Prof. Tariq Mansour", "TM", "#4F46E5", "Dec 1, 2026",
         "Campus IT is patching the NetLab hypervisor cluster Saturday 2:00–4:00 AM PST. Export your firewall running-configs before Friday night.", 0),
        ("math-2", "Extra Office Hours Before Homework 9 & Finals", "Prof. Claire Moreau", "CM", "#0284C7", "Dec 2, 2026",
         "Added extra drop-in office hours Thursday 2:00–4:30 PM and Friday 11:15 AM–12:45 PM in Science 202 for Taylor remainder bounds.", 0),
        ("ds-30", "Benchmark datasets posted for Lab 7 (A* Routing)", "Prof. Arthur Lindqvist", "AL", "#6366F1", "Dec 3, 2026",
         "The 10,000-node Bay Area road graph test suite is live in Modules. Compare node expansions between plain Dijkstra and Euclidean A*!", 1),
        ("bio-10", "BioLab 304 extended microscope & PCR hours", "Dr. Elena Morales", "EM", "#059669", "Dec 2, 2026",
         "Lab 304 will stay open until 7:30 PM Thursday and Friday for anyone finishing CRISPR gel imaging for Lab 9.", 0),
        ("cs-21", "Review session tonight at 5:00 PM in Room 1011", "Prof. Arthur Lindqvist", "AL", "#0D9488", "Dec 2, 2026",
         "We will walk through a complete practice final including linked list assembly routines and cache indexing.", 0),
    ]
    ann_ids = []
    for row in anns_seed:
        cur.execute(
            "INSERT INTO announcements (course_id, title, author, author_initials, author_color, posted_date, body, pinned) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            row,
        )
        ann_ids.append(cur.lastrowid)

    # Mark last announcement read for Alex, and two read for Samira
    cur.execute("INSERT INTO announcement_reads (user_id, announcement_id, is_read) VALUES (?, ?, 1)", (alex_id, ann_ids[-1]))
    cur.execute("INSERT INTO announcement_reads (user_id, announcement_id, is_read) VALUES (?, ?, 1)", (samira_id, ann_ids[2]))

    # 8. People directory
    people_seed = [
        (None, "Dr. Naomi Osei", "NO", "#E11D48", "nosei@luminacampus.edu", "scholars", "Teacher", "Mon/Wed 10 AM – 12 PM"),
        (None, "Maya Richardson", "MR", "#F43F5E", "mrichardson@luminacampus.edu", "scholars", "Instructional Assistant", "Daily 11 AM – 2 PM"),
        (None, "Prof. Tariq Mansour", "TM", "#4F46E5", "tmansour@luminacampus.edu", "cnt-69", "Teacher", "Mon/Wed 3:30 PM – 5 PM"),
        (None, "Prof. Claire Moreau", "CM", "#0284C7", "cmoreau@luminacampus.edu", "math-2", "Teacher", "Thu 2 PM – 4:30 PM"),
        (prof_id, "Prof. Arthur Lindqvist", "AL", "#0D9488", "alindqvist@luminacampus.edu", "cs-21", "Teacher", "Tue/Thu 1 PM – 2:30 PM"),
        (prof_id, "Prof. Arthur Lindqvist", "AL", "#6366F1", "alindqvist@luminacampus.edu", "ds-30", "Teacher", "Mon/Wed 1 PM – 2:30 PM"),
        (None, "Prof. Garrett Hayes", "GH", "#7C3AED", "ghayes@luminacampus.edu", "cnt-55", "Teacher", "Online by appointment"),
        (None, "Dr. Elena Morales", "EM", "#059669", "emorales@luminacampus.edu", "bio-10", "Teacher", "Tue/Thu 4:15 PM – 5:30 PM"),
        (None, "Devon Patel", "DP", "#10B981", "dpatel@luminacampus.edu", "cs-21", "Instructional Assistant", "Wed 4 PM – 6 PM (Lab 1011)"),
        (alex_id, "Alex Morgan", "AM", "#0EA5E9", "amorgan@luminacampus.edu", "cs-21", "Student", "Study Group"),
        (samira_id, "Samira Haddad", "SH", "#0D9488", "shaddad@luminacampus.edu", "cs-21", "Student", "Study Group"),
        (samira_id, "Samira Haddad", "SH", "#0D9488", "shaddad@luminacampus.edu", "ds-30", "Student", "Algorithms Peer Lead"),
        (None, "Jordan Kim", "JK", "#6366F1", "jkim@luminacampus.edu", "cnt-69", "Student", "NetLab Partner"),
        (None, "Priya Nair", "PN", "#F59E0B", "pnair@luminacampus.edu", "bio-10", "Student", "Lab Partner"),
    ]
    cur.executemany(
        "INSERT INTO people (user_id, name, initials, avatar_color, email, course_id, role, office_hours) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        people_seed,
    )

    # 9. Calendar Events (Course-wide + Personal per student)
    cal_events = [
        (None, "CS 21 Final Exam Review Session", "2026-12-04", "5:00 PM", "6:30 PM", "cs-21", "Room 1011", "Bring HW16 questions & practice exam packet.", "#0D9488"),
        (None, "Math 2 Drop-In Office Hours", "2026-12-03", "2:00 PM", "4:30 PM", "math-2", "Science Bldg 202", "Taylor remainder bound questions.", "#0284C7"),
        (alex_id, "NetLab Group Study: Firewall DMZ", "2026-12-07", "3:30 PM", "5:00 PM", "cnt-69", "Library Study Pod B", "Testing stateful ACLs with Jordan.", "#4F46E5"),
        (alex_id, "Winter/Spring Tuition Payment Deadline", "2026-12-04", "5:00 PM", "5:00 PM", None, "MyPortal Online", "Confirm Financial Aid or submit tuition.", "#E11D48"),
        (samira_id, "BioLab 304 Gel Electrophoresis Imaging", "2026-12-05", "1:30 PM", "3:00 PM", "bio-10", "BioLab 304", "Capture final CRISPR amplicon bands with Priya.", "#059669"),
        (prof_id, "Department Curriculum & Finals Grading Sync", "2026-12-08", "10:00 AM", "11:00 AM", None, "Faculty Lounge 200", "Coordinate room proctoring for Room 1011.", "#4F46E5"),
    ]
    cur.executemany(
        "INSERT INTO calendar_events (user_id, title, event_date, start_time, end_time, course_id, location, notes, color) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        cal_events,
    )

    # 10. Inbox Conversations (Real multi-user delivery!)
    def add_convo(course_id, subject, participants, updated_date, updated_sort, user_states, msgs):
        cur.execute(
            "INSERT INTO conversations (course_id, subject, participants, updated_date, updated_sort) VALUES (?, ?, ?, ?, ?)",
            (course_id, subject, participants, updated_date, updated_sort),
        )
        cid = cur.lastrowid
        for uid, folder, unread, starred in user_states:
            cur.execute(
                "INSERT INTO conversation_user_state (conversation_id, user_id, folder, is_unread, is_starred) VALUES (?, ?, ?, ?, ?)",
                (cid, uid, folder, unread, starred),
            )
        for suid, sender, sinit, scol, sat, body in msgs:
            cur.execute(
                "INSERT INTO conversation_messages (conversation_id, sender_user_id, sender, sender_initials, sender_color, sent_at, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (cid, suid, sender, sinit, scol, sat, body),
            )

    add_convo(
        "cs-21", "Question on HW16 linked list stack alignment", "Alex Morgan, Prof. Arthur Lindqvist",
        "Dec 3, 2026", "2026-12-03T16:40:00",
        [(alex_id, "inbox", 1, 1), (prof_id, "inbox", 0, 0)],
        [
            (alex_id, "Alex Morgan", "AM", "#0EA5E9", "Dec 3, 2026 · 3:10 PM", "Hi Prof. Lindqvist, when recursively traversing the linked list in HW16, should I save RBX before the base-case check?"),
            (prof_id, "Prof. Arthur Lindqvist", "AL", "#4F46E5", "Dec 3, 2026 · 4:40 PM", "Great question, Alex! Yes — save any callee-saved register in your prologue right after `push rbp`, or use an iterative loop in `rdi` so you don't touch callee-saved registers at all."),
        ],
    )
    add_convo(
        "math-2", "Canceled meeting & Midterm 3 review", "Prof. Claire Moreau, Alex Morgan",
        "Dec 2, 2026", "2026-12-02T15:30:00",
        [(alex_id, "inbox", 1, 1)],
        [
            (None, "Prof. Claire Moreau", "CM", "#0284C7", "Dec 2, 2026 · 3:30 PM", "Dear students, tomorrow's morning lab check-in is optional. I posted the Midterm 3 solution key in Modules and added extra Thursday office hours!"),
        ],
    )
    add_convo(
        "cnt-69", "Checking in on Lab 11 Snort rules", "Alex Morgan, Prof. Tariq Mansour",
        "Dec 1, 2026", "2026-12-01T14:05:00",
        [(alex_id, "inbox", 1, 0)],
        [
            (None, "Prof. Tariq Mansour", "TM", "#4F46E5", "Dec 1, 2026 · 1:15 PM", "Hi Alex, I noticed Lab 11 isn't submitted yet. Let me know if you want me to review your Snort rule syntax during office hours."),
        ],
    )
    add_convo(
        "ds-30", "HW6 DP Sequence Alignment submitted!", "Samira Haddad, Prof. Arthur Lindqvist",
        "Dec 2, 2026", "2026-12-02T21:45:00",
        [(samira_id, "sent", 0, 1), (prof_id, "inbox", 1, 1)],
        [
            (samira_id, "Samira Haddad", "SH", "#0D9488", "Dec 2, 2026 · 9:45 PM", "Hi Prof. Lindqvist! I just uploaded my HW6 Needleman-Wunsch implementation with the rolling two-row optimization. Would love your feedback on my tie-breaking heuristic when you grade it!"),
        ],
    )
    add_convo(
        "bio-10", "CRISPR guide RNA pair check before Lab 9", "Samira Haddad, Dr. Elena Morales",
        "Dec 3, 2026", "2026-12-03T11:20:00",
        [(samira_id, "inbox", 1, 0)],
        [
            (None, "Dr. Elena Morales", "EM", "#059669", "Dec 3, 2026 · 11:20 AM", "Hi Samira, both of your sgRNA candidates hit >91 off-target specificity scores! You're cleared to run the PCR gel in BioLab 304 this week."),
        ],
    )

    # 11. Studio Collections (Per-user My Library + Shared School Library)
    cur.execute("INSERT INTO studio_collections (owner_user_id, name, section, created_at) VALUES (NULL, 'Shared Library', 'shared', '2026-10-10')")
    shared_coll_id = cur.lastrowid

    alex_colls = create_default_user_studio(conn, alex_id)
    samira_colls = create_default_user_studio(conn, samira_id)
    prof_colls = create_default_user_studio(conn, prof_id)

    studio_items = [
        (alex_colls["homework"], alex_id, "CNT 69 — DMZ Firewall Walkthrough Draft", "04:48", "screen_capture", "#4F46E5", 3, "Dec 1, 2026",
         json.dumps([{"time": "00:45", "text": "Showing Outside -> DMZ HTTPS permit rule"}])),
        (samira_colls["homework"], samira_id, "BIO 10 — CRISPR Gel Electrophoresis Recap", "05:30", "screen_capture", "#059669", 4, "Dec 2, 2026",
         json.dumps([{"time": "01:15", "text": "Comparing control vs. edited amplicon bands"}])),
        (prof_colls["My Library"], prof_id, "CS 21 — Final Exam Review Walkthrough", "22:10", "lecture", "#0D9488", 18, "Dec 3, 2026",
         json.dumps([{"time": "05:00", "text": "Walking through linked-list pointer chasing"}])),
        (shared_coll_id, prof_id, "CS 21 — Stack Frames & GDB Debugging Deep Dive", "18:22", "lecture", "#0D9488", 47, "Nov 24, 2026",
         json.dumps([{"time": "03:12", "text": "Inspecting $rsp and $rbp with `info registers`"}])),
        (shared_coll_id, None, "Math 2 — Visualizing Taylor Polynomials", "12:15", "lecture", "#0284C7", 64, "Nov 28, 2026",
         json.dumps([{"time": "01:50", "text": "Higher-degree approximations of sin(x)"}])),
    ]
    cur.executemany(
        """
        INSERT INTO studio_media (collection_id, owner_user_id, title, duration, media_type, thumbnail_color, views, created_at, notes_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        studio_items,
    )

    # 12. Recent History (Per-user)
    history_seed = [
        (alex_id, "Pulse Class Chat", "SIERRA VALLEY COLLEGE", "chat", "chat", "cnt-69", "2026-12-03T19:40:00", "10 minutes ago"),
        (alex_id, "Course Grades", "COMPUTER SCIENCE 21 — ASSEMBLY & ARCHITECTURE", "grades", "course_grades", "cs-21", "2026-12-03T19:38:00", "12 minutes ago"),
        (alex_id, "HW16 — Linked List Traversal", "COMPUTER SCIENCE 21 — ASSEMBLY & ARCHITECTURE", "assignment", "assignment", str(aid_map["cs21-hw16"]), "2026-12-03T19:35:00", "15 minutes ago"),
        (samira_id, "Lab 9 — CRISPR Guide RNA Design", "CELL BIOLOGY & GENOMICS", "assignment", "assignment", str(aid_map["bio10-lab9"]), "2026-12-03T18:10:00", "1 hour ago"),
        (samira_id, "Course Grades", "DATA STRUCTURES & ALGORITHMS", "grades", "course_grades", "ds-30", "2026-12-03T17:20:00", "2 hours ago"),
        (prof_id, "CS 21 — Grading Queue", "COMPUTER SCIENCE 21 — ASSEMBLY & ARCHITECTURE", "grades", "course_grades", "cs-21", "2026-12-03T18:45:00", "30 minutes ago"),
    ]
    cur.executemany(
        "INSERT INTO history_entries (user_id, title, context, item_type, target_view, target_id, visited_at, relative_label) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        history_seed,
    )

    # 13. Pulse Chat Channels (Shared by course enrollment!)
    channels = [
        ("ch-cnt69", "cnt-69", "Computer Networking Technology 69", "CNT 69 · Sec A01", "#4F46E5", "Created Aug 23, 2026"),
        ("ch-cs21", "cs-21", "Computer Science 21 — Assembly", "CS 21 · Sec D01", "#0D9488", "Created Aug 24, 2026"),
        ("ch-cnt55", "cnt-55", "Windows Server & Cloud (CNT 55)", "CNT 55 · Fall 2026", "#7C3AED", "Created Aug 24, 2026"),
        ("ch-math2", "math-2", "Calculus II — Series & Integration", "MATH 2 · Sec 001", "#0284C7", "Created Aug 25, 2026"),
        ("ch-ds30", "ds-30", "Data Structures & Algorithms", "CS 30 · Sec B02", "#6366F1", "Created Aug 25, 2026"),
        ("ch-bio10", "bio-10", "Cell Biology & Genomics", "BIO 10 · Sec C01", "#059669", "Created Aug 25, 2026"),
    ]
    cur.executemany(
        "INSERT INTO chat_channels (id, course_id, name, short_code, color, created_label) VALUES (?, ?, ?, ?, ?, ?)",
        channels,
    )

    chat_msgs = [
        ("ch-cnt69", None, "Prof. Tariq Mansour", "TM", "#4F46E5", "Yesterday · 4:15 PM", "Welcome to Week 15! Drop any firewall ACL or DMZ routing questions right here."),
        ("ch-cnt69", None, "Jordan Kim", "JK", "#6366F1", "Today · 2:10 PM", "Anyone testing Lab 12 in NetLab tonight? My DMZ web server replies over HTTPS now!"),
        ("ch-cs21", prof_id, "Prof. Arthur Lindqvist", "AL", "#0D9488", "Today · 1:05 PM", "Reminder: check your `1130LL.asm` null pointer check before dereferencing `[rdi + 8]`!"),
        ("ch-cs21", samira_id, "Samira Haddad", "SH", "#0D9488", "Today · 3:42 PM", "Just submitted HW16! Is everyone heading to tomorrow's 5 PM review session in Room 1011?"),
        ("ch-ds30", prof_id, "Prof. Arthur Lindqvist", "AL", "#6366F1", "Today · 12:20 PM", "Hint for Lab 7: make sure your A* heuristic is admissible (Euclidean distance / max speed)."),
        ("ch-bio10", None, "Priya Nair", "PN", "#F59E0B", "Today · 2:55 PM", "BioLab 304 gel imager is free right now if anyone wants to photograph Lab 9 plates!"),
        ("ch-math2", samira_id, "Samira Haddad", "SH", "#0EA5E9", "Today · 11:18 AM", "Problem 14 on HW9 uses the alternating series estimation theorem — super clean once you spot it!"),
    ]
    cur.executemany(
        "INSERT INTO chat_messages (channel_id, sender_user_id, sender, sender_initials, sender_color, sent_at, body) VALUES (?, ?, ?, ?, ?, ?, ?)",
        chat_msgs,
    )

    # Seed unread counts per user
    for ch_id, uid, unread in [
        ("ch-cnt69", alex_id, 1), ("ch-cs21", alex_id, 2),
        ("ch-ds30", samira_id, 1), ("ch-bio10", samira_id, 1),
        ("ch-cs21", prof_id, 1),
    ]:
        cur.execute("INSERT INTO chat_user_state (channel_id, user_id, unread_count, muted) VALUES (?, ?, ?, 0)", (ch_id, uid, unread))

    # 14. Release Notes
    notes = [
        ("Lumina 2.5 — Multi-User School Accounts & Live SpeedGrader", "Dec 3, 2026", "Individual student login, isolated boards, and live Instructor grading.", "Every student signs in with their school credentials to access only their own courses, grades, and inbox.", 1),
        ("Lumina 2.4 — Redesigned Dashboard & GPA Pulse", "Dec 1, 2026", "Unified Course work KPIs, What-If grade simulator, and Ctrl+K command search.", "Explore live assignment filtering, grade privacy toggles, and customizable color palettes.", 1),
        ("Calendar Agenda & .ics Feed Export", "Nov 18, 2026", "Month, Week, and Agenda views with one-click calendar subscription.", "Sync your personal & course deadlines with Apple, Google, or Outlook Calendar.", 1),
        ("Accessibility Refresh", "Oct 21, 2026", "High-Contrast WCAG mode and Dyslexia-Friendly font controls.", "Saved individually per student account.", 0),
    ]
    cur.executemany(
        "INSERT INTO release_notes (title, date_label, summary, details, is_new_default) VALUES (?, ?, ?, ?, ?)",
        notes,
    )

    conn.commit()


def init_db(force_reset: bool = False) -> None:
    if force_reset and DB_PATH.exists():
        DB_PATH.unlink()
    elif DB_PATH.exists():
        # Auto-upgrade v1 single-user DB to v2 multi-user schema cleanly
        conn = get_connection()
        try:
            row = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'").fetchone()
            ver = None
            if row:
                vrow = conn.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()
                ver = int(vrow["value"]) if vrow else None
        except Exception:
            ver = None
        finally:
            conn.close()
        if ver != SCHEMA_VERSION:
            DB_PATH.unlink()

    conn = get_connection()
    try:
        conn.executescript(SCHEMA_SQL)
        count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if count == 0:
            seed_database(conn)
    finally:
        conn.close()


def create_session(conn: sqlite3.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now()
    expires = now + timedelta(days=7)
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, now.isoformat(timespec="seconds"), expires.isoformat(timespec="seconds")),
    )
    conn.commit()
    return token


def get_user_by_session(conn: sqlite3.Connection, token: str | None) -> dict[str, Any] | None:
    if not token:
        return None
    row = conn.execute(
        """
        SELECT u.*
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND s.expires_at > ?
        """,
        (token, datetime.now().isoformat(timespec="seconds")),
    ).fetchone()
    return dict(row) if row else None


def rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]


if __name__ == "__main__":
    init_db(force_reset=True)
    print(f"Lumina multi-user database initialized at {DB_PATH}")
