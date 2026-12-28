/* =============================================================================
   `DOM-159` · MANAGE REGISTRATIONS  +  `DOM-160` · MARK ATTENDANCE
   -----------------------------------------------------------------------------
   `window.LMSIltRoster` — who holds a seat on an ILT batch, and who turned up to
   one of its time slots. Two panels and the people model behind them.

   🚩 EXTRACTED FROM `course-management.js` ON 2026-11-11, THE DAY AFTER IT WAS
   WRITTEN, and the trigger is the rule rather than a tidy-up: `ILT-03` is the
   second host, and copying six hundred lines into it would have forked a
   component the project's own rules say must never be forked. The panels are
   identical on both surfaces because they answer the same two questions; what
   differs is only WHO IS IN THE POOL, which is now an injected function.

   A host supplies four things and draws none of the panels:

     LMSIltRoster.init({
       pool:      () => [ …roster rows… ],   // who may hold a seat here
       batchById: id => session | null,      // a B6 session, by its id
       slotById:  id => { slot, sess, event } | null,
       onChange:  () => repaint(),           // the host's own surface
     });

   and then binds `DOM-145`'s two admin-mode hooks to `openRegistrations(id)` and
   `openAttendance(id)`. Everything else — the store, the three segments, the
   bulk strips, the mark menu, the panels' own markup — belongs here.

   🚩 THE PANELS BUILD THEIR OWN DOM. They used to be two `<aside>` blocks in
   `course-management.html`; a second host would have been a second copy of that
   markup, which is the same fork one file further out. `init()` appends them to
   `<body>` once, with their own backdrop, so a host carries one `<script>` tag
   and nothing else.

   🚩 THE `crm-` CLASS PREFIX IS HISTORICAL AND IS KEPT ON PURPOSE. The rules in
   `lms-preview.css` are `.crm-reg__*` / `.crm-att__*` because this started life
   on `CRS-10`; renaming twenty selectors across a 17,000-line stylesheet is
   exactly the churn §16 warns about, and the names are already unique to these
   two panels. The REGISTRY entry names the components (`DOM-159`, `DOM-160`),
   which is what the handover reads.

   WHAT IS STILL STOOD IN FOR — §12.244, unchanged by the lift. There is no
   registrant list in this preview's data: `_ilt.seed.js` carries COUNTS only,
   `_roster.seed.js` carries a session NAME string and no session id. So the
   people are real (they come from the host's pool), the seeded count is
   honoured as far as the pool allows, the request queue is DERIVED from a hash
   of the session id so it is the same on every reload, and only an admin's
   DECISIONS are persisted. `pool` is the one seam to repoint when the real
   registration record exists.
   ============================================================================= */
window.LMSIltRoster = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const $ = id => document.getElementById(id);

  /* The host's seams. `init()` fills them; nothing here reads a page.
     🚩 `scope` IS OPTIONAL AND ITS ABSENCE IS THE FEATURE (owner call
     2026-11-11: *"one ILT can be part of multiple courses so there will be a
     quick filter in this panel to select courses to filter employees. When
     managing from inside a course, this will be not be there since it is being
     managed from inside the course"*). `CRS-10` passes none — its register is
     already one course's, so a course filter there would be a control with one
     option that can only ever narrow a list to itself. `ILT-03` passes one,
     because at event level the register spans every course that places the
     event and *which cohort is this person here for* is a real question.
     Shape: `{ label, options() -> [[value, label], …], memberOf(employeeId) ->
     [values] }`. */
  let host = {
    pool: () => [],
    batchById: () => null,
    slotById: () => null,
    onChange: () => {},
    scope: null,
    /* `shared(sess)` → `{ courses: [title, …], href }` or null (2026-11-27) —
       a host managing the event from INSIDE one course says which courses
       share it and where the event's own page is. `ILT-03` passes none: it
       is that page. */
    shared: null,
  };
  /* The session whose panel is open — the pool and the course scope can both
     depend on it (`CRS-10` holds several events, each placed by different
     courses; 2026-11-26). Set on open and on every panel paint. */
  let scopeSess = null;
  const pool = () => host.pool(scopeSess) || [];
  /* 🚩 THE SCOPE CAN BE PER SESSION (owner call 2026-11-26: *"it says used in
     2 courses here but the seat management does not have a course filter in it
     with only this course selected. I want it to work this way: an ILT is being
     used in multiple courses but being managed inside the course"*). A host
     may pass `scope.forSession(sess)` → `{ label, options, memberOf, initial }`
     or null; `initial()` is the pill's preselection on open. A plain scope
     object (ILT-03) still works as before. */
  function activeScope() {
    const sc = host.scope;
    if (!sc) { return null; }
    return typeof sc.forSession === 'function' ? sc.forSession(scopeSess) : sc;
  }
  /* 🚩 A SCOPE CAN BE APPLIED WITHOUT BEING SHOWN (owner call 2026-11-27:
     *"remove this filter from the panel when managing inside the course, by
     default we only show the people in this course"*). `locked: true` keeps
     the narrowing — the list, the segment badges and select-all are this
     course's people — and drops the controls that would undo it: no Course
     pill, no Course column, and a narrowed empty state that blames neither.
     The SEAT COUNT in the subtitle stays the session's, unnarrowed: capacity
     is shared, and the shared-ILT banner says so. */
  function shownScope() {
    const sc = activeScope();
    return sc && !sc.locked ? sc : null;
  }
  const batchById = id => host.batchById(id);
  const slotById = id => host.slotById(id);
  const onChange = () => host.onChange();

  const ILT_KEY = 'lms.ilt.roster.v1';

  function iltDelta() {
    try {
      const d = JSON.parse(localStorage.getItem(ILT_KEY) || '{}') || {};
      /* `offer` (2026-11-26): `{ sessionId: { employeeId: offeredAtISO } }` —
         a seat offered to someone on the waitlist and not yet confirmed. */
      /* `why` (2026-11-26): `{ sessionId: { employeeId: { state, reason, at } } }`
         — the reason typed when a request is declined or a person removed. */
      /* `by` (2026-11-27): `{ sessionId: { employeeId: adminName } }` — who
         registered a person here, written whenever an admin seats someone
         (`stampBy`). See `assignedByOf` for rows written before it. */
      /* `attBy` (2026-11-27): `{ slotId: { employeeId: adminName | 'self' } }`
         — who put each attendance mark there. See `markedByOf`. */
      /* `regAt` (2026-12-03): `{ sessionId: { employeeId: registeredAtISO } }`
         — when a person was seated here, written with `by` (`stampBy`). See
         `registeredAtOf` for rows written before it. */
      /* `fin` (2026-12-10): `{ sessionId: { at, by } }` — a session whose
         attendance an admin finalised by hand (see `finalisedInfo`).
         `attWhy` (2026-12-10): `{ slotId: { employeeId: { from, to, reason, at, by } } }`
         — the last change made to a mark after finalising (`openAttUpdate`). */
      /* `att` starts from the seed's demo marks (`LMS_ILT_ATT_SEED`); a slot
         saved here replaces its seed entry whole. */
      return { reg: d.reg || {}, att: Object.assign({}, window.LMS_ILT_ATT_SEED || {}, d.att || {}), offer: d.offer || {}, why: d.why || {}, by: d.by || {},
               attBy: d.attBy || {}, regAt: d.regAt || {}, fin: d.fin || {}, attWhy: d.attWhy || {} };
    } catch (e) { return { reg: {}, att: Object.assign({}, window.LMS_ILT_ATT_SEED || {}), offer: {}, why: {}, by: {}, attBy: {}, regAt: {}, fin: {}, attWhy: {} }; }
  }
  /* Who marked attendance (2026-11-27) — the admin at the keyboard on a mark,
     dropped when the mark is cleared. */
  function stampMarkedBy(d, slotId, ids, marked) {
    d.attBy = d.attBy || {};
    d.attBy[slotId] = Object.assign({}, d.attBy[slotId]);
    const me = (window.LMS_ME && window.LMS_ME.name) || 'An admin';
    (ids || []).forEach(id => { if (marked) { d.attBy[slotId][id] = me; } else { delete d.attBy[slotId][id]; } });
  }
  /* WHO MARKED IT, for the Status cell's info icon (owner call 2026-11-27:
     *"on present and absent have a info icon to show tooltip to say marked by
     a person or employee"*). A recorded marker wins; a mark made before this
     was recorded is read as the admin's (`LMS_ME` — it was made in these
     panels) EXCEPT on a QR session, where a stable third of them read as the
     employee's own check-in so both sources can be shown. `'self'` = the
     employee. */
  function markedByOf(slotId, employeeId, sess) {
    const rec = (iltDelta().attBy[slotId] || {})[employeeId];
    if (rec) { return rec; }
    if (sess && sess.qrAttendance && hashOf(`${slotId}:${employeeId}`) % 3 === 0) { return 'self'; }
    return (window.LMS_ME && window.LMS_ME.name) || 'An admin';
  }
  /* The admin who just seated these people — `LMS_ME`. */
  function stampBy(d, sessionId, ids) {
    if (!sessionId) { return; }
    /* …and WHEN (2026-12-03, for *Registered on*) — stamped before the
       admin check, because the date is true whoever pressed the button. */
    const now = new Date().toISOString();
    d.regAt = d.regAt || {};
    d.regAt[sessionId] = Object.assign({}, d.regAt[sessionId]);
    (ids || []).forEach(id => { d.regAt[sessionId][id] = now; });
    const me = (window.LMS_ME && window.LMS_ME.name) || null;
    if (!me) { return; }
    d.by = d.by || {};
    d.by[sessionId] = Object.assign({}, d.by[sessionId]);
    (ids || []).forEach(id => { d.by[sessionId][id] = me; });
  }
  function iltWrite(d) {
    try { localStorage.setItem(ILT_KEY, JSON.stringify(d)); } catch (e) { /* private mode */ }
  }

  /* A small stable integer from a string — the same trick `GLB-39` uses to pick
     a space's tile colour, and for the same reason: a derived demo value has to
     be the SAME derived value next time. */
  function hashOf(str) {
    let h = 0;
    String(str || '').split('').forEach(c => { h = ((h << 5) - h + c.charCodeAt(0)) | 0; });
    return Math.abs(h);
  }
  /* Two to four people waiting, never more than the course has left to offer. */
  const pendingSeed = (sessionId, spare) => Math.min(spare, 2 + (hashOf(sessionId) % 3));

  /**
   * Who is on this session, and in what state. `requested` · `registered` ·
   * `rejected`, in roster order so the two panels and the roster tab list the
   * same people in the same sequence.
   */
  /* 🚩 A CANCELLED SESSION KEEPS ITS LISTS (owner call 2026-12-08: *"revert
     back the recent change where we moved all the registered/waitlisted users
     to closed state when a session is cancelled"*). Its registered and
     waitlisted people stay where they were, and the panel's 2026-12-03 rules
     for a cancelled session apply: they are moved or removed from there. */
  function iltPeople(sess) {
    /* 🚩 THE POOL IS THE HOST'S, which is the whole reason this lifted.
       `CRS-10` hands over the people enrolled on ONE COURSE; `ILT-03` hands
       over everyone who could be on the EVENT, across every course that places
       it. Same panels, same arithmetic, two different denominators — and the
       difference is a seam rather than a branch, so neither host can drift. */
    const pool = host.pool(sess) || [];
    const saved = iltDelta().reg[sess.id] || {};
    /* 🚩 THE SEEDED `registered` CANNOT ALWAYS BE HONOURED, and pretending
       otherwise is what produced a session reading *9 / 20* with nobody waiting.
       `_ilt.seed.js` says 20 people hold seats on `ilts_001`; `_roster.seed.js`
       puts NINE learners on the course that holds it. The event is in the
       library and is shared across courses, so its count is not this course's to
       reproduce — and this panel can only name people who are enrolled here.
       So the count is what the preview can actually SHOW, and three seats are
       always left unfilled so the queue the owner asked for has somebody in it.
       The number on the card is `registeredOn().length` either way, so the card
       and the panel agree whatever the arithmetic. */
    const QUEUE_ROOM = 3;
    const seatsSeeded = Math.min(sess.registered || 0, Math.max(0, pool.length - QUEUE_ROOM));
    const queue = pendingSeed(sess.id, Math.max(0, pool.length - seatsSeeded));
    /* 🚩 WAITLISTED IS NOT A FOURTH INVENTION — it is B6.3's `fullBehaviour`
       read as a state (owner call 2026-11-11, asking for the three tabs).
       A seat request on a batch that still has room is a REQUEST the admin
       approves; the same request on a FULL batch whose behaviour is `waitlist`
       is a queue position, and the difference is not cosmetic: a waitlisted
       person is promoted when a seat frees, where a requested person is
       approved into one that exists. The session's own setting decides which,
       so the two cannot both be true at once and no record has to carry a flag.
       🚩 A full batch set to `approval` keeps *requested* — that is precisely
       the behaviour where the admin may seat somebody OVER capacity, and
       calling them waitlisted would describe a queue the session does not
       operate. */
    /* 🚩 A QUEUE EXISTS ONLY ON A FULL SESSION THAT RUNS ONE (owner call
       2026-11-24, on *"what is the difference between waitlisted and
       requested"*). The seed used to put people in *Requested* on any session,
       full or not — but nothing in the spec makes registering for an open seat
       need approval, so that queue was invented. Now: full + `waitlist` →
       waitlisted, full + `approval` → requested, anything else → no queue.
       🚩 `approval` RETIRED 2026-12-03 — see `QUEUE_STATE`: full + `waitlist`
       is the only queue now. */
    const full = !!sess.capacity && seatsSeeded >= sess.capacity;
    const queueState = full ? QUEUE_STATE[sess.fullBehaviour] || null : null;
    /* 🚩 A NAMED ROSTER WINS OVER THE DERIVED SPLIT (2026-11-26, owner call:
       *"seed some good data in this course's ILT events so that i can show all
       the scenarios of approve to exceed, waitlist, offering seat,
       overcapacity banners in this one course itself"*). The derived split
       puts the SAME first people on every batch; a named one gives each batch
       its own, so moves, queues and over-capacity all read true. Pool members
       the roster does not name are not on the session. */
    /* SEEDED CLOSED ROWS (owner call 2026-12-08: *"seed closed data to the
       ILTs in branch operations space so that i can see some data there
       always to verify"*). `roster.closed: [{ id, from, reason, moved }]`
       puts a person in Closed — `released` from the seat list, `rejected`
       from the waitlist — with the reason (and destination) `seedWhyOf`
       hands the row. A seeded closed state outranks the seeded split; an
       admin's own write still outranks both. A roster that carries ONLY
       `closed` leaves the derived split alone for everyone else. */
    const closedSeed = {};
    ((sess.roster && sess.roster.closed) || []).forEach(c => {
      closedSeed[c.id] = c.from === 'waitlisted' ? 'rejected' : 'released';
    });
    const R0 = sess.roster || {};
    if (R0.registered || R0.waitlisted || R0.requested) {
      const R = sess.roster;
      const named = {};
      (R.registered || []).forEach(id => { named[id] = 'registered'; });
      (R.waitlisted || []).forEach(id => { named[id] = 'waitlisted'; });
      /* A seeded `requested` list reads as the waitlist (2026-12-03). */
      (R.requested || []).forEach(id => { named[id] = 'waitlisted'; });
      return pool.map(r => {
        const state = noRequest(saved[r.employeeId] || closedSeed[r.employeeId] || named[r.employeeId] || null);
        return state ? Object.assign({}, r, { regState: state }) : null;
      }).filter(Boolean);
    }
    return pool.map((r, i) => {
      const base = i < seatsSeeded ? 'registered'
                 : (queueState && i < seatsSeeded + queue) ? queueState
                 : null;
      /* An admin's decision outranks the seeded split; a person the admin has
         not touched keeps it. */
      const state = noRequest(saved[r.employeeId] || closedSeed[r.employeeId] || base);
      return state ? Object.assign({}, r, { regState: state }) : null;
    }).filter(Boolean);
  }

  /* The *When full* behaviours that run a queue, and the state each writes. */
  /* 🚩 ONE QUEUE (owner call 2026-12-03: *"we are removing the approve to
     overcapacity option from the ILT from both builder and management so
     only waitlist will be there everywhere"*). `approval → requested` is
     gone; a `requested` state written before today (this browser's saved
     decisions) reads as `waitlisted`, so nobody falls out of the queue. */
  const QUEUE_STATE = { waitlist: 'waitlisted' };
  const noRequest = st => (st === 'requested' ? 'waitlisted' : st);

  const registeredOn = sess => iltPeople(sess).filter(p => p.regState === 'registered');
  const waitlistedOn = sess => iltPeople(sess).filter(p => p.regState === 'waitlisted');
  /* 🚩 *Pending* IS BOTH QUEUES, because the capacity chip and the accordion's
     head are answering *is anyone waiting on you* — and a waitlist is people
     waiting whatever the mechanism. The PANEL separates them, because that is
     where the mechanism decides what the button does. */
  const pendingOn = sess => iltPeople(sess)
    .filter(p => p.regState === 'waitlisted');

  /* How far a slot's register has got. `total` is the seat-holders at the
     moment of asking, so approving somebody mid-way reopens the slot's count
     rather than leaving it reading "complete" with a new name unmarked. */
  function attendanceOf(slotId, sess) {
    const marks = iltDelta().att[slotId] || {};
    const holders = registeredOn(sess);
    return {
      total: holders.length,
      marked: holders.filter(p => marks[p.employeeId]).length,
      marks,
    };
  }

  /* ONE LEARNER ACROSS EVERY SLOT of a session — the Registered segment's
     *Attendance* column. 🚩 ATTENDED = PRESENT OR PARTIAL: a partial is a
     sitting they were at, for part of it, and the tooltip separates the two.
     The denominator is every slot of the session, marked or not, so a slot
     still to run reads as not attended yet. Marks come from `DOM-160`'s
     register only — the seed's per-session totals name no people. */
  function learnerAttendance(sess, employeeId) {
    const slots = (sess && sess.slots) || [];
    const d = iltDelta().att;
    const n = { present: 0, partial: 0, absent: 0, none: 0 };
    slots.forEach(sl => { const m = (d[sl.id] || {})[employeeId]; n[m && n[m] != null ? m : 'none'] += 1; });
    /* MET / NOT MET (owner call 2026-11-27: *"for a completed session,
       here there should be a tag of attendance met / not met based on the
       attendance marked"*). The session's own rule decides the bar — *All
       slots* is every sitting, *Custom* is `attendanceSlots` of them — and the
       count it is measured against is the same `attended` the column prints
       (Present or Partial), so the tag can never disagree with the number
       beside it. */
    const need = sess && sess.attendanceRule === 'custom' && Number(sess.attendanceSlots) > 0
      ? Math.min(Number(sess.attendanceSlots), slots.length) : slots.length;
    /* PER SLOT, in date order (2026-12-03, for the tooltip): the slot's name
       and this learner's mark on it. A legacy *partial* reads as Present — it
       counts as attended and the concept is gone (§12.249); a slot the seed
       holds back reads *Not started yet* rather than *Not marked*. */
    const LBL = { present: 'Present', partial: 'Present', absent: 'Absent' };
    const bySlot = slots.slice()
      .sort((a, b) => String(a.start || '￿').localeCompare(String(b.start || '￿')))
      .map(sl => {
        const m = (d[sl.id] || {})[employeeId];
        return { name: sl.name || 'Untitled time slot',
                 status: LBL[m] || (sl.notStarted ? 'Not started yet' : 'Not marked') };
      });
    return { attended: n.present + n.partial, total: slots.length, n, need, bySlot,
             met: slots.length > 0 && n.present + n.partial >= need };
  }
  /* Is the session over? `DOM-145`'s own state, so the tag appears exactly
     when the session's badge reads *Completed*. */
  const sessionDone = sess => !!(sess && window.LMSIltBuilder && LMSIltBuilder.sessionState
    && LMSIltBuilder.sessionState(sess) === 'completed');

  /* ---- Attendance finalised (owner call 2026-12-10) -------------------------
     *"once the last slot of the session is completed, there will be a setting
     to mark session as completed after 3 days of session completion
     automaticaly or a manual option in this menu to mark as completed before
     that window as well. Once marked as complete the attendance marking should
     be disabled"*. The badge stays *Completed* (owner: *"No need of a separate
     status for this state"*); finalising is a flag beside it.
     🚩 THE WINDOW IS A GLOBAL SETTING THIS MODULE DOES NOT OWN (owner: *"we
     dont need to build this"*). The preview reads it as the owner's 3 days,
     against the ILT clock (`LMS_ILT_NOW`), so a session that ended more than 3
     days ago is finalised without anyone pressing anything. Inside the window,
     the session ⋮ offers *Finalise attendance* (`confirmFinalise`). */
  const FINALISE_AFTER_DAYS = 3;
  const iltNow = () => new Date(window.LMS_ILT_NOW || Date.now());
  function lastSlotEnd(sess) {
    const ends = ((sess && sess.slots) || []).map(sl => sl.end).filter(Boolean).sort();
    return ends.length ? new Date(ends[ends.length - 1]) : null;
  }
  /* `{ at, by }` for a hand-finalised session, `{ at, auto: true }` for one the
     window closed, `null` while attendance is still open. */
  function finalisedInfo(sess) {
    if (!sess || !sessionDone(sess)) { return null; }
    const rec = iltDelta().fin[sess.id];
    if (rec) { return rec; }
    const end = lastSlotEnd(sess);
    if (!end) { return null; }
    const at = new Date(end.getTime() + FINALISE_AFTER_DAYS * 864e5);
    return iltNow() >= at ? { at: at.toISOString(), auto: true } : null;
  }
  const isFinalised = sess => !!finalisedInfo(sess);
  function finDateLabel(iso) {
    const d = new Date(iso);
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
  }
  /* The one line the card's check mark and the register's alert both say. */
  function finalisedNote(sess) {
    const f = finalisedInfo(sess);
    if (!f) { return ''; }
    return f.auto
      ? `Attendance finalised automatically on ${finDateLabel(f.at)}, ${FINALISE_AFTER_DAYS} days after the last slot`
      : `Attendance finalised by ${f.by || 'an admin'} on ${finDateLabel(f.at)}`;
  }
  /* The session ⋮'s *Finalise attendance* — `GLB-11`, then one write. */
  function confirmFinalise(sessionId) {
    const sess = batchById(sessionId);
    if (!sess || !sessionDone(sess) || isFinalised(sess) || !window.LMSConfirm) { return; }
    LMSConfirm.open({
      title: 'Finalise Attendance?',
      body: `Attendance for “${sess.name || 'this session'}” locks on every slot. After this, a mark changes only through Update attendance, with a reason. Anyone not marked stays not marked. This cannot be undone.`,
      confirmLabel: 'Finalise attendance',
      onConfirm: () => {
        const d = iltDelta();
        d.fin = Object.assign({}, d.fin);
        d.fin[sessionId] = { at: iltNow().toISOString(), by: (window.LMS_ME && window.LMS_ME.name) || 'An admin' };
        iltWrite(d);
        onChange();
        LMSToast.success('Attendance finalised');
      },
    });
  }

  /* ---- `DOM-159` · Manage registrations -----------------------------------
     Owner call 2026-11-11: *"opens a panel with table of employees who
     requested to register and admin can approve directly."*

     THE PANEL SHOWS BOTH SIDES OF THE SEAT, requests first. The owner named the
     requests and they lead because they are the only rows with work in them —
     but a panel that showed ONLY requests would be an approval queue with no
     denominator: *approve directly* is a decision about capacity, and an admin
     seating the fourth of four requests on a batch with one seat left has to be
     able to see that. So the people already holding seats are listed under
     them, and the head states the count against the cap.

     🚩 APPROVE WRITES AND THE CARD MOVES. The count on the capacity button, the
     event's waiting line and the slot registers all read the same store, so the
     tab is repainted behind the panel rather than left stale until it closes. */
  let regSessionId = null;
  /* Sessions whose over-capacity alert the admin dismissed — for this page
     load (2026-11-26). */
  const overCapDismissed = new Set();
  /* Ticked rows on the registration table. Cleared when the panel opens and
     whenever the SEGMENT changes — a selection made on Requested and carried
     into Registered would be pointing at people who are not on screen, and the
     bar's verbs would be the wrong ones for them. */
  const regSel = new Set();

  function openRegPanel(sessionId) {
    const sess = batchById(sessionId);
    if (!sess) { return; }
    regSessionId = sessionId;
    /* 🚩 ALWAYS REGISTERED (owner call 2026-11-27: *"it should always by
       default land on registered tab"*). It used to land on Requests or
       Waitlisted whenever anyone was queued, on the reading that the waiting
       chip was why the panel was opened; the seat list is the panel's subject,
       and the queue's count is on its tab one click away. */
    regSeg = 'registered';
    regSel.clear();
    regQuery = '';
    scopeSess = sess;
    { const sc = activeScope(); regScope = new Set(sc && sc.initial ? sc.initial() : []); }
    regPage = 1;
    renderRegPanel();
    $('crmRegPanel').classList.add('is-open');
    $('crmRegPanel').setAttribute('aria-hidden', 'false');
    $('crmBackdrop').classList.add('is-open');
  }

  function closeRegPanel() {
    regSessionId = null;
    $('crmRegPanel').classList.remove('is-open');
    $('crmRegPanel').setAttribute('aria-hidden', 'true');
    $('crmBackdrop').classList.remove('is-open');
  }

  /* One person, as a row in either panel. `GLB-34`'s cell for the name and
     department, which is what the roster table two tabs away prints — the same
     employee has to look like the same employee. */
  function personCellHtml(p, label) {
    return window.LMSPeople
      ? LMSPeople.cell([{ name: p.name, title: p.department }],
          { label: label || 'Employee', lead: true, sub: LMSPeople.code(p.employeeId) })
      : `<span>${esc(p.name)}</span>`;
  }

  /* THE THREE STATES AS SEGMENTS (owner call 2026-11-11: *"use medium size
     panel and sds table for this list with segmented tabs for different states
     like, registered, waitlisted, requested"*).
     ---------------------------------------------------------------------------
     🚩 SECTIONS BECAME SEGMENTS, and the reason is the third state rather than
     the two that were already there. Requested-over-Registered worked as
     stacked sections while there were two of them and one was short; a WAITLIST
     is as long as the queue is, so three stacked sections put the thing you came
     for an unpredictable scroll away from the thing above it. A segment is a
     fixed address.
     🚩 AND THE SEGMENT ROW IS WHERE THE COUNTS LIVE NOW. Hidden behind a tab,
     a count has to be on the tab or it cannot be read at all — which is the same
     rule the accordion's head just had to learn one surface over.
     🚩 `.sds-segmented` IS NOT A NEW CONTROL. It is `OBJ-01`'s merged-content
     kind filter, which §12.245 left dormant when the merge was withdrawn this
     morning. Reused rather than re-derived, and it is now the live consumer
     that keeps those rules honest. */
  /* ---- NARROWING: a search and an optional course filter --------------------
     Owner call 2026-11-11: *"add a search below the segmented tabs in these
     registration and attendance management panels."*

     🚩 BOTH PANELS, ONE IMPLEMENTATION, TWO STATES. The register and the
     registration list are the same people answering two questions, and they
     already draw one table; a search written twice is two places for *does this
     match a department as well as a name* to be answered differently. The
     STATE is per panel, because a name typed while approving requests has
     nothing to do with a register you open twenty minutes later.

     🚩 THE COURSE FILTER IS `DOM-158`, NOT A SECOND DROPDOWN. The owner's word
     was *quick filter*, which is that component by name — a pill that states
     its own value on the toolbar, where a funnel would hide a single cut behind
     a badge that says how many filters are on without saying which.

     🚩 IT IS ALSO WHY THE SEGMENT BADGES NARROW. A count that ignored the
     controls above it would be answering a question nobody is asking any more:
     with *Priya* typed, *Registered 21* is a fact about the session and a lie
     about the list. Narrowed, the badges become the useful signal instead —
     type a name and the segment holding that person is the one that lights up,
     which is the fastest answer to *what state is this person in* the panel can
     give. */
  const narrowOf = (people, q, scopeSel) => {
    const needle = String(q || '').trim().toLowerCase();
    const sc = activeScope();
    return people.filter(p => {
      if (sc && scopeSel && scopeSel.size) {
        const mine = sc.memberOf(p.employeeId) || [];
        if (!mine.some(v => scopeSel.has(v))) { return false; }
      }
      if (!needle) { return true; }
      /* NAME, CODE AND DEPARTMENT — the three things printed on the row. A
         search that matched a field the admin cannot see would return rows
         with no visible reason for being there. */
      return [p.name, p.employeeId, window.LMSPeople ? LMSPeople.code(p.employeeId) : '', p.department]
        .some(v => String(v || '').toLowerCase().includes(needle));
    });
  };

  /* A FILLED triangle, the shape `.ilt-flag` and `GLB-18`'s own notices use —
     a stroked outline at 14px reads as an outline box, not a warning. The mark
     is knocked out in the plate's own white rather than left transparent, so it
     survives the amber fill behind it. */
  const WARN_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.2 22 20.5H2L12 3.2Z" fill="currentColor"/><path d="M12 10v4.5M12 17.2v.4" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>`;

  const SEARCH_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;

  /* The row under the segments: a field, and the pill when the host scopes.
     🚩 `.iltr-search` IS A SEVENTH COPY OF ONE FIELD and it is marked as such
     in §12.142 rather than quietly made. The alternatives were worse: borrowing
     `.au-search` would make both hosts depend on `lms-assign-users.js`, which
     `ILT-03` does not load, and `.cpk__search` belongs to a panel neither host
     opens. A component that owns its own markup has to own the field in it. */
  function toolbarHtml(kind, q, opt) {
    const sc = shownScope();
    return `<div class="iltr-tools">
      <div class="iltr-search">
        ${SEARCH_ICON}
        <input class="iltr-search__input" type="search" data-iltr-find="${esc(kind)}"
               value="${esc(q || '')}" autocomplete="off"
               placeholder="Search by name, code or department"
               aria-label="Search this list">
      </div>
      ${sc || kind === 'att' ? `<div class="iltr-pills" data-iltr-pills="${esc(kind)}"></div>` : ''}
      ${/* *IMPORT ATTENDANCE*, RIGHTMOST (owner call 2026-11-26: *"add a import
           attendance button on the right most which will take user to import
           center, just show a toast saying redirecting to import center"*) —
           on the registrations panel's toolbar, after the Course pill. A stub,
           like the session kebab's row of the same name (§12.277).
           Secondary: the panel's own actions live on the rows. */''}
      ${kind === 'reg' && !(opt && opt.noImport) ? `<button class="cf-btn cf-btn--secondary iltr-import" type="button" data-iltr-import>Import attendance</button>` : ''}
    </div>`;
  }

  /* 🚩 MOUNTED AFTER THE PAINT, NOT RENDERED INTO THE STRING. `DOM-158` owns
     its own markup and portals its popover to `<body>`; the host hands it a
     node and the applied value, and never draws a pill itself. */
  /* `extra` (2026-12-03) — further pills after Course, each
     `{ key, label, options, value, apply }`; the register's *Attendance* is
     the first. A host with no scope still mounts them. */
  function mountPills(kind, sel, apply, extra) {
    const sc = shownScope();
    const more = extra || [];
    if ((!sc && !more.length) || !window.LMSPillFilter) { return; }
    const node = document.querySelector(`[data-iltr-pills="${kind}"]`);
    if (!node) { return; }
    const filters = (sc ? [{
      key: 'course', label: sc.label || 'Course', multi: true,
      options: () => sc.options() || [],
      value: () => new Set(sel),
    }] : []).concat(more.map(f => ({ key: f.key, label: f.label, multi: true,
                                       options: f.options, value: f.value })));
    LMSPillFilter.mount(node, {
      filters,
      onApply: (key, value) => {
        const f = more.find(x => x.key === key);
        (f ? f.apply : apply)(new Set(value || []));
      },
    });
  }

  /* 🚩 FOCUS AND CARET SURVIVE THE REPAINT. Both panels rebuild their whole
     body on every keystroke — they are rendered from a template, not patched —
     so without this the field loses focus on the first character typed and the
     admin types one letter per click. Restored by the field's own hook rather
     than by a saved node, because the node itself is gone by then. */
  function keepFocus(kind, body) {
    const live = document.activeElement;
    const was = live && live.getAttribute && live.getAttribute('data-iltr-find') === kind;
    const at = was ? live.selectionStart : null;
    return () => {
      if (!was) { return; }
      const next = body.querySelector(`[data-iltr-find="${kind}"]`);
      if (!next) { return; }
      next.focus();
      try { next.setSelectionRange(at, at); } catch (e) { /* type=search in some engines */ }
    };
  }

  /* WHAT IS ON SCREEN RIGHT NOW — one function, because *Select all*, the
     header tick and the strip's denominator all have to mean the same set as
     the table, and three copies of `pick(…)` + `narrowOf(…)` is three chances
     for them to stop agreeing. */
  const regVisible = sess => narrowOf(
    (segmentsFor(sess).find(x => x.key === regSeg) || REG_SEGMENTS[0]).pick(sess), regQuery, regScope);
  /* 🚩 CLOSED RECORDS HAVE THEIR OWN SEGMENT (owner call 2026-11-27: *"when
     people are removed or declined, add them to a separate nested tab as
     removed along side registered, waitlisted"*). This SUPERSEDES the
     2026-11-26 call that kept them greyed in place at the foot of the list
     they left. Everyone `rejected` or `released` on this session — removed
     from the seat list or the waitlist, declined from requests, or moved to
     another session — lands under *Removed*, whichever list they came from;
     the row says which (`why[…].from`) and how (*Removed · Declined · Moved*).
     Read-only: no tick-box, no bulk strip, no actions. */
  const closedOn = sess => iltPeople(sess).filter(p => p.regState === 'rejected' || p.regState === 'released');

  /* 🚩 ONLY THE QUEUE THIS SESSION RUNS (owner call 2026-11-24: *"show only
     the tab that session uses"*). Waitlisted and Requested are mutually
     exclusive per session — *When full* picks one — so drawing both left one
     permanently empty and read as two names for one thing. Registered always;
     Waitlisted only under `waitlist`; a session without it shows its seat
     list alone. (Requested, under `approval`, retired 2026-12-03.) */
  const segmentsFor = sess => REG_SEGMENTS.filter(sg =>
    sg.key === 'registered'
    || (sg.key === 'waitlisted' && sess.fullBehaviour === 'waitlist')
    || sg.key === 'removed');
  /* 🚩 ONLY TABS WITH DATA, AND NO TABS FOR ONE (owner call 2026-12-08: *"we
     generally dont show the tabs with no data and no tabs if only one tab has
     data"*). A segment whose list is empty is not drawn — counted before the
     search and filters, so typing never makes a tab vanish — and when one
     segment is left the switch goes too. Nothing in any list leaves
     Registered alone, so the panel still has its empty state. */
  const shownSegs = sess => {
    const withData = segmentsFor(sess).filter(sg => sg.pick(sess).length);
    return withData.length ? withData : [REG_SEGMENTS[0]];
  };

  const REG_SEGMENTS = [
    { key: 'registered', label: 'Registered', pick: registeredOn },
    { key: 'waitlisted', label: 'Waitlisted', pick: waitlistedOn },
    /* *Closed* (owner call 2026-12-03: *"rename unregistered to closed"*; it
       was *Unregistered* from 2026-11-27) — the segment holds the removed, the
       declined and the moved alike; the row's Status says which. The key
       stays `removed`. */
    { key: 'removed',    label: 'Closed', pick: closedOn },
  ];
  let regSeg = 'registered';
  /* Per panel, and cleared on open — see `narrowOf`. */
  let regQuery = '';
  let regScope = new Set();
  /* `DOM-71` pagination (owner call 2026-11-26: *"have table pagination
     here"* / *"table pagination missing"*), both panels. Back to page 1 on
     open, segment, search and filter — a page number means nothing once the
     list under it changes. */
  let regPage = 1, regSize = 10;
  let attPage = 1, attSize = 10;
  const pagerOk = () => !!window.LMSPager;

  /* THE COLUMNS DIFFER BY STATE, which is the argument for the segments and not
     merely a consequence of them: *when did they ask* is the question on a
     queue and noise on a seat list, and *where in the queue* exists only on a
     waitlist. One table with a Status column and a blank cell three rows wide
     would have been the shape this avoids. */
  /* 🚩 WIDTHS, AND THEY ARE LOAD-BEARING (owner call 2026-11-11: *"fix the
     column width"*). `.course-table` is `table-layout: fixed` BY DESIGN and the
     actions rail's own note says so in as many words — *the width that actually
     applies is each page's own `<col>`; this floor keeps the cell from
     collapsing if a page ever forgets one*. These two panels forgot one. With
     no `<colgroup>` the table fell back to auto layout, the sticky rail took
     the `min-width` floor meant for a two-icon kebab, and the slack landed in
     the action column — a lone *Remove* adrift in 200px.
     🚩 THE ACTION COLUMN IS SIZED PER SEGMENT, because its contents differ:
     one button on a seat list, two on either queue, and *Offer seat* is a wider
     word than *Approve*. A single width big enough for the widest pair would
     have left the common case — Registered, the longest list — paying for a
     button it does not draw. `null` on Employee is the remainder, which is
     right: it is the only cell anyone reads in full. */
  const REG_COLUMNS = {
    /* *Attendance* (owner call 2026-11-27: *"add a column to track attendance
       for each employee which is basically 2/3 slots as a number"*). */
    /* *Registered on*, not *Enrolled on* (owner call 2026-12-03) — see
       `registeredAtOf`. */
    registered: [['Employee', null], ['Attendance', 100], ['Assigned by', 150], ['Registered on', 120], ['', 52]],  /* Attendance next to the name (owner call 2026-11-27) */  /* kebab only — the rail's one-button 52 (owner call 2026-11-27; was 128 with Remove beside it) */
    /* *Status* (owner call 2026-11-27) — Waiting, or Seat offered with the
       time left to confirm under it. */
    /* Narrowed 2026-11-27 — with Course shown (`ILT-03`) the five fixed
       columns summed past the panel and Employee collapsed to nothing. */
    waitlisted: [['Employee', null], ['Assigned by', 140], ['Position', 72], ['Status', 140], ['', 220]],  /* Offer seat / Seat offered · Register · kebab (2026-11-27; Remove moved to the kebab) */
    /* No action rail — the segment is read-only. *Removed from* is the list
       they left; *Status* is how, with the reason on hover. (The 2026-12-08
       *Move to another session* on Closed rows, and its bulk move, were
       reverted the same day — owner call.) */
    removed:    [['Employee', null], ['Assigned by', 150], ['Removed from', 120], ['Status', 100]],
  };
  /* 🚩 `PANEL_CHECK_W`, not `CHECK_W` — this file already has one of those and it
     means something else entirely: the ROSTER's *check* columns (`CHECK_KIND`,
     the per-learner assessment and session checks) are 150px wide. A 44px
     tick-box column sharing that name would be two different numbers one word
     apart. */
  const PANEL_CHECK_W = 44;

  /* `DD MMM YYYY`. 🚩 IT IS THE COURSE ENROLMENT DATE AND THE HEADER SAYS SO —
     there is no registration timestamp anywhere in this preview (§12.244), and
     labelling `assignedAt` *Requested on* would be the column inventing a fact.
     *Enrolled on* is true, and it is the next most useful thing: who has been
     on this course longest without a seat. That still holds for the
     REQUESTED queue; the Registered segment reads *Registered on* since
     2026-12-03, from `registeredAtOf`. */
  function dayLabel(iso) {
    if (!iso) { return '—'; }
    const d = new Date(iso);
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
  }

  /* The bulk verbs for a segment. 🚩 THEY ARE THE ROW'S OWN ACTIONS, not a
     reduced set — a bulk bar that can do less than the rows under it teaches the
     admin to stop using it. Offer seat and Remove on a waitlist, Remove on
     the seat list. (Approve and Decline went with the Requested queue,
     2026-12-03.) */
  const REG_BULK = {
    waitlisted: [
      { act: 'reject', label: 'Remove' },
      { act: 'move', label: 'Move to session' },
      { act: 'approve', label: 'Offer seat' },
    ],
    /* Remove is the primary here (owner call 2026-11-26: *"keep remove primary
       and move to session secondary"*) — the strip's last button is its
       primary, so Move comes first. */
    registered: [
      { act: 'move', label: 'Move to session' },
      { act: 'release', label: 'Remove' },
    ],
  };

  /* A finalised session's strip (2026-12-10): the row's one verb, both lists. */
  const REG_BULK_FINALISED = [{ act: 'assign', label: 'Assign to session' }];

  /* ---- Seat offers (owner call 2026-11-26) ----------------------------------
     *"when a seat is offered, change this to seat offered with a kebab menu
     with a revoke seat option. on hovering on seat offered show the time
     remaining for confirmation. its a 24hour window"*.
     🚩 *Offer seat* NO LONGER REGISTERS. It records an OFFER — the person
     stays on the waitlist, holding a time-boxed claim, until they confirm
     (learner side, not built) or the admin revokes it. The window is the
     session's own *Waitlist offer window* (`offerWindowHours`, default 24 —
     the owner's figure), so the two cannot disagree. 🚩 What an expired offer
     does (lapse to the next in queue, B6.3) and whether an open offer holds a
     seat against capacity are not built — §12.278. */
  /* SDS Exclamation-Circle, 24, filled — `GLB-18 --message`'s Warning glyph
     (2026-11-26). The ring is `currentColor` (the variant sets
     `icon-feedback-warning`), the mark is the negative cut-out. */
  const MSG_WARN_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v6.2M12 16.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  /* SDS Info-Circle, 24, filled — `GLB-18 --message`'s Info glyph, the same
     cut as `MSG_WARN_ICON` with the mark turned over. */
  const MSG_INFO_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const TIP_INFO_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>';
  /* 🚩 THE SHARED-ILT BANNER (owner call 2026-11-27: *"when managing a ILT
     from inside the course for a ILT that is being used in multiple courses,
     have a info alert banner on top saying, this ILT is shared by 2 courses -
     info tooltip to show the names of the courses and a CTA 'manage from ILT'
     which redirect user to that ILTs management page"*). `GLB-18`
     `--infoBlue --message` with its `__action` slot — a link button, the
     slot's own weight. Both panels lead with it: seats and the register are
     the two places a course-side edit reaches the other course's learners. */
  function sharedBannerHtml(sess) {
    const sh = typeof host.shared === 'function' ? host.shared(sess) : null;
    if (!sh || !sh.courses || sh.courses.length < 2) { return ''; }
    return `<div class="sds-alert sds-alert--infoBlue sds-alert--message crm-reg__shared" role="note">
        <span class="sds-alert__icon">${MSG_INFO_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__text crm-reg__shared-text">This ILT is shared by <span class="crm-reg__shared-em">${sh.courses.length} courses</span>
            <span class="spc-reuse__info" tabindex="0" role="note" aria-label="${esc(sh.courses.join(', '))}"
                  data-tooltip="${esc(sh.courses.join('\n'))}">${TIP_INFO_ICON}</span></p>
        </div>
        ${/* A NEW TAB, with the external mark (owner call 2026-11-27: *"have a
             open in new tab icon beside it and open it in a new tab"*) — the
             same 12px glyph `GLB-45`'s *Edit in library* carries, so the panel
             and its course stay where they were. */''}
        ${sh.href ? `<a class="cb-link-btn sds-alert__action" href="${esc(sh.href)}" target="_blank" rel="noopener">Manage from ILT${EXTERNAL_ICON}</a>` : ''}
      </div>`;
  }
  const EXTERNAL_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';
  const CLOSE_X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>';
  const KEBAB = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';
  /* The admin's own offers first — a key present with `null` is a REVOKED
     seeded offer — then the session's seeded ones (`roster.offers`, hours
     ago), so a demo opens with an offer already running (2026-11-26). */
  /* 🚩 AN EXPIRED OFFER LAPSES (owner call 2026-11-27: *"when the window
     expires, the user is moved to waiting state with offer seat button"* —
     answers §12.278 (1)). Past the session's offer window the offer reads as
     no offer: Status *Waiting*, the *Offer seat* button back, and *Revoke
     seat* gone — one test here, so every reader agrees. The person keeps
     their place in the queue; nothing is offered to the next in line
     automatically. Read at paint, like the time left. */
  function offerOf(id) {
    const mine = (iltDelta().offer || {})[regSessionId] || {};
    let at = null;
    if (Object.prototype.hasOwnProperty.call(mine, id)) { at = mine[id] || null; }
    else {
      const sess0 = batchById(regSessionId);
      const h = sess0 && sess0.roster && sess0.roster.offers ? sess0.roster.offers[id] : null;
      at = h != null ? new Date(Date.now() - h * 3600000).toISOString() : null;
    }
    if (!at) { return null; }
    const sess = batchById(regSessionId) || {};
    const hrs = Number(sess.offerWindowHours) || 24;
    return new Date(at).getTime() + hrs * 3600000 > Date.now() ? at : null;
  }
  function offerLeft(atIso) {
    const sess = batchById(regSessionId) || {};
    const hrs = Number(sess.offerWindowHours) || 24;
    const ms = new Date(atIso).getTime() + hrs * 3600000 - Date.now();
    if (!(ms > 0)) { return 'Confirmation window has passed'; }
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return `${h ? `${h}h ` : ''}${m}m left to confirm`;
  }
  function offerCellHtml(p) {
    const at = offerOf(p.employeeId);
    if (!at) {
      /* SECONDARY since *Register* joined the row as the primary (owner call
         2026-11-27: *"offer seat still remains as secondary CTA"*). */
      return `<button class="cf-btn cf-btn--secondary cf-btn--sm crm-reg__btn" type="button"
                      data-crm-reg="approve" data-id="${esc(p.employeeId)}">Offer seat</button>`;
    }
    /* 🚩 *REVOKE SEAT* IN ITS PLACE (owner call 2026-11-27: *"in the action
       panel when seat is offered, update the status and change the offer seat
       CTA to revoke seat"*). The offer's STATE moved to the Status column
       (`waitStatusHtml`); the button is now the way back out of it, so it
       left the kebab. Secondary, like the Offer seat it replaces. */
    return `<button class="cf-btn cf-btn--secondary cf-btn--sm crm-reg__btn" type="button"
                    data-crm-reg="revoke" data-id="${esc(p.employeeId)}">Revoke seat</button>`;
  }
  /* THE WAITLIST'S STATUS CELL (2026-11-27): *Waiting* (neutral tag) until a
     seat is offered, then *Seat offered* (info tag) with the time left to
     confirm as subtext — computed at paint, as the tooltip it replaces was. */
  function waitStatusHtml(p) {
    const at = offerOf(p.employeeId);
    if (!at) { return '<span class="course-table__status" data-tone="neutral">Waiting</span>'; }
    return `<span class="crm-reg__state">
        <span class="course-table__status" data-tone="info">Seat offered</span>
        <span class="crm-reg__left">${esc(offerLeft(at))}</span>
      </span>`;
  }
  /* ONE ROW KEBAB for the seat list and the waitlist (2026-11-26): *Move to
     another session* when the host offers targets, *Revoke seat* while an
     offer is open. Drawn only when it has something in it. */
  function rowMenuItems(p, seg) {
    const items = [];
    /* 🚩 A FINALISED SESSION ONLY HANDS PEOPLE ON (owner call 2026-12-10: *"in
       registration panel, there will be only option to assign a new session
       instead of move to a session"*). Its attendance is on record, so nobody
       is taken off it — the one verb left seats them on another session as
       well. */
    if (isFinalised(batchById(regSessionId))) {
      return host.moveTargets ? [{ value: 'assign', label: 'Assign to another session' }] : [];
    }
    /* 🚩 THE OFFER IS BACK IN THE KEBAB, FIRST (owner call 2026-12-15: *"keep
       only 1 primary cta outside, register, move other inside kebab menu"*).
       *Offer seat* while the learner is waiting, *Revoke seat* while an offer
       is open — the same toggle the row's secondary button was since
       2026-11-27. Not on a cancelled session, which seats nobody. */
    if (seg === 'waitlisted' && !(batchById(regSessionId) || {}).cancelled) {
      items.push(offerOf(p.employeeId)
        ? { value: 'revoke', label: 'Revoke seat' }
        : { value: 'offer', label: 'Offer seat' });
    }
    if (host.moveTargets) { items.push({ value: 'move', label: 'Move to another session' }); }
    if (seg === 'waitlisted') {
      if (items.length) { items.push({ separator: true }); }
      /* REMOVE LIVES IN HERE on every waitlist row (owner call 2026-11-27:
         *"move remove to kebab menu here as well"*; before that only once a
         seat was offered, 2026-11-26) — the row's face is Offer seat and
         Register; the ways out of the queue share the menu. */
      items.push({ value: 'remove', label: 'Remove', danger: true });
    }
    /* THE SEAT LIST IS KEBAB-ONLY (owner call 2026-11-27: *"move remove also
       into kebab menu, no primary button here, only kebab"*) — Remove releases
       the seat (`released`), so it carries its own value. */
    if (seg === 'registered') {
      if (items.length) { items.push({ separator: true }); }
      items.push({ value: 'release', label: 'Remove', danger: true });
    }
    return items;
  }
  function rowMenuHtml(p, seg) {
    if (!rowMenuItems(p, seg).length) { return ''; }
    return `<button class="sds-btn-icon sds-btn-icon--s" type="button" data-crm-row-menu="${esc(p.employeeId)}"
                    aria-label="More actions for ${esc(p.name)}" aria-haspopup="menu" data-tooltip="More actions">${KEBAB}</button>`;
  }
  function setOffers(ids, on) {
    if (!regSessionId || !ids.length) { return; }
    const d = iltDelta();
    const cur = Object.assign({}, d.offer[regSessionId]);
    const now = new Date().toISOString();
    /* Revoke writes `null`, not a delete — a delete would let a SEEDED offer
       show through again (`offerOf`). */
    /* A live offer keeps its clock; an EXPIRED one is re-offered from now —
       `cur[id] || now` alone would keep the lapsed time and expire at once
       (2026-11-27, with the lapse in `offerOf`). */
    ids.forEach(id => { if (on) { cur[id] = offerOf(id) || now; } else { cur[id] = null; } });
    d.offer[regSessionId] = cur;
    iltWrite(d);
    regSel.clear();
    renderRegPanel();
    onChange();
    const sess = batchById(regSessionId) || {};
    const hrs = Number(sess.offerWindowHours) || 24;
    if (ids.length === 1) {
      const who = pool().find(r => r.employeeId === ids[0]);
      const name = (who && who.name) || 'The learner';
      LMSToast.show(on ? `Seat offered to ${name}. They have ${hrs} hours to confirm.` : `Seat offer to ${name} revoked.`);
    } else {
      LMSToast.show(on ? `Seats offered to ${ids.length} learners. They have ${hrs} hours to confirm.` : `${ids.length} seat offers revoked.`);
    }
  }

  /* ---- A reason on Decline and Remove (owner call 2026-11-26: *"on removing
     or decline a request, show a modal to write a reason for declining or
     removing"*) — `GLB-19`'s prompt, multiline, REQUIRED (a reason modal that
     can be sent empty is a confirm with extra steps). The reason is stored
     beside the state (`why`); where it is shown — to the learner, in an audit
     — is §12.279. Row and bulk both pass through here. */
  function askReason(ids, act, done) {
    if (!window.LMSConfirm) { done(''); return; }
    const decline = false;   /* no Requested queue to decline from (2026-12-03) */
    const n = ids.length;
    const who = n === 1 ? ((pool().find(r => r.employeeId === ids[0]) || {}).name || 'this learner') : `${n} learners`;
    const sess = batchById(regSessionId) || {};
    LMSConfirm.open({
      title: decline ? (n === 1 ? 'Decline Request' : 'Decline Requests') : (n === 1 ? 'Remove Learner' : 'Remove Learners'),
      body: decline
        ? `Decline ${who}'s request${n === 1 ? '' : 's'} for “${sess.name || 'this session'}”.`
        : `Remove ${who} from ${act === 'release' ? 'their seat on' : 'the waitlist for'} “${sess.name || 'this session'}”.`,
      prompt: {
        label: 'Reason', multiline: true,
        placeholder: decline ? 'Why is this request being declined?' : 'Why is this learner being removed?',
        validate: v => (v ? '' : 'Add a reason.'),
      },
      confirmLabel: decline ? 'Decline' : 'Remove',
      over: true,
      onConfirm: reason => done(reason || ''),
    });
  }
  function noteReasons(ids, state, reason) {
    const d = iltDelta();
    const cur = Object.assign({}, d.why[regSessionId]);
    const at = new Date().toISOString();
    /* `from`: the list the person was in — the *Removed* segment's *Removed
       from* column. */
    ids.forEach(id => { cur[id] = { state, reason, at, from: regSeg }; });
    d.why[regSessionId] = cur;
    iltWrite(d);
  }

  /* ---- Course column (owner call 2026-11-26: *"add course field here as
     well"*) — ONLY where the host passes a course `scope` (`ILT-03`, where the
     register spans every course that places the event). Inside a course
     (`CRS-10`) every row would read the same course, so the column is not
     drawn — the same reason the Course pill is absent there. Read through the
     scope's own `memberOf` / `options`, so the column and the pill cannot
     disagree about who is in which course. One course reads plainly; more
     show the first and *+N*, all of them in the tooltip. */
  function courseCellHtml(p) {
    const sc = activeScope();
    const names = new Map((sc.options() || []).map(([v, l]) => [v, l]));
    const mine = (sc.memberOf(p.employeeId) || []).map(v => names.get(v) || v);
    if (!mine.length) { return '—'; }
    if (mine.length === 1) { return `<span class="crm-reg__course">${esc(mine[0])}</span>`; }
    return `<span class="crm-reg__course" data-tooltip="${esc(mine.join('\n'))}">${esc(mine[0])} <span class="crm-reg__more">+${mine.length - 1}</span></span>`;
  }
  /* The segment's columns, with Course after Department when scoped. */
  function regCols() {
    let base = REG_COLUMNS[regSeg];
    /* A completed session's Attendance cell carries the Met / Not met tag
       too (2026-11-27), so the column widens to hold both. */
    if (regSeg === 'registered' && sessionDone(batchById(regSessionId))) {
      base = base.map(c => (c[0] === 'Attendance' ? ['Attendance', 160] : c));
    }
    /* No Attendance column on a CANCELLED session (2026-12-03) — it has no
       register, so every row would read 0/N. */
    if ((batchById(regSessionId) || {}).cancelled) { base = base.filter(c => c[0] !== 'Attendance'); }
    if (!shownScope()) { return base; }
    const at = base.findIndex(c => c[0] === 'Assigned by') + 1;   /* Course after Assigned by */
    return [...base.slice(0, at), ['Course', 160], ...base.slice(at)];
  }

  /* 🚩 *ASSIGNED BY* REPLACES DEPARTMENT (owner call 2026-11-27: *"remove
     department and add a assigned by column which can either have a person
     avatar or self enrolled"*). WHO PUT THIS PERSON ON THIS SESSION:
     · written — anyone an admin seats in these panels carries `by` (`LMS_ME`);
     · requests and waitlist joins are the learner's own act → Self enrolled;
     · a SEEDED seat has no record of who made it (no `registered_by` in the
       schema, §12), so it is derived, stably per person and session: about a
       third Self enrolled, the rest split between two named admins — a demo
       value, flagged, never a fact.
     Returns `{ self: true }` or `{ name, imageUrl }`. */
  const BY_ADMINS = ['Priya Sharma', 'Maya Rao'];
  function assignedByOf(p) {
    const by = (iltDelta().by[regSessionId] || {})[p.employeeId];
    const person = nm => {
      const hit = (window.LMS_COURSE_PEOPLE || []).find(x => x.name === nm);
      return { name: nm, imageUrl: hit ? hit.imageUrl : null };
    };
    if (by) { return person(by); }
    if (p.regState === 'requested' || p.regState === 'waitlisted') { return { self: true }; }
    const h = hashOf(`${regSessionId}:${p.employeeId}`) % 3;
    return h === 0 ? { self: true } : person(BY_ADMINS[h - 1]);
  }
  /* WHEN THEY WERE SEATED (owner call 2026-12-03: *"this should be
     registered on"*). The column had read *Enrolled on* and printed the COURSE
     enrolment date, because no registration date existed (§12.244). It does
     now: `stampBy` records one on every seating — register, approve, offer
     taken, move, assign. A seat the seed gave (nobody pressed anything) gets a
     stable derived day between enrolment and the day before the first slot,
     capped at today — a registration cannot predate the enrolment that made
     it possible, nor follow the session it is for. */
  function registeredAtOf(p) {
    const rec = (iltDelta().regAt[regSessionId] || {})[p.employeeId];
    if (rec) { return rec; }
    const from = p.assignedAt ? new Date(p.assignedAt).getTime() : NaN;
    if (isNaN(from)) { return null; }
    const DAY = 86400000;
    const first = ((batchById(regSessionId) || {}).slots || [])
      .map(sl => sl.start).filter(Boolean).sort()[0];
    const end = Math.min(first ? new Date(first).getTime() - DAY : Date.now(), Date.now());
    const days = Math.max(0, Math.floor((end - from) / DAY));
    const pickDay = days ? hashOf(`${regSessionId}:${p.employeeId}:at`) % (days + 1) : 0;
    return new Date(from + pickDay * DAY).toISOString();
  }
  function assignedByCellHtml(p) {
    const a = assignedByOf(p);
    if (a.self) { return '<span class="crm-reg__trunc crm-reg__self">Self enrolled</span>'; }
    return window.LMSPeople ? LMSPeople.cell([{ name: a.name, imageUrl: a.imageUrl }], { label: 'Assigned by' })
      : `<span class="crm-reg__trunc">${esc(a.name)}</span>`;
  }
  const FROM_LABEL = { registered: 'Registered', waitlisted: 'Waitlist', requested: 'Requests' };
  /* The seeded reason for a seeded closed row (2026-12-08). */
  function seedWhyOf(sessionId, id) {
    const R = (batchById(sessionId) || {}).roster || {};
    const c = (R.closed || []).find(x => x.id === id);
    return c ? { state: c.from === 'waitlisted' ? 'rejected' : 'released', from: c.from,
                 reason: c.reason || '', moved: c.moved || undefined } : null;
  }
  function regRemovedRowHtml(p) {
    const w = (iltDelta().why[regSessionId] || {})[p.employeeId] || seedWhyOf(regSessionId, p.employeeId) || {};
    /* A MOVE READS *REMOVED* (owner call 2026-11-27: *"for moved also here
       the status will be removed, on hover text remains as is"*) — from this
       session's side the person was removed; where they went stays on the
       tooltip (*Moved to … · Reason: …*). Declined is still Declined. */
    const label = p.regState === 'rejected' && w.from === 'requested' && !w.moved ? 'Declined' : 'Removed';
    const tip = w.moved ? `Moved to ${w.moved}${w.reason ? `\nReason: ${w.reason}` : ''}`
      : w.reason ? `Reason: ${w.reason}` : '';
    const from = w.from;
    return `<tr>
      <td>${personCellHtml(p, 'Employee')}</td>
      <td>${assignedByCellHtml(p)}</td>
      ${shownScope() ? `<td>${courseCellHtml(p)}</td>` : ''}
      <td>${esc(FROM_LABEL[from] || '—')}</td>
      <td><span class="course-table__status" data-tone="neutral"${tip ? ` tabindex="0" data-tooltip="${esc(tip)}"` : ''}>${label}</span></td>
    </tr>`;
  }

  /* ---- Move to another session (owner call 2026-11-26: *"have a kebab menu
     to have action to move to a different session which opens another panel
     to select a different session and assign, those users are removed from
     this session and registered to a different session"*).
     🚩 UNTIL 2026-11-27 IT WAS `DOM-162`'s session mode as a nested panel
     (see below). The candidates are still the HOST's (`host.moveTargets
     (sessionId)` → events with their open sessions, current session left
     out), because only the host knows which batches can take people; no hook,
     no menu. The write: released here (kept as a closed *Moved* row, tooltip
     *Moved to …*), registered there. */
  /* 🚩 A POPUP, NOT A NESTED PANEL (owner call 2026-11-27: *"for move to
     session, since the content is too less here, lets do this in a popup
     rather than a nested panel"*). It was `DOM-162` swapped in over this panel
     in replace mode; four fields do not need a Large panel, so it is a
     `GLB-19` dialog OVER the registrations panel, which stays where it is:
     the people being moved, the event (read-only), the session (`GLB-23`, seat
     count on each row) and the required reason. `beforeConfirm` keeps the
     dialog open while a field is missing; over capacity asks once more. The
     write is the one the panel made — released here (closed *Moved* row),
     registered there. */
  /* 🚩 `mode: 'assign'` (2026-12-10) — the same popup for a FINALISED session:
     people are seated on the other session and KEPT here, because their
     attendance on this one is on record. Nobody is taken off anything, so
     there is no reason to give (the field is not drawn). */
  function openMove(ids, mode) {
    const assign = mode === 'assign';
    if (!ids.length || !host.moveTargets || !window.LMSConfirm) { return; }
    const events = (host.moveTargets(regSessionId) || []).filter(e => (e.sessions || []).length);
    if (!events.length) {
      LMSToast.error('No other session on this event can take learners — every one is a draft, cancelled or finished.');
      return;
    }
    const from = regSessionId;
    const fromSeg = regSeg;
    const people = ids.map(id => pool().find(r => r.employeeId === id)).filter(Boolean);
    const sess = batchById(from) || {};
    const many = events.length > 1;
    const options = [];
    events.forEach(ev => (ev.sessions || []).forEach(sx => {
      const taken = (sx.registered || []).length;
      const cap = Number(sx.capacity) || 0;
      options.push({ value: sx.id, label: many ? `${ev.name} — ${sx.label}` : sx.label,
                     meta: cap ? `${taken}/${cap} seats` : `${taken} registered` });
    }));
    const sessionById = id => {
      let hit = null;
      events.forEach(ev => (ev.sessions || []).forEach(sx => { if (sx.id === id) { hit = sx; } }));
      return hit;
    };
    let pick = options.length === 1 ? options[0].value : '';
    let reason = '';
    let tried = false;

    const peopleHtml = () => {
      if (!window.LMSPeople) { return esc(people.map(r => r.name).join(', ')); }
      if (people.length === 1) {
        return LMSPeople.cell([{ name: people[0].name, title: people[0].department }],
          { sub: LMSPeople.code(people[0].employeeId) });
      }
      return `<span class="asn-many">${LMSPeople.cell(people.map(r => ({ name: r.name, title: r.department })),
        { label: 'Employees', max: 5 })}<span class="asn-many__n">${people.length} employees</span></span>`;
    };
    const bodyHtml = () => `
      <div class="crm-move">
        <div class="cb-field">
          <p class="cb-field__label">${people.length === 1 ? 'Selected employee' : 'Selected employees'}</p>
          ${peopleHtml()}
        </div>
        ${many ? '' : `<div class="cb-field">
          <p class="cb-field__label">Event</p>
          <p class="asn-static">${esc(events[0].name || '')}</p>
        </div>`}
        <div class="cb-field${tried && !pick ? ' has-error' : ''}">
          <p class="cb-field__label">Session<span class="cb-req">*</span></p>
          ${window.LMSDropdown ? LMSDropdown.html({
            value: pick, options, placeholder: 'Select a session',
            attrs: 'data-crm-move="session"', ariaLabel: 'Session', noMatch: 'No session matches',
          }) : ''}
          ${tried && !pick ? '<p class="cb-field__err">Select the session.</p>'
            : '<p class="cb-field__hint">Only sessions that can still take people are listed.</p>'}
        </div>
        ${assign ? '' : `<div class="cb-field${tried && !reason.trim() ? ' has-error' : ''}">
          <label class="cb-field__label" for="crmMoveReason">Reason for moving<span class="cb-req">*</span></label>
          <textarea class="sds-input sds-textarea${tried && !reason.trim() ? ' sds-input--error' : ''}" id="crmMoveReason"
                    rows="3" data-crm-move="reason" placeholder="Why are they moving to another session?">${esc(reason)}</textarea>
          ${tried && !reason.trim() ? '<p class="cb-field__err">Add a reason.</p>' : ''}
        </div>`}
      </div>`;
    const paint = () => {
      const box = document.querySelector('.cf-modal .crm-move');
      if (box) { box.outerHTML = bodyHtml(); }
    };
    const onChange = e => {
      if (e.target && e.target.matches && e.target.matches('[data-crm-move="session"]')) { pick = e.target.value; if (tried) { paint(); } }
    };
    const onInput = e => {
      if (e.target && e.target.matches && e.target.matches('[data-crm-move="reason"]')) { reason = e.target.value; }
    };
    document.addEventListener('change', onChange, true);
    document.addEventListener('input', onInput, true);
    const unbind = () => {
      document.removeEventListener('change', onChange, true);
      document.removeEventListener('input', onInput, true);
    };

    /* The write — unchanged from the panel's `onAssign`. */
    const doMove = over => {
      const to = batchById(pick) || {};
      if (assign) {
        /* `register` skips anyone already seated there — say so, rather than
           report an assignment that did not happen. */
        const res = register(pick, ids);
        regSel.clear();
        renderRegPanel();
        const nameOf = id => ((people.find(r => r.employeeId === id) || {}).name) || '1 learner';
        const count = list => (list.length === 1 ? nameOf(list[0]) : `${list.length} learners`);
        const where = `“${to.name || 'the session'}”`;
        if (!res.added.length) {
          LMSToast.neutral(`${count(res.skipped)} ${res.skipped.length === 1 ? 'is' : 'are'} already registered on ${where}`);
          return;
        }
        LMSToast.success(`${count(res.added)} assigned to ${where}${
          res.skipped.length ? ` · ${res.skipped.length} already registered` : ''}${over ? ' · seated over capacity' : ''}`);
        return;
      }
      const closedState = fromSeg === 'registered' ? 'released' : 'rejected';
      const d = iltDelta();
      d.reg[from] = Object.assign({}, d.reg[from]);
      d.why[from] = Object.assign({}, d.why[from]);
      d.offer[from] = Object.assign({}, d.offer[from]);
      const at = new Date().toISOString();
      ids.forEach(id => {
        d.reg[from][id] = closedState;
        d.why[from][id] = { state: closedState, reason: reason.trim(), at, from: fromSeg, moved: to.name || 'another session' };
        d.offer[from][id] = null;   /* null, not delete — see `offerOf` */
      });
      iltWrite(d);
      register(pick, ids);
      regSel.clear();
      renderRegPanel();
      const who = ids.length === 1 ? ((people[0] && people[0].name) || '1 learner') : `${ids.length} learners`;
      LMSToast.success(`${who} moved to “${to.name || 'the session'}”${over ? ' · seated over capacity' : ''}.`);
    };

    LMSConfirm.open({
      title: assign ? 'Assign to Session' : 'Move to Session',
      bodyHtml: bodyHtml(),
      confirmLabel: assign ? 'Assign' : 'Move',
      over: true,
      beforeConfirm: () => {
        if (pick && (assign || reason.trim())) { return true; }
        tried = true;
        paint();
        return false;
      },
      onConfirm: () => {
        unbind();
        const target = sessionById(pick) || {};
        const cap = Number(target.capacity) || 0;
        const taken = (target.registered || []).length;
        const after = taken + ids.length;
        if (cap && after > cap) {
          /* `DOM-162`'s own over-capacity dialog (2026-11-27) — the same
             figures the Assign panel shows, worded as a move. */
          if (window.LMSAssignSession && LMSAssignSession.confirmOverCapacity) {
            LMSAssignSession.confirmOverCapacity({ verb: assign ? 'Assign' : 'Move', n: ids.length, taken, cap, onConfirm: () => doMove(true) });
          } else {
            LMSConfirm.open({ title: 'Move Over Capacity?', confirmLabel: 'Move anyway', over: true,
              body: `Moving ${ids.length} employee${ids.length === 1 ? '' : 's'} puts this session ${after - cap} over capacity.`,
              onConfirm: () => doMove(true) });
          }
          return;
        }
        doMove(false);
      },
      onCancel: unbind,
    });
    if (window.LMSTooltip && LMSTooltip.bind) {
      const m = document.querySelector('.cf-modal');
      if (m) { LMSTooltip.bind(m); }
    }
  }

  function regRowHtml(p, seg, i) {
    /* 🚩 A CANCELLED SESSION SEATS NOBODY (2026-12-03) — its panel opens so
       people can be MOVED off it, so the verbs that would put someone on it
       (Approve · Offer seat · Revoke seat · Register) are not drawn. Decline,
       Remove and *Move to another session* stay. */
    const cancelled = !!(batchById(regSessionId) || {}).cancelled;
    /* A finalised session seats nobody either (2026-12-10) — kebab only. */
    const finalised = isFinalised(batchById(regSessionId));
    /* No *Requested* branch (2026-12-03) — the queue is the waitlist only. */
    const acts = (cancelled || finalised) && seg === 'waitlisted'
        ? rowMenuHtml(p, 'waitlisted')
      : seg === 'waitlisted'
        /* 🚩 *Offer seat*, NOT *Approve*. B6.3's waitlist offers a freed seat to
           the queue in join order and the learner accepts it — the admin is
           extending an offer, not granting a request, and the two words describe
           two different next steps for the person on the other end. It writes
           the same `registered` state because this preview has nowhere to hold
           an outstanding offer, and that is §12.244's problem rather than this
           button's. */
        /* *Register* (owner call 2026-11-27: *"add a primary CTA to
           'register' which automatically adds user to registered"*) seats the
           learner straight away — no offer, no confirmation from them — and
           closes any open offer. It stays on an offered row too: the admin can
           still seat them without waiting for the learner to confirm. */
        /* 🚩 ONE BUTTON ON THE ROW (owner call 2026-12-15: *"keep only 1
           primary cta outside, register, move other inside kebab menu"*).
           *Offer seat* / *Revoke seat* moved into the kebab (`rowMenuItems`);
           `offerCellHtml` is no longer drawn. */
        ? `<button class="cf-btn cf-btn--primary cf-btn--sm crm-reg__btn" type="button"
                   data-crm-reg="register" data-id="${esc(p.employeeId)}">Register</button>
           ${rowMenuHtml(p, 'waitlisted')}`
        : rowMenuHtml(p, 'registered');
    const third = seg === 'waitlisted'
      ? `<span class="crm-reg__pos">#${i + 1}</span>`
      : seg === 'registered' ? dayLabel(registeredAtOf(p)) : dayLabel(p.assignedAt);
    const att = seg === 'registered' && !cancelled ? learnerAttendance(batchById(regSessionId), p.employeeId) : null;
    /* No *Partial* in the tooltip (owner call 2026-12-03: *"remove the partial
       from the tooltip, we dont have that concept anymore"*) — `DOM-160` can
       no longer mark one (§12.249). */
    /* …AND EACH SLOT BY NAME (owner call 2026-12-03: *"make the tooltip more
       detailed with slot name and its status with it"*) — the totals line,
       then one line per slot, `Name: Status`, in date order. */
    const attTip = att && [`Present ${att.n.present} · Absent ${att.n.absent} · Not marked ${att.n.none}`]
      .concat(att.bySlot.map(x => `${x.name}: ${x.status}`)).join('\n');
    /* Rendered through `GLB-16`'s definition-list shape (`sds-tip__defs`):
       the slot name is the term and its status sits on the line under it, so a
       long name never splits *Not marked* across two lines. `attTip` stays the
       plain-text fallback the contract requires. Names are escaped here — the
       rich attribute is an innerHTML sink. */
    const attTipHtml = att && `<div class="sds-tip__defs">
        <p class="sds-tip__def">${esc(`Present ${att.n.present} · Absent ${att.n.absent} · Not marked ${att.n.none}`)}</p>
        ${att.bySlot.map(x => `<p class="sds-tip__def"><b>${esc(x.name)}</b><br>${esc(x.status)}</p>`).join('')}
      </div>`;
    const on = regSel.has(p.employeeId);
    return `<tr${on ? ' class="course-table__row--selected"' : ''}>
      <td class="course-table__cell--check">
        <input type="checkbox" class="course-table__checkbox" data-crm-reg-sel="${esc(p.employeeId)}"
               ${on ? 'checked' : ''} aria-label="Select ${esc(p.name)}"></td>
      <td>${personCellHtml(p, 'Employee')}</td>
      ${att ? `<td>${att.total ? `<span class="crm-reg__att"><span tabindex="0" data-tooltip="${esc(attTip)}" data-tooltip-html="${esc(attTipHtml)}">${att.attended}/${att.total}</span>${
        sessionDone(batchById(regSessionId))
          ? `<span class="course-table__status" data-tone="${att.met ? 'success' : 'danger'}" tabindex="0"
                   data-tooltip="${esc(`Needs ${att.need} of ${att.total} slot${att.total === 1 ? '' : 's'}`)}">${att.met ? 'Met' : 'Not met'}</span>`
          : ''}</span>` : '—'}</td>` : ''}
      <td>${assignedByCellHtml(p)}</td>
      ${shownScope() ? `<td>${courseCellHtml(p)}</td>` : ''}
      <td>${third}</td>
      ${seg === 'waitlisted' ? `<td>${waitStatusHtml(p)}</td>` : ''}
      <td class="course-table__cell--actions"><span class="crm-reg__acts">${acts}</span></td>
    </tr>`;
  }

  function renderRegPanel() {
    const sess = batchById(regSessionId);
    if (!sess) { return; }
    scopeSess = sess;
    /* A segment this session does not draw cannot be the open one — its
       columns and bulk verbs would describe a queue that is not there. */
    /* A segment that emptied (its last person moved or removed) is no longer
       drawn, so the panel falls to the first one that still has people. */
    if (!shownSegs(sess).some(sg => sg.key === regSeg)) { regSeg = shownSegs(sess)[0].key; }
    const seated = registeredOn(sess);
    const left = sess.capacity ? Math.max(0, sess.capacity - seated.length) : null;

    $('crmRegTitle').textContent = sess.name || 'Untitled session';
    $('crmRegSub').hidden = false;
    $('crmRegSub').textContent = sess.capacity
      ? `${seated.length} of ${sess.capacity} seats taken${left === 0 ? ' — full' : ''}`
      : `${seated.length} registered · no capacity set`;

    const rows = regVisible(sess);
    const readOnly = regSeg === 'removed';
    /* The waitlist position (`i`) is the row's index in the whole list, not
       the page's. */
    const pageRows = (pagerOk() ? LMSPager.slice(rows.map((p, i) => ({ p, i })), regPage, regSize)
                                : rows.map((p, i) => ({ p, i })));
    const cols = regCols();
    const narrowed = !!String(regQuery).trim() || (regScope.size > 0 && !!shownScope());

    /* 🚩 THE OVER-CAPACITY WARNING IS ON THE PANEL, NOT ON THE BUTTON. B6.3's
       *Approval to exceed* is a real behaviour — an admin CAN seat somebody over
       the cap — so Approve is never disabled here. What it must not be is
       silent: a line above the queue says the batch is full, and the approval
       then happens on purpose. Disabling it instead would have made the one
       full-behaviour that needs an admin unusable by the admin.
       Only on the REQUESTED segment: a waitlist being full is the premise of a
       waitlist, not a warning. */
    /* ONE BANNER, NOT TWO (owner call 2026-11-26: *"keep only this banner, we
       dont need the second banner"*) — once the session is OVER capacity, the
       over-capacity banner says it; *Every seat is taken* is for a session
       that is exactly full. Dismissing the first does not bring the second
       back. */
    const cancelled = !!sess.cancelled;
    /* *Every seat is taken* was the Requested queue's warning (approving seated
       over the cap); that queue is gone (2026-12-03), so it never shows. */
    const over = false;
    /* 🚩 OVER CAPACITY (owner call 2026-11-26: *"here the seats are 12 and
       registered are 13, so in this scenario, have a info yellow alert banner
       dismissable saying 'this session is over the assigned capacity'"*). A
       fact about the SESSION, so it leads the panel on every segment; `GLB-18`
       warning, with Dismiss, remembered per session for this page load. */
    const isOverCap = !cancelled && !!sess.capacity && seated.length > sess.capacity;
    const overCap = isOverCap && !overCapDismissed.has(sess.id);

    /* 🚩 TWO EMPTY STATES, NOT ONE. *No seats taken yet* over a filtered list is
       the panel answering a question it was not asked — the seats may well be
       taken, just not by anyone matching. A narrowed empty says which controls
       are responsible, because they are above the fold and easy to forget. */
    const empty = narrowed
      ? 'Nobody in this list matches the search and filters above.'
      : {
        registered: 'No seats taken yet.',
        waitlisted: 'Nobody is on the waitlist for this session.',
        removed:    'No closed registrations on this session.',
      }[regSeg];

    const restore = keepFocus('reg', $('crmRegBody'));
    $('crmRegBody').innerHTML = `
      ${sharedBannerHtml(sess)}
      ${/* 🚩 CANCELLED (owner call 2026-12-03: *"registration panel should be
           openable to move users to a different session"*) — `GLB-18` warning,
           not dismissable: it is why the seating verbs are missing. Capacity
           warnings are suppressed — a seat count on a session that will not
           run is not a problem to solve. */''}
      ${cancelled ? `<div class="sds-alert sds-alert--warning sds-alert--message crm-reg__cancelled" role="note">
          <span class="sds-alert__icon">${MSG_WARN_ICON}</span>
          <div class="sds-alert__body">
            <p class="sds-alert__text">This session is cancelled. Move its learners to another session.</p>
          </div>
        </div>` : ''}
      ${overCap ? `<div class="sds-alert sds-alert--warning sds-alert--message crm-reg__overcap" role="status">
          <span class="sds-alert__icon">${MSG_WARN_ICON}</span>
          <div class="sds-alert__body">
            <p class="sds-alert__text">This session is over the assigned capacity.</p>
          </div>
          <button class="sds-alert__close" type="button" data-crm-overcap-x aria-label="Dismiss">${CLOSE_X}</button>
        </div>` : ''}
      ${/* AT THE TOP (owner call 2026-11-26: *"put this banner on top"*) — both
           warnings lead the panel, above the segments and the search. */''}
      ${over ? `<div class="sds-alert sds-alert--warning sds-alert--message crm-reg__over" role="note">
          <span class="sds-alert__icon">${MSG_WARN_ICON}</span>
          <div class="sds-alert__body">
            <p class="sds-alert__text">Every seat is taken. Approving anyone now seats them over capacity.</p>
          </div>
        </div>` : ''}
      ${/* 🚩 NO SEGMENTED CONTROL FOR ONE SEGMENT. A session that runs no
           queue shows its seat list alone, and a one-option switch is a control
           with nothing to switch to; the count is already in the subtitle. */''}
      ${shownSegs(sess).length > 1 ? `<div class="sds-segmented crm-reg__seg" role="tablist" aria-label="Registration state">
        ${shownSegs(sess).map(sg => {
          const n = narrowOf(sg.pick(sess), regQuery, regScope).length;
          const on = sg.key === regSeg;
          return `<button class="sds-segmented__item${on ? ' is-active' : ''}" role="tab"
                    type="button" aria-selected="${on}" data-crm-regseg="${esc(sg.key)}">${esc(sg.label)}${
                    n ? `<span class="sds-segmented__badge">${n}</span>` : ''}</button>`;
        }).join('')}
      </div>` : ''}

      ${/* Gone on a finalised session too (2026-12-10) — as the session ⋮'s. */''}
      ${toolbarHtml('reg', regQuery, { noImport: cancelled || isFinalised(batchById(regSessionId)) })}

      ${/* `GLB-18`'s warning variant (owner call 2026-11-11: *"use sds alert
           banner for this"*). It was a bespoke amber paragraph; the component
           already draws this exact object everywhere else a panel has something
           to say before you act. 🚩 The SENTENCE is `text/neutral/title` and the
           TONE is carried by the fill and the icon — the 2026-11-02 contrast
           rule, which amber on `warningLow` fails hardest of the four. */''}


      ${rows.length ? `
        <div class="course-table crm-reg__table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="${esc(regSeg)} learners">
              <colgroup>
                ${readOnly ? '' : `<col style="width:${PANEL_CHECK_W}px">`}
                ${cols.map(([, w]) => `<col${w ? ` style="width:${w}px"` : ''}>`).join('')}
              </colgroup>
              <thead><tr>
                ${readOnly ? '' : `<th class="course-table__cell--check">
                  <input type="checkbox" class="course-table__checkbox" data-crm-reg-allsel
                         aria-label="Select everyone in this list"
                         ${regSel.size === rows.length && rows.length ? 'checked' : ''}></th>`}
                ${cols.map(([c]) => `<th${c ? '' : ' class="course-table__cell--actions"'}>${esc(c)}</th>`).join('')}
              </tr></thead>
              <tbody>${pageRows.map(x => (readOnly ? regRemovedRowHtml(x.p) : regRowHtml(x.p, regSeg, x.i))).join('')}</tbody>
            </table>
          </div>
          ${pagerOk() ? LMSPager.html({ page: regPage, pageSize: regSize, total: rows.length,
                                        prefix: 'regpg', noun: rows.length === 1 ? 'learner' : 'learners' }) : ''}
          ${/* `DOM-72`'s strip, the one every listing uses — and the same one the
               register beside it now carries, so the two panels bulk-act
               identically. */''}
          ${regSel.size && !readOnly ? `
            <div class="bulk-action-bar" role="region" aria-live="polite">
              <span class="bab-count"><strong>${regSel.size}</strong>/${rows.length} Learners</span>
              ${regSel.size < rows.length
                ? '<button class="cf-btn cf-btn--inverse-tertiary bab-selectall" type="button" data-crm-reg-selall>Select all</button>'
                : ''}
              <span class="bab-spacer"></span>
              ${/* 🚩 THE STRIP'S OWN TWO VARIANTS, not tertiary for both (owner
                   call 2026-11-11: *"primary should be a white button and
                   decline should be a bordered button"*). `.cf-btn--inverse-primary` is
                   the ON-DARK primary — a white fill with charcoal text — and
                   `.cf-btn--inverse-secondary` is its transparent, white-bordered pair;
                   both already exist for this bar and `DOM-153`'s footer makes
                   the same distinction between Approve and Reject. Two tertiary
                   buttons gave a decision and its refusal identical weight.
                   🚩 AND NO COUNT ON THE LABEL (same call: *"dont show numbers
                   in button since we already have the count on left"*). The bar
                   opens with `1/3 Learners`; *Approve 1* beside it is the same
                   number twice in one strip, and the two can only ever agree —
                   so one of them is furniture. The left one stays because it
                   also says what the total is. */''}
              ${(isFinalised(batchById(regSessionId)) ? REG_BULK_FINALISED
                  : (REG_BULK[regSeg] || []).filter(b => !(cancelled && b.act === 'approve'))).map((b, i, arr) => `<button class="${
                      i === arr.length - 1 ? 'cf-btn cf-btn--inverse-primary' : 'cf-btn cf-btn--inverse-secondary'}" type="button"
                      data-crm-reg-bulk="${esc(b.act)}">${esc(b.label)}</button>`).join('')}
              <button class="bab-x" type="button" data-crm-reg-clearsel aria-label="Clear selection"
                      data-tooltip="Clear selection">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18 18 6"/></svg>
              </button>
            </div>` : ''}
        </div>`
      : `<p class="crm-reg__none">${empty}</p>`}`;
    /* TRUNCATED, WITH THE WHOLE TEXT ON HOVER (owner call 2026-11-27: *"handle
       this properly by truncating and on hover tooltip"*) — names, codes and
       departments ellipsise in their columns, and `markTruncated` puts the
       full text on a `GLB-16` tooltip only where it was actually cut. */
    if (window.LMSTooltip && LMSTooltip.markTruncated) {
      LMSTooltip.markTruncated($('crmRegBody'), '.course-table__contributor-name, .lms-people__sub, .crm-reg__trunc');
    }
    if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind($('crmRegBody')); }
    mountPills('reg', regScope, next => {
      regScope = next;
      regPage = 1;
      /* Same rule the segment already follows: a selection made before a filter
         points at people who are no longer on screen, and the bulk bar's verbs
         would be acting on rows nobody can see. */
      regSel.clear();
      renderRegPanel();
    });
    restore();
  }

  function setRegState(employeeId, state) {
    if (!regSessionId) { return; }
    const d = iltDelta();
    d.reg[regSessionId] = Object.assign({}, d.reg[regSessionId], { [employeeId]: state });
    if (state === 'registered') { stampBy(d, regSessionId, [employeeId]); }
    iltWrite(d);
    const who = pool().find(r => r.employeeId === employeeId);
    const name = (who && who.name) || 'The learner';
    renderRegPanel();
    /* The tab behind it: the capacity button, the pending badge and every slot's
       register are all counting the same people. */
    onChange();
    LMSToast.show(state === 'registered' ? `${name} is registered.`
      /* A waitlist Remove writes `rejected` too, but nobody asked anything —
         the toast says what the admin did (2026-11-26). */
      : state === 'rejected' && regSeg === 'waitlisted' ? `${name} was removed from the waitlist.`
      : state === 'rejected' ? `${name}'s request was declined.`
      : `${name} was removed.`);
  }

  /* ---- `DOM-164` · Attendance QR (owner call 2026-11-27) --------------------
     *"for slots, have a qr icon at a slot level clicking on which opens a popup
     with a generated qr code to scan and mark attendance. have download and
     print as options on this popup"*.
     A `GLB-19` dialog: what the code is for (slot, date, time, place), the code,
     a line saying what to do with it, and Download / Print. Opened from
     `DOM-145`'s slot QR button (`data-ilt-qr`), drawn only on a session with
     *Enable QR based attendance* on.
     🚩 THE CODE IS A STAND-IN, NOT A SCANNABLE QR. There is no QR encoder in
     this preview (and no fetching), so `qrMatrix` draws a 25×25 grid with the
     three finder squares and timing lines in the right places and modules
     derived from the slot's own payload — the same slot always gives the same
     picture, different slots differ. A real build encodes
     `lms://attendance/<slotId>` (plus a rotating token) with a QR library. §12.
     ========================================================================= */
  function qrMatrix(payload) {
    const N = 25;
    const m = Array.from({ length: N }, () => Array(N).fill(0));
    const fixed = Array.from({ length: N }, () => Array(N).fill(false));
    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const r1 = r0 + r, c1 = c0 + c;
          if (r1 < 0 || c1 < 0 || r1 >= N || c1 >= N) { continue; }
          const on = r >= 0 && r <= 6 && c >= 0 && c <= 6
            && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          m[r1][c1] = on ? 1 : 0; fixed[r1][c1] = true;
        }
      }
    };
    finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
    for (let i = 8; i < N - 8; i++) { m[6][i] = m[i][6] = i % 2 === 0 ? 1 : 0; fixed[6][i] = fixed[i][6] = true; }
    /* Alignment square, as a version-2 code has. */
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const on = Math.max(Math.abs(r), Math.abs(c)) !== 1;
        m[18 + r][18 + c] = on ? 1 : 0; fixed[18 + r][18 + c] = true;
      }
    }
    let seed = hashOf(payload) || 1;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let r = 0; r < N; r++) { for (let c = 0; c < N; c++) { if (!fixed[r][c]) { m[r][c] = rnd() < 0.5 ? 1 : 0; } } }
    return m;
  }
  function qrSvg(m, px) {
    const N = m.length;
    const q = 2;   /* quiet zone, in modules */
    const size = N + q * 2;
    let rects = '';
    m.forEach((row, r) => row.forEach((on, c) => { if (on) { rects += `<rect x="${c + q}" y="${r + q}" width="1" height="1"/>`; } }));
    return `<svg width="${px}" height="${px}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="Attendance QR code">
      <rect width="${size}" height="${size}" fill="#fff"/><g fill="#000">${rects}</g></svg>`;
  }
  function openQr(slotId) {
    const hit = slotById(slotId);
    /* No QR on a finalised session (2026-12-10) — the button is not drawn either. */
    if (!hit || !window.LMSConfirm || isFinalised(hit.sess)) { return; }
    const sl = hit.slot || {};
    const sess = hit.sess || {};
    const m = qrMatrix(`lms://attendance/${slotId}`);
    const when = sl.start ? `${dayLabel(sl.start)}, ${new Date(sl.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}${
      sl.end ? ` – ${new Date(sl.end).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : ''}` : 'No time set';
    const where = sl.modality === 'online' ? 'Online' : (String(sl.venueRef || '').trim() || 'No venue yet');
    const slotName = String(sl.name || '').trim() || 'Time slot';
    const fileBase = `Attendance QR — ${slotName}`.replace(/[\\/:*?"<>|]/g, '');
    const download = () => {
      const N = m.length + 4;
      const scale = 16;
      const cv = document.createElement('canvas');
      cv.width = cv.height = N * scale;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#000';
      m.forEach((row, r) => row.forEach((on, c) => { if (on) { g.fillRect((c + 2) * scale, (r + 2) * scale, scale, scale); } }));
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = `${fileBase}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      if (window.LMSToast) { LMSToast.success('QR code downloaded'); }
    };
    const print = () => {
      const w = window.open('', '_blank', 'width=520,height=680');
      if (!w) { if (window.LMSToast) { LMSToast.error('The print window was blocked — allow pop-ups for this page.'); } return; }
      w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(fileBase)}</title>
        <style>body{font-family:system-ui,sans-serif;text-align:center;padding:40px;color:#202020}
        h1{font-size:20px;margin:0 0 4px}p{margin:0 0 4px;font-size:14px;color:#4d4d4d}.qr{margin:24px 0}</style></head>
        <body><h1>${esc(slotName)}</h1><p>${esc(sess.name || '')}</p><p>${esc(when)} · ${esc(where)}</p>
        <div class="qr">${qrSvg(m, 320)}</div><p>Scan to mark your attendance for this slot.</p></body></html>`);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 200);
    };
    const onClick = e => {
      const b = e.target.closest && e.target.closest('[data-crm-qr]');
      if (!b) { return; }
      if (b.dataset.crmQr === 'download') { download(); }
      if (b.dataset.crmQr === 'print') { print(); }
    };
    document.addEventListener('click', onClick, true);
    const unbind = () => document.removeEventListener('click', onClick, true);
    LMSConfirm.open({
      title: 'Attendance QR',
      bodyHtml: `
        <div class="crm-qr">
          <div class="crm-qr__meta">
            <p class="crm-qr__name">${esc(slotName)}</p>
            <p class="crm-qr__when">${esc(sess.name || '')}</p>
            <p class="crm-qr__when">${esc(when)} · ${esc(where)}</p>
          </div>
          <div class="crm-qr__code">${qrSvg(m, 200)}</div>
          <p class="crm-qr__hint">Attendees scan this code to mark their attendance for this slot.</p>
          <div class="crm-qr__acts">
            <button class="cf-btn cf-btn--secondary" type="button" data-crm-qr="download">Download</button>
            <button class="cf-btn cf-btn--secondary" type="button" data-crm-qr="print">Print</button>
          </div>
        </div>`,
      confirmLabel: 'Done',
      hideCancel: true,
      over: true,
      onConfirm: unbind,
      onCancel: unbind,
    });
  }

  /* ---- `DOM-160` · Mark attendance ----------------------------------------
     Owner call 2026-11-11: *"at a time slot level there will be attendance
     management which again opens a panel with list of all registered users and
     admin can mark attendance directly."*

     THE THREE MARKS ARE THE SEED'S OWN VOCABULARY — `_ilt.seed.js` reports every
     past session as `{ registered, attended, partial, absent }`, so **Present ·
     Partial · Absent** is what this register already counts into. Inventing a
     two-state present/absent here would have made the panel unable to produce
     the numbers the rest of the product reads.

     🚩 THE REGISTER IS THE SEAT-HOLDERS, and only them. Somebody whose request
     is still waiting has no seat and cannot have attended; marking them would
     be registering them through the back door, at the one level that cannot
     see the capacity they would be taking. */
  let attSlotId = null;
  /* 🚩 THE REGISTER IS DRAFTED, THEN SAVED (owner call 2026-12-10: *"in
     attendance management panel we need to have a panel level save button so
     that the API call happens at the end when the admin has marked some
     attendance and does not happens live with each marking"*). Every mark —
     a row's check or cross, a bulk mark — lands here, on a copy of the slot's
     saved marks taken at open. Nothing reaches `iltWrite`, the cards or the
     Registered tab until *Save* (`saveAtt`); leaving with marks unsaved asks
     first (`requestCloseAtt`). This reverses the 2026-11-11 per-row commit
     (*"admin can mark attendance directly"*) — see the panel shell's note. */
  let attDraft = {};
  const attSaved = () => (attSlotId && iltDelta().att[attSlotId]) || {};
  /* Ids whose mark differs from what is saved — the one test for *anything to
     save* and for *anything to lose*. */
  const attChanged = () => {
    const saved = attSaved();
    return [...new Set(Object.keys(saved).concat(Object.keys(attDraft)))]
      .filter(id => (saved[id] || null) !== (attDraft[id] || null));
  };
  /* WHO IS TICKED in the register. Cleared on open and after a bulk mark — a
     selection that survived the action it enabled would leave the bar standing
     over rows that are already done. */
  const attSel = new Set();
  let attQuery = '';
  let attScope = new Set();
  /* THE ATTENDANCE PILL (owner call 2026-12-03: *"add another filter for
     attendance here"*) — `DOM-158` beside Course, multi-select over the three
     answers a row can show: Present · Absent · Not marked. No *Partial*: it
     has no control any more (§12.249). Reset on open, like the search. */
  let attMarkSel = new Set();
  const ATT_FILTER_OPTS = [['present', 'Present'], ['absent', 'Absent'], ['none', 'Not marked']];

  /* The register's own on-screen set, for the same reason `regVisible` exists. */
  const attVisible = sess => {
    const marks = attDraft;
    return narrowOf(registeredOn(sess), attQuery, attScope)
      .filter(p => !attMarkSel.size || attMarkSel.has(marks[p.employeeId] || 'none'));
  };

  const ATT_MARKS = [
    { key: 'present', label: 'Present', tone: 'success' },
    { key: 'partial', label: 'Partial', tone: 'warning' },
    { key: 'absent',  label: 'Absent',  tone: 'danger' },
  ];

  function openAttPanel(slotId) {
    const hit0 = slotById(slotId);
    /* No register on a cancelled session (2026-12-03) — the card and table
       draw no link, and a stray call does nothing either. */
    if (!hit0 || (hit0.sess && hit0.sess.cancelled)) { return; }
    attSlotId = slotId;
    attDraft = Object.assign({}, iltDelta().att[slotId] || {});
    attSel.clear();
    attQuery = '';
    attMarkSel = new Set();
    scopeSess = (slotById(slotId) || {}).sess || null;
    { const sc = activeScope(); attScope = new Set(sc && sc.initial ? sc.initial() : []); }
    attPage = 1;
    renderAttPanel();
    $('crmAttPanel').classList.add('is-open');
    $('crmAttPanel').setAttribute('aria-hidden', 'false');
    $('crmBackdrop').classList.add('is-open');
  }

  /* The X, the scrim and Cancel all come here. Unsaved marks ask first — the
     same `GLB-11` question and wording `CRS-03`'s draft *Discard* asks. */
  function requestCloseAtt() {
    if (!attSlotId || !attChanged().length || !window.LMSConfirm) { closeAttPanel(); return; }
    LMSConfirm.open({
      title: 'Discard Changes?',
      body: 'Attendance marked since this panel opened is not saved. Discarding now will lose it and cannot be undone.',
      confirmLabel: 'Discard changes',
      danger: true,
      /* Above the panel — `GLB-11`'s own layer sits under a `.overlay-panel`. */
      over: true,
      onConfirm: closeAttPanel,
    });
  }

  /* *Save* — the one write. Stamps the marker on what changed only, so a row
     nobody touched keeps the name of whoever marked it before. */
  function saveAtt() {
    if (!attSlotId) { return; }
    const changed = attChanged();
    if (!changed.length) { LMSToast.neutral('No changes detected — nothing to save.'); return; }
    const hit = slotById(attSlotId);
    confirmEarlierGaps(changed.filter(id => attDraft[id] === 'present'), hit && hit.sess, writeAtt);
  }
  function writeAtt() {
    const changed = attChanged();
    const d = iltDelta();
    d.att[attSlotId] = Object.assign({}, attDraft);
    stampMarkedBy(d, attSlotId, changed.filter(id => attDraft[id]), true);
    stampMarkedBy(d, attSlotId, changed.filter(id => !attDraft[id]), false);
    iltWrite(d);
    onChange();
    closeAttPanel();
    LMSToast.success('Attendance saved');
  }

  /* *Update attendance* on a FINALISED register (owner call 2026-12-10) —
     `GLB-19` over the panel: who, the mark it holds, the new mark (the other
     one, pre-picked) and a required reason. Writes on confirm, on its own —
     there is no draft on a finalised register. The reason is kept
     (`attWhy`) and read back in the Status cell's info tooltip. */
  function openAttUpdate(employeeId) {
    const hit = slotById(attSlotId);
    const slotId = attSlotId;
    if (!hit || !window.LMSConfirm) { return; }
    /* `cur` is empty on an unmarked row — it can be marked here too. */
    const cur = (iltDelta().att[slotId] || {})[employeeId] || null;
    const p = registeredOn(hit.sess).find(r => r.employeeId === employeeId) || { employeeId, name: employeeId };
    const LABEL = { present: 'Present', absent: 'Absent' };
    /* The other mark, pre-picked; nothing pre-picked on an unmarked row. */
    let pick = cur === 'present' ? 'absent' : cur === 'absent' ? 'present' : '';
    let reason = '';
    let tried = false;
    const radios = () => `<div class="csp-radio-group csp-radio-group--inline" role="radiogroup" aria-label="New attendance">
        ${['present', 'absent'].map(v => `
          <label class="csp-radio-row" data-crm-upd-mark="${v}">
            <span class="csp-radio-input${pick === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
            <input type="radio" name="crm-upd-mark" class="sds-sr-only" ${pick === v ? 'checked' : ''}>
            <span class="csp-radio-label">${LABEL[v]}</span>
          </label>`).join('')}
      </div>`;
    const bodyHtml = () => `
      <div class="crm-move crm-upd">
        <div class="cb-field">
          <p class="cb-field__label">Employee</p>
          ${window.LMSPeople ? LMSPeople.cell([{ name: p.name, title: p.department }], { sub: LMSPeople.code(p.employeeId) }) : esc(p.name)}
        </div>
        <div class="cb-field">
          <p class="cb-field__label">Current attendance</p>
          <p class="asn-static">${cur ? (LABEL[cur] || cur) : 'Not marked'}</p>
        </div>
        <div class="cb-field${tried && !pick ? ' has-error' : ''}">
          <p class="cb-field__label">New attendance<span class="cb-req">*</span></p>
          ${radios()}
          ${tried && !pick ? '<p class="cb-field__err">This is a required field</p>' : ''}
        </div>
        <div class="cb-field${tried && !reason.trim() ? ' has-error' : ''}">
          <label class="cb-field__label" for="crmUpdReason">Reason for update<span class="cb-req">*</span></label>
          <textarea class="sds-input sds-textarea${tried && !reason.trim() ? ' sds-input--error' : ''}" id="crmUpdReason"
                    rows="3" data-crm-upd="reason" placeholder="Why is this mark changing after finalising?">${esc(reason)}</textarea>
          ${tried && !reason.trim() ? '<p class="cb-field__err">This is a required field</p>' : ''}
        </div>
      </div>`;
    const paint = () => {
      const box = document.querySelector('.cf-modal .crm-upd');
      if (box) { box.outerHTML = bodyHtml(); }
    };
    const onClick = e => {
      const r = e.target && e.target.closest && e.target.closest('[data-crm-upd-mark]');
      if (r) { pick = r.getAttribute('data-crm-upd-mark'); paint(); }
    };
    const onInput = e => {
      if (e.target && e.target.matches && e.target.matches('[data-crm-upd="reason"]')) { reason = e.target.value; }
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('input', onInput, true);
    const unbind = () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('input', onInput, true);
    };
    LMSConfirm.open({
      title: 'Update Attendance',
      bodyHtml: bodyHtml(),
      confirmLabel: 'Update attendance',
      over: true,
      beforeConfirm: () => {
        if (pick && reason.trim()) { return true; }
        tried = true;
        paint();
        return false;
      },
      onConfirm: () => {
        unbind();
        if (pick === cur) { LMSToast.neutral('No changes detected — nothing to save.'); return; }
        const d = iltDelta();
        d.att[slotId] = Object.assign({}, d.att[slotId], { [employeeId]: pick });
        stampMarkedBy(d, slotId, [employeeId], true);
        d.attWhy = Object.assign({}, d.attWhy);
        d.attWhy[slotId] = Object.assign({}, d.attWhy[slotId], { [employeeId]: {
          from: cur ? (LABEL[cur] || cur) : 'Not marked', to: LABEL[pick], reason: reason.trim(), at: new Date().toISOString(),
          by: (window.LMS_ME && window.LMS_ME.name) || 'An admin' } });
        iltWrite(d);
        attDraft = Object.assign({}, d.att[slotId]);
        onChange();
        renderAttPanel();
        LMSToast.success('Attendance updated');
      },
      onCancel: unbind,
    });
  }

  function closeAttPanel() {
    attSlotId = null;
    attDraft = {};
    $('crmAttPanel').classList.remove('is-open');
    $('crmAttPanel').setAttribute('aria-hidden', 'true');
    $('crmBackdrop').classList.remove('is-open');
  }

  /* `D MMM YYYY · HH:MM – HH:MM`, built here rather than borrowed: `DOM-145`'s
     formatters are its own and this is one line of head text. */
  function slotWhenLabel(sl) {
    if (!sl.start) { return 'Date to be set'; }
    const d = new Date(sl.start);
    const hm = iso => {
      const x = new Date(iso);
      return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
    };
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()} · ${hm(sl.start)}${
      sl.end ? ` – ${hm(sl.end)}` : ''}`;
  }

  function renderAttPanel() {
    const hit = slotById(attSlotId);
    if (!hit) { return; }
    scopeSess = hit.sess;
    /* 🚩 TWO SETS, AND THE COUNT READS THE WRONG ONE ON PURPOSE. `all` is the
       whole register and `holders` is what the search and the course filter
       left on screen. *12 of 45 marked* has to stay a fact about the SLOT — a
       register is complete or it is not, and a progress line that moved every
       time somebody typed a name would make the one number this panel exists
       to drive unreadable. The count below it (*showing 3 of 45*) is where the
       narrowing is accounted for, which is also how an admin notices a filter
       they forgot. */
    const all = registeredOn(hit.sess);
    const holders = attVisible(hit.sess);
    const marks = attDraft;
    /* 🚩 FINALISED = READ-ONLY (owner call 2026-12-10: *"in attendance panel
       the attendance marked will be in disabled state with present or absent
       with a kebab mneu to update attendance where attendanc can be updated
       only with a mandatory reason field in a popup"*). No checkboxes, no bulk
       bar, no foot — a change is one row at a time through `openAttUpdate`,
       which writes on its own. Unmarked rows get the menu too (owner,
       same day: *"it will be there for unmarked people as well"*) — they
       stay unmarked until someone updates them, with a reason. */
    const fin = finalisedInfo(hit.sess);
    { const foot = $('crmAttFoot'); if (foot) { foot.hidden = !!fin; } }
    /* The foot's left note: how many rows Save would write. */
    { const n = attChanged().length;
      const note = $('crmAttNote');
      if (note) { note.textContent = n ? `${n} unsaved change${n === 1 ? '' : 's'}` : ''; } }
    const done = all.filter(p => marks[p.employeeId]).length;
    const narrowed = !!String(attQuery).trim() || (attScope.size > 0 && !!shownScope()) || attMarkSel.size > 0;

    $('crmAttTitle').textContent = hit.sess.name || 'Untitled session';
    $('crmAttSub').hidden = false;
    $('crmAttSub').textContent = slotWhenLabel(hit.slot);

    /* THE SAME TABLE THE OTHER PANEL DRAWS (owner call 2026-11-11: *"use sds
       table for this as well and a medium size panel"*). The register and the
       registration list are the same people answering two questions, and they
       were two different objects — a bordered table beside a hairline list.
       Now both are `.course-table`, so a learner's row looks the same whichever
       panel you opened, and Department arrives for free: a register is read
       aloud down a room, and *which team is this* is how you find the person
       who has not answered. */
    const restore = keepFocus('att', $('crmAttBody'));
    $('crmAttBody').innerHTML = `
      ${sharedBannerHtml(hit.sess)}
      ${fin ? `<div class="sds-alert sds-alert--infoBlue sds-alert--message" role="note">
          <span class="sds-alert__icon">${MSG_INFO_ICON}</span>
          <div class="sds-alert__body">
            <p class="sds-alert__text">${esc(finalisedNote(hit.sess))}. To change a mark, use Update attendance in the row's menu.</p>
          </div>
        </div>` : ''}
      ${/* 🚩 *ATTENDANCE MARKED x / y* AS A FIGURE (owner calls 2026-11-26:
           *"this is not needed as a header. have a attendance marked x/y kind
           of number here"*, then *"i mean like this"* pointing at `DOM-162`'s
           *Seats taken 8 / 8*). The same markup and classes — label over the
           number, the total in the lighter weight, no frame — so the two
           panels state a count one way. Replaces the *0 of 8 marked · showing
           8 of 8* row; the pager carries the on-screen count. */''}
      ${/* 🚩 A BOX OF THREE (owner call 2026-11-26: *"convert this into a box
           with 3 metrics, attendance marked for - present - absent"*) —
           `DOM-162`'s framed seat summary, so the two panels state their
           figures one way. *Partial* is a mark but not a figure here (it has
           no button of its own, §12.249); it counts toward *marked for*. */''}
      <div class="asn-seats crm-att__stat" aria-live="polite">
        <div class="asn-seats__stats">
          <div class="asn-stat">
            <span class="asn-stat__k">Attendance marked for</span>
            <span class="asn-stat__v">${done}<span class="asn-stat__of"> / ${all.length}</span></span>
          </div>
          <div class="asn-stat">
            <span class="asn-stat__k">Present</span>
            <span class="asn-stat__v">${all.filter(p => marks[p.employeeId] === 'present').length}</span>
          </div>
          <div class="asn-stat">
            <span class="asn-stat__k">Absent</span>
            <span class="asn-stat__v">${all.filter(p => marks[p.employeeId] === 'absent').length}</span>
          </div>
        </div>
      </div>

      ${all.length ? toolbarHtml('att', attQuery) : ''}

      ${holders.length ? `
        <div class="course-table crm-att__table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="Attendance register">
              ${/* 🚩 SELECTION, NOT A *MARK ALL* BUTTON (owner call 2026-11-11:
                   *"dont have this, add bulk action to this table to mark these
                   in bulk"*).
                   -------------------------------------------------------
                   *Mark all present* was one bulk with one verb over one scope,
                   and both halves of that were too narrow: it could not mark a
                   row absent, and it could not act on SOME of the register — a
                   trainer reading a room marks the twelve who came and then the
                   three who did not, which is two bulks over two selections.
                   🚩 It also made this table the only one in the product with
                   its own bulk idiom. `DOM-72`'s strip is what every listing
                   uses, it already carries the count, the *Select all* and the
                   dismiss, and selecting rows is a gesture the admin brought
                   with them from the roster tab next door.
                   🚩 AND IT RESTORES *MARK ALL ABSENT* SAFELY. The old button
                   deliberately had no inverse because one misclick would have
                   wiped a finished register; behind a selection the scope is
                   explicit and visible, so the dangerous version is the one
                   that acted on everything without being asked. */''}
              ${/* Same reasoning as the registration table's — see `REG_COLUMNS`.
                   160 was the split button's two halves plus the cell's padding
                   and is kept for the pair: two 32px squares need 96, but a
                   *Partial* tag beside them needs the rest;
                   the register is the longest list in either panel, so a column
                   sized by guesswork here is the one most visible. */''}
              ${/* 🚩 SIZED TO WHAT IS IN IT (owner call 2026-11-26: *"name this only
                   attendance and fix column width"*). The pair is 32 + 8 + 32,
                   plus 24 padding and the 1px rail = 97 → 104 on the grid,
                   which also fits the *Attendance* header. Only when a row on
                   screen carries a *Partial* tag beside the pair does it widen
                   to 176 — otherwise every row paid for a tag it never drew. */''}
              <colgroup>
                ${/* NO DEPARTMENT COLUMN (owner call 2026-12-03: *"remove
                     department column from the table"*) — the registration
                     table dropped it on 2026-11-27; the register follows. */''}
                ${fin ? '' : `<col style="width:${PANEL_CHECK_W}px">`}<col>${
                  /* Course, when the panel is scoped (2026-11-26: *"have a course column here as well"*). */
                  shownScope() ? '<col style="width:200px">' : ''}<col style="width:140px">${
                  /* Finalised: the pair plus the row ⋮ — 24 + 8 + 24 + 8 + 24, padding and rail → 120. */
                  `<col style="width:${fin ? 120 : 104}px">`}
              </colgroup>
              <thead><tr>
                ${fin ? '' : `<th class="course-table__cell--check">
                  <input type="checkbox" class="course-table__checkbox" data-crm-att-allsel
                         aria-label="Select everyone on this register"
                         ${attSel.size === holders.length && holders.length ? 'checked' : ''}></th>`}
                <th>Employee</th>${shownScope() ? '<th>Course</th>' : ''}
                <th>Status</th>
                <th class="course-table__cell--actions">Attendance</th>
              </tr></thead>
              <tbody>
                ${(pagerOk() ? LMSPager.slice(holders, attPage, attSize) : holders).map(p => {
                  const at = marks[p.employeeId] || null;
                  const on = attSel.has(p.employeeId);
                  return `
                    <tr class="${[at && 'is-marked', on && 'course-table__row--selected'].filter(Boolean).join(' ')}">
                      ${fin ? '' : `<td class="course-table__cell--check">
                        <input type="checkbox" class="course-table__checkbox" data-crm-att-sel="${esc(p.employeeId)}"
                               ${on ? 'checked' : ''} aria-label="Select ${esc(p.name)}"></td>`}
                      <td>${personCellHtml(p, 'Registered')}</td>
                      ${shownScope() ? `<td>${courseCellHtml(p)}</td>` : ''}
                      ${/* 🚩 STATUS (owner call 2026-11-27: *"have a status column
                           here to say Not marked, present, absent and on present
                           and absent have a info icon to show tooltip to say
                           marked by a person or employee"*). The mark as a tag —
                           Present green, Absent red, Partial amber (its tag moved
                           here from the button cell) — or *Not marked* in grey
                           text; a marked row carries an info icon naming who
                           marked it (`markedByOf`). */''}
                      <td>${at ? (() => {
                        const META = { present: ['Present', 'success'], absent: ['Absent', 'danger'], partial: ['Partial', 'warning'] };
                        const [lbl, tone] = META[at] || [at, 'neutral'];
                        const by = markedByOf(attSlotId, p.employeeId, hit.sess);
                        const upd = (iltDelta().attWhy[attSlotId] || {})[p.employeeId];
                        const tip = upd
                          ? `Updated by ${upd.by} from ${upd.from} to ${upd.to}. Reason: ${upd.reason}`
                          : by === 'self' ? 'Marked by the employee (self check-in)' : `Marked by ${by}`;
                        return `<span class="crm-att__state"><span class="course-table__status" data-tone="${tone}">${lbl}</span>${
                          window.LMSSettingsFields && LMSSettingsFields.infoDot ? LMSSettingsFields.infoDot(tip)
                            : `<span class="lms-info-dot" tabindex="0" role="note" aria-label="${esc(tip)}" data-tooltip="${esc(tip)}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span>`}</span>`;
                      })() : '<span class="crm-att__none">Not marked</span>'}</td>
                      ${/* 🚩 A CHECK AND A CROSS (owner call 2026-11-11: *"in the
                           actions have check and cross button to mark present
                           or absent. when check is clicked, it becomes green
                           filled with check and cross becomes disabled. and for
                           cross vice versa"*) — the THIRD shape this cell has
                           had in a day, after three segments and a split.
                           -------------------------------------------------
                           The split was right that *present* is the common
                           answer and wrong about what that costs the other one:
                           *absent* sat behind a caret, two presses and a menu
                           away, on a register where it is the SECOND most
                           common answer and the one a trainer is hunting for.
                           Two targets, one press each, and the pair reads down
                           the column as green and red — the thing every earlier
                           version was trying to keep.
                           It is `[SDS: Button] Approve Reject` by anatomy: two
                           icon-only 32px squares, 24px glyphs, radius 2.
                           🚩 THE OTHER HALF IS `aria-disabled`, NOT `disabled`.
                           The owner asked for it disabled and it is — greyed,
                           inert, announced as unavailable. But a truly disabled
                           button swallows hover, and this one has to be able to
                           say WHY: the way to change a mark is to press the lit
                           one again, which clears it and gives both back. That
                           rule (`setMark`: the held mark clears) is unchanged
                           and is the only route back to *not yet marked*.
                           🚩 *Partial* HAS NO BUTTON HERE. It is still a mark —
                           the seed counts it and the bulk bar's menu still sets
                           it — so a row carrying it says so in a tag and leaves
                           both buttons live. Whether it survives at all is
                           §12.249. */''}
                      <td class="course-table__cell--actions">
                        <span class="crm-att__pair" role="group" aria-label="Attendance for ${esc(p.name)}">
                          ${[
                            { key: 'present', other: 'absent', cls: 'yes', verb: 'present',
                              icon: '<path d="m5 13 4 4L19 7"/>' },
                            { key: 'absent', other: 'present', cls: 'no', verb: 'absent',
                              icon: '<path d="M6 6l12 12M18 6 6 18"/>' },
                          ].map(b => {
                            const on = at === b.key;
                            const off = at === b.other;
                            /* Finalised: both halves `aria-disabled`, the held
                               mark keeps its place in a disabled face. */
                            return `<button class="crm-att__btn crm-att__btn--${b.cls}${on ? ' is-on' : ''}${off ? ' is-off' : ''}${fin ? ' is-locked' : ''}"
                                    type="button" data-crm-att="${b.key}" data-id="${esc(p.employeeId)}"
                                    aria-pressed="${on}"${off || fin ? ' aria-disabled="true"' : ''}
                                    aria-label="Mark ${esc(p.name)} ${b.verb}"
                                    data-tooltip="${fin ? 'Attendance is finalised'
                                      : on ? 'Clear this mark'
                                      : off ? `Marked ${b.other}. Clear that mark to change it.`
                                      : `Mark ${b.verb}`}">
                              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                   stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                                   aria-hidden="true">${b.icon}</svg>
                            </button>`;
                          }).join('')}
                          ${/* Every row, marked or not (owner call 2026-12-10: *"it
                               will be there for unmarked people as well"*). */''}
                          ${!fin ? '' : `<button class="sds-btn-icon sds-btn-icon--s" type="button" data-crm-att-menu="${esc(p.employeeId)}"
                                       aria-label="More actions for ${esc(p.name)}" aria-haspopup="menu"
                                       data-tooltip="More actions">${KEBAB}</button>`}
                        </span>
                      </td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          ${pagerOk() ? LMSPager.html({ page: attPage, pageSize: attSize, total: holders.length,
                                        prefix: 'attpg', noun: holders.length === 1 ? 'learner' : 'learners' }) : ''}
          ${attSel.size ? `
            <div class="bulk-action-bar" role="region" aria-live="polite">
              <span class="bab-count"><strong>${attSel.size}</strong>/${holders.length} Learners</span>
              ${attSel.size < holders.length
                ? '<button class="cf-btn cf-btn--inverse-tertiary bab-selectall" type="button" data-crm-att-selall>Select all</button>'
                : ''}
              <span class="bab-spacer"></span>
              ${/* 🚩 A SPLIT, LIKE THE ROW'S (owner call 2026-11-11: *"use menu
                   button in bulk action as well"*). Three flat verbs was the
                   first build's answer — *a bulk bar is already a mode, and
                   burying two of three actions inside it is a second level of
                   indirection* — and that reasoning ignored the thing the row
                   had already settled one column away: the three marks are not
                   EQUAL. *Mark present* is the answer nine times in ten here
                   too, and three same-weight buttons on the strip made the bar
                   read as a choice where it is really one action with
                   exceptions. It also makes the two controls match: whatever an
                   admin learns on a row now works on the bar. */''}
              <span class="bab-split">
                <button class="cf-btn cf-btn--inverse-primary bab-split__main" type="button"
                        data-crm-att-bulk="present">Mark present</button>
                <button class="cf-btn cf-btn--inverse-primary bab-split__more" type="button"
                        data-crm-att-bulkmore aria-haspopup="menu" aria-expanded="false"
                        aria-label="Other attendance marks for the selection">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                       stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"
                       aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
              </span>
              <button class="bab-x" type="button" data-crm-att-clearsel aria-label="Clear selection"
                      data-tooltip="Clear selection">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18 18 6"/></svg>
              </button>
            </div>` : ''}
        </div>`
      : narrowed
        ? `<p class="crm-reg__none">Nobody on this register matches the search and filters above.</p>`
        : `<p class="crm-reg__none">Nobody holds a seat on this session yet, so there is no register to mark.
           Approve a request from the session's capacity to start one.</p>`}`;
    if (window.LMSTooltip && LMSTooltip.markTruncated) {
      LMSTooltip.markTruncated($('crmAttBody'), '.course-table__contributor-name, .lms-people__sub, .crm-reg__trunc');
    }
    if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind($('crmAttBody')); }
    mountPills('att', attScope, next => {
      attScope = next;
      attPage = 1;
      attSel.clear();
      renderAttPanel();
    }, [{
      key: 'mark', label: 'Attendance',
      options: () => ATT_FILTER_OPTS,
      value: () => new Set(attMarkSel),
      apply: next => { attMarkSel = next; attPage = 1; attSel.clear(); renderAttPanel(); },
    }]);
    restore();
  }

  /* `openMarkMenu` IS GONE (2026-11-11) with the caret that opened it — the row
     is a check and a cross now, and *Clear mark* is the lit button pressed
     again. The bulk bar's menu is its own inline call and is untouched. */
  /* 🚩 EARLIER ITEMS NOT DONE (owner call 2026-12-15: *"only for this user, add
     a popup when marking attendance saying — [Name] hasn't completed [n]
     earlier items in [Course]. Their attendance will count, but they still need
     to finish those items to complete the course. — with confirm cancel
     buttons"*). Asked on a PRESENT mark only: an absence counts for nothing, so
     there is nothing to warn about. One learner by owner call, with a seeded
     count — this preview holds no per-item progress to compute it from. §12.327. */
  /* 🚩 EARLIER ITEMS NOT DONE: ASKED ON SAVE (owner calls 2026-12-15). First
     *"add a popup when marking attendance"* for one learner; then *"the popup
     that we added should only show up on save … enable this for all for this
     slot so that we can simulate bulk popup as well"*, with the copy for one
     and for several. Seeded as the ITEMS, not a count: the one-learner dialog
     lists them and *n* is the list's length. Both are real `crs_1` outline
     nodes that sit before its ILT events. §12.327. */
  /* 🚩 PER LEARNER, FOUR OF THEM (owner call 2026-12-15: *"add the logic for
     3-4 users that have not completed the prerequisites so that in the popup i
     can see multiple user scenario as well"*). It replaces the whole-session
     switch (`GAP_SESSIONS`, `ilts_009`). On `ilts_006`'s six these four have
     gaps and Zoya Khan and Rahul Menon do not, so a save can ask about one,
     some or none. `ilts_009` holds exactly these four, so it still shows the
     everyone case. Counts differ so the one-learner sentence varies. Every ref
     is a `crs_1` outline node before its ILT events. */
  const EARLIER_GAPS = {
    emp_012: [{ ref: 'obj_045' }, { ref: 'obj_043' }],                     // Budi Santoso · 2
    emp_024: [{ ref: 'obj_043' }],                                         // Isha Kapoor · 1
    emp_010: [{ ref: 'obj_031' }, { ref: 'obj_045' }, { ref: 'obj_043' }], // Daniel Tan · 3
    emp_019: [{ ref: 'obj_013' }, { ref: 'obj_043' }],                     // Joseph Abraham · 2
  };
  function gapsOf(id) { return EARLIER_GAPS[id] || null; }
  const INFO_16 = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  function courseNameOf(id) {
    try {
      const sc = activeScope();
      const names = new Map((sc.options() || []).map(([v, l]) => [v, l]));
      const mine = (sc.memberOf(id) || []).map(v => names.get(v) || v);
      if (mine.length) { return mine[0]; }
    } catch (e) { /* no scope on this host */ }
    return 'this course';
  }
  /* Asked on SAVE, for the learners this save turns PRESENT who have gaps.
     Cancel keeps the panel open with every draft mark as it was. */
  function confirmEarlierGaps(ids, sess, go) {
    const who = ids.filter(id => gapsOf(id, sess));
    if (!who.length || !window.LMSConfirm) { go(); return; }
    const people = sess ? iltPeople(sess) : [];
    const person = id => people.find(r => r.employeeId === id) || { employeeId: id, name: id };
    const course = courseNameOf(who[0]);
    const NOTE = `<div class="sds-alert sds-alert--info cf-note" role="note">
          <span class="sds-alert__icon">${INFO_16}</span>
          <p class="sds-alert__text">Their attendance will count, but they still need to finish those items to complete the course.</p>
        </div>`;
    /* 🚩 NO ITEM LIST (owner call 2026-12-15: *"just remove this in the popup
       and keep the top copy and the banner. for bulk, show the avatar group
       with all name list on hover"*). One learner: the sentence and the note.
       Several: the sentence, then `GLB-34`'s avatar group, whose hover card
       lists every name (it replaces the *View names* link in the owner's copy
       table, which the same call superseded). */
    let bodyHtml;
    if (who.length === 1) {
      const n = gapsOf(who[0], sess).length;
      bodyHtml = `
        <p class="cf-lead cf-lead--m"><strong>${esc(person(who[0]).name)}</strong> hasn\u2019t completed ${n} earlier
          ${n === 1 ? 'item' : 'items'} in <strong>${esc(course)}</strong>.</p>
        ${NOTE}`;
    } else {
      const faces = window.LMSPeople
        ? LMSPeople.cell(who.map(id => { const p = person(id); return { id, name: p.name }; }),
            /* 32px faces (owner call 2026-12-15: *"make them 32px"*). */
            { label: 'Employees', max: 5, size: 32 })
        : '';
      /* Faces FIRST (owner call 2026-12-15: *"place this above the text"*). */
      bodyHtml = `
        ${faces ? `<div class="cf-faces">${faces}</div>` : ''}
        <p class="cf-lead cf-lead--m"><strong>${who.length} employees</strong> you\u2019re marking Present haven\u2019t
          completed earlier items in <strong>${esc(course)}</strong>.</p>
        ${NOTE}`;
    }
    LMSConfirm.open({
      title: 'Save Attendance Changes?',
      bodyHtml,
      confirmLabel: 'Save',
      cancelLabel: 'Cancel',
      over: true,
      onConfirm: go,
    });
  }

  function setMark(employeeId, mark) {
    const hit = slotById(attSlotId);
    if (!hit) { return; }
    const cur = attDraft;
    /* Pressing the mark a person already has CLEARS it — the only way back to
       *not yet marked*, which is a real third state and not the same as absent.
       An admin who ticks the wrong row has to be able to undo it to unanswered
       rather than being forced to pick one of three wrong answers. */
    if (!mark || cur[employeeId] === mark) { delete cur[employeeId]; } else { cur[employeeId] = mark; }
    /* Draft only (2026-12-10) — `saveAtt` writes and stamps. */
    renderAttPanel();
  }

  /* 🚩 THE SCOPE IS THE SELECTION, which is what replaced *Mark all present*.
     See the table's own note: one verb over everything could not mark a row
     absent and could not act on part of a room, and a trainer reading a register
     does both. */
  function markAll(mark) {
    const hit = slotById(attSlotId);
    if (!hit || !attSel.size) { return; }
    attSel.forEach(id => { attDraft[id] = mark; });
    /* The bar goes with the action it enabled — left standing it would be
       offering to re-mark rows that are already done.
       🚩 NO TOAST (2026-12-10): nothing has been written yet, and a toast
       saying *marked present* before Save would report a save that has not
       happened. The rows and the foot's *N unsaved changes* say it. */
    attSel.clear();
    renderAttPanel();
  }

  /* The registration table's bulk, built on the single-row writer so one
     approval and twenty approvals cannot diverge. */
  function setRegStates(ids, act) {
    if (!regSessionId || !ids.length) { return; }
    const state = act === 'approve' ? 'registered' : act === 'reject' ? 'rejected' : 'released';
    const d = iltDelta();
    const cur = Object.assign({}, d.reg[regSessionId]);
    ids.forEach(id => { cur[id] = state; });
    d.reg[regSessionId] = cur;
    if (state === 'registered') { stampBy(d, regSessionId, ids); }
    iltWrite(d);
    regSel.clear();
    renderRegPanel();
    onChange();
    const verb = state === 'registered' ? 'registered'
               : state === 'rejected' && regSeg !== 'waitlisted' ? 'declined' : 'removed';
    LMSToast.show(`${ids.length} learner${ids.length === 1 ? '' : 's'} ${verb}.`);
  }


  /* ---- The panels' own DOM --------------------------------------------------
     Built once, on `init()`, and appended to `<body>`. The shell is the
     `.overlay-panel` + `.filter-panel__*` anatomy every panel in this product
     uses, so these two are the same object as `DOM-152` and `DOM-153` beside
     them on `CRS-10`.

     🚩 THE ATTENDANCE PANEL HAS ONE SINCE 2026-12-10 (owner call — marks are
     drafted and *Save* writes them; see `attDraft`). What follows is still
     true of the REGISTRATIONS panel.
     🚩 NEITHER HAS A FOOTER. Both commit per ROW — the owner's *"admin can
     approve directly"* and *"admin can mark attendance directly"* — so there is
     nothing left to apply and the X is the only way out they need. It is the
     opposite call from `DOM-75`'s draft-then-apply, and for the opposite
     reason: a filter's ticks are one compound question, these are many
     independent ones.

     🚩 THE BACKDROP IS SHARED WITH THE HOST WHERE THE HOST HAS ONE. `CRS-10`
     already paints `#crmBackdrop` behind four other panels, and two stacked
     backdrops would double the scrim. So `init()` ADOPTS an existing
     `#crmBackdrop` and only mints one when the page has none — which is what
     lets `ILT-03` carry no panel furniture at all. */
  const PANEL_HTML = `
    <aside class="overlay-panel crm-reg-panel" id="crmRegPanel" aria-label="Manage registrations" aria-hidden="true">
      <div class="filter-panel__head crm-act__head-bar">
        <span class="crm-act__who">
          <span class="filter-panel__title" id="crmRegTitle">Registrations</span>
          <span class="crm-act__sub" id="crmRegSub"></span>
        </span>
        <button class="course-listing__icon-btn" id="crmRegClose" aria-label="Close" style="border:none;background:none">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </div>
      <div class="filter-panel__body" id="crmRegBody"></div>
    </aside>

    <aside class="overlay-panel crm-att-panel" id="crmAttPanel" aria-label="Mark attendance" aria-hidden="true">
      <div class="filter-panel__head crm-act__head-bar">
        <span class="crm-act__who">
          <span class="filter-panel__title" id="crmAttTitle">Attendance</span>
          <span class="crm-act__sub" id="crmAttSub"></span>
        </span>
        <button class="course-listing__icon-btn" id="crmAttClose" aria-label="Close" style="border:none;background:none">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </div>
      <div class="filter-panel__body" id="crmAttBody"></div>
      ${/* 🚩 THE REGISTER HAS A FOOT NOW (owner call 2026-12-10, see
           `attDraft`). Count on the left, Cancel and Save on the right — the
           panel rule since `DOM-162`'s foot the same day. */''}
      <div class="filter-panel__footer" id="crmAttFoot">
        <span class="au-foot__note" id="crmAttNote" aria-live="polite"></span>
        <div class="filter-panel__footer-actions">
          <button class="cf-btn cf-btn--secondary" type="button" id="crmAttCancel">Cancel</button>
          <button class="cf-btn cf-btn--primary" type="button" id="crmAttSave">Save</button>
        </div>
      </div>
    </aside>`;

  let built = false;

  function build() {
    if (built) { return; }
    built = true;
    if (!$('crmBackdrop')) {
      const bd = document.createElement('div');
      bd.className = 'csp-backdrop';
      bd.id = 'crmBackdrop';
      document.body.appendChild(bd);
    }
    const wrap = document.createElement('div');
    wrap.innerHTML = PANEL_HTML;
    while (wrap.firstElementChild) { document.body.appendChild(wrap.firstElementChild); }
    bindPanels();
  }

  function bindPanels() {
    /* The scrim closes whatever this module has open. A host with its own
       panels keeps its own backdrop handler; both run, each closing its own. */
    $('crmBackdrop').addEventListener('click', () => {
      /* The move panel rides on this dim (`ownBackdrop: false`), so a click on
         it closes that too. */
      if (window.LMSAssignSession && LMSAssignSession.isOpen()) { LMSAssignSession.close(); }
      closeRegPanel(); requestCloseAtt();
    });

    $('crmRegClose').addEventListener('click', closeRegPanel);

    /* 🚩 `input`, DELEGATED, AND IT HAS TO BE BOTH. The field is rebuilt on
       every keystroke, so a listener bound to the element would be bound to the
       element that is about to be replaced; and `change` on a text field fires
       on blur, which is not a search. `keepFocus` puts the caret back. */
    const onFind = e => {
      const box = e.target.closest && e.target.closest('[data-iltr-find]');
      if (!box) { return; }
      if (box.getAttribute('data-iltr-find') === 'reg') {
        regQuery = box.value;
        regPage = 1;
        regSel.clear();
        renderRegPanel();
      } else {
        attQuery = box.value;
        attPage = 1;
        attSel.clear();
        renderAttPanel();
      }
    };
    $('crmRegBody').addEventListener('input', onFind);
    $('crmAttBody').addEventListener('input', onFind);

    /* `DOM-71`'s rows-per-page select, both panels. */
    $('crmRegBody').addEventListener('change', e => {
      if (e.target.matches && e.target.matches('[data-regpg-size]')) { regSize = Number(e.target.value) || 10; regPage = 1; renderRegPanel(); }
    });
    $('crmAttBody').addEventListener('change', e => {
      if (e.target.matches && e.target.matches('[data-attpg-size]')) { attSize = Number(e.target.value) || 10; attPage = 1; renderAttPanel(); }
    });
    $('crmRegBody').addEventListener('change', e => {
      const one = e.target.closest && e.target.closest('[data-crm-reg-sel]');
      if (one) {
        const id = one.getAttribute('data-crm-reg-sel');
        if (one.checked) { regSel.add(id); } else { regSel.delete(id); }
        renderRegPanel();
        return;
      }
      const all = e.target.closest && e.target.closest('[data-crm-reg-allsel]');
      if (all) {
        const sess = batchById(regSessionId);
        regSel.clear();
        if (all.checked) { regVisible(sess).forEach(p => regSel.add(p.employeeId)); }
        renderRegPanel();
      }
    });

    $('crmRegBody').addEventListener('click', e => {
      if (pagerOk() && regSessionId) {
        const sess = batchById(regSessionId);
        const total = regVisible(sess).length;
        const next = LMSPager.pageFrom(e.target, 'regpg', regPage, total, regSize);
        if (next != null) { if (next !== regPage) { regPage = next; renderRegPanel(); } return; }
      }
      const sg = e.target.closest && e.target.closest('[data-crm-regseg]');
      if (sg) {
        regSeg = sg.getAttribute('data-crm-regseg');
        regPage = 1;
        /* 🚩 THE SELECTION DOES NOT FOLLOW THE SEGMENT — see `regSel`. */
        regSel.clear();
        renderRegPanel();
        return;
      }
      if (e.target.closest && e.target.closest('[data-crm-reg-clearsel]')) { regSel.clear(); renderRegPanel(); return; }
      if (e.target.closest && e.target.closest('[data-crm-reg-selall]')) {
        const sess = batchById(regSessionId);
        regVisible(sess).forEach(p => regSel.add(p.employeeId));
        renderRegPanel();
        return;
      }
      const bulk = e.target.closest && e.target.closest('[data-crm-reg-bulk]');
      if (bulk) {
        const ba = bulk.getAttribute('data-crm-reg-bulk');
        /* On the waitlist, *Offer seat* offers (2026-11-26) — it does not seat. */
        if (ba === 'approve' && regSeg === 'waitlisted') { setOffers([...regSel], true); return; }
        if (ba === 'move') { openMove([...regSel]); return; }
        if (ba === 'assign') { openMove([...regSel], 'assign'); return; }
        if (ba === 'reject' || ba === 'release') {
          const ids = [...regSel];
          askReason(ids, ba, reason => {
            noteReasons(ids, ba === 'reject' ? 'rejected' : 'released', reason);
            setRegStates(ids, ba);
          });
          return;
        }
        setRegStates([...regSel], ba);
        return;
      }
      if (e.target.closest && e.target.closest('[data-crm-overcap-x]')) {
        overCapDismissed.add(regSessionId); renderRegPanel(); return;
      }
      if (e.target.closest && e.target.closest('[data-iltr-import]')) {
        if (window.LMSToast) { LMSToast.show('Redirecting to import center…'); }
        return;
      }
      const rm = e.target.closest && e.target.closest('[data-crm-row-menu]');
      if (rm && window.LMSMenu) {
        const id = rm.getAttribute('data-crm-row-menu');
        const p = pool().find(r => r.employeeId === id) || { employeeId: id };
        LMSMenu.open(rm, rowMenuItems(p, regSeg), v => {
          if (v === 'move') { openMove([id]); }
          if (v === 'assign') { openMove([id], 'assign'); }
          if (v === 'offer') { setOffers([id], true); }
          if (v === 'revoke') { setOffers([id], false); }
          if (v === 'remove') {
            askReason([id], 'reject', reason => {
              noteReasons([id], 'rejected', reason);
              setRegState(id, 'rejected');
            });
          }
          if (v === 'release') {
            askReason([id], 'release', reason => {
              noteReasons([id], 'released', reason);
              setRegState(id, 'released');
            });
          }
        });
        return;
      }
      const btn = e.target.closest && e.target.closest('[data-crm-reg]');
      if (!btn) { return; }
      const act = btn.getAttribute('data-crm-reg');
      if (act === 'approve' && regSeg === 'waitlisted') { setOffers([btn.getAttribute('data-id')], true); return; }
      if (act === 'revoke') { setOffers([btn.getAttribute('data-id')], false); return; }
      if (act === 'register') {
        const id = btn.getAttribute('data-id');
        const d = iltDelta();
        if (offerOf(id)) { d.offer[regSessionId] = Object.assign({}, d.offer[regSessionId], { [id]: null }); iltWrite(d); }
        setRegState(id, 'registered');
        return;
      }
      if (act === 'reject' || act === 'release') {
        const id = btn.getAttribute('data-id');
        askReason([id], act, reason => {
          const st = act === 'reject' ? 'rejected' : 'released';
          noteReasons([id], st, reason);
          setRegState(id, st);
        });
        return;
      }
      setRegState(btn.getAttribute('data-id'),
        act === 'approve' ? 'registered' : act === 'reject' ? 'rejected' : 'released');
    });

    $('crmAttClose').addEventListener('click', requestCloseAtt);
    $('crmAttCancel').addEventListener('click', requestCloseAtt);
    $('crmAttSave').addEventListener('click', saveAtt);
    $('crmAttBody').addEventListener('change', e => {
      const one = e.target.closest && e.target.closest('[data-crm-att-sel]');
      if (one) {
        const id = one.getAttribute('data-crm-att-sel');
        if (one.checked) { attSel.add(id); } else { attSel.delete(id); }
        renderAttPanel();
        return;
      }
      const all = e.target.closest && e.target.closest('[data-crm-att-allsel]');
      if (all) {
        const hit = slotById(attSlotId);
        attSel.clear();
        if (all.checked && hit) { attVisible(hit.sess).forEach(p => attSel.add(p.employeeId)); }
        renderAttPanel();
      }
    });

    $('crmAttBody').addEventListener('click', e => {
      if (pagerOk() && attSlotId) {
        const hit = slotById(attSlotId);
        const total = hit ? attVisible(hit.sess).length : 0;
        const next = LMSPager.pageFrom(e.target, 'attpg', attPage, total, attSize);
        if (next != null) { if (next !== attPage) { attPage = next; renderAttPanel(); } return; }
      }
      if (e.target.closest && e.target.closest('[data-crm-att-clearsel]')) { attSel.clear(); renderAttPanel(); return; }
      if (e.target.closest && e.target.closest('[data-crm-att-selall]')) {
        const hit = slotById(attSlotId);
        if (hit) { attVisible(hit.sess).forEach(p => attSel.add(p.employeeId)); }
        renderAttPanel();
        return;
      }
      const bulkMore = e.target.closest && e.target.closest('[data-crm-att-bulkmore]');
      if (bulkMore) {
        /* The two the primary is not, and nothing else — there is no *clear* on a
           bulk, because unmarking a selection is not a thing anybody sets out to
           do; the row's own menu is where a mis-click is undone. */
        LMSMenu.open(bulkMore, ATT_MARKS.filter(m => m.key !== 'present')
          .map(m => ({ value: m.key, label: `Mark ${m.label.toLowerCase()}` })), v => markAll(v));
        return;
      }
      const bulk = e.target.closest && e.target.closest('[data-crm-att-bulk]');
      if (bulk) { markAll(bulk.getAttribute('data-crm-att-bulk')); return; }
      /* The caret FIRST — it sits inside the same split as the primary, and the
         primary's hook would otherwise swallow a click meant for the menu. */
      const attMenu = e.target.closest && e.target.closest('[data-crm-att-menu]');
      if (attMenu && window.LMSMenu) {
        const id = attMenu.getAttribute('data-crm-att-menu');
        LMSMenu.open(attMenu, [{ value: 'update', label: 'Update attendance' }], v => {
          if (v === 'update') { openAttUpdate(id); }
        });
        return;
      }
      const btn = e.target.closest && e.target.closest('[data-crm-att]');
      /* The greyed half is `aria-disabled`, so it still receives the click —
         and must do nothing with it. See the cell's note. */
      if (btn && btn.getAttribute('aria-disabled') === 'true') { return; }
      if (btn) { setMark(btn.getAttribute('data-id'), btn.getAttribute('data-crm-att')); }
    });

  }

  /* ---- The API -------------------------------------------------------------
     `init` is idempotent on the DOM and re-pointable on the seams: a host that
     swaps what the pool means (nothing does yet) re-inits rather than reaching
     in. The read-only accessors are what a host's own surface needs to DRAW a
     card — the capacity chip's number, the waiting count, a slot's progress —
     and they are the same functions the panels use, so a card and the panel it
     opens cannot disagree. */
  function init(opts) {
    host = Object.assign({}, host, opts || {});
    build();
    return api;
  }

  /* REGISTER PEOPLE ON A SESSION FROM OUTSIDE THE PANEL (2026-11-23, `ILT-03`'s
     Assign learners). The same write `setRegState` makes for one person,
     for a list, so a host never touches `lms.ilt.roster.v1` itself — the key
     and its shape stay this module's. Returns who was newly seated and who
     already held a seat, so the host's toast can say both. Over capacity is
     allowed: admin assignment always seats (the Capacity field's own rule). */
  function register(sessionId, employeeIds) {
    const sess = batchById(sessionId);
    const already = new Set(sess ? registeredOn(sess).map(p => p.employeeId) : []);
    const d = iltDelta();
    d.reg[sessionId] = Object.assign({}, d.reg[sessionId]);
    const added = [];
    const skipped = [];
    (employeeIds || []).forEach(id => {
      if (already.has(id)) { skipped.push(id); return; }
      d.reg[sessionId][id] = 'registered';
      added.push(id);
    });
    stampBy(d, sessionId, added);
    iltWrite(d);
    onChange();
    return { added, skipped };
  }

  /* RELEASE PEOPLE FROM A SESSION BECAUSE THEY MOVED (2026-11-26) — `DOM-162`'s
     Assign session moves anyone already on another batch of the event. The
     same closed *Moved* row `openMove` leaves, tooltip naming where they
     went. */
  function release(sessionId, employeeIds, movedTo) {
    if (!sessionId || !(employeeIds || []).length) { return; }
    const d = iltDelta();
    d.reg[sessionId] = Object.assign({}, d.reg[sessionId]);
    d.why[sessionId] = Object.assign({}, d.why[sessionId]);
    const at = new Date().toISOString();
    employeeIds.forEach(id => {
      d.reg[sessionId][id] = 'released';
      d.why[sessionId][id] = { state: 'released', reason: '', at, from: 'registered', moved: movedTo || 'another session' };
    });
    iltWrite(d);
    onChange();
  }

  const api = {
    init,
    register,
    release,
    people: iltPeople,
    registeredOn,
    waitlistedOn,
    pendingOn,
    attendanceOf,
    openRegistrations: openRegPanel,
    openAttendance: openAttPanel,
    openQr,
    /* Finalised attendance (2026-12-10) — the session card and its ⋮ ask here. */
    session: id => batchById(id),
    isFinalised,
    finalisedNote,
    confirmFinalise,
    close() { closeRegPanel(); closeAttPanel(); },
  };
  return api;
})();
