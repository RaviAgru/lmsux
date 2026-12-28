/* =============================================================================
   ASG-01 · Assignment rules   ·   `assignment-rules.js`
   -----------------------------------------------------------------------------
   Owner call 2026-12-02: *"add a tab called assignment rules with a table grid
   like the attached image and create rule button, we will build the create
   rule page after this"*.

   COLUMNS, the reference's: Rule (name over RUL-NNNN) · Status (tag, and the
   date or reason under it) · Requirement · Courses (first, then +N) ·
   Audience (first segment, +N, and learners under it) · Recurrence (cadence,
   and the next run under it) · Created by · Created on (Assign from until
   2026-12-02) · the row kebab.

   🚩 WHAT THE REFERENCE DRAWS AND THIS DOES NOT, and why:
   · *Filters* and *Columns* buttons. The status filter is the `.sds-segmented`
     row above the toolbar, `CRS-10`'s pattern for the one facet that matters
     on this list; a facet panel and column settings are a later pass once the
     list is longer than nine rules (§12.296).
   · The learner count as a LINK. There is no page for a rule's assignees yet,
     and a link to nowhere is worse than plain text.
   · The rule name as a page link. `ASG-02` (create and edit) is the next build
     (owner's words); until then the name, *Create rule* and *Edit rule* say so
     in a toast.
   Rows change in this tab only (activate, deactivate, duplicate, delete): no
   store yet.
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* SDS Alert's Warning glyph is the filled EXCLAMATION-CIRCLE, cut-out in
     `icon-neutralGrey-negative` (sapien-ds alerts.md; 2026-12-08 check — it
     was a triangle). */
  const ICON_WARN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7.5v5.5M12 16.5h.01" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2" stroke-linecap="round"/></svg>';
  const ICON_KEBAB = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';

  /* Seed, then the rules `ASG-02` created in this browser (`lms.asg.rules.v1`),
     newest first among them. */
  const stored = (() => { try { return JSON.parse(localStorage.getItem('lms.asg.rules.v1') || '[]') || []; } catch (e) { return []; } })();
  /* EDITS TO SEEDED RULES (2026-12-02, `ASG-02`'s edit mode): a patch per id in
     `lms.asg.edits.v1`, laid over the seed on load. A rule created here is
     edited in place in `lms.asg.rules.v1` instead. */
  const EDITS = 'lms.asg.edits.v1';
  const edits = (() => { try { return JSON.parse(localStorage.getItem(EDITS) || '{}') || {}; } catch (e) { return {}; } })();
  /* 🚩 *NEVER ACTIVATED* IS A DRAFT SINCE 2026-12-07 (owner call: *"add a
     draft state here which gets created when user clicks on save as draft"*).
     `ASG-02`'s *Save as Inactive* became *Save as draft*, so a rule saved
     under the old name before today is read as the draft it always was. */
  const asDraft = r => (r.status === 'inactive' && r.inactive === 'never'
    ? Object.assign(r, { status: 'draft', inactive: null }) : r);
  const rules = stored.slice().reverse().concat(window.LMS_ASSIGNMENT_RULES || [])
    .map(r => asDraft(Object.assign({}, r, edits[r.id] || {})));
  /* `page` / `size` for `DOM-71` (owner call 2026-12-02: *"add table
     pagination"*) — the host owns them, the pager draws the row. */
  const state = { q: '', seg: 'all', page: 1, size: 10, density: 'comfort', hidden: new Set() };

  const courseById = id => (window.LMS_COURSES || []).find(c => c.id === id) || null;
  const segById = id => (window.LMS_SEGMENTS || []).find(s => s.id === id) || null;
  const today = () => new Date().toISOString().slice(0, 10);

  /* *25 Jan 2026* — `CRS-10`'s written date, the SDS day-first form. */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) {
    const [y, m, d] = String(iso || '').slice(0, 10).split('-');
    return y && m && d ? `${Number(d)} ${MON[Number(m) - 1]} ${y}` : '';
  }
  const shortDay = iso => day(iso).split(' ').slice(0, 2).join(' ');
  const num = n => Number(n || 0).toLocaleString('en-IN');

  /* ---- Status ------------------------------------------------------------ */
  const STATUS = {
    active:    { label: 'Active',    tone: 'success' },
    scheduled: { label: 'Scheduled', tone: 'info' },
    inactive:  { label: 'Inactive',  tone: 'neutral' },
    /* `CRS-10`'s Draft tag, same tone. */
    draft:     { label: 'Draft',     tone: 'neutral' },
  };
  function statusSub(r) {
    if (r.status === 'scheduled') { return `Starts ${day(r.startAt)}`; }
    /* No hover on a draft (owner call 2026-12-08: *"remove tooltip from
       draft"*) — it read *Not activated yet*, which the tag already says. */
    if (r.status === 'draft') { return ''; }
    if (r.status !== 'inactive') { return ''; }
    if (r.inactive === 'ended') { return `Ended on ${day(r.endedAt)}`; }
    if (r.inactive === 'deactivated') { return `Deactivated on ${day(r.deactivatedAt)}`; }
    return 'Not activated yet';
  }

  /* ---- Segments (status filter) — `CRS-10`'s `.sds-segmented` ------------- */
  const SEGMENTS = [
    { key: 'all', label: 'All', match: () => true },
    { key: 'active', label: 'Active', match: r => r.status === 'active' },
    { key: 'scheduled', label: 'Scheduled', match: r => r.status === 'scheduled' },
    { key: 'inactive', label: 'Inactive', match: r => r.status === 'inactive' },
    { key: 'draft', label: 'Draft', match: r => r.status === 'draft' },
  ];
  function searched() {
    const q = state.q.trim().toLowerCase();
    if (!q) { return rules; }
    return rules.filter(r => `${r.name} ${r.code}`.toLowerCase().includes(q));
  }
  /* Search, then the applied filters — what the segments count and the table
     shows. (The filter panel counts over `searched()` so each facet says what
     it would add.) */
  const filtered = () => searched().filter(r => matchesFilters(r, state.filters));
  function segHtml() {
    const base = filtered();
    return `
      <div class="sds-segmented" role="tablist" aria-label="Filter by status">
        ${SEGMENTS.map(s => {
          const on = s.key === state.seg;
          const n = base.filter(s.match).length;
          return `<button class="sds-segmented__item${on ? ' is-active' : ''}" role="tab" type="button"
                    aria-selected="${on}" data-asg-seg="${s.key}">${esc(s.label)}${
                    n ? `<span class="sds-segmented__badge">${n}</span>` : ''}</button>`;
        }).join('')}
      </div>`;
  }

  /* ---- Cells -------------------------------------------------------------- */
  /* First item, then a `+N` badge whose tooltip lists all of them (owner call 2026-12-07: *"on hover will show all, not the extra one"*) — `CAT-01`'s
     audience cell, the same badge. */
  function firstPlus(names) {
    if (!names.length) { return '<span class="course-table__muted">—</span>'; }
    const rest = names.slice(1);
    return `<span class="asg-first"><span class="asg-first__name" data-tooltip="${esc(names[0])}">${esc(names[0])}</span>${
      rest.length ? `<span class="sds-badge sds-badge--neutral sds-badge--compact" tabindex="0"
        data-tooltip="${esc(names.join('\n'))}">+${rest.length}</span>` : ''}</span>`;
  }
  function audienceSub(r) {
    if (r.status === 'scheduled') {
      const n = r.segmentIds.reduce((t, id) => t + ((segById(id) || {}).userCount || 0), 0);
      return `${num(n)} learners on ${shortDay(r.startAt)}`;
    }
    if (r.status === 'draft') { return r.segmentIds.length ? 'Not assigned yet' : ''; }
    if (r.learners == null) { return 'Assigned on the first run'; }
    return `${num(r.learners)} learner${r.learners === 1 ? '' : 's'}`;
  }
  function recurrence(r) {
    /* A draft has no run planned, so no *Next* under its cadence. */
    if (r.status === 'draft') { return Object.assign(recurrenceOf(r), { sub: '' }); }
    return recurrenceOf(r);
  }
  function recurrenceOf(r) {
    if (r.recurDays) {
      return { main: `Every ${r.recurDays} day${r.recurDays === 1 ? '' : 's'}`, sub: r.nextRunAt ? `Next ${day(r.nextRunAt)}` : '' };
    }
    if (!r.recurMonths) { return { main: 'Doesn’t repeat', sub: '' }; }
    const main = `Every ${r.recurMonths} month${r.recurMonths === 1 ? '' : 's'}`;
    return { main, sub: r.nextRunAt ? `Next ${day(r.nextRunAt)}` : '' };
  }

  /* ---- Columns — `DOM-74`'s settings hide any but Rule ------------------
     (owner call 2026-12-02: *"add filters and settings actions to the
     table"*). One definition per column, so the colgroup, the header and the
     cells cannot disagree about which are showing. */
  const COLS = [
    /* 🚩 THE RULE COLUMN HAS A FLOOR (2026-12-02). It was the one fluid
       column, so Created by and Created on squeezed it to *An…* at 1280. It
       takes 220 and the columns keep their widths: the table scrolls sideways
       when they do not fit (owner call 2026-12-02: *"no need to fit, its fine
       if table scrolls"*) — `tableHtml` sets the `min-width`. */
    { key: 'rule', label: 'Rule', w: 220, locked: true, cell: r => `<span class="asg-stack">
        ${/* NOT A LINK (owner call 2026-12-08: *"make these non clickable"*):
             the rule opens from the kebab's *Edit Rule*. */''}
        <span class="asg-name asg-name--text" data-tooltip="${esc(r.name)}">${esc(r.name)}</span>
        <span class="asg-sub">${esc(r.code)}</span></span>` },
    /* THE STATUS'S DATE OR REASON IS ON HOVER (owner call 2026-12-02: *"show
       this on hover"*) — `CRS-10`'s Enrolment status tag does the same. */
    { key: 'status', label: 'Status', w: 140, cell: r => {
      const st = STATUS[r.status] || STATUS.inactive;
      const sub = statusSub(r);
      return `<span class="course-table__status" data-tone="${st.tone}"${
        sub ? ` data-tooltip="${esc(sub)}" tabindex="0"` : ''}>${esc(st.label)}</span>`;
    } },
    { key: 'requirement', label: 'Requirement', w: 110, cell: r => (r.priority === 'optional' ? 'Optional' : 'Mandatory') },
    { key: 'courses', label: 'Courses', w: 200,
      cell: r => firstPlus(r.courseIds.map(id => (courseById(id) || {}).title || id)) },
    { key: 'audience', label: 'Audience', w: 200, cell: r => `<span class="asg-stack">${
        firstPlus(r.segmentIds.map(id => (segById(id) || {}).name || id))}<span class="asg-sub">${esc(audienceSub(r))}</span></span>` },
    { key: 'recurrence', label: 'Recurrence', w: 150, cell: r => {
      const rec = recurrence(r);
      return `<span class="asg-stack"><span class="asg-title">${esc(rec.main)}</span>${rec.sub ? `<span class="asg-sub">${esc(rec.sub)}</span>` : ''}</span>`;
    } },
    /* CREATED BY · CREATED ON, NOT ASSIGN FROM (owner call 2026-12-02:
       *"remove assign from column and add created by and created on
       columns"*). The person is `OBJ-01` / `ASM-01`'s contributor cell (avatar
       and name); the date keeps this table's own `day()` format. A rule saved
       in this browser before the field existed has neither, and says so with
       a dash. */
    { key: 'createdBy', label: 'Created by', w: 180, cell: r => (r.createdBy && r.createdBy.name
      ? `<span class="course-table__contributor">
          <span class="course-table__avatar">${r.createdBy.imageUrl ? `<img src="${esc(r.createdBy.imageUrl)}" alt="">` : ''}</span>
          <span class="course-table__contributor-name">${esc(r.createdBy.name)}</span></span>`
      : '<span class="course-table__muted">—</span>') },
    { key: 'createdAt', label: 'Created on', w: 120,
      cell: r => (r.createdAt ? esc(day(r.createdAt)) : '<span class="course-table__muted">—</span>') },
  ];
  const shownCols = () => COLS.filter(c => c.locked || !state.hidden.has(c.key));

  function rowHtml(r, cols) {
    return `<tr data-asg-row="${esc(r.id)}">
      ${cols.map(c => `<td>${c.cell(r)}</td>`).join('')}
      <td class="course-table__cell--actions">
        <button class="row-actions__btn" type="button" data-asg-kebab="${esc(r.id)}"
                aria-haspopup="menu" aria-label="Actions for ${esc(r.name)}" data-tooltip="More actions">${ICON_KEBAB}</button>
      </td>
    </tr>`;
  }

  function tableHtml(list) {
    const cols = shownCols();
    return `
      <div class="course-table${state.density === 'compact' ? ' course-table--compact' : ''}">
        <div class="course-table__scroll">
          <table class="course-table__table asg-table" aria-label="Assignment rules"
                 style="min-width:${cols.reduce((t, c) => t + (c.w || 0), 56)}px">
            <colgroup>${cols.map(c => `<col style="width:${c.w}px">`).join('')}<col style="width:56px"></colgroup>
            <thead><tr>${cols.map(c => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead>
            <tbody>${list.map(r => rowHtml(r, cols)).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  /* ---- Filters — `DOM-75`, `CRS-10`'s panel: a DRAFT applied on *Apply
     filters*, counts against the other facets. Status stays on the segmented
     control above, which already answers it. ------------------------------- */
  const uniq = a => Array.from(new Set(a));
  const FACETS = [
    { key: 'requirement', label: 'Requirement', values: () => ['mandatory', 'optional'],
      labelFor: v => (v === 'optional' ? 'Optional' : 'Mandatory'), match: (r, v) => (r.priority || 'mandatory') === v },
    { key: 'recurrence', label: 'Recurrence', values: () => ['repeats', 'once'],
      labelFor: v => (v === 'once' ? 'Doesn’t repeat' : 'Repeats'), match: (r, v) => (v === 'once' ? !(r.recurMonths || r.recurDays) : !!(r.recurMonths || r.recurDays)) },
    { key: 'courses', label: 'Courses', values: () => uniq(rules.flatMap(r => r.courseIds)),
      labelFor: v => (courseById(v) || {}).title || v, match: (r, v) => r.courseIds.includes(v) },
    { key: 'audience', label: 'Audience', values: () => uniq(rules.flatMap(r => r.segmentIds)),
      labelFor: v => (segById(v) || {}).name || v, match: (r, v) => r.segmentIds.includes(v) },
    /* CREATED BY · CREATED ON (owner call 2026-12-07: *"add filters for created
       by and created on as well"*). Created by is a checklist of the admins
       who made a rule on this list; Created on is a From → To range — the
       `kind: 'dates'` shape `ILT-02`'s session filter already uses, through
       `LMSSettingsFields.dateRange`. Either end can be left open. */
    { key: 'createdBy', label: 'Created by',
      values: () => uniq(rules.map(r => (r.createdBy && r.createdBy.name) || '').filter(Boolean)).sort(),
      labelFor: v => v, match: (r, v) => !!(r.createdBy && r.createdBy.name === v) },
    { key: 'createdOn', label: 'Created on', kind: 'dates' },
  ];
  const isDates = f => f.kind === 'dates';
  const emptyFilters = () => FACETS.reduce((o, f) => { o[f.key] = isDates(f) ? { from: '', to: '' } : []; return o; }, {});
  const facetOn = (f, fs) => (isDates(f) ? !!(fs[f.key].from || fs[f.key].to) : fs[f.key].length > 0);
  const inRange = (r, rg) => {
    const d = (r.createdAt || '').slice(0, 10);
    if (!d) { return false; }
    return (!rg.from || d >= rg.from) && (!rg.to || d <= rg.to);
  };
  state.filters = emptyFilters();
  let draft = emptyFilters();
  const matchesFilters = (r, fs) => FACETS.every(f => (isDates(f)
    ? (!facetOn(f, fs) || inRange(r, fs[f.key]))
    : (!fs[f.key].length || fs[f.key].some(v => f.match(r, v)))));
  const filterCount = () => FACETS.reduce((n, f) => n + (isDates(f) ? (facetOn(f, state.filters) ? 1 : 0) : state.filters[f.key].length), 0);

  function renderFilterPanel() {
    const base = searched();
    $('asgFilterBody').innerHTML = FACETS.map((f, i) => {
      if (isDates(f)) {
        const rg = draft[f.key];
        const on = facetOn(f, draft);
        return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${on ? '' : ' is-collapsed'}" data-asg-acc aria-expanded="${on}">
          <span class="filter-accordion-label">${esc(f.label)}${on ? '<span class="filter-accordion-count">1</span>' : ''}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${on ? '' : ' is-hidden'}"><div class="filter-dates">${window.LMSSettingsFields
          ? LMSSettingsFields.dateRange(['asgCrFrom', 'asgCrTo'], [rg.from, rg.to], { min: rg.from || '' }) : ''}</div></div>
      </section>`;
      }
      const chosen = draft[f.key];
      const others = Object.assign({}, draft, { [f.key]: isDates(f) ? { from: '', to: '' } : [] });
      const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
      const rows = f.values().map(v => {
        const n = base.filter(r => matchesFilters(r, others) && f.match(r, v)).length;
        return `<label class="sds-check-row">
          <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-facet="${esc(f.key)}" data-value="${esc(v)}">
          <span>${esc(f.labelFor(v))}</span><span class="ck-meta">${n}</span></label>`;
      }).join('');
      return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${i === 0 ? '' : ' is-collapsed'}" data-asg-acc aria-expanded="${i === 0}">
          <span class="filter-accordion-label">${esc(f.label)}${badge}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${i === 0 ? '' : ' is-hidden'}">${rows}</div>
      </section>`;
    }).join('');
  }
  function setFilterOpen(open) {
    if (open) { draft = JSON.parse(JSON.stringify(state.filters)); renderFilterPanel(); }
    $('asgFilterPanel').classList.toggle('is-open', open);
    $('asgBackdrop').classList.toggle('is-open', open || $('asgCspPanel').classList.contains('is-open'));
    $('asgFilterPanel').setAttribute('aria-hidden', String(!open));
  }
  function syncFilterBadge() {
    const btn = $('asgFilterBtn');
    const n = filterCount();
    let dot = btn.querySelector('.filter-dot');
    if (!n) { if (dot) { dot.remove(); } return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; btn.appendChild(dot); }
    dot.textContent = n;
  }

  /* ---- Settings — `DOM-74`, `CRS-10`'s panel: density and columns -------- */
  const DENSITIES = [['comfort', 'Comfortable'], ['compact', 'Compact']];
  function renderSettings() {
    $('asgCspDensity').innerHTML = DENSITIES.map(([k, label]) => `
      <label class="csp-radio${state.density === k ? ' is-active' : ''}" data-density="${k}">
        <input type="radio" name="asg-density" ${state.density === k ? 'checked' : ''}><span>${label}</span></label>`).join('');
    $('asgCspCols').innerHTML = COLS.map(c => `
      <label class="sds-check-row">
        <input type="checkbox" data-col="${esc(c.key)}" ${state.hidden.has(c.key) ? '' : 'checked'} ${c.locked ? 'disabled' : ''}>
        <span>${esc(c.label)}</span>${c.locked ? '<span class="ck-meta">Always on</span>' : ''}</label>`).join('');
  }
  function setSettingsOpen(open) {
    $('asgCspPanel').classList.toggle('is-open', open);
    $('asgBackdrop').classList.toggle('is-open', open || $('asgFilterPanel').classList.contains('is-open'));
    $('asgCspPanel').setAttribute('aria-hidden', String(!open));
    if (open) { renderSettings(); }
  }

  function emptyHtml() {
    if (!window.LMSEmptyState) { return '<p>No rules match.</p>'; }
    return LMSEmptyState.html({
      illus: 'search',
      title: 'No rule matches',
      body: 'Try a different name or ID, or clear the search and filters.',
    });
  }

  function render() {
    $('asgSeg').innerHTML = segHtml();
    const seg = SEGMENTS.find(s => s.key === state.seg) || SEGMENTS[0];
    const list = filtered().filter(seg.match);
    const pager = window.LMSPager;
    if (pager) { state.page = Math.min(state.page, pager.pageCount(list.length, state.size)); }
    const shown = pager ? pager.slice(list, state.page, state.size) : list;
    $('asgBody').innerHTML = list.length
      ? tableHtml(shown) + (pager ? pager.html({ page: state.page, pageSize: state.size, total: list.length, prefix: 'asgpg' }) : '')
      : emptyHtml();
    $('totalLabel').textContent = `${rules.length} assignment rules`;
    if (window.LMSTooltip && LMSTooltip.markTruncated) { LMSTooltip.markTruncated($('asgBody'), '.asg-first__name, .asg-name'); }
  }

  /* ---- Actions ------------------------------------------------------------ */
  /* EDIT (2026-12-02): `ASG-02` in edit mode, from the kebab's *Edit Rule* and
     from the rule's name. Only the fields marked editable change; the patch is
     stored here — over the seed, or in place for a rule created in this
     browser. */
  function openEdit(r) {
    if (!window.LMSRuleWizard) { return; }
    LMSRuleWizard.open({
      rule: r,
      onSaved: patch => {
        Object.assign(r, patch);
        try {
          if (r.createdHere) {
            const list = JSON.parse(localStorage.getItem('lms.asg.rules.v1') || '[]') || [];
            const at = list.findIndex(x => x.id === r.id);
            if (at > -1) { Object.assign(list[at], patch); localStorage.setItem('lms.asg.rules.v1', JSON.stringify(list)); }
          } else {
            edits[r.id] = Object.assign({}, edits[r.id] || {}, patch);
            localStorage.setItem(EDITS, JSON.stringify(edits));
          }
        } catch (e) { /* private mode: the edit holds for this tab */ }
        render();
      },
    });
  }

  /* ---- Activate ----------------------------------------------------------
     🚩 THE END DATE IS SHOWN, AND EDIT IS OFFERED BESIDE ACTIVATE (owner call
     2026-12-07: *"while activating a rule, show the user the end date that is
     set while creating and in the option users will have activate or edit. if
     the end date has already passed user will be shown only the edit button at
     primary instead of activate"*). Ends is one of `ASG-02`'s editable fields,
     so a rule about to be switched back on is the moment to check it.
     · The secondary button is *Edit*, not *Cancel* — `GLB-11`'s
       `onCancel('cancel')` tells it apart from the X, Escape and the blanket,
       which still just close (`DOM-131`'s *Edit settings* precedent).
     · AN END DATE IN THE PAST LEAVES NOTHING TO ACTIVATE: the rule would end
       on its first run. *Edit* becomes the primary and the only button, and
       the body says why. A rule that ENDED (`inactive: 'ended'`) counts as
       past even without a stored date, since its end is what stopped it.
     · *After N cycles* is printed as the count. Which cycle the rule is on is
       not stored on the preview's rules, so no date is derived from it. */
  function endOf(r) {
    if (r.ends === 'date' && r.endsOn) { return { kind: 'date', date: r.endsOn, past: r.endsOn <= today() }; }
    if (r.inactive === 'ended') { return { kind: 'date', date: r.endedAt || '', past: true }; }
    if (r.ends === 'cycles' && r.endsAfter) { return { kind: 'cycles', n: Number(r.endsAfter), past: false }; }
    return { kind: 'never', past: false };
  }
  /* 🚩 THE DIALOG IS LEAD + FACTS (owner call 2026-12-07: *"design this modal
     better to make the information hierarchy clearer"*). It was one run-on
     sentence with the end date in bold at its tail. Now it follows SDS
     Modal's confirmation shape: the title asks the question, one lead line
     states the OUTCOME (when it starts assigning), and `GLB-11`'s fact list
     (`.cf-facts`) answers the four things an admin checks before switching a
     rule back on — what it assigns, to whom, how often, and until when.
     A PASSED END DATE leads with an SDS warning alert instead, and the facts
     stay underneath so the admin can see what Edit is for. */
  function factsHtml(r, end) {
    const courses = r.courseIds.map(id => (courseById(id) || {}).title || id);
    const segs = r.segmentIds.map(id => (segById(id) || {}).name || id);
    const people = r.segmentIds.reduce((t, id) => t + ((segById(id) || {}).userCount || 0), 0);
    const rec = recurrenceOf(r).main;
    const ends = end.kind === 'date' ? day(end.date)
      : end.kind === 'cycles' ? `After ${end.n} cycle${end.n === 1 ? '' : 's'}`
      : 'Never';
    const row = (k, v, sub) => `
        <div class="cf-facts__row"><dt class="cf-facts__k">${esc(k)}</dt>
          <dd class="cf-facts__v">${v}${sub ? `<span class="cf-facts__sub">${esc(sub)}</span>` : ''}</dd></div>`;
    return `<dl class="cf-facts">
        ${row('Courses', firstPlus(courses))}
        ${row('Audience', firstPlus(segs), `${num(people)} ${people === 1 ? 'person' : 'people'} today`)}
        ${row('Repeats', esc(rec))}
        ${row('Ends', `<span class="${end.past ? 'cf-facts__past' : ''}">${esc(ends)}</span>`)}
      </dl>`;
  }
  function confirmActivate(r) {
    const end = endOf(r);
    const future = r.startAt > today();
    if (end.past) {
      LMSConfirm.open({
        title: `Activate “${r.name}”?`,
        bodyHtml: `
          <div class="sds-alert sds-alert--warning sds-alert--single" role="status">
            <span class="sds-alert__icon">${ICON_WARN}</span>
            ${/* SDS *Informative Single* (owner call 2026-12-08: *"check sds
                 alert banner"*): a title for what happened, a body for the
                 fix. It was one sentence in the body slot with no title. */''}
            <div class="sds-alert__body">
              <p class="sds-alert__title">End date has passed</p>
              <p class="sds-alert__text">Edit the rule to set a later end date, then activate it.</p>
            </div>
          </div>
          ${factsHtml(r, end)}`,
        confirmLabel: 'Edit',
        hideCancel: true,
        onConfirm: () => openEdit(r),
      });
      return;
    }
    LMSConfirm.open({
      title: `Activate “${r.name}”?`,
      bodyHtml: `
        <p class="cf-lead">${future ? `It starts assigning on ${esc(day(r.startAt))}.`
          : 'It starts assigning on its next run.'}</p>
        ${factsHtml(r, end)}`,
      confirmLabel: 'Activate',
      cancelLabel: 'Edit',
      onCancel: why => { if (why === 'cancel') { openEdit(r); } },
      onConfirm: () => {
        Object.assign(r, { status: future ? 'scheduled' : 'active', inactive: null });
        render();
        LMSToast.success(`“${r.name}” ${future ? 'scheduled' : 'activated'}.`);
      },
    });
  }

  function openKebab(btn, r) {
    const items = [{ value: 'edit', label: 'Edit Rule' }, { value: 'clone', label: 'Clone' }, { separator: true }];
    /* A DRAFT IS ACTIVATED FROM `ASG-02`, NOT HERE (2026-12-07): it may be
       unfinished, and only the panel can show which field is missing. So its
       kebab has no Activate or Deactivate — *Edit Rule* is the way on. */
    if (r.status === 'inactive') { items.push({ value: 'activate', label: 'Activate' }); }
    else if (r.status !== 'draft') { items.push({ value: 'deactivate', label: 'Deactivate' }); }
    /* Delete only for a rule that never ran — a draft: one that has assigned
       anybody is part of their enrolment history, so it is deactivated instead. */
    if (r.status === 'draft') {
      items.push({ value: 'delete', label: 'Delete Rule', danger: true });
    }
    LMSMenu.open(btn, items, v => {
      if (v === 'edit') { openEdit(r); return; }
      /* CLONE opens `ASG-02` as a NEW rule prefilled from this one (owner
         call 2026-12-02); nothing is created until it is saved there. */
      if (v === 'clone') { openCreate(r); return; }
      if (v === 'deactivate') {
        LMSConfirm.open({
          title: `Deactivate “${r.name}”?`,
          body: 'It stops assigning on its next run. People it already assigned keep their enrolments.',
          confirmLabel: 'Deactivate',
          onConfirm: () => {
            Object.assign(r, { status: 'inactive', inactive: 'deactivated', deactivatedAt: today(), nextRunAt: null });
            render();
            LMSToast.success(`“${r.name}” deactivated.`);
          },
        });
        return;
      }
      if (v === 'activate') { confirmActivate(r); return; }
      if (v === 'delete') {
        LMSConfirm.open({
          title: `Delete “${r.name}”?`,
          /* Copy skill, update mode (owner call 2026-12-08: *"write better
             copy"*): what goes, what it touches, whether it comes back
             (§11 Modals, destructive). *Permanently* carries the last. */
          body: 'This draft will be permanently deleted. It never ran, so no learners or enrolments are affected.',
          confirmLabel: 'Delete',
          danger: true,
          onConfirm: () => {
            rules.splice(rules.indexOf(r), 1);
            render();
            LMSToast.success(`“${r.name}” deleted`);
          },
        });
      }
    }, { align: 'right' });
  }

  /* ---- Wiring ------------------------------------------------------------- */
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
  $('asgFilterBtn').addEventListener('click', e => { e.stopPropagation(); setFilterOpen(true); });
  $('asgSettingsBtn').addEventListener('click', e => { e.stopPropagation(); setSettingsOpen(true); });
  $('asgFilterClose').addEventListener('click', () => setFilterOpen(false));
  $('asgBackdrop').addEventListener('click', () => { setFilterOpen(false); setSettingsOpen(false); });
  $('asgFilterClear').addEventListener('click', () => { draft = emptyFilters(); renderFilterPanel(); });
  $('asgFilterApply').addEventListener('click', () => {
    state.filters = JSON.parse(JSON.stringify(draft));
    state.page = 1;
    setFilterOpen(false); syncFilterBadge(); render();
  });
  $('asgFilterBody').addEventListener('change', e => {
    const fk = e.target.dataset.cbField;
    if (fk === 'asgCrFrom' || fk === 'asgCrTo') {
      draft.createdOn[fk === 'asgCrFrom' ? 'from' : 'to'] = e.target.value || '';
      /* A To before the From is not a range — drop the To rather than show none. */
      if (draft.createdOn.from && draft.createdOn.to && draft.createdOn.to < draft.createdOn.from) { draft.createdOn.to = ''; }
      renderFilterPanel();
      return;
    }
    const k = e.target.dataset.facet;
    if (!k) { return; }
    const v = e.target.dataset.value;
    draft[k] = e.target.checked ? uniq(draft[k].concat(v)) : draft[k].filter(x => x !== v);
    renderFilterPanel();
  });
  [$('asgFilterPanel'), $('asgCspPanel')].forEach(panel => panel.addEventListener('click', e => {
    const acc = e.target.closest('[data-asg-acc]');
    if (acc) {
      acc.classList.toggle('is-collapsed');
      if (acc.nextElementSibling) { acc.nextElementSibling.classList.toggle('is-hidden'); }
      return;
    }
    const row = e.target.closest('[data-density]');
    if (row) { state.density = row.dataset.density; renderSettings(); render(); }
  }));
  $('asgCspCols').addEventListener('change', e => {
    const key = e.target.dataset.col;
    if (!key) { return; }
    if (e.target.checked) { state.hidden.delete(key); } else { state.hidden.add(key); }
    render();
  });
  $('asgCspResetCols').addEventListener('click', () => { state.hidden = new Set(); renderSettings(); render(); });
  $('asgCspReset').addEventListener('click', () => { state.density = 'comfort'; state.hidden = new Set(); renderSettings(); render(); });
  $('asgCspClose').addEventListener('click', () => setSettingsOpen(false));
  $('asgCspDone').addEventListener('click', () => setSettingsOpen(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { setFilterOpen(false); setSettingsOpen(false); } });

  document.addEventListener('change', e => {
    if (e.target.matches && e.target.matches('[data-asgpg-size]')) {
      state.size = Number(e.target.value) || 10;
      state.page = 1;
      render();
    }
  });
  document.addEventListener('click', e => {
    const seg = e.target.closest('[data-asg-seg]');
    if (seg) { state.seg = seg.dataset.asgSeg; state.page = 1; render(); return; }
    if (window.LMSPager) {
      const seg0 = SEGMENTS.find(x => x.key === state.seg) || SEGMENTS[0];
      const next = LMSPager.pageFrom(e.target, 'asgpg', state.page, filtered().filter(seg0.match).length, state.size);
      if (next != null) { if (next !== state.page) { state.page = next; render(); } return; }
    }
    /* *Create rule* opens `ASG-02` as a full-width panel over this page
       (2026-12-02); a saved rule lands at the top of the list. */
    if (e.target.closest('[data-asg-act="create"]')) { openCreate(null); return; }
    const k = e.target.closest('[data-asg-kebab]');
    if (k) {
      e.stopPropagation();
      const r = rules.find(x => x.id === k.dataset.asgKebab);
      if (r) { openKebab(k, r); }
    }
  });

  function openCreate(prefill) {
    if (!window.LMSRuleWizard) { return; }
    LMSRuleWizard.open({
      prefill: prefill || null,
      onSaved: rule => {
        rules.unshift(Object.assign({}, rule));
        state.seg = 'all'; state.page = 1;
        render();
      },
    });
  }

  render();
  /* `?create=1` opens the panel on arrival — the address the retired
     `assignment-rule.html` page used to be. */
  if (new URLSearchParams(location.search).get('create') === '1') { openCreate(); }
}());
