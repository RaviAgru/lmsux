/* =============================================================================
   GLB-20 · Course store — shared across pages
   -----------------------------------------------------------------------------
   The same problem `GLB-17` solves for learning objects, for courses. `CRS-03`
   builds one, `CRS-01` lists it and `CRS-04` shows it to a learner — three separate
   HTML pages with no backend and no `fetch()` (the pages must open by double-click;
   see LMS App/README.md). `localStorage` is the only thing that spans them:

     seed (_course-outlines.seed.js)  +  overrides (localStorage)  =  what pages read

   This exists because Preview was wired. Before it, `CRS-03`'s Save only flipped
   `dirty` and `savedAt` in memory — nothing left the page. Opening the learner view
   in a new tab would then have rendered the *seed*, not the course the admin had just
   built, which makes a save-before-preview gate theatre: it would demand a save that
   changed nothing the preview could see.

   **Only the delta is persisted.** A seeded course nobody has edited is not written,
   so re-exporting the seed still flows through. Saving one writes that course whole —
   unlike an object, a course is small (a title, some settings, an outline of ids) and
   its parts are meaningless apart.

   🚩 `thumbUrl` for an *uploaded* thumbnail is a blob URL, which dies with the tab
   that made it. Seeded courses point at a file and round-trip fine; an upload does
   not, the same limitation `GLB-17` documents for `packageBytes`.

   Usage:
     LMSCourseStore.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES);
     LMSCourseStore.get(id);            // { details, outline } or null
     LMSCourseStore.save(id, details, outline);
     LMSCourseStore.ids();              // every course the store knows about
   ============================================================================= */

window.LMSCourseStore = (function () {
  'use strict';

  const KEY = 'lms.courses.v1';

  let seedDetails = {};
  let seedOutlines = {};
  let overrides = {};      // id -> { details, outline }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      /* A corrupt or unreadable store must not take the page down with it — a
         builder that will not open is worse than one that forgot an edit. */
      return {};
    }
  }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(overrides)); } catch (e) { /* quota */ }
  }

  function init(details, outlines) {
    seedDetails = details || {};
    seedOutlines = outlines || {};
    overrides = read();
    return api;
  }

  /* Deep-copied on the way out. The caller edits what it is given — `CRS-03` mutates
     `state.outline` in place — and handing back the stored object would let it edit
     the store without saving, so a discarded change would persist anyway. */
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  function get(id) {
    if (!id) { return null; }
    const over = overrides[id];
    if (over) { return { details: clone(over.details), outline: clone(over.outline), fromStore: true }; }
    const d = seedDetails[id];
    const o = seedOutlines[id];
    if (!d && !o) { return null; }
    return { details: clone(d) || {}, outline: clone(o) || [], fromStore: false };
  }

  function save(id, details, outline) {
    if (!id) { return null; }
    /* Asked BEFORE the write — afterwards every course looks like one that
       already existed. */
    const isNew = !overrides[id];
    overrides[id] = { details: clone(details), outline: clone(outline) };
    write();

    /* A COURSE CREATED INSIDE A SPACE BELONGS TO IT, the same rule `GLB-17`
       applies to objects. Without it a course built inside a space was saved and
       then filtered straight back out of the listing that created it by
       `GLB-32.scope()` — created successfully and invisible, with the toast
       saying it had been saved.

       Only on CREATE: a later save must never drag a course into whatever space
       the admin happens to be looking at. `CRS-03`'s Space field is how it moves
       after that. */
    if (isNew && window.LMSSpaceStore) {
      const spaceId = LMSSpaceStore.currentId();
      if (spaceId) { LMSSpaceStore.place('course', id, spaceId); }
    }
    return get(id);
  }

  function ids() {
    /* Seed order first, then anything created since — a course an admin just made
       should not jump into the middle of the seeded list. */
    const seen = new Set();
    const out = [];
    Object.keys(seedDetails).forEach(k => { seen.add(k); out.push(k); });
    Object.keys(overrides).forEach(k => { if (!seen.has(k)) { out.push(k); } });
    return out;
  }

  function remove(id) { delete overrides[id]; write(); }
  function reset() { overrides = {}; write(); }

  /* ===========================================================================
     Placement overrides (owner call 2026-09-08)
     ---------------------------------------------------------------------------
     An object edited inside a course is being made relevant to THAT course; the
     library copy keeps its own values. So the changed fields are stored on the
     outline node as `overrides` and `resolve()` merges them over the library
     record on every render.

     This lives here, on the store that owns outlines, because BOTH frames that
     can edit a placement need the identical answer — the classic builder's pane
     and `OBJ-02`'s page — and two copies of a diff is two opinions about what
     "changed" means.
     =========================================================================== */

  /* Which fields a placement may override: everything the editor can reach that
     means something locally. Not `id`, `status`, `versionNo`, or the view and
     used-in counts — those are facts about the shared object, and a course does
     not get its own version of them. */
  const OVERRIDABLE = ['title', 'descriptionHtml', 'contentHtml', 'durationMinutes',
                       'provider', 'skills', 'competencies', 'tags', 'settings'];

  /* Absent and empty are the SAME THING here, and getting this wrong is why the
     first version reported four changed fields when the admin had edited one:
     the library record simply has no `contentHtml` key, the editor normalises
     that to `''`, and a strict compare called it a change. Every false override
     is a field frozen against future library edits — so an empty string, an
     empty array, an empty object, `null` and `undefined` all collapse to one
     value before comparison. */
  function isEmpty(v) {
    if (v == null || v === '') { return true; }
    if (Array.isArray(v)) { return v.length === 0; }
    if (typeof v === 'object') { return Object.keys(v).length === 0; }
    return false;
  }

  function same(a, b) {
    if (isEmpty(a) && isEmpty(b)) { return true; }
    /* `JSON.stringify` because half of these are arrays and objects and a
       reference check would call every one of them changed. */
    return JSON.stringify(a) === JSON.stringify(b);
  }

  /**
   * The fields of `record` that differ from `base`, and nothing else.
   *
   * Only the differences, never a full copy: a copy would freeze the placement
   * the moment it was opened and saved, so a later fix to the shared object would
   * stop reaching a course that had merely been looked at.
   */
  function overridesFor(base, record) {
    const out = {};
    OVERRIDABLE.forEach(k => {
      if (!(k in record)) { return; }
      if (!same((base || {})[k], record[k])) { out[k] = record[k]; }
    });
    return out;
  }

  const api = { init, get, save, ids, remove, reset, overridesFor, OVERRIDABLE, KEY };
  return api;
})();
