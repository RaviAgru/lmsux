/* =============================================================================
   `CRS-11` · Assign learners — the panel `CRS-10`'s **Assign learners** opens
   -----------------------------------------------------------------------------
   `[Figma qQgKJmYhSgDt0UUZdRoMWW 490-36449]`, owner call 2026-10-01.

   TWO STEPS, and the stepper is the whole of the navigation: **Select
   Employees**, then **Configuration**. Footer carries Back / Next / Assign — one
   decision per press, which is why the panel has a stepper rather than one long
   form with a save at the bottom.

   WHAT CAN BE ADDED: employees, and only employees. A user segment is a way of
   adding MANY at once (owner: *"Basically only employees can be added to the
   course, user segment is a way to add more employees at once"*), so picking one
   expands it into its people and the segment itself is never stored. That is the
   single most important rule in this file: everything downstream — the roster,
   the status column, the due date — is per employee, and a segment stored as a
   segment would be a second kind of row that none of it understands.

   THREE WAYS IN, AND THE ENTRY DECIDES THE STATE (owner call 2026-10-01: *"a
   better way would be to divide the options here itself"*). The host's button is
   a MENU — `LMSAssignUsers.menu(anchor, opts)` renders it, so every host gets
   the same three and none of them re-implements a branch:

     · **Search employees** (was *Search user segments* until 2026-12-01)    → the panel opens on step 1 with an empty
                                     search field and nothing added yet.
     · **Import via CSV**          → the FILE PICKER opens first; the panel then
                                     opens with the file's people listed and all
                                     of them ticked.
     · **From existing courses**   → the COURSE PICKER opens first; continuing
                                     opens the panel with everyone from those
                                     courses ticked.
     · **Assign via rule** (2026-12-07, opt-in, see `ruleEntry`) → `ASG-02`'s
                                     create rule panel with the host's courses
                                     fixed.

   🚩 THIS REPLACED a single *Assign users* button that opened an empty panel
   with a search box and an Import menu INSIDE it. Two things were wrong with
   that and the owner's shape fixes both: the admin had to choose how they were
   adding people after arriving rather than before, and step 1 opened on an empty
   state — a panel whose first screen is *nothing here yet* when there are
   twenty-four people it could have shown.

   So step 1 is now a LIST WITH CHECKBOXES rather than a search that appends to a
   table. Bulk selection is the point: *"user can bulk select employees there"*.
   The search field survives as a FILTER over that list, and a segment it matches
   appears above the list as a row that TICKS its members — the same capability
   as before, expressed as a selection rather than as an insertion.

   🚩 THE DIRECTORY IS THE ROSTER. There is no employee table in this preview —
   `lms.db`'s `hcm_employee` was only ever exported through `enrollment`, so the
   people this panel can offer are the twenty-four who appear on some course's
   roster. Real names, real departments, real ids; just not the whole company.
   Recorded in master reference §12.

   A COMPONENT, NOT A PAGE SECTION (owner call 2026-10-01: *"build this panel as
   a separate component since this will be used in course table as well while
   bulk selection and assigning users"*). It is opened with a LIST of courses,
   never one — `CRS-10` passes the record it is on, `CRS-01`'s bulk strip passes
   everything ticked — and the only thing that changes between the two is the
   line under the title and how many rosters the result is written to. The panel
   itself cannot tell the difference, which is the point: one place decides who
   is assigned and on what terms.

   Usage:
     LMSAssignUsers.open({
       courses: [{ id, title }],      // one or many
       existing: [employeeId],        // refused: already enrolled, so a no-op.
                                      // For several courses the host decides what
                                      // this means — the intersection is the safe
                                      // reading, since anyone outside it still
                                      // has a course to be added to.
       onAssign: (rows, courseIds) => {}
     })
   WHAT A HOST MUST LOAD, because this panel draws with them and does not carry
   them: `lms-dropdown.js` (`GLB-23`, the Priority field), `lms-empty-state.js`
   (`DOM-132`), `lms-people.js`, `lms-toast.js`, and the `_roster`, `_courses`
   and `_segments` seeds. A missing one degrades rather than throws — the
   dropdown simply does not render — which is exactly the failure mode that is
   hard to see, so it is listed here.

   `onAssign` receives roster-shaped rows — the same shape `_roster.seed.js`
   exports — plus the ids they are for, so a host assigning to five courses
   writes the same five rows to each without this panel knowing how it stores
   them. `courseId` / `courseTitle` are still accepted as the single-course
   shorthand.
   ========================================================================== */
window.LMSAssignUsers = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The signed-in admin. `OBJ-01` keeps the same constant for the same reason —
     the preview has no session, so one name stands for *you* everywhere a record
     has to say who acted. */
  /* 🚩 WAS A HARD-CODED *Maya Rao* (fixed 2026-10-01). The global header, this
     stamp and the space panel's member list each named a different person as the
     signed-in user, and this was the one that SHOWED: assign a course and the
     roster credited somebody else. `LMS_ME` in `lms-nav.js` is the one
     definition now; the literal stays only as a fallback for a host that somehow
     loads this module without the nav. */
  const ACTOR = window.LMS_ME || { name: 'Priya Sharma' };

  const ICON = {
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>',
    caret: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    /* `GLB-18`'s filled glyph — the alert's icon is solid, unlike the hairline
       `info` above it that marks a field's tooltip. */
    infoFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v6M12 7.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>',
    trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>',
    people: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 8.5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-2-4.5"/></svg>',
    /* The three glyphs the search route needs (2026-10-07). `people` above is the
       16px one the footer uses; `segment` and `dept` are the 18px marks a result
       row carries in place of an avatar, so a group and a person are told apart
       before either is read. */
    segment: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16.5 6.4a3.2 3.2 0 0 1 0 6.2M17.5 14.2a5.5 5.5 0 0 1 3.2 4.8"/></svg>',
    dept: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V6.5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 13 6.5V20"/><path d="M13 11h5.5A1.5 1.5 0 0 1 20 12.5V20"/><path d="M2.5 20h19"/><path d="M7 8.5h3M7 12h3M7 15.5h3M16 14.5h1M16 17.5h1"/></svg>',
    chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    tick: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12 9 17 20 6"/></svg>',
  };

  /* `GLB-16` on the label, not a line under it (owner call 2026-10-01: *"move
     these subtexts to info hover tooltips"*). Step 2 is two fields; a sentence
     under each label doubled the step's height to explain controls whose own
     labels already name them. Same markup as the builder's `infoDot`. */
  function infoDot(text) {
    return `<span class="lms-info-dot" tabindex="0" role="note"
                  aria-label="${esc(text)}" data-tooltip="${esc(text)}">${ICON.info}</span>`;
  }

  /* ---- The people this preview actually has --------------------------------
     Keyed and de-duplicated across every course's roster — the same person is on
     three courses and is one row here. Sorted by name because this list is read,
     not ranked. */
  let DIR = null;
  /* 🚩 THE EMPLOYEE CODE IS DERIVED, NOT STORED (owner call 2026-10-04: *"add
     employee code as a grey subtext. keep the format EMPXXXXX"*).
     ---------------------------------------------------------------------------
     `hcm_employee` in `LMS Data/schema.sql` has `id`, `full_name`, `email`,
     role, department, location, manager, hire date, status — and NO employee
     code. The HCM certainly has one; this schema does not carry it, so the
     format the owner asked for is built from the id's own number: `emp_001`
     becomes `EMP00001`, five digits, stable for a given person.
     It is a DISPLAY value and nothing reads it back — a code typed into a search
     box will not match, because the search looks at names and departments.
     §12.163 records the gap. */
  const empCode = id => (window.LMSPeople && LMSPeople.code
    ? LMSPeople.code(id)
    : `EMP${String(id || '').replace(/\D/g, '').padStart(5, '0')}`);

  function directory() {
    if (DIR) { return DIR; }
    const seen = new Map();
    Object.values(window.LMS_COURSE_ROSTER || {}).forEach(list => (list || []).forEach(r => {
      if (!seen.has(r.employeeId)) {
        seen.set(r.employeeId, {
          id: r.employeeId, name: r.name, department: r.department, code: empCode(r.employeeId),
        });
      }
    }));
    /* 🚩 PLUS THE HCM PEOPLE ON NO ROSTER (2026-12-01, `_employees.seed.js`).
       The directory was ONLY the roster people, so a course carrying all of
       them left nobody to assign and every segment reading *N already
       assigned*. The seed's people also carry the attributes segment
       definitions are written in — see `segmentMembers`. */
    (window.LMS_EMPLOYEES || []).forEach(p => {
      const have = seen.get(p.id);
      seen.set(p.id, Object.assign({ code: empCode(p.id) }, p, have ? { name: have.name } : {}));
    });
    DIR = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
    return DIR;
  }

  /* ---- Segments, and who is in them ----------------------------------------
     🚩 `_segments.seed.js` carries a `userCount` from the HCM and NO member
     list — the two have never been joined in this preview. So membership is
     RESOLVED from the segment's own `definition` against the directory, and only
     where the definition says something this data can answer:

       `Department = X` / `Department in (A, B)` → that department
       *past-due mandatory enrolment*            → computed from the rosters

     Everything else resolves to nobody, and the row SAYS so rather than being
     hidden: a segment an admin can see in the HCM and not here is a question
     worth them asking, where a missing row is just a list that looks short. */
  /* 🚩 EVERY CLAUSE THE TEN DEFINITIONS USE (2026-12-01). Only `Department`
     and the past-due rule resolved before; everything else returned nobody,
     which is how seven of ten segments read *0 employees*. A definition is
     clauses joined by `·`, and ALL must hold. A clause this table cannot read
     still resolves to nobody — the row says so rather than guessing. */
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const CLAUSES = [
    [/^Department\s*=\s*(.+)$/i,       (e, m) => same(e.department, m[1])],
    [/^Department\s+in\s*\(([^)]+)\)$/i, (e, m) => m[1].split(',').some(v => same(e.department, v))],
    [/^Country\s*=\s*(.+)$/i,          (e, m) => same(e.country, m[1])],
    [/^Region\s*=\s*(.+)$/i,           (e, m) => same(e.region, m[1])],
    [/^Role\s*=\s*(.+)$/i,             (e, m) => same(e.role, m[1])],
    [/^Job family\s*=\s*(.+)$/i,       (e, m) => same(e.jobFamily, m[1])],
    [/^Employment type\s*=\s*(.+)$/i,  (e, m) => same(e.employmentType, m[1])],
    [/^Has direct reports\s*=\s*Yes$/i, e => !!e.managesTeam],
    [/^Tenure\s*<\s*(\d+)\s*days$/i,   (e, m) => !!e.joinedAt
      && (Date.now() - new Date(e.joinedAt).getTime()) / 864e5 < Number(m[1])],
    [/^Skill gap:\s*(.+?)\s*<\s*L\d+$/i, (e, m) => (e.gaps || []).some(g => same(g, m[1]))],
  ];

  function segmentMembers(seg) {
    const def = String(seg.definition || '');
    if (/past-due|overdue/i.test(def)) {
      const late = new Set();
      const now = new Date();
      Object.values(window.LMS_COURSE_ROSTER || {}).forEach(rows => (rows || []).forEach(r => {
        if (r.dueAt && new Date(r.dueAt) < now && r.status !== 'completed' && r.status !== 'waived') {
          late.add(r.employeeId);
        }
      }));
      return directory().filter(e => late.has(e.id));
    }
    const tests = def.split('·').map(c => c.trim()).filter(Boolean).map(c => {
      for (const [re, fn] of CLAUSES) { const m = c.match(re); if (m) { return e => fn(e, m); } }
      return null;
    });
    if (!tests.length || tests.some(t => !t)) { return []; }
    return directory().filter(e => tests.every(t => t(e)));
  }

  function segments() {
    return (window.LMS_SEGMENTS || []).map(s => Object.assign({}, s, { members: segmentMembers(s) }));
  }

  /* ---- State ---------------------------------------------------------------
     One object, rebuilt on every `open` — a panel that remembered the last
     course's selection would be a panel that assigns the wrong people. */
  let st = null;
  let el = null;

  function chrome() {
    if (el) { return el; }
    const wrap = document.createElement('div');
    wrap.className = 'au-chrome';
    wrap.innerHTML = `
      <div class="csp-backdrop" data-au="back"></div>
      <aside class="overlay-panel lo-panel lo-panel--medium au-panel" data-au="panel"
             aria-label="Assign learners" aria-hidden="true">
        <div class="lo-panel__head au-head">
          ${/* 🚩 BACK BELONGS TO THE SECOND STEP, NOT THE FIRST (owner call
               2026-10-04: *"there should not be back in this panel since this is
               the first step. When you click on continue, in this scenario, the
               next assign users panel should have back to come back to this
               panel"*).
               -------------------------------------------------------------
               The arrow had been on the course picker since that panel was
               built, from a time when the picker was a detour from inside step 1
               — and it moved to the FRONT of the flow on 2026-10-01 without the
               arrow moving with it. So the first screen of the flow offered to
               go back to nothing, and the screen you actually wanted to return
               from had no way out but Close, which throws the picked courses
               away. Hidden by default: this panel is the first step for the
               other two menu entries, and only the course route puts anything
               behind it. */''}
          <button class="cb-icon-btn au-back" type="button" data-au="step-back" aria-label="Back"
                  data-tooltip="Back to courses" hidden
                  style="border:none;background:none;flex:none">${ICON.back}</button>
          <span class="au-head__id">
            <h2 class="lo-panel__title" data-au="title">Assign Learners</h2>
            <span class="au-head__sub" data-au="sub"></span>
          </span>
          <button class="cb-icon-btn" type="button" data-au="close" aria-label="Close"
                  style="border:none;background:none;flex:none">${ICON.close}</button>
        </div>
        <div class="lo-panel__body au-body" data-au="body"></div>
        <div class="lo-panel__foot au-foot" data-au="foot"></div>
      </aside>

      ${/* THE COURSE PICKER SITS OVER THE PANEL, not beside it (owner call:
           *"it opens the course list panel on top of this panel with a back
           button"*). Its own aside rather than a swapped body, so the selection
           underneath survives — an import that discarded what you had already
           chosen would be a trap, and the Back button promises it does not. */''}
      <aside class="overlay-panel lo-panel lo-panel--medium au-panel au-panel--over" data-au="imp"
             aria-label="Import from courses" aria-hidden="true">
        <div class="lo-panel__head au-head">
          ${/* NO BACK — this panel IS the first step (owner call 2026-10-04).
               See the note on the assign panel's head, which is where the arrow
               went. */''}
          ${/* 🚩 NO SUBTITLE (owner call 2026-10-04: *"remove this text since now
               we will have explaination banner"*). It read *Everyone assigned to
               the courses you pick* — accurate, and now the first of two
               explanations stacked three lines apart, with the banner saying the
               same thing and then the part that matters. One of them had to go,
               and the head's version is the one that could not say WHY. */''}
          <span class="au-head__id">
            <h2 class="lo-panel__title" data-au="imp-title">Import from courses</h2>
          </span>
          <button class="cb-icon-btn" type="button" data-au="imp-close" aria-label="Close"
                  style="border:none;background:none;flex:none">${ICON.close}</button>
        </div>
        <div class="lo-panel__body au-body" data-au="imp-body"></div>
        <div class="lo-panel__foot au-foot" data-au="imp-foot"></div>
      </aside>

      ${/* 🚩 THE SELECTED LIST, OVER THE CONFIGURE STEP (owner call 2026-11-13:
           *"on clicking open a panel of list of employees"*).
           -------------------------------------------------------------------
           **OVER, not instead of** — the import panel's own arrangement, and for
           its reason: this is a LOOK at what step 1 settled, taken in the middle
           of configuring it, and a route that replaced the body would make
           checking the list cost the admin their place in the form.
           🚩 **READ-ONLY, DELIBERATELY.** Striking people off here would make a
           second, quieter selection surface — one where the segments and
           departments step 1 was assembled from cannot be seen, so *Operations,
           except three* becomes a thing the admin cannot read back or reproduce.
           That is `drillHtml`'s own argument, and Back to step 1 is the way to
           change who is on the list.
           🚩 **NO FOOT.** A panel that decides nothing has nothing to commit; the
           X is the whole of its contract. */''}
      <aside class="overlay-panel lo-panel lo-panel--medium au-panel au-panel--over" data-au="sel"
             aria-label="Selected employees" aria-hidden="true">
        <div class="lo-panel__head au-head">
          <span class="au-head__id">
            <h2 class="lo-panel__title">Selected employees</h2>
            <span class="au-head__sub" data-au="sel-sub"></span>
          </span>
          <button class="cb-icon-btn" type="button" data-au="sel-close" aria-label="Close"
                  style="border:none;background:none;flex:none">${ICON.close}</button>
        </div>
        <div class="lo-panel__body au-body" data-au="sel-body"></div>
      </aside>

      ${/* `DOM-73`'s PANEL, not a popover (owner call 2026-10-01: *"should open
           the filter panel like in the other tables and not a floating filter
           menu"*). The popover was the smaller build and it was the wrong one:
           every other table in this product filters through this exact shell, so
           a floating menu here made filtering look like a different feature
           depending on which table you were standing in. Markup and classes are
           `CRS-01`'s. It stacks over the assign panel, which is why it carries
           its own backdrop. */''}
      <div class="csp-backdrop" data-au="filter-back"></div>
      <aside class="overlay-panel au-filter-panel" data-au="filter" aria-label="Filter employees" aria-hidden="true">
        <div class="filter-panel__head">
          <div class="filter-panel__title">Filters</div>
          <button class="course-listing__icon-btn" type="button" data-au="filter-close" aria-label="Close filter"
                  style="border:none;background:none">${ICON.close}</button>
        </div>
        <div class="filter-panel__body" data-au="filter-body"></div>
        <div class="filter-panel__footer">
          <button class="btn-clear-filters" type="button" data-au-act="filters-clear">Clear all</button>
          <div class="filter-panel__footer-actions">
            <button class="cf-btn cf-btn--primary" type="button" data-au-act="filters-apply">Apply filters</button>
          </div>
        </div>
      </aside>

      <input type="file" accept=".csv,text/csv" hidden data-au="csv">`;
    document.body.appendChild(wrap);
    const q = k => wrap.querySelector(`[data-au="${k}"]`);
    el = { wrap, back: q('back'), panel: q('panel'), title: q('title'), sub: q('sub'),
           stepBack: q('step-back'),
           body: q('body'), foot: q('foot'), imp: q('imp'), impBody: q('imp-body'),
           impFoot: q('imp-foot'), csv: q('csv'),
           sel: q('sel'), selBody: q('sel-body'), selSub: q('sel-sub'),
           filter: q('filter'), filterBack: q('filter-back'), filterBody: q('filter-body') };
    bind();
    return el;
  }

  /* ---- Step 1 --------------------------------------------------------------- */

  /* The people step 1 lists: the imported set when there is one, the whole
     directory otherwise, minus nobody — already-enrolled people are SHOWN and
     disabled rather than hidden, so *"why is Maya not here?"* has an answer on
     screen. */
  function pool() {
    const ids = st.pool;
    return ids ? ids.map(id => directory().find(e => e.id === id)).filter(Boolean) : directory();
  }

  function visible() {
    const q = st.find.trim().toLowerCase();
    return pool()
      .filter(passesFilters)
      .filter(e => !st.regOf || !st.regShow.size || st.regShow.has(st.regOf[e.id]))
      .filter(e => !q || e.name.toLowerCase().includes(q)
        || (e.department || '').toLowerCase().includes(q))
      /* 🚩 ALREADY-ASSIGNED PEOPLE SINK TO THE END (owner call 2026-10-04:
         *"everyone who is already assigned should be at the end of the list"*),
         which is the rule `DOM-100` already follows for objects already in a
         course and `GLB-30` for courses that already hold one — three pickers,
         one behaviour.
         The reason is the one that made those two: a row you cannot tick is
         furniture, and interleaving it with the rows you can turns a list of
         twenty-four choices into a list of twenty-four things to read first.
         `CRS-10`'s roster has nine people on this course, and they were landing
         on page 1 above everyone selectable.
         🚩 SORTED HERE AND NOT IN THE TEMPLATE, so PAGING follows: sinking them
         only at render would leave page 1 full of disabled rows and the people
         you came for on page 3.
         `sort` is stable in every engine this runs on, so the directory's own
         order survives inside each group — this moves the taken rows down and
         changes nothing else. */
      .sort((a, b) => (st.existing.has(a.id) ? 1 : 0) - (st.existing.has(b.id) ? 1 : 0));
  }

  function selectable(list) { return list.filter(e => !st.existing.has(e.id)); }

  /* ===========================================================================
     SEARCH-AND-ADD (owner call 2026-10-07)
     ---------------------------------------------------------------------------
     *"in search employees scenario, we cannot show the full employee list
     upfront, user can search by employee, user segment, department and when they
     click on any result it gets added to the list. so on the left of search bar
     have a drop down with these options… other than single employees, user
     segments and departments will be clickable so that user can go inside and
     see all the employees"*.

     WHY THE WHOLE LIST HAD TO GO. The step opened on every person in the
     company and asked the admin to find theirs in it — which works at the 24
     rows this preview seeds and not at the 24,000 a tenant has. A directory is
     not a list to read; it is a thing to ask questions of.

     🚩 A SEGMENT IS KEPT AS A SEGMENT, not expanded into its people on the way
     in. That is what makes it *clickable to go inside*: the row stays one row
     saying *Engineering · 8 employees*, and drilling in shows who that is. It
     also keeps the admin's own sentence intact — they chose a department, and a
     list of eight names no longer says that. The people are resolved at the
     edges (`syncSel`, and therefore step 2 and `commit`), so everything
     downstream still receives a flat set of employee ids and is untouched.

     🚩 THE IMPORT ROUTES ARE UNAFFECTED. `st.pool` means the list was decided
     upstream — a CSV or a set of courses — so there is nothing to search FOR and
     the old table still renders. The same condition that already withholds the
     filters withholds this.
     ========================================================================= */
  /* 🚩 THE SEARCH ROUTE IS USER-SEGMENT ONLY (owner call 2026-11-11), and the
     scope dropdown went with it. It offered three things to search for —
     employee name, user segment, department — and a control that only ever has
     one answer is a question the admin has to answer anyway. With one scope the
     field can say what it wants in its own placeholder, which is one fewer
     control and one fewer decision before the first keystroke.
     🚩 `kind` IS STILL CARRIED on every picked entry, and `entryMembers`,
     `entryLabel` and the drill-in still read it. Nothing downstream was
     narrowed to segments: the resolution to a flat set of employee ids is
     unchanged, and a second scope is an addition here rather than a reversal. */

  /* Departments are DERIVED from the directory, never a list to maintain: a
     department exists here exactly when somebody is in it. */
  function departments() {
    const seen = new Map();
    directory().forEach(e => {
      const d = (e.department || '').trim();
      if (!d) { return; }
      if (!seen.has(d)) { seen.set(d, []); }
      seen.get(d).push(e);
    });
    return [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, members]) => ({ id: `dept:${name}`, name, members }));
  }

  /* The employees an entry stands for. One for a person, the resolved set for
     the other two. */
  function entryMembers(entry) {
    if (!entry) { return []; }
    if (entry.kind === 'employee') {
      const hit = directory().find(e => e.id === entry.id);
      return hit ? [hit] : [];
    }
    if (entry.kind === 'segment') {
      const seg = segments().find(x => x.id === entry.id);
      return seg ? seg.members : [];
    }
    const dept = departments().find(d => d.id === entry.id);
    return dept ? dept.members : [];
  }

  const entryKey = e => `${e.kind}:${e.id}`;
  const isPicked = (kind, id) => st.picked.some(p => p.kind === kind && p.id === id);

  /* 🚩 `st.sel` STAYS THE FLAT SET OF EMPLOYEE IDS it has always been, and is
     rebuilt from `picked` on every change rather than maintained alongside it.
     Step 2, the footer count and `commit` all read it and none of them had to
     learn what a segment is. Already-assigned people are dropped here, at the
     one gate, so a department carrying four of them adds four fewer than its
     badge says — which is correct, and is why the badge counts members while
     the footer counts what will actually be written. */
  function syncSel() {
    const out = new Set();
    st.picked.forEach(p => entryMembers(p).forEach(e => {
      if (!st.existing.has(e.id)) { out.add(e.id); }
    }));
    st.sel = out;
  }

  function addEntry(kind, id) {
    if (isPicked(kind, id)) { return; }
    st.picked.push({ kind, id });
    syncSel();
    /* The query is cleared on every add. The alternative — leaving it — reopens
       the same result list with one row missing, which reads as the click having
       failed. */
    st.find = '';
    st.page = 1;
  }

  function removeEntry(kind, id) {
    st.picked = st.picked.filter(p => !(p.kind === kind && p.id === id));
    syncSel();
    st.page = 1;
  }

  /* What a query returns. Nothing at all for an empty query — that is the whole
     point of the change.
     🚩 A GROUP IS ADDABLE EVEN WHEN SOME OF ITS MEMBERS ALREADY HAVE THE
     COURSE, which is why no `taken` flag is set here: *Engineering* is the
     right answer even when three of its eight are enrolled, and the row says
     so. The already-assigned are dropped at `syncSel`, the one gate — which is
     why a group's badge counts members while the foot counts what will be
     written. */
  function searchResults() {
    const q = st.find.trim().toLowerCase();
    if (!q) { return []; }
    const take = 8;        // a typeahead, not a page: enough to choose from
    if (st.scope === 'employee') {
      return directory()
        .filter(e => e.name.toLowerCase().includes(q) || String(e.code || '').toLowerCase().includes(q))
        .map(e => ({ kind: 'employee', id: e.id, name: e.name,
                     sub: [e.code, e.department].filter(Boolean).join(' · '),
                     taken: st.existing.has(e.id) }))
        .slice(0, take);
    }
    return segments()
      .filter(sg => sg.name.toLowerCase().includes(q))
      .map(sg => ({ kind: 'segment', id: sg.id, name: sg.name,
                    sub: sg.definition || '', count: sg.members.length }))
      .slice(0, take);
  }

  const entryLabel = p => {
    if (p.kind === 'employee') {
      const hit = directory().find(e => e.id === p.id);
      return hit ? hit.name : p.id;
    }
    if (p.kind === 'segment') {
      const seg = (window.LMS_SEGMENTS || []).find(x => x.id === p.id);
      return seg ? seg.name : p.id;
    }
    return String(p.id).replace(/^dept:/, '');
  };

  /* ---- Paging ----------------------------------------------------------------
     `DOM-71`'s row, because this IS a table (owner call 2026-10-01: *"this is a
     actual table so it should have the pagination as well with count and page
     navigator"*) — `.pagination`, `.page-btn` and the same count sentence every
     listing prints, so a reader who has used one has used this.
     🚩 SELECT-ALL AND THE BULK COUNT STAY PAGE-SCOPED. "All visible" means the
     rows on screen, which is what the box is next to; a head box that silently
     ticked ninety people across nine pages would be the worst control in the
     product. The strip says `12/15` of THIS page, and the panel's own total is
     on the Assign button at the end. */
  const totalPages = () => Math.max(1, Math.ceil(visible().length / st.pageSize));

  function paged() {
    const start = (st.page - 1) * st.pageSize;
    return visible().slice(start, start + st.pageSize);
  }

  function pageWindow() {
    const total = totalPages();
    if (total <= 7) { return Array.from({ length: total }, (_, i) => i + 1); }
    const out = [1];
    const from = Math.max(2, st.page - 1);
    const to = Math.min(total - 1, st.page + 1);
    if (from > 2) { out.push('…'); }
    for (let p = from; p <= to; p += 1) { out.push(p); }
    if (to < total - 1) { out.push('…'); }
    out.push(total);
    return out;
  }

  function paginationHtml() {
    const total = visible().length;
    const from = total === 0 ? 0 : (st.page - 1) * st.pageSize + 1;
    const to = Math.min(st.page * st.pageSize, total);
    const PREV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
    const NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
    return `
      <div class="pagination au-pagination">
        <div>${total === 0 ? '0 records' : `${from}–${to} of ${total} records`}</div>
        <nav class="pages" aria-label="Pagination">
          <button class="page-btn page-btn--arrow" type="button" data-au-page="prev"
                  ${st.page <= 1 ? 'disabled' : ''} aria-label="Previous page">${PREV}</button>
          ${pageWindow().map(p => p === '…'
            ? '<span class="page-ellipsis">…</span>'
            : `<button class="page-btn${p === st.page ? ' is-active' : ''}" type="button" data-au-page="${p}">${p}</button>`).join('')}
          <button class="page-btn page-btn--arrow" type="button" data-au-page="next"
                  ${st.page >= totalPages() ? 'disabled' : ''} aria-label="Next page">${NEXT}</button>
        </nav>
        <div class="show-per-page">
          <select data-au-size aria-label="Rows per page">
            ${[10, 25, 50].map(n => `<option ${n === st.pageSize ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
          <span>per page</span>
        </div>
      </div>`;
  }

  /* The course or courses a person arrived from. First one named, the rest
     counted — a cell listing three titles at 13px wraps to four lines and turns
     every row into a paragraph. The tooltip carries them all, which is the same
     bargain the Category and Audience columns make elsewhere. */
  function fromCell(id) {
    const list = (fromCourses && fromCourses[id]) || [];
    if (!list.length) { return '<span class="course-table__empty-cell">—</span>'; }
    return `<span class="au-from" data-tooltip="${esc(list.join(' · '))}">${esc(list[0])}${
      list.length > 1 ? ` <span class="sds-badge sds-badge--neutral sds-badge--compact">+${list.length - 1}</span>` : ''}</span>`;
  }

  /* --- Auto-maintain (owner call 2026-11-11) --------------------------------
     *"have a toggle banner on top for auto maintaining these user segments…
     if this auto maintain toggle is off, this modal will take a current
     snapshot of all the employees in the added segments and assign courses to
     them only. If the toggle is on, the assignees will be updated after every
     particular period of time to sync with the added segments on a daily
     basis."*

     🚩 THIS IS THE ONE THING THE PICKED LIST CANNOT SAY FOR ITSELF. A user
     segment is usually a RULE, not a list — *All new joiners (0–90 days)* is a
     different set of people next month by design — so *Engineering — all ·
     9 employees* is true of today and silent about tomorrow. The admin has to
     choose which of the two they meant, and the choice is invisible afterwards
     in a way the count is not: a snapshot and a live sync look identical on the
     day they are made and differ on every day after.

     🚩 BLUE, NOT GREY (owner call: *"use a sds blue alert banner kind of
     banner"*). `--infoBlue` — the variant `GLB-45`'s older-version banner added
     — is the one that says *here is how this will behave*, and it is also the
     only alert in this panel, so the dialog argument that kept `--info` neutral
     grey does not apply.

     🚩 ON BY DEFAULT. The admin reached a segment by searching for it, and
     picking *All new joiners* to get the nine people who happen to be new
     joiners this morning is almost never what that sentence meant. The cost of
     the wrong default is opposite in the two directions and not symmetric: on
     when snapshot was wanted assigns a few extra people, off when sync was
     wanted silently stops assigning anyone and nothing on screen says so.

     🚩 UNDER THE *USER SEGMENTS* HEADING, AND ONLY ONCE THERE IS ONE (owner
     call 2026-11-11). It was above the search field, where it made a claim
     about segments before any had been chosen — an answer offered before its
     question, on the one screen whose job is to ask one. Rendered from
     `pickedHtml`, so the condition is the list being non-empty and no second
     test can drift out of step with it: the empty branch returns `DOM-132` and
     never reaches this.

     🚩 IT IS A STATEMENT, NOT A FILTER, so it does not touch `st.sel`, the foot
     count or `rows()`'s membership — those are *who is being assigned now*,
     which is the same set either way. It rides along on the written rows
     instead (`autoSync`, `fromSegments`), which is where a nightly job would
     read it. See §12 for what the preview does NOT decide: the schema column
     this lands in, and what happens to somebody who LEAVES a segment. */
  function autoNoteHtml() {
    const on = st.autoSync;
    return `
      ${/* 🚩 IT IS NOT AN ALERT ANY MORE (owner call 2026-11-12: *"we dont
           have alert banner with toggle in sds. use sds toggle with toggle on
           the left and put it in a light blue container. I need both text and
           subtext with the toggle"*).
           -------------------------------------------------------------------
           And the owner is right about the component: `[SDS: Alert]` is a
           NOTICE — something has happened, here is what and what to do — and
           every variant of it ends in a link or a dismiss, never in a control
           that changes the thing it is describing. This row is a SETTING. It
           was wearing the alert because the alert had the blue plate, which is
           borrowing a component for its paint.
           What it is instead: `[SDS: Toggle]` with **Label Position = Left**
           (the switch before its label, which that page gives as the settings
           -list placement) plus the helper line the Toggle page keeps as the
           optional second line. The blue is now what it always was — a plate
           under the row, not a component — so it is a container here with
           `bg/neutralBlue/light1` and no border and no `role="note"`: this
           announces nothing, it is a switch with a label. */''}
      <div class="au-auto">
        <button class="sds-toggle au-auto__switch" role="switch" type="button" data-au-auto
                aria-checked="${on ? 'true' : 'false'}"
                aria-labelledby="auAutoLabel" aria-describedby="auAutoNote"></button>
        ${/* 🚩 THE LABEL IS A LABEL NOW, not an alert title — `body/m/book` in
             the Toggle page's own colours, which darken to `text/neutral/title`
             when the switch is ON. A title at 500 next to a switch read as a
             heading over the row rather than as the thing the switch turns on
             and off. The sub-line keeps `body/s/book` in the label grey, which
             is the voice every other sub-line on this step uses
             (`.au-picked__sub` is directly beneath it). */''}
        <div class="au-auto__body">
          <p class="au-auto__label" id="auAutoLabel">Auto-maintain these User Assignments</p>
          <p class="au-auto__note" id="auAutoNote" data-au-auto-text>${autoNoteText(on)}</p>
        </div>
      </div>`;
  }

  /* 🚩 BOTH SENTENCES NAME THE SAME FUTURE PERSON, which is what makes the two
     states comparable at a glance — the admin is choosing what happens to
     somebody who is not here yet, and a pair of sentences about different
     things would leave them comparing nothing. */
  const autoNoteText = on => on
    ? 'Assignees are re-synced with these User Assignments daily. Anyone who joins one later is assigned automatically.'
    : 'A snapshot of who is in these User Assignments right now. Anyone who joins one later is not assigned.';

  /* --- Search by (owner call 2026-12-01) -------------------------------------
     Two scopes, one at a time. The values are the `kind` each scope adds, so a
     picked entry's kind and the scope it came from cannot disagree. */
  const SCOPES = [
    { value: 'employee', label: 'By employee' },
    { value: 'segment',  label: 'By User Assignment' },
  ];
  const SCOPE_PLACEHOLDER = {
    employee: 'Search for employees by name or code',
    segment:  'Search for User Assignments',
  };

  /* The EMPLOYEE scope's list is a table (owner: *"build the table
     accordingly"*) — the drill table's Employee · Department and the row's
     remove. No Status column: an already-assigned person is disabled in the
     results and never reaches this list, so it could only print dashes. A segment's list
     stays the rows above: a segment is one line with a count, a person is a
     record with attributes, and the table is the shape for records. */
  /* 🚩 THE ROW'S REMOVE IS A DELETE (TRASH) ICON, not an X (owner call
     2026-12-01: *"make this delete icon"*) — here and on the segment rows, so
     the two lists' remove reads the same. Tooltip stays *Remove*: it takes the
     entry off this list, it deletes nobody. */
  function pickedPeopleTableHtml() {
    const people = st.picked.map(p => directory().find(e => e.id === p.id)).filter(Boolean);
    return `
      <div class="au-table au-table--picked">
        <div class="course-table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="Employees added">
              <colgroup><col><col style="width:220px"><col style="width:48px"></colgroup>
              <thead><tr><th>Employee</th><th>Department</th><th aria-label="Remove"></th></tr></thead>
              <tbody>
                ${people.map(e => {
                  return `
                  <tr>
                    <td>${personCellHtml(e)}</td>
                    <td>${esc(e.department || '—')}</td>
                    <td><button class="sds-btn-icon au-picked__rm" type="button"
                                data-au-rm="employee:${esc(e.id)}"
                                aria-label="Remove ${esc(e.name)}" data-tooltip="Remove">${ICON.trash}</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  /* THE SEGMENT SCOPE'S LIST IS A TABLE TOO (owner call 2026-12-01: *"use the
     same table style layout for user segments as well like we have for
     employees, make already assigned as a separate column in it to show X/Y
     already assigned"*). User segment (the name still drills in) · Employees ·
     Already assigned as X/Y, where Y is the segment's members, then the trash.
     It replaces the `.au-picked__row` cards, which are no longer drawn. */
  function pickedSegmentsTableHtml() {
    return `
      <div class="au-table au-table--picked">
        <div class="course-table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="User Assignments added">
              <colgroup><col><col style="width:120px"><col style="width:160px"><col style="width:48px"></colgroup>
              <thead><tr><th>User Assignment</th><th>Employees</th><th>Already assigned</th><th aria-label="Remove"></th></tr></thead>
              <tbody>
                ${st.picked.map(p => {
                  const members = entryMembers(p);
                  const name = entryLabel(p);
                  const taken = members.filter(e => st.existing.has(e.id)).length;
                  return `
                  <tr>
                    <td>
                      <span class="au-seg-cell">
                        <span class="au-result__glyph">${p.kind === 'segment' ? ICON.segment : ICON.dept}</span>
                        <button class="au-picked__name sds-body-m-medium" type="button"
                                data-au-drill="${esc(p.kind)}:${esc(p.id)}"
                                aria-label="See the employees in ${esc(name)}">${esc(name)}</button>
                      </span>
                    </td>
                    <td>${members.length}</td>
                    <td>${taken}/${members.length}</td>
                    <td><button class="sds-btn-icon au-picked__rm" type="button"
                                data-au-rm="${esc(p.kind)}:${esc(p.id)}"
                                aria-label="Remove ${esc(name)}" data-tooltip="Remove">${ICON.trash}</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  /* Switching scope CLEARS the list — one type at a time — so with anything
     picked it asks first (owner: *"if user switches from by employee to by
     assignment, show a warning popup saying your current selection will be
     lost"*). Both directions: the loss is the same either way. Cancel puts the
     dropdown back by re-rendering from `st.scope`, which never moved. */
  function switchScope(next) {
    if (next === st.scope) { return; }
    const go = () => {
      st.scope = next;
      st.picked = [];
      st.find = '';
      st.page = 1;
      syncSel();
      render();
    };
    if (!st.picked.length) { go(); return; }
    const to = next === 'employee' ? 'employee' : 'User Assignment';
    const n = st.picked.length;
    const what = st.scope === 'employee'
      ? `${n} employee${n === 1 ? '' : 's'}`
      : `${n} User Assignment${n === 1 ? '' : 's'}`;
    LMSConfirm.open({
      title: `Search by ${to}?`,
      body: `Your current selection will be lost. The ${what} you added will be removed from this list.`,
      confirmLabel: 'Switch',
      over: true,              // opened from inside this panel (901)
      onConfirm: go,
      onCancel: () => render(),
    });
  }

  /* --- The search route's own step 1 ---------------------------------------
     Three surfaces in one: the search row, what a query returns, and the list
     being built. The drill-in replaces the last of the three rather than opening
     a second panel — it is the same list one level down, and a panel over a
     panel to read eight names is a door where a disclosure will do. */
  function searchStepHtml() {
    if (st.drill) { return drillHtml(); }
    const res = searchResults();
    const q = st.find.trim();
    return `
      ${stepperHtml(1)}
      ${ruleNoteHtml()}
      <div class="au-pick au-pick--search">
        ${/* 🚩 ONE FIELD, NO SCOPE (owner call 2026-11-11). The dropdown that
             sat on the left chose between employee, user segment and
             department; with user segments the only route, the field names its
             own subject in the placeholder and the row is the search box. */''}
        ${/* 🚩 THE SCOPE IS BACK, WITH TWO OPTIONS (owner call 2026-12-01).
             It decides what the field asks FOR, so it sits where the keystroke
             lands. One type at a time: switching with a list built asks first,
             because the list is cleared (`data-au-scope` in the change handler). */''}
        <div class="au-scope">
          ${window.LMSDropdown ? LMSDropdown.html({
            value: st.scope,
            options: SCOPES,
            placeholder: false,
            attrs: 'data-au-scope',
            ariaLabel: 'Search by',
          }) : ''}
        </div>
        <div class="au-search au-search--grow">
          ${ICON.search}
          <input class="au-search__input" type="search" data-au-find
                 placeholder="${esc(SCOPE_PLACEHOLDER[st.scope])}"
                 aria-label="${esc(SCOPE_PLACEHOLDER[st.scope])}"
                 autocomplete="off" value="${esc(st.find)}"
                 role="combobox" aria-expanded="${!!q}" aria-autocomplete="list">
        ${/* 🚩 THE RESULTS FLOAT, AND THEY LIVE INSIDE THIS ROW (owner call
             2026-10-07: *"this should be a floating search rather than in
             page"*).
             -------------------------------------------------------------
             In the flow they were a block that pushed *Added* down the panel by
             their own height, so every keystroke moved the list being built —
             and the one thing the admin is watching while they search is what
             they have collected so far. A typeahead overlays; it does not
             rearrange the page behind it.
             Inside the search row because that is the positioning context: a
             sibling after it would have to be placed against the panel body and
             would depend on the stepper's height, which is a magic number
             waiting to drift.
             🚩 ANCHORED TO THE SEARCH BOX, NOT THE ROW (owner call 2026-10-07:
             *"keep the width only till search box"*). It once spanned the scope
             dropdown beside it as well, which put a result list under a control
             that had not produced it. The dropdown is gone (2026-11-11) and the
             anchor stays on `.au-search`: the element the layer measures itself
             against should be the one it hangs from, so `left: 0; right: 0` are
             the field's own edges whatever else the row grows back. */''}
      ${q ? `
        <div class="au-results" role="listbox" aria-label="Search results">
          ${res.length ? res.map(r => {
            const already = isPicked(r.kind, r.id);
            const off = already || r.taken;
            return `
            <button class="au-result${off ? ' is-added' : ''}" type="button" role="option"
                    aria-selected="${already}" ${off ? 'disabled' : ''}
                    data-au-add="${esc(r.kind)}:${esc(r.id)}">
              <span class="au-result__mark">${r.kind === 'employee'
                ? `<span class="course-table__avatar course-table__avatar--32"><span class="course-table__avatar-initial">${
                     esc(r.name.charAt(0))}</span></span>`
                : `<span class="au-result__glyph">${r.kind === 'segment' ? ICON.segment : ICON.dept}</span>`}</span>
              <span class="au-result__text">
                <span class="au-result__name sds-body-m-medium">${esc(r.name)}</span>
                ${r.sub ? `<span class="au-result__sub sds-body-s-book">${esc(r.sub)}</span>` : ''}
              </span>
              ${r.kind === 'employee' ? '' : `<span class="sds-badge sds-badge--neutral sds-badge--compact">${
                r.count} employee${r.count === 1 ? '' : 's'}</span>`}
              ${already ? '<span class="au-result__added sds-body-s-book">Added</span>'
                : r.taken ? '<span class="au-result__added sds-body-s-book">Already assigned</span>' : ''}
            </button>`;
          }).join('')
          : `<p class="au-results__none sds-body-s-book">No ${st.scope === 'employee' ? 'employees' : 'User Assignments'} match “${esc(q)}”.</p>`}
        </div>` : ''}
        </div>
      </div>

      ${pickedHtml()}`;
  }

  /* The list being built. Empty until something is added — and it SAYS what to
     do rather than showing an empty table, because at this point the admin has
     an empty screen and a search box and nothing has told them the two are
     related. */
  function pickedHtml() {
    if (!st.picked.length) {
      /* 🚩 `DOM-132`, LIKE EVERY OTHER EMPTY STATE (owner call 2026-10-07:
         *"make this the empty state with illustration like other empty
         states"*). It was a bare sentence, which is what every empty state in
         this product used to be before the component existed — and this one sits
         on the largest blank area in the panel, where a single grey line reads
         as the step having failed to load.
         🚩 `search`, NOT `box`. The box says *there is nothing here*, which is
         true of a listing whose records have not been made yet and false here:
         the directory is full, and what is missing is a QUESTION. The search
         illustration is the one whose subject is looking something up, which is
         the instruction underneath it. No `action` — the control it would point
         at is the field directly above, already in view and already focused. */
      return `
        <div class="au-picked au-picked--empty">
          ${LMSEmptyState.html({
            illus: 'search',
            title: 'Nobody added yet',
            body: st.scope === 'employee'
              ? 'Search for an employee by name or code. Pick a result and they join the list.'
              : 'Search for a User Assignment. Pick a result and it joins the list.',
          })}
        </div>`;
    }
    return `
      <div class="au-picked">
        <div class="au-picked__head">
          ${/* 🚩 *User segments*, not *Added* (owner call 2026-11-11). *Added*
               described the ACT that put the rows there, which the admin has
               just performed and does not need told; with one kind of thing in
               the list the heading can name the thing instead, and the count
               beside it then counts something. */''}
          <span class="sds-body-m-medium">${st.scope === 'employee' ? 'Employees' : 'User Assignments'}</span>
          <span class="sds-badge sds-badge--neutral sds-badge--compact">${st.picked.length}</span>
          <span class="au-picked__spacer"></span>
          <button class="cf-btn--link au-picked__clear" type="button" data-au-act="picked-clear">Clear all</button>
        </div>
        ${/* 🚩 THE AUTO-MAINTAIN TOGGLE IS GONE (owner call 2026-11-27:
             *"remove this toggle from both course learner assignment and this
             ILT assignment panels"*) — one panel, so both hosts lose it.
             `autoNoteHtml` is kept unused for the record; `autoSync` now
             starts OFF, so an assignment is the snapshot it says it is and no
             hidden setting keeps re-syncing it. */''}
        ${st.scope === 'employee' ? pickedPeopleTableHtml() : pickedSegmentsTableHtml()}
        ${/* \u{1f6a9} NO COUNT LINE HERE (owner call 2026-10-07: *"remove this text, it
             is duplicate"*). It read *N employees will be assigned* over a foot
             already reading *N employees selected* — the same number from the
             same `st.sel.size`, twice on one step, which is one of them going
             stale in somebody's memory the moment they disagree. The foot keeps
             it: that is where the count sits beside the action it enables, and
             it is the shape the course picker's foot already has.
             The per-row sub-line stays — *4 employees · 2 already assigned* is
             about THAT entry, not a second total. */''}
      </div>`;
  }

  /* Inside a segment or a department. Read-only by design: this answers *who is
     in this*, and letting people be struck off here would make the row mean
     "the department, except three" — a thing the admin could not see from the
     list afterwards and could not reproduce next time. Remove the group and add
     the people instead. */
  /* ONE EMPLOYEE CELL, TWO SURFACES (2026-11-13). The drill table and the
     selected-list panel both print a person as a 32px face beside their name
     over their code, which is `GLB-34`'s *Avatar Horizontal with subtitle*. It
     was written out by hand in the drill; a second copy in the new panel is how
     the same employee ends up looking like two different people one panel apart.
     🚩 NOT `LMSPeople.cell(..., {sub})` ITSELF, and this is the gap worth
     recording: that path drops `.lms-people--lead`, which is the class the
     table's column gap and name truncation are hung on. Unifying the two is a
     `GLB-34` change with `CRS-01` and `CRS-11` downstream of it — §12 rather
     than mid-flight here. */
  function personCellHtml(e) {
    return `
      <span class="course-table__contributor lms-people lms-people--lead lms-people--stack">
        <span class="course-table__avatar course-table__avatar--32">
          <span class="course-table__avatar-initial">${esc((e.name || '?').charAt(0))}</span>
        </span>
        <span class="lms-people__stack">
          <span class="course-table__contributor-name sds-body-m-medium">${esc(e.name)}</span>
          <span class="lms-people__sub sds-body-s-book">${esc(e.code || '')}</span>
        </span>
      </span>`;
  }

  /* The selected-list panel's body. The same table the drill draws, minus its
     Status column: everybody here is selectable BY CONSTRUCTION — step 1 shows an
     already-enrolled person disabled and will not tick them — so the column could
     only ever print an em dash per row. */
  function selectedPanelHtml() {
    const people = selectedPeople();
    return `
      <div class="au-table">
        <div class="course-table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="Selected employees">
              <colgroup><col><col style="width:220px"></colgroup>
              <thead><tr><th>Employee</th><th>Department</th></tr></thead>
              <tbody>
                ${people.map(e => `
                  <tr>
                    <td>${personCellHtml(e)}</td>
                    <td>${esc(e.department || '—')}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  function openSelected() {
    if (!st.sel.size) { return; }
    el.selSub.textContent = `${st.sel.size} employee${st.sel.size === 1 ? '' : 's'}`;
    el.selBody.innerHTML = selectedPanelHtml();
    el.sel.classList.add('is-open');
    el.sel.setAttribute('aria-hidden', 'false');
  }

  function closeSelected() {
    el.sel.classList.remove('is-open');
    el.sel.setAttribute('aria-hidden', 'true');
    el.selBody.innerHTML = '';
    /* The backdrop belongs to whichever panel is still up — `closeImport`'s
       rule, and the assign panel is always the one underneath this. */
    if (!isOpen()) { el.back.classList.remove('is-open'); }
  }

  function drillHtml() {
    const entry = st.drill;
    const name = entryLabel(entry);
    const members = entryMembers(entry);
    return `
      ${stepperHtml(1)}
      <div class="au-drill__head">
        <button class="sds-btn-icon au-drill__back" type="button" data-au-act="drill-back"
                aria-label="Back to the list" data-tooltip="Back">${ICON.back}</button>
        <span class="au-drill__title sds-body-m-bold">${esc(name)}</span>
        <span class="sds-badge sds-badge--neutral sds-badge--compact">${members.length} employee${
          members.length === 1 ? '' : 's'}</span>
      </div>
      <div class="au-table">
        <div class="course-table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="Employees in ${esc(name)}">
              <colgroup><col><col style="width:220px"><col style="width:150px"></colgroup>
              <thead><tr><th>Employee</th><th>Department</th><th>Status</th></tr></thead>
              <tbody>
                ${members.map(e => `
                  <tr class="${st.existing.has(e.id) ? 'au-row--taken' : ''}">
                    <td>${personCellHtml(e)}</td>
                    <td>${esc(e.department || '—')}</td>
                    <td>${st.existing.has(e.id)
                      ? '<span class="au-taken-note">Already assigned</span>'
                      : '<span class="course-table__empty-cell">—</span>'}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  function step1Html() {
    /* 🚩 THE SEARCH ROUTE AND THE IMPORT ROUTES PART HERE (2026-10-07).
       `st.pool` means the people were decided upstream — a CSV, or the courses
       picked in the step before — so there is nothing to search the directory
       FOR and the table below is still the right surface. The same condition
       already withholds the filter button; it now also chooses the step. */
    if (!st.pool) { return searchStepHtml(); }
    const rows = paged();
    const can = selectable(rows);
    const on = can.filter(e => st.sel.has(e.id)).length;
    const allOn = can.length > 0 && on === can.length;

    return `
      ${stepperHtml(1)}
      <div class="au-pick">
        <div class="au-search">
          ${ICON.search}
          <input class="au-search__input" type="search" data-au-find
                 ${/* *Search employees* (owner call 2026-10-01). The Figma's
                      placeholder named both because search was the only way in
                      and a segment was one of the things it returned; a segment
                      is a FILTER now, so this field only ever matches people and
                      saying otherwise would send the admin typing a segment name
                      into a box that can no longer find one. */''}
                 placeholder="Search employees"
                 aria-label="Search employees" autocomplete="off"
                 value="${esc(st.find)}">
        </div>
        ${/* 🚩 A STATUS QUICK FILTER ON THE SESSION ROUTE (owner call
             2026-12-08) — `DOM-158`, one pill, Registered by default. The
             one filter an imported list does take: the sessions hand over
             the waitlisted and the closed too, and which of those to bring is
             a real question. The no-filters rule below still holds for the
             directory's facets. */''}
        ${/* FAR RIGHT (owner call 2026-12-08: *"quick filter should be on the
             right"*) — the same `.au-pick__gap` spacer the directory route's
             filter button sits behind: search left, view controls right. */''}
        ${/* 🚩 AN SDS MULTISELECT DROPDOWN, NOT A `DOM-158` PILL (owner call
             2026-12-10: *"convert this into a multiselect sds dropdown instead
             of quick filter with enrolled pre selectred. why am i not able to
             see other statuses like approval pending, upcoming etc. use the
             same patter for assign from other sessions as well for ILT"*).
             `GLB-26`'s `multi` variant, default unchanged (`statusSet().def`:
             Enrolled on the course route, Registered on the session route).
             🚩 EVERY STATUS IS LISTED, not only the ones this import holds —
             the old pill offered `have` alone, which on an all-enrolled import
             was one option and read as a broken filter. Picking a status nobody
             has shows the table's empty state, which says so. Nothing picked
             shows everyone. */''}
        ${st.regOf ? `<span class="au-pick__gap"></span><span class="au-regdd">${window.LMSDropdown ? LMSDropdown.html({
            multi: true,
            values: [...st.regShow],
            options: statusSet().rank.map(k => ({ value: k, label: statusSet().meta[k].label })),
            placeholder: 'All statuses',
            attrs: 'data-au-reg',
            ariaLabel: statusSet().label,
          }) : ''}</span>` : ''}
        ${/* The filter sits at the FAR RIGHT of the row (owner call 2026-10-01),
             which is where it is on every listing: search is what you type into
             and belongs under your hand on the left, the view controls are a
             group at the other end. `.tb-seg` is that group's frame, carried here
             with one button in it so a second — column settings, when this table
             wants one — joins a frame that already exists.

             🚩 NOT ON AN IMPORTED LIST (owner calls 2026-10-05: *"remove filters
             from these courses scenario"*, then *"hide filters from csv based
             list as well"*). The three facets — User segment, Department, Status
             — all ask *which of the whole directory do you want*, and both
             import routes have already answered that in the step before: a CSV
             names its people and the course picker resolves them off the courses
             chosen, and in each case every one is preselected. Filtering a named
             dozen by segment is a control that can only take rows away from a
             list the admin assembled on purpose, and *Status: Already assigned*
             is answered better by the sink-to-the-end rule the list applies
             anyway. The SEARCH stays — finding one person in a dozen is still a
             question worth asking.

             🚩 `st.pool`, NOT `fromCourses`. The courses route was built first
             and `fromCourses` was the flag to hand, but it is the *From course*
             COLUMN's signal and only that route sets it — so CSV kept its
             filter and needed a second call to notice. `st.pool` is what both
             imports have and *Search employees* does not: the list was decided
             upstream. One condition, and a third import route would inherit it
             rather than being a third owner call. */''}
        ${st.pool ? '' : `
        <span class="au-pick__gap"></span>
        <div class="tb-seg au-filter">
          <button class="course-listing__icon-btn" type="button" data-au-act="filters"
                  aria-label="Filter employees" data-tooltip="Filter">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            ${filterCount() ? `<span class="filter-dot">${filterCount()}</span>` : ''}
          </button>
        </div>`}
        ${/* 🚩 NO *N selected* HERE (owner call 2026-10-01: *"remove this text"*).
             The bulk strip over the list carries the count now, and it says it
             better: `12/15 Employees` is the number AND what it is out of, sitting
             with the action it enables. Two counts on one step is one of them
             going stale in somebody's memory. */''}
      </div>

      ${/* 🚩 THE SEGMENT STRIP IS GONE (2026-10-01), replaced by the segment
           FACET in the filter above. It used to sit here and tick a segment's
           members; filtering to them and pressing *select all visible* is the
           same outcome through two gestures the step already has, and unlike the
           strip it composes with the other facets. */''}
      ${rows.length ? `
        <div class="au-table">
          <div class="course-table">
            <div class="course-table__scroll">
              <table class="course-table__table" aria-label="Employees">
                ${/* 🚩 ONE COLUMN MORE ON THE COURSE ROUTE (owner call 2026-10-04:
                     *"when adding from courses, have a column with course name
                     that they were chosen from"*). It answers the question this
                     route creates and no other does — *why is this person in my
                     list?* — which until now had no answer on screen at all once
                     the picker had closed behind them.
                     🚩 DEPARTMENT NARROWS RATHER THAN THE NAME: the employee cell
                     carries two lines now, and squeezing it is how a name starts
                     truncating. */''}
                ${/* 🚩 IMPORT ROUTES: THE STATUS REPLACES DEPARTMENT — the
                     session route's Registration status (owner call
                     2026-12-08), the course route's Enrolment status (owner
                     call 2026-12-09). */''}
                <colgroup><col style="width:48px"><col>${
                  fromCourses ? '<col style="width:170px"><col style="width:150px">'
                              : '<col style="width:220px"><col style="width:150px">'}</colgroup>
                <thead>
                  <tr>
                    <th class="course-table__cell--check">
                      <input type="checkbox" class="course-table__checkbox" data-au-all
                             aria-label="Select all visible employees" ${allOn ? 'checked' : ''}>
                    </th>
                    <th>Employee</th>${fromCourses ? `<th>${pickSrc() ? 'From session' : 'From course'}</th>` : ''}<th>${st.regOf ? statusSet().label : 'Department'}</th>${
                      /* 🚩 NO STATUS COLUMN ON THE IMPORT ROUTES (owner call
                         2026-12-10: *"we dont need this column"*). It said
                         *Course import* on every ticked row, which the From
                         column already says, and *Already assigned* — now
                         carried by the disabled checkbox and its label. The
                         search, segment and CSV routes keep it. */
                      fromCourses ? '' : '<th>Status</th>'}
                  </tr>
                </thead>
                <tbody>
                  ${rows.map(e => {
                    const taken = st.existing.has(e.id);
                    const ticked = st.sel.has(e.id);
                    return `
                    <tr class="${ticked ? 'course-table__row--selected' : ''}${taken ? ' au-row--taken' : ''}">
                      ${/* AN ALREADY-ENROLLED ROW KEEPS ITS CHECKBOX, DISABLED
                           (owner call 2026-10-01: *"for already assigned, checkbox
                           should show but disabled"*).
                           -----------------------------------------------------
                           🚩 I had removed it, reasoning that an empty box reads as
                           *not chosen yet* when the truth is *cannot be chosen*. The
                           owner's call is better and the reason is the column, not
                           the row: a check column with gaps in it stops being a
                           column — the eye loses the line it was running down, and
                           the rows with no control read as a different KIND of row
                           rather than the same row in a different state. A disabled
                           box is the standard way to say *this one is not available*,
                           and the Status cell beside it says why. */''}
                      <td class="course-table__cell--check">
                        <input type="checkbox" class="course-table__checkbox" data-au-sel="${esc(e.id)}"
                               aria-label="${taken ? `${esc(e.name)} is already assigned` : `Select ${esc(e.name)}`}"
                               ${ticked ? 'checked' : ''} ${taken ? 'disabled' : ''}>
                      </td>
                      ${/* `GLB-34`'s stacked cell — SDS *Avatar Horizontal* with
                           its subtitle slot filled, which is where the code
                           belongs. This page built the second line itself for
                           about an hour; the component draws it now, to the
                           Figma, and `CRS-10`'s roster uses the same one. */''}
                      <td>${window.LMSPeople
                        ? LMSPeople.cell([{ name: e.name, title: e.department }],
                            { label: 'Employee', lead: true, sub: e.code || empCode(e.id) })
                        : esc(e.name)}</td>
                      ${fromCourses ? `<td>${fromCell(e.id)}</td>` : ''}
                      <td>${st.regOf
                        ? (statusSet().meta[st.regOf[e.id]]
                          ? `<span class="course-table__status" data-tone="${statusSet().meta[st.regOf[e.id]].tone}">${statusSet().meta[st.regOf[e.id]].label}</span>`
                          : '<span class="course-table__empty-cell">—</span>')
                        : esc(e.department || '—')}</td>
                      ${fromCourses ? '' : `<td>${taken
                        ? '<span class="au-taken">Already assigned</span>'
                        : (ticked ? `<span class="au-via">${esc(st.via)}</span>` : '<span class="course-table__empty-cell">—</span>')}</td>`}
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
          ${paginationHtml()}
          ${/* NEXT LIVES ON THE TABLE, not in the panel's foot (owner call
               2026-10-01: *"this button should come in the bulk action bar in the
               employee table and not for the panel, in the next step panel
               action will be there"*).
               -------------------------------------------------------------
               It is an action ON A SELECTION, which is what `DOM-72`'s bulk
               strip is for everywhere else in this product — and a selection's
               action belongs beside the count of it, not at the far bottom of a
               panel that also holds a stepper. Step 2 has no selection, so its
               action is the PANEL's and stays in the foot. The two steps
               therefore put their button in two places on purpose: the first
               acts on rows, the second on the whole thing. */''}
          ${/* 🚩 NO BULK STRIP HERE ANY MORE (owner call 2026-10-01: *"disable this
               bulk action bar in this table and move the next button to the panel
               bottom"*), which reverses the move ONTO the strip made earlier the
               same day. That move had a good argument — Next acts on a SELECTION,
               and `DOM-72` is where a selection's action lives everywhere else —
               and it was outweighed by what the panel became afterwards. The
               course picker is a table with a count and a Continue in the FOOT;
               step 2 has its action in the foot; a strip here made step 1 the one
               screen in a three-screen flow whose button was somewhere else, and
               it floated over the rows it was counting. One place per panel beats
               one place per gesture. */''}
        </div>`
      : `<div class="au-empty">
          ${window.LMSEmptyState ? LMSEmptyState.html({
            illus: 'search',
            title: st.find.trim() ? 'Nobody matches' : 'No employees to show',
            body: st.find.trim()
              ? `Nothing here fits “${esc(st.find.trim())}”.`
              : (st.regOf && st.regShow.size)
                ? statusSet().empty
                : 'This import produced no employees this preview could resolve.',
          }) : '<p>Nobody to show.</p>'}
        </div>`}`;
  }

  /* ---- Filters --------------------------------------------------------------
     SEGMENT IS A FILTER (owner call 2026-10-01: *"add filter button here with
     the filter panel which will have user segment as one of the filters"*).
     -------------------------------------------------------------------------
     It replaces the strip that sat above the list and TICKED a segment's
     members. Filtering is the better verb for the same idea in a list-and-
     checkbox step: narrow to the segment, then *select all visible* — two
     gestures that already exist rather than a third that only segments have.
     It also composes, which the strip could not: *Engineering* AND *not already
     assigned* is a question the strip had no way to ask.

     Only RESOLVABLE segments are offered. One that resolves to nobody would
     filter the list to nothing and read as a bug; the panel's own note about
     this preview's limits lives in the master reference, not in a facet. */
  function FACETS() {
    const dirs = [...new Set(directory().map(e => e.department).filter(Boolean))].sort();
    const segs = segments().filter(sg => sg.members.length);
    return [
      { key: 'segment', label: 'User Assignment',
        values: segs.map(sg => ({ value: sg.id, label: sg.name, n: sg.members.length })),
        match: (e, v) => (segments().find(sg => sg.id === v) || { members: [] })
          .members.some(m => m.id === e.id) },
      { key: 'department', label: 'Department',
        values: dirs.map(d => ({ value: d, label: d, n: directory().filter(e => e.department === d).length })),
        match: (e, v) => e.department === v },
      { key: 'status', label: 'Status',
        values: [
          { value: 'open', label: 'Can be assigned' },
          { value: 'taken', label: 'Already assigned' },
        ],
        match: (e, v) => (v === 'taken') === st.existing.has(e.id) },
    ];
  }

  const filterCount = () => Object.values(st.filters).reduce((n, l) => n + l.length, 0);

  function passes(e, set) {
    return FACETS().every(f => {
      const chosen = set[f.key];
      return !chosen.length || chosen.some(v => f.match(e, v));
    });
  }
  const passesFilters = e => passes(e, st.filters);

  /* `CRS-01`'s accordion facets, with the counts computed against the OTHER
     facets so each option says what it would ADD rather than how many exist. */
  function renderFilterPanel() {
    el.filterBody.innerHTML = FACETS().map((f, i) => {
      const chosen = st.draft[f.key];
      const badge = chosen.length ? `<span class="filter-accordion-count">${chosen.length}</span>` : '';
      const rows = f.values.length ? f.values.map(v => {
        const others = Object.assign({}, st.draft, { [f.key]: [] });
        const n = pool().filter(e => passes(e, others) && f.match(e, v.value)).length;
        return `<label class="sds-check-row">
          <input type="checkbox" data-au-facet="${esc(f.key)}" data-value="${esc(String(v.value))}"
                 ${chosen.includes(String(v.value)) ? 'checked' : ''}>
          <span>${esc(v.label)}</span><span class="ck-meta">${n}</span>
        </label>`;
      }).join('') : '<p class="au-facet__none">Nothing to filter by.</p>';
      return `<section class="filter-section">
        <button type="button" class="csp-accordion-trigger${i === 0 ? '' : ' is-collapsed'}"
                data-au-acc aria-expanded="${i === 0}">
          <span class="filter-accordion-label">${esc(f.label)}${badge}</span>
          <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="csp-accordion-body${i === 0 ? '' : ' is-hidden'}">${rows}</div>
      </section>`;
    }).join('');
  }

  function setFilterOpen(open) {
    if (open) { st.draft = JSON.parse(JSON.stringify(st.filters)); renderFilterPanel(); }
    el.filter.classList.toggle('is-open', open);
    el.filterBack.classList.toggle('is-open', open);
    el.filter.setAttribute('aria-hidden', String(!open));
  }

  /* 🚩 `matchingSegments` and the segment STRIP were deleted 2026-10-01. A
     segment reaches this step through the filter above instead. */

  /* ---- Step 2 --------------------------------------------------------------- */

  /* ---- DUE DATE = ENROLMENT DATE + N DAYS (owner call 2026-12-01: *"this will
     be enrolment date and no. of days from enrolment date field for due date
     calculation which by default is 30 days which user can edit"*) -------------
     🚩 REPLACES the suggested due date and its Apply link (a week per hour of
     content, two weeks minimum), and the free *Due by* date. A deadline is now
     a DURATION from the day the enrolment starts, so a cohort enrolled on
     different days gets the same time to finish rather than the same calendar
     day — and the default is one number the admin can see and change, not a
     derivation behind an info dot. Empty days = no due date. */
  const DEFAULT_DUE_DAYS = 30;

  /** The due date `st.days` after `st.from`, as yyyy-mm-dd, or '' for none. */
  function dueFromDays() {
    const n = Number(st.days);
    if (!st.from || st.days === '' || !Number.isInteger(n) || n < 1) { return ''; }
    const d = new Date(`${st.from}T00:00:00Z`);
    if (isNaN(d)) { return ''; }
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function dueHintText() {
    if (st.days === '' || st.days == null) { return 'No due date. The course will not count towards % past due.'; }
    const due = dueFromDays();
    return due ? `Due on ${humanDate(due)}.` : 'Enter a whole number of days, 1 or more.';
  }

  /* ---- STEP 2's FIELD HINTS AND THE VALIDITY CHECK (PRD v1.3, owner call
     2026-12-08: *"Implement point 18"*) ----------------------------------------
       · CFG-15 — a FUTURE start date is Upcoming, so the field says what that
         means to the learner: *Hidden from employees until the start date.*
       · TT-23 — the ⓘ on Due in (days), mandatory only (grace > 0): when the
         escalation fires. `GRACE_DAYS` is `CRS-10`'s one global default
         (§12.284). With no due date there is no escalation date to name, so the
         parenthetical drops — §12.316.
       · EC-96 — Due in (days) cannot push the due date past the day the course
         closes (`courseValidityTo`, inclusive). Checked on Assign, as the other
         field errors are; several courses → the earliest one that closes.
     🚩 The field is still labelled *Enrolment date* — the PRD's *Start date*
     rename was not picked (§12.316) — so the hint names the PRD's term. */
  const GRACE_DAYS = 7;

  function todayIso() { return new Date().toISOString().slice(0, 10); }

  function startHintText() {
    return st.from && st.from > todayIso() ? 'Hidden from employees until the start date.' : '';
  }

  function graceTipText() {
    const due = dueFromDays();
    if (!due) { return `Escalated ${GRACE_DAYS} days after the due date if not completed.`; }
    const d = new Date(`${due}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + GRACE_DAYS);
    return `Escalated ${GRACE_DAYS} days after the due date if not completed (after ${
      humanDate(d.toISOString().slice(0, 10))}).`;
  }

  /* The day each course closes, through `GLB-20`'s store where this page has
     it, else the detail seed. Null = never closes. */
  function courseClosesOn(id) {
    const rec = window.LMSCourseStore ? LMSCourseStore.get(id) : null;
    const d = (rec && rec.details && Object.keys(rec.details).length)
      ? rec.details : ((window.LMS_COURSE_DETAILS || {})[id] || {});
    return d.courseValidityTo || null;
  }

  /* EC-96: the error text when the due date falls after a course closes, else ''. */
  function validityError() {
    const due = dueFromDays();
    if (!due) { return ''; }
    const closes = (st.courses || []).map(c => courseClosesOn(c.id))
      .filter(Boolean).sort()[0];
    return closes && due > closes
      ? `Due date (${humanDate(due)}) falls after the course closes (${humanDate(closes)}).` : '';
  }

  /* The people behind the count, in the order the directory lists them so the
     faces do not reshuffle between repaints. */
  function selectedPeople() {
    const dir = directory();
    return [...st.sel].map(id => dir.find(e => e.id === id)).filter(Boolean);
  }


  function step2Html() {
    return `
      ${stepperHtml(lastStep())}
      <div class="au-config">
        ${/* THE SUMMARY LEADS (owner call 2026-10-01: *"place this on top"*). It
             was under the two fields, directly above Assign, on `DOM-131`'s rule
             that a decision and its scope belong together. The owner's placement
             is better for a reason that rule did not cover: this line is the
             SUBJECT of the step — *these twenty-two people* — and the fields
             below are what you are deciding about them. At the foot it read as a
             confirmation of something already done; at the head it is the thing
             being configured.
             🚩 It no longer restates the priority or the date (*"we dont need
             recommended due date"*): both controls are a few pixels below it and
             a line that echoes the field under it is a line that can disagree
             with it. What it carries is the only fact NOT on screen — how many
             people, and how many courses. */''}
        ${/* FACES, not just a number (owner call 2026-10-01: *"use avatar group
             here with +5 circle for more than 3 employees"*). `GLB-?`'s
             `LMSPeople.group` at its default cap of three, which is the same
             group the roster's Assigned by cell and the course listing's
             contributors use — one component, one overflow shape.
             🚩 The number STAYS beside them. The faces answer *who*, which is the
             check an admin makes before committing, and the count answers *how
             many*, which four avatars and a +11 cannot: the whole point of this
             line is that the selection was made two screens ago and is about to
             be acted on. */''}
        ${/* 🚩 A HEADING, AND THE PILE IS A DOOR (owner call 2026-11-13: *"have a
             header saying 'selected employees' on hover show the list of
             employees like attached image and on clicking open a panel of list
             of employees"*).
             -----------------------------------------------------------------
             **THE HEADING IS THE FIELD LABEL, because this is the step's first
             field.** Priority and the dates below each name themselves over
             their control; the faces were the one block that did not, which left
             the subject of the step as the only unlabelled thing on it — and a
             row of initials with a `+15` says *fifteen more of something*. Same
             `.cb-field__label` as the two below it, so the three read as one
             form rather than as a picture and a form.
             🚩 **THE TIPS COME OFF.** `tips: true` put a tooltip on every face
             and the hidden names on the `+N` — which was the whole list, as one
             comma-separated string, in a tooltip built for one sentence. The
             card answers that question properly, and a per-face tooltip firing
             over an open card is two surfaces describing the same person.
             🚩 **FIVE ROWS, THEN A DOOR** — `DOM-129`'s rule from this morning,
             and the owner's own: a card is a glance, and twenty-two rows in one
             is a list that has outgrown the surface it is on. */''}
        <div class="au-config__sec au-summary">
          <p class="cb-field__label">Selected employees</p>
          ${window.LMSPeople ? LMSPeople.cell(selectedPeople(), {
            max: 3,
            size: 32,
            /* The head counts, because the page label names and the pile cannot:
               three faces and a `+15` is eighteen people only to somebody who
               adds up. `DOM-129`'s head is its count for the same reason. */
            label: `${st.sel.size} employee${st.sel.size === 1 ? '' : 's'}`,
            attrs: 'data-au-act="selected"',
            triggerLabel: `${st.sel.size} selected employee${
              st.sel.size === 1 ? '' : 's'} — open the list`,
            card: {
              max: 5,
              /* The sub is `pickedHtml`'s own format — code, a middle dot,
                 department — not a second way of writing the same two facts. */
              sub: p => `${p.code || ''}${p.code && p.department ? ' · ' : ''}${p.department || ''}`,
              more: { label: `View all ${st.sel.size}`,
                      ariaLabel: `View all ${st.sel.size} selected employees in a panel`,
                      attrs: 'data-au-act="selected"' },
            },
          }) : ''}
        </div>

        ${/* 🚩 A SWITCH, NOT A FOUR-WAY DROPDOWN (owner call 2026-12-01:
             *"convert this into toggle like we did for edit enrolment"*). The
             Priority dropdown (Mandatory · Required · Recommended · Optional)
             is gone from Assign too; both modes draw the one Mandatory course
             switch, so a course is assigned and edited in the same terms. On
             = `mandatory`, off = `optional`. *Required* and *Recommended* are
             no longer produced by any surface — existing rows carrying them
             still display them (§12.287). */''}
        ${priorityToggleHtml()}

        ${st.edit ? editPeriodHtml() : `<div class="au-config__sec">
          <p class="cb-field__label">Enrolment period${infoDot('When the course opens to these learners, and how many days from then they have to finish. Leave the days empty for no due date.')}</p>
          ${/* 🚩 EACH FIELD CARRIES ITS OWN HINT AND ERROR (2026-12-08, PRD
               v1.3 point 18): the SDS error framework puts a field's error
               under that field, and EC-96 is Due in (days)'s alone. The start
               column is as wide as its input, so its hint wraps there; the
               days column is last and may run to the panel's edge. */''}
          <div class="au-dates au-dates--edit">
            <div class="au-date au-date--start">
              <label class="au-date">
                <span class="cb-field__label">Enrolment date</span>
                <input class="sds-input${st.fromError ? ' sds-input--error' : ''}" type="date"
                       data-au-date="from" value="${esc(st.from)}"${st.fromError ? ' aria-invalid="true"' : ''}>
              </label>
              <p class="cb-field__hint au-date__help" data-au-start-hint${
                st.fromError || !startHintText() ? ' hidden' : ''}>${esc(startHintText())}</p>
              ${st.fromError ? `<p class="cb-field__err au-date__help">${esc(st.fromError)}</p>` : ''}
            </div>
            <div class="au-date au-date--days">
              <label class="au-date">
                ${/* TT-23 (PRD v1.3, owner call 2026-12-08) replaces the 2026-12-01
                     grace sentence: mandatory only, and it names the date the
                     escalation fires. Patched in place as the days change. */''}
                <span class="cb-field__label">Due in (days)${st.priority === 'mandatory'
                  ? `<span data-au-grace-tip>${infoDot(graceTipText())}</span>` : ''}</span>
                <input class="sds-input${st.dateError ? ' sds-input--error' : ''}" type="number" min="1" step="1" inputmode="numeric"
                       data-au-days value="${esc(st.days)}"${st.dateError ? ' aria-invalid="true"' : ''}>
              </label>
              ${/* The hint steps aside while an error is up — the two said the same thing. */''}
              <p class="cb-field__hint au-due-hint" data-au-due-hint${st.dateError ? ' hidden' : ''}>${esc(dueHintText())}</p>
              ${st.dateError ? `<p class="cb-field__err">${esc(st.dateError)}</p>` : ''}
            </div>
          </div>
        </div>`}

        ${st.edit ? '' : creditWindowHtml()}

      </div>`;
  }

  /* 🚩 CREDIT WINDOW ON A ONE-OFF ASSIGNMENT (owner call 2026-12-08: *"add
     credit window field as well here that we have while creating a rule"*).
     `ASG-02`'s field as it is there — same label, `GLB-26`'s boxed *days*
     suffix, blank allowed, Mandatory only (it is hidden when the switch is
     off, as the rule form hides it) — with the tooltip reworded for one
     assignment rather than a cycle. Carried on each new row as `creditDays`.
     🚩 The preview stores it and does not yet skip anyone: it holds no
     completion history outside the current roster, and anyone ON the roster
     is already *Already assigned* — §12.315. */
  function creditWindowHtml() {
    if (st.priority !== 'mandatory') { return ''; }
    const input = `<input class="sds-input" type="number" min="1" step="1" inputmode="numeric"
                          data-au-credit value="${esc(st.creditDays)}" placeholder="Enter days"
                          aria-label="Credit window in days">`;
    const field = window.LMSSettingsFields
      ? LMSSettingsFields.suffix(input, 'days', { boxed: true })
      : `<span class="cb-suffix cb-suffix--boxed">${input}<span class="cb-suffix__box">days</span></span>`;
    return `
      <div class="au-config__sec">
        <p class="cb-field__label">Credit window to skip reassignment${infoDot('If an employee completed this course within this window, they aren’t assigned it again. Leave blank to assign everyone selected.')}</p>
        <span class="au-credit">${field}</span>
        ${st.creditError ? `<p class="cb-field__err">${esc(st.creditError)}</p>` : ''}
      </div>`;
  }

  /* ---- The Mandatory course switch (BOTH modes) and EDIT MODE's own fields
     (owner calls 2026-12-01: *"use the reference image for this form, make
     mandatory as toggle instead of checkbox"*, then *"convert this into toggle
     like we did for edit enrolment"* for Assign) ------------------------------
       · **Mandatory course** — `.sds-toggle`, switch first (`.cb-toggle-row`,
         the platform pattern), in Assign AND Edit. On = `mandatory`, off =
         `optional`; an enrolment on `required`/`recommended` opens OFF and
         becomes `optional` only if saved.
     Edit mode only, still — Assign keeps its *Starts … to … Due by* pair and
     the suggested due date:
       · **Start date** (required, red asterisk) and **Due date** side by side.
       · **Reason for change** — optional, carried to the host with the rest. */
  function priorityToggleHtml() {
    const on = st.priority === 'mandatory';
    return `
      <div class="au-config__sec">
        <p class="cb-field__label">Priority${infoDot('A mandatory course must be completed, and counts towards compliance and % past due.')}</p>
        <div class="cb-toggle-row au-mand">
          <button class="sds-toggle" type="button" role="switch" aria-checked="${on}"
                  aria-label="Mandatory course" data-au-act="mand-toggle"></button>
          <span class="au-mand__label">Mandatory course</span>
        </div>
        ${/* CFG-14's hint (PRD v1.3, owner call 2026-12-08), both states. */''}
        <p class="cb-field__hint au-mand__hint">${on
          ? 'Counts towards compliance.' : 'Not counted in compliance.'}</p>
      </div>`;
  }

  function editPeriodHtml() {
    return `
      <div class="au-config__sec">
        <p class="cb-field__label">Enrolment period${infoDot('When the course opens to this learner, and the date they have to finish by. Leave the due date empty for no deadline.')}</p>
        <div class="au-dates au-dates--edit">
          <label class="au-date">
            <span class="cb-field__label">Start date<span class="cf-field__required" aria-hidden="true">*</span></span>
            <input class="sds-input" type="date" data-au-date="from" value="${esc(st.from)}" required>
          </label>
          <label class="au-date">
            <span class="cb-field__label">Due date</span>
            <input class="sds-input" type="date" data-au-date="to" value="${esc(st.to)}">
          </label>
        </div>
        ${st.dateError ? `<p class="cb-field__err">${esc(st.dateError)}</p>` : ''}
      </div>
      <div class="au-config__sec">
        <label class="cb-field__label" for="auReason">Reason for change</label>
        <textarea class="sds-input sds-textarea" id="auReason" rows="3" data-au-reason>${esc(st.reason || '')}</textarea>
      </div>`;
  }

  /* ---- The ILT route's middle step: WHICH SESSION, THROUGH WHICH COURSE -----
     Two `GLB-23` dropdowns, both mandatory. 🚩 THE COURSE IS NOT OPTIONAL:
     an ILT is assigned through a course (the owner's own reason for the step),
     so a learner is enrolled on the course and registered on the session from
     it — the course row is what carries the priority and the deadline step 3
     sets. The host hands both lists in: sessions that can still take people,
     courses that place this event. A list of one is pre-picked. */
  /* 🚩 MOVERS (owner call 2026-12-03: *"here in the move from session
     scenario, just mention that how many people are on which course and they
     will remain on that session just as a info and remove the course selection
     dropdown"*). Someone already seated on ANOTHER live session of this event
     is moved, not newly enrolled: they reached the event through a course and
     stay on it. The host answers both questions — `ilt.seatedElsewhere(id)`
     (the session they leave, or null) and `ilt.courseOf(id)` (the placing
     courses they are on). No hooks, no movers: the step is unchanged.
     🚩 TWO SETS, NOT ONE (same day, owner: *"why did this come here? since we
     are selecting only the users who are registered"* — four people picked
     from a COMPLETED session were still asked for a course). Being on the
     event at all is what makes a course question pointless, so:
     · `iltOnEvent` — on ANY other session of this event (`seatedElsewhere`,
       finished ones included): already enrolled through a course, no course
       asked;
     · `iltMovers` — of those, the ones whose seat is still LIVE or on a
       cancelled session (`movesFrom`): released there and moved here. A
       finished session keeps its record; they are registered here as well. */
  /* · `iltHere` — ALREADY ON THE TARGET SESSION (`seatedHere`): skipped by
       the write, so they are neither moved, enrolled nor counted against its
       seats. Checked first; the other two sets leave them out. */
  const iltHere = () => (st && st.ilt && typeof st.ilt.seatedHere === 'function'
    ? [...st.sel].filter(id => st.ilt.seatedHere(id)) : []);
  const iltOnEvent = () => {
    if (!(st && st.ilt && typeof st.ilt.seatedElsewhere === 'function')) { return []; }
    const here = new Set(iltHere());
    return [...st.sel].filter(id => !here.has(id) && st.ilt.seatedElsewhere(id));
  };
  const iltMovers = () => {
    const on = iltOnEvent();
    return st && st.ilt && typeof st.ilt.movesFrom === 'function' ? on.filter(id => st.ilt.movesFrom(id)) : on;
  };
  const ILT_INFO_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  /* `GLB-18` info: *N employees are on another session of this event*, then
     one count per course they are on, and that they stay on it. A person on
     two placing courses is counted under both — they are on both. */
  /* 🚩 THE COURSE LEADS (owner call 2026-12-03: *"this should be X employees
     are on different courses and will still be in the same course but will
     moved to this session of the ILT, the message is not correct right
     now"*). The title says where they are ENROLLED and that it does not
     change; what happens to their SEAT follows. One course is named, several
     are *different courses* with the count per course on the next line.
     🚩 A PERSON ON TWO PLACING COURSES IS COUNTED UNDER BOTH, and the line
     says how many that is — *4 on A · 2 on B* for four people otherwise reads
     as six. */
  function iltMoversHtml(onEvent, movers, here) {
    if (!onEvent.length && !here.length) { return ''; }
    const all = onEvent.concat(here);
    const per = {};
    let multi = 0;
    all.forEach(id => {
      const cs = (st.ilt.courseOf && st.ilt.courseOf(id)) || [];
      if (cs.length > 1) { multi += 1; }
      cs.forEach(cid => { per[cid] = (per[cid] || 0) + 1; });
    });
    const title = cid => ((st.ilt.courses || []).find(c => c.id === cid) || {}).title || cid;
    const cids = Object.keys(per);
    const h = here.length;
    const n = all.length;
    const m = movers.length;
    const kept = onEvent.length - m;
    const isAre = k => (k === 1 ? 'is' : 'are');
    const who = `${n} ${n === 1 ? 'employee is' : 'employees are'}`;
    const where = cids.length === 1 ? `on ${esc(title(cids[0]))}` : 'on different courses';
    const stay = cids.length === 1 ? 'that course' : n === 1 ? 'the same course' : 'the same courses';
    /* Everyone moving → one sentence. Otherwise the course sentence, then a
       line per group saying what Assign does with their seat. */
    const head = m === n
      ? `${who} ${where}. They will stay on ${stay} and be moved to this session.`
      : `${who} ${where} and will stay on ${stay}.`;
    const lines = [
      cids.length > 1
        ? `${cids.map(cid => `${per[cid]} on ${title(cid)}`).join(' · ')}${multi ? ` (${multi} ${isAre(multi)} on ${cids.length === 2 ? 'both' : 'more than one'})` : ''}.`
        : '',
      ...(m === n ? [] : [
        m ? `${m} will be moved to this session from another session.` : '',
        h ? `${h} already ${h === 1 ? 'holds' : 'hold'} a seat on this session and will be skipped.` : '',
        kept ? `${kept} ${isAre(kept)} on a finished session, which keeps ${kept === 1 ? 'its' : 'their'} record, and will also be registered on this one.` : '',
      ]),
    ].filter(Boolean);
    return `
      <div class="sds-alert sds-alert--infoBlue sds-alert--single au-ilt-movers" role="status">
        <span class="sds-alert__icon">${ILT_INFO_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${head}</p>
          ${lines.map(t => `<p class="sds-alert__text">${esc(t)}</p>`).join('')}
        </div>
      </div>`;
  }

  function iltStepHtml() {
    const ilt = st.ilt;
    const here = iltHere();
    const onEvent = iltOnEvent();
    const movers = iltMovers();
    const fresh = st.sel.size - onEvent.length - here.length;
    const sess = ilt.sessions.find(x => x.id === st.iltSession) || null;
    /* 🚩 THE SEAT SUMMARY, NOT A SENTENCE (owner call 2026-12-03: *"use the
       seats layout that we use in the other popups, seats available taken to
       register layout"*) — `DOM-162`'s three figures through its exported
       `seatsSummaryHtml`, so the two panels state seats one way. People
       already on this session take no new seat, so *To register* leaves them
       out. Until a session is picked, the old hint stands in. */
    const seatsHtml = sess && window.LMSAssignSession && LMSAssignSession.seatsSummaryHtml
      ? LMSAssignSession.seatsSummaryHtml({ taken: Number(sess.taken) || 0, capacity: sess.capacity,
                                            adding: st.sel.size - here.length })
      : '';
    return `
      ${stepperHtml(2)}
      <div class="au-config">
        <div class="au-config__sec">
          <p class="cb-field__label">Session${ilt.lockSession ? '' : '<span class="cb-req">*</span>'}${infoDot('The batch these employees are registered on. Admin assignment seats them directly — there is no request to approve.')}</p>
          <div class="au-ilt-field">
            ${/* 🚩 LOCKED WHEN THE HOST CHOSE IT (owner call 2026-11-25, `ILT-03`'s
                 per-session icon: *"since here session is already selected,
                 user only has to select a course in step 2"*). The session is
                 stated, not asked — with its seat line, which still matters —
                 and the course is the step's only question. */''}
            ${ilt.lockSession ? `<p class="cb-readonly">${esc(sess ? sess.label : '')}</p>` : window.LMSDropdown ? LMSDropdown.html({
              value: st.iltSession,
              options: ilt.sessions.map(x => ({ value: x.id, label: x.label })),
              placeholder: 'Select a session',
              attrs: 'data-au-ilt="session"',
              ariaLabel: 'Session',
            }) : ''}
            ${seatsHtml || `<p class="cb-field__hint">Only scheduled and in-progress sessions are listed.</p>`}
          </div>
        </div>
        ${onEvent.length || here.length ? `<div class="au-config__sec">${iltMoversHtml(onEvent, movers, here)}</div>` : ''}
        ${/* No course question when EVERYONE is a mover — they already have
             one. Mixed, it is asked for the rest, and the hint says so. */''}
        ${fresh > 0 ? `<div class="au-config__sec">
          <p class="cb-field__label">Course<span class="cb-req">*</span>${infoDot('An ILT is assigned through a course. Employees are enrolled on this course and registered on the session from it; the priority and dates in the next step apply to this enrolment.')}</p>
          <div class="au-ilt-field">
            ${window.LMSDropdown ? LMSDropdown.html({
              value: st.iltCourse,
              options: ilt.courses.map(c => ({ value: c.id, label: c.title })),
              placeholder: 'Select a course',
              attrs: 'data-au-ilt="course"',
              ariaLabel: 'Course',
            }) : ''}
            <p class="cb-field__hint">${onEvent.length
              ? `For the ${fresh} employee${fresh === 1 ? '' : 's'} not yet registered for this event.`
              : ilt.courses.length === 1
                ? 'This event is on one course.'
                : `This event is on ${ilt.courses.length} courses.`}</p>
          </div>
        </div>` : ''}
      </div>`;
  }

  /* 🚩 THREE STEPS ON THE ILT ROUTE (owner call 2026-11-23: *"in the timeline
     there will be 3 steps - employee selection 1st step, 2nd will select a
     session dropdown and course selection dropdown (because ILT assignment can
     only happen via courses), 3rd step is configuration"*). The middle step is
     `iltStepHtml`; the other two are this panel's own, unchanged. */
  const lastStep = () => (st && st.ilt ? 3 : 2);
  function stepperHtml(active) {
    /* EDIT MODE HAS NO STEPS — one screen, the configuration, for one enrolment
       that already exists. A stepper with one step is a progress bar for
       nothing. */
    if (st && st.edit) { return ''; }
    const steps = st && st.ilt
      ? [[1, 'Select Employees'], [2, st.ilt.lockSession ? 'Course' : 'Session and course'], [3, 'Configuration']]
      : [[1, 'Select Employees'], [2, 'Configuration']];
    return `
      <div class="au-stepper">
        ${steps.map(([n, label]) => `
          <div class="au-step${n === active ? ' is-active' : ''}${n < active ? ' is-done' : ''}">
            <span class="au-step__line au-step__line--l"></span>
            <span class="au-step__mark">${n < active ? ICON.tick : n}</span>
            <span class="au-step__line au-step__line--r"></span>
            <span class="au-step__label">${esc(label)}</span>
          </div>`).join('')}
      </div>`;
  }

  /* ---- Footer --------------------------------------------------------------- */

  function footHtml() {
    /* Nothing to press while the file is being read, and a disabled button would
       only invite a click that cannot work. */
    if (st.processing) { return ''; }
    /* EDIT MODE: Save only. There is no step behind this one to go Back to, and
       *Assign* would claim to create what is only being changed. No Cancel
       (owner call 2026-12-01, *"remove cancel button"*) — the head's X closes
       the panel without saving. `.au-foot > .cf-btn:only-child` keeps Save on
       the right. */
    if (st.edit) {
      return `
        <button class="cf-btn cf-btn--primary" type="button" data-au-act="save">Save</button>`;
    }
    /* STEP 1's FOOT: the count on the left, the action on the right — the shape
       the course picker's foot already has, so the two screens of this flow
       agree.
       🚩 ENABLED AT ZERO, NOT DISABLED (owner call 2026-10-01: *"disabled buttons
       are not a pattern in our system, we have it enabled and show error toast if
       user tries to proceed"*). A disabled button is a refusal with no reason
       attached: it does not say what is missing, it cannot be asked, and on a
       long list the admin cannot see their own selection count and the dead
       button at the same time. An enabled button that answers is a control that
       teaches; a dead one is a control that sulks. */
    if (st.step === 1) {
      const n = st.sel.size;
      return `
        <span class="au-foot__note">${n} employee${n === 1 ? '' : 's'} selected</span>
        <button class="cf-btn cf-btn--primary" type="button" data-au-act="next">Next</button>`;
    }
    /* The ILT route's middle step: Back and Next, like any step between two. */
    if (st.step < lastStep()) {
      return `
        <button class="cf-btn cf-btn--secondary" type="button" data-au-act="back">Back</button>
        <button class="cf-btn cf-btn--primary" type="button" data-au-act="next">Next</button>`;
    }
    return `
      <button class="cf-btn cf-btn--secondary" type="button" data-au-act="back">Back</button>
      ${/* Just *Assign* (owner call 2026-10-01). The count was in the button, the
           sentence above it and the step-1 foot behind it — three places holding
           one number. The pile at the top of this step shows who, and `GLB-16` on
           its overflow names the rest; the button only has to say what pressing
           it does. */''}
      <button class="cf-btn cf-btn--primary" type="button" data-au-act="assign">Assign</button>`;
  }

  /* ---- Render --------------------------------------------------------------- */

  /* THE CSV LANDS ON THE PANEL, NOT BEHIND IT (owner call 2026-10-01: *"once
     uploaded bring the user to this page in a dummy processing state saying
     processing your document and then show the employee list"*). Reading a file
     and matching it is instant in a preview and will NOT be instant against a
     real directory, so the panel that opens silently a moment later is the wrong
     shape to design against — the admin picked a file and then watched nothing
     happen. Opening first makes the file's arrival the thing the panel is about,
     and the state names the document by filename so a mis-picked file is obvious
     before it has done anything.

     🚩 `GLB-43`'s FOUR-DOT LOADER, NOT `DOM-132`'s ILLUSTRATION (owner call
     2026-10-04: *"have the sds loader that is 4 dots animating while processing
     instead of the illustration"*). It was the empty-state component with a
     `processing` picture, which was the registered furniture for *a centred
     illustration, a title and a line* — and an empty state is a surface with
     NOTHING ON IT, which is the opposite of what this moment is. The file is
     there, the work is happening, and a still illustration says neither. A
     loader is the one piece of furniture whose whole job is *this is taking a
     moment*.

     The stepper stays: this IS step 1, waiting for its contents, and taking it
     away would make the panel look like a different surface. */
  function processingHtml() {
    return `
      ${stepperHtml(1)}
      <div class="au-processing">
        <span class="sds-loader" role="status" aria-label="Processing your document">
          <span class="sds-loader__dot"></span>
          <span class="sds-loader__dot"></span>
          <span class="sds-loader__dot"></span>
          <span class="sds-loader__dot"></span>
        </span>
        <p class="au-processing__title">Processing your document</p>
        <p class="au-processing__body">${st.processing
          ? `Reading ${esc(st.processing)} and matching the names against your employee directory.`
          : 'Matching the names against your employee directory.'}</p>
      </div>`;
  }

  function render() {
    el.body.innerHTML = st.processing ? processingHtml()
      : st.step === 1 ? step1Html()
      : (st.ilt && st.step === 2) ? iltStepHtml()
      : step2Html();
    el.foot.innerHTML = footHtml();
  }

  /* 🚩 `mountRegPills` DELETED 2026-12-10 with the `DOM-158` pill it mounted —
     the status filter is a `GLB-26` multiselect in the search row now (see
     `step1Html`), read on `change` through `data-au-reg`. */

  /* 🚩 `renderBelowSearch` was deleted 2026-10-01 with the search-and-append
     model it served. `repaintList` replaced it — same job, different subtree,
     and it keeps the caret for the same reason. */

  /* ONE GATE FOR EVERY ROUTE IN. Search, segment, CSV and course-import all land
     here, so the already-enrolled rule is enforced once rather than four times —
     and the counts every one of them reports are counts of what actually
     happened. */
  function tick(id) {
    if (st.existing.has(id)) { return false; }
    if (st.sel.has(id)) { return false; }
    st.sel.add(id);
    return true;
  }

  function tickMany(list) {
    let n = 0;
    list.forEach(e => { if (tick(e.id)) { n += 1; } });
    return n;
  }

  /* ---- Import: from existing courses ---------------------------------------- */

  /* ---- The explainer -------------------------------------------------------
     Owner call 2026-10-04: *"have a dismissable sds banner on top here which
     explains what this is for. basically this helps to assign course
     upgradation like if you want to assign this course to people who have
     already taken beginer version of this."*

     🚩 THE PANEL SAYS WHAT IT DOES; THE BANNER SAYS WHY YOU WOULD. *Everyone
     assigned to the courses you pick* is already in the subtitle and it is
     accurate — and nobody reading it works out on their own that this is how you
     roll out a version 2 to the people who took version 1. That is the use case
     the screen was built for and the one thing its own controls cannot show.

     DISMISSABLE AND IT STAYS DISMISSED, in `localStorage`: an explainer that
     comes back every time is an explainer the admin has already read and cannot
     get rid of, which is worse than never showing it. Per browser, like every
     other preference this preview keeps.
     `GLB-18` in the `--info` variant added for `DOM-131` — the second consumer,
     which is what a variant needs to earn its place. */
  const NOTE_KEY = 'lms.assign.importnote.v1';
  const noteSeen = () => {
    try { return localStorage.getItem(NOTE_KEY) === '1'; } catch (e) { return false; }
  };
  function dismissNote() {
    try { localStorage.setItem(NOTE_KEY, '1'); } catch (e) { /* private mode */ }
    const n = el.impBody.querySelector('[data-au="imp-note"]');
    if (n) { n.remove(); }
  }

  /* 🚩 ONE-TIME VS RULES (owner call 2026-12-07: *"add a dismissable grey
     info alert banner above this saying these enrollments are one-time. Use
     rules to create dynamic or recurring assignments, with rules hyperlinked
     to the assignment rules page"*). Copy run through the content-writer rules:
     *enrolments* (the product's spelling), two sentences so both keep their
     full stop. `GLB-18`'s grey `--info` plate, the same one the import note
     above uses, with `__inline-link` for the link.
     Course hosts only — an ILT session has no rules to point at.
     DISMISSED FOR THIS OPENING, not per browser: unlike the import note it is
     the one place this flow says rules exist, so it comes back next time. */
  function ruleNoteHtml() {
    if (st.ilt || st.ruleNoteX) { return ''; }
    return `
      <div class="sds-alert sds-alert--info au-note" data-au="rule-note" role="note">
        <span class="sds-alert__icon">${ICON.infoFill}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__text">These enrolments are one-time. Use
            <a class="sds-alert__inline-link" href="assignment-rules.html">rules</a>
            to create dynamic or recurring assignments.</p>
        </div>
        <button class="sds-alert__close" type="button" data-au="rule-note-x"
                aria-label="Dismiss">${ICON.close}</button>
      </div>`;
  }

  function impNoteHtml() {
    if (noteSeen() || pickSrc()) { return ''; }
    return `
      <div class="sds-alert sds-alert--info au-note" data-au="imp-note" role="note">
        <span class="sds-alert__icon">${ICON.infoFill}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">Assigning a follow-on course?</p>
          <p class="sds-alert__text">Pick the course people already took — everyone on it
            comes through to the next step, where you can trim the list before assigning.</p>
        </div>
        <button class="sds-alert__close" type="button" data-au="imp-note-x"
                aria-label="Dismiss">${ICON.close}</button>
      </div>`;
  }

  function importBodyHtml() {
    const roster = window.LMS_COURSE_ROSTER || {};
    const src = pickSrc();
    const list = src
      ? (src.items || []).map(x => ({ id: x.id, title: x.title, status: x.status || null,
                                      n: x.count != null ? x.count : (x.people || []).length,
                                      any: (x.people || []).length }))
        /* Anyone at all, not anyone REGISTERED (2026-12-08): step 1 can now
           show the waitlisted and the closed, so a session with only those
           still has people to import. */
        .filter(x => x.any)
      : (window.LMS_COURSES || [])
      .map(c => ({ id: c.id, title: c.title, n: (roster[c.id] || []).length }))
      /* A course with nobody on it cannot contribute anyone, and a list of
         zeroes is a list to scroll past. The COUNT is the whole reason this
         screen exists — *"every course is listed with no. of assignees"*. */
      /* Excludes every course being assigned TO — importing a course's roster
         into itself is a no-op dressed as an action, and with a bulk selection
         that is five of them rather than one. */
      .filter(c => c.n && !((pendingOpts && pendingOpts.courses) || (st && st.courses) || [])
                            .some(x => x.id === c.id))
      .sort((a, b) => b.n - a.n);
    const noun = src ? 'session' : 'course';

    if (!list.length) {
      return window.LMSEmptyState ? LMSEmptyState.html({
        illus: 'box', title: src ? 'No other session has anyone registered' : 'No other course has a roster',
        body: src ? 'Nothing to import from yet — register people on another session first.'
          : 'Nothing to import from yet — assign people to another course first.',
      }) : `<p>No other ${noun} has anyone on it.</p>`;
    }
    /* 🚩 SEARCH FIRST, THEN THE PICKED LIST (owner call 2026-12-10: *"dont show
       the course list here, let user search for course and add here since
       showing the full course list will take a lot of time to load. use full
       width search box. Once user adds show the list as it is there now as a
       table with a delete icon"*). COURSE ROUTE ONLY — a host's own session
       list (`pickFrom`, `ILT-03`) is short and already in hand, so it keeps
       the checkbox table below.
       Step 1's typeahead, not a new one: `.au-search--grow` across the row,
       `.au-results` floating under it, `.au-result` rows with *Added* on what
       is already in. Picking clears the box and puts the caret back, as
       step 1's `addEntry` does. The picked courses are the table that used
       to list everything, minus the checkboxes, plus step 1's *Remove*
       (`.au-picked__rm`). Empty: `DOM-132`'s search illustration, worded like
       step 1's. */
    if (!src) { return importSearchHtml(list); }

    /* 🚩 A TABLE, NOT CARDS (owner call 2026-10-01: *"add a search box here and
       show courses as a table with bulk selection checkbox similar to how we have
       employees table in next screen"*), which REVERSES the cards I built this
       morning on *"make each a separate card"*. The cards were right for the
       argument I made then — four to ten items you choose between, and a choice
       wants edges. What that argument missed is the screen NEXT DOOR: step 1 is a
       checkbox table of people, and this is a checkbox list of courses feeding it.
       Two selection surfaces one click apart, drawn as two different kinds of
       thing, is the inconsistency; the edges were never worth it.
       Same furniture as step 1 — `course-table` with a select-all in the head —
       so the two read as one flow. */
    const q = impQuery.trim().toLowerCase();
    const shown = q ? list.filter(c => c.title.toLowerCase().includes(q)) : list;
    const allOn = shown.length > 0 && shown.every(c => impPick.includes(c.id));
    /* A STATUS COLUMN when the host's items carry one (`ILT-03`'s sessions,
       2026-12-08 — cancelled ones are listed too, so the state has to show). */
    const hasStatus = !!src && list.some(c => c.status);

    return `
      ${impNoteHtml()}
      <div class="au-pick">
        <div class="au-search">
          ${ICON.search}
          <input class="au-search__input" type="search" data-au-imp-find
                 placeholder="Search ${noun}s" aria-label="Search ${noun}s"
                 autocomplete="off" value="${esc(impQuery)}">
        </div>
      </div>
      <div class="au-table">
        <div class="course-table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="${src ? 'Sessions' : 'Courses'}">
              <colgroup><col style="width:48px"><col>${hasStatus ? '<col style="width:140px">' : ''}<col style="width:140px"></colgroup>
              <thead>
                <tr>
                  <th class="course-table__cell--check">
                    ${/* Select-all is scoped to what is ON SCREEN, like step 1's —
                         with a search box above it, "all" can only honestly mean
                         the rows the search left. */''}
                    <input type="checkbox" class="course-table__checkbox" data-au-imp-all
                           aria-label="Select all visible ${noun}s" ${allOn ? 'checked' : ''}>
                  </th>
                  <th>${src ? 'Session' : 'Course'}</th>${hasStatus ? '<th>Status</th>' : ''}<th>${src ? 'Registered' : 'Learners'}</th>
                </tr>
              </thead>
              <tbody>
                ${shown.length ? shown.map(c => `
                  <tr class="${impPick.includes(c.id) ? 'course-table__row--selected' : ''}">
                    <td class="course-table__cell--check">
                      <input type="checkbox" class="course-table__checkbox" data-au-course="${esc(c.id)}"
                             ${impPick.includes(c.id) ? 'checked' : ''}
                             aria-label="Select ${esc(c.title)}">
                    </td>
                    <td>${esc(c.title)}</td>
                    ${hasStatus ? `<td>${c.status ? `<span class="course-table__status" data-tone="${esc(c.status.tone)}">${esc(c.status.label)}</span>` : ''}</td>` : ''}
                    ${/* LEARNERS, not assignees (owner call 2026-10-01). §11's word
                         for somebody taking a course is *learner*; *assignee* names
                         the ACT rather than the person, and this number is what
                         would be imported, which is people. */''}
                    <td>${c.n} ${src ? 'registered' : `learner${c.n === 1 ? '' : 's'}`}</td>
                  </tr>`).join('')
                  : `<tr><td colspan="${hasStatus ? 4 : 3}" class="au-imp-empty">Nothing matches “${esc(impQuery)}”.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  /* The course route's body since 2026-12-10 — see the note in `importBodyHtml`.
     `list` is that function's: courses with a roster, minus the targets. */
  function importSearchHtml(list) {
    const q = impQuery.trim().toLowerCase();
    /* Eight hits at most: this is a lookup, not a browse, and a long layer
       would bring back the scroll the owner asked to remove. Typing more
       narrows it. */
    const hits = q ? list.filter(c => c.title.toLowerCase().includes(q)).slice(0, 8) : [];
    const picked = impPick.map(id => list.find(c => c.id === id)).filter(Boolean);
    return `
      ${impNoteHtml()}
      <div class="au-pick" data-au-imp-search>
        <div class="au-search au-search--grow">
          ${ICON.search}
          <input class="au-search__input" type="search" data-au-imp-find
                 placeholder="Search courses" aria-label="Search courses"
                 autocomplete="off" value="${esc(impQuery)}"
                 role="combobox" aria-expanded="${!!q}" aria-autocomplete="list">
          ${q ? `
          <div class="au-results" role="listbox" aria-label="Search results">
            ${hits.length ? hits.map(c => {
              const on = impPick.includes(c.id);
              return `
              <button class="au-result${on ? ' is-added' : ''}" type="button" role="option"
                      aria-selected="${on}" ${on ? 'disabled' : ''} data-au-imp-add="${esc(c.id)}">
                <span class="au-result__text">
                  <span class="au-result__name sds-body-m-medium">${esc(c.title)}</span>
                </span>
                <span class="sds-badge sds-badge--neutral sds-badge--compact">${c.n} learner${c.n === 1 ? '' : 's'}</span>
                ${on ? '<span class="au-result__added sds-body-s-book">Added</span>' : ''}
              </button>`;
            }).join('')
            : `<p class="au-results__none sds-body-s-book">No courses match “${esc(impQuery.trim())}”.</p>`}
          </div>` : ''}
        </div>
      </div>
      ${picked.length ? `
      <div class="au-table">
        <div class="course-table">
          <div class="course-table__scroll">
            <table class="course-table__table" aria-label="Courses">
              <colgroup><col><col style="width:140px"><col style="width:48px"></colgroup>
              <thead><tr><th>Course</th><th>Learners</th><th aria-label="Remove"></th></tr></thead>
              <tbody>
                ${picked.map(c => `
                  <tr>
                    <td>${esc(c.title)}</td>
                    <td>${c.n} learner${c.n === 1 ? '' : 's'}</td>
                    <td><button class="sds-btn-icon au-picked__rm" type="button" data-au-imp-rm="${esc(c.id)}"
                                aria-label="Remove ${esc(c.title)}" data-tooltip="Remove">${ICON.trash}</button></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`
      : `<div class="au-picked au-picked--empty">
          ${window.LMSEmptyState ? LMSEmptyState.html({
            illus: 'search',
            title: 'No courses added yet',
            body: 'Search for a course by name. Pick a result and it joins the list.',
          }) : ''}
        </div>`}`;
  }

  /* The button counts the PEOPLE, not the courses, and de-duplicates across them
     and against what is already picked — the same person on two of the chosen
     courses is one import, and the number has to say what will actually land. */
  /* Everyone on the ticked courses, de-duplicated across them. It does NOT
     subtract people already on the target course here — they are listed in step
     1 and shown as *Already assigned*, which is more use than a count that
     quietly shrank. */
  function importCandidates() {
    const roster = window.LMS_COURSE_ROSTER || {};
    const titleOf = cid => {
      const c = (window.LMS_COURSES || []).find(x => x.id === cid);
      return c ? c.title : cid;
    };
    const out = new Map();
    const src = pickSrc();
    if (src) {
      st2Courses().forEach(sid => {
        const item = (src.items || []).find(x => x.id === sid);
        ((item && item.people) || []).forEach(r => {
          if (!out.has(r.employeeId)) {
            out.set(r.employeeId, { id: r.employeeId, name: r.name, department: r.department,
                                    code: empCode(r.employeeId), from: [], reg: null });
          }
          const p = out.get(r.employeeId);
          p.from.push(item.title);
          /* On two picked sessions in two states, the LIVELIER one shows —
             registered over waitlisted over closed. */
          if (r.reg && (!p.reg || REG_RANK.indexOf(r.reg) < REG_RANK.indexOf(p.reg))) { p.reg = r.reg; }
        });
      });
      return [...out.values()];
    }
    st2Courses().forEach(cid => (roster[cid] || []).forEach(r => {
      if (!out.has(r.employeeId)) {
        out.set(r.employeeId, {
          id: r.employeeId, name: r.name, department: r.department,
          code: empCode(r.employeeId),
          /* 🚩 A LIST, NOT A STRING (owner call 2026-10-04: *"have a column with
             course name that they were chosen from"*). Somebody on two of the
             picked courses arrived by two routes, and flattening that to the
             first one read as a fact when it was a coin toss — the column shows
             the first and counts the rest. */
          from: [], reg: null,
        });
      }
      const p = out.get(r.employeeId);
      p.from.push(titleOf(cid));
      const reg = enrolOfRow(r);
      if (!p.reg || ENROL_RANK.indexOf(reg) < ENROL_RANK.indexOf(p.reg)) { p.reg = reg; }
    }));
    return [...out.values()];
  }

  /* The picker is used BEFORE the panel exists (the menu's third entry) and from
     inside it, so its selection cannot live on `st`. */
  let impPick = [];
  /* The picker's own search. Separate from step 1's `st.find` — this screen can
     be open before `st` exists at all (it is the menu's third entry). */
  let impQuery = '';
  const st2Courses = () => impPick;
  /* Registration statuses on the session route (2026-12-08), in rank order. */
  const REG_RANK = ['registered', 'waitlisted', 'closed'];
  const REG_META = { registered: { label: 'Registered', tone: 'success' },
                     waitlisted: { label: 'Waitlisted', tone: 'warning' },
                     /* *Removed*, not *Closed* (owner call 2026-12-08: *"closed is
                        not closed, it should be removed"*) — the person's own state;
                        *Closed* is the name of `DOM-159`'s segment that holds them. */
                     closed:     { label: 'Removed',    tone: 'neutral' } };

  /* 🚩 THE COURSE ROUTE GETS THE SAME QUICK FILTER (owner call 2026-12-09:
     *"similar to how we the registered, waitlisted filter with only registered
     as pre selected for ILT user assignment, we have add a quick filter in add
     from exisiitng course flow where we by defaut have the enrolled filter
     selected … remove department as field and add enrollemtn status
     column"*). Each person's enrolment status on the course they came from —
     `CRS-10`'s seven, with its labels and tones (`ENROLMENT_META`) — read off
     the roster row the way `CRS-10`'s `enrolmentOf` reads it: `enrolment`
     where set (Upcoming, Archived), else the merged `status`. On two picked
     courses the livelier status shows, in this order. */
  const ENROL_RANK = ['enrolled', 'upcoming', 'approval_pending', 'waived', 'expired', 'declined', 'archived'];
  const ENROL_META = {
    enrolled:         { label: 'Enrolled',         tone: 'success' },
    upcoming:         { label: 'Upcoming',         tone: 'info' },
    approval_pending: { label: 'Approval pending', tone: 'warning' },
    waived:           { label: 'Waived',           tone: 'neutral' },
    expired:          { label: 'Expired',          tone: 'neutral' },
    declined:         { label: 'Declined',         tone: 'neutral' },
    archived:         { label: 'Archived',         tone: 'neutral' },
  };
  const ENROL_OF_STATUS = { pending_enrolment: 'approval_pending', waived: 'waived',
                            expired: 'expired', cancelled: 'declined' };
  const enrolOfRow = r => r.enrolment || ENROL_OF_STATUS[r.status] || 'enrolled';
  /* One shape for both routes: what the pill, the column and the empty state say. */
  const STATUS_SETS = {
    session: { rank: REG_RANK, meta: REG_META, label: 'Registration status', def: ['registered'],
               empty: 'Nobody on these sessions has the statuses you picked. Change the status filter to see others.' },
    course:  { rank: ENROL_RANK, meta: ENROL_META, label: 'Enrolment status', def: ['enrolled'],
               empty: 'Nobody on these courses has the statuses you picked. Change the status filter to see others.' },
  };
  const statusSet = () => STATUS_SETS[(st && st.regKind) || 'session'];

  /* THE COUNTS LIVE ON THE LEFT; THE BUTTON SAYS *CONTINUE* (owner call
     2026-10-01: *"this will only be 'continue' since the count is already there
     on left"*). A button that restates a number standing a few hundred pixels
     away is two places to keep the same fact true, and the longer label made the
     one control on the row grow and shrink as courses were ticked.
     🚩 The employee count is NOT dropped, it MOVES — it is the number that
     matters here (the same person on two chosen courses is one import, which is
     the whole reason it is not just a course count) so the note carries both.
     That is also what makes the owner's premise true: the count really is on the
     left now. */
  function importFootHtml() {
    const n = importCandidates().length;
    const c = impPick.length;
    return `
      <span class="au-foot__note">${c} ${pickSrc() ? 'session' : 'course'}${c === 1 ? '' : 's'}${
        n ? ` · ${n} employee${n === 1 ? '' : 's'}` : ''}</span>
      ${/* Live at zero for the same reason Next is — see `footHtml`. */''}
      <button class="cf-btn cf-btn--primary" type="button" data-au-act="import-apply">Continue</button>`;
  }

  /* What the import table is SHOWING — the same list `importBodyHtml` builds,
     filtered the same way. One definition, or select-all and the rows it ticks
     would be able to disagree. */
  function visibleImportIds() {
    return [...el.impBody.querySelectorAll('[data-au-course]')].map(i => i.dataset.auCourse);
  }

  function renderImport() {
    el.impBody.innerHTML = importBodyHtml();
    el.impFoot.innerHTML = importFootHtml();
  }

  /* The picker opens on its OWN, before the panel exists — it is the menu's
     third entry, not a detour from inside step 1 (owner call 2026-10-01: *"it
     opens the course selector panel first and then clicking assign transitions
     to the selected employees panel"*). `pendingOpts` is what it hands on. */
  let pendingOpts = null;
  /* employeeId → [course titles], set by the picker and read by step 1's table.
     Module-level beside `pendingOpts` for the same reason: it belongs to the
     ROUTE through the panel, not to the panel's own state. */
  let fromCourses = null;
  /* 🚩 THE PICKER'S SOURCE CAN BE SESSIONS (owner call 2026-11-27: *"Instead of
     existing courses, it will be from existing sessions — and instead of
     courses, it will open the panel with list of session and no. of employees
     registered on it, clicking on next will take them to the employee list as
     it does now"*). A host passes `pickFrom: { items: [{ id, title, people:
     [{ employeeId, name, department }] }] }` — `ILT-03`'s session assign does —
     and the third route reads *From existing sessions*, lists those items with
     their registered counts, and hands their people on exactly as the course
     route hands a roster on. No `pickFrom`, no change: courses, as before. */
  const pickSrc = () => (pendingOpts && pendingOpts.pickFrom) || null;

  function openCoursePicker(opts, keep) {
    chrome();
    pendingOpts = opts || {};
    /* 🚩 `keep` IS WHAT MAKES BACK WORTH HAVING. Returning to the picker with
       the ticks cleared is not going back, it is starting again — and the whole
       reason the arrow exists is that Close already does the destructive
       version. Only the menu entry resets. */
    if (!keep) { impPick = []; impQuery = ''; }
    /* The head names the source (2026-11-27 — sessions on `ILT-03`). */
    const ttl = pickSrc() ? 'Import from sessions' : 'Import from courses';
    const h = el.imp.querySelector('[data-au="imp-title"]');
    if (h) { h.textContent = ttl; }
    el.imp.setAttribute('aria-label', ttl);
    renderImport();
    el.back.classList.add('is-open');
    el.imp.classList.add('is-open');
    el.imp.setAttribute('aria-hidden', 'false');
  }

  function closeImport() {
    el.imp.classList.remove('is-open');
    el.imp.setAttribute('aria-hidden', 'true');
    el.impBody.innerHTML = '';
    /* The backdrop belongs to whichever panel is still up. */
    if (!isOpen()) { el.back.classList.remove('is-open'); }
  }

  /* ---- Import: CSV ----------------------------------------------------------
     Names, one per line or one per first column — matched against the directory
     rather than trusted. A CSV cannot create an employee: the id has to come
     from somewhere, and a row this product cannot resolve to a person is a row
     it cannot enrol. What it does not match it REPORTS, because a silent partial
     import is the worst outcome of the three. */
  /* 🚩 A HOST THAT NEVER LOADED THE DIRECTORY must say so, not blame the file.
     `CRS-11` on `CRS-01` shipped without `_roster.seed.js` for one afternoon, and
     every CSV came back "0 of 26 names matched" — which reads as a bad file and
     sent the owner looking in exactly the wrong place. An empty directory is a
     wiring fault and is now named as one. */
  function directoryReady() {
    if (directory().length) { return true; }
    if (window.LMSToast) {
      LMSToast.error('No employee directory is loaded on this page — nothing can be matched.');
    }
    return false;
  }

  /* A DELIBERATE PAUSE. Reading a local file and matching 26 names takes single
     -digit milliseconds, so without this the processing state would flash and the
     panel would look like it stuttered. Against a real directory this step is a
     round trip, and the preview exists to show the shape of the thing being
     built. 900ms is long enough to read the title and short enough not to be a
     wait. */
  const CSV_SETTLE_MS = 900;

  function readCsv(file, opts) {
    /* OPEN FIRST. The admin has just picked a file; the panel is where the answer
       will appear, so it opens now and says what it is doing, rather than
       materialising silently once the work is already done. */
    open(Object.assign({}, opts || {}, { processing: file.name || 'your file' }));
    const started = Date.now();
    const reader = new FileReader();
    reader.onerror = () => {
      close();
      if (window.LMSToast) { LMSToast.error(`${file.name || 'That file'} could not be read.`); }
    };
    reader.onload = () => {
      const lines = String(reader.result || '').split(/\r?\n/)
        .map(l => (l.split(',')[0] || '').trim().replace(/^"|"$/g, ''))
        .filter(Boolean);
      const wanted = lines.filter(l => !/^(name|employee|employee name)$/i.test(l));
      if (!directoryReady()) { close(); return; }
      const dir = directory();
      const hit = [];
      const miss = [];
      wanted.forEach(name => {
        const e = dir.find(x => x.name.toLowerCase() === name.toLowerCase());
        if (e) { hit.push(e); } else { miss.push(name); }
      });

      /* THE PANEL OPENS ON WHAT THE FILE HELD, all of it ticked (owner call
         2026-10-01). Including people already on the course: they are listed and
         shown as *Already assigned* rather than dropped, because a file of
         twenty names that silently becomes eleven rows is a file the admin now
         has to diff by hand. */
      const show = () => {
      open(Object.assign({}, opts || {}, {
        pool: hit.map(e => e.id),
        preselect: hit.map(e => e.id),
        via: 'CSV',
      }));

      if (window.LMSToast) {
        /* TWO OUTCOMES, TWO MESSAGES. A name that matched nobody is a bad row;
           everything else is on screen and needs no announcement. */
        if (miss.length) {
          LMSToast.error(`${miss.length} name${miss.length === 1 ? '' : 's'} did not match anybody: ${miss.slice(0, 3).join(', ')}${miss.length > 3 ? '…' : ''}`);
        }
        if (!hit.length && !miss.length) { LMSToast.show('That file had no names in it.'); }
      }
      };
      /* Whatever the read cost, the state is seen for the same length of time —
         a pause that varied with file size would read as the product being slow
         on big files rather than as one deliberate beat. */
      setTimeout(show, Math.max(0, CSV_SETTLE_MS - (Date.now() - started)));
    };
    reader.readAsText(file);
  }

  /* ---- Commit ---------------------------------------------------------------- */

  function humanDate(iso) {
    if (!iso) { return ''; }
    const d = new Date(iso);
    return isNaN(d) ? iso : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  /* ROSTER-SHAPED ROWS, so the host has nothing to translate. `status` is
     `not_started` and `source` is `admin`: somebody chose these people by hand
     in this panel, which is exactly what that value means in `enrollment`. */
  /* The target course's current version — 1 where a course has no recorded
     history, because an empty history means nobody has republished it, not that
     the course has no version. */
  function courseVersion() {
    const id = ((st.courses && st.courses[0]) || {}).id || '';
    const list = (window.LMS_COURSE_VERSIONS || {})[id] || [];
    return list.reduce((hi, v) => Math.max(hi, v.no || 0), 0) || 1;
  }

  function rows() {
    const now = new Date().toISOString();
    const dir = directory();
    return [...st.sel].map(id => dir.find(e => e.id === id)).filter(Boolean).map(p => ({
      employeeId: p.id, name: p.name, department: p.department,
      status: 'not_started', source: 'admin',
      /* WHO DID IT (owner call 2026-10-01: *"this should have the name of the
         employee that assigned this course"*). 🚩 `enrollment` has `source` and a
         nullable `rule_id` and NO `assigned_by` column — §12.134 raised that and
         this is the owner's answer to it. A row THIS PANEL creates has a real
         actor, so it is recorded here rather than inferred later: the admin who
         pressed Assign. Rule-driven rows still have no person, because no person
         was involved. */
      assignedBy: ACTOR.name,
      /* Pinned to the version that is current AT THE MOMENT OF ASSIGNING, not
         read live afterwards — that is the whole point of `CRS-10`'s version
         column. A republish tomorrow must leave these people on what they were
         actually given. */
      version: courseVersion(),
      assignedAt: st.from ? new Date(st.from).toISOString() : now,
      mandatory: st.priority === 'mandatory' ? 1 : 0,
      priority: st.priority,
      dueAt: dueFromDays() ? `${dueFromDays()}T23:59:59Z` : null,
      creditDays: st.priority === 'mandatory' && st.creditDays ? Number(st.creditDays) : null,
      /* A FUTURE enrolment date is an UPCOMING enrolment (the model: *assigns
         with a start date in the future → Upcoming*), hidden from the learner
         until then. Today or earlier is Enrolled. */
      ...(st.from > new Date().toISOString().slice(0, 10)
        ? { enrolment: 'upcoming', startAt: `${st.from}T00:00:00Z` } : {}),
      startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null,
      /* 🚩 THE BANNER'S ANSWER RIDES ON THE ROW (2026-11-11). It changes nothing
         about WHO is in this list — see `autoNoteHtml` — only whether a nightly
         job is entitled to add to it later, and the segments it would read to
         do that. Both are null on the import routes, which have no segments.
         §12: the column this lands in is not decided, and neither is what
         happens to somebody who leaves a segment. */
      autoSync: st.pool ? 0 : (st.autoSync ? 1 : 0),
      fromSegments: st.pool ? null
        : st.picked.filter(x => x.kind === 'segment').map(x => x.id),
    }));
  }

  function commit() {
    if (!st.from) { st.fromError = 'Pick an enrolment date.'; render(); return; }
    if (st.days !== '' && !dueFromDays()) {
      st.dateError = 'Enter a whole number of days, 1 or more — or leave it empty for no due date.';
      render();
      return;
    }
    const closes = validityError();
    if (closes) { st.dateError = closes; render(); return; }
    if (st.priority === 'mandatory' && st.creditDays !== ''
        && !(Number.isInteger(Number(st.creditDays)) && Number(st.creditDays) >= 1)) {
      st.creditError = 'Enter 1 or more days, or leave it blank.';
      render();
      return;
    }
    const out = rows();
    const ids = st.courses.map(c => c.id);
    const many = ids.length > 1;
    const moving = st.ilt ? iltMovers() : [];   /* read before close */
    const onEvent = st.ilt ? iltOnEvent() : [];
    close();
    /* THE ILT ROUTE hands its two picks back with the rows, and the HOST says
       what happened — only it knows who already held a seat on that session. */
    if (st.ilt) {
      const msg = typeof st.onAssign === 'function'
        ? st.onAssign(out, ids, { sessionId: st.iltSession, courseId: st.courseId || null,
                                  moving, onEvent })
        : null;
      if (window.LMSToast && msg) { LMSToast.success(msg); }
      return;
    }
    if (typeof st.onAssign === 'function') { st.onAssign(out, ids); }
    if (window.LMSToast) {
      LMSToast.success(`${out.length} employee${out.length === 1 ? '' : 's'} assigned${
        many ? ` to ${ids.length} courses` : ''}.`);
    }
  }

  /* ---- Open / close ---------------------------------------------------------- */

  function open(opts) {
    const o = opts || {};
    chrome();
    /* Only the course route has a step behind this one. The other two menu
       entries open straight onto it, so there is nothing to go back TO. */
    el.stepBack.hidden = !o.fromPicker;
    /* Null for every other entry, which is what the column keys off — a *From
       course* heading above twenty dashes would be a column asking a question
       this route cannot answer. */
    fromCourses = o.from || null;
    /* ONE LIST EITHER WAY. A single course is a list of one rather than a second
       code path — every read below (`st.courses.length`, the sub-line, the
       import filter) then has one shape to handle. */
    const courses = (o.courses && o.courses.length)
      ? o.courses.slice()
      : (o.courseId ? [{ id: o.courseId, title: o.courseTitle || '' }] : []);
    st = {
      courses,
      courseId: courses.length === 1 ? courses[0].id : '',
      step: 1,
      /* The filename while a CSV is being read, falsy otherwise. `render` branches
         on it before the step, because processing is not a THIRD step — it is
         step 1 without its contents yet. */
      processing: o.processing || '',
      find: '',
      /* The ids on screen, and the ids ticked. `pool` is what step 1 LISTS — the
         whole directory for the search entry, and just the imported people for
         the other two, because a CSV of six names should not open onto
         twenty-four rows with six of them ticked somewhere down the list. */
      pool: (o.pool && o.pool.length) ? o.pool.slice() : null,
      /* Session route only (2026-12-08): each person's registration status on
         the session they came from, and which statuses the quick filter shows —
         Registered by default. */
      regOf: o.regOf || null,
      regKind: o.regKind || 'session',
      regShow: new Set(o.regOf ? (o.regDefault || STATUS_SETS[o.regKind || 'session'].def) : []),
      /* 🚩 `preselect` GOES THROUGH THE SAME GATE as a click (2026-10-01, caught
         by importing from a course and watching nine already-assigned rows come
         back ticked AND disabled — a selection the admin could not clear, and a
         count nine too high). An import can only ever pre-tick people who could
         be ticked by hand. */
      sel: new Set((o.preselect || []).filter(id => !(o.existing || []).includes(id))),
      /* Live, not draft-then-apply. `CRS-10`'s filter panel holds a draft
         because it covers the table it filters; this one sits over a list that
         stays on screen, so applying as you tick IS the feedback — and there is
         nothing to undo, since filtering changes what is listed and never what
         is selected. */
      filters: { segment: [], department: [], status: [] },
      /* DRAFT-THEN-APPLY, which is what `DOM-73` is everywhere else: the panel
         covers the list it filters, so applying as you tick would repaint a
         table you cannot see. The live version I had built only worked because
         the popover left the list visible. */
      draft: { segment: [], department: [], status: [] },
      page: 1,
      pageSize: 10,
      /* The search route's own state (2026-10-07; scope dropped 2026-11-11).
         `picked` is the list being built — user segments, since the field asks
         for nothing else — and `drill` is the entry being looked inside, or
         null. Both are inert on the import routes, which never reach
         `searchStepHtml`. */
      picked: [],
      /* 🚩 SEARCH BY (owner call 2026-12-01: *"add a dropdown in front of the
         search box saying by employee or by user assignment … user can only
         search one type at a time"*). Starts on employees, which is what the
         entry menu now says (*Search employees*). */
      scope: 'employee',
      /* OFF since 2026-11-27 — the toggle that set it was removed, and a
         setting nobody can see must not default to the active choice. */
      autoSync: false,
      drill: null,
      via: o.via || 'Search',
      existing: new Set(o.existing || []),
      impPick: [],
      priority: 'mandatory',
      from: new Date().toISOString().slice(0, 10),
      to: '',
      days: String(DEFAULT_DUE_DAYS),
      dateError: '',
      fromError: '',
      /* `ASG-02`'s credit window (2026-12-08) — blank by default, as there. */
      creditDays: '',
      creditError: '',
      onAssign: o.onAssign,
      /* THE ILT ROUTE (2026-11-23). `{ eventName, sessions: [{ id, label,
         taken, capacity }], courses: [{ id, title }] }` — null everywhere
         else, and every branch above keys off it. A list of one is pre-picked:
         a dropdown with one option is a question already answered. */
      ilt: o.ilt || null,
      iltSession: o.ilt ? (o.ilt.sessionId || (o.ilt.sessions.length === 1 ? o.ilt.sessions[0].id : '')) : '',
      iltCourse: o.ilt ? (o.ilt.courseId || (o.ilt.courses.length === 1 ? o.ilt.courses[0].id : '')) : '',
    };
    /* The sub-line names WHAT is being assigned to. One course is its title;
       several is the COUNT, because five titles in a 12px line is a paragraph.
       🚩 The count alone was not enough (owner call 2026-10-01): a bulk selection
       made two screens ago is exactly the thing an admin stops being sure of, and
       "3 courses" is unanswerable from inside the panel — the list it refers to is
       behind the scrim. `GLB-16` on hover gives the titles back without spending
       the line on them, which is what a tooltip is for: the count is what you
       need to READ, the titles are what you occasionally need to CHECK. */
    const titles = courses.map(c => c.title).filter(Boolean);
    /* On the ILT route the sub-line names the EVENT: the course is not chosen
       until step 2, and the event is what the admin opened this from. */
    el.sub.textContent = st.ilt ? (st.ilt.eventName || '') : courses.length === 1
      ? (courses[0].title || '')
      : `${courses.length} courses`;
    if (courses.length > 1 && titles.length) {
      el.sub.setAttribute('data-tooltip', titles.join('\n'));
      el.sub.setAttribute('tabindex', '0');
      el.sub.setAttribute('role', 'note');
      el.sub.setAttribute('aria-label', `Assigning to ${titles.join(', ')}`);
    } else {
      el.sub.removeAttribute('data-tooltip');
      el.sub.removeAttribute('tabindex');
      el.sub.removeAttribute('role');
      el.sub.removeAttribute('aria-label');
    }
    /* Reset what `edit()` changes, so the next Assign is not titled *Edit*. */
    el.title.textContent = 'Assign Learners';
    el.panel.setAttribute('aria-label', 'Assign learners');
    render();
    el.back.classList.add('is-open');
    el.panel.classList.add('is-open');
    el.panel.setAttribute('aria-hidden', 'false');
  }

  /* ===========================================================================
     EDIT MODE (owner call 2026-12-01: *"for upcoming enrolment status user
     should have a option to edit enrolment which opens the panel with the
     configuration settings that we have in the assign learners second step"*)
     ---------------------------------------------------------------------------
     The SAME panel and the SAME step-2 markup, opened straight onto it for one
     enrolment that already exists: the person is fixed (the summary shows
     them), Priority and the Enrolment period come prefilled from the row, and
     the foot is Cancel / Save. A variant, not a second panel, so the two cannot
     drift — a field added to Configuration appears here too.
       LMSAssignUsers.edit({
         course: { id, title },
         employee: employeeId,
         priority, from: 'yyyy-mm-dd', to: 'yyyy-mm-dd' | '',
         minFrom: 'yyyy-mm-dd',        // optional: the earliest start allowed
         minFromError: '…',            // what to say when it is broken
         onSave: ({ priority, from, to }) => {},
       })
     =========================================================================== */
  function edit(opts) {
    const o = opts || {};
    open({ courses: o.course ? [o.course] : [], preselect: [o.employee] });
    st.edit = true;
    st.step = lastStep();
    st.priority = o.priority || 'mandatory';
    st.from = o.from || st.from;
    st.to = o.to || '';
    st.minFrom = o.minFrom || '';
    st.minFromError = o.minFromError || '';
    st.reason = '';
    st.onSave = o.onSave;
    el.title.textContent = 'Edit Enrolment';
    el.panel.setAttribute('aria-label', 'Edit enrolment');
    render();
  }

  function commitEdit() {
    if (!st.from) { st.dateError = 'Pick a start date.'; render(); return; }
    if (st.minFrom && st.from < st.minFrom) {
      st.dateError = st.minFromError || 'The start date is too early.';
      render();
      return;
    }
    if (st.to && new Date(st.to) < new Date(st.from)) {
      st.dateError = 'The due date is before the start date.';
      render();
      return;
    }
    const cfg = { priority: st.priority, from: st.from, to: st.to, reason: (st.reason || '').trim() };
    const fn = st.onSave;
    close();
    if (typeof fn === 'function') { fn(cfg); }
  }

  function close() {
    if (!el) { return; }
    closeImport();
    /* Before the panel underneath goes, or a reopened flow would start with
       yesterday's list still stacked over step 1. */
    closeSelected();
    el.back.classList.remove('is-open');
    el.panel.classList.remove('is-open');
    el.panel.setAttribute('aria-hidden', 'true');
    el.body.innerHTML = '';
    el.foot.innerHTML = '';
  }

  const isOpen = () => !!el && el.panel.classList.contains('is-open');

  /* ---- Wiring ---------------------------------------------------------------- */

  function bind() {
    el.wrap.addEventListener('input', e => {
      const find = e.target.closest('[data-au-find]');
      if (find) {
        /* The LIST repaints, never the field — the caret is in it. `rerender`
           would be overkill for one subtree, so the table and the segment strip
           are replaced in place. */
        st.find = find.value;
        st.page = 1;
        repaintList();
        return;
      }
      const date = e.target.closest('[data-au-date]');
      if (date) { st[date.dataset.auDate] = date.value; st.dateError = ''; st.fromError = ''; }
      /* Days: patched IN PLACE, not re-rendered, so the caret stays in the
         number box while the *Due on* line under it follows each keystroke. */
      if (e.target.matches && e.target.matches('[data-au-days]')) { st.days = e.target.value.trim(); st.dateError = ''; }
      if ((date || (e.target.matches && e.target.matches('[data-au-days]'))) && !st.edit) {
        const hint = el.body.querySelector('[data-au-due-hint]');
        if (hint) { hint.textContent = dueHintText(); hint.hidden = false; }
        /* A corrected field drops its error and red border at once. */
        el.body.querySelectorAll('.au-dates .cb-field__err').forEach(n => n.remove());
        el.body.querySelectorAll('.au-dates .sds-input--error').forEach(n => {
          n.classList.remove('sds-input--error'); n.removeAttribute('aria-invalid');
        });
        const start = el.body.querySelector('[data-au-start-hint]');
        if (start) { start.textContent = startHintText(); start.hidden = !startHintText(); }
        const tip = el.body.querySelector('[data-au-grace-tip] .lms-info-dot');
        if (tip) { tip.dataset.tooltip = graceTipText(); tip.setAttribute('aria-label', graceTipText()); }
      }
      if (e.target.matches && e.target.matches('[data-au-reason]')) { st.reason = e.target.value; }
      if (e.target.matches && e.target.matches('[data-au-credit]')) {
        st.creditDays = e.target.value.trim();
        if (st.creditError) {
          st.creditError = '';
          const err = e.target.closest('.au-config__sec').querySelector('.cb-field__err');
          if (err) { err.remove(); }
        }
      }
    });

    /* Escape closes the typeahead before it closes the panel — the innermost
       layer is the one the key belongs to, and an admin dismissing a result list
       does not expect the whole step to go with it. Only when there is a list to
       close; otherwise the panel's own handler takes it. */
    el.wrap.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !st || st.pool || st.drill || !st.find) { return; }
      e.stopPropagation();
      st.find = '';
      const box = el.wrap.querySelector('[data-au-find]');
      if (box) { box.value = ''; }
      repaintList();
    });

    el.wrap.addEventListener('change', e => {
      /* The ILT step's two picks — a full render, because the seat hint under
         Session describes the chosen batch. */
      const iltPick = e.target.closest('[data-au-ilt]');
      if (iltPick) {
        if (iltPick.dataset.auIlt === 'session') { st.iltSession = iltPick.value; }
        else { st.iltCourse = iltPick.value; }
        render(); return;
      }

      const scope = e.target.closest('[data-au-scope]');
      if (scope) { switchScope(scope.value); return; }

      /* Step 1's status dropdown (2026-12-10). Fires per toggle; the list stays
         open because `repaintList` keeps the search row's nodes. */
      const reg = e.target.closest('[data-au-reg]');
      if (reg && st) {
        st.regShow = new Set(String(reg.value || '').split(',').filter(Boolean));
        st.page = 1;
        repaintList();
        return;
      }

      const size = e.target.closest('[data-au-size]');
      if (size) { st.pageSize = Number(size.value); st.page = 1; repaintList(); return; }

      const facet = e.target.closest('[data-au-facet]');
      if (facet) {
        const key = facet.dataset.auFacet;
        const val = facet.dataset.value;
        const list = st.draft[key];
        if (e.target.checked) { list.push(val); } else { st.draft[key] = list.filter(v => v !== val); }
        /* BACK TO PAGE 1. A filter that cuts ninety rows to four while you are on
           page three leaves you looking at an empty table and a navigator that
           says 1–0 of 4. */
        /* The PANEL repaints — its counts are computed against the other facets,
           so ticking one moves every other number. The list behind it does NOT:
           nothing is applied until Apply, which is what makes this a draft. */
        renderFilterPanel();
        return;
      }

      const one = e.target.closest('[data-au-sel]');
      if (one) {
        const id = one.dataset.auSel;
        if (e.target.checked) { st.sel.add(id); } else { st.sel.delete(id); }
        repaintList();
        return;
      }
      const all = e.target.closest('[data-au-all]');
      if (all) {
        /* VISIBLE and SELECTABLE only — "all" means all of what you can see and
           could actually tick, not all twenty-four. */
        selectable(visible()).forEach(emp => {
          if (e.target.checked) { st.sel.add(emp.id); } else { st.sel.delete(emp.id); }
        });
        repaintList();
        return;
      }
      const c = e.target.closest('[data-au-course]');
      if (c) {
        const id = c.dataset.auCourse;
        if (c.checked) { impPick.push(id); } else { impPick = impPick.filter(x => x !== id); }
        /* The ROW's selected class and the head box both answer to this, so the
           table is repainted rather than just the foot — same as step 1. */
        renderImport();
        return;
      }

      /* Select-all over what the SEARCH left, not over the whole catalogue —
         with a search box above it, *all* can only honestly mean what is on
         screen. Step 1's head box scopes itself the same way. */
      const impAll = e.target.closest('[data-au-imp-all]');
      if (impAll) {
        const ids = visibleImportIds();
        if (impAll.checked) {
          ids.forEach(id => { if (impPick.indexOf(id) < 0) { impPick.push(id); } });
        } else {
          impPick = impPick.filter(id => ids.indexOf(id) < 0);
        }
        renderImport();
      }
    });

    /* The picker's search. Repaints the table and the foot, and keeps the caret
       where it was — `renderImport` rewrites the input, so the value and the
       selection have to be put back or every keystroke jumps to the end. */
    el.wrap.addEventListener('input', e => {
      const f = e.target.closest('[data-au-imp-find]');
      if (!f) { return; }
      const pos = f.selectionStart;
      impQuery = f.value;
      renderImport();
      const next = el.impBody.querySelector('[data-au-imp-find]');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });

    el.wrap.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-au="close"]') || t.closest('[data-au="back"]')) { close(); return; }
      if (t.closest('[data-au="imp-close"]')) { closeImport(); close(); return; }
      /* 🚩 THIS X CLOSES ONE PANEL, NOT THE FLOW — the opposite of the import
         panel's above, and the difference is what each one stands for: the
         picker IS step 0 of the flow, so dismissing it dismisses the flow, while
         this is a look at step 1's result taken from inside step 2. Closing it
         puts the admin back on the configure form with everything intact. */
      if (t.closest('[data-au="sel-close"]')) { closeSelected(); return; }
      if (t.closest('[data-au="imp-note-x"]')) { dismissNote(); return; }
      /* The course picker's typeahead (2026-12-10), step 1's three moves:
         pick a hit, remove a row, and a click anywhere else closes the layer. */
      const impAdd = t.closest('[data-au-imp-add]');
      if (impAdd) {
        if (!impPick.includes(impAdd.dataset.auImpAdd)) { impPick.push(impAdd.dataset.auImpAdd); }
        impQuery = '';
        renderImport();
        const box = el.impBody.querySelector('[data-au-imp-find]');
        if (box) { box.focus(); }
        return;
      }
      const impRm = t.closest('[data-au-imp-rm]');
      if (impRm) {
        impPick = impPick.filter(x => x !== impRm.dataset.auImpRm);
        renderImport();
        return;
      }
      if (impQuery && el.imp.classList.contains('is-open') && !pickSrc()
          && !t.closest('[data-au-imp-search]')) {
        impQuery = '';
        renderImport();
        /* No return — the click may be Continue or the close X. */
      }
      if (t.closest('[data-au="rule-note-x"]')) {
        st.ruleNoteX = true;
        const n = t.closest('[data-au="rule-note"]');
        if (n) { n.remove(); }
        return;
      }
      /* 🚩 BACK, FROM THE ASSIGN PANEL TO THE PICKER (owner call 2026-10-04).
         The assign panel closes and the picker reopens with its ticks intact,
         which is the difference between going back and starting again. `close()`
         rather than hiding the panel: `st` is rebuilt from the picker's result
         on the way forward, so there is nothing in it worth carrying back. */
      if (t.closest('[data-au="step-back"]')) {
        const opts = pendingOpts || {};
        close();
        openCoursePicker(opts, true);
        return;
      }
      if (t.closest('[data-au="filter-close"]') || t.closest('[data-au="filter-back"]')) {
        setFilterOpen(false); return;
      }
      const acc = t.closest('[data-au-acc]');
      if (acc) {
        const collapsed = acc.classList.toggle('is-collapsed');
        acc.setAttribute('aria-expanded', String(!collapsed));
        if (acc.nextElementSibling) { acc.nextElementSibling.classList.toggle('is-hidden', collapsed); }
        return;
      }

      /* Paging, before the generic action lookup — a page button is not a
         `data-au-act` and would otherwise fall through to the close-the-popover
         branch and shut the filter every time you turned a page. */
      const pg = t.closest('[data-au-page]');
      if (pg && !pg.disabled) {
        const v = pg.dataset.auPage;
        if (v === 'prev') { st.page = Math.max(1, st.page - 1); }
        else if (v === 'next') { st.page = Math.min(totalPages(), st.page + 1); }
        else { st.page = Number(v); }
        repaintList();
        return;
      }

      /* 🚩 A CLICK OUTSIDE CLOSES THE TYPEAHEAD (2026-10-07). It floats now, so
         it covers what is under it — and a layer that can only be dismissed by
         emptying the field is a layer that traps the thing it is hiding. Runs
         before the gestures below so a click ON a result still adds it; those
         branches all return. */
      /* `st &&` (2026-11-27): the import picker opens BEFORE the assign panel
         exists (the menu's third route), so a click in it arrived here with no
         `st` and threw — Continue did nothing, on the course route as well as
         the new session one. */
      if (st && !st.pool && !st.drill && st.find
          && !t.closest('.au-pick--search')) {
        st.find = '';
        repaintList();
        /* No return — the click may also be the Next button or the close X, and
           swallowing it would make the first press do nothing. */
      }

      /* 🚩 THE AUTO-MAINTAIN SWITCH, PATCHED IN PLACE (2026-11-11). It is a
         `button[role=switch]`, so it arrives here and not on `change`; and it
         is deliberately NOT a `render()`, because the caret can be in the
         search field with a query open — rebuilding the step to change one
         sentence and one `aria-checked` would take both with it. Below the
         outside-click branch above, so pressing it also dismisses an open
         typeahead, which is what it is: a click outside the field. */
      const auto = t.closest('[data-au-auto]');
      if (auto) {
        st.autoSync = !st.autoSync;
        auto.setAttribute('aria-checked', st.autoSync ? 'true' : 'false');
        const note = el.body.querySelector('[data-au-auto-text]');
        if (note) { note.textContent = autoNoteText(st.autoSync); }
        return;
      }

      /* --- The search route's three gestures (2026-10-07) ------------------
         Add from a result, open a group, remove an entry. All delegated on the
         panel because every one of the three repaints the list they live in. */
      const add = t.closest('[data-au-add]');
      if (add) {
        const [kind, ...rest] = add.dataset.auAdd.split(':');
        addEntry(kind, rest.join(':'));
        render();
        /* Back to the field, so a second pick is a second word rather than a
           reach for the mouse — the whole route is type, pick, type again. */
        const box = el.wrap.querySelector('[data-au-find]');
        if (box) { box.focus(); }
        return;
      }

      const drill = t.closest('[data-au-drill]');
      if (drill) {
        const [kind, ...rest] = drill.dataset.auDrill.split(':');
        st.drill = { kind, id: rest.join(':') };
        render();
        return;
      }

      const rm = t.closest('[data-au-rm]');
      if (rm) {
        const [kind, ...rest] = rm.dataset.auRm.split(':');
        removeEntry(kind, rest.join(':'));
        render();
        return;
      }

      const act = t.closest('[data-au-act]');
      if (!act) { return; }
      const key = act.dataset.auAct;
      if (key === 'drill-back') { st.drill = null; render(); return; }
      if (key === 'picked-clear') { st.picked = []; syncSel(); render(); return; }
      if (key === 'import-apply') {
        const people = importCandidates();
        if (!people.length) {
          if (window.LMSToast) {
            const w = pickSrc() ? 'session' : 'course';
            LMSToast.error(impPick.length
              ? `Those ${w}s have nobody on them to import.`
              : `Pick at least one ${w} to import from.`);
          }
          return;
        }
        const opts = pendingOpts || {};
        closeImport();
        /* Both import routes carry each person's status now — registration
           on the session route, enrolment on the course route (2026-12-09). */
        const regKind = pickSrc() ? 'session' : 'course';
        const regMap = people.reduce((m, p) => { if (p.reg) { m[p.id] = p.reg; } return m; }, {});
        /* Registered, or Enrolled, by default. (The 2026-12-08 *only cancelled
           sessions → Removed* default went with the revert that keeps a
           cancelled session's people Registered and Waitlisted.) */
        const regDefault = STATUS_SETS[regKind].def;
        open(Object.assign({}, opts, {
          pool: people.map(p => p.id),
          /* Only the people the DEFAULT filter shows are ticked on the session
             route (2026-12-08) — a tick on a row the filter hides is an import
             nobody saw. */
          preselect: people.filter(p => regDefault.includes(p.reg)).map(p => p.id),
          regOf: regMap,
          regKind,
          regDefault,
          via: pickSrc() ? 'Session import' : 'Course import',
          /* Read by `open` to show the head's Back. Not inferred from `via`:
             that string is a LABEL and somebody will reword it. */
          fromPicker: true,
          /* Which picked course each person came off, for step 1's extra column.
             A map rather than a field on the directory entry: `pool` is a list of
             IDS and step 1 resolves them against the shared directory, which
             knows nothing about this import. */
          from: people.reduce((m, p) => { m[p.id] = p.from; return m; }, {}),
        }));
        return;
      }
      if (key === 'selected') { openSelected(); return; }
      if (key === 'filters') { setFilterOpen(true); return; }
      if (key === 'filters-clear') {
        st.draft = { segment: [], department: [], status: [] };
        renderFilterPanel();
        return;
      }
      if (key === 'filters-apply') {
        st.filters = JSON.parse(JSON.stringify(st.draft));
        st.page = 1;
        setFilterOpen(false);
        render();
        return;
      }
      if (key === 'clear') { st.sel.clear(); render(); return; }
      if (key === 'next') {
        /* The refusal, spoken. See `footHtml`'s note on why the button is live. */
        if (!st.sel.size) {
          if (window.LMSToast) { LMSToast.error('Pick at least one employee to continue.'); }
          return;
        }
        /* The ILT route's middle step refuses the same way: both fields are
           mandatory, and the course it names is what step 3 configures. */
        if (st.ilt && st.step === 2) {
          const needCourse = st.sel.size - iltOnEvent().length - iltHere().length > 0;
          if (!st.iltSession || (needCourse && !st.iltCourse)) {
            if (window.LMSToast) {
              LMSToast.error(!st.iltSession ? 'Pick the session to register them on.' : 'Pick the course to assign them through.');
            }
            return;
          }
          const c = needCourse ? st.ilt.courses.find(x => x.id === st.iltCourse) : null;
          st.courses = c ? [c] : [];
          st.courseId = c ? st.iltCourse : '';
        }
        st.step = Math.min(st.step + 1, lastStep()); render(); return;
      }
      if (key === 'back') { st.step = Math.max(1, st.step - 1); render(); return; }
      if (key === 'assign') { commit(); }
      if (key === 'save') { commitEdit(); }
      if (key === 'mand-toggle') {
        st.priority = st.priority === 'mandatory' ? 'optional' : 'mandatory';
        render();
        const sw = el.body.querySelector('[data-au-act="mand-toggle"]');
        if (sw) { sw.focus({ preventScroll: true }); }
      }
    });

    el.csv.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) { readCsv(f, pendingOpts || {}); }
      e.target.value = '';
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') { return; }
      /* Innermost first: the filter stacks over the panel, the picker stands
         instead of it, and Escape should take whatever is on top. */
      if (el.filter.classList.contains('is-open')) { setFilterOpen(false); return; }
      if (el.sel.classList.contains('is-open')) { closeSelected(); return; }
      if (el.imp.classList.contains('is-open')) { closeImport(); return; }
      if (isOpen()) { close(); }
    });
  }

  /* Everything on step 1 below the search field. Cheap, and it keeps the caret:
     the field is not in the replaced subtree. */
  function repaintList() {
    if (st.step !== 1) { render(); return; }
    const body = el.body;
    /* 🚩 THE SEARCH ROUTE PATCHES BY SELECTOR, not by child index (2026-10-07).
       The index walk below keeps children 0 and 1 and replaces the rest, which
       worked while the results were a sibling at index 2. They are inside the
       search row now — so that walk would leave the stale list on screen and
       replace only *Added*. Two nodes change here and the input is never one of
       them, which is the same contract the index walk was protecting: the caret
       is in that field on every keystroke. */
    if (!st.pool && !st.drill) {
      const holder = document.createElement('div');
      holder.innerHTML = searchStepHtml();
      const row = body.querySelector('.au-search--grow');
      const oldRes = body.querySelector('.au-results');
      const newRes = holder.querySelector('.au-results');
      if (oldRes) { oldRes.remove(); }
      if (row && newRes) { row.appendChild(newRes); }
      const input = row && row.querySelector('[data-au-find]');
      if (input) { input.setAttribute('aria-expanded', String(!!newRes)); }
      const oldPicked = body.querySelector('.au-picked');
      const newPicked = holder.querySelector('.au-picked');
      if (oldPicked && newPicked) { oldPicked.replaceWith(newPicked); }
      return;
    }
    const holder = document.createElement('div');
    holder.innerHTML = step1Html();
    const fresh = [...holder.children];
    const old2 = [...body.children];
    /* index 0 is the stepper, 1 is the search row — both keep their nodes. */
    old2.slice(2).forEach(n => n.remove());
    fresh.slice(2).forEach(n => body.appendChild(n));
    const head = body.querySelector('[data-au-all]');
    if (head) {
      const can = selectable(visible());
      const on = can.filter(x => st.sel.has(x.id)).length;
      head.checked = can.length > 0 && on === can.length;
      head.indeterminate = on > 0 && on < can.length;
    }
    el.foot.innerHTML = footHtml();
  }

  /* 🚩 `step2Summary` was deleted 2026-10-01 with the line it rendered. It
     existed so the date handler could repaint the summary without a full render;
     the summary no longer quotes the date, so neither is needed. */

  /* ---- The host's button ----------------------------------------------------
     THE MENU IS THE COMPONENT'S (owner call 2026-10-01: *"convert this into a
     menu button"*). A host renders a button and calls this; it does not decide
     what the three entries are or what each one opens, because the day a fourth
     arrives it would have to be added to `CRS-10` and `CRS-01` separately and
     one of them would be missed. `GLB-?`'s menu, so it looks like every other
     one in the product. */
  function menu(anchor, opts) {
    chrome();
    pendingOpts = opts || {};
    LMSMenu.open(anchor, [
      /* NO HINTS (owner call 2026-10-01: *"remove sub texts"*). Each label
         already names its own route — *Search user segments*, *Import via CSV*,
         *From existing courses* — so the second line was the same sentence
         again in a lighter grey, and three of them turned a three-item menu
         into six lines to read. */
      /* 🚩 *Search user segments* (owner call 2026-11-11). The route no longer
         searches people, so the entry that opens it cannot keep saying it
         does. */
      /* 🚩 RENAMED *Search employees* (owner call 2026-12-01: *"name this
         search employees"*), reversing the 2026-11-11 label above. */
      { value: 'search', label: 'Search employees' },
      { value: 'csv', label: 'Import via CSV' },
      { value: 'courses', label: (opts && opts.pickFrom) ? 'From existing sessions' : 'From existing courses' },
    ].concat(ruleEntry(opts)), v => {
      if (v === 'search') { open(opts); return; }
      /* The picker comes BEFORE the panel in both of these — the entry decides
         the state, so there is nothing to show until it has. */
      if (v === 'csv') { el.csv.click(); return; }
      if (v === 'courses') { openCoursePicker(opts); }
      if (v === 'rule') {
        LMSRuleWizard.open({ courseIds: opts.rule.courseIds.slice(), lockCourses: true, onSaved: opts.rule.onSaved });
      }
    }, { align: 'right' });
  }
  /* 🚩 *ASSIGN VIA RULE* (owner call 2026-12-07: *"add assign via rule option
     here as well which opens the same create rule panel with this course pre
     selected and user cannot add any more courses in this flow"*). A FOURTH
     way in, and a different kind: the three above assign people once, this one
     creates an `ASG-02` rule that keeps assigning. So it sits under a
     separator, and only for a host that passes `rule: { courseIds, onSaved,
     disabledReason }` and has loaded `assignment-rule.js` — `CRS-10` (its one
     course) and `CRS-01`'s bulk strip (every selected course, owner call
     2026-12-07) do; `ILT-02` does not, as a rule assigns courses, not sessions. `disabledReason` keeps the
     entry visible but off, with the reason on its tooltip. */
  function ruleEntry(opts) {
    const r = opts && opts.rule;
    if (!r || !Array.isArray(r.courseIds) || !r.courseIds.length || !window.LMSRuleWizard) { return []; }
    return [{ separator: true }, Object.assign({ value: 'rule', label: 'Assign via rule' },
      r.disabledReason ? { disabled: true, tooltip: r.disabledReason } : {})];
  }

  return { open, edit, menu, close, isOpen, directory, segments };
})();
