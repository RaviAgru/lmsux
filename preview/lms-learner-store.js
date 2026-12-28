/* =============================================================================
   GLB-35 · Learner store — one learner's progress, shared across pages
   -----------------------------------------------------------------------------
   The same seed-plus-delta shape `GLB-17` (objects), `GLB-20` (courses) and
   `GLB-21` (assessments) use, for the one thing none of them hold: what the
   LEARNER has done.

     seed (_learner.seed.js)  +  overrides (localStorage)  =  what pages read

   It exists because `CRS-08` writes. `_learner.seed.js` was a static profile with
   `completedItemIds: []` on every course — enough for `CRS-04` to render a
   progress card, and nothing at all once a learner can actually finish a lesson.
   Taking a course has to survive the navigation from the player back to the
   detail page (a different document), so it has to leave the tab, and
   `localStorage` is the only thing that spans one (preview pages never fetch —
   see LMS App/README.md).

   WHAT IS A FACT ABOUT THE LEARNER, AND WHAT IS NOT
   -------------------------------------------------
   Only completions, the last lesson opened, scores and the learner's own notes
   are stored. Nothing about the COURSE is written here — a course's duration and
   its lesson list are read from `GLB-20` at render time, because a percentage
   saved against an outline that has since gained a lesson is a number that
   quietly stops being true. That is the same rule `CRS-04` already applies, and
   it is why `markComplete` stores an ITEM ID and never a count.

   🚩 No table behind any of this. `schema.sql` has no `enrollment`-linked
   progress row reachable from the preview — §12.13's family of gaps, and now
   §12.101. This module is the whole model, and it is one person.

   Usage:
     LMSLearnerStore.init(window.LMS_DEMO_LEARNER);
     LMSLearnerStore.progress('crs_1');           // { completedItemIds, … }
     LMSLearnerStore.isDone('crs_1', 'obj_024');
     LMSLearnerStore.markComplete('crs_1', 'obj_024');
     LMSLearnerStore.reset('crs_1');
   ============================================================================= */

window.LMSLearnerStore = (function () {
  'use strict';

  const KEY = 'lms.learner.v1';

  let seed = null;
  let over = {};          // courseId -> progress delta

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      /* A corrupt store must not take the page down with it — a player that will
         not open is worse than one that forgot a completion. */
      return {};
    }
  }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(over)); } catch (e) { /* quota */ }
  }

  function init(s) {
    seed = s || window.LMS_DEMO_LEARNER || null;
    over = read();
    return api;
  }

  function learner() {
    return seed ? { id: seed.id, name: seed.name } : null;
  }

  const blank = () => ({
    completedItemIds: [], lastItemId: null, startedAt: null, completedAt: null,
    scores: {}, notes: [], rating: 0, feedback: '',
  });

  /* Seed UNDER delta, per course. A seeded completion the learner has not
     touched still counts; anything they have done wins. Returned by value, so a
     caller pushing onto the array it is handed cannot edit the store behind
     `markComplete`'s back. */
  function progress(courseId) {
    const base = ((seed && seed.progress) || {})[courseId] || {};
    const d = over[courseId] || {};
    const p = Object.assign(blank(), base, d);
    p.completedItemIds = [...new Set([].concat(base.completedItemIds || [], d.completedItemIds || []))];
    p.scores = Object.assign({}, base.scores, d.scores);
    p.notes = (d.notes || base.notes || []).slice();
    return p;
  }

  /* Written whole, from the merged view — so a course that only ever had a seed
     entry becomes a delta the first time anything is written, and the seed stops
     being consulted for it. Anything the seed adds LATER to that course is then
     shadowed, which is the documented cost of a delta store (§16). */
  function put(courseId, patch) {
    if (!courseId) { return null; }
    const next = Object.assign(progress(courseId), patch);
    over[courseId] = next;
    write();
    return next;
  }

  const isDone = (courseId, itemId) =>
    progress(courseId).completedItemIds.indexOf(itemId) !== -1;

  function markComplete(courseId, itemId) {
    if (!itemId) { return progress(courseId); }
    const p = progress(courseId);
    if (p.completedItemIds.indexOf(itemId) === -1) { p.completedItemIds.push(itemId); }
    return put(courseId, {
      completedItemIds: p.completedItemIds,
      startedAt: p.startedAt || new Date().toISOString(),
      lastItemId: itemId,
    });
  }

  function markIncomplete(courseId, itemId) {
    const p = progress(courseId);
    return put(courseId, {
      completedItemIds: p.completedItemIds.filter(id => id !== itemId),
      /* Un-completing a lesson un-completes the COURSE. Leaving `completedAt`
         standing would keep a certificate alive over a course that is no longer
         finished. */
      completedAt: null,
    });
  }

  /* Opening a lesson is the other thing worth remembering: it is what "Resume"
     resumes to, and it is written on navigation rather than on completion so a
     learner who stops halfway comes back to where they stopped. */
  function open(courseId, itemId) {
    const p = progress(courseId);
    return put(courseId, {
      lastItemId: itemId,
      startedAt: p.startedAt || new Date().toISOString(),
    });
  }

  /* An attempt's score, by item. Kept because the player has to know, on the
     lesson it comes back to, whether the assessment was passed — `completedItemIds`
     says it is finished and cannot say with what. */
  function recordScore(courseId, itemId, score) {
    const p = progress(courseId);
    p.scores[itemId] = score;
    return put(courseId, { scores: p.scores });
  }
  const scoreFor = (courseId, itemId) => progress(courseId).scores[itemId] || null;

  /* The learner's own notes, per course, each tied to the lesson it was written
     on. Theirs, not the course's — which is why they live here and not on the
     object record every other course shares. */
  function addNote(courseId, note) {
    const p = progress(courseId);
    p.notes.unshift(Object.assign({
      id: 'note_' + Date.now().toString(36),
      at: new Date().toISOString(),
    }, note));
    return put(courseId, { notes: p.notes });
  }
  function deleteNote(courseId, id) {
    const p = progress(courseId);
    return put(courseId, { notes: p.notes.filter(n => n.id !== id) });
  }

  function finish(courseId, extra) {
    return put(courseId, Object.assign({ completedAt: new Date().toISOString() }, extra || {}));
  }

  /* Back to the seed for one course — the delta is deleted rather than blanked,
     so a seeded completion returns instead of being overwritten with nothing. */
  function reset(courseId) {
    delete over[courseId];
    write();
    return progress(courseId);
  }

  const api = {
    init, learner, progress, isDone, markComplete, markIncomplete,
    open, recordScore, scoreFor, addNote, deleteNote, finish, reset,
  };
  return api;
})();
