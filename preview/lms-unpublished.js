/* =============================================================================
   GLB-45 · Unpublished changes   ·   `lms-unpublished.js`
   -----------------------------------------------------------------------------
   A record that is LIVE and has been edited since. Owns three things nothing
   else should own a second copy of: what the published version said, what
   differs from it now, and whether that difference is big enough to be a new
   version.

   Built 2026-10-13 for learning objects (`OBJ-02`); courses (`CRS-03`) are the
   second consumer and the reason it is a module rather than four functions in
   the authoring panel. The two records differ only in their field tables.

   ── THE ONE RULE THAT MAKES THIS WORK ───────────────────────────────────────
   **THE BASELINE IS THE LAST PUBLISHED VERSION, AND NOTHING ELSE MOVES IT.**
   Owner call 2026-10-13: *"if multiple users are working on an object and edits
   and saves as draft multiple times, the previous value is always the base value
   which is last published version"*.

   So `snapshot()` is called from exactly ONE place — the moment a record's
   status becomes `published` — and a draft save never touches it. Three admins
   draft-saving in turn all see *Previous: <what learners currently get>*, which
   is the only baseline that answers the question the banner is really asking:
   *what would change for learners if I published this?* A rolling
   previous-save baseline would answer *what did the last person type?*, which
   nobody needs and which makes the third edit's chip meaningless.

   🚩 It is therefore WRONG to call `snapshot()` on save. There is one call site
   and it is guarded; if a second appears, this comment is the thing it has to
   argue with.

   ── WHAT IS NOT HERE ────────────────────────────────────────────────────────
   State. This module compares two records it is handed and returns a list; it
   does not know when either of them moved. WHICH records a host hands it is the
   host's decision, and the two hosts make it differently on purpose — see
   `pendingChanges` in `lo-authoring-panel.js`.

   🚩 UNSAVED EDITS ARE NOW IN SCOPE, AND THEY WERE NOT UNTIL 2026-10-22. This
   paragraph used to say the opposite: a typed-and-unsaved change was not a
   pending change, so `OBJ-02` diffed the SAVED record and a `Previous:` chip
   appeared at the next open after a draft save. Owner call: *"we have to show
   this in real time as soon as any field is edited, right now it show only when
   user saves it as draft before publishing. I want this same interaction in
   settings panel as well"*. The editor now passes the record a save WOULD
   write, so the chip answers *what is this field about to stop saying* while
   the admin is still in the field.

   The discard rule it was resting on is untouched and still true: an unsaved
   edit is discarded by closing the page (*"if user is making any changes and
   does not save as draft, the changes are discarded"*). Showing it is not
   storing it.

   Usage:
     LMSUnpublished.snapshot(record, FIELDS)    // at publish, returns the record
     LMSUnpublished.diff(record, FIELDS)        // [{key,label,previous,current}]
     LMSUnpublished.has(record, FIELDS)
     LMSUnpublished.discard(record, FIELDS)     // record restored to baseline
     LMSUnpublished.isMinor(diff, FIELDS)
   ============================================================================= */

window.LMSUnpublished = (function () {
  'use strict';

  /* The key the baseline lives under. Named for what it IS rather than for when
     it is written — `lastPublished` would be a lie the first time somebody
     snapshotted on save, and the name is the only thing stopping them. */
  const KEY = 'publishedSnapshot';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- Field tables ------------------------------------------------------
     A host declares what it tracks: `{ key, label, minor?, get?, show? }`.

       get(record)   the comparable VALUE. Defaults to `record[key]`. Use it
                     where one field on the form is several on the record — a
                     source is a kind plus a name plus a provider — so the diff
                     reports one change rather than three.
       same(a, b)    a field's own comparison, where equality is not simply
                     "these two values match". A composite whose parts arrived at
                     different times needs it: a record saved before one of them
                     existed carries nothing for it, and an absent part is
                     UNKNOWN rather than different. See `source` in
                     `lo-authoring-panel.js`.
       show(value)   the value as WORDS, for the chip. Defaults to a readable
                     cast. A chip reading *Previous: [object Object]* is worse
                     than no chip.
       minor         changing this does NOT make a new version. See `isMinor`.
     ----------------------------------------------------------------------- */

  /* Comparison is by VALUE, through JSON — arrays and small objects are what
     these fields hold (languages, skills, a source triple), and reference
     equality would report every reload as a change. Key order is stable because
     both sides are built by the same `get`.

     🚩 **ABSENT HAS FOUR SPELLINGS AND THEY ARE ALL THE SAME ABSENCE**:
     `undefined`, `null`, `''` and `[]`. Without this, a record normalised on
     save — `descriptionHtml` going from `undefined` to `''`, `folderIds` from
     absent to `[]` — reported fields as CHANGED that nobody touched. The audit
     log read *Saved 4 changes: Name, Description, Duration, Category* for a save
     that moved two of them, and the chips would have hung *Previous: Empty*
     under untouched fields.

     That matters more than it looks: a log that cries wolf on every save is one
     people stop reading, and these are precisely the fields that get normalised
     rather than edited. Found by diffing a real save, not by reading. */
  const blank = v => v == null || v === ''
    || (Array.isArray(v) && v.length === 0);
  const sameValue = (a, b) => {
    if (blank(a) && blank(b)) { return true; }
    return JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b);
  };

  function valueOf(field, record) {
    if (!record) { return null; }
    return typeof field.get === 'function' ? field.get(record) : record[field.key];
  }

  /** Words for a value, with the host's formatter where it has one. */
  function textOf(field, value) {
    if (typeof field.show === 'function') {
      const out = field.show(value);
      return out == null ? '' : String(out);
    }
    if (value == null || value === '') { return 'Empty'; }
    if (Array.isArray(value)) { return value.length ? value.join(', ') : 'None'; }
    if (typeof value === 'boolean') { return value ? 'On' : 'Off'; }
    if (typeof value === 'object') { return 'Changed'; }
    return String(value);
  }

  /* ---- The baseline ------------------------------------------------------ */

  /**
   * Stamp the record's CURRENT values as the published baseline.
   *
   * 🚩 CALL THIS ONLY WHERE A RECORD BECOMES PUBLISHED. See the header: the
   * whole behaviour depends on this not running on a draft save.
   *
   * Returns a NEW record rather than mutating — the stores hand out shaped
   * copies and a caller that mutated one would be writing into whatever the
   * store happened to return.
   */
  function snapshot(record, fields) {
    if (!record) { return record; }
    const snap = {};
    (fields || []).forEach(f => { snap[f.key] = valueOf(f, record); });
    return Object.assign({}, record, { [KEY]: snap });
  }

  /** Has this record ever been published? No baseline means never. */
  function published(record) { return !!(record && record[KEY]); }

  /**
   * What differs from the published version, in the host's field order.
   *
   * Empty for a record that has never been published — a draft is not a set of
   * unpublished CHANGES, it is a thing that does not exist for learners yet, and
   * hanging *Previous: Empty* under every field on a brand-new object would be
   * the form describing its own blankness.
   */
  function diff(record, fields) {
    if (!published(record)) { return []; }
    const snap = record[KEY] || {};
    const out = [];
    (fields || []).forEach(f => {
      const was = snap[f.key];
      const now = valueOf(f, record);
      const equal = typeof f.same === 'function' ? f.same(was, now) : sameValue(was, now);
      if (equal) { return; }
      out.push({
        key: f.key,
        label: f.label || f.key,
        minor: !!f.minor,
        /* 🚩 CARRIED THROUGH TO THE DIALOG, which groups by it. The field table
           has declared `where` since the panel needed to know which pane a
           `Previous:` chip belongs in; the diff was dropping it, so the publish
           summary could only ever print one flat list of labels. Defaulted
           rather than required: a host that declares no `where` gets one group,
           which is what every caller had before this. */
        where: f.where || 'main',
        /* 🚩 A FIELD THAT CHANGES BY GAINING AND LOSING ENTRIES CAN SAY SO IN A
           PLAIN ROW (2026-11-05). `groupChanges` has had `count` as a property of
           a GROUP since it was written, which is the right granularity for a
           two-column summary where the whole group is one line — and the wrong
           one for a CARD, where a group holds several fields and only one of them
           is a list. `ASM-02.C` is the case: its Resources no longer get a card of
           their own (three cards is the dialog's ceiling at 816, owner call), so
           the resource delta has to ride a row inside Assessment Details beside
           Name and Description. *Resources · 1 added, 2 deleted* is the whole of
           what that row has to say; *Resources · 2 files (1 file)* is the same
           fact made into arithmetic for the reader to do.
           Declared on the FIELD, so a host cannot end up with one list field
           counted and another not depending on which card it landed in. */
        count: !!f.count,
        /* The row's glyph, where the pencil would be wrong. A pencil means
           EDITED, and a row reading *1 added, 2 deleted* is reporting membership
           — so a field whose row is a delta says what kind of thing it is about
           instead. Any key in `ICONS`; defaults to the pencil, so every existing
           field is untouched. */
        icon: f.icon || null,
        previous: was,
        previousText: textOf(f, was),
        current: now,
        currentText: textOf(f, now),
      });
    });
    return out;
  }

  function has(record, fields) { return diff(record, fields).length > 0; }

  /**
   * The record as it was last published — every tracked field restored.
   *
   * 🚩 THE BASELINE SURVIVES THE DISCARD. Restoring the values and dropping the
   * snapshot would leave a published record that this module thinks was never
   * published, so the NEXT edit would show no banner at all. Discarding changes
   * is not unpublishing.
   *
   * Only TRACKED fields move. Anything the host does not declare — view counts,
   * ids, the used-in count — is untouched, which is what makes discard safe to
   * run against a record that has been read fresh from the store.
   */
  function discard(record, fields) {
    if (!published(record)) { return record; }
    const snap = record[KEY] || {};
    const out = Object.assign({}, record);
    (fields || []).forEach(f => {
      if (!(f.key in snap)) { return; }
      if (typeof f.set === 'function') { f.set(out, snap[f.key]); return; }
      out[f.key] = snap[f.key];
    });
    return out;
  }

  /* ---- Minor vs major ----------------------------------------------------
     Owner call 2026-10-13: *"for changes like title or description, these will
     be minor changes and will not lead to version upgrade"*.

     MINOR IS A PROPERTY OF THE FIELD, not of how much it moved. A title is
     minor because nobody has to re-take a course because it was renamed; a
     source file is major because the thing a learner sits through is now a
     different thing, and a completion recorded against the old one cannot
     honestly be read as a completion of this. "How big is the edit" is not
     knowable and not the question.

     🚩 ONE MAJOR FIELD MAKES THE WHOLE CHANGE MAJOR. A pass that renames the
     object AND swaps the file is a new version — the minor half does not dilute
     it. Which is why this asks `every`, not `some`.
     ----------------------------------------------------------------------- */
  function isMinor(changes) {
    const list = changes || [];
    return list.length > 0 && list.every(c => c.minor);
  }

  /* ---- The two pieces of UI ---------------------------------------------- */

  const WARN_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="9" fill="currentColor"/>'
    + '<path d="M12 7.5v5.5M12 16.2v.3" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>';

  /* The banner's discard is an ICON now, not a text link (owner call 2026-11-02,
     on `OBJ-02`'s banner). `line-arrow-rotate-right-2`, the SAME reset glyph the
     field-level revert draws (`lo-authoring-panel.js` `I.revert`, `course-builder.js`
     `REVERT_ICON`) — a discard-all is a revert to the published version, so it
     reads as the big sibling of the per-field revert rather than a different mark. */
  const REVERT_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';

  /**
   * `GLB-18` Alert, WARNING variant `[Figma qQgKJmYhSgDt0UUZdRoMWW 639-30273]`.
   *
   * Warning and not info, and the node says so (`bg/feedback/warningLow` on
   * `border/feedback/warningMid`): the record on screen is not what learners
   * are getting, which is a state the admin has to resolve rather than a fact
   * they might like to know.
   *
   * @param opts.noun    'Object' in the design; a host says its own word.
   * @param opts.text    the WHOLE sentence, where a noun is not enough to say
   *                     what the changes are against. `CRS-03` needs it: the
   *                     same pane, on the same object, means *the library copy
   *                     is ahead of what learners get* in the library and *this
   *                     course shows something the published course does not*
   *                     inside a course — two different records, and the noun is
   *                     identical in both. Default unchanged, so every existing
   *                     caller reads exactly as before.
   * @param opts.onDiscard  omit the link entirely where there is nothing safe to
   *                     discard to. Rendering a dead link is worse than none.
   * @param opts.action  `{ label, attr }` — ONE small primary button after the
   *                     sentence (owner call 2026-12-24: the pending-approval
   *                     banner's *Recall*). `attr` is the host's data attribute
   *                     to catch the press by. SDS alerts allow one
   *                     primary-weight action; pass `discard: false` with it.
   * @param opts.discardLabel  the link's words, where the default is not
   *                     specific enough.
   *                     🚩 THE DEFAULT IS NOW *Discard all changes* (owner call
   *                     2026-10-28, on `OBJ-02`'s banner). It was *Discard
   *                     Changes*, which understated what the button does
   *                     everywhere it appears: this banner is always about the
   *                     WHOLE record, and its confirm has always listed every
   *                     field it would throw away. `CRS-03`'s shell banner had
   *                     already been given these exact words on 2026-10-27 —
   *                     for the reason that a button whose blast radius is
   *                     larger than its neighbours' has to say so in its label
   *                     — so the override that carried them is deleted and the
   *                     two surfaces now read the same because they ARE the
   *                     same, rather than because somebody kept them in step.
   *                     🚩 The param stays: `CRS-03`'s other three banners are
   *                     scoped to a form or a placement, and if any of them
   *                     ever gains a discard it must NOT say *all*.
   */
  function bannerHtml(opts) {
    const o = opts || {};
    /* 🚩 THE WORDS BECOME THE TOOLTIP AND THE ACCESSIBLE NAME (owner call
       2026-11-02: *"make this only a revert icon instead of a text button. show
       on hover tooltip 'Discard all changes'"*). An icon-only control that does
       something this large MUST still say what it does to a screen reader and on
       hover — so `discardLabel` (default *Discard all changes*, the words it
       carried as text) moves onto `aria-label` and `data-tooltip` rather than
       being dropped. The scoped-banner note on `discardLabel` still holds: a
       placement- or form-scoped discard must not read *all*, and now it is the
       tooltip that must not. */
    const label = esc(o.discardLabel || 'Discard all changes');
    return `
      <div class="lms-unpub" role="status">
        <span class="lms-unpub__icon">${WARN_ICON}</span>
        <p class="lms-unpub__text">${o.text
          ? esc(o.text)
          : `This ${esc(o.noun || 'object')} has some unpublished changes`}</p>
        ${o.action ? `
          <button class="cf-btn cf-btn--primary cf-btn--sm lms-unpub__action" type="button"
                  ${o.action.attr || ''}>${esc(o.action.label)}</button>` : ''}
        ${o.discard === false ? '' : `
          <button class="lms-unpub__discard" type="button" data-unpub-discard
                  aria-label="${label}" data-tooltip="${label}">${REVERT_ICON}</button>`}
      </div>`;
  }

  /**
   * The `Previous: <value>` chip `[Figma 639-29552]` — 12px, amber, under the
   * field it is about.
   *
   * UNDER, never beside: the design puts it on its own line below the control,
   * and beside a full-width input there is nowhere for it to go. It is also a
   * note ABOUT the field rather than part of it, which is the same placement
   * rule `cb-field__hint` follows everywhere else in this project.
   *
   * @param value already a string, or the raw value plus the field to format it.
   */
  function chipHtml(text) {
    if (text == null || text === '') { return ''; }
    return `<span class="lms-prev"><span class="lms-prev__k">Previous:</span>
      <span class="lms-prev__v">${esc(text)}</span></span>`;
  }

  /** The chip for one key, from a diff list — nothing when that key is unchanged. */
  function chipFor(changes, key) {
    const hit = (changes || []).find(c => c.key === key);
    return hit ? chipHtml(hit.previousText) : '';
  }

  /* =========================================================================
     WHAT CHANGED, GROUPED BY WHERE YOU CHANGE IT (owner call 2026-10-21)
     -------------------------------------------------------------------------
       Changes detected
         LO Content   Name, Description, File
         Settings     Category, Duration
         Resources    1 added, 2 deleted

     It was one flat run of labels — *Changes detected in Name, Description,
     Category, Resources* — which answers WHAT but not WHERE, and on a publish
     dialog where is the more useful half: the admin is about to publish and the
     question in their head is *which panes did I touch*. The groups are the
     panes, so the summary reads back as a map of the editor rather than as a
     sentence.

     🚩 THE GROUP KEYS ARE THE FIELD TABLE'S OWN `where`, not a second
     classification. A field cannot be in the Settings pane and in the Content
     group — they are the same fact, declared once.

     🚩 LIFTED OUT OF `confirmPublish` ON 2026-10-21, when `CRS-03` became the
     second host (owner call: *"use the right section where we show settings
     details while publishing to show the summary of changes"*). The course
     publishes through `DOM-131`'s own dialog, not through this module's, so the
     only thing the two share is this grouping — and a second copy of it is how
     two publish dialogs start describing one field table differently. The
     GROUPS themselves stay with each host: *LO Content · Settings · Resources*
     are the object editor's panes, *Course Details · Course Configuration* are
     the builder's, and neither list belongs to this module.
     ===================================================================== */

  /* `previous`/`current` are the raw snapshot values — for a list-shaped field,
     arrays of `{id, …}`. Anything without ids falls back to the plain label, so
     a host tracking a differently shaped field is not broken by a counter it
     never asked for. */
  function listDelta(c) {
    const before = Array.isArray(c.previous) ? c.previous : [];
    const after = Array.isArray(c.current) ? c.current : [];
    if (!before.every(x => x && x.id) || !after.every(x => x && x.id)) { return null; }
    const had = new Set(before.map(x => x.id));
    const has = new Set(after.map(x => x.id));
    const added = after.filter(x => !had.has(x.id)).length;
    const deleted = before.filter(x => !has.has(x.id)).length;
    const bits = [];
    if (added) { bits.push(`${added} added`); }
    if (deleted) { bits.push(`${deleted} deleted`); }
    /* Neither added nor deleted and still different means a row was EDITED —
       renamed, or re-read at a new size. */
    return bits.length ? bits.join(', ') : 'edited';
  }

  /**
   * Fold a diff list into `[{ label, detail }]`, one row per group that has
   * something in it.
   *
   * @param defs  `[{ where, label, count? }]` in display order. `count: true`
   *              makes the group COUNT its rows instead of naming them — right
   *              for a field that changes by gaining and losing entries, where
   *              the label alone says only that something happened to it.
   *
   * 🚩 Anything whose `where` is not in `defs` still has to appear, or a change
   * could be published without ever being named. Collected under the FIRST
   * group rather than silently dropped.
   */
  function groupChanges(changes, defs) {
    const list = changes || [];
    const groups = defs || [];
    const out = groups.map(g => {
      const mine = list.filter(c => (c.where || 'main') === g.where);
      if (!mine.length) { return null; }
      const detail = g.count
        ? mine.map(c => listDelta(c) || c.label).join(', ')
        : mine.map(c => c.label).join(', ');
      return { label: g.label, detail };
    }).filter(Boolean);

    const known = new Set(groups.map(g => g.where));
    const orphans = list.filter(c => !known.has(c.where || 'main'));
    if (orphans.length) {
      const first = groups.length ? groups[0].label : 'Changes';
      const row = out.find(g => g.label === first);
      const text = orphans.map(c => c.label).join(', ');
      if (row) { row.detail += `, ${text}`; }
      else { out.unshift({ label: first, detail: text }); }
    }
    return out;
  }

  /* =========================================================================
     The publish-impact dialog
     -------------------------------------------------------------------------
     Owner call 2026-10-13: *"when user is trying to publish any changes like
     this, show them a summary that this learning object is being used in x
     course with a expandable course list and user has options to update this in
     all courses it used or not"*.

     🚩 WHAT *NOT* UPDATING ACTUALLY MEANS, because it has to mean something.
     A course holds a REFERENCE, not a copy — that is the whole model (`GLB-17`'s
     header says so) — so by default every course picks the new values up the
     instant they are published, and "don't update" cannot be done by simply not
     telling anybody. The only mechanism that exists is the one `CRS-03` already
     uses for a placement that deliberately differs from the library: the
     outline node's `overrides`. So declining to update WRITES the previous
     values onto each course's node, freezing that placement at what it shows
     today.

     That is a real and slightly uncomfortable consequence, and it is stated in
     the dialog rather than buried: a frozen placement stops tracking the library
     for those fields, including future corrections. §12.186 records it, because
     the alternative — a per-course version pin — is a schema the product does
     not have.

     🚩 The dialog appears for ANY publish with courses behind it, not only a
     minor one. The owner's example was a title change, but a swapped FILE is
     the case where "which courses am I about to change" matters most, and a
     summary that hid itself exactly then would be the wrong way round.
     ===================================================================== */

  /* 🚩 THE COURSE LIST IS A TOOLTIP, NOT AN ACCORDION (owner call
     2026-10-26: *"we dont have accordion style support in sds alert banner.
     have a info icon beside the 2 courses and on hover show a tooltip with list
     of courses"*).
     -------------------------------------------------------------------------
     The 2026-10-13 build made the alert's TITLE a disclosure — SDS
     `Accordion`'s chevron and `.csp-accordion-body` grafted onto
     `GLB-18`'s plate — which is a component the Alert does not have. Two
     variants of one component that disagree about what an Alert can contain is
     the fork the rules exist to stop, and the one being forked here was the
     wrong one: the list is a CHECK (*which courses?*), not a second half of the
     message, and `GLB-16` is what this product already uses for a value you
     occasionally need to verify — `GLB-37`'s sub-line does exactly this with
     exactly these words (`lms-assign-users.js`, *3 courses* + titles on hover).
     So the plate goes back to being a plate, and `.lms-info-dot` beside the
     count carries the names.

     🚩 PLAIN TEXT, SO THE STATUS COMES WITH IT. `GLB-16` is a text portal —
     no pills — and the rows it replaces carried a status badge each, which is
     the one thing in them that is not the title. Dropping it would quietly lose
     *this one is still a draft*, so it rides each line as a suffix. */
  const INFO_DOT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

  /* The card furniture `[Figma qQgKJmYhSgDt0UUZdRoMWW 681-38203 · 682-39856 ·
     682-40067]`.

     🚩 EVERY GLYPH HERE IS ONE THE PREVIEW ALREADY DRAWS, PATH FOR PATH — the
     document mark from `CRS-03`'s outline (`course-builder.js` `file`), the
     paperclip and the gear from the pane editor's two buttons
     (`lo-authoring-panel.js` `clip` / `gear`), the pencil from its `edit`, the
     bin from its `trash`, the filled info circle from `DOM-131`'s side-effect
     alert (`infoFill`). The frames hand back SDS icon assets for all of them,
     and the right way to honour that in THIS codebase is the glyph the rest of
     the product is already using for the same thing: a publish dialog with its
     own second paperclip is the fork the component rules exist to stop.

     The pencil, bin and plus are 12px here (the node's own size) against the
     16px those sources draw — a row glyph inside a 245px card, not a button. */
  const ICONS = {
    file: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.4 11.05 12.3 20.2a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.8"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    pencil: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    plus: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
    /* `CRS-03`'s *order changed* row — the two-way swap arrows, the same glyph
       `DOM-97` draws on a reorder. A reorder is not an edit, an addition or a
       deletion, and a pencil would say it was. */
    order: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3"/></svg>',
    /* The content card's own mark — a stack of rows, which is what a course
       outline is. Distinct from `file` (one document) and `clip` (attachments). */
    list: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
    infoFill: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v6M12 7.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>',
  };

  /* =========================================================================
     THE DISCARD CONFIRM'S BODY  (owner call 2026-10-27)
     -------------------------------------------------------------------------
     *"design these discard summary popups better, right now it is a random blob
     of long text."*

     Four dialogs ask this question — a placement's, each of the two course
     forms', and the shell's *discard everything* — and all four were a single
     paragraph that grew a clause every time the feature did: what goes back,
     which fields, what happens to items added since, what is NOT touched. Four
     facts of three different kinds in one run of prose, which is unreadable at
     exactly the moment it matters, because this is the dialog in front of a
     destructive, unrecoverable action.

     🚩 THREE KINDS, THREE TREATMENTS. The LEAD is one sentence saying what the
     button does. The LIST is the inventory — one line per thing that moves,
     with what it moves back TO, which is the only part the admin reads twice.
     The NOTES are the reassurances, and they go last and quiet: *the published
     course is untouched* is what somebody checks once and never again.

     🚩 THE LIST IS BULLETS, NOT CARDS (owner call 2026-10-27: *"use this same
     pattern for the popover which comes when clicking on discard changes from
     banner"*, pointing at `DOM-78`'s leave guard). That dialog has asked this
     exact question since the editor was built — *your changes have not been
     saved … Title changed to **X*** — as a lead over a plain disc list, and it
     is the right shape: this is a short inventory inside a 420px dialog, where
     a bordered row per field spends a box on each line of a list that is
     usually two. The boxed version this replaces was built the same morning
     and was heavier than the thing it described. Two dialogs asking one
     question now look like one dialog.

     🚩 IT LIVES HERE, not in `CRS-03`. The icons are here, the diff these rows
     describe is here, and four dialogs drawing one module's undo their own way
     is the argument `groupChanges` and `cardsHtml` were both lifted out on.

     @param o.lead   one sentence. What this button is about to do.
     @param o.rows   `[{label, detail}]` — the inventory. `detail` is the value
                     the field goes BACK to, and is bolded; no icons, see above.
     @param o.notes  `[string]` — what is NOT affected. Last, and smaller.
     ======================================================================= */
  function discardBodyHtml(o) {
    const opts = o || {};
    const rows = (opts.rows || []).filter(Boolean);
    const notes = (opts.notes || []).filter(Boolean);
    return `
      ${opts.lead ? `<p class="unpub-dc__lead">${esc(opts.lead)}</p>` : ''}
      ${/* `<strong>` on the VALUE, exactly as the leave guard bolds the new
           title in *Title changed to **Cash Handling***: the field name is the
           label and the value is the thing being pointed at. */''}
      ${rows.length ? `
        <ul class="unpub-dc__list">
          ${rows.map(r => `
            <li>${esc(r.label)}${r.detail ? ` — <strong>${esc(r.detail)}</strong>` : ''}</li>`).join('')}
        </ul>` : ''}
      ${notes.length ? `<div class="unpub-dc__notes">${
        notes.map(n => `<p class="unpub-dc__note">${esc(n)}</p>`).join('')}</div>` : ''}`;
  }

  /* =========================================================================
     ONE ROW OF A CHANGE CARD
     -------------------------------------------------------------------------
     *Name · New Name (O̶l̶d̶ ̶N̶a̶m̶e̶)* — the new value, then the old one struck
     through in brackets.

     🚩 NAMED VALUES ONLY WHERE THEY FIT, and the frames say so themselves: the
     Name row prints both values and the Description and Content rows print the
     word *Updated*. That is not an inconsistency in the design — it is the only
     thing a 245px card can do with a 300-character description, and the editor
     two clicks away is where you read the whole of it. So the pair is printed
     when BOTH sides are short, and the word stands in otherwise.

     🚩 THE FULL BOTH-SIDES VALUE IS ON THE ROW'S `title` EITHER WAY, so the
     shortening never costs the admin the fact — hovering a row that says
     *Updated* still answers *updated from what to what*.
     ===================================================================== */

  /* The longest a value may be and still be printed inside a card.
     🚩 36, NOT THE 28 THIS SHIPPED WITH. 28 was the frames' own case measured
     ("New Name (Old Name)" is 19) and it was too tight the moment `CRS-03`
     drew the same cards: *Operations Talent Mapping 2026* is 30 characters, so
     a course RENAME — the one change where seeing the new name is the whole
     point — summarised itself as *Updated*. 36 clears a realistic record name
     and still folds `descriptionHtml`'s 60-character `show()` to the word,
     which is the split the frames draw. The value wraps rather than
     truncating, so the cost of the extra 8 is at most a second line. */
  const PAIR_MAX = 36;

  /* A `show()` output that means *there was nothing here*. Bracketing one of
     these would print *Compliance (E̶m̶p̶t̶y̶)*, which reads as a value that was
     struck out rather than as a field that was filled in for the first time. */
  const BLANKISH = new Set(['Empty', 'None', 'Not set', 'No file', 'Not filed']);

  function valueLine(c) {
    const cur = String(c.currentText == null ? '' : c.currentText);
    const prev = String(c.previousText == null ? '' : c.previousText);
    /* Equal texts are the `show()` of a field whose WORDS do not move with its
       value — `contentHtml` reads *Edited* before and after. *Edited (Edited)*
       would be the dialog talking to itself. */
    if (!cur || cur === prev || cur.length > PAIR_MAX) { return 'Updated'; }
    if (!prev || BLANKISH.has(prev) || prev.length > PAIR_MAX) { return esc(cur); }
    return `${esc(cur)} (<s>${esc(prev)}</s>)`;
  }

  function fieldRowHtml(c) {
    /* `tip` (2026-12-03): a row whose value is a SUMMARY, not a before/after
       pair — `DOM-163`'s *Time slots · 2 edited, 1 added* — says what it
       summarises on hover instead of *Was: —*. */
    const title = c.tip || `Now: ${c.currentText || '—'}\nWas: ${c.previousText || '—'}`;
    /* 🚩 THE DELTA, WHERE THE FIELD ASKED FOR ONE — and `valueLine` behind it, not
       instead of it. `listDelta` returns null for anything it cannot read as a
       list of `{id, …}`, which is the same guard `listRowsHtml` uses: a host that
       sets `count` on a differently shaped field gets the ordinary pair rather
       than an empty row. The `title` is unchanged either way, so hovering a row
       that says *1 added, 2 deleted* still answers *from what to what*. */
    /* 🚩 THE TWO SIDES ARE ESCAPED DIFFERENTLY BECAUSE THEY ARE DIFFERENT KINDS
       OF STRING. `valueLine` returns MARKUP — it wraps the old value in `<s>` and
       escapes the halves itself — while `listDelta` returns plain words. Running
       one through the other's treatment would either print `&lt;s&gt;` or let a
       file name reach `innerHTML` unescaped. */
    const delta = c.count ? listDelta(c) : null;
    const value = delta == null ? valueLine(c) : esc(delta);
    return `
      <li class="pubimp-chg" data-tooltip="${esc(title)}">
        <span class="pubimp-chg__icon">${ICONS[c.icon] || ICONS.pencil}</span>
        <span class="pubimp-chg__text">
          <span class="pubimp-chg__k">${esc(c.label)}</span>
          <span class="pubimp-chg__v">${value}</span>
        </span>
      </li>`;
  }

  /* A LIST field — one row per file, not one row for the field (the frames'
     Resources card). Deleted first and struck through, added after in green,
     which is the order the admin did them in often enough and the order that
     puts what is LEAVING next to the heading.

     🚩 FALLS BACK TO `fieldRowHtml` on anything it cannot read as a list of
     `{id, name}` — a host tracking a differently shaped field gets the plain
     row rather than an empty card. Same guard as `listDelta`, same reason. */
  const LIST_MAX = 6;

  function listRowsHtml(c) {
    const before = Array.isArray(c.previous) ? c.previous : [];
    const after = Array.isArray(c.current) ? c.current : [];
    if (!before.every(x => x && x.id) || !after.every(x => x && x.id)) { return fieldRowHtml(c); }
    const had = new Set(before.map(x => x.id));
    const has = new Set(after.map(x => x.id));
    const rows = before.filter(x => !has.has(x.id)).map(x => ({ kind: 'removed', name: x.name }))
      .concat(after.filter(x => !had.has(x.id)).map(x => ({ kind: 'added', name: x.name })));
    /* Same ids on both sides and still different: a row was EDITED — renamed,
       or re-read at a new size. Nothing to add or strike, so the field speaks
       for itself. */
    if (!rows.length) { return fieldRowHtml(c); }
    const shown = rows.slice(0, LIST_MAX);
    const rest = rows.length - shown.length;
    return shown.map(r => `
      <li class="pubimp-chg pubimp-chg--${r.kind}">
        <span class="pubimp-chg__icon">${r.kind === 'added' ? ICONS.plus : ICONS.trash}</span>
        ${/* 🚩 THE STRIKE IS ON THE NAME, NOT ON `--removed`. The modifier is
             a COLOUR; a card can carry a removal that is a COUNT rather than a
             name (`CRS-03`'s *1 removed*), and striking that out would be the
             row crossing out its own sentence. */''}
        <span class="pubimp-chg__file${r.kind === 'removed' ? ' pubimp-chg__file--struck' : ''}">${esc(r.name || 'File')}</span>
      </li>`).join('')
      /* 🚩 THE CAP IS STATED, NEVER SILENT. A bulk upload of twenty files would
         otherwise make one card four times the height of the other two and the
         dialog a scroller; truncating without saying so would make it look like
         six files moved. */
      + (rest ? `<li class="pubimp-chg pubimp-chg--more">+${rest} more</li>` : '');
  }

  /* A row a host hands in ready-made: `{ icon, text, tone?, strike?, more? }`.
     For a card whose subject is not a tracked FIELD at all — `CRS-03`'s *Course
     Content*, where the rows are the lessons that moved and there is no field
     table behind them. Same classes as a resource row, so a literal row and a
     derived one cannot drift apart visually.

     🚩 `more` IS THE SAME OVERFLOW ROW `listRowsHtml` DRAWS, and it is here
     because `CRS-03` now names its objects too (owner call 2026-10-29) and so
     has the same thing to say when there are more of them than fit. Rebuilding
     `+3 more` in the host would be the one row that looks like this card's own
     rather than like the system's. */
  /* 🚩 TWO MORE ROW KINDS (2026-12-02, `DOM-163`'s two scopes). `{ heading }`
     is a GROUP line — the session a run of rows belongs to, when one card
     carries several (the ILT's Sessions and Time slots cards); `{ change }` is
     a tracked field's own row (`fieldRowHtml`, *Label* over *New (O̶l̶d̶)*)
     inside a card whose other rows are literal — a slot's time edited and a
     slot added, side by side. Same classes as everything else here, so a
     grouped card cannot drift from an ungrouped one. */
  /* `heldKey` ON A ROW (2026-12-03): one card can now hold rows that go live
     on DIFFERENT boxes — `DOM-163`'s Sessions card lists live sessions' held
     changes and brand-new draft sessions, each behind its own checkbox — so
     the greying moves from the card to the row. The host toggles `is-held` on
     `[data-pubimp-held="<key>"]`, which is a card or a row. */
  function plainRowHtml(r) {
    const html = plainRowInner(r);
    return r.heldKey ? html.replace('<li ', `<li data-pubimp-held="${esc(r.heldKey)}" `) : html;
  }
  function plainRowInner(r) {
    if (r.heading) { return `<li class="pubimp-chg pubimp-chg--group">${esc(r.heading)}</li>`; }
    if (r.change) { return fieldRowHtml(r.change); }
    if (r.more) { return `<li class="pubimp-chg pubimp-chg--more">${esc(r.text)}</li>`; }
    const tone = r.tone ? ` pubimp-chg--${r.tone}` : '';
    return `
      <li class="pubimp-chg${tone}">
        <span class="pubimp-chg__icon">${ICONS[r.icon] || ICONS.pencil}</span>
        <span class="pubimp-chg__file${r.strike ? ' pubimp-chg__file--struck' : ''}">${esc(r.text)}</span>
      </li>`;
  }

  /**
   * One card: a heading band with the pane's icon and name, and its rows.
   *
   * @param def  `{ where, label, icon, list? }` — the HOST's pane, see
   *             `groupChanges`'s note on why the group list never moves into
   *             this module. A def carrying `rows` instead of a `where` draws
   *             those rows verbatim; see `plainRowHtml`.
   */
  function cardHtml(def, changes) {
    const rows = def.rows
      ? def.rows.map(plainRowHtml).join('')
      : changes.map(c => (def.list ? listRowsHtml(c) : fieldRowHtml(c))).join('');
    return `
      ${/* `heldKey` (2026-12-02): a card whose rows publish only if a box in
           the host's dialog is ticked — the ILT event's held session changes.
           The host toggles `is-held` on `[data-pubimp-held]`; the card greys
           while it is out, so the dialog never lists as going live what will
           not. */''}
      <section class="pubimp-card"${def.heldKey ? ` data-pubimp-held="${esc(def.heldKey)}"` : ''}>
        <h4 class="pubimp-card__h">${ICONS[def.icon] || ''}<span>${esc(def.label)}</span></h4>
        ${/* 🚩 THE BODY SCROLLS (owner call 2026-11-05: *"limit the max height of
             this container to 240px and lets things scroll inside it or else the
             popup will keep getting longer"*). A card has no upper bound on its
             rows — an assessment's Settings pane alone can contribute ten — so
             the dialog grew with the edit until it was taller than the viewport,
             which is the one shape a confirm cannot take: the buttons go below
             the fold and the thing being confirmed is the thing you cannot see.
             The cap is on the BODY, not on the card, so every card's heading band
             stays on screen and the row of cards stays level (`align-items:
             stretch`); `.sds-scroll` is the product's only scrollbar treatment
             and a second bare one here would be a fork of it. */''}
        <ul class="pubimp-card__body sds-scroll">${rows}</ul>
      </section>`;
  }

  /**
   * The row of cards, one per pane that has something in it.
   *
   * 🚩 A PANE WITH NO CHANGES GETS NO CARD. An empty bordered box under a
   * heading reads as *this pane is empty*, which is a statement about the
   * object rather than about the edit; the two or one remaining cards share the
   * width. 🚩 Anything whose `where` is in no card still appears — collected
   * into the FIRST `where`-backed card, exactly as `groupChanges` does, because
   * a change that is published without ever being named is the one failure this
   * dialog cannot have.
   *
   * 🚩 EXPORTED (2026-10-22), because `CRS-03` is the second dialog to draw
   * these cards. Same reason `groupChanges` was lifted out a day earlier: two
   * publish dialogs rendering one field table are two chances to render it
   * differently. What each host still supplies is its own `defs` — its panes,
   * their icons and their order.
   *
   * 🚩 ONE LAYOUT, AND IT IS THE ROW (2026-10-29). There was an `opts.stack`
   * that turned the row into a column for `CRS-03`, whose cards sat in a 316px
   * facts column where three across would have been 90px each. That dialog is
   * 816 wide now with the cards in two thirds of it (owner call: *"use
   * horizontal layout for the changes detected boxes, not vertical stack"*), so
   * the option has no caller — and an unused layout switch on a shared renderer
   * is the next accidental difference between the two dialogs waiting to happen.
   */
  function cardsHtml(changes, defs) {
    const list = changes || [];
    const groups = (defs || []).filter(d => !d.rows);
    const known = new Set(groups.map(d => d.where));
    const orphans = list.filter(c => !known.has(c.where || 'main'));
    const firstWhere = groups.length ? groups[0].where : null;
    const html = (defs || []).map(d => {
      if (d.rows) { return d.rows.length ? cardHtml(d, null) : ''; }
      const mine = list.filter(c => (c.where || 'main') === d.where)
        .concat(d.where === firstWhere ? orphans : []);
      return mine.length ? cardHtml(d, mine) : '';
    }).join('');
    return html ? `<div class="pubimp__cards">${html}</div>` : '';
  }

  /** *Publish without version change* — `impactHtml`'s `trailing`, for all three
      publish dialogs. The host owns the state: flip it on `[data-pubimp-keep]`
      and redraw the row. */
  function keepToggleHtml(on) {
    return `
      <span class="pubimp__keep">
        <span class="pubimp__keep-k" id="pubimp-keep-k">Publish without version change</span>
        <button type="button" class="sds-toggle" role="switch" data-pubimp-keep
                aria-checked="${on ? 'true' : 'false'}"
                aria-labelledby="pubimp-keep-k"></button>
      </span>`;
  }

  /**
   * The version impact line `[Figma qQgKJmYhSgDt0UUZdRoMWW 681-38203 ·
   * 682-39856 · 682-40067]` — *Version Impact : Upgraded* `v1` → `v2`.
   *
   * 🚩 THE GREEN CHIP IS THE VERSION THE PUBLISH LANDS ON, in both states —
   * `v1` alone when nothing moves, the right-hand `v2` when it does, with the
   * one being left behind in neutral grey. That is why the no-change state is
   * green rather than grey: it is not *nothing happened*, it is *this is the
   * version learners will be on*, which is the same promise the upgraded row
   * makes with two chips and an arrow. Hence `--next` and not `--upgraded`.
   *
   * @param o.label     'No Change' · 'Upgraded'
   * @param o.lead      replaces the whole *Version Impact : <label>* text —
   *                    a first publish reads plain *Version* (owner call
   *                    2026-12-15: *"We have to show the version. It is not
   *                    version impact here"*): nothing is being impacted, it is
   *                    the version the record goes live as.
   * @param o.from      the version being left behind, or null for one chip
   * @param o.to        the version this publish lands on
   * @param o.after     html immediately after the chips — `CRS-03`'s `GLB-16`
   *                    dot, which belongs on the NUMBERS and not on the line
   * @param o.trailing  html pushed to the right end of the row — the object
   *                    dialog's *Publish without version change* toggle
   * @param o.note      what the version outcome means for learners, on an info
   *                    dot (`GLB-16`) after the chips (owner call 2026-12-29:
   *                    *"move this text into a info tooltip beside version
   *                    impact"*). The object dialog has none.
   */
  function impactHtml(o) {
    const opt = o || {};
    return `
      <div class="pubimp__impact">
        <div class="pubimp__impact-main">
          <p class="pubimp__impact-k">${opt.lead != null ? esc(opt.lead) : `Version Impact : ${esc(opt.label)}`}
            <span class="pubimp__vers">
              ${opt.from ? `<span class="pubimp__vchip">v${opt.from}</span>${ICONS.arrow}` : ''}
              <span class="pubimp__vchip pubimp__vchip--next">v${opt.to}</span>
              ${opt.after || ''}
            </span>${opt.note ? `
            <span class="lms-info-dot" tabindex="0" role="note" aria-label="${esc(opt.note)}"
                  data-tooltip="${esc(opt.note)}">${INFO_DOT}</span>` : ''}
          </p>
          ${opt.trailing || ''}
        </div>
      </div>`;
  }

  /**
   * @param o.title     the record's name
   * @param o.noun      'object' · 'course'
   * @param o.changes   the diff list, so the dialog can say WHAT is going live
   * @param o.courses   [{ courseId, courseTitle, courseStatus }]
   * @param o.onConfirm (propagate: boolean) => void
   */
  /**
   * THREE SCENARIOS, and the difference between them is what a version upgrade
   * MEANS — settled by the owner's four frames
   * `[Figma qQgKJmYhSgDt0UUZdRoMWW 644-36909 · 645-38085 · 644-37887 · 644-37988]`.
   *
   * 🚩 THE MODEL IS THE IMPORTANT PART, and it is not what this dialog had:
   *
   *   **A version upgrade protects existing courses.** They stay on the version
   *   they already have; only courses that add the object from now on get the
   *   new one. So there is nothing to decide — the dialog reports.
   *
   *   **A change with NO version upgrade happens in place.** There is no old
   *   version for a course to sit on, so the admin has to say whether live
   *   courses receive it now or only new ones do. That is the decision.
   *
   * The first build had one checkbox doing both jobs and defaulting to *update
   * everything*, which is the riskier answer and was offered where it was often
   * not even the question.
   *
   * @param o.firstPublish  the record has NEVER been live. None of the three
   *                        scenarios apply — see `bodyHtml`.
   * @param o.version       the record's current version number
   * @param o.versionMoves  does publishing create a new version
   * @param o.keepVersion   start with *Publish without version change* on
   * @param o.onConfirm     `({ propagate, keepVersion, pushAll })` — `pushAll`
   *                        is the owner's *Push this version to all existing
   *                        courses*, true only on a real upgrade with at least
   *                        one course. The host moves the pins; the dialog only
   *                        asks.
   */
  function confirmPublish(o) {
    const opts = o || {};
    const courses = opts.courses || [];
    const changes = opts.changes || [];
    const n = courses.length;
    const version = opts.version || 1;

    /* Live state: `Publish without version change` turns a version upgrade into an
       in-place change, which is the same dialog as scenario A — so it is a flag
       over one renderer rather than a second dialog. */
    let keepVersion = !!(opts.versionMoves && opts.keepVersion);
    const moves = () => !!opts.versionMoves && !keepVersion;

    /* 🚩 *PUSH THIS VERSION TO ALL EXISTING COURSES* (owner call 2026-10-28:
       *"when i am publishing a version change, have a checkbox at the bottom of
       the content that 'push this version to all exisiting courses' and subtext
       - The version of these courses will automatically be updated after this
       change"*).
       -------------------------------------------------------------------------
       It answers the question the UPGRADE shape states and could not act on.
       `CRS-03` has had *Update now* since 2026-10-27, which moves ONE course's
       pin — the course owner's decision, made in their own builder. That is the
       right default and it is still the default here (the box is unticked), but
       it leaves the library owner who fixed something in twelve courses with
       twelve conversations to have. This is the same adoption, driven from the
       other end and in one act.

       🚩 IT IS NOT `propagate`, and conflating the two would be a real bug.
       `propagate` is about an IN-PLACE change — no new version, so every course
       sees it because they all point at one record. This moves each placement's
       PIN onto a new version, which is only meaningful when there IS one. They
       are mutually exclusive by construction: `propagating()` is `!moves()` and
       the box only exists while `moves()`.

       🚩 OFF BY DEFAULT, because a version upgrade means *the old one is no
       longer equivalent* — that is what makes it major — and pushing it moves
       learners mid-course. Opt-in keeps the frames' stated behaviour as the
       answer nobody has to think about. */
    let pushAll = false;
    /* Read through `moves()` so a tick left behind by *Publish without version change*
       cannot leak out of a dialog that is no longer showing the box. */
    const pushing = () => pushAll && moves() && n > 0;

    /* 🚩 DERIVED FROM THE SCENARIO, no longer answered by the admin (owner call
       2026-10-21 — see the note beside the statement this replaced).
       -------------------------------------------------------------------------
       An in-place change reaches every course that uses the object; a version
       upgrade leaves them where they are, which is what the new version IS for.
       Expressed as a function of `moves()` rather than a stored flag so it
       cannot fall out of step with the sentence the dialog is showing — the two
       used to be a default and a paragraph that had to agree by hand, and
       `keepVersion` flipping between shapes is exactly where they came apart. */
    const propagating = () => !moves();

    /* THE CARDS ARE THIS EDITOR'S PANES — `Learning Object Details` ·
       `Resources` · `Settings`, in the frames' order
       `[Figma qQgKJmYhSgDt0UUZdRoMWW 681-38203 · 682-39856 · 682-40067]`.

       🚩 THE LIST GOES BACK TO NAMING ITS FILES (2026-10-22). The two-column
       summary this replaced folded Resources to a COUNT — *2 added, 1 deleted*
       — on the argument that a resource list changes by gaining and losing
       rows rather than by holding a value. The frames answer that differently
       and better: a card has room for the rows themselves, so the admin reads
       WHICH file is leaving instead of how many. `listDelta` and
       `groupChanges`' `count` stay for `CRS-03`, whose publish summary is still
       a two-column run in a side column with no room for a list.

       🚩 THE LABELS STAY HERE, with the host. Same rule as `groupChanges`:
       these three are the object editor's panes, `Course Details` ·
       `Course Configuration` are the builder's, and neither list belongs to the
       module. */
    const CARDS = [
      { where: 'main',      label: 'Learning Object Details', icon: 'file' },
      { where: 'resources', label: 'Resources', icon: 'clip', list: true },
      { where: 'settings',  label: 'Settings', icon: 'gear' },
    ];

    /* The tooltip's text. One course per line — `GLB-16` keeps the newlines
       (its own note says so) — with the status the row badges used to carry
       written out, because a portal tooltip has no pills. */
    const STATUS_WORD = { published: 'Published', draft: 'Draft', archived: 'Archived' };
    const coursesTip = courses.map(c => {
      const name = c.courseTitle || c.courseId;
      const st = STATUS_WORD[c.courseStatus];
      return st ? `${name} \u00b7 ${st}` : name;
    }).join('\n');

    /**
     * `GLB-18` Alert, the frames' neutral plate — *This object is being used in
     * N courses* over the sentence that says what publishing does to them.
     *
     * 🚩 IT CARRIES THE COURSE LIST, WHICH THE FRAMES DO NOT SHOW AND THE
     * PRODUCT STILL NEEDS (owner call 2026-10-13: *"show them a summary that
     * this learning object is being used in x course with a expandable course
     * list"*). Dropping it would answer *how many* while silently losing
     * *which*. It hangs off `GLB-16` on an info dot at the end of the title
     * rather than opening inside the plate — see `INFO_DOT`'s note for why the
     * disclosure came out.
     *
     * 🚩 THE DOT IS THE LAST THING IN THE TITLE, inside the heading element
     * and not after it: it annotates the COUNT, and a mark parked on the
     * plate's right edge would read as a control over the whole alert. The
     * alert's own filled info glyph is a different mark in a different place —
     * that one says *this is a notice*, this one says *there is a list here* —
     * and they are drawn differently (filled vs outline) so the pair does not
     * read as the same icon twice.
     */
    function alertHtml(titleHtml, textHtml) {
      return `
        <div class="sds-alert sds-alert--infoSolid pubimp__alert" role="status">
          <span class="sds-alert__icon">${ICONS.infoFill}</span>
          <div class="sds-alert__body">
            <p class="sds-alert__title">${titleHtml}${n ? `
              <span class="lms-info-dot pubimp__alert-tip" tabindex="0" role="note"
                    aria-label="${esc(courses.map(c => c.courseTitle || c.courseId).join(', '))}"
                    data-tooltip="${esc(coursesTip)}">${INFO_DOT}</span>` : ''}</p>
            <p class="sds-alert__text">${textHtml}</p>
          </div>
        </div>`;
    }

    /* 🚩 THE ESCAPE, ON EVERY VERSION UPGRADE (owner call 2026-12-29: *"add for
       all learning objects as well"*). It was offered for authored text alone —
       a swapped file was a fact and not an opinion — and the publisher decides
       now, as on `CRS-03` and `ASM-02.C`.

       🚩 *PUBLISH WITHOUT VERSION CHANGE*, ON AN `sds-toggle` (owner call
       2026-10-28: *"Name this 'Publish without version change' and make it a
       toggle instead of check box"*). Two changes, and they agree with each
       other.
       -------------------------------------------------------------------------
       THE NAME says what the control DOES to this publish; *Keep current
       version* (frame 682-40067) said what it does to the record. Both are
       true, but only one of them is an answer to the line it sits on — the row
       reads *Version Impact : Upgraded v1 → v2*, and the thing that cancels
       that is a publish that does not change the version. It also ends the
       distant relationship with the chips: the old label named the version the
       admin would keep while the chips named the one they would land on, which
       are the same fact stated from opposite ends.

       THE TOGGLE is the right control for it because this is a MODE for the
       publish, not an item being selected — the dialog redraws around it (the
       chips collapse to one, the cards keep their list, the alert swaps
       sentence, the push box disappears), and a switch is the product's mark
       for *this changes how the thing behaves*. The push box below stays a
       checkbox for the opposite reason: it adds an extra action to the publish
       rather than changing its mode. Two controls, two jobs, two shapes.

       🚩 THE POLARITY IS UNCHANGED, and that is what made this safe to rename:
       OFF/unchecked is still *publishing upgrades the version*, and `keepVersion`
       still reads the control directly rather than through a negation. The
       2026-10-21 build inverted the label to *Create a new version* and carried
       a `!` for it; nothing here needs one.

       It rides the version row as `trailing` because it is the only thing that
       changes that row's answer. */
    const keepBoxHtml = () => (opts.versionMoves ? keepToggleHtml(keepVersion) : '');

    /* 🚩 DIRECTLY UNDER THE VERSION IMPACT LINE (owner call 2026-10-28,
       moving it up from the bottom of the dialog).
       -------------------------------------------------------------------------
       It is a control over the VERSION, not over the courses: *this publish
       lands on v4* → *and put every existing course on it*. Sitting under the
       line that names v4 puts the question next to the number it is about, and
       it also puts both of this dialog's controls in the same place — `Publish
       without version change` rides the line itself, this one hangs directly
       beneath it — so the admin reads *here is what happens to the version, and here
       are the two ways to change it* before reaching the cards and the plate,
       which only report.

       🚩 THE ALERT STILL ANSWERS TO IT, now from below rather than above. That
       is the better order of the two: the box is the question and the plate is
       the consequence, so ticking it rewrites a sentence the admin reads NEXT
       instead of one they have already read and moved past.

       Two controls, never both: `keepBoxHtml` only renders while the version
       moves and this one disappears the moment that toggle goes on, because a
       publish with no version change leaves nothing to push. */
    const pushBoxHtml = () => (moves() && n ? `
      <label class="sds-check-row pubimp__push">
        <input type="checkbox" data-pubimp-push ${pushAll ? 'checked' : ''}>
        <span class="pubimp__push-text">
          <span class="pubimp__push-k">Push this version to all existing courses</span>
          <span class="pubimp__push-sub">The version of these courses will automatically
            be updated after this change</span>
        </span>
      </label>` : '');


    function bodyHtml() {
      const up = moves();

      /* 🚩 A FIRST PUBLISH IS A FOURTH SHAPE, AND THE OTHER THREE CANNOT DESCRIBE
         IT (owner-reported 2026-10-13: *"this is a draft object but still it
         says 1 course uses it, for first time publish handle this correctly. The
         scenarios i gave were for changes to a already published version"*).
         -------------------------------------------------------------------
         The owner's three frames are all about CHANGES to something already
         live. A draft going live for the first time has no previous version —
         so *Current version: v1* is naming a version nothing has ever seen,
         *Nothing has changed since this was last published* is false about a
         record that was never published, and the whole propagate question is
         moot: there is no old version for a course to keep, so *Apply to new
         courses only* would be offering to withhold content from courses that
         are currently showing a placeholder.

         A course CAN already reference a draft — it is added to the outline
         before it is live — which is why the count was right and everything
         around it was wrong. Those courses are told, not asked about. */
      /* 🚩 THE SUMMARY SHAPE — A SHORT FACT LIST (owner calls 2026-12-15).
         First: *"for first time publish show a small summary of the object
         itself … We have to show the version. It is not version impact here"*.
         Then, the same day, on the two-column card version of it: *"we dont
         need these many details in this popup, lets keep only name, type &
         code, duration, no. of resources and version. Since it is first time
         publish, it is evident that this is not used in any course yet so
         showing that does not make sense. use smaller width popup with only
         these details in simple layout"*.
         -------------------------------------------------------------------
         So: the default-width dialog (no `.pub-split`, which is what makes
         `GLB-19` 816 wide) and `DOM-168`'s key-value grid, `--plain` for a
         dialog body. The host passes the record's facts (`opts.facts`,
         `[{ label, value, wide }]`); the VERSION row is the module's, because
         the chip is `GLB-45`'s.
         🚩 THE COURSES ALERT IS GONE — EXCEPT WHERE IT IS TRUE. A draft CAN
         already sit in a course outline (the 2026-10-13 report above), and
         then *those courses start showing it as soon as you publish* is the
         one consequence of this button the admin cannot see from here. The
         owner's reason (*it is evident that this is not used in any course
         yet*) holds for every other first publish, so only that case keeps
         the alert. */
      if (opts.firstPublish && opts.facts) {
        const rows = opts.facts.concat([{
          label: 'Version',
          value: `<span class="pubimp__vchip pubimp__vchip--next">v${version}</span>`,
          html: true,
        }]);
        return `
          <div class="pubimp">
            <dl class="asp-kvs asp-kvs--plain">${rows.map(r => `
              <div class="asp-kv${r.wide ? ' asp-kv--wide' : ''}">
                <dt class="asp-kv__k">${esc(r.label)}</dt>
                <dd class="asp-kv__v">${r.html ? r.value : esc(r.value)}</dd>
              </div>`).join('')}
            </dl>
            ${n ? alertHtml(
              `Already added to <b>${n}</b> course${n === 1 ? '' : 's'}`,
              `${n === 1 ? 'That course starts' : `Those ${n} courses start`}
               showing it to learners as soon as you publish.`) : ''}
          </div>`;
      }
      if (opts.firstPublish) {
        return `
          <div class="pubimp">
            ${/* ONE CHIP AND NO CARDS. There is no previous version to leave
                 behind and no baseline to diff against, so the two halves the
                 other shapes carry — *v1 → v2* and the three change cards —
                 have nothing to say here. The line still runs, because what
                 version this goes live AS is the one version fact a first
                 publish does have. */''}
            ${impactHtml({ lead: 'Version', to: version })}
            <p class="pubimp__fields">This ${esc(opts.noun || 'object')} has not been live before.</p>
            ${alertHtml(
              n ? `Already added to <b>${n}</b> course${n === 1 ? '' : 's'}`
                : 'Not used in any course yet',
              n ? `${n === 1 ? 'That course starts' : `Those ${n} courses start`}
                   showing it to learners as soon as you publish.`
                : 'Publishing makes it available to add.')}
          </div>`;
      }

      return `
        <div class="pubimp">
          ${/* 🚩 THE VERSION LEADS AGAIN (frames 681-38203 · 682-39856 ·
               682-40067), reversing the 2026-10-21 call that put the change
               summary first.
               ---------------------------------------------------------------
               That call's argument was that the version is a CONSEQUENCE of the
               edits and a consequence reads after its cause. It was right about
               a dialog whose two halves were both two-column runs of the same
               weight — there, leading with the version made it a heading over
               rows it did not own. The frames change the shapes: the version is
               now one bold line with chips and the changes are three CARDS, so
               they no longer compete, and the line is also where the one
               CONTROL lives (*Publish without version change*). A control that changes
               what the cards mean cannot sit below them. */''}
          ${impactHtml({
            label: up ? 'Upgraded' : 'No Change',
            from: up ? version : null,
            to: up ? version + 1 : version,
            trailing: keepBoxHtml(),
          })}
          ${pushBoxHtml()}

          ${/* 🚩 ONLY CLAIM WHAT CAN BE NAMED. *Nothing has changed since this
               was last published* was being printed over an edit the admin had
               just typed: a record published before `GLB-45` existed has no
               baseline, so the diff is empty whatever they did, and the dialog
               confidently said so. It can still be opened — the editor's dirty
               flag is what got it here — so it says the true thing instead and
               leaves the cards to the saves that can produce one.
               🚩 Self-correcting: this publish stamps a baseline, so the NEXT
               change to the same record draws its cards. */''}
          ${cardsHtml(changes, CARDS)
            || (opts.dirty
                ? '<p class="pubimp__fields">This publishes the edits currently on screen</p>'
                : '<p class="pubimp__fields">Nothing has changed since this was last published</p>')}

          ${/* 🚩 BOTH SCENARIOS REPORT; NEITHER ASKS (owner call 2026-10-21).
               -----------------------------------------------------------------
               The no-upgrade case used to put the question *How would you like
               to proceed?* with two radios — apply to new courses only, or to
               all of them. That question is gone because the answer is no
               longer the admin's to give: a minor change reaches every course
               automatically, EXCEPT where a course already overrode the value
               when the object was added, and that exception is a property of
               those courses rather than a choice made here. Asking produced the
               same outcome as the default on nearly every publish and invited
               an admin to withhold a typo fix from live courses.

               So the dialog states what will happen in both shapes, and
               `propagate` is derived from the scenario rather than read off a
               control. 🚩 `freezeInCourses` on the host is consequently
               UNREACHABLE — nothing can now ask for a freeze — and the guard
               there is left in place rather than torn out, because it is the
               wiring the question would need if it ever comes back. §12.186
               records what the override mechanism costs.

               🚩 THE SENTENCE IS NOW INSIDE THE ALERT (frames), not loose prose
               under a rule. It was plain text on the argument that a report
               needs nothing done to it and a filled box would give it the
               weight of a control. The frames answer that with the component
               the product already has for exactly this — `GLB-18`'s neutral
               plate, which is what `DOM-131` uses to state a designed
               side-effect — so the box is no longer bespoke furniture and the
               rule it used to need is gone with it. */''}
          ${!n
            /* No courses, so neither statement applies — and saying which is
               still worth a line: publishing something nothing uses changes
               nothing for anybody today. */
            ? alertHtml('Not used in any course yet',
                `So this changes nothing for learners. It is available to add from now on.`)
            : (up
              ? alertHtml(
                  `This ${esc(opts.noun || 'object')} is being used in <b>${n}</b> course${n === 1 ? '' : 's'}`,
                  /* 🚩 THE SENTENCE ANSWERS TO THE BOX ABOVE IT (2026-10-28).
                     The plate states what publishing does to those courses, and
                     the push box changes exactly that — so a fixed sentence
                     would be the dialog contradicting a control the admin had
                     just ticked. Derived from `pushing()` for
                     the same reason `propagate` is derived from `moves()`: two
                     readings of *what happens to those courses* is how the
                     plate and the checkbox come apart. `repaint()` already runs
                     on every tick, so this costs nothing. */
                  pushing()
                    ? `${n === 1 ? 'The course' : `All ${n} courses`} already using this
                       ${esc(opts.noun || 'object')} ${n === 1 ? 'moves' : 'move'} to
                       <b>v${version + 1}</b> when you publish, along with every course created
                       from now on. Where a course overrode a value when the
                       ${esc(opts.noun || 'object')} was added, that course keeps its own.`
                    /* 🚩 NO VERSION NUMBER FOR THE EXISTING COURSES (owner
                       call 2026-10-28: *"different courses can be on different
                       versions so do not mention, the courses stay on v2, make
                       it generic"*).
                       -------------------------------------------------------
                       It said *stay on v<current>*, which assumed every course
                       using this object is pinned to the version the library is
                       on. They are not: a placement carries its OWN pin
                       (`CRS-03`'s `node.version`, 2026-10-27), so a course
                       added two versions ago and never upgraded is on v1 while
                       the library is on v3 — and the dialog was naming one
                       number for a set that can hold several. What is actually
                       true of all of them is that NOTHING MOVES, which is what
                       the sentence now says.
                       🚩 The NEW version keeps its number, and that asymmetry is
                       the point rather than an oversight: *every course created
                       from now on uses v4* is a single fact about a single
                       version, and it is the one number in this dialog that is
                       the same for everybody. */
                    : `${n === 1 ? 'The course' : `The ${n} courses`} already using this
                       ${esc(opts.noun || 'object')} ${n === 1 ? 'stays' : 'stay'} on the version
                       ${n === 1 ? 'it is' : 'they are'} on until ${n === 1 ? 'its' : 'their'} course owner
                       upgrades ${n === 1 ? 'it' : 'them'}. Every course created from now on uses
                       <b>v${version + 1}</b>.`)
              : alertHtml(
                  `This ${esc(opts.noun || 'object')} is being used in <b>${n}</b> course${n === 1 ? '' : 's'}`,
                  `Publishing updates this ${esc(opts.noun || 'object')} in
                   ${n === 1 ? 'the course' : `all ${n} courses`} that ${n === 1 ? 'uses' : 'use'} it. Where a
                   course overrode a value when the ${esc(opts.noun || 'object')} was added, that course keeps
                   its own.`))}
        </div>`;
    }

    /**
     * Repaint in place — rewriting the contents rather than reopening, which
     * would lose focus and flash the backdrop for what is a change of wording.
     *
     * 🚩 FOUND BY ITS OWN NODE, never by `.cf-modal__body`. Several modals live
     * in the document at once — the upload browser, `DOM-83`'s confirm, its
     * media picker — and `querySelector('.cf-modal__body')` returns the FIRST in
     * document order, which is not this one. It wrote this dialog's body into a
     * hidden modal: the text updated somewhere, the real dialog kept its old
     * markup, and the footer went to pieces. The `.pubimp` element IS the thing
     * being replaced, so it is what gets looked up.
     */
    function repaint() {
      const el = document.querySelector('.cf-modal.is-open .pubimp')
              || document.querySelector('.cf-modal .pubimp');
      if (!el || !el.parentElement) { return; }
      const wrap = document.createElement('div');
      wrap.innerHTML = bodyHtml();
      const next = wrap.firstElementChild;
      if (next) { el.parentElement.replaceChild(next, el); }
    }

    /* 🚩 `change`, NOT a capture-phase click. On a capture click the input's
       `checked` has not flipped yet, so reading it there would act on the state
       the admin just left. (This used to be the second of two listeners: a
       capture `click` ran the course accordion, and the pair are the reason the
       note existed. The accordion is now `GLB-16` on an info dot, which needs
       no handler at all, so the push checkbox is the only thing left listening
       here — the keep toggle is a `<button>` and has its own, below.)

       It repaints for the same reason the keep toggle does: the alert's
       sentence is derived from `pushing()`, so the plate below has to be
       redrawn or it goes on describing the unticked state. */
    const onChange = e => {
      const push = e.target.closest && e.target.closest('[data-pubimp-push]');
      if (!push) { return; }
      pushAll = push.checked;
      repaint();
    };

    /* 🚩 THE TOGGLE NEEDS `click`, AND IT MUST NOT READ THE DOM (2026-10-28,
       with the switch). A `<button role="switch">` fires no `change` and holds
       no `checked` — its state is `aria-checked`, which this code WRITES rather
       than reads. So the flip is `!keepVersion` off the closure: reading the
       attribute back would make the rendered markup the source of truth for the
       variable that renders it, and `repaint()` replaces that node on every
       tick. Not capture-sensitive for the same reason — there is no native
       state whose timing could be got wrong. */
    const onClick = e => {
      const sw = e.target.closest && e.target.closest('[data-pubimp-keep]');
      if (!sw) { return; }
      keepVersion = !keepVersion;
      /* `propagating()` reads `keepVersion`, so the version row, the sentence
         under the course list and what actually gets published all move
         together — see its note. */
      repaint();
      /* The switch that was pressed was replaced with the body. */
      const again = document.querySelector('.cf-modal [data-pubimp-keep]');
      if (again) { again.focus(); }
    };

    document.addEventListener('change', onChange, true);
    document.addEventListener('click', onClick, true);
    const unbind = () => {
      document.removeEventListener('change', onChange, true);
      document.removeEventListener('click', onClick, true);
    };

    LMSConfirm.open({
      /* 🚩 THE NAME CAME OUT (owner call 2026-10-21: *"keep the header as only
         'Publish changes' and remove the LO name from it"*).
         ---------------------------------------------------------------------
         It was *Publish changes to “<name>”* with the name truncating and a
         tooltip for the rest — machinery that existed only because the title
         carried a value of unbounded length. The record's name is on the page
         BEHIND the dialog and in the editor the admin has been typing in; the
         dialog is modal over it, so the only thing the name was doing in this
         heading was making the heading's width depend on what somebody called
         their file. With it gone the truncation, the tooltip and
         `.pubimp__title-name` all go with it rather than being left as a
         measurement nothing can trigger. */
      /* `title` / `confirmLabel` (2026-11-27) — `GLB-57`'s maker/checker
         reads *Send for Approval* / *Send for approval* here; every other
         caller passes neither and gets the publish wording unchanged. */
      /* A first publish has no changes to publish, so it does not say so
         (owner call 2026-12-15: *"this is first time publish so why is it
         saying publish changes"*). The host names the record kind in
         `firstTitle` (*Publish Learning Object*), the way `ASM-02.C` says
         *Publish Assessment* and `ILT-02` *Publish ILT*. */
      titleHtml: opts.title ? esc(opts.title)
        : (opts.firstPublish ? esc(opts.firstTitle || 'Publish') : 'Publish changes'),
      bodyHtml: bodyHtml(),
      confirmLabel: opts.confirmLabel || 'Publish',
      over: true,
      onConfirm() {
        unbind();
        if (opts.onConfirm) { opts.onConfirm({ propagate: propagating(), keepVersion, pushAll: pushing() }); }
      },
      onCancel() { unbind(); },
    });

  }

  /* 🚩 `cardsHtml` AND `impactHtml` ARE EXPORTED (2026-10-22) for the same
     reason `groupChanges` was a day earlier: `CRS-03` is the second publish
     dialog, and two dialogs drawing one field table their own way is how they
     start describing it differently. The HOSTS still own their `defs` — their
     panes, icons and order — and nothing else crosses. */
  /* 🚩 `LIST_MAX` IS EXPORTED TOO (2026-10-29), because `CRS-03`'s content
     card now lists NAMES and has the same overflow to cap. A second number in
     the host would be two caps that are equal until somebody changes one. */
  return { KEY, snapshot, published, diff, has, discard, isMinor,
           bannerHtml, chipHtml, chipFor, groupChanges, textOf, confirmPublish,
           cardsHtml, impactHtml, keepToggleHtml, discardBodyHtml, listMax: LIST_MAX };
})();
