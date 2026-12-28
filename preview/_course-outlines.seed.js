/* =============================================================================
   Course outlines and course details — `CRS-03` edit mode
   -----------------------------------------------------------------------------
   What a course actually CONTAINS, so the builder has something real to open.
   Outlines hold **object ids, not object records** — that is the whole point of a
   reusable learning object, and it is what makes an edit inside a course land on
   the repository's record rather than on a private copy.

   Ids resolve against `_objects.seed.js` through `GLB-17`. A course that
   references an object that has since been deleted renders an honest missing row
   rather than vanishing it, so the broken reference is visible.

   🚩 `course_item` exists in `schema.sql` (course_id · position · **section** ·
   item_type · item_id · is_required) but `section` there is a plain TEXT label,
   not a row. This preview models sections as real nodes with their own id and
   order, because they can be renamed, reordered and collapsed. Master reference
   §12.28.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_COURSE_OUTLINES = {
  /* crs_1 · Operations Talent Mapping — the fully-worked example: two sections,
     a mix of types, plus one object sitting loose at the root. */
  crs_1: [
    { kind: 'section', id: 'sec_c1_a', title: 'Before you start', collapsed: false,
      description: 'Context first — what the role covers and who to go to before you touch a live account.',
      items: [
        /* 🚩 PINNED TO v1 WHILE THE LIBRARY IS ON v3 (2026-10-27) — the
           seeded out-of-date placement. `version` is the library version this
           course was PUBLISHED against; a node without one follows the library,
           which is every other placement in every other course. */
        { ref: 'obj_031', version: 1 },   // New Joiner Handbook · document, behind the library
        { ref: 'obj_024' },   // Customer Conversations Masterclass · video
      ] },
    { kind: 'section', id: 'sec_c1_b', title: 'Core practice', collapsed: false,
      description: 'The day-to-day work, in the order you will meet it.',
      items: [
        { ref: 'obj_045' },   // Secure Coding Practices · SCORM
        { ref: 'obj_013' },   // Cash Handling SOP · document
        { ref: 'obj_023' },   // Branch Safety Walkthrough · video
      ] },
    { ref: 'obj_043' },       // Accessible Design Basics · xAPI, loose at the root
    /* 🚩 TWO ILT EVENTS, SEEDED 2026-11-11 so `CRS-10`'s Sessions tab has a
       course to stand on — and TWO rather than one deliberately, because the
       tab GROUPS by event and a single group is not a grouping. Until today no
       seeded outline held an `itemType: 'ilt'` node at all, so every ILT the
       preview could show had to be created in the builder first; `CRS-01` has
       called this course *Blended* since it was written, which was a claim its
       own outline did not support.
       Both are references into `_ilt.seed.js`, not inline records — a borrowed
       event is the common case and the one `GLB-36` resolves through
       `iltEvent()`. `crs_1` carries 20 roster rows, which is what gives the
       registration and attendance panels real people to list. */
    { ref: 'ilte_002', itemType: 'ilt' },   // Branch Operations Induction
    { ref: 'ilte_004', itemType: 'ilt' },   // Coaching Conversations Lab
  ],

  /* crs_2 · Information Security Awareness 2026 — one section, so the "drag out
     to the root" gesture has somewhere to go. */
  crs_2: [
    { kind: 'section', id: 'sec_c2_a', title: 'Annual refresher', collapsed: false,
      description: 'Everything the yearly certification asks for, in one pass.',
      items: [
        { ref: 'obj_003' },   // Data Privacy Policy 2026 · document
        { ref: 'obj_030' },   // AML Red Flags Checklist · document
        { ref: 'obj_015' },   // Q3 2026 Product Update Deck · document
      ] },
    { kind: 'section', id: 'sec_c2_b', title: 'The basics', collapsed: false,
      description: 'What every employee has to be able to do, whatever their role.',
      items: [
        { ref: 'obj_001' },   // Information Security Essentials · video
        { ref: 'obj_002' },   // Phishing Recognition Simulation · scorm
      ] },
    /* 2026-11-23 — *Courses used in* on `ILT-01` (owner call: *"with well
       seeded data so that it shows the correct number"*). The live briefing
       belongs with the awareness course it is the in-person half of. */
    { ref: 'ilte_003', itemType: 'ilt' },   // Security Awareness Live Briefing
  ],

  /* crs_3 · Data Privacy & Protection — flat, no sections at all. The outline has
     to read correctly without them. */
  crs_3: [
    { ref: 'obj_003' },
    { ref: 'obj_033' },       // Incident Escalation Matrix
    { ref: 'obj_004' },       // GDPR & APAC Privacy Law Primer · rich_page
  ],

  /* =========================================================================
     THE OUTLINES BELOW EXIST SO THE USED-IN GRAPH CAN BE TRUE (2026-10-21)
     -------------------------------------------------------------------------
     Owner call: *"I want you to seed it correctly and show correct data at both
     places."* `_usage.seed.js` claimed fourteen placements in courses that had
     NO OUTLINE AT ALL, and every object record carried a `usedInCount` that
     agreed with neither. Three representations of one fact, none of them
     checkable against the others.

     🚩 THE OUTLINE IS NOW THE ONLY AUTHORED SOURCE and the other two derive
     from it — see `_usage.seed.js`, which walks these, and `OBJ-01`'s Used In
     column, which asks the same function the publish dialog does. So a course
     that holds an object is the ONE place that fact is written, and the number
     in the table, the list in the dialog and the panel cannot disagree.

     The placements below are the ones `_usage.seed.js` used to assert, made
     real — so the demo keeps the shape it had and the claims stop being
     fiction. `obj_008`–`obj_010` are deliberately NOT here: they belonged to
     *Engineering Onboarding: Systems & Data*, a course this preview's seed does
     not contain, and inventing it to keep three rows would be the same mistake
     one layer down. They now read as unused, which is true of this dataset.
     ====================================================================== */

  /* crs_4 · AML & KYC Certification — unpublished. Two objects, one section. */
  crs_4: [
    { kind: 'section', id: 'sec_c4_a', title: 'Know your customer', collapsed: false,
      description: 'The checks, in the order a front-line banker performs them.',
      items: [
        { ref: 'obj_005' },   // AML Fundamentals · scorm
        { ref: 'obj_006' },   // KYC Process Walkthrough · video
        { ref: 'obj_104' },   // Escalation Matrix — Quick Reference · rich_text
      ] },
    /* ONE event, loose at the root — the other half of the Sessions tab's demo.
       `crs_1` shows what two events look like grouped; this shows what ONE
       looks like, which must not read as a group of one. 7 of this course's 9
       roster rows carry an `ilt_registration` session, so it is also the course
       where "who is already booked" is seeded rather than derived. */
    { ref: 'ilte_001', itemType: 'ilt' },   // AML Red Flags — Practitioner Workshop
  ],

  /* crs_5 · Consultative Selling Foundations — published. */
  crs_5: [
    { ref: 'obj_011' },       // Consultative Selling Framework · video
    { ref: 'obj_012' },       // Handling Price Objections · xapi
    { ref: 'obj_105' },       // Code Review Checklist · rich_text
    { ref: 'ilte_005', itemType: 'ilt' },   // Consultative Selling Masterclass (2026-11-23)
  ],

  /* crs_6 · Branch Operations Certification — ARCHIVED, which is the state the
     publish dialog's course list most needs to show: an object can be held by a
     course nobody is taking any more, and the list says so rather than leaving
     the admin to wonder why the count is higher than the live courses. */
  crs_6: [
    { kind: 'section', id: 'sec_c6_a', title: 'On the floor', collapsed: false,
      description: 'Everything that happens with a customer in front of you.',
      items: [
        { ref: 'obj_013' },   // Cash Handling SOP · document
        { ref: 'obj_016' },   // Incident Reporting Quick Guide · rich_page
        { ref: 'obj_104' },   // Escalation Matrix — Quick Reference · rich_text
      ] },
    /* 🚩 THE SECOND PLACEMENT OF ONE EVENT, AND IT IS THE POINT OF THIS LINE
       (2026-11-11). `ilte_001` is already on `crs_4`; until this was added, NO
       seeded event sat on more than one course — so B6.1's whole premise, which
       the owner restated as *"one ILT can be part of multiple courses"*, was
       true of the model and false of the data. `ILT-03`'s course quick filter
       is the control that needs it: with one placement it has a single option
       and is withheld, so the feature could not be seen at all.
       The pairing is real rather than convenient: AML red flags are a front-
       line banker's job, and this is the front-line banker's course. It also
       makes `ILT-03`'s register genuinely wider than either course's — the
       thing §12.244(b) is about — because `crs_6`'s four learners are not on
       `crs_4`'s nine. */
    { ref: 'ilte_001', itemType: 'ilt' },   // AML Red Flags — Practitioner Workshop
    { ref: 'ilte_002', itemType: 'ilt' },   // Branch Operations Induction (2026-11-23) — the certification's own induction
  ],

  /* crs_7 · Manager Essentials: Coaching — DRAFT. The third status, so a single
     object (`obj_104`) is held by an unpublished, an archived and a draft course
     at once: publishing it opens the dialog on all three tones. */
  crs_7: [
    { ref: 'obj_014' },       // Giving Effective Feedback · video
    { ref: 'obj_104' },       // Escalation Matrix — Quick Reference · rich_text
    { ref: 'ilte_004', itemType: 'ilt' },   // Coaching Conversations Lab (2026-11-23) — the coaching course's practice lab
  ],
};

/* The course-level fields `CRS-01`'s procedural seed does not carry. Only the
   courses with outlines need them — everything else opens on defaults. */
window.LMS_COURSE_DETAILS = {
  crs_1: {
    title: "Operations Talent Mapping",
    /* Course thumbnails. Flat SVG files rather than photography or a data URI: they
       are seed art, a photo would imply the product ships one, and a file keeps the
       seed readable. Local, so the page still renders opened straight from disk —
       preview pages never fetch. 424×231, the Figma's ratio. */
    thumbUrl: '../src/assets/img/course-cover-ops.svg',
    /* `provider` is the course's Source (CSV row 20 — "Provider, not Vendor, so one
       word covers ILT and every other course type"). `enrolledCount` drives the
       learner page's social proof.
       `enrolledCount` used to have to be kept equal to `ENROLLED[0]` in
       course-listing.html by hand. It no longer does: `CRS-01` reads this seed
       through `GLB-20` and lets it override the row, so this file is the one copy
       and the procedural array is only a fallback for the courses not described
       here. */
    provider: 'Internal L&D',
    enrolledCount: 248,
    /* Assigned segments, by reference — the segment owns its own headcount, so a
       course holding a copy would go stale the moment someone joins the team. */
    segments: ['seg_001', 'seg_002'],
    /* Aggregates over `enrollment` for this course: `started` counts in_progress +
       completed, `completed` counts completed. Seeded because the preview has no
       enrolment rows — in production `CRS-03.3` reads them, it does not store them. */
    stats: { started: 176, completed: 118 },
    code: 'CRS-OPS-01',
    description: 'What every branch operations hire needs before their first shift.',
    /* 🚩 SEEDED HELD-BACK EDIT (2026-11-25) — the PUBLISHED *About the course* was
       the one below; the record's `fullDescription` is an edit nobody has
       published. (It was the one-line description until that field was removed
       the same afternoon.) `CRS-03` lays
       it over the backfilled baseline, `CRS-01` reads it until the first save
       writes `hasUnpublishedChanges`. Gives `GLB-55`'s mark a row to stand on. */
    heldBack: { fullDescription: '<p>A practical induction for branch operations.</p>' },
    fullDescription: '<p>A practical induction for branch operations: the handbook, '
      + 'the conversations, the controls and the safety walkthrough.</p>'
      + '<p>Finish it in the order shown — each item unlocks the next.</p>',
    folderId: 'fld_004',
    difficultyLevel: 'beginner',
    learningObjective: 'onboarding',
    durationMinutes: 95,
    sequencing: 'strict',
    /* ---- the facts `CRS-04`'s card lists, 2026-10-21 -----------------------
       Every one of these is a field `CRS-03` writes, and the LXP course-detail
       layout states all seven. They were absent here only because the old
       layout showed three — so a seeded course rendered a card with four empty
       rows and read as a half-built record rather than a thin seed. `TPL-10`
       drops an empty row rather than dashing it, which is what the OTHER
       seeded courses still demonstrate. */
    category: 'Compliance',
    languages: ['English', 'Hindi'],
    credits: 20,
    certificateEnabled: true,
    certificateTemplate: 'completion',
    certificateValidityMonths: 12,
    /* The Instructor card. First contributor wins — the design shows one.
       🚩 WRITTEN OUT, not `window.LMS_COURSE_PEOPLE[2]`. This file is loaded
       BEFORE `_courses.seed.js` on `CRS-03` and without it at all on `CRS-04`
       and `CRS-08`, so a reference to that array is `undefined[2]` on three of
       the ten pages that load this one. A seed may not depend on another
       seed's load order. */
    contributors: [
      { name: 'Maya Rao',     role: 'Senior manager, Branch Operations',    imageUrl: 'https://i.pravatar.cc/48?img=45' },
      { name: 'Priya Sharma', role: 'Principal researcher, Product Design', imageUrl: 'https://i.pravatar.cc/48?img=47' },
    ],
    skills: [{ id: 'skl_004', name: 'Code of Conduct', level: 2 },
             { id: 'skl_011', name: 'Cash handling', level: 2 },
             { id: 'skl_012', name: 'Customer conversations', level: 1 }],
    /* `TPL-10`'s "What you'll learn". Seeded on this course only, so both the
       populated list and the empty state are reachable in the preview — the other
       courses have none and show the section's own prompt instead. */
    outcomes: [
      'Open and close the cash room under dual control',
      'Escalate a shortfall the same day, in writing',
      'Run a customer conversation that holds up on a call review',
      'Find the fire exits and the assembly point without asking',
    ],
    topics: ['Onboarding', 'Branch'],
    /* `docPages` is what `DOM-87` renders — the converter's page HTML, not the
       original file. A material without it previews as "not converted yet", which
       is a real state but a poor one to demo the panel with, so the seeded files
       carry pages. `docKind` only decides page shape: 'page' is portrait A4,
       'slide' is 16:9. */
    materials: [
      { id: 'mat_c1_1', name: 'Branch induction checklist.pdf', sizeBytes: 486000, ext: 'pdf',
        docKind: 'page',
        docPages: [
          "<h1>Branch Induction Checklist</h1><p class='doc-lede'>Retail Operations · for the first two weeks</p><p>Work down it in order. Your branch manager signs each block off before the next one opens.</p>",
          "<h2>Week one — the floor</h2><ul><li>Opening and closing routine, observed twice</li><li>Cash drawer count and the two-person rule</li><li>Where the panic strip is, and when it is used</li><li>Customer handover script for a queue over four</li></ul>",
          "<h2>Week two — the back office</h2><ul><li>Safe access log and who may countersign</li><li>Incident form — what counts as reportable</li><li>Escalation ladder to the area manager</li></ul><p>Anything unsigned at day ten goes to your manager, not to you.</p>",
        ] },
      { id: 'mat_c1_2', name: 'Cash handling quick reference.pptx', sizeBytes: 1240000, ext: 'pptx',
        docKind: 'slide',
        docPages: [
          "<h1>Cash Handling</h1><p class='doc-lede'>Quick reference · keep at the till</p>",
          "<h2>The two-person rule</h2><p>Any drawer movement over <strong>£500</strong> needs a second signature. No exceptions for a queue.</p>",
          "<h2>If a count is short</h2><ul><li>Stop. Do not recount alone.</li><li>Call the duty manager.</li><li>Incident form the same shift — not the next one.</li></ul>",
        ] },
    ],
    status: 'published',
    versionNo: 3,
  },
  crs_2: {
    title: "Information Security Awareness 2026",
    thumbUrl: '../src/assets/img/course-cover-infosec.svg',
    provider: 'KnowBe4',
    enrolledCount: 1204,   // = ENROLLED[1] in course-listing.html
    segments: ['seg_005', 'seg_007', 'seg_003'],
    stats: { started: 1102, completed: 964 },
    code: 'CRS-INFOSEC-26',
    description: 'The annual security and privacy refresher. Mandatory for all staff.',
    /* 🚩 SEEDED HELD-BACK EDIT (2026-11-25) — the PUBLISHED *About the course* was
       the one below; the record's `fullDescription` is an edit nobody has
       published. (It was the one-line description until that field was removed
       the same afternoon.) `CRS-03` lays
       it over the backfilled baseline, `CRS-01` reads it until the first save
       writes `hasUnpublishedChanges`. Gives `GLB-55`'s mark a row to stand on. */
    heldBack: { fullDescription: '<p>Covers phishing, device handling and the reporting path.</p>' },
    fullDescription: '<p>Covers phishing, device handling, data privacy and the reporting path.</p>',
    folderId: 'fld_010',
    difficultyLevel: 'intermediate',
    learningObjective: 'compliance',
    durationMinutes: 45,
    recurrence: '12m',
    certificateEnabled: 1,
    certificateValidityMonths: 12,
    skills: [
      { id: 'skl_003', name: 'Data Privacy & Protection', level: 3 },
      { id: 'skl_002', name: 'AML & KYC', level: 2 },
    ],
    topics: ['Compliance'],
    status: 'published',
    versionNo: 2,
  },
  crs_3: {
    title: "Data Privacy & Protection",
    thumbUrl: '../src/assets/img/course-cover-privacy.svg',
    provider: 'Internal L&D',
    enrolledCount: 96,     // = ENROLLED[2] in course-listing.html
    code: 'CRS-PRIV-01',
    description: 'How we handle personal data, and what to do when something goes wrong.',
    folderId: 'fld_012',
    difficultyLevel: 'beginner',
    learningObjective: 'compliance',
    skills: [{ id: 'skl_003', name: 'Data Privacy & Protection', level: 2 }],
    status: 'draft',
    versionNo: 1,
  },
  /* =========================================================================
     DETAIL RECORDS FOR THE FOUR COURSES THAT GAINED AN OUTLINE (2026-10-21)
     -------------------------------------------------------------------------
     🚩 THE COMMENT ABOVE SAYS *"only the courses with outlines need them"*, and
     giving `crs_4`–`crs_7` outlines is exactly what made that true of them.
     Without these, `CRS-04` opened on **Untitled course** with a correct
     contents list underneath — the outline resolved every object by name while
     the page above it had no idea which course it was. Found by opening the new
     outlines rather than by reading, which is the point of opening them.

     Kept to what the surfaces actually read: name, artwork, provenance, the two
     classification fields and one skill — a course cannot publish without a
     skill, so a seeded course with none would fail a gate it was never meant to
     test. Statuses match `_courses.seed.js`, which is where `CRS-01` reads them
     from; a detail record that disagreed with the row would be the same class
     of split this whole pass removed.
     ====================================================================== */

  crs_4: {
    title: 'AML & KYC Certification',
    thumbUrl: '../src/assets/img/course-cover-aml.svg',
    provider: 'Internal L&D',
    enrolledCount: 184,
    code: 'CRS-AML-01',
    description: 'What a front-line banker has to spot, and the reporting path when they do.',
    folderId: 'fld_012',
    difficultyLevel: 'intermediate',
    learningObjective: 'compliance',
    skills: [{ id: 'skl_001', name: 'AML & KYC', level: 3 }],
    status: 'unpublished',
    versionNo: 2,
  },

  crs_5: {
    title: 'Consultative Selling Foundations',
    thumbUrl: '../src/assets/img/course-cover-selling.svg',
    provider: 'Internal L&D',
    enrolledCount: 132,
    code: 'CRS-SELL-01',
    description: 'Selling by understanding the problem first — the questions, and what to do with the answers.',
    folderId: 'fld_004',
    difficultyLevel: 'intermediate',
    learningObjective: 'upskilling',
    skills: [{ id: 'skl_008', name: 'Consultative Selling', level: 2 }],
    status: 'published',
    versionNo: 3,
  },

  crs_6: {
    title: 'Branch Operations Certification',
    thumbUrl: '../src/assets/img/course-cover-branch.svg',
    provider: 'Internal L&D',
    enrolledCount: 211,
    code: 'CRS-BRANCH-01',
    description: 'The controls every branch runs on, certified annually.',
    folderId: 'fld_004',
    difficultyLevel: 'beginner',
    learningObjective: 'compliance',
    skills: [{ id: 'skl_004', name: 'Code of Conduct', level: 2 }],
    /* ARCHIVED, and it is the only archived course with an outline — which is
       what lets the publish dialog show an archived row beside a live one. */
    status: 'archived',
    versionNo: 4,
  },

  crs_7: {
    title: 'Manager Essentials: Coaching',
    thumbUrl: '../src/assets/img/course-cover-coaching.svg',
    provider: 'Internal L&D',
    enrolledCount: 64,
    code: 'CRS-MGR-01',
    description: 'The conversations a first-time manager has to be able to hold.',
    folderId: 'fld_005',
    difficultyLevel: 'beginner',
    learningObjective: 'onboarding',
    skills: [{ id: 'skl_009', name: 'Coaching', level: 2 }],
    status: 'draft',
    versionNo: 1,
  },

};

/* =============================================================================
   🚩 THE FIELDS EVERY LIVE COURSE WAS MISSING (2026-11-27, owner call: *"I see
   this error everytime i try save and publish on a already published course,
   this should not happen because these checks also exist on first time
   publish, correct this data"*).
   -----------------------------------------------------------------------------
   `CRS-03`'s gate requires Course Validity (from), Enrolment Validity and a
   Duration — the same three it would have required on the FIRST publish — and
   the detail records above predate all three fields, so every course that has
   ever been live (published, unpublished or archived) failed its own republish.
   A record that went live passed the gate when it did; its seed has to say so.
   Filled here rather than edited into each record above, so the correction is
   one readable block. Only where the field is absent — a value already there
   wins. The two seeded DRAFTS (`crs_3`, `crs_7`) are left incomplete on purpose:
   a draft may be unfinished, and the gate is what tells you so.
   ============================================================================= */
(function () {
  const FILL = {
    crs_1: { courseValidityFrom: '2026-01-05', enrollmentValidityDays: 30 },
    crs_2: { courseValidityFrom: '2026-01-01', courseValidityTo: '2026-12-31', enrollmentValidityDays: 30 },
    crs_4: { courseValidityFrom: '2026-02-01', enrollmentValidityDays: 45, durationMinutes: 120 },
    crs_5: { courseValidityFrom: '2026-03-02', enrollmentValidityDays: 60, durationMinutes: 90 },
    crs_6: { courseValidityFrom: '2026-01-15', enrollmentValidityDays: 60, durationMinutes: 150 },
  };
  Object.keys(FILL).forEach(id => {
    const d = window.LMS_COURSE_DETAILS[id];
    if (!d) { return; }
    Object.keys(FILL[id]).forEach(k => { if (d[k] == null || d[k] === '') { d[k] = FILL[id][k]; } });
  });
})();

/* =============================================================================
   🚩 A DRAFT COURSE FOR TESTING THE FIRST-PUBLISH DIALOG (2026-11-27, owner
   call: *"seed 1 each in courses, learning objects, assessments as well for
   testing the same"*). `crs_24` — Cash Room Controls — is the only seeded
   course that passes `CRS-03`'s publish gate as it stands: `crs_1`'s details
   copied, with the two fields every seeded course lacks (Course Validity from,
   Enrolment validity) filled, status `draft` and a two-item outline of
   published Branch Operations objects — no ILT, so no event's *Used in N
   courses* moves. Listed in `_courses.seed.js`, placed in Branch Operations.
   ============================================================================= */
window.LMS_COURSE_OUTLINES.crs_24 = [
  { kind: 'section', id: 'sec_c24_a', title: 'Before the cash room', collapsed: false,
    description: 'The procedure, then the floor it runs on.',
    items: [{ ref: 'obj_013' }, { ref: 'obj_031' }] },
];
window.LMS_COURSE_DETAILS.crs_24 = (function () {
  const base = JSON.parse(JSON.stringify(window.LMS_COURSE_DETAILS.crs_1));
  delete base.heldBack;
  return Object.assign(base, {
    title: 'Cash Room Controls — Certification',
    code: 'CRS-CASH-02',
    description: 'Dual custody, the vault log and the end-of-day count, for everyone who holds a cash-room key.',
    fullDescription: '<p>Everything a keyholder needs before their first cash-room shift: the procedure, the log and the count.</p>',
    thumbUrl: '../src/assets/img/course-cover-branch.svg',
    enrolledCount: 0,
    stats: { started: 0, completed: 0 },
    durationMinutes: 45,
    courseValidityFrom: '2026-12-01',
    courseValidityTo: null,
    enrollmentValidityDays: 30,
    status: 'draft',
    versionNo: 1,
  });
})();

/* =============================================================================
   🚩 THE APPROVER'S COURSE (2026-12-02, owner call: *"build a scenario for 1
   LO, 1 course, 1 assesment and ILT where when the approver lands, he sees the
   change summary popup with "approve and publish" and "view details" button …
   seed these in branch operations itself with same names as once seeded for
   save and submit scenarios with "approval" as suffix"*).
   -----------------------------------------------------------------------------
   `crs_25` — Operations Talent Mapping Approval — is `crs_1` (`GLB-57`'s maker
   course) copied, PUBLISHED, in Branch Operations, with the two gate fields
   filled so the review summary can open. Its held edit is the one Maya Rao's
   submission note names (`LMS_APPROVAL_REVIEWS` in `_approval.seed.js`): *About
   the course* rewritten for the 2027 cycle with its objectives. `heldBack` is
   the published wording, laid over the backfilled baseline by `CRS-03` — the
   same seed-only device as `crs_1` and `crs_2`.
   🚩 OBJECTIVES LIVE IN *About the course* because `outcomes` has no editor
   (§12.119), so a held `outcomes` edit would be a change nobody could see
   in the form. The outline is four PUBLISHED Branch Operations objects — not
   `crs_1`'s, two of which are unpublished/archived and would be published by
   the approval as a side effect — and no ILT, so no event's *Used in N
   courses* moves.
   ============================================================================= */
window.LMS_COURSE_OUTLINES.crs_25 = [
  { kind: 'section', id: 'sec_c25_a', title: 'Before you start', collapsed: false,
    description: 'Context first — what the role covers and who to go to before you touch a live account.',
    items: [{ ref: 'obj_031' }, { ref: 'obj_016' }] },
  { kind: 'section', id: 'sec_c25_b', title: 'Core practice', collapsed: false,
    description: 'The day-to-day work, in the order you will meet it.',
    items: [{ ref: 'obj_013' }, { ref: 'obj_033' }] },
];
window.LMS_COURSE_DETAILS.crs_25 = (function () {
  const base = JSON.parse(JSON.stringify(window.LMS_COURSE_DETAILS.crs_1));
  return Object.assign(base, {
    title: 'Operations Talent Mapping Approval',
    code: 'CRS-OPS-02',
    fullDescription: '<p>A practical induction for branch operations, refreshed for the 2027 cycle: '
      + 'the handbook, the conversations, the controls and the safety walkthrough.</p>'
      + '<p>By the end you can open and close the cash room under dual control, escalate a '
      + 'shortfall the same day and run a customer conversation that holds up on review.</p>',
    heldBack: { fullDescription: '<p>A practical induction for branch operations: the handbook, '
      + 'the conversations, the controls and the safety walkthrough.</p>'
      + '<p>Finish it in the order shown — each item unlocks the next.</p>' },
    folderId: 'fld_004',
    enrolledCount: 64,
    stats: { started: 41, completed: 22 },
    durationMinutes: 95,
    courseValidityFrom: '2026-01-05',
    courseValidityTo: null,
    enrollmentValidityDays: 30,
    status: 'published',
    versionNo: 3,
  });
})();
