/**
 * Lumina LMS — Studio Media Library View (Collections, Empty State, Upload/Record, Interactive Video Notes)
 */

import { esc } from "../api.js";
import { ICONS, studioEmptySVG } from "../icons.js";

export function renderStudioView(ctx) {
  const { state, ui } = ctx;
  const subTab = ui.studioSubTab || "library";
  const sortBy = ui.studioSort || "recent";
  const search = (ui.studioSearch || "").toLowerCase();

  const collections = state.studio_collections || [];
  const activeCollId = ui.studioCollectionId || (collections[0] ? collections[0].id : 1);
  const activeColl = collections.find((c) => c.id === activeCollId) || collections[0];

  const myLib = collections.find((c) => c.section === "my_library");
  const subColls = collections.filter((c) => c.section === "my_library_sub");
  const sharedColl = collections.find((c) => c.section === "shared");
  const archiveColl = collections.find((c) => c.section === "archive");

  let items = (state.studio_media || []).filter((m) => m.collection_id === activeCollId);
  if (search) {
    items = items.filter((m) => m.title.toLowerCase().includes(search));
  }
  if (sortBy === "alpha") {
    items = [...items].sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortBy === "views") {
    items = [...items].sort((a, b) => (b.views || 0) - (a.views || 0));
  }

  const subbar = `
    <div class="studio-subbar">
      <div style="display:flex;align-items:center;gap:8px;color:var(--accent);font-weight:800;">
        ${ICONS.studio} <span>Lumina Studio</span>
      </div>
      <div style="display:flex;gap:4px;height:100%;">
        <button class="sub-tab ${subTab === "library" ? "active" : ""}" data-action="studio-subtab" data-tab="library" style="padding:0 14px;">My Library</button>
        <button class="sub-tab ${subTab === "settings" ? "active" : ""}" data-action="studio-subtab" data-tab="settings" style="padding:0 14px;">Settings</button>
      </div>
    </div>
  `;

  if (subTab === "settings") {
    return `
      <div class="studio-shell">
        ${subbar}
        <div class="studio-main">
          <div class="card" style="max-width:680px;">
            <h2 class="card-title" style="margin-bottom:14px;">Studio Recording &amp; Caption Settings</h2>
            <div style="display:flex;flex-direction:column;gap:16px;">
              <label class="switch-wrap" style="justify-content:space-between;">
                <span>Auto-generate closed captions for uploaded lecture clips</span>
                <button type="button" class="switch on" data-action="toast-link" data-label="Auto-captioning enabled"></button>
              </label>
              <label class="switch-wrap" style="justify-content:space-between;">
                <span>Allow classmates to leave timestamped comments on shared videos</span>
                <button type="button" class="switch on" data-action="toast-link" data-label="Timestamped comments enabled"></button>
              </label>
              <label class="switch-wrap" style="justify-content:space-between;">
                <span>Default screen capture quality: 1080p HD (60 fps)</span>
                <span class="badge badge-accent">1080p HD</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const galleryHtml = items.length
    ? `
      <div class="media-grid">
        ${items
          .map(
            (m) => `
          <article class="media-card">
            <div class="media-thumb" style="background:linear-gradient(135deg, ${m.thumbnail_color}, #0f172a);" data-action="open-media-player" data-id="${m.id}">
              <div class="media-play-btn">${ICONS.play}</div>
              <span class="media-duration">${esc(m.duration)}</span>
            </div>
            <div style="padding:14px;">
              <div style="font-weight:800;font-size:14px;margin-bottom:4px;cursor:pointer;" data-action="open-media-player" data-id="${m.id}">${esc(m.title)}</div>
              <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;justify-content:space-between;">
                <span>${esc(m.created_at)} · ${m.views} views</span>
                <span class="badge badge-muted">${(m.notes || []).length} notes</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:10px;border-top:1px solid var(--border-subtle);">
                <button class="btn btn-sm btn-soft" data-action="open-media-player" data-id="${m.id}">Watch &amp; Notes</button>
                <button class="btn btn-sm btn-ghost" data-action="delete-studio-media" data-id="${m.id}" title="Delete">${ICONS.trash}</button>
              </div>
            </div>
          </article>
        `
          )
          .join("")}
      </div>
    `
    : `
      <div class="studio-empty">
        ${studioEmptySVG()}
        <h3 style="margin:14px 0 6px;font-size:18px;font-weight:800;">Nothing here yet!</h3>
        <p style="margin:0 0 18px;color:var(--text-muted);max-width:340px;">Add recorded screen walkthroughs, uploaded lab videos, or study clips to <strong>${esc(activeColl?.name || "My Library")}</strong>.</p>
        <button class="btn btn-primary" data-action="open-add-media-modal" data-collection-id="${activeCollId}">
          ${ICONS.plus} Add Videos
        </button>
      </div>
    `;

  return `
    <div class="studio-shell">
      ${subbar}
      <div class="studio-main">
        <div class="studio-header">
          <h1 style="margin:0;font-size:26px;font-weight:800;letter-spacing:-0.02em;">${esc(activeColl?.name || "My Library")}</h1>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <input class="input" type="search" style="width:220px;" placeholder="Search media..." value="${esc(ui.studioSearch || "")}" data-action="studio-search" />
            <button class="btn btn-primary" data-action="open-add-media-modal" data-collection-id="${activeCollId}">
              ${ICONS.plus} Create / Upload
            </button>
          </div>
        </div>

        <div class="studio-grid-layout">
          <aside>
            <label class="field-label" for="studio-sort">Sort Collections by</label>
            <select id="studio-sort" class="select" style="margin-bottom:14px;" data-action="studio-sort">
              <option value="recent" ${sortBy === "recent" ? "selected" : ""}>Date: Most recent on top</option>
              <option value="alpha" ${sortBy === "alpha" ? "selected" : ""}>Name: A to Z</option>
              <option value="views" ${sortBy === "views" ? "selected" : ""}>Most viewed</option>
            </select>

            ${
              myLib
                ? `
              <div class="collection-item ${activeCollId === myLib.id ? "active" : ""}" data-action="studio-select-coll" data-id="${myLib.id}">
                <span style="display:flex;align-items:center;gap:8px;">${ICONS.folder} ${esc(myLib.name)}</span>
                <button class="btn btn-ghost btn-icon" style="width:24px;height:24px;color:inherit;" data-action="open-new-collection-modal" title="New collection">${ICONS.plus}</button>
              </div>`
                : ""
            }
            ${subColls
              .map(
                (sc) => `
              <button class="collection-item collection-sub ${activeCollId === sc.id ? "active" : ""}" data-action="studio-select-coll" data-id="${sc.id}">
                <span>${esc(sc.name)}</span>
                <span style="font-size:11px;opacity:0.75;">${state.studio_media.filter((m) => m.collection_id === sc.id).length}</span>
              </button>
            `
              )
              .join("")}
            ${
              sharedColl
                ? `
              <button class="collection-item ${activeCollId === sharedColl.id ? "active" : ""}" data-action="studio-select-coll" data-id="${sharedColl.id}" style="margin-top:6px;">
                <span style="display:flex;align-items:center;gap:8px;">${ICONS.users} ${esc(sharedColl.name)}</span>
                <span style="font-size:11px;opacity:0.75;">${state.studio_media.filter((m) => m.collection_id === sharedColl.id).length}</span>
              </button>`
                : ""
            }
            ${
              archiveColl
                ? `
              <button class="collection-item ${activeCollId === archiveColl.id ? "active" : ""}" data-action="studio-select-coll" data-id="${archiveColl.id}">
                <span style="display:flex;align-items:center;gap:8px;">${ICONS.archive} ${esc(archiveColl.name)}</span>
                <span style="font-size:11px;opacity:0.75;">${state.studio_media.filter((m) => m.collection_id === archiveColl.id).length}</span>
              </button>`
                : ""
            }
          </aside>

          <div style="min-width:0;">
            <div class="studio-crumb">
              <span>${esc(activeColl?.name || "My Library")}</span>
              <span class="badge badge-muted">${items.length} ${items.length === 1 ? "video" : "videos"}</span>
            </div>
            ${galleryHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}
