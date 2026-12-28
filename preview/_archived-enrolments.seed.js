/* =============================================================================
   Archived enrolments from EARLIER CYCLES — `CRS-12`'s second source
   -----------------------------------------------------------------------------
   PREVIEW-AUTHORED (2026-12-01, owner call: *"a course can be run in continuous
   cycles and every time a new cycle is assigned, the older enrolment gets
   archived and a new one is created for the same employee, keeping them here
   will increase this table so we need a separate tab to maintain those rows"*).

   WHY A SEPARATE LIST, NOT MORE ROWS IN `_roster.seed.js`. The roster is one
   row per employee per course, and every row action in `CRS-10` finds its row
   by `employeeId`. A second row for the same person — last year's cycle — would
   make that lookup return whichever came first, so a click on the old record
   could act on the live one. These rows carry their own `archiveId` and never
   enter `roster()`; `CRS-12` reads them beside the roster's own admin-archived
   rows.

   Shape: a roster row, plus
     archiveId  unique per archived record
     cycle      the run it belonged to (the course's 2025 cycle, 2024 …)
     archive    { by, at, reason } — `by: 'System'` because a new cycle archives
                the old enrolment automatically; nobody pressed a button

   🚩 Invented for the preview. The cycle concept has no schema yet (no
   `enrollment.cycle`, no recurrence rule on the course) — §12.292.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_ARCHIVED_ENROLMENTS = {
  crs_1: [
    /* --- 2025 cycle, archived when the 2026 cycle was assigned on 1 Sep 2026 --- */
    { archiveId: 'arc_001', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_012', name: 'Budi Santoso', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-09-04T09:00:00Z', completedAt: '2025-09-22T14:10:00Z', score: 88.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned.' } },
    { archiveId: 'arc_002', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_019', name: 'Joseph Abraham', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-09-10T09:00:00Z', completedAt: '2025-10-28T11:40:00Z', score: 79.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned.' } },
    { archiveId: 'arc_003', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_022', name: 'Zoya Khan', department: 'Engineering', status: 'in_progress', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-11-12T09:00:00Z', completedAt: null, score: null, done: 3, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned. Not completed in the 2025 cycle.' } },
    { archiveId: 'arc_004', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_004', name: 'Rahul Menon', department: 'Engineering', status: 'not_passed', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-09-20T09:00:00Z', completedAt: null, score: 61.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned. Did not pass the Cash Handling Practical Assessment.' } },
    { archiveId: 'arc_005', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_011', name: 'Mei Ling Chua', department: 'Sales', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-09-02T09:00:00Z', completedAt: '2025-09-15T16:05:00Z', score: 93.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned.' } },
    { archiveId: 'arc_006', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_013', name: 'Siti Rahayu', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-09-05T09:00:00Z', completedAt: '2025-10-02T10:30:00Z', score: 86.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned.' } },
    { archiveId: 'arc_007', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_015', name: 'Ananya Ghosh', department: 'Finance', status: 'not_started', version: 1, source: 'manager', assignedBy: 'Ravi Krishnan', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned. Never started in the 2025 cycle.' } },
    { archiveId: 'arc_008', cycle: '2025', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_005', name: 'Sneha Iyer', department: 'Engineering', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2025-09-01T00:00:00Z', mandatory: 1, dueAt: '2025-11-30T23:59:59Z', startedAt: '2025-09-08T09:00:00Z', completedAt: '2025-11-04T12:00:00Z', score: 82.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2026-09-01T00:00:00Z', reason: 'Archived when the 2026 cycle was assigned.' } },
    /* --- 2024 cycle, archived when the 2025 cycle was assigned on 1 Sep 2025 --- */
    { archiveId: 'arc_009', cycle: '2024', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_012', name: 'Budi Santoso', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2024-09-02T00:00:00Z', mandatory: 1, dueAt: '2024-11-30T23:59:59Z', startedAt: '2024-09-05T09:00:00Z', completedAt: '2024-09-30T15:00:00Z', score: 84.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2025-09-01T00:00:00Z', reason: 'Archived when the 2025 cycle was assigned.' } },
    { archiveId: 'arc_010', cycle: '2024', courseTitle: 'Operations Talent Mapping', employeeId: 'emp_013', name: 'Siti Rahayu', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2024-09-02T00:00:00Z', mandatory: 1, dueAt: '2024-11-30T23:59:59Z', startedAt: '2024-09-03T09:00:00Z', completedAt: '2024-10-11T09:45:00Z', score: 90.0, done: 6, total: 6, session: null,
      archive: { by: 'System', at: '2025-09-01T00:00:00Z', reason: 'Archived when the 2025 cycle was assigned.' } },
  ],
};
