/* =============================================================================
   DOM-87 · Document viewer — shared module
   -----------------------------------------------------------------------------
   Extracted from learning-objects so BOTH the preview panel (OBJ-06) and the
   authoring panel (OBJ-02) render documents through one viewer. They previously
   had different treatments for the same job, which is how a format ends up
   supported in one place and not the other.

   Renders HTML pages, never a PDF plugin. That is why it covers PDF, Word,
   PowerPoint and Excel identically — the format only decides page shape.

   Usage:
     LMSDocViewer.html({ pages, kind, formatLabel })   -> markup
     LMSDocViewer.mount(root)                          -> wire toolbar + scroll
   ============================================================================= */

window.LMSDocViewer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const DOC_ZOOMS = [50, 75, 100, 125, 149, 175, 200];
  let docState = null;   // { pages, kind, page, zoom, fit, format }

  function viewerHtml(opts) {
    const pages = (opts && opts.pages) || [];
    if (!pages.length) { return ''; }
    docState = {
      pages,
      kind: (opts && opts.kind) || 'page',
      page: 1, zoom: 100, fit: 'width',
      formatLabel: (opts && opts.formatLabel) || 'Document',
    };
  return `<div class="doc-viewer" id="docViewer">
    ${docToolbarHtml()}
    <div class="doc-viewer__canvas" id="docCanvas">${docPagesHtml()}</div>
  </div>`;
  }

  const DOC_ICONS = {
  first:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16M18 15l-6-6-6 6"/></svg>',
  prev:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>',
  next:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  last:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M6 9l6 6 6-6"/></svg>',
  zoomOut:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  zoomIn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  fitHeight:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/></svg>',
  fitWidth: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg>',
  };

  function docToolDisabled(d) {
  const s = docState;
  if (d === 'first' || d === 'prev') { return s.page <= 1; }
  if (d === 'next' || d === 'last') { return s.page >= s.pages.length; }
  if (d === 'zoomOut') { return s.zoom <= DOC_ZOOMS[0]; }
  if (d === 'zoomIn') { return s.zoom >= DOC_ZOOMS[DOC_ZOOMS.length - 1]; }
  return false;
  }

  function docToolbarHtml() {
  const s = docState;
  const icon = (d, label) => `<button class="doc-tool" data-doc="${d}" data-tooltip="${label}"
      aria-label="${label}"${docToolDisabled(d) ? ' disabled' : ''}>${DOC_ICONS[d]}</button>`;
  return `<div class="doc-toolbar" role="toolbar" aria-label="Document viewer">
    ${icon('first', 'First page')}${icon('prev', 'Previous page')}
    <span class="doc-pageno">
      <input class="doc-pageno__input" id="docPageInput" type="text" inputmode="numeric"
             value="${s.page}" aria-label="Page number">
      <span class="doc-pageno__total">/ ${s.pages.length}</span>
    </span>
    ${icon('next', 'Next page')}${icon('last', 'Last page')}
    <span class="doc-toolbar__sep"></span>
    ${icon('zoomOut', 'Zoom out')}
    <span class="doc-zoom">
      <select class="doc-zoom__select" id="docZoom" aria-label="Zoom">
        ${DOC_ZOOMS.map(z => `<option value="${z}"${z === s.zoom ? ' selected' : ''}>${z}%</option>`).join('')}
      </select>
    </span>
    ${icon('zoomIn', 'Zoom in')}
    <span class="doc-toolbar__sep"></span>
    <button class="doc-tool${s.fit === 'height' ? ' is-active' : ''}" data-doc="fitHeight"
            data-tooltip="Fit page" aria-label="Fit page" aria-pressed="${s.fit === 'height'}">${DOC_ICONS.fitHeight}</button>
    <button class="doc-tool${s.fit === 'width' ? ' is-active' : ''}" data-doc="fitWidth"
            data-tooltip="Fit width" aria-label="Fit width" aria-pressed="${s.fit === 'width'}">${DOC_ICONS.fitWidth}</button>
    <span class="doc-toolbar__spacer"></span>
    <span class="doc-toolbar__format">${esc(s.formatLabel)}</span>
  </div>`;
  }

  function docPagesHtml() {
  const s = docState;
  const scale = s.zoom / 100;
  return s.pages.map((html, i) => `
    <section class="doc-page doc-page--${s.kind}${i + 1 === s.page ? ' is-current' : ''}"
             data-doc-page="${i + 1}" style="--doc-scale:${scale}"
             aria-label="Page ${i + 1} of ${s.pages.length}">
      <div class="doc-page__sheet">${html}</div>
    </section>`).join('');
  }

  function docSyncToolbar() {
  const tb = document.querySelector('.doc-toolbar');
  if (!tb) { return; }
  const input = document.getElementById('docPageInput');
  if (input) { input.value = docState.page; }
  tb.querySelectorAll('[data-doc]').forEach(b => { b.disabled = docToolDisabled(b.dataset.doc); });
  document.querySelectorAll('#docCanvas [data-doc-page]').forEach(p =>
    p.classList.toggle('is-current', Number(p.dataset.docPage) === docState.page));
  }

  /* Paging must NOT rebuild the canvas: replacing innerHTML resets scrollTop to 0,
   and the scroll watcher then recomputes the current page as 1 — so "last page"
   navigated and was immediately overridden back to the first. */
  function docGo(page) {
  docState.page = Math.min(Math.max(1, page), docState.pages.length);
  docSyncToolbar();
  const target = document.querySelector(`#docCanvas [data-doc-page="${docState.page}"]`);
  if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  /* Only for changes that alter the page markup — zoom and fit. Rebuilding resets
   scroll, so the current page is restored afterwards without animation. */
  function docRerender() {
  const viewer = document.getElementById('docViewer');
  if (!viewer || !docState) { return; }
  viewer.querySelector('.doc-toolbar').outerHTML = docToolbarHtml();
  const canvas = document.getElementById('docCanvas');
  canvas.innerHTML = docPagesHtml();
  const target = canvas.querySelector(`[data-doc-page="${docState.page}"]`);
  if (target) { canvas.scrollTop = target.offsetTop - canvas.offsetTop; }
  docSyncToolbar();
  }

  function docSetZoom(z) {
  docState.zoom = z;
  docState.fit = null;      // an explicit zoom overrides a fit mode
  docRerender();
  }

  /* Which page is in view drives the page number — scrolling and the input must
   never disagree about where you are. */
  function docWatchScroll() {
  const canvas = document.getElementById('docCanvas');
  if (!canvas || !docState) { return; }
  canvas.addEventListener('scroll', () => {
    if (docState.pages.length < 2) { return; }
    /* At the end of the scroll range the last page can sit ABOVE the one-third
       line — it has nothing below it to scroll against — so the heuristic
       reported an earlier page and fought the toolbar. */
    const atBottom = canvas.scrollTop + canvas.clientHeight >= canvas.scrollHeight - 4;
    let current;
    if (atBottom) {
      current = docState.pages.length;
    } else {
      const line = canvas.scrollTop + canvas.clientHeight / 3;
      current = 1;
      canvas.querySelectorAll('[data-doc-page]').forEach(p => {
        if (p.offsetTop <= line) { current = Number(p.dataset.docPage); }
      });
    }
    if (current !== docState.page) {
      docState.page = current;
      docSyncToolbar();
    }
  }, { passive: true });
  }


  return { html: viewerHtml, mount: docWatchScroll, go: docGo, setZoom: docSetZoom,
           state: () => docState, toolDisabled: docToolDisabled, zooms: DOC_ZOOMS,
           rerender: docRerender, sync: docSyncToolbar };
})();
