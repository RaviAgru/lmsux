/* =============================================================================
   CAT-01 · Catalog — the list of catalogs   ·   `catalogue.js`
   -----------------------------------------------------------------------------
   REBUILT 2026-12-08 to `[CAT-PRD]` (master reference §7.8, §12.305). A table
   of catalogs, `ASG-01`'s furniture over `GLB-42`'s records.

   COLUMNS (D-18, reshaped by owner call 2026-12-08) — Catalog (name, Catalog
   ID under it) · Description (one line, truncated) · Created by · Created on ·
   Admins with access (`GLB-34` pile; the PRD's Admin visibility, read-only;
   header renamed from *People with access*, owner call 2026-12-09) ·
   Audience (User Assignment names, `+N`, headcount under them) · Courses · ⋮.
   Optional, off by default: Last modified (a date, never relative). Rows sort
   by name.

   AUDIENCE (CFG-10) — the sub-line is the background job's de-duplicated
   headcount (`reach.count`), never a sum taken here:
     —        no User Assignments yet (EC-05)
     0 + ⚠    User Assignments set, but nobody in them right now (EC-23)
     muted    the catalog has no courses, so learners do not see it (EC-04)
   Hover reads *N employees (x% of your workforce) across N User Assignments*,
   plus *Updating* while the job runs (EC-32) or *Count as of …* otherwise.

   FILTERS (CFG-13) — *Contains course* and *Created by*, each a searchable
   multi-select dropdown (`DOM-75`'s `kind: 'dropdown'`, added for this page):
   OR inside a facet, AND across the two. Applied values show as removable
   chips above the table with *Clear all*.

   ROW ⋮ (CFG-15) — Edit Settings · Duplicate · Delete. Duplicate copies the
   courses, not the audience, and names the copy *(copy)*, *(copy 2)*… Delete
   leaves the courses and their learners alone.

   🚩 Not here, by owner ruling 2026-12-08: permission tiers and Admin
   visibility (§12.304), so *Create catalog* always shows; bulk actions on the
   list (out of v1).
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n || 0).toLocaleString('en-IN');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) {
    const [y, m, d] = String(iso || '').slice(0, 10).split('-');
    return y && m && d ? `${Number(d)} ${MON[Number(m) - 1]} ${y}` : '';
  }
  function stamp(iso) {
    const t = new Date(iso);
    if (isNaN(t)) { return ''; }
    const h = t.getHours() % 12 || 12;
    return `${day(iso)}, ${h}:${String(t.getMinutes()).padStart(2, '0')} ${t.getHours() < 12 ? 'AM' : 'PM'}`;
  }
  const ICON_KEBAB = '<svg class="row-actions__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
  const ICON_WARN = '<svg class="cat-aud__warn" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" fill="currentColor"/><path d="M12 9v4M12 17h.01" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2" stroke-linecap="round"/></svg>';
  const REMOVE = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

  const courseTitle = id => ((window.LMS_COURSES || []).find(c => c.id === id) || {}).title || id;
  const workforce = () => Number(window.LMS_WORKFORCE_HEADCOUNT || 0);

  /* `ASG-01`'s persistence habit: the density and the hidden columns are the
     reader's, kept across visits. */
  /* v3 with the 2026-12-08 columns: a v2 preference hid Created by and Created
     on, which are now shown by default. */
  const PREF = 'lms.catalogue.list.v3';
  const DEFAULT_HIDDEN = ['updatedAt'];
  const pref = (() => { try { return JSON.parse(localStorage.getItem(PREF) || '{}') || {}; } catch (e) { return {}; } })();
  const state = {
    q: '', page: 1, size: 10,
    density: pref.density || 'comfort',
    hidden: new Set(pref.hidden || DEFAULT_HIDDEN),
  };
  const savePref = () => {
    try { localStorage.setItem(PREF, JSON.stringify({ density: state.density, hidden: [...state.hidden] })); } catch (e) { /* ignore */ }
  };

  const records = () => LMSCatalogues.all().slice().sort((a, b) => a.name.localeCompare(b.name));

  /* ---- Audience cell (CFG-10) --------------------------------------------- */
  /* WHO, THEN HOW MANY (owner call 2026-12-08: *"audience column with user
     segment names (like we have in assignment rules)"*). `ASG-01`'s Audience
     cell: the first User Assignment named, `+N` whose tooltip lists them all,
     and the job's de-duplicated headcount on the sub-line. The three states the
     number carried stay on that line:
       —            no User Assignments yet (EC-05)
       0 + ⚠        set, but nobody in them right now (EC-23)
       muted        the catalog has no courses, so learners do not see it (EC-04)
     The sub-line keeps the full breakdown on hover. */
  const segName = id => ((window.LMS_SEGMENTS || []).find(x => x.id === id) || {}).name || id;
  function audienceTip(c) {
    const ua = (c.userAssignmentIds || []).length;
    if (c.audience === 'all') {
      const n = (c.reach && c.reach.count) || workforce();
      let t = `All employees · ${num(n)} ${n === 1 ? 'employee' : 'employees'}`;
      if (!(c.courseIds || []).length) { t += ' · no courses yet, so learners don’t see it'; }
      return t;
    }
    if (!ua) { return 'No audience yet. Add User Assignments in Settings.'; }
    const n = (c.reach && c.reach.count) || 0;
    const pct = workforce() ? Math.round((n / workforce()) * 100) : 0;
    let tip = `${num(n)} ${n === 1 ? 'employee' : 'employees'} (${pct}% of your workforce) across ${ua} ${ua === 1 ? 'User Assignment' : 'User Assignments'}`;
    if (!(c.courseIds || []).length) { tip += ' · no courses yet, so learners don’t see it'; }
    tip += c.reach && c.reach.updating ? '\nUpdating' : (c.reach && c.reach.asOf ? `\nCount as of ${stamp(c.reach.asOf)}` : '');
    return tip;
  }
  /* 🚩 THIRD COPY of `ASG-01`'s `firstPlus` (`PTH-01` holds the second) — same
     classes, same badge. Extraction is due; see `DOM-166` in the registry. */
  function firstPlus(names) {
    const rest = names.slice(1);
    return `<span class="asg-first"><span class="asg-first__name cell-stack__title" data-tooltip="${esc(names[0])}">${esc(names[0])}</span>${
      rest.length ? `<span class="sds-badge sds-badge--neutral sds-badge--compact" tabindex="0"
        data-tooltip="${esc(names.join('\n'))}">+${rest.length}</span>` : ''}</span>`;
  }
  function audienceCell(c) {
    const ids = c.userAssignmentIds || [];
    /* *All employees* (2026-12-10) — the audience is the whole workforce. */
    if (c.audience === 'all') {
      const n = (c.reach && c.reach.count) || workforce();
      return `<span class="cell-stack">
          <span class="cell-stack__title">All employees</span>
          <span class="cell-stack__sub cat-aud${(c.courseIds || []).length ? '' : ' is-muted'}" tabindex="0"
                data-tooltip="${esc(audienceTip(c))}">${num(n)} ${n === 1 ? 'employee' : 'employees'}</span>
        </span>`;
    }
    if (!ids.length) {
      return `<span class="course-table__muted" tabindex="0" data-tooltip="${esc(audienceTip(c))}">—</span>`;
    }
    const n = (c.reach && c.reach.count) || 0;
    const muted = !(c.courseIds || []).length;
    return `<span class="cell-stack">
        ${firstPlus(ids.map(segName))}
        <span class="cell-stack__sub cat-aud${muted ? ' is-muted' : ''}" tabindex="0" data-tooltip="${esc(audienceTip(c))}">${
          num(n)} ${n === 1 ? 'employee' : 'employees'}${n ? '' : ICON_WARN}</span>
      </span>`;
  }

  /* ---- Admins with access ------------------------------------------------- */
  /* 🚩 THE PRD's *ADMIN VISIBILITY*, SHOWN — NOT YET EDITABLE (owner call
     2026-12-08). `SPC-01`'s column: `GLB-34`'s 24px pile, the whole list on
     hover, each row saying what that person can do. Catalog admins (Create and
     Manage Catalogs) reach every catalog and are not listed — a column that
     named them on every row would say nothing about this one. Nothing can
     change the list yet: Admin visibility stays deferred (§12.304). */
  /* 2026-12-09: no per-catalog role any more — what each admin may do comes
     from Global settings — so the card's second line is the job line. */
  function accessCell(c) {
    const list = (c.access || []).filter(a => a && a.person);
    if (!list.length || !window.LMSPeople) { return '<span class="course-table__muted">—</span>'; }
    const people = list.map(a => Object.assign({}, a.person));
    return LMSPeople.cell(people, { label: 'Admins with access', faces: true, max: 3, card: { sub: p => p.title || '' } });
  }

  /* ---- Columns ------------------------------------------------------------ */
  /* OWNER CALL 2026-12-08: *"first column to be catalog name with id as
     subtext, second column to be description truncated. add created by,
     created on and people with access … and audience column with user segment
     names"*. Courses stays (not asked to go); Last modified stays optional.
     ORDER (owner call 2026-12-08: *"move created by and created on to the end
     and bring courses forward"*): Catalog · Description · Courses · People
     with access · Audience · Created by · Created on · (Last modified).
     Widths total the listing's width at 1280 (1216 with the actions rail), so
     the table does not scroll sideways at the design width. */
  const dash = '<span class="course-table__muted">—</span>';
  const COLS = [
    { key: 'name', label: 'Catalog', w: 220, locked: true, cell: c => `<span class="cell-stack">
        <a class="course-table__link asg-name" href="catalogue-detail.html?id=${encodeURIComponent(c.id)}" data-tooltip="${esc(c.name)}">${esc(c.name)}</a>
        <span class="cell-stack__sub cell-stack__sub--code">${esc(c.code || '—')}</span></span>` },
    { key: 'description', label: 'Description', w: 240,
      cell: c => (c.description ? `<span class="cat-row__desc" data-tooltip="${esc(c.description)}">${esc(c.description)}</span>` : dash) },
    { key: 'courses', label: 'Courses', w: 90, locked: true, cell: c => num((c.courseIds || []).length) },
    { key: 'access', label: 'Admins with access', w: 140, cell: accessCell },
    { key: 'audience', label: 'Audience', w: 200, locked: true, cell: audienceCell },
    { key: 'createdBy', label: 'Created by', w: 160,
      cell: c => (c.createdBy && c.createdBy.name && window.LMSPeople ? LMSPeople.cell([c.createdBy], { lead: true }) : dash) },
    { key: 'createdAt', label: 'Created on', w: 110, cell: c => (c.createdAt ? esc(day(c.createdAt)) : dash) },
    { key: 'updatedAt', label: 'Last modified', w: 130, cell: c => (c.updatedAt ? esc(day(c.updatedAt)) : dash) },

  ];
  const shownCols = () => COLS.filter(c => c.locked || !state.hidden.has(c.key));

  function rowHtml(c, cols) {
    return `<tr data-cat-row="${esc(c.id)}">
      ${cols.map(col => `<td>${col.cell(c)}</td>`).join('')}
      <td class="course-table__cell--actions">
        <button class="row-actions__btn" type="button" data-cat-kebab="${esc(c.id)}"
                aria-haspopup="menu" aria-label="Actions for ${esc(c.name)}" data-tooltip="More actions">${ICON_KEBAB}</button>
      </td>
    </tr>`;
  }
  function tableHtml(list) {
    const cols = shownCols();
    return `
      <div class="course-table${state.density === 'compact' ? ' course-table--compact' : ''}">
        <div class="course-table__scroll">
          <table class="course-table__table asg-table" aria-label="Catalogs"
                 style="min-width:${cols.reduce((t, c) => t + (c.w || 0), 56)}px">
            <colgroup>${cols.map(c => `<col style="width:${c.w}px">`).join('')}<col style="width:56px"></colgroup>
            <thead><tr>${cols.map(c => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead>
            <tbody>${list.map(c => rowHtml(c, cols)).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  /* ---- Search and filters (CFG-13, CFG-14) -------------------------------- */
  function searched() {
    const q = state.q.trim().toLowerCase();
    const all = records();
    if (!q) { return all; }
    return all.filter(c => `${c.name} ${c.code || ''}`.toLowerCase().includes(q));
  }
  const uniq = a => Array.from(new Set(a));
  const FACETS = [
    { key: 'course', label: 'Contains course',
      options: () => uniq(records().flatMap(c => c.courseIds || []))
        .map(id => ({ value: id, label: courseTitle(id) })).sort((a, b) => a.label.localeCompare(b.label)),
      labelFor: id => courseTitle(id),
      match: (c, v) => (c.courseIds || []).includes(v) },
    { key: 'createdBy', label: 'Created by',
      options: () => uniq(records().map(c => (c.createdBy || {}).name).filter(Boolean)).sort()
        .map(n => ({ value: n, label: n })),
      labelFor: v => v,
      match: (c, v) => (c.createdBy || {}).name === v },
  ];
  const emptyFilters = () => FACETS.reduce((o, f) => { o[f.key] = []; return o; }, {});
  state.filters = emptyFilters();
  let draft = emptyFilters();
  const matches = (c, fs) => FACETS.every(f => !fs[f.key].length || fs[f.key].some(v => f.match(c, v)));
  const filterCount = () => FACETS.reduce((n, f) => n + state.filters[f.key].length, 0);
  const filtered = () => searched().filter(c => matches(c, state.filters));

  function renderFilterPanel() {
    $('catFilterBody').innerHTML = FACETS.map(f => `
      <div class="cb-field flt-dd">
        <span class="cb-field__label">${esc(f.label)}</span>
        ${LMSDropdown.html({
          multi: true, search: true,
          values: draft[f.key],
          options: f.options(),
          placeholder: 'Select',
          attrs: `data-cat-flt="${f.key}"`,
          ariaLabel: f.label,
        })}
      </div>`).join('');
  }
  function setFilterOpen(open) {
    if (open) { draft = JSON.parse(JSON.stringify(state.filters)); renderFilterPanel(); }
    $('catFilterPanel').classList.toggle('is-open', open);
    $('catBackdrop').classList.toggle('is-open', open || $('catCspPanel').classList.contains('is-open'));
    $('catFilterPanel').setAttribute('aria-hidden', String(!open));
  }
  function syncFilterBadge() {
    const btn = $('catFilterBtn');
    const n = filterCount();
    let dot = btn.querySelector('.filter-dot');
    if (!n) { if (dot) { dot.remove(); } return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; btn.appendChild(dot); }
    dot.textContent = n;
  }
  /* The applied chips row — one removable pill per value, then *Clear all*. */
  function renderApplied() {
    const host = $('catApplied');
    const chips = FACETS.flatMap(f => state.filters[f.key].map(v => `
      <span class="sds-pill sds-pill--removable">${esc(f.label)}: ${esc(f.labelFor(v))}
        <button class="sds-pill__remove" type="button" data-cat-unfilter="${esc(f.key)}" data-value="${esc(v)}"
                aria-label="Remove filter ${esc(f.labelFor(v))}" data-tooltip="Remove">${REMOVE}</button></span>`));
    host.hidden = !chips.length;
    host.innerHTML = chips.length
      ? `${chips.join('')}<button class="cf-btn cf-btn--link flt-applied__clear" type="button" data-cat-act="clear-filters">Clear all</button>`
      : '';
  }

  /* ---- Table settings (`DOM-74`) ------------------------------------------ */
  const DENSITIES = [['comfort', 'Comfortable'], ['compact', 'Compact']];
  function renderSettings() {
    $('catCspDensity').innerHTML = DENSITIES.map(([k, label]) => `
      <label class="csp-radio${state.density === k ? ' is-active' : ''}" data-density="${k}">
        <input type="radio" name="cat-density" ${state.density === k ? 'checked' : ''}><span>${label}</span></label>`).join('');
    $('catCspCols').innerHTML = COLS.map(c => `
      <label class="sds-check-row">
        <input type="checkbox" data-col="${esc(c.key)}" ${state.hidden.has(c.key) ? '' : 'checked'} ${c.locked ? 'disabled' : ''}>
        <span>${esc(c.label)}</span>${c.locked ? '<span class="ck-meta">Always on</span>' : ''}</label>`).join('');
  }
  function setSettingsOpen(open) {
    $('catCspPanel').classList.toggle('is-open', open);
    $('catBackdrop').classList.toggle('is-open', open || $('catFilterPanel').classList.contains('is-open'));
    $('catCspPanel').setAttribute('aria-hidden', String(!open));
    if (open) { renderSettings(); }
  }

  /* ---- Render ------------------------------------------------------------- */
  function emptyHtml() {
    const total = records().length;
    if (!total) {
      return LMSEmptyState.html({
        illus: 'box',
        title: 'No catalogs yet',
        body: 'Create a catalog to choose which courses an audience can find and request.',
        action: '<button class="cf-btn cf-btn--primary" type="button" data-cat-act="create">Create catalog</button>',
      });
    }
    return LMSEmptyState.html({
      illus: 'search',
      title: 'No catalogs found',
      body: 'Change the search or clear all filters.',
      action: '<button class="cf-btn cf-btn--secondary" type="button" data-cat-act="clear-all">Clear all</button>',
    });
  }
  function render() {
    const list = filtered();
    const pager = window.LMSPager;
    if (pager) { state.page = Math.min(state.page, pager.pageCount(list.length, state.size)); }
    const shown = pager ? pager.slice(list, state.page, state.size) : list;
    $('catBody').innerHTML = list.length
      ? tableHtml(shown) + (pager ? pager.html({ page: state.page, pageSize: state.size, total: list.length, prefix: 'catpg', noun: 'catalogs' }) : '')
      : emptyHtml();
    $('totalLabel').textContent = `${records().length} catalogs`;
    renderApplied();
    syncFilterBadge();
    if (window.LMSTooltip && LMSTooltip.markTruncated) { LMSTooltip.markTruncated($('catBody'), '.asg-name, .cat-row__desc, .asg-first__name'); }
  }

  /* ---- Actions ------------------------------------------------------------ */
  function openCreate() {
    LMSCataloguePanel.open({
      onCreated: rec => { location.href = `catalogue-detail.html?id=${encodeURIComponent(rec.id)}`; },
    });
  }
  function openKebab(btn, c) {
    LMSMenu.open(btn, [
      { value: 'settings', label: 'Edit Settings' },
      { value: 'duplicate', label: 'Duplicate' },
      { separator: true },
      { value: 'delete', label: 'Delete', danger: true },
    ], v => {
      if (v === 'settings') { LMSCataloguePanel.open({ id: c.id, onSaved: render, onReach: render }); return; }
      if (v === 'duplicate') {
        const copy = LMSCatalogues.duplicate(c.id, { name: 'Maya Rao' });
        render();
        if (copy) { LMSToast.success(`Catalog “${copy.name}” created`); }
        return;
      }
      if (v === 'delete') {
        LMSConfirm.open({
          title: 'Delete Catalog?',
          body: `“${c.name}” will be deleted. Courses aren’t affected, and learners already on them carry on. This cannot be undone.`,
          confirmLabel: 'Delete catalog',
          danger: true,
          onConfirm: () => {
            LMSCatalogues.remove(c.id);
            render();
            LMSToast.success(`Catalog “${c.name}” deleted`);
          },
        });
      }
    }, { align: 'right' });
  }

  /* ---- Wiring ------------------------------------------------------------- */
  $('searchInput').addEventListener('input', e => {
    state.q = e.target.value; state.page = 1;
    $('searchClear').hidden = !state.q;
    render();
  });
  $('searchClear').addEventListener('click', () => {
    state.q = ''; state.page = 1; $('searchInput').value = ''; $('searchClear').hidden = true;
    render(); $('searchInput').focus();
  });
  $('catFilterBtn').addEventListener('click', e => { e.stopPropagation(); setFilterOpen(true); });
  $('catSettingsBtn').addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(true); });
  $('catFilterClose').addEventListener('click', () => setFilterOpen(false));
  $('catBackdrop').addEventListener('click', () => { setFilterOpen(false); setSettingsOpen(false); });
  $('catFilterClear').addEventListener('click', () => { draft = emptyFilters(); renderFilterPanel(); });
  $('catFilterApply').addEventListener('click', () => {
    state.filters = JSON.parse(JSON.stringify(draft));
    state.page = 1;
    setFilterOpen(false); render();
  });
  /* `GLB-23` reports through its hidden input's `change`, comma-joined. */
  $('catFilterBody').addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.catFlt;
    if (!k) { return; }
    draft[k] = e.target.value ? e.target.value.split(',').filter(Boolean) : [];
  });
  $('catCspPanel').addEventListener('click', e => {
    const acc = e.target.closest('[data-cat-acc]');
    if (acc) {
      acc.classList.toggle('is-collapsed');
      if (acc.nextElementSibling) { acc.nextElementSibling.classList.toggle('is-hidden'); }
      return;
    }
    const row = e.target.closest('[data-density]');
    if (row) { state.density = row.dataset.density; savePref(); renderSettings(); render(); }
  });
  $('catCspCols').addEventListener('change', e => {
    const key = e.target.dataset.col;
    if (!key) { return; }
    if (e.target.checked) { state.hidden.delete(key); } else { state.hidden.add(key); }
    savePref(); render();
  });
  $('catCspResetCols').addEventListener('click', () => { state.hidden = new Set(DEFAULT_HIDDEN); savePref(); renderSettings(); render(); });
  $('catCspReset').addEventListener('click', () => { state.density = 'comfort'; state.hidden = new Set(DEFAULT_HIDDEN); savePref(); renderSettings(); render(); });
  $('catCspClose').addEventListener('click', () => setSettingsOpen(false));
  $('catCspDone').addEventListener('click', () => setSettingsOpen(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setFilterOpen(false); setSettingsOpen(false); } });

  document.addEventListener('change', e => {
    if (e.target.matches && e.target.matches('[data-catpg-size]')) {
      state.size = Number(e.target.value) || 10; state.page = 1; render();
    }
  });
  document.addEventListener('click', e => {
    if (window.LMSPager) {
      const next = LMSPager.pageFrom(e.target, 'catpg', state.page, filtered().length, state.size);
      if (next != null) { if (next !== state.page) { state.page = next; render(); } return; }
    }
    const act = e.target.closest('[data-cat-act]');
    if (act) {
      const a = act.dataset.catAct;
      if (a === 'create') { openCreate(); return; }
      if (a === 'clear-filters') { state.filters = emptyFilters(); state.page = 1; render(); return; }
      if (a === 'clear-all') {
        state.filters = emptyFilters(); state.q = ''; state.page = 1;
        $('searchInput').value = ''; $('searchClear').hidden = true;
        render(); return;
      }
    }
    const un = e.target.closest('[data-cat-unfilter]');
    if (un) {
      const k = un.dataset.catUnfilter;
      state.filters[k] = state.filters[k].filter(v => v !== un.dataset.value);
      state.page = 1; render(); return;
    }
    const k = e.target.closest('[data-cat-kebab]');
    if (k) {
      e.stopPropagation();
      const c = LMSCatalogues.get(k.dataset.catKebab);
      if (c) { openKebab(k, c); }
    }
  });

  render();
  /* `?create=1` opens the panel on arrival. */
  if (new URLSearchParams(location.search).get('create') === '1') { openCreate(); }
}());
