/* ===========================================================================
   `DOM-71` — Table pagination
   ---------------------------------------------------------------------------
   EXTRACTED 2026-10-05, when `SPC-01` asked for pagination (owner: *"have a
   pagination to this table like other tables since we dont have no. of spaces
   anywhere here"*) and would have become the TENTH hand-written copy.

   Nine already exist — `CRS-01`, `OBJ-01`, `ASM-01`, `ILT-01`, `QBK-01`,
   `CAT-02`, `CRS-10`, `CRS-11` and `DOM-100` — each with its own `pageWindow`,
   its own two inline chevrons and its own *N–M of T records* string. They agree
   today because they were copied from each other; nothing makes them keep
   agreeing, and the registry has carried `DOM-71` as a built component the whole
   time. 🚩 THE NINE ARE NOT MIGRATED YET — §12.171. (`CRS-10` moved onto this
   module on 2026-12-01, so eight remain.) This module is what they
   collapse into, not a tenth variant: a host supplies `prefix` and keeps the
   handler it already has.

   WHAT A HOST OWNS. The page and size live in the host's own state, because the
   host is what filters and re-renders; this module turns three numbers into the
   row, and answers the two arithmetic questions every one of those copies was
   re-deriving (`pageCount`, `slice`).
   =========================================================================== */
window.LMSPager = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const PREV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
  const NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';

  const pageCount = (total, size) => Math.max(1, Math.ceil((total || 0) / (size || 10)));

  /** The rows for one page, with the page clamped — a filter that shrinks the
      list under the current page is how every one of the nine copies ends up
      showing an empty table with an active page button. */
  function slice(list, page, size) {
    const p = Math.min(Math.max(1, page || 1), pageCount((list || []).length, size));
    return (list || []).slice((p - 1) * size, p * size);
  }

  /* FIRST, LAST, AND A WINDOW OF THREE ROUND THE CURRENT ONE. Seven or fewer
     pages are all drawn — an ellipsis that hides one page is a control that
     costs more than it saves. */
  function pageWindow(current, total) {
    if (total <= 7) { return Array.from({ length: total }, (_, i) => i + 1); }
    const out = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    if (start > 2) { out.push('…'); }
    for (let p = start; p <= end; p++) { out.push(p); }
    if (end < total - 1) { out.push('…'); }
    out.push(total);
    return out;
  }

  /**
   * @param {{page:number, pageSize:number, total:number, prefix:string,
   *          noun?:string, sizes?:number[]}} o
   *   `prefix` names the hooks — `prefix: 'spc'` emits `data-spc-page` and
   *   `data-spc-size`, so a host's existing delegated handler keeps working and
   *   two paginated tables can share a page without colliding.
   */
  function html(o) {
    const size = o.pageSize || 10;
    const total = o.total || 0;
    const pages = pageCount(total, size);
    const page = Math.min(Math.max(1, o.page || 1), pages);
    const from = total === 0 ? 0 : (page - 1) * size + 1;
    const to = Math.min(page * size, total);
    const noun = o.noun || 'records';
    const sizes = o.sizes || [10, 25, 50, 100];
    const p = esc(o.prefix || 'pg');

    return `
      <div class="pagination">
        <div>${total === 0 ? `0 ${esc(noun)}` : `${from}–${to} of ${total} ${esc(noun)}`}</div>
        <nav class="pages" aria-label="Pagination">
          <button class="page-btn page-btn--arrow" type="button" data-${p}-page="prev"
                  ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">${PREV}</button>
          ${pageWindow(page, pages).map(n => n === '…'
            ? '<span class="page-ellipsis">…</span>'
            : `<button class="page-btn${n === page ? ' is-active' : ''}" type="button"
                       data-${p}-page="${n}"${n === page ? ' aria-current="page"' : ''}>${n}</button>`).join('')}
          <button class="page-btn page-btn--arrow" type="button" data-${p}-page="next"
                  ${page >= pages ? 'disabled' : ''} aria-label="Next page">${NEXT}</button>
        </nav>
        <div class="show-per-page">
          <select data-${p}-size aria-label="Rows per page">
            ${sizes.map(n => `<option ${n === size ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
          <span>per page</span>
        </div>
      </div>`;
  }

  /**
   * What a click on `[data-<prefix>-page]` means, resolved against the host's
   * current page — `prev`/`next` clamped, a number taken as-is. Returns null
   * when the click was not on a page button, so a host's delegated handler can
   * fall through.
   */
  function pageFrom(target, prefix, current, total, size) {
    const btn = target && target.closest && target.closest(`[data-${prefix}-page]`);
    if (!btn) { return null; }
    const v = btn.getAttribute(`data-${prefix}-page`);
    const pages = pageCount(total, size);
    if (v === 'prev') { return Math.max(1, current - 1); }
    if (v === 'next') { return Math.min(pages, current + 1); }
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(Math.max(1, n), pages) : null;
  }

  return { html, slice, pageCount, pageWindow, pageFrom };
})();
