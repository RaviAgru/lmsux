/* =============================================================================
   `ILT-03` · ILT event management — Registrations & Attendance
   -----------------------------------------------------------------------------
   WHAT AN ADMIN DOES WITH AN EVENT ONCE IT EXISTS, as against `ILT-02`, which
   is what the event IS. Owner call 2026-11-11: *"clicking on a ILT takes user
   to a page where user can manage the waitlist and attendance for that ILT and
   have a edit ILT button on top to go to edit mode of the ILT. We have done
   this when you click on a course."*

   🚩 IT IS `CRS-10`'s SHAPE, DELIBERATELY AND ALMOST LINE FOR LINE — the owner
   named that page as the pattern, and the two are the same kind of surface: a
   charcoal `GLB-15` crumb carrying the record's status and its one action, a
   white tab row carrying nothing but tabs, and a body. Its *Edit* is `CRS-10`'s
   *Edit Course* in the same white-on-charcoal treatment, for the same reason
   stated there: the dark bar carries a RECORD's actions, and a primary in the
   tab row would outrank Save on the surface it leads to.

   🚩 NO TAB ROW (owner call 2026-11-11: *"we dont need a separate registrations
   tab, we can manage registration from the first tab itself so dont have
   tabs"*). This is where it departs from `CRS-10` and the reason is the one
   thing the two pages do not share: a COURSE is several subjects — a learner
   roster, a preview, an outline's sessions — and a tab row is how you choose
   between them. An EVENT is one subject. Registration and attendance are not
   two views of it, they are two controls ON a batch, and both already live on
   the batch's own card: the capacity opens `DOM-159`, every time slot opens
   `DOM-160`. A tab row over a single body is furniture that says *there is
   something else here* when there is not.

   THE BODY IS THE EVENT'S BATCHES, as `DOM-145`'s preview card in its `admin`
   mode — the same component `CRS-10`'s Sessions tab draws, with the same two
   hooks. 🚩 WITHOUT THE ACCORDION. That fold exists on a COURSE because a
   course can hold several events and opening on six session cards answers a
   question nobody asked. This page is ONE event, so the fold would have exactly
   one head and hide the only thing the page is for.

   WHAT IS NOT HERE, and is not an oversight: *complete session*, which the
   sitemap's `ILT-03` line names. Nothing in the record models a session being
   closed out, and `SESSION_STATE_META`'s *Completed* is DERIVED from slot
   dates. Recorded in §12.244 rather than invented here.

   ---------------------------------------------------------------------------
   🚩 WHOSE NAMES THESE ARE — §12.244(b), ANSWERED AS A STAND-IN AND MARKED.
   ---------------------------------------------------------------------------
   §12.244 asks whether a shared event's register is one list or one per course
   placement, and building this page forces the question: at event level there
   is no course to draw a roster from. THIS PAGE READS IT AS ONE LIST PER EVENT,
   which is the reading `_ilt.seed.js` itself implies — `ilts_001` carries
   `registered: 20` as a fact about the BATCH, not about any course, and §12.244
   records that `CRS-10` could not reproduce that 20 because the course that
   holds it has nine learners.

   So the pool here is the whole learning population — everybody in
   `LMS_COURSE_ROSTER`, deduped by employee — ordered so that people enrolled on
   a course that PLACES this event come first. Two consequences, both intended:
   the seeded count is honourable in full, and an event on no course at all
   (`ilte_003`, `ilte_005`) still has a register rather than an empty page.

   Everything else about the stand-in is `lms-ilt-roster.js`'s and is described
   there: real people, derived queue, only an admin's decisions persisted. The
   store is SHARED with `CRS-10` — one `lms.ilt.roster.v1` — so a seat approved
   on a course is approved here, which is the only behaviour consistent with an
   event being one record in the library.
   ============================================================================= */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const qs = new URLSearchParams(location.search);
  const eventId = qs.get('id') || 'ilte_001';

  /* 🚩 THE STORE IS SEEDED FIRST, AND IT HAS TO BE (2026-11-12, found the
     moment `GLB-51` was loaded onto this page for the kebab).
     -------------------------------------------------------------------------
     `LMSIltStore.init(seed)` is what gives the store its baseline; without it
     `apply()` returns an EMPTY ARRAY rather than falling back. `fromSeed` reads
     `(LMSIltStore ? LMSIltStore.apply() : null) || window.LMS_ILT_EVENTS`, and
     `[] || x` is `[]` — so loading the store without seeding it made every
     event on this page unresolvable, and the page that had worked all day came
     up as *No event "ilte_002"*. Adding a module to a host is not free: this
     one has an init and the `||` fallback only covers its ABSENCE. */
  if (window.LMSIltStore) { LMSIltStore.init(window.LMS_ILT_EVENTS || []); }

  /* THE RECORD, through `DOM-145`'s own migration — the same `fromSeed` every
     other reader of an ILT uses, so this page cannot disagree with the builder
     about what a session or a slot is.
     🚩 BUILT ONCE AND KEPT, for the reason `CRS-10` records in as many words:
     `fromSeed` MINTS A RANDOM ID for the implicit slot it derives from the flat
     seed, so calling it twice gives the same Tuesday morning two different ids
     — the attendance button renders with one and the lookup behind the click
     re-derives the other. */
  const record = window.LMSIltBuilder ? LMSIltBuilder.fromSeed(eventId) : null;

  /* `ILT-02`'s four event states, verbatim — a Draft on that bar and a Draft on
     this one have to be one object. Not the session's five: those answer *what
     is happening to it?*, these answer *may this be offered at all?* (B6.9). */
  const ILT_STATUS = {
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:    { label: 'Archived',    tone: 'warning' },
  };

  /* ---- The pool ------------------------------------------------------------
     See the header for why this is the whole population rather than one
     course's roster, and for what it is standing in for. Ordering is the part
     that carries the meaning: a person whose course requires this event is more
     likely to hold a seat on it than somebody who could merely attend, so they
     sort first and the seeded `registered` count fills from them. */
  let poolCache = null;

  const ROSTER_KEY = 'lms.roster.v1';
  function rosterDelta() {
    try { return JSON.parse(localStorage.getItem(ROSTER_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function rosterAll() {
    const seed = window.LMS_COURSE_ROSTER || {};
    const d = rosterDelta();
    const out = {};
    new Set([...Object.keys(seed), ...Object.keys(d).filter(k => k !== 'removed')]).forEach(cid => {
      const gone = new Set((d.removed && d.removed[cid]) || []);
      out[cid] = (seed[cid] || []).concat(d[cid] || []).filter(r => !gone.has(r.employeeId));
    });
    return out;
  }
  /* `CRS-10`'s `addToRoster`, for the same key: one row per person per course,
     so an employee already enrolled is not enrolled twice. */
  function addToRoster(cid, rows) {
    const d = rosterDelta();
    const have = new Set((rosterAll()[cid] || []).map(r => r.employeeId));
    const fresh = rows.filter(r => !have.has(r.employeeId));
    d[cid] = (d[cid] || []).concat(fresh);
    try { localStorage.setItem(ROSTER_KEY, JSON.stringify(d)); } catch (e) { /* private mode */ }
    return fresh.length;
  }

  function coursesPlacing(id) {
    const out = new Set();
    const outlines = window.LMS_COURSE_OUTLINES || {};
    Object.keys(outlines).forEach(cid => {
      const flat = [];
      const walk = nodes => (nodes || []).forEach(n => {
        if (n && n.kind === 'section') { walk(n.items); } else if (n) { flat.push(n); }
      });
      walk(outlines[cid]);
      if (flat.some(n => n && n.itemType === 'ilt' && n.ref === id)) { out.add(cid); }
    });
    return out;
  }

  function pool() {
    if (poolCache) { return poolCache; }
    const placing = coursesPlacing(eventId);
    /* 🚩 SEED PLUS `CRS-10`'s DELTA (2026-11-23). Assign learners writes new
       people onto a COURSE's roster (`lms.roster.v1`, the key `CRS-10` owns),
       and they have to be in this pool or the seat they were just given would
       belong to nobody the panels can list. Read with `CRS-10`'s rule: seed,
       plus additions, minus removals. §12: that rule is now in two files and
       wants a course-roster store. */
    const all = rosterAll();
    /* 🚩 DEDUPED BY EMPLOYEE, FIRST ROW WINS, and the relevant courses are read
       first so the row that wins is the one that explains why the person is
       here. The same employee is enrolled on several courses and would
       otherwise appear once per enrolment — a register with a name twice in it
       is a register that cannot be counted. */
    const seen = new Set();
    const out = [];
    const take = cid => (all[cid] || []).forEach(r => {
      if (seen.has(r.employeeId)) { return; }
      seen.add(r.employeeId);
      out.push(r);
    });
    [...placing].forEach(take);
    Object.keys(all).filter(cid => !placing.has(cid)).forEach(take);
    poolCache = out;
    return out;
  }

  /* ---- The lookups the panels are handed ----------------------------------
     An id and nothing else goes into `DOM-159`/`DOM-160`; these turn it back
     into a record. One event, so no outer walk — the course page needs one
     because it holds several. */
  const sessions = () => ((record && record.sessions) || []).filter(s => !s.cancelled);
  /* 🚩 CANCELLED SESSIONS ARE LISTED (owner call 2026-12-03: *"in management,
     cancelled sessions should also show up as disabled and cancelled status
     but registration panel should be openable to move users to a different
     session"*). `allSessions` is what the batch list draws and what the
     panels resolve ids against — a cancelled batch's seat count opens
     `DOM-159` so its people can be moved off it. `sessions()` stays the
     LIVE set: assign targets, move targets and counts still leave cancelled
     batches out. */
  const allSessions = () => ((record && record.sessions) || []);

  function batchById(id) {
    return allSessions().find(s => s.id === id) || null;
  }
  function slotById(id) {
    let hit = null;
    allSessions().forEach(s => (s.slots || []).forEach(sl => {
      if (sl.id === id) { hit = { slot: sl, sess: s, event: record }; }
    }));
    return hit;
  }

  /* ---- The course scope (owner call 2026-11-11) -----------------------------
     *"one ILT can be part of multiple courses so there will be a quick filter
     in this panel to select courses to filter employees. When managing from
     inside a course, this will be not be there since it is being managed from
     inside the course."*

     🚩 THE OPTIONS ARE THE COURSES THAT PLACE THIS EVENT, not every course in
     the tenant. The filter's question is *which cohort is this person here
     for*, and a course that does not hold this event cannot be an answer to it.
     That is also why the same courses already order the pool.

     🚩 A PERSON CAN BELONG TO SEVERAL, which is the premise of the whole
     control and the reason `memberOf` returns a list: the same employee can be
     enrolled on two courses that both place this event, and on an OR filter
     they match either pill. Somebody on none of them — the pool runs wider than
     the placing courses, see the header — matches no pill and is correctly
     hidden the moment any is set, which is what a filter does.

     🚩 READ OFF `LMS_COURSE_ROSTER` DIRECTLY, not off the pool. `pool()` keeps
     one row per employee (first course wins), so asking it which courses a
     person is on could only ever name one of them. */
  const placingCourses = () => [...coursesPlacing(eventId)];

  function courseTitle(cid) {
    const rec = window.LMSCourseStore ? LMSCourseStore.get(cid) : null;
    if (rec && rec.title) { return rec.title; }
    const seeded = (window.LMS_COURSES || []).find(c => c.id === cid);
    return (seeded && seeded.title) || cid;
  }

  const scope = {
    label: 'Course',
    options: () => placingCourses().map(cid => [cid, courseTitle(cid)]),
    memberOf: employeeId => placingCourses().filter(cid =>
      (rosterAll()[cid] || []).some(r => r.employeeId === employeeId)),
  };

  if (window.LMSIltRoster) {
    LMSIltRoster.init({
      pool,
      batchById,
      slotById,
      onChange: () => renderBody(),
      /* 🚩 WITHHELD WHEN THE EVENT SITS ON ONE COURSE OR NONE. A filter with a
         single option can only narrow a list to itself, and with none it is a
         pill that opens on an empty popover — which is the same rule `DOM-158`
         already applies to its own facets (*a pill whose `options()` is empty
         is not drawn*), asked one level up so the toolbar does not reserve room
         for it either. */
      scope: placingCourses().length > 1 ? scope : null,
      /* *Move to another session* (2026-11-26): this event's other batches
         that can still take people — `openAssign`'s rule. */
      moveTargets: fromId => {
        const state = s => (LMSIltBuilder.sessionState ? LMSIltBuilder.sessionState(s) : 'scheduled');
        return [{
          id: record.id,
          name: record.name,
          sessions: sessions()
            .filter(s => s.id !== fromId && s.published && state(s) !== 'completed' && state(s) !== 'draft')
            .slice().sort(byDate)
            .map(s => ({
              id: s.id,
              name: s.name || s.no,
              label: `${s.name || s.no}${firstStart(s) ? ` · ${dayLabel(firstStart(s))}` : ''}`,
              capacity: s.capacity,
              registered: LMSIltRoster.registeredOn(s).map(p => p.employeeId),
            })),
        }];
      },
    });
  }

  const registeredOn = s => LMSIltRoster.registeredOn(s);
  const pendingOn = s => LMSIltRoster.pendingOn(s);
  const attendanceOf = (slotId, s) => LMSIltRoster.attendanceOf(slotId, s);

  /* ---- The body: this event's batches --------------------------------------- */

  const firstStart = s => (s.slots || []).map(sl => sl.start).filter(Boolean).sort()[0] || null;

  const byDate = (a, b) => {
    const x = firstStart(a), y = firstStart(b);
    if (!x && !y) { return 0; }
    if (!x) { return 1; }
    if (!y) { return -1; }
    return new Date(x) - new Date(y);
  };

  /* ONE CARD OPEN ON ARRIVAL (owner call 2026-11-26) — the first in date
     order, once per page load; after that the admin's folds stand. */
  let firstOpened = false;
  function renderSessions() {
    const list = allSessions().slice().sort(byDate);
    /* The first LIVE session opens — a cancelled one is never the card to land on. */
    const firstLive = list.find(s => !s.cancelled);
    if (!firstOpened && firstLive && LMSIltBuilder.admOpen) { LMSIltBuilder.admOpen(firstLive.id); firstOpened = true; }
    if (!list.length) {
      return `<div class="crm-pane">${LMSEmptyState.html({
        illus: 'search',
        title: 'No sessions on this event yet',
        body: 'Nobody can register until this event has a batch with a date, a room and an instructor. Add one in the event builder.',
      })}</div>`;
    }
    /* 🚩 THE BUILDER'S HEAD, WITH *ASSIGN LEARNERS* WHERE *ADD SESSION* IS
       (owner call 2026-11-24: *"use this same header structure, replace add
       session with assign learners button that we have in the management
       view"*). *Sessions*, its info dot and the count badge on the left —
       `ILT-02`'s exact markup — then the page's Assign learners and the view
       pair. It replaced, within the hour, a *3 sessions* heading with *Used in
       2 courses* under it; that count is now on the event's fact line. */
    const table = view === 'table';
    const shown = LMSIltBuilder.filterSessions(list, filters, query, taken);
    const dot = window.LMSSettingsFields && LMSSettingsFields.infoDot
      ? LMSSettingsFields.infoDot('Each session is a batch of this event. A learner registers for one of them, and registering enrols them in the course.')
      : '';
    const head = `
      <div class="iev-sec__head">
        <span class="iev-sec__id">
          <h2 class="iev-sec__title">Sessions${dot}</h2>
          <span class="sds-badge sds-badge--neutral sds-badge--compact">${list.length}</span>
          ${/* *EXPAND ALL* BESIDE THE HEADING (owner call 2026-11-26: *"keep
               one session default open here and add expand all toggle near the
               sessions header"*) — `ILT-02`'s placement. Card view only: the
               table has its own expand-all box in its header row. */''}
          ${table || !shown.length ? '' : LMSIltBuilder.admExpandAllHtml(shown)}
        </span>
        ${/* 🚩 NO HEADER *Assign learners* ANY MORE (owner call 2026-11-25:
             *"instead of this, have a user assignment icon at session level here
             and use the same assign learners panel … just that since here
             session is already selected, user only has to select a course in
             step 2"*). Each session — card and table row — carries the icon;
             `assignBtnHtml` below is kept unused for the record. */''}
        <span class="iev-sec__tools">${LMSIltBuilder.viewPairHtml(!table)}</span>
      </div>`;

    /* 🚩 THE TABLE IS `DOM-145`'s, IN `admin` MODE (owner call, same message:
       *"build the table view here as well with search and filter in that view.
       the capacity column and attendance column here becomes clickable and
       opens the same management panel. since it is view only so there will be
       no add slot or kebab menu"*). Same table, toolbar and filter panel the
       builder draws; the seat count and each slot's attendance carry the
       card's own `data-ilt-capacity` / `data-ilt-attend` hooks, so the one
       listener below opens `DOM-159` / `DOM-160` from either view.
       🚩 SEARCH AND FILTERS ON BOTH VIEWS (owner call 2026-12-03: *"add these
       filters and search on card view as well"*). It had been the TABLE only,
       as in the builder; one query and one filter set now narrow whichever
       view is showing, and switching views keeps them. */
    const toolbar = LMSIltBuilder.sessToolbarHtml({ q: query, filterCount: LMSIltBuilder.sessFilterCount(filters),
                                                    shown: shown.length, total: list.length });
    let body;
    if (table) {
      body = toolbar
        + (shown.length
          ? LMSIltBuilder.sessionTableHtml(shown, {
              mode: 'admin', closed: tableClosed, taken, assign: true,
              pending: s => pendingOn(s).length,
              attendance: (slotId, s) => attendanceOf(slotId, s),
            })
          : LMSIltBuilder.sessNoMatchHtml());
    } else {
      /* `.iev-pv__list` IS THE CARD LIST'S OWN WRAPPER, the one `CRS-10` and
         `DOM-145`'s learner preview both use. */
      body = toolbar + (shown.length ? `<div class="iev-pv__list">
        ${shown.map(s => LMSIltBuilder.sessionCardHtml(s, {
          mode: 'admin',
          assign: true,
          registered: registeredOn(s).length,
          pending: pendingOn(s).length,
          attendance: slotId => attendanceOf(slotId, s),
        })).join('')}
      </div>` : LMSIltBuilder.sessNoMatchHtml());
    }
    return `<div class="crm-pane crm-sess">
      ${summaryHtml()}
      <div class="ilm-sess">${head}${body}</div>
    </div>`;
  }

  /* ---- The batch list's views (2026-11-24) ----------------------------------
     Cards or table, remembered per browser under this page's own key; search,
     filters and folded rows reset on load. */
  const VIEW_KEY = 'lms.ilm.sessview.v1';
  let view = 'cards';
  try { view = localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'cards'; } catch (e) { view = 'cards'; }
  let query = '';
  let filters = LMSIltBuilder.emptySessFilters();
  const tableClosed = {};
  const taken = s => registeredOn(s).length;
  const fltPanel = LMSIltBuilder.sessFilterPanel({
    sessions: () => allSessions(),
    get: () => filters,
    set: f => { filters = f; renderBody(); },
    taken,
  });
  function setView(v) {
    view = v === 'table' ? 'table' : 'cards';
    try { localStorage.setItem(VIEW_KEY, view); } catch (e) { /* per-viewer only */ }
    renderBody();
  }

  /* ---- The record, above its batches --------------------------------------
     Owner call 2026-11-12: *"add the name, description and other details on top
     of the sessions to make this page look complete"*, then, on the first
     attempt: *"we already have this summary in ILT preview panel, reuse this
     same"*.

     THE PAGE OPENED ON ITS BATCHES AND NOTHING ELSE, which made it the one
     record surface in the product that never said what the record IS. The crumb
     carries the name, but a crumb is navigation — small, white on charcoal, the
     same two inches whether the event is *AML Red Flags* or an untitled draft —
     and the description and provider appeared nowhere at all.

     🚩 IT IS `DOM-145`'s OWN HEADER, NOT A SECOND ONE. The first build was a
     six-fact card of this page's own (Code · Category · Provider · Sessions ·
     Seats · Next session on · Owner · Last modified on) and the owner stopped
     it: the learner preview has drawn this event's name, description and facts
     since September, and a page that renders the same record a second way is
     how one event comes to read two ways. `eventIntroHtml` is that block,
     extracted on this call and now mounted by both.
     🚩 THE COUNT IS *what exists*, NOT *what a learner is offered* — this page
     manages draft and cancelled batches too, so it passes its own list rather
     than letting the renderer assume the preview's filter. */
  function summaryHtml() {
    if (!window.LMSIltBuilder || !LMSIltBuilder.eventIntroHtml) { return ''; }
    return LMSIltBuilder.eventIntroHtml(record, {
      mode: 'admin',
      noCount: true,
      /* 🚩 *Used in N courses* LIVES HERE (2026-11-24): the batch-list head took
         the builder's structure, which has no second line, so the course count
         went to the event's own fact line — where the session count was. */
      usedIn: placingCourses().length,
      usedInNames: placingCourses().map(courseTitle),
      sessions: sessions(),
      /* 🚩 NO ASIDE: *Assign learners* moved to the batch-list head, where the
         builder has *Add session* (owner call 2026-11-24). */
    });
  }

  /* 🚩 *ASSIGN LEARNERS* — DRAWN, NOT WIRED (owner call 2026-11-12: *"put a non
     functional secondary menu button on the right to say 'assign learners'"*,
     the word *non functional* theirs).
     -------------------------------------------------------------------------
     It is the one verb this page is missing and the only one it cannot do yet:
     every register below is per BATCH, opened from that batch's own seats, and
     assigning at the EVENT level is a decision nobody has made — which batch do
     forty people land in, and what happens when their dates clash. `DOM-159`
     assigns into a sitting; there is no surface that assigns into an offering.
     So the button states the intention and stops there, which is what the owner
     asked for and the honest version of this control: a stub that opened a
     picker would have to choose a batch for somebody.
     🚩 SECONDARY, NOT PRIMARY. `CRS-10`'s *Assign learners* is the primary of a
     tab whose whole subject is the roster; here the page's subject is the
     batches and the record's one real action (*Edit*) is already on the
     charcoal bar, where this product keeps a record's actions.
     🚩 THE CARET IS THE OWNER'S WORD — *menu button* — and it is honest about
     what this will be: assigning reaches a person, a segment or a file, which
     is three routes and therefore a menu, exactly as `CRS-10`'s is.
     🚩 NO HANDLER AT ALL, deliberately: not a toast, not a disabled attribute.
     A toast ("not wired yet") is a sentence for a developer in a demo an admin
     is watching, and `disabled` would say the action is unavailable on THIS
     record rather than unbuilt everywhere. Recorded in §12 instead. */
  /* 🚩 BUILT 2026-11-23 (owner call: *"create the assign learners flow with
     similar panel to course assignment but in the timeline there will be 3
     steps"*). The note above is the record of why it waited — *which batch do
     forty people land in* — and the answer is that the ADMIN picks it, in the
     panel's second step, together with the course they come through. See
     `openAssign`. */
  function assignBtnHtml() {
    return `<button class="cf-btn cf-btn--secondary" type="button" data-ilm-act="assign"
            aria-haspopup="menu" aria-expanded="false">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
           stroke-width="1.6" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke-linecap="round"/></svg>
      Assign learners
      <span class="chev" aria-hidden="true">▾</span>
    </button>`;
  }

  /* ---- Shell --------------------------------------------------------------- */

  function renderBody() {
    const body = $('ilmBody');
    body.innerHTML = renderSessions();
    /* 🚩 GUARDED ON `markTruncated`, NOT `bind` (fixed 2026-11-24). `GLB-16`
       exports no `bind` — its tooltips are delegated at the document — so the
       old guard was always false and NOTHING here was ever marked: a clipped
       session name on this page has never had its tooltip. */
    if (window.LMSTooltip && LMSTooltip.markTruncated) {
      /* The two selectors `DOM-145`'s card marks — a clipped session name or
         fact carries its full text on hover, and a card drawn by a borrowed
         renderer is still that card. */
      LMSTooltip.markTruncated(body, '.iev-sess__name');
      LMSTooltip.markTruncated(body, '.iev-fact__t');
      LMSTooltip.markTruncated(body, '.iev-tbl .ilt-nest__title, .iev-tbl .ilt-nest__code, .iev-tbl .ilt-nest__sub, .iev-tbl .ilt-nest__wt, .iev-tbl thead th');
    }
  }

  function renderNav() {
    LMSNav.builder({
      crumbs: [
        { label: 'ILTs', href: LMSSpaceStore.go('ilt-sessions.html') },
        /* The badge, same as `ILT-02`'s crumb and `CRS-10`'s: this page manages
           registrations on an event that may not be LIVE, and approving forty
           seats on an archived event is a mistake the title alone gives no
           warning of. Never blank — an event with no status reads as a draft. */
        { label: (record && record.name) || 'Event',
          badge: ILT_STATUS[(record && record.status) || 'draft'] || ILT_STATUS.draft },
      ],
      tabs: [],
      /* EDIT, ON THE CHARCOAL STRIP — `CRS-10`'s *Edit Course* in the same
         treatment, and the owner asked for this page by naming that one. Not
         `primary`: it renders as `sub-nav-btn`'s white button, which is what the
         dark bar already means everywhere else in this product, and a primary
         here would outrank Save on the builder it leads to.
         🚩 JUST *Edit* SINCE 2026-11-11 (owner call: *"name this only
         'edit'"*). The crumb two inches to its left already names the record and
         badges its status — the button sat at the end of *ILTs / AML Red Flags
         — Practitioner Wo… / Published* saying ILT a second time. A verb with no
         object is also what every other record action on a dark bar in this
         product does. 🚩 `CRS-10`'s twin still reads *Edit Course*; the two
         are deliberately the same control and now disagree — flagged to the
         owner rather than changed on this page's authority. */
      actions: [
        { key: 'edit', label: 'Edit', icon: 'pencil' },
        /* THE RECORD'S OTHER ACTIONS (owner call 2026-11-12: *"have these
           options in a kebab menu beside edit here for ILT as well like we have
           for courses"*). `CRS-10` has carried exactly this pair since
           2026-10-01 — a verb and a kebab on the charcoal bar — and the two
           pages are the same kind of surface, so this is the twin catching up
           rather than a new idea. The list is `GLB-52`'s, not this page's: one
           module answers for what you can do to an event, or `ILT-01`'s row and
           the two record pages grow three versions of one menu. */
        { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
      ],
      onAction: key => {
        if (key === 'edit') {
          location.href = LMSSpaceStore.go('ilt-event.html?id=' + encodeURIComponent(eventId));
          return;
        }
        if (key === 'more') { openRecordMenu(); return; }
      },
    });
  }

  /* `GLB-52`'s `page` list, which `CRS-10`'s kebab is the model for. The host's
     share is the three things the module says are its: where a clone lands,
     what *Move to* writes, and where to stand after a delete. */
  function openRecordMenu() {
    const anchor = document.querySelector('[data-nav-act="more"]');
    if (!anchor || !window.LMSMenu || !window.LMSIltActions) { return; }
    const items = LMSIltActions.menuFor(eventId, 'page', {
      /* Both delete gates, measured here because this page holds the batches.
         🚩 `placements` IS LEFT UNSAID, exactly as `ILT-01` leaves it: nothing
         in the preview resolves an event to the courses that place it, so a 0
         would be a claim where silence is the truth (§12.88). */
      sessionCount: sessions().length,
      spaceArchived: !!(window.LMSSpaceStore && LMSSpaceStore.archivedBySpace
        && LMSSpaceStore.archivedBySpace({ id: eventId })),
    });
    LMSMenu.open(anchor, items, v => {
      if (String(v).startsWith('status:')) {
        LMSIltActions.setStatus(eventId, String(v).slice(7));
        return;
      }
      if (v === 'move_folder') { openIltMoveToSpace(); return; }
      /* A DELETE LEAVES THE PAGE, because the page IS the record — `ILT-02`'s
         own rule, which lands on the listing for the same reason: staying would
         leave an admin looking at the management surface of something that no
         longer exists. */
      if (v === 'delete') {
        LMSIltActions.remove(eventId, () => {
          location.href = LMSSpaceStore.go('ilt-sessions.html');
        });
        return;
      }
      /* A CLONE OPENS THE COPY. `ILT-01` re-reads its list because the clone
         lands as a row there; this page has no list to land in, and leaving the
         admin on the original with a toast about a copy they cannot see is the
         one outcome that answers nothing. */
      LMSIltActions.run(v, eventId, {
        sessions: sessions(),
        onCloned: rec => {
          if (rec && rec.id) {
            location.href = LMSSpaceStore.go('ilt-management.html?id=' + encodeURIComponent(rec.id));
          }
        },
      });
    }, { align: 'right' });
  }

  /* MOVE TO A SPACE — `GLB-29` in `mode: 'spaces'`, kind `'ilt'`, which is
     `ILT-01`'s call with one id instead of a selection. The module owns the
     picker and every legality rule; this page owns what the move WRITES and the
     sentence that reports it. 🚩 THE KIND LITERAL DECIDES WHICH MEMBERSHIP LIST
     `GLB-32` reads and writes — `OBJ-01` records what a wrong one costs: the
     record vanishes from both spaces. */
  function openIltMoveToSpace() {
    if (!window.LMSSpaceStore || !window.LMSMoveTo) { return; }
    LMSMoveTo.open({
      ids: [eventId],
      mode: 'spaces',
      noun: 'events',
      itemSpaceId: id => {
        const sp = LMSSpaceStore.spaceOf('ilt', id);
        return sp ? sp.id : null;
      },
      onMoveItems: (moveIds, spaceId, where) => {
        moveIds.forEach(id => LMSSpaceStore.place('ilt', id, spaceId));
        /* A MOVE IS AN ACCESS CHANGE and is logged for that reason — the space
           is the boundary that decides who can reach the record, so this
           changes who can see it without changing anything on the record.
           🚩 AND THE BATCHES GO WITH IT: a session belongs to a space THROUGH
           its event, so every registration under this offering changes hands in
           one click. `ILT-01` writes the same sentence; one entry for a move
           that large is the least either page can do. */
        if (window.LMSIltActions) {
          const n = sessions().length;
          LMSIltActions.log(eventId, 'ilt.moved', `Moved to ${where}.${
            n ? ` Its ${n} session${n === 1 ? '' : 's'} moved with it.` : ''}`);
        }
        LMSToast.show(`“${(record && record.name) || 'Event'}” moved to ${where}.`);
      },
    });
  }

  /* ---- Wiring -------------------------------------------------------------- */

  /* `DOM-145`'s two admin-mode hooks, delegated on the body because the cards
     are redrawn on every approval and every mark. 🚩 `data-ilt-capacity` /
     `data-ilt-attend` and NOT `data-iev-act`: that one belongs to a MOUNTED
     builder's own listener, and this page mounts none — it reads a record, it
     does not edit one. */
  /* ---- Assign learners (`CRS-11`'s panel, ILT route) -----------------------
     The same three-entry menu `CRS-10` opens (segments · CSV · existing
     courses) and the same panel, given `ilt` — which makes it three steps:
     employees, then session and course, then configuration.
     🚩 ONLY SESSIONS THAT CAN STILL TAKE PEOPLE: published, not cancelled,
     not completed (B6.9's derived state). A draft cannot be registered for, and
     a finished batch has nothing left to attend.
     🚩 ONLY COURSES THAT PLACE THIS EVENT, and none means no assignment at all
     — an ILT is reached through a course, so the refusal says what to do. */
  function dayLabel(iso) {
    if (!iso) { return ''; }
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  /* `sessionId` (2026-11-25): opened from ONE session's icon, so the panel is
     handed that session alone and locked to it — step 2 asks only for the
     course. Without it (no caller since the header button left) the panel
     offers every open session, as before. */
  function openAssign(anchor, sessionId) {
    if (!window.LMSAssignUsers || !record) { return; }
    const courses = placingCourses().map(cid => ({ id: cid, title: courseTitle(cid) }));
    if (!courses.length) {
      LMSToast.error('This event is not on any course yet. Add it to a course to assign learners.');
      return;
    }
    const state = s => (LMSIltBuilder.sessionState ? LMSIltBuilder.sessionState(s) : 'scheduled');
    const open = sessions()
      .filter(s => s.published && !s.cancelled && state(s) !== 'completed' && state(s) !== 'draft')
      .filter(s => !sessionId || s.id === sessionId)
      .slice().sort(byDate);
    if (!open.length) {
      LMSToast.error('No session on this event can take learners — every one is a draft, cancelled or finished.');
      return;
    }
    /* The session, other than `target`, holding a seat this person can be
       MOVED off: live, or cancelled (that panel exists to move people off,
       2026-12-03). A finished session is history and is never released. */
    const liveSeatOf = (id, target) => allSessions().find(s => s.id !== target && s.published
      && state(s) !== 'completed' && state(s) !== 'draft'
      && registeredOn(s).some(r => r.employeeId === id)) || null;
    /* ANY other session holding them, finished included — enough to know they
       reached this event through a course already. */
    const anySeatOf = (id, target) => allSessions().find(s => s.id !== target && s.published
      && registeredOn(s).some(r => r.employeeId === id)) || null;
    LMSAssignUsers.menu(anchor, {
      courses: [],
      existing: [],
      /* *From existing sessions* (owner call 2026-11-27) — the third route
         lists this event's OTHER sessions with who is registered on each,
         instead of courses; the people picked there go on to the employee list
         as a course roster used to. The session being assigned to is left
         out: importing its own people into it is a no-op. */
      /* 🚩 CANCELLED SESSIONS TOO, WITH A STATUS COLUMN (owner call
         2026-12-08: *"here it should also show up the cancelled sessions, add
         a status column here"*). A cancelled session keeps its registered and
         waitlisted people (2026-12-08 revert), so it is read like any other:
         the count is its registered people. `status` is `ILT-02`'s own
         session badge. */
      pickFrom: {
        items: allSessions()
          .filter(s => s.id !== sessionId)
          .slice().sort(byDate)
          .map(s => {
            const st = state(s);
            const meta = (LMSIltBuilder.SESSION_STATE_META || {})[st] || { label: st, tone: 'neutral' };
            /* EVERYONE ON THE SESSION, each with their registration status
               (owner call 2026-12-08: *"only registered users are shown by
               default but user can open the filter and select other statuses
               also like closed, waitlisted"*) — `DOM-159`'s three lists, read
               the way its segments read them: released and rejected are
               Closed. The
               COUNT stays the registered one (the column says *Registered*). */
            const all = LMSIltRoster.people(s);
            const regOf = p => (p.regState === 'registered' ? 'registered'
              : p.regState === 'waitlisted' ? 'waitlisted'
                : (p.regState === 'released' || p.regState === 'rejected') ? 'closed' : null);
            /* A cancelled session keeps its lists again (2026-12-08 revert),
               so its count is its registered people, like any session. */
            const count = registeredOn(s).length;
            return {
              id: s.id,
              title: `${s.name || s.no}${firstStart(s) ? ` · ${dayLabel(firstStart(s))}` : ''}`,
              status: { label: meta.label, tone: meta.tone },
              cancelled: !!s.cancelled,
              count,
              people: all.filter(p => regOf(p)).map(r => ({ employeeId: r.employeeId, name: r.name,
                                                            department: r.department, reg: regOf(r) })),
            };
          }),
      },
      ilt: {
        eventName: record.name,
        sessions: open.map(s => ({
          id: s.id,
          label: `${s.name || s.no}${firstStart(s) ? ` · ${dayLabel(firstStart(s))}` : ''}`,
          taken: registeredOn(s).length,
          capacity: s.capacity,
        })),
        courses,
        sessionId: sessionId || undefined,
        lockSession: !!sessionId,
        /* MOVERS (owner call 2026-12-03 — see `iltMovers` in `DOM-151`): the
           live session, other than the target, a person already holds a seat
           on — the same set `openAssign` offers (published, not cancelled,
           not draft, not completed), because a finished batch is history and
           a move off it means nothing. And the placing courses they are on,
           which is `scope.memberOf`. */
        /* Needs a fixed target — with no `sessionId` (no caller since the
           header button left) the panel's own session pick decides, so no
           movers are claimed. */
        seatedElsewhere: id => {
          if (!sessionId) { return null; }
          const hit = anySeatOf(id, sessionId);
          return hit ? hit.id : null;
        },
        seatedHere: id => !!sessionId
          && registeredOn(batchById(sessionId) || {}).some(r => r.employeeId === id),
        movesFrom: id => {
          if (!sessionId) { return null; }
          const hit = liveSeatOf(id, sessionId);
          return hit ? hit.id : null;
        },
        courseOf: id => scope.memberOf(id),
      },
      onAssign: (rows, ids, ctx) => {
        const sess = batchById(ctx.sessionId);
        /* 🚩 A MOVE, NOT A SECOND SEAT (2026-12-03). Movers are released from
           the session they held (a closed *Moved* row there, `DOM-162`'s
           rule) and keep their course; only the rest are enrolled on the
           course picked in step 2. */
        const moving = new Set(ctx.moving || []);
        /* Only people not yet on this event are enrolled on the picked course. */
        const onEvent = new Set(ctx.onEvent || ctx.moving || []);
        const fresh = rows.filter(r => !onEvent.has(r.employeeId));
        const enrolled = ctx.courseId && fresh.length ? addToRoster(ctx.courseId, fresh) : 0;
        poolCache = null;
        const bySrc = {};
        moving.forEach(id => {
          const from = liveSeatOf(id, ctx.sessionId);
          if (from) { (bySrc[from.id] = bySrc[from.id] || []).push(id); }
        });
        Object.keys(bySrc).forEach(from => LMSIltRoster.release(from, bySrc[from], (sess && sess.name) || 'another session'));
        const res = LMSIltRoster.register(ctx.sessionId, rows.map(r => r.employeeId));
        renderBody();
        const n = res.added.length;
        const parts = [`${n} employee${n === 1 ? '' : 's'} registered for “${(sess && sess.name) || 'the session'}”`];
        if (moving.size) { parts.push(`${moving.size} moved from another session`); }
        if (enrolled) { parts.push(`${enrolled} newly enrolled on ${courseTitle(ctx.courseId)}`); }
        if (res.skipped.length) { parts.push(`${res.skipped.length} already held a seat`); }
        return `${parts.join(' · ')}.`;
      },
    });
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('[data-ilm-act="assign"]');
    if (btn) { openAssign(btn); }
    /* A SESSION'S OWN ICON (card or table row, 2026-11-25). */
    const one = e.target.closest && e.target.closest('[data-ilt-assign]');
    if (one && !one.disabled) { openAssign(one, one.getAttribute('data-ilt-assign')); }
  });

  $('ilmBody').addEventListener('click', e => {
    /* The batch list's view controls — the builder's hook names, so the
       shared markup needs nothing of its own. */
    const act = e.target.closest && e.target.closest('[data-iev-act]');
    if (act) {
      const k = act.dataset.ievAct;
      const id = act.dataset.ievId;
      if (k === 'view-cards' || k === 'view-table') { setView(k === 'view-table' ? 'table' : 'cards'); return; }
      if (k === 'filter-open') { fltPanel.open(); return; }
      if (k === 'filters-clear') { filters = LMSIltBuilder.emptySessFilters(); query = ''; renderBody(); return; }
      if (k === 'find-clear') {
        query = ''; renderBody();
        const box = document.getElementById('ievSessFind');
        if (box) { box.focus({ preventScroll: true }); }
        return;
      }
      if (k === 'row-expand') {
        if (tableClosed[id]) { delete tableClosed[id]; } else { tableClosed[id] = true; }
        renderBody(); return;
      }
      if (k === 'rows-expand-all') {
        const exp = LMSIltBuilder.filterSessions(allSessions(), filters, query, taken).filter(x => (x.slots || []).length);
        const allOpen = exp.every(x => !tableClosed[x.id]);
        exp.forEach(x => { if (allOpen) { tableClosed[x.id] = true; } else { delete tableClosed[x.id]; } });
        renderBody(); return;
      }
    }
    const cap = e.target.closest && e.target.closest('[data-ilt-capacity]');
    if (cap) { LMSIltRoster.openRegistrations(cap.getAttribute('data-ilt-capacity')); return; }
    const att = e.target.closest && e.target.closest('[data-ilt-attend]');
    if (att) { LMSIltRoster.openAttendance(att.getAttribute('data-ilt-attend')); return; }
    /* `DOM-164` · a slot's Attendance QR (2026-11-27). */
    const qr = e.target.closest && e.target.closest('[data-ilt-qr]');
    if (qr) { LMSIltRoster.openQr(qr.getAttribute('data-ilt-qr')); return; }
  });

  /* The session search (both views since 2026-12-03): repaint, then put the
     caret back in the field the repaint replaced. */
  $('ilmBody').addEventListener('input', e => {
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-iev-find')) { return; }
    query = e.target.value;
    const pos = e.target.selectionStart;
    renderBody();
    const box = document.getElementById('ievSessFind');
    if (box) {
      box.focus({ preventScroll: true });
      try { box.setSelectionRange(pos, pos); } catch (err) { /* type=search */ }
    }
  });

  /* ---- Boot ---------------------------------------------------------------- */

  if (!record) {
    LMSToast.error(`No event “${eventId}”.`);
  }
  document.title = `${(record && record.name) || 'Event'} — ILT-03`;
  renderNav();
  renderBody();
})();
