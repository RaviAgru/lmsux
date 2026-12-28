/* =============================================================================
   GLB-17 · Learning-object store — shared across pages
   -----------------------------------------------------------------------------
   A learning object is **one record with many consumers**. `OBJ-01` lists it,
   `OBJ-02` edits it, and a course that uses it does not own a copy — it holds a
   reference. So editing an object from inside `CRS-03` has to change the same
   record `OBJ-01` shows, or the two silently disagree and the "used in N courses"
   count becomes a lie.

   In production that is one API. Here there are separate HTML pages, no backend,
   and no `fetch()` (the pages must open by double-click — see LMS App/README.md).
   `localStorage` is the only thing that spans them, so:

     seed (_objects.seed.js)  +  overrides (localStorage)  =  what every page reads

   **Only the delta is persisted.** A seeded object that has never been edited is
   not written at all, so re-exporting the seed still flows through to every page.
   Editing one writes just that record; deleting one writes a tombstone.

   🚩 `packageBytes` is deliberately NOT persisted. It is a `Uint8Array` of a
   whole SCORM zip — megabytes, and not JSON — so an uploaded package lives for
   the session only, which `DOM-98`'s empty state already explains. Everything
   else round-trips.

   Usage:
     LMSObjectStore.init(window.LMS_OBJECT_SEED);
     LMSObjectStore.all();                 // seed + overrides, seed order kept
     LMSObjectStore.get(id);
     LMSObjectStore.save(record);          // upsert + notify every listener
     LMSObjectStore.remove(id);
     LMSObjectStore.subscribe(fn);         // this page AND other open tabs
   ============================================================================= */

window.LMSObjectStore = (function () {
  'use strict';

  const KEY = 'lms.objects.v1';
  /* Session-only, by design: too big for storage and not JSON-serialisable. Held
     here rather than on the record so a save cannot accidentally drop them. */
  const bytes = new Map();
  /* The uploaded `File` per record, same lifetime and the same reason — see
     `strip`. A reference, not a copy. */
  const files = new Map();

  let seed = [];
  let overrides = {};        // id -> partial record, or { __deleted: true }
  const listeners = new Set();
  let ready = false;

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      overrides = raw ? JSON.parse(raw) : {};
    } catch (e) {
      /* Private browsing, a full quota or a corrupt value. The store still works
         for the session — it just cannot outlive the page, which is far better
         than the page failing to start. */
      overrides = {};
    }
  }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(overrides)); }
    catch (e) { /* see read() — in-memory state is still correct */ }
  }

  function init(seedArray) {
    if (ready) { return api; }
    seed = Array.isArray(seedArray) ? seedArray : [];
    read();
    /* Another tab wrote. `storage` only fires in OTHER documents, which is
       exactly the cross-page case this store exists for. */
    window.addEventListener('storage', e => {
      if (e.key !== KEY) { return; }
      read();
      notify({ reason: 'external' });
    });
    ready = true;
    return api;
  }

  /* Bytes never survive a round trip, so they are stripped on the way in and
     re-attached on the way out.

     `sourceFile` rides the same channel (2026-09-21) and is the UPLOADED FILE
     ITSELF — a `File`, which is a `Blob` the browser is already holding on
     disk, so keeping one costs a reference rather than a copy of the bytes.
     `packageBytes` is a read `Uint8Array` because SCORM has to be unzipped;
     nothing else does, and reading a 200MB video into an array to enable a
     download would be the expensive way to do the cheap thing. */
  function strip(record) {
    const copy = Object.assign({}, record);
    delete copy.packageBytes;
    delete copy.sourceFile;
    delete copy.selected;          // a listing's transient UI state, not the record
    return copy;
  }

/* 🚩 ONE SHAPE, WHATEVER THE RECORD'S ORIGIN (owner-reported 2026-10-06:
   *"those LOs should start showing up in the LO table but that is not
   happening"*).
   -----------------------------------------------------------------------------
   A SEEDED record leaves this store as `Object.assign({}, seed, override)`, so
   it always carries every column the seed has. A record CREATED in `CRS-03` or
   `OBJ-02` exists only as an override and carries whatever its author happened
   to set — which for a course-built object is six fields. `OBJ-01`'s table reads
   `o.languages.length`, `o.viewCount.toLocaleString()` and `o.owner.name`
   without guards, because for seven months every record had them.
   So one missing field did not blank one cell: the row builder threw inside a
   `.map`, `renderTable` never assigned `tbody`, and the page showed an empty
   table reading *0 records* while the tab badge beside it said 1. The data was
   in the store the whole time.
   Guarding each call site would be the same fix written eleven times and would
   still miss the twelfth. The store is where the shape is promised, so it is
   where the promise is kept.
   🚩 `owner` IS BUILT FRESH PER RECORD, not shared from a constant — a single
   object handed to every untouched record would be one mutation away from
   renaming every author in the library. */
  function shape(record) {
    if (!record) { return record; }
    const out = Object.assign({
      objectType: 'document', title: '', status: 'draft',
      sourceKind: null, provider: null, fileFormat: null, showAs: null,
      durationMinutes: null, credits: null, versionNo: 1,
      viewCount: 0, usedInCount: 0,
      languages: [], skills: [], competencies: [], tags: [], attachments: [],
      folderId: null,
      lastModified: new Date().toISOString().slice(0, 10),
      /* The signed-in admin stands in — the preview has no session, the same
         place `GLB-32` uses `ins_001`. */
      owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
    }, record);
    /* 🚩 THE AUTHORSHIP TRIO, DERIVED AFTER THE MERGE because each default is a
       function of another field and an object literal cannot read itself
       (2026-10-28, for `OBJ-01`'s Created on · Created by · Modified by).
       -------------------------------------------------------------------------
       A record that carries them keeps them — the seeds do. A record created in
       this session carries none, and the honest answer for each is the fact the
       record already has rather than a second invented one:
         · `createdAt`  — a record with no history was created when it was last
                          touched. Same day, which is TRUE of something made
                          minutes ago and the only thing that is knowable.
         · `createdBy`  — `owner` IS the author on this model. Not a copy taken
                          at creation: `owner` is a reference, so the two are
                          the same person by construction rather than by a
                          backfill that can drift.
         · `modifiedBy` — whoever last saved it, which for a record nothing has
                          edited is the person who made it.
       🚩 §12 — there is no session and no permission model, so nothing WRITES
       `modifiedBy` on a save; it reports the author until a real one exists. */
    if (!out.createdAt) { out.createdAt = out.lastModified; }
    if (!out.createdBy) { out.createdBy = out.owner; }
    if (!out.modifiedBy) { out.modifiedBy = out.owner; }
    return out;
  }

  function hydrate(record) {
    if (!record) { return record; }
    const b = bytes.get(record.id);
    const f = files.get(record.id);
    if (!b && !f) { return record; }
    const out = Object.assign({}, record);
    if (b) { out.packageBytes = b; }
    if (f) { out.sourceFile = f; }
    return out;
  }

  /**
   * Seed order is preserved and new objects go to the front — an admin looks for
   * what they just made at the top, and re-sorting the repository underneath them
   * would be a surprise.
   */
  function all() {
    const out = [];
    const seen = new Set();
    seed.forEach(o => {
      const ov = overrides[o.id];
      if (ov && ov.__deleted) { seen.add(o.id); return; }
      seen.add(o.id);
      out.push(shape(hydrate(ov ? Object.assign({}, o, ov) : o)));
    });
    /* Objects created in a course or in OBJ-02 exist only as overrides. */
    Object.keys(overrides).forEach(id => {
      if (seen.has(id) || overrides[id].__deleted) { return; }
      out.unshift(shape(hydrate(overrides[id])));
    });
    return out;
  }

  function get(id) {
    const ov = overrides[id];
    if (ov && ov.__deleted) { return null; }
    const base = seed.find(o => o.id === id);
    if (!base && !ov) { return null; }
    return shape(hydrate(base ? Object.assign({}, base, ov || {}) : ov));
  }

  /**
   * Upsert. Stores the WHOLE record rather than a diff against the seed: a diff
   * would need a merge policy for arrays (skills, languages, docPages), and
   * "the admin removed the last skill" and "the admin did not touch skills" are
   * indistinguishable in a shallow diff.
   */
  function save(record, meta) {
    if (!record || !record.id) { return null; }
    if (record.packageBytes && record.packageBytes.length) {
      bytes.set(record.id, record.packageBytes);
    }
    if (record.sourceFile) { files.set(record.id, record.sourceFile); }
    /* IS THIS NEW? Asked BEFORE the write, because afterwards every record looks
       like one that already existed. */
    const isNew = !get(record.id);
    overrides[record.id] = strip(Object.assign({}, get(record.id) || {}, record, {
      lastModified: new Date().toISOString().slice(0, 10),
    }));
    write();

    /* A RECORD CREATED INSIDE A SPACE BELONGS TO IT. Without this, an object
       uploaded into a space was written to the store and then filtered straight
       back out by `GLB-32.scope()` — created successfully and invisible in the
       very view that created it, with the toast saying it had been added.

       Here rather than at the call sites: upload, the authoring panel, link
       objects and clone are five different creation paths and this rule applies
       to all of them, so it belongs at the one point they share. Only on CREATE —
       a later save must never drag a record back to whatever space the admin
       happens to be looking at. */
    if (isNew && window.LMSSpaceStore) {
      const spaceId = LMSSpaceStore.currentId();
      if (spaceId) { LMSSpaceStore.place('object', record.id, spaceId); }
    }
    notify({ reason: 'save', id: record.id, source: (meta || {}).source || null });
    return get(record.id);
  }

  function remove(id) {
    overrides[id] = { __deleted: true };
    bytes.delete(id);
    write();
    notify({ reason: 'remove', id });
  }

  /** Used-in counts are derived from the courses that reference an object. */
  function setUsedIn(id, n) {
    const cur = get(id);
    if (!cur || cur.usedInCount === n) { return; }
    overrides[id] = strip(Object.assign({}, cur, { usedInCount: n }));
    write();
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function notify(evt) {
    listeners.forEach(fn => { try { fn(evt); } catch (e) { /* one listener must not break the rest */ } });
  }

  /**
   * An object's version list, newest first.
   *
   * Extracted from `OBJ-01` when `OBJ-02`'s editor page needed the same list for
   * its kebab (2026-09-08). Four lines, and copying them would have been a fork
   * of the rule that matters: a record that has been saved carries its own
   * `versions`, and only an untouched one falls back to the seed. Two copies of
   * that precedence is two answers to "how many versions does this have".
   */
  function versions(id) {
    const rec = get(id);
    const stored = rec && rec.versions;
    return ((stored && stored.length) ? stored : ((window.LMS_OBJECT_VERSIONS || {})[id] || []))
      .slice().sort((a, b) => b.no - a.no);
  }

  /* Escape hatch for the preview only — resets to the seed. */
  function reset() { overrides = {}; bytes.clear(); write(); notify({ reason: 'reset' }); }

  /* "Has a page called `init()` with a seed?" — which is NOT the same question as
     "does `all()` return anything", and conflating the two is what made an empty
     library report the seed's count (2026-09-28). A store that is ready and holds
     nothing is authoritative: the answer is zero, and callers must be able to
     tell that from "nobody has loaded me yet". */
  function isReady() { return ready; }

  /* THE OBJECT'S CODE — `LOXXXXX`, a stored one first, else the one its
     POSITION in the library implies (owner calls 2026-09-21 / 09-22; the full
     reasoning, and §12.104's server-side gap, is on `lo-authoring-panel.js`'s
     code block). Moved here 2026-12-15 when `OBJ-01`'s first column took the
     code as its subtext: the panel and the list must print the SAME number for
     a record, and two copies of a position-derived rule is two answers. */
  const CODE_OF = n => `LO${String(n).padStart(5, '0')}`;
  const codeNo = rec => {
    const m = /^LO(\d+)$/.exec(String((rec && rec.code) || ''));
    return m ? +m[1] : 0;
  };
  function codeOf(id) {
    if (!id) { return null; }
    const list = all();
    const at = list.findIndex(o => o && o.id === id);
    if (at === -1) { return null; }
    return list[at].code || CODE_OF(at + 1);
  }
  /* Past every code the library holds AND past its length — see the panel. */
  function nextCode() {
    const list = all();
    const highest = list.reduce((n, o) => Math.max(n, codeNo(o)), 0);
    return CODE_OF(Math.max(highest, list.length) + 1);
  }

  const api = { init, all, get, isReady, save, remove, setUsedIn, versions, codeOf, nextCode, subscribe, reset, KEY };
  return api;
})();
