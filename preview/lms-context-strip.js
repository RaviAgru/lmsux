/* =============================================================================
   GLB-59 · Context strip — the SPACE item   ·   Figma LMS 900-37576
   -----------------------------------------------------------------------------
   *[folder] <space name> ▾ | [type] Course* (the *Space:* key came out the
   same day, owner call: *"remove the space text"*). The strip is a CSS recipe
   (`.lms-ctx` in `lms-preview.css`); this module is the one interactive part
   of it, so every record editor draws the space the same way and writes it the
   same way.

   Owner calls:
   - 2026-12-23, `CRS-03`: *"I want the top space selector to look very simple
     like this … clicking on the space name opens the search and select like
     sds single select dropdown"*.
   - 2026-12-23, the same day: *"do this for all types of objects, we already
     have the type in other objects (LO, assessment, ILT) add this space
     selector to it as well and make this consistent across all"*.

   🚩 THIS MAKES SPACE EDITABLE ON `OBJ-02`, `ASM-02` AND `ILT-02`. Until now
   `GLB-49` drew it read-only there (*set by the space it was created in;
   change it with Move to*). The owner's second call above reverses that on
   those three pages; `GLB-49`'s settings row is unchanged and still reads the
   store, so it agrees after any repaint.

   WHAT A PICK WRITES (when `attrs` is not overridden):
   - a SAVED record → `LMSSpaceStore.place(kind, id, space)`, at once, the
     same write-on-change `CRS-03` makes: a space is an access boundary.
   - and, saved or not, `?space=` in the URL. Every store places a new record
     into `LMSSpaceStore.currentId()` on create (`lms-object-store`,
     `-assessment-`, `-ilt-`), so the URL is where an unsaved record's space
     already lives.
   Either way a `lms:ctx-space` event fires on `document` ({kind, id, spaceId})
   for a host that has something to repaint.

   Usage
     LMSContextStrip.space({ kind: 'assessment', recordId: state.id || null })
     LMSContextStrip.space({ kind: 'course', value, attrs: 'data-cb-space' })
                                   // a host with its own writer (`CRS-03`)
   Returns the space ITEM and the rule after it; the host puts its type item
   after that, inside a `.lms-ctx` wrapper.
   ============================================================================= */

window.LMSContextStrip = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The two glyphs from the Figma frame, on `currentColor`. */
  const FOLDER_16 = '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path fill-rule="evenodd" clip-rule="evenodd" d="M3.42 3a.42.42 0 0 0-.42.42v9.16c0 .23.19.42.42.42h9.16c.23 0 .42-.19.42-.42V5.25a.42.42 0 0 0-.42-.42h-5.5a.5.5 0 0 1-.48-.38l-.29-1.14A.42.42 0 0 0 5.91 3H3.42ZM2 3.42C2 2.63 2.63 2 3.42 2h2.49c.65 0 1.22.44 1.37 1.07l.19.76h5.11c.78 0 1.42.64 1.42 1.42v7.33c0 .78-.64 1.42-1.42 1.42H3.42C2.63 14 2 13.36 2 12.58V3.42Z"/></svg>';
  const BOOK_16 = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12.9 13.6H4.4a1.3 1.3 0 0 1 0-2.6H12a.9.9 0 0 0 .9-.9V3.1a.9.9 0 0 0-.9-.9H4.4A1.3 1.3 0 0 0 3 3.5v8.8M12 11v2.6M5.1 5.5h4.5M5.1 7.7h2.7"/></svg>';

  /* The space a record is in — or, unsaved, the one it will be created into. */
  function homeId(kind, recordId) {
    if (!window.LMSSpaceStore) { return ''; }
    const held = recordId ? LMSSpaceStore.spaceOf(kind, recordId) : null;
    return held ? held.id : (recordId ? '' : (LMSSpaceStore.currentId() || ''));
  }

  function space(opts) {
    const o = opts || {};
    if (!window.LMSSpaceStore || !window.LMSDropdown) { return ''; }
    const value = o.value !== undefined ? o.value : homeId(o.kind, o.recordId);
    const dd = LMSDropdown.html({
      value: value || '',
      /* No row meaning "none": the strip changes WHICH space, and taking a
         record out of every space is Move to's job, not a pick here. */
      placeholder: false,
      /* *Not selected*, in red Book (owner call 2026-12-23: *"when space is not
         selected, show this as not selected in red book font"*). */
      emptyLabel: 'Not selected',
      options: LMSSpaceStore.all().map(sp => ({ value: sp.id, label: sp.name })),
      attrs: o.attrs || `data-ctx-space data-ctx-kind="${esc(o.kind)}" data-ctx-id="${esc(o.recordId || '')}"`,
      ariaLabel: 'Space',
      stroke: false,
      search: 'menu',
      searchPlaceholder: 'Search spaces',
      noMatch: 'No space matches',
    });
    return `
      <span class="lms-ctx__item">
        <span class="lms-ctx__icon" aria-hidden="true">${FOLDER_16}</span>
        ${/* NO *Space:* KEY (owner call 2026-12-23: *"remove the space text"*).
             The folder glyph says what the name is; the dropdown keeps
             `aria-label="Space"` so a screen reader still hears it. */''}
        ${dd}
      </span>
      <span class="lms-ctx__sep" aria-hidden="true"></span>`;
  }

  /* A plain type item — icon and word — for a host with no meta line of its
     own (`CRS-03`). Hosts that already draw `.loe-name__meta` keep it. */
  function type(icon, label) {
    return `
      <span class="lms-ctx__item">
        <span class="lms-ctx__icon" aria-hidden="true">${icon || ''}</span>
        <span class="lms-ctx__val">${esc(label)}</span>
      </span>`;
  }

  document.addEventListener('change', e => {
    const input = e.target.closest && e.target.closest('[data-ctx-space]');
    if (!input || !window.LMSSpaceStore) { return; }
    const kind = input.getAttribute('data-ctx-kind');
    const id = input.getAttribute('data-ctx-id') || null;
    const spaceId = input.value || null;
    if (id) { LMSSpaceStore.place(kind, id, spaceId); }
    /* AND `?space=` EVERY TIME. Unsaved, it is what the store reads on create.
       🚩 Saved too, because an ILT event is born with an id (`blank()`), and
       its store's create-time `place(currentId())` would otherwise move it
       straight back to the space the page was opened in. The page's scope
       following the record is right anyway: Back now lands on the list that
       holds it. `replaceState`, not a navigation — nothing typed is lost. */
    const url = new URL(location.href);
    if (spaceId) { url.searchParams.set('space', spaceId); } else { url.searchParams.delete('space'); }
    history.replaceState(history.state, '', url.toString());
    document.dispatchEvent(new CustomEvent('lms:ctx-space', { detail: { kind, id, spaceId } }));
  });

  return { space, type, homeId, ICONS: { folder: FOLDER_16, book: BOOK_16 } };
})();
