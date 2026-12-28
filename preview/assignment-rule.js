/* =============================================================================
   ASG-02 · Create assignment rule   ·   `assignment-rule.js`  →  `LMSRuleWizard`
   -----------------------------------------------------------------------------
   🚩 A FULL-WIDTH PANEL OVER `ASG-01`, NOT A PAGE (owner call 2026-12-02:
   *"build the create rule flow in a full page width panel instead of a page
   with header like this [Figma XHUrFjyLF8e2RLfFPleMon 274-135143] the kebab
   menu will have discard option and on the last step it will have prev and
   save and activate buttons"*; then *"remove the full page version code once
   it is migrated to panel"*). The head is the reference's: back chevron and
   title on the left; Previous / Next (or Save and Activate, split, with Save
   as Inactive in its caret) and a kebab holding Discard on the right. The
   stepper and the form sit under it in the middle 8 columns. There is no
   foot. `assignment-rule.html` is gone; `ASG-01` loads this file and calls
     LMSRuleWizard.open({ onSaved: rule => … })
   and `CRS-10`'s Assign learners menu opens it with its own course fixed
   (2026-12-07, *Assign via rule*):
     LMSRuleWizard.open({ courseIds: [courseId], lockCourses: true, onSaved })
   -----------------------------------------------------------------------------
   Owner call 2026-12-02: *"clicking on create rule should take user to a
   different page where there is a sds stepper with 3 steps on top and the form
   per step is attached in the images, build that page as well"*.

     1  Rule details              name · description · courses · prerequisites
     2  Requirement and schedule  requirement · assign from · due in · repeats
                                  (every N, on a date or a day · next cycle) · ends · credit window
     3  Audience                  when to add people who join later · user segments
   Since 2026-12-07 sections 1 and 2 share the wizard's first page as two cards,
   and section 3 is the second page (see `PAGES`). The overlap warning that
   ended section 3 is removed.

   🚩 THE TWO KINDS OF MARK IN THE REFERENCE ARE TREATED DIFFERENTLY.
   · *Editable later* (green) and *Locked* (grey) are DRAWN, as SDS status
     tags beside the label: on a create form they tell the admin which answers
     they are committing to, which is information the admin needs at the
     moment of answering. They are `success` and `neutral` tags.
   · *Shown when on* and *Shown when Mandatory* are the reference's
     annotations, not UI. They are IMPLEMENTED (the repeat block shows only
     while *Repeats* is ticked; the credit window only while Mandatory) and
     not drawn.

   🚩 COMPONENTS: the shell is `DOM-167` (`.overlay-panel--full`, `.fp-head`);
   `.au-stepper` is `DOM-151`'s stepper, reused rather than
   drawn a second time; fields are `GLB-26`'s markup (`field`, `radioGroup`
   inline, hints as info dots), the checkbox is `GLB-54`'s, chips are SDS
   Pills with a remove (`.sds-pill--removable`), the info and warning notes
   are `GLB-18`. Wiring is this page's: `GLB-26` draws, hosts listen.

   🚩 NO RULE MODEL BEHIND IT (§12.296): what Create writes is a row in
   `lms.asg.rules.v1` (and hands back to `onSaved`) that `ASG-01` lists beside the seed — the shape of
   `_assignment-rules.seed.js` plus the fields only this form asks for.
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const F = window.LMSSettingsFields;
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const STORE = 'lms.asg.rules.v1';

  /* ---- Dates ------------------------------------------------------------- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => iso(new Date());
  /* THE EARLIEST *ASSIGN FROM* IS TOMORROW (owner call 2026-12-02: *"this
     will be from tomorrows date and not todays"*). Default, `min`, the check
     and a clone's moved-up date all read this. */
  const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return iso(d); };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(s) {
    const [y, m, d] = String(s || '').slice(0, 10).split('-');
    return y && m && d ? `${Number(d)} ${MON[Number(m) - 1]} ${y}` : '';
  }
  function addMonths(s, n) { const d = new Date(`${s}T12:00:00`); d.setMonth(d.getMonth() + Number(n || 0)); return iso(d); }
  /* THE NEXT CALENDAR BOUNDARY for the interval — the reference's own example
     (assign from 2 Dec 2026, every 12 months → next cycle 1 Jan 2027): the
     first day of the first month after the assign-from date whose month
     number is a multiple of the interval. Yearly → 1 Jan; every 6 → 1 Jan or
     1 Jul; every 3 → the quarter; every 1 → next month. So the first cycle is
     the short one, and every later cycle starts on a date people recognise. */
  function defaultNext(from, every, unit) {
    /* DAYS ARE NOT A CALENDAR BOUNDARY (2026-12-02, owner call: *"add days
       also as a option"*): there is no *first of the month* for a 45-day
       cycle, so the next cycle is simply the interval after assign from. */
    if (unit === 'days') {
      const d = new Date(`${from}T12:00:00`);
      d.setDate(d.getDate() + Math.max(1, Math.round(Number(every) || 1)));
      return iso(d);
    }
    const step = Math.max(1, Math.round(unit === 'years' ? every * 12 : every));
    const d = new Date(`${from}T12:00:00`);
    d.setDate(1);
    do { d.setMonth(d.getMonth() + 1); } while (d.getMonth() % Math.min(step, 12) !== 0);
    return iso(d);
  }

  /* 🚩 *NEXT CYCLE STARTS ON* FOLLOWS THE OWNER'S RECURRENCE WIREFRAME (owner
     call 2026-12-11: *"for the repeats on part i have created a separate proto
     - integrate that flow into this prototype"*, `assignment_rule_recurrence_
     wireframe_v2.html`). It replaces 2026-12-08's *Repeats on* · *On day* /
     *On the* picks, and answers §12.312 (2), (3) and (5):
       days            · one date, the next cycle; later cycles every N days
       months · years  · *A date*: the next cycle as a full date; later cycles
                         land on the same day of the month every period, or
                         that month's last day when it is shorter (29–31)
                       · *A day of the week*: [week] [weekday] *of* [month] —
                         the month names where the rotation starts, for month
                         cycles too; the next cycle is the first match after
                         *Assign from*, and every later cycle keeps the weekday
                         rule P months on
     A live summary under the field says the rule, the first assignment and
     the next cycles (`summaryHtml`). */
  const WEEKS = [['1', 'First'], ['2', 'Second'], ['3', 'Third'], ['4', 'Fourth'], ['last', 'Last']];
  const DOWS = [['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['0', 'Sunday']];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    .map((m, i) => [String(i), m]);
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  function nthWeekday(y, m, week, dow) {
    if (week === 'last') {
      const d = new Date(y, m + 1, 0, 12);
      while (d.getDay() !== Number(dow)) { d.setDate(d.getDate() - 1); }
      return iso(d);
    }
    const d = new Date(y, m, 1, 12);
    while (d.getDay() !== Number(dow)) { d.setDate(d.getDate() + 1); }
    d.setDate(d.getDate() + (Number(week) - 1) * 7);
    return iso(d);
  }
  /* A month index counted from year 0, so a rotation can step across years. */
  const nthAt = (mi, week, dow) => nthWeekday(Math.floor(mi / 12), mi - 12 * Math.floor(mi / 12), week, dow);
  /* The same day of the month k months on, or that month's last day. */
  function sameDayAfter(s, k) {
    const d = new Date(`${s}T12:00:00`);
    const y = d.getFullYear(); const m = d.getMonth() + Number(k);
    const t = new Date(y, m, 1, 12);
    return iso(new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), dim(t.getFullYear(), t.getMonth())), 12));
  }
  const hasPattern = () => !!st && st.unit !== 'days';
  const dayMode = () => hasPattern() && st.onMode === 'day';
  const monthsMode = () => !!st && st.unit === 'months';
  /* The repeat period in months (month and year cycles). */
  const periodMonths = () => Math.max(1, Math.round(Number(st.every) || 1)) * (st.unit === 'years' ? 12 : 1);
  /* *A day of the week*: the rotation month whose pick is the first after
     *Assign from* — the wireframe's search, ±60 periods round the picked month. */
  function weekdayStart() {
    if (!st.startAt) { return null; }
    const P = periodMonths();
    const base = Number(st.startAt.slice(0, 4)) * 12 + Number(st.onMonth);
    let best = null;
    for (let k = -60; k <= 60; k++) {
      const mi = base + k * P; const d = nthAt(mi, st.onWeek, st.onDow);
      if (d > st.startAt && (!best || d < best.d)) { best = { mi, d }; }
    }
    return best;
  }
  /* The next cycle and the ones after it — what the summary lists. */
  function cycleDates(count) {
    if (!st.repeats) { return []; }
    if (dayMode()) {
      const b = weekdayStart();
      return b ? Array.from({ length: count }, (_, k) => nthAt(b.mi + k * periodMonths(), st.onWeek, st.onDow)) : [];
    }
    if (!st.nextAt) { return []; }
    if (!hasPattern()) {
      const n = Math.max(1, Math.round(Number(st.every) || 1));
      return Array.from({ length: count }, (_, k) => plusDays(st.nextAt, k * n));
    }
    return Array.from({ length: count }, (_, k) => sameDayAfter(st.nextAt, k * periodMonths()));
  }
  /* The picks that land on a given date — the starting point when the admin
     switches from *A date* to *A day of the week*. */
  function picksFor(s) {
    const d = new Date(`${s || today()}T12:00:00`);
    const n = Math.ceil(d.getDate() / 7);
    return { onWeek: n > 4 ? 'last' : String(n), onDow: String(d.getDay()), onMonth: String(d.getMonth()) };
  }
  const nameOf = (list, v) => (list.find(x => x[0] === String(v)) || [, ''])[1];
  const ordinal = n => { const v = n % 100; return (v >= 11 && v <= 13) ? `${n}th` : `${n}${['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`; };
  /* *every 3 months* — the wireframe's own phrase for the summary. */
  function everyText() {
    const n = Math.max(1, Math.round(Number(st.every) || 1));
    const unit = ({ days: ['day', 'days'], years: ['year', 'years'] })[st.unit] || ['month', 'months'];
    return n === 1 ? `every ${unit[0]}` : `every ${n} ${unit[1]}`;
  }
  /* The rule in words: the summary's title and edit mode's locked line. */
  function patternText() {
    if (!hasPattern()) { return ''; }
    if (dayMode()) {
      return ` on the ${nameOf(WEEKS, st.onWeek).toLowerCase()} ${nameOf(DOWS, st.onDow)}${monthsMode() ? '' : ` of ${nameOf(MONTHS, st.onMonth)}`}`;
    }
    if (!st.nextAt) { return ''; }
    const d = new Date(`${st.nextAt}T12:00:00`);
    return monthsMode() ? ` on the ${ordinal(d.getDate())}` : ` on ${d.getDate()} ${MONTHS[d.getMonth()][1]}`;
  }
  /* *Cycles fall in Jan, Apr, Jul, Oct* — a month cycle whose period divides
     the year lands in the same months whichever of them is picked. */
  function rotationHint() {
    if (!dayMode() || !monthsMode()) { return ''; }
    const P = periodMonths(); const M = Number(st.onMonth);
    if (12 % P === 0 && P < 12) {
      const ms = Array.from({ length: 12 / P }, (_, k) => MON[(M + k * P) % 12]);
      return `Cycles fall in ${ms.join(', ')}. Picking any of these months gives the same dates.`;
    }
    return P > 1 && P !== 12 ? 'The month sets where the rotation starts. The summary shows the real dates.' : '';
  }
  /* Untouched fields follow what they derive from; a field the admin set
     stays put. *A day of the week* always resolves the date from the picks.
     Edit mode shows what is stored — the schedule is locked. */
  const syncNext = () => {
    if (!st || !st.repeats || isEdit()) { return; }
    if (dayMode()) { const b = weekdayStart(); st.nextAt = b ? b.d : ''; return; }
    if (!st.nextTouched) { st.nextAt = st.startAt ? defaultNext(st.startAt, st.every, st.unit) : ''; }
  };

  /* ---- State — fresh on every open ----------------------------------------- */
  let st = null;
  let cfg = {};
  let dom = null;
  /* EDIT MODE (owner call 2026-12-02: *"build edit flow where only the field
     which were marked as editable later can be edited"*) — `open({ rule })`.
     The reference's tags, kept in §12.296 (5) after they left the create
     form: EDITABLE — name, description, courses, prerequisites, due in, ends,
     user segments; LOCKED — requirement, assign from, repeats (interval and
     next cycle), credit for recent completion, when to add people who join
     later. Locked fields are drawn as read-only VALUES with a lock, not as
     disabled controls (no disabled controls, owner call 2026-10-01). */
  const isEdit = () => !!(cfg && cfg.rule);
  /* 🚩 A DRAFT REOPENS IN CREATE MODE (owner call 2026-12-07: *"add a draft
     state here which gets created when user clicks on save as draft"*). It has
     never run, so nothing about it is settled yet: every field is open, the
     bar is *Save and Activate* with *Save as draft* again, and a save writes
     over the same record (`cfg.draft`) instead of minting a new RUL code. */
  const isDraft = () => !!(cfg && cfg.draft);
  /* `ASG-01`'s status vocabulary (its `STATUS`), for the head's tag. */
  const STATUS_TAGS = {
    active: { label: 'Active', tone: 'success' }, scheduled: { label: 'Scheduled', tone: 'info' },
    inactive: { label: 'Inactive', tone: 'neutral' }, draft: { label: 'Draft', tone: 'neutral' },
  };
  const reactivating = () => isEdit() && cfg.rule.status === 'inactive';
  const EDITABLE_KEYS = ['name', 'description', 'courseIds', 'prereqs', 'dueDays', 'ends', 'endsOn', 'endsAfter', 'segmentIds'];
  const editableSnap = o => JSON.stringify(EDITABLE_KEYS.map(k => o[k]));
  let original = '';
  /* A stored rule as this form's state. Seeded rules predate most of these
     fields; the defaults are the create form's own. */
  function fromRule(r) {
    const months = r.recurMonths || null;
    const days = r.recurDays || null;
    const o = fresh();
    Object.assign(o, {
      name: r.name || '', description: r.description || '',
      courseIds: (r.courseIds || []).slice(), prereqs: !!r.prereqs,
      priority: r.priority || 'mandatory', startAt: r.startAt || today(),
      /* A rule saved with no due (optional, 2026-12-08) stays blank; a seed
         row that predates the field takes the create form's 30. */
      dueDays: r.dueDays != null ? r.dueDays : ('dueDays' in r ? '' : 30),
      repeats: !!(months || days),
      /* Months, as `ASG-01`'s Recurrence column prints it — *Every 12 months*,
         not *Every 1 year*, for the same rule. A day cycle stays in days. */
      every: days || months || 12,
      unit: days ? 'days' : 'months',
      nextAt: r.nextRunAt || '',
      onMode: r.recurOn && r.recurOn.mode === 'day' ? 'day' : 'date',
      onWeek: r.recurOn && r.recurOn.week ? String(r.recurOn.week) : '1',
      onDow: r.recurOn && r.recurOn.weekday != null ? String(r.recurOn.weekday) : '1',
      onMonth: r.recurOn && r.recurOn.month != null ? String(r.recurOn.month) : picksFor(r.nextRunAt).onMonth,
      nextTouched: true,
      ends: r.ends || 'never', endsOn: r.endsOn || '', endsAfter: r.endsAfter != null ? String(r.endsAfter) : '',
      creditDays: r.creditDays != null ? String(r.creditDays) : '',
      segmentIds: (r.segmentIds || []).slice(), joiners: r.joiners || 'daily',
    });
    return o;
  }
  /* CLONE (owner call 2026-12-02: *"name this as clone and on clicking, open
     the edit panel for a new rule with all these details prefilled"*) — a NEW
     rule, so CREATE mode with every field open, prefilled from the source.
     The name takes *(copy)*; an *Assign from* before tomorrow moves to tomorrow and
     a next cycle that would no longer follow it moves with it, so the clone
     passes its own checks without the admin having to find why. */
  function cloneOf(r) {
    const o = fromRule(r);
    o.name = `${o.name} (copy)`;
    if (o.startAt < tomorrow()) { o.startAt = tomorrow(); }
    if (o.repeats && (!o.nextAt || o.nextAt <= o.startAt)) { o.nextTouched = false; }
    return o;
  }
  const fresh = () => {
    const o = {
    step: 1,
    tried: {},
    name: '', description: '', courseIds: [], prereqs: false,
    priority: 'mandatory',
    startAt: tomorrow(),
    dueDays: 30,
    repeats: false, every: 12, unit: 'months', nextAt: '', // unchecked by default (owner call 2026-12-07)
    onMode: 'date', onWeek: '1', onDow: '1', onMonth: '0',
    nextTouched: false,
    ends: 'never', endsOn: '', endsAfter: '',
    creditDays: '',
    segmentIds: [],
    joiners: 'daily',
    };
    o.nextAt = defaultNext(o.startAt, o.every, o.unit);
    Object.assign(o, picksFor(o.nextAt));
    return o;
  };

  const courses = () => (window.LMS_COURSES || []).filter(c => c.status !== 'archived');
  const courseById = id => (window.LMS_COURSES || []).find(c => c.id === id) || null;
  const segments = () => window.LMS_SEGMENTS || [];
  const segById = id => segments().find(s => s.id === id) || null;

  /* ---- Copy ---------------------------------------------------------------- */
  /* 🚩 TWO PAGES, THREE SECTIONS (owner call 2026-12-07: *"merge step 1 and
     step 2 into 1 page with 2 containers in 1 page itself"*). The wizard was
     three steps; *Rule details* and *Requirement and schedule* now share the
     first page as two white cards, and *Audience* is the second. A SECTION is
     still the unit of validation (`errors(n)`, `st.tried[n]`, `step1/2/3()`)
     so every field's checks and error lines are untouched; `st.step` is the
     PAGE, and `PAGES` says which sections each one draws. */
  const SECTIONS = { 1: 'Rule details', 2: 'Requirement and schedule', 3: 'Audience' };
  const PAGES = [{ label: 'Rule details', sections: [1, 2] }, { label: 'Audience', sections: [3] }];
  const LAST = PAGES.length;
  const pageOf = n => PAGES.findIndex(p => p.sections.includes(n)) + 1;
  const sectionsOf = page => (PAGES[page - 1] || PAGES[0]).sections;
  const triedPage = page => sectionsOf(page).some(n => st.tried[n]);
  /* 🚩 NO *EDITABLE LATER* / *LOCKED* TAGS (owner call 2026-12-02: *"remove
     these tags"*). They were the reference's marks of which answers can change
     after the rule exists; the facts stay recorded at §12.296 (5) for the edit
     page, which is where they will bite. The two helpers stay as no-ops so
     every field keeps its call site. */
  const editable = () => '';
  const locked = () => '';

  /* ---- PRD v1.0 SCHEDULE CHECKS (owner call 2026-12-08: *"Implement 5, 6, 7,
     8"*, from the Assignment Rules PRD gap report) -----------------------------
     The repeat interval in DAYS is measured on the calendar from the next
     cycle (or Assign from when there is none), so *12 months* is 365 or 366
     and *1 month* is 28–31 — the cycle the rule will actually run. Grace is
     the one platform value (`CRS-10`'s `GRACE_DAYS`, §12.284). */
  const GRACE_DAYS = 7;
  function addPeriod(from, every, unit) {
    const n = Math.max(1, Math.round(Number(every) || 1));
    const d = new Date(`${from}T12:00:00`);
    if (unit === 'days') { d.setDate(d.getDate() + n); return iso(d); }
    /* A month that is too short for the day ends the period on its last day
       (31 Jan + 1 month = 28 Feb), the rule the cycles follow (2026-12-11). */
    return sameDayAfter(from, unit === 'years' ? n * 12 : n);
  }
  const plusDays = (from, n) => { const d = new Date(`${from}T12:00:00`); d.setDate(d.getDate() + Number(n)); return iso(d); };
  const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
  /** The repeat interval in days, or null when the rule doesn't repeat. */
  function periodDays() {
    if (!st.repeats || !(Number(st.every) >= 1)) { return null; }
    const from = st.nextAt || st.startAt;
    return from ? daysBetween(from, addPeriod(from, st.every, st.unit)) : null;
  }
  /** *12 months* — the interval as the admin set it, for EC-08. */
  function periodText() {
    const n = Number(st.every) || 1;
    const one = n === 1;
    return `${n} ${({ days: one ? 'day' : 'days', years: one ? 'year' : 'years' })[st.unit] || (one ? 'month' : 'months')}`;
  }
  const hasDue = () => st.dueDays !== '' && st.dueDays != null && Number(st.dueDays) >= 1;
  const ICON_INFO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const ICON_WARN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7.5v5.5M12 16.5h.01" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2" stroke-linecap="round"/></svg>';
  /* SDS Informative Single — one sentence in the title slot, as `GLB-11`'s
     approval note uses it. */
  const noteHtml = (tone, text) => `
      <div class="sds-alert sds-alert--${tone === 'warning' ? 'warning' : 'infoBlue'} sds-alert--single asg-note" role="status">
        <span class="sds-alert__icon">${tone === 'warning' ? ICON_WARN : ICON_INFO}</span>
        <div class="sds-alert__body"><p class="sds-alert__title">${esc(text)}</p></div>
      </div>`;

  /* THE CYCLE SUMMARY (owner's wireframe, 2026-12-11) — SDS Informative
     (`GLB-18`, infoBlue) with a title and two lines: the rule, then the first
     assignment and the next cycles. When Assign from + Due in reaches the next
     cycle (PRD v1.0 EC-07) nobody is assigned until that cycle, so the lines
     say that instead. A rule with no due (optional, blank) names no due date. */
  function summaryHtml() {
    const box = (title, lines) => `
      <div class="sds-alert sds-alert--infoBlue${lines.length ? '' : ' sds-alert--single'} asg-note" role="status">
        <span class="sds-alert__icon">${ICON_INFO}</span>
        <div class="sds-alert__body"><p class="sds-alert__title">${esc(title)}</p>${lines.map(l => `<p class="sds-alert__text">${esc(l)}</p>`).join('')}</div>
      </div>`;
    if (!st.startAt) { return box('Select the Assign from date.', []); }
    const cycles = cycleDates(4);
    if (!cycles.length || errors(2).nextAt) { return box('Fix the highlighted field to see the cycle dates.', []); }
    const title = `Repeats ${everyText()}${hasPattern() ? patternText() : `, counted from ${day(cycles[0])}`}.`;
    const list = a => a.map(day).join(', ');
    if (!hasDue()) { return box(title, [`First assignment: ${day(st.startAt)}.`, `Next cycles: ${list(cycles.slice(0, 3))}.`]); }
    const n = Number(st.dueDays);
    const each = `Each is due ${n} ${n === 1 ? 'day' : 'days'} after it starts.`;
    return plusDays(st.startAt, n) >= cycles[0]
      ? box(title, [`Everyone in the User Assignments will be assigned on ${day(cycles[0])}, due ${day(plusDays(cycles[0], n))}. Assign from + Due in reaches the next cycle.`,
          `Later cycles: ${list(cycles.slice(1))}. ${each}`])
      : box(title, [`First assignment: ${day(st.startAt)}, due ${day(plusDays(st.startAt, n))}.`, `Next cycles: ${list(cycles.slice(0, 3))}. ${each}`]);
  }

  /* ---- Validation (per step) --------------------------------------------- */
  function errors(step) {
    const e = {};
    if (step === 1) {
      if (!st.name.trim()) { e.name = 'Enter a rule name.'; }
      if (!st.courseIds.length) { e.courses = 'Add at least one course.'; }
    }
    if (step === 2) {
      /* Locked in edit mode, so not re-checked: an active rule's *Assign
         from* is in the past by design. */
      if (!isEdit() && !st.startAt) { e.startAt = 'Select a date.'; }
      else if (!isEdit() && st.startAt < tomorrow()) { e.startAt = 'Select tomorrow or a later date.'; }
      /* 🚩 DUE IN IS REQUIRED ON MANDATORY RULES ONLY (PRD v1.0 CFG-09, EC-02;
         owner call 2026-12-08). Blank on an optional rule = no due date. */
      if (st.dueDays === '' || st.dueDays == null) {
        if (st.priority === 'mandatory') { e.dueDays = 'Enter due days for a mandatory rule.'; }
      } else if (!(Number(st.dueDays) >= 1)) { e.dueDays = 'Enter 1 or more days.'; }
      /* EC-03 — the due date and its grace must end before the next cycle. */
      else if (periodDays() && Number(st.dueDays) + GRACE_DAYS >= periodDays()) {
        e.dueDays = `Due in plus the ${GRACE_DAYS}-day grace period must be shorter than the repeat interval.`;
      }
      if (st.repeats && !isEdit()) {
        if (!(Number(st.every) >= 1)) { e.every = 'Enter 1 or more.'; }
        if (!st.nextAt) { e.nextAt = 'Select a date.'; }
        else if (st.startAt && st.nextAt <= st.startAt) { e.nextAt = `Select a date after ${day(st.startAt)}.`; }
        /* EC-06 — the first cycle is never longer than the repeat interval. */
        else if (st.startAt && Number(st.every) >= 1 && st.nextAt > addPeriod(st.startAt, st.every, st.unit)) {
          /* The wireframe's wording (2026-12-11): the last date it accepts. */
          e.nextAt = `Select a date on or before ${day(addPeriod(st.startAt, st.every, st.unit))}.`;
        }
      }
      if (st.repeats && st.ends === 'date') {
        if (!st.endsOn) { e.endsOn = 'Select a date.'; }
        /* Reactivating an inactive rule: an end date already passed would
           end it on its first run — `ASG-01`'s Activate dialog sends the
           admin here to move it. */
        else if (reactivating() && st.activating && st.endsOn <= today()) { e.endsOn = `Select a date after ${day(today())}.`; }
        else if (st.endsOn <= st.startAt) { e.endsOn = `Select a date after ${day(st.startAt)}.`; }
      }
      if (st.repeats && st.ends === 'cycles' && !(Number(st.endsAfter) >= 1)) { e.endsAfter = 'Enter 1 or more cycles.'; }
      /* Mandatory AND optional rules (PRD v1.0 CFG-16, owner call 2026-12-08). */
      if (!isEdit() && st.creditDays !== '' && !(Number(st.creditDays) >= 1)) {
        e.creditDays = 'Enter 1 or more days, or leave it blank.';
      } else if (!isEdit() && st.creditDays !== '' && periodDays() && Number(st.creditDays) > periodDays()) {
        /* EC-04 */
        e.creditDays = 'Credit window can’t be longer than the repeat interval.';
      }
    }
    if (step === 3 && !st.segmentIds.length) { e.segments = 'Add at least one User Assignment.'; }
    return e;
  }
  const errOf = (step, k) => (st.tried[step] ? errors(step)[k] : '');
  const errLine = (step, k) => { const m = errOf(step, k); return m ? `<p class="cb-field__err">${esc(m)}</p>` : ''; };

  /* ---- Pieces ------------------------------------------------------------- */
  /* A label row with its tag: `GLB-26`'s label, plus the lock tag. */
  /* `info` — the field's guidance as a `GLB-16` info dot in its label (owner
     call 2026-12-02: *"move this to tooltips in field headers"*). Static
     hints live there now; only errors and live counts print under a field. */
  const labelRow = (text, tag, required, info) => `
    <span class="cb-field__labelrow asg-labelrow">
      <span class="cb-field__label">${esc(text)}${required ? '<span class="cb-req">*</span>' : ''}${info ? F.infoDot(info) : ''}</span>${tag}
    </span>`;

  /* A LOCKED field in edit mode: its value as plain text. */
  const lockedView = (key, label, value, info) => `
      <div class="asg-field asg-field--locked" data-asg-key="${key}">
        ${labelRow(label, '', false, info)}
        ${/* NO LOCK ICON (owner call 2026-12-02: *"dont show lock icons on
             locked fields"*) — the value as plain text is the read-only state. */''}
        <p class="asg-locked"><span class="asg-locked__value">${esc(value)}</span></p>
      </div>`;

  const REMOVE = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const PLUS = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 3.5v9M3.5 8h9" stroke-linecap="round"/></svg>';
  /* `fixed` — the pill without its remove: a course handed in by the host
     that this flow may not change (`open({ courseIds, lockCourses })`). */
  function chips(list, kind, fixed) {
    if (fixed) { return list.map(x => `<span class="sds-pill sds-pill--removable sds-pill--fixed">${esc(x.name)}</span>`).join(''); }
    return list.map(x => `
      <span class="sds-pill sds-pill--removable">${esc(x.name)}
        <button class="sds-pill__remove" type="button" data-asg-remove="${kind}" data-id="${esc(x.id)}"
                aria-label="Remove ${esc(x.name)}" data-tooltip="Remove">${REMOVE}</button></span>`).join('');
  }

  function stepperHtml() {
    return `
      <div class="au-stepper asg-stepper">
        ${PAGES.map(({ label }, i) => [i + 1, label]).map(([n, label]) => `
          <div class="au-step${n === st.step ? ' is-active' : ''}${n < st.step ? ' is-done' : ''}">
            <span class="au-step__line au-step__line--l"></span>
            <span class="au-step__mark">${n < st.step
              ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
              : n}</span>
            <span class="au-step__line au-step__line--r"></span>
            <span class="au-step__label">${esc(label)}</span>
          </div>`).join('')}
      </div>`;
  }

  /* ---- Step 1 · Rule details -------------------------------------------- */
  /* 🚩 COURSES FIXED BY THE HOST (owner call 2026-12-07, on `CRS-10`'s Assign
     learners menu: *"add assign via rule option here as well which opens the
     same create rule panel with this course pre selected and user cannot add
     any more courses in this flow"*). `open({ courseIds, lockCourses: true })`
     starts a NEW rule with those courses as pills without a remove and no
     *Add courses*. Create mode only — a draft or rule reopened from `ASG-01`
     is that page's, and its courses are open there. */
  const coursesFixed = () => !!(cfg.lockCourses && !isEdit() && !isDraft());
  function step1() {
    const picked = st.courseIds.map(id => ({ id, name: (courseById(id) || {}).title || id }));
    return `
      <div class="asg-field${errOf(1, 'name') ? ' has-error' : ''}" data-asg-key="name">
        ${labelRow('Rule name', editable(), true)}
        <input class="sds-input" type="text" data-asg-in="name" maxlength="120" value="${esc(st.name)}"
               placeholder="e.g. Annual information security" aria-label="Rule name">
        ${errLine(1, 'name')}
      </div>
      <div class="asg-field" data-asg-key="description">
        ${labelRow('Description', editable())}
        <input class="sds-input" type="text" data-asg-in="description" maxlength="300" value="${esc(st.description)}"
               placeholder="What this rule is for" aria-label="Description">
      </div>
      <div class="asg-field${errOf(1, 'courses') ? ' has-error' : ''}" data-asg-key="courses">
        ${labelRow('Courses', editable(), true, coursesFixed()
          ? 'This rule is created from the course, so no other course can be added here.'
          : 'Each learner gets a separate enrolment for each course.')}
        ${/* THE ADD BUTTON ON ITS OWN LINE UNDER THE PILLS (owner call
             2026-12-02: *"move add courses in next line to the pills"*) —
             the same for groups on step 3. */''}
        <div class="asg-picks">
          ${picked.length ? `<div class="asg-chips">${chips(picked, 'course', coursesFixed())}</div>` : ''}
          ${coursesFixed() ? '' : `<button class="cf-btn cf-btn--secondary" type="button" data-asg-act="add-course">${PLUS}Add courses</button>`}
        </div>
        ${errLine(1, 'courses')}
      </div>
      <div class="asg-field" data-asg-key="prereqs">
        <label class="sds-check-row asg-check">
          <input type="checkbox" class="course-table__checkbox" data-asg-check="prereqs"${st.prereqs ? ' checked' : ''}>
          <span class="cb-field__label">Require prerequisites before starting${F.infoDot('When selected, learners must complete a course’s prerequisites before they can start it. Set prerequisites in each course’s settings.')}</span>${editable()}
        </label>
      </div>`;
  }

  /* ---- Step 2 · Requirement and schedule -------------------------------- */
  function endsHtml(e) {
    return `
          ${/* ENDS LIVES IN THE REPEATS BLOCK (owner call 2026-12-02: *"move
               ends in inside repeats container"*) — it only means anything for
               a rule that repeats. */''}
          <div class="asg-field" data-asg-key="ends">
            ${labelRow('Ends', editable())}
            ${F.radioGroup('ends', [
              ['never', 'Never', 'Runs until it’s made inactive'],
              ['date', 'On a date', 'No one is assigned after this date.'],
              ['cycles', 'After a number of cycles'],
            ], st.ends, { inline: true })}
            ${st.ends === 'date' ? `
            <div class="asg-reveal asg-reveal--tight${e('endsOn')}" data-asg-key="endsOn">
              <input class="sds-input asg-date" type="date" data-asg-in="endsOn" value="${esc(st.endsOn)}" aria-label="Ends on">
              ${/* The hint is the option's info dot now (owner call 2026-12-02:
                   *"move this to tooltip beside on a date"*); only an error
                   prints under the box. */''}
              ${errLine(2, 'endsOn')}
            </div>` : ''}
            ${st.ends === 'cycles' ? `
            <div class="asg-reveal asg-reveal--tight${e('endsAfter')}" data-asg-key="endsAfter">
              ${/* *cycles* IS THE FIELD'S SUFFIX (owner call 2026-12-02: *"make
                   cycles a suffix inside the sds field"*) — `GLB-26`'s boxed
                   suffix, SDS Text Field's unit box, as *Capacity · seats*. */''}
              <span class="asg-suffix">${F.suffix(`<input class="sds-input" type="number" min="1" step="1" data-asg-in="endsAfter" value="${esc(st.endsAfter)}" aria-label="Number of cycles">`, 'cycles', { boxed: true })}</span>
              ${errLine(2, 'endsAfter')}
            </div>` : ''}
          </div>`;
  }

  function step2() {
    const e = k => (errOf(2, k) ? ' has-error' : '');
    if (isEdit()) {
      const one = Number(st.every) === 1;
      const every = `Every ${st.every} ${({ years: one ? 'year' : 'years', days: one ? 'day' : 'days' })[st.unit] || (one ? 'month' : 'months')}`;
      return `
      ${lockedView('priority', 'Requirement', st.priority === 'optional' ? 'Optional' : 'Mandatory')}
      <div class="asg-row">
      ${lockedView('startAt', 'Assign from', day(st.startAt))}
      <div class="asg-field${e('dueDays')}" data-asg-key="dueDays">
        ${labelRow('Due in', '', st.priority === 'mandatory', 'Days after each person is assigned. Changes apply only to people assigned after the change.')}
        <span class="asg-suffix">${F.suffix(`<input class="sds-input" type="number" min="1" step="1" data-asg-in="dueDays" value="${esc(st.dueDays)}" placeholder="Enter days" aria-label="Due in days">`, 'days', { boxed: true })}</span>
        ${errLine(2, 'dueDays')}
      </div>
      </div>
      ${lockedView('repeats', 'Repeats', st.repeats ? `${every}${patternText()}, next cycle ${day(st.nextAt) || 'not set'}` : 'Doesn’t repeat')}
      ${st.repeats ? `<div class="asg-reveal">${endsHtml(e)}</div>` : ''}
      ${lockedView('creditDays', 'Credit window to skip reassignment',
        st.creditDays ? `${st.creditDays} days` : 'Off')}`;
    }
    return `
      ${/* RADIOS ARE INLINE, HINTS ON INFO DOTS (owner call 2026-12-02: *"make
           these horizontal and move subtexts to info tooltips"*) — `GLB-26`'s
           own default, so all three groups on this form read the same. */''}
      <div class="asg-field" data-asg-key="priority">
        ${labelRow('Requirement', locked())}
        ${F.radioGroup('priority', [
          ['mandatory', 'Mandatory', 'Counts toward compliance'],
          ['optional', 'Optional', 'Learners can take it if they want. Not tracked for compliance'],
        ], st.priority, { inline: true })}
      </div>
      ${/* ASSIGN FROM AND DUE IN ON ONE ROW (owner call 2026-12-02: *"keep
           assign from and due on in 1 row"*) — two columns, each field with
           its own hint or error under it. */''}
      <div class="asg-row">
      <div class="asg-field${e('startAt')}" data-asg-key="startAt">
        ${labelRow('Assign from', locked(), true, 'Learners are first assigned on this date. Tomorrow or later.')}
        <input class="sds-input asg-date" type="date" data-asg-in="startAt" value="${esc(st.startAt)}" min="${tomorrow()}" aria-label="Assign from">
        ${errLine(2, 'startAt')}
      </div>
      <div class="asg-field${e('dueDays')}" data-asg-key="dueDays">
        ${/* Required on a mandatory rule only (PRD v1.0 CFG-09, 2026-12-08). */''}
        ${labelRow('Due in', editable(), st.priority === 'mandatory', 'Days after each person is assigned. Changes apply only to people assigned after the change.')}
        ${/* *days* IS THE FIELD'S SUFFIX and *after assignment* is gone from
             the row (owner call 2026-12-02: *"make days as suffix inside,
             remove 'after assignment'"*) — the label's info dot says it. */''}
        <span class="asg-suffix">${F.suffix(`<input class="sds-input" type="number" min="1" step="1" data-asg-in="dueDays" value="${esc(st.dueDays)}" placeholder="Enter days" aria-label="Due in days">`, 'days', { boxed: true })}</span>
        ${errLine(2, 'dueDays')}
      </div>
      </div>
      <div class="asg-field" data-asg-key="repeats">
        <label class="sds-check-row asg-check">
          <input type="checkbox" class="course-table__checkbox" data-asg-check="repeats"${st.repeats ? ' checked' : ''}>
          <span class="cb-field__label">Enable recurrence</span>${locked()}
        </label>
        ${st.repeats ? `
        <div class="asg-reveal">
          <div class="asg-field${e('every')}" data-asg-key="every">
            ${labelRow('Repeats every', '', true)}
            <span class="asg-inline">
              <input class="sds-input asg-num" type="number" min="1" step="1" data-asg-in="every" value="${esc(st.every)}" aria-label="Repeats every">
              ${F.select('unit', [['days', 'days'], ['months', 'months'], ['years', 'years']], st.unit)}
            </span>
            ${errLine(2, 'every')}
          </div>
          <div class="asg-field${e('nextAt')}" data-asg-key="nextAt">
            ${/* *NEXT CYCLE STARTS ON* FOR EVERY UNIT (owner's wireframe,
                 2026-12-11) — it replaces *Repeats on* and its *On day* /
                 *On the* picks. Days: one date. Months and years: *A date* or
                 *A day of the week*, the chosen one's controls revealed under
                 the radios as *Ends* does. */''}
            ${labelRow('Next cycle starts on', '', true, 'The day the next cycle starts. Later cycles start on the same day every repeat period.')}
            ${hasPattern() ? `
            <div class="asg-pattern">
            ${F.radioGroup('onMode', [['date', 'A date'], ['day', 'A day of the week']], st.onMode, { inline: true })}
            ${dayMode() ? `
            <div class="asg-reveal asg-reveal--tight" data-asg-key="recurOn">
              <span class="asg-inline" role="group" aria-label="Next cycle starts on">
                ${F.select('onWeek', WEEKS, st.onWeek)}
                ${F.select('onDow', DOWS, st.onDow)}
                <span class="asg-unit">of</span>
                ${F.select('onMonth', MONTHS, st.onMonth)}
              </span>
              ${rotationHint() ? `<p class="cb-field__hint">${esc(rotationHint())}</p>` : ''}
            </div>` : `
            <div class="asg-reveal asg-reveal--tight" data-asg-key="recurOnDate">
              <input class="sds-input asg-date" type="date" data-asg-in="nextAt" value="${esc(st.nextAt)}" aria-label="Next cycle starts on">
              ${/* 29–31 on a month cycle: the shorter months take their last day. */''}
              ${monthsMode() && st.nextAt && Number(st.nextAt.slice(8, 10)) >= 29 ? '<p class="cb-field__hint">If a month doesn’t have this date, the cycle starts on that month’s last day.</p>' : ''}
            </div>`}
            </div>` : `<input class="sds-input asg-date" type="date" data-asg-in="nextAt" value="${esc(st.nextAt)}" aria-label="Next cycle starts on">`}
            ${errLine(2, 'nextAt')}
          </div>
          ${/* THE LIVE SUMMARY (owner's wireframe, 2026-12-11) — the rule, the
               first assignment and the next cycles, always under the field.
               It supersedes 2026-12-02's *"remove this banner"* and keeps
               EC-07's sentence as its own reaches-the-next-cycle case. */''}
          ${summaryHtml()}
          ${endsHtml(e)}
        </div>` : ''}
      </div>
      ${/* MANDATORY AND OPTIONAL (PRD v1.0 CFG-16, owner call 2026-12-08) —
           it was Mandatory only. */''}
      ${`
      ${/* NO RULE, NO INDENT (owner call 2026-12-02: *"dont have indentation
           on this"*) — a field of the form like the ones above it, not a
           reveal hung off one. */''}
      <div class="asg-field${e('creditDays')}" data-asg-key="creditDays">
        ${/* 🚩 ONE LABEL, NOT A LABEL AND A SENTENCE (owner call 2026-12-02:
             *"merge the title and text into a better written title"*). It read
             *Credit for recent completion* over *Count completions from the
             last*, then the field. SDS labels are nouns (`language.md` §
             Inputs), so the two fold into the window they name — and the
             *days* suffix finishes it: *Credit window for recent completions
             · 30 days*. What *recent* is measured from stays §12's open
             question, so the tooltip says only what counts
             RENAMED 2026-12-07 to *Credit window to skip reassignment* (via *Recent completion window*), tooltip from the
             owner's content (*"If the learner completed this course in the last
             [X] days, they aren't assigned it again this cycle…"*), rewritten to
             the content-writer rules. */''}
        ${labelRow('Credit window to skip reassignment', locked(), false, 'If a learner completed the course within this window, the rule doesn’t assign it again this cycle. Leave blank to require a new completion every cycle.')}
        ${/* *days* AS THE FIELD'S SUFFIX (owner call 2026-12-02: *"make days
             as suffix of text field"*) — `GLB-26`'s boxed suffix. */''}
        <span class="asg-suffix">${F.suffix(`<input class="sds-input" type="number" min="1" step="1" data-asg-in="creditDays" value="${esc(st.creditDays)}" placeholder="Enter days" aria-label="Credit window in days">`, 'days', { boxed: true })}</span>
        ${errLine(2, 'creditDays')}
      </div>`}`;
  }

  /* ---- Step 3 · Audience -------------------------------------------------- */
  /* 🚩 NO OVERLAP WARNING (owner call 2026-12-07: *"remove this banner"*).
     It read *N people are also in {rule} for {course}, which runs on
     different dates…* with *Use the same next cycle date* / *set a credit
     window* links; the check (`overlap()`), the banner and both link
     handlers are gone together. */

  /* The floating list under the search: not-yet-added segments matching the
     term by name or definition, eight at most — `CRS-03.3`'s
     `renderSegmentList`, restated for this form's state. */
  const TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>';
  function renderSegList(term) {
    const list = $('asgSegList');
    const box = document.querySelector('[data-asg-segq]');
    if (!list || !box) { return; }
    const q = String(term || '').trim().toLowerCase();
    const hits = segments()
      .filter(sg => !st.segmentIds.includes(sg.id))
      .filter(sg => !q || sg.name.toLowerCase().includes(q) || String(sg.definition || '').toLowerCase().includes(q))
      .slice(0, 8);
    list.innerHTML = hits.length
      ? hits.map(sg => `
          <button class="lo-add-item cb-seg-opt" type="button" data-asg-segadd="${esc(sg.id)}">
            <span class="cb-seg-opt__name">${esc(sg.name)}</span>
            <span class="cb-seg-opt__meta">${sg.userCount.toLocaleString('en-IN')} · ${esc(sg.definition)}</span>
          </button>`).join('')
      : `<p class="cb-seg-opt__none">${q ? `No User Assignment matches “${esc(term)}”.` : 'Every User Assignment is already added.'}</p>`;
    list.hidden = false;
    box.setAttribute('aria-expanded', 'true');
  }
  function closeSegList() {
    const list = $('asgSegList');
    if (list && !list.hidden) { list.hidden = true; }
    const box = document.querySelector('[data-asg-segq]');
    if (box) { box.setAttribute('aria-expanded', 'false'); }
  }

  function step3() {
    return `
      ${/* *When to add people who join later* LEADS the step (owner call
           2026-12-02: *"move this to top"*). */''}
      ${/* READ-ONLY WITHOUT RECURRENCE (owner call 2026-12-08: *"if this is
           unselected, the 'assignments for new joiners' will just be read only
           without the radio button"*) — with no cycles, *At the start of each
           cycle* has nothing to wait for, so new joiners are assigned daily. */''}
      ${isEdit() || !st.repeats
        ? lockedView('joiners', 'Assignment for new joiners', st.repeats && st.joiners === 'cycle' ? 'At the start of each cycle' : 'Daily',
            'People who leave the User Assignments continue their current cycle, but the rule assigns them no new cycles.')
        : `
      <div class="asg-field" data-asg-key="joiners">
        ${labelRow('Assignment for new joiners', locked(), false, 'People who leave the User Assignments continue their current cycle, but the rule assigns them no new cycles.')}
        ${/* NO OPTION TOOLTIPS (owner call 2026-12-08: *"remove these
             tooltips"*). They read *Assigned the night they join the user
             segments* and *Assigned with everyone on the next cycle date*. */''}
        ${F.radioGroup('joiners', [
          ['daily', 'Daily'],
          ['cycle', 'At the start of each cycle'],
        ], st.joiners, { inline: true })}
        ${/* EC-08 (PRD v1.0, owner call 2026-12-08) — warning, save allowed. */''}
        ${st.priority === 'mandatory' && st.joiners === 'cycle'
          ? noteHtml('warning', `New members can wait up to ${periodText()} before they’re assigned.`) : ''}
      </div>`}
      ${/* 🚩 USER SEGMENTS, A TYPEAHEAD AND LINE ITEMS (owner call 2026-12-02:
           *"this should be called 'user segments' with a search box and as user
           searches, show segments in floating dropdown and clicking add a line
           item below it"*) — `DOM-105`'s picker, `CRS-03.3`'s own markup: the
           search with its floating `lo-add-menu`, then one `.cb-seg` line per
           segment (name, headcount, remove; no info dot since 2026-12-07).
           *Groups* was the reference's word; §11 says *user segment*. */''}
      <div class="asg-field${errOf(3, 'segments') ? ' has-error' : ''}" data-asg-key="segments">
        ${labelRow('User Assignments', editable(), true)}
        <div class="cb-typeahead asg-segsearch">
          <input class="sds-input" type="text" autocomplete="off" data-asg-segq
                 role="combobox" aria-expanded="false" aria-controls="asgSegList" aria-label="Search User Assignments"
                 placeholder="Search User Assignments by name">
          <div class="lo-add-menu cb-typeahead__menu" id="asgSegList" hidden></div>
        </div>
        ${errLine(3, 'segments')}
        ${st.segmentIds.length ? `
        <div class="cb-segs asg-segs">
          ${st.segmentIds.map(id => segById(id)).filter(Boolean).map(sg => `
          <div class="cb-seg" data-asg-seg="${esc(sg.id)}">
            <span class="cb-seg__text">
              <span class="cb-seg__name">${esc(sg.name)}</span>${/* No info dot (owner call 2026-12-07: *"remove this and the tooltip from user segments"*). */''}
              <span class="cb-seg__meta"><strong>${sg.userCount.toLocaleString('en-IN')}</strong> ${sg.userCount === 1 ? 'person' : 'people'}</span>
            </span>
            <button class="cb-icon-btn" type="button" data-asg-remove="segment" data-id="${esc(sg.id)}"
                    aria-label="Remove ${esc(sg.name)}" data-tooltip="Remove">${TRASH}</button>
          </div>`).join('')}
        </div>` : ''}
      </div>`;
  }

  /* ---- Render -------------------------------------------------------------- */
  function render() {
    syncNext();
    $('asgStepper').innerHTML = stepperHtml();
    const draw = { 1: step1, 2: step2, 3: step3 };
    $('asgStep').innerHTML = `
      ${/* NO NUMBERED HEADING IN THE CARD (owner call 2026-12-02: *"remove
           these headers"*) — the stepper above already names the step; the
           section keeps the name for a screen reader. ONE CARD PER PAGE, a
           divider between its sections (owner call 2026-12-08: *"make it a
           single container with a divider between 2 sections"*) — page 1 was
           two cards from 2026-12-07. */''}
      <div class="asg-card">${sectionsOf(st.step).map(n => `
        <section class="asg-card__body asg-card__section" aria-label="${esc(SECTIONS[n])}">${draw[n]()}</section>`).join('')}
      </div>`;
    renderHead();
  }

  /* Re-render, keeping the focused text box and its caret. */
  function repaint() {
    const a = document.activeElement;
    const key = a && a.dataset ? a.dataset.asgIn : null;
    const pos = a && typeof a.selectionStart === 'number' ? a.selectionStart : null;
    render();
    if (key) {
      const el = document.querySelector(`[data-asg-in="${key}"]`);
      if (el) { el.focus(); try { if (pos != null) { el.setSelectionRange(pos, pos); } } catch (e) { /* number/date */ } }
    }
  }

  const KEBAB = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';
  const CARET = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
  /* THE HEAD'S RIGHT SIDE, per step: Next · Previous + Next · Previous + Save
     and Activate. The last is the split the bar carried earlier the same day
     (*"save and activate … with a menu button to have option to save as
     inactive"*), charcoal now because the head is white. The kebab is always
     there and holds Discard. One primary per state. */
  function renderHead() {
    const verb = isEdit() || isDraft() ? 'Edit Rule' : 'Create Rule';
    $('asgPanelTitle').textContent = st.name.trim() ? `${verb} - ${st.name.trim()}` : verb;
    /* THE RULE'S STATUS BESIDE THE TITLE (owner call 2026-12-08: *"add status
       tag here"*) — `ASG-01`'s Status tag, same labels and tones, for a rule
       that exists (edit or draft). A new rule has none yet. */
    const rec = cfg.rule || cfg.draft;
    const tag = rec ? STATUS_TAGS[rec.status] || STATUS_TAGS.inactive : null;
    $('asgPanelStatus').innerHTML = tag ? `<span class="course-table__status" data-tone="${tag.tone}">${tag.label}</span>` : '';
    const prev = st.step > 1 ? '<button class="cf-btn cf-btn--secondary" type="button" data-asg-act="back">Previous</button>' : '';
    const go = st.step < LAST
      ? '<button class="cf-btn cf-btn--primary" type="button" data-asg-act="next">Next</button>'
      /* *SAVE AND ACTIVATE* IN EDIT MODE TOO (owner call 2026-12-08: *"in
         edit mode also the options will be save and activate and save as
         draft (only for draft rules). If a inactive rule is being edited, it
         will only have save and activate."*). A draft reopens in create mode
         and keeps the split with *Save as draft*; an active, scheduled or
         inactive rule gets the one button, with no draft option. Saving an
         inactive rule switches it back on. */
      /* …AND *SAVE CHANGES* FOR A RULE THAT IS ALREADY ON (owner call
         2026-12-08: *"for active and scheduled rules edit, it should be save
         changes"*). Only an inactive rule's save activates it. */
      : isEdit()
      /* An inactive rule's *Save and Activate* is a split with *Save changes*
         in its menu (owner call 2026-12-08: *"for inactive, have a option to
         save changes in the button menu"*) — the edit kept, the rule left off. */
      ? (reactivating()
        ? `<span class="cf-split">
             <button class="cf-btn cf-btn--primary" type="button" data-asg-act="save-edit">Save and Activate</button>
             <button class="cf-btn cf-btn--primary cf-split__more" type="button" data-asg-act="save-edit-more"
                     aria-haspopup="menu" aria-label="More save options">${CARET}</button>
           </span>`
        : '<button class="cf-btn cf-btn--primary" type="button" data-asg-act="save-edit">Save Changes</button>')
      : `<span class="cf-split">
           <button class="cf-btn cf-btn--primary" type="button" data-asg-act="save">Save and Activate</button>
           <button class="cf-btn cf-btn--primary cf-split__more" type="button" data-asg-act="save-more"
                   aria-haspopup="menu" aria-label="More save options">${CARET}</button>
         </span>`;
    $('asgPanelActs').innerHTML = `${prev}${go}
      <button class="cb-icon-btn" type="button" data-asg-act="more" aria-haspopup="menu"
              aria-label="More actions" data-tooltip="More actions">${KEBAB}</button>`;
  }

  /* ---- Moves ---------------------------------------------------------------- */
  /* `page` — every section on it is checked, and the count is theirs together. */
  function gate(page) {
    sectionsOf(page).forEach(x => { st.tried[x] = true; });
    const n = sectionsOf(page).reduce((t, x) => t + Object.keys(errors(x)).length, 0);
    if (!n) { return true; }
    render();
    LMSToast.error(`${n} ${n === 1 ? 'field needs' : 'fields need'} attention.`);
    const first = document.querySelector('.asg-field.has-error, .asg-reveal.has-error');
    if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return false;
  }
  function go(step) { st.step = step; render(); if (dom) { dom.body.scrollTop = 0; } }

  /* SAVE FROM ANY STEP. Every step is checked; the first with a gap opens
     and says so, because the bar's button is reachable from step 1.
     🚩 *SAVE AS DRAFT* IS NOT GATED (2026-12-07), the family's rule — `ILT-02`
     and `CRS-03` both let a draft be unfinished, because that is what a draft
     is. The gaps are REPORTED in the toast instead, and checked for real when
     the draft is reopened and activated. */
  const gapCount = () => [1, 2, 3].reduce((t, n) => t + Object.keys(errors(n)).length, 0);
  function save(activate) {
    if (activate) {
      for (const n of [1, 2, 3]) {
        if (Object.keys(errors(n)).length) {
          st.tried[n] = true;
          if (st.step !== pageOf(n)) { st.step = pageOf(n); }
          gate(pageOf(n));
          return;
        }
      }
    }
    let stored = [];
    try { stored = JSON.parse(localStorage.getItem(STORE) || '[]') || []; } catch (e) { stored = []; }
    const all = (window.LMS_ASSIGNMENT_RULES || []).concat(stored);
    const max = all.reduce((m, x) => Math.max(m, Number(String(x.code).replace(/\D/g, '')) || 0), 0);
    const future = st.startAt > today();
    const days = st.repeats && st.unit === 'days' ? Number(st.every) : null;
    const months = st.repeats && !days ? (st.unit === 'years' ? st.every * 12 : Number(st.every)) : null;
    const status = !activate ? 'draft' : (future ? 'scheduled' : 'active');
    const was = isDraft() ? cfg.draft : null;
    const rule = {
      id: was ? was.id : `rul_${Date.now()}`, code: was ? was.code : `RUL-${String(max + 1).padStart(4, '0')}`,
      name: st.name.trim() || (activate ? '' : 'Untitled rule'), description: st.description.trim(),
      status, inactive: null, priority: st.priority,
      courseIds: st.courseIds.slice(), segmentIds: st.segmentIds.slice(),
      startAt: st.startAt, recurMonths: months, recurDays: days, nextRunAt: st.repeats ? st.nextAt : null,
      recurOn: !st.repeats || !hasPattern() ? null : (st.onMode === 'day'
        /* The month is where the rotation starts, for month cycles too (2026-12-11). */
        ? { mode: 'day', week: st.onWeek, weekday: Number(st.onDow), month: Number(st.onMonth) }
        : Object.assign({ mode: 'date', day: Number(String(st.nextAt).slice(8, 10)) }, monthsMode() ? {} : { month: Number(String(st.nextAt).slice(5, 7)) - 1 })),
      learners: status === 'active' ? st.segmentIds.reduce((t, id) => t + ((segById(id) || {}).userCount || 0), 0) : undefined,
      dueDays: hasDue() ? Number(st.dueDays) : null, prereqs: st.prereqs, joiners: st.repeats ? st.joiners : 'daily',
      /* A rule that does not repeat has nothing to end — Ends is inside the
         repeat block, so off means Never. */
      ends: st.repeats ? st.ends : 'never',
      endsOn: st.repeats && st.ends === 'date' ? st.endsOn || null : null,
      endsAfter: st.repeats && st.ends === 'cycles' && st.endsAfter ? Number(st.endsAfter) : null,
      creditDays: st.creditDays ? Number(st.creditDays) : null,
      createdHere: was ? !!was.createdHere : true,
      /* `ASG-01`'s Created by · Created on (2026-12-02). A draft keeps its
         own: it was created when it was first saved, not when it went live. */
      createdBy: was ? was.createdBy || null : (window.LMS_ME ? { name: LMS_ME.name, imageUrl: LMS_ME.imageUrl } : null),
      createdAt: was ? was.createdAt || today() : today(),
    };
    /* A resaved draft is handed back to `ASG-01`, which owns where an
       existing rule is stored (over the seed, or in place) — the edit path. */
    if (!was) {
      stored.push(rule);
      try { localStorage.setItem(STORE, JSON.stringify(stored)); } catch (e) { /* private mode */ }
    }
    const gaps = activate ? 0 : gapCount();
    /* A DRAFT SAVED FROM A COURSE POINTS TO WHERE IT NOW LIVES (owner call
       2026-12-08: *"when creating rules for the course page, and user saves as
       draft, show the toast as saved as draft and have a redirection link in
       the toast to see all rules"*). A draft assigns nobody, so nothing on the
       course page changes and the admin has no way to see it landed; `ASG-01`
       is the only place it shows. `GLB-05`'s action, *View* on the place it
       landed. The gaps sentence is left off here: with an action the toast
       has 70 characters, and `ASG-01` shows the draft's state anyway. */
    if (status === 'draft' && cfg.lockCourses) {
      LMSToast.success(`“${rule.name}” saved as draft`, {
        actionLabel: 'View all rules',
        onAction: () => { location.href = 'assignment-rules.html'; },
      });
    } else
    LMSToast.success(status === 'draft'
      ? `“${rule.name}” saved as a draft.${gaps ? ` ${gaps} ${gaps === 1 ? 'field needs' : 'fields need'} attention before it can be activated.` : ''}`
      : `“${rule.name}” ${status === 'scheduled' ? 'scheduled' : 'activated'}.`);
    const done = cfg.onSaved;
    close();
    if (typeof done === 'function') { done(rule); }
  }

  /* SAVE CHANGES — editable fields only, checked across all three steps, then
     handed back to `ASG-01`, which owns where the rule is stored. */
  function saveEdit(activate) {
    /* The past-end-date stop applies only when the save switches the rule
       on; *Save changes* on an inactive rule leaves it off. */
    st.activating = activate !== false && reactivating();
    for (const n of [1, 2, 3]) {
      if (Object.keys(errors(n)).length) {
        st.tried[n] = true;
        if (st.step !== pageOf(n)) { st.step = pageOf(n); }
        gate(pageOf(n));
        return;
      }
    }
    const patch = {
      name: st.name.trim(), description: st.description.trim(),
      courseIds: st.courseIds.slice(), prereqs: st.prereqs,
      dueDays: hasDue() ? Number(st.dueDays) : null, segmentIds: st.segmentIds.slice(),
      ends: st.repeats ? st.ends : 'never',
      endsOn: st.repeats && st.ends === 'date' ? st.endsOn || null : null,
      endsAfter: st.repeats && st.ends === 'cycles' && st.endsAfter ? Number(st.endsAfter) : null,
    };
    const back = st.activating;
    if (back) {
      Object.assign(patch, { status: st.startAt > today() ? 'scheduled' : 'active', inactive: null, deactivatedAt: null });
    }
    const done = cfg.onSaved;
    LMSToast.success(back ? `“${patch.name}” ${patch.status === 'scheduled' ? 'scheduled' : 'activated'}` : `“${patch.name}” updated`);
    close();
    if (typeof done === 'function') { done(patch); }
  }

  function pick(kind, anchor) {
    const chosen = kind === 'course' ? st.courseIds : st.segmentIds;
    const pool = kind === 'course'
      ? courses().map(c => ({ value: c.id, label: c.title }))
      : segments().map(s => ({ value: s.id, label: s.name, hint: `${s.userCount.toLocaleString('en-IN')} people` }));
    const left = pool.filter(x => !chosen.includes(x.value));
    if (!left.length) { LMSToast.show(kind === 'course' ? 'Every course is already added.' : 'Every User Assignment is already added.'); return; }
    LMSMenu.open(anchor, left, v => { chosen.push(v); render(); }, { align: 'left' });
  }

  /* ---- Wiring ---------------------------------------------------------------- */
  const inPanel = t => !!(dom && dom.panel.classList.contains('is-open') && dom.panel.contains(t));
  document.addEventListener('input', e => {
    if (!inPanel(e.target)) { return; }
    if (e.target.matches && e.target.matches('[data-asg-segq]')) { renderSegList(e.target.value); return; }
    const k = e.target.dataset && e.target.dataset.asgIn;
    if (!k) { return; }
    const v = e.target.value;
    if (k === 'every') { st.every = v; repaint(); return; }
    if (k === 'nextAt') { st.nextTouched = true; }
    st[k] = v;
    if (k === 'name') { renderHead(); }
    /* Text and number boxes repaint only what depends on them — a full repaint
       would steal the caret on every keystroke. */
    if (e.target.type === 'date' || ['every', 'dueDays'].includes(k)) { repaint(); }
    else if (triedPage(st.step)) { repaint(); }
  });
  document.addEventListener('change', e => {
    if (!inPanel(e.target)) { return; }
    const c = e.target.dataset && e.target.dataset.asgCheck;
    if (c) { st[c] = e.target.checked; render(); }
  });
  document.addEventListener('focusin', e => {
    if (inPanel(e.target) && e.target.matches && e.target.matches('[data-asg-segq]')) { renderSegList(e.target.value); }
  });
  document.addEventListener('click', e => {
    const t = e.target;
    if (!inPanel(t)) { return; }
    const segAdd = t.closest('[data-asg-segadd]');
    if (segAdd) {
      const id = segAdd.dataset.asgSegadd;
      if (!st.segmentIds.includes(id)) { st.segmentIds.push(id); }
      render();
      /* Back in the search: one segment is usually the first of several. */
      const box = document.querySelector('[data-asg-segq]');
      if (box) { box.focus(); }
      return;
    }
    if (!t.closest('.asg-segsearch')) { closeSegList(); }
    const radio = t.closest('[data-cb-radio]');
    if (radio) {
      const key = radio.dataset.cbRadio;
      /* Switching keeps the date: *A day of the week* starts from the picks
         that land on it, and *A date* takes the day the picks resolved to. */
      if (key === 'onMode' && radio.dataset.value === 'day' && st.onMode !== 'day' && st.nextAt) { Object.assign(st, picksFor(st.nextAt)); }
      if (key === 'onMode' && radio.dataset.value === 'date' && st.onMode === 'day') { st.nextTouched = true; }
      st[key] = radio.dataset.value; render(); return;
    }
    /* `GLB-26`'s select: the host opens and answers it. */
    const trig = t.closest('[data-cb-select-trigger]');
    if (trig) {
      const list = document.querySelector(`[data-cb-select-list="${trig.dataset.cbSelectTrigger}"]`);
      if (list) {
        list.hidden = !list.hidden;
        trig.setAttribute('aria-expanded', String(!list.hidden));
        /* SDS Dropdown *Active* (2026-12-02, *"check if this is sds"*): the
           open trigger takes `border-neutralBlue-active`, squares its bottom
           corners onto the menu and turns its chevron — `.folder-filter--open`,
           which this host never set. */
        const wrap = trig.closest('.folder-filter');
        if (wrap) { wrap.classList.toggle('folder-filter--open', !list.hidden); }
      }
      return;
    }
    const opt = t.closest('[data-cb-set]');
    if (opt) {
      const key = opt.dataset.cbSet;
      st[key] = opt.dataset.value;
      render(); return;
    }
    document.querySelectorAll('[data-cb-select-list]').forEach(l => { l.hidden = true; });
    document.querySelectorAll('.asg-card .folder-filter--open').forEach(w => w.classList.remove('folder-filter--open'));

    const rm = t.closest('[data-asg-remove]');
    if (rm && !(rm.dataset.asgRemove === 'course' && coursesFixed())) {
      const list = rm.dataset.asgRemove === 'course' ? st.courseIds : st.segmentIds;
      const i = list.indexOf(rm.dataset.id);
      if (i > -1) { list.splice(i, 1); }
      render();
      return;
    }
    const act = t.closest('[data-asg-act]');
    if (!act) { return; }
    const a = act.dataset.asgAct;
    /* *Add courses* OPENS `GLB-30`, THE COURSE-CARD PANEL (owner call
       2026-12-02: *"add courses will open the course panel with course cards
       that we already have for prerequisite courses inside course settings"*)
       — `CRS-03`'s `openPrereqPicker`, same mode, same multi-pick, the chips
       become the selection. */
    if (a === 'add-course') {
      if (!window.LMSAddToCourse) { pick('course', act); return; }
      LMSAddToCourse.open({
        mode: 'pick',
        /* A TABLE, NOT CARDS (owner call 2026-12-07: *"use table grid of
           courses here instead of cards for better functionality support"*) —
           `GLB-30`'s `view: 'table'`, with select-all and row toggle. */
        view: 'table',
        /* Published courses only (owner call 2026-12-07). */
        publishedOnly: true,
        title: 'Add courses',
        meta: 'Each learner gets a separate enrolment for each course',
        /* ADDED COURSES ARE LEFT OUT, NOT TICKED (owner call 2026-12-08:
           *"when i have already added any courses in previous session remove
           them from this list in the next session, dont show them in selected
           state again"*). The picker adds to the rule; a course comes off it
           with its pill's ✕. */
        selected: [],
        exclude: st.courseIds.slice(),
        onPick: ids => { ids.forEach(id => { if (!st.courseIds.includes(id)) { st.courseIds.push(id); } }); render(); },
      });
      return;
    }
    /* *Next* drops the activate-only end-date stop, so an admin sent back by
       *Save and Activate* can still reach *Save changes* without moving it. */
    if (a === 'next') { st.activating = false; if (gate(st.step)) { go(st.step + 1); } return; }
    if (a === 'back') { go(st.step - 1); return; }
    if (a === 'save') { save(true); return; }
    if (a === 'save-edit') { saveEdit(); return; }
    if (a === 'save-edit-more') {
      LMSMenu.open(act, [{ value: 'keep', label: 'Save changes' }], v => { if (v === 'keep') { saveEdit(false); } });
      return;
    }
    if (a === 'save-more') {
      /* *Save as draft* (2026-12-07) replaces *Save as Inactive*: a rule that
         was saved but never switched on is a draft, not an inactive rule. */
      LMSMenu.open(act, [{ value: 'draft', label: 'Save as draft' }], v => { if (v === 'draft') { save(false); } });
      return;
    }
    if (a === 'more') {
      /* *SAVE AS DRAFT* ON THE FIRST PAGE TOO (2026-12-07). The caret that
         holds it exists only on the last page, and *Next* is gated, so a draft
         that could be saved only from there would have to be half finished
         first. Before it, it sits in the kebab, above *Discard*; on the last page
         the caret has it and the kebab does not repeat it. */
      const early = !isEdit() && st.step < LAST;
      LMSMenu.open(act, (early ? [{ value: 'draft', label: 'Save as draft' }, { separator: true }] : []).concat(
        [{ value: 'discard', label: isEdit() || isDraft() ? 'Discard Changes' : 'Discard', danger: true }]),
        v => { if (v === 'discard') { discard(); } if (v === 'draft') { save(false); } });
      return;
    }
    if (a === 'close') { discard(); return; }
  });

  /* ---- Panel ---------------------------------------------------------------- */
  const BACK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  function mount() {
    if (dom) { return; }
    const panel = document.createElement('aside');
    panel.className = 'overlay-panel overlay-panel--full asg-panel';
    panel.id = 'asgPanel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'asgPanelTitle');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <header class="fp-head">
        <button class="cb-icon-btn" type="button" data-asg-act="close" aria-label="Back" data-tooltip="Back">${BACK}</button>
        <h2 class="fp-head__title" id="asgPanelTitle">Create Rule</h2>
        <span id="asgPanelStatus"></span>
        <div class="fp-head__actions" id="asgPanelActs"></div>
      </header>
      <div class="fp-body" id="asgPanelBody">
        <div class="sds-grid asg-wiz__grid">
          <div class="asg-wiz__col" id="asgStepper"></div>
          <div class="asg-wiz__col" id="asgStep"></div>
        </div>
      </div>`;
    document.body.appendChild(panel);
    dom = { panel, body: panel.querySelector('#asgPanelBody') };
  }
  /* A draft compares every field: all of them are open on it. */
  const draftSnap = o => JSON.stringify(Object.assign({}, o, { step: 0, tried: {} }));
  const isDirty = () => (isEdit()
    ? !!(st && editableSnap(st) !== original)
    : isDraft() ? !!(st && draftSnap(st) !== original)
    : !!(st && (st.name || st.description || st.segmentIds.length
      || st.courseIds.join() !== (cfg.courseIds || []).join())));
  /* DISCARD — the kebab's one entry, and what the back chevron does. Asks only
     when there is something to lose. */
  function discard() {
    if (!isDirty()) { close(); return; }
    LMSConfirm.open({
      title: isEdit() || isDraft() ? 'Discard Changes?' : 'Discard This Rule?',
      body: isEdit() || isDraft()
        ? `Your edits are lost. The ${isDraft() ? 'draft' : 'rule'} stays as it was.`
        /* Copy rewrite (owner call 2026-12-08: *"write better copy"*): the
           outcome first, then the way to keep the work — *Save as draft* is
           in the kebab and the save caret. The button stays *Discard* (owner
           call 2026-12-08: *"this only 'Discard'"*), over copy rule B's
           object-in-the-label default. */
        : 'Everything you entered will be lost. To finish it later, save it as a draft instead.',
      confirmLabel: 'Discard',
      /* *SAVE AS DRAFT* IN PLACE OF CANCEL for a new rule (owner call
         2026-12-08: *"make this save as draft"*) — the body offers it, so the
         dialog does it. The X and Escape still just close the dialog. */
      cancelLabel: isEdit() || isDraft() ? undefined : 'Save as draft',
      onCancel: why => { if (why === 'cancel' && !isEdit() && !isDraft()) { save(false); } },
      over: true,
      onConfirm: close,
    });
  }
  function open(o) {
    cfg = Object.assign({}, o || {});
    if (cfg.rule && cfg.rule.status === 'draft') { cfg.draft = cfg.rule; cfg.rule = null; }
    mount();
    st = cfg.draft ? fromRule(cfg.draft) : cfg.rule ? fromRule(cfg.rule) : (cfg.prefill ? cloneOf(cfg.prefill) : fresh());
    /* A host's courses (`CRS-10`'s *Assign via rule*) seed a new rule. */
    if (!cfg.draft && !cfg.rule && !cfg.prefill && Array.isArray(cfg.courseIds)) { st.courseIds = cfg.courseIds.slice(); }
    original = isDraft() ? draftSnap(st) : editableSnap(st);
    render();
    dom.body.scrollTop = 0;
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('has-fp-open');
    requestAnimationFrame(() => { const f = dom.panel.querySelector('[data-asg-in="name"]'); if (f) { f.focus(); } });
  }
  function close() {
    if (!dom) { return; }
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('has-fp-open');
    cfg = {};
  }
  /* Escape leaves — unless something on top of the panel is open, which
     takes the key itself. CAPTURE phase, so this looks before `DOM-99` and
     `GLB-19` close themselves on the same key: read afterwards, an Escape that
     closed a menu would find no menu and discard the rule as well. */
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !dom || !dom.panel.classList.contains('is-open')) { return; }
    const segs = $('asgSegList');
    if (segs && !segs.hidden) { closeSegList(); e.stopPropagation(); return; }
    if (!document.querySelector('.cf-modal, #atcPanel.is-open, .lmenu')) { discard(); }
  }, true);

  window.LMSRuleWizard = { open, close };
}());
