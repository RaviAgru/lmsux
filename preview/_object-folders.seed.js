/* =============================================================================
   Learning-object folders — now an ALIAS of the shared content shelf
   -----------------------------------------------------------------------------
   The tree moved to `_content-folders.seed.js` (owner call 2026-09-04): objects
   and assessments share one shelf so that one folder-access rule covers both.
   This file keeps only what is specific to objects — the deterministic
   assignment of objects to folders — and points the global every consumer
   already reads at the shared array.

   The alias rather than a rename because `LMS_OBJECT_FOLDERS` is read by
   `OBJ-01`, `CRS-03`'s content picker and `DOM-100`; renaming it would have been
   a third change on top of a data-model change, and the two would have been hard
   to tell apart when something broke.
   ============================================================================= */

window.LMS_OBJECT_FOLDERS = window.LMS_CONTENT_FOLDERS || [];


/* Spread across the tree deterministically — a folder filter where everything is
   unfiled demonstrates nothing. Index-based rather than random so the same object
   lands in the same folder on every page and every reload. */
(function stampObjectFolders() {
  const seed = window.LMS_OBJECT_SEED;
  if (!Array.isArray(seed)) { return; }
  const ids = window.LMS_OBJECT_FOLDERS.map(f => f.id);
  seed.forEach((o, i) => {
    if (o.folderId === undefined) {
      o.folderId = i % 7 === 6 ? null : ids[i % ids.length];
    }
  });
})();
