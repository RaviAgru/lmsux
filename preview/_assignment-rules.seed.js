/* =============================================================================
   Assignment rules — `ASG-01`'s rows
   -----------------------------------------------------------------------------
   PREVIEW-AUTHORED (owner call 2026-12-02: *"add a tab called assignment rules
   with a table grid like the attached image and create rule button, we will
   build the create rule page after this"*).

   A rule assigns one or more COURSES to one or more USER SEGMENTS, as Mandatory
   or Optional, from a start date, once or on a recurrence. Courses and segments
   are referenced by id, so the names and headcounts on `ASG-01` are the same
   ones `CRS-10` and `CRS-11` print.

   Shape:
     id            stable key
     code          RUL-NNNN, the admin-facing ID (searchable)
     name          the rule's name
     status        'active' | 'scheduled' | 'inactive' | 'draft'
     inactive      for status 'inactive', why: 'ended' | 'deactivated'
                   ('never' was a saved, never-activated rule until 2026-12-07;
                   it is status 'draft' now, and `ASG-01` reads an old one so)
     endedAt / deactivatedAt   the date that sentence names
     priority      'mandatory' | 'optional' — the same word `CRS-11` uses
     courseIds     courses it assigns
     segmentIds    who it assigns them to
     startAt       *Assign from*
     recurMonths   null for *Doesn't repeat*
     nextRunAt     the next recurrence, when there is one
     ends / endsOn `ASG-02`'s Ends: 'never' (or absent) | 'date' + endsOn |
                   'cycles' + endsAfter. Two inactive rules carry a date so
                   `ASG-01`'s Activate dialog shows both cases (2026-12-07):
                   RUL-0009's has passed, RUL-0011's has not
     learners      people reached on the last run (active, inactive); absent
                   when it has never run
     createdBy     the admin who created the rule — `{ name, imageUrl }`, a
                   `LMS_COURSE_PEOPLE` face (owner call 2026-12-02: *"remove
                   assign from column and add created by and created on
                   columns"*)
     createdAt     the day it was created, on or before `startAt`

   🚩 Invented for the preview, and ahead of the schema: `enrollment_rule`
   holds ONE target (`target_type`, `target_id`), a boolean `is_active` and
   `recurrence_months`. Several courses per rule, a Scheduled state, an end
   date and a next-run date are not in it — §12.296.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_ASSIGNMENT_RULES = (function () {
  /* `LMS_COURSE_PEOPLE` faces, so a rule's creator looks like the same person
     on every listing. `_courses.seed.js` loads first on `assignment-rules.html`. */
  const who = name => (window.LMS_COURSE_PEOPLE || []).find(x => x.name === name) || { name };
  const PRIYA = who('Priya Sharma'), ARUN = who('Arun Sethi'), MAYA = who('Maya Rao'),
        RAVI = who('Ravi Krishnan'), FARIDA = who('Farida Qureshi');
  return [
  { id: 'rul_012', createdBy: RAVI, createdAt: '2026-01-12', code: 'RUL-0012', name: 'Annual information security',
    status: 'active', priority: 'mandatory',
    courseIds: ['crs_2', 'crs_3'], segmentIds: ['seg_004', 'seg_006'],
    startAt: '2026-01-25', recurMonths: 12, nextRunAt: '2027-01-25', learners: 1077 },
  { id: 'rul_015', createdBy: MAYA, createdAt: '2026-01-20', code: 'RUL-0015', name: 'Branch operations refresher',
    status: 'active', priority: 'mandatory',
    courseIds: ['crs_1'], segmentIds: ['seg_001'],
    startAt: '2026-02-01', recurMonths: 6, nextRunAt: '2027-02-01', learners: 1284 },
  { id: 'rul_018', createdBy: RAVI, createdAt: '2026-01-08', code: 'RUL-0018', name: 'AML and KYC recertification',
    status: 'active', priority: 'mandatory',
    courseIds: ['crs_4', 'crs_24', 'crs_6'], segmentIds: ['seg_001', 'seg_006'],
    startAt: '2026-01-25', recurMonths: 12, nextRunAt: '2027-01-01', learners: 1458 },
  { id: 'rul_019', createdBy: ARUN, createdAt: '2025-12-15', code: 'RUL-0019', name: 'New joiner induction',
    status: 'active', priority: 'mandatory',
    courseIds: ['crs_1'], segmentIds: ['seg_002'],
    startAt: '2026-01-01', recurMonths: null, nextRunAt: null, learners: 312 },
  { id: 'rul_024', createdBy: RAVI, createdAt: '2026-11-24', code: 'RUL-0024', name: 'Overdue compliance follow-up',
    status: 'active', priority: 'mandatory',
    courseIds: ['crs_2', 'crs_4', 'crs_3'], segmentIds: ['seg_009'],
    startAt: '2026-12-01', recurMonths: 3, nextRunAt: '2027-03-01', learners: 41 },
  { id: 'rul_021', createdBy: FARIDA, createdAt: '2026-11-28', code: 'RUL-0021', name: 'Manager coaching refresher',
    status: 'scheduled', priority: 'optional',
    courseIds: ['crs_7'], segmentIds: ['seg_003'],
    startAt: '2026-12-15', recurMonths: 6, nextRunAt: '2027-06-15' },
  { id: 'rul_009', createdBy: MAYA, createdAt: '2025-03-18', code: 'RUL-0009', name: 'Quarterly cash room check',
    status: 'inactive', inactive: 'ended', endedAt: '2026-11-30', ends: 'date', endsOn: '2026-11-30', priority: 'mandatory',
    courseIds: ['crs_24'], segmentIds: ['seg_010'],
    startAt: '2025-04-01', recurMonths: 3, nextRunAt: null, learners: 58 },
  { id: 'rul_011', createdBy: ARUN, createdAt: '2026-02-16', code: 'RUL-0011', name: 'Code of Conduct catch-up',
    status: 'inactive', inactive: 'deactivated', deactivatedAt: '2026-10-12', ends: 'date', endsOn: '2027-06-30', priority: 'mandatory',
    courseIds: ['crs_3'], segmentIds: ['seg_008'],
    startAt: '2026-03-01', recurMonths: 12, nextRunAt: null, learners: 96 },
  { id: 'rul_023', createdBy: PRIYA, createdAt: '2026-11-30', code: 'RUL-0023', name: 'Contractor onboarding',
    status: 'draft', priority: 'mandatory',
    courseIds: ['crs_2', 'crs_3'], segmentIds: ['seg_007'],
    startAt: '2027-01-05', recurMonths: 12, nextRunAt: '2028-01-05' },
];
})();
