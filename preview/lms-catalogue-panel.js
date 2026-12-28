/* =============================================================================
   DOM-155 · Catalog settings — create and edit, one panel
   -----------------------------------------------------------------------------
   REBUILT 2026-12-08 to `[CAT-PRD]` (master reference §7.8, §12.308).

   One panel for CREATE and EDIT (`SPC-02`/`SPC-03`'s rule, and the PRD's: *a
   new catalog is never half-configured*). Three fields:
     Name              required, max 120, unique among live catalogs
                       (trimmed, case-insensitive — EC-01, EC-02)
     Description       optional, max 500, with an N/500 counter (EC-26)
     Learner audience  User Assignments, in `DOM-141`'s list (search, rows,
                       roll row, stacked panel — owner call 2026-12-08, was
                       `DOM-105`'s card list). Empty means NOBODY sees the
                       catalog. No headcount total here (D-07) — the reach is
                       the background job's, shown on `CAT-01`/`CAT-02`.
     Admins with access  (owner call 2026-12-08) the PRD's Admin visibility —
                       people who may work on THIS catalog, each with a role
                       from a dropdown: Manages courses · Manages audience ·
                       Manages both (owner ruling the same day: a dropdown per
                       person, set per catalog, rather than the PRD's
                       role-from-platform-permission). New rows start on
                       *Manages courses*. `SPC-03`'s access list, reused: the
                       same search-to-add, bordered list, roll row past five
                       and a stacked *Admins with access* panel (search past
                       ten). People only — an audience cannot administer.

   🚩 EXPLICIT SAVE, replacing write-on-change (owner ruling 2026-12-08). The
   panel edits a DRAFT; *Create catalog* / *Save changes* commits it. Closing
   with unsaved edits — ×, Cancel, Escape, the blanket — asks *Discard
   Changes?* (EC-28); saving with nothing changed just closes (EC-27).

   Refused saves stay in the panel with an in-panel alert (`GLB-18` error):
     EC-19  the catalog was deleted while the panel was open
     EC-20  somebody else saved it after the panel opened (`updatedAt` moved)
   EC-21 (lost permission) has no trigger while permissions are deferred
   (§12.304); EC-29 (system failure) has none in a preview with no network.

   🚩 TWO STEPS (owner call 2026-12-08: *"convert this into to a 2 step
   stepper based flow with 1st step as details with name desc and admin with
   access and second step as audience with learner audience field"*).
     1 Details   Name · Description · Admins with access   Cancel · Next
     2 Audience  Learner audience                          Back · Create catalog / Save changes
   `DOM-151`'s stepper markup and classes (`.au-stepper`), as `ASG-02` reuses
   them. *Next* checks the name first, so a bad name never reaches step 2; a
   name refused at commit (taken in the meantime) sends the panel back to step
   1 with the error. Both modes walk the same two steps.

   Retired with the rebuild: *How is it reached?* (Listed / Unlisted) and
   *Colour* — §12.301, §12.305.

   Usage:
     LMSCataloguePanel.open({ id: 'cat_001', onSaved: c => {} });   // edit
     LMSCataloguePanel.open({ onCreated: c => {} });                // create
   ============================================================================= */
window.LMSCataloguePanel = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = id => document.getElementById(id);
  const NAME_MAX = 120;
  const DESC_MAX = 500;
  const ICON_ERR = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M9 9l6 6M15 9l-6 6" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2" stroke-linecap="round"/></svg>';

  let mounted = false;
  let opts = {};
  let draft = null;      // the values being edited
  let base = null;       // what the panel opened with — the dirty check and EC-20
  let creating = false;
  let errors = {};       // field → message, shown after a save attempt
  let alertMsg = '';     // the in-panel alert (EC-19, EC-20)
  let step = 1;          // 1 Details · 2 Audience
  const STEPS = [[1, 'Details'], [2, 'Audience']];
  const ICON_TICK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12 9 17 20 6"/></svg>';
  /* The create-mode info banner, dismissed for the rest of this page visit. */
  let noteDismissed = false;
  const ICON_INFO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const ICON_CLOSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>';
  /* Each list's typeahead text — panel state, never saved. */
  const query = { ua: '', admin: '' };
  let accessOpen = null; // which list the stacked panel shows: 'ua' · 'admin' · null
  let accessQ = '';

  /* `SPC-03`'s scale rules, its numbers: past FIVE the list shows three rows
     and a roll row into the stacked panel; past TEN that panel gets a search. */
  const ROLL_AT = 5;
  const SHOW_FIRST = 3;
  const SEARCH_AT = 10;
  /* 🚩 NO ROLE PER CATALOG (owner call 2026-12-09: *"this control will not be
     there here so we can simply use avatar pills here"*). What an admin may do
     — manage the catalog, its learners or both — comes from their permission
     in Global settings, not from a dropdown here; the 2026-12-08 per-catalog
     *Manages courses · audience · both* ruling is withdrawn. */
  const SEARCH_ICON = '<svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>';

  /* WHO CAN BE ADDED: employees. The internal people the preview knows
     (`LMS_INSTRUCTORS`, the L&D team) first, then the HCM directory
     (`LMS_EMPLOYEES`). External trainers cannot administer a catalog. */
  function pool() {
    const ins = (window.LMS_INSTRUCTORS || []).filter(p => p.internal)
      .map(p => ({ id: p.id, name: p.name, imageUrl: p.imageUrl || null, title: p.title || '' }));
    const emp = (window.LMS_EMPLOYEES || [])
      .map(e => ({ id: e.id, name: e.name, imageUrl: e.imageUrl || null, title: [e.role, e.department].filter(Boolean).join(' · ') }));
    return ins.concat(emp);
  }

  function mount() {
    if (mounted) { return; }
    mounted = true;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="csp-backdrop" id="catPanelBackdrop"></div>
      <aside class="overlay-panel cat-panel" id="catPanel" aria-labelledby="catPanelTitle" aria-hidden="true">
        <div class="filter-panel__head">
          <div class="filter-panel__title" id="catPanelTitle">Catalog settings</div>
          <button class="course-listing__icon-btn" id="catPanelClose" aria-label="Close" data-tooltip="Close" style="border:none;background:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
          </button>
        </div>
        <div class="filter-panel__body" id="catPanelBody"></div>
        <div class="filter-panel__footer cat-panel__foot">
          <div class="filter-panel__footer-actions">
            <button class="cf-btn cf-btn--secondary" type="button" id="catPanelCancel">Cancel</button>
            <button class="cf-btn cf-btn--secondary" type="button" id="catPanelBack" hidden>Back</button>
            <button class="cf-btn cf-btn--primary" type="button" id="catPanelNext">Next</button>
            <button class="cf-btn cf-btn--primary" type="button" id="catPanelSave" hidden>Save changes</button>
          </div>
        </div>
      </aside>

      ${/* THE ACCESS PANEL, over the settings one — `SPC-03`'s *Who can access*
           layer. Its own aside so the settings underneath keep their scroll and
           their half-typed fields; no footer, because every change in here
           writes to the same draft and the settings panel's Save commits it. */''}
      <div class="csp-backdrop" id="catAccessBackdrop"></div>
      <aside class="overlay-panel lo-panel lo-panel--medium sp-access" id="catAccessPanel"
             aria-labelledby="catAccessTitle" aria-hidden="true">
        <div class="lo-panel__head">
          <button class="cb-icon-btn" type="button" id="catAccessBack" aria-label="Back"
                  data-tooltip="Back to catalog settings" style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <h2 class="lo-panel__title" id="catAccessTitle">Admins with access</h2>
          <span style="flex:1 1 auto"></span>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" id="catAccessBody"></div>
      </aside>`;
    while (wrap.firstElementChild) { document.body.appendChild(wrap.firstElementChild); }

    const panel = $('catPanel');
    $('catPanelClose').addEventListener('click', requestClose);
    $('catPanelCancel').addEventListener('click', requestClose);
    $('catPanelBackdrop').addEventListener('click', requestClose);
    $('catPanelSave').addEventListener('click', commit);
    $('catPanelNext').addEventListener('click', next);
    $('catPanelBack').addEventListener('click', () => goTo(1));

    panel.addEventListener('input', e => {
      const f = e.target.closest('[data-cat-field]');
      if (!f) { return; }
      draft[f.dataset.catField] = f.value;
      if (errors[f.dataset.catField]) { delete errors[f.dataset.catField]; paintErrors(); }
      if (f.dataset.catField === 'description') {
        const n = $('catDescCount');
        if (n) { n.textContent = `${f.value.length}/${DESC_MAX}`; }
      }
    });

    /* BOTH LISTS, one set of handlers, on BOTH panels — the rows in the stacked
       one ARE the same rows (`DOM-141`'s rule: a second set of handlers is how
       two lists start disagreeing). Bound on the panels themselves, which are
       appended to <body>, outside any page's delegated root (§16). */
    [panel, $('catAccessPanel')].forEach(host => {
      host.addEventListener('click', onListClick);
      host.addEventListener('change', onListChange);
    });
    panel.addEventListener('input', e => {
      const box = e.target.closest('[data-cat-q]');
      if (!box) { return; }
      const k = box.dataset.catQ;
      query[k] = box.value;
      renderList(k);
      const again = panel.querySelector(`[data-cat-q="${k}"]`);
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    });
    $('catAccessBody').addEventListener('input', e => {
      if (e.target.id !== 'catAccessSearch') { return; }
      accessQ = e.target.value;
      paintAccessList();
    });
    $('catAccessBack').addEventListener('click', closeAccess);
    $('catAccessBackdrop').addEventListener('click', closeAccess);

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !draft) { return; }
      /* The discard dialog answers its own Escape. */
      if (window.LMSConfirm && LMSConfirm.isOpen && LMSConfirm.isOpen()) { return; }
      e.stopPropagation();
      /* The top layer first. */
      if (accessOpen) { closeAccess(); return; }
      requestClose();
    });
  }

  /* 🚩 WHO SEES IT (owner call 2026-12-10: *"in learner audience have a radio
     button to select all users or limited users. show user segment field only
     when limited users is selected. Name limited users better"*). `audience`
     is `'all'` (every employee) or `'specific'` (the picked User
     Assignments). A record saved before this has no `audience` and reads as
     `'specific'`, which is what it meant. A new catalog starts on
     `'specific'` — nobody sees it until an audience is chosen, as before
     (§12.318). */
  const pick = c => ({
    name: c.name || '',
    description: c.description || '',
    audience: c.audience === 'all' ? 'all' : 'specific',
    userAssignmentIds: (c.userAssignmentIds || []).slice(),
    access: (c.access || []).filter(a => a && a.person).map(a => ({ person: Object.assign({}, a.person) })),
  });
  const accessKey = list => list.map(a => `${a.person.id || a.person.name}`).join('|');
  const same = (a, b) => a.name.trim() === b.name.trim()
    && a.description.trim() === b.description.trim()
    && a.audience === b.audience
    && a.userAssignmentIds.join('|') === b.userAssignmentIds.join('|')
    && accessKey(a.access) === accessKey(b.access);

  function open(o) {
    mount();
    opts = o || {};
    creating = !opts.id;
    const rec = creating ? {} : LMSCatalogues.get(opts.id);
    if (!rec) { return; }
    draft = pick(rec);
    base = Object.assign(pick(rec), { updatedAt: rec.updatedAt || null });
    errors = {};
    alertMsg = '';
    query.ua = ''; query.admin = '';
    step = 1;
    render();
    $('catPanel').classList.add('is-open');
    $('catPanelBackdrop').classList.add('is-open');
    $('catPanel').setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => { const f = $('catName'); if (f) { f.focus(); if (!creating) { f.select(); } } });
  }

  function close() {
    if (!mounted) { return; }
    closeAccess();
    draft = null;
    $('catPanel').classList.remove('is-open');
    $('catPanelBackdrop').classList.remove('is-open');
    $('catPanel').setAttribute('aria-hidden', 'true');
  }

  /* EC-28 — ask first when there is something to lose. *Cancel* in the dialog
     returns to the panel with the edits intact. */
  function requestClose() {
    if (!draft) { return; }
    if (same(draft, base)) { close(); return; }
    LMSConfirm.open({
      title: 'Discard Changes?',
      body: creating ? 'This catalog won’t be created.' : 'Your changes to this catalog won’t be saved.',
      confirmLabel: 'Discard changes',
      over: true,                 // GLB-19's over-a-panel layer, or it opens behind DOM-155
      onConfirm: close,
    });
  }

  function validate() {
    const e = {};
    const name = draft.name.trim();
    if (!name) { e.name = 'This is a required field'; }
    else if (LMSCatalogues.nameTaken(name, creating ? null : opts.id)) { e.name = 'This catalog name is already in use'; }
    return e;
  }

  /* STEP 1 → 2. The name is the only check, and it is step 1's. */
  function next() {
    errors = validate();
    if (Object.keys(errors).length) {
      paintErrors();
      const f = $('catName');
      if (f) { f.focus(); }
      return;
    }
    goTo(2);
  }
  function goTo(n) {
    closeAccess();
    step = n;
    render();
    $('catPanelBody').scrollTop = 0;
    requestAnimationFrame(() => {
      const f = step === 1 ? $('catName') : ($('catUaSearch') || document.querySelector('[data-cat-aud].is-on'));
      if (f) { f.focus(); }
    });
  }

  function commit() {
    errors = validate();
    if (Object.keys(errors).length) {
      /* Taken since step 1 (another tab, another admin) — back to the field. */
      step = 1;
      render();
      const f = $('catName');
      if (f) { f.focus(); }
      return;
    }
    const clean = {
      name: draft.name.trim(), description: draft.description.trim(),
      audience: draft.audience,
      /* All employees keeps no list — the picks are panel state until saved. */
      userAssignmentIds: draft.audience === 'all' ? [] : draft.userAssignmentIds.slice(),
      access: draft.access.map(a => ({ person: Object.assign({}, a.person) })),
    };

    if (creating) {
      const rec = LMSCatalogues.create(Object.assign({}, clean, { createdBy: { name: 'Maya Rao' } }));
      if (clean.audience === 'all' || clean.userAssignmentIds.length) { LMSCatalogues.recalcReach(rec.id, opts.onReach); }
      close();
      LMSToast.success(`Catalog “${rec.name}” created`);
      if (typeof opts.onCreated === 'function') { opts.onCreated(rec); }
      return;
    }

    /* EC-27 — nothing changed: close, no toast. */
    if (same(draft, base)) { close(); return; }
    const now = LMSCatalogues.get(opts.id);
    /* EC-19 — deleted while the panel was open. The edits stay. */
    if (!now) { alertMsg = 'This catalog no longer exists, so your changes weren’t saved.'; render(); return; }
    /* EC-20 — somebody else saved after the panel opened. No silent overwrite. */
    if ((now.updatedAt || null) !== base.updatedAt) {
      alertMsg = 'Someone else changed this catalog after you opened it. Close and reopen settings to see the latest version, then make your changes again.';
      render();
      return;
    }
    const audienceMoved = clean.audience !== base.audience
      || clean.userAssignmentIds.join('|') !== base.userAssignmentIds.join('|');
    const saved = LMSCatalogues.save(Object.assign({ id: opts.id }, clean));
    if (audienceMoved) { LMSCatalogues.recalcReach(opts.id, opts.onReach); }
    close();
    LMSToast.success('Settings saved');
    if (typeof opts.onSaved === 'function') { opts.onSaved(saved); }
  }

  /* Errors repaint in place, so a keystroke clearing one does not rebuild the
     field the admin is typing in. */
  function paintErrors() {
    const field = $('catNameField');
    if (!field) { return; }
    field.classList.toggle('has-error', !!errors.name);
    const line = $('catNameErr');
    if (line) { line.textContent = errors.name || ''; line.hidden = !errors.name; }
  }

  /* =========================================================================
     THE TWO LISTS — Learner audience and Admins with access
     -------------------------------------------------------------------------
     One renderer, `DOM-141`'s access list (owner calls 2026-12-08: admins
     *"similar to how we handled in the spaces panel"*, then *"handle learner
     audience also similar to admins"*). Search to add, a bordered list of
     rows, three rows and a roll row past five, the stacked panel past that.
     The two differ only in what a row IS: a User Assignment (group mark,
     headcount, its definition on the info dot, no role) or a person (face, job
     line, role dropdown). `DOM-105`'s card list is no longer used here.
     ===================================================================== */
  const keyOf = p => String(p.id || p.name);
  const num = n => Number(n || 0).toLocaleString('en-IN');
  const segs = () => window.LMS_SEGMENTS || [];
  const segById = id => segs().find(g => g.id === id) || null;

  const avatar = p => `
    <span class="course-table__avatar sp-member__avatar">
      ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
      <span class="course-table__avatar-initial">${esc((p.name || '?')[0])}</span>
    </span>`;
  /* A User Assignment is not a person and is not drawn as one. */
  const groupMark = () => `
    <span class="sp-member__avatar sp-member__avatar--group" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="3.5"/><path d="M22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>
    </span>`;
  const INFO_DOT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const infoDot = t => (t ? `<span class="lms-info-dot" tabindex="0" role="note" aria-label="${esc(t)}" data-tooltip="${esc(t)}">${INFO_DOT}</span>` : '');

  /* An entry is `{ key, kind, name, sub, imageUrl?, dot?, role? }`. */
  const LISTS = {
    ua: {
      title: 'Learner audience',
      placeholder: 'Search User Assignments',
      noHit: () => (segs().length ? 'No User Assignments found' : 'No User Assignments yet. Create them in Settings > User Assignments.'),
      none: 'No User Assignments found',
      cta: 'see this catalog',
      allLabel: n => `See all ${n} User Assignments on this catalog`,
      entries: () => draft.userAssignmentIds.map(segById).filter(Boolean).map(g => ({
        key: g.id, kind: 'group', name: g.name, sub: `${num(g.userCount)} ${g.userCount === 1 ? 'employee' : 'employees'}`, dot: g.definition || '',
      })),
      candidates: q => segs().filter(g => g.name.toLowerCase().includes(q) || (g.definition || '').toLowerCase().includes(q))
        .map(g => ({ key: g.id, kind: 'group', name: g.name, sub: `${num(g.userCount)} ${g.userCount === 1 ? 'employee' : 'employees'}` })),
      add: key => { draft.userAssignmentIds = draft.userAssignmentIds.concat([key]); },
      remove: key => { draft.userAssignmentIds = draft.userAssignmentIds.filter(id => id !== key); },
    },
    admin: {
      title: 'Admins who can see this catalog',
      placeholder: 'Search employees',
      noHit: () => 'No employees found',
      none: 'No admins found',
      cta: 'have access',
      allLabel: n => `See all ${n} admins who can see this catalog`,
      entries: () => draft.access.map(a => ({
        key: keyOf(a.person), kind: 'user', name: a.person.name, sub: a.person.title || '', imageUrl: a.person.imageUrl,
      })),
      candidates: q => pool().filter(p => p.name.toLowerCase().includes(q))
        .map(p => ({ key: keyOf(p), kind: 'user', name: p.name, sub: p.title, imageUrl: p.imageUrl })),
      add: key => { const p = pool().find(x => keyOf(x) === key); if (p) { draft.access = draft.access.concat([{ person: p }]); } },
      remove: key => { draft.access = draft.access.filter(a => keyOf(a.person) !== key); },
    },
  };

  const mark = e => (e.kind === 'group' ? groupMark() : avatar(e));

  function row(k, e) {
    return `
      <div class="sp-member">
        <span class="sp-member__who">
          ${mark(e)}
          <span class="sp-member__text">
            <span class="sp-member__name"><span class="sp-member__nametext">${esc(e.name)}</span>${infoDot(e.dot)}</span>
            ${e.sub ? `<span class="sp-member__meta">${esc(e.sub)}</span>` : ''}
          </span>
        </span>
        <button class="sds-btn-icon sp-member__remove" type="button"
                data-cat-remove="${esc(k)}:${esc(e.key)}"
                aria-label="Remove ${esc(e.name)}" data-tooltip="Remove">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>`;
  }

  /* AN ADMIN IS AN AVATAR PILL (owner call 2026-12-09) — `[SDS: Pill]` Large,
     selected, with the 24px avatar and the dismiss (`pill.md`: *user selection
     in a multi-select field*). They wrap, so the list needs no roll row and no
     stacked panel; the job line moves to the pill's tooltip. */
  function adminPill(e) {
    return `
      <span class="sds-pill sds-pill--removable sds-pill--avatar"${e.sub ? ` data-tooltip="${esc(e.sub)}"` : ''}>
        <span class="course-table__avatar sds-pill__avatar">
          ${e.imageUrl ? `<img src="${esc(e.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
          <span class="course-table__avatar-initial">${esc((e.name || '?')[0])}</span>
        </span>
        ${esc(e.name)}
        <button class="sds-pill__remove" type="button" data-cat-remove="admin:${esc(e.key)}"
                aria-label="Remove ${esc(e.name)}" data-tooltip="Remove">
          <svg viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M1 1l6 6M7 1L1 7"/></svg>
        </button>
      </span>`;
  }

  /* Past `ROLL_AT`: the first name of the ones not drawn, two marks, and the
     way into the full list. */
  function rollRow(k, rest, total) {
    const n = rest.length - 1;
    return `
      <button class="sp-roll" type="button" data-cat-all="${k}" aria-label="${esc(LISTS[k].allLabel(total))}">
        <span class="sp-roll__pile">${rest.slice(0, 2).map(e => `<span class="sp-roll__face">${mark(e)}</span>`).join('')}</span>
        <span class="sp-roll__label">${esc(rest[0].name)}${n > 0 ? ` and ${n} other${n === 1 ? '' : 's'}` : ''}</span>
        <span class="sp-roll__cta">${esc(LISTS[k].cta)}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </span>
      </button>`;
  }

  function renderList(k) {
    const host = $(k === 'ua' ? 'catUaHost' : 'catAdminHost');
    if (!host) { return; }
    const L = LISTS[k];
    const list = L.entries();
    const taken = new Set(list.map(e => e.key));
    const q = query[k].trim().toLowerCase();
    const hits = !q ? [] : L.candidates(q).filter(h => !taken.has(h.key)).slice(0, 8);
    host.innerHTML = `
      <div class="cb-typeahead sp-pick">
        <input class="sds-input" id="${k === 'ua' ? 'catUaSearch' : 'catAdminSearch'}" type="text" autocomplete="off"
               data-cat-q="${k}" role="combobox" aria-expanded="${hits.length ? 'true' : 'false'}"
               aria-controls="catMenu-${k}" value="${esc(query[k])}" placeholder="${esc(L.placeholder)}">
        <div class="lo-add-menu cb-typeahead__menu" id="catMenu-${k}" ${hits.length ? '' : 'hidden'}>
          ${hits.map(h => `
            <button class="lo-add-item lo-add-item--who" type="button" data-cat-add="${k}:${esc(h.key)}">
              ${mark(h)}
              <span>
                <span class="lo-add-item__label"><span class="lo-add-item__labeltext">${esc(h.name)}</span></span>
                ${h.sub ? `<span class="lo-add-item__sub">${esc(h.sub)}</span>` : ''}
              </span>
            </button>`).join('')}
        </div>
        ${q && !hits.length ? `<p class="sp-nohit">${esc(L.noHit())}</p>` : ''}
      </div>
      ${list.length && k === 'admin' ? `
        <div class="sds-pill-group cat-admin-pills">${list.map(adminPill).join('')}</div>`
      : list.length ? `
        <div class="sp-members">
          ${list.length > ROLL_AT
            ? list.slice(0, SHOW_FIRST).map(e => row(k, e)).join('') + rollRow(k, list.slice(SHOW_FIRST), list.length)
            : list.map(e => row(k, e)).join('')}
        </div>` : ''}`;
    if (accessOpen === k) { renderAccess(); }
  }
  const renderLists = () => { renderList('ua'); renderList('admin'); };

  function onListClick(e) {
    const aud = e.target.closest('[data-cat-aud]');
    if (aud && draft) {
      const v = aud.dataset.catAud;
      if (v !== draft.audience) {
        draft.audience = v;
        render();
        if (v === 'specific') { const f = $('catUaSearch'); if (f) { f.focus(); } }
      }
      return;
    }
    if (e.target.closest('[data-cat-note-x]')) {
      noteDismissed = true;
      const n = e.target.closest('.cat-panel__info');
      if (n) { n.remove(); }
      return;
    }
    const add = e.target.closest('[data-cat-add]');
    if (add) {
      const [k, key] = add.dataset.catAdd.split(/:(.+)/);
      LISTS[k].add(key);
      query[k] = '';
      renderList(k);
      const box = $('catPanel').querySelector(`[data-cat-q="${k}"]`);
      if (box) { box.focus(); }
      return;
    }
    const rm = e.target.closest('[data-cat-remove]');
    if (rm) {
      const [k, key] = rm.dataset.catRemove.split(/:(.+)/);
      LISTS[k].remove(key);
      renderList(k);
      return;
    }
    const all = e.target.closest('[data-cat-all]');
    if (all) { openAccess(all.dataset.catAll); }
  }
  function onListChange() {}

  /* ---- The stacked panel --------------------------------------------------- */
  function openAccess(k) {
    accessOpen = k;
    accessQ = '';
    $('catAccessBackdrop').classList.add('is-open');
    $('catAccessPanel').classList.add('is-open');
    $('catAccessPanel').setAttribute('aria-hidden', 'false');
    $('catAccessBody').innerHTML = '';
    renderAccess();
    if (accessOpen) { $('catAccessBack').focus({ preventScroll: true }); }
  }
  function closeAccess() {
    accessOpen = null;
    if (!mounted) { return; }
    $('catAccessBackdrop').classList.remove('is-open');
    $('catAccessPanel').classList.remove('is-open');
    $('catAccessPanel').setAttribute('aria-hidden', 'true');
  }
  /* `DOM-141`'s rules: it closes itself once the list is short enough to show
     in full behind it, and rebuilds its shell only when the search box comes
     or goes, so the caret survives a role change. */
  function renderAccess() {
    const k = accessOpen;
    if (!k || !draft) { return; }
    const list = LISTS[k].entries();
    if (list.length <= ROLL_AT) { closeAccess(); return; }
    $('catAccessTitle').innerHTML = `${esc(LISTS[k].title)} <span class="sds-badge sds-badge--neutral sds-badge--compact">${list.length}</span>`;
    const want = list.length > SEARCH_AT;
    const have = !!$('catAccessSearch');
    const built = !!$('catAccessBody').querySelector('[data-cat-access-list]');
    if (want !== have || !built) {
      $('catAccessBody').innerHTML = `
        ${want ? `
          <div class="search-wrap search-wrap--always sp-access__search">
            <input class="sds-input" id="catAccessSearch" type="search" placeholder="Search this list"
                   aria-label="Search this list" autocomplete="off" value="${esc(accessQ)}">
            ${SEARCH_ICON}
          </div>` : ''}
        <div class="sp-members" data-cat-access-list></div>`;
      if (!want) { accessQ = ''; }
    }
    paintAccessList();
  }
  function paintAccessList() {
    const k = accessOpen;
    const host = $('catAccessBody').querySelector('[data-cat-access-list]');
    if (!k || !host) { return; }
    const q = accessQ.trim().toLowerCase();
    const list = LISTS[k].entries().filter(e => !q || e.name.toLowerCase().includes(q));
    host.innerHTML = list.length ? list.map(e => row(k, e)).join('') : `<p class="sp-access__none">${esc(LISTS[k].none)}</p>`;
  }

  function stepperHtml() {
    return `
      <div class="au-stepper cat-stepper">
        ${STEPS.map(([n, label]) => `
          <div class="au-step${n === step ? ' is-active' : ''}${n < step ? ' is-done' : ''}">
            <span class="au-step__line au-step__line--l"></span>
            <span class="au-step__mark">${n < step ? ICON_TICK : n}</span>
            <span class="au-step__line au-step__line--r"></span>
            <span class="au-step__label">${esc(label)}</span>
          </div>`).join('')}
      </div>`;
  }

  function render() {
    $('catPanelTitle').textContent = creating ? 'Create catalog' : 'Catalog settings';
    $('catPanelSave').textContent = creating ? 'Create catalog' : 'Save changes';
    /* The foot follows the step: Cancel · Next, then Back · Save. */
    $('catPanelCancel').hidden = step !== 1;
    $('catPanelNext').hidden = step !== 1;
    $('catPanelBack').hidden = step !== 2;
    $('catPanelSave').hidden = step !== 2;
    $('catPanelBody').innerHTML = `
      ${stepperHtml()}
      ${alertMsg ? `
      <div class="sds-alert sds-alert--error sds-alert--single cat-panel__alert" role="alert" aria-live="assertive">
        <span class="sds-alert__icon">${ICON_ERR}</span>
        <div class="sds-alert__body"><p class="sds-alert__text">${esc(alertMsg)}</p></div>
      </div>` : ''}
      ${step === 1 ? detailsHtml() : audienceHtml()}`;
    renderLists();
  }

  /* STEP 1 · Details — name, description, the people who run the catalog. */
  function detailsHtml() {
    return `
      ${/* CREATE ONLY, at the top, dismissible (owner call 2026-12-08: *"make
           this a dismisable info banner on top of the panel"*) — it was a
           footer note beside the buttons. `GLB-18` info with its close. */''}
      ${creating && !noteDismissed ? `
      <div class="sds-alert sds-alert--info sds-alert--single cat-panel__alert cat-panel__info" role="note">
        <span class="sds-alert__icon">${ICON_INFO}</span>
        <div class="sds-alert__body"><p class="sds-alert__text">Live as soon as it’s created. You’ll add courses next.</p></div>
        <button class="sds-alert__close" type="button" data-cat-note-x aria-label="Dismiss" data-tooltip="Dismiss">${ICON_CLOSE}</button>
      </div>` : ''}

      <div class="cb-field cat-field${errors.name ? ' has-error' : ''}" id="catNameField">
        <label class="cb-field__label" for="catName">Name<span class="cb-req">*</span></label>
        <input class="sds-input" id="catName" type="text" data-cat-field="name" maxlength="${NAME_MAX}"
               value="${esc(draft.name)}" placeholder="Enter here" autocomplete="off">
        <p class="cb-field__err" id="catNameErr"${errors.name ? '' : ' hidden'}>${esc(errors.name || '')}</p>
      </div>

      <div class="cb-field cat-field">
        <label class="cb-field__label" for="catDesc">Description</label>
        <textarea class="sds-input sds-textarea cat-textarea" id="catDesc" rows="3" data-cat-field="description"
                  maxlength="${DESC_MAX}" placeholder="Enter here">${esc(draft.description)}</textarea>
        <p class="cb-field__hint cat-field__count" id="catDescCount">${draft.description.length}/${DESC_MAX}</p>
      </div>

      ${/* SECTION TITLE for the list block (owner call 2026-12-08: *"make
           these titles"*) — `.lap-sec__title`, the panel section heading,
           because it is a block (search, list, roll row) rather than one
           control under a caption. Name and Description keep field labels. */''}
      <div class="cb-field cat-field cat-sec">
        <h3 class="lap-sec__title cat-sec__title"><label for="catAdminSearch">Admins who can see this catalog</label></h3>
        <p class="cat-field__sub">What each admin can do here, manage the catalog, its learners or both, comes from their permissions in Global settings.</p>
        <div id="catAdminHost"></div>
      </div>`;
  }

  /* STEP 2 · Audience — the User Assignments that see the catalog. */
  const AUDIENCE = [
    ['all', 'All employees'],
    ['specific', 'Specific User Assignments'],
  ];
  function audienceHtml() {
    const specific = draft.audience === 'specific';
    return `
      <div class="cb-field cat-field cat-sec cat-sec--first">
        <h3 class="lap-sec__title cat-sec__title" id="catUaLabel">Learner audience</h3>
        <p class="cat-field__sub">Learners in this audience see the catalog in their library.</p>
        ${/* `GLB` radio group — the `.csp-radio-*` markup `CRS-03` uses. */''}
        <div class="csp-radio-group csp-radio-group--inline cat-aud-pick" role="radiogroup" aria-labelledby="catUaLabel">
          ${AUDIENCE.map(([v, l]) => `
            <label class="csp-radio-row${draft.audience === v ? ' is-on' : ''}" data-cat-aud="${v}" tabindex="-1">
              <span class="csp-radio-input${draft.audience === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
              <input type="radio" name="cat-audience" class="sds-sr-only" value="${v}" ${draft.audience === v ? 'checked' : ''}>
              <span class="csp-radio-label">${esc(l)}</span>
            </label>`).join('')}
        </div>
        ${/* The User Assignment picker only for *Specific* (owner call above). */''}
        ${specific ? `<label class="sds-sr-only" for="catUaSearch">Search User Assignments</label>
        <div id="catUaHost"></div>` : ''}
      </div>`;
  }

  return { open, close };
})();
