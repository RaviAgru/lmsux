/* =============================================================================
   Assessment folders — now an ALIAS of the shared content shelf
   -----------------------------------------------------------------------------
   The tree moved to `_content-folders.seed.js` (owner call 2026-09-04). This
   file's own header used to say "assessments keep their OWN shelves, separate
   from courses' and objects'" — that is what the owner reversed, and the reason
   was access: a folder restricted on the objects page granted nothing on this
   one, because the folder with the same name was a different folder.

   What is left here is assessment-specific: filing each seeded assessment, and
   translating the ids it used to be filed under. The four assessments-only
   folders were imported into the shared tree, so nothing is lost — see
   `ASF_TO_SHARED`.
   ============================================================================= */

window.LMS_ASSESSMENT_FOLDERS = window.LMS_CONTENT_FOLDERS || [];


/* Index-based, not random, so the same assessment lands in the same folder on
   every page and every reload. Recert exams go to the recert shelf. */
(function stampAssessmentFolders() {
  const seed = window.LMS_ASSESSMENT_SEED;
  if (!Array.isArray(seed)) { return; }
  const ids = window.LMS_ASSESSMENT_FOLDERS.map(f => f.id);
  seed.forEach((a, i) => {
    if (a.folderId === undefined) {
      /* Recert exams are pinned to Recertification, which is now the SHARED
         folder that `asf_020` became — mapped rather than hard-coded again, so
         the seed and the id map cannot disagree. */
      const recert = (window.ASF_TO_SHARED || {}).asf_020;
      a.folderId = a.isRecertExam ? recert : (i % 8 === 7 ? null : ids[i % ids.length]);
    }
  });
})();

/* Anything already filed under an old `asf_*` id — in the seed, or in a stored
   record written before the merge — is translated to the shared folder at the
   same path. Runs after the stamping so both routes end up on one namespace. */
(function migrateAssessmentFolderIds() {
  const map = window.ASF_TO_SHARED || {};
  const fix = rec => {
    if (rec && typeof rec.folderId === 'string' && map[rec.folderId]) {
      rec.folderId = map[rec.folderId];
    }
  };
  (window.LMS_ASSESSMENT_SEED || []).forEach(fix);
})();
