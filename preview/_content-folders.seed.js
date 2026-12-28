/* =============================================================================
   Content folders — ONE shelf, shared by learning objects and assessments
   -----------------------------------------------------------------------------
   Owner call 2026-09-04, and it REVERSES what the two folder seeds this replaces
   both said in their own headers: "three modules, three shelves… objects keep
   their OWN folders, separate from courses' and assessments'."

   The reason for the reversal is access, not tidiness: folder access (`DOM-122`)
   is granted per folder, and with two trees an admin who restricted
   `Compliance / Financial Crime` on the objects page had granted nothing at all
   on the assessments page — same name, different folder, different rule. Two
   shelves meant two answers to one question about one audience. So a folder
   created anywhere in content exists everywhere in content, empty if nothing is
   filed in it, and one access rule covers both.

   COURSES ARE NOT IN THIS. `CRS-01` calls its shelf **Categories** (owner call
   2026-09-02) and that is a different vocabulary for a different thing — a
   course is not filed beside the objects it is built from. The owner's ask named
   learning objects and assessments; courses keep `_course-folders.seed.js`.

   THE UNION, and how it was derived
   ---------------------------------------------------------------------------
   Six folders existed in both trees at the same path and are now one folder:
   Compliance, Compliance/Financial Crime, .../Privacy, Engineering, Onboarding,
   Branch Operations. Four were objects-only (Workplace Safety, Product & Sales,
   .../Enablement, Engineering/Platform) and four assessments-only (Conduct,
   Certifications, .../Recertification, Sales Enablement). Nothing was dropped —
   a union, not a merge with casualties, because either page losing a folder it
   had would lose whatever was filed in it.

   The id namespace is `lof_*`, the objects' existing one, so that every object's
   `folderId` and every consumer that already reads those ids is untouched. The
   assessments-only folders were imported with new `lof_*` ids, and
   `ASF_TO_SHARED` below maps every old `asf_*` id onto its shared equivalent by
   PATH — which is what lets the assessment seed keep its filing rather than
   being re-stamped from scratch.

   🚩 §12.13 still stands and now matters more: there is no folder table in
   `schema.sql` and neither `learning_object` nor `assessment` has a `folder_id`.
   This file is the whole model. A shared shelf makes that gap bigger, not
   smaller — one table with a scope, or one table and two join tables, is a
   decision somebody has to make before this ships.
   ============================================================================= */

window.LMS_CONTENT_FOLDERS = [
  /* Shared by both trees ---------------------------------------------------- */
  { id: 'lof_001', name: 'Compliance',        parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=26' }, createdOn: '2026-07-28', lastModified: '2026-07-28' },
  { id: 'lof_010', name: 'Financial Crime',   parentId: 'lof_001', depth: 1, objectCount: 0, owner: { name: 'Ravi Krishnan', imageUrl: 'https://i.pravatar.cc/48?img=12' }, createdOn: '2026-07-25', lastModified: '2026-07-25' },
  { id: 'lof_011', name: 'Privacy',           parentId: 'lof_010', depth: 2, objectCount: 0, owner: { name: 'Ravi Krishnan', imageUrl: 'https://i.pravatar.cc/48?img=12' }, createdOn: '2026-07-20', lastModified: '2026-07-20' },
  /* Objects-only, kept ------------------------------------------------------ */
  { id: 'lof_012', name: 'Workplace Safety',  parentId: 'lof_001', depth: 1, objectCount: 0, owner: { name: 'Farida Qureshi', imageUrl: 'https://i.pravatar.cc/48?img=47' }, createdOn: '2026-07-18', lastModified: '2026-07-18' },
  /* Assessments-only, imported (was `asf_012`) ------------------------------ */
  { id: 'lof_013', name: 'Conduct',           parentId: 'lof_001', depth: 1, objectCount: 0, owner: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=26' }, createdOn: '2026-07-16', lastModified: '2026-07-16' },

  { id: 'lof_002', name: 'Product & Sales',   parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Arun Sethi', imageUrl: 'https://i.pravatar.cc/48?img=33' }, createdOn: '2026-07-14', lastModified: '2026-07-14' },
  { id: 'lof_020', name: 'Enablement',        parentId: 'lof_002', depth: 1, objectCount: 0, owner: { name: 'Arun Sethi', imageUrl: 'https://i.pravatar.cc/48?img=33' }, createdOn: '2026-07-12', lastModified: '2026-07-12' },

  { id: 'lof_003', name: 'Engineering',       parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=5' }, createdOn: '2026-07-10', lastModified: '2026-07-10' },
  { id: 'lof_030', name: 'Platform',          parentId: 'lof_003', depth: 1, objectCount: 0, owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=5' }, createdOn: '2026-07-08', lastModified: '2026-07-08' },

  { id: 'lof_004', name: 'Onboarding',        parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Sunita Deshmukh', imageUrl: 'https://i.pravatar.cc/48?img=9' }, createdOn: '2026-07-06', lastModified: '2026-07-06' },
  { id: 'lof_005', name: 'Branch Operations', parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Priya Sharma', imageUrl: 'https://i.pravatar.cc/48?img=26' }, createdOn: '2026-07-04', lastModified: '2026-07-04' },

  /* Assessments-only, imported (was `asf_002` / `asf_020` / `asf_004`) ------- */
  { id: 'lof_006', name: 'Certifications',    parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Ravi Krishnan', imageUrl: 'https://i.pravatar.cc/48?img=12' }, createdOn: '2026-07-02', lastModified: '2026-07-02' },
  { id: 'lof_060', name: 'Recertification',   parentId: 'lof_006', depth: 1, objectCount: 0, owner: { name: 'Ravi Krishnan', imageUrl: 'https://i.pravatar.cc/48?img=12' }, createdOn: '2026-06-30', lastModified: '2026-06-30' },
  { id: 'lof_007', name: 'Sales Enablement',  parentId: null,      depth: 0, objectCount: 0, owner: { name: 'Arun Sethi', imageUrl: 'https://i.pravatar.cc/48?img=33' }, createdOn: '2026-06-28', lastModified: '2026-06-28' },
];

/* Old assessment ids → the shared folder at the same PATH. Kept so the
   assessment seed's existing filing survives the merge instead of every
   assessment being re-stamped into a different folder. */
window.ASF_TO_SHARED = {
  asf_001: 'lof_001',   // Compliance
  asf_010: 'lof_010',   // Compliance / Financial Crime
  asf_011: 'lof_011',   // Compliance / Financial Crime / Privacy
  asf_012: 'lof_013',   // Compliance / Conduct
  asf_002: 'lof_006',   // Certifications
  asf_020: 'lof_060',   // Certifications / Recertification
  asf_003: 'lof_005',   // Branch Operations
  asf_004: 'lof_007',   // Sales Enablement
  asf_005: 'lof_003',   // Engineering
  asf_006: 'lof_004',   // Onboarding
};
