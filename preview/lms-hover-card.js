/* =============================================================================
   `GLB-33` · Hover card placement   ·   [SDS: Tooltip card]
   -----------------------------------------------------------------------------
   `.sds-tooltip-wrapper` + `.sds-tooltip-card` is the list-on-hover pattern this
   codebase already uses for skills and languages on `OBJ-01`, co-instructors on
   `ILT-01`, and now contributors on `SPC-01`. The MARKUP and the CSS were always
   shared; the PLACEMENT was not — it lived as `placeSideCard()` inside
   `learning-objects.js`, where three other pages could not reach it.

   Inside a table the card has to be `position: fixed`, because
   `.course-table__scroll` sets `overflow-x: auto` and that makes both axes
   scrollable per spec — an absolutely-positioned card is clipped by the scroller
   and painted over by the sticky action cells of later rows. Fixed escapes both
   and then has to be positioned by hand, which is what this does.

   SDS placement: to the RIGHT of the trigger, vertically centred on it, caret on
   the card's left edge. Flips left when the right side has no room, and clamps
   vertically to the viewport while keeping the caret aimed at the trigger.

   Self-installing: including the file is the whole integration. It delegates one
   `mouseover` on `document`, so cards rendered later need no re-wiring.

   🚩 `learning-objects.js` still carries its own copy, and `assessments.js`,
   `question-bank.js` and `ilt-sessions.js` depend on it being on their page. This
   module is the extraction; migrating those four is recorded in master reference
   §12.92 rather than done mid-change. Do NOT load this file on a page that
   already has the private copy — the two would place the same card twice.
   ============================================================================= */

window.LMSHoverCard = (function () {
  'use strict';

  const GAP = 12;

  function place(trigger, card) {
    card.classList.remove('is-left');
    card.style.top = '0px';
    card.style.left = '0px';

    const t = trigger.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    let left = t.right + GAP;
    if (left + c.width > vw - 8) {
      left = t.left - c.width - GAP;      /* flip to the left of the trigger */
      card.classList.add('is-left');
    }
    left = Math.max(8, left);

    const centre = t.top + t.height / 2;
    const top = Math.max(8, Math.min(centre - c.height / 2, vh - c.height - 8));

    card.style.left = Math.round(left) + 'px';
    card.style.top = Math.round(top) + 'px';
    card.style.setProperty('--sds-card-caret-y', Math.round(centre - top) + 'px');

    /* 🚩 A TRANSFORMED ANCESTOR IS THE CARD'S CONTAINING BLOCK, AND THEN
       `fixed` IS NOT MEASURED FROM THE VIEWPORT (2026-11-13).
       -----------------------------------------------------------------------
       Per spec, any ancestor with a `transform` other than `none` becomes the
       containing block for a `position: fixed` descendant — and `.overlay-panel`
       SLIDES, so it keeps `matrix(1,0,0,1,0,0)` while it is open. Every number
       above is in viewport space, so inside a panel 520px from the left edge the
       card landed 520px further right than asked: `DOM-151`'s new card was written
       to `left: 648` and drawn at 1168, half of it off a 1280 screen.
       The fix is measured rather than reasoned about: write the position, read
       back where the card actually is, and correct by the difference. It is a
       no-op — a sub-pixel `dx`/`dy` — wherever the containing block IS the
       viewport, which is every existing caller, so nothing else moves. Doing it
       this way rather than walking the ancestry for a transform also catches the
       other properties that create a containing block (`filter`, `backdrop-filter`,
       `will-change`, `contain`), which is a list that grows. */
    const got = card.getBoundingClientRect();
    const dx = got.left - left;
    const dy = got.top - top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      card.style.left = Math.round(left - dx) + 'px';
      card.style.top = Math.round(top - dy) + 'px';
    }
  }

  /* Placed as it is revealed, not on render: the card is `display`-present but
     transparent until hover, so its measured size is only correct once it is
     about to be seen — and the trigger's position changes with every scroll. */
  /* `.course-table` is not the only host any more (2026-09-09). `ILT-02` puts a
     card inside a session card, which sets `overflow: hidden` to clip its rows
     against its own rounded corner — and an absolutely-positioned card is cut
     off by exactly that. `[data-hover-card]` is how a host outside a table opts
     into the same fixed placement, rather than this module guessing from the
     ancestry of every wrapper on the page. */
  const HOSTS = '.course-table .sds-tooltip-wrapper, [data-hover-card] .sds-tooltip-wrapper, .sds-tooltip-wrapper[data-hover-card]';

  document.addEventListener('mouseover', e => {
    const wrap = e.target.closest(HOSTS);
    if (!wrap) { return; }
    const card = wrap.querySelector('.sds-tooltip-card');
    if (card) { place(wrap, card); }
  });

  /* Keyboard reaches the card through `:focus-within`, which fires no
     `mouseover` — without this the card opens at 0,0 in the top-left corner. */
  document.addEventListener('focusin', e => {
    const wrap = e.target.closest(HOSTS);
    if (!wrap) { return; }
    const card = wrap.querySelector('.sds-tooltip-card');
    if (card) { place(wrap, card); }
  });

  return { place };
})();
