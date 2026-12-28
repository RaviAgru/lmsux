/* =============================================================================
   Question categories — `QBK-01` tree
   -----------------------------------------------------------------------------
   Mirrors `question_category` in LMS Data/schema.sql: id · name · parent_id ·
   position. Three levels, the same depth the folder trees on `CRS-01`, `OBJ-01`
   and `ASM-01` allow, and rendered by the same `DOM-92` panel — a category tree
   and a folder tree are the same interaction, so they are not two components.

   `depth` and `questionCount` are carried here for the same reason
   `_assessment-folders.seed.js` carries its own: `LMSFolders.tree()` reads
   `depth` to indent, and the panel reads the count key to badge. Both are
   derived, and both are stamped in the seed so the tree renders on first paint
   rather than after the first `recount()`.

   🚩 A category is NOT a skill, and this is the one place the two are easy to
   confuse. A category is where an author FILES a question so they can find it
   again; a skill is what the question MEASURES, and it is what proficiency is
   written against. They line up here because the seed was written that way, but
   they are independent by design: a "Data Privacy" question can be filed under
   Compliance and still measure `Information Security Awareness`. Master
   reference §7.3 requires the skill tag; the category is organisational.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

window.LMS_QUESTION_CATEGORIES = [
  { id: 'qcat_compliance', name: 'Compliance & Risk',    parentId: null,              position: 0, depth: 0, questionCount: 0 },
  { id: 'qcat_aml',        name: 'AML & KYC',            parentId: 'qcat_compliance', position: 0, depth: 1, questionCount: 0 },
  { id: 'qcat_privacy',    name: 'Data Privacy',         parentId: 'qcat_compliance', position: 1, depth: 1, questionCount: 0 },
  { id: 'qcat_conduct',    name: 'Code of Conduct',      parentId: 'qcat_compliance', position: 2, depth: 1, questionCount: 0 },
  { id: 'qcat_incident',   name: 'Incident Reporting',   parentId: 'qcat_compliance', position: 3, depth: 1, questionCount: 0 },

  { id: 'qcat_security',   name: 'Security',             parentId: null,              position: 1, depth: 0, questionCount: 0 },
  { id: 'qcat_infosec',    name: 'Information Security', parentId: 'qcat_security',   position: 0, depth: 1, questionCount: 0 },
  { id: 'qcat_seccode',    name: 'Secure Coding',        parentId: 'qcat_security',   position: 1, depth: 1, questionCount: 0 },

  { id: 'qcat_branch',     name: 'Branch Operations',    parentId: null,              position: 2, depth: 0, questionCount: 0 },
  { id: 'qcat_cash',       name: 'Cash Handling',        parentId: 'qcat_branch',     position: 0, depth: 1, questionCount: 0 },
  { id: 'qcat_safety',     name: 'Workplace Safety',     parentId: 'qcat_branch',     position: 1, depth: 1, questionCount: 0 },

  { id: 'qcat_sales',      name: 'Sales & Customer',     parentId: null,              position: 3, depth: 0, questionCount: 0 },
  { id: 'qcat_selling',    name: 'Consultative Selling', parentId: 'qcat_sales',      position: 0, depth: 1, questionCount: 0 },
  { id: 'qcat_objection',  name: 'Objection Handling',   parentId: 'qcat_sales',      position: 1, depth: 1, questionCount: 0 },
  { id: 'qcat_service',    name: 'Customer Service',     parentId: 'qcat_sales',      position: 2, depth: 1, questionCount: 0 },

  { id: 'qcat_technical',  name: 'Technical',            parentId: null,              position: 4, depth: 0, questionCount: 0 },
  { id: 'qcat_codereview', name: 'Code Review',          parentId: 'qcat_technical',  position: 0, depth: 1, questionCount: 0 },
  { id: 'qcat_sql',        name: 'SQL & Data',           parentId: 'qcat_technical',  position: 1, depth: 1, questionCount: 0 },
  { id: 'qcat_testing',    name: 'Test Automation',      parentId: 'qcat_technical',  position: 2, depth: 1, questionCount: 0 },

  { id: 'qcat_leadership', name: 'Leadership',           parentId: null,              position: 5, depth: 0, questionCount: 0 },
  { id: 'qcat_coaching',   name: 'Coaching & Feedback',  parentId: 'qcat_leadership', position: 0, depth: 1, questionCount: 0 },
];
