/* =============================================================================
   GLB-16 · Tooltip portal  [SDS: Tooltip 6673-72274]
   -----------------------------------------------------------------------------
   Extracted, not written. `CRS-01`, `OBJ-01` and `ASM-01` each carried their own
   copy of this function; `CRS-03` would have been the fourth, and the registry
   had already flagged the fork. Behaviour is the assessments copy verbatim — the
   most recently corrected of the three.

   Why a portal rather than a CSS `::after`: a tooltip anchored inside a table
   cell is clipped by the cell's `overflow: hidden`, and a table that scrolls
   horizontally clips it again. One fixed element outside the table cannot be
   clipped by anything in it.

   Contract: any element with `data-tooltip` gets one, on hover and on focus.
   `data-tooltip-placement="bottom"` asks for below; both directions flip when
   there is no room, so the request is a preference and not a promise.

   Usage:  <div class="sds-tip" id="sdsTip" role="tooltip"></div>
           <script src="lms-tooltip.js"></script>
   ============================================================================= */

window.LMSTooltip = (function () {
  'use strict';

  /* Scrolling *inside* an open overlay is not a reason to dismiss — only
     scrolling the surface behind it invalidates the coordinates. Kept in one
     place here; each page used to keep its own near-identical selector list. */
  const OVERLAY_SEL = '.folder-cell__list, .row-actions__menu, .bab-menu, .views-menu, '
    + '.folder-filter__list, .sds-tooltip-card, .lo-add-menu, .lap__body, .cb-pane, '
    + '.fpanel__tree, .spanel, .ap-stage, .overlay-panel';

  let tip = null;
  let anchor = null;

  const el = () => tip || (tip = document.getElementById('sdsTip'));

  function show(target) {
    const t = el();
    if (!t) { return; }
    const text = target.getAttribute('data-tooltip');
    if (!text) { return; }
    /* =======================================================================
       🚩 `data-tooltip-html` — A TOOLTIP THAT CARRIES THE PRODUCT'S OWN MARKS
       (2026-10-29, for `CRS-03`'s step-2 count tag: *"use the icons inside the
       tooltip"*).
       -----------------------------------------------------------------------
       A hover that lists two STATES is a legend, and a legend whose rows do not
       wear the marks they name makes the reader match words to glyphs by
       memory. Text alone could not carry them — `textContent` is the whole of
       this component's contract and deliberately so.

       🚩 `data-tooltip` STAYS REQUIRED AND IS WHAT THE LISTENERS KEY ON. The
       rich value is an OVERRIDE, never the only source: the delegation below
       matches `[data-tooltip]`, assistive technology reads the anchor's own
       `aria-label`, and a surface that somehow gets the markup wrong still has
       a sentence to fall back on. One attribute, two renderings, and the text
       one is the one that cannot fail.

       🚩 THE CONTRACT IS *MARKUP THE PRODUCT AUTHORED*, and it is the caller's
       job to keep it that way: anything interpolated into it — a name, a count,
       a value from a record — must be escaped by the host before it is written
       to the attribute. This is an innerHTML sink, which is why it is a SECOND
       attribute rather than a sniff on the first: a tooltip built from user data
       cannot reach it by accident, only by someone choosing the rich one.
       ===================================================================== */
    const html = target.getAttribute('data-tooltip-html');
    anchor = target;
    if (html) { t.innerHTML = html; } else { t.textContent = text; }
    t.className = 'sds-tip' + (html ? ' sds-tip--rich' : '');
    /* A tooltip carrying a LIST keeps its line breaks; everything else wraps as
       before. Set per-tooltip rather than on `.sds-tip`, because `pre-line` is
       only ever right for text that was authored with newlines — and no existing
       caller has any, so making it global would be a change nothing asked for
       waiting to surprise the first multi-line string someone writes by accident.
       🚩 Never for the rich shape: its rows are real elements, so a `pre-line`
       would add the source's own newlines to the gaps the layout already draws. */
    t.style.whiteSpace = (!html && text.indexOf('\n') >= 0) ? 'pre-line' : '';
    /* Measured *after* the text is in and the classes are reset, so the box being
       positioned is the box that will be painted. */
    const a = target.getBoundingClientRect(), m = t.getBoundingClientRect();
    const gap = 10;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    let above = (target.getAttribute('data-tooltip-placement') || 'top') !== 'bottom';
    if (above && a.top - m.height - gap < 0) { above = false; }
    if (!above && a.bottom + m.height + gap > vh) { above = true; }

    let left = a.left + a.width / 2 - m.width / 2;
    left = Math.max(8, Math.min(left, vw - m.width - 8));

    t.style.top = Math.round(above ? a.top - m.height - gap : a.bottom + gap) + 'px';
    t.style.left = Math.round(left) + 'px';
    // The caret tracks the anchor even when the box was pushed off-centre.
    t.style.setProperty('--sds-tip-caret', Math.round(a.left + a.width / 2 - left) + 'px');
    t.classList.add('is-open', above ? 'sds-tip--top' : 'sds-tip--bottom');
  }

  function hide() {
    anchor = null;
    const t = el();
    if (t) { t.classList.remove('is-open'); }
  }

  document.addEventListener('mouseover', e => {
    const target = e.target.closest('[data-tooltip]');
    if (target && target !== anchor) { show(target); }
  });
  document.addEventListener('mouseout', e => {
    const target = e.target.closest('[data-tooltip]');
    if (target && target === anchor) { hide(); }
  });
  document.addEventListener('focusin', e => {
    const target = e.target.closest('[data-tooltip]');
    if (target) { show(target); }
  });
  document.addEventListener('focusout', hide);
  // Fixed coordinates go stale the moment anything scrolls, so dismiss.
  window.addEventListener('scroll', e => {
    const t = e.target;
    if (t && t.closest && t.closest(OVERLAY_SEL)) { return; }
    hide();
  }, true);
  window.addEventListener('resize', hide);

  /* THE PLATFORM PATTERN (owner call 2026-09-04): anything truncated shows its
     full text on hover, and nothing that fits shows a tooltip repeating what is
     already legible. Both halves matter — a tooltip on a label you can read is
     noise, and it trains people to ignore the ones that carry information.

     It lives here because this module owns tooltips, and because it was already
     written twice: `CRS-01`'s `markTruncatedTitles` and the same test inline in
     the move dialog. Callers pass a root and a selector, and call it AFTER the
     paint that could change a width — a re-render, a column resize, a viewport
     change. Measuring before layout returns zeroes and marks nothing.

       LMSTooltip.markTruncated(document, '.mf-crumb__link, .mf-crumb__here');

     `+1` absorbs sub-pixel rounding: an element whose text fits exactly can
     report a `scrollWidth` a fraction over its `clientWidth`, which would put a
     tooltip on every label in the list.

     `opts.measure` is a child selector: measure THAT, put the tooltip on the
     element matched by `selector`. `CRS-01` needs it and the reason is a trap
     worth keeping — its title anchor became an `inline-flex` row when it gained
     an open-in-new-tab glyph, and a flex container's `scrollWidth` never
     exceeds its `clientWidth` the way an overflowing text box's does, so every
     title measured as fitting. The text has its own span (which is also what
     makes `text-overflow` work at all — it does not apply to a bare text node
     in a flex box), but the tooltip still belongs on the anchor, because the
     anchor is the thing the pointer is over. */
  function markTruncated(root, selector, opts) {
    const scope = root || document;
    const measure = opts && opts.measure;
    const nodes = scope.querySelectorAll(selector || '[data-truncate]');
    nodes.forEach(el => {
      const probe = (measure && el.querySelector(measure)) || el;
      if (probe.scrollWidth > probe.clientWidth + 1) {
        /* Only if nothing more specific is already set — a caller that wrote its
           own tooltip meant it, and the text is not always the whole story. */
        if (!el.hasAttribute('data-tooltip')) {
          el.setAttribute('data-tooltip', probe.textContent.trim());
          el.setAttribute('data-tooltip-truncated', '');
        }
      } else if (el.hasAttribute('data-tooltip-truncated')) {
        /* Widened again — drop the tooltip rather than leaving a stale one on a
           label that now fits. */
        el.removeAttribute('data-tooltip');
        el.removeAttribute('data-tooltip-truncated');
      }
    });
  }

  return { show, hide, markTruncated, OVERLAY_SEL };
})();
