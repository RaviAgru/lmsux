/* =============================================================================
   _paths.seed.js — learning paths for `PTH-01`
   -----------------------------------------------------------------------------
   Owner call 2026-12-07: *"add another tab after this as learning paths with
   similar layout as courses with create learning path button which we will
   create after this"*.

   The first three are `LMS Data/seed.sql`'s `learning_path` rows (pth_001–003),
   kept to their code, title, mode, status, ordering, certification and owner;
   their blocks' courses are mapped onto this preview's course ids. The other
   five are dummy rows so the list has enough to search, filter and page.

   Shape:
     id · code · title · description
     mode          'curriculum' | 'program'              (§7.5, `PTH-02.2`)
     status        'draft' | 'published' | 'archived'    — `CRS-01`'s words.
                   The schema's `retired` is read as archived (owner call
                   2026-09-30: *"there is nothing called retired, its archived"*)
     ordering      'sequential' | 'free'
     courseIds     every course across the path's blocks, in order
     skillIds      `path_skill` — the skills rolled up from its blocks
     certMonths    certification validity in months; null when the path
                   awards no certificate (`cert_enabled = 0`)
     enrolled      learners enrolled today
     owner         `{ name, imageUrl }`, a `LMS_COURSE_PEOPLE` face
     updatedAt     last modified
     outline       OPTIONAL — `PTH-02`'s sections and items (`lms-path-store.js`
                   documents the shape). A row without one lists its courseIds
                   as top-level required items.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_PATHS = (function () {
  /* `_courses.seed.js` loads first, so an owner is the same face everywhere. */
  const who = name => (window.LMS_COURSE_PEOPLE || []).find(x => x.name === name) || { name };
  const PRIYA = who('Priya Sharma'), ARUN = who('Arun Sethi'), MAYA = who('Maya Rao'),
        RAVI = who('Ravi Krishnan'), FARIDA = who('Farida Qureshi');
  return [
    { id: 'pth_001', code: 'COMP-2026', title: 'Annual Compliance Curriculum 2026',
      description: 'Mandatory regulatory curriculum for all employees, with a role-specific requirement pool.',
      mode: 'curriculum', status: 'published', ordering: 'sequential',
      courseIds: ['crs_2', 'crs_4', 'crs_9', 'crs_24'], skillIds: ['skl_001', 'skl_003', 'skl_002', 'skl_027', 'skl_028'],
      certMonths: 12, enrolled: 1842, owner: PRIYA, updatedAt: '2026-11-18',
      /* `PTH-02`'s outline (`[LP-PRD]` 6c.2): sections of courses and
         assessments, one optional item, one assessment pinned to its version. */
      outline: [
        { kind: 'section', id: 'sec_p1_a', name: 'Security and privacy', gated: false,
          description: 'The annual refresher every employee takes first.',
          items: [
            { kind: 'course', id: 'itm_p1_1', ref: 'crs_2', required: true },
            { kind: 'assessment', id: 'itm_p1_2', ref: 'asm_002', required: true, version: 1 },
          ] },
        { kind: 'section', id: 'sec_p1_b', name: 'Financial crime', gated: true,
          description: 'Opens once the first section is complete.',
          items: [
            { kind: 'course', id: 'itm_p1_3', ref: 'crs_4', required: true },
            { kind: 'course', id: 'itm_p1_4', ref: 'crs_9', required: true },
            { kind: 'assessment', id: 'itm_p1_5', ref: 'asm_001', required: true, version: 3 },
          ] },
        { kind: 'section', id: 'sec_p1_c', name: 'Code of conduct', gated: false, description: '',
          items: [
            { kind: 'course', id: 'itm_p1_6', ref: 'crs_24', required: false },
          ] },
      ] },
    { id: 'pth_002', code: 'ENG-RAMP', title: 'New Engineer Ramp-Up',
      description: 'Structured first-90-days journey for new engineers.',
      mode: 'program', status: 'published', ordering: 'free',
      courseIds: ['crs_2', 'crs_25'], skillIds: ['skl_006', 'skl_007', 'skl_008', 'skl_001'],
      certMonths: null, enrolled: 64, owner: ARUN, updatedAt: '2026-10-30' },
    { id: 'pth_003', code: 'COMP-RECERT', title: 'Compliance Recertification (Refresher)',
      description: 'Lightweight refresher path triggered when a compliance certification expires.',
      mode: 'curriculum', status: 'published', ordering: 'sequential',
      courseIds: ['crs_2'], skillIds: ['skl_001'],
      certMonths: 12, enrolled: 213, owner: PRIYA, updatedAt: '2026-09-02' },
    { id: 'pth_004', code: 'BRANCH-ONB', title: 'Branch Staff Onboarding',
      description: 'Week-by-week onboarding for new branch staff: operations, cash and customer service.',
      mode: 'program', status: 'published', ordering: 'sequential',
      courseIds: ['crs_1', 'crs_6', 'crs_24', 'crs_5'], skillIds: ['skl_026', 'skl_027', 'skl_025'],
      certMonths: null, enrolled: 388, owner: MAYA, updatedAt: '2026-11-26' },
    { id: 'pth_005', code: 'MGR-ESS', title: 'First-time Manager Essentials',
      description: 'Coaching, feedback and performance conversations for newly promoted managers.',
      mode: 'program', status: 'draft', ordering: 'free',
      courseIds: ['crs_7', 'crs_14'], skillIds: ['skl_018', 'skl_019', 'skl_021'],
      certMonths: null, enrolled: 0, owner: FARIDA, updatedAt: '2026-12-04' },
    { id: 'pth_006', code: 'SALES-CERT', title: 'Consultative Selling Certification',
      description: 'Certification track for relationship managers, renewed every two years.',
      mode: 'curriculum', status: 'published', ordering: 'sequential',
      courseIds: ['crs_5', 'crs_12', 'crs_19'], skillIds: ['skl_013', 'skl_014', 'skl_016'],
      certMonths: 24, enrolled: 152, owner: RAVI, updatedAt: '2026-08-14' },
    { id: 'pth_007', code: 'AML-2025', title: 'AML & KYC Curriculum 2025',
      description: 'Last year\'s financial-crime curriculum, replaced by the 2026 compliance curriculum.',
      mode: 'curriculum', status: 'archived', ordering: 'sequential',
      courseIds: ['crs_4', 'crs_11'], skillIds: ['skl_002'],
      certMonths: 12, enrolled: 0, owner: RAVI, updatedAt: '2026-01-31' },
    { id: 'pth_008', code: 'DATA-LIT', title: 'Data Literacy for Analysts',
      description: 'Suggested order for analysts building querying and visualisation skills.',
      mode: 'program', status: 'draft', ordering: 'free',
      courseIds: ['crs_3', 'crs_10'], skillIds: ['skl_007', 'skl_022', 'skl_023'],
      certMonths: null, enrolled: 0, owner: ARUN, updatedAt: '2026-12-06' },
  ];
}());
