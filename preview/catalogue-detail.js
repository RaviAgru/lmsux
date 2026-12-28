/* =============================================================================
   CAT-02 · Inside a catalog   ·   `catalogue-detail.js`
   -----------------------------------------------------------------------------
   REBUILT 2026-12-08 to `[CAT-PRD]` (master reference §7.8, §12.306).

   RECORD BAR (CFG-16) — `GLB-15`'s `builder()`: crumbs *Catalog / [Name]*,
   the description on the crumb's own note dot, then *Settings* (gear,
   labelled) and ⋮ (Duplicate · Delete). No status badge: a catalog has none.

   REACH LINE (CFG-17, `DOM-169`) — *Audience: N*, the background job's
   de-duplicated headcount, with *Employees who can find and request this
   catalog's courses. Updates automatically.* on hover, or *No audience yet.
   Add User Assignments in Settings.* when there is none. Not a link:
   Settings is the only way in (D-06).

   METRICS (`DOM-106`, owner call 2026-12-08) — *Total courses* and *Total
   audience* over the toolbar. The audience card replaced `DOM-169`'s reach
   line.

   COURSE LIST (CFG-18 … CFG-22, reshaped by owner calls 2026-12-08) —
   `CRS-01`'s grid: Course name (code as subtext; opens the course in a new
   tab) · Status · Category · Version · Enrolled users · Difficulty level · Course
   type · Created by · Created on · Last modified on · ⋮ — with `DOM-75`
   filters and `DOM-74` settings in the toolbar, as on `CAT-01`. The
   *Unavailable to Learners* tag (EC-08) is gone: the Status badge says it.
   Row action: a trash icon, *Remove from catalog* (owner call 2026-12-08). Checkboxes feed `DOM-72`'s strip: Remove from catalog · Assign
   learners (`CRS-11`'s menu, as on `CRS-01` — owner call 2026-12-08).

   ADD COURSES (CFG-23) — `GLB-30` in pick mode, `view: 'table'`,
   `publishedOnly`, with the catalog's own courses excluded (owner ruling
   2026-12-08, §12.307 — the table picker, not the PRD's card grid). Only
   courses that are still published and not already here are added (EC-24,
   EC-25).

   EMPTY AND MISSING — *No courses yet* with Add courses; *No courses found*
   for a search; an EC-04 warning above the toolbar when the catalog has an
   audience but no course; *Catalog not found* for a bad or deleted id (EC-13).
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n || 0).toLocaleString('en-IN');
  const catId = new URLSearchParams(location.search).get('id');
  const ICON_TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>';
  const ICON_EXT = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';
  const ICON_WARN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" fill="currentColor"/><path d="M12 9v4M12 17h.01" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2" stroke-linecap="round"/></svg>';
  const DELIVERY = { elearning: 'E-learning', blended: 'Blended', ilt: 'ILT' };

  const store = window.LMSCourseStore;
  if (store) { store.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES); }

  let cat = null;
  let rows = [];
  /* `DOM-74`'s density and hidden columns are the reader's, kept across visits
     — `CAT-01`'s habit, its own key. */
  const PREF = 'lms.catalogue.courses.v1';
  const DEFAULT_HIDDEN = [];
  const pref = (() => { try { return JSON.parse(localStorage.getItem(PREF) || '{}') || {}; } catch (e) { return {}; } })();
  const state = {
    q: '', page: 1, size: 10, picked: new Set(),
    density: pref.density || 'comfort',
    hidden: new Set(pref.hidden || DEFAULT_HIDDEN),
  };
  const savePref = () => {
    try { localStorage.setItem(PREF, JSON.stringify({ density: state.density, hidden: [...state.hidden] })); } catch (e) { /* ignore */ }
  };

  /* One course as this page needs it: the store's edits over the seed. */
  function courseRow(id) {
    const c = (window.LMS_COURSES || []).find(x => x.id === id);
    if (!c) { return null; }
    const rec = store ? store.get(id) : null;
    const d = (rec && rec.details) || {};
    return {
      id,
      code: d.code || c.code || '',
      title: d.title || c.title,
      status: d.status || c.status,
      deliveryType: d.deliveryType || c.deliveryType || '',
      /* `CRS-01`'s grid fields (owner call 2026-12-08: *"keep all the relevant
         columns that we have in the actual course grid here as well"*). */
      folderId: d.folderId !== undefined ? d.folderId : c.folderId,
      versionNo: d.versionNo || c.versionNo || 1,
      enrolledCount: Number(c.enrolledCount || 0),
      difficulty: d.difficulty || c.difficulty || '',
      contributors: c.contributors || [],
      createdAt: c.createdAt || '',
      lastModified: c.lastModified || '',
    };
  }
  function load() {
    cat = LMSCatalogues.get(catId);
    rows = cat ? (cat.courseIds || []).map(courseRow).filter(Boolean) : [];
    /* A course deleted elsewhere drops out of every selection. */
    state.picked = new Set([...state.picked].filter(id => rows.some(r => r.id === id)));
  }

  /* ---- Record bar --------------------------------------------------------- */
  function renderNav() {
    LMSNav.builder({
      crumbs: cat
        ? [{ label: 'Catalog', href: 'catalogue.html' }, { label: cat.name, note: cat.description || '' }]
        : [{ label: 'Catalog', href: 'catalogue.html' }],
      tabs: [],
      actions: cat ? [
        { key: 'settings', label: 'Settings', icon: 'gear' },
        { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
      ] : [],
      onAction: key => {
        if (key === 'settings') { openSettings(); return; }
        if (key === 'more') { openRecordMenu(); }
      },
    });
    document.title = `${cat ? cat.name : 'Catalog not found'} — CAT-02`;
  }

  /* ---- Reach line (`DOM-169`) and the EC-04 banner ------------------------ */
  /* ---- Metric cards (`DOM-106`) and the EC-04 banner ---------------------
     TWO CARDS OVER THE TABLE (owner call 2026-12-08: *"add 2 boxes on top of
     table to show the total courses, total audience"*). *Total audience*
     replaces `DOM-169`'s *Audience: N* line in the toolbar — the same number in
     two places is two things to keep in step — and keeps all its states:
       —            no User Assignments yet (EC-05)
       0, warning   set, but nobody in them right now (EC-23)
       Updating…    the background job is recounting */
  function renderReach() {
    /* NO NOTE LINES, AND THE PAIR SPLITS THE ROW (owner call 2026-12-08:
       *"make them full width and remove the tertiary '1 published' lines"*).
       The audience card's states move off the face into its info tooltip;
       the value still shows them — a muted dash for none, a warning-coloured
       0 for an empty audience. */
    /* *All employees* counts as an audience (2026-12-10). */
    const ua = cat.audience === 'all' ? 1 : (cat.userAssignmentIds || []).length;
    const reach = cat.reach || {};
    const n = ua ? (reach.count || (cat.audience === 'all' ? Number(window.LMS_WORKFORCE_HEADCOUNT || 0) : 0)) : 0;
    const about = 'Employees who can find and request this catalog’s courses. Updates automatically.';
    const audience = !ua
      ? { value: '—', tone: 'muted', info: `${about}\nNo audience yet. Add User Assignments in Settings.` }
      : { value: num(n), tone: !n && !reach.updating ? 'warn' : '',
          info: about + (reach.updating ? '\nUpdating…' : (!n ? '\nNobody in these User Assignments right now.' : '')) };
    $('cat2Metrics').innerHTML = LMSMetric.row([
      { label: 'Total courses', value: num(rows.length), info: 'Learners find published courses only.' },
      Object.assign({ label: 'Total audience' }, audience),
    ], { halves: true });
    $('cat2Banner').innerHTML = ua && !rows.length ? `
      <div class="sds-alert sds-alert--warning sds-alert--single cat2-banner" role="status">
        <span class="sds-alert__icon">${ICON_WARN}</span>
        <div class="sds-alert__body"><p class="sds-alert__text">No courses yet, so learners don’t see this catalog.</p></div>
      </div>` : '';
  }

  /* ---- The list ----------------------------------------------------------- */
  const STATUS = () => (window.LMSAddToCourse && LMSAddToCourse.STATUS_META) || {};
  const DIFFICULTY = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
  const DASH = '<span class="course-table__empty-cell">—</span>';
  /* Category is a course folder. `lms-folders.js` is `CRS-01`'s tree module and
     this page has no tree, so the name is read straight off the seed. */
  const folderName = id => ((window.LMS_COURSE_FOLDERS || []).find(f => f.id === id) || {}).name || '';
  /* STATUS BADGE — `CRS-01`'s, `GLB-30.STATUS_META`'s label and tone in
     `.course-table__status`. 🚩 The *Unavailable to Learners* tag beside the
     name is GONE (owner call 2026-12-08: *"we dont need this since it is
     derived based on course status"*): a learner reaches published courses
     only, so the badge already says it. */
  function statusBadge(r) {
    const m = STATUS()[r.status];
    return m ? `<span class="course-table__status" data-tone="${m.tone}">${esc(m.label)}</span>` : DASH;
  }
  const rosterHref = r => `course-management.html?id=${encodeURIComponent(r.id)}&tab=users`;

  /* ---- Columns -----------------------------------------------------------
     `CRS-01`'s grid, in `CRS-01`'s order (owner call 2026-12-08: *"bring status
     column forward. keep all the relevant columns that we have in the actual
     course grid here as well"*), with the course code under the name and Course
     type kept on — `[CAT-PRD]` lists both; `CRS-01` hides type by default.
     Language and Learning objective are left out: `CRS-01` hides them too.
     Name and Status are locked. Every link leaves the catalog in a new tab, as
     the name always has here. */
  const COLS = [
    /* COURSE CODE IS THE NAME'S SUBTEXT (owner call 2026-12-08: *"course code
       should come as subtext to course name"*) — `CAT-01`'s Catalog cell,
       `.cell-stack` with the code on `__sub`. No column of its own any more. */
    { key: 'title', label: 'Course name', w: 300, locked: true,
      cell: r => `<span class="cell-stack">
        <a class="course-table__link asg-name" href="course-builder.html?id=${encodeURIComponent(r.id)}" target="_blank" rel="noopener"
           data-tooltip="${esc(r.title)}">${esc(r.title)}</a>
        <span class="cell-stack__sub">${esc(r.code || '—')}</span></span>` },
    { key: 'status', label: 'Status', w: 140, locked: true, cell: statusBadge },
    { key: 'folder', label: 'Category', w: 180,
      cell: r => { const n = r.folderId ? folderName(r.folderId) : ''; return n ? `<span class="course-table__1line">${esc(n)}</span>` : DASH; } },
    { key: 'version', label: 'Version', w: 100, cell: r => `v${esc(String(r.versionNo))}` },
    { key: 'enrolled', label: 'Enrolled users', w: 140,
      cell: r => `<a class="course-table__link crs-enrolled" href="${esc(rosterHref(r))}" target="_blank" rel="noopener"
           data-tooltip="${r.enrolledCount === 1 ? '1 learner enrolled' : esc(num(r.enrolledCount) + ' learners enrolled')} — open Learner Management">${esc(num(r.enrolledCount))}</a>` },
    { key: 'difficulty', label: 'Difficulty level', w: 150,
      cell: r => DIFFICULTY[r.difficulty] ? esc(DIFFICULTY[r.difficulty]) : DASH },
    { key: 'type', label: 'Course type', w: 140,
      cell: r => DELIVERY[r.deliveryType] ? esc(DELIVERY[r.deliveryType]) : DASH },
    { key: 'createdBy', label: 'Created by', w: 220,
      cell: r => window.LMSPeople ? LMSPeople.cell(r.contributors, { label: 'Created by', lead: true }) : DASH },
    { key: 'createdAt', label: 'Created on', w: 140, cell: r => r.createdAt ? esc(r.createdAt) : DASH },
    { key: 'lastModified', label: 'Last modified on', w: 160, cell: r => r.lastModified ? esc(r.lastModified) : DASH },
  ];
  const shownCols = () => COLS.filter(c => c.locked || !state.hidden.has(c.key));

  /* ---- Search and filters (`DOM-75`, `CAT-01`'s dropdown facets) ---------- */
  const uniq = a => Array.from(new Set(a));
  const FACETS = [
    { key: 'status', label: 'Status',
      options: () => uniq(rows.map(r => r.status)).map(v => ({ value: v, label: (STATUS()[v] || { label: v }).label })),
      labelFor: v => (STATUS()[v] || { label: v }).label, match: (r, v) => r.status === v },
    { key: 'folder', label: 'Category',
      options: () => uniq(rows.map(r => r.folderId).filter(Boolean)).map(v => ({ value: v, label: folderName(v) || v }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      labelFor: v => folderName(v) || v, match: (r, v) => r.folderId === v },
    { key: 'type', label: 'Course type',
      options: () => uniq(rows.map(r => r.deliveryType).filter(Boolean)).map(v => ({ value: v, label: DELIVERY[v] || v })),
      labelFor: v => DELIVERY[v] || v, match: (r, v) => r.deliveryType === v },
    { key: 'difficulty', label: 'Difficulty level',
      options: () => ['beginner', 'intermediate', 'advanced'].filter(v => rows.some(r => r.difficulty === v)).map(v => ({ value: v, label: DIFFICULTY[v] })),
      labelFor: v => DIFFICULTY[v] || v, match: (r, v) => r.difficulty === v },
    { key: 'createdBy', label: 'Created by',
      options: () => uniq(rows.flatMap(r => r.contributors.map(x => x.name))).sort().map(n => ({ value: n, label: n })),
      labelFor: v => v, match: (r, v) => r.contributors.some(x => x.name === v) },
  ];
  const emptyFilters = () => FACETS.reduce((o, f) => { o[f.key] = []; return o; }, {});
  state.filters = emptyFilters();
  let draft = emptyFilters();
  const matches = (r, fs) => FACETS.every(f => !fs[f.key].length || fs[f.key].some(v => f.match(r, v)));
  const filterCount = () => FACETS.reduce((n, f) => n + state.filters[f.key].length, 0);
  /* Search AND filters — every caller (pager, select all, the table) reads this. */
  function searched() {
    const q = state.q.trim().toLowerCase();
    const list = q ? rows.filter(r => `${r.title} ${r.code}`.toLowerCase().includes(q)) : rows;
    return list.filter(r => matches(r, state.filters));
  }

  function renderFilterPanel() {
    $('cat2FilterBody').innerHTML = FACETS.map(f => `
      <div class="cb-field flt-dd">
        <span class="cb-field__label">${esc(f.label)}</span>
        ${LMSDropdown.html({
          multi: true, search: true, values: draft[f.key], options: f.options(),
          placeholder: 'Select', attrs: `data-cat2-flt="${f.key}"`, ariaLabel: f.label,
        })}
      </div>`).join('');
  }
  function setFilterOpen(open) {
    if (open) { draft = JSON.parse(JSON.stringify(state.filters)); renderFilterPanel(); }
    $('cat2FilterPanel').classList.toggle('is-open', open);
    $('cat2Backdrop').classList.toggle('is-open', open || $('cat2CspPanel').classList.contains('is-open'));
    $('cat2FilterPanel').setAttribute('aria-hidden', String(!open));
  }
  function syncFilterBadge() {
    const btn = $('cat2FilterBtn');
    const n = filterCount();
    let dot = btn.querySelector('.filter-dot');
    if (!n) { if (dot) { dot.remove(); } return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; btn.appendChild(dot); }
    dot.textContent = n;
  }
  const ICON_X = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function renderApplied() {
    const host = $('cat2Applied');
    const chips = FACETS.flatMap(f => state.filters[f.key].map(v => `
      <span class="sds-pill sds-pill--removable">${esc(f.label)}: ${esc(f.labelFor(v))}
        <button class="sds-pill__remove" type="button" data-cat2-unfilter="${esc(f.key)}" data-value="${esc(v)}"
                aria-label="Remove filter ${esc(f.labelFor(v))}" data-tooltip="Remove">${ICON_X}</button></span>`));
    host.hidden = !chips.length;
    host.innerHTML = chips.length
      ? `${chips.join('')}<button class="cf-btn cf-btn--link flt-applied__clear" type="button" data-cat2-act="clear-filters">Clear all</button>`
      : '';
  }

  /* ---- Table settings (`DOM-74`) ------------------------------------------ */
  const DENSITIES = [['comfort', 'Comfortable'], ['compact', 'Compact']];
  function renderSettings() {
    $('cat2CspDensity').innerHTML = DENSITIES.map(([k, label]) => `
      <label class="csp-radio${state.density === k ? ' is-active' : ''}" data-density="${k}">
        <input type="radio" name="cat2-density" ${state.density === k ? 'checked' : ''}><span>${label}</span></label>`).join('');
    $('cat2CspCols').innerHTML = COLS.map(c => `
      <label class="sds-check-row">
        <input type="checkbox" data-col="${esc(c.key)}" ${state.hidden.has(c.key) ? '' : 'checked'} ${c.locked ? 'disabled' : ''}>
        <span>${esc(c.label)}</span>${c.locked ? '<span class="ck-meta">Always on</span>' : ''}</label>`).join('');
  }
  function setSettingsOpen(open) {
    $('cat2CspPanel').classList.toggle('is-open', open);
    $('cat2Backdrop').classList.toggle('is-open', open || $('cat2FilterPanel').classList.contains('is-open'));
    $('cat2CspPanel').setAttribute('aria-hidden', String(!open));
    if (open) { renderSettings(); }
  }

  function rowHtml(r, cols) {
    const on = state.picked.has(r.id);
    return `<tr data-cat2-row="${esc(r.id)}"${on ? ' class="is-selected"' : ''}>
      <td><input type="checkbox" class="course-table__checkbox" data-cat2-pick="${esc(r.id)}" ${on ? 'checked' : ''}
                 aria-label="Select ${esc(r.title)}"></td>
      ${cols.map(c => `<td>${c.cell(r)}</td>`).join('')}
      <td class="course-table__cell--actions">
        <button class="row-actions__btn" type="button" data-cat2-remove="${esc(r.id)}"
                aria-label="Remove ${esc(r.title)} from catalog" data-tooltip="Remove from catalog">${ICON_TRASH}</button>
      </td>
    </tr>`;
  }
  function tableHtml(list) {
    const cols = shownCols();
    const allOn = list.length && list.every(r => state.picked.has(r.id));
    return `
      <div class="course-table${state.density === 'compact' ? ' course-table--compact' : ''}">
        <div class="course-table__scroll">
          <table class="course-table__table asg-table" aria-label="Courses in this catalog"
                 style="min-width:${cols.reduce((t, c) => t + c.w, 48 + 56)}px">
            <colgroup><col style="width:48px">${cols.map(c => `<col style="width:${c.w}px">`).join('')}<col style="width:56px"></colgroup>
            <thead><tr>
              <th><input type="checkbox" class="course-table__checkbox" id="pickAll" ${allOn ? 'checked' : ''} aria-label="Select all on this page"></th>
              ${cols.map(c => `<th>${esc(c.label)}</th>`).join('')}<th></th>
            </tr></thead>
            <tbody>${list.map(r => rowHtml(r, cols)).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }
  function emptyHtml() {
    if (!rows.length) {
      return LMSEmptyState.html({
        illus: 'box',
        title: 'No courses yet',
        body: 'Add published courses for this catalog’s audience to find and request.',
        action: '<button class="cf-btn cf-btn--primary" type="button" data-cat2-act="add">Add courses</button>',
      });
    }
    return LMSEmptyState.html({
      illus: 'search',
      title: 'No courses found',
      body: filterCount() ? 'Change the search or filters to see more courses.' : 'Change the search to see more courses.',
      action: filterCount()
        ? '<button class="cf-btn cf-btn--secondary" type="button" data-cat2-act="clear-all">Clear all</button>'
        : '<button class="cf-btn cf-btn--secondary" type="button" data-cat2-act="clear-search">Clear search</button>',
    });
  }
  /* `DOM-72` OVERLAYS THE PAGER, as on `CRS-01` (owner call 2026-12-08:
     *"bulk action should be over the table pagination, why is it here?"*).
     The bar is absolutely positioned to the bottom of its offset parent, and
     it sat OUTSIDE the table shell, so it pinned to the bottom of the page.
     The shell's contents are rebuilt on every render, so the bar — one node,
     its listeners bound once — is put back inside it after each one. */
  const bulkBar = $('bulkBar');
  const dockBar = () => { $('cat2Body').appendChild(bulkBar); };

  function renderTable() {
    const list = searched();
    const pager = window.LMSPager;
    if (pager) { state.page = Math.min(state.page, pager.pageCount(list.length, state.size)); }
    const shown = pager ? pager.slice(list, state.page, state.size) : list;
    $('cat2Body').innerHTML = list.length
      ? tableHtml(shown) + (pager ? pager.html({ page: state.page, pageSize: state.size, total: list.length, prefix: 'cat2pg', noun: 'courses' }) : '')
      : emptyHtml();
    dockBar();
    const box = $('pickAll');
    if (box) { box.indeterminate = !box.checked && shown.some(r => state.picked.has(r.id)); }
    $('bulkBar').hidden = state.picked.size === 0;
    $('babCount').textContent = state.picked.size;
    $('babTotal').textContent = rows.length;
    renderApplied(); syncFilterBadge();
    if (window.LMSTooltip && LMSTooltip.markTruncated) { LMSTooltip.markTruncated($('cat2Body'), '.asg-name'); }
  }

  function renderMissing() {
    $('cat2Banner').innerHTML = '';
    document.querySelector('#cat2Main .course-listing__toolbar').hidden = true;
    $('cat2Body').innerHTML = LMSEmptyState.html({
      illus: 'search',
      title: 'Catalog not found',
      body: 'This catalog doesn’t exist or was deleted.',
      action: '<a class="cf-btn cf-btn--secondary" href="catalogue.html">Go to catalogs</a>',
    });
    dockBar();
    $('bulkBar').hidden = true;
  }

  function render() {
    load();
    renderNav();
    if (!cat) { renderMissing(); return; }
    $('totalLabel').textContent = cat.name;
    renderReach();
    renderTable();
  }

  /* ---- Actions ------------------------------------------------------------ */
  function openSettings() {
    LMSCataloguePanel.open({ id: cat.id, onSaved: render, onReach: render });
  }
  function openRecordMenu() {
    const anchor = document.querySelector('[data-nav-act="more"]');
    if (!anchor) { return; }
    LMSMenu.open(anchor, [
      { value: 'duplicate', label: 'Duplicate' },
      { separator: true },
      { value: 'delete', label: 'Delete', danger: true },
    ], v => {
      if (v === 'duplicate') {
        const copy = LMSCatalogues.duplicate(cat.id, { name: 'Maya Rao' });
        if (!copy) { return; }
        LMSToast.success(`Catalog “${copy.name}” created`);
        setTimeout(() => { location.href = `catalogue-detail.html?id=${encodeURIComponent(copy.id)}`; }, 900);
        return;
      }
      if (v === 'delete') {
        LMSConfirm.open({
          title: 'Delete Catalog?',
          body: `“${cat.name}” will be deleted. Courses aren’t affected, and learners already on them carry on. This cannot be undone.`,
          confirmLabel: 'Delete catalog',
          danger: true,
          onConfirm: () => {
            const name = cat.name;
            LMSCatalogues.remove(cat.id);
            LMSToast.success(`Catalog “${name}” deleted`);
            setTimeout(() => { location.href = 'catalogue.html'; }, 900);
          },
        });
      }
    }, { align: 'right' });
  }

  /* EC-40 — the catalog was deleted elsewhere while this page was open. */
  function stillThere() {
    if (LMSCatalogues.get(catId)) { return true; }
    LMSToast.show('Catalog not found', { type: 'error' });
    render();
    return false;
  }

  function confirmRemove(ids) {
    const n = ids.length;
    LMSConfirm.open({
      title: n === 1 ? 'Remove Course?' : `Remove ${n} Courses?`,
      body: n === 1
        ? 'This course will be removed from the catalog. Learners already on it carry on.'
        : 'These courses will be removed from the catalog. Learners already on them carry on.',
      confirmLabel: n === 1 ? 'Remove course' : 'Remove courses',
      onConfirm: () => {
        if (!stillThere()) { return; }
        const now = LMSCatalogues.get(catId);
        LMSCatalogues.setCourses(catId, (now.courseIds || []).filter(id => !ids.includes(id)));
        ids.forEach(id => state.picked.delete(id));
        render();
        LMSToast.success(n === 1 ? 'Course removed' : `${n} courses removed`);
      },
    });
  }

  function openAdd() {
    if (!window.LMSAddToCourse) { return; }
    LMSAddToCourse.open({
      mode: 'pick',
      view: 'table',
      publishedOnly: true,
      title: 'Add courses',
      meta: 'Published courses that aren’t in this catalog yet',
      selected: [],
      exclude: (cat.courseIds || []).slice(),
      onPick: ids => {
        if (!ids.length) { LMSToast.show('Select at least one course', { type: 'error' }); return; }
        if (!stillThere()) { return; }
        const now = LMSCatalogues.get(catId);
        const have = new Set(now.courseIds || []);
        /* EC-24 / EC-25 — only what is new and still published. */
        const add = ids.filter(id => !have.has(id)).filter(id => (courseRow(id) || {}).status === 'published');
        if (!add.length) { LMSToast.show('No courses added', { type: 'error' }); return; }
        LMSCatalogues.setCourses(catId, (now.courseIds || []).concat(add));
        render();
        LMSToast.success(add.length === 1 ? 'Course added' : `${add.length} courses added`);
      },
    });
  }

  /* ROW ACTION IS ONE ICON (owner call 2026-12-08: *"keep only delete icon
     here"*). The ⋮ menu held *Open Course* · *Remove from Catalog*; the name
     already opens the course, so the menu was one real action behind a click.
     The trash icon REMOVES the course from this catalog — it does not delete
     the course — so its tooltip and label say *Remove from catalog*, and it
     asks through the same `GLB-19` *Remove Course?* confirm. */

  /* ---- Wiring ------------------------------------------------------------- */
  $('searchInput').addEventListener('input', e => {
    state.q = e.target.value; state.page = 1;
    $('searchClear').hidden = !state.q;
    renderTable();
  });
  $('searchClear').addEventListener('click', () => {
    state.q = ''; state.page = 1; $('searchInput').value = ''; $('searchClear').hidden = true;
    renderTable(); $('searchInput').focus();
  });
  $('addCoursesBtn').addEventListener('click', openAdd);
  $('bulkRemove').addEventListener('click', () => confirmRemove([...state.picked]));
  /* ASSIGN LEARNERS (owner call 2026-12-08) — `CRS-01`'s bulk handler, through
     `CRS-11`'s own menu: this strip passes the selected courses and an
     `onAssign`, and owns nothing else. Roster rows go into the same
     `lms.roster.v1` delta `CRS-10` reads, once per course. *Assign via rule*
     takes every selected course, and is off with the reason when any of them
     is not published — a rule assigns published courses only. */
  $('bulkAssignBtn').addEventListener('click', e => {
    e.stopPropagation();
    if (!window.LMSAssignUsers) { return; }
    const sel = rows.filter(r => state.picked.has(r.id));
    const picked = sel.map(r => ({ id: r.id, title: r.title }));
    const clear = () => { state.picked.clear(); renderTable(); };
    LMSAssignUsers.menu($('bulkAssignBtn'), {
      courses: picked,
      onAssign(added) {
        try {
          const d = JSON.parse(localStorage.getItem('lms.roster.v1') || '{}');
          picked.forEach(c => { d[c.id] = (d[c.id] || []).concat(added); });
          localStorage.setItem('lms.roster.v1', JSON.stringify(d));
        } catch (_) { /* a full or blocked store must not lose the toast */ }
        clear();
        LMSToast.success(`${added.length} learner${added.length === 1 ? '' : 's'} assigned to `
          + `${picked.length} course${picked.length === 1 ? '' : 's'}`);
      },
      rule: {
        courseIds: picked.map(c => c.id),
        onSaved: clear,
        disabledReason: sel.some(r => r.status !== 'published')
          ? 'Only published courses can be assigned by rule. Deselect or publish the others.' : '',
      },
    });
  });
  $('bulkCancel').addEventListener('click', () => { state.picked.clear(); renderTable(); });

  /* Filter and settings panels — `CAT-01`'s wiring. */
  $('cat2FilterBtn').addEventListener('click', e => { e.stopPropagation(); setFilterOpen(true); });
  $('cat2SettingsBtn').addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(true); });
  $('cat2FilterClose').addEventListener('click', () => setFilterOpen(false));
  $('cat2Backdrop').addEventListener('click', () => { setFilterOpen(false); setSettingsOpen(false); });
  $('cat2FilterClear').addEventListener('click', () => { draft = emptyFilters(); renderFilterPanel(); });
  $('cat2FilterApply').addEventListener('click', () => {
    state.filters = JSON.parse(JSON.stringify(draft));
    state.page = 1;
    setFilterOpen(false); renderTable();
  });
  /* `GLB-23` reports through its hidden input's `change`, comma-joined. */
  $('cat2FilterBody').addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.cat2Flt;
    if (!k) { return; }
    draft[k] = e.target.value ? e.target.value.split(',').filter(Boolean) : [];
  });
  $('cat2CspPanel').addEventListener('click', e => {
    const acc = e.target.closest('[data-cat2-acc]');
    if (acc) {
      acc.classList.toggle('is-collapsed');
      if (acc.nextElementSibling) { acc.nextElementSibling.classList.toggle('is-hidden'); }
      return;
    }
    const row = e.target.closest('[data-density]');
    if (row) { state.density = row.dataset.density; savePref(); renderSettings(); renderTable(); }
  });
  $('cat2CspCols').addEventListener('change', e => {
    const key = e.target.dataset.col;
    if (!key) { return; }
    if (e.target.checked) { state.hidden.delete(key); } else { state.hidden.add(key); }
    savePref(); renderTable();
  });
  $('cat2CspResetCols').addEventListener('click', () => { state.hidden = new Set(DEFAULT_HIDDEN); savePref(); renderSettings(); renderTable(); });
  $('cat2CspReset').addEventListener('click', () => { state.density = 'comfort'; state.hidden = new Set(DEFAULT_HIDDEN); savePref(); renderSettings(); renderTable(); });
  $('cat2CspClose').addEventListener('click', () => setSettingsOpen(false));
  $('cat2CspDone').addEventListener('click', () => setSettingsOpen(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setFilterOpen(false); setSettingsOpen(false); } });

  $('babSelectAll').addEventListener('click', () => { searched().forEach(r => state.picked.add(r.id)); renderTable(); });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches && t.matches('[data-cat2pg-size]')) { state.size = Number(t.value) || 10; state.page = 1; renderTable(); return; }
    if (t.id === 'pickAll') {
      const list = searched();
      const shown = window.LMSPager ? LMSPager.slice(list, state.page, state.size) : list;
      shown.forEach(r => { if (t.checked) { state.picked.add(r.id); } else { state.picked.delete(r.id); } });
      renderTable();
      return;
    }
    const pick = t.closest && t.closest('[data-cat2-pick]');
    if (pick) {
      if (pick.checked) { state.picked.add(pick.dataset.cat2Pick); } else { state.picked.delete(pick.dataset.cat2Pick); }
      renderTable();
    }
  });
  document.addEventListener('click', e => {
    if (window.LMSPager) {
      const next = LMSPager.pageFrom(e.target, 'cat2pg', state.page, searched().length, state.size);
      if (next != null) { if (next !== state.page) { state.page = next; renderTable(); } return; }
    }
    const un = e.target.closest('[data-cat2-unfilter]');
    if (un) {
      const k = un.dataset.cat2Unfilter;
      state.filters[k] = state.filters[k].filter(v => v !== un.dataset.value);
      state.page = 1; renderTable(); return;
    }
    const act = e.target.closest('[data-cat2-act]');
    if (act) {
      if (act.dataset.cat2Act === 'add') { openAdd(); return; }
      if (act.dataset.cat2Act === 'clear-search') { $('searchClear').click(); return; }
      if (act.dataset.cat2Act === 'clear-filters') { state.filters = emptyFilters(); state.page = 1; renderTable(); return; }
      if (act.dataset.cat2Act === 'clear-all') {
        state.filters = emptyFilters(); state.q = ''; state.page = 1;
        $('searchInput').value = ''; $('searchClear').hidden = true;
        renderTable(); return;
      }
    }
    const rm = e.target.closest('[data-cat2-remove]');
    if (rm) {
      e.stopPropagation();
      if (rows.some(x => x.id === rm.dataset.cat2Remove)) { confirmRemove([rm.dataset.cat2Remove]); }
    }
  });

  render();
}());
