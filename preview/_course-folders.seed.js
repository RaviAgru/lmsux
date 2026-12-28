/* =============================================================================
   Course folders — shared by `CRS-01` and `CRS-03`
   -----------------------------------------------------------------------------
   Extracted from `course-listing.html`, which owned the only copy. The builder
   files a course onto a shelf and the repository shows which shelf it is on, so a
   second array would let the two disagree the first time anyone adds a folder.

   Courses keep their OWN folders — separate from learning objects' and
   assessments' — per the preview's reading of §12.13. Only the *logic* is shared
   (`DOM-86`); the shelves are not.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.

   🚩 No folder table exists in `LMS Data/schema.sql`, and `course.folder_id` does
   not exist either — master reference §12.13.
   ============================================================================= */

window.LMS_COURSE_FOLDERS = [
  { id: 'fld_001', name: 'Compliance 2026',   parentId: null,      depth: 0, courseCount: 0 },
  { id: 'fld_010', name: 'Regulatory',        parentId: 'fld_001', depth: 1, courseCount: 0 },
  { id: 'fld_011', name: 'AML & KYC',         parentId: 'fld_010', depth: 2, courseCount: 0 },
  { id: 'fld_012', name: 'Data Privacy',      parentId: 'fld_010', depth: 2, courseCount: 0 },
  { id: 'fld_013', name: 'Workplace Safety',  parentId: 'fld_001', depth: 1, courseCount: 0 },
  { id: 'fld_002', name: 'Engineering',       parentId: null,      depth: 0, courseCount: 0 },
  { id: 'fld_020', name: 'Onboarding',        parentId: 'fld_002', depth: 1, courseCount: 0 },
  { id: 'fld_021', name: 'Platform',          parentId: 'fld_002', depth: 1, courseCount: 0 },
  { id: 'fld_003', name: 'Sales Enablement',  parentId: null,      depth: 0, courseCount: 0 },
  { id: 'fld_030', name: 'Method',            parentId: 'fld_003', depth: 1, courseCount: 0 },
  { id: 'fld_004', name: 'Branch Operations', parentId: null,      depth: 0, courseCount: 0 },
];

/* `course.code` is UNIQUE, so the builder has to be able to reject a clash rather
   than discover it on save. These are the codes `CRS-01`'s seeded courses use. */
window.LMS_COURSE_CODES = [
  'CRS-OPS-01', 'CRS-INFOSEC-26', 'CRS-PRIV-01', 'CRS-AML-01',
  'CRS-SELL-01', 'CRS-BRANCH-01', 'CRS-MGR-01',
];
