/* =============================================================================
   CRS-10 · Course management
   -----------------------------------------------------------------------------
   `[Figma qQgKJmYhSgDt0UUZdRoMWW 474-35237]`, owner call 2026-09-30.

   WHAT THIS PAGE IS FOR, and why it is not a tab of `CRS-03`: the builder answers
   *what is this course*, and this answers *who is on it and how are they doing*.
   They are different jobs on different days — one is authoring, the other is
   administration — and the listing now opens THIS, with *Edit Course* as the way
   on to the builder. Before today a course title opened the learner preview in a
   new tab, which answered neither question.

   FOUR TABS, ONE REAL. Insights, Evaluations and ILT Management are drawn
   disabled. Drawing them rather than omitting them is the point: the row is the
   shape of the surface, and a tab that appears later would move every other tab
   when it did.

   🚩 *Course Details* WAS THE FIRST TAB and is now the **Preview** button on the
   strip (owner calls 2026-10-01). It had been a placeholder for the learner-side
   page, which is `CRS-04` and already exists — so as an action it opens the real
   thing, under the name every other record in this product gives that action,
   and the tab row is left holding only the surfaces of this page.

   Routes in:  course-management.html?id=crs_1
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const esc = v => String(v == null ? '' : v)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const courseId = qs.get('id') || '';

  /* 🚩 THE STORE HAS TO BE OPENED BEFORE IT CAN BE READ (owner-reported
     2026-10-06, as a published course landing here on *"No course with that
     id."*).
     ---------------------------------------------------------------------------
     `GLB-20` keeps its overrides in a module variable that `init()` fills from
     `localStorage`; every other host calls it and this page never did. So
     `LMSCourseStore.get()` returned `null` for everything, and `course()` below
     fell back to the two seeds — which is why nothing looked wrong for seven
     months: a SEEDED course renders perfectly from the seed alone. Only a course
     that exists nowhere but the store, which is every course made in `CRS-03`,
     had nothing to fall back to.
     The data was in `localStorage` the whole time; this page was the one reader
     that never unlocked it. Before `course()` runs, and before the roster and
     the duplicate action read the same store. */
  if (window.LMSCourseStore) {
    LMSCourseStore.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES);
  }

  /* ---- The course ---------------------------------------------------------
     `GLB-20` over the seed, the same layering every other surface uses: a course
     renamed in the builder is named correctly here without this page knowing how
     the builder saves. */
  /* 🚩 THREE SOURCES, IN `CRS-01`'s ORDER — and this page was reading only two of
     them (fixed 2026-10-03, owner-reported as *"make this course status
     published"*).

     The bug behind that report: this page took `status` from the PROCEDURAL row
     in `_courses.seed.js`, where it is `STATUSES[i % 7]` — for `crs_1`, that is
     *unpublished*. `_course-outlines.seed.js` says `status: 'published'` for the
     same course, and `CRS-01` and `CRS-03` both honour it through
     `applyCourseStore`. So one course was Published on two surfaces and
     Unpublished on a third, and the crumb badge added by `CRS-10` on 2026-10-01
     is what finally put the disagreement on screen.

     🚩 It was NOT a seed value to flip. `LMS_COURSE_DETAILS` already said
     published; editing a seed would have left the real fault — this page reading
     a source the other two overrule — in place to surface again on the next
     field. Only `title` was being merged, so every other detail field was
     silently dropped here.

     Order, same as `applyCourseStore`: the procedural row is the floor, the
     DETAIL seed overrules it (it is the more specific description of the same
     course), and a saved override from the builder wins outright. */
  function course() {
    const base = (window.LMS_COURSES || []).find(c => c.id === courseId) || null;
    const seeded = (window.LMS_COURSE_DETAILS || {})[courseId] || null;
    const rec = window.LMSCourseStore ? LMSCourseStore.get(courseId) : null;
    const saved = (rec && rec.details) || null;
    if (!base && !seeded && !saved) { return null; }
    /* `defined` only: `undefined` means *this source has no opinion*, and letting
       it through would blank a field the source below had filled. */
    const defined = o => Object.keys(o || {}).reduce((out, k) => {
      if (o[k] !== undefined) { out[k] = o[k]; }
      return out;
    }, {});
    return Object.assign({ id: courseId, title: 'Untitled course' },
                         defined(base), defined(seeded), defined(saved));
  }

  /* ---- Tabs ---------------------------------------------------------------
     `built: false` is the whole disabled story — the label still renders, in the
     order the design gives, and nothing else about the row changes when one of
     them is built. */
  const TABS = [
    /* 🚩 NO *Course Details* TAB (owner call 2026-10-01: *"remove course details
       from here and add it as a button beside the 'edit course' button"*). It
       was the first tab and it was a placeholder — the learner-side page, which
       is `CRS-04` and has existed all along. As a BUTTON it stops being a stub:
       the action opens the real page rather than a panel promising it.
       It also puts the two things you can do with a course record side by side
       on the strip — see it as a learner, or edit it — and leaves the tab row as
       what a tab row should be: the surfaces of THIS page. */
    /* **Learner** Management (owner call 2026-10-01). §11's word for somebody
       taking a course is *learner*; *user* is what the HCM calls an account
       holder, and this tab is about neither accounts nor permissions. The KEY
       stays `users` — it is the address `?tab=users` carries and every link
       already holding it is right. */
    /* COURSE DETAILS LEADS (owner call 2026-10-01: *"first tab should be course
       details, which show the course preview here itself"*).
       🚩 This REVERSES the 2026-09-30 call that deleted this tab and made Preview
       a strip button opening a new tab — and the reversal is narrow: the BUTTON
       stays, because opening the learner's view in its own tab beside the roster
       is a different act from reading the record here. What the tab restores is
       the thing the button cannot do, which is answer *what is in this course*
       without leaving the page you are assigning from. First, because it is the
       record, and the three tabs after it are things done TO the record.
       🚩 IT IS CALLED *COURSE PREVIEW* (owner call 2026-11-11). *Course details*
       named a RECORD — a form of fields to read — and what the tab actually
       holds is `CRS-09` embedded: the course as a learner meets it. The label
       was promising the thing the tab is not, next to a strip button that opens
       the same view in its own tab. 🚩 The KEY stays `details`: it is the
       `?tab=` value in every link already written, including the one the
       builder hands over to on publish, and renaming a label is not a reason to
       break them. */
    { key: 'details', label: 'Course preview', built: true },
    { key: 'users',   label: 'Learner Management', built: true },
    /* 🚩 THE ONLY CONDITIONAL TAB ON THIS PAGE (owner call 2026-11-11: *"when
       there are ILTs as part of course, have a tab here for sessions"*) — see
       the `CRS-10.S` block for why this one earns the exception to the
       row-is-fixed rule the disabled tabs are built on. `when` is a function,
       not a flag: the outline is read from `GLB-20` and a course can gain an
       ILT in the builder in another tab while this page is open. */
    /* 🚩 *ILT sessions*, NOT *Sessions* (owner call 2026-11-12: *"Name this ILT
       sessions"*). A course has sessions in a loose sense — a learner's sitting
       with any object — and this tab holds exactly one kind: the instructor-led
       batches the course's ILT objects resolve to. Naming the kind also tells a
       reader WHY the tab comes and goes, which the `when` above makes it do.
       The KEY stays `sessions`, as `details` did for the same reason: it is the
       `?tab=` value in every link already written. */
    /* 🚩 *ILT events* WITH A COUNT (owner call 2026-11-26: *"Name this ILT
       events and have a number badge as 2"*) — the tab's folds are EVENTS
       (sessions sit inside them), so the label names what the list holds and
       the badge counts the distinct events (`count`). The KEY stays
       `sessions` — it is the `?tab=` value in every link already written. */
    { key: 'sessions', label: 'ILT events', built: true, when: () => hasIlt(),
      count: () => new Set(courseIlts().map(g => g.record.id)).size },
    { key: 'insights', label: 'Insights' },
    /* 🚩 CATALOGUE REMOVED FROM THIS ROW (owner call 2026-10-04: *"remove catalag
       tab from here"*). It had been drawn `is-unavailable` since 2026-10-01, and
       the thing it was waiting for arrived somewhere else: `CAT-01` and `CAT-02`
       were built on 2026-10-03 as a MODULE destination, where a catalogue is a
       container holding courses — not a tab on one course. A per-course view of
       which catalogues hold it is still a reasonable surface, and `CAT-02` is
       where it would be reached from; a disabled tab is a promise with a date on
       it, and this one no longer had either. */
  ];
  /* `?tab=` so a link can land on the roster directly — and validated against
     `TABS`, because a stale or hand-typed value must fall back rather than render
     an empty body. Unbuilt tabs are not addressable either. */
  /* A tab is on the row when it is built AND its `when` (if it has one) says so.
     One predicate, asked by the row, by `?tab=` validation and by the fallback,
     so a tab cannot be addressable while invisible. */
  const tabOn = t => !!t.built && (!t.when || t.when());
  const wanted = qs.get('tab');
  /* `CRS-12` · ARCHIVED ENROLMENTS (owner call 2026-12-01). The same page in a
     second VIEW, not a second page: the table, its cells, sort, search and
     pager are this file's, and a copy of them in another file is two grids that
     drift. `?view=archived` swaps the tab row for a crumb and the roster for
     the archived records — see `archivedRows`, `renderArchive`. */
  const VIEW_ARCHIVED = qs.get('view') === 'archived';
  const archiveUrl = () => {
    const u = `course-management.html?id=${encodeURIComponent(courseId)}&view=archived`;
    return window.LMSSpaceStore && LMSSpaceStore.go ? LMSSpaceStore.go(u) : u;
  };
  /* 🚩 RESOLVED AT BOOT, NOT HERE, since `Sessions` gained a `when` (2026-11-11).
     This line used to be the whole story — `TABS` is a literal and `?tab=` is a
     string, so picking one needed nothing else to exist yet. A predicate that
     READS THE COURSE changes that: `hasIlt()` walks the outline through
     `GLB-20` and `GLB-36` and touches half this file's declarations, every one
     of which is still in its temporal dead zone while the module is executing
     its own top level. Two `Cannot access … before initialization` crashes came
     from exactly that, one per helper added, and the third would have too.
     `boot()` runs after the whole module is initialised, which is the only
     honest moment to ask a question about the record. */
  let tab = TABS[0].key;
  function resolveTab() {
    tab = (TABS.find(t => t.key === wanted && tabOn(t)) || TABS[0]).key;
  }

  function renderTabs() {
    $('crmTabs').innerHTML = TABS.filter(t => !t.when || t.when()).map(t => {
      if (!t.built) {
        return `<span class="sds-tab is-unavailable" aria-disabled="true"
                 data-tooltip="Not built yet">${esc(t.label)}</span>`;
      }
      const on = t.key === tab;
      return `<button class="sds-tab${on ? ' is-active' : ''}" type="button" role="tab"
               aria-selected="${on}" data-crm-tab="${t.key}">${esc(t.label)}${
               t.count ? `<span class="sds-tab__badge">${t.count()}</span>` : ''}</button>`;
    }).join('');
  }

  /* ---- The roster ---------------------------------------------------------
     `_roster.seed.js` groups by course id; a course with no seeded enrolments
     gets an empty list, which is a real state and not an error — most of the
     twenty-three have none. */
  /* ---- The roster, seed plus delta ------------------------------------------
     `CRS-11` writes real rows, so they have to survive a reload — the same
     seed-plus-delta every other store in this preview uses (`GLB-17`, `GLB-20`,
     `GLB-32`). Kept here rather than in a module of its own because exactly one
     surface writes it; the day a second one does, this lifts out whole.
     --------------------------------------------------------------------- */
  const ROSTER_KEY = 'lms.roster.v1';

  function rosterDelta() {
    try { return JSON.parse(localStorage.getItem(ROSTER_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  /* 🚩 REMOVAL NEEDS ITS OWN LIST. A seeded row cannot be deleted by leaving it
     out of the delta — the delta is ADDED to the seed, so a seeded enrolment
     would come straight back on reload. `removed` is therefore a second array
     per course, and `roster()` filters by it. The alternative is a delta that
     replaces the seed wholesale, which loses the seed's updates for every row
     nobody has touched. */
  function removeFromRoster(cid, ids) {
    const d = rosterDelta();
    const kill = new Set(ids);
    d[cid] = (d[cid] || []).filter(r => !kill.has(r.employeeId));
    const rm = new Set((d.removed && d.removed[cid]) || []);
    ids.forEach(id => rm.add(id));
    d.removed = Object.assign({}, d.removed, { [cid]: [...rm] });
    try { localStorage.setItem(ROSTER_KEY, JSON.stringify(d)); } catch (e) { /* private mode */ }
  }

  function unenroll(ids) {
    removeFromRoster(courseId, ids);
    selected.clear();
    renderTable();
    syncFilterBadge();
    LMSToast.show(`${ids.length} employee${ids.length === 1 ? '' : 's'} unenrolled.`);
  }

  function addToRoster(cid, rows) {
    const d = rosterDelta();
    const have = new Set([...(((window.LMS_COURSE_ROSTER || {})[cid]) || []),
                          ...(d[cid] || [])].map(r => r.employeeId));
    /* 🚩 ALREADY-ASSIGNED PEOPLE ARE SKIPPED, not duplicated. An employee can be
       enrolled on a course once — `enrollment` has one row per pair — so a second
       assignment of the same person is a no-op, not a second row with a different
       due date. What it is NOT yet is an UPDATE: re-assigning someone to change
       their priority or deadline does nothing. §12. */
    d[cid] = (d[cid] || []).concat(rows.filter(r => !have.has(r.employeeId)));
    try { localStorage.setItem(ROSTER_KEY, JSON.stringify(d)); } catch (e) { /* private mode */ }
    return d[cid].length;
  }

  const roster = () => {
    const d = rosterDelta();
    const gone = new Set((d.removed && d.removed[courseId]) || []);
    return ((window.LMS_COURSE_ROSTER || {})[courseId] || [])
      .concat(d[courseId] || [])
      .filter(r => !gone.has(r.employeeId));
  };

  /* THE ENROLMENT STATUS VOCABULARY. Six of these are `enrollment.status` in
     `schema.sql`; TWO ARE NOT, and that is an owner call (2026-10-01) that
     answers §12.134(b). Tones follow the rule the course statuses took on
     2026-09-30: green is *done*, blue is *under way*, grey is *not started*,
     yellow is *wants a second look*.

     🚩 THE THREE PENDING STATES are DERIVED — the schema models each of them
     somewhere else, and the owner's rule (2026-10-01) is about WHAT IS STILL
     OWED, not about where the fact lives:

       · the course has an assessment the learner has submitted and nobody has
         graded                                   → **Pending evaluation**
       · the course has an ILT session nobody has marked attendance on
                                                  → **Pending attendance**
       · the course has BOTH outstanding          → **Pending approval**

     The third is not a tidier name for the other two: it is the case where two
     different people each owe something, so neither "evaluation" nor
     "attendance" names the hold truthfully. It collapses to the specific one as
     soon as either is cleared.

     §12.134(b) framed the choice as "a seventh enrolment status, or derived at
     read time", noting that deriving is truer and a status is what a filter can
     use. The owner has asked for them in the filter, so they are status VALUES
     here. All three are yellow for the same reason: none is waiting on the
     LEARNER — the learner has finished their part and the hold is on somebody in
     this product. That is exactly what *wants a second look* means, and it is
     why they must not be blue.

     Order is the lifecycle, because the filter panel lists them in this order and
     a status list that jumps about is a list you have to read twice. */
  /* `CRS-03`'s course vocabulary, repeated here because the builder's script is
     not loaded on this page. 🚩 If a fifth status is ever added it has to be added
     in both — see §12.142, which is this same copy-paste one surface larger. */
  const COURSE_STATUS = {
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:    { label: 'Archived',    tone: 'warning' },
  };
  COURSE_STATUS.retired = COURSE_STATUS.archived;
  COURSE_STATUS.in_review = COURSE_STATUS.unpublished;

  const STATUS_META = {
    /* 🚩 FIRST, because a request to join precedes starting — and because it is
       the one status on this list that is NOT an enrolment. The learner asked;
       nobody has said yes. Yellow for the same reason the three pending states
       are: the hold is on somebody reading this screen. */
    pending_enrolment:  { label: 'Pending enrolment',  tone: 'warning' },
    not_started:        { label: 'Not started',        tone: 'neutral' },
    in_progress:        { label: 'In progress',        tone: 'info' },
    pending_attendance: { label: 'Pending attendance', tone: 'warning' },
    pending_evaluation: { label: 'Pending evaluation', tone: 'warning' },
    pending_approval:   { label: 'Pending approval',   tone: 'warning' },
    completed:          { label: 'Completed',          tone: 'success' },
    /* Every attempt used, and not a pass (2026-12-01) — the enrolment model's
       fourth progress state. */
    not_passed:         { label: 'Not passed',         tone: 'error' },
    expired:            { label: 'Expired',            tone: 'warning' },
    waived:             { label: 'Waived',             tone: 'neutral' },
    cancelled:          { label: 'Cancelled',          tone: 'neutral' },
  };

  /* ASSIGNED BY IS A SOURCE, NOT A PERSON. `enrollment` records `source` and a
     nullable `rule_id`; there is no `assigned_by` column anywhere, so this names
     the MECHANISM and says *a rule* where a rule did it. Printing a person here
     would be inventing one — §12.134. */
  /* 🚩 THREE ANSWERS, NOT SIX (owner call 2026-12-01: *"Assigned by — Admin
     name, rule based, self enrolled"*). The column answers *did a person, a
     rule or the learner put them here*; which KIND of rule is a question for
     the rule, not for a roster scanned for who to ask. `manager` and
     `path_cascade` keep their own words — neither is in this course's seed and
     neither is honestly a rule or a self-enrolment. */
  const SOURCE_LABEL = {
    admin: 'Admin', self: 'Self enrolled', manager: 'Manager',
    rule_audience: 'Rule based', rule_skill_gap: 'Rule based',
    path_cascade: 'Learning path',
  };

  /* dd/mm/yyyy, the format every other table on this preview prints. */
  function dateLabel(iso) {
    if (!iso) { return '<span class="course-table__empty-cell">—</span>'; }
    const d = new Date(iso);
    if (isNaN(d)) { return '<span class="course-table__empty-cell">—</span>'; }
    /* 🚩 UTC, NOT LOCAL (2026-12-01). A due date is stored as the END of its
       day in UTC (`…T23:59:59Z`), so formatting it in local time showed every
       due date a day late east of Greenwich — *30 Nov* read *1/12* in IST, and
       a date picked in Reverse waiver came back as the next day. These are
       calendar days, not instants; read them in the zone they were written. */
    return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
  }
  /* THE SAME DATE AS PROSE, and the reason it is not `dateLabel` is that
     `dateLabel` returns MARKUP for the empty case — an em-dash in a span, which
     is right in a cell and is nonsense merged into a sentence. `DOM-156` reads
     this one; an absent due date comes back empty so the panel can show its own
     `[due]` placeholder and refuse to send until somebody fills it. */
  function dueText(iso) {
    if (!iso) { return ''; }
    const d = new Date(iso);
    if (isNaN(d)) { return ''; }
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  /* An overdue row is the one thing a compliance admin is scanning for, so the
     date says so itself rather than leaving it to be worked out from today. Only
     while the enrolment is still open: a completed course cannot be late. */
  /* 🚩 THE DATE PLUS A TAG ONCE IT HAS PASSED (owner call 2026-12-01: *"due
     date — date with overdue or grace period tags when passed"*), replacing
     the red date. Two stages, because the record is not past due the moment
     the date goes by:
       · inside the grace period  → **Grace period** (amber) — still recoverable
       · after it                 → **Overdue** (red) — what `% past due` counts
     🚩 ONE GLOBAL GRACE PERIOD OF 7 DAYS (owner call 2026-12-01), not a course
     setting — no surface carries one yet; §12.284.
     Only while the enrolment is OPEN and not completed: a completed, waived,
     archived or declined record cannot be late. */
  const GRACE_DAYS = 7;
  const DAY_MS = 864e5;

  /** `'grace' | 'overdue' | 'upcoming' | 'none'` — one rule for the cell, the
      filter and the sort, so a row the filter returns is a row the cell tags. */
  function dueState(r) {
    if (!r.dueAt) { return 'none'; }
    const open = ['enrolled', 'upcoming'].includes(enrolmentOf(r));
    if (!open || progressShown(r) === 'completed') { return 'upcoming'; }
    const late = Date.now() - new Date(r.dueAt).getTime();
    if (late <= 0) { return 'upcoming'; }
    return late <= GRACE_DAYS * DAY_MS ? 'grace' : 'overdue';
  }

  function dueCell(r) {
    const base = dateLabel(r.dueAt);
    const st = dueState(r);
    if (st !== 'grace' && st !== 'overdue') { return base; }
    const ends = new Date(new Date(r.dueAt).getTime() + GRACE_DAYS * DAY_MS);
    /* The enrolment model's REMARK: an assessment waiting to be marked is not
       shown beside the progress, and surfaces here once the record is late —
       the one place it changes what the admin should do about it. */
    const waiting = outstanding(r).filter(c => c.kind === 'assessment').length;
    const remark = waiting
      ? ` ${waiting} assessment${waiting === 1 ? ' is' : 's are'} waiting to be evaluated.` : '';
    const tip = st === 'grace'
      ? `Grace period ends ${dueText(ends.toISOString())}.${remark}`
      : `Grace period ended ${dueText(ends.toISOString())}.${remark}`;
    return `<span class="crm-due">${base}<span class="ui-status ${st === 'grace' ? 'is-grace' : 'is-overdue'}"
              data-tooltip="${esc(tip)}" tabindex="0">${st === 'grace' ? 'Grace period' : 'Overdue'}</span></span>`;
  }

  /* THE ROW'S OWN ACTION, chosen by STATUS — `[494-39749]`, an outlined button
     with the kebab beside it. The owner's mapping, verbatim:

       not_started · in_progress  → **Nudge**            chase the learner
       pending_evaluation         → **Evaluate**         grade the submission
       pending_attendance         → **Mark attendance**  close the register
       pending_approval           → **Approve**          both of the above
       completed                  → nothing, kebab only

     🚩 Read the first two columns of that table together and the point of the
     whole status change appears: the button names WHO IS BEING ASKED. *Nudge*
     is addressed to the learner; the other three are addressed to the admin
     reading the screen. That is the same split the yellow tones draw, which is
     why the pending states had to stop being blue — they are this page's work
     queue, and a queue you cannot act on from the row is a list.

     🚩 `expired`, `waived` and `cancelled` get no button. None appears in the
     seed and the owner named five cases, so the honest answer is to leave the
     cell to the kebab rather than guess — §12.145. */
  /* 80px BUTTON + 8px gap + 24px kebab + 24px cell padding = 136 (owner call
     2026-10-01: *"keep the button width for all buttons fixed at 80px and
     truncate"*). A width that follows the label meant the kebab, and the whole
     rail, moved with the STATUS of each row — the column was a different shape
     on every line. Fixed, the five verbs stack into one edge, and the one label
     that does not fit (*Mark attendance*) truncates and says so on hover.
     🚩 ONE NUMBER, used by the `<col>` and by `.crm-rail` in the stylesheet —
     `SPC-01`'s note says these two have to move together or the column jumps by
     the difference on the first horizontal scroll, and that is now the fourth
     table to depend on it. */
  /* 🚩 52 SINCE 2026-12-01 — KEBAB ONLY (owner call: *"have all actions in the
     kebab menu itself, no actions outside"*). 24 kebab + 24 padding + a little
     air, `DOM-159`'s kebab-only rail. Still ONE NUMBER with `.crm-rail`. */
  const ACTIONS_W = 52;

  /* 🚩 TWO VERBS, NOT FOUR (owner call 2026-10-02: *"simplify the CTAs a bit, name
     them take action for assessments and ILT scenarios and nudge for others"*).
     *Evaluate*, *Mark attendance* and *Approve* were three labels for one
     situation — **the learner is done and somebody here owes them something** —
     and they split by which KIND of thing is outstanding, which is a distinction
     the admin makes AFTER opening it, not before. Collapsing them also removes
     the width problem that forced the 80px truncation: *Take action* fits.

     The split that survives is the one that matters: *Nudge* is addressed to the
     LEARNER, *Take action* is addressed to the admin reading the screen. Same
     line the yellow tones draw. */
  /* SDS's chevron, the same path `GLB-23`'s trigger and `CRS-11`'s caret draw
     (owner call 2026-10-05: *"use sds chevron"*). It was the `▾` character,
     which is a different shape in every font that has it and is not the one SDS
     uses anywhere else — a glyph standing in for an icon. 12px and 1.6 stroke,
     matching `CRS-11`'s, because this sits inside a 28px button. */
  const CHEV = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const ROW_ACTION = {
    /* 🚩 A THIRD VERB, and it does not break the two-verb rule — it extends it.
       *Nudge* is addressed to the learner, *Take action* to the admin about work
       already DONE. This is the admin about work not yet begun: somebody is
       asking to be let in, and the only question is yes or no. *Approve* names
       the answer the admin is usually giving, and the panel behind it carries the
       other one. */
    pending_enrolment:  { key: 'request', label: 'Approve' },
    not_started:        { key: 'nudge', label: 'Nudge' },
    in_progress:        { key: 'nudge', label: 'Nudge' },
    pending_evaluation: { key: 'act',   label: 'Take action' },
    pending_attendance: { key: 'act',   label: 'Take action' },
    pending_approval:   { key: 'act',   label: 'Take action' },
  };

  /* ===========================================================================
     WHO IS WORTH NUDGING ON THIS ROW — `rowPlan`
     ---------------------------------------------------------------------------
     `ROW_ACTION` above keys off the STATUS alone, and the status does not know
     who has to act. `DOM-152`'s cards have known since 2026-10-04 — each one
     says *Take action* or *Nudge <name>* depending on whether the person signed
     in is the one holding it up — and the ROW BUTTON above those cards did not,
     so a row whose only outstanding check belongs to Arun Sethi offered the
     admin *Take action* on work they cannot do.

     Owner call 2026-10-05: *"for some scenarios it will have nudge as a menu
     button with learner, approver as options which triggers panel with them
     selected"*. The scenarios are the three the row can genuinely be in, and the
     menu appears only when BOTH people exist:

       learner + approver   `Nudge ▾` — a two-entry `DOM-99`, each naming who
       learner only         `Nudge`   — as before
       approver only        `Nudge`   — NEW; this is the row that used to say
                                        *Take action* on somebody else's work
       neither, mine to do  `Take action` / `Approve` — unchanged

     🚩 It derives, it does not store. Everything here is read off `r.checks`,
     `approverOf` and `LMS_ME` — the same three things the cards read — so the
     row and the panel behind it cannot disagree about who is holding what up.
     ======================================================================== */

  /** The outstanding checks on this row that somebody ELSE has to clear. */
  function othersChecks(r) {
    return outstanding(r).filter(c => !approverOf(c).isMe);
  }

  /** The ones I have to clear myself. */
  function myChecks(r) {
    return outstanding(r).filter(c => approverOf(c).isMe);
  }

  /**
   * An enrolment request's approver, when it names one.
   * 🚩 NOTHING IN THE SCHEMA CARRIES THIS — `enrollment` has no approver column
   * and `request` is a preview-only shape. The guide is explicit that an
   * approval request goes to an *Approver*, so two seed rows name one and this
   * reads it; see §12.170. Absent an approver the admin IS the approver, which
   * is what every request row meant before.
   */
  function requestApprover(r) {
    const who = (r.request || {}).approver;
    if (!who) { return null; }
    const me = (window.LMS_ME || {}).name || '';
    return who === me ? null : { name: who };
  }

  /**
   * The two people this row's action can address, and which button that makes.
   * @returns {{learner:object|null, approver:object|null, key:string, label:string}}
   */
  function rowPlan(r) {
    const me = (window.LMS_ME || {}).name || 'Admin';
    /* 🚩 THE RAIL IS FOR OPEN, VISIBLE ENROLMENTS ONLY (2026-12-01). An
       Upcoming learner cannot see the course yet, so there is nothing to nudge
       them about; a Waived, Expired, Archived or Declined record is closed, and
       what can still be done to it is a status TRANSITION, which lives in the
       kebab. Without this a waived learner with a `startedAt` read as *In
       progress* and was offered a Nudge for a course they were excused from. */
    const enr = enrolmentOf(r);
    if (enr !== 'enrolled' && enr !== 'approval_pending') {
      return { learner: null, approver: null, key: null, label: null };
    }

    /* THE APPROVER. On a request row it is whoever must answer it; on every
       other row it is whoever owns an outstanding check. More than one and the
       first is named — the panel behind the card list is where an admin chases
       several, and a menu entry reading *Approver — 3 people* chases nobody. */
    /* 🚩 ANYTHING OF MINE OUTRANKS SOMEBODY ELSE'S. A row where I owe one check
       and Arun owes two is still a row I can act on, so it keeps *Take action*
       and the per-card *Nudge* inside `DOM-152` chases Arun — which is exactly
       what that panel was built for on 2026-10-04. Without this the mixed row
       offered to chase somebody else about work sitting in my own queue, and
       *Take action* disappeared from the roster entirely. */
    const others = myChecks(r).length ? [] : othersChecks(r);
    const approver = r.status === 'pending_enrolment'
      ? requestApprover(r)
      : (others.length ? { name: approverOf(others[0]).name, check: others[0] } : null);

    /* THE LEARNER, worth chasing whenever they still owe the course something.
       A request row counts: they asked, and what the request is waiting on may
       be theirs to supply. A completed or closed row does not. */
    const prog = progressOf(r);
    const learner = (prog === 'not_started' || prog === 'in_progress')
      ? { name: r.name, id: r.employeeId, title: r.title }
      : null;

    if (learner && approver) { return { learner, approver, key: 'nudge-menu', label: 'Nudge' }; }
    if (approver)            { return { learner: null, approver, key: 'nudge-approver', label: 'Nudge' }; }
    if (learner && r.status === 'pending_enrolment') {
      /* Nothing to nudge an approver about because the approver is ME — so the
         row keeps the verb it had, which names the answer I am here to give. */
      return { learner, approver: null, key: 'request', label: 'Approve' };
    }
    /* Mine to clear, so the verb is the admin's own — even when the learner also
       has lessons left. The roster's job here is the queue, and a *Nudge* on a
       row holding my own outstanding check would point away from it. */
    if (myChecks(r).length) {
      return { learner: null, approver: null, key: 'act', label: 'Take action' };
    }
    if (learner)             { return { learner, approver: null, key: 'nudge', label: 'Nudge' }; }

    const fallback = ROW_ACTION[r.status];
    return fallback
      ? { learner: null, approver: null, key: fallback.key, label: fallback.label }
      : { learner: null, approver: null, key: null, label: null };
  }

  /* ===========================================================================
     THE KEBAB IS THE ENROLMENT MODEL'S TRANSITION TABLE (owner call
     2026-12-01: *"for actions per row for enrolment, refer to status
     transitions"*, and *rail button + kebab*)
     ---------------------------------------------------------------------------
     Every ADMIN transition the model permits out of the row's current
     enrolment status, and nothing else — the system's own transitions
     (Upcoming → Enrolled on the start date, anything → Expired when the course
     closes) have no menu entry because no person performs them.

       Approval pending  Approve · Decline (reason)
       Upcoming          Edit start date · Waive (mandatory only, reason) ·
                         Archive (reason) · Unenroll (reason)
       Enrolled          Assign session · Waive (reason) · Archive (reason) ·
                         Unenroll (reason — only while Not started)
       Waived            Reverse waiver (optional new due date)
       Archived          Unarchive
       Expired · Declined  nothing — the kebab is not drawn

     🚩 Unenroll is offered ONLY where the model allows it, rather than offered
     everywhere and refused: a learner with progress has to be ARCHIVED, which
     keeps what they did, and a menu that showed Unenroll on them would be
     inviting the one action the model exists to stop. Destructive, so last and
     red, as before.
     🚩 Unarchive is offered whenever the row is Archived. The model withholds it
     when the employee has a NEWER enrolment on the course — the preview holds
     one enrolment per person per course, so that case cannot arise here.
     =========================================================================== */
  function kebabItems(r) {
    const e = enrolmentOf(r);
    const prog = progressShown(r);
    const out = [];
    /* 🚩 DECLINED IS FINAL — NOTHING ON IT (owner call 2026-12-01: *"declined
       user will not have any options"*). The model says as much (*Declined →
       — · Final; a new request creates a new record*); the reminder, waive and
       unenrol entries added today had crept onto it. No items → no kebab. */
    /* EXPIRED TOO (owner call 2026-12-01: *"expired also will not have any
       options"*) — the model reopens an expired enrolment itself when the
       validity period is extended; there is nothing for an admin to do to the
       ROW. The fix lives on the course, and the badge's tooltip says which. */
    if (e === 'declined' || e === 'expired') { return out; }
    /* 🚩 ARCHIVED HAS ONE WAY OUT (owner call 2026-12-01: *"archived will only
       have unarchive action"*). No reminder (nothing is owed on an archived
       record), no waive, no unenroll — bring it back first, then act on it. */
    /* An EARLIER CYCLE's record has nothing to do: it was superseded by the
       enrolment the employee holds now, and Unarchive would give them two. */
    if (r.pastCycle) { return out; }
    if (e === 'archived') { return [['unarchive', 'Unarchive', false]]; }
    /* 🚩 THE RAIL'S ACTIONS LEAD THE MENU (owner call 2026-12-01: *"have all
       actions in the kebab menu itself, no actions outside"*). `rowPlan` still
       decides them — who is worth chasing, and whether the outstanding work is
       mine — and they come first because they are the row's NEXT STEP; the
       status transitions after them are housekeeping. The two-person
       `Nudge ▾` becomes two entries, each naming who on its hint line.
       *Approve* (`request`) is not repeated: Approve Request below is it. */
    /* 🚩 NO NUDGES ON A REQUEST (owner call 2026-12-01: *"nudge options should
       not be there for approval pending status"*). The learner has nothing to
       do until they are let in, and the decision is the admin's to make right
       here — Approve Request and Decline Request are the row's whole menu. */
    /* …and none on a completed record either: there is nothing left to chase
       once it is done, forced or not. */
    const plan = (e === 'approval_pending' || prog === 'completed')
      ? { learner: null, approver: null, key: null } : rowPlan(r);
    /* 🚩 ONE *SEND REMINDER*, NOT A NUDGE PER PERSON (owner call 2026-12-01:
       *"for other than approval pending, there will be a send reminder option
       which opens the nudge panel and user can select there itself to who to
       nudge"*). *Nudge Learner* and *Nudge Approver* named the person in the
       menu; `DOM-156` now asks WHO inside the panel (`recipients`), so the
       menu carries one verb. Every status but Approval pending, as the owner
       scoped it. *Take Action* stays: it is the admin's own work, not a
       reminder to anybody. */
    /* …nor on Upcoming (owner call 2026-12-08: *"remove send reminder from
       upcoming status"*) — the enrolment has not started, so there is nothing
       for the learner to do yet. */
    if (e !== 'approval_pending' && e !== 'upcoming') { out.push(['remind', 'Send Reminder', false]); }
    if (plan.key === 'act') { out.push(['act', 'Take Action', false]); }
    if (e === 'approval_pending') {
      out.push(['approve', 'Approve Request', false], ['decline', 'Decline Request', false]);
    }
    if (e === 'upcoming') {
      /* EDIT ENROLMENT (owner call 2026-12-01) — `CRS-11`'s Configuration step
         for this one person, prefilled. It REPLACES *Edit Start Date*: the
         panel's *Starts* field is the same date, and two doors onto one field
         are two places for it to disagree. */
      out.push(['edit-enrolment', 'Edit Enrolment', false]);
      /* ASSIGN SESSION ON UPCOMING TOO (owner call 2026-12-01: *"upcoming
         should also have assign session action"*) — a seat can be booked
         before the enrolment starts, and the ILT card's per-event link already
         offered it here (`open` there is Enrolled or Upcoming). */
      if (hasIlt()) { out.push(['assign-session', 'Assign Session', false]); }
      out.push(['archive', 'Archive', false]);
    }
    if (e === 'enrolled') {
      /* ASSIGN SESSION (owner call 2026-11-25) — `DOM-162` for this one
         person, only on a course that places an ILT. */
      if (hasIlt()) { out.push(['assign-session', 'Assign Session', false]); }
      /* MARK AS COMPLETE (owner call 2026-12-01: *"for in progress status,
         there should a option mark as complete"*) — In progress only, so not
         on a learner who never began; that one is a Waive. */
      if (prog === 'in_progress') { out.push(['force-complete', 'Mark as Complete', false]); }
      out.push(['archive', 'Archive', false]);
    }
    /* MOVE TO LATEST VERSION (owner call 2026-12-01: *"for folks on older
       version there will be a move to latest version as option"*) — the model's
       *Enrolled → Archived … move to the latest version (admin action)*, open
       enrolments only, and only where the row is behind. Before Archive, so the
       version move reads as the next step and Archive as housekeeping. */
    if ((e === 'enrolled' || e === 'upcoming') && (r.version || 1) < currentVersion()) {
      const at = out.findIndex(([v]) => v === 'archive');
      const item = ['move-version', 'Move to Latest Version', false];
      if (at >= 0) { out.splice(at, 0, item); } else { out.push(item); }
    }
    if (e === 'waived')   { out.push(['unwaive', 'Reverse Waiver', false]); }
    if (e === 'archived') { out.push(['unarchive', 'Unarchive', false]); }
    /* 🚩 WAIVE ENROLMENT ON EVERY STATUS BUT TWO (owner call 2026-12-01:
       *"other than approval pending, others will have a option in kebab to
       waive enrolment with confirmation and reason popup"*). This OVERRIDES
       the enrolment model's *4.4* table, which allowed Waive only from Enrolled
       and from Upcoming on a mandatory course — Expired, Declined and Archived
       had none. Not on Approval pending (the owner's exclusion: a request is
       answered, not excused) and not on Waived (already waived; Reverse Waiver
       is its move). Placed before Unenroll so the destructive entry stays last. */
    /* 🚩 MANDATORY ONLY (owner call 2026-12-01: *"waive should only be
       available for mandatory courses"*) — an optional course has nothing to
       excuse anyone from. Restores the model's Upcoming rule and extends it to
       every status the menu offers Waive on. `priorityOf`, so an enrolment
       switched to Optional in Edit Enrolment loses it too. */
    if (e !== 'approval_pending' && e !== 'waived' && priorityOf(r) === 'mandatory') {
      out.push(['waive', 'Waive Enrolment', false]);
    }
    /* 🚩 UNENROLL ONLY BEFORE ANY PROGRESS (owner call 2026-12-08: *"fix these
       as per PRD"*). Reverts the 2026-12-01 *every status but Approval
       pending* override to the PRD v1.3 status table and the model's *4.4*:
       Upcoming, or Enrolled and Not started. A learner with progress is
       ARCHIVED, which keeps it (EC-27's reasoning — so the entry is not
       offered rather than offered and refused). Last and red, as ever. */
    if (canUnenroll(r)) { out.push(['unenroll', 'Unenroll', true]); }
    return out;
  }
  /* 🚩 THE MENU IN GROUPS (owner call 2026-12-01: *"add divider by grouping
     relevant options"*). `DOM-99`'s own `{ separator: true }` between groups,
     never before the first or after the last, so a row whose menu is one
     group draws no rule:
       follow up      Send Reminder · Take Action
       the request    Approve Request · Decline Request
       the enrolment  Edit Enrolment · Assign Session · Mark as Complete ·
                      Move to Latest Version
       its status     Archive · Unarchive · Reverse Waiver · Waive Enrolment ·
                      Unenroll  (still red and last; joined the status group
                      2026-12-01, owner: *"move unenroll under status section"*) */
  const KEBAB_GROUP = {
    remind: 1, act: 1,
    approve: 2, decline: 2,
    'edit-enrolment': 3, 'assign-session': 3, 'force-complete': 3, 'move-version': 3,
    archive: 4, unarchive: 4, unwaive: 4, waive: 4,
    unenroll: 4,
  };
  function withSeparators(items) {
    const out = [];
    let last = null;
    items.forEach(([value, label, danger, hint]) => {
      const g = KEBAB_GROUP[value] || 0;
      if (last !== null && g !== last) { out.push({ separator: true }); }
      out.push({ value, label, danger, hint });
      last = g;
    });
    return out;
  }
  /** Unenroll's gate (PRD v1.3, 2026-12-08): Upcoming, or Enrolled and Not started. */
  const canUnenroll = r => enrolmentOf(r) === 'upcoming'
    || (enrolmentOf(r) === 'enrolled' && progressShown(r) === 'not_started');

  /* ===========================================================================
     BULK ACTIONS BY STATUS (owner call 2026-12-08: *"handle bulk actions
     correcltly based on the status. Only one kind of status users can be
     selected and the options in the bulk action bar changes based on that"*)
     ---------------------------------------------------------------------------
     · ONE ENROLMENT STATUS PER SELECTION — the Enrolment column's value. The
       first tick sets it; rows of any other status get a disabled checkbox
       that says why on hover. A row whose menu holds nothing that works in
       bulk (Expired, Declined) is never selectable.
     · THE STRIP OFFERS WHAT EVERY SELECTED ROW'S OWN MENU OFFERS — the
       intersection of `kebabItems`, less the two actions that are about one
       person (Take Action, Edit Enrolment). So *Mark as complete* shows only
       when everyone picked is In progress, and *Move to latest version* only
       when everyone is behind. One source of truth: a status rule changed in
       `kebabItems` changes the strip with it.
     · Two actions as buttons (the first is the primary, rightmost); the rest
       under the strip's kebab.
     · 🚩 NO BULK UNENROLL (owner call 2026-12-08: *"fix these as per PRD"* —
       PRD v1.3: *Unenrol is row-only*). It deletes the record, so it is done
       one person at a time from the row's menu.
     · One person picked runs the row's own dialog; more run the bulk one.
     =========================================================================== */
  const BULK_KEYS = ['remind', 'approve', 'decline', 'assign-session', 'force-complete',
                     'move-version', 'archive', 'waive', 'unwaive'];
  const BULK_BTN = { remind: 'Send reminder', approve: 'Approve', decline: 'Decline',
    'assign-session': 'Assign session', 'force-complete': 'Mark as complete',
    'move-version': 'Move to latest version', archive: 'Archive', waive: 'Waive enrolment',
    unwaive: 'Reverse waiver' };
  const BULK_MENU = { remind: 'Send Reminder', approve: 'Approve Requests', decline: 'Decline Requests',
    'assign-session': 'Assign Session', 'force-complete': 'Mark as Complete',
    'move-version': 'Move to Latest Version', archive: 'Archive', waive: 'Waive Enrolment',
    unwaive: 'Reverse Waiver' };
  const bulkKeysOf = r => kebabItems(r).map(([v]) => v).filter(v => BULK_KEYS.includes(v));
  const statusLabel = k => (ENROLMENT_META[k] || {}).label || k;
  /* The status the selection is locked to, read from every selected row on the
     roster (a selected row hidden by a filter still counts). */
  const selKind = () => {
    const r = roster().find(x => selected.has(x.employeeId));
    return r ? enrolmentOf(r) : null;
  };
  /** Why a row's checkbox is off, or '' when it can be ticked. */
  function selBlock(r) {
    if (selected.has(r.employeeId)) { return ''; }
    if (!bulkKeysOf(r).length) { return `No bulk actions for ${statusLabel(enrolmentOf(r))} records`; }
    const k = selKind();
    if (k && enrolmentOf(r) !== k) {
      return `Select records of one status at a time. ${statusLabel(k)} is selected.`;
    }
    return '';
  }
  /* The rows the head box and *Select all* reach: the locked status, or — with
     nothing ticked — the one status the given rows share. Mixed and unticked,
     none: the head box cannot guess which status was meant. */
  function pickableOf(rows) {
    const ok = rows.filter(r => bulkKeysOf(r).length);
    const k = selKind() || (() => {
      const ks = [...new Set(ok.map(enrolmentOf))];
      return ks.length === 1 ? ks[0] : null;
    })();
    return k ? ok.filter(r => enrolmentOf(r) === k) : [];
  }
  function bulkActions(rows) {
    if (!rows.length) { return []; }
    let keys = bulkKeysOf(rows[0]);
    rows.slice(1).forEach(r => { const k = bulkKeysOf(r); keys = keys.filter(x => k.includes(x)); });
    return BULK_KEYS.filter(k => keys.includes(k));
  }
  const pickedRows = () => visibleRows().filter(r => selected.has(r.employeeId));
  const doneBulk = () => { selected.clear(); renderTable(); };

  function runBulk(key, rs) {
    if (!rs.length) { return; }
    if (key === 'assign-session') { openAssignSession(rs, true); return; }
    /* One person: the row's own dialog, which says more about them. */
    if (rs.length === 1) {
      const r = rs[0];
      doneBulk();
      ({ remind: () => sendReminder(r), approve: () => { reqRow = r; approveRequest(); },
         decline: () => { reqRow = r; rejectRequest(); }, 'force-complete': () => forceComplete(r),
         'move-version': () => moveToLatest(r), archive: () => archive(r), waive: () => waive(r),
         unwaive: () => reverseWaiver(r) })[key]();
      return;
    }
    const n = rs.length;
    const at = () => new Date().toISOString();
    if (key === 'remind') {
      /* 🚩 Learners only. The one-person dialog also offers each evaluator who
         owes a grade; across many learners that list is a union nobody asked
         for, so bulk reminds the learners and leaves evaluators to the row. */
      LMSConfirm.open({
        title: `Send Reminder to ${n} Learners?`,
        body: 'Each learner is reminded to finish the course.',
        confirmLabel: 'Send reminders',
        onConfirm: () => { doneBulk(); LMSToast.success(`Reminders sent to ${n} learners`); },
      });
      return;
    }
    if (key === 'approve') {
      LMSConfirm.open({
        title: `Approve ${n} Requests?`,
        body: 'They are enrolled on the course and can start it.',
        confirmLabel: 'Approve', hideCancel: true,
        onConfirm: () => {
          const list = (window.LMS_COURSE_CHECKS || {})[courseId] || [];
          rs.forEach(row => {
            row.status = 'not_started';
            row.assignedBy = me(); row.assignedAt = at();
            row.approveNote = ''; row.approvedBy = me(); row.approvedAt = at();
            delete row.request;
            row.checks = list.reduce((o, c) => { o[c.id] = 'not_started'; return o; }, {});
          });
          doneBulk();
          LMSToast.success(`${n} requests approved`);
        },
      });
      return;
    }
    if (key === 'decline') {
      LMSConfirm.open({
        title: `Decline ${n} Requests?`,
        body: 'Each of them gets the message below.',
        prompt: { label: 'Message to requesters', multiline: true, required: true,
                  placeholder: 'e.g. This one is for branch staff. Try Operations Essentials instead.',
                  validate: v => (v.trim() ? '' : 'Enter a message. It is the only reply they get.') },
        confirmLabel: 'Decline', hideCancel: true, danger: true,
        onConfirm: note => {
          rs.forEach(row => { row.status = 'cancelled'; row.rejectNote = note; delete row.request; });
          doneBulk();
          LMSToast.show(`${n} requests declined`);
        },
      });
      return;
    }
    if (key === 'waive') {
      LMSConfirm.open({
        title: `Waive ${n} Enrolments?`,
        body: 'They are excused from this course for this cycle. It no longer counts against their due dates, and their progress is kept.',
        prompt: reasonPrompt('e.g. Covered by the regional certification they hold.'),
        confirmLabel: 'Waive enrolments',
        onConfirm: reason => {
          rs.forEach(r => {
            r.waivePrev = enrolmentOf(r); r.enrolment = 'waived';
            r.waiveReason = reason; r.waive = { by: me(), at: at() };
          });
          doneBulk();
          LMSToast.success(`${n} enrolments waived`);
        },
      });
      return;
    }
    if (key === 'unwaive') {
      let due = '';
      LMSConfirm.open({
        title: `Reverse ${n} Waivers?`,
        bodyHtml: `
          <p>Each returns to its earlier status, and the course counts against their due dates again.</p>
          <div class="cf-field">
            <label class="cf-field__label" for="crmUnwaiveDue">New due date (optional)</label>
            <input class="sds-input cf-field__input" id="crmUnwaiveDue" type="date">
            <p class="cf-field__hint" id="crmUnwaiveHint">Leave empty to keep each due date as it is.</p>
          </div>`,
        confirmLabel: 'Reverse waivers',
        beforeConfirm: () => {
          if (due && new Date(`${due}T23:59:59`) <= new Date()) {
            const h = document.getElementById('crmUnwaiveHint');
            if (h) { h.textContent = 'Select a date after today.'; h.classList.add('cf-field__hint--error'); }
            return false;
          }
          return true;
        },
        onConfirm: () => {
          rs.forEach(r => {
            r.enrolment = r.waivePrev || 'enrolled';
            delete r.waivePrev;
            if (r.status === 'waived') { r.status = r.startedAt ? 'in_progress' : 'not_started'; }
            if (due) { r.dueAt = `${due}T23:59:59Z`; }
            delete r.waiveReason;
          });
          doneBulk();
          LMSToast.success(`${n} waivers reversed`);
        },
      });
      const box = document.getElementById('crmUnwaiveDue');
      if (box) { box.addEventListener('input', e => { due = e.target.value; }); }
      return;
    }
    if (key === 'archive') {
      let redo = true;
      LMSConfirm.open({
        title: `Archive ${n} Enrolments?`,
        bodyHtml: `
          <p>The enrolments close and move to Archived enrolments. Progress stays on each record.</p>
          <label class="crm-arc__redo">
            <input type="checkbox" class="course-table__checkbox" id="crmArcRedo" checked>
            <span>Retake all course content in the next enrolment</span>
          </label>`,
        prompt: reasonPrompt('e.g. Moved to a role this course does not cover.'),
        confirmLabel: 'Archive',
        onConfirm: reason => {
          rs.forEach(r => {
            r.archive = { by: me(), at: at(), reason, redo, prev: enrolmentOf(r) };
            r.enrolment = 'archived';
          });
          doneBulk();
          LMSToast.success(`${n} enrolments archived`,
            { actionLabel: 'View', onAction: () => { location.href = archiveUrl(); } });
        },
      });
      const box = document.getElementById('crmArcRedo');
      if (box) { box.addEventListener('change', e => { redo = e.target.checked; }); }
      return;
    }
    if (key === 'force-complete') {
      /* TODAY, READ-ONLY (PRD v1.3, owner call 2026-12-08) — as the row's dialog. */
      const when = new Date().toISOString().slice(0, 10);
      LMSConfirm.open({
        title: `Mark ${n} Enrolments as Complete?`,
        bodyHtml: `<p>Completion date will be ${esc(dueText(`${when}T12:00:00Z`))}.</p>`,
        prompt: reasonPrompt('e.g. Completed the equivalent classroom programme; certificate on file.'),
        confirmLabel: 'Mark as complete',
        onConfirm: reason => {
          rs.forEach(r => {
            r.status = 'completed';
            r.completedAt = `${when}T12:00:00Z`;
            r.forced = { by: me(), at: at(), reason };
          });
          doneBulk();
          LMSToast.success(`${n} enrolments marked complete`);
        },
      });
      return;
    }
    if (key === 'move-version') {
      const cur = currentVersion();
      LMSConfirm.open({
        title: `Move ${n} Employees to v${cur}?`,
        body: `They keep progress on content that is unchanged in v${cur}, and retake anything that changed since their version.`,
        confirmLabel: `Move to v${cur}`,
        onConfirm: () => {
          rs.forEach(r => {
            r.movedFrom = { version: r.version || 1, at: at(), by: me(),
                            status: r.status, done: r.done, completedAt: r.completedAt || null };
            r.version = cur;
            if (enrolmentOf(r) === 'enrolled') { r.enrolledAt = at(); }
          });
          doneBulk();
          LMSToast.success(`${n} employees moved to v${cur}`);
        },
      });
    }
  }

  /* ---- The view of the roster: search, filters, columns --------------------
     `CRS-01`'s and `OBJ-01`'s toolbar, ported rather than reinvented (owner call
     2026-10-01: *"add filters and settings column to this table, keep the assign
     users beside them and on the left have a search bar instead of 'assigned
     employees' header … we already have this pattern in other tables, follow
     same"*).
     -------------------------------------------------------------------------
     The heading went because the toolbar says the same thing better: a listing
     names itself by what it is filtering, and the record count that was in the
     heading is in the pagination row where every other table keeps it.

     Left to right: search · Assign users · filter · settings — the thing you do
     to the LIST, then the things you do to your VIEW of it. That order is the
     2026-09-30 call that moved every listing's add button into its toolbar; this
     table simply did not exist in that pass.
     --------------------------------------------------------------------- */
  const ROSTER_FACETS = [
    /* 🚩 A FACET PER STATUS COLUMN (owner call 2026-10-04), in the TABLE's
       order (2026-12-01) — enrolment first, then progress — so the panel reads
       down the way the columns read across. They filter on the DERIVED values,
       so a row the facet returns is a row whose badge says what the facet
       said. */
    { key: 'enrolment', label: 'Enrolment status',
      values: () => ENROLMENT_ORDER.filter(k => gridRows().some(r => enrolmentOf(r) === k)),
      labelFor: v => (ENROLMENT_META[v] || {}).label || v,
      match: (r, v) => enrolmentOf(r) === v },
    { key: 'status', label: 'Progress status',
      values: () => PROGRESS_ORDER.filter(k => gridRows().some(r => progressShown(r) === k)),
      labelFor: v => (PROGRESS_META[v] || {}).label || v,
      match: (r, v) => progressShown(r) === v },
    /* DERIVED, not a column: *overdue* is the question an admin actually asks of
       a due date. `dueState` is the rule the cell tags with, so a row the
       filter returns is a row the table marks. */
    { key: 'due', label: 'Due',
      values: () => ['overdue', 'grace', 'upcoming', 'none'],
      labelFor: v => ({ overdue: 'Overdue', grace: 'In grace period', upcoming: 'Not past due', none: 'No due date' })[v],
      match: (r, v) => dueState(r) === v },
    /* 🚩 EVERY COLUMN AN ADMIN SLICES BY (owner call 2026-12-01: *"add all
       relevant filters here, also based on ILT and assessment based
       filters"*). Each one reads the same derivation its cell draws from
       (`iltSummary`, `assessmentSummary`, `remarkOf`), so a row the filter
       returns is a row whose cell says so. A facet with no values on this
       course — no ILT, no assessments — is not drawn (`renderFilterPanel`). */
    { key: 'version', label: 'Course version',
      values: () => [...new Set(gridRows().map(r => r.version || 1))].sort((a, b) => b - a),
      labelFor: v => (v === currentVersion() ? `v${v} (latest)` : `v${v}`),
      match: (r, v) => (r.version || 1) === v },
    /* 🚩 ONE ILT FACET, GROUPED BY EVENT (owner call 2026-12-01: *"for ILT,
       keep only one saying - ILT event registration. inside the accordion
       divide into sections, one for each ILT and have registration status per
       ILT in each section to select. similar for assessment"*). A value is
       `eventId|state`. Within one event the picks are OR (Registered or
       Waitlisted on Induction); across events they are AND (Registered on
       Induction AND Not registered on the Briefing) — each event behaves as a
       facet of its own, which is what the sections say. `matchSet` carries
       that rule; ungrouped facets keep the plain OR. */
    { key: 'ilt', label: 'ILT event registration',
      groups: () => (hasIlt() ? iltEventsForFilter().map(ev => ({
        id: ev.id, label: ev.name,
        values: Object.keys(ILT_REG_META)
          .filter(k => gridRows().some(r => iltStateOn(r, ev.id) === k))
          .map(k => `${ev.id}|${k}`),
      })).filter(g => g.values.length) : []),
      values: () => FACET_BY_KEY.ilt.groups().flatMap(g => g.values),
      labelFor: v => (ILT_REG_META[v.split('|')[1]] || {}).label || v,
      match: (r, v) => { const [id, st] = v.split('|'); return iltStateOn(r, id) === st; },
      matchSet: (r, chosen) => groupedMatch(r, chosen, (row, id, st) => iltStateOn(row, id) === st) },
    { key: 'asm', label: 'Assessments',
      groups: () => assessmentChecks().map(c => ({
        id: c.id, label: c.name || c.id,
        values: Object.keys(ASM_META)
          .filter(k => gridRows().some(r => asmStateOn(r, c.id) === k))
          .map(k => `${c.id}|${k}`),
      })).filter(g => g.values.length),
      values: () => FACET_BY_KEY.asm.groups().flatMap(g => g.values),
      labelFor: v => (ASM_META[v.split('|')[1]] || {}).label || v,
      match: (r, v) => { const [id, st] = v.split('|'); return asmStateOn(r, id) === st; },
      matchSet: (r, chosen) => groupedMatch(r, chosen, (row, id, st) => asmStateOn(row, id) === st) },
    /* *Pending evaluator* removed (owner call 2026-12-01: *"remove this"*). */
    { key: 'type', label: 'Type',
      values: () => Object.keys(PRIORITY_LABEL).filter(k => gridRows().some(r => typeOf(r) === k)),
      labelFor: v => PRIORITY_LABEL[v] || v,
      match: (r, v) => typeOf(r) === v },
    /* On what the CELL shows — a person's name where there is one, the
       mechanism where there is not — so *Rule based* is one value however
       many kinds of rule are behind it. */
    { key: 'source', label: 'Assigned by',
      values: () => [...new Set(gridRows().map(assignedByLabel).filter(Boolean))],
      labelFor: v => v,
      match: (r, v) => assignedByLabel(r) === v },
    { key: 'department', label: 'Department',
      values: () => [...new Set(gridRows().map(r => r.department).filter(Boolean))].sort(),
      labelFor: v => v,
      match: (r, v) => r.department === v },
  ];

  /* 🚩 `CRS-12` FILTERS ON ITS OWN COLUMNS (owner call 2026-12-08: *"add
     filters and settings here as well"*, on Archived enrolments). One facet
     per column an admin slices history by — Cycle, Course version, Progress
     at archive, Archived by — each reading the value its cell draws, so a row
     the filter returns is a row whose cell says so. No enrolment-status facet:
     every row here is Archived. Same `DOM-73` panel, same draft-then-apply. */
  const ARCHIVE_FACETS = [
    { key: 'cycle', label: 'Cycle',
      values: () => [...new Set(archivedRows().map(cycleOf))].sort().reverse(),
      labelFor: v => v,
      match: (r, v) => cycleOf(r) === v },
    { key: 'version', label: 'Course version',
      values: () => [...new Set(archivedRows().map(r => r.version || 1))].sort((a, b) => b - a),
      labelFor: v => (v === currentVersion() ? `v${v} (latest)` : `v${v}`),
      match: (r, v) => (r.version || 1) === v },
    { key: 'status', label: 'Progress at archive',
      values: () => PROGRESS_ORDER.filter(k => archivedRows().some(r => progressShown(r) === k)),
      labelFor: v => (PROGRESS_META[v] || {}).label || v,
      match: (r, v) => progressShown(r) === v },
    { key: 'archivedBy', label: 'Archived by',
      values: () => [...new Set(archivedRows().map(r => r.archive && r.archive.by).filter(Boolean))].sort(),
      labelFor: v => v,
      match: (r, v) => !!(r.archive && r.archive.by === v) },
  ];
  /* The page is one view or the other for its whole life (`VIEW_ARCHIVED` is
     read from the URL once), so the facet set is chosen once too. */
  const FACETS = VIEW_ARCHIVED ? ARCHIVE_FACETS : ROSTER_FACETS;
  /* The rows a facet counts against — the panel's numbers. */
  const facetBase = () => (VIEW_ARCHIVED ? archivedRows() : gridRows());
  const FACET_BY_KEY = new Proxy({}, { get: (_, k) => FACETS.find(f => f.key === k) });
  /* The facets' readings of the two summary cells. A row whose cell shows —
     (a request, a declined request) has no ILT or assessment state to match. */
  const noSummary = r => ['approval_pending', 'declined'].includes(enrolmentOf(r));
  /** The course's ILT events, once each, in outline order — the filter's sections. */
  function iltEventsForFilter() {
    const seen = new Set();
    return courseIlts().filter(g => !seen.has(g.record.id) && seen.add(g.record.id))
      .map(g => ({ id: g.record.id, name: g.record.name || g.lesson.title }));
  }
  const iltStateOn = (r, eventId) => {
    if (noSummary(r)) { return null; }
    const l = iltSummary(r).lines.find(x => x.eventId === eventId);
    return l ? l.state : null;
  };
  const asmStateOn = (r, checkId) => {
    if (noSummary(r)) { return null; }
    const l = assessmentSummary(r).lines.find(x => x.check.id === checkId);
    return l ? l.state : null;
  };
  /** OR within a section, AND across sections. */
  function groupedMatch(r, chosen, test) {
    const byGroup = {};
    chosen.forEach(v => { const [id, st] = v.split('|'); (byGroup[id] = byGroup[id] || []).push(st); });
    return Object.entries(byGroup).every(([id, states]) => states.some(st => test(r, id, st)));
  }

  /* 🚩 TYPE IS THE ENROLMENT'S PRIORITY (2026-12-01, with Edit Enrolment).
     `CRS-11` assigns with one of four — Mandatory · Required · Recommended ·
     Optional — and writes `priority` on the row; the seed only ever carried
     the `mandatory` flag. A row with a `priority` shows it, one without falls
     back to the flag, so picking *Required* in the panel does not come back
     reading *Optional*. */
  const PRIORITY_LABEL = { mandatory: 'Mandatory', required: 'Required', recommended: 'Recommended', optional: 'Optional' };
  const priorityOf = r => (PRIORITY_LABEL[r.priority] ? r.priority : (r.mandatory ? 'mandatory' : 'optional'));
  const typeOf = r => priorityOf(r);
  const assignedByLabel = r => r.assignedBy || SOURCE_LABEL[r.source] || r.source || '';
  /* WHICH RULE — `enrollment.rule_id`, carried on the roster row as `ruleId`
     (`_roster.seed.js`), named from `ASG-01`'s rules: the seed, the ones
     created in this browser, and any rename saved over a seeded one — the
     same three layers `assignment-rules.js` reads. */
  const isRuleSource = r => r.source === 'rule_audience' || r.source === 'rule_skill_gap';
  function ruleCode(id) {
    const read = k => { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } };
    const rule = (window.LMS_ASSIGNMENT_RULES || []).concat(read('lms.asg.rules.v1')).find(x => x.id === id);
    return (rule && rule.code) || '';
  }
  /* `DOM-168` — the assignments behind one enrolment. The host names the
     rules and writes the enrolment line; the panel resolves which assignment
     sets what. */
  function openAssignments(r) {
    const list = r.assignments.map(a => Object.assign({}, a,
      a.kind === 'rule' ? { title: ruleName(a.ruleId) || 'Rule', code: ruleCode(a.ruleId) } : {}));
    const e = enrolmentOf(r);
    LMSAssignmentsPanel.open({
      name: r.name,
      course: (course() || {}).title || '',
      enrolment: ENROLMENT_META[e] || null,
      assignments: list,
    });
  }
  function ruleName(id) {
    if (!id) { return ''; }
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || d) || JSON.parse(d); } catch (e) { return JSON.parse(d); } };
    const edit = read('lms.asg.edits.v1', '{}')[id] || {};
    const rule = (window.LMS_ASSIGNMENT_RULES || []).concat(read('lms.asg.rules.v1', '[]')).find(x => x.id === id);
    return edit.name || (rule && rule.name) || '';
  }

  /* `locked` is the identity column: a table whose rows cannot be told apart is
     not a shorter table, it is a broken one. `DOM-74` locks the same one on every
     listing for the same reason. */
  /* EVERY column carries a width (owner call 2026-10-01: *"distribute column
     widths properly"*). Employee had none, so under `table-layout: fixed` it
     absorbed ALL the spare — 716px against 160 for the rest, a name column wider
     than the other four put together. With every column stated the surplus is
     shared in proportion, which is what `CRS-01` and `OBJ-01` both do. */
  /* ONE COLUMN IS DELIBERATELY UNDECLARED, and that is the whole mechanism.
     `.course-table__table` is `table-layout: fixed`, so a table whose declared
     widths total LESS than its box hands the surplus out IN PROPORTION — which is
     how the 136px rail kept measuring 173, and before that how 188 measured 222.
     🚩 Percentages did not fix it either: they scale with the box while the two
     pixel columns do not, so the sums only ever agree at one viewport width.
     An AUTO column does fix it, at every width, because it absorbs the remainder
     by definition and leaves every declared width exactly as declared.
     Employee is the one to leave auto — it holds a name, a department and an
     avatar, so slack is useful there and nowhere else. The other five are sized
     to their content, which keeps Employee from running away the way it did on
     2026-10-01 when it was the ONLY sized thing on the table. */
  /* 🚩 EMPLOYEE IS SIZED AGAIN as of 2026-10-01, and the auto-column trick that
     replaced pixels earlier the same day is retired with it. That trick fixed a
     real bug — pixel widths totalling less than the box inflated every column and
     the sticky rail with them — and it only works while the declared widths FIT.
     The check columns broke that: four of them put the total past the scroller,
     so the one auto column had a negative remainder to absorb and collapsed,
     which is the squashed Employee cell with names running under the status.
     With every column stated the table simply exceeds its scroller and SCROLLS,
     which is what `OBJ-01` has always done with eleven columns and is the honest
     behaviour for a table that genuinely has more in it than fits. */
  /* Eleven columns (2026-12-01), so the table scrolls sideways — the honest
     behaviour noted above. Sized to content: Due date holds a date AND a tag,
     Progress a label over a bar, the two summaries a count. */
  const COL_W = {
    employee: 240, enrolment: 150, status: 170, enrolledAt: 140, dueAt: 140,
    type: 110, completedAt: 160, version: 130, source: 190, ilt: 190, assessments: 150,
    remarks: 200, remarkDetails: 320,
    cycle: 100, archivedAt: 140, archivedBy: 170, archiveReason: 320,
  };

  /* ---- The course's CHECKS, one column each ---------------------------------
     Owner call 2026-10-01. A course that contains assessments and ILT events gets
     one column per check, headed positionally (*Assessment 1*, *ILT 2*) with the
     record's real name in a `GLB-16` tooltip.

     🚩 POSITIONAL HEADERS, NAME IN THE TOOLTIP, and that is the owner's shape
     rather than mine — it is also right: *Branch Operations Recertification* is
     34 characters of header for a 110px column, and an admin scanning a roster
     is asking *which of this course's checks is outstanding*, which is an
     ordinal question. The name is one hover away for when it stops being.

     🚩 SECONDARY badges here, PRIMARY on the course status. The course status is
     the record's state; these are the parts it is made of. Drawing them the same
     weight would make six badges of equal loudness on one row and no way to see
     which one is the row's answer. */
  const CHECK_KIND = {
    assessment: { label: 'Assessment', statuses: {
      not_started:        { label: 'Not started',        tone: 'neutral' },
      in_progress:        { label: 'In progress',        tone: 'info' },
      pending_evaluation: { label: 'Pending evaluation', tone: 'warning' },
      completed:          { label: 'Completed',          tone: 'success' },
    } },
    ilt: { label: 'ILT', statuses: {
      not_started:        { label: 'Not started',        tone: 'neutral' },
      in_progress:        { label: 'Registered',         tone: 'info' },
      pending_attendance: { label: 'Pending attendance', tone: 'warning' },
      completed:          { label: 'Attended',           tone: 'success' },
      /* Answered, and answered NO. Not a pending state — the register is closed
         on this learner — but not a success either, so it reads grey rather than
         green. What an absence costs them is `CRS-03`'s completion rule. */
      absent:             { label: 'Absent',             tone: 'neutral' },
    } },
  };

  /* The checks on THIS course, each resolved to its real record so the tooltip
     can name it. A check whose record is missing is dropped rather than drawn as
     a column of blanks — a seed can go stale, and a column with no name is worse
     than no column. */
  function checks() {
    const list = (window.LMS_COURSE_CHECKS || {})[courseId] || [];
    const asms = window.LMS_ASSESSMENT_SEED || [];
    const ilts = window.LMS_ILT_EVENTS || [];
    const seen = { assessment: 0, ilt: 0 };
    return list.map(c => {
      const rec = c.kind === 'assessment'
        ? asms.find(a => a.id === c.id)
        : ilts.find(e => e.id === c.id);
      if (!rec) { return null; }
      seen[c.kind] += 1;
      return { key: `chk:${c.id}`, id: c.id, kind: c.kind,
               label: `${CHECK_KIND[c.kind].label} ${seen[c.kind]}`,
               name: rec.title || rec.name || c.id };
    }).filter(Boolean);
  }
  /* ===========================================================================
     THE ELEVEN COLUMNS (owner call 2026-12-01), in the owner's order:

       Employee · Enrolment status · Progress status · Enrolment date ·
       Due date · Course version · ILT event registration · Assessments ·
       Type · Assigned by · Completion date
     (reordered the same day — the last three moved to the end; a Start date
     column came and went the same day, see the note in `BASE_COLS`.)

     🚩 ENROLMENT LEADS PROGRESS NOW, reversing the 2026-10-04 order. The
     enrolment model makes the first the GATE on the second — progress only
     exists for an enrolment the learner can see — so a row now reads as the
     model does: are they on it, then how far are they.
     🚩 THE PER-CHECK COLUMNS ARE GONE (*Assessment 1*, *ILT 2* …), replaced by
     one summary per KIND with the detail on hover. Four check columns on a
     two-assessment, two-event course was already the widest part of the
     table, and a course with eight assessments would have been eight columns.
     *X/Y passed* and *X/Y registered* answer the roster's question — is
     anything still owed — at a fixed width, and the hover lists which.
     🚩 *Assigned on* is gone; *Enrolment date* replaces it. For an Upcoming
     enrolment that is the future START date, which is the date that matters.

     The two summaries appear only when the course HAS that kind of check, as
     the per-check columns did. `allCols()` is a function, not a constant,
     because `hasIlt()` walks the outline and cannot run while this module is
     still initialising (see `resolveTab`).
     =========================================================================== */
  const BASE_COLS = [
    { key: 'employee', label: 'Employee', locked: true },
    { key: 'enrolment', label: 'Enrolment status' },
    { key: 'status', label: 'Progress status' },
    { key: 'enrolledAt', label: 'Enrolment date' },
    { key: 'dueAt', label: 'Due date' },
    /* VERSION (owner call 2026-10-01: *"different employees can be on different
       versions of the course"*). An enrolment is pinned to the version it was
       made on; republishing does not drag everybody onto the new one. */
    { key: 'version', label: 'Course version' },
    { key: 'ilt', label: 'ILT event registration' },
    { key: 'assessments', label: 'Assessments' },
    /* 🚩 THE LAST FOUR ARE PAPERWORK (owner call 2026-12-01: *"move type,
       assigned by, start date, completion date to the end"*). The row reads
       who · where they stand · when it is due · what is still owed, and only
       then how the enrolment came about and when it was completed. */
    { key: 'type', label: 'Type' },
    { key: 'source', label: 'Assigned by' },
    /* 🚩 NO START DATE COLUMN — added and removed the same day (owner calls
       2026-12-01: *"add a start date column as well"*, then *"remove start
       date column"*). `startedAt` is still read: Mark as Complete refuses a
       completion date before it. */
    { key: 'completedAt', label: 'Completion date' },
    /* 🚩 REMARKS (owner call 2026-12-01: *"add 2 more columns remarks and
       remark details and fill some data related to archival or relevant
       details"*). Derived by `remarkOf` from facts the row already carries —
       no free-text remark field exists. §12.289. */
    { key: 'remarks', label: 'Remarks' },
    { key: 'remarkDetails', label: 'Remark details' },
  ];
  const assessmentChecks = () => checks().filter(c => c.kind === 'assessment');
  /* `CRS-12`'s columns: the record as it stood when it was archived, then the
     archive itself. No ILT, Assessments or Remarks — those are live-enrolment
     questions, and the Reason column is this table's remark. */
  const ARCHIVE_COLS = [
    { key: 'employee', label: 'Employee', locked: true },
    { key: 'cycle', label: 'Cycle' },
    { key: 'version', label: 'Course version' },
    { key: 'enrolledAt', label: 'Enrolment date' },
    { key: 'dueAt', label: 'Due date' },
    { key: 'status', label: 'Progress at archive' },
    { key: 'completedAt', label: 'Completion date' },
    { key: 'archivedAt', label: 'Archived on' },
    { key: 'archivedBy', label: 'Archived by' },
    { key: 'archiveReason', label: 'Reason' },
  ];
  function allCols() {
    if (VIEW_ARCHIVED) { return ARCHIVE_COLS; }
    return BASE_COLS.filter(c => (c.key !== 'ilt' || hasIlt())
      && (c.key !== 'assessments' || assessmentChecks().length > 0));
  }

  /* The course's current version — the top of `GLB-?`'s version list, or 1 when a
     course has no recorded history. A course always has a version; an empty
     history means nobody has republished it, not that it has none. */
  function currentVersion() {
    const list = (window.LMS_COURSE_VERSIONS || {})[courseId] || [];
    return list.reduce((hi, v) => Math.max(hi, v.no || 0), 0) || 1;
  }

  /* SORTING — `CRS-01`'s exactly: the same `.sortable` header, the same chevron
     pair, the same asc → desc → unsorted cycle. Ported rather than reinvented, so
     a sort means one thing across this product.

     🚩 Two columns do NOT sort alphabetically, and that is the whole of the work
     here. **Status** sorts by its position in `STATUS_META`, which is the
     LIFECYCLE — not started, in progress, the three pending states, completed —
     because A-to-Z would file *Completed* between *Pending* and *Not started*
     and bury the queue the row buttons exist to clear. **Assigned by** sorts on
     what the CELL shows, a person's name where there is one and the mechanism
     where there is not, for the same reason the facet groups on it: a sort that
     ordered by a value the column does not display is a sort you cannot check. */
  /* ===========================================================================
     TWO STATUSES, DERIVED FROM ONE (owner call 2026-10-04, from the *Enrolment &
     Assignment — UX Guide*, 5 Oct 2026)
     ---------------------------------------------------------------------------
     The guide's third principle: *"Enrolment status and progress are separate.
     Enrolment status = where the learner stands administratively. Progress = how
     far through the content they are. Show both; never merge them into one
     badge."*

     `Course status` was that merged badge. So was the thing underneath it —
     `enrollment.status` in `LMS Data/schema.sql` is
     `not_started | in_progress | completed | expired | waived | cancelled`,
     which is three progress values and three enrolment values in one column.
     §12.165 records that; this is the UI half.

     🚩 DERIVED, NOT STORED, which is what keeps this additive. `r.status` stays
     exactly what it was: the seed writes it, `GLB-?`'s roster store reads it,
     `_course-checks.seed.js` derives the per-check columns from it and
     `statusFromChecks` writes it back, and `ROW_ACTION` keys off it. None of
     that moves. Two maps read it and produce the two badges, so the split is a
     rendering of the same fact and cannot drift from it.
     When the schema grows the second column, these maps are the migration.
     =========================================================================== */

  /* THREE OPEN, THREE CLOSED — the guide's six, in its own words. `Registered`
     is the label a SESSION enrolment takes; a course enrolment says Enrolled,
     and the session work is where that branch belongs. */
  /* 🚩 SEVEN, THE ENROLMENT MODEL'S OWN (owner call 2026-12-01, the *4.3
     Enrolment status model* table). Open: Approval pending · Upcoming ·
     Enrolled. Closed: Waived · Expired · Declined (final) · Archived.
     *Waitlisted* is gone — it is a SESSION state (`DOM-159`), never a course
     enrolment one, and the model does not list it. Order is the model's. */
  const ENROLMENT_META = {
    approval_pending: { label: 'Approval pending', tone: 'warning' },
    upcoming:         { label: 'Upcoming',         tone: 'info' },
    enrolled:         { label: 'Enrolled',         tone: 'success' },
    waived:           { label: 'Waived',           tone: 'neutral' },
    expired:          { label: 'Expired',          tone: 'neutral' },
    declined:         { label: 'Declined',         tone: 'neutral' },
    archived:         { label: 'Archived',         tone: 'neutral' },
  };

  /* 🚩 FOUR, NOT THREE. *Awaiting sign-off* is the guide's one in-between state,
     for a course that needs completion approval — and it is where our three
     pending_* statuses land. Nothing is lost by collapsing them: the per-check
     columns beside this one already name WHICH check is outstanding, and
     `DOM-152`'s row action derives from the checks rather than from the status.
     Three near-identical badges were saying what the columns next to them say
     better. */
  /* 🚩 THE MODEL'S FOUR (owner call 2026-12-01): Not started · In progress
     (drawn as a bar with its %) · Completed · Not passed — *only once every
     attempt is used*. *Awaiting sign-off* is gone from the SCREEN: the model
     is explicit that assessments waiting to be marked are not shown beside the
     progress, and surface as a remark once the enrolment is overdue (`dueCell`).
     `progressOf` still returns `awaiting` internally — `rowPlan` needs to know
     the learner has nothing left to do — and `progressShown` folds it into In
     progress for display, filter and sort. */
  const PROGRESS_META = {
    not_started: { label: 'Not started', tone: 'neutral' },
    in_progress: { label: 'In progress', tone: 'info' },
    completed:   { label: 'Completed',   tone: 'success' },
    not_passed:  { label: 'Not passed',  tone: 'error' },
  };

  /* The map. `null` progress means *keep whatever they had* — a closed
     enrolment does not erase how far the learner got, and the guide is explicit
     that archiving keeps the status underneath. `progressOf` resolves it from
     the row's own dates. */
  const SPLIT = {
    pending_enrolment:  ['approval_pending', 'not_started'],
    not_started:        ['enrolled', 'not_started'],
    in_progress:        ['enrolled', 'in_progress'],
    pending_evaluation: ['enrolled', 'awaiting'],
    pending_attendance: ['enrolled', 'awaiting'],
    pending_approval:   ['enrolled', 'awaiting'],
    completed:          ['enrolled', 'completed'],
    not_passed:         ['enrolled', 'not_passed'],
    waived:             ['waived', null],
    expired:            ['expired', null],
    cancelled:          ['declined', null],
  };

  /* `r.enrolment` WINS WHERE IT IS SET (2026-12-01). Upcoming and Archived sit
     ON TOP of a progress state rather than replacing it — an archived learner
     was somewhere in the course when they were set aside — so they cannot be
     values of the one merged `status` without losing that. The seed sets it on
     those rows and this page's transitions write it; everything else is still
     read off `status`. §12.165 is the real fix. */
  const enrolmentOf = r => r.enrolment || (SPLIT[r.status] || SPLIT.not_started)[0];

  /* 🚩 A CLOSED ENROLMENT'S PROGRESS COMES FROM ITS OWN DATES, not from a
     guess. `completedAt` and `startedAt` are on every roster row — real columns
     in `enrollment` — so a waived learner who was halfway through still reads
     *In progress · Waived* rather than losing it. */
  /* 🚩 AWAITING SIGN-OFF ONLY WHEN THERE IS NOTHING LEFT FOR THE LEARNER TO DO
     (owner call 2026-10-05). The three `pending_*` statuses mapped straight to
     *Awaiting sign-off*, which was right about the CHECK and wrong about the
     row: a learner can be sitting on an ILT whose register has not been taken
     AND still have three lessons untouched, and that row read as though the only
     thing standing between them and a completion was somebody else's paperwork.

     The checks say which it is — a check carries `not_started` or `in_progress`
     while the LEARNER still owes it, and `pending_evaluation`/`pending_attendance`
     once they have done their bit and somebody else owes theirs. So a row with
     both reads *In progress*, and the per-check columns beside it still name the
     one that is waiting on a person.

     This is also what makes `rowPlan` able to find two people worth chasing on
     one row: the learner, because there are lessons left, and the approver,
     because a check is pending. §12.165 is still the real fix — two columns
     instead of one — and this is the same derivation getting closer to it. */
  function learnerOwes(r) {
    return Object.keys(r.checks || {}).some(k => {
      const v = r.checks[k];
      return v === 'not_started' || v === 'in_progress';
    });
  }

  function progressOf(r) {
    const mapped = (SPLIT[r.status] || SPLIT.not_started)[1];
    if (mapped === 'awaiting' && learnerOwes(r)) { return 'in_progress'; }
    if (mapped) { return mapped; }
    if (r.completedAt) { return 'completed'; }
    if (r.startedAt) { return 'in_progress'; }
    return 'not_started';
  }

  /* WHAT THE PROGRESS COLUMN SHOWS. Nothing (`null`, drawn as *—*) where the
     model gives the record no progress to speak of: a request nobody has
     answered, a request declined, and an Upcoming enrolment the learner cannot
     open yet. Every other enrolment keeps the progress it has, closed ones
     included — the model says a completed learner keeps Completed on expiry. */
  function progressShown(r) {
    const e = enrolmentOf(r);
    if (e === 'approval_pending' || e === 'declined' || e === 'upcoming') { return null; }
    const p = progressOf(r);
    return p === 'awaiting' ? 'in_progress' : p;
  }

  /** Percentage through the content, off `done`/`total` — the items the learner
      has finished. A completed record is 100 whatever was counted. */
  function pctOf(r) {
    if (progressShown(r) === 'completed') { return 100; }
    return r.total ? Math.round(((r.done || 0) / r.total) * 100) : 0;
  }

  /* ===========================================================================
     A FORCED COMPLETION SAYS SO WHERE IT IS READ (owner call 2026-12-01: *"there
     could be a scenario when the admin marked the course as complete for the
     user but user only did 20% of progress, we have to add a info icon for such
     completed status and show these details on hover"*)
     ---------------------------------------------------------------------------
     `pctOf` reports 100 for any completed record — right for the bar, wrong as
     a fact about the learner. `learnerPct` is what they actually covered, off
     `done`/`total`, and the tooltip prints it so *Completed* cannot be read as
     *did the course*. One sentence for both places the icon sits (Progress
     status and Completion date), so they cannot drift.
     =========================================================================== */
  const learnerPct = r => (r.total ? Math.round(((r.done || 0) / r.total) * 100) : 0);

  /* 🚩 A CARD, NOT A SENTENCE (owner call 2026-12-01: *"design this tooltip
     better"*). It was one `GLB-16` string — who, when, the %, the reason —
     wrapped to six lines at 240px, which read as a paragraph to be parsed
     rather than four facts to be scanned. Now `DOM-129`'s `.ui-card` in a
     `--facts` variant: a head, a label/value list (the person with their
     initials, the two dates, the learner's real progress as a small
     `[SDS: Progress]` bar), and the reason under a hairline as the one thing
     that IS prose. The completion date row appears only when it differs from
     the day it was marked — Mark as Complete can back-date. */
  function forcedCardHtml(r) {
    const f = r.forced;
    if (!f) { return ''; }
    const marked = dueText(f.at || r.completedAt);
    const done = dueText(r.completedAt);
    const pct = learnerPct(r);
    const who = f.by || 'An admin';
    const initials = who.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2);
    const label = `Marked complete by ${who} on ${marked}. The learner had completed ${pct}% of the course.`
      + (f.reason ? ` Reason: ${f.reason}` : '');
    return `<span class="sds-tooltip-wrapper ui-hover crm-done__info">
        <span class="crm-done__trigger" tabindex="0" role="img" aria-label="${esc(label)}">${INFO_DOT}</span>
        <span class="sds-tooltip-card ui-card ui-card--facts" role="tooltip">
          <strong class="ui-card__head">Marked complete by an admin</strong>
          <dl class="ui-card__facts">
            <dt>Marked by</dt>
            <dd><span class="tt-person"><span class="tt-av">${esc(initials)}</span>${esc(who)}</span></dd>
            <dt>Marked on</dt><dd>${esc(marked)}</dd>
            ${done && done !== marked ? `<dt>Completion date</dt><dd>${esc(done)}</dd>` : ''}
          </dl>
          ${/* LEARNER PROGRESS AS THE TABLE DRAWS IT (owner call 2026-12-01:
               *"use sds progress bar for the learner progress"*) — `[SDS:
               Progress]` Medium, Text Position = Top, the same anatomy as the
               Progress status cell, at the card's full width. It was a 2px
               `--small` bar squeezed into the value column of the list. */''}
          <span class="sds-progress-bar sds-progress-bar--medium ui-card__progress"
                role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
            <span class="sds-progress-bar__row">
              <span class="sds-progress-bar__label">Learner progress</span>
              <span class="sds-progress-bar__value">${pct}%</span>
            </span>
            <span class="sds-progress-bar__track"><span class="sds-progress-bar__fill" style="--sds-progress-value:${pct}%"></span></span>
          </span>
          ${f.reason ? `<span class="ui-card__note">
            <span class="ui-card__note-label">Reason</span>
            <span class="ui-card__note-body">${esc(f.reason)}</span>
          </span>` : ''}
        </span>
      </span>`;
  }

  /** The Expired badge's reason, or '' when the record does not say. */
  function expiryText(r) {
    const x = r.expiry;
    if (!x || !x.reason) { return ''; }
    const when = x.at ? ` on ${dueText(x.at)}` : '';
    const by = x.by ? ` by ${x.by}` : '';
    return ({
      period_ended:    `Expired: the enrolment period ended${when}.`,
      course_archived: `Expired: the course was archived${by}${when}.`,
      end_access:      `Expired: the course was unpublished with End access now${by}${when}.`,
    })[x.reason] || '';
  }

  /* ---- Remarks ----------------------------------------------------------------
     ONE remark per row — the latest admin-facing fact about the enrolment, as
     a short label (Remarks) and a sentence (Remark details). Read off what the
     transitions already write; the row's CURRENT state wins over its history,
     so an archived row says why it is archived, not that it was once edited.
       archived → waived → expired → declined → marked complete → moved to the
       latest version → enrolment edited → request approved
     🚩 §12.289: there is no remark field in the schema, so a row whose story
     is none of these shows —, and only the newest of its facts is shown. */
  const onDay = iso => (iso ? ` on ${dueText(iso)}` : '');
  const byWho = who => (who ? ` by ${who}` : '');
  /* *Assigned by {who} on {date}* — the Upcoming tag's tooltip. */
  const BY_SOURCE = {
    admin: 'an admin', manager: 'their manager', rule_audience: 'a rule',
    rule_skill_gap: 'a rule', path_cascade: 'a learning path',
  };
  function assignedTip(r) {
    if (!r.assignedBy && r.source === 'self') { return `Self enrolled${onDay(r.assignedAt)}`; }
    const who = r.assignedBy || BY_SOURCE[r.source] || '';
    return who ? `Assigned${byWho(who)}${onDay(r.assignedAt)}` : '';
  }
  function remarkOf(r) {
    const e = enrolmentOf(r);
    const why = t => (t ? `: ${t}` : '.');
    if (e === 'archived' && r.archive) {
      return { label: 'Archived', detail: `Archived${byWho(r.archive.by)}${onDay(r.archive.at)}${why(r.archive.reason)}` };
    }
    if (e === 'waived') {
      const w = r.waive || {};
      return { label: 'Enrolment waived', detail: `Waived${byWho(w.by)}${onDay(w.at)}${why(r.waiveReason)}` };
    }
    if (e === 'expired' && r.expiry) {
      return { label: r.expiry.reason === 'period_ended' ? 'Enrolment period ended' : 'Course archived',
               detail: expiryText(r) };
    }
    if (e === 'declined') {
      return { label: 'Request declined', detail: `Declined${why(r.rejectNote)}` };
    }
    if (r.forced) {
      return { label: 'Marked complete by admin', detail: `Marked complete${byWho(r.forced.by)}${onDay(r.forced.at)}${why(r.forced.reason)}` };
    }
    if (r.movedFrom) {
      const m = r.movedFrom;
      return { label: 'Moved to latest version',
               detail: `Moved from v${m.version} to v${r.version}${byWho(m.by)}${onDay(m.at)}${m.reason ? `: ${m.reason}` : '. Progress on the old version was archived.'}` };
    }
    if (r.lastEdit) {
      return { label: 'Enrolment edited', detail: `Edited${byWho(r.lastEdit.by)}${onDay(r.lastEdit.at)}${why(r.lastEdit.reason)}` };
    }
    if (r.approveNote) {
      return { label: 'Request approved', detail: `Approved${byWho(r.approvedBy)}${onDay(r.approvedAt)}: ${r.approveNote}` };
    }
    return null;
  }

  const ENROLMENT_ORDER = Object.keys(ENROLMENT_META);
  const PROGRESS_ORDER = Object.keys(PROGRESS_META);

  /* 🚩 KEPT, though nothing sorts by it any more (2026-10-04): `STATUS_META` is
     still the stored vocabulary — the seed, the roster store, `DOM-152`'s
     settle and `ROW_ACTION` all speak it — and this is its canonical order.
     The two columns sort by their own orders above. */
  const STATUS_ORDER = Object.keys(STATUS_META);
  let sortKey = null, sortDir = 'asc';

  function sortValue(r, key) {
    const time = iso => (iso ? new Date(iso).getTime() : Infinity);
    switch (key) {
      case 'employee':    return (r.name || '').toLowerCase();
      case 'enrolment':   return ENROLMENT_ORDER.indexOf(enrolmentOf(r));
      /* Sorts by the LIFECYCLE, not alphabetically, and In progress by how far
         along — so a sort by progress reads 0% to 100% inside the band. No
         progress at all (a request, an Upcoming) sorts first. */
      case 'status': {
        const p = progressShown(r);
        return p ? PROGRESS_ORDER.indexOf(p) * 1000 + (p === 'in_progress' ? pctOf(r) : 0) : -1;
      }
      case 'version':     return r.version || 1;
      case 'source':      return assignedByLabel(r).toLowerCase();
      case 'type':        return Object.keys(PRIORITY_LABEL).indexOf(priorityOf(r));
      /* Dates compare as TIME, not as the dd/mm/yyyy the cell prints — that
         string sorts by day-of-month. A missing date sorts last by taking
         Infinity. */
      case 'enrolledAt':  return time(enrolledAtOf(r));
      case 'completedAt': return progressShown(r) === 'completed' ? time(r.completedAt) : Infinity;
      case 'dueAt':       return time(r.dueAt);
      case 'ilt':         return iltSummary(r).registered;
      case 'assessments': return assessmentSummary(r).passed;
      case 'cycle':         return cycleOf(r);
      case 'archivedAt':    return r.archive ? time(r.archive.at) : Infinity;
      case 'archivedBy':    return ((r.archive && r.archive.by) || '').toLowerCase();
      case 'archiveReason': return ((r.archive && r.archive.reason) || '').toLowerCase();
      case 'remarks':       { const m = remarkOf(r); return m ? m.label.toLowerCase() : '\uffff'; }
      case 'remarkDetails': { const m = remarkOf(r); return m ? m.detail.toLowerCase() : '\uffff'; }
      default: return '';
    }
  }

  function applySort(list) {
    if (!sortKey) { return list; }
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = sortValue(a, sortKey), bv = sortValue(b, sortKey);
      if (av < bv) { return -1 * dir; }
      if (av > bv) { return 1 * dir; }
      return 0;
    });
  }

  /* asc → desc → unsorted, which is `CRS-01`'s cycle. The third press matters:
     the seed order is the order the enrolments were made, and there has to be a
     way back to it. */
  function sortBy(key) {
    if (sortKey === key) {
      if (sortDir === 'asc') { sortDir = 'desc'; } else { sortKey = null; sortDir = 'asc'; }
    } else { sortKey = key; sortDir = 'asc'; }
    renderTable();
  }

  /* The same circle-i every *there is more to know here* mark in this product
     uses. On the header rather than beside the label so the whole cell is the
     hover target — a 14px dot is a small thing to find on a sortable header you
     are also trying to click. */
  const INFO_DOT = '<span class="crm-th-info" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span>';

  /* A header's own info mark — its tooltip on the ICON, so the rest of the
     `<th>` keeps *Sort by …* and a click on the icon does not sort (see the
     sort handler). Only Assessments has one.
     🚩 ASSESSMENTS COUNTS ONLY WHAT NEEDS EVALUATION (owner call 2026-12-01:
     *"add a info icon to say that only assessment requiring evaluation will be
     shown here with number of assessments and names"*). The column's set is
     the course's assessment CHECKS (`LMS_COURSE_CHECKS`), the ones an evaluator
     signs off; no assessment record carries a *requires evaluation* flag of
     its own — §12.290. */
  function headInfo(key) {
    if (key !== 'assessments') { return ''; }
    const names = assessmentChecks().map(c => c.name).filter(Boolean);
    if (!names.length) { return ''; }
    const n = names.length;
    /* COUNT, NOT NAMES (owner call 2026-12-01: *"no need of names here since
       it is there in the row hover"*) — each row's card lists them. */
    const tip = `Only assessments that need evaluation are shown here. This course has ${n}.`;
    return `<span class="crm-th-info crm-th-info--own" data-tooltip="${esc(tip)}" tabindex="0" role="img"
                  aria-label="${esc(tip)}">${INFO_DOT.replace('<span class="crm-th-info" aria-hidden="true">', '').replace(/<\/span>$/, '')}</span>`;
  }

  const SORT_ICO = '<span class="sort-ico"><svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline class="sort-up" points="2 5.5 5 2.5 8 5.5"/><polyline class="sort-down" points="2 8.5 5 11.5 8 8.5"/></svg></span>';

  /* Selection is held by EMPLOYEE ID, not by row index — the table is filtered
     and sorted under it, and an index would select whoever happened to land in
     that position after the next keystroke. */
  let selected = new Set();

  const emptyFilters = () => FACETS.reduce((o, f) => (o[f.key] = [], o), {});
  let activeFilters = emptyFilters();
  let draftFilters = emptyFilters();
  let hiddenCols = new Set();
  let density = 'comfort';
  let query = '';

  const matchesFilters = (r, set) => FACETS.every(f => {
    const chosen = set[f.key];
    if (!chosen.length) { return true; }
    return f.matchSet ? f.matchSet(r, chosen) : chosen.some(v => f.match(r, v));
  });
  const activeFilterCount = () => FACETS.reduce((n, f) => n + activeFilters[f.key].length, 0);

  /* ===========================================================================
     THE ENROLMENT SEGMENTED FILTER (owner call 2026-12-01: *"add segmented
     tabs for enrolment status based filtering"*, then *"keep all closed like
     waived, declined, expired in one and rest all separate"*)
     ---------------------------------------------------------------------------
     `[SDS: Segmented Control 27129-69114]` — `.sds-segmented`, the same
     component and the same row-above-the-search placement as `OBJ-01`'s
     All · Assessments · ILTs. Five segments: All, the three OPEN statuses one
     each, and the four CLOSED ones together, which is where the model itself
     draws its line (*4.3*'s Open / Closed column) and keeps the control at
     SDS's five.
     🚩 SDS says a segmented control switches a VIEW and is not for filtering;
     `OBJ-01` set the precedent of using it this way by owner call, and this is
     the second. The filter panel's Enrolment status facet still narrows to one
     closed status, and the two combine (AND).
     COUNTS respond to the search and the panel's filters — each badge says
     how many rows that segment would show right now — and a zero shows no
     badge, as on `OBJ-01`.
     =========================================================================== */
  /* Archived left this set (2026-12-01): archived rows live on `CRS-12`, not
     in this grid. */
  const CLOSED_ENROLMENT = ['waived', 'expired', 'declined'];
  const ENR_SEGMENTS = [
    { key: 'all',              label: 'All',              match: () => true },
    { key: 'approval_pending', label: 'Approval Pending', match: e => e === 'approval_pending' },
    { key: 'upcoming',         label: 'Upcoming',         match: e => e === 'upcoming' },
    { key: 'enrolled',         label: 'Enrolled',         match: e => e === 'enrolled' },
    { key: 'closed',           label: 'Closed',           match: e => CLOSED_ENROLMENT.includes(e),
      tip: 'Waived, expired and declined' },
  ];
  let enrSeg = 'all';

  /* ---- `DOM-71` pagination (owner call 2026-12-01: *"add table pagination"*)
     `lms-pager.js`, the one implementation — this page was one of §12.171's
     nine hand-written copies (a bare *N records* line with no pages at all),
     and is now a host of the module instead. The page and size live here,
     because this page filters and re-renders; the module turns them into the
     row. Back to page 1 whenever the LIST changes under it — search, segment,
     filters, page size — and not on a sort, which reorders the same rows. */
  let page = 1;
  let pageSize = 10;
  /** The rows on the current page, out of the sorted, filtered list. */
  const pageRows = () => (window.LMSPager
    ? LMSPager.slice(applySort(visibleRows()), page, pageSize)
    : applySort(visibleRows()));

  /* Name and department, because the avatar cell shows both and a search that
     ignored half of what is on screen would read as broken. Search and the
     panel's filters only — the segment is applied on top, so its badges can
     count from this. */
  /* 🚩 ARCHIVED ROWS ARE NOT IN THIS GRID (owner call 2026-12-01: *"keeping
     them here will increase this table so we need a separate tab to maintain
     those rows"*). Every cycle archives the last one, so the archive grows by a
     course's whole audience each run — `CRS-12` holds it. */
  const gridRows = () => roster().filter(r => enrolmentOf(r) !== 'archived');

  /* `CRS-12`'s rows: the roster's own admin-archived enrolments, then the
     earlier cycles' (`_archived-enrolments.seed.js`), which never enter
     `roster()` — see that file for why. `pastCycle` marks the second kind:
     they have no row action, because their `employeeId` also names the
     employee's CURRENT enrolment and every action looks rows up by it. */
  function archivedRows() {
    const live = roster().filter(r => enrolmentOf(r) === 'archived');
    const past = ((window.LMS_ARCHIVED_ENROLMENTS || {})[courseId] || [])
      .map(r => Object.assign({ enrolment: 'archived', pastCycle: true }, r));
    return live.concat(past);
  }
  /** The run an archived enrolment belonged to: its own `cycle`, else the year
      it was enrolled. */
  const cycleOf = r => r.cycle || String(new Date(r.startAt || r.assignedAt || Date.now()).getUTCFullYear());

  function filteredRows() {
    const q = query.trim().toLowerCase();
    return (VIEW_ARCHIVED ? archivedRows() : gridRows())
      .filter(r => matchesFilters(r, activeFilters)).filter(r => !q
      || (r.name || '').toLowerCase().includes(q)
      || (r.department || '').toLowerCase().includes(q));
  }

  function visibleRows() {
    if (VIEW_ARCHIVED) { return filteredRows(); }
    const seg = ENR_SEGMENTS.find(x => x.key === enrSeg) || ENR_SEGMENTS[0];
    return filteredRows().filter(r => seg.match(enrolmentOf(r)));
  }

  /* Repainted WITH the table, not with the toolbar: the badges count what the
     search and filters leave, so every keystroke moves them — and the toolbar
     is deliberately not repainted on a keystroke (the caret). */
  function renderSeg() {
    const host = $('crmSeg');
    if (!host) { return; }
    const base = filteredRows();
    host.innerHTML = `
      <div class="sds-segmented" role="tablist" aria-label="Filter by enrolment status">
        ${ENR_SEGMENTS.map(seg => {
          const on = seg.key === enrSeg;
          const n = base.filter(r => seg.match(enrolmentOf(r))).length;
          return `<button class="sds-segmented__item${on ? ' is-active' : ''}" role="tab" type="button"
                    aria-selected="${on}" data-crm-seg="${seg.key}"${
                    seg.tip ? ` data-tooltip="${esc(seg.tip)}"` : ''}>${esc(seg.label)}${
                    n ? `<span class="sds-segmented__badge">${n}</span>` : ''}</button>`;
        }).join('')}
      </div>`;
  }

  function renderUsers() {
    return `
      <div class="crm-pane">
        ${/* 🚩 ARCHIVED ENROLMENTS IS A LINK BUTTON BESIDE THE SEGMENTS (owner
             call 2026-12-01: *"lets put this as a link button above this in
             parallel to segmented tabs with this icon. remove this icon from
             this toolbar and place it there for better visibility"*). It was
             the fourth icon in the toolbar's `.tb-seg`, where a page change
             sat among in-place tools and read as one of them. Here it sits
             with the other way of slicing the roster, by status, and carries a
             label. Still an `<a>`, because it goes to another page (`CRS-12`).
             🚩 The glyph is a generic history mark, not yet checked against
             the SDS Icon Library. */''}
        <div class="crm-seg-row">
          <div id="crmSeg"></div>
          <a class="cf-btn cf-btn--link" id="crmHistoryBtn" href="${esc(archiveUrl())}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l3 2"/></svg>
            Archived enrolments
          </a>
        </div>
        ${toolbarHtml()}
        <div class="course-listing__shell" id="crmShellBox">
          <div id="crmTableWrap"></div>
        </div>
      </div>`;
  }

  function toolbarHtml() {
    return `
      <div class="course-listing__toolbar">
        <div class="course-listing__filters">
          <div class="search-wrap search-wrap--always">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>
            <input class="sds-input" id="crmSearch" type="search" placeholder="Search assigned employees"
                   aria-label="Search assigned employees" autocomplete="off" value="${esc(query)}">
          </div>
        </div>
        <div class="course-listing__tools">
          ${/* A MENU, not a plain button (owner call 2026-10-01) — `CRS-11` owns
               the three entries and what each one opens, so this host renders a
               trigger and nothing else. The caret says it opens a menu, which is
               the same affordance `OBJ-01`'s Add object carries. */''}
          <button class="cf-btn cf-btn--primary course-listing__create" type="button" data-crm-act="assign"
                  aria-haspopup="menu" aria-expanded="false">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 3.5v9M3.5 8h9" stroke-linecap="round"/></svg>
            ${/* **Assign learners** (owner call 2026-10-01), with *Learner
                 Management* above it. §11's word for somebody taking a course is
                 *learner*; the people you pick from are EMPLOYEES, which is why
                 the panel's own step is still *Select Employees* — assigning is
                 the act that turns one into the other, so the verb's object is a
                 learner and the list's rows are employees. */''}
            Assign learners
            <span class="chev" aria-hidden="true">▾</span>
          </button>
          <div class="tb-seg">
            <button class="course-listing__icon-btn" id="crmFilterBtn" type="button"
                    aria-label="Filter assigned employees" data-tooltip="Filter">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            </button>
            <button class="course-listing__icon-btn" id="crmSettingsBtn" type="button"
                    aria-label="Table settings" data-tooltip="Column settings">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
            ${/* 🚩 PLACEHOLDER (owner call 2026-12-01: *"add one more action to
                 export this grid in csv, no functionality needed, just place
                 icon"*). Glyph is SDS Icon Library *Export*, Small 16px
                 (Figma V7v9u58ygmjUXjQF8KpA1S node 2263:1050), stroke moved to
                 `currentColor`. No handler — what the CSV carries (current page
                 vs all, filters, hidden columns) is §12.288. */''}
            <button class="course-listing__icon-btn" id="crmExportBtn" type="button"
                    aria-label="Export CSV" data-tooltip="Export CSV">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.0192 4.97607H11.5096C9.02452 4.97607 7.00998 6.99062 7.00998 9.47569V10.4756"/><path d="M11.01 2.47656L13.5098 4.97635L11.01 7.47614"/><path d="M7.00746 2.47656H3.50586C2.95357 2.47656 2.50586 2.92428 2.50586 3.47656V12.5078C2.50586 13.0601 2.95357 13.5078 3.50586 13.5078H12.5098C13.0621 13.5078 13.5098 13.0601 13.5098 12.5078V8.99503"/></svg>
            </button>
            ${/* History → `CRS-12` moved out to `.crm-seg-row` (2026-12-01). */''}
          </div>
        </div>
      </div>`;
  }

  /* The TABLE only. Separate from `renderUsers` because search runs on every
     keystroke and rebuilding the toolbar would take the caret with it — the trap
     §16 records about every search box in this preview. */
  /* `DOM-72`'s bulk strip, the one every listing uses — absolute against the
     shell so it sits over the foot of the table rather than pushing it.
     Unenroll left it 2026-12-08 (row-only, PRD v1.3).
     Assigning MORE people is the toolbar's job and
     has nothing to do with a selection, and changing a due date in bulk is a
     real action that needs its own decision (§12) rather than a guess here. */
  /* The strip's buttons: the first two actions. Unenroll is never here — it
     is row-only (PRD v1.3, owner call 2026-12-08). */
  function bulkShown(picked) {
    return bulkActions(picked).slice(0, 2);
  }
  function bulkBarHtml(n, visible, picked) {
    /* 🚩 BY STATUS (owner call 2026-12-08) — `bulkActions` decides; this only
       lays them out. One primary per layout: the first action, rightmost. */
    const acts = bulkActions(picked);
    const shown = bulkShown(picked);
    const more = acts.length > shown.length;
    const kind = picked[0] ? statusLabel(enrolmentOf(picked[0])) : '';
    return `
      <div class="bulk-action-bar" role="region" aria-live="polite">
        <span class="bab-count"><strong>${n}</strong>/${visible} ${esc(kind)} records</span>
        ${n < visible ? '<button class="cf-btn cf-btn--inverse-tertiary bab-selectall" type="button" data-crm-act="select-all">Select all</button>' : ''}
        <span class="bab-spacer"></span>
        ${shown.slice().reverse().map((k, i, arr) => `<button class="cf-btn ${
            i === arr.length - 1 ? 'cf-btn--inverse-primary' : 'cf-btn--inverse-secondary'}" type="button"
            data-crm-bulk="${esc(k)}">${esc(BULK_BTN[k])}</button>`).join('')}
        ${more ? `<button class="bab-kebab" type="button" data-crm-act="bulk-more" aria-haspopup="menu"
                aria-label="More bulk actions" data-tooltip="More actions">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
        </button>` : ''}
        ${/* CLEAR IS AN X AT THE FAR END (owner call 2026-10-01: *"clear should not
             be here it should be a X on the right most"*). As a word beside
             *Select all* it read as the other half of one control — two text
             buttons, opposite jobs, same weight — and it sat between the count
             and the action the bar exists for. An X at the end is *dismiss this
             bar*, which is what clearing a selection is, and it is where every
             dismiss in this product already lives. */''}
        <button class="bab-x" type="button" data-crm-act="select-none" aria-label="Clear selection"
                data-tooltip="Clear selection">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </div>`;
  }

  function renderTable() {
    const host = $('crmTableWrap');
    if (!host) { return; }
    renderSeg();
    const rows = applySort(visibleRows());
    if (window.LMSPager) { page = Math.min(page, LMSPager.pageCount(rows.length, pageSize)); }
    const shown = window.LMSPager ? LMSPager.slice(rows, page, pageSize) : rows;
    const cols = allCols().filter(c => !hiddenCols.has(c.key));
    const total = (VIEW_ARCHIVED ? archivedRows() : gridRows()).length;
    /* Anything selected that is no longer visible stays SELECTED but is not
       counted here — a filter change must not silently drop a choice the admin
       made, and `selectedVisible` is what the head box and the bar report. */
    const vis = rows.filter(r => selected.has(r.employeeId)).length;
    /* 🚩 THE HEAD BOX IS THIS PAGE (2026-12-01, with pagination): ticking it
       selects the ten you can see, and the bulk strip's *Select all* reaches
       the rest of the list — the same split every paginated listing makes. */
    /* …of the selection's status (2026-12-08): the head box reaches only the
       rows a tick could reach, so *all* means all of those. */
    const headRows = pickableOf(shown);
    const pageOn = headRows.filter(r => selected.has(r.employeeId)).length;
    const allOn = headRows.length > 0 && pageOn === headRows.length;

    if (!rows.length) {
      if (VIEW_ARCHIVED) {
        host.innerHTML = window.LMSEmptyState ? LMSEmptyState.html(total
          ? { illus: 'search', title: 'No archived enrolments match', body: 'Nothing here fits the search and filters you have set. Clear them to see all ' + total + '.' }
          : { illus: 'box', title: 'No archived enrolments', body: 'Enrolments archived by an admin, or by a new cycle of this course, are kept here.' })
          : '<p>No archived enrolments.</p>';
        return;
      }
      /* Two different empty states, because they are two different facts. */
      host.innerHTML = total
        ? (window.LMSEmptyState ? LMSEmptyState.html({ illus: 'search',
            title: 'No employees match',
            body: 'Nothing here fits the search and filters you have set. Clear them to see all ' + total + '.',
          }) : '<p>No matches.</p>')
        : (window.LMSEmptyState ? LMSEmptyState.html({ illus: 'people',
            title: 'Nobody is assigned yet',
            body: 'Assign employees, audiences or a rule, and their progress on this course shows here.',
          }) : '<p>Nobody is assigned yet.</p>');
      return;
    }

    host.innerHTML = `
      <div class="course-table${density === 'compact' ? ' course-table--compact' : ''}">
        <div class="course-table__scroll">
          ${/* The same `<col>` widths, and for the same reason — see the note in
               `CRS-11`. Keyed off the VISIBLE columns, so hiding one widens the
               rest instead of leaving a gap where it was. */''}
          <table class="course-table__table" aria-label="${VIEW_ARCHIVED ? 'Archived enrolments' : 'Assigned employees'}">
            ${/* No selection on `CRS-12`: there is no bulk action on an
                 archived record, and a checkbox with nothing to act on is a
                 control that does nothing. */''}
            <colgroup>${VIEW_ARCHIVED ? '' : '<col style="width:48px">'}${cols.map(c => `<col${COL_W[c.key] ? ` style="width:${COL_W[c.key]}px"` : ''}>`).join('')}<col style="width:${ACTIONS_W}px"></colgroup>
            <thead>
              <tr>
                ${/* The head box is CHECKED only when every visible row is, and
                     INDETERMINATE when some are — the third state matters here
                     because the table is filtered: "all" means all of what you
                     can see, and a plain tick would claim all 24. */''}
                ${VIEW_ARCHIVED ? '' : `<th class="course-table__cell--check">
                  ${headRows.length
                    ? `<input type="checkbox" class="course-table__checkbox" data-crm-all
                         aria-label="Select all ${esc(statusLabel(enrolmentOf(headRows[0])))} employees on this page"
                         ${allOn ? 'checked' : ''}>`
                    : `<span class="crm-selwrap" tabindex="0" data-tooltip="${shown.some(r => bulkKeysOf(r).length)
                        ? 'Select a record or filter by status first' : 'No bulk actions for these records'}"><input type="checkbox"
                         class="course-table__checkbox" disabled aria-label="Select all employees on this page"></span>`}
                </th>`}
                ${cols.map(c => {
                  const on = sortKey === c.key;
                  const cls = 'sortable' + (on ? (sortDir === 'asc' ? ' is-sorted-asc' : ' is-sorted-desc') : '');
                  const aria = on ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
                  return `<th class="${cls}" data-crm-sort="${esc(c.key)}" aria-sort="${aria}"
                              data-tooltip="Sort by ${esc(c.label)}">${esc(c.label)}${headInfo(c.key)}${SORT_ICO}</th>`;
                }).join('')}
                <th class="course-table__cell--actions crm-rail"></th>
              </tr>
            </thead>
            <tbody>${shown.map(r => rowHtml(r, cols)).join('')}</tbody>
          </table>
        </div>
      </div>
      ${window.LMSPager
        ? LMSPager.html({ page, pageSize, total: rows.length, prefix: 'crmpg' })
        : `<div class="pagination"><div>${rows.length} records</div></div>`}
      ${vis ? bulkBarHtml(vis, Math.max(pickableOf(rows).length, vis), rows.filter(r => selected.has(r.employeeId))) : ''}`;

    /* `GLB-16`'s `markTruncated` — the one implementation of this test. It measures
       the LABEL span, not the button: `.cf-btn` is `inline-flex`, and a flex
       container's `scrollWidth` never exceeds its `clientWidth` the way an
       overflowing text box's does, so measuring the button would report every
       label as fitting. The tooltip still lands on the button, which is the thing
       the pointer is over. No resize hook: these buttons are a fixed 80px, so what
       truncates at one viewport truncates at all of them. */
    /* The rail's 80px buttons and their `markTruncated` pass went with the
       buttons (2026-12-01) — the column is a kebab now. */

    const head = host.querySelector('[data-crm-all]');
    if (head) { head.indeterminate = pageOn > 0 && !allOn; }
  }

  /* ===========================================================================
     THE CELLS' OWN DERIVATIONS (2026-12-01)
     =========================================================================== */

  /** The enrolment date: the START date for an Upcoming row (the future day
      the course opens to them), and when the enrolment began for everybody
      else. A request and a declined request were never enrolments, so none. */
  function enrolledAtOf(r) {
    const e = enrolmentOf(r);
    if (e === 'approval_pending' || e === 'declined') { return null; }
    return r.startAt || r.enrolledAt || r.assignedAt || null;
  }

  /* ---- ILT event registration --------------------------------------------
     One line per ILT EVENT the course places (the *ILT events* tab's own
     count), and the learner's standing on it read off `DOM-159`'s register —
     the same `LMSIltRoster.people` the session cards count, so the two tabs
     cannot disagree about who holds a seat.
       Registered    a seat on a session (named in the line under it)
       Attended      that session has run and the register marks them there
       Absent        it has run and the register marks them absent throughout
       Waitlisted    queued for a full session
       Requested     asked for a seat on an approval session
       Not registered on no session of the event
     *X/Y registered* counts the first three: a learner who attended was
     registered, and the question the column answers is *who still needs a
     seat*. */
  const ILT_REG_META = {
    registered: { label: 'Registered',     tone: 'info' },
    attended:   { label: 'Attended',       tone: 'success' },
    absent:     { label: 'Absent',         tone: 'neutral' },
    waitlisted: { label: 'Waitlisted',     tone: 'warning' },
    /* No *Requested* — the approval queue was retired 2026-12-03; waitlist is the only queue. */
    none:       { label: 'Not registered', tone: 'neutral' },
  };

  function iltStanding(g, r) {
    const day = iso => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    for (const sx of (g.record.sessions || []).filter(x => !x.cancelled)) {
      const p = LMSIltRoster.people(sx).find(x => x.employeeId === r.employeeId);
      if (!p || !ILT_REG_META[p.regState]) { continue; }
      let state = p.regState;
      if (state === 'registered' && window.LMSIltBuilder && LMSIltBuilder.sessionState
          && LMSIltBuilder.sessionState(sx) === 'completed') {
        const marks = (sx.slots || []).map(sl => (LMSIltRoster.attendanceOf(sl.id, sx).marks || {})[r.employeeId]);
        if (marks.some(m => m === 'present' || m === 'partial')) { state = 'attended'; }
        else if (marks.length && marks.every(m => m === 'absent')) { state = 'absent'; }
      }
      const when = firstStart(sx);
      return { state, session: `${sx.name || sx.no || 'Session'}${when ? ` · ${day(when)}` : ''}` };
    }
    return { state: 'none', session: '' };
  }

  function iltSummary(r) {
    if (!hasIlt()) { return { lines: [], registered: 0, total: 0 }; }
    const seen = new Set();
    const lines = courseIlts()
      .filter(g => !seen.has(g.record.id) && seen.add(g.record.id))
      .map(g => Object.assign({ eventId: g.record.id, name: g.record.name || g.lesson.title }, iltStanding(g, r)));
    return {
      lines,
      registered: lines.filter(l => ['registered', 'attended', 'absent'].includes(l.state)).length,
      total: lines.length,
    };
  }

  /* ---- Assessments ----------------------------------------------------------
     One line per assessment the course contains, off the row's `checks` — the
     same per-check record `DOM-152` settles, so passing one there moves the
     count here. *Passed* is a check at `completed`; an assessment is only ever
     completed by passing it. */
  const ASM_META = {
    not_started:        { label: 'Not started',        tone: 'neutral' },
    in_progress:        { label: 'In progress',        tone: 'info' },
    pending_evaluation: { label: 'Pending evaluation', tone: 'warning' },
    completed:          { label: 'Passed',             tone: 'success' },
    not_passed:         { label: 'Not passed',         tone: 'error' },
  };

  function assessmentSummary(r) {
    const lines = assessmentChecks().map(c => {
      const v = (r.checks || {})[c.id] || 'not_started';
      const who = v === 'pending_evaluation' ? approverOf(c) : null;
      return { check: c, name: c.name, state: ASM_META[v] ? v : 'not_started',
               evaluator: who && !who.isMe && who.name ? who.name : null };
    });
    return { lines, passed: lines.filter(l => l.state === 'completed').length, total: lines.length };
  }

  /* ---- The hover card both summaries open -----------------------------------
     `DOM-129`'s interactive `.ui-card` — the head, the list and the foot
     button, the hover bridge and the fixed placement inside a scrolling table
     are all its own. `--checks` adds the one thing these rows have that a
     course title does not: a status on the right of each line.
     🚩 A BUTTON IN THE FOOT, NOT ON EACH LINE (owner call 2026-12-01: *"on
     hover show per session status with assign session button"* and *"on hover
     nudge evaluator CTA"*). One CTA per card. Where two evaluators are owed,
     the button opens `DOM-99` with both names rather than becoming two. */
  function summaryCellHtml(r, o) {
    const rows = o.lines.map(l => `
      <span class="ui-card__row ui-card__row--check">
        <span class="ui-card__stack">
          <span class="ui-card__name" data-tooltip="${esc(l.name)}">${esc(l.name)}</span>
          ${l.sub ? `<span class="ui-card__sub">${esc(l.sub)}</span>` : ''}
        </span>
        ${l.act
          ? `<span class="ui-card__status">
              <span class="crm-chk" data-tone="${esc(l.meta.tone)}">${esc(l.meta.label)}</span>
              <button class="ui-card__act" type="button" data-crm-rowact="${esc(l.act.key)}"
                      data-id="${esc(r.employeeId)}" data-target="${esc(l.act.target || '')}"
                      aria-label="${esc(l.act.label)} — ${esc(l.name)}, ${esc(r.name)}">${esc(l.act.label)}</button>
            </span>`
          : `<span class="crm-chk" data-tone="${esc(l.meta.tone)}">${esc(l.meta.label)}</span>`}
        ${l.after ? `<span class="ui-card__sub ui-card__sub--after">${esc(l.after)}</span>` : ''}
      </span>`).join('');
    const foot = o.cta
      ? `<button class="ui-card__more" type="button" data-crm-rowact="${esc(o.cta.key)}"
                 data-id="${esc(r.employeeId)}" aria-label="${esc(o.cta.label)} — ${esc(r.name)}">${esc(o.cta.label)}</button>`
      : '';
    return `<span class="sds-tooltip-wrapper ui-hover crm-sum">
        <span class="crm-sum__n" tabindex="0">${esc(o.count)}${INFO_DOT}</span>
        <span class="sds-tooltip-card ui-card ui-card--checks${o.stacked ? ' ui-card--stacked' : ''}" role="tooltip"
              ${o.head ? '' : `aria-label="${esc(o.label || o.count)}"`}>
          ${o.head ? `<strong class="ui-card__head">${esc(o.head)}</strong>` : ''}
          <span class="ui-card__list">${rows}</span>
          ${foot}
        </span>
      </span>`;
  }

  /* One cell per VISIBLE column, keyed — a row that rendered all eleven while
     the head rendered nine is the bug a hidden-column feature is made of. */
  function cellHtml(r, key) {
    const none = '<span class="course-table__empty-cell">—</span>';
    switch (key) {
      case 'employee': return window.LMSPeople
        /* 🚩 THE SAME STACKED CELL `CRS-11` USES (owner call 2026-10-04) —
           `GLB-34`'s subtitle slot, SDS's *Avatar Horizontal*, with the
           employee code under the name. */
        ? LMSPeople.cell([{ name: r.name, title: r.department }],
            { label: 'Employee', lead: true, sub: LMSPeople.code(r.employeeId) })
        : esc(r.name);
      /* 🚩 THE ENROLMENT IS THE PRIMARY BADGE NOW (2026-12-01), reversing the
         2026-10-04 weights along with the column order: it is the gate, it
         leads, and it carries the record's state. Progress is a bar or a
         secondary mark beside it. */
      case 'enrolment': {
        const e = ENROLMENT_META[enrolmentOf(r)];
        /* APPROVAL PENDING SAYS WHEN THEY ASKED (owner call 2026-12-01: *"have
           requested on on hover of approval pending"*) — the request's own
           date, falling back to `assignedAt`, which the seed sets to the same
           moment on a request row. */
        const asked = enrolmentOf(r) === 'approval_pending'
          ? dueText((r.request && r.request.at) || r.assignedAt) : '';
        /* UPCOMING SAYS WHO ASSIGNED IT AND WHEN (owner call 2026-12-01:
           *"for upcoming, show a tooltip to say 'assign by name on date'"*) —
           the person when the row names one, otherwise what did it (a rule, a
           path), so an automation is never dressed up as somebody's call. */
        const upcoming = enrolmentOf(r) === 'upcoming' ? assignedTip(r) : '';
        const why = asked
          ? ` data-tooltip="${esc(`Requested on ${asked}`)}" tabindex="0"`
          : upcoming
          ? ` data-tooltip="${esc(upcoming)}" tabindex="0"`
          : enrolmentOf(r) === 'archived' && r.archive && r.archive.reason
          ? ` data-tooltip="${esc(`Archived by ${r.archive.by || 'an admin'}: ${r.archive.reason}`)}" tabindex="0"`
          : (enrolmentOf(r) === 'waived' && r.waiveReason
            ? ` data-tooltip="${esc(`Waived: ${r.waiveReason}`)}" tabindex="0"`
            /* DECLINED SAYS WHY (owner call 2026-12-01: *"show decline reason on
               hover"*) — the message Decline Request makes mandatory, which is
               what the learner was told. Same shape as Waived's. */
            : (enrolmentOf(r) === 'declined' && r.rejectNote
              ? ` data-tooltip="${esc(`Declined: ${r.rejectNote}`)}" tabindex="0"`
              /* EXPIRED SAYS WHICH WAY (owner call 2026-12-01). The model has
                 one status for two causes — the course CLOSED under an open
                 enrolment — and an admin answering *why can't they see it*
                 needs to know which, because one is fixed by extending the
                 period and the other by restoring the course. */
              : (enrolmentOf(r) === 'expired' && expiryText(r)
                ? ` data-tooltip="${esc(expiryText(r))}" tabindex="0"` : '')));
        return `<span class="course-table__status" data-tone="${esc(e.tone)}"${why}>${esc(e.label)}</span>`;
      }
      /* IN PROGRESS IS A BAR (owner call 2026-12-01: *"In progress with %
         complete progress bar"*) — `[SDS: Progress]` Text Position = Top: the
         label left and the percentage right over a 4px track. The other three
         states are final or not begun, so a bar would say 0 or 100 and nothing
         else; they stay the secondary dot-and-word. */
      case 'status': {
        const p = progressShown(r);
        if (!p) { return none; }
        if (p === 'in_progress') {
          const pct = pctOf(r);
          return `<span class="sds-progress-bar sds-progress-bar--medium crm-prog"
                        role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"
                        aria-label="In progress, ${pct}% complete">
              <span class="sds-progress-bar__row">
                <span class="sds-progress-bar__label">In progress</span>
                <span class="sds-progress-bar__value">${pct}%</span>
              </span>
              <span class="sds-progress-bar__track"><span class="sds-progress-bar__fill" style="--sds-progress-value:${pct}%"></span></span>
            </span>`;
        }
        const m = PROGRESS_META[p];
        const badge = `<span class="crm-chk" data-tone="${esc(m.tone)}">${esc(m.label)}</span>`;
        return p === 'completed' && r.forced
          ? `<span class="crm-done">${badge}${forcedCardHtml(r)}</span>`
          : badge;
      }
      case 'enrolledAt': return dateLabel(enrolledAtOf(r));
      /* An archived record's due date is history, not a deadline — no grace
         or overdue tag on it. */
      case 'dueAt': return enrolmentOf(r) === 'archived'
        ? (r.dueAt ? dateLabel(r.dueAt) : none) : dueCell(r);
      case 'cycle': return esc(cycleOf(r));
      case 'archivedAt': return r.archive && r.archive.at ? dateLabel(r.archive.at) : none;
      case 'archivedBy': return r.archive && r.archive.by ? esc(r.archive.by) : none;
      case 'archiveReason': {
        const why = r.archive && r.archive.reason;
        return why ? `<span class="crm-remark" data-tooltip="${esc(why)}" tabindex="0">${esc(why)}</span>` : none;
      }
      case 'type': return PRIORITY_LABEL[priorityOf(r)];
      /* THE DATE, AND WHO DID IT WHEN IT WAS NOT THE LEARNER (owner call
         2026-12-01: *"completion date — user dependent or admins force
         complete, show this in info icon"*; the icon only on forced ones). A
         plain date means the learner finished it. */
      case 'remarks': {
        const m = remarkOf(r);
        return m ? esc(m.label) : none;
      }
      case 'remarkDetails': {
        const m = remarkOf(r);
        return m ? `<span class="crm-remark" data-tooltip="${esc(m.detail)}" tabindex="0">${esc(m.detail)}</span>` : none;
      }
      case 'completedAt': {
        if (progressShown(r) !== 'completed') { return none; }
        if (!r.forced) { return dateLabel(r.completedAt); }
        return `<span class="crm-done">${dateLabel(r.completedAt)}${forcedCardHtml(r)}</span>`;
      }
      /* Plain `v2` where the learner is on the current version; the one behind
         is MARKED, because the only reason to scan this column is to find the
         people whose completion is against content that has since changed. */
      case 'version': {
        const v = r.version || 1;
        const cur = currentVersion();
        return v >= cur
          ? `<span class="crm-ver">v${v}</span>`
          /* 🚩 PLAIN TEXT, NO AMBER BADGE (owner call 2026-12-01: *"remove
             badge style, keep plain text"*). The tooltip still says the row is
             behind; `DOM-165`'s dialog keeps the badge for the old version. */
          : `<span class="crm-ver" data-tooltip="Enrolled on v${v}. The course is now on v${cur}." tabindex="0">v${v}</span>`;
      }
      /* A PERSON WHERE THERE IS ONE, the mechanism where there is not (owner
         call 2026-10-01). `enrollment` has no `assigned_by` column — §12.134 —
         so a rule has nobody to name, and inventing one would make an
         automation look like somebody's decision. */
      case 'source': {
        if (r.assignedBy) {
          return window.LMSPeople
            ? LMSPeople.cell([{ name: r.assignedBy }], { label: 'Assigned by' })
            : esc(r.assignedBy);
        }
        /* 🚩 RULE BASED OVER THE RULE'S NAME (owner call 2026-12-07: *"for
           rule based, make rule based as title and the rule name as
           subtitle"*) — `DOM-166`'s title / subtext cell. The mechanism stays
           the title, so the column and its filter still read *Rule based*. */
        /* 🚩 SEVERAL ASSIGNMENTS, ONE ENROLMENT (owner call 2026-12-07) — the
           subline becomes *N assignments*, a link to `DOM-168`, which tags the
           assignment that started the enrolment, sets its due date and brings
           the earliest next cycle. */
        if (r.assignments && r.assignments.length > 1 && window.LMSAssignmentsPanel) {
          const n = r.assignments.length;
          return `<span class="cell-stack"><span class="cell-stack__title">${esc(SOURCE_LABEL[r.source] || 'Rule based')}</span>
              <button class="cell-stack__link" type="button" data-crm-asgs="${esc(r.employeeId)}">${n} assignments</button></span>`;
        }
        const rule = isRuleSource(r) ? ruleName(r.ruleId) : '';
        return rule
          ? `<span class="cell-stack"><span class="cell-stack__title">${esc(SOURCE_LABEL[r.source])}</span>
              <span class="cell-stack__sub" data-tooltip="${esc(rule)}">${esc(rule)}</span></span>`
          : esc(SOURCE_LABEL[r.source] || r.source || '—');
      }
      case 'ilt': {
        const e = enrolmentOf(r);
        if (e === 'approval_pending' || e === 'declined') { return none; }
        const sum = iltSummary(r);
        /* ASSIGN SESSION only where `DOM-162` would take them: an open
           enrolment, and an event they hold no SEAT on yet — requested
           included (waitlisted is not, below), since an admin assignment seats them outright. */
        const open = e === 'enrolled' || e === 'upcoming';
        const SEATED = ['registered', 'attended', 'absent'];
        /* 🚩 WAITLISTED GETS NO LINK (owner call 2026-12-01: *"waitlisted should
           not have any button"*) — they are already in the event's queue, and
           the offer runs from the waitlist itself (`ILT-03`). */
        const NO_ACT = SEATED.concat('waitlisted');
        return summaryCellHtml(r, {
          count: `${sum.registered}/${sum.total} registered`,
          /* 🚩 NO HEAD, ONE COLUMN, A RULE BETWEEN EVENTS (owner call
             2026-12-01: *"remove the ILT registration header from the tooltip
             and use single column layout with a divider between each event"*).
             The column header already says what the card is; event names are
             long enough that sharing a line with the status truncated them. */
          label: 'ILT event registration',
          stacked: true,
          /* 🚩 ASSIGN SESSION PER EVENT, NOT IN THE FOOT (owner call
             2026-12-01: *"have assign session at a event level so that the
             panel opens prefilled"*). Each unseated event carries its own
             link, and `DOM-162` opens with that event already picked (and its
             session too, when it has only one). */
          lines: sum.lines.map(l => ({
            name: l.name, sub: l.session, meta: ILT_REG_META[l.state],
            act: open && !NO_ACT.includes(l.state)
              ? { key: 'assign-session', label: 'Assign session', target: l.eventId } : null,
          })),
          cta: null,
        });
      }
      case 'assessments': {
        const e = enrolmentOf(r);
        if (e === 'approval_pending' || e === 'declined') { return none; }
        const sum = assessmentSummary(r);
        return summaryCellHtml(r, {
          count: `${sum.passed}/${sum.total} passed`,
          /* Same card as ILT's (owner call 2026-12-01: *"update this tooltip
             as well"*): no head, one column, a rule between assessments, and
             the CTA on the assessment it is for — *Send reminder* (renamed from *Nudge evaluator* 2026-12-01, owner call) opens
             `DOM-156` addressed to THAT assessment's evaluator, so the menu
             of two names is no longer needed from here. */
          label: 'Assessments',
          stacked: true,
          lines: sum.lines.map(l => ({
            name: l.name,
            /* Evaluator UNDER the status (owner call 2026-12-01: *"place
               evaluator below pending evaluation"*) — it explains the status,
               so it reads after it rather than as a sub-title of the name. */
            after: l.evaluator ? `Evaluator: ${l.evaluator}` : '',
            meta: ASM_META[l.state],
            act: l.evaluator ? { key: 'nudge-evaluator', label: 'Send reminder', target: l.check.id } : null,
          })),
          cta: null,
        });
      }
      default: return '';
    }
  }

  function rowHtml(r, cols) {
    const on = selected.has(r.employeeId);
    return `
      <tr${on ? ' class="course-table__row--selected"' : ''}>
        ${VIEW_ARCHIVED ? '' : `<td class="course-table__cell--check">
          ${(() => {
            /* ONE STATUS PER SELECTION (2026-12-08) — see `selBlock`. A disabled
               input takes no hover, so the reason rides a wrapper. */
            const why = selBlock(r);
            const box = `<input type="checkbox" class="course-table__checkbox" data-crm-sel="${esc(r.employeeId)}"
                 aria-label="Select ${esc(r.name)}" ${on ? 'checked' : ''}${why ? ' disabled' : ''}>`;
            return why ? `<span class="crm-selwrap" tabindex="0" data-tooltip="${esc(why)}">${box}</span>` : box;
          })()}
        </td>`}
        ${cols.map(c => `<td>${cellHtml(r, c.key)}</td>`).join('')}
        <td class="course-table__cell--actions crm-rail"><div class="row-actions">
          ${/* NO KEBAB WHERE NO TRANSITION IS PERMITTED (2026-12-01) — Expired
               and Declined. A menu that opens empty is a control with nothing
               behind it. */''}
          ${kebabItems(r).length ? `<button class="row-actions__btn" type="button" data-crm-kebab="${esc(r.employeeId)}"
                  aria-haspopup="menu" aria-expanded="false"
                  aria-label="More actions for ${esc(r.name)}" data-tooltip="More actions">
            <svg class="row-actions__icon" viewBox="-0.25 -0.25 24.5 24.5" fill="currentColor"><circle cx="12" cy="5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="12" cy="19" r="1.55"/></svg>
          </button>` : ''}
        </div></td>
      </tr>`;
  }

  /* 🚩 `renderDetails` AND ITS PLACEHOLDER ARE GONE with the tab they filled
     (2026-10-01). The body has one built surface now, so the ternary that chose
     between them went too — a branch with one arm is a branch waiting to be
     misread. `tab` survives because `TABS` still has four entries and three of
     them will be built. */
  /* The learner view, IN PLACE. An `<iframe>` rather than a re-render of
     `TPL-10` inside this page: `course-preview.html` is the whole learner surface
     — hero, outline, what-you-will-learn, the lot — and a second renderer for it
     here would be the same screen built twice, drifting the moment either moved.
     🚩 `?embed=1` so that page can drop its own global header and sub-nav, which
     this page is already drawing; without it the admin would be looking at two
     stacked headers. The page is free to ignore the flag — it degrades to the
     full page in a box, which is ugly and not wrong. */
  function renderDetails() {
    return `
      <div class="crm-pane crm-pane--preview">
        <iframe class="crm-preview" title="Course preview"
                src="course-preview.html?embed=1&id=${esc(courseId)}"></iframe>
      </div>`;
  }


  /* ===========================================================================
     `CRS-10.S` · SESSIONS — the course's ILT events, their batches and slots
     ---------------------------------------------------------------------------
     Owner call 2026-11-11: *"when there are ILTs as part of course, have a tab
     here for sessions which basically has the list of sessions grouped by
     different ILT events if there are multiple ILTs in a course. Use a UI
     similar to the ILT preview but since it is an admin view, it will not have
     a registration button, instead at a session level the capacity will be
     clickable to manage registrations... at a time slot level there will be
     attendance management."*

     🚩 THE TAB IS CONDITIONAL, which is the one thing that makes it different
     from every other tab on this page. The row is otherwise FIXED — the whole
     argument for drawing Insights disabled rather than leaving it out is that
     *the row is the shape of the surface and a tab added later would move every
     other tab*. This one genuinely does not apply to most courses: twenty of
     twenty-three hold no ILT, and a permanently disabled *Sessions* on a
     self-paced course would be promising a surface that will never arrive for
     it. So it appears when the course holds an ILT and not otherwise, and
     `?tab=sessions` on a course without one falls back like any other unbuilt
     key.

     🚩 THE CARD IS `ILT-02`'s PREVIEW CARD, in `admin` mode — not a second
     renderer. See the block above `sessionStart` in `lms-ilt-builder.js` for
     what the mode changes and why the lift happened. This file supplies the
     numbers (`registered`, `pending`, per-slot attendance) and binds the two
     hooks; it draws none of the card.
     ======================================================================== */

  /* Every ILT in this course's outline, in outline order, each resolved to the
     B6 record the card reads — an event holding sessions holding slots.

     TWO SHAPES, as everywhere else ILT is read (see `GLB-36`): a BORROWED event
     is a `{ ref: 'ilte_00X', itemType: 'ilt' }` node that resolves through
     `fromSeed`, and one CREATED in the builder carries its whole record on
     `node.iltRecord` because there is no ILT store yet (§12.88). `GLB-36` is
     asked for the title and description so this page cannot disagree with the
     learner's about what the event is CALLED; the record is fetched separately
     because `GLB-36`'s normalised "sitting" deliberately flattens slots away —
     it answers *what can a learner book*, and this tab is about the slots. */
  /* BUILT ONCE AND KEPT. The records are READ here and never written, so one
     build per page load is correct and not merely convenient: an outline changed
     in the builder in another tab arrives on reload, like every other
     seed-plus-delta read on this page.
     🚩 IT USED TO BE LOAD-BEARING FOR A SECOND REASON, and is not any more
     (2026-11-11). `fromSeed` minted a RANDOM id for every slot it derived
     (`uid('slot')`), so calling it twice gave the same Tuesday morning two
     different ids — the button rendered with one and `slotById` re-derived the
     other, and the attendance panel opened on nothing. `seedSlots` derives
     `slot_<session>_<n>` from the row now, so the ids are stable across calls
     AND across reloads, which is what lets a mark in `DOM-160` survive a
     refresh. The cache stays on its own merits. */
  let iltCache = null;

  /* THE NAVIGATOR FOLLOWS THE SCROLL (2026-11-26): the pill of the last event
     whose section has reached the navigator's bottom edge is the selected one,
     so the row says where you are, not just where you last clicked. */
  window.addEventListener('scroll', () => {
    const nav = document.querySelector('.crm-ilt-nav');
    if (!nav) { return; }
    const edge = nav.getBoundingClientRect().bottom + 8;
    let cur = null;
    document.querySelectorAll('[data-crm-ilt-sec]').forEach(sec => {
      if (sec.getBoundingClientRect().top <= edge) { cur = sec.getAttribute('data-crm-ilt-sec'); }
    });
    if (!cur) { const first = document.querySelector('[data-crm-ilt-sec]'); cur = first && first.getAttribute('data-crm-ilt-sec'); }
    /* At the bottom of the page the last event is the one in view even when
       it is too short to reach the top — otherwise its pill could never light. */
    const se = document.scrollingElement || document.documentElement;
    if (se.scrollTop + window.innerHeight >= se.scrollHeight - 2) {
      const all = document.querySelectorAll('[data-crm-ilt-sec]');
      if (all.length) { cur = all[all.length - 1].getAttribute('data-crm-ilt-sec'); }
    }
    if (!cur || cur === iltNavActive) { return; }
    iltNavActive = cur;
    nav.querySelectorAll('[data-crm-ilt-jump]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-crm-ilt-jump') === cur)));
  }, { passive: true });

  /* `iltOpen` (which event folds were open) is RETIRED 2026-11-26 with the
     folds — the tab draws every event as an `ILT-03`-style section now. */

  function courseIlts() {
    if (iltCache) { return iltCache; }
    iltCache = buildCourseIlts();
    return iltCache;
  }

  function buildCourseIlts() {
    const rec = window.LMSCourseStore ? LMSCourseStore.get(courseId) : null;
    const outline = (rec && rec.outline) || (window.LMS_COURSE_OUTLINES || {})[courseId] || [];
    if (!window.LMSCourseOutline || !window.LMSIltBuilder) { return []; }
    const flat = [];
    const walk = nodes => (nodes || []).forEach(n => {
      if (n && n.kind === 'section') { walk(n.items); } else if (n) { flat.push(n); }
    });
    walk(outline);

    return flat
      .map((node, i) => {
        const kind = node.itemType || 'object';
        if (kind !== 'ilt') { return null; }
        const lesson = LMSCourseOutline.lessonOf(node, i);
        const record = node.iltRecord
          || (node.ref ? LMSIltBuilder.fromSeed(node.ref) : null);
        if (!record) { return null; }
        return { node, lesson, record };
      })
      .filter(Boolean);
  }

  /* 🚩 A DECLARATION, NOT `const hasIlt = () => …`. `TABS`'s `when` is called
     while the module is still initialising — `let tab = TABS.find(…tabOn…)` runs
     at load — and an arrow assigned further down this file is in its temporal
     dead zone at that moment, which throws and takes the page with it. A
     function declaration hoists, so the tab row can ask before this line is
     reached. (The same shape of bug `GLB-30`'s `FACET_KEYS` hit the same day.) */
  function hasIlt() { return courseIlts().length > 0; }

  /* ---- Registrations and attendance -----------------------------------------
     🚩 THE MODEL AND BOTH PANELS ARE `lms-ilt-roster.js` AS OF 2026-11-11.
     This page supplies the three things only it can know and reads back the
     four counts its cards draw:

       · POOL — everyone enrolled on THIS COURSE, out of the same `roster()`
         the Learner Management tab prints. `ILT-03` hands over a different
         pool (everyone on any course that places the event) and gets the same
         panels, which is the whole argument for the seam. §12.244 is unchanged
         by the lift: registration is still a NUMBER in this preview's data and
         PEOPLE nowhere, and `pool` is the one place to repoint when it is not.
       · BATCH/SLOT LOOKUP — the panels are handed an id and nothing else, so
         the module never learns this page's data shape.
       · ONCHANGE — an approval moves a capacity chip, an event's waiting line
         and a slot's register, all of which are drawn here.

     🚩 `renderBody`, NOT `renderSessions`: the tab is repainted BEHIND the open
     panel so the card and the panel cannot disagree about a count. */
  /* 🚩 AN EVENT IS MANAGED HERE, BUT IT IS SHARED (owner call 2026-11-26: *"it
     says used in 2 courses here but the seat management does not have a course
     filter in it with only this course selected. I want it to work this way: an
     ILT is being used in multiple courses but being managed inside the
     course"*). Reverses the 2026-11-11 call that a course page carries no
     course filter.
     ---------------------------------------------------------------------------
     · POOL PER SESSION: everyone on ANY course that places the session's event,
       this course's people first — a seat is the session's, whichever course
       the person came through, so the counts are the session's too.
     · SCOPE PER SESSION: the Course pill appears when 2+ courses place the
       event, preselected to THIS course; clearing it shows the whole event.
       One course placing it → no pill, as before. */
  const rosterFor = cid => {
    if (cid === courseId) { return roster(); }
    const d = rosterDelta();
    const gone = new Set((d.removed && d.removed[cid]) || []);
    return ((window.LMS_COURSE_ROSTER || {})[cid] || []).concat(d[cid] || []).filter(r => !gone.has(r.employeeId));
  };
  const eventOfSession = sess => (sess ? courseIlts().find(g => (g.record.sessions || []).some(x => x.id === sess.id)) : null);
  const placingFor = sess => {
    const g = eventOfSession(sess);
    if (!g) { return [courseId]; }
    const list = coursesPlacingList(g.record.id);
    return [courseId].concat(list.filter(c => c !== courseId));
  };
  const courseTitleOf = cid => {
    const rec = window.LMSCourseStore ? LMSCourseStore.get(cid) : null;
    if (rec && rec.title) { return rec.title; }
    const seeded = (window.LMS_COURSES || []).find(c => c.id === cid);
    return (seeded && seeded.title) || cid;
  };
  function iltPool(sess) {
    const cids = placingFor(sess);
    if (cids.length < 2) { return roster(); }
    const seen = new Set();
    const out = [];
    cids.forEach(cid => rosterFor(cid).forEach(r => { if (!seen.has(r.employeeId)) { seen.add(r.employeeId); out.push(r); } }));
    return out;
  }
  LMSIltRoster.init({
    pool: sess => iltPool(sess),
    scope: {
      forSession: sess => {
        const cids = placingFor(sess);
        if (cids.length < 2) { return null; }
        const members = {};
        cids.forEach(cid => { members[cid] = new Set(rosterFor(cid).map(r => r.employeeId)); });
        return {
          label: 'Course',
          options: () => cids.map(cid => [cid, courseTitleOf(cid)]),
          memberOf: id => cids.filter(cid => members[cid].has(id)),
          initial: () => [courseId],
          /* Applied, not shown (owner call 2026-11-27): inside a course the
             panels list this course's people only — no Course pill, no Course
             column. `ILT-03` is where the event is managed across courses. */
          locked: true,
        };
      },
    },
    /* The shared-ILT banner (2026-11-27): the courses placing this session's
       event, this one first, and the event's own `ILT-03` page. */
    shared: sess => {
      const cids = placingFor(sess);
      const g = eventOfSession(sess);
      if (cids.length < 2 || !g) { return null; }
      const href = `ilt-management.html?id=${encodeURIComponent(g.record.id)}`;
      return { courses: cids.map(courseTitleOf), href: window.LMSSpaceStore ? LMSSpaceStore.go(href) : href };
    },
    batchById,
    slotById,
    onChange: () => renderBody(),
    /* *Move to another session* (2026-11-26): the OTHER open batches of the
       event that holds this one — the same shape and rule as *Assign session*
       (`panelEvent(g, true)`). Across events would also cross courses' ILT
       placements, which a move was not asked to do. */
    moveTargets: fromId => {
      const g = courseIlts().find(x => ((x.record && x.record.sessions) || []).some(sx => sx.id === fromId));
      if (!g) { return []; }
      const ev = panelEvent(g, true);
      ev.sessions = ev.sessions.filter(sx => sx.id !== fromId);
      return [ev];
    },
    /* 🚩 THE 2026-11-11 *"no course filter inside a course"* CALL IS REVERSED
       (2026-11-26) — see `scope.forSession` above: a SHARED event gets the
       Course pill preselected to this course; an event only this course places
       still gets none. */
  });

  const registeredOn = sess => LMSIltRoster.registeredOn(sess);
  const pendingOn = sess => LMSIltRoster.pendingOn(sess);
  const attendanceOf = (slotId, sess) => LMSIltRoster.attendanceOf(slotId, sess);

  /* ---- The tab -------------------------------------------------------------
     ONE GROUP PER EVENT, and the heading is drawn even when there is only one.
     🚩 That is deliberate and it is the owner's wording read carefully: *"grouped
     by different ILT events if there are multiple ILTs"* describes when GROUPING
     matters, not when the event should be NAMED. A single event's sessions still
     belong to something — the batches are alternates of one offering, which is
     B6.1's whole design — and a bare list of dates under a *Sessions* tab would
     leave the admin to infer which event they are looking at from the batch
     names. With one group it reads as a title; with two it reads as a division.
     The COUNT and provider only appear in the meta line, where they are facts
     about the event rather than furniture. */
  /* 🚩 ONE PAGE OF EVENTS, EACH DRAWN AS `ILT-03` DRAWS IT (owner call
     2026-11-26: *"lets use the same layout that we have in the ILTs own
     management like the attached screenshot here as well. just have a pill
     based sticky navigator with ILT names to scroll to that section"*).
     ---------------------------------------------------------------------------
     The event folds are GONE. Each event is a section: `DOM-145`'s intro
     (name, description, *Used in N courses · provider · code*), the Sessions
     head (count badge, *Expand all*, the cards/table pair) and the admin cards
     or table — the same calls `ILT-03` makes. Above them, when there is more
     than one event, a sticky row of SDS selection pills jumps to a section.
     🚩 THE TABLE HAS SEARCH AND FILTERS, ONE TOOLBAR PER EVENT (owner call
     2026-11-27: *"have filters and search in table view here as well"* —
     closes §12.282 (1)). `ILT-03`'s toolbar and filter panel, each event's
     query and filters its own (`iltQuery` / `iltFilters`, keyed by event id),
     so narrowing one event's batches never hides another's. They narrow
     BOTH views since 2026-12-03 (cards too, as on `ILT-03`); reset on load.
     🚩 *Expand all* is scoped per event (`data-adm-scope`). The first session
     of the first event opens on arrival, `ILT-03`'s rule. */
  const ILT_VIEW_KEY = 'lms.crm.iltview.v1';
  let iltView = (() => { try { return localStorage.getItem(ILT_VIEW_KEY) === 'table' ? 'table' : 'cards'; } catch (e) { return 'cards'; } })();
  const iltTableClosed = {};
  const iltQuery = {};
  const iltFilters = {};
  const iltFltPanels = {};
  const iltTaken = sx => registeredOn(sx).length;
  const iltSessionsOf = id => {
    const g = courseIlts().find(x => x.record.id === id);
    /* Cancelled included (2026-12-03) — the filter panel narrows the list
       the tab draws, and that list now carries them. */
    return ((g && g.record.sessions) || []);
  };
  /* One `DOM-75` panel per event, built on first open. */
  function iltFltPanel(id) {
    if (!iltFltPanels[id]) {
      iltFltPanels[id] = LMSIltBuilder.sessFilterPanel({
        sessions: () => iltSessionsOf(id),
        get: () => iltFilters[id] || LMSIltBuilder.emptySessFilters(),
        set: f => { iltFilters[id] = f; renderBody(); },
        taken: iltTaken,
      });
    }
    return iltFltPanels[id];
  }
  let iltNavActive = null;
  let iltFirstOpened = false;
  const bySessionDate = (a, b) => {
    const x = firstStart(a), y = firstStart(b);
    if (!x && !y) { return 0; }
    if (!x) { return 1; }
    if (!y) { return -1; }
    return new Date(x) - new Date(y);
  };
  /* Courses whose outline places this event — `ILT-03`'s `coursesPlacing`,
     restated for the intro's *Used in N courses* (§12.282). */
  function coursesPlacingEvent(id) { return coursesPlacingList(id).length; }
  function coursesPlacingList(id) {
    const outlines = window.LMS_COURSE_OUTLINES || {};
    return Object.keys(outlines).filter(cid => {
      const flat = [];
      const walk = nodes => (nodes || []).forEach(n => {
        if (n && n.kind === 'section') { walk(n.items); } else if (n) { flat.push(n); }
      });
      walk(outlines[cid]);
      return flat.some(n => n && n.itemType === 'ilt' && n.ref === id);
    });
  }
  function renderSessions() {
    const groups = courseIlts();
    if (!groups.length) {
      return `<div class="crm-pane">${LMSEmptyState.html({
        illus: 'search',
        title: 'No instructor-led training on this course',
        body: 'Add an ILT event in the course builder and its sessions will be managed here.',
      })}</div>`;
    }
    const seen = new Set();
    const events = groups.filter(g => !seen.has(g.record.id) && seen.add(g.record.id));
    if (!iltFirstOpened) {
      const first = (events[0].record.sessions || []).filter(sx => !sx.cancelled).slice().sort(bySessionDate)[0];
      if (first && LMSIltBuilder.admOpen) { LMSIltBuilder.admOpen(first.id); }
      iltFirstOpened = true;
    }
    if (!iltNavActive || !events.some(g => g.record.id === iltNavActive)) { iltNavActive = events[0].record.id; }
    const table = iltView === 'table';
    const dot = window.LMSSettingsFields && LMSSettingsFields.infoDot
      ? LMSSettingsFields.infoDot('Each session is a batch of this event. A learner registers for one of them, and registering enrols them in the course.')
      : '';
    const nav = events.length > 1 ? `
      <nav class="crm-ilt-nav" aria-label="ILT events on this course">
        ${/* NUMBERED (owner call 2026-11-26: *"have 1. and 2. in these pills"*) —
             in the course's order, which is the order the sections stack. */''}
        ${events.map((g, i) => `<button class="sds-pill sds-pill--select" type="button"
                 data-crm-ilt-jump="${esc(g.record.id)}" aria-pressed="${g.record.id === iltNavActive}">${i + 1}. ${esc(g.record.name || g.lesson.title)}</button>`).join('')}
      </nav>` : '';
    return `
      <div class="crm-pane crm-ilts">
        ${nav}
        ${events.map(g => {
          /* 🚩 CANCELLED SESSIONS ARE LISTED (owner call 2026-12-03, as on
             `ILT-03`) — dimmed, badged *Cancelled*, the seat count still
             opening `DOM-159` so people can be moved off; attendance reads
             *Session cancelled*. The renderer draws all of that. */
          const sessions = (g.record.sessions || []).slice().sort(bySessionDate);
          /* 🚩 SEARCH AND FILTERS ON BOTH VIEWS (owner call 2026-12-03, on
             `ILT-03`: *"add these filters and search on card view as well"*) —
             the same toolbar and the same per-event query and filters narrow
             the cards too, and switching views keeps them. */
          const id = g.record.id;
          const q = iltQuery[id] || '';
          const f = iltFilters[id] || LMSIltBuilder.emptySessFilters();
          const shown = LMSIltBuilder.filterSessions(sessions, f, q, iltTaken);
          const toolbar = LMSIltBuilder.sessToolbarHtml({ q, id: `crmIltFind-${id}`,
              filterCount: LMSIltBuilder.sessFilterCount(f), shown: shown.length, total: sessions.length });
          const body = !sessions.length
            ? '<p class="crm-sess__none">No sessions are scheduled on this event yet.</p>'
            : toolbar + (!shown.length
              ? LMSIltBuilder.sessNoMatchHtml()
              : table
                ? LMSIltBuilder.sessionTableHtml(shown, {
                  mode: 'admin', closed: iltTableClosed, taken: iltTaken, assign: true,
                  pending: sx => pendingOn(sx).length,
                  attendance: (slotId, sx) => attendanceOf(slotId, sx),
                })
                : `<div class="iev-pv__list">${shown.map(sx => LMSIltBuilder.sessionCardHtml(sx, {
                  mode: 'admin', assign: true,
                  registered: registeredOn(sx).length,
                  pending: pendingOn(sx).length,
                  attendance: slotId => attendanceOf(slotId, sx),
                })).join('')}</div>`);
          return `
          <section class="crm-ilt" id="crmIlt-${esc(g.record.id)}" data-crm-ilt-sec="${esc(g.record.id)}" data-adm-scope>
            ${LMSIltBuilder.eventIntroHtml(g.record, {
              mode: 'admin', noCount: true, usedIn: coursesPlacingEvent(g.record.id),
              usedInNames: coursesPlacingList(g.record.id).map(courseTitleOf), sessions,
            })}
            <div class="ilm-sess">
              <div class="iev-sec__head">
                <span class="iev-sec__id">
                  <h2 class="iev-sec__title">Sessions${dot}</h2>
                  <span class="sds-badge sds-badge--neutral sds-badge--compact">${sessions.length}</span>
                  ${table || !shown.length ? '' : LMSIltBuilder.admExpandAllHtml(shown)}
                </span>
                <span class="iev-sec__tools">${LMSIltBuilder.viewPairHtml(!table)}</span>
              </div>
              ${body}
            </div>
          </section>`;
        }).join('')}
      </div>`;
  }
  const firstStart = sess => (sess.slots || [])
    .map(sl => sl.start).filter(Boolean).sort()[0] || null;

  /* The session a card's button belongs to, found across every event the course
     holds — the hooks carry an id and nothing else, which is what keeps the
     renderer free of this page's data.
     🚩 `batchById`, not `sessionById`: this file already has one of those, and
     it means something else — `DOM-152`'s is the SEEDED flat session a check
     refers to (`LMS_ILT_SESSIONS`), where this one is a B6 session inside an
     event record. Two different records with one name is how a handler ends up
     reading the wrong shape. */
  function batchById(id) {
    let hit = null;
    courseIlts().forEach(g => (g.record.sessions || []).forEach(sx => {
      if (sx.id === id) { hit = sx; }
    }));
    return hit;
  }
  function slotById(id) {
    let hit = null;
    courseIlts().forEach(g => (g.record.sessions || []).forEach(sx => (sx.slots || []).forEach(sl => {
      if (sl.id === id) { hit = { slot: sl, sess: sx, event: g.record }; }
    })));
    return hit;
  }


  /* ---- `DOM-159` · Manage registrations · `DOM-160` · Mark attendance ------
     🚩 LIFTED OUT WHOLE ON 2026-11-11 to `lms-ilt-roster.js`, the day `ILT-03`
     became the second host. Six hundred lines of panel copied into a second
     page would have forked a component, which this project's rules forbid
     outright — and the two hosts differ in exactly one thing, WHO IS IN THE
     POOL, which is now an injected function rather than a branch.

     What this page still owns is above: the course's ILT records, the
     accordion, and the cards that open the panels. What it no longer owns is
     the store, the segments, the bulk strips and the mark menu. */

  /* `CRS-12`'s body: a search, the filter and column settings, and the table.
     No segments or Assign — every row here is the same status, and nothing is
     assigned from history. 🚩 FILTER AND SETTINGS ADDED (owner call
     2026-12-08: *"add filters and settings here as well"*) — the roster's own
     two buttons and panels (`DOM-73`, `DOM-74`), on `ARCHIVE_FACETS` and
     `ARCHIVE_COLS`. No Export: the roster's is a placeholder (§12.288). */
  function renderArchive() {
    return `
      <div class="crm-pane">
        <div class="course-listing__toolbar">
          <div class="course-listing__filters">
            <div class="search-wrap search-wrap--always">
              <svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>
              <input class="sds-input" id="crmSearch" type="search" placeholder="Search archived enrolments"
                     aria-label="Search archived enrolments" autocomplete="off" value="${esc(query)}">
            </div>
          </div>
          <div class="course-listing__tools">
            <div class="tb-seg">
              <button class="course-listing__icon-btn" id="crmFilterBtn" type="button"
                      aria-label="Filter archived enrolments" data-tooltip="Filter">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
              </button>
              <button class="course-listing__icon-btn" id="crmSettingsBtn" type="button"
                      aria-label="Table settings" data-tooltip="Column settings">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
            </div>
          </div>
        </div>
        <div class="course-listing__shell" id="crmShellBox">
          <div id="crmTableWrap"></div>
        </div>
      </div>`;
  }

  function renderBody() {
    const body = $('crmBody');
    if (VIEW_ARCHIVED) {
      body.classList.remove('crm__body--flush', 'crm__body--canvas');
      body.innerHTML = renderArchive();
      renderTable();
      return;
    }
    /* 🚩 THE PREVIEW TAB RUNS EDGE TO EDGE (owner call 2026-11-11: *"remove
       padding from all sides"*). The body's 24/32 inset is right for the roster
       — a table wants air between it and the window — and wrong for an iframe
       holding a whole page that draws its own breadcrumb, band and margins:
       two frames round one page, the outer one belonging to neither. A CLASS
       ON THE BODY rather than padding stripped at the pane, because the padding
       is the body's and the thing that knows which tab is open is here. */
    body.classList.toggle('crm__body--flush', tab === 'details');
    /* 🚩 THE CANVAS IS PER TAB (owner call 2026-11-12: *"i want this page bg to
       be white and ILT to remain grey"*), and the two answers are both right
       for what each tab HOLDS. The roster is one table edge to edge with
       nothing to separate, so white; *ILT sessions* stacks folds that are cards
       holding cards, and cards need a canvas to be cards on — SDS's ladder,
       page `bg/neutralGrey/light2` → card white. Same class mechanism as
       `--flush` above and for the same reason: the thing that knows which tab
       is open is here, not in the pane. */
    body.classList.toggle('crm__body--canvas', tab === 'sessions');
    if (tab === 'details') { body.innerHTML = renderDetails(); return; }
    if (tab === 'sessions') {
      body.innerHTML = renderSessions();
      /* 🚩 `markTruncated`, NOT `bind` (fixed 2026-11-24): `GLB-16` has no
         `bind`, so this block never ran and no clipped name on this tab ever
         carried its tooltip. Delegation is document-wide; marking is all that
         is needed. */
      if (window.LMSTooltip && LMSTooltip.markTruncated) {
        /* The same three selectors `DOM-145`'s own card marks — a clipped
           session name or fact has to carry its full text on hover, and a card
           drawn by a borrowed renderer is still that card. */
        LMSTooltip.markTruncated(body, '.iev-sess__name');
        LMSTooltip.markTruncated(body, '.iev-fact__t');
      }
      return;
    }
    /* 🚩 A DRAFT HAS NO LEARNER MANAGEMENT (owner call 2026-12-15: *"in draft
       case learner management options and table should not be available, show
       a empty state with text saying that learners can be assigned only once
       course is published with a CTA to edit and publish"*). No status filter,
       no search, no Assign learners, no table — `GLB-17`'s empty state with the
       one way forward, which is the builder, where Publish lives. Seeded
       enrolments on a draft are not shown; §12.325. */
    if (isDraft()) { body.innerHTML = renderDraftUsers(); return; }
    body.innerHTML = renderUsers();
    renderTable();
  }

  function renderDraftUsers() {
    return `<div class="crm-pane crm-pane--draft">${LMSEmptyState.html({
      illus: 'locked',
      title: 'This course is not published yet',
      body: 'Learners can be assigned only once the course is published.',
      action: `<a class="cf-btn cf-btn--primary" href="${esc(LMSSpaceStore.go(
        `course-builder.html?id=${encodeURIComponent(courseId)}`))}">Edit and publish</a>`,
    })}</div>`;
  }

  function renderNav() {
    const c = course();
    LMSNav.builder({
      crumbs: [
        { label: 'Courses', href: 'course-listing.html' },
        /* The publish badge, same as `CRS-03`'s (owner call 2026-10-01). This
           page manages enrolments on a course that may not be LIVE — assigning
           forty people to an unpublished or archived course is a mistake the
           title alone gives no warning of, and the badge is already the agreed
           answer to "is this live?" everywhere else the record is named.
           Never blank: a course with no status reads as a draft, because that is
           what an unsaved one is. */
        { label: (c && c.title) || 'Course',
          badge: COURSE_STATUS[(c && c.status) || 'draft'] || COURSE_STATUS.draft,
          /* On `CRS-12` the course is the way back to its Learner Management. */
          href: VIEW_ARCHIVED ? `course-management.html?id=${encodeURIComponent(courseId)}&tab=users` : undefined },
        ...(VIEW_ARCHIVED ? [{ label: 'Archived enrolments' }] : []),
      ],
      /* EDIT COURSE, ON THE CHARCOAL STRIP (owner call 2026-09-30: *"move this as
         white button in the black bar"*). It was a primary button in the white
         tab row, which is where `[474-35237]` draws it.
         -------------------------------------------------------------------
         Not `primary`, so it renders as `sub-nav-btn`'s white button — which is
         what the owner asked for and is also what the strip already means: the
         dark bar carries a RECORD's actions, and `OBJ-02` and `ILT-02` both put
         theirs there in exactly this treatment. A primary here would outrank
         Save on the surface it leads to.

         It also settles a small inconsistency the design left: this was the only
         page in the product with an action in its tab row, so the tab row is now
         nothing but tabs and every record's actions are in one place. */
      actions: VIEW_ARCHIVED ? [] : [
        /* 🚩 PREVIEW IS GONE FROM THE STRIP (owner call 2026-10-01: *"remove
           preview from here since we have it in page"*), and this closes a
           three-step loop the same day: the tab was deleted and became this
           button (09-30), the tab came back showing the preview in place, and I
           argued the button should stay on the grounds that a NEW TAB beside the
           roster is a different act from reading the record here. The owner's
           call is better and the reason is cheaper than mine: the thing the
           button opened is now the first thing this page shows. A second route
           to the surface you are already on is not a shortcut, it is a second
           thing to understand. Preview as a *new tab* survives where it is still
           the only way in — `CRS-03`'s strip. */
        { key: 'edit', label: 'Edit Course', icon: 'pencil' },
        /* THE RECORD'S OTHER ACTIONS (owner call 2026-10-01: *"there should be a
           kebab menu here on the right which has all the other relevant option
           for the course that are there on the course table as well"*). `CRS-03`
           already carries this exact control with this exact icon; the two are
           the same record open on two surfaces, so they get the same menu.
           🚩 *Relevant* does the work: Preview and Assign are on `CRS-01`'s row
           menu and NOT here, because both are already on this page — Preview as
           the button to the left, assigning as the primary action of the tab
           below. A menu that repeats what is already on screen is the thing that
           makes people stop opening menus. */
        { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
      ],
      onAction: key => {
        if (key === 'edit') {
          location.href = LMSSpaceStore.go(`course-builder.html?id=${encodeURIComponent(courseId)}`);
          return;
        }
        if (key === 'more') { openRecordMenu(); return; }
      },
    });
    document.title = VIEW_ARCHIVED
      ? `Archived enrolments — ${(c && c.title) || 'Course'} — CRS-12`
      : `${(c && c.title) || 'Course'} — CRS-10`;
  }

  /* Same set and same order as `CRS-03`'s record kebab, which is itself `CRS-01`'s
     row menu minus what the open record already offers. Three surfaces, one list,
     so an action cannot exist in two of them and mean two things.
     🚩 Archive and Delete TOAST rather than act, exactly as they do in `CRS-03`:
     `CRS-01` owns both because its dialog has the enrolment count the decision
     turns on, and a second implementation here is how the two would end up
     disagreeing about when a delete is allowed. */
  function openRecordMenu() {
    const anchor = document.querySelector('[data-nav-act="more"]');
    if (!anchor || !window.LMSMenu) { return; }
    LMSMenu.open(anchor, [
      /* 🚩 ONE READ-ONLY VIEW (owner call 2026-10-21) — *Version history* sat
         above this and is gone; the versions are rows in the log. */
      { value: 'audit', label: 'Audit log' },
      { separator: true },
      /* 🚩 **CLONE**, not Duplicate (owner call 2026-10-03: *"name it clone
         course"*). `OBJ-01`'s row kebab has said Clone since 2026-09-02 and
         `ASM-01` adopted the word on 09-07 — so this is the course listings
         joining an existing vocabulary rather than a third one being invented.
         The action KEY stays `duplicate`: it is the dispatch value, not a label,
         and `DOM-154`'s module name goes with it. */
      { value: 'duplicate', label: 'Clone course' },
      { value: 'move', label: 'Move to space' },
      /* 🚩 EXPORT REMOVED (owner call 2026-10-03). It toasted *lands with the
         publish flow* — a menu row promising a feature nobody has scheduled, on
         three surfaces. A row that has never done anything is not a placeholder,
         it is a thing people stop believing the menu about. */
      { separator: true },
      /* `Archive course` → `Change status`, same shape as `CRS-01`'s row menu:
         a SUBMENU of the moves this course can make (owner call 2026-10-03:
         *"change status should have nested menu with statuses"*). It used to
         open a second menu over the first, which loses the trail back — the
         reader cannot see what they came out of. */
      { label: 'Change status', items: statusItems() },
    ].concat(isDraft()
      /* 🚩 ONLY A DRAFT CAN BE DELETED (owner call 2026-10-03). Same rule and
         same reasoning as `CRS-01`: a course that has ever been published has
         been seen, and the completion and proficiency records written against it
         are immutable (`GLB-14`). Hidden rather than disabled, with *Change
         status → Archive* two rows above as the verb that does apply.
         `danger`, not `destructive` — `DOM-99` reads `it.danger`, and the wrong
         key meant Delete had been rendering in the ordinary colour since this
         menu was built. */
      ? [{ separator: true }, { value: 'delete', label: 'Delete course', danger: true }]
      : []),
    v => {
      /* THE PANEL, not a toast (owner call 2026-10-01: *"show the version history
         panel here"*). It is the same module `CRS-03`'s strip and `CRS-01`'s row
         menu open, so there is one restore rule and not three.
         🚩 NO `onRestore` FROM THIS SURFACE. Restoring rewrites the course's
         content, and `CRS-03` is where content is edited and saved — wiring it
         here would let an admin roll a course back from the middle of a roster,
         with none of the builder's unsaved-state handling around it. The panel
         is READ-ONLY here, which is the honest half of it: *what happened to this
         course* is exactly the question an admin has while looking at who is on
         it. */
      /* 🚩 `versions` IS NO LONGER EMITTED (2026-10-21, the `DOM-115` merge) —
         the versions are rows in the audit log below, which this page already
         offered beside it. The branch is deleted rather than left routing to the
         log, because a dead value that still works is how the second panel comes
         back. The READ-ONLY rule above is unchanged and is enforced the same
         way: no `onRestore` is passed, so the rows offer Preview alone. */
      /* 🚩 CHANGE STATUS ACTUALLY WORKS HERE, where Archive used to defer to
         `CRS-01`. That deferral existed for one reason — *CRS-01 has the
         enrolment count that gates it* — and this page IS the enrolment list.
         Archiving from the roster is better informed than archiving from a row,
         so the gate moves here with the real number rather than the page passing
         the admin somewhere else to be asked the same question.
         DELETE still defers: it destroys the record and its history, and `CRS-01`
         owns that conversation. */
      if (v.indexOf('status:') === 0) { changeStatus(v.slice(7)); return; }
      if (v === 'delete') {
        LMSToast.show('Delete is on the course row in CRS-01, where the record and its history are owned.');
        return;
      }
      /* `DOM-128`, the same module and the same read-only rule `CRS-01` opens it
         under.
         🚩 THE SUBTITLE AND THE `vNo` IT NEEDED WENT ON 2026-10-27 (owner call:
         *"remove subtext"*). It read *Course · v3* — the version the course
         stands at NOW, derived here from `_versions.seed.js` because
         `LMS_COURSES` has no `version` field — and the note that used to sit
         here argued it answered *which version was this done to*. It did not:
         that question is per-ENTRY and the timeline answers it per entry. */
      if (v === 'audit') {
        if (!window.LMSAuditLog) { return; }
        const c = course() || {};
        LMSAuditLog.open({
          title: c.title || 'Course',
          entries: LMSAuditLog.forEntity('course', courseId),
          /* 🚩 PREVIEW, BUT NEVER RESTORE — the rule the standalone panel
             carried here, now expressed by what is passed rather than by which
             panel is opened. Restoring rewrites a course's CONTENT and `CRS-03`
             is where content is edited and saved; wiring it here would let an
             admin roll a course back from the middle of a roster with none of
             the builder's unsaved-state handling around it. `versionMenu` draws
             one item instead of two, which is the behaviour it exists for. */
          versions: ((window.LMS_COURSE_VERSIONS || {})[courseId] || [])
            .slice().sort((a, b) => b.no - a.no),
          versionAction: 'course.version_created',
          entityType: 'course', entityId: courseId,
          previewHref: no => `course-preview.html?id=${encodeURIComponent(courseId)}&v=${no}`,
          onRestore: null,
        });
        return;
      }
      /* `GLB-29` in `mode: 'spaces'` — the same dialog `OBJ-01` and `CRS-01`
         open (owner call 2026-10-03). This surface knows the course it is
         standing on, so the move is a one-item move with no selection to clear.
         🚩 NO RE-SCOPE AFTERWARDS, unlike `CRS-01`: this page is one record, not
         a scoped list, so a course moved out of the space you came through does
         not vanish from under you — the crumb is what changes. */
      if (v === 'move') {
        if (!window.LMSMoveTo || !window.LMSSpaceStore) { return; }
        LMSMoveTo.open({
          ids: [courseId],
          mode: 'spaces',
          noun: 'courses',
          itemSpaceId: cid => {
            const sp = LMSSpaceStore.spaceOf('course', cid);
            return sp ? sp.id : null;
          },
          onMoveItems: (moveIds, spaceId, where) => {
            moveIds.forEach(cid => LMSSpaceStore.place('course', cid, spaceId));
            LMSToast.show(`“${(course() || {}).title || 'Course'}” moved to ${where}.`, { type: 'success' });
            renderNav();
          },
        });
        return;
      }
      /* `DOM-154`. 🚩 IT NAVIGATES, where `CRS-01` re-renders a list: this page
         IS one course, so a duplicate made here has nowhere to appear — the only
         honest outcomes are to go to the copy or to say it exists somewhere
         else. Going to it is what the admin wanted; they duplicated a course to
         work on the copy. */
      if (v === 'duplicate') {
        if (!window.LMSDuplicateCourse) { return; }
        const c = course() || {};
        LMSDuplicateCourse.open({
          id: courseId,
          title: c.title,
          onDone: newId => {
            location.href = LMSSpaceStore.go(`course-builder.html?id=${encodeURIComponent(newId)}`);
          },
        });
        return;
      }
      const LABEL = {};
      LMSToast.show(`${LABEL[v] || v} — opens from the course row in CRS-01; not wired on this surface yet.`);
    }, { align: 'right' });
  }

  /* ---- `DOM-152` · Take action ---------------------------------------------
     ROUGH BY INSTRUCTION (owner call 2026-10-02: *"build it roughly and we will
     refine it"*), so this is the shape and not the mechanism: the panel lists
     what is outstanding on one learner and offers the one move each kind allows.

     🚩 IT ACTS ON THE CHECKS, NOT ON THE ENROLMENT. That is the part worth
     keeping when this is refined: the course status is a summary of the checks
     (§12.150), so clearing the last outstanding check is what should complete
     the course — never a button that sets the enrolment status directly, which
     would let the two disagree. `settle()` below does it in that order, and it
     is the only thing here that is more than markup.

     What is deliberately NOT built: a grader (`ASM-02`'s evaluation queue is
     where a submitted attempt is actually marked), an attendance register
     (`ILT-02`'s session roster), and any record of WHO cleared it or when. */
  let actRow = null;
  /* Which check's DETAIL is open, or null for the list. Not a boolean: the panel
     has three states and *list* is only one of them. */
  let actView = null;

  const ACT_VERB = {
    pending_evaluation: { verb: 'Mark as evaluated' },
    pending_attendance: { verb: 'Mark attended' },
  };

  /* 🚩 THE CARD'S THIRD LINE IS A DATE, NOT A SENTENCE (owner call 2026-10-02:
     *"this should be submitted on date"*). It read *Submitted and awaiting a
     grade.* on every assessment card — true, and already said by the badge
     beside it, so three cards carried the same line three times. The date is the
     fact that differs between them, and it is the one an admin sorts by in their
     head: the thing submitted a fortnight ago is the one somebody is waiting on.
     The ILT card takes the parallel fact — when the session ran — because *is
     this register still open or is it three weeks old* is the same question. */
  /* ---------------------------------------------------------------------------
     WHO HAS TO ACT, AND WHETHER IT IS THE PERSON READING THIS
     ---------------------------------------------------------------------------
     Owner call 2026-10-04: *"the admin might be or might not be the primary
     approver so he can also nudge the respective person who is incharge of
     approval."*

     That is the gap the panel had: every card offered *open it and act*, on the
     assumption that whoever opened `CRS-10` is the one who grades the assessment
     and marks the register. Usually they are not. An admin looking at a roster
     is often chasing somebody else's outstanding work, and the panel gave them
     no way to do the only thing they actually can — ask.

     🚩 DERIVED FROM THE RECORD, NOT INVENTED. An assessment carries an `owner`
     in `_assessments.seed.js` (the person who marks it); a session carries
     `instructorIds` in `_ilt.seed.js` (the person who takes the register).
     Those are the two people a pending check is waiting on, and both are already
     in the seed.
     🚩 `LMS_ME` IS THE TEST. `lms-nav.js` settled who is signed in on 2026-10-01
     — Priya Sharma — and she instructs `ilts_008`, so the seed produces both
     branches on one screen rather than one of them being a story. */
  /* 🚩 `shortName` WAS DELETED HERE on 2026-10-04 with the label it shortened
     (owner call: *"keep this only as nudge"*). It existed because
     `name.split(' ')[0]` gave *Nudge H.* for the external instructor *H.
     Portman* — and the simpler answer is the owner's: the button is a VERB, and
     the name belongs where it already was, in the tooltip that says who has to
     do what. It also makes every CTA on the card the same shape, which is what
     let the rail stop being absolutely positioned. */

  function approverOf(c) {
    const me = (window.LMS_ME || {}).name || '';
    let who = null;
    if (c.kind === 'assessment') {
      const a = (window.LMS_ASSESSMENT_SEED || []).find(x => x.id === c.id);
      who = a && a.owner ? a.owner : null;
    } else {
      const d = (window.LMS_CHECK_DETAIL || {})[c.id] || {};
      const sess = sessionById(d.sessionId);
      const id = sess && (sess.instructorIds || [])[0];
      who = id ? (window.LMS_INSTRUCTORS || []).find(i => i.id === id) : null;
    }
    if (!who) { return { name: null, isMe: true }; }
    return { name: who.name, imageUrl: who.imageUrl, isMe: who.name === me };
  }

  function cardFact(c) {
    const d = (window.LMS_CHECK_DETAIL || {})[c.id] || {};
    if (c.kind === 'assessment') {
      return d.submittedAt ? `Submitted ${whenLabel(d.submittedAt)}` : 'Submitted';
    }
    const sess = sessionById(d.sessionId);
    return sess && sess.startAt ? `Session ran ${whenLabel(sess.startAt)}` : 'Session complete';
  }

  /* The checks this learner still owes somebody — the panel's whole content. */
  function outstanding(row) {
    return checks().filter(c => {
      const v = (row.checks || {})[c.id];
      return v === 'pending_evaluation' || v === 'pending_attendance';
    });
  }

  const checkById = id => checks().find(c => c.id === id);
  const sessionById = id => (window.LMS_ILT_SESSIONS || []).find(x => x.id === id);
  const roomName = id => ((window.LMS_ROOMS || []).find(r => r.id === id) || {}).name || 'Online';
  const instructorNames = ids => (ids || [])
    .map(i => ((window.LMS_INSTRUCTORS || []).find(x => x.id === i) || {}).name)
    .filter(Boolean).join(', ');

  function whenLabel(iso) {
    if (!iso) { return '—'; }
    const d = new Date(iso);
    if (isNaN(d)) { return iso; }
    return d.toLocaleString(undefined,
      { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  /* ---- The two detail views -------------------------------------------------
     🚩 NEITHER IS THE REAL TOOL, and that is deliberate (*"build it roughly"*).
     Grading belongs to `ASM-02`'s evaluation queue and attendance to `ILT-02`'s
     session register; what these show is the MINIMUM an admin needs to make the
     call without leaving the roster — what was submitted, or which session they
     were booked on. When this is refined, the likely answer is that these become
     links INTO those surfaces rather than second copies of them. */
  /* The person line's WHEN, per kind: an assessment's hand-in, an ILT's sitting.
     🚩 RESTORED 2026-10-04 — it was deleted by accident with `scoreBlock`, which
     sat directly above it, and the failure was invisible in the way that matters:
     `renderActPanel` sets the head, the foot and the Back button BEFORE the body,
     so the throw left a panel whose title, footer actions and back arrow were all
     in the detail while the body still showed the list. It looked like a render
     ORDER bug for twenty minutes. The console had said `detailWhen is not
     defined` the whole time. */
  function detailWhen(c) {
    const d = (window.LMS_CHECK_DETAIL || {})[c.id] || {};
    if (c.kind === 'assessment') {
      return d.submittedAt ? `Submitted ${whenLabel(d.submittedAt)}` : '';
    }
    const sess = sessionById(d.sessionId);
    return sess && sess.startAt ? `Session ran ${whenLabel(sess.startAt)}` : '';
  }

  /* 🚩 THE AUTO-SCORE BLOCK WAS DELETED HERE on 2026-10-04 (owner call: *"remove
     this from assessment details"*). `scoreBlock` drew the machine-marked
     percentage as a figure against a track with the pass mark on it.
     It was also the one INVENTED thing on this screen. `_course-checks.seed.js`
     says so in its own header: the ILT sessions and both assessments are real
     records, and `autoScorePct`/`passMarkPct` were written for the preview
     because this product has no attempt table. The panel is now entirely things
     the seed can answer — who submitted, when, and what they wrote.
     🚩 `autoScorePct` and `passMarkPct` are LEFT in the seed, unread. The real
     column exists (`enrollment.score`), and a scoring surface built against
     `ASM-02`'s evaluation queue — which is where grading belongs, see the note
     above — would want them back. */

  function assessmentDetail(c, row) {
    const d = (window.LMS_CHECK_DETAIL || {})[c.id] || {};
    const n = (d.manual || []).length;
    /* 🚩 NO PERSON ROW HERE — the caller draws it, with `detailWhen(c)` carrying
       the submitted date. Restoring one while putting `scoreBlock` back would
       have printed the learner twice. */
    return `
      ${/* The ONLY reason this is pending: an auto-marked assessment grades
           itself, so these are the items a person has to read. The count is the
           section's whole purpose — it tells the admin how long this will take
           before they start scrolling.
           *needs* at one, *need* at more: the verb agrees with the count, which
           is the half of a pluralised string that is easy to forget. */''}
      ${/* A SECTION TITLE, with the count in `GLB-?`'s grey badge (owner call
           2026-10-02). It was a sentence — *2 answers need a person* — which
           explained the section in prose every time it was read. As a heading it
           NAMES the section and the badge carries the number, which is the half
           that changes. `sds-badge--neutral --compact` is the registered
           component; grey because the count is a quantity here, not a warning —
           the warning is the status badge in the head. */''}
      <h3 class="crm-act__section">
        Answers to review
        <span class="sds-badge sds-badge--neutral sds-badge--compact">${n}</span>
      </h3>
      ${/* ONE BOX PER QUESTION (owner call 2026-10-02). A number in the margin
           grouped them loosely; a card makes each one a unit the admin can judge
           and move on from, which is the actual task — three judgements, not one
           long page. Each card reads in the order the decision is made: WHICH
           question and what KIND of answer it wants, then the question, then what
           the learner wrote. */''}
      ${(d.manual || []).map((q, i) => `
        <article class="crm-qa">
          <header class="crm-qa__top">
            <span class="crm-qa__n">Question ${i + 1}</span>
            ${/* The type is the admin's cue for what kind of judgement this
                 needs — prose reads differently from an uploaded form. Labelled
                 through `LMSAssessmentStore`, the same map `QBK-01` uses. */''}
            ${q.type ? `<span class="crm-qa__type">${esc(
              window.LMSAssessmentStore ? LMSAssessmentStore.typeLabel(q.type) : q.type)}</span>` : ''}
            ${q.points ? `<span class="crm-qa__pts">${q.points} ${q.points === 1 ? 'point' : 'points'}</span>` : ''}
          </header>
          <p class="crm-qa__q">${esc(q.stem)}</p>
          ${/* THE LABEL SITS INSIDE THE PLATE (owner call 2026-10-02). Above it,
               the caption and the block were two elements the eye had to pair;
               inside, the tint is one object that names itself — and the gap it
               leaves behind closes the question and its answer into one unit
               rather than three stacked bands. */''}
          <blockquote class="crm-qa__a">
            <span class="crm-qa__ans-label">Answer submitted</span>
            ${esc(q.answer)}
          </blockquote>
        </article>`).join('')}`;
  }

  function iltDetail(c) {
    const d = (window.LMS_CHECK_DETAIL || {})[c.id] || {};
    const sess = sessionById(d.sessionId) || {};
    return `
      <div class="crm-act__facts">
        <div class="crm-act__fact"><span>Session</span><strong>${esc(sess.title || c.name)}</strong></div>
        <div class="crm-act__fact"><span>When</span><strong>${esc(whenLabel(sess.startAt))}</strong></div>
        <div class="crm-act__fact"><span>Where</span><strong>${esc(roomName(sess.roomId))}</strong></div>
        <div class="crm-act__fact"><span>Instructor</span><strong>${esc(instructorNames(sess.instructorIds) || '—')}</strong></div>
      </div>
      ${/* 🚩 No *Was this learner there?* (owner call 2026-10-02). The two buttons
           at the foot are the question — a prompt above them was the panel asking
           out loud something its own controls already ask, and it sat where the
           answer was not. */''}`;
  }

  /* WHOSE WORK THIS IS, in the body rather than the head (owner call 2026-10-02:
     *"remove name from here and put it in page with avatar and name of 32px"*).
     🚩 A name in a head's secondary line is a subtitle — read once, on the way
     past. With a face it becomes the thing the screen is ABOUT, which is right
     here: the admin is about to make a judgement on a person's work, and the
     panel should say whose before it shows the work. 32px is SDS's next size up
     from the roster's 24, so the same person is visibly more present here than
     in the row the admin came from.
     `LMSPeople`'s avatar, so the initials fallback, the gradient and the image
     error handling are the ones every other face in this product uses. */
  function personRow(row, meta) {
    const p = { name: row.name, imageUrl: row.imageUrl || null };
    return `
      <div class="crm-act__person">
        ${window.LMSPeople ? LMSPeople.avatar(p, 'sds-avatar sds-avatar--32') : ''}
        <span class="crm-act__person-id">
          <span class="crm-act__person-name">${esc(row.name)}</span>
          ${/* WHEN, under WHO (owner call 2026-10-02). The timestamp was a line of
               its own below the score, where it read as a footnote to the
               percentage — but it is not about the score, it is about the person:
               *this is who, and this is when they handed it in*. Under the name
               it is the second half of an identification rather than a stray
               fact, and it frees the score block to be only the score. */''}
          ${meta ? `<span class="crm-act__meta">${esc(meta)}</span>` : ''}
        </span>
      </div>`;
  }

  function detailHtml(id, row) {
    const c = checkById(id);
    if (!c) { return ''; }
    const v = (row.checks || {})[c.id];
    const kind = CHECK_KIND[c.kind];
    const meta = ACT_VERB[v] || {};
    return `
      ${/* 🚩 NO BACK LINK AND NO NAME ROW HERE ANY MORE (owner call 2026-10-02).
           Both moved into the panel HEAD: the back link scrolled away from the
           thing it goes back from, and the name was being said twice — once in
           the head as *Take action — Siti Rahayu* and once here as the check.
           The head now says WHAT you are looking at with WHO under it, which is
           the pair that was missing. All that is left in the body is the status
           and the evidence. */''}
      ${/* 🚩 The status badge moved to the HEAD (owner call 2026-10-02). It was a
           row of its own holding one chip, above the facts that explain it — and
           the head already names the thing it is the state of. */''}
      ${/* The person line carries the WHEN for its kind: an assessment's hand-in,
           an ILT's sitting. Both answer *when did this learner do their part*,
           which is what the admin is about to judge them on. */''}
      ${personRow(row, detailWhen(c))}
      ${c.kind === 'assessment' ? assessmentDetail(c, row) : iltDetail(c)}`;
  }

  /* The footer's contents: the marking actions for one check. Only ever rendered
     inside a DETAIL — from a list of three there is no single thing to mark. */
  function footActions(row, id) {
    const c = id && checkById(id);
    if (!c) { return ''; }
    const v = (row.checks || {})[c.id];
    const meta = ACT_VERB[v] || {};
    return `
      ${/* The other half of attendance. An assessment has no equivalent — failing
           one is a GRADE, and that belongs to the grader rather than to a button
           on a roster. Secondary first, so the primary keeps the right edge. */''}
      ${/* A GREY LINK, not an outlined secondary (owner call 2026-10-02). Two
           bordered buttons side by side read as a choice between equals, and
           these are not equals: *attended* is what the admin came to do, and
           *absent* is the other answer, taken a fraction of the time. The link
           keeps it reachable without letting it argue with the primary.
           `--link --quiet` already exists for exactly this weight. */''}
      ${c.kind === 'ilt'
        ? `<button class="cf-btn--link cf-btn--quiet" type="button" data-crm-absent="${esc(c.id)}">Mark absent</button>`
        : ''}
      <button class="cf-btn cf-btn--primary" type="button" data-crm-settle="${esc(c.id)}">
        ${esc(meta.verb || 'Clear')}</button>`;
  }

  function listHtml(row) {
    return outstanding(row).map(c => {
      const v = (row.checks || {})[c.id];
      const kind = CHECK_KIND[c.kind];
      return `
        ${/* THE WHOLE CARD OPENS IT. A card with one button on it makes the rest
             of the card decoration, and the thing the admin is pointing at is the
             check, not the verb. */''}
        ${/* TWO LINES (owner call 2026-10-02): the positional label on its own,
             then the name with its status. *Assessment 2* is which of this
             course's checks, and the line under it is what and how — three things
             on one line made the reader parse a run-on.
             🚩 PRIMARY badge in this panel, SECONDARY in the table. They are not
             the same job: in a row the check's status is a detail supporting the
             course status beside it, and here it IS the subject — there is no
             course status on this screen for it to compete with. */''}
        ${/* 🚩 AN INERT CARD; ONLY THE CTA NAVIGATES (owner call 2026-10-04:
             *"make the card non clickable, keep only the CTA clickable to move
             to next page"*).
             -------------------------------------------------------------------
             It was a `<button>` wrapping everything. When the rail gained its own
             button I made the card a `<div role="button">` carrying the same
             `data-crm-act-open` — which left the id on BOTH the card and the
             button inside it, and the panel then rendered its head into the
             detail while its body stayed on the list. One target per action
             removes the whole class of problem, and it is the right design
             anyway: a Nudge card has no detail worth opening, so a card that
             looked clickable was promising a screen the admin cannot act on.
             No `role`, no `tabindex`, no cursor — the card is a card. */''}
        <div class="crm-act__item">
          <span class="crm-act__main">
          ${/* THE ICON COMES FROM `LMSLoPreview.typeMark`, the registered per-type
               set `CRS-03`'s outline rows already draw from (owner call
               2026-10-02: *"use the same icon so that if we change this icon
               later, it changes everywhere"*). Passing the KIND key rather than
               copying the path is the whole point — a copied `<path>` is a fork
               nobody finds when the icon changes. */''}
          <span class="crm-act__kind">
            ${window.LMSLoPreview ? LMSLoPreview.typeMark(c.kind, 14) : ''}
            ${esc(c.label)}
          </span>
          <span class="crm-act__line">
            <span class="crm-act__name">${esc(c.name)}</span>
          </span>
          <span class="crm-act__why">${esc(cardFact(c))}</span>
          </span>
          ${/* 🚩 THE STATUS MOVES RIGHT AND THE ACTION SITS UNDER IT (owner call
               2026-10-04: *"move the status to right to balance the card and
               place a secondary button below it"*). It had been inline after the
               name, which put the two longest things on the card on one line and
               left the right half empty — the badge wrapped under long titles
               and the card read as left-weighted text with nothing answering it.
               A right column of status-over-action balances it and puts the two
               things an admin is deciding between next to each other.
               🚩 A REAL COLUMN, NOT AN ABSOLUTE ONE (owner call: *"align the
               content properly"*). It was positioned absolutely so a changing
               button label could not push the left column's width around, with
               the left column reserving 150px by hand — which left the rail's
               two items hanging from the card's top edge while the left column
               ran a line lower. Both columns are flex children centred against
               each other now, and the CTA takes a `min-width` so *Nudge* and
               *Take action* occupy the same box: the reason for the absolute
               positioning is answered without the misalignment it caused. */''}
          <span class="crm-act__rail">
            <span class="course-table__status" data-tone="${esc((kind.statuses[v] || {}).tone || 'warning')}">${
              esc((kind.statuses[v] || {}).label || v)}</span>
            ${(() => {
              const who = approverOf(c);
              /* 🚩 TWO VERBS, AND WHICH ONE IS A FACT ABOUT THE READER. *Take
                 action* when the person signed in is the one who has to do it;
                 *Nudge* when it is somebody else, named — because *Nudge* with
                 no name is a button whose effect the admin cannot predict. */
              return who.isMe
                ? `<button class="cf-btn cf-btn--secondary crm-act__cta" type="button"
                           data-crm-act-open="${esc(c.id)}">Take action</button>`
                : `<button class="cf-btn cf-btn--secondary crm-act__cta" type="button"
                           data-crm-nudge="${esc(c.id)}"
                           data-tooltip="${esc(who.name)} has to ${c.kind === 'assessment' ? 'mark this' : 'take the register'}">Nudge</button>`;
            })()}
          </span>
          ${/* 🚩 THE CHEVRON WENT WITH THE REDESIGN (2026-10-04). It was the
               card's affordance — *this opens* — and the button in the rail is
               that now, said in words. A chevron beside a button is two
               invitations to the same place, and on the Nudge cards it would
               have been pointing at a detail the admin cannot act on. The card
               is still clickable for reading it. */''}
        </div>`;
    }).join('');
  }

  function renderActPanel() {
    const row = actRow;
    if (!row) { return; }
    const list = outstanding(row);
    const inDetail = actView && list.some(c => c.id === actView);

    /* THE HEAD IS THE BREADCRUMB. 🚩 In the LIST it is the learner and nothing else
       (owner call 2026-10-02: *"keep only the employee name here"*) — *Take
       action* was the panel naming itself, which the admin already knows because
       they pressed the button that says it; the only question the head has to
       answer there is WHOSE outstanding work this is. In a DETAIL the check
       becomes the subject and the learner drops to the line beneath, because at
       that point the person is the context.
       Back shows only where there is a list behind it — at one outstanding check
       the panel opened straight into the detail, so a back arrow would lead
       nowhere. */
    const openCheck = inDetail ? checkById(actView) : null;
    /* The same mark, and the check's STATUS, in the head (owner calls 2026-10-02).
       The badge was a lone row at the top of the body — a line of its own holding
       one chip, above the facts it describes. Beside the name it is what it
       always was: the state of the thing the head names. `innerHTML` only because
       the icon and the badge are markup; every text part is escaped. */
    const headBadge = openCheck
      ? (() => {
          const v = (row.checks || {})[openCheck.id];
          const st = (CHECK_KIND[openCheck.kind].statuses[v] || {});
          return `<span class="course-table__status" data-tone="${esc(st.tone || 'warning')}">${
            esc(st.label || v)}</span>`;
        })()
      : '';
    /* 🚩 NO TYPE ICON IN THE HEAD (owner call 2026-10-02). It earns its place on a
       CARD, where it is the mark you recognise before reading, in a list of
       several kinds. In the head there is one thing and its name already says
       which kind it is — *Assessment 1 · Cash Handling…* — so the glyph was
       repeating the first word of the sentence beside it. It stays on the cards. */
    $('crmActTitle').innerHTML = openCheck
      ? `<span class="crm-act__tname">${esc(openCheck.label)} · ${esc(openCheck.name)}</span>
         ${headBadge}`
      : esc(row.name);
    /* 🚩 The head's secondary line is EMPTY in both views now (2026-10-02). In
       the list the title is the learner; in a detail the learner is a face at the
       top of the body. Nothing is left for a subtitle to say. */
    $('crmActSub').textContent = '';
    $('crmActSub').hidden = true;
    $('crmActBack').hidden = !(inDetail && list.length > 1);

    $('crmActDo').innerHTML = inDetail ? footActions(row, actView) : '';

    $('crmActBody').innerHTML = !list.length
      ? (window.LMSEmptyState ? LMSEmptyState.html({
          illus: 'box', title: 'Nothing waiting on you',
          body: `Every assessment and session on this course is settled for ${row.name}.`,
        }) : '<p>Nothing outstanding.</p>')
      : (inDetail ? detailHtml(actView, row) : listHtml(row));
  }

  /* Clear ONE check, then let the enrolment follow from what is left. */
  function settle(checkId, value) {
    if (!actRow) { return; }
    const row = roster().find(r => r.employeeId === actRow.employeeId);
    if (!row || !row.checks) { return; }
    row.checks[checkId] = value || 'completed';

    /* 🚩 THE STATUS IS DERIVED, NOT SET — and by the SAME function the seed uses
       (`LMS_STATUS_FROM_CHECKS`), so the roster cannot end up disagreeing with
       the panel that edits it. Writing the status straight from the button is the
       bug §12.150 warns about: a summary that stops agreeing with what it
       summarises. */
    row.status = window.LMS_STATUS_FROM_CHECKS
      ? LMS_STATUS_FROM_CHECKS(row.checks)
      : row.status;
    if (row.status === 'completed' && !row.completedAt) {
      row.completedAt = new Date().toISOString();
    }

    actRow = row;
    const left = outstanding(row);
    /* 🚩 ALWAYS BACK TO THE LIST (owner call 2026-10-02: *"if marked complete, user
       lands back to the list"*). I had it stay in the detail when one check was
       left, reasoning that a list of one is a wasted click. The owner's rule is
       better because of what the admin is actually doing: marking is a decision,
       and landing back on the list is what SHOWS the decision landed — the item
       is gone and the count dropped. Staying in a detail that has silently become
       the next check hides both, and leaves the admin unsure which thing they are
       now looking at. */
    actView = null;

    renderActPanel();
    renderTable();
    LMSToast.success(left.length
      ? `Cleared. ${left.length} still outstanding for ${row.name}.`
      : `${row.name} has completed this course.`);
  }

  function setActOpen(open) {
    const panel = $('crmActPanel');
    panel.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    $('crmBackdrop').classList.toggle('is-open', open);
    if (!open) { actRow = null; actView = null; }
  }

  function openActPanel(row) {
    actRow = row;
    const list = outstanding(row);
    /* ONE OUTSTANDING OPENS STRAIGHT INTO IT (owner call 2026-10-02). A list of
       one is a click that asks the admin to confirm what the panel already knew,
       and it is the common case — most learners are waiting on a single thing. */
    actView = list.length === 1 ? list[0].id : null;
    renderActPanel();
    setActOpen(true);
  }

  /* THE MOVES THIS COURSE CAN MAKE (owner call 2026-10-03), the same table
     `CRS-01`'s row menu uses — one course, one set of transitions, wherever you
     are standing. Restore lands on `unpublished`: a course was archived to take
     it out of circulation, and putting it straight back in front of learners on
     one click is the opposite of what the archive was for. */
  const STATUS_MOVES = {
    draft:       [['published', 'Publish'], ['archived', 'Archive']],
    published:   [['unpublished', 'Unpublish'], ['archived', 'Archive']],
    unpublished: [['published', 'Publish'], ['archived', 'Archive']],
    archived:    [['unpublished', 'Unarchive', 'Back to unpublished — publish it separately']],
    retired:     [['unpublished', 'Unarchive', 'Back to unpublished — publish it separately']],
    in_review:   [['published', 'Publish'], ['archived', 'Archive']],
  };

  function setCourseStatus(status) {
    const c = course();
    if (!c) { return; }
    const WORD = { published: 'published', unpublished: 'unpublished',
                   draft: 'moved to draft', archived: 'archived' };
    const was = c.status;
    /* Through `GLB-20`, never a bare field write — the same store `CRS-01` and
       the builder read, so the badge, the row and the builder agree. */
    if (window.LMSCourseStore) {
      const rec = LMSCourseStore.get(courseId) || { details: {}, outline: [] };
      LMSCourseStore.save(courseId, Object.assign({}, rec.details, { status }), rec.outline);
    }
    /* 🚩 AUDITED FROM HERE TOO (2026-10-21). A status change made from the
       ROSTER is the same event as one made in the builder and has to appear in
       the same log under the same label — a course archived from this page and
       one archived from `CRS-03` must not read as two different kinds of thing.
       `unarchived` is its own key for the reason the builder's copy states: the
       destination cannot say where it came from. */
    /* `was !== status` — a status that did not move is not an entry; see the
       identical guard in `CRS-03`. */
    if (window.LMSAuditLog && was !== status) {
      const KEY = { published: 'course.published', unpublished: 'course.unpublished',
                    archived: 'course.archived', draft: 'course.draft_saved' };
      const action = (was === 'archived' && status !== 'archived')
        ? 'course.unarchived' : (KEY[status] || 'course.draft_saved');
      LMSAuditLog.append({
        entityType: 'course', entityId: courseId, action,
        summary: was === 'archived' && status !== 'archived'
          ? 'Restored from the archive, from the learner management page.'
          : `Status changed from ${was} to ${status}, from the learner management page.`,
        before: was, after: status,
      });
    }
    renderNav();
    LMSToast.success(`“${c.title}” ${WORD[status] || status}.`);
  }

  /* The submenu's leaves, from where this course is now — the same `STATUS_MOVES`
     table `CRS-01` uses, so the two surfaces cannot start offering different
     transitions for the same status. */
  const isDraft = () => (course() || {}).status === 'draft';

  function statusItems() {
    const c = course() || {};
    const moves = STATUS_MOVES[c.status] || STATUS_MOVES.draft;
    return moves.map(([value, label, hint]) => {
      const it = { value: `status:${value}`, label };
      if (hint) { it.hint = hint; }
      return it;
    });
  }

  function changeStatus(to) {
    const c = course();
    if (!c) { return; }
    /* 🚩 THE GATE, WITH THE REAL NUMBER. This page has the roster, so the
       question an archive raises — *how many people are part-way through?* —
       is answerable here instead of being deferred to a surface that only
       knows the total. */
    if (to === 'archived' && window.LMSConfirm) {
      const live = roster().filter(r => r.status === 'in_progress'
        || r.status === 'pending_evaluation' || r.status === 'pending_attendance'
        || r.status === 'pending_approval').length;
      LMSConfirm.open({
        title: `Archive “${c.title}”?`,
        body: live
          ? `${live} ${live === 1 ? 'learner is' : 'learners are'} part-way through. They keep their progress, but nobody new can enrol and it leaves the catalog.`
          : 'It leaves the catalog and nobody new can enrol. You can restore it later.',
        confirmLabel: 'Archive course',
        onConfirm: () => setCourseStatus(to),
      });
      return;
    }
    setCourseStatus(to);
  }

  /* ---- `DOM-153` · the enrolment request -----------------------------------
     A learner asked to be let on and said why. The admin answers. */
  let reqRow = null;

  function renderReqPanel() {
    const row = reqRow;
    if (!row) { return; }
    const req = row.request || {};
    $('crmReqTitle').textContent = 'Enrolment request';
    $('crmReqBody').innerHTML = `
      ${personRow(row, req.at ? `Requested ${whenLabel(req.at)}` : '')}
      ${/* 🚩 THE MESSAGE IS THE WHOLE POINT of this panel. A request with no
           reason is a row the admin can already see on the table; the reason is
           what they cannot, and it is the only thing that makes approving or
           refusing a judgement rather than a coin toss. Same plate the submitted
           answers use, because it is the same kind of thing — words the learner
           wrote that somebody has to read. */''}
      <h3 class="crm-act__section">Their reason</h3>
      ${req.message
        ? `<blockquote class="crm-qa__a">${esc(req.message)}</blockquote>`
        : `<p class="crm-act__meta">They did not write one.</p>`}
      ${/* 🚩 NO *what approving does* LINE (owner call 2026-10-03: *"remove this
           text"*). It said *Approving enrols them on this course and starts their
           progress at Not started* — true, and it was explaining the only two
           buttons in the panel to somebody who had already read the request and
           decided. The word on the button is the explanation; a sentence
           restating it is the kind of help people learn to skip, and here it sat
           between the thing being judged and the controls that judge it. */''}`;
  }

  function setReqOpen(open) {
    const panel = $('crmReqPanel');
    panel.classList.toggle('is-open', open);
    panel.setAttribute('aria-hidden', String(!open));
    $('crmBackdrop').classList.toggle('is-open', open);
    if (!open) { reqRow = null; }
  }

  function openReqPanel(row) { reqRow = row; renderReqPanel(); setReqOpen(true); }

  /* Approving turns the request INTO an enrolment: the row stops being a request
     and becomes what every other row on this table is. 🚩 `request` is cleared —
     a row that kept it would show the panel again from a status that no longer
     has the button, which is how a dead code path survives. */
  /* ===========================================================================
     APPROVE AND DECLINE ARE CONFIRMATIONS THAT CARRY THE REQUEST (owner call
     2026-12-01: *"Approve request should open a confirmation modal with the
     request reason submitted by the user and a box for admin to write a message
     for approval which is optional. similarly for decline the modal opens with
     request reason but the admin message for decline is mandatory"*)
     ---------------------------------------------------------------------------
     `GLB-19` both ways, from the kebab AND from the request panel's own
     buttons, so the decision is made in one place whichever door it came
     through. The learner's reason sits above the message box because it is
     what the admin is answering. Approve's message is optional (a yes needs
     no explanation); Decline's is required (the model: *Decline (reason
     mandatory)*), and the prompt refuses a blank with a live button.
     🚩 `over` when the request panel is open, or the dialog renders under it
     (§16, z-index read off the element).
     =========================================================================== */
  function requestReasonHtml(row) {
    const msg = (row.request || {}).message;
    return `
      <div class="cf-field crm-req-reason">
        <span class="cf-field__label">Request reason</span>
        ${msg
          ? `<blockquote class="crm-qa__a crm-qa__a--req">${esc(msg)}</blockquote>`
          : '<p class="crm-act__meta">They did not give a reason.</p>'}
      </div>`;
  }
  const reqPanelOpen = () => $('crmReqPanel').classList.contains('is-open');

  function approveRequest() {
    const row = roster().find(r => r.employeeId === (reqRow || {}).employeeId);
    if (!row || !window.LMSConfirm) { return; }
    LMSConfirm.open({
      title: `Approve ${row.name}'s Request?`,
      /* The learner's *Request reason* stays; the admin's message box is gone
         (owner call 2026-12-01: *"remove the message box, not the message from
         the requester"*). A yes needs no reply. Decline keeps its message:
         a no is the one that has to explain itself. */
      bodyHtml: requestReasonHtml(row),
      /* No Cancel (owner call 2026-12-01, *"remove cancel button"*) — the X
         and Escape still back out. */
      hideCancel: true,
      confirmLabel: 'Approve',
      over: reqPanelOpen(),
      onConfirm: () => {
        const note = '';
        const name = row.name;
        row.status = 'not_started';
        row.assignedBy = (window.LMS_ME || {}).name || 'Admin';
        row.assignedAt = new Date().toISOString();
        row.approveNote = note || '';
        row.approvedBy = (window.LMS_ME || {}).name || 'Admin';
        row.approvedAt = new Date().toISOString();
        delete row.request;
        /* Now that they are on the course, they owe its checks like anybody else. */
        const list = (window.LMS_COURSE_CHECKS || {})[courseId] || [];
        row.checks = list.reduce((o, c) => { o[c.id] = 'not_started'; return o; }, {});
        setReqOpen(false);
        renderTable();
        LMSToast.success(`${name}'s request approved.`);
      },
    });
  }

  function rejectRequest() {
    const row = roster().find(r => r.employeeId === (reqRow || {}).employeeId);
    if (!row || !window.LMSConfirm) { return; }
    LMSConfirm.open({
      title: `Decline ${row.name}'s Request?`,
      bodyHtml: requestReasonHtml(row),
      prompt: { label: `Message to ${row.name}`, multiline: true, required: true,
                placeholder: 'e.g. This one is for branch staff. Try Operations Essentials instead.',
                validate: v => (v.trim() ? '' : 'Enter a message. It is the only reply they get.') },
      confirmLabel: 'Decline',
      /* No Cancel, as on Approve (owner call 2026-12-01, *"remove cancel
         button"*) — the X and Escape still back out. */
      hideCancel: true,
      danger: true,
      over: reqPanelOpen(),
      onConfirm: note => {
        const name = row.name;
        row.status = 'cancelled';
        row.rejectNote = note;
        delete row.request;
        setReqOpen(false);
        renderTable();
        LMSToast.show(`${name}'s request declined.`);
      },
    });
  }

  /* ---- Wiring ------------------------------------------------------------- */

  /* ---- `DOM-73` filter panel ----------------------------------------------
     `CRS-01`'s behaviour, including the two things that make it usable: the
     DRAFT (nothing applies until Apply, so a half-built filter never repaints
     the table under you) and the COUNTS, which are computed against the OTHER
     facets so each one says what it would add rather than how many exist. */
  function renderFilterPanel() {
    /* Only facets with something to pick — and the first SHOWN one opens. */
    $('crmFilterBody').innerHTML = FACETS.filter(f => f.values().length).map((f, i) => {
      const chosen = draftFilters[f.key];
      const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
      const others = Object.assign({}, draftFilters, { [f.key]: [] });
      const rowFor = v => {
        const n = facetBase().filter(r => matchesFilters(r, others) && f.match(r, v)).length;
        return `<label class="sds-check-row">
          <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-facet="${esc(f.key)}" data-value="${esc(String(v))}">
          <span>${esc(f.labelFor(v))}</span><span class="ck-meta">${n}</span>
        </label>`;
      };
      /* A GROUPED facet draws a titled section per event or assessment, ruled
         off from the next (owner call 2026-12-01). */
      const rows = f.groups
        ? f.groups().map(g => `
            <div class="filter-group">
              <p class="filter-group__label">${esc(g.label)}</p>
              ${g.values.map(rowFor).join('')}
            </div>`).join('')
        : f.values().map(rowFor).join('');
      return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${i === 0 ? '' : ' is-collapsed'}"
                data-crm-acc aria-expanded="${i === 0}">
          <span class="filter-accordion-label">${esc(f.label)}${badge}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${i === 0 ? '' : ' is-hidden'}">${rows}</div>
      </section>`;
    }).join('');
  }

  function setFilterOpen(open) {
    if (open) { draftFilters = JSON.parse(JSON.stringify(activeFilters)); renderFilterPanel(); }
    $('crmFilterPanel').classList.toggle('is-open', open);
    $('crmBackdrop').classList.toggle('is-open', open);
    $('crmFilterPanel').setAttribute('aria-hidden', String(!open));
  }

  /* The count on the button, so a filtered table says so without the panel being
     open — the same dot every other listing carries. */
  function syncFilterBadge() {
    const btn = $('crmFilterBtn');
    if (!btn) { return; }
    const n = activeFilterCount();
    let dot = btn.querySelector('.filter-dot');
    if (!n) { if (dot) { dot.remove(); } return; }
    if (!dot) { dot = document.createElement('span'); dot.className = 'filter-dot'; btn.appendChild(dot); }
    dot.textContent = n;
  }

  /* ---- `DOM-74` settings panel -------------------------------------------- */
  const DENSITIES = [['comfort', 'Comfortable'], ['compact', 'Compact']];

  function renderSettings() {
    $('crmCspDensity').innerHTML = DENSITIES.map(([k, label]) => `
      <label class="csp-radio${density === k ? ' is-active' : ''}" data-density="${k}">
        <input type="radio" name="crm-density" ${density === k ? 'checked' : ''}>
        <span>${label}</span>
      </label>`).join('');
    $('crmCspCols').innerHTML = allCols().map(c => `
      <label class="sds-check-row">
        <input type="checkbox" data-col="${esc(c.key)}" ${hiddenCols.has(c.key) ? '' : 'checked'}
               ${c.locked ? 'disabled' : ''}>
        <span>${esc(c.label)}</span>${c.locked ? '<span class="ck-meta">Always on</span>' : ''}
      </label>`).join('');
  }

  function setSettingsOpen(open) {
    $('crmCspPanel').classList.toggle('is-open', open);
    $('crmBackdrop').classList.toggle('is-open', open);
    $('crmCspPanel').setAttribute('aria-hidden', String(!open));
    if (open) { renderSettings(); }
  }

  /* Delegated, because the toolbar is re-rendered with the body on every tab
     change — a handler bound to a button would go with the markup. The PANELS
     are page-level and never re-rendered, so theirs can be direct. */
  document.addEventListener('input', e => {
    if (e.target && e.target.id === 'crmSearch') { query = e.target.value; page = 1; renderTable(); }
  });

  /* Selection, on `change` because these are checkboxes — a click handler would
     also fire for the label and for a keyboard space, and read the box before
     the browser had toggled it. */
  document.addEventListener('change', e => {
    const one = e.target.closest && e.target.closest('[data-crm-sel]');
    if (one) {
      if (e.target.checked) { selected.add(one.dataset.crmSel); } else { selected.delete(one.dataset.crmSel); }
      renderTable();
      return;
    }
    if (e.target.matches && e.target.matches('[data-crmpg-size]')) {
      pageSize = Number(e.target.value) || 10;
      page = 1;
      renderTable();
      return;
    }
    const all = e.target.closest && e.target.closest('[data-crm-all]');
    if (all) {
      /* THIS PAGE's rows only — see the note where `allOn` is computed. */
      /* …and only the rows of the selection's status (2026-12-08). */
      pickableOf(pageRows()).forEach(r => {
        if (e.target.checked) { selected.add(r.employeeId); } else { selected.delete(r.employeeId); }
      });
      renderTable();
    }
  });

  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('#crmFilterBtn')) { e.stopPropagation(); setFilterOpen(true); return; }
    if (e.target.closest && e.target.closest('#crmSettingsBtn')) { e.stopPropagation(); setSettingsOpen(true); return; }
  });

  $('crmFilterClose').addEventListener('click', () => setFilterOpen(false));
  $('crmBackdrop').addEventListener('click', () => {
    setFilterOpen(false); setSettingsOpen(false); setActOpen(false); setReqOpen(false);
    /* `DOM-159`/`DOM-160` bind this same backdrop themselves — see the module's
       `bindPanels`. Closing them here as well would be a second listener doing
       one job, so this handler now covers only the four panels this page owns. */
  });

  /* ---- `CRS-10.S`'s two hooks ----------------------------------------------
     DELEGATED ON THE BODY, because the cards are redrawn by `renderBody()` on
     every approval and every mark — binding the buttons themselves would bind
     the ones that are about to be replaced.
     🚩 `data-ilt-capacity` / `data-ilt-attend` are `DOM-145`'s ADMIN-mode hooks
     and are deliberately not `data-iev-act`: that one belongs to a mounted
     builder's own delegated listener, and this page has no builder mounted. See
     the renderer's block comment. */
  $('crmBody').addEventListener('click', e => {
    const cap = e.target.closest && e.target.closest('[data-ilt-capacity]');
    if (cap) { LMSIltRoster.openRegistrations(cap.getAttribute('data-ilt-capacity')); return; }
    const att = e.target.closest && e.target.closest('[data-ilt-attend]');
    if (att) { LMSIltRoster.openAttendance(att.getAttribute('data-ilt-attend')); return; }
    /* `DOM-164` · a slot's Attendance QR (2026-11-27). */
    const qr = e.target.closest && e.target.closest('[data-ilt-qr]');
    if (qr) { LMSIltRoster.openQr(qr.getAttribute('data-ilt-qr')); return; }
    const asg = e.target.closest && e.target.closest('[data-ilt-assign]');
    if (asg) { openAssignLearners(asg.getAttribute('data-ilt-assign')); return; }
    /* The pill navigator (2026-11-26): scroll to the event, mark the pill. */
    const jump = e.target.closest && e.target.closest('[data-crm-ilt-jump]');
    if (jump) {
      const id = jump.getAttribute('data-crm-ilt-jump');
      iltNavActive = id;
      document.querySelectorAll('[data-crm-ilt-jump]').forEach(b => b.setAttribute('aria-pressed', String(b === jump)));
      const sec = document.getElementById(`crmIlt-${id}`);
      if (sec) { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      return;
    }
    /* `DOM-145`'s view pair and table folds, as `ILT-03` handles them. */
    const act = e.target.closest && e.target.closest('[data-iev-act]');
    if (act) {
      const k = act.dataset.ievAct;
      const id = act.dataset.ievId;
      if (k === 'view-cards' || k === 'view-table') {
        iltView = k === 'view-table' ? 'table' : 'cards';
        try { localStorage.setItem(ILT_VIEW_KEY, iltView); } catch (err) { /* per viewer */ }
        renderBody(); return;
      }
      /* The table toolbar (2026-11-27) — scoped to the event it sits in. */
      const evSec = act.closest('[data-crm-ilt-sec]');
      const evId = evSec && evSec.getAttribute('data-crm-ilt-sec');
      if (k === 'filter-open' && evId) { iltFltPanel(evId).open(); return; }
      if (k === 'filters-clear' && evId) {
        delete iltFilters[evId]; delete iltQuery[evId]; renderBody(); return;
      }
      if (k === 'find-clear' && evId) {
        delete iltQuery[evId]; renderBody();
        const box = document.getElementById(`crmIltFind-${evId}`);
        if (box) { box.focus({ preventScroll: true }); }
        return;
      }
      if (k === 'row-expand') {
        if (iltTableClosed[id]) { delete iltTableClosed[id]; } else { iltTableClosed[id] = true; }
        renderBody(); return;
      }
      if (k === 'rows-expand-all') {
        const sec = act.closest('[data-crm-ilt-sec]');
        const g = courseIlts().find(x => sec && x.record.id === sec.getAttribute('data-crm-ilt-sec'));
        const exp = ((g && g.record.sessions) || []).filter(x => (x.slots || []).length);
        const allOpen = exp.every(x => !iltTableClosed[x.id]);
        exp.forEach(x => { if (allOpen) { iltTableClosed[x.id] = true; } else { delete iltTableClosed[x.id]; } });
        renderBody(); return;
      }
    }
  });

  /* The session search, per event (both views): repaint, then put the caret back in
     the field the repaint replaced. */
  $('crmBody').addEventListener('input', e => {
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-iev-find')) { return; }
    const sec = e.target.closest('[data-crm-ilt-sec]');
    if (!sec) { return; }
    const id = sec.getAttribute('data-crm-ilt-sec');
    iltQuery[id] = e.target.value;
    const pos = e.target.selectionStart;
    renderBody();
    const box = document.getElementById(`crmIltFind-${id}`);
    if (box) {
      box.focus({ preventScroll: true });
      try { box.setSelectionRange(pos, pos); } catch (err) { /* type=search */ }
    }
  });

  /* `DOM-159` and `DOM-160`'s own handlers went with them into
     `lms-ilt-roster.js` on 2026-11-11 — see the file's header. The module binds
     its own panels; this page binds only the two hooks on its CARDS, above. */
  /* `DOM-152`'s wiring. No footer button — see the markup's note: every settle is
     applied on the press, so the panel has nothing left to commit and the X is
     the only way out it needs. */
  $('crmActClose').addEventListener('click', () => setActOpen(false));
  $('crmActBack').addEventListener('click', () => { actView = null; renderActPanel(); });

  $('crmReqClose').addEventListener('click', () => setReqOpen(false));
  $('crmReqApprove').addEventListener('click', approveRequest);
  $('crmReqReject').addEventListener('click', rejectRequest);
  $('crmActBody').addEventListener('click', e => {
    /* 🚩 NUDGE FIRST, because the button sits INSIDE the card and the card is
       also a target — without this the click would open the detail on its way
       past, which is the one screen a nudge is saying the admin cannot act on. */
    const nudge = e.target.closest('[data-crm-nudge]');
    if (nudge) {
      e.stopPropagation();
      const c = outstanding(actRow).find(x => x.id === nudge.dataset.crmNudge);
      if (!c) { return; }
      const who = approverOf(c);
      /* `DOM-156`, NOT A TOAST (2026-10-05). It used to say *Nudged H. Portman
         to take the register* and nothing had been composed, let alone sent —
         a confirmation for something that did not happen. The panel opens on
         *Approval requested*, the one trigger in the guide's table addressed to
         an approver, and `why` tells it what to print under the name: this
         person is not on the roster, so their employee code would mean nothing
         and what identifies them is the job they are holding up. */
      /* 🚩 `onBack`, BECAUSE THIS PANEL STAYS OPEN UNDERNEATH (owner call
         2026-10-05: *"when going from here, the nudge panel should have back
         button in header"*). The admin came from a LIST of outstanding checks
         and may have another to chase, so the way back is the list — not the
         roster, which is what Close would leave them on. Nothing has to be
         restored: `actRow` and `actView` are untouched while the nudge is up,
         so the callback only has to make sure the panel is showing, which also
         makes it correct if anything ever closes it. */
      LMSNudge.open({
        to: { name: who.name },
        role: 'approver',
        why: c.kind === 'assessment' ? 'Owns this assessment' : 'Runs this session',
        learner: actRow ? actRow.name : '',
        course: c.name,
        due: dueText(actRow && actRow.dueAt),
        backTip: 'Back to outstanding actions',
        onBack: () => setActOpen(true),
      });
      return;
    }
    const open = e.target.closest('[data-crm-act-open]');
    if (open) { actView = open.dataset.crmActOpen; renderActPanel(); }
  });
  /* 🚩 NO KEYDOWN HANDLER ANY MORE. It existed to give the `div role="button"`
     card the Enter and Space a real button has for free — and the card is not a
     button now, so the keyboard reaches the one thing that IS one: the CTA. */

  /* The marking actions are pinned to the panel foot, so they are bound there. */
  $('crmActDo').addEventListener('click', e => {
    const absent = e.target.closest('[data-crm-absent]');
    /* 🚩 ABSENT CLEARS THE CHECK TOO. The register has been answered either way,
       so the enrolment is no longer waiting on this surface — what an absence
       costs the learner is a `completion rule` question (does the course require
       attendance?) and that belongs to `CRS-03`, not to a button here. Marked
       `absent` rather than `completed` so the distinction survives for whoever
       wires that rule. */
    if (absent) { settle(absent.dataset.crmAbsent, 'absent'); return; }
    const b = e.target.closest('[data-crm-settle]');
    if (b) { settle(b.dataset.crmSettle); }
  });
  $('crmFilterPanel').addEventListener('click', e => {
    const acc = e.target.closest('[data-crm-acc]');
    if (!acc) { return; }
    const collapsed = acc.classList.toggle('is-collapsed');
    acc.setAttribute('aria-expanded', String(!collapsed));
    const body = acc.nextElementSibling;
    if (body) { body.classList.toggle('is-hidden', collapsed); }
  });
  $('crmFilterBody').addEventListener('change', e => {
    const { facet, value } = e.target.dataset;
    if (!facet) { return; }
    const list = draftFilters[facet];
    if (e.target.checked) { list.push(value); } else { draftFilters[facet] = list.filter(v => v !== value); }
    renderFilterPanel();
  });
  $('crmFilterClear').addEventListener('click', () => { draftFilters = emptyFilters(); renderFilterPanel(); });
  $('crmFilterApply').addEventListener('click', () => {
    activeFilters = JSON.parse(JSON.stringify(draftFilters));
    page = 1;
    setFilterOpen(false); syncFilterBadge(); renderTable();
  });

  $('crmCspClose').addEventListener('click', () => setSettingsOpen(false));
  $('crmCspDone').addEventListener('click', () => setSettingsOpen(false));
  $('crmCspPanel').addEventListener('click', e => {
    const acc = e.target.closest('[data-crm-acc]');
    if (acc) {
      acc.classList.toggle('is-collapsed');
      if (acc.nextElementSibling) { acc.nextElementSibling.classList.toggle('is-hidden'); }
      return;
    }
    const row = e.target.closest('[data-density]');
    if (row) { density = row.dataset.density; renderSettings(); renderTable(); }
  });
  $('crmCspCols').addEventListener('change', e => {
    const key = e.target.dataset.col;
    if (!key) { return; }
    if (e.target.checked) { hiddenCols.delete(key); } else { hiddenCols.add(key); }
    renderTable();
  });
  $('crmCspResetCols').addEventListener('click', () => { hiddenCols = new Set(); renderSettings(); renderTable(); });
  $('crmCspReset').addEventListener('click', () => {
    density = 'comfort'; hiddenCols = new Set(); renderSettings(); renderTable();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') { return; }
    setFilterOpen(false); setSettingsOpen(false);
  });

  document.addEventListener('click', e => {
    const t = e.target.closest ? e.target : null;
    if (!t) { return; }

    const tabBtn = t.closest('[data-crm-tab]');
    if (tabBtn) {
      tab = tabBtn.dataset.crmTab;
      /* 🚩 THE TAB GOES INTO THE ADDRESS (fixed 2026-12-01, owner-reported:
         *"when i refresh these pages, why does it always land on the course
         preview page"*). `?tab=` has been READ at boot since 2026-09-30 —
         every link into the roster uses it — but a click never WROTE it, so
         the address still said whatever it was opened with (usually nothing)
         and a refresh resolved that to the first tab. `replaceState`, not
         `pushState`: switching tabs is not a navigation, and Back should leave
         the page rather than step through the tabs. */
      try {
        const u = new URL(location.href);
        u.searchParams.set('tab', tab);
        history.replaceState(history.state, '', u);
      } catch (err) { /* file:// in some browsers refuses history writes */ }
      renderTabs(); renderBody(); return;
    }

    if (t.closest('[data-crm-act="select-all"]')) {
      /* …of the selection's status only (2026-12-08). */
      pickableOf(visibleRows()).forEach(r => selected.add(r.employeeId)); renderTable(); return;
    }
    if (t.closest('[data-crm-act="select-none"]')) { selected.clear(); renderTable(); return; }
    const bulkBtn = t.closest('[data-crm-bulk]');
    if (bulkBtn) { runBulk(bulkBtn.getAttribute('data-crm-bulk'), pickedRows()); return; }
    const bulkMore = t.closest('[data-crm-act="bulk-more"]');
    if (bulkMore) {
      e.stopPropagation();
      /* `DOM-99`, as the row kebab — everything the strip has no button for. */
      const keys = bulkActions(pickedRows()).filter(k => !bulkShown(pickedRows()).includes(k));
      LMSMenu.open(bulkMore, keys.map(k => ({ value: k, label: BULK_MENU[k] })),
        v => runBulk(v, pickedRows()));
      return;
    }

    const assignBtn = t.closest('[data-crm-act="assign"]');
    if (assignBtn) {
      /* `CRS-11`, built 2026-10-01. A COMPONENT, opened with this one course in a
         list of one — `CRS-01`'s bulk strip will open the same panel with many.
         `existing` is passed so the panel can see who is already here. */
      const c2 = course();
      LMSAssignUsers.menu(assignBtn, {
        courses: [{ id: courseId, title: (c2 && c2.title) || '' }],
        existing: roster().map(r => r.employeeId),
        onAssign: (rows, ids) => {
          ids.forEach(id => addToRoster(id, rows));
          /* The FILTERS stay as they were — an admin who was looking at *not
             started* and assigns five more should still be looking at not
             started, with the five in it. Only the table repaints. */
          renderTable();
          syncFilterBadge();
        },
        /* *Assign via rule* (owner call 2026-12-07) — `ASG-02` with this
           course fixed. 🚩 A rule only assigns a PUBLISHED course (`ASG-02`'s
           picker lists published courses only, owner call 2026-12-07), so on
           any other course the entry is shown off with the reason. */
        rule: {
          courseIds: [courseId],
          disabledReason: (c2 && c2.status && c2.status !== 'published')
            ? 'Publish the course to assign it by rule' : '',
        },
      });
      return;
    }

    const segBtn = t.closest('[data-crm-seg]');
    if (segBtn) { enrSeg = segBtn.dataset.crmSeg; page = 1; renderTable(); return; }

    /* `DOM-71`'s arrows and numbers. */
    if (window.LMSPager) {
      const next = LMSPager.pageFrom(t, 'crmpg', page, visibleRows().length, pageSize);
      if (next != null) { if (next !== page) { page = next; renderTable(); } return; }
    }

    /* The header's info icon explains; it does not sort. */
    if (t.closest && t.closest('.crm-th-info--own')) { return; }
    const sortTh = t.closest('[data-crm-sort]');
    if (sortTh) { sortBy(sortTh.dataset.crmSort); return; }

    const kebab = t.closest('[data-crm-kebab]');
    if (kebab) {
      e.stopPropagation();
      /* 🚩 THE KEBAB OPENED A MENU NOBODY COULD SEE (fixed 2026-11-12, owner:
           *"more actions does not show anything"*).
         ---------------------------------------------------------------------
         It hand-built a `.row-actions__menu` and appended it to the cell —
         and that class is `position: fixed`, whose own comment says *coordinates
         come from `placeOverlay()`*. This page has no `placeOverlay`: the three
         listings that do each carry a private copy, so the function the CSS
         depends on simply was not here. With no `top`/`left` a fixed box lands
         at its STATIC position, which for a cell inside a horizontally
         scrolling table is measured off the table's full width — the menu was
         opening at x≈1875 on a 1280 viewport, every time, perfectly intact and
         entirely off screen.
         🚩 FIXED BY DELETING THE MENU, NOT BY ADDING A FOURTH COPY of
         `placeOverlay`. `DOM-99` (`lms-menu.js`) is the registered contextual
         menu, this page ALREADY loads it and already opens it for the Nudge
         split — it portals to `<body>`, flips when there is no room, closes
         whatever else is open, and has its own `danger` item. A kebab hanging a
         right-aligned menu off an icon is exactly its default. */
      const r = roster().find(x => x.employeeId === kebab.dataset.crmKebab);
      LMSMenu.open(kebab, withSeparators(kebabItems(r)),
        v => runRowAction(v, r));
      return;
    }

    const asgs = t.closest('[data-crm-asgs]');
    if (asgs) {
      e.stopPropagation();
      const r = roster().find(x => x.employeeId === asgs.dataset.crmAsgs);
      if (r && r.assignments) { openAssignments(r); }
      return;
    }
    const act = t.closest('[data-crm-rowact]');
    if (act) {
      e.stopPropagation();
      runRowAction(act.dataset.crmRowact, roster().find(x => x.employeeId === act.dataset.id), act);
      return;
    }
  });

  /* EVERY ROW VERB, ONE FUNCTION — the rail's buttons and the kebab's menu run
     the same list, so *Unenroll* cannot mean one thing in the menu and another
     on the row. `anchor` is only needed by the one verb that opens a menu of
     its own; the kebab's own items never do. */
  function runRowAction(k, r, anchor) {
    const who = r ? r.name : 'learner';
    /* NUDGE OPENS `DOM-156` (2026-10-05). It used to complete here with
       *Reminder sent to Priya* — a confirmation for a message nobody wrote,
       which is the gap the Nudge panel was built to close. */
    if (k === 'nudge')          { nudgeLearner(r); return; }
    if (k === 'nudge-approver') { nudgeApprover(r); return; }
    /* TWO PEOPLE, SO THE BUTTON ASKS WHICH. `DOM-99` with the name on the hint
       line rather than in the label: the label is the ROLE, which is what the
       admin is choosing between, and the name is how they check they are about
       to chase the right person. */
    if (k === 'nudge-menu') {
      const plan = rowPlan(r);
      LMSMenu.open(anchor, [
        { value: 'learner',  label: 'Learner',  hint: plan.learner.name },
        { value: 'approver', label: 'Approver', hint: plan.approver.name },
      ], v => { if (v === 'learner') { nudgeLearner(r); } else { nudgeApprover(r); } });
      return;
    }
    if (k === 'assign-session') { openAssignSession([r], false, anchor && anchor.dataset.target); return; }
    if (k === 'nudge-evaluator') { nudgeEvaluator(r, anchor); return; }
    if (k === 'remind') { sendReminder(r); return; }
    if (k === 'act')     { openActPanel(r); return; }
    if (k === 'request') { openReqPanel(r); return; }
    /* The enrolment model's transitions — see `kebabItems`. */
    if (k === 'approve')    { reqRow = r; approveRequest(); return; }
    if (k === 'decline')    { reqRow = r; rejectRequest(); return; }
    if (k === 'waive')      { waive(r); return; }
    if (k === 'unwaive')    { reverseWaiver(r); return; }
    if (k === 'archive')    { archive(r); return; }
    if (k === 'unarchive')  { unarchive(r); return; }
    if (k === 'unenroll')   { unenrollOne(r); return; }
    if (k === 'edit-enrolment') { editEnrolment(r); return; }
    if (k === 'force-complete') { forceComplete(r); return; }
    if (k === 'move-version') { moveToLatest(r); return; }
    LMSToast.show(`${who} — not wired yet.`);
  }

  /* ===========================================================================
     THE TRANSITIONS (owner call 2026-12-01, the *4.4 Permitted status
     transitions* table)
     ---------------------------------------------------------------------------
     Each writes the ROW, in this session — the same as Approve and Decline
     have since 2026-10-02 — and repaints. 🚩 Not persisted: the roster delta
     stores ADDED rows and REMOVED ids, and a third shape (a per-row patch) is
     the store work §12.283 asks for, not something to grow in passing.
     Every reason the model calls mandatory is a `GLB-19` prompt whose
     validation refuses a blank — the button stays live and says why.
     =========================================================================== */
  const reasonPrompt = placeholder => ({
    label: 'Reason', multiline: true, placeholder, required: true,
    validate: v => (v.trim() ? '' : 'Enter a reason.'),
  });
  const me = () => (window.LMS_ME || {}).name || 'Admin';

  function waive(r) {
    LMSConfirm.open({
      title: `Waive ${r.name}'s Enrolment?`,
      body: 'They are excused from this course for this cycle. It no longer counts against their due date, and their progress is kept.',
      prompt: reasonPrompt('e.g. Covered by the regional certification they hold.'),
      confirmLabel: 'Waive enrolment',
      onConfirm: reason => {
        r.waivePrev = enrolmentOf(r);
        r.enrolment = 'waived';
        r.waiveReason = reason;
        r.waive = { by: me(), at: new Date().toISOString() };
        renderTable();
        LMSToast.success(`${r.name}'s enrolment waived.`);
      },
    });
  }

  /* REVERSE WAIVER — back to Enrolled with an optional new due date. A date
     field, so not a `prompt`: `beforeConfirm` checks it, and an empty one keeps
     the due date the record already has. */
  function reverseWaiver(r) {
    let due = '';
    LMSConfirm.open({
      title: `Reverse ${r.name}'s Waiver?`,
      bodyHtml: `
        <p>They return to Enrolled, and the course counts against their due date again.</p>
        <div class="cf-field">
          <label class="cf-field__label" for="crmUnwaiveDue">New due date (optional)</label>
          <input class="sds-input cf-field__input" id="crmUnwaiveDue" type="date">
          <p class="cf-field__hint" id="crmUnwaiveHint">Leave empty to keep ${esc(r.dueAt ? dueText(r.dueAt) : 'no due date')}.</p>
        </div>`,
      confirmLabel: 'Reverse waiver',
      beforeConfirm: () => {
        if (due && new Date(`${due}T23:59:59`) <= new Date()) {
          const h = document.getElementById('crmUnwaiveHint');
          if (h) { h.textContent = 'Select a date after today.'; h.classList.add('cf-field__hint--error'); }
          return false;
        }
        return true;
      },
      onConfirm: () => {
        /* Back to what it was waived FROM (2026-12-01): now that Expired,
           Declined and Archived can be waived, reversing one must not land it
           on Enrolled. A seeded waiver has no record of that, so Enrolled. */
        r.enrolment = r.waivePrev || 'enrolled';
        delete r.waivePrev;
        if (r.status === 'waived') { r.status = r.startedAt ? 'in_progress' : 'not_started'; }
        if (due) { r.dueAt = `${due}T23:59:59Z`; }
        delete r.waiveReason;
        renderTable();
        LMSToast.success(`${r.name}'s waiver reversed.`);
      },
    });
    const box = document.getElementById('crmUnwaiveDue');
    if (box) { box.addEventListener('input', e => { due = e.target.value; }); }
  }

  /* ARCHIVE — reason mandatory, and *Retake all course content in the next
     enrolment* ticked by default, as the model has it. */
  function archive(r) {
    let redo = true;
    LMSConfirm.open({
      title: `Archive ${r.name}'s Enrolment?`,
      bodyHtml: `
        <p>The enrolment closes and moves to Archived enrolments. Their progress stays on the record.</p>
        <label class="crm-arc__redo">
          <input type="checkbox" class="course-table__checkbox" id="crmArcRedo" checked>
          <span>Retake all course content in the next enrolment</span>
        </label>`,
      prompt: reasonPrompt('e.g. Moved to a role this course does not cover.'),
      confirmLabel: 'Archive',
      onConfirm: reason => {
        r.archive = { by: me(), at: new Date().toISOString(), reason, redo, prev: enrolmentOf(r) };
        r.enrolment = 'archived';
        renderTable();
        /* Onward, not back: the row has left this grid for `CRS-12`. */
        LMSToast.success(`${r.name}'s enrolment archived.`,
          { actionLabel: 'View', onAction: () => { location.href = archiveUrl(); } });
      },
    });
    const box = document.getElementById('crmArcRedo');
    if (box) { box.addEventListener('change', e => { redo = e.target.checked; }); }
  }

  /* MARK AS COMPLETE (owner call 2026-12-01: *"with the admin to show a
     confirmation popup to write the reason and mention the completion date"*).
     Writes `forced` — the record both info icons read — so the roster then
     says *Completed* with the who, the when, the learner's real % and the
     reason one hover away. 🚩 THE DATE IS TODAY AND READ-ONLY (owner call
     2026-12-08: *"fix these as per PRD"* — PRD v1.3: *"Completion date will be
     [date]."*). The 2026-12-01 date picker (start … today) is gone: a
     completion an admin records is recorded on the day they record it. The
     reason is required, through the same
     prompt validation every other reason on this page uses. The checks are
     left as they are: *Assessments 0/2 passed* on a forced completion is the
     truth, and the info icon is what explains it. */
  function forceComplete(r) {
    const when = new Date().toISOString().slice(0, 10);
    LMSConfirm.open({
      title: `Mark ${r.name}'s Course as Complete?`,
      bodyHtml: `
        ${/* CURRENT STATUS FIRST (owner call 2026-12-01: *"in first section show
             current status — not started or in progress progress bar. keep 16px
             space between each row"*) — the table's own Progress cell, so the
             dialog shows the bar the admin just looked at rather than a
             sentence restating it. */''}
        <div class="cf-field crm-fc">
          <span class="cf-field__label">Current status</span>
          ${cellHtml(r, 'status')}
        </div>
        <p>Completion date will be ${esc(dueText(`${when}T12:00:00Z`))}.</p>`,
      prompt: reasonPrompt('e.g. Completed the equivalent classroom programme; certificate on file.'),
      confirmLabel: 'Mark as complete',
      onConfirm: reason => {
        r.status = 'completed';
        r.completedAt = `${when}T12:00:00Z`;
        r.forced = { by: me(), at: new Date().toISOString(), reason };
        renderTable();
        LMSToast.success(`${r.name}'s course marked complete.`);
      },
    });
  }

  /* ===========================================================================
     `DOM-165` · MOVE TO LATEST VERSION (owner call 2026-12-01: *"for folks on
     older version there will be a move to latest version as option which opens
     this modal for confirmation, design the popup better"*)
     ---------------------------------------------------------------------------
     The reference was one paragraph — archived, new enrolment, same type and
     due date, registrations move — which made the admin assemble the change
     from prose. The body now SHOWS it, inside `GLB-19`'s 400px:
       · FROM → TO, two stacked version blocks with an arrow between: the
         current one with its real progress (the table's own Progress cell) and
         what happens to it, the new one marked *Latest* with who published it
         and when, and that it starts today at Not started.
       · A `GLB-18` INFO NOTE on what happens to progress (owner call
         2026-12-01: *"remove this details and write a note saying, the
         progress of the user will be retained based on the changes in the
         course content, user will have to retake all the course content that
         was changed from current version"*). It replaced the ticked *Carried
         over* list (type, due date, ILT registrations), and the new block
         loses its *Not started* tag, which the note contradicts.
     🚩 WHICH CONTENT CHANGED IS NOT KNOWN. A course version snapshots its
     details, not its learning objects, so the preview cannot tell which
     items a learner keeps credit for. It leaves progress as it is on Move —
     §12.294.
     🚩 The OLD ENROLMENT IS NO LONGER ARCHIVED on Move (owner call 2026-12-08:
     *"based on new update, the older enrollement will not get archived
     anymore"*). The row is moved in place (version bumped, progress kept) and
     the earlier version survives only as `movedFrom` on it.
     =========================================================================== */
  function moveToLatest(r) {
    const cur = currentVersion();
    const from = r.version || 1;
    const latest = ((window.LMS_COURSE_VERSIONS || {})[courseId] || []).find(v => v.no === cur) || {};
    const published = latest.at
      ? `Published ${dueText(latest.at)}${latest.by && latest.by.name ? ` by ${latest.by.name}` : ''}`
      : 'Latest version';
    const INFO_FILL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="10" fill="currentColor"/>'
      + '<path d="M12 11v6M12 7.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>';
    const ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
    LMSConfirm.open({
      title: `Move ${r.name} to v${cur}?`,
      bodyHtml: `
        <div class="crm-mv">
          <div class="crm-mv__ver">
            ${/* SINGLE COLUMN, VERSION IN THE TITLE (owner call 2026-12-01:
                 *"use single column layout. keep current enrollement - v1 as
                 title - dont use tag for version"*): title, then the status
                 at full width, then the note. The `.crm-ver` tags went. */''}
            <p class="crm-mv__name">Current enrolment - v${from}</p>
            <div class="crm-mv__state">${cellHtml(r, 'status')}</div>
            ${/* No *Archived* line (owner call 2026-12-08: *"based on new
                 update, the older enrollement will not get archived anymore.
                 so remove this line"*). */''}
          </div>
          <span class="crm-mv__arrow">${ARROW}</span>
          <div class="crm-mv__ver crm-mv__ver--new">
            <p class="crm-mv__name">New enrolment - v${cur}</p>
            <p class="crm-mv__note">Starts today · ${esc(published)}</p>
          </div>
          ${/* Divider above the note (owner call 2026-12-01: *"add a divider
               above this banner"*) — SDS Divider, Thin · Light · Solid. */''}
          <hr class="crm-mv__rule">
          <div class="sds-alert sds-alert--info crm-mv__note-box" role="note">
            <span class="sds-alert__icon">${INFO_FILL}</span>
            <div class="sds-alert__body">
              <p class="sds-alert__title">Progress carries over</p>
              <p class="sds-alert__text">${esc(r.name)} keeps progress on content that is unchanged in v${cur}. They retake anything that changed since v${from}.</p>
            </div>
          </div>
        </div>`,
      confirmLabel: `Move to v${cur}`,
      onConfirm: () => {
        r.movedFrom = { version: from, at: new Date().toISOString(), by: me(),
                        status: r.status, done: r.done, completedAt: r.completedAt || null };
        r.version = cur;
        /* Progress is KEPT (owner call 2026-12-01). 🚩 The preview cannot
           tell which content changed, so it resets nothing — §12.294. */
        if (enrolmentOf(r) === 'enrolled') { r.enrolledAt = new Date().toISOString(); }
        renderTable();
        LMSToast.success(`${r.name} moved to v${cur}.`);
      },
    });
  }

  /** Back to the status it was archived from. */
  function unarchive(r) {
    const prev = (r.archive && r.archive.prev) || 'enrolled';
    r.enrolment = prev;
    delete r.archive;
    renderTable();
    LMSToast.success(`${r.name}'s enrolment unarchived.`);
  }

  /* UNENROLL ONE — reason mandatory and audit-logged in the model. It deletes
     the record, so `GLB-19`'s destructive primary. */
  function unenrollOne(r) {
    /* Not started or Upcoming only (2026-12-08), so there is no progress to
       warn about — the *deleted with it* lines went with the wider gate. */
    LMSConfirm.open({
      title: `Unenroll ${r.name}?`,
      body: 'They are removed from this course and can no longer see it. The enrolment is deleted, not archived.',
      prompt: reasonPrompt('e.g. Assigned to the wrong course.'),
      confirmLabel: 'Unenroll',
      danger: true,
      onConfirm: () => { unenroll([r.employeeId]); },
    });
  }

  /* EDIT ENROLMENT — `DOM-151`'s edit mode (`LMSAssignUsers.edit`): Priority
     and the Enrolment period, prefilled from the row. Upcoming only, so the
     start must stay AFTER today — a start of today is the daily job's move to
     Enrolled, not this panel's (the model: *becomes Enrolled on the start date
     (daily job)*). Priority writes `priority` and keeps `mandatory` in step,
     since `% past due` and the Waive gate still read the flag. */
  function editEnrolment(r) {
    if (!window.LMSAssignUsers || !LMSAssignUsers.edit) { return; }
    const day = iso => (iso ? String(iso).slice(0, 10) : '');
    const tomorrow = new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);
    LMSAssignUsers.edit({
      course: { id: courseId, title: (course() || {}).title || '' },
      employee: r.employeeId,
      priority: priorityOf(r),
      from: day(r.startAt),
      to: day(r.dueAt),
      minFrom: tomorrow,
      minFromError: 'An Upcoming enrolment has to start after today.',
      onSave: cfg => {
        r.priority = cfg.priority;
        r.mandatory = cfg.priority === 'mandatory' ? 1 : 0;
        r.startAt = `${cfg.from}T00:00:00Z`;
        r.dueAt = cfg.to ? `${cfg.to}T23:59:59Z` : null;
        /* The optional *Reason for change*, kept with who and when — the
           audit trail the model asks for on every other transition. */
        r.lastEdit = { by: me(), at: new Date().toISOString(), reason: cfg.reason || '' };
        renderTable();
        LMSToast.success(`${r.name}'s enrolment updated.`);
      },
    });
  }

  /* SEND REMINDER — a `GLB-19` confirmation with a SEND TO field (owner call
     2026-12-08: *"add a dropdown to select who to send reminder, it will be
     people selector with multi select with learner or evaluator. if the
     assessment is already submitted, then it will only show evaluators by
     default"*). It had been a bare confirmation naming the learner (owner call
     2026-12-01), with evaluators reminded from a separate path on the
     Assessments card; both doors now open this one dialog.

     THE FIELD IS `GLB-23`'s MULTI VARIANT — the product's one multiselect
     pattern (component architecture, *THE MULTISELECT PATTERN*): chips in the
     trigger, the list ticks and stays open. The options are the learner and
     every evaluator who owes this learner a grade (an assessment in *Pending
     evaluation*, i.e. submitted), each with its role as the row's `meta`.

     DEFAULT: evaluators only when an assessment is submitted — the learner has
     done their part on it — otherwise the learner. `preselect` (an evaluator
     name) is the Assessments card's per-assessment link, which opens with that
     one evaluator picked.

     ONE GENERIC LINE ABOVE THE FIELD (owner call 2026-12-08: *"this is
     becoming too much, keep it generic without names and short and simple"*)
     — it replaced a line per picked person naming them and their course or
     assessment. 🚩 Which template and which channels go out is still not
     chosen here — §12.293. */
  function sendReminder(r, preselect) {
    /* One option per EVALUATOR, not per assessment: one person owing two
       grades gets one reminder. */
    const owed = {};
    assessmentSummary(r).lines.filter(l => l.evaluator).forEach(l => {
      (owed[l.evaluator] = owed[l.evaluator] || []).push(l.name);
    });
    const evaluators = Object.keys(owed);
    const people = [{ value: 'learner', label: r.name, meta: 'Learner' }]
      .concat(evaluators.map(n => ({ value: `ev:${n}`, label: n, meta: 'Evaluator' })));
    let picked = preselect && owed[preselect] ? [`ev:${preselect}`]
      : evaluators.length ? evaluators.map(n => `ev:${n}`) : ['learner'];
    const nameOf = v => (people.find(p => p.value === v) || {}).label || '';

    LMSConfirm.open({
      title: 'Send Reminder',
      bodyHtml: `
        <p>Learners are reminded to finish the course. Evaluators are reminded to grade submitted assessments.</p>
        <div class="cf-field">
          <label class="cf-field__label">Send to<span class="cf-field__required" aria-hidden="true">*</span></label>
          ${LMSDropdown.html({
            multi: true, values: picked, options: people, placeholder: 'Select',
            attrs: 'data-crm-remind', ariaLabel: 'Send to',
          })}
          <p class="cf-field__hint" id="crmRemindHint" hidden></p>
        </div>`,
      confirmLabel: 'Send',
      beforeConfirm: () => {
        if (picked.length) { return true; }
        const h = document.getElementById('crmRemindHint');
        if (h) { h.textContent = 'Select at least one person'; h.classList.add('cf-field__hint--error'); h.hidden = false; }
        return false;
      },
      onConfirm: () => {
        LMSToast.success(picked.length === 1
          ? `Reminder sent to ${nameOf(picked[0])}`
          : `Reminders sent to ${picked.length} people`);
      },
    });
    const box = document.querySelector('.cf-modal [data-crm-remind]');
    if (box) {
      box.addEventListener('change', () => {
        picked = box.value ? box.value.split(',') : [];
        const h = document.getElementById('crmRemindHint');
        if (h && picked.length) { h.hidden = true; h.classList.remove('cf-field__hint--error'); }
      });
    }
  }

  /* SEND REMINDER FROM THE ASSESSMENTS CARD — the same dialog, opened with that
     assessment's evaluator picked (2026-12-08; it had its own confirmation and
     a menu of names when two were owed). */
  function nudgeEvaluator(r, anchor) {
    const pick = anchor && anchor.dataset && anchor.dataset.target;
    const line = assessmentSummary(r).lines.find(l => l.evaluator && (!pick || l.check.id === pick));
    sendReminder(r, line ? line.evaluator : null);
  }

  /* ---- `DOM-162` · Assign session -----------------------------------------
     Owner call 2026-11-25. The people are the row or the selection; the
     events are this course's ILTs; the sessions are the ones that can still
     take people — `ILT-03`'s rule word for word (published, not cancelled, not
     completed, not draft), because a batch that cannot be registered for on
     the event's own page must not be registrable from here. The write is
     `LMSIltRoster.register`, the same one `ILT-03` uses, so the seat lands in
     the register `DOM-159` reads and the session card's count moves with it.
     Admin assignment seats over capacity once the panel's checkbox says so. */
  /* One event in the panel's shape. `open` limits the batches to the ones
     that can take people; people mode passes every live batch so *registered
     on a different session* can name one that is full or under way. */
  function panelEvent(g, openOnly) {
    const state = sx => (LMSIltBuilder.sessionState ? LMSIltBuilder.sessionState(sx) : 'scheduled');
    const day = iso => {
      const d = iso ? new Date(iso) : null;
      return d && !isNaN(d) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    };
    return {
      id: g.record.id,
      name: g.record.name || g.lesson.title,
      sessions: (g.record.sessions || [])
        .filter(sx => !sx.cancelled && (!openOnly
          || (sx.published && state(sx) !== 'completed' && state(sx) !== 'draft')))
        .slice()
        .sort((a, b) => String(firstStart(a) || '9999').localeCompare(String(firstStart(b) || '9999')))
        .map(sx => ({
          id: sx.id,
          name: sx.name || sx.no,
          label: `${sx.name || sx.no}${firstStart(sx) ? ` · ${day(firstStart(sx))}` : ''}`,
          capacity: sx.capacity,
          registered: registeredOn(sx).map(p => p.employeeId),
          /* The other two `DOM-159` lists (2026-12-10), for `DOM-162`'s people
             table — its *Registration status* column and filter show the
             waitlisted and the removed too, read the way `ILT-03`'s session
             import reads them: released and rejected are *Removed*. */
          waitlisted: (window.LMSIltRoster && LMSIltRoster.people ? LMSIltRoster.people(sx) : [])
            .filter(p => p.regState === 'waitlisted').map(p => p.employeeId),
          closed: (window.LMSIltRoster && LMSIltRoster.people ? LMSIltRoster.people(sx) : [])
            .filter(p => p.regState === 'released' || p.regState === 'rejected').map(p => p.employeeId),
        })),
    };
  }

  function assignToast(ctx, res) {
    const sess = batchById(ctx.sessionId);
    const n = res.added.length;
    const parts = [`${n} employee${n === 1 ? '' : 's'} registered for “${(sess && sess.name) || 'the session'}”`];
    if (res.skipped.length) { parts.push(`${res.skipped.length} already held a seat`); }
    if (ctx.overCapacity) { parts.push('seated over capacity'); }
    return `${parts.join(' · ')}.`;
  }

  /* `DOM-162` PEOPLE MODE — the session card's user-plus button (owner call
     2026-11-25). The pool is the Learner Management roster, the same rows the
     other tab lists; the panel disables anyone already on THIS session and
     lets one on another batch be picked and moved (2026-11-27). */
  function openAssignLearners(sessionId) {
    if (!window.LMSAssignSession) { return; }
    const g = courseIlts().find(x => (x.record.sessions || []).some(sx => sx.id === sessionId));
    if (!g) { return; }
    LMSAssignSession.openForSession({
      event: panelEvent(g, false),
      sessionId,
      people: roster().map(r => ({ employeeId: r.employeeId, name: r.name, title: r.department })),
      /* People on another batch can now be picked and MOVED (2026-11-27, the
         panel asks first) — released there, then registered here, the same
         write `openAssignSession` makes. */
      onAssign: ctx => {
        const to = batchById(ctx.sessionId);
        const bySess = {};
        Object.entries(ctx.elsewhere || {}).forEach(([id, sid]) => { (bySess[sid] = bySess[sid] || []).push(id); });
        Object.entries(bySess).forEach(([sid, ids]) => LMSIltRoster.release(sid, ids, (to && to.name) || 'another session'));
        const moved = Object.keys(ctx.elsewhere || {}).length;
        return assignToast(ctx, LMSIltRoster.register(ctx.sessionId, ctx.employeeIds))
          + (moved ? ` ${moved} moved from another session.` : '');
      },
    });
  }

  /* `eventId` (2026-12-01) — the ILT card's per-event link opens the panel
     with that event pre-picked. The kebab and bulk bar pass none. */
  function openAssignSession(rows, bulk, eventId) {
    const people = (rows || []).filter(Boolean);
    if (!people.length || !window.LMSAssignSession) { return; }
    const seen = new Set();
    const events = courseIlts()
      .filter(g => !seen.has(g.record.id) && seen.add(g.record.id))
      .map(g => panelEvent(g, true))
      .filter(e => e.sessions.length);
    if (!events.length) {
      LMSToast.error('No session on this course can take learners — every one is a draft, cancelled or finished.');
      return;
    }
    if (eventId && !events.some(ev => ev.id === eventId)) {
      LMSToast.error('No session of this event can take learners — every one is a draft, cancelled or finished.');
      return;
    }
    LMSAssignSession.open({
      learners: people.map(r => ({ employeeId: r.employeeId, name: r.name, title: r.department })),
      events,
      eventId: eventId || null,
      onAssign: ctx => {
        /* MOVED, NOT DOUBLE-BOOKED (2026-11-26, the panel's info banner: *"if
           not removed, these employees will be moved to the selected
           session"*) — anyone on another batch of the event leaves it first. */
        const to = batchById(ctx.sessionId);
        const bySess = {};
        Object.entries(ctx.elsewhere || {}).forEach(([id, sid]) => { (bySess[sid] = bySess[sid] || []).push(id); });
        Object.entries(bySess).forEach(([sid, ids]) => LMSIltRoster.release(sid, ids, (to && to.name) || 'another session'));
        const res = LMSIltRoster.register(ctx.sessionId, ctx.employeeIds);
        if (bulk) { selected.clear(); renderTable(); }
        const moved = Object.keys(ctx.elsewhere || {}).length;
        return assignToast(ctx, res) + (moved ? ` ${moved} moved from another session.` : '');
      },
    });
  }

  /* ---- The two people a row can nudge -------------------------------------
     Both go through `DOM-156`; what differs is who is named at the top of it and
     which of the guide's nine the panel opens on. Written once rather than at
     each of the three call sites (plain button, menu entry, and `DOM-152`'s
     card) so the three cannot drift into three different reminders. */

  function nudgeLearner(r) {
    /* *Due date approaching* is the reminder for somebody with lessons left, and
       it is the one of the nine whose merge fields this row fills completely. */
    LMSNudge.open({
      to: { name: r.name, id: r.employeeId, title: r.title },
      role: 'learner',
      course: (course() || {}).title || '',
      due: dueText(r.dueAt),
    });
  }

  function nudgeApprover(r) {
    const plan = rowPlan(r);
    if (!plan.approver) { return; }
    const c = plan.approver.check;
    /* A REQUEST ROW NAMES THE COURSE; a check row names the CHECK, because the
       check is the thing sitting in that person's queue — *mark Cash Handling
       Practical Assessment*, not *approve the course it belongs to*. */
    LMSNudge.open({
      to: { name: plan.approver.name },
      role: 'approver',
      why: c ? (c.kind === 'assessment' ? 'Owns this assessment' : 'Runs this session')
             : 'Approves this request',
      learner: r.name,
      course: c ? c.name : ((course() || {}).title || ''),
      due: dueText(r.dueAt),
    });
  }

  function boot() {
    if (!course()) {
      $('crmBody').innerHTML =
        '<div class="crm-pane"><p class="crm-placeholder">No course with that id.</p></div>';
      renderNav();
      return;
    }
    renderNav();
    if (VIEW_ARCHIVED) {
      /* No tab row on `CRS-12` — the crumb is the navigation. */
      const bar = document.querySelector('.crm__bar');
      if (bar) { bar.hidden = true; }
      renderBody();
      return;
    }
    resolveTab();
    renderTabs();
    renderBody();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
}());
