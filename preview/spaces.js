/* =============================================================================
   `SPC-01` · Content spaces
   -----------------------------------------------------------------------------
   Owner call 2026-09-09, from `[Figma qQgKJmYhSgDt0UUZdRoMWW 351-27061]` (cards)
   and `[350-24315]` (list): the content library is now a set of SPACES, and a
   space is the access boundary around every kind of content — learning objects,
   assessments, ILT events, courses and learning paths.

   TWO VIEWS OF ONE LIST, not two lists. The cards and the table read the same
   `LMSSpaceStore.all()` through the same `rows()`, so a space cannot appear in
   one and not the other, and search narrows both identically. The choice is
   remembered per user because it is a preference about how you read a library,
   not a filter on what is in it — the same reason `DOM-76`'s saved views are
   remembered and `ILT-01`'s time range is not.

   COUNTS ARE DERIVED, every render, by `LMSSpaceStore.counts()` — see that
   module's header. A space that claims four courses and shows three is the
   defect the whole arrangement exists to avoid.
   ============================================================================= */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  /* `lms.spaces.view.v1` (the remembered view) retired 2026-12-07 — see
     `state.view`. A value already stored is ignored. */

  const state = {
    q: '',
    /* 🚩 PAGE AND SIZE ARE LIST-VIEW STATE (owner call 2026-10-05: *"have a
       pagination to this table like other tables since we dont have no. of
       spaces anywhere here"*). The CARD view keeps drawing every space: its last
       cell is the create tile, and a grid that pages would put *Create new
       Space* on page 3 the moment a tenant has thirty. The count the owner is
       missing reaches card view through the search line instead. */
    page: 1,
    pageSize: 10,
    /* 🚩 `archived` IS NO LONGER STATE HERE (owner call 2026-10-26). It was the
       toolbar toggle's flag; archived visibility is a FILTER now, so the fact
       lives in `activeFilters.status` with the other four facets rather than in
       a second place that could disagree with them. See `DEFAULT_FILTERS`. */
    /* 🚩 THE PAGE LANDS ON THE LIST (owner call 2026-12-07: *"land by
       default on the list view and not folder view"*). It used to restore the
       last view from `lms.spaces.view.v1` and default to cards. Now every
       visit opens on the list; the toggle still switches views for the
       visit, but a card choice is not remembered, or it would bring the
       folders back as the landing view. */
    view: 'list',
  };

  const ICONS = {
    kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    plusLg: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 3.5v9M3.5 8h9" stroke-linecap="round"/></svg>',
    /* The same lidded box `DOM-141`'s footer uses for Archive — one glyph for one
       verb, so the control that performs it and the control that reveals the
       result are recognisably about the same thing. */
    archive: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/><path d="M10 12h4"/></svg>',
    /* `GLB-16`'s circle-i at 14px, the size every info dot in the product takes.
       Copied rather than reached for because `LMSSettingsFields.infoDot` builds a
       TOOLTIP affordance — a `role="note"` with hover copy — and this one is a
       button that opens a dialog. Same glyph, different promise. */
    info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  };

  const personById = id => (window.LMS_INSTRUCTORS || []).find(p => p.id === id) || null;

  /* `GLB-17` answers `get()` against an EMPTY seed until it is initialised, so a
     space's object count would read zero on every card. Initialised here for the
     same reason every other page that reads it does. */
  if (window.LMSObjectStore && window.LMS_OBJECT_SEED) {
    LMSObjectStore.init(window.LMS_OBJECT_SEED);
  }

  /* ---- DOM-75 · Filter panel ---------------------------------------------
   * The sixth consumer of the registry's *every `TPL-01` list* entry, with the
   * same draft-then-apply contract `OBJ-01` and `CRS-01` keep: edits stage in
   * `draftFilters` and commit only on Apply, so a half-built filter never
   * disturbs the grid behind the panel. Per-option counts are computed against
   * the OTHER facets, so each one answers *how many would this add*.
   *
   * 🚩 FACETS MIRROR THIS TABLE'S OWN COLUMNS — Created by, People with access,
   * Default reuse access — which is `OBJ-01`'s rule and the reason the panel
   * cannot offer a dimension the list does not show. The three counts and Last
   * modified are left out: a count is a range, not a set of options, and a
   * checkbox list of dates is the wrong control for a date.
   * ---------------------------------------------------------------------- */

  /* The POOL the facets read — EVERY space, archived included, before search and
     before filtering. Facet options and their counts have to answer *what is in
     this library*, not *what survived what I have already typed*; an option list
     that shrank as you filtered would make a facet you had already used
     impossible to widen.
     🚩 IT USED TO DEPEND ON THE ARCHIVED TOGGLE, and that is exactly what made
     the toggle a second control: the pool moved, so the Status facet's options
     moved with it, and a value chosen in the panel could be invalidated by a
     button outside it. With the pool fixed at *everything*, Status is an
     ordinary facet over a stable option list and `pruneFilters` has nothing left
     to prune — kept anyway, because a space DELETED while filtered by its
     creator is the same class of problem. */
  const pool = () => LMSSpaceStore.allWithArchived();

  const uniq = list => [...new Set(list)];

  /* An access entry is a `kind:id` pair, not an id: `LMS_INSTRUCTORS` and
     `LMS_SEGMENTS` are separate id spaces and nothing guarantees they never
     collide. The pair is also what `labelFor` needs to know which list to
     resolve against. */
  const accessKey = m => `${m.kind}:${m.id}`;
  function accessLabel(key) {
    const [kind, id] = String(key).split(':');
    const src = kind === 'group' ? (window.LMS_SEGMENTS || []) : (window.LMS_INSTRUCTORS || []);
    const t = src.find(x => x.id === id);
    if (!t) { return id; }
    /* An audience carries its headcount, because *who can reach this* is a
       question about people and `Branch Operations — India` alone does not say
       whether that is nine or nine hundred. The same fact `accessCell`'s hover
       card prints. */
    return kind === 'group' && t.size
      ? `${t.name} · ${Number(t.size).toLocaleString()} people`
      : t.name;
  }

  const REUSE_ORDER = ['all', 'selected', 'none'];
  const reuseLabel = v => {
    const copy = (window.LMSSpacePanel && LMSSpacePanel.REUSE_COPY) || null;
    return (copy && copy[v] && copy[v][0]) || v;
  };

  /* Sorted by LABEL, not by seed order: the two people facets are lists of names
     and a reader scans them alphabetically. Reuse and Status keep a canonical
     order instead — `all → selected → none` is the setting's own scale, and
     sorting it alphabetically would put *Only certain spaces* between the two
     extremes it sits between on no axis at all. */
  const byLabel = (f, list) => list.slice().sort((a, b) =>
    String(f.labelFor(a)).localeCompare(String(f.labelFor(b))));

  const FACETS = [
    /* 🚩 STATUS LEADS THE PANEL, because it is the one facet that is already ON
       when the panel opens and `renderFilterPanel` expands the first section.
       The admin's first sight of this panel is therefore the Active tick that is
       hiding their archived spaces — which is the whole point of putting the
       default in a visible control instead of in a toolbar toggle. Last in the
       list it was a default nobody scrolled to. */
    /* 🚩 STATUS IS NOW THE ONLY CONTROL OVER ARCHIVED VISIBILITY (owner call
       2026-10-26), replacing the *Show archived* toolbar toggle.
       -----------------------------------------------------------------------
       It was briefly the other way round — the toggle moved the pool and this
       facet narrowed inside it, drawn only when the pool held both kinds. Two
       controls over one dimension, and they could contradict: the toggle saying
       *show* while the facet said *Active only*. One dimension, one control.

       🚩 ALWAYS DRAWN, unlike the other four. `liveFacets` drops a facet with
       fewer than two options because it cannot narrow anything — true of the
       people facets in a one-person tenant, and never true of this one: the
       pool is every space, so both values exist as soon as anything is
       archived, and before that the section still has to be visible because it
       is where the DEFAULT is shown. A filter that is on by default and has no
       visible home is a list silently hiding records. */
    { key: 'status', label: 'Status', always: true,
      values: () => ['active', 'archived'],
      labelFor: v => (v === 'archived' ? 'Archived' : 'Active'),
      match: (s, v) => (s.archived ? 'archived' : 'active') === v },
    { key: 'creator', label: 'Created by',
      values() { return byLabel(this, uniq(pool().map(s => LMSSpaceStore.createdByOf(s)).filter(Boolean))); },
      labelFor: id => (personById(id) || {}).name || id,
      match: (s, v) => LMSSpaceStore.createdByOf(s) === v },

    /* EVERY ROLE, people and audiences alike — the same set `accessCell` draws,
       and for its reason: filtering *who can see this* by owners and editors
       only would hide the hundreds a read-only share is actually about. */
    { key: 'access', label: 'People with access',
      values() { return byLabel(this, uniq(pool().flatMap(s => LMSSpaceStore.members(s).map(accessKey)))); },
      labelFor: accessLabel,
      match: (s, v) => LMSSpaceStore.members(s).some(m => accessKey(m) === v) },

    { key: 'reuse', label: 'Default reuse access',
      values: () => REUSE_ORDER.filter(m => pool().some(s => LMSSpaceStore.reuseOf(s).mode === m)),
      labelFor: reuseLabel,
      match: (s, v) => LMSSpaceStore.reuseOf(s).mode === v },

  ];

  const emptyFilters = () => Object.fromEntries(FACETS.map(f => [f.key, []]));

  /* 🚩 THE LIST OPENS FILTERED, AND SAYS SO (owner call 2026-10-26: *"by default
     only active are shown and that filter is selected in the panel"*).
     -------------------------------------------------------------------------
     `status: ['active']` is a REAL applied filter, not a hidden default — the
     checkbox is ticked when the panel opens and the funnel carries its count
     badge. Both are deliberate: an archived space is absent from this list, and
     a list that hides records with nothing on screen saying so is the failure
     the *Show archived* toggle was built to prevent in the first place. The
     badge reading 1 at rest is the price, and it is the honest price.

     🚩 *Clear all* CLEARS IT TOO, so clearing shows MORE — archived included.
     That is what clear means everywhere else on this page and the alternative
     (a filter that cannot be cleared) is a worse surprise than a list that
     briefly holds everything. Re-ticking Active is one click in the panel the
     admin is already standing in. */
  const DEFAULT_FILTERS = () => Object.assign(emptyFilters(), { status: ['active'] });
  let activeFilters = DEFAULT_FILTERS();
  let draftFilters = DEFAULT_FILTERS();

  function matchesFilters(s, set) {
    return FACETS.every(f => {
      const chosen = set[f.key];
      return !chosen.length || chosen.some(v => f.match(s, v));
    });
  }
  const activeFilterCount = () => FACETS.reduce((n, f) => n + activeFilters[f.key].length, 0);

  /* *Is the page as it loaded?* — not *is anything applied*, which is a
     different question now that one facet is on by default. Used by the result
     count and by the no-match copy, both of which report a CHANGE the admin
     made rather than the state they arrived in. */
  const isDefaultFilters = () => {
    const d = DEFAULT_FILTERS();
    return FACETS.every(f => {
      const a = activeFilters[f.key].slice().sort();
      const b = d[f.key].slice().sort();
      return a.length === b.length && a.every((v, i) => v === b[i]);
    });
  };

  /* 🚩 A FACET WITH ONE OPTION IS NOT DRAWN. It cannot narrow anything — every
     record in the pool matches it — so the section would be a control that does
     nothing, which is `OBJ-01`'s *a facet offering an option that returns
     nothing is a dead row* applied one step earlier. Status is the facet this
     exists for; the others get it for free. */
  const liveFacets = () => FACETS.filter(f => f.always || f.values().length > 1);

  /* The pool changes under a chosen value whenever the archived toggle moves —
     pick *Archived*, apply, then hide archived, and the page is left filtering
     by a section the panel no longer draws, showing an empty grid with a badge
     and no way to clear it but *Clear all*. Dropping values that have left the
     pool is what keeps the badge and the panel describing the same thing. */
  function pruneFilters() {
    FACETS.forEach(f => {
      const live = new Set(f.values().map(String));
      activeFilters[f.key] = activeFilters[f.key].filter(v => live.has(String(v)));
    });
  }

  /* ---- The list both views read ------------------------------------------ */

  function rows() {
    const q = state.q.trim().toLowerCase();
    return pool()
      .filter(s => matchesFilters(s, activeFilters))
      .filter(s => !q || s.name.toLowerCase().includes(q)
                || (s.description || '').toLowerCase().includes(q))
      .map(s => Object.assign({}, s, { counts: LMSSpaceStore.counts(s) }));
  }

  /* ---- Shared pieces ------------------------------------------------------ */

  /* The contributor stack. Overlapped avatars then a "+N" — `[351-27061]` draws
     four at 24px with an 8px overlap and the rest behind a count. `CRS-01`'s
     contributor cell already owns this treatment, so the classes are its. */
  /* 🚩 `avatarsHtml` IS GONE (2026-10-21), with the last caller. It wrapped
     `LMSPeople.group` to turn a list of ids into a pile; the folder CARDS
     dropped their avatars on 2026-09-25 and the table's contributor cell was
     replaced today, so nothing was left. `accessCell` calls `LMSPeople.group`
     directly — the wrapper's only job was the id→person lookup, and that cell
     already has the resolved people from `LMSSpaceStore.members()`. */


  /* 🚩 `contributorsCell` IS GONE (2026-10-21). It drew three avatars and a
     `+N` for the owners and editors of a space, and the column it filled split
     into *Created by* and *People with access* — neither of which it was: it
     was not the creator (several owners are possible since 2026-10-06) and it
     was not everyone with access (it filtered out every `view` member and every
     audience). DELETED rather than kept: a cell renderer that still works is how
     a column quietly comes back wearing the wrong name. `LMSSpaceStore.
     contributors()` is untouched and still right for what it says — the CARDS
     use it, and *who writes here* remains a real question. */

  /* =========================================================================
     THE THREE NEW CELLS (owner call 2026-10-21)
     -------------------------------------------------------------------------
     *Contributors* split into **Created by** and **People with access**, which
     were one column answering two questions badly: the old cell showed owners
     and editors only — `LMSSpaceStore.contributors()` filters to those two
     roles — so a space shared read-only with four audiences reported the two
     people who could write to it and said nothing about the hundreds who could
     reach it. Those are different facts and an access review wants both.
     ===================================================================== */

  /**
   * WHO MADE THIS SPACE.
   *
   * 🚩 **A CREATOR IS NO LONGER NECESSARILY A MEMBER** (2026-10-21). Dropping
   * the default owner means a space can be made by somebody who never gives
   * themselves access to it, so *who made this* moved off the access list and
   * onto the record as `createdBy` — see `LMSSpaceStore.createdByOf`, which
   * keeps both older readings for records written before the column existed.
   * This column is therefore still answerable on every space, including one
   * whose access list is empty.
   */
  function creatorOf(s) {
    /* 🚩 THE STORE ANSWERS THIS NOW (2026-10-21). It walked the membership list
       here — the flag, then the owner — which stopped working the day a space
       could be created without its creator being on that list at all: the
       column would have read `—` for every new space. `createdByOf` reads the
       record's own `createdBy` column first and keeps both old fallbacks for
       records written before it. One function, because a second reader falling
       back differently is how one record ends up with two creators. */
    const id = LMSSpaceStore.createdByOf(s);
    return id ? personById(id) : null;
  }

  function createdByCell(s) {
    const p = creatorOf(s);
    if (!p) { return '<span class="course-table__empty-cell">—</span>'; }
    /* 🚩 NO `sub`, AND THEREFORE A 24px AVATAR (owner call 2026-10-21: *"use same
       24px avatar and avatar groups for both columns"*).
       -----------------------------------------------------------------------
       `LMSPeople`'s subtitle variant is SDS's *Avatar Horizontal* with its
       second slot filled, and that component is 32px by definition — two lines
       of text need an avatar tall enough to centre against. So the role under
       the name and the 24px avatar are the same decision made twice, and this
       column sat beside a 24px pile looking like a different component.

       The two columns are one question asked twice — WHO — so they read as one
       treatment. The person's title is not lost: `cell`'s single-person path
       carries the org as a tooltip, which is where `ILT-01` keeps it too. */
    return LMSPeople.cell([p], { lead: true });
  }

  /**
   * EVERYONE WHO CAN REACH IT — people and audiences, every role.
   *
   * 🚩 NOT `contributors()`. That helper filters to owner and edit, which is the
   * right list for *who writes here* and the wrong one for *who can see this*.
   * A space whose whole point is being shared read-only with a region would have
   * shown two faces and hidden the 1,284 people the row is actually about.
   *
   * 🚩 **GROUPS ARE COUNTED, NOT DRAWN.** An audience is not a face, and
   * rendering one as an avatar would make *Branch Operations — India* look like
   * a person. The pile is the named individuals; the groups ride as a `+N
   * audiences` chip beside it and are listed in full on hover, where there is
   * room to say how many people each one carries.
   */
  function accessCell(s) {
    const members = LMSSpaceStore.members(s);
    const users = members.filter(m => m.kind === 'user');
    const groups = members.filter(m => m.kind === 'group');
    if (!users.length && !groups.length) { return '<span class="course-table__empty-cell">—</span>'; }

    const ROLE = { owner: 'Owner', edit: 'Can edit', view: 'View only' };
    const people = users.map(m => m.target).filter(Boolean);
    const reach = groups.reduce((n, g) => n + (Number((g.target || {}).size) || 0), 0);

    /* 🚩 THE SDS AVATAR PILE AND NOTHING BESIDE IT
       `[Figma EIr5CEfAzgj6zaOS1aDuWV 25424-10046]` (owner call 2026-10-21:
       *"this should look like …"*).
       -----------------------------------------------------------------------
       It was the pile plus a `+2 audiences` text label of this file's own,
       which was two overflow indicators in one cell — the component's `+N`
       circle and a sentence doing the same job next to it. The node is four
       faces and a grey `+5` DISC; the audiences belong inside that disc, which
       is what `LMSPeople.group`'s new `extra` is for. The breakdown has not been
       lost, it has moved to where there is room for it: the hover card below
       names every person and every audience WITH its headcount.

       🚩 A BUTTON, because it opens something (same call: *"on clicking open the
       page which we open the selected panel"*). `tabindex="0"` comes off with
       it — a button is already focusable, and the pair would be two tab stops
       on one control. */
    return `
      <button class="sds-tooltip-wrapper course-table__contributor spc-access" type="button"
              data-spc-access="${esc(s.id)}"
              aria-label="Who can access ${esc(s.name)} — ${members.length} ${
                members.length === 1 ? 'entry' : 'entries'}">
        ${people.length
          ? LMSPeople.group(people, { max: 3, extra: groups.length })
          /* No named people at all — a space shared only with audiences. The
             pile has nothing to draw, so the count stands on its own in the
             same disc rather than the cell going empty. */
          : LMSPeople.group([], { max: 3, extra: groups.length })}
        <span class="sds-tooltip-card" role="tooltip"><strong>Who has access</strong>
          ${members.map(m => `
            <span class="tt-row">
              <span class="tt-person">
                <span class="tt-av"${(m.target || {}).imageUrl
                  ? ` style="background-image:url(${esc(m.target.imageUrl)})"` : ''}
                  >${(m.target || {}).imageUrl ? '' : esc(((m.target || {}).name || '?')[0])}</span>
                <span class="name">${esc((m.target || {}).name || 'Unknown')}${
                  m.kind === 'group' && (m.target || {}).size
                    ? ` · ${Number(m.target.size).toLocaleString()} people` : ''}</span>
              </span>
              <span class="tt-org">${esc(ROLE[m.role] || m.role)}</span>
            </span>`).join('')}
        </span>
      </button>`;
  }

  /* ACTIVE or ARCHIVED, as `.course-table__status` draws every other status in
     the product (owner call 2026-10-26).
     -------------------------------------------------------------------------
     🚩 TWO VALUES, NOT FOUR. A space has no draft and nothing to publish — it is
     a container, and the only lifecycle it has is *in service* or *put away*. So
     this borrows the badge, not `STATUS_META`: reusing a learning object's
     four-tone vocabulary here would imply a space can be Draft or Unpublished,
     which nothing in the product can make it.
     🚩 GREEN AND GREY, which the owner named and which are already what those
     two tones mean on this badge — `success` for *this is live* and `neutral`
     for *never was / no longer is*. Archived is deliberately NOT `warning`, the
     amber a learning object's archive wears: an archived OBJECT disappears out
     of live courses and wants a second look, where an archived SPACE is a shelf
     nobody is filing to any more. Same word, different stakes. */
  function statusCell(s) {
    /* 🚩 THE PAIR COMES FROM `GLB-17` NOW (2026-10-27). It was written out here
       until `GLB-15`'s crumb needed the same two words and the same two tones;
       the store is the only place both can read. The note above is the reason
       for the tones and stays beside the markup that spends them. */
    const m = LMSSpaceStore.statusMeta(s);
    return `<span class="course-table__status" data-tone="${m.tone}">${m.label}</span>`;
  }

  /**
   * The space's default reuse rule, in the panel's own words.
   *
   * 🚩 BOTH HALVES COME FROM SOMEWHERE ELSE AND NEITHER IS COPIED HERE: the
   * VALUE from `LMSSpaceStore.reuseOf` (which normalises a space that predates
   * the field to `all`) and the LABEL from `SPC-03`'s `REUSE_COPY`. A third
   * statement of *what are the three options called* in this file is how a
   * listing and the panel that sets it start disagreeing.
   */
  function reuseCell(s) {
    const r = LMSSpaceStore.reuseOf(s);
    const copy = (window.LMSSpacePanel && LMSSpacePanel.REUSE_COPY) || null;
    if (!copy || !copy[r.mode]) { return '<span class="course-table__empty-cell">—</span>'; }

    /* 🚩 *ONLY CERTAIN SPACES* IS THE ONE VALUE THAT DOES NOT ANSWER ITS OWN
       QUESTION (owner call 2026-10-21: *"add a info icon tooltip to this with
       names of spaces as sds pills in the tooltip"*).
       -----------------------------------------------------------------------
       *Any space* and *This space only* are complete: a reader knows exactly
       what either permits. *Only certain spaces* names a rule and withholds the
       rule — WHICH spaces is the whole content of the setting, and before this
       the only way to find out was to open `SPC-03` for every space in the
       column and read its picker.

       🚩 A HOVER CARD, NOT `data-tooltip`. `GLB-16` sets `textContent` on one
       shared node, so it cannot carry PILLS — and a comma-joined line is the
       wrong shape for this anyway: these are records, each a thing you could go
       and look at, which is what a pill says and a sentence does not. Same card
       `accessCell` above opens, and the same one `OBJ-01` uses for skills.

       🚩 THE DOT IS ONLY DRAWN WHERE THERE IS A LIST. On the other two modes it
       would be an affordance promising detail that does not exist, so they keep
       the plain `data-tooltip` carrying the panel's own explanation — *Any
       space* is three words that do not say what they permit, and the panel has
       the sentence that does. */
    if (r.mode !== 'selected') {
      return `<span class="spc-reuse" data-tooltip="${esc(copy[r.mode][1])}" tabindex="0"
                    role="note">${esc(copy[r.mode][0])}</span>`;
    }

    /* Resolved through the store, so a space named here that has since been
       deleted is DROPPED rather than drawn as a blank pill — the same rule
       `LMSSpaceStore.members()` follows for a member whose target is gone. */
    const named = r.spaceIds
      .map(id => LMSSpaceStore.get(id))
      .filter(Boolean);

    /* 🚩 `selected` WITH NOTHING SELECTED IS A REAL STATE and it is the one
       worth flagging: the space is set to share with named spaces and has named
       none, so nothing outside it can use its content — the same effect as
       *This space only*, arrived at by accident rather than on purpose. Said
       plainly instead of showing an empty card. */
    const body = named.length
      ? `<span class="sds-pill-group spc-reuse__pills">${named.map(sp =>
          `<span class="sds-pill">${esc(sp.name)}</span>`).join('')}</span>`
      : `<span class="spc-reuse__none">No spaces named yet — nothing outside this
           space can use its content.</span>`;

    /* 🚩 THE COUNT, NOT THE MODE'S NAME (owner call 2026-10-22: *"show the
       number of spaces it is accessible to instead of 'Only certain spaces'"*).
       -----------------------------------------------------------------------
       *Only certain spaces* was the one value in this column that named a rule
       and withheld it — the dot and its card were added the day before to
       supply the missing half. A COUNT answers most of the question in the
       cell itself: scanning the column, *3 spaces* against *Any space* and
       *This space only* is a scale from narrow to open, and the three values
       become comparable at a glance instead of two facts and a label. The card
       still carries WHICH, because a number cannot.

       🚩 THE ZERO CASE KEEPS ITS WORDS. *0 spaces* reads as a count that
       happens to be low; it is actually a space set to share with named spaces
       that has named none, which has the same effect as *This space only*
       arrived at by accident — the state worth flagging (see `body` above). So
       it says so rather than counting to nothing.

       🚩 `copy[r.mode][0]` IS STILL THE PANEL'S LABEL and is still what the
       dot's card and `SPC-03` show; this replaces the CELL's text only. */
    const label = named.length
      ? `${named.length} space${named.length === 1 ? '' : 's'}`
      : 'No spaces named';

    return `
      <span class="spc-reuse spc-reuse--named">${esc(label)}
        <span class="sds-tooltip-wrapper spc-reuse__info" tabindex="0" role="note"
              aria-label="${esc(named.length
                ? `Usable in ${named.map(sp => sp.name).join(', ')}`
                : 'No spaces named yet')}">
          ${ICONS.info}
          <span class="sds-tooltip-card spc-reuse__card" role="tooltip"><strong>Usable in</strong>
            ${body}
          </span>
        </span>
      </span>`;
  }

  /* ---- Cards `[351-27061]` ------------------------------------------------ */

  function cardsHtml(list) {
    return `
      <div class="spc-cards">
        ${/* The create card is the FIRST cell of the grid (owner call 2026-09-09),
             not a header button and no longer the last. At the end it moved every
             time a space was added or the search narrowed — a control that is
             never twice in the same place. First, it is at the grid's origin and
             stays there, which is also where the eye lands before it starts
             reading. The header keeps its own Create for the list view, where a
             grid cell has nowhere to live. */''}
        ${/* TWO TARGETS IN ONE TILE (owner call 2026-09-24: *"add a small text
             saying 'how spaces work' which has its own click other than the full
             create new space CTA"*), so the tile is a `<div>` holding two
             buttons rather than one big button — a button cannot contain another
             and still be reachable, and the create target has to stay the whole
             cell rather than shrink to its label.

             `.spc-card--new` keeps the hover and focus it always had; they moved
             onto the create button so the cell still lights as one thing, and
             *How spaces work* sits under it with its own hit area. */''}
        <div class="spc-card spc-card--new spc-folder" style="--spc-hue: var(--sds-bg-neutralGrey-default);">
          ${/* THE SAME FOLDER, in grey (2026-09-25). The design draws the create
               cell as a folder too — an empty one — which is the right shape for
               it: this is not a button that happens to sit in the grid, it is the
               next folder, not made yet. One set of shape rules for both, so the
               tile cannot end up a different height or radius from the cards it
               stands beside. */''}
          ${/* NO SHEETS on the create tile — it is the folder that does not exist
               yet, so there is nothing in it to show. The back is still drawn, so
               the empty folder is the same object at the same size as the ones
               beside it. */''}
          <span class="spc-folder__back" aria-hidden="true"></span>
          <div class="spc-folder__body">
          <button class="spc-card__newcta" type="button" data-spc-act="create">
            <span class="spc-card__newmark">${ICONS.plusLg}</span>
            <span class="spc-card__newlabel">Create new space</span>
          </button>
          ${/* 🚩 *How spaces work* MOVED to the toolbar, beside the view switcher
               (owner call 2026-10-01). It was here on the reasoning that *what is
               a space* is the question you have while looking at the control that
               makes one — which was true and missed that this TILE only exists in
               card view. Switch to the list and the one explanation of what a
               space is simply vanished. In the toolbar it is in both, and it is
               also no longer competing with *Create new space* inside a 200px
               tile. The markup is in `spaces.html`; `data-spc-act="how"` is
               unchanged, so the handler never knew. */''}
          </div>
        </div>
        ${list.map(cardHtml).join('')}
      </div>`;
  }

  function cardHtml(s) {
    const c = s.counts;
    return `
      ${/* THE WHOLE CARD IS THE TARGET (owner call 2026-09-09) — a 260x180 tile
           whose only way in was a 150px line of text. The `<a>` stays, and stays
           the accessible name and the real href: keyboard, middle-click and
           "copy link address" all still work, and the card around it is a click
           affordance layered on top rather than a replacement. `openCard` reads
           the link's href rather than rebuilding it, so there is one URL. */''}
      ${/* `data-space-theme` puts this card in one of the folder's THEME MODES
           (2026-10-12) — the mode redefines `themeIllustration/light8` and
           `themeBg/disabled` for everything inside the card, which is how a
           space gets its own colour back without the folder's CSS naming a
           colour anywhere. `--spc-hue` stays beside it: the mark tile still
           reads it, and the two come from one table in `GLB-39`, so a space's
           tile and its folder can never disagree about which colour it is. */''}
      <article class="spc-card spc-card--clickable spc-folder${
        s.archived ? ' spc-card--archived' : ''}" data-spc-card="${esc(s.id)}"
               data-space-theme="${esc(LMSSpaceMark.hueOf(s))}"
               style="--spc-hue: var(${LMSSpaceMark.hue(s)});">
        ${/* A FOLDER, NOT A CARD WITH A TILE ON IT (owner call 2026-09-25: *"I
             want spaces to look very much like folders like this"* — `[Figma
             qQgKJmYhSgDt0UUZdRoMWW 434-30267]`).
             ---------------------------------------------------------------
             A space IS a folder: it is the thing content is filed into and the
             boundary that decides who reaches it. The old card said that with a
             52px mark in its corner and then spent the rest of itself on three
             counts and a row of faces — a dashboard tile about a folder rather
             than a folder. The design draws the shape itself, and the shape is
             the whole label: nobody has to be told what a tab and a body mean.

             `GLB-39` STILL PICKS THE COLOUR, it just no longer draws the tile —
             `hue(space)` hands back the same per-space token the mark used, so a
             space that was turquoise stays turquoise and the two representations
             cannot diverge. The glyph goes: at folder size it would be a picture
             inside a picture of a folder.

             🚩 THE THREE COUNTS BECOME ONE TOTAL and the avatars go, which is the
             design's call and a real loss of detail — *8 Objects · 7 Courses · 2
             Learning Paths* becomes *17 items*. A 202px folder has one line for
             it, and the breakdown is one click away on the space's own tab row,
             where each tab carries its own count. The contributors are in
             `SPC-03`. */''}
        ${/* THE PAPERS IN THE FOLDER (owner call 2026-09-29 — `[Figma
             qQgKJmYhSgDt0UUZdRoMWW 464-33895]`). Four shapes, back to front: the
             folder's BACK with its tab notch, two sheets tipped out of it, and
             the folder's FRONT over them. The sheets are what the previous
             version had no equivalent of, and they are the whole idea — a folder
             with nothing in it is a rectangle with a tab, and one with paper
             showing is a folder with something in it.

             Redesigned 2026-10-12 to `[Figma qQgKJmYhSgDt0UUZdRoMWW 620-27826]`:
             the two faces are the node's silhouettes used as MASKS over flat
             THEME tokens, so the folder re-colours with the product theme — this
             is where the per-space `--spc-hue` tint stopped being the fill (the
             note on `.spc-folder__back` has the reasoning and the way back).
             ONE SHEET now, square on, and a `<span>` rather than two tipped
             `<img>`s: the node draws a plain rounded rectangle, which CSS can
             state without an asset to fetch. */''}
        <span class="spc-folder__back" aria-hidden="true"></span>
        ${/* NO PAPER IN AN EMPTY SPACE (owner call 2026-09-29: *"when there is
             nothing inside the space, dont show the documents coming outside of
             it"*). The sheets are the folder saying it HOLDS something, and a
             space with nothing in it was showing two of them over a line reading
             *0 items* — the picture contradicting the count directly beneath it.
             Empty, it is the shape the create tile already is: a folder, closed.

             Read from the same `itemTotal` the count prints, not a second test,
             so the two cannot disagree about what empty means. */''}
        ${itemTotal(c) ? `
        <span class="spc-folder__sheet" aria-hidden="true"></span>` : ''}
        <div class="spc-folder__body">
          ${/* 🚩 NO GEAR ON THE CARD (owner call 2026-10-27: *"remove settings
               from the folder view and remove the table view actions column as
               well that we recently added"*), closing the hover gear that
               arrived on 2026-10-26 and restoring 2026-10-01's *"remove settings
               from here, it will be done from inside"*.
               ---------------------------------------------------------------
               🚩 THE 10-26 CALL'S OWN RULE IS WHY BOTH GO TOGETHER: settings is
               a fact about spaces, not about how you happened to be looking at
               them, so the gear is on both listings or neither. It was on both;
               it is now on neither, and the route is the one 2026-10-01 named —
               open the space.
               🚩 WHAT THIS GIVES UP IS STATED RATHER THAN DENIED. The 10-26
               argument was real: an admin auditing six spaces' access had to
               enter and leave six times, and the two surfaces that show every
               space side by side could act on none of them. The owner has
               weighed that against a grid of folders growing a grid of controls
               and chosen the quieter card. The audit case is §12, not solved
               here. */''}
          <div class="spc-folder__foot">
            <a class="spc-card__name" href="${esc(spaceHref(s))}">${esc(s.name)}</a>
            ${/* 🚩 THE ARCHIVED CHIP TAKES THE COUNT'S LINE (owner call 2026-10-26:
                 *"put this in place of X items since showing no. of items in
                 archived folders is not important"*).
                 ------------------------------------------------------------
                 It was an `::after` on the NAME, with *N items* still under it —
                 two facts stacked where the card has room for one, and the one
                 on top was the less useful: *0 items* on a shelf nobody files to
                 answers a question nobody is asking, where *Archived* is the
                 whole reason the card looks the way it does.

                 🚩 REAL CONTENT NOW, not a pseudo-element. The chip can be read
                 by a screen reader, found by a search and styled as a chip
                 rather than as a string pasted after a link — and because it
                 occupies the line the count had, the card's height does not
                 change between the two states, so a grid holding both does not
                 step. */''}
            ${s.archived
              ? '<p class="spc-folder__meta"><span class="spc-folder__arc">Archived</span></p>'
              : `<p class="spc-folder__meta">${itemTotal(c)} item${itemTotal(c) === 1 ? '' : 's'}</p>`}
          </div>
        </div>
      </article>`;
  }

  /* What the folder counts. The same three the card used to list separately —
     assessments and ILTs are deliberately not in it (see the 2026-09-09 note that
     chose these three), so the total is the sum of what was already shown rather
     than a new definition of *everything in a space*. */
  const itemTotal = c => (c.objects || 0) + (c.courses || 0) + (c.paths || 0);

  const dmy = iso => {
    if (!iso) { return '<span class="course-table__empty-cell">—</span>'; }
    const [y, m, d] = String(iso).split('-');
    return `${+d}/${+m}/${y}`;
  };

  /* `countHtml` deleted 2026-09-25 with the three-count row it built — the folder
     card carries one total instead. `.spc-count*`'s CSS went with it. */

  /* ---- List `[350-24315]` ------------------------------------------------- */

  /* `[350-24315]`, built on the SAME table furniture `OBJ-01` and `CRS-01` use —
     `.course-table__cell--check` for the select column and
     `.course-table__checkbox` for the box itself.
     🚩 **THERE IS NO ACTION RAIL (owner call 2026-10-27:** *"remove settings
     from the folder view and remove the table view actions column as well that
     we recently added"*), closing the one that returned on 2026-10-26 and
     restoring 2026-10-01's shape.
     -------------------------------------------------------------------------
     THE ARGUMENT THAT BROUGHT IT BACK WAS NOT WRONG, AND IS WORTH KEEPING
     WRITTEN DOWN: reaching a space's settings means opening the space first, so
     the one surface that shows every space side by side can act on none of
     them, and an admin auditing six spaces' access enters and leaves six times.
     What the owner has weighed it against is a table and a folder grid both
     growing a column of identical gears for the one thing you rarely do to a
     space — where the thing you almost always do is go INTO it, which the whole
     row already does. The audit case is real and unsolved; it is §12, not a
     column.
     🚩 BOTH LISTINGS, TOGETHER. That is the 10-26 call's own rule and it holds
     in reverse: settings is a fact about spaces, not about how you happened to
     be looking at them, so the gear is on both surfaces or neither.
     🚩 Delete is unaffected — it has lived in `SPC-03`'s own footer since
     2026-09-29, reachable only after you have seen what the space holds, and
     nothing on this page has ever offered it. `.spc-rail` stays retired. */
  function listHtml(list, pagerHtml) {
    /* PROPORTIONS, not pixels, for the five content columns — and the reason is
       that this table is SHORT. `.course-table__table` is `table-layout: fixed`,
       so a table whose declared widths total less than its box hands the surplus
       out; with pixel widths the leftover went to the sticky rail (71px against
       the 52 it declares), and with one `auto` column it all went to the name,
       which ran to ~680px for the words "Sales Enablement". `OBJ-01` never meets
       either because its eleven columns overflow the scroller.

       The ratios are the design's `[350-24315]`, measured off it: the name gets
       the most, the three counts share the rest evenly. Percentages also keep the
       table honest at any width, which pixels on a six-column table do not.

       Check and actions stay in PIXELS — both are sized to their content, and a
       24px kebab does not want a share of the page. */
    /* 🚩 SEVEN COLUMNS (owner call 2026-10-21), and this reverses part of the
       2026-10-06 call that cut the table to four.
       -----------------------------------------------------------------------
       That call was *"keep only no. of objects in this table"*, on the argument
       written here at the time: three count columns in a row asked the reader to
       add them up to get the one number they wanted. **No. of courses comes
       back** — and the argument survives rather than being overturned, because
       the pair is no longer three: objects and courses are the two things a
       space actually holds that an admin files by, and Learning Paths (the third
       count, and the one with a handful of records across the tenant) stays off.
       Two numbers are read; three were summed.

       WHAT IS NEW BESIDES: *Contributors* splits into **Created by** and
       **People with access** — one column was answering two questions and
       getting the second one wrong (see `accessCell`) — and **Default reuse
       access** joins, which is the one setting on a space that governs every
       record inside it and could previously only be discovered by opening each
       space's panel in turn.

       🚩 THE WIDTHS ARE A JUDGEMENT, NOT THE DESIGN'S — `[350-24315]` is a
       four-column table. Name keeps the most; the two counts get the least a
       header of their own length allows (*No. of objects* is the measure, not
       the number under it); Created by and People with access are sized to an
       avatar plus a name that truncates rather than wraps. Percentages, so the
       table stays honest at any width — see the note above. */
    /* 🚩 THE 52px RAIL COLUMN IS GONE WITH THE GEAR (2026-10-27) AND THE EIGHT
       RATIOS ARE UNTOUCHED. They already total 100 — the rail was an extra
       column the percentages were scaled down against, never a share of them,
       which is exactly the property the ratios were chosen for. So removing it
       gives the eight content columns the whole table in the proportions the
       design states, with nothing to rebalance and no column singled out to
       absorb the change. */
    /* 🚩 NINE COLUMNS (owner call 2026-10-26, adding Status). The eight ratios
       were rebalanced rather than one of them paying for the new column: every
       width here is a share of the design's proportions, and taking 10 points
       out of Space Name alone would have made the name the column that funds
       every future addition. Name 20→18, Created by 15→13, access 14→12, the two
       counts 10→9, Last modified 13→11, reuse unchanged at 18, Status 10. */
    const COLS = ['18%', '10%', '13%', '12%', '9%', '9%', '11%', '18%'];
    return `
      <div class="course-table">
        <div class="course-table__scroll">
          ${/* NO SELECT COLUMN. `OBJ-01` and `CRS-01` carry one because they have
               bulk actions to offer — move 20 objects to a folder, archive 8
               courses. There is no bulk action on a SPACE: you cannot merge two,
               and deleting one is blocked while it holds anything, which is the
               single case a multi-select would serve. A checkbox that leads
               nowhere is a control promising an action that does not exist
               (owner call 2026-09-09). */''}
          <table class="course-table__table" id="spcTable" aria-label="Content spaces">
            <colgroup>${COLS.map(w => `<col style="width:${w}">`).join('')}</colgroup>
            <thead>
              <tr>
                <th>Space Name</th>
                ${/* 🚩 STATUS, AND IT SITS BESIDE THE NAME (owner call 2026-10-26).
                     ---------------------------------------------------------
                     It replaces the *Archived* chip that `::after`'d onto the
                     name itself — a pseudo-element on a cell, which could not be
                     filtered, sorted or read by anything but a sighted reader,
                     and which said nothing at all about an ACTIVE space. Two
                     values, so the column is as honest about the ordinary state
                     as about the exception.
                     Beside the name rather than mid-table, where `OBJ-01` keeps
                     its own: archived now governs whether the row APPEARS at
                     all, so it is the first thing you check about a row you were
                     not expecting to see. */''}
                <th>Status</th>
                <th>Created by</th>
                <th>People with access</th>
                <th>No. of objects</th>
                <th>No. of courses</th>
                <th>Last Modified</th>
                <th>Default reuse access</th>
                ${/* 🚩 NO ACTIONS RAIL (owner call 2026-10-27) — see the note on
                     the folder card for why the two listings lose it together.
                     `.spc-rail` was retired long ago and this column was
                     `.course-table__cell--actions`, so nothing of SPC-01's own
                     is left behind by taking it out. */''}
              </tr>
            </thead>
            <tbody>
              ${list.map(rowHtml).join('')}
            </tbody>
          </table>
        </div>
        ${/* 🚩 `DOM-71` GOES INSIDE `.course-table` (owner-reported 2026-10-05:
             *"border around this is missing"*).
             --------------------------------------------------------------
             On every other listing the pagination sits in
             `.course-listing__shell`, which is the bordered, rounded box — so
             the row is enclosed without doing anything. `SPC-01` is the one
             page where that shell is stripped (`.spc-main--plain`, so the table
             can hug its rows) and the border lives on `.course-table` instead.
             A pager outside it was therefore a naked row under a closed box.
             Inside, it is clipped by that box's `overflow: hidden` and takes its
             bottom radius, which is exactly what `.pagination`'s own
             `border-radius: 0 0 8px 8px` was written for. */''}
        ${pagerHtml || ''}
      </div>`;
  }

  function rowHtml(s) {
    const c = s.counts;
    return `
      <tr data-spc-row="${esc(s.id)}"${s.archived ? ' class="course-table__row--archived"' : ''}>
        ${/* NO TILE IN THE TABLE (owner call 2026-09-30: *"remove these icons"*),
             BUT A FILLED FOLDER SINCE 2026-10-21 (*"add a filled sds folder icon
             infront of the name with color selected while creating"*).
             -------------------------------------------------------------------
             The two calls are not in conflict and it is worth saying why.
             `GLB-39`'s TILE is a 32px coloured square with a white glyph and a
             highlight on it — a picture, and a column of eight of them down the
             left of a list is decoration competing with the one thing the row is
             for. What is here now is an 18px silhouette whose only job is to
             carry the colour the admin chose at creation: no square, no glyph,
             nothing to read. The name is still the row.

             🚩 `LMSSpaceMark.html()` IS STILL WITHOUT A CALLER — this uses
             `folderHtml`, a different export. The §16 smell the 09-30 note
             flagged is unchanged, and so is its answer: `hue`, `hueOf`,
             `swatches` and `keyOf` are all live, so it is one export and not the
             component. §12.135.

             🚩 THE COLOUR COMES FROM THE MODULE, never from the row. A space's
             tile, its folder-card wash, its theme and this folder are four
             readings of one pairing; a host that reached for `s.icon` and built
             its own token would be a fifth place for *what colour is this space*
             to be answered, and the first to drift. */''}
        <td><span class="spc-row__name">
          ${window.LMSSpaceMark ? LMSSpaceMark.folderHtml(s) : ''}
          <span class="cell-stack">
            <a class="course-table__link" href="${esc(spaceHref(s))}">${esc(s.name)}</a>
            <span class="cell-stack__sub cell-stack__sub--code">${esc(LMSSpaceStore.codeOf(s))}</span>
          </span>
        </span></td>
        <td>${statusCell(s)}</td>
        ${/* WHO MADE IT, then WHO CAN REACH IT — two columns since 2026-10-21,
             and they are two questions. The old single *Contributors* cell
             answered neither cleanly: it drew owners and editors, so it was not
             the creator and it was not everyone with access. See `creatorOf` and
             `accessCell`. */''}
        <td>${createdByCell(s)}</td>
        <td>${accessCell(s)}</td>
        <td>${c.objects}</td>
        <td>${c.courses}</td>
        ${/* The SPACE's own last change — name, description or access list — not
             the newest record inside it. A container dated by its contents reads
             "recently" for every space that is being used at all, which is no
             answer to the question the column asks. `d/m/y`, `OBJ-01`'s format. */''}
        <td>${dmy(s.lastModified)}</td>
        ${/* The one setting on a space that governs every record inside it
             (`L5` — the tier above every object in here). Worth a column
             because it is otherwise invisible until you open each space in
             turn, and because it is the field most likely to be wrong by
             default: a space left on *Any space* is content nobody decided to
             share. */''}
        <td>${reuseCell(s)}</td>
      </tr>`;
  }


  /* A space opens on its FIRST TAB, and that tab is Courses as of 2026-09-25
     (owner call: *"clicking on a space should land on the courses page first,
     right now it lands on learning objects"*).
     -------------------------------------------------------------------------
     It was `learning-objects.html` because Learning Objects led the library's tab
     row; Courses took that slot on 2026-09-24 and this is the other half of the
     same call. *First tab* was always the rule — only the tab changed. `GLB-15`'s
     `LMS_LIBRARY_TABS` is where the order lives, so 🚩 the rule is stated in two
     places now and this one has to be moved by hand if the row is reordered again.

     A page rather than a page of its own: the space IS its content, and `SPC-02`
     is that content scoped — see `LMSSpaceStore.link`. */
  const spaceHref = s => LMSSpaceStore.link('course-listing.html', s.id);

  /* ---- Render ------------------------------------------------------------- */

  function render() {
    /* Before `rows()`, because a chosen value that has left the pool would
       otherwise filter the list down to nothing from a section the panel no
       longer draws. See `pruneFilters`. */
    pruneFilters();
    syncFilterBadge();

    const list = rows();

    $('totalLabel').textContent = `${list.length} Space${list.length === 1 ? '' : 's'}`;

    /* *2 of 12 spaces* — the shape every platform uses, and the one that answers
       both questions a search raises at once: how many matched, and how much it
       narrowed. A bare *2 results* says the first and hides the second, which is
       what makes people clear a search just to see what they were filtering.
       Shown at ZERO too: the empty state under it gives the guidance, and the
       count is the only thing on screen still naming the total. */
    const total = pool().filter(sp => matchesFilters(sp, activeFilters)).length;
    const q = state.q.trim();
    /* 🚩 SEARCH ONLY (owner call 2026-10-26, reverting the same day's extension
       of this line to filters).
       -----------------------------------------------------------------------
       I had widened it on the argument that applying a filter narrows the grid
       with nothing on screen saying by how much — true, and not this line's
       job. It belongs to the SEARCH BOX it sits under, which is why it is
       aligned to that field and why the 2026-10-05 call asked for it (*"when i
       am searching show a small text below the search box"*). A permanent
       *6 of 6 spaces* under an untouched field is the line reporting the
       resting state, which is the thing it was built not to do.

       🚩 The filters are not left silent — the funnel carries its count badge,
       which is where every other listing says the same thing. One statement
       per control, next to the control.

       🚩 AND THE TOTAL IS THE FILTERED SET, NOT `pool()`. With the default
       Active filter on, `pool()` counts the archived spaces too — so a search
       matching two would have read *2 of 8 spaces* on a page showing six. The
       denominator has to be what was on screen before you typed, or the line
       is measuring the search against records the search never saw. */
    const narrowed = Boolean(q);
    const count = $('searchCount');
    count.hidden = !narrowed;
    if (narrowed) {
      count.textContent = `${list.length} of ${total} space${total === 1 ? '' : 's'}`;
    }

    /* Create lives in the header in LIST view and as the grid's last cell in
       CARD view — the design puts it in a different place in each, and both are
       right for their shape. */
    $('spcHeadActions').innerHTML = state.view === 'list'
      ? `<button class="cf-btn cf-btn--secondary course-listing__create" type="button" data-spc-act="create">
           ${ICONS.plus} Create new Space</button>`
      : '';

    /* Clamped before it is drawn: searching down to four spaces while standing
       on page 3 is how a paginated table shows nothing under an active page
       button. `LMSPager.slice` does the clamping; `state.page` is corrected to
       match so the row it draws agrees with the rows it drew. */
    const paged = state.view === 'list'
      ? LMSPager.slice(list, state.page, state.pageSize)
      : list;
    state.page = Math.min(state.page, LMSPager.pageCount(list.length, state.pageSize));

    /* `DOM-71`, inside the table's own box. 🚩 Nothing when a search has emptied
       the list — the empty state is the whole body then, and *0–0 of 0 spaces*
       under an illustration saying the same thing is the row restating it in
       numbers. It stays on a SINGLE page of results, because the owner's reason
       for asking was the count and that is the case where nothing else carries
       one. */
    const pagerHtml = (state.view === 'list' && list.length)
      ? LMSPager.html({ page: state.page, pageSize: state.pageSize, total: list.length,
                        prefix: 'spc', noun: list.length === 1 ? 'space' : 'spaces' })
      : '';

    $('spcBody').innerHTML = (list.length || state.view === 'cards')
      ? (state.view === 'cards' ? cardsHtml(list) : listHtml(paged, pagerHtml))
      /* The guidance names what is actually narrowing. *Clear the search* in
         front of an admin who filtered and never typed is advice about a control
         they did not touch, and the search box they would then stare at is
         already empty. */
      : LMSEmptyState.html({ illus: 'search', title: 'No spaces match',
                             body: !isDefaultFilters() && !state.q.trim()
                               ? 'Try a different combination, or clear the filters.'
                               : !isDefaultFilters()
                                 ? 'Try a different name, or clear the search and filters.'
                                 : 'Try a different name, or clear the search.' });

    $('viewCards').setAttribute('aria-pressed', String(state.view === 'cards'));
    $('viewList').setAttribute('aria-pressed', String(state.view === 'list'));
    $('viewCards').classList.toggle('is-active', state.view === 'cards');
    $('viewList').classList.toggle('is-active', state.view === 'list');

    /* The page has no white box in either view (owner call) — see the markup's
       note. Nothing about the frame changes when the view does, which is what
       makes the switch a change of row shape rather than of page. */
    $('spcBody').classList.toggle('spc-body--cards', state.view === 'cards');

    if (window.LMSTooltip) { LMSTooltip.markTruncated($('spcBody'), '.spc-card__name'); }
  }

  function setView(v) {
    state.view = v;
    render();
  }

  /* ---- Create ------------------------------------------------------------- */

  /* `SPC-02`, and it is a PANEL now, not a dialog (owner call 2026-09-09). The
     one-field dialog it replaces asked for a name and nothing else, which made
     access something you went and found afterwards — on a space that already
     existed and was already visible to whatever the default was. Name,
     description and access in one panel means a space's access is decided before
     the space is. The panel is `lms-space-panel.js`; it also serves `SPC-03`. */
  /* WHAT A SPACE IS, on request (owner call 2026-09-24). This was an in-page
     banner under the grid for one day — `GLB-40`'s `banner` variant, built the
     same morning — and the owner's call replaces it with a link, which is the
     better shape for the same content: a banner teaches the concept to everyone
     who opens the page, every time, where a link teaches it to whoever asks.

     THE SAME THREE POINTS AND THE SAME ARTWORK, so the two surfaces cannot drift
     into two explanations: each one is something the product already does — a
     space holds all five content types, access is set once on the space and
     inherited by everything in it, and `?space=` scopes every library tab and its
     counts. `DOM-132`'s box / locked / search illustrations are those three ideas
     and need no new files.

     `LMSConfirm` with `hideCancel`, which is its documented shape for a dialog
     that SHOWS rather than asks — `CRS-03`'s `openSectionPanel` is the precedent.
     One button, and it says Got it rather than OK because the dialog made a
     claim rather than asked a question. */
  const HOW_POINTS = [
    /* 🚩 THE EXPLAINER VARIANTS, not the empty-state ones (owner call
       2026-10-05). See `LMSEmptyState.ILLUS` for why these are separate files:
       an exclamation over *holds every kind of content* is an alert about a
       statement of fact, and a padlock with one over *decides who can reach it*
       says the boundary is a problem rather than the feature. */
    ['boxPlain', 'Holds every kind of content',
     'Learning objects, assessments, ILT events, courses and learning paths all live inside a space.'],
    ['lockedOk', 'Decides who can reach it',
     'Access is set once, on the space. Everything filed into it inherits that boundary.'],
    ['search', 'Scopes what you browse',
     'Open a space and every tab of the library shows only its content, with counts to match.'],
  ];

  function howSpacesWork() {
    const art = key => {
      const a = (window.LMSEmptyState && LMSEmptyState.ILLUS[key]) || null;
      return a ? `<img src="../src/assets/img/${a.file}" alt="" width="72" height="72">` : '';
    };
    LMSConfirm.open({
      title: 'How Spaces Work',
      bodyHtml: `
        <ul class="spc-how">
          ${HOW_POINTS.map(([illus, head, body]) => `
            <li class="spc-how__pt">
              <span class="spc-how__art">${art(illus)}</span>
              <span class="spc-how__text">
                <span class="spc-how__head">${head}</span>
                <span class="spc-how__body">${body}</span>
              </span>
            </li>`).join('')}
        </ul>`,
      hideCancel: true,
      confirmLabel: 'Got it',
    });
  }

  function createSpace() {
    LMSSpacePanel.create({
      onDone: space => {
        render();
        LMSToast.show(`“${space.name}” created.`, {
          actionLabel: 'Open',
          onAction: () => { location.href = spaceHref(space); },
        });
      },
    });
  }

  /* 🚩 `openMenu` DELETED 2026-09-30. It was the table row's kebab, and by then
     its menu held one item — Settings — which the gear beside it already opened.
     Everything else had left on its own call: `Open space` (the click you just
     made), `Rename` (2026-09-09, `SPC-03` renames), `Delete space` (2026-09-29,
     the panel's footer). The card's gear had always opened the panel directly,
     so nothing else called this.
     If a second space-level action ever arrives, the kebab comes back — with two
     items, which is when a menu starts being one. */
  /* Shared with the in-space strip's kebab — `lms-space-panel.js` owns it, so the
     content summary is written once and both entry points show the same one. */
  function deleteSpace(s) {
    LMSSpacePanel.remove(s.id, { onDone: render });
  }

  /* `SPC-03` · the same panel, opened on an existing space — name, description
     and access, which is why the kebab no longer carries a Rename of its own.
     -------------------------------------------------------------------------
     🚩 THE ARCHIVED GUARD MOVED INTO `GLB-17`'s PANEL ON 2026-10-28, and this
     is what is left of it. The rule is unchanged and so is its wording — an
     archived space raises *Unarchive to edit settings*, the dialog carries the
     verb, and confirming restores and then opens the panel that was asked for.
     What changed is WHERE it is enforced. It was a private wrapper here (owner
     call 2026-10-26), so it held for this page's rows and cards and for nothing
     else: the in-space strip's gear calls `LMSSpacePanel.settings` directly and
     walked straight past it (owner-reported, *"for a archived space, settings
     should first trigger the unarchive popup that we built before"*). It is on
     the entry point now — see `gateArchived` there, which keeps the reasoning —
     so all four doors obey it and this one is a plain call again. */
  function openSettings(s) {
    if (!s) { return; }
    LMSSpacePanel.settings(s.id, { onDone: render });
  }

  /* ---- DOM-75 · the panel itself ------------------------------------------ */

  function renderFilterPanel() {
    const list = pool();
    $('filterPanelBody').innerHTML = liveFacets().map((f, i) => {
      const chosen = draftFilters[f.key];
      const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
      const rows_ = f.values().map(v => {
        // Counts reflect the other facets — what this option would add.
        const others = Object.assign({}, draftFilters, { [f.key]: [] });
        const n = list.filter(s => matchesFilters(s, others) && f.match(s, v)).length;
        return `<label class="sds-check-row">
          <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-facet="${f.key}" data-value="${esc(String(v))}">
          <span>${esc(f.labelFor(v))}</span><span class="ck-meta">${n}</span>
        </label>`;
      }).join('');
      const open = i === 0;
      return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${open ? '' : ' is-collapsed'}"
                data-acc aria-expanded="${open}">
          <span class="filter-accordion-label">${f.label}${badge}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${open ? '' : ' is-hidden'}">${rows_}</div>
      </section>`;
    }).join('');
  }

  function setFilterPanelOpen(open) {
    if (open) { draftFilters = JSON.parse(JSON.stringify(activeFilters)); renderFilterPanel(); }
    $('filterPanel').classList.toggle('is-open', open);
    $('spcBackdrop').classList.toggle('is-open', open);
    $('filterPanel').setAttribute('aria-hidden', String(!open));
  }

  function syncFilterBadge() {
    const n = activeFilterCount();
    const btn = $('filterToggle');
    let dot = btn.querySelector('.filter-dot');
    if (!n) { if (dot) { dot.remove(); } return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; btn.appendChild(dot); }
    dot.textContent = n;
  }

  $('filterToggle').addEventListener('click', e => { e.stopPropagation(); setFilterPanelOpen(true); });
  $('filterClose').addEventListener('click', () => setFilterPanelOpen(false));
  $('spcBackdrop').addEventListener('click', () => setFilterPanelOpen(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('filterPanel').classList.contains('is-open')) { setFilterPanelOpen(false); }
  });
  $('filterPanel').addEventListener('click', e => {
    const acc = e.target.closest('[data-acc]');
    if (!acc) { return; }
    const collapsed = acc.classList.toggle('is-collapsed');
    acc.setAttribute('aria-expanded', String(!collapsed));
    const body = acc.nextElementSibling;
    if (body) { body.classList.toggle('is-hidden', collapsed); }
  });
  $('filterPanelBody').addEventListener('change', e => {
    const { facet, value } = e.target.dataset;
    if (!facet) { return; }
    const list = draftFilters[facet];
    if (e.target.checked) { list.push(value); } else { draftFilters[facet] = list.filter(v => v !== value); }
    renderFilterPanel();
  });
  /* 🚩 CLEAR MEANS CLEAR, including the default Active tick — see
     `DEFAULT_FILTERS`. Clearing therefore shows MORE than the page loads with,
     archived included, which is what clear means on every other listing and a
     smaller surprise than a filter that refuses to come off. */
  $('filterClear').addEventListener('click', () => { draftFilters = emptyFilters(); renderFilterPanel(); });
  $('filterApply').addEventListener('click', () => {
    activeFilters = JSON.parse(JSON.stringify(draftFilters));
    /* Page 1, for the same reason a keystroke resets it: a filter that narrows to
       four spaces while you stand on page 3 has an answer you cannot see. */
    state.page = 1;
    setFilterPanelOpen(false);
    render();
  });

  /* ---- Events ------------------------------------------------------------- */

  document.addEventListener('click', e => {
    const act = e.target.closest('[data-spc-act]');
    if (act && act.dataset.spcAct === 'create') { createSpace(); return; }
    if (act && act.dataset.spcAct === 'how') { howSpacesWork(); return; }
    /* 🚩 NOTHING EMITS `data-spc-settings` AS OF 2026-10-27, and this is kept
       deliberately rather than deleted — SAID OUT LOUD, because an undocumented
       dead handler is exactly what this one was between 2026-10-01 and 10-26,
       and a reader finding it then had no way to tell a live route from a
       leftover. The route has now been removed and restored once each; the
       handler is the cheap half and `openSettings` is reached from elsewhere,
       so what is preserved here is the WIRING, not a feature. If a third call
       settles it, this comment goes with the decision. */
    const gear = e.target.closest('[data-spc-settings]');
    if (gear) { openSettings(LMSSpaceStore.get(gear.dataset.spcSettings)); return; }

    /* The *People with access* pile opens the list it is a summary of (owner
       call 2026-10-21). 🚩 `LMSSpacePanel.access`, not `settings` — it raises
       the stacked *Who can access* panel over the settings one, so Back has
       somewhere to go and a space with five or fewer members lands on the
       settings panel's inline list instead of a layer that closes itself. See
       the note on `access`. */
    const acc = e.target.closest('[data-spc-access]');
    if (acc) { LMSSpacePanel.access(acc.dataset.spcAccess, { onDone: render }); return; }

    /* The card as a whole. Everything interactive INSIDE it is matched above and
       has already returned — the kebab, the gear, the name's own `<a>` — so this
       only ever fires on the card's own background. It reads the name link's
       href rather than rebuilding the URL, so a card and its title cannot lead to
       two different places. */
    const card = e.target.closest('[data-spc-card]');
    if (card && !e.target.closest('a, button')) {
      const link = card.querySelector('.spc-card__name');
      if (link) { location.href = link.getAttribute('href'); }
      return;
    }

    if (e.target.closest('#viewCards')) { setView('cards'); return; }
    if (e.target.closest('#viewList')) { setView('list'); return; }
  });

  $('searchInput').addEventListener('input', e => {
    state.q = e.target.value;
    /* Back to page 1 on every keystroke. A query that matches four spaces while
       you are on page 3 has an answer you cannot see. */
    state.page = 1;
    $('searchClear').hidden = !state.q;
    render();
  });
  /* `DOM-71`'s two hooks, delegated on `#spcBody` — the pager is drawn INSIDE
     the table now, so it is replaced with the rows on every render and a
     listener bound to its buttons would die with them. */
  $('spcBody').addEventListener('click', e => {
    const next = LMSPager.pageFrom(e.target, 'spc', state.page, rows().length, state.pageSize);
    if (next == null || next === state.page) { return; }
    state.page = next;
    render();
  });
  $('spcBody').addEventListener('change', e => {
    if (!e.target.matches('[data-spc-size]')) { return; }
    state.pageSize = Number(e.target.value) || 10;
    /* Page 1, not "the page holding what you were looking at". Changing the size
       changes what a page IS, so keeping the number means landing somewhere the
       admin did not choose — and at 100 per page there is usually only one. */
    state.page = 1;
    render();
  });

  $('searchClear').addEventListener('click', () => {
    state.q = ''; state.page = 1; $('searchInput').value = ''; $('searchClear').hidden = true;
    render(); $('searchInput').focus();
  });

  render();
})();
