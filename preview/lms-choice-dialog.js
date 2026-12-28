/* =============================================================================
   GLB-48 · Choice dialog — shared module  [SDS: Modal]
   -----------------------------------------------------------------------------
   A dialog that asks *which kind?* and acts on the answer immediately. One
   option per card, laid out three across, with the glyph, the name and the one
   line that says what it is — all three of which a `DOM-99` menu row already
   carried, in a 240px column where the hint had to be read sideways.

   Owner call 2026-11-05, on `ASM-02.C`'s Add question menu: *"convert this menu
   into a popover modal … the functionality remains the same but instead of
   menu, show these in a popover"*. Eight question types down a dropdown is a
   LIST OF LABELS you scan; the same eight as cards is a SET you compare, which
   is what choosing a question type actually is — the hint is the whole decision
   for Matching against Ordering, and in a menu it is a grey subtitle.

   🚩 NOT A SECOND DIALOG SHELL. The frame, the blanket, Escape, the backdrop
   click, focus return and the `over` layer are all `GLB-11`'s, opened with
   `hideFooter: true` — a chooser has no Confirm, because picking a card IS the
   confirmation. What this module adds is the BODY: the card grid, its groups
   and the click contract. Anything that belongs to *being a dialog* stays in
   one place.

   Usage:
     LMSChoiceDialog.open({
       title: 'Add a question',
       groups: [
         { layout: 'row',  items: [{ value: 'pick', label: 'Import questions',
                                     hint: '…', icon: SVG }] },
         { heading: 'Write a new one', items: TYPES },   // layout defaults to 'grid'
       ],
       onPick: value => { … },      // the dialog has already closed
     });

   `layout: 'row'` is the full-width card — for the option that is not one of the
   set, and reads wrong sitting in it: importing from the bank is a different ACT
   from writing a new question, not a ninth type.

   `over: true` raises it over an open overlay panel, exactly as `GLB-11`'s does
   and for the same reason (§16's z-index rule). Opt-in.
   ============================================================================= */

window.LMSChoiceDialog = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The live `onPick`, and the flag that says a dialog of OURS is open. The
     document listener below is permanent — one listener for every instance,
     because the dialog is built and thrown away on each open — so it has to be
     able to tell *our* body from any other `.cf-modal` that might be up. */
  let pick = null;

  const itemHtml = (it, cls) => `
    <button class="${cls}" type="button" data-chdlg-pick="${esc(it.value)}">
      <span class="chdlg__icon">${it.icon || ''}</span>
      <span class="chdlg__text">
        <span class="chdlg__label">${esc(it.label)}</span>
        ${it.hint ? `<span class="chdlg__hint">${esc(it.hint)}</span>` : ''}
      </span>
    </button>`;

  function groupHtml(g) {
    const items = (g.items || []).filter(Boolean);
    if (!items.length) { return ''; }
    /* The heading is `.row-actions__menu-head`'s job one layer up — small caps
       over a set. It is reused rather than restyled: a group label in a dialog
       means what a group label in a menu means. */
    const head = g.heading ? `<p class="chdlg__heading">${esc(g.heading)}</p>` : '';
    if (g.layout === 'row') {
      return `${head}<div class="chdlg__row">${items.map(it => itemHtml(it, 'chdlg__card chdlg__card--row')).join('')}</div>`;
    }
    return `${head}<div class="chdlg__grid">${items.map(it => itemHtml(it, 'chdlg__card')).join('')}</div>`;
  }

  function open(opts) {
    const o = opts || {};
    const groups = (o.groups || []).filter(g => g && (g.items || []).filter(Boolean).length);
    pick = typeof o.onPick === 'function' ? o.onPick : null;

    window.LMSConfirm.open({
      title: o.title || 'Choose one',
      over: !!o.over,
      /* No footer and no Confirm: the cards ARE the actions. `GLB-11`'s
         `hideFooter` exists for exactly this shape — see its note on why the
         whole bar goes rather than its buttons. */
      hideFooter: true,
      bodyHtml: `<div class="chdlg">${groups.map(groupHtml).join('')}</div>`,
      onCancel() { pick = null; },
    });

    /* FOCUS GOES TO THE X, NOT TO THE FIRST CARD — `GLB-11`'s standing rule,
       and it survives the change of body: every control in here COMMITS, so a
       dialog that opens under the cursor with one of them focused turns a stray
       Enter into a question type nobody chose. Tab reaches the cards in order
       from there. `GLB-11` focuses its Cancel button, which `hideFooter` has
       just removed, so this picks up the one control it leaves. */
    const x = document.querySelector('.cf-modal .cf-modal__close');
    if (x) { x.focus({ preventScroll: true }); }
  }

  document.addEventListener('click', e => {
    if (!pick) { return; }
    const btn = e.target.closest('[data-chdlg-pick]');
    if (!btn || !btn.closest('.chdlg')) { return; }
    /* Cleared BEFORE the close, so `onCancel` firing on the way out cannot be
       read as a dismissal, and the callback runs with the dialog already gone —
       most of them open something else, and a panel sliding in behind a dialog
       that is still closing is the artefact that gives away. */
    const fn = pick;
    pick = null;
    window.LMSConfirm.close();
    fn(btn.dataset.chdlgPick);
  });

  return {
    open,
    close: () => { pick = null; window.LMSConfirm.close(); },
    isOpen: () => !!pick,
  };
})();
