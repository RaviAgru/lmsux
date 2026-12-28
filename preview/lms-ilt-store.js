/* =============================================================================
   GLB-51 · ILT event store — shared across pages
   -----------------------------------------------------------------------------
   The fourth instance of the pattern `GLB-17` (learning objects), `GLB-20`
   (courses) and `GLB-21` (assessments) already established, and the one that
   was named as missing for two months before it was written.

     seed (_ilt.seed.js)  +  overrides (localStorage)  =  what pages read

   **WHY IT EXISTS, which is not the reason the other three do.** The first
   three were written because one page WROTE a record and another LISTED it.
   This one is written because `ILT-02` gave an event four states on 2026-11-10
   (owner call: *"have states like draft/published/unpublished/archived at event
   level like other LOs"*) and had nowhere to put them: §12.239 (1) recorded
   that a status set on the builder *lives as long as the tab*, and `fromSeed`
   hard-coded `published` on every seeded event so the badge could say
   something. Owner call 2026-11-12 — *"implement same actions and
   functionalities like Learning object and Assessments table for ILT as
   well"* — made that gap load-bearing: a row kebab offering Publish, Unpublish,
   Archive, Clone and Delete against a `window.LMS_ILT_EVENTS` array is five
   verbs that undo themselves on reload.

   🚩 **IT DOES NOT CLOSE §12.88 (a).** There is still no `ilt_event` TABLE in
   `LMS Data/schema.sql` — the event is a preview construct — so this store
   persists a record the schema does not have. That is the same bargain
   `_ilt.seed.js` already struck when it invented `window.LMS_ILT_EVENTS`, and
   the flag belongs with the seed rather than here; what changes today is only
   that edits to that construct survive a reload. §12.239 (1) is answered;
   §12.88 (a) is not, and the two should not be read as one.

   **Only the delta is persisted.** A seeded event nobody has touched is not
   written, so re-exporting the seed still flows through.

   Like `GLB-21` and unlike `GLB-20`, the seed is an ARRAY — `LMS_ILT_EVENTS` is
   an order `ILT-01` renders — so `apply()` returns a new array rather than
   answering per id, and an event created since goes first.

   Usage:
     LMSIltStore.init(window.LMS_ILT_EVENTS);
     LMSIltStore.apply();        // seed + overrides, as one array
     LMSIltStore.get(id);        // one record, override winning
     LMSIltStore.save(event);    // whole record, keyed by its own id
     LMSIltStore.remove(id);     // tombstone
   ============================================================================= */

window.LMSIltStore = (function () {
  'use strict';

  const KEY = 'lms.ilt.events.v1';

  let seed = [];
  let overrides = {};      // id -> event record (whole), or { __deleted: true }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      /* A corrupt store must not take the page down with it. */
      return {};
    }
  }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(overrides)); } catch (e) { /* quota */ }
  }

  function init(seedArray) {
    seed = Array.isArray(seedArray) ? seedArray : [];
    overrides = read();
    return api;
  }

  /* Deep-copied on the way out, the contract all three older stores state:
     `ILT-01` mutates rows in place (`ev.selected`, `ev.sessions`), and handing
     back the stored object would let it edit the store without saving. */
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  /* ---- The record-status vocabulary ---------------------------------------
     `ILT-02`'s `ILT_STATUS`, moved here for the reason `GLB-21` gives about its
     own copy: the builder held the ONLY one, page-local and unexported, and
     `ILT-01`'s row now needs the same four labels and tones the moment it draws
     a badge. A second copy in a listing is how *Archived* ends up amber in the
     editor and grey in the table.

     🚩 THE KEY IS `archived`, NOT `retired`. `GLB-21` carries the schema's word
     for assessments and prints the admin's; an event has no table to disagree
     with, and `ILT-02` has written `archived` since the states were added, so
     the key and the label are the same word here. Renaming either later is a
     migration, not a tidy-up.

     The tones are `GLB-21`'s and `LMSLoPreview`'s, word for word: grey for
     never-live, green for live, blue for *was live, now not*, amber for taken
     out of service. Three tables print these badges in one merged space. */
  const STATUS_META = {
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:    { label: 'Archived',    tone: 'warning' },
  };
  const statusMeta = key => STATUS_META[key] || null;

  /* 🚩 A SEEDED EVENT IS PUBLISHED, DERIVED ON THE WAY OUT.
     ---------------------------------------------------------------------------
     `_ilt.seed.js` has no `status` on `ilt_event` and this store does not add
     one to it — the delta rule means a record nobody has touched is not
     written. So the default lives here, and it is `published` for exactly the
     reason `DOM-145.fromSeed` hard-coded that word on 2026-11-10: an event
     already in the module, with batches taking registrations under it, IS being
     offered. A new event created in the builder starts at `draft` from
     `blank()` and arrives here carrying it.
     The authorship trio has the same shape of default as `GLB-17`/`GLB-21`'s —
     the fact the record already has, rather than a second invented one. On this
     entity all three are seeded (and flagged in `_ilt.seed.js` as invented
     data, since there is no `ilt_event` table to carry them), so these only
     catch an event created in this session. */
  function withDefaults(rec) {
    if (!rec) { return rec; }
    if (!rec.status) { rec.status = 'published'; }
    if (!rec.createdAt) { rec.createdAt = rec.lastModified; }
    if (!rec.createdBy) { rec.createdBy = rec.owner; }
    if (!rec.modifiedBy) { rec.modifiedBy = rec.owner; }
    return rec;
  }

  function get(id) {
    if (!id) { return null; }
    if (overrides[id]) {
      return overrides[id].__deleted ? null : withDefaults(clone(overrides[id]));
    }
    const s = seed.find(e => e.id === id);
    return s ? withDefaults(clone(s)) : null;
  }

  function save(event) {
    if (!event || !event.id) { return null; }
    /* Read BEFORE the write below — afterwards every record is one the store
       already holds, and the question has no answer. */
    const isNew = !overrides[event.id] && !seed.some(e => e.id === event.id);
    overrides[event.id] = clone(event);
    write();

    /* AN EVENT CREATED INSIDE A SPACE BELONGS TO IT — `GLB-17`'s rule, and
       `GLB-21` records why it has to live in the store rather than in the
       builder: there is more than one creation path (the builder, and `GLB-52`'s
       clone) and the rule is one rule. `GLB-52` still places its clone on the
       ORIGINAL's shelf afterwards, which wins, because `place` moves a record
       rather than copying it.
       ONLY ON CREATE. A later save must never drag a record into whatever space
       the admin happens to be looking at. */
    if (isNew && window.LMSSpaceStore) {
      const spaceId = LMSSpaceStore.currentId();
      if (spaceId) { LMSSpaceStore.place('ilt', event.id, spaceId); }
    }
    return get(event.id);
  }

  /**
   * Seed and overrides as the one list `ILT-01` builds its rows from.
   *
   * A seeded event that has been edited is replaced IN PLACE — its position is
   * part of how the list reads, and an edit is not a reason for a row to jump.
   * One created since has no position to keep, so it goes first: it is the one
   * the admin is looking for.
   */
  function apply() {
    const out = seed
      .filter(e => !(overrides[e.id] && overrides[e.id].__deleted))
      .map(e => withDefaults(overrides[e.id] ? clone(overrides[e.id]) : clone(e)));
    const seeded = new Set(seed.map(e => e.id));
    Object.keys(overrides)
      .filter(id => !seeded.has(id) && !overrides[id].__deleted)
      .forEach(id => out.unshift(withDefaults(clone(overrides[id]))));
    return out;
  }

  /** The status alone, without copying the record to read one field. */
  function statusOf(id) {
    const rec = get(id);
    return rec ? rec.status : null;
  }

  /**
   * Write one status. Returns the stored record, or null if there is no such
   * event — callers report, this writes.
   *
   * 🚩 IT SAVES THE WHOLE RECORD, which is the only shape this store has. An
   * event's record is small (identity, filing, materials) and its SESSIONS are
   * not in it — `ILT-01` assembles those from `LMS_ILT_SESSIONS` — so a whole
   * -record write here is a few hundred bytes and cannot drag a stale session
   * list over a live one.
   */
  function setStatus(id, to) {
    const rec = get(id);
    if (!rec || !STATUS_META[to]) { return null; }
    rec.status = to;
    return save(rec);
  }

  function ids() { return apply().map(e => e.id); }

  /* 🚩 A TOMBSTONE, NOT A FORGOTTEN OVERRIDE — `GLB-17`'s shape, and `GLB-21`
     records what happens without it: `delete overrides[id]` means *discard my
     edits*, and for a SEEDED record `get` and `apply` both fall back to the
     seed, so the record comes straight back. Written this way from the first
     line rather than discovered the way the assessment store discovered it. */
  function remove(id) {
    if (!id) { return; }
    overrides[id] = { __deleted: true };
    write();
  }
  function reset() { overrides = {}; write(); }

  const api = { init, apply, get, save, setStatus, statusOf, ids, remove, reset,
                KEY, STATUS_META, statusMeta };
  return api;
})();
