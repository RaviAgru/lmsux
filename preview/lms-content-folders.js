/* GLB-28 · Content folder store
   ============================================================================
   The shared shelf's persistence. `_content-folders.seed.js` says WHAT the tree
   is; this says where changes to it live, and it exists because of the half of
   the owner's ask that the seed alone cannot satisfy:

     "any folder created on learning objects should also create a blank folder in
      assessments page as well"

   Before this, both pages did `let loFolders = window.LMS_OBJECT_FOLDERS` — a
   local alias of a seed array, in memory, thrown away on navigation. A folder
   created on `OBJ-01` did not survive a reload of `OBJ-01`, let alone appear on
   `ASM-01`. Pointing both pages at one array fixes the *shape* of the problem
   and none of the behaviour: they are different documents.

   So the tree goes where every other cross-page change on this preview goes —
   a `localStorage` delta over the seed, the same contract as
   `LMSObjectStore` / `LMSAssessmentStore` / `LMSCourseStore`.

   THE WHOLE TREE, not a diff. Folders are few, and a create/rename/move/delete
   can change parentage and depth across several rows at once; storing the array
   avoids reconciling a per-row patch against a tree whose shape moved. If this
   grows to hundreds of folders that becomes the wrong trade, and the note is
   here so the next person knows it was a trade rather than an oversight.

   Usage:
     LMSContentFolders.init(window.LMS_CONTENT_FOLDERS);   // once, per page
     LMSContentFolders.all();                              // the current tree
     LMSContentFolders.set(next);                           // persist + notify
     LMSContentFolders.subscribe(fn);                       // same-tab listeners
     LMSContentFolders.reset();                             // back to the seed
*/
window.LMSContentFolders = (function () {
  'use strict';

  const KEY = 'lms.contentFolders.v1';
  let tree = [];
  let seeded = [];
  const listeners = [];

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) { return null; }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : null;
    } catch (e) {
      /* A corrupt or unavailable store must not take the page down with it —
         the seed is always a valid answer. */
      return null;
    }
  }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch (e) {}
  }

  function init(seed) {
    seeded = (seed || []).map(f => Object.assign({}, f));
    /* A stored tree wins, because it is the one the admin has been editing.
       Seeded folders are not re-added on top of it: if one was deleted, it was
       deleted on purpose, and resurrecting it on every reload would make the
       delete button look broken. `reset()` is the way back. */
    tree = read() || seeded.map(f => Object.assign({}, f));
    return tree;
  }

  const all = () => tree;

  function set(next) {
    tree = (next || []).slice();
    write();
    listeners.forEach(fn => { try { fn(tree); } catch (e) {} });
    return tree;
  }

  function subscribe(fn) {
    if (typeof fn === 'function') { listeners.push(fn); }
    return () => {
      const i = listeners.indexOf(fn);
      if (i >= 0) { listeners.splice(i, 1); }
    };
  }

  /* Back to the seed — but only on a page that HAS the seed.
     -------------------------------------------------------------------------
     `init(seed)` is what fills `seeded`, and only the two content listings call
     it. Everywhere else this module is loaded but never initialised, so
     `seeded` is `[]` — and the original `reset()` wrote that empty array over
     the shared store, deleting every folder on both pages from a page that has
     no folders in it. Found by running it from `CRS-03` (2026-09-07).

     A reset with nothing to reset TO is not a reset, so it refuses and says so
     rather than succeeding destructively. `init` is still the only way to fill
     `seeded`; the guard is about a caller that never did. */
  function reset() {
    if (!seeded.length) {
      /* eslint-disable-next-line no-console */
      if (window.console) {
        console.warn('LMSContentFolders.reset() ignored: this page never called init(seed), '
          + 'so there is no seed to restore and the stored tree would be wiped.');
      }
      return tree;
    }
    try { localStorage.removeItem(KEY); } catch (e) {}
    return set(seeded.map(f => Object.assign({}, f)));
  }

  /* Another TAB changed the tree. Rare in use and constant in a demo — two tabs
     open on the two pages is exactly how someone checks that a folder made in
     one appears in the other, so the listener is worth the four lines. */
  window.addEventListener('storage', e => {
    if (e.key !== KEY) { return; }
    const next = read();
    if (next) {
      tree = next;
      listeners.forEach(fn => { try { fn(tree); } catch (err) {} });
    }
  });

  return { init, all, set, subscribe, reset, KEY };
})();
