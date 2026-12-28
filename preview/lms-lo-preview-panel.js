/* =============================================================================
   OBJ-06 · Learning object preview panel   ·   `lms-lo-preview-panel.js`
   -----------------------------------------------------------------------------
   The right panel that opens when an admin clicks an object's name on `OBJ-01`.
   Lifted out of `learning-objects.html` + `learning-objects.js` on 2026-11-24
   (owner call: *"we have the preview panel that opens on clicking the name on
   the table, reuse it"*) because `OBJ-02`'s record bar gained a Preview button
   the same afternoon and the panel was page markup — a second page could only
   have had it by copying it, which is a fork.

   WHAT IS HERE: the markup (injected once), the head (name over TYPE · vN ·
   duration, or the name with a version label for an earlier version), the body
   (`DOM-98`'s stage and description, `GLB-38`'s read-only resources), the
   document viewer's toolbar, open/close/back, and the footer slot.

   WHAT IS NOT: what the footer DOES. The listing's footer is Edit or Restore,
   decided by its own `canRestoreVersion`; the editor page has no footer at all
   (you are already in the editor). So the host passes `foot` — or `null`.

     LMSLoPreviewPanel.open(record, {
       onBack: () => …,                       // shows the head's Back chevron
       foot: { label, icon, onClick } | null, // the panel's one hand-off
     })
     LMSLoPreviewPanel.close() · .isOpen() · .current()
   ============================================================================= */

window.LMSLoPreviewPanel = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = id => document.getElementById(id);

  let current = null;
  let onBack = null;
  let foot = null;
  let built = false;

  /* The markup, moved here verbatim from `learning-objects.html` (its notes
     travel with it in the source history). 🚩 `#loBackdrop` IS CREATED ONLY IF
     ABSENT: on `OBJ-01` it is the page's shared backdrop — the filter and
     column-settings panels open over the same one — so the page keeps it and
     this module only adds its own click on it. */
  function ensure() {
    if (built) { return; }
    built = true;
    if (!$('loBackdrop')) {
      const b = document.createElement('div');
      b.className = 'csp-backdrop';
      b.id = 'loBackdrop';
      document.body.appendChild(b);
    }
    if (!$('loPanel')) {
      const wrap = document.createElement('div');
      wrap.innerHTML = `
<aside class="overlay-panel lo-panel" id="loPanel" aria-label="Learning object preview" aria-hidden="true">
  <div class="lo-panel__head">
    <button class="cb-icon-btn lap__back" id="loPanelBack" type="button" hidden
            aria-label="Back" data-tooltip="Back"
            style="border:none;background:none;flex:none">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
    </button>
    <span class="cb-mat__id">
      <h2 class="lo-panel__title" id="loPanelTitle">—</h2>
      <span class="cb-mat__meta" id="loPanelMeta"></span>
    </span>
    <button class="course-listing__icon-btn" id="loPanelClose" aria-label="Close preview" style="border:none;background:none;flex:none">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
    </button>
  </div>
  <div class="lo-panel__body" id="loPanelBody"></div>
  <div class="lo-panel__foot" id="loPanelFoot">
    <button class="cf-btn cf-btn--primary" id="loPanelEdit" type="button"></button>
  </div>
</aside>`;
      document.body.appendChild(wrap.firstElementChild);
    }
    bind();
  }

  /* `versionOf`'s rule (`OBJ-01`): a draft has no version. Restated rather than
     imported because the listing's helper is page-local — one line, one rule. */
  const versionOf = o => (!o || o.status === 'draft') ? null : (o.versionNo || null);

  function renderHead(o) {
    const P = window.LMSLoPreview;
    const vPrev = o.__previewVersion;
    const meta = $('loPanelMeta');
    if (vPrev) {
      $('loPanelTitle').innerHTML =
        `${esc(o.title || 'Learning object')}<span class="sds-badge sds-badge--neutral sds-badge--compact sds-badge--plain lms-ver-label">V${esc(String(vPrev))}</span>`;
      meta.textContent = '';
      meta.hidden = true;
    } else {
      $('loPanelTitle').textContent = o.title || 'Learning object';
      meta.hidden = false;
      meta.textContent = [
        (P && P.TYPE_LABEL[o.objectType]) || 'Learning object',
        versionOf(o) ? `v${versionOf(o)}` : null,
        o.durationMinutes && P ? P.durationLabel(o.durationMinutes) : null,
      ].filter(Boolean).join(' · ');
    }
  }

  /* Read-only resources: `GLB-38`'s list with its writes off. Nothing at all
     when there are none — see the note this carried on `OBJ-01`. */
  function resourcesHtml(o) {
    const list = (o && o.attachments) || [];
    if (!list.length || !window.LMSMaterials) { return ''; }
    return `
    <div class="lo-preview-res">
      <p class="lo-preview-res__title">Resources<span class="lo-preview-res__n">${list.length}</span></p>
      ${LMSMaterials.list(list, { open: 'data-lo-res-open', label: 'resource', drop: false, remove: false })}
    </div>`;
  }

  function renderBody(o) {
    const P = window.LMSLoPreview;
    const body = $('loPanelBody');
    const html = P ? P.stage(o) : '';
    body.classList.toggle('lo-panel__body--scroll', !(P && P.fillsPane(html)));
    body.innerHTML = `<div class="lo-preview-fill">${html}</div>`
      + (P ? P.description(o) : '') + resourcesHtml(o);
    /* After the body exists: the viewer binds its toolbar, a package unzips
       into a container the stage only reserves. */
    if (P) { P.mount(o); }
  }

  function renderFoot() {
    const f = $('loPanelFoot');
    const btn = $('loPanelEdit');
    f.hidden = !foot;
    if (foot) { btn.innerHTML = `${foot.icon || ''} ${esc(foot.label)}`; }
  }

  function setOpen(open) {
    if (!open && window.LMSLoPreview) { LMSLoPreview.destroy(); }
    $('loPanel').classList.toggle('is-open', open);
    $('loBackdrop').classList.toggle('is-open', open);
    $('loPanel').setAttribute('aria-hidden', String(!open));
    if (!open) { current = null; onBack = null; foot = null; $('loPanelBack').hidden = true; }
  }

  function open(o, opts) {
    if (!o) { return; }
    ensure();
    const x = opts || {};
    current = o;
    onBack = typeof x.onBack === 'function' ? x.onBack : null;
    foot = x.foot || null;
    $('loPanelBack').hidden = !onBack;
    renderHead(o);
    renderBody(o);
    renderFoot();
    setOpen(true);
  }

  const close = () => { if (built) { setOpen(false); } };

  function bind() {
    $('loPanelClose').addEventListener('click', close);
    /* Back closes this panel and lets the caller reopen its own — one right-hand
       slot. Read before the close, since closing clears it. */
    $('loPanelBack').addEventListener('click', () => {
      const go = onBack;
      close();
      if (go) { go(); }
    });
    $('loBackdrop').addEventListener('click', close);
    $('loPanelEdit').addEventListener('click', () => {
      const f = foot, o = current;
      close();
      if (f && typeof f.onClick === 'function') { f.onClick(o); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && current) { close(); }
    });

    const body = $('loPanelBody');
    /* `DOM-87`'s toolbar. Delegated: it is re-rendered on every change. */
    body.addEventListener('click', e => {
      const tool = e.target.closest('[data-doc]');
      if (!tool || !window.LMSDocViewer || !LMSDocViewer.state()) { return; }
      const d = tool.dataset.doc, st = LMSDocViewer.state();
      if (d === 'first') { LMSDocViewer.go(1); }
      else if (d === 'prev') { LMSDocViewer.go(st.page - 1); }
      else if (d === 'next') { LMSDocViewer.go(st.page + 1); }
      else if (d === 'last') { LMSDocViewer.go(st.pages.length); }
      else if (d === 'zoomIn' || d === 'zoomOut') {
        const zs = LMSDocViewer.zooms, i = zs.indexOf(st.zoom);
        const next = d === 'zoomIn' ? zs[i + 1] : zs[i - 1];
        if (next) { LMSDocViewer.setZoom(next); }
      } else if (d === 'fitWidth' || d === 'fitHeight') {
        st.fit = d === 'fitWidth' ? 'width' : 'height';
        st.zoom = 100;
        LMSDocViewer.rerender();
      }
    });
    body.addEventListener('change', e => {
      if (e.target.id === 'docZoom' && window.LMSDocViewer && LMSDocViewer.state()) {
        LMSDocViewer.setZoom(Number(e.target.value));
      }
    });
    body.addEventListener('keydown', e => {
      if (e.target.id !== 'docPageInput' || e.key !== 'Enter' || !window.LMSDocViewer) { return; }
      e.preventDefault();
      const n = parseInt(e.target.value, 10);
      if (!isNaN(n)) { LMSDocViewer.go(n); } else { e.target.value = LMSDocViewer.state().page; }
    });
    body.addEventListener('click', e => {
      const acc = e.target.closest('[data-acc]');
      if (acc) {
        const collapsed = acc.classList.toggle('is-collapsed');
        acc.setAttribute('aria-expanded', String(!collapsed));
        const next = acc.nextElementSibling;
        if (next) { next.classList.toggle('is-hidden', collapsed); }
        return;
      }
      const descMore = e.target.closest('[data-lo-desc-more]');
      if (descMore && window.LMSLoPreview) { LMSLoPreview.toggleDescription(descMore); return; }
      /* 🚩 A RESOURCE OPENS NOW (2026-11-24). The list has carried
         `data-lo-res-open` since 2026-10-13 and nothing listened for it, so a
         row in the preview looked clickable and did nothing. */
      const res = e.target.closest('[data-lo-res-open]');
      if (res && current && window.LMSMaterials) {
        const m = (current.attachments || []).find(x => x.id === res.getAttribute('data-lo-res-open'));
        if (m) { LMSMaterials.preview(m); }
        return;
      }
      const say = t => { if (window.LMSToast) { LMSToast.show(t); } };
      if (e.target.closest('#loLaunch')) {
        say('An xAPI package reports to a Learning Record Store — there is nothing to render without one.');
        return;
      }
      if (e.target.closest('.lo-play') && current) {
        say(`Playback — ${current.title}. The inline player lands with the learner runtime.`);
      }
    });
  }

  return { open, close, isOpen: () => !!current, current: () => current };
})();
