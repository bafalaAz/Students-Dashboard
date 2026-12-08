/**
 * Lumina LMS — School Sign-In & Student Self-Registration View
 */

import { esc } from "../api.js";
import { ICONS } from "../icons.js";

export function renderAuthScreen(authInfo, ui) {
  const tab = ui.authTab || "login";
  const err = ui.authError || "";
  const demos = authInfo?.demo_accounts || [];
  const courses = authInfo?.available_courses || [];
  const defaultEnrolled = new Set(["cs-21", "math-2", "ds-30", "scholars"]);

  return `
    <div class="auth-layout">
      <!-- Left Institutional Brand Panel (African Woven Geometric Heritage Backdrop) -->
      <section class="auth-hero">
        <!-- Subtle decorative Savanna Sun & Woven Diamond watermark -->
        <svg style="position:absolute;right:-58px;top:-48px;width:260px;height:260px;opacity:0.14;pointer-events:none;" viewBox="0 0 200 200" fill="none">
          <polygon points="100,12 188,100 100,188 12,100" stroke="#EA7E1B" stroke-width="5"/>
          <polygon points="100,36 164,100 100,164 36,100" stroke="#0D8A8A" stroke-width="5"/>
          <circle cx="100" cy="100" r="28" fill="#F5B041"/>
        </svg>
        <div class="auth-hero-inner">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:34px;">
            <div class="rail-brand-mark" style="width:56px;height:56px;border-radius:16px;">${ICONS.luminaLogo}</div>
            <div>
              <div style="font-size:26px;font-weight:800;letter-spacing:-0.02em;color:#fff;line-height:1.1;">Lumina</div>
              <div style="font-size:12.5px;color:#f5d5a8;font-weight:600;">${esc(authInfo?.campus || "Sierra Valley College")} · Student Hub</div>
            </div>
          </div>

          <h1 class="auth-headline">Your school portal, rebuilt for focus and clarity.</h1>
          <p class="auth-lead">
            Sign in with your school username and password to access your private course board, live What-If grade calculator, synced calendar, studio library, and Pulse course chat.
          </p>

          <div class="auth-feature-list">
            <div class="auth-feature">
              <div class="auth-feature-icon">${ICONS.award}</div>
              <div>
                <div class="auth-feature-title">Private Per-Student Boards</div>
                <div class="auth-feature-desc">Every student sees only their enrolled courses, submissions, grades, and messages.</div>
              </div>
            </div>
            <div class="auth-feature">
              <div class="auth-feature-icon">${ICONS.sliders}</div>
              <div>
                <div class="auth-feature-title">Live Faculty SpeedGrader</div>
                <div class="auth-feature-desc">Instructors grade submissions and post announcements that update students' boards in real time.</div>
              </div>
            </div>
            <div class="auth-feature">
              <div class="auth-feature-icon">${ICONS.chat}</div>
              <div>
                <div class="auth-feature-title">School SSO &amp; Accessibility Ready</div>
                <div class="auth-feature-desc">Built with PBKDF2 password security, HTTP-only sessions, Dark Mode, High Contrast, and Dyslexia-Friendly font controls.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Right Interactive Auth Card -->
      <section class="auth-panel">
        <div class="auth-card">
          <div class="sub-tabs" style="margin-bottom:20px;">
            <button class="sub-tab ${tab === "login" ? "active" : ""}" data-action="auth-tab" data-tab="login">School Sign In</button>
            <button class="sub-tab ${tab === "register" ? "active" : ""}" data-action="auth-tab" data-tab="register">Create Student Account</button>
          </div>

          ${
            err
              ? `<div style="padding:11px 14px;border-radius:10px;background:var(--danger-soft);border:1px solid var(--danger-border);color:var(--danger);font-size:13px;font-weight:700;margin-bottom:16px;">${esc(err)}</div>`
              : ""
          }

          ${
            tab === "login"
              ? `
            <form data-action="auth-login-form" style="display:flex;flex-direction:column;gap:14px;">
              <div>
                <label class="field-label" for="login-ident">School Username or Email</label>
                <input id="login-ident" class="input" name="identifier" required placeholder="e.g. amorgan or amorgan@luminacampus.edu" value="${esc(ui.loginPrefill || "")}" autocomplete="username" />
              </div>
              <div>
                <label class="field-label" for="login-pw">Password</label>
                <input id="login-pw" class="input" type="password" name="password" required placeholder="Enter your password" autocomplete="current-password" />
              </div>
              <button class="btn btn-primary" type="submit" style="height:42px;font-size:14px;margin-top:4px;">Sign In to Lumina</button>
            </form>

            <div class="auth-divider"><span>OR SCHOOL SINGLE SIGN-ON</span></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:22px;">
              <button class="btn" type="button" data-action="toast-link" data-label="Microsoft Entra ID (OIDC/SAML) ready for school IT tenant configuration">Microsoft School ID</button>
              <button class="btn" type="button" data-action="toast-link" data-label="Google Workspace for Education SSO ready for school domain linking">Google Workspace</button>
            </div>

            <div style="padding-top:16px;border-top:1px solid var(--border-subtle);">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                <span style="font-size:11.5px;font-weight:800;letter-spacing:0.06em;color:var(--text-muted);">REVIEWER 1-CLICK DEMO ACCOUNTS</span>
                <span class="badge badge-accent">Live Multi-User</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:9px;">
                ${demos
                  .map(
                    (d) => `
                  <button
                    type="button"
                    class="demo-acct-btn"
                    data-action="auth-demo-login"
                    data-username="${esc(d.username)}"
                    data-password="${esc(d.password_hint)}"
                  >
                    <div class="avatar" style="width:36px;height:36px;background:${d.avatar_color};font-size:12px;">${esc(d.avatar_initials)}</div>
                    <div style="flex:1;min-width:0;text-align:left;">
                      <div style="display:flex;align-items:center;gap:6px;">
                        <strong style="font-size:13.5px;">${esc(d.name)}</strong>
                        <span class="badge ${d.role === "instructor" ? "badge-warning" : "badge-success"}" style="font-size:10px;text-transform:uppercase;">${esc(d.role)}</span>
                      </div>
                      <div style="font-size:11.5px;color:var(--text-muted);">${esc(d.summary)}</div>
                      <div style="font-size:11px;font-family:var(--font-mono);color:var(--text-secondary);margin-top:2px;">${esc(d.username)} / ${esc(d.password_hint)}</div>
                    </div>
                    <span style="color:var(--accent);font-weight:700;font-size:12px;">Sign in →</span>
                  </button>
                `
                  )
                  .join("")}
              </div>
            </div>
          `
              : `
            <form data-action="auth-register-form" style="display:flex;flex-direction:column;gap:12px;">
              <div class="filter-row" style="margin-bottom:0;">
                <div>
                  <label class="field-label">Full Name</label>
                  <input class="input" name="name" required placeholder="e.g. Jordan Rivera" />
                </div>
                <div>
                  <label class="field-label">Username</label>
                  <input class="input" name="username" required placeholder="e.g. jrivera" />
                </div>
              </div>
              <div class="filter-row" style="margin-bottom:0;">
                <div>
                  <label class="field-label">School Email</label>
                  <input class="input" type="email" name="email" required placeholder="jrivera@luminacampus.edu" />
                </div>
                <div>
                  <label class="field-label">Password (6+ chars)</label>
                  <input class="input" type="password" name="password" minlength="6" required placeholder="Create password" />
                </div>
              </div>
              <div>
                <label class="field-label">Major / Program</label>
                <input class="input" name="major" value="Computer Science" />
              </div>
              <div>
                <label class="field-label">Select Courses to Enroll In</label>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;max-height:165px;overflow-y:auto;padding:8px;border:1px solid var(--border-subtle);border-radius:10px;background:var(--bg-surface-subtle);">
                  ${courses
                    .map(
                      (c) => `
                    <label style="display:flex;align-items:center;gap:7px;font-size:12px;font-weight:600;cursor:pointer;">
                      <input type="checkbox" name="course_ids" value="${esc(c.id)}" ${defaultEnrolled.has(c.id) ? "checked" : ""} />
                      <span style="width:8px;height:8px;border-radius:50%;background:${c.color};flex-shrink:0;"></span>
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(c.code.split("·")[0].trim())} — ${esc(c.title)}</span>
                    </label>
                  `
                    )
                    .join("")}
                </div>
              </div>
              <button class="btn btn-primary" type="submit" style="height:42px;font-size:14px;margin-top:4px;">Create My Student Board</button>
            </form>
          `
          }
        </div>
      </section>
    </div>
  `;
}
