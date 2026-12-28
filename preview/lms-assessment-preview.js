/* =============================================================================
   GLB-41 · Assessment preview panel   ·   `lms-assessment-preview.js`
   -----------------------------------------------------------------------------
   The side panel an admin sits an assessment in. `DOM-93` (`LMSAssessmentPlayer`)
   renders what is inside it; this owns the panel around it — the backdrop, the
   head, the stage that scrolls, the footer the player puts Submit into, and the
   three ways out (close, backdrop, Escape).

   WHY IT EXISTS. This markup was written three times: `ASM-01`'s row preview
   (`#apPanel`), `ASM-02.B`'s (`#abPvPanel`) and `ASM-02.C`'s (`#abPvPanel` again,
   copied). Character for character the same twenty lines, differing only in the
   id prefix — and `CRS-03` needing a fourth (owner call 2026-09-23: *"integrate
   assessment preview panel here as well"*) is what made the fork a cost rather
   than a smell. Four copies is four places to fix the day the head grows a
   control, and the project rule is explicit: never fork a component.

   It also settles a behaviour the three copies disagreed about for no reason.
   `ASM-01` toasted *"nothing was recorded"* when a preview was SUBMITTED; the two
   builders closed in silence. That sentence is about the PREVIEW CONTEXT — an
   admin who just answered five questions is owed the fact that nothing was
   written — and is true wherever the panel is opened from, so it is the default
   here. A host can still pass its own `onExit`.

   THE PANEL IS BUILT ONCE, ON FIRST OPEN, and appended to `<body>`. Not markup in
   each page: that is what produced three copies, and a page that forgets a
   `<div>` gets a player with nowhere to render Submit — the exact bug
   `ASM-02.B`'s own comment records.

   Usage:
     LMSAssessmentPreview.open(record)                       // title from the record
     LMSAssessmentPreview.open(record, { title: 'New Assessment' })
     LMSAssessmentPreview.open(record, { onExit: r => … })   // replaces the toast
     LMSAssessmentPreview.open(record, { onEdit: () => … })   // draws Edit in the foot
     LMSAssessmentPreview.close()
   ============================================================================= */

window.LMSAssessmentPreview = (function () {
  'use strict';

  const esc = v => String(v == null ? '' : v)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let el = null;          /* the built nodes, once */
  let openState = false;
  /* The open host's Edit route, or null. Set on every open and cleared on
     close, so a panel reopened from a page that offers no edit cannot inherit
     the last page's. */
  let onEdit = null;
  let prevOverflow = '';

  const CLOSE_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>';

  function build() {
    if (el) { return el; }
    const wrap = document.createElement('div');
    /* `.ap-panel` and `.csp-backdrop` are the classes the three hand-written
       copies used, kept exactly — the CSS for them already lives in
       `lms-preview.css` and is shared, so this is a change of OWNER, not of
       appearance. */
    wrap.innerHTML = `
      <div class="csp-backdrop" data-apv-backdrop></div>
      <aside class="overlay-panel ap-panel" data-apv-panel aria-label="Assessment preview" aria-hidden="true">
        <div class="ap-panel__head">
          <div class="ap-panel__id">
            <h2 class="ap-panel__title" data-apv-title>Preview</h2>
          </div>
          <button class="course-listing__icon-btn" type="button" data-apv-close aria-label="Close preview"
                  style="border:none;background:none;flex:none">${CLOSE_ICON}</button>
        </div>
        ${/* `ASM-01`'s panel anatomy. The stage owns the scroll and the footer,
             and `DOM-93` renders its own Submit into the foot — the first draft of
             `ASM-02.B`'s copy left the foot out, so the player had nowhere to put
             Submit and a preview could be started but never finished. */''}
        <div class="ap-panel__body">
          <div class="ap-stage">
            <div class="ap-stage__scroll" data-apv-body></div>
            <div class="ap-stage__foot" data-apv-foot></div>
          </div>
        </div>
        ${/* 🚩 THE PANEL'S OWN FOOTER (owner call 2026-11-11: *"have edit
             button in this panel bottom"*), and it is deliberately NOT the stage
             foot above it. That one belongs to `DOM-93`: the player writes its
             own Submit into it and rewrites it as the attempt moves, so a
             control parked there would be erased the moment somebody pressed
             *Take the assessment*. This one is the PANEL's, outside the card,
             and it survives every state the player goes through.
             🚩 HIDDEN UNLESS A HOST PASSES `onEdit`. `ASM-02.C` opens this
             same panel to preview the assessment it is currently editing — an
             Edit button there would lead back to the page it was pressed on. So
             the route is the host's to supply, and a host with nowhere to go
             simply does not pass one. */''}
        <div class="ap-panel__foot" data-apv-panelfoot hidden>
          ${/* PRIMARY (owner call 2026-11-12). It is the only control in this
               foot and the only way out of the panel other than closing it, so
               there is nothing for it to be secondary TO — a lone outlined
               button reads as the quieter of a pair that is not there. */''}
          <button class="cf-btn cf-btn--primary" type="button" data-apv-edit>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
              ><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            Edit
          </button>
        </div>
      </aside>`;

    const nodes = [...wrap.children];
    nodes.forEach(n => document.body.appendChild(n));

    el = {
      backdrop: document.querySelector('[data-apv-backdrop]'),
      panel: document.querySelector('[data-apv-panel]'),
      title: document.querySelector('[data-apv-title]'),
      body: document.querySelector('[data-apv-body]'),
      foot: document.querySelector('[data-apv-foot]'),
      panelFoot: document.querySelector('[data-apv-panelfoot]'),
      edit: document.querySelector('[data-apv-edit]'),
    };
    /* The player mounts BY ID, so the two stage nodes need one — generated here
       rather than asked of the host, which is what the id-per-page arrangement
       was doing wrong. */
    el.body.id = 'lmsApvBody';
    el.foot.id = 'lmsApvFoot';

    el.backdrop.addEventListener('click', () => close());
    document.querySelector('[data-apv-close]').addEventListener('click', () => close());
    /* Bound once, reading the CURRENT host's handler — the panel is built once
       and reopened by several pages, so a listener added per open would stack
       one per visit and fire the first host's route from the fourth host. */
    el.edit.addEventListener('click', () => { if (onEdit) { onEdit(); } });
    /* Escape, which none of the three copies had. A full-height panel over a
       record page is the one surface where the keyboard's own way out should
       work without hunting for the ×. */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && openState) { close(); }
    });
    return el;
  }

  /* The default exit. Closes, and says the thing that is true of every preview
     wherever it was opened from — see the note at the top. */
  function defaultExit(result) {
    close();
    if (!result || !window.LMSToast) { return; }
    LMSToast.show(result.pct == null
      ? 'Preview submitted. Nothing was recorded — no attempt is written from a preview.'
      : `Preview submitted at ${result.pct}%. Nothing was recorded — no attempt is written from a preview.`);
  }

  function open(record, o) {
    const opts = o || {};
    if (!record) { return; }
    build();
    el.title.innerHTML = esc(opts.title || record.title || 'Preview');
    onEdit = typeof opts.onEdit === 'function' ? opts.onEdit : null;
    el.panelFoot.hidden = !onEdit;
    el.panel.classList.add('is-open');
    el.backdrop.classList.add('is-open');
    el.panel.setAttribute('aria-hidden', 'false');
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    openState = true;
    LMSAssessmentPlayer.mount(el.body.id, record, {
      footer: el.foot.id,
      /* `preview`, always. The whole point of this panel is the context that
         stops the player writing an attempt, so it is not a host's to pass. */
      context: 'preview',
      onExit: opts.onExit ? (r => { close(); opts.onExit(r); }) : defaultExit,
    });
  }

  function close() {
    if (!el) { return; }
    el.panel.classList.remove('is-open');
    el.backdrop.classList.remove('is-open');
    el.panel.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = prevOverflow;
    openState = false;
    onEdit = null;
    if (el.panelFoot) { el.panelFoot.hidden = true; }
    if (LMSAssessmentPlayer.reset) { LMSAssessmentPlayer.reset(); }
  }

  return { open, close, isOpen: () => openState };
})();
