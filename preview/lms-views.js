/* =============================================================================
   DOM-76 · Saved views menu  [GLB-01 · Data Table Pattern]
   -----------------------------------------------------------------------------
   The toolbar segment's eye button: name the table state you arranged, come back
   to it later. Built first inside `course-listing.html`; extracted here so
   `OBJ-01`, `ASM-01`, `QBK-01` and `ILT-01` share one implementation rather than
   four drifting copies (master reference §15.1).

   A view is the page's whole *read-state* — search term, active filters, sort key
   and direction, hidden columns, density, page size, and whatever scope the page
   itself owns (a folder on `CRS-01`/`OBJ-01`/`ASM-01`, a category on `QBK-01`, a
   time range on `ILT-01`). Those differ per page, so this module never reaches
   into its host: the host hands it a `capture` / `apply` pair and keeps ownership
   of its own variables.

   Rules it holds so callers do not have to:

   - **Pinned views sort to the top**, and show their row actions without hover so
     the pin is visible as a state, not only as a control.
   - **"Update current view" only appears when a view is active.** Saving over
     nothing is not a thing a user can mean.
   - **Reset is a listed action, not a hidden gesture.** `resetLabel` names it in
     the page's own nouns — "See all courses", "See all sessions".
   - **The baseline is captured at `init()`**, before the user has touched
     anything, so "see all" restores the page's real defaults rather than a
     hard-coded guess about them.
   - **Persistence is localStorage under a page-specific `key`.** Views are a user
     arrangement, not record data — there is no `saved_view` table (§15.1 🚩).

   Usage:
     LMSViews.init({
       key: 'lms.views.obj.v1',
       resetLabel: 'See all learning objects',
       capture: () => ({ search: searchTerm, filters: activeFilters, … }),
       apply:   v => { searchTerm = v.search || ''; …; renderTable(); },
     });

   `capture` must return a JSON-serialisable snapshot; the module deep-clones it,
   so the host may hand back live objects. `apply` receives a clone and is
   responsible for every re-render the restored state implies.
   ============================================================================= */

window.LMSViews = (function () {
  'use strict';

  const ICONS = {
    pin:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M9 10.8V4h6v6.8l2 3.2H7l2-3.2Z"/></svg>',
    edit:  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  };

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const clone = v => JSON.parse(JSON.stringify(v));

  function init(cfg) {
    const btn  = document.getElementById(cfg.btn  || 'viewsBtn');
    const menu = document.getElementById(cfg.menu || 'viewsMenu');
    const seg  = document.getElementById(cfg.seg  || 'tbSeg');
    if (!btn || !menu) return null;

    const KEY = cfg.key;
    const resetLabel = cfg.resetLabel || 'See all';

    /* The page's pristine state, read once before the user has changed anything.
       `defaults` lets a host override it where init has to run late. */
    const baseline = clone(cfg.defaults !== undefined ? cfg.defaults : cfg.capture());

    let views = [];
    let activeId = null;
    /* Naming happens INSIDE the menu. It was `prompt()` — ported from `CRS-01`
       for parity — and the embedded preview blocks `prompt()` outright, so Save
       and Rename threw and did nothing. An inline field is also simply better: a
       modal dialog for one word, over a menu that is already open, is a second
       surface for no reason.

       `null` = not naming; `'new'` = the save-as row; otherwise a view id being
       renamed. */
    let naming = null;

    function load() {
      try { views = JSON.parse(localStorage.getItem(KEY)) || []; }
      catch { views = []; }
      if (!Array.isArray(views)) views = [];
    }
    function persist() {
      try { localStorage.setItem(KEY, JSON.stringify(views)); } catch {}
    }
    const find = id => views.find(v => v.id === id);

    function focusName() {
      const box = menu.querySelector('[data-name-input]');
      if (box) { box.focus(); box.select(); }
    }

    function commitName() {
      const box = menu.querySelector('[data-name-input]');
      const name = box ? box.value.trim() : '';
      if (!name) { focusName(); return; }
      if (naming === 'new') {
        const v = { id: 'view_' + Date.now(), name, pinned: false, state: clone(cfg.capture()) };
        views.push(v);
        activeId = v.id;
      } else {
        const v = find(naming);
        if (v) { v.name = name; }
      }
      naming = null;
      persist();
      render();
    }

    /* One field, two jobs — new and rename differ only in the label and the
       starting value. */
    function nameRowHtml(value, label) {
      return `<div class="views-name">
          <label class="views-name__label">${esc(label)}</label>
          <div class="views-name__row">
            <input class="sds-input" type="text" data-name-input value="${esc(value || '')}"
                   placeholder="e.g. Compliance, past due" aria-label="${esc(label)}">
            <button type="button" class="views-name__ok" data-name-ok>Save</button>
          </div>
          <button type="button" class="views-name__cancel" data-name-cancel>Cancel</button>
        </div>`;
    }

    function render() {
      if (naming === 'new') { menu.innerHTML = nameRowHtml('', 'Name this view'); return; }
      if (naming) {
        const v = find(naming);
        if (v) { menu.innerHTML = nameRowHtml(v.name, 'Rename view'); return; }
        naming = null;
      }
      const list = [...views].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
      let html = '';
      if (list.length) {
        html += `<div class="views-menu-head">Saved views (${list.length})</div><div class="views-menu-list">`;
        html += list.map(v => `<div class="views-menu-item${v.pinned ? ' is-pinned' : ''}${v.id === activeId ? ' is-active' : ''}" data-apply-view="${v.id}" data-tooltip="Apply this view">
        <span class="views-menu-item__name">${esc(v.name)}</span>
        <span class="views-menu-item__acts">
          <button type="button" class="views-act${v.pinned ? ' is-on' : ''}" data-pin-view="${v.id}" aria-label="${v.pinned ? 'Unpin' : 'Pin to top'}" data-tooltip="${v.pinned ? 'Unpin' : 'Pin to top'}">${ICONS.pin}</button>
          <button type="button" class="views-act" data-rename-view="${v.id}" aria-label="Rename view" data-tooltip="Rename view">${ICONS.edit}</button>
          <button type="button" class="views-act" data-delete-view="${v.id}" aria-label="Delete view" data-tooltip="Delete view">${ICONS.trash}</button>
        </span></div>`).join('');
        html += '</div><div class="views-menu-div"></div>';
        if (activeId) html += '<button type="button" class="views-menu-action" data-update-view>Update current view</button>';
      } else {
        html += '<div class="views-menu-head">No saved views yet</div>';
      }
      html += '<button type="button" class="views-menu-action" data-save-view>Save as new view</button>';
      html += `<button type="button" class="views-menu-action" data-reset-view>${esc(resetLabel)}</button>`;
      menu.innerHTML = html;
    }

    function setOpen(open) {
      if (!open) { naming = null; }
      menu.hidden = !open;
      if (seg) seg.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open) render();
    }

    btn.addEventListener('click', e => { e.stopPropagation(); setOpen(menu.hidden); });

    menu.addEventListener('click', e => {
      e.stopPropagation();

      const pin = e.target.closest('[data-pin-view]');
      if (pin) {
        const v = find(pin.dataset.pinView);
        if (v) { v.pinned = !v.pinned; persist(); }
        render(); return;
      }

      const ren = e.target.closest('[data-rename-view]');
      if (ren) { naming = ren.dataset.renameView; render(); focusName(); return; }

      /* Commit and cancel for both naming modes. */
      const ok = e.target.closest('[data-name-ok]');
      if (ok) { commitName(); return; }
      if (e.target.closest('[data-name-cancel]')) { naming = null; render(); return; }

      const del = e.target.closest('[data-delete-view]');
      if (del) {
        const id = del.dataset.deleteView;
        views = views.filter(v => v.id !== id);
        if (activeId === id) activeId = null;
        persist(); render(); return;
      }

      if (e.target.closest('[data-save-view]')) {
        /* The state is captured on COMMIT, not now: the menu is open over the
           table and nothing about it can change while the admin types, but
           capturing late is the honest order. */
        naming = 'new'; render(); focusName(); return;
      }

      if (e.target.closest('[data-update-view]')) {
        const v = find(activeId);
        if (v) { v.state = clone(cfg.capture()); persist(); }
        setOpen(false); return;
      }

      if (e.target.closest('[data-reset-view]')) {
        activeId = null;
        cfg.apply(clone(baseline));
        setOpen(false); return;
      }

      const use = e.target.closest('[data-apply-view]');
      if (use) {
        const v = find(use.dataset.applyView);
        if (v) { activeId = v.id; cfg.apply(clone(v.state)); }
        setOpen(false); return;
      }
    });

    menu.addEventListener('keydown', e => {
      if (!e.target.closest('[data-name-input]')) { return; }
      if (e.key === 'Enter') { e.preventDefault(); commitName(); }
      /* Escape returns to the menu rather than closing the whole thing — the
         admin cancelled a name, not the menu they opened to get here. */
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); naming = null; render(); }
    });

    /* Scoped to the segment, not the button: the menu is a child of `.tb-seg`,
       so anything outside it is genuinely outside. */
    document.addEventListener('click', e => {
      if (seg && seg.contains(e.target)) return;
      if (menu.contains(e.target)) return;
      setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); }
    });

    load();
    setOpen(false);

    return {
      open:   () => setOpen(true),
      close:  () => setOpen(false),
      isOpen: () => !menu.hidden,
      active: () => activeId,
      /* The host clears `activeId` when the user edits the table by hand — a
         view that no longer matches what is on screen should not read as active.
         Optional: `CRS-01` shipped without it, so nothing calls this yet. */
      clearActive: () => { activeId = null; if (!menu.hidden) render(); },
    };
  }

  return { init };
})();
