# Lumina — Multi-User School Learning Hub

**Lumina** is a modern, full-stack student & faculty Learning Management System (LMS) with per-student account isolation, PBKDF2 password hashing, HTTP-only session cookies, an interactive What-If Grade Calculator, live Instructor SpeedGrader, synced Calendar (`.ics`), Inbox messaging, Studio media library, and Pulse course chat — built with **zero external dependencies** (Python 3 + SQLite + modular ES6 frontend).

---

## Quick Start (Run in 10 Seconds)

Requires only **Python 3.10+** (no `pip install` or `npm install` needed):

```bash
python3 backend/server.py
```

Once the server is running locally, open **`http://127.0.0.1:8910`** in your browser.

---

## Reviewer Demo Accounts

Click any **1-Click Demo Account** card on the Sign-In screen (or enter credentials manually):

| Role | Name | Username | Password | What to Review |
| :--- | :--- | :--- | :--- | :--- |
| **Student 1** | Alex Morgan | `amorgan` | `lumina2026` | 7 courses (`CNT 69`, `CS 21`, `CNT 55`, `MATH 2`, `CS 1`, `ENG 121A`, Scholars), Indigo theme, 3.91 GPA, Course work KPIs, What-If Gradebook |
| **Student 2** | Samira Haddad | `shaddad` | `lumina2026` | Different schedule (`CS 21`, `DS 30`, `BIO 10`, `MATH 2`, `ENG 121A`, Scholars), Emerald Teal theme, separate inbox, calendar & grades |
| **Instructor** | Prof. Arthur Lindqvist | `alindqvist` | `faculty2026` | Faculty Dashboard for `CS 21` & `DS 30`, live **SpeedGrader Queue**, `+ Publish Assignment`, `+ Post Announcement` |

### Suggested 2-Minute Reviewer Walkthrough
1. Sign in as **Alex Morgan** (`amorgan` / `lumina2026`): inspect the Modern Dashboard, toggle **Switch to old dashboard view**, click **HW16** to submit work, test the **What-If Gradebook** in CS 21, explore **Calendar** (Month / Week / Agenda), **Inbox**, **Studio**, **Pulse Chat**, and **Dark Mode / High Contrast / Dyslexia Font** in **Account**.
2. Click **Switch User** in the top bar and sign in as **Samira Haddad** (`shaddad` / `lumina2026`): notice completely isolated courses (`BIO 10`, `DS 30`), separate grades, separate Teal accent theme, and separate Inbox threads.
3. Click **Switch User** and sign in as **Prof. Arthur Lindqvist** (`alindqvist` / `faculty2026`): open **SpeedGrader**, grade Samira's or Alex's **HW16** with feedback, then switch back to the student account to see the new grade and feedback appear live!
4. Try the **Create Student Account** tab on the Sign-In screen to register your own student board from scratch.

---

## Deploying Online (Share a Public Link)

### Option A — Deploy to Render (Free Blueprint)
1. Push this folder to a GitHub repository.
2. Go to [render.com](https://render.com) → **New → Blueprint** and select your repo (`render.yaml` + `Dockerfile` are already included).
3. Share the generated `https://lumina-lms.onrender.com` URL with your reviewer.

### Option B — Docker
```bash
docker build -t lumina-lms .
docker run -p 8910:8910 lumina-lms
```

---

## Architecture Notes for School Production Rollout
- **Authentication**: Salted PBKDF2-SHA256 (`120,000` rounds) + `HttpOnly; SameSite=Lax` session cookies. Ready to connect Microsoft Entra ID / Google Workspace / Okta via OIDC or SAML 2.0.
- **Data Isolation**: Every API endpoint validates the active session and scopes queries by `user_id` and `enrollments`.
- **Health Check**: `GET /health` returns `200 OK` JSON.
