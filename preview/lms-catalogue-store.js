/* =============================================================================
   GLB-42 · Catalog store — seed plus delta
   -----------------------------------------------------------------------------
   `CAT-01` creates catalogs, `CAT-02` adds and removes courses, `DOM-155` edits
   settings, and all three have to survive a reload. The seed-plus-delta shape
   `GLB-20` and the roster store use: `_catalogues.seed.js` is the shipped list,
   `localStorage` holds what changed since, and `all()` merges them.

   REBUILT 2026-12-08 to `[CAT-PRD]` (§7.8). New here:
   · `nextCode()` — the Catalog ID sequence (`CAT-00001`, D-19). A high-water
     mark is kept so a deleted catalog's number is never given out again
     (EC-47), and the sequence carries past 99999 with more digits (EC-48).
   · `nameTaken(name, exceptId)` — EC-02: unique among LIVE catalogs, trimmed
     and case-insensitive; a deleted catalog's name is free again.
   · `duplicate(id, by)` — copies courses, NOT the audience (D-17 / §7.8), and
     names the copy *[Name] (copy)*, then *(copy 2)*… (EC-42).
   · `recalcReach(id, done)` — 🚩 A STAND-IN FOR THE BACKGROUND JOB. The PRD
     computes the de-duplicated headcount off the page and shows the last
     number until it finishes (EC-32). The preview has no job and no member
     lists, so after a short delay it writes the SUM of the User Assignments'
     headcounts, capped at the workforce — an upper bound, not a de-duplicated
     count. While it runs the record carries `reach.updating: true`.

   Usage:
     LMSCatalogues.all() · get(id) · save(rec) · remove(id)
     LMSCatalogues.setCourses(id, ids) · forCourse(courseId)
     LMSCatalogues.create(rec) · duplicate(id, by) · nameTaken(name, exceptId)
     LMSCatalogues.recalcReach(id, done) · reset()
   ============================================================================= */
window.LMSCatalogues = (function () {
  'use strict';

  /* v2: the record shape changed with the rebuild (`visibility`, `hue` and
     `segments` are gone; `code`, `userAssignmentIds` and `reach` are new), so a
     v1 delta in somebody's browser is left behind rather than merged into it. */
  const KEY = 'lms.catalogues.v2';
  const SEQ_KEY = 'lms.catalogues.seq.v2';
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function write(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode */ }
  }

  /* `?reset=1` — the preview's escape hatch, documented in LMS App/README.md. */
  if (typeof location !== 'undefined' && /[?&]reset=1/.test(location.search)) {
    try { localStorage.removeItem(KEY); localStorage.removeItem(SEQ_KEY); } catch (e) { /* ignore */ }
  }

  function all() {
    const delta = read();
    const seed = clone(window.LMS_CATALOGUES || []);
    const byId = new Map(seed.map(c => [c.id, c]));
    /* A deleted SEED catalog is a tombstone: the seed rebuilds on every load,
       so removal has to be recorded as a fact rather than as an absence. */
    Object.keys(delta).forEach(id => {
      const d = delta[id];
      if (d && d.__deleted) { byId.delete(id); return; }
      byId.set(id, Object.assign({}, byId.get(id) || {}, d));
    });
    return [...byId.values()];
  }
  const get = id => all().find(c => c.id === id) || null;

  /* Every write stamps `updatedAt` — the list's *Last modified* column must
     not be fed by hand. */
  /* `{ touch: false }` — a write that is not an EDIT (the reach job's result)
     leaves `updatedAt` alone, or the Settings panel's EC-20 check would read
     the job as *someone else changed this catalog*. */
  function save(rec, opts) {
    if (!rec || !rec.id) { return null; }
    const delta = read();
    const touch = !(opts && opts.touch === false);
    delta[rec.id] = Object.assign({}, delta[rec.id] || {}, rec, touch ? { updatedAt: new Date().toISOString() } : {});
    write(delta);
    return get(rec.id);
  }
  function remove(id) {
    const delta = read();
    delta[id] = { __deleted: true };
    write(delta);
  }
  const setCourses = (id, courseIds) => (get(id) ? save({ id, courseIds: courseIds.slice() }) : null);
  const forCourse = courseId => all().filter(c => (c.courseIds || []).includes(courseId));

  /* ---- Catalog ID ---------------------------------------------------------- */
  function nextCode() {
    let hi = Number(window.LMS_CATALOGUE_SEQ_START || 0);
    try { hi = Math.max(hi, Number(localStorage.getItem(SEQ_KEY) || 0)); } catch (e) { /* ignore */ }
    all().forEach(c => { const m = /(\d+)$/.exec(c.code || ''); if (m) { hi = Math.max(hi, Number(m[1])); } });
    const n = hi + 1;
    try { localStorage.setItem(SEQ_KEY, String(n)); } catch (e) { /* ignore */ }
    return `CAT-${String(n).padStart(5, '0')}`;
  }

  const norm = s => String(s || '').trim().toLowerCase();
  const nameTaken = (name, exceptId) => all().some(c => c.id !== exceptId && norm(c.name) === norm(name));

  const uid = () => `cat_${Math.random().toString(36).slice(2, 8)}`;

  function create(rec) {
    const now = new Date().toISOString();
    return save(Object.assign({
      /* `audience` (2026-12-10): 'all' — every employee — or 'specific' — the
         `userAssignmentIds`. Missing reads as 'specific'. */
      id: uid(), code: nextCode(), description: '', audience: 'specific', userAssignmentIds: [], courseIds: [], access: [],
      createdAt: now.slice(0, 10), reach: { count: 0, asOf: now }, seeded: false,
    }, rec));
  }

  function duplicate(id, by) {
    const src = get(id);
    if (!src) { return null; }
    let name = `${src.name} (copy)`;
    for (let i = 2; nameTaken(name); i += 1) { name = `${src.name} (copy ${i})`; }
    return create({
      name, description: src.description || '', courseIds: (src.courseIds || []).slice(),
      audience: 'specific', userAssignmentIds: [], access: [], createdBy: by || src.createdBy,
    });
  }

  /* ---- Reach: the background job's stand-in — see the header -------------- */
  function headcountOf(ids) {
    const segs = window.LMS_SEGMENTS || [];
    const sum = ids.reduce((t, id) => t + ((segs.find(s => s.id === id) || {}).userCount || 0), 0);
    const cap = Number(window.LMS_WORKFORCE_HEADCOUNT || 0);
    return cap ? Math.min(sum, cap) : sum;
  }
  function recalcReach(id, done) {
    const c = get(id);
    if (!c) { return; }
    save({ id, reach: Object.assign({}, c.reach || { count: 0 }, { updating: true }) }, { touch: false });
    setTimeout(() => {
      const now = get(id);
      if (!now) { return; }
      /* All employees reaches the whole workforce. */
      const count = now.audience === 'all' ? Number(window.LMS_WORKFORCE_HEADCOUNT || 0) : headcountOf(now.userAssignmentIds || []);
      save({ id, reach: { count, asOf: new Date().toISOString() } }, { touch: false });
      if (typeof done === 'function') { done(get(id)); }
    }, 2500);
  }

  function reset() { write({}); try { localStorage.removeItem(SEQ_KEY); } catch (e) { /* ignore */ } }

  return { all, get, save, remove, setCourses, forCourse, create, duplicate, nameTaken, nextCode, recalcReach, reset, uid, KEY };
})();
