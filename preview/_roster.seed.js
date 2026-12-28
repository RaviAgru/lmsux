/* =============================================================================
   Course rosters — from `LMS Data/lms.db` → `enrollment`
   -----------------------------------------------------------------------------
   Who is on a course and how they are doing. Fifty-one real `enrollment` rows
   across six courses, joined to `hcm_employee` for the name and department, to
   `progress_record` for the items each learner has finished, and to
   `ilt_registration` for the session they are booked on where the course has an
   ILT item.

   The columns are the ones the owner's roster sheet names — status, progress, due
   date, assignment source, session, waiver — and five of the six come straight
   off `enrollment`:

     status        `not_started | in_progress | completed | expired | waived | cancelled`
     assigned on   `assigned_at` — added 2026-09-30 for `CRS-10`'s roster table.
                   It was always on `enrollment`; this export had simply never
                   carried it, because `CRS-03.8` did not show a column for it.
     due date      `due_at`
     source        `admin | self | manager | rule_audience | rule_skill_gap | path_cascade`
     session       via `ilt_registration`, and only for courses with an ILT item
     waiver        `status = 'waived'` and nothing else — see below

   **`assignedBy` IS THE PREVIEW'S, NOT THE DB'S** (2026-10-01, owner call: the
   roster should name the person who assigned the course). 🚩 `enrollment` has
   `source` and a nullable `rule_id` and NO `assigned_by` column at all — §12.134
   — so a name cannot be exported, only supplied. Two kinds here, and the second
   is a deliberate edit to the export:

     · **`self` rows carry NO `assignedBy`** — reversed 2026-10-01 by owner call
       (*"this will also have a status as self enrolled"*). They briefly held the
       learner's own name, on the reasoning that a self-enrolment's actor is the
       learner. 🚩 That was true and still wrong: the Employee column is two cells
       to the left, so the name said nothing the row had not already said, while
       *Self-enrolled* is the one thing this column exists to tell you. The
       general rule does it unaided — a person where there is one, the mechanism
       where there is not — so the fix was deleting a field, not adding a case.
     · **11 of the 44 `rule_audience` rows were changed to `admin`** with one of
       three named admins, because the export contained no `admin` or `manager`
       rows at all and the column would otherwise have read *Audience rule*
       forty-four times. The other 33 are untouched and still rule-driven, so
       both states are on screen — which is the point: a rule has NOBODY to name,
       and `CRS-10` prints the mechanism there rather than inventing a person.
       Inventing one would make an automation look like somebody's decision.

   🚩 That is the only place this file departs from `lms.db`. If the export ever
   gains an `assigned_by`, these eleven should go back to being rules.

   TWO GAPS, both real and both flagged in master reference §12.57:

     · **Progress** is not a column on `enrollment`. It is counted from
       `progress_record`, which exists for only two of the fifty-one enrolments —
       the seed never wrote per-item progress for the rest. So `done`/`total` are
       exported as they are (usually `0/0`), and `DOM-130` derives what it can
       from `status` instead of inventing a percentage.
     · **Waiver** has no data of its own. `waived` is a value of `status`, and
       there is no `waived_by`, `waived_at` or reason anywhere in the schema. No
       seeded row is waived either, so the column reads `\u2014` throughout. Faithful,
       and it looks empty because it IS empty.

   Courses are matched **by title** against `window.LMS_COURSES`, for the same
   reason `_usage.seed.js` does it: `lms.db` numbers them `crs_001…` and the
   preview generates `crs_1…23`.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  const ROWS = [
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_001', name: 'Maya Rao', department: 'Human Resources', status: 'completed', version: 1, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-03T09:00:00Z', completedAt: '2026-06-03T10:15:00Z', score: 92.0, done: 3, total: 3, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_002', name: 'Arun Sethi', department: 'Human Resources', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-04T09:00:00Z', completedAt: '2026-06-04T10:05:00Z', score: 88.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_003', name: 'Priya Nair', department: 'Human Resources', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-05T09:00:00Z', completedAt: '2026-06-05T10:30:00Z', score: 84.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_004', name: 'Rahul Menon', department: 'Engineering', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-08T09:00:00Z', completedAt: '2026-06-08T10:20:00Z', score: 96.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_005', name: 'Sneha Iyer', department: 'Engineering', status: 'completed', version: 1, source: 'admin', assignedBy: 'Arun Sethi', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-09T09:00:00Z', completedAt: '2026-06-09T10:10:00Z', score: 88.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_008', name: 'Kabir Shah', department: 'Engineering', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-10T09:00:00Z', completedAt: '2026-06-10T10:40:00Z', score: 80.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_009', name: 'Farida Qureshi', department: 'Sales', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-11T09:00:00Z', completedAt: '2026-06-11T10:00:00Z', score: 92.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_012', name: 'Budi Santoso', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-15T09:00:00Z', completedAt: '2026-06-15T10:25:00Z', score: 84.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_017', name: 'Ravi Krishnan', department: 'Risk & Compliance', status: 'completed', version: 1, source: 'admin', assignedBy: 'Ravi Krishnan', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-16T09:00:00Z', completedAt: '2026-06-16T09:50:00Z', score: 100.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_019', name: 'Joseph Abraham', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-17T09:00:00Z', completedAt: '2026-06-17T10:15:00Z', score: 88.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_022', name: 'Zoya Khan', department: 'Engineering', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-18T09:00:00Z', completedAt: '2026-06-18T10:05:00Z', score: 92.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_023', name: 'Marcus Lee', department: 'Engineering', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-19T09:00:00Z', completedAt: '2026-06-19T10:35:00Z', score: 80.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_024', name: 'Isha Kapoor', department: 'Human Resources', status: 'completed', version: 1, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-22T09:00:00Z', completedAt: '2026-06-22T10:20:00Z', score: 84.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_016', name: 'Tom Whitfield', department: 'Finance', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-06-23T09:00:00Z', completedAt: '2026-06-23T10:00:00Z', score: 88.0, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_006', name: 'Vikram Bose', department: 'Engineering', status: 'in_progress', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-07-28T09:00:00Z', completedAt: null, score: null, done: 1, total: 3, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_007', name: 'Aditi Rao', department: 'Engineering', status: 'not_started', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_010', name: 'Daniel Tan', department: 'Sales', status: 'in_progress', version: 2, source: 'admin', assignedBy: 'Arun Sethi', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-07-30T14:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_011', name: 'Mei Ling Chua', department: 'Sales', status: 'not_started', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_013', name: 'Siti Rahayu', department: 'Branch Operations', status: 'not_started', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_014', name: 'Nikhil Verma', department: 'Branch Operations', status: 'in_progress', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-07-25T11:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_015', name: 'Ananya Ghosh', department: 'Finance', status: 'not_started', version: 2, source: 'admin', assignedBy: 'Ravi Krishnan', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_018', name: 'Leela Pillai', department: 'Engineering', status: 'not_started', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_020', name: 'Hana Kim', department: 'Sales', status: 'in_progress', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: '2026-07-31T20:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Information Security Awareness 2026', employeeId: 'emp_021', name: 'Deepak Yadav', department: 'Engineering', status: 'not_started', version: 2, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-07-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_001', name: 'Maya Rao', department: 'Human Resources', status: 'completed', version: 1, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: '2026-06-25T09:00:00Z', completedAt: '2026-06-25T10:00:00Z', score: 90.0, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_003', name: 'Priya Nair', department: 'Human Resources', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: '2026-06-26T09:00:00Z', completedAt: '2026-06-26T10:00:00Z', score: 95.0, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_005', name: 'Sneha Iyer', department: 'Engineering', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: '2026-07-02T09:00:00Z', completedAt: '2026-07-02T10:00:00Z', score: 80.0, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_015', name: 'Ananya Ghosh', department: 'Finance', status: 'in_progress', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: '2026-07-29T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_016', name: 'Tom Whitfield', department: 'Finance', status: 'not_started', version: 1, source: 'admin', assignedBy: 'Arun Sethi', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_006', name: 'Vikram Bose', department: 'Engineering', status: 'not_started', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Data Privacy & Protection', employeeId: 'emp_007', name: 'Aditi Rao', department: 'Engineering', status: 'not_started', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_012', name: 'Budi Santoso', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-15T04:30:00Z', completedAt: '2026-07-16T11:00:00Z', score: 90.0, done: 4, total: 4, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_013', name: 'Siti Rahayu', department: 'Branch Operations', status: 'completed', version: 1, source: 'admin', assignedBy: 'Ravi Krishnan', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-15T04:30:00Z', completedAt: '2026-07-16T11:30:00Z', score: 88.0, done: 0, total: 0, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_014', name: 'Nikhil Verma', department: 'Branch Operations', status: 'pending_attendance', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-15T04:30:00Z', completedAt: null, score: null, done: 3, total: 4, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_019', name: 'Joseph Abraham', department: 'Branch Operations', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-15T04:30:00Z', completedAt: '2026-07-16T12:00:00Z', score: 92.0, done: 0, total: 0, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_010', name: 'Daniel Tan', department: 'Sales', status: 'pending_approval', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-10T09:00:00Z', completedAt: null, score: null, done: 4, total: 4, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_011', name: 'Mei Ling Chua', department: 'Sales', status: 'in_progress', version: 1, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-12T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_020', name: 'Hana Kim', department: 'Sales', status: 'not_started', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: 'KYC Practical Workshop' },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_009', name: 'Farida Qureshi', department: 'Sales', status: 'pending_evaluation', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-20T09:00:00Z', completedAt: null, score: null, done: 4, total: 4, session: null },
    { courseTitle: 'AML & KYC Certification', employeeId: 'emp_017', name: 'Ravi Krishnan', department: 'Risk & Compliance', status: 'completed', version: 1, source: 'rule_audience', assignedAt: '2026-05-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-05-10T09:00:00Z', completedAt: '2026-05-10T14:00:00Z', score: 98.0, done: 0, total: 0, session: null },
    { courseTitle: 'Consultative Selling Foundations', employeeId: 'emp_010', name: 'Daniel Tan', department: 'Sales', status: 'completed', version: 1, source: 'self', assignedAt: '2026-06-15T00:00:00Z', mandatory: 0, dueAt: null, startedAt: '2026-07-01T09:00:00Z', completedAt: '2026-07-22T09:05:00Z', score: null, done: 0, total: 0, session: 'Consultative Selling Roleplay Lab' },
    { courseTitle: 'Consultative Selling Foundations', employeeId: 'emp_011', name: 'Mei Ling Chua', department: 'Sales', status: 'completed', version: 1, source: 'self', assignedAt: '2026-06-15T00:00:00Z', mandatory: 0, dueAt: null, startedAt: '2026-07-01T09:00:00Z', completedAt: '2026-07-22T09:05:00Z', score: null, done: 0, total: 0, session: 'Consultative Selling Roleplay Lab' },
    { courseTitle: 'Consultative Selling Foundations', employeeId: 'emp_020', name: 'Hana Kim', department: 'Sales', status: 'in_progress', version: 1, source: 'self', assignedAt: '2026-06-20T00:00:00Z', mandatory: 0, dueAt: null, startedAt: '2026-07-05T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: 'Consultative Selling Roleplay Lab' },
    { courseTitle: 'Engineering Onboarding: Systems & Data', employeeId: 'emp_006', name: 'Vikram Bose', department: 'Engineering', status: 'in_progress', version: 1, source: 'rule_skill_gap', assignedAt: '2026-05-02T00:00:00Z', mandatory: 0, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-06-10T09:00:00Z', completedAt: null, score: null, done: 1, total: 2, session: null },
    { courseTitle: 'Engineering Onboarding: Systems & Data', employeeId: 'emp_007', name: 'Aditi Rao', department: 'Engineering', status: 'completed', version: 1, source: 'rule_skill_gap', assignedAt: '2026-05-02T00:00:00Z', mandatory: 0, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-05-20T09:00:00Z', completedAt: '2026-06-14T16:00:00Z', score: null, done: 2, total: 2, session: null },
    { courseTitle: 'Engineering Onboarding: Systems & Data', employeeId: 'emp_018', name: 'Leela Pillai', department: 'Engineering', status: 'not_started', version: 1, source: 'rule_skill_gap', assignedAt: '2026-05-02T00:00:00Z', mandatory: 0, dueAt: '2026-08-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Engineering Onboarding: Systems & Data', employeeId: 'emp_021', name: 'Deepak Yadav', department: 'Engineering', status: 'in_progress', version: 1, source: 'rule_skill_gap', assignedAt: '2026-05-02T00:00:00Z', mandatory: 0, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-07-01T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: null },
    { courseTitle: 'Branch Operations Certification', employeeId: 'emp_012', name: 'Budi Santoso', department: 'Branch Operations', status: 'pending_attendance', version: 1, source: 'admin', assignedBy: 'Ravi Krishnan', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-07-02T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: 'Branch Operations Practical' },
    { courseTitle: 'Branch Operations Certification', employeeId: 'emp_013', name: 'Siti Rahayu', department: 'Branch Operations', status: 'pending_evaluation', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-07-03T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: 'Branch Operations Practical' },
    { courseTitle: 'Branch Operations Certification', employeeId: 'emp_014', name: 'Nikhil Verma', department: 'Branch Operations', status: 'not_started', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 0, session: 'Branch Operations Practical' },
    { courseTitle: 'Branch Operations Certification', employeeId: 'emp_019', name: 'Joseph Abraham', department: 'Branch Operations', status: 'in_progress', version: 1, source: 'rule_audience', assignedAt: '2026-06-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-07-04T09:00:00Z', completedAt: null, score: null, done: 0, total: 0, session: 'Branch Operations Practical' },


    /* --- Operations Talent Mapping · PREVIEW-AUTHORED, not from `lms.db` -------
       The DB has no enrolments for this course at all, so everything below is
       written for the preview.

       🚩 **ALL NINE STATUSES ARE HERE BY OWNER CALL** (2026-10-01: *"seed all
       status variants in operations talent mapping so that i can show all for
       these in one course"*), and that OVERRIDES the objection I raised when
       this block was first written. The objection stands as a fact and is worth
       keeping: this course's outline is two documents, two videos, a SCORM and
       an xAPI — **no assessment to grade and no ILT session to attend** — so
       *Pending evaluation*, *Pending attendance* and *Pending approval* describe
       work that the course's own content cannot produce. The owner wants one
       course that demonstrates the whole vocabulary, which is a reason, and a
       demo surface is what this is.
       🚩 `session` stays NULL on the attendance rows rather than naming an event
       that does not exist. The status is already the departure; inventing a
       session would be a second one, and the first is at least visible.
       If this course ever gains an assessment and an ILT item, these rows become
       true and this note can go. `AML & KYC Certification` carries the same
       states honestly and is the one to look at for that.

       Eighteen rows: three departments, every source, two rows deliberately past
       due so `overdue` has something to find, and versions 2 and 3 so the Version
       column has both states. `total: 6` is this outline's real item count. */
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_012', name: 'Budi Santoso', department: 'Branch Operations', status: 'completed', version: 2, source: 'admin', assignedBy: 'Ravi Krishnan', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-03T09:00:00Z', completedAt: '2026-09-18T15:20:00Z', score: 91.0, done: 6, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_024', name: 'Isha Kapoor', department: 'Human Resources', status: 'completed', version: 2, source: 'admin', assignedBy: 'Arun Sethi', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-04T10:00:00Z', completedAt: '2026-09-25T16:40:00Z', score: 94.0, total: 6, session: null,
      /* 🚩 FORCE-COMPLETED (owner call 2026-12-01: *"completion date — user
         dependent or admins force complete, show this in info icon"*). The
         date is when the admin marked it, and `forced` is what `CRS-10`'s
         info icon reads. No schema column backs it — §12.283. */
      /* `done: 1` of 6 — the owner's case, an admin completion over very little
         real progress (17%), which is what the info icon exists to surface. */
      done: 1, forced: { by: 'Priya Sharma', at: '2026-09-25T16:40:00Z', reason: 'Completed the equivalent classroom programme at the Singapore branch; certificate on file.' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_010', name: 'Daniel Tan', department: 'Sales', status: 'completed', version: 2, source: 'self', assignedAt: '2026-09-01T00:00:00Z', mandatory: 0, dueAt: null, startedAt: '2026-09-07T09:00:00Z', completedAt: '2026-09-29T13:10:00Z', score: 88.0, done: 6, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_019', name: 'Joseph Abraham', department: 'Branch Operations', status: 'in_progress', version: 3, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-08T09:00:00Z', completedAt: null, score: null, done: 4, total: 6, session: null,
      movedFrom: { version: 2, at: '2026-10-02T10:15:00Z', by: 'Priya Sharma', reason: 'v3 replaced the cash-room module after the September audit.' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_022', name: 'Zoya Khan', department: 'Engineering', status: 'in_progress', version: 2, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-09-09T09:00:00Z', completedAt: null, score: null, done: 3, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_004', name: 'Rahul Menon', department: 'Engineering', status: 'not_started', version: 3, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      lastEdit: { by: 'Arun Sethi', at: '2026-10-08T09:00:00Z', reason: 'Due date pushed back two weeks for the October core-banking deployment.' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_011', name: 'Mei Ling Chua', department: 'Sales', status: 'not_started', version: 3, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_015', name: 'Ananya Ghosh', department: 'Finance', status: 'not_started', version: 3, source: 'manager', assignedBy: 'Ravi Krishnan', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_013', name: 'Siti Rahayu', department: 'Branch Operations', status: 'pending_attendance', version: 3, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-05T09:00:00Z', completedAt: null, score: null, done: 5, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_014', name: 'Nikhil Verma', department: 'Branch Operations', status: 'pending_attendance', version: 3, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-09-06T09:00:00Z', completedAt: null, score: null, done: 5, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_009', name: 'Farida Qureshi', department: 'Sales', status: 'pending_evaluation', version: 3, source: 'self', assignedAt: '2026-09-01T00:00:00Z', mandatory: 0, dueAt: null, startedAt: '2026-09-11T09:00:00Z', completedAt: null, score: null, done: 6, total: 6, session: null,
      approveNote: 'Approved for the Q4 branch rotation.', approvedBy: 'Priya Sharma', approvedAt: '2026-09-02T08:30:00Z' },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_005', name: 'Sneha Iyer', department: 'Engineering', status: 'pending_evaluation', version: 3, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-09-12T09:00:00Z', completedAt: null, score: null, done: 6, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_002', name: 'Arun Sethi', department: 'Human Resources', status: 'pending_approval', version: 3, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-09-15T23:59:59Z', startedAt: '2026-09-10T09:00:00Z', completedAt: null, score: null, done: 6, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_020', name: 'Hana Kim', department: 'Sales', status: 'pending_approval', version: 3, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-13T09:00:00Z', completedAt: null, score: null, done: 6, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_006', name: 'Vikram Bose', department: 'Engineering', status: 'expired', version: 2, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: '2026-08-10T09:00:00Z', completedAt: null, score: null, done: 2, total: 6, session: null,
      /* WHY IT EXPIRED (owner call 2026-12-01: *"there could be multiple reasons
         for expired, one if the course got archived or if the enrolment date
         expired, so show reason on hover"*). `CRS-10`'s badge reads `expiry`.
         One row per reason, so both are on screen. No schema column — §12.283. */
      expiry: { reason: 'period_ended', at: '2026-08-31T23:59:59Z' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_021', name: 'Deepak Yadav', department: 'Engineering', status: 'expired', version: 2, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-08-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      expiry: { reason: 'course_archived', at: '2026-09-05T10:00:00Z', by: 'Priya Sharma' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_017', name: 'Ravi Krishnan', department: 'Risk & Compliance', status: 'waived', version: 2, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      /* The reason `CRS-10`'s Waived badge shows on hover (owner call 2026-12-01:
         *"add waived reason on hover"*) — a waiver made in the roster writes the
         same field. */
      waiveReason: 'Holds the regional Branch Operations certification, which covers this course.',
      waive: { by: 'Priya Sharma', at: '2026-09-12T14:00:00Z' } },
    /* 🚩 A DECLINED REQUEST, so `self` with nobody named (2026-12-01). It was
       admin-assigned and `cancelled`, which `CRS-10` maps to *Declined* — and
       the enrolment model says Declined is only ever the answer to a request.
       An admin cannot decline someone they assigned. */
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_016', name: 'Tom Whitfield', department: 'Finance', status: 'cancelled', version: 2, source: 'self', assignedAt: '2026-09-01T00:00:00Z', rejectNote: 'This one is for branch staff. Operations Essentials covers the finance side.', mandatory: 0, dueAt: null, startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null },
    /* --- UPCOMING · ARCHIVED · NOT PASSED (owner call 2026-12-01) --------------
       The enrolment model's two statuses this course had no row for, and the
       progress state *Not passed*, so `CRS-10`'s columns can show all of them.
       🚩 `enrolment` IS SET EXPLICITLY on these rows, and only on these. Every
       other row's enrolment status is still derived from `status` by `CRS-10`'s
       `SPLIT`; Upcoming and Archived cannot be, because each sits on top of a
       progress state rather than replacing it. `startAt` is the Upcoming start
       date — the day the daily job flips it to Enrolled. */
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_001', name: 'Maya Rao', department: 'Human Resources', status: 'not_started', enrolment: 'upcoming', version: 3, source: 'admin', assignedBy: 'Priya Sharma', assignedAt: '2026-11-20T10:00:00Z', startAt: '2026-12-15T00:00:00Z', mandatory: 1, dueAt: '2027-01-31T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      lastEdit: { by: 'Priya Sharma', at: '2026-11-26T11:20:00Z', reason: 'Start moved to after her parental leave ends.' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_023', name: 'Marcus Lee', department: 'Engineering', status: 'not_started', enrolment: 'upcoming', version: 3, source: 'rule_audience', assignedAt: '2026-11-24T00:00:00Z', startAt: '2027-01-05T00:00:00Z', mandatory: 0, dueAt: '2027-02-28T23:59:59Z', startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_003', name: 'Priya Nair', department: 'Human Resources', status: 'in_progress', enrolment: 'archived', version: 2, source: 'rule_audience', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-06T09:00:00Z', completedAt: null, score: null, done: 2, total: 6, session: null,
      archive: { by: 'Priya Sharma', at: '2026-10-20T09:00:00Z', reason: 'Moved to the Risk team and no longer covers the branch cash room.', redo: true, prev: 'enrolled' } },
    /* NOT PASSED — every attempt used on the practical. The override in
       `_course-checks.seed.js` writes the checks; the status comes from them. */
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_008', name: 'Kabir Shah', department: 'Engineering', status: 'not_passed', version: 3, source: 'admin', assignedBy: 'Arun Sethi', assignedAt: '2026-09-01T00:00:00Z', mandatory: 1, dueAt: '2026-11-30T23:59:59Z', startedAt: '2026-09-04T09:00:00Z', completedAt: null, score: 58.0, done: 6, total: 6, session: null },
    /* --- PENDING ENROLMENT (owner call 2026-10-02) -----------------------------
       🚩 A status that is NOT an enrolment yet. Every other row here is somebody
       the course already has; these two asked to be let in and are waiting on a
       decision — which is why they have no `assignedBy` (nobody assigned them),
       no `checks` (there is nothing to do until they are in) and a `request`
       instead. `assignedAt` is when they ASKED, because that is the date the
       admin is answering. */
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_007', name: 'Aditi Rao', department: 'Engineering', status: 'pending_enrolment', version: 3, source: 'self', assignedAt: '2026-09-28T09:10:00Z', mandatory: 0, dueAt: null, startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      /* 🚩 `approver` NAMES SOMEBODY OTHER THAN `LMS_ME`, and that is the whole
         point of this row (2026-10-05). Every request row used to mean *the
         admin reading this decides*, so the button said **Approve** and there
         was nobody to chase. The guide is explicit that an approval request goes
         to an **Approver**, and when that is not the admin the only thing they
         can do is nudge — which is the third of the three scenarios behind
         `rowPlan`'s two-entry menu.
         🚩 NO SCHEMA COLUMN BACKS THIS. `enrollment` has no approver, and
         `request` is a preview-only shape; §12.170. Leela's row below keeps NO
         approver on purpose, so both branches are on screen at once. */
      request: { at: '2026-09-28T09:10:00Z', approver: 'Arun Sethi', message: 'I am moving to the Pune branch next month and will be covering the cash room on Saturdays. My manager asked me to do this before the handover.' } },
    { courseTitle: 'Operations Talent Mapping', employeeId: 'emp_018', name: 'Leela Pillai', department: 'Engineering', status: 'pending_enrolment', version: 3, source: 'self', assignedAt: '2026-09-30T17:45:00Z', mandatory: 0, dueAt: null, startedAt: null, completedAt: null, score: null, done: 0, total: 6, session: null,
      request: { at: '2026-09-30T17:45:00Z', message: 'Saw this on the catalog. I do not work in a branch but I pick up the escalations, and half of them are cash-room ones I have to guess at.' } },
  ];

  /* WHICH RULE (2026-12-07, for `CRS-10`'s *Rule based* subtitle — owner call:
     *"for rule based, make rule based as title and the rule name as
     subtitle"*). `enrollment.rule_id` IS in the DB and every rule-sourced row
     has one — one rule per course in this export (`er_001`…`er_005`). Those
     `enrollment_rule` rows are not what `ASG-01` lists, though: its rules are
     `_assignment-rules.seed.js`, invented ahead of the schema (§12.296). So
     each course's DB rule is carried as the `ASG-01` rule that assigns that
     course, so the name on the roster is a rule the admin can find and open.
     🚩 A mapping, not an export — revisit when the two rule sets are one. */
  const RULE_BY_COURSE = {
    'Information Security Awareness 2026': 'rul_012',   // er_001 · Annual information security
    'Data Privacy & Protection':           'rul_012',   // er_002
    'AML & KYC Certification':             'rul_018',   // er_003 · AML and KYC recertification
    'Branch Operations Certification':     'rul_018',   // er_004
    'Operations Talent Mapping':           'rul_015',   // Branch operations refresher
  };
  ROWS.forEach(r => {
    if ((r.source === 'rule_audience' || r.source === 'rule_skill_gap') && RULE_BY_COURSE[r.courseTitle]) {
      r.ruleId = RULE_BY_COURSE[r.courseTitle];
    }
  });

  /* SEVERAL ASSIGNMENTS, ONE ENROLMENT (2026-12-07, `DOM-168` — owner call:
     *"there could 3 different rules working on 1 user … we have to highlight
     which one is getting picked"*). `assignments` lists every rule or one-time
     assignment that reaches this person for this course; the row's own
     `dueAt` is the one `LMSAssignmentsPanel.resolve` picks (the earliest
     mandatory due date), so the roster and the panel agree. Invented for the
     preview — the schema has one `rule_id` per enrolment (§12.300). */
  const MULTI = {
    'Operations Talent Mapping|emp_019': [
      { kind: 'rule', ruleId: 'rul_015', priority: 'mandatory', assignedAt: '2026-09-01T00:00:00Z', dueAt: '2026-11-30T23:59:59Z', nextAt: '2027-09-01T00:00:00Z' },
      { kind: 'rule', ruleId: 'rul_019', priority: 'mandatory', assignedAt: '2026-09-10T00:00:00Z', dueAt: '2026-12-10T23:59:59Z', nextAt: '2027-03-10T00:00:00Z' },
      { kind: 'one_time', by: 'Priya Sharma', priority: 'optional', assignedAt: '2026-09-20T00:00:00Z', dueAt: '2026-12-20T23:59:59Z' },
    ],
    'Operations Talent Mapping|emp_022': [
      { kind: 'rule', ruleId: 'rul_015', priority: 'mandatory', assignedAt: '2026-09-01T00:00:00Z', dueAt: '2026-10-01T23:59:59Z', nextAt: '2027-09-01T00:00:00Z' },
      { kind: 'rule', ruleId: 'rul_019', priority: 'mandatory', assignedAt: '2026-09-05T00:00:00Z', dueAt: '2026-09-15T23:59:59Z', nextAt: '2027-03-05T00:00:00Z' },
    ],
  };
  ROWS.forEach(r => {
    const m = MULTI[`${r.courseTitle}|${r.employeeId}`];
    if (m) { r.assignments = m.map(a => Object.assign({}, a)); }
  });

  /* Grouped by the PREVIEW's course id. A DB course whose title is not in the
     preview's seven (Engineering Onboarding) simply has no group, which is
     honest: that course is not in this catalogue, so it has no roster here. */
  function byCourse() {
    const byTitle = new Map();
    (window.LMS_COURSES || []).forEach(c => {
      if (!byTitle.has(c.title)) { byTitle.set(c.title, c.id); }
    });
    const out = {};
    ROWS.forEach(r => {
      const id = byTitle.get(r.courseTitle);
      if (!id) { return; }
      (out[id] = out[id] || []).push(r);
    });
    return out;
  }

  window.LMS_COURSE_ROSTER = byCourse();
})();
