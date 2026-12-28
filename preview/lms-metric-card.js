/* =============================================================================
   DOM-106 · Metric card   ·   `lms-metric-card.js`
   -----------------------------------------------------------------------------
   Registered 2026-08-27 for `CRS-03.3`'s reporting rail, whose cards were
   removed with that rail (2026-09-09); this is the component's first shared
   build (2026-12-08, first host `CAT-02` — owner call: *"add 2 boxes on top of
   table to show the total courses, total audience"*).

     LMSMetric.html({ label, value, sub, info, tone })   → one card
     LMSMetric.row([ ...opts ], { halves })              → cards on `.sds-grid`

   label   Body M, `text-neutral-label`. Sentence case.
   value   Title S Medium, `text-neutral-title` — already formatted by the host
           (`1,284`, `—`). The host owns formatting so each number reads in its
           own unit.
   sub     optional derived note on the face, Body S `labelLight` — DERIVED
           DATA STAYS ON THE FACE (the 2026-08-27 rule); caveats go in `info`.
   info    optional tooltip text, behind an info icon after the label.
   tone    '' · 'warn' (value and sub in the warning text colour) · 'muted'
           (the number is unavailable; value and sub go to `labelLight`).

   SDS: a card is `bg-neutralWhite-default` with a light2 border, radius 8 and
   NO shadow (D64). Widths come from the grid, never from the card: `.metric-row`
   is an `.sds-grid` and each card spans 3 of 12 · 4 of 8 · 2 of 4, or with
   `halves` 6 of 12 · 4 of 8 · 2 of 4.
   ============================================================================= */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON_INFO = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.2"/><path d="M8 7.2v3.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="8" cy="5.1" r=".75" fill="currentColor"/></svg>';

  function html(o) {
    const opts = o || {};
    const tone = opts.tone ? ` metric-card--${opts.tone}` : '';
    const info = opts.info
      ? `<span class="metric-card__info" tabindex="0" role="img" aria-label="${esc(opts.info)}" data-tooltip="${esc(opts.info)}">${ICON_INFO}</span>`
      : '';
    return `<div class="metric-card${tone}"${opts.attrs ? ' ' + opts.attrs : ''}>
      <span class="metric-card__label">${esc(opts.label)}${info}</span>
      <span class="metric-card__value">${esc(opts.value)}</span>
      ${opts.sub ? `<span class="metric-card__sub">${esc(opts.sub)}</span>` : ''}
    </div>`;
  }
  /* `halves: true` — two cards sharing the row, 6 of 12 · 4 of 8 · 2 of 4
     (first host `CAT-02`, owner call 2026-12-08: *"make them full width"*). */
  function row(list, o) {
    const halves = o && o.halves ? ' metric-row--halves' : '';
    return `<div class="sds-grid metric-row${halves}">${(list || []).map(html).join('')}</div>`;
  }

  window.LMSMetric = { html, row };
}());
