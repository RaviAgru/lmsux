/* =============================================================================
   GLB-21 · Assessment store — shared across pages
   -----------------------------------------------------------------------------
   The third instance of the pattern `GLB-17` (learning objects) and `GLB-20`
   (courses) already established, for the same reason: `QBK-01` writes an
   assessment and `ASM-01` lists it, and they are separate HTML pages with no
   backend and no `fetch()` — the pages must open by double-click, see
   LMS App/README.md. `localStorage` is the only thing that spans them.

     seed (_assessments.seed.js)  +  overrides (localStorage)  =  what pages read

   This exists because `QBK-01`'s primary bulk action is *Add to assessment*.
   Without somewhere to write, "12 questions added to the AML exam" would be a
   toast and nothing else — the questions would not be in the assessment when the
   admin went to look, which is worse than the action not existing.

   **Only the delta is persisted.** A seeded assessment nobody has touched is not
   written, so re-exporting the seed still flows through.

   Unlike `GLB-20` the seed here is an ARRAY, not a map — `LMS_ASSESSMENT_SEED` is
   what `ASM-01` renders in order. `apply()` therefore returns a new array rather
   than answering per id: the caller wants the whole list, and a created
   assessment has to land in it somewhere. Newest first, because an assessment
   just created from the bank is the one being looked for.

   Usage:
     LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED);
     LMSAssessmentStore.apply();          // seed + overrides, as one array
     LMSAssessmentStore.get(id);          // one record, override winning
     LMSAssessmentStore.save(assessment); // whole record, keyed by its own id
     LMSAssessmentStore.addQuestions(id, items);
   ============================================================================= */

window.LMSAssessmentStore = (function () {
  'use strict';

  const KEY = 'lms.assessments.v1';

  let seed = [];
  let overrides = {};      // id -> assessment record (whole)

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

  /* Deep-copied on the way out, same contract as `GLB-20`: `ASM-01` mutates rows
     in place (`a.expanded`, `a.selected`), and handing back the stored object would
     let it edit the store without saving. */
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  /* 🚩 THE AUTHORSHIP TRIO, DERIVED ON THE WAY OUT (2026-11-12, for `ASM-01`'s
     Created by · Created on · Last modified by).
     ---------------------------------------------------------------------------
     `GLB-17`'s block, ported verbatim — `OBJ-01` grew these three on 2026-10-28
     and an assessment record carries only `owner` and `lastModified`, so the
     same three defaults have to come from the same two facts or the two tables
     will print one record's history two ways.
     Each default is the fact the record ALREADY HAS rather than a second
     invented one:
       · `createdAt`  — a record with no history was created when it was last
                        touched. Same day, which is true of something made
                        minutes ago and the only thing that is knowable.
       · `createdBy`  — `owner` IS the author on this model. Not a copy taken at
                        creation: `owner` is a reference, so the two are the same
                        person by construction rather than by a backfill that
                        can drift.
       · `modifiedBy` — whoever last saved it, which for a record nothing has
                        edited is the person who made it.
     🚩 §12 — THERE IS NO SESSION AND NO PERMISSION MODEL, so nothing WRITES
     `modifiedBy` on a save; it reports the author until a real one exists. The
     SCHEMA does not have it either: `assessment` has `owner_id`, `created_at`
     and `updated_at`, and no `updated_by`. The column is honest about what it
     shows — *who last saved this* — and the model simply cannot tell it apart
     from the author yet. Same gap `GLB-17` records, one entity over.
     🚩 DERIVED HERE AND NOT IN THE SEED, so a record created in this session
     gets them too. An object literal cannot read itself, which is why this is a
     function over the merged record rather than three more defaults. */
  function withAuthorship(rec) {
    if (!rec) { return rec; }
    if (!rec.createdAt) { rec.createdAt = rec.lastModified; }
    if (!rec.createdBy) { rec.createdBy = rec.owner; }
    if (!rec.modifiedBy) { rec.modifiedBy = rec.owner; }
    return rec;
  }

  function get(id) {
    if (!id) { return null; }
    if (overrides[id]) {
      return overrides[id].__deleted ? null : withAuthorship(clone(overrides[id]));
    }
    const s = seed.find(a => a.id === id);
    return s ? withAuthorship(clone(s)) : null;
  }

  function save(assessment) {
    if (!assessment || !assessment.id) { return null; }
    /* Read BEFORE the write below — afterwards every record is one the store
       already holds, and the question has no answer. */
    const isNew = !overrides[assessment.id] && !seed.some(a => a.id === assessment.id);
    overrides[assessment.id] = clone(assessment);
    write();

    /* 🚩 AN ASSESSMENT CREATED INSIDE A SPACE BELONGS TO IT (owner-reported
       2026-11-12: *"when I am publishing or saving as a draft, the assessment
       is not getting added to the assessments table"*).
       -------------------------------------------------------------------
       The rule `GLB-17` has for objects and `lms-course-store` has for
       courses, and the reason is theirs word for word: `ASM-02.C` opened from
       a space's Assessments tab saved its record here, and `GLB-32.scope()`
       then filtered it straight back out of the listing that created it — the
       toast said *Saved as a draft*, the store held the record, and the table
       the admin returned to did not show it. It DID show in the unscoped
       library, which is why this looked like a save that sometimes worked.

       HERE rather than in the builder, for the reason the object store gives:
       the builder, `QBK-01`'s *Add to assessment* and `GLB-47`'s clone are
       three creation paths and the rule is one rule. `GLB-47` still places its
       clone on the ORIGINAL's shelf afterwards, which wins — `place` moves a
       record rather than copying it.

       ONLY ON CREATE. A later save must never drag a record into whatever
       space the admin happens to be looking at — an edit made from a merged
       listing would otherwise re-shelve the record as a side effect. */
    if (isNew && window.LMSSpaceStore) {
      const spaceId = LMSSpaceStore.currentId();
      if (spaceId) { LMSSpaceStore.place('assessment', assessment.id, spaceId); }
    }
    return get(assessment.id);
  }

  /**
   * Seed and overrides as the one list `ASM-01` renders.
   *
   * A seeded assessment that has been edited is replaced IN PLACE — its position
   * in the list is part of how the page reads, and an edit is not a reason for a
   * row to jump to the top. One created since has no position to keep, so it goes
   * first: it is the one the admin is looking for.
   */
  function apply() {
    const out = seed
      .filter(a => !(overrides[a.id] && overrides[a.id].__deleted))
      .map(a => withAuthorship(overrides[a.id] ? clone(overrides[a.id]) : clone(a)));
    const seeded = new Set(seed.map(a => a.id));
    Object.keys(overrides)
      .filter(id => !seeded.has(id) && !overrides[id].__deleted)
      .forEach(id => out.unshift(withAuthorship(clone(overrides[id]))));
    return out;
  }

  /**
   * Append question items to an assessment, skipping any it already holds.
   *
   * Returns `{ added, skipped }` rather than a bare count — "12 questions added"
   * when four were already there is a lie the toast would repeat, and the admin
   * needs to know the difference to understand the number in the row.
   */
  function addQuestions(id, items) {
    const a = get(id);
    if (!a) { return null; }
    a.items = a.items || [];
    const held = new Set(a.items.filter(i => i.kind === 'question').map(i => i.id));
    const fresh = (items || []).filter(i => !held.has(i.id));
    a.items = a.items.concat(fresh);
    save(a);
    return { added: fresh.length, skipped: (items || []).length - fresh.length, assessment: a };
  }

  function ids() { return apply().map(a => a.id); }
  /* 🚩 A TOMBSTONE, NOT A FORGOTTEN OVERRIDE (2026-11-04).
     ---------------------------------------------------------------------------
     This was `delete overrides[id]`, which is *discard my edits to this record*
     — and for a SEEDED assessment that is the opposite of a delete: `get` and
     `apply` both fall back to the seed, so the record came straight back. It
     did not show up as a bug for as long as nothing called it; `OBJ-01`'s row
     kebab and bulk bar both delete assessments as of today, and the row
     vanished only because its SPACE membership was cleared at the same time.
     The record was still in the store, still on `ASM-01`, and still reachable
     by id — a delete that leaves the thing behind and hides it instead.
     `GLB-17` has had `{ __deleted: true }` since it was built and `apply()`
     there already skips them; this is the same shape, written the same way, so
     the two stores answer *is this gone* identically. `reset()` still clears
     the lot, tombstones included, which is what it has always meant. */
  function remove(id) {
    if (!id) { return; }
    overrides[id] = { __deleted: true };
    write();
  }
  function reset() { overrides = {}; write(); }

  /* ---- The question-type vocabulary --------------------------------------
     One map, because it was four: `ASM-01`, `QBK-01` and `ASM-02.B` each kept
     their own copy, and when `scenario` was retired and `fill_blank` /
     `file_upload` were added (2026-09-04, §12.70) two of the copies went on
     printing "Scenario" and showing raw keys for the new types. It lives here
     because the store is the one module every question-bearing page loads and
     because a type IS part of the data shape it owns.

     `scenario` resolves but is NOT a type any more — it is retired, kept only so
     the three seeded assessments that still carry it render. `DOM-93` holds its
     own copy of this map on purpose: it must work on `CRS-03`, which does not
     load the store. The two have to agree, and a change to either belongs in
     both. */
  const QTYPE_LABEL = {
    mcq: 'Single choice',
    true_false: 'True / false',
    multi_select: 'Multi choice',
    fill_blank: 'Fill in the blank',
    matching: 'Matching',
    ordering: 'Ordering',
    short_answer: 'Short answer',
    file_upload: 'File upload',
    scenario: 'Single choice',          // retired
  };
  const typeLabel = key => QTYPE_LABEL[key] || key;

  /* ---- The record-status vocabulary ---------------------------------------
     Moved here 2026-10-13, for the reason the question-type map above records
     about itself: `ASM-01` held the only copy, page-local and unexported, and
     `ASM-02.B`/`ASM-02.C` needed the same three the moment their breadcrumb
     grew a status badge (owner call: *"add status badge here like we have for
     course status as well"*). A second copy in a builder is how *Archived*
     ends up grey in the list and amber in the editor.

     🚩 FOUR STATUSES AS OF 2026-11-12, AND THIS ANSWERS §12.224. The owner
     call was made on a published assessment's row kebab — *"the status
     lifecycle should also match the learning objects… for a published
     assessment there is no unpublish option. Implement the same lifecycle here
     as well"* — and the question it closes had been open since `GLB-47` was
     written: does an assessment get the object's fourth status (*here, and not
     live yet*), or is *draft* genuinely the only non-live state it has? It gets
     the fourth. An assessment that has been sat and is now taken off the shelf
     is not a draft — `GLB-14` holds attempts against it either way — and
     calling it one lost the distinction every object row makes.

     🚩 IT CHANGES WHERE UNARCHIVE LANDS TOO, which §12.224 said it would:
     `GLB-47` wrote `draft` only because that was the only place the old
     vocabulary allowed. It writes `unpublished` now, the object's 2026-09-07
     rule — something out of the archive has not been reviewed since, so it
     comes back on the shelf rather than live, and *on the shelf* now exists.

     The tones are the same words for the same meanings as `LMSLoPreview`'s,
     which is what matters: grey for never-live, green for live, blue for *was
     live, now not*, amber for taken out of service.

     🚩 THE KEY IS `retired` AND THE LABEL IS *Archived* — the schema's word and
     the admin's word, which have differed here since `ASM-01` was built. Kept
     exactly as it was rather than tidied in passing; renaming a status key is a
     migration, not a move. */
  const STATUS_META = {
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    /* `info`, not `warning` — `LMSLoPreview`'s own note settles the pair:
       Archived is the amber one because it is the state that wants a second
       look, which pushes *Unpublished* onto blue for *was live, now not*. Two
       tables print these badges side by side in a merged space; one of them
       disagreeing is the thing the shared map exists to stop. */
    unpublished: { label: 'Unpublished', tone: 'info' },
    retired:     { label: 'Archived',    tone: 'warning' },
  };
  const statusMeta = key => STATUS_META[key] || null;

  const api = { init, apply, get, save, addQuestions, ids, remove, reset, KEY,
                QTYPE_LABEL, typeLabel, STATUS_META, statusMeta };
  return api;
})();
