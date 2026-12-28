/* =============================================================================
   User segments — `CRS-03.3` Assignments
   -----------------------------------------------------------------------------
   A named, reusable audience with a live headcount. The admin picks segments rather
   than people: a course assigned to "Branch Operations — India" keeps working as
   people join and leave that team, where a list of 248 names goes stale the day it
   is saved.

   Counts come from the HCM population, which is why they are shown and not editable
   here. `source` says where the definition lives, because that decides who can change
   it — an HCM-derived segment is maintained in HCM, and a saved audience belongs to
   Learning.

   🚩 There is no `segment` table in `LMS Data/schema.sql`. The closest thing is
   `enrollment_rule.rule_type = 'audience'` with a JSON `definition`, which is an
   audience predicate stored *per rule* — not a named entity anyone can reuse or count.
   Master reference §12.30. These are modelled the way the design needs them.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_SEGMENTS = [
  /* HCM-derived: the org chart and the employee record already answer these, so
     Learning reads them and does not own them. */
  { id: 'seg_001', name: 'Branch Operations — India', userCount: 1284, source: 'hcm',
    definition: 'Department = Branch Operations · Country = India' },
  { id: 'seg_002', name: 'All new joiners (0–90 days)', userCount: 312, source: 'hcm',
    definition: 'Tenure < 90 days' },
  { id: 'seg_003', name: 'People managers', userCount: 486, source: 'hcm',
    definition: 'Has direct reports = Yes' },
  { id: 'seg_004', name: 'Engineering — all', userCount: 903, source: 'hcm',
    definition: 'Department = Engineering' },
  { id: 'seg_005', name: 'Retail floor staff', userCount: 2140, source: 'hcm',
    definition: 'Job family = Retail · Employment type = Full-time' },
  { id: 'seg_006', name: 'Finance & Treasury', userCount: 174, source: 'hcm',
    definition: 'Department in (Finance, Treasury)' },
  { id: 'seg_007', name: 'Contractors — all', userCount: 268, source: 'hcm',
    definition: 'Employment type = Contractor' },

  /* Saved in Learning: a skill-gap or behaviour predicate the LMS itself evaluates.
     These are the ones "Create new user segment" produces. */
  { id: 'seg_008', name: 'Missing Code of Conduct L2', userCount: 96, source: 'saved',
    definition: 'Skill gap: Code of Conduct < L2' },
  { id: 'seg_009', name: 'Overdue compliance 2026', userCount: 41, source: 'saved',
    definition: 'Has any past-due mandatory enrolment' },
  { id: 'seg_010', name: 'Branch managers — EMEA', userCount: 58, source: 'saved',
    definition: 'Role = Branch Manager · Region = EMEA' },
  /* Matches nobody today — the cohort has not joined yet. Seeded for the
     catalog's EC-23 state (*0 ⚠*), 2026-12-08. */
  { id: 'seg_011', name: 'Summer interns 2026', userCount: 0, source: 'hcm',
    definition: 'Employment type = Intern · Joining year = 2026' },
];

/* Active employees in the tenant — the denominator of `CAT-01`'s *x% of your
   workforce* (`[CAT-PRD]` CFG-10). A preview seed value, not a spec detail:
   larger than any one segment and than the seeded segments overlap to. */
window.LMS_WORKFORCE_HEADCOUNT = 6420;
