/* =============================================================================
   `GLB-49` · LO identity fields — Space, and Space Reusability
   -----------------------------------------------------------------------------
   The two fields every LEARNING OBJECT-shaped record carries about where it
   lives and who may reuse it. Extracted from `DOM-146` on 2026-11-10, when the
   owner's call put the same pair on an ILT event (*"since event it a LO itself
   so the settings panel here will have LO Code, Provider, Space, Space
   Reusability, Category"*).

   WHY A COMPONENT AND NOT A SECOND COPY. These are not markup — they are two
   RULES. Space answers *which space holds this record*, which is a lookup
   through `LMSSpaceStore` and a read-only statement because the answer is set
   by creation and changed with Move to on the listing. Reusability is `L5`'s
   three-mode inheritance: `state.reuse` is **null while inherited**, never a
   frozen copy of the space's answer, and the three option LABELS are written
   from the holding space's NAME. Two copies of that would be two answers to
   *what does this record inherit* the first time either side changed.

   WHAT THE CALLER SUPPLIES, because it is the caller's and not this pair's:

     kind      `LMSSpaceStore`'s own vocabulary — `object` · `assessment` ·
               `ilt` · `course` · `path`. It is what `holds()` keys on.
     recordId  the record's id, or null for one not saved yet — in which case
               the space is *the one we are standing in*, which is what a new
               record will be created into.
     noun      how the info copy names the thing (*assessment*, *event*).
     listName  where Move to lives, named in the same sentence.
     readOnly  the host's own read-only renderer. 🚩 NOT a shared class: the
               assessment panel draws `.ab-readonly` (8px of vertical padding,
               `text/neutral/default`) and the ILT panel draws `.cb-readonly`
               (a 32px flex row, `text/neutral/title`), and unifying them is a
               visual change to two shipped surfaces that nobody asked for.
               The LOGIC is shared; the dressing stays the host's.
     label     `Reusability` by default. `ILT-02` passes **Space Reusability**,
               the owner's own words for it there (2026-11-10). 🚩 One field,
               two labels — recorded in §12 rather than silently unified,
               because which one is right is a vocabulary decision.

   Usage:
     LMSLoIdentity.space({ kind: 'ilt', recordId: id, noun: 'event',
                           listName: 'ILTs', readOnly })
     LMSLoIdentity.reuse(state, { kind: 'ilt', recordId: id, noun: 'event' })
     LMSLoIdentity.writeChange(state, ev)   // → {handled, repaint}
   ============================================================================= */

window.LMSLoIdentity = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* `GLB-26`'s house read-only row, for a caller with no opinion. */
  const DEFAULT_RO = v => `<p class="cb-readonly">${esc(v)}</p>`;

  /* WHICH SPACE HOLDS THIS RECORD — or, for one that does not exist yet, the
     space we are standing in, because that is where it will be created.
     🚩 `spaceOf` deliberately includes ARCHIVED spaces: a record in an archived
     space is still in it, and null here would read as unplaced. */
  function homeSpace(o) {
    if (!window.LMSSpaceStore) { return null; }
    const id = o && o.recordId;
    return id ? LMSSpaceStore.spaceOf(o.kind, id)
      : (LMSSpaceStore.current && LMSSpaceStore.current());
  }

  /* SPACE — read-only, and read-only is the point: it decides WHO can reach the
     record, and it is set by the space it was created in. The route to change it
     is Move to on the listing, which the info copy names rather than implying
     this field is the way. */
  function space(opts) {
    const F = window.LMSSettingsFields;
    const o = opts || {};
    if (!F || !window.LMSSpaceStore) { return ''; }
    const held = homeSpace(o);
    const ro = o.readOnly || DEFAULT_RO;
    return F.field('Space', 'space', ro(held ? held.name : 'No space'), {
      info: `Which content space this ${o.noun || 'record'} belongs to — it decides WHO can reach it. `
          + `Set by the space it was created in; change it with Move to on the ${o.listName || 'listing'} list.`,
    });
  }

  /* REUSABILITY — `L5`'s three-mode inheritance.
     🚩 `state.reuse` STAYS NULL WHILE INHERITED. The dropdown shows the space's
     answer as the effective value, but nothing is written until the admin picks
     — so a space that later changes its default still moves every record that
     never overrode it. Freezing a copy on first paint would quietly opt every
     record out of the tier above it. */
  function reuse(state, opts) {
    const F = window.LMSSettingsFields;
    const o = opts || {};
    if (!F || !window.LMSSpaceStore || !window.LMSDropdown) { return ''; }
    const home = homeSpace(o);
    const fromSpace = (LMSSpaceStore.reuseOf && LMSSpaceStore.reuseOf(home)) || { mode: 'all' };
    const own = state.reuse;
    const eff = (own && own.mode) ? own : fromSpace;
    const spaceName = home ? home.name : 'its space';
    const noun = o.noun || 'record';
    const COPY = {
      all: 'Any space',
      selected: 'Only certain spaces',
      none: `${spaceName} only`,
    };
    return F.field(o.label || 'Reusability', 'reuse',
      LMSDropdown.html({
        value: eff.mode || 'all',
        options: ['all', 'selected', 'none'].map(v => ({ value: v, label: COPY[v] })),
        placeholder: false,
        attrs: 'data-lo-reuse',
        ariaLabel: `Where this ${noun} can be used`,
      }),
      { info: `Where courses and paths can reuse this ${noun}. Inherited from its space until you set it here.` });
  }

  /* `GLB-23` reports a pick as a bubbling `change` on its hidden input, which
     carries the `data-lo-reuse` attr given above. One writer, so every host
     writes the tier the same way. */
  function writeChange(state, ev) {
    const t = ev && ev.target;
    if (!t || !t.matches) { return { handled: false }; }
    if (t.matches('[data-lo-reuse]')) {
      state.reuse = Object.assign({}, state.reuse, { mode: t.value });
      return { handled: true, repaint: 'all' };
    }
    return { handled: false };
  }

  return { space, reuse, writeChange, homeSpace };
})();
