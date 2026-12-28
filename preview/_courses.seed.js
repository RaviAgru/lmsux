/* =============================================================================
   The course list — `CRS-01`, and anything that needs to name a course
   -----------------------------------------------------------------------------
   Extracted from `course-listing.html`, where these 23 rows were generated inside
   the page. That was fine while `CRS-01` was the only surface that listed courses.
   It stopped being fine when `DOM-114` (Add to course, on `OBJ-01`) needed the
   same list: reading it from `GLB-20` gave only the three courses with seeded
   *outlines*, so the panel offered three targets where the repository has
   twenty-three.

   This is the same extraction `_course-folders.seed.js` and
   `_assessment-folders.seed.js` already went through, and for the same reason —
   a second copy drifts the first time anyone adds a row to one of them.

   **Generated, not authored.** The titles cycle and the numbers are patterned;
   this is a plausible-looking repository, not a designed one. The three courses
   with real detail — crs_1, crs_2, crs_3 — carry it in
   `_course-outlines.seed.js`, which OVERRIDES what is generated here. That layering
   is why `CRS-01` shows crs_1 as *published* (its detail record) rather than
   *unpublished* (this file's cycle).

   Load order: before `_course-outlines.seed.js` has no bearing — the two are read
   together by the consumer — but this file must load before any page that builds a
   course list from it.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_COURSE_PEOPLE = [
  /* Placeholder portraits — the same service calibration-sds uses. External URLs,
     so avatars fall back to initials when offline. Swap for real profile images. */
  /* `role` is the line under the name on `CRS-04`'s Instructor card. §12.78
     dropped that line in 2026-09 because a contributor carried no role; this
     is that gap closed at the source rather than in the view — a contributor
     IS a person with a job title, and the LXP prototype shows it. */
  { name: 'Priya Sharma',   role: 'Principal researcher, Product Design',   imageUrl: 'https://i.pravatar.cc/48?img=47' },
  { name: 'Arun Sethi',     role: 'Head of Learning, People Team',          imageUrl: 'https://i.pravatar.cc/48?img=12' },
  { name: 'Maya Rao',       role: 'Senior manager, Branch Operations',      imageUrl: 'https://i.pravatar.cc/48?img=45' },
  { name: 'Ravi Krishnan',  role: 'Compliance lead, Risk & Controls',       imageUrl: 'https://i.pravatar.cc/48?img=33' },
  { name: 'Farida Qureshi', role: 'Director, Sales Enablement',             imageUrl: 'https://i.pravatar.cc/48?img=26' },
];

window.LMS_COURSES = (function () {
  const PEOPLE = window.LMS_COURSE_PEOPLE;
  const LANGS = [['English', 'Hindi', 'Bahasa'], ['English', 'Hindi'], ['English'],
                 ['English', 'Mandarin', 'Hindi', 'Bahasa']];
  const TITLES = ['Operations Talent Mapping', 'Information Security Awareness 2026',
    'Data Privacy & Protection', 'AML & KYC Certification', 'Consultative Selling Foundations',
    'Branch Operations Certification', 'Manager Essentials: Coaching'];
  /* `archived`, not `retired` (owner call 2026-09-30: *"there is nothing called
     retired, its archived"*). `course.status` carried BOTH keys with nothing
     anywhere defining the difference — §12.35, open since 2026-08. The Archive
     action already wrote `archived`; `retired` reached the screen from this line
     and nowhere else, which is exactly the shape of a key that was never real. */
  /* FOUR STATUSES, and `in_review` is not one of them (owner call 2026-09-30:
     *"there are 4 statuses for course — published, draft, unpublished,
     archived"*). The two `in_review` slots became `unpublished`, which is the
     nearest true thing: both describe a course a learner cannot currently reach,
     and the difference between them was an approval step this product has never
     built. The cycle still lands on all four. */
  const STATUSES = ['unpublished', 'published', 'draft', 'unpublished', 'published', 'archived', 'draft'];
  const ENROLLED = [248, 1204, 96, 412, 58, 733, 0, 321, 1580, 64, 209, 77, 918,
                    145, 402, 36, 671, 254, 89, 1102, 47, 388, 530];
  /* ONE COVER PER TITLE FAMILY (2026-09-21). The seven titles cycle, so the
     seven covers do — a course and its generated "B"/"C" siblings share the
     subject and therefore share the artwork, which is truthful about what this
     list is rather than 23 unrelated pictures pretending to be a catalogue.
     Local SVGs, not photographs: preview pages never fetch, every page must
     open from `file://`, and an external image URL would be a blank box
     offline. Same 424×231 geometry and the same flat-plus-two-translucent-
     circles construction as the three that already existed. */
  const COVERS = ['course-cover-ops.svg', 'course-cover-infosec.svg',
                  'course-cover-privacy.svg', 'course-cover-aml.svg',
                  'course-cover-selling.svg', 'course-cover-branch.svg',
                  'course-cover-coaching.svg'];
  /* COURSE CODES (2026-12-15), for `CRS-01`'s first column — name over code
     (owner call: *"make this first column as title subtitle for the name and
     the unique code of that item"*). The first seven are `LMS_COURSE_CODES`,
     the codes `_course-outlines.seed.js` gives crs_1…crs_7, so the list and the
     builder agree; the generated "B"/"C"/"D" siblings take the family's word
     with 11, 12, 13 — `CRS-<WORD>-<NN>`, the shape `CRS-03`'s generator mints,
     and clear of the 01/02 the detailed courses already use (crs_24 is
     CASH-02, crs_25 OPS-02). The builder's saved code wins over this one in
     `CRS-01`'s `applyCourseStore`. */
  const CODE_WORDS = ['OPS', 'INFOSEC', 'PRIV', 'AML', 'SELL', 'BRANCH', 'MGR'];
  const FIRST_CODES = ['CRS-OPS-01', 'CRS-INFOSEC-26', 'CRS-PRIV-01', 'CRS-AML-01',
                       'CRS-SELL-01', 'CRS-BRANCH-01', 'CRS-MGR-01'];
  const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
  const OBJECTIVES = ['compliance', 'onboarding', 'role_requirement', 'skill_development', 'certification'];
  /* Folders come from their own seed, so the ids are read rather than repeated —
     a hard-coded `fld_00n` here would break the moment a folder was renumbered. */
  const FOLDER_IDS = (window.LMS_COURSE_FOLDERS || []).map(f => f.id);

  return Array.from({ length: 23 }, (_, i) => ({
    id: 'crs_' + (i + 1),
    /* Past the seven real titles, a letter suffix — "Operations Talent Mapping B".
       Obviously generated, which is better than inventing twenty more names that
       would read as a real catalogue nobody designed. */
    title: TITLES[i % TITLES.length] + (i >= TITLES.length ? ' ' + String.fromCharCode(65 + Math.floor(i / TITLES.length)) : ''),
    code: i < TITLES.length ? FIRST_CODES[i]
      : `CRS-${CODE_WORDS[i % CODE_WORDS.length]}-${10 + Math.floor(i / TITLES.length)}`,
    folderId: i % 6 === 5 ? null : (FOLDER_IDS[i % (FOLDER_IDS.length || 1)] || null),
    contributors: [0, 1, 2].slice(0, 1 + (i % 3)).map(k => PEOPLE[(i + k) % PEOPLE.length]),
    status: STATUSES[i % STATUSES.length],
    languages: LANGS[i % LANGS.length],
    lastModified: '21/2/2026',
    /* CREATED ON (2026-11-12, for `CRS-01`'s owner-ordered column list).
       `course.created_at` is a real schema column, so this is preview DATA for a
       field the model has — unlike `ILT-01`'s trio, which is a field the model
       does not (§12.255).
       🚩 CORRELATED WITH `versionNo`, not random, for the reason stated on
       `versionNo` itself: a course on v6 has been round the loop a few times and
       cannot have been created last month. Months back from a fixed January
       2026, one per version step, so the column sorts into the same order the
       version column does and a reader can see why.
       🚩 `d/m/yyyy` LIKE `lastModified` BESIDE IT, which is this seed's existing
       (and unusual) habit of storing the DISPLAY string rather than an ISO date.
       Matched deliberately — `sortValue` already parses that shape back for
       `lastModified`, and one field in each format would be the real trap. */
    createdAt: (function () {
      const v = (function () { return 1 + (i % 6); })();
      const d = new Date(2026, 0, 14);
      d.setMonth(d.getMonth() - v * 3);
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    })(),
    deliveryType: ['elearning', 'blended', 'ilt'][i % 3],
    difficulty: DIFFICULTIES[i % 3],
    learningObjective: i % 7 === 6 ? null : OBJECTIVES[i % 5],
    enrolledCount: ENROLLED[i],
    /* The version this course is on. Generated, and deliberately CORRELATED with
       status rather than random: a draft has never been published, so it is on
       v1, and an archived course has been round the loop a few times.
       A published course somewhere in between. Random numbers here would put a
       v6 next to a Draft and make the column look like it means nothing.
       🚩 The three detailed courses state their own `versionNo` in
       `_course-outlines.seed.js`, which overrides this — same layering as
       `status` and `enrolledCount` above. */
    versionNo: (function () {
      const st = STATUSES[i % STATUSES.length];
      if (st === 'draft') { return 1; }
      /* Unpublished means it WAS published, so it is past v1 — one more reason
         the rename is not just a relabel. */
      if (st === 'unpublished') { return 1 + (i % 2); }
      if (st === 'published') { return 2 + (i % 3); }
      return 3 + (i % 4);                       // archived
    })(),
    /* Read by `GLB-30`'s card and anything else that draws a course. The three
       detailed courses state the same path again in `_course-outlines.seed.js`;
       that file overrides this one, and both name the same file. */
    thumbUrl: '../src/assets/img/' + COVERS[i % COVERS.length],
    selected: false,
  }));
})();

/* `crs_24` — the DRAFT course for testing the first-publish dialog
   (2026-11-27; see `_course-outlines.seed.js`). Appended after the 23
   generated rows, the same row shape as `crs_1`. */
(function () {
  const base = window.LMS_COURSES[0];
  window.LMS_COURSES.push(Object.assign({}, base, {
    id: 'crs_24',
    title: 'Cash Room Controls — Certification',
    code: 'CRS-CASH-02',
    status: 'draft',
    enrolledCount: 0,
    versionNo: 1,
    lastModified: '26/11/2026',
    createdAt: '20/11/2026',
    thumbUrl: '../src/assets/img/course-cover-branch.svg',
    selected: false,
  }));
})();

/* `crs_25` — THE APPROVER'S COURSE (2026-12-02; see `_course-outlines.seed.js`
   and `LMS_APPROVAL_REVIEWS`). Published, in Branch Operations, holding Maya
   Rao's edit for `LMS_ME` to approve. */
(function () {
  const base = window.LMS_COURSES[0];
  window.LMS_COURSES.push(Object.assign({}, base, {
    id: 'crs_25',
    title: 'Operations Talent Mapping Approval',
    code: 'CRS-OPS-02',
    status: 'published',
    folderId: 'fld_004',
    enrolledCount: 64,
    versionNo: 3,
    lastModified: '02/12/2026',
    createdAt: '14/10/2026',
    selected: false,
  }));
})();

/* Every seeded code is TAKEN, so `CRS-03`'s clash check and generator see the
   generated siblings' codes too, not only the seven `_course-folders.seed.js`
   lists (2026-12-15). Guarded: a page may load this seed without that one. */
(function () {
  const taken = window.LMS_COURSE_CODES || (window.LMS_COURSE_CODES = []);
  window.LMS_COURSES.forEach(c => { if (c.code && !taken.includes(c.code)) { taken.push(c.code); } });
})();
