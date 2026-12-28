/* =============================================================================
   PTH-01 · Learning paths   ·   `learning-paths.js`
   -----------------------------------------------------------------------------
   Owner call 2026-12-07: *"add another tab after this as learning paths with
   similar layout as courses with create learning path button which we will
   create after this"*.

   COLUMNS — the sitemap's *all paths; mode; enrolled; cert status*, in the
   Courses tab's order and furniture: Name (title over its code) · Mode ·
   Status · Courses (first + `+N`) · Skills (first + `+N`, the moat on every
   list that can carry it) · Certification (validity, or *None*) · Enrolled
   users · Owner · Last modified · Actions (edit).

   TWO HOSTS, ONE PAGE (owner call 2026-12-11: *"lets start with the table
   grid inside a separate tab inside a space and the one outside as well …
   keep the columns that we already have"*). With `?space=` this is the space's
   Learning Paths tab — `GLB-32.scope('path')` narrows the list and the tab row
   is drawn; without it, every path in every space under the module strip.
   Same columns in both.

   *Create learning path*, the name and the edit pencil open `PTH-02`
   (`path-builder.html`), keeping the space. Records come from `GLB-58`
   (`LMSPathStore`) — the seed plus whatever the builder saved.

   ROW AND BULK ACTIONS (owner call 2026-12-11: *"there should be actions
   similar to what we have for courses here as well and bulk action enabled as
   well"*). `CRS-01`'s furniture: a checkbox column, Edit + ⋮ on the row, and
   `DOM-72`'s bar over the pager. The ⋮ is `[LP-PRD]` BR-1's row list in
   `CRS-01`'s order and words — Audit log · Clone · Move to · the status moves
   this path can make, flat · Delete learning path (never-published drafts).
   The bar is *Move to* and a ⋮ with *Change status* and Cancel.
   🚩 NOT HERE: *Preview as learner*, *Assign learners* and *Learner
   management* — `PTH-05` and path assignment (`[LP-PRD]` 6c.5–6c.7) are not
   built, and a menu item into nothing is worse than none (§12.323).

   🚩 WHAT IS NOT HERE YET, and why:
   · The PRD's grid columns (`[LP-PRD]` BR-1: Version, Space, Assessments,
     Prerequisites). Owner call 2026-12-11 keeps the columns already here —
     §12.319.
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON_EDIT = '<svg class="row-actions__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  const store = window.LMSPathStore;
  const loadPaths = () => {
    const every = store ? store.all() : (window.LMS_PATHS || []).slice();
    return window.LMSSpaceStore ? LMSSpaceStore.scope('path', every) : every;
  };
  let paths = loadPaths();
  const builderHref = id => {
    const href = `path-builder.html${id ? `?id=${encodeURIComponent(id)}` : ''}`;
    return window.LMSSpaceStore ? LMSSpaceStore.scopedHref(href) : href;
  };
  /* LAST MODIFIED STARTS HIDDEN so the default columns fit 1280 without a
     sideways scroll — the Courses tab fits, and this was 230px over.
     *Column settings* turns it on; *Reset* returns to this default. */
  const DEFAULT_HIDDEN = ['updated'];
  const state = { q: '', page: 1, size: 10, density: 'comfort', hidden: new Set(DEFAULT_HIDDEN), picked: new Set() };
  const ICON_KEBAB = '<svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>';

  const courseById = id => (window.LMS_COURSES || []).find(c => c.id === id) || null;
  const skillById = id => (window.LMS_SKILL_TAXONOMY || []).find(s => s.id === id) || null;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) {
    const [y, m, d] = String(iso || '').slice(0, 10).split('-');
    return y && m && d ? `${Number(d)} ${MON[Number(m) - 1]} ${y}` : '';
  }
  const num = n => Number(n || 0).toLocaleString('en-IN');

  /* `CRS-01`'s status words and tones. */
  const STATUS = {
    published: { label: 'Published', tone: 'success' },
    draft:     { label: 'Draft',     tone: 'neutral' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:  { label: 'Archived',  tone: 'warning' },
  };
  /* §7.5's two modes, one builder. */
  const MODE = { curriculum: 'Curriculum', program: 'Program' };
  const MODE_TIP = {
    curriculum: 'Strict order and prerequisites, with recertification',
    program: 'Suggested order, prerequisites relaxed',
  };
  const certLabel = p => (p.certMonths ? `Valid ${p.certMonths} months` : 'None');

  /* First item, then a `+N` badge whose tooltip lists all of them (owner call 2026-12-07: *"on hover will show all, not the extra one"*) — `ASG-01`'s
     cell (`.asg-first`), the same markup. */
  function firstPlus(names) {
    if (!names.length) { return '<span class="course-table__muted">—</span>'; }
    const rest = names.slice(1);
    return `<span class="asg-first"><span class="asg-first__name" data-tooltip="${esc(names[0])}">${esc(names[0])}</span>${
      rest.length ? `<span class="sds-badge sds-badge--neutral sds-badge--compact" tabindex="0"
        data-tooltip="${esc(names.join('\n'))}">+${rest.length}</span>` : ''}</span>`;
  }

  /* ---- Columns — `DOM-74`'s settings hide any but Name ---------------------
     Narrowed 2026-12-11 by the 68px the checkbox and ⋮ columns took, so the
     default set still fits 1280 without a sideways scroll.
     Fixed widths with a table `min-width`, so the table scrolls sideways
     rather than squeezing Name (`ASG-01`'s rule, owner call 2026-12-02). */
  const COLS = [
    { key: 'name', label: 'Name', w: 208, locked: true, cell: p => `<span class="asg-stack">
        <button class="course-table__link asg-name" type="button" data-pth-open="${esc(p.id)}" data-tooltip="${esc(p.title)}">${esc(p.title)}</button>
        <span class="asg-sub">${esc(p.code)}</span></span>` },
    { key: 'mode', label: 'Mode', w: 104,
      cell: p => `<span tabindex="0" data-tooltip="${esc(MODE_TIP[p.mode] || '')}">${esc(MODE[p.mode] || p.mode)}</span>` },
    { key: 'status', label: 'Status', w: 112, cell: p => {
      const st = STATUS[p.status] || STATUS.draft;
      return `<span class="course-table__status" data-tone="${st.tone}">${esc(st.label)}</span>`;
    } },
    { key: 'courses', label: 'Courses', w: 144,
      cell: p => firstPlus(p.courseIds.map(id => (courseById(id) || {}).title || id)) },
    { key: 'skills', label: 'Skills', w: 144,
      cell: p => firstPlus(p.skillIds.map(id => (skillById(id) || {}).name || id)) },
    { key: 'cert', label: 'Certification', w: 120,
      cell: p => (p.certMonths ? esc(certLabel(p)) : '<span class="course-table__muted">None</span>') },
    { key: 'enrolled', label: 'Enrolled users', w: 112,
      cell: p => (p.enrolled ? num(p.enrolled) : '<span class="course-table__muted">—</span>') },
    { key: 'owner', label: 'Owner', w: 132, cell: p => (p.owner && p.owner.name
      ? `<span class="course-table__contributor">
          <span class="course-table__avatar">${p.owner.imageUrl ? `<img src="${esc(p.owner.imageUrl)}" alt="">` : ''}</span>
          <span class="course-table__contributor-name">${esc(p.owner.name)}</span></span>`
      : '<span class="course-table__muted">—</span>') },
    { key: 'updated', label: 'Last modified', w: 130, cell: p => esc(day(p.updatedAt)) },
  ];
  const shownCols = () => COLS.filter(c => c.locked || !state.hidden.has(c.key));

  /* `CRS-01`'s row: a selected row's Edit and ⋮ step aside for the bar. */
  function rowHtml(p, cols) {
    const on = state.picked.has(p.id);
    return `<tr data-pth-row="${esc(p.id)}"${on ? ' class="is-selected"' : ''}>
      <td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" data-pth-pick="${esc(p.id)}"
                 ${on ? 'checked' : ''} aria-label="Select ${esc(p.title)}"></td>
      ${cols.map(c => `<td>${c.cell(p)}</td>`).join('')}
      <td class="course-table__cell--actions"><div class="row-actions${on ? ' row-actions--disabled' : ''}">
        <button class="row-actions__btn" type="button" ${on ? 'aria-disabled="true"' : `data-pth-open="${esc(p.id)}" data-tooltip="Edit learning path"`}
                aria-label="Edit ${esc(p.title)}">${ICON_EDIT}</button>
        <div class="row-actions__kebab-wrap">
          <button class="row-actions__btn" type="button" ${on ? 'aria-disabled="true"' : `data-pth-kebab="${esc(p.id)}" data-tooltip="More actions"`}
                  aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(p.title)}">${ICON_KEBAB}</button>
        </div>
      </div></td>
    </tr>`;
  }
  function tableHtml(list) {
    const cols = shownCols();
    const allOn = list.length && list.every(p => state.picked.has(p.id));
    return `
      <div class="course-table${state.density === 'compact' ? ' course-table--compact' : ''}">
        <div class="course-table__scroll">
          <table class="course-table__table asg-table" aria-label="Learning paths"
                 style="min-width:${cols.reduce((t, c) => t + (c.w || 0), 48 + 88)}px">
            <colgroup><col style="width:48px">${cols.map(c => `<col style="width:${c.w}px">`).join('')}<col style="width:88px"></colgroup>
            <thead><tr><th class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" id="pthPickAll"
                  ${allOn ? 'checked' : ''} aria-label="Select all on this page"></th>${cols.map(c => `<th>${esc(c.label)}</th>`).join('')}<th>Actions</th></tr></thead>
            <tbody>${list.map(p => rowHtml(p, cols)).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  /* ---- Search and filters — `DOM-75`, `ASG-01`'s panel ---------------------- */
  function searched() {
    const q = state.q.trim().toLowerCase();
    if (!q) { return paths; }
    return paths.filter(p => `${p.title} ${p.code}`.toLowerCase().includes(q));
  }
  const uniq = a => Array.from(new Set(a));
  const FACETS = [
    { key: 'status', label: 'Status', values: () => ['published', 'unpublished', 'draft', 'archived'],
      labelFor: v => STATUS[v].label, match: (p, v) => p.status === v },
    { key: 'mode', label: 'Mode', values: () => ['curriculum', 'program'],
      labelFor: v => MODE[v], match: (p, v) => p.mode === v },
    { key: 'cert', label: 'Certification', values: () => ['yes', 'no'],
      labelFor: v => (v === 'yes' ? 'Awards a certificate' : 'No certificate'), match: (p, v) => (v === 'yes') === !!p.certMonths },
    { key: 'owner', label: 'Owner', values: () => uniq(paths.map(p => (p.owner || {}).name).filter(Boolean)),
      labelFor: v => v, match: (p, v) => (p.owner || {}).name === v },
  ];
  const emptyFilters = () => FACETS.reduce((o, f) => { o[f.key] = []; return o; }, {});
  state.filters = emptyFilters();
  let draft = emptyFilters();
  const matchesFilters = (p, fs) => FACETS.every(f => !fs[f.key].length || fs[f.key].some(v => f.match(p, v)));
  const filterCount = () => FACETS.reduce((n, f) => n + state.filters[f.key].length, 0);
  const filtered = () => searched().filter(p => matchesFilters(p, state.filters));

  function renderFilterPanel() {
    const base = searched();
    $('pthFilterBody').innerHTML = FACETS.map((f, i) => {
      const chosen = draft[f.key];
      const others = Object.assign({}, draft, { [f.key]: [] });
      const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
      const rows = f.values().map(v => {
        const n = base.filter(p => matchesFilters(p, others) && f.match(p, v)).length;
        return `<label class="sds-check-row">
          <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-facet="${esc(f.key)}" data-value="${esc(v)}">
          <span>${esc(f.labelFor(v))}</span><span class="ck-meta">${n}</span></label>`;
      }).join('');
      return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${i === 0 ? '' : ' is-collapsed'}" data-pth-acc aria-expanded="${i === 0}">
          <span class="filter-accordion-label">${esc(f.label)}${badge}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${i === 0 ? '' : ' is-hidden'}">${rows}</div>
      </section>`;
    }).join('');
  }
  function setFilterOpen(open) {
    if (open) { draft = JSON.parse(JSON.stringify(state.filters)); renderFilterPanel(); }
    $('pthFilterPanel').classList.toggle('is-open', open);
    $('pthBackdrop').classList.toggle('is-open', open || $('pthCspPanel').classList.contains('is-open'));
    $('pthFilterPanel').setAttribute('aria-hidden', String(!open));
  }
  function syncFilterBadge() {
    const btn = $('pthFilterBtn');
    const n = filterCount();
    let dot = btn.querySelector('.filter-dot');
    if (!n) { if (dot) { dot.remove(); } return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; btn.appendChild(dot); }
    dot.textContent = n;
  }

  /* ---- Settings — `DOM-74`: density and columns ----------------------------- */
  const DENSITIES = [['comfort', 'Comfortable'], ['compact', 'Compact']];
  function renderSettings() {
    $('pthCspDensity').innerHTML = DENSITIES.map(([k, label]) => `
      <label class="csp-radio${state.density === k ? ' is-active' : ''}" data-density="${k}">
        <input type="radio" name="pth-density" ${state.density === k ? 'checked' : ''}><span>${label}</span></label>`).join('');
    $('pthCspCols').innerHTML = COLS.map(c => `
      <label class="sds-check-row">
        <input type="checkbox" data-col="${esc(c.key)}" ${state.hidden.has(c.key) ? '' : 'checked'} ${c.locked ? 'disabled' : ''}>
        <span>${esc(c.label)}</span>${c.locked ? '<span class="ck-meta">Always on</span>' : ''}</label>`).join('');
  }
  function setSettingsOpen(open) {
    $('pthCspPanel').classList.toggle('is-open', open);
    $('pthBackdrop').classList.toggle('is-open', open || $('pthFilterPanel').classList.contains('is-open'));
    $('pthCspPanel').setAttribute('aria-hidden', String(!open));
    if (open) { renderSettings(); }
  }

  function emptyHtml() {
    if (!window.LMSEmptyState) { return '<p>No learning paths match.</p>'; }
    return LMSEmptyState.html({
      illus: 'search',
      title: 'No learning path matches',
      body: 'Try a different name or code, or clear the search and filters.',
    });
  }

  /* Held, not looked up: the render below replaces `#pthBody`'s contents,
     bar included, and puts this same node back. */
  const bulkBar = $('bulkBar');
  function render() {
    const list = filtered();
    const pager = window.LMSPager;
    if (pager) { state.page = Math.min(state.page, pager.pageCount(list.length, state.size)); }
    const shown = pager ? pager.slice(list, state.page, state.size) : list;
    state.picked = new Set([...state.picked].filter(id => paths.some(p => p.id === id)));
    $('pthBody').innerHTML = list.length
      ? tableHtml(shown) + (pager ? pager.html({ page: state.page, pageSize: state.size, total: list.length, prefix: 'pthpg' }) : '')
      : emptyHtml();
    /* `DOM-72` overlays the pager — `CAT-02`'s dock: the shell is rebuilt on
       every render, so the one bar node goes back inside it. */
    $('pthBody').appendChild(bulkBar);
    const box = $('pthPickAll');
    if (box) { box.indeterminate = !box.checked && shown.some(p => state.picked.has(p.id)); }
    bulkBar.hidden = state.picked.size === 0;
    bulkBar.querySelector('#babCount').textContent = state.picked.size;
    bulkBar.querySelector('#babTotal').textContent = list.length;
    $('totalLabel').textContent = `${paths.length} learning paths`;
    if (window.LMSTooltip && LMSTooltip.markTruncated) { LMSTooltip.markTruncated($('pthBody'), '.asg-first__name, .asg-name'); }
  }



  /* ---- Row and bulk actions — `CRS-01`'s, through `GLB-58` ---------------- */
  const toast = (msg, type, extra) => window.LMSToast && LMSToast.show(msg, Object.assign({ type: type || 'success' }, extra || {}));
  const audit = (id, action, summary) => {
    if (window.LMSAuditLog) { LMSAuditLog.append({ entityType: 'path', entityId: id, action, summary }); }
  };
  const refresh = () => { paths = loadPaths(); render(); };
  const byId = id => paths.find(p => p.id === id) || null;

  /* `CRS-01`'s `STATUS_MOVES`: the moves THIS path can make, flat on the row. */
  const STATUS_MOVES = {
    draft:       [['published', 'Publish'], ['archived', 'Archive']],
    published:   [['unpublished', 'Unpublish'], ['archived', 'Archive']],
    unpublished: [['published', 'Publish'], ['archived', 'Archive']],
    archived:    [['unpublished', 'Unarchive']],
  };
  const AUDIT_ACTION = { published: 'path.published', unpublished: 'path.unpublished', archived: 'path.archived', draft: 'path.drafted' };
  const DONE_WORD = { published: 'published', unpublished: 'unpublished', archived: 'archived', draft: 'moved to draft' };

  /* Why this path cannot take this move, or ''. Publish runs the builder's
     gate (`GLB-58.validate`); Archive is refused while a published path needs
     this one first (`[LP-PRD]` §8 #15, its words). */
  function blockedMove(p, to) {
    if (to === 'published') {
      const n = store.blockCount(store.validate(p, false));
      return n ? `${p.title} has ${n} ${n === 1 ? 'error' : 'errors'} to fix before it can be published` : '';
    }
    if (to === 'archived') {
      const needs = store.prerequisiteOf(p.id);
      return needs.length ? `${p.title} is a prerequisite of ${needs.map(x => x.title).join(', ')}. Remove it from those paths first.` : '';
    }
    return '';
  }
  /* The entry `CRS-01`'s `logCourseStatus` writes, in its words. */
  function applyMove(p, to, bulkOf) {
    const was = p.status;
    const out = store.setStatus(p.id, to);
    const unarchiving = was === 'archived' && to !== 'archived';
    const tail = bulkOf > 1 ? ` As part of a bulk action on ${bulkOf} paths.` : '';
    if (window.LMSAuditLog) {
      LMSAuditLog.append({
        entityType: 'path', entityId: p.id,
        action: unarchiving ? 'path.unarchived' : AUDIT_ACTION[to],
        summary: (unarchiving ? 'Restored from the archive. It is unpublished until it is published again.'
          : to === 'published' ? `Published version ${out.version}.` : `Status changed from ${was} to ${to}.`) + tail,
        before: was, after: to,
      });
    }
    return out;
  }

  function changeStatus(p, to) {
    const why = blockedMove(p, to);
    if (why) {
      /* A blocked publish offers the way onward — `GLB-13`'s action, which
         opens the builder where the errors are listed. */
      toast(why, 'error', to === 'published'
        ? { actionLabel: 'Open path', onAction: () => { location.href = builderHref(p.id); } } : null);
      return;
    }
    const go = () => { applyMove(p, to); refresh(); toast(`“${p.title}” ${p.status === 'archived' && to === 'unpublished' ? 'unarchived' : DONE_WORD[to]}`); };
    if (to === 'archived' && window.LMSConfirm) {
      LMSConfirm.open({
        title: 'Archive Learning Path',
        body: `“${p.title}” comes out of the catalog and nobody new can enrol. Anyone part-way through keeps their progress, and you can restore it later.`,
        confirmLabel: 'Archive path',
        onConfirm: go,
      });
      return;
    }
    go();
  }

  function clonePath(p) {
    if (!window.LMSDuplicateCourse) { return; }
    LMSDuplicateCourse.open({
      id: p.id, kind: 'path', title: p.title, spaceRequired: true,
      validate: name => (store.all().some(x => String(x.title).trim().toLowerCase() === name.toLowerCase())
        ? 'A path with this name already exists. Use a different name.' : ''),
      create: (name, spaceId) => {
        const copy = store.duplicate(p.id, name, spaceId);
        if (!copy) { return null; }
        audit(p.id, 'path.cloned', `Cloned as “${name}”, which starts as a draft.`);
        return copy.id;
      },
      onDone: (newId, name) => { refresh(); toast(`“${name}” created as a draft`); },
    });
  }

  function movePaths(ids) {
    if (!window.LMSMoveTo || !window.LMSSpaceStore) { return; }
    LMSMoveTo.open({
      ids, mode: 'spaces', noun: 'paths',
      itemSpaceId: id => { const sp = LMSSpaceStore.spaceOf('path', id); return sp ? sp.id : null; },
      onMoveItems: (moveIds, spaceId, where) => {
        moveIds.forEach(id => { store.move(id, spaceId); audit(id, 'path.moved', `Moved to ${where}.`); });
        state.picked.clear();
        refresh();
        toast(moveIds.length === 1
          ? `“${(byId(moveIds[0]) || store.get(moveIds[0]) || {}).title || 'Path'}” moved to ${where}`
          : `${moveIds.length} paths moved to ${where}`);
      },
    });
  }

  function deletePath(p) {
    if (!store.canDelete(p)) { toast('Only a draft that was never published can be deleted. Archive this path instead.', 'error'); return; }
    LMSConfirm.open({
      title: 'Delete Learning Path',
      body: `“${p.title}” and its content list will be deleted. The courses and assessments in it aren’t affected. This cannot be undone.`,
      confirmLabel: 'Delete path',
      danger: true,
      onConfirm: () => { store.remove(p.id); state.picked.delete(p.id); refresh(); toast(`“${p.title}” deleted`); },
    });
  }

  function openAudit(p) {
    if (!window.LMSAuditLog) { return; }
    LMSAuditLog.open({ title: p.title, entries: LMSAuditLog.forEntity('path', p.id), tools: false });
  }

  function openRowMenu(btn) {
    const p = byId(btn.dataset.pthKebab);
    if (!p || !window.LMSMenu) { return; }
    const moves = (window.LMSSpaceStore && LMSSpaceStore.archivedBySpace && LMSSpaceStore.archivedBySpace(p))
      ? [] : (STATUS_MOVES[p.status] || STATUS_MOVES.draft).map(([v, label]) => ({ value: `status:${v}`, label }));
    LMSMenu.open(btn, [
      { value: 'audit', label: 'Audit log' },
      { separator: true },
      { value: 'clone', label: 'Clone' },
      { value: 'move', label: 'Move to' },
    ].concat(moves.length ? [{ separator: true }].concat(moves) : [])
     .concat(store.canDelete(p) ? [{ separator: true }, { value: 'delete', label: 'Delete learning path', danger: true }] : []),
    v => {
      if (v === 'audit') { openAudit(p); }
      else if (v === 'clone') { clonePath(p); }
      else if (v === 'move') { movePaths([p.id]); }
      else if (v === 'delete') { deletePath(p); }
      else if (v.indexOf('status:') === 0) { changeStatus(p, v.slice(7)); }
    }, { align: 'right' });
  }

  /* `DOM-72`'s ⋮ — *Change status* for the selection. Each path is checked on
     its own: the ones a move does not suit are skipped and counted, never
     forced (Publish runs the gate, Archive the prerequisite rule). */
  function bulkStatus(to) {
    const sel = paths.filter(p => state.picked.has(p.id));
    const run = () => {
      let done = 0; let skipped = 0;
      sel.forEach(p => {
        if (p.status === to || blockedMove(p, to)) { skipped += 1; return; }
        applyMove(p, to, sel.length); done += 1;
      });
      state.picked.clear();
      refresh();
      const word = DONE_WORD[to];
      if (!done) { toast(`None of the selected paths can be ${word}`, 'error'); return; }
      toast(skipped ? `${done} ${done === 1 ? 'path' : 'paths'} ${word}. ${skipped} skipped` : `${done} ${done === 1 ? 'path' : 'paths'} ${word}`);
    };
    if (to === 'archived') {
      LMSConfirm.open({
        title: `Archive ${sel.length} Learning ${sel.length === 1 ? 'Path' : 'Paths'}`,
        body: 'They come out of the catalog and nobody new can enrol. Anyone part-way through keeps their progress. A path that another published path needs first is skipped.',
        confirmLabel: 'Archive paths',
        onConfirm: run,
      });
      return;
    }
    run();
  }
  const closeBulkMenu = () => { $('bulkKebabMenu').hidden = true; $('bulkKebabBtn').setAttribute('aria-expanded', 'false'); };
  $('bulkKebabBtn').addEventListener('click', e => {
    e.stopPropagation();
    const open = $('bulkKebabMenu').hidden;
    $('bulkKebabMenu').hidden = !open;
    $('bulkKebabBtn').setAttribute('aria-expanded', String(open));
  });
  $('bulkKebabMenu').addEventListener('click', e => {
    e.stopPropagation();
    const opt = e.target.closest('[data-bulk-status]');
    closeBulkMenu();
    if (opt) { bulkStatus(opt.dataset.bulkStatus); }
  });
  $('bulkCancel').addEventListener('click', e => { e.stopPropagation(); closeBulkMenu(); state.picked.clear(); render(); });
  $('bulkMoveBtn').addEventListener('click', () => movePaths([...state.picked]));
  $('babSelectAll').addEventListener('click', () => { filtered().forEach(p => state.picked.add(p.id)); render(); });
  document.addEventListener('click', e => { if (!e.target.closest('#bulkKebabMenu, #bulkKebabBtn')) { closeBulkMenu(); } });

  /* ---- Wiring --------------------------------------------------------------- */
  $('searchInput').addEventListener('input', e => {
    state.q = e.target.value;
    state.page = 1;
    $('searchClear').hidden = !state.q;
    render();
  });
  $('searchClear').addEventListener('click', () => {
    state.q = ''; state.page = 1; $('searchInput').value = ''; $('searchClear').hidden = true;
    render(); $('searchInput').focus();
  });
  $('pthFilterBtn').addEventListener('click', e => { e.stopPropagation(); setFilterOpen(true); });
  $('pthSettingsBtn').addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(true); });
  $('pthFilterClose').addEventListener('click', () => setFilterOpen(false));
  $('pthBackdrop').addEventListener('click', () => { setFilterOpen(false); setSettingsOpen(false); });
  $('pthFilterClear').addEventListener('click', () => { draft = emptyFilters(); renderFilterPanel(); });
  $('pthFilterApply').addEventListener('click', () => {
    state.filters = JSON.parse(JSON.stringify(draft));
    state.page = 1;
    setFilterOpen(false); syncFilterBadge(); render();
  });
  $('pthFilterBody').addEventListener('change', e => {
    const k = e.target.dataset.facet;
    if (!k) { return; }
    const v = e.target.dataset.value;
    draft[k] = e.target.checked ? uniq(draft[k].concat(v)) : draft[k].filter(x => x !== v);
    renderFilterPanel();
  });
  [$('pthFilterPanel'), $('pthCspPanel')].forEach(panel => panel.addEventListener('click', e => {
    const acc = e.target.closest('[data-pth-acc]');
    if (acc) {
      acc.classList.toggle('is-collapsed');
      if (acc.nextElementSibling) { acc.nextElementSibling.classList.toggle('is-hidden'); }
      return;
    }
    const row = e.target.closest('[data-density]');
    if (row) { state.density = row.dataset.density; renderSettings(); render(); }
  }));
  $('pthCspCols').addEventListener('change', e => {
    const key = e.target.dataset.col;
    if (!key) { return; }
    if (e.target.checked) { state.hidden.delete(key); } else { state.hidden.add(key); }
    render();
  });
  $('pthCspResetCols').addEventListener('click', () => { state.hidden = new Set(DEFAULT_HIDDEN); renderSettings(); render(); });
  $('pthCspReset').addEventListener('click', () => { state.density = 'comfort'; state.hidden = new Set(DEFAULT_HIDDEN); renderSettings(); render(); });
  $('pthCspClose').addEventListener('click', () => setSettingsOpen(false));
  $('pthCspDone').addEventListener('click', () => setSettingsOpen(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setFilterOpen(false); setSettingsOpen(false); } });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches && t.matches('[data-pthpg-size]')) {
      state.size = Number(t.value) || 10;
      state.page = 1;
      render();
      return;
    }
    /* Select all acts on the current page only — `CRS-01`'s rule. */
    if (t.id === 'pthPickAll') {
      const list = filtered();
      const shown = window.LMSPager ? LMSPager.slice(list, state.page, state.size) : list;
      shown.forEach(p => { if (t.checked) { state.picked.add(p.id); } else { state.picked.delete(p.id); } });
      render();
      return;
    }
    const pick = t.closest && t.closest('[data-pth-pick]');
    if (pick) {
      if (pick.checked) { state.picked.add(pick.dataset.pthPick); } else { state.picked.delete(pick.dataset.pthPick); }
      render();
    }
  });
  document.addEventListener('click', e => {
    if (window.LMSPager) {
      const next = LMSPager.pageFrom(e.target, 'pthpg', state.page, filtered().length, state.size);
      if (next != null) { if (next !== state.page) { state.page = next; render(); } return; }
    }
    if (e.target.closest('[data-pth-act="create"]')) { location.href = builderHref(null); return; }
    const kebab = e.target.closest('[data-pth-kebab]');
    if (kebab) { e.stopPropagation(); openRowMenu(kebab); return; }
    const open = e.target.closest('[data-pth-open]');
    if (open) { location.href = builderHref(open.dataset.pthOpen); }
  });

  render();
}());
