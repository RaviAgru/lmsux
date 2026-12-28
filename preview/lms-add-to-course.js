/* GLB-30 · Add to course  (was `DOM-114`, on `OBJ-01` only)
   ============================================================================
   Extracted 2026-09-07, when `ASM-01`'s folder rows needed it too. Same reason
   `GLB-29` was extracted the same day: a second page wanting the panel is not a
   case for a second copy of it, and this one had just grown a card grid — so a
   fork would have meant maintaining two of those.

   WHAT THE MODULE OWNS
   ---------------------------------------------------------------------------
   Choosing a course. The panel, the search, the three-up card grid, the
   selection, the footer, the "this course already holds your selection" test,
   and the full list of courses — which is the part most worth sharing, because
   it is not the obvious list: `LMSCourseStore.ids()` knows only the courses that
   have a detail or outline record (three of them), while the repository has
   twenty-three, and a picker offering three targets is not a picker. So the list
   starts from `_courses.seed.js` (the rows `CRS-01` shows) with the store
   layered over it, and `courses()` is exported because `DOM-129`'s used-in graph
   reads exactly the same walk.

   WHAT THE HOST OWNS
   ---------------------------------------------------------------------------
   What "add" WRITES. That is genuinely per-page and not a little: `OBJ-01` adds
   objects, bumps each one's `usedInCount` in two places, and builds a section
   per folder from that folder's PUBLISHED objects; `ASM-01` adds assessments and
   has no used-in counter at all. The module hands `onAdd` the chosen course id,
   a record guaranteed to exist, and the row it came from — the host builds the
   outline nodes, saves, toasts and navigates.

   The record is guaranteed because of a trap worth keeping: twenty of the
   twenty-three courses have no store record, existing only as procedural rows,
   and refusing to add to one with "that course could not be found" would be the
   panel calling its own list a lie. So a missing record is CREATED from the row,
   seeded with its name and status, rather than treated as an error.

   Usage:
     LMSAddToCourse.open({
       kind: 'object' | 'folder' | 'assessment',
       ids: ['obj_1'],
       meta: '3 objects, as a section',      // the line under the title
       heldBy: (course, id) => boolean,      // optional; defaults to the outline test
       onAdd: (courseId, rec, courseRow) => {},
       onCreateNew: () => {},                // the footer's link button
     });

   PICK MODE (2026-09-29) — the same list answering a different question.
   ---------------------------------------------------------------------------
   `CRS-03`'s prerequisite courses needed exactly this panel: the full
   twenty-three-row catalogue, the search, the cards. What it did not need was
   the single-select radio, the "already has all of them" test or the write —
   picking prerequisites chooses a SET and writes nothing but the host's own
   field. A variant rather than a second panel, because the parts it reuses are
   the parts most expensive to keep in step.

     LMSAddToCourse.open({
       mode: 'pick',
       title: 'Add prerequisite courses',
       meta: 'All of them must be completed first',
       selected: ['crs_2'],                  // opens showing what is chosen
       onPick: (ids, rows) => {},            // the whole set, every time
     });

   TABLE VIEW (2026-12-07) — `view: 'table'`, pick mode only. Owner call, on
   `ASG-02`'s *Add courses*: *"use table grid of courses here instead of cards
   for better functionality support"*. The same list, search, filter, selection
   and foot, drawn as `CRS-01`'s course table: a select-all checkbox (over the
   rows on the page) · Course · Skills (first + `+N`) · Delivery · Difficulty,
   paginated (`DOM-71`) inside the listing's
   bordered `.course-listing__shell`. The whole row toggles, not only its box. A VARIANT, not
   a second panel; every other host keeps the cards by passing nothing.

     LMSAddToCourse.open({ mode: 'pick', view: 'table', publishedOnly: true, … });

   `publishedOnly` (owner call 2026-12-07: *"the courses grid should only show
   published courses"*) offers only `published` courses. Status, Items and Owner
   were dropped later the same day (owner call 2026-12-07: *"In courses grid,
   remove status, items and owner"*), superseding *"no keep the column"*. A course
   already in `selected` that is not published stays selected and is still
   returned by `onPick`; it is just not offered. Both table hosts pass it.

   `onPick` receives the COMPLETE selection, not a delta: the panel opens
   pre-ticked from `selected`, so un-ticking is a removal and the host would
   otherwise have to diff two lists to notice. One list in, one list out.
*/
window.LMSAddToCourse = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const $ = id => document.getElementById(id);
  const toast = (msg, opts) => { if (window.LMSToast) { LMSToast.show(msg, opts); } };

  /* `CRS-01`'s status vocabulary. Held here so the card and the repository
     cannot disagree about what `unpublished` is called.

     🚩 FOUR, not five, since 2026-09-30 (owner: *"there is nothing called
     retired, its archived"*) — §12.35 closed. `retired` is aliased to `archived`
     rather than deleted, because a course saved before today can still carry it
     and this table is read unguarded by the card. This is the third of the three
     copies §12.125 names; all three were edited by hand for this one word, which
     is the argument for that module rather than against it. */
  const STATUS_META = {
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:    { label: 'Archived',    tone: 'warning' },
  };
  STATUS_META.retired = STATUS_META.archived;
  STATUS_META.in_review = STATUS_META.unpublished;
  const DIFFICULTY = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
  const DELIVERY = { elearning: 'E-learning', blended: 'Blended', ilt: 'ILT' };

  let cfg = null;
  let ids = [];
  let targetId = null;
  /* PICK MODE's selection (2026-09-29). `targetId` is single-select — the panel's
     original job is *which one course do these objects go into*, and that is one
     answer by definition. Picking PREREQUISITES is the same list answering a
     different question, where the answer is a set. Two fields rather than
     overloading one: every existing branch reads `targetId` and would have had to
     learn about arrays. */
  let picked = new Set();
  let search = '';
  let dom = null;
  /* `DOM-73`'s two copies: what is APPLIED, and what the open panel is being
     ticked into. Draft-then-apply, because the panel stacks OVER the grid it
     cuts — a tick that filtered live would be a change you could not see until
     you closed the thing that made it. The note on `.au-filter-panel` is the
     same argument in the same words. */
  let filters = blankFilters();
  let draft = blankFilters();

  /* Which question the panel is asking. `add` is the original — one target, the
     host writes. `pick` returns a SET of course ids and writes nothing. */
  const isPick = () => !!(cfg && cfg.mode === 'pick');
  /* `view: 'table'` — see the header. A set needs a select-all, which is what
     the table adds; single-select add mode has no use for one, so it stays
     cards whatever is passed. */
  const isTable = () => isPick() && cfg.view === 'table';
  /* The rows the table is showing, for select-all — THIS PAGE's rows, since
     pagination (2026-12-07): the box acts on what can be seen. */
  let shown = [];
  /* `DOM-71`'s page and size, the table view's own (owner call 2026-12-07:
     *"add pagination and table border"*). Reset on open and on every search. */
  let page = 1;
  let size = 10;

  /* Initialised on first use rather than at boot: a listing page does not
     otherwise touch courses, and `init()` is idempotent — it re-reads
     `localStorage`, which is what we want if `CRS-03` saved in another tab
     since the panel last opened. */
  function store() {
    if (!window.LMSCourseStore) { return null; }
    return LMSCourseStore.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES);
  }

  /** Every course in the repository, with what it holds. See the header. */
  function courses() {
    if (!store()) { return []; }
    const seen = new Set();
    const rows = [];

    const shape = (id, d, outline) => {
      /* Items sit loose at the root AND inside sections, so both are counted —
         a course whose items are all in sections would otherwise report zero and
         look empty. */
      const refs = [];
      const walk = nodes => (nodes || []).forEach(n => {
        if (n.kind === 'section') { walk(n.items); } else if (n.ref || n.id) { refs.push(n.ref || n.id); }
      });
      walk(outline);
      /* The last three are the card's, and they are pass-throughs left
         undefaulted on purpose: a course created in the builder has details but
         no `contributors` or `deliveryType`, and the card leaves those slots out
         rather than printing a guess. `difficultyLevel` is the store's name for
         `difficulty` — both are read so a course does not lose its level by
         having been opened in `CRS-03`. */
      return { id, title: d.title || 'Untitled course', status: d.status || 'draft',
               holds: new Set(refs), count: refs.length,
               contributors: d.contributors || [],
               deliveryType: d.deliveryType || null,
               /* The cover, where the record has one. A course built in `CRS-03`
                  may not, and the card falls back to the tint it always drew —
                  an artwork slot that invents a picture would be the card
                  claiming the admin chose one. */
               thumbUrl: d.thumbUrl || null,
               difficulty: d.difficulty || d.difficultyLevel || null,
               /* The table view's Skills column (2026-12-07). The detail
                  record's `{ id, name, level }` list; a row with no record has
                  none, and the cell says so with a dash rather than a guess. */
               skills: (d.skills || []).map(sk => (sk && sk.name) || sk).filter(Boolean) };
    };

    (window.LMS_COURSES || []).forEach(c => {
      seen.add(c.id);
      const rec = LMSCourseStore.get(c.id);
      /* Store first where it has an opinion, the list's own row otherwise — the
         same layering `CRS-01` applies, so the two surfaces name a course
         identically. */
      rows.push(rec ? shape(c.id, Object.assign({}, c, rec.details || {}), rec.outline)
                    : shape(c.id, c, null));
    });

    /* Anything created in the builder since — it is in no procedural list. */
    (LMSCourseStore.ids ? LMSCourseStore.ids() : []).forEach(id => {
      if (seen.has(id)) { return; }
      const rec = LMSCourseStore.get(id);
      if (rec) { rows.push(shape(id, rec.details || {}, rec.outline)); }
    });

    return rows;
  }

  const held = (course, id) => (cfg && cfg.heldBy ? cfg.heldBy(course, id) : course.holds.has(id));

  /* ---- the filter panel's facets ------------------------------------------
     Owner call 2026-11-11: *"add a filter panel on this like we have for a
     table — Space, Category, Skills, Competencies, Provider"*.

     🚩 REFERENCE ONLY, AND SAID OUT LOUD because a filter that silently does
     nothing is worse than no filter: the panel ticks, counts, applies and
     badges the funnel, and it does NOT cut the grid. The reason is in the data,
     not in the build — a course row carries `folderId` and nothing else of
     these five. There is no `spaceId` on a course, no skills, no competencies,
     and `provider` exists on the DETAIL record that twenty of the twenty-three
     courses do not have. Filtering on four fields that are absent everywhere
     would empty the picker on the first tick and read as a bug. When the
     repository grows them, `passes()` is the one function to write and
     `render()` is the one line to change.

     🚩 EVERY OPTION LIST IS DERIVED, never invented — the rule `courseProviders`
     and `PROVIDERS` already follow. A facet offering a catalogue the tenant does
     not have is the panel lying about the repository, which is the one thing a
     filter must not do. A facet whose source is not loaded on the host page
     draws "Nothing to filter by" rather than a guess. */
  /* 🚩 THE SHAPE IS THE SOURCE OF THE KEYS, not the other way round — `filters`
     is initialised at module scope, above where a `const` list would be, and
     reading one from there is a TDZ crash that takes the whole picker down with
     it. `blankFilters` is a hoisted declaration touching nothing, so it is safe
     from anywhere in the file; `FACET_KEYS` reads off it. */
  function blankFilters() {
    return { space: [], category: [], skills: [], competencies: [], provider: [] };
  }
  const FACET_KEYS = Object.keys(blankFilters());

  /* Courses, objects and events read together, so one partner cannot be spelled
     two ways depending on which record it was typed into. */
  function providers() {
    const seen = new Set();
    (window.LMS_COURSES || []).forEach(c => { if (c && c.provider) { seen.add(c.provider); } });
    const objs = window.LMSObjectStore ? LMSObjectStore.all() : (window.LMS_OBJECT_SEED || []);
    (objs || []).forEach(o => { if (o && o.provider) { seen.add(o.provider); } });
    (window.LMS_ILT_EVENTS || []).forEach(e => { if (e && e.provider) { seen.add(e.provider); } });
    return [...seen].sort((a, b) => a.localeCompare(b));
  }

  function FACETS() {
    return [
      { key: 'space', label: 'Space',
        values: (window.LMS_SPACES || []).map(sp => ({ value: sp.id, label: sp.name })) },
      /* CATEGORY, not Folder — the rename `ASM-02` and `ILT-02` already made
         (owner call 2026-09-09). The repository's shelf IS the course's
         category, and `depth` is carried so a child reads as one. */
      { key: 'category', label: 'Category',
        values: (window.LMS_COURSE_FOLDERS || [])
          .map(f => ({ value: f.id, label: f.name, depth: f.depth || 0 })) },
      { key: 'skills', label: 'Skills',
        values: (window.LMS_SKILL_TAXONOMY || []).map(sk => ({ value: sk.id, label: sk.name })) },
      { key: 'competencies', label: 'Competencies',
        values: (window.LMS_COMPETENCY_TAXONOMY || []).map(cm => ({ value: cm.id, label: cm.name })) },
      { key: 'provider', label: 'Provider',
        values: providers().map(p => ({ value: p, label: p })) },
    ];
  }

  const filterCount = () => FACET_KEYS.reduce((n, k) => n + (filters[k] || []).length, 0);

  /* `CRS-01`'s accordion facets, drawn from `CRS-11`'s copy of them. 🚩 NO
     per-option COUNT: there, the number says how many rows an option would add,
     computed against the other facets. Here it would be the same number on every
     row — see the note above — and a column of identical figures is worse than
     no column. */
  function renderFilterPanel() {
    dom.filterBody.innerHTML = FACETS().map((f, i) => {
      const chosen = draft[f.key] || [];
      const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
      const rows = f.values.length ? f.values.map(v => `
        <label class="sds-check-row atc-facet__row" style="--d:${v.depth || 0}">
          <input type="checkbox" data-atc-facet="${esc(f.key)}" data-value="${esc(String(v.value))}"
                 ${chosen.includes(String(v.value)) ? 'checked' : ''}>
          <span>${esc(v.label)}</span>
        </label>`).join('')
        : '<p class="atc-facet__none">Nothing to filter by.</p>';
      return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${i === 0 ? '' : ' is-collapsed'}"
                data-atc-acc aria-expanded="${i === 0}">
          <span class="filter-accordion-label">${esc(f.label)}${badge}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${i === 0 ? '' : ' is-hidden'}">${rows}</div>
      </section>`;
    }).join('');
  }

  function setFilterOpen(open) {
    if (!dom) { return; }
    if (open) { draft = JSON.parse(JSON.stringify(filters)); renderFilterPanel(); }
    dom.filter.classList.toggle('is-open', open);
    dom.filterBack.classList.toggle('is-open', open);
    dom.filter.setAttribute('aria-hidden', String(!open));
  }

  /* ---- the panel's own DOM, built once ---------------------------------- */

  function ensureDom() {
    if (dom) { return dom; }
    const backdrop = document.createElement('div');
    backdrop.className = 'csp-backdrop';
    backdrop.id = 'atcBackdrop';

    const panel = document.createElement('aside');
    panel.className = 'overlay-panel lo-panel';
    panel.id = 'atcPanel';
    panel.setAttribute('aria-label', 'Add to course');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <div class="lo-panel__head">
        <span class="cb-mat__id">
          <h2 class="lo-panel__title" id="atcTitle">Add to course</h2>
          <span class="cb-mat__meta" id="atcMeta"></span>
        </span>
        <button class="cb-icon-btn" type="button" id="atcClose" aria-label="Close"
                style="border:none;background:none;flex:none">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </div>
      <div class="lo-panel__body atc__body" id="atcBody"></div>
      <div class="lo-panel__foot atc__foot">
        ${/* A link button, not a secondary (owner call 2026-09-07): two bordered
             buttons at opposite ends of a footer read as a pair of equals, and
             creating a course is an escape hatch from this task, not the other
             half of it. */''}
        <button class="cb-link-btn atc__create" type="button" id="atcCreate">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
          Create new course
        </button>
        ${/* PICK MODE PUTS THE COUNT ON THE LEFT (owner call 2026-11-11) and
             leaves the button reading just *Add*. `GLB-16`'s assign panel
             already works this way: the number belongs beside the list it
             counts, not inside the verb that acts on it, and a label that
             changes width on every tick is a moving target under the cursor.
             The slot is free in pick mode because *Create new course* is
             hidden there. */''}
        <span class="atc__count" id="atcCount" hidden></span>
        <span class="atc__foot-spacer"></span>
        ${/* No Cancel — the header X closes it, and one dismiss is enough. No
             `disabled` either: disabled buttons are not a pattern in this
             system, so Add is always pressable and says what is missing. */''}
        <button class="cf-btn cf-btn--primary" type="button" id="atcAdd">Add</button>
      </div>`;

    /* `DOM-73`'s shell, stacked over the picker — `CRS-11`'s markup and classes
       verbatim, which is what "we already have this in some of the other panels,
       don't rebuild it" asks for. Its own backdrop, because it covers a panel
       rather than a page. */
    const filterBack = document.createElement('div');
    filterBack.className = 'csp-backdrop atc-filter-back';
    filterBack.id = 'atcFilterBack';

    const filter = document.createElement('aside');
    filter.className = 'overlay-panel atc-filter-panel';
    filter.id = 'atcFilterPanel';
    filter.setAttribute('aria-label', 'Filter courses');
    filter.setAttribute('aria-hidden', 'true');
    filter.innerHTML = `
      <div class="filter-panel__head">
        <div class="filter-panel__title">Filters</div>
        <button class="course-listing__icon-btn" type="button" id="atcFilterClose"
                aria-label="Close filter" style="border:none;background:none">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </div>
      <div class="filter-panel__body" id="atcFilterBody"></div>
      <div class="filter-panel__footer">
        <button class="btn-clear-filters" type="button" id="atcFilterClear">Clear all</button>
        <div class="filter-panel__footer-actions">
          <button class="cf-btn cf-btn--primary" type="button" id="atcFilterApply">Apply filters</button>
        </div>
      </div>`;

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);
    document.body.appendChild(filterBack);
    document.body.appendChild(filter);
    dom = { backdrop, panel, filter, filterBack, filterBody: filter.querySelector('#atcFilterBody') };
    bind();
    return dom;
  }

  /* ---- the card ---------------------------------------------------------- */

  /**
   * One course, as a card. Three to a row in a Large panel (owner call
   * 2026-09-07), after `[Figma XHcTKWlwpNTnnYwzROX4vl node 15653-6502]`.
   *
   * The reference is a LEARNER's catalogue card — cover art, a "Popular" badge,
   * a bookmark, a provider logo, a title, a duration·format line, a skill pill.
   * Two of those slots have no data behind them here and are not invented:
   *
   * - **No cover art.** A course record carries no image; `_courses.seed.js` has
   *   no such field and `DOM-85`'s media picker still has no consumer. So the
   *   cover band is a flat tint, and it earns the space by carrying what the
   *   reference put on top of the image: the status where the badge sat, the
   *   selected tick where the bookmark did.
   * - **No provider.** These are the org's own courses, so the logo slot takes
   *   the course owner — the nearest true thing to "who this comes from".
   *
   * The rest maps to real fields. No duration: a course's length is the sum of
   * its items and `CRS-01` carries no total, so printing one would be arithmetic
   * the record cannot back.
   */
  function cardHtml(c) {
    /* NEITHER COUNT APPLIES IN PICK MODE. `dupes` asks "how many of the objects
       I am adding does this course already hold", and pick mode is adding no
       objects — `ids` is empty, so `every` would be vacuously true and every card
       would claim *Already has all of them*. */
    const dupes = isPick() ? 0 : ids.filter(id => held(c, id)).length;
    const allIn = (isPick() || cfg.kind === 'folder') ? false : dupes === ids.length;
    const on = isPick() ? picked.has(c.id) : targetId === c.id;
    const meta = STATUS_META[c.status] || { tone: 'neutral', label: c.status };
    const owner = (c.contributors || [])[0] || null;

    return cardMarkup(c, {
      selected: on,
      multi: isPick(),
      full: allIn,
      name: 'atc-target',
      foot: allIn ? '<span class="atc-card__dupe">Already has all of them</span>'
                  : (dupes ? `<span class="atc-card__dupe">${dupes} already in it</span>` : ''),
    });
  }

  /* ---------------------------------------------------------------------------
     THE CARD ITSELF — exported, because `CAT-02` draws the same one.
     ---------------------------------------------------------------------------
     Owner call 2026-10-03: *"inside a catalogue, it should be the card view of
     the courses that we built in the 'add to course' panel"*. 🚩 EXPORTED RATHER
     THAN COPIED. Re-rendering these classes from another page would be a fork of
     a registered component, which the working rules forbid outright — and the
     cover's `onerror`, the tick, the owner chip and the status badge are exactly
     the details that drift first when two renderers draw one card.

     Everything panel-specific is now an OPTION rather than closure state, so the
     catalogue can ask for a checkbox and its own footer without knowing anything
     about targets, picks or duplicate counts:

       selected  draws the tick and the selected border
       multi     checkbox instead of radio — how many answers the question takes
       full      the dimmed *already has everything* treatment
       name      the radio group's name, for the panel's single-select
       foot      caller's HTML for the bottom strip (pills, badges, counts)
       href      wraps the name in a link; without it the card is a control
       static    neither — no input, no tick, nothing to click. `CRS-03`'s
                 publish dialog shows the card as a PICTURE of the course, and a
                 tick in its corner would offer a choice the dialog does not have
       meta      replaces the `N items · Delivery` line. `CRS-03`'s publish
                 summary wants *6 lessons · 1h 35m* — the learner's word and the
                 learner's unit, because that card is a preview of what they are
                 about to be shown
       noStatus  omit the cover's status badge — `CRS-03`'s publish card, where a
                 *Published* badge on a course being published reads wrong
       noMetaIcon omit the calendar glyph before the meta — same card, per its
                 Figma `[720-29389]`, which draws the meta as plain text
       bodyExtra  markup appended inside `.atc-card__body`, under the meta
                 (2026-11-27 — `CRS-03`'s publish card puts the course's
                 skills there as pills). The host escapes it.
     --------------------------------------------------------------------------- */
  function cardMarkup(c, o) {
    const opt = o || {};
    const meta = STATUS_META[c.status] || { tone: 'neutral', label: c.status };
    const owner = (c.contributors || [])[0] || null;
    const inert = !!(opt.href || opt.static);
    const Tag = inert ? 'div' : 'label';

    return `
      <${Tag} class="atc-card${opt.selected ? ' is-selected' : ''}${opt.full ? ' is-full' : ''}"${
        opt.attrs ? ` ${opt.attrs}` : ''}>
        ${/* The input stays — it is what makes this a group for a keyboard and a
             screen reader. Visually hidden, not removed: the card IS the control
             and the corner tick is its checked state. NOT disabled when the
             course already holds everything: the card says so and Add explains,
             rather than going dead under the pointer. */''}
        ${inert ? '' : `<input class="atc-card__radio" type="${opt.multi ? 'checkbox' : 'radio'}"
               name="${esc(opt.name || 'atc-target')}" value="${esc(c.id)}" ${opt.selected ? 'checked' : ''}>`}
        <span class="atc-card__cover${c.thumbUrl ? ' has-art' : ''}">
          ${/* THE COURSE'S OWN COVER (2026-09-21). The cover was a flat tint on
               every card, so a grid of them was a grid of identical blue
               rectangles with the name underneath doing all the work. `onerror`
               removes the image rather than leaving a broken-image glyph — the
               tint behind it is the fallback and is already correct. */''}
          ${c.thumbUrl ? `<img class="atc-card__art" src="${esc(c.thumbUrl)}" alt=""
               loading="lazy" onerror="this.remove()">` : ''}
          ${/* 🚩 `noStatus` SUPPRESSES THE BADGE (owner call 2026-11-02, on
               `CRS-03`'s publish-dialog card). A card that is ABOUT to be
               published reading *Published* on its cover is the one place the
               badge is more confusing than useful — the dialog's own job is to
               produce that state, not report it. An option rather than a CSS
               hide, so the badge is absent from the DOM and no other caller is
               touched. */''}
          ${opt.noStatus ? '' : `<span class="course-table__status atc-card__status" data-tone="${meta.tone}">${esc(meta.label)}</span>`}
          ${inert ? '' : `<span class="atc-card__tick" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg>
          </span>`}
          ${opt.corner || ''}
          ${owner ? `<span class="atc-card__owner">
            <span class="course-table__avatar">${owner.imageUrl
              ? `<img src="${esc(owner.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''
            }<span class="course-table__avatar-initial">${esc((owner.name || '?')[0])}</span></span>
            <span class="atc-card__owner-name">${esc(owner.name)}</span>
          </span>` : ''}
        </span>
        <span class="atc-card__body">
          <span class="atc-card__name">${opt.href
            ? `<a class="atc-card__link" href="${esc(opt.href)}">${esc(c.title)}</a>`
            : esc(c.title)}</span>
          <span class="atc-card__meta">
            ${/* `noMetaIcon` drops the leading calendar — `CRS-03`'s publish card
                 draws the meta as plain text per its Figma `[720-29389]`. */''}
            ${opt.noMetaIcon ? '' : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 4.5v-2M16 4.5v-2"/></svg>`}
            ${opt.meta != null ? esc(opt.meta) : `${c.count} item${c.count === 1 ? '' : 's'}${
              DELIVERY[c.deliveryType] ? ` · ${DELIVERY[c.deliveryType]}` : ''}`}
          </span>
          ${opt.bodyExtra || ''}
        </span>
        <span class="atc-card__foot">
          ${DIFFICULTY[c.difficulty] ? `<span class="sds-pill atc-card__pill">${DIFFICULTY[c.difficulty]}</span>` : ''}
          ${opt.foot || ''}
        </span>
      </${Tag}>`;
  }

  /* ---- TABLE VIEW (2026-12-07) --------------------------------------------
     `CRS-01`'s `course-table`, and `CAT-02`'s picker table for the checkbox
     column and the selected-row tint. The checkbox keeps `name="atc-target"`,
     so the card grid's change handler serves both views unchanged. */
  /* SKILLS (owner call 2026-12-07: *"add skills column as well"*) — the first
     skill, then a `+N` badge whose tooltip lists all of them (owner call 2026-12-07: *"on hover will show all, not the extra one"*): `CAT-01`'s audience
     cell and `ASG-01`'s Courses cell, the same badge. */
  function skillsCell(c) {
    const names = c.skills || [];
    if (!names.length) { return '<span class="course-table__muted">—</span>'; }
    const rest = names.slice(1);
    return `<span class="atc-first"><span class="atc-first__name" data-tooltip="${esc(names[0])}">${esc(names[0])}</span>${
      rest.length ? `<span class="sds-badge sds-badge--neutral sds-badge--compact" tabindex="0"
        data-tooltip="${esc(names.join('\n'))}">+${rest.length}</span>` : ''}</span>`;
  }
  function tableHtml(list) {
    /* `list` is every match; the table draws one page of it, inside
       `.course-listing__shell` — the bordered frame every listing's table and
       pager sit in (owner call 2026-12-07: *"add pagination and table border"*). */
    const total = list.length;
    const pager = window.LMSPager;
    if (pager) { page = Math.min(page, pager.pageCount(total, size)); }
    list = pager ? pager.slice(list, page, size) : list;
    shown = list;
    const all = list.length && list.every(c => picked.has(c.id));
    const muted = '<span class="course-table__muted">—</span>';
    return `
      <div class="course-listing__shell atc-shell">
      <div class="course-table atc-table">
        <div class="course-table__scroll">
          <table class="course-table__table" aria-label="Choose courses">
            <colgroup>
              <col style="width:44px"><col><col style="width:240px"><col style="width:120px"><col style="width:120px">
            </colgroup>
            <thead><tr>
              <th class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" id="atcPickAll"
                  ${all ? 'checked' : ''} aria-label="Select all courses on this page"></th>
              <th>Course</th><th>Skills</th><th>Delivery</th><th>Difficulty</th>
            </tr></thead>
            <tbody>${list.map(c => {
              const on = picked.has(c.id);
              return `<tr data-atc-row="${esc(c.id)}"${on ? ' class="course-table__row--selected"' : ''}>
                <td class="course-table__cell--check"><input type="checkbox" class="course-table__checkbox" name="atc-target"
                    value="${esc(c.id)}" ${on ? 'checked' : ''} aria-label="Select ${esc(c.title)}"></td>
                <td><span class="atc-table__name" data-tooltip="${esc(c.title)}">${esc(c.title)}</span></td>
                <td>${skillsCell(c)}</td>
                <td>${DELIVERY[c.deliveryType] || muted}</td>
                <td>${DIFFICULTY[c.difficulty] || muted}</td>
              </tr>`;
            }).join('')}</tbody>
          </table>
        </div>
      </div>
      ${pager ? pager.html({ page, pageSize: size, total, prefix: 'atcpg', noun: total === 1 ? 'course' : 'courses' }) : ''}
      </div>`;
  }

  /* 🚩 THE TABLE VIEW COMMITS FROM THE FOOT AGAIN (owner call 2026-12-11:
     *"revert back to panel level add button with the number of them selected
     on the left of the footer"*). The 2026-12-09 bulk bar over the pager is
     gone; both views use the foot's *N selected* · *Add* (owner call
     2026-11-11), and an empty set can be committed from the table again. */

  /* Ids the HOST has said must not appear. Generic rather than a *hide the
     course being edited* special case: the need is *a record must not be
     offered to itself*, and `CRS-03`'s prerequisite picker is simply the first
     host to have it (owner call 2026-10-13: *"do not show the course that i am
     working on in this list"*). A `Set` because it is read once per row. */
  function excluded() {
    return new Set((cfg && cfg.exclude ? cfg.exclude : []).filter(Boolean));
  }

  /* What the search and `publishedOnly` leave — the list, and the pager's total. */
  function matching() {
    const hidden = excluded();
    return courses().filter(c => !hidden.has(c.id)
      && (!cfg.publishedOnly || c.status === 'published'))
      .filter(c => !search || c.title.toLowerCase().includes(search.toLowerCase()));
  }
  const filteredCount = () => matching().length;

  function render() {
    $('atcMeta').textContent = cfg.meta || '';
    const hidden = excluded();
    const list = matching();

    $('atcBody').innerHTML = `
      <div class="atc-toolbar">
        <div class="atc-search">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>
          <input class="sds-input" id="atcSearchInput" type="search" placeholder="Search courses"
                 aria-label="Search courses" autocomplete="off" value="${esc(search)}">
        </div>
        ${/* The funnel, in `.tb-seg`'s frame — `CRS-01`'s button, `CRS-11`'s
             placement, and the badge is `.filter-dot`, the same count every
             listing's funnel carries. */''}
        <div class="tb-seg">
          <button class="course-listing__icon-btn" type="button" id="atcFilterBtn"
                  aria-label="Filter courses" data-tooltip="Filter">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            ${filterCount() ? `<span class="filter-dot">${filterCount()}</span>` : ''}
          </button>
        </div>
      </div>
      ${isTable() && list.length ? tableHtml(list) : `
      <div class="atc-grid" role="${isPick() ? 'group' : 'radiogroup'}"
           aria-label="${isPick() ? 'Choose courses' : 'Choose a course'}">
        ${/* TWO EMPTY STATES, because they are two different facts and the
             single message was already wrong for one of them: with no search
             typed it read *No course matches “”*, an empty pair of quotes
             standing in for a query nobody made. Reachable far more often now
             that `exclude` can empty the pool — a tenant whose only course is
             the one being edited sees it immediately. */''}
        ${list.length ? list.map(cardHtml).join('')
          : (search
              ? `<p class="atc-none">No ${cfg.publishedOnly ? 'published ' : ''}course matches “${esc(search)}”.</p>`
              : `<p class="atc-none">${cfg.publishedOnly ? (hidden.size
                  /* Every published course is already on the host (`ASG-02`
                     leaves out the ones it has, 2026-12-08). */
                  ? 'All published courses are already added.'
                  : 'There are no published courses yet.') : hidden.size
                  ? 'There is no other course to choose from yet.'
                  : 'There are no courses yet.'}</p>`)}
      </div>`}`;
    if (!isTable()) { shown = list; }
    /* Some, not all, of the rows showing are ticked: the header box says so. */
    const allBox = $('atcPickAll');
    if (allBox) { allBox.indeterminate = !allBox.checked && shown.some(c => picked.has(c.id)); }

    /* The button counts what has been CHOSEN in pick mode and what is being
       CARRIED in add mode — the two modes are counting different things, and a
       button reading "Add 3" while three cards are lit would be read as the
       former in both. */
    /* THE NOUN, NOT JUST THE NUMBER (owner call 2026-09-30: *"make these add
       courses / add 3 courses"*). `Add 3` left the reader to work out three of
       WHAT from a panel that also holds objects — and this panel is opened from
       two places that mean different things by a count, which is the reason the
       two branches exist at all. */
    /* 🚩 PICK MODE IS THE VERB ONLY (owner call 2026-11-11). The count moved
       to the foot's left, where `GLB-16` already keeps it, so the button is a
       fixed *Add* and the number is read beside the list it counts. Zero is a
       real answer here — it clears the host's list — so the note reads *None
       selected* rather than disappearing: Add stays pressable, and what it will
       commit stays visible. ADD MODE IS UNCHANGED: it carries `ids` rather than
       a selection, its left-hand slot holds *Create new course*, and its button
       is the only place that count appears. */
    $('atcAdd').textContent = isPick()
      ? 'Add'
      : (ids.length === 1 ? 'Add course' : `Add ${ids.length} courses`);
    const count = $('atcCount');
    count.hidden = !isPick();
    count.textContent = isPick()
      ? (picked.size ? `${picked.size} selected` : 'None selected')
      : '';
    /* Creating a course is an escape hatch from "which course do these go in".
       It is not one from "which courses come first" — a course that does not
       exist yet cannot be a prerequisite anybody has completed. */
    $('atcCreate').hidden = isPick();
    if (window.LMSTooltip && LMSTooltip.markTruncated) {
      LMSTooltip.markTruncated($('atcBody'), '.atc-card__owner-name');
    }
  }

  /* ---- open / close ------------------------------------------------------ */

  function open(options) {
    cfg = options || {};
    ids = (cfg.ids || []).filter(Boolean);
    /* `ids` is what is being MOVED, so add mode with nothing to move is a no-op
       and returns. Pick mode moves nothing — its answer IS the selection — so the
       same guard would have made it impossible to open. */
    if (!isPick() && !ids.length) { return; }
    targetId = null;
    /* Opens showing what is ALREADY chosen, so the panel is the whole list
       rather than a one-way "add more" — the owner asked for remove to work from
       the field, and re-opening on an empty grid would have made the panel
       disagree with it about what is selected. */
    picked = new Set((cfg.selected || []).filter(Boolean));
    search = '';
    page = 1;
    size = 10;
    /* The filter is the SESSION's, not the record's: a panel that reopened with
       last time's facets still on would show a cut list and no reason for it —
       the same argument `search` has always made by resetting here. */
    filters = blankFilters();
    draft = blankFilters();
    ensureDom();
    setFilterOpen(false);
    $('atcTitle').textContent = cfg.title || 'Add to course';
    render();
    dom.backdrop.classList.add('is-open');
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => { const f = $('atcSearchInput'); if (f) { f.focus(); } });
  }

  function close() {
    ids = []; targetId = null; picked = new Set();
    if (!dom) { return; }
    /* Or it is left hanging over the page with nothing behind it. */
    setFilterOpen(false);
    dom.backdrop.classList.remove('is-open');
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
  }

  /* ---- listeners --------------------------------------------------------- */

  /* Pick mode's commit, from the foot's *Add* in either view. */
  function commitPick() {
    const chosen = courses().filter(c => picked.has(c.id));
    if (cfg.onPick) { cfg.onPick(chosen.map(c => c.id), chosen); }
    close();
  }

  function bind() {
    $('atcClose').addEventListener('click', close);
    dom.backdrop.addEventListener('click', close);

    /* ---- the filter panel ------------------------------------------------
       `CRS-11`'s wiring: the funnel opens it on a COPY, the accordions toggle,
       a tick edits the copy, Apply commits and repaints the funnel's badge,
       Clear all empties the copy in place so the admin can see what they are
       about to apply. */
    /* 🚩 THE FUNNEL IS DELEGATED, the two panel buttons are not. `bind()` runs
       once from `ensureDom()`, BEFORE the first `render()` — so `#atcFilterBtn`
       does not exist yet, and `render()` replaces it on every keystroke anyway.
       The filter panel's own chrome is built in `ensureDom` and never redrawn,
       which is why those bind directly. */
    $('atcBody').addEventListener('click', e => {
      if (e.target.closest('#atcFilterBtn')) { setFilterOpen(true); }
    });
    $('atcFilterClose').addEventListener('click', () => setFilterOpen(false));
    dom.filterBack.addEventListener('click', () => setFilterOpen(false));

    dom.filter.addEventListener('click', e => {
      const acc = e.target.closest('[data-atc-acc]');
      if (!acc) { return; }
      const open = acc.getAttribute('aria-expanded') === 'true';
      acc.setAttribute('aria-expanded', String(!open));
      acc.classList.toggle('is-collapsed', open);
      const body = acc.nextElementSibling;
      if (body) { body.classList.toggle('is-hidden', open); }
    });

    dom.filter.addEventListener('change', e => {
      const box = e.target.closest('[data-atc-facet]');
      if (!box) { return; }
      const key = box.getAttribute('data-atc-facet');
      const val = box.getAttribute('data-value');
      const list = draft[key] || (draft[key] = []);
      const at = list.indexOf(val);
      if (box.checked) { if (at === -1) { list.push(val); } } else if (at > -1) { list.splice(at, 1); }
      /* The section's own count is the only thing that moved — repainting the
         whole body would collapse every accordion the admin has opened. */
      const sec = box.closest('.filter-section');
      const label = sec && sec.querySelector('.filter-accordion-label');
      if (label) {
        const badge = label.querySelector('.filter-accordion-count');
        if (!list.length) { if (badge) { badge.remove(); } } else if (badge) {
          badge.textContent = String(list.length);
        } else {
          label.insertAdjacentHTML('beforeend',
            `<span class="filter-accordion-count">${list.length}</span>`);
        }
      }
    });

    $('atcFilterClear').addEventListener('click', () => { draft = blankFilters(); renderFilterPanel(); });
    $('atcFilterApply').addEventListener('click', () => {
      filters = JSON.parse(JSON.stringify(draft));
      setFilterOpen(false);
      /* 🚩 REPAINTS THE BADGE, NOT THE LIST — see the note on `FACETS`. */
      render();
    });

    $('atcBody').addEventListener('input', e => {
      if (e.target.id !== 'atcSearchInput') { return; }
      search = e.target.value;
      page = 1;
      const at = e.target.selectionStart;
      render();
      /* Re-render replaces the input, so the caret has to be put back or the
         second character typed jumps to the end. */
      const again = $('atcSearchInput');
      if (again) { again.focus(); try { again.setSelectionRange(at, at); } catch (err) {} }
    });

    /* TABLE VIEW: the header box ticks or clears every row the search leaves
       showing; a click anywhere on a row toggles it (its own box excepted,
       which the change handler below already takes). */
    $('atcBody').addEventListener('change', e => {
      if (e.target.matches && e.target.matches('[data-atcpg-size]')) {
        size = Number(e.target.value) || 10; page = 1; render(); return;
      }
      if (e.target.id !== 'atcPickAll') { return; }
      shown.forEach(c => { if (e.target.checked) { picked.add(c.id); } else { picked.delete(c.id); } });
      render();
    });
    $('atcBody').addEventListener('click', e => {
      if (window.LMSPager) {
        const next = LMSPager.pageFrom(e.target, 'atcpg', page, filteredCount(), size);
        if (next != null) { if (next !== page) { page = next; render(); } return; }
      }
      const row = e.target.closest('tr[data-atc-row]');
      if (!row || e.target.closest('input')) { return; }
      const id = row.dataset.atcRow;
      if (picked.has(id)) { picked.delete(id); } else { picked.add(id); }
      render();
    });

    $('atcBody').addEventListener('change', e => {
      if (e.target.name !== 'atc-target') { return; }
      if (isPick()) {
        if (e.target.checked) { picked.add(e.target.value); } else { picked.delete(e.target.value); }
        /* The whole grid, not just this card: the footer count moved too, and
           two writes that can disagree is the thing one render prevents. The
           search input is not focused here, so nothing loses a caret. */
        render();
        return;
      }
      targetId = e.target.value;
      render();
    });

    $('atcCreate').addEventListener('click', () => {
      if (cfg && cfg.onCreateNew) { cfg.onCreateNew(); }
    });

    $('atcAdd').addEventListener('click', () => {
      /* PICK MODE returns the set and is done. No record is created and nothing
         is written: the host owns what a chosen course MEANS, exactly as it owns
         what `onAdd` writes — here it is a prerequisite, elsewhere it could be
         anything. Deselecting everything and pressing Add is a legitimate answer
         (it clears the list), which is why this does not refuse an empty set the
         way the add path refuses an empty target. */
      if (isPick()) { commitPick(); return; }
      /* Pressable with nothing chosen, and it says what is missing (owner call
         2026-09-07). A dead button is a question the interface refuses to
         answer — the admin can see that nothing happened and not why. */
      if (!targetId) {
        toast('Choose a course first.', { type: 'error' });
        const first = $('atcBody').querySelector('.atc-card');
        if (first) { first.scrollIntoView({ block: 'nearest' }); }
        return;
      }
      const row = courses().find(c => c.id === targetId);
      /* A course that already holds the whole selection is selectable — the
         radio used to be `disabled`, same rule, same fix. Adding would be a
         no-op, so say that instead of doing nothing. */
      if (row && cfg.kind !== 'folder' && ids.every(id => held(row, id))) {
        toast(`“${row.title}” already has ${ids.length === 1 ? 'it' : 'all of them'}.`, { type: 'error' });
        return;
      }

      /* Twenty of the twenty-three courses have no store record — they exist
         only as rows in `_courses.seed.js`, because nobody has opened them in
         the builder yet. Adding to one has to CREATE its first record rather
         than refuse: "that course could not be found" about a course this
         picker just listed is the panel calling its own list a lie. Seeded from
         the procedural row, so the course keeps its name and status instead of
         arriving in `CRS-03` as an untitled blank. */
      const seedRow = (window.LMS_COURSES || []).find(c => c.id === targetId);
      const rec = LMSCourseStore.get(targetId)
        || (seedRow ? { details: { title: seedRow.title, status: seedRow.status,
                                   folderId: seedRow.folderId,
                                   difficultyLevel: seedRow.difficulty,
                                   learningObjective: seedRow.learningObjective,
                                   enrolledCount: seedRow.enrolledCount },
                        outline: [] } : null);
      if (!rec) { toast('That course could not be found.', { type: 'error' }); return; }

      if (cfg.onAdd) { cfg.onAdd(targetId, rec, row); }
    });
  }

  return { open, close, courses, STATUS_META, card: cardMarkup };
})();
