/* =============================================================================
   GLB-38 · Material list — files attached to a record, drawn once
   -----------------------------------------------------------------------------
   `DOM-138`'s markup, lifted out of `course-builder.js` so a second surface can
   draw it without copying it. Three consumers now, all showing the same thing —
   a few files hanging off a record, each with its format badge, its size, a
   preview and a kebab:

     course resource   `CRS-03`'s Course material panel
     resource          `DOM-112`, an object's attachments
     event material    `DOM-145`'s event settings (2026-09-21)

   WHAT IS HERE AND WHAT IS NOT. This module draws the list, the empty state and
   the dropzone, and it owns the vocabulary that goes with them: the format-key
   map, the size label and the per-context copy. It does NOT read files, store
   them, or open the preview — each host keeps those, because each writes to a
   different record (`GLB-17` for an object, `state.materials` for a course, the
   event's own record for an ILT) and a module that tried to own storage would
   need to know about all three.

   The host says what its hooks are called, so one delegated handler per page
   still routes everything:

     LMSMaterials.list(items, { pick, open, label })
     LMSMaterials.empty({ pick, label, title, body })
     LMSMaterials.sizeLabel(bytes) · LMSMaterials.formatKey(item)
   ============================================================================= */

window.LMSMaterials = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ICON = {
    upload: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0L8 8m4-4 4 4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1.6 12S5.5 4.8 12 4.8 22.4 12 22.4 12 18.5 19.2 12 19.2 1.6 12 1.6 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>',
    /* Counter-clockwise arrow — *bring that back*, not *undo the last thing*.
       The same glyph `CRS-03` uses for restoring a version, and for the same
       reason: this puts a file back, it does not roll the record back. */
    restore: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  };

  /* `formatIcon` keys are families, not extensions: one badge for every
     spreadsheet, one for every image. */
  const FORMAT_KEY = {
    jpg: 'img', jpeg: 'img', png: 'img', gif: 'img', webp: 'img',
    pdf: 'pdf', doc: 'doc', docx: 'doc', ppt: 'ppt', pptx: 'ppt',
    xls: 'xlsx', xlsx: 'xlsx', csv: 'xlsx', txt: 'txt',
  };
  const formatKey = m => FORMAT_KEY[(m.ext || '').toLowerCase()] || (m.ext || '').toLowerCase();

  const sizeLabel = b => (b == null ? '—'
    : b < 1024 ? `${b} B`
    : b < 1048576 ? `${(b / 1024).toFixed(0)} KB`
    : `${(b / 1048576).toFixed(1)} MB`);

  const mark = m => (window.LMSLoPreview ? LMSLoPreview.formatIcon(formatKey(m), 24) : '');

  /**
   * After upload: the dropzone shrinks to a strip and the files take the pane —
   * what you have is now more important than the way to add more.
   * @param opts.pick  the `data-cb-act` key the host's handler listens for
   * @param opts.open  the attribute a row carries to open one file
   * @param opts.label what a file is called here, for the labels
   */
  function list(items, opts) {
    const o = opts || {};
    const label = o.label || 'file';
    return `
      <div class="cb-material">
        ${/* Dropzone first. Below the list it walks off the bottom of the pane
             as files accumulate, so the way to add the twentieth file is the one
             thing you cannot see — and this list only ever grows.

             `drop: false` OMITS IT, for a host whose way in is somewhere else
             (2026-09-24): `DOM-145`'s stacked card puts *Attach files* on the
             field row beside Provider and Event Code, so the strip was a second
             picker for the same files, eight pixels under the first — and the
             owner had just had the big dropzone taken off that card for being
             exactly this kind of furniture. Opt-OUT, not opt-in: every other host
             is a pane where the strip is the only way to add. */''}
        ${o.drop === false ? '' : `
        <div class="cb-drop cb-drop--strip" data-cb-act="${esc(o.pick)}" tabindex="0" role="button"
             aria-label="Add more ${esc(label)}">
          <span class="cb-drop__icon">${ICON.upload}</span>
          <span class="cb-drop__text">Drag and drop to upload or <span class="cb-drop__link">Browse Files</span></span>
        </div>`}
        <div class="cb-material__list">
          ${/* The name and icon are a real <button>, not a click handler on the
               row: the row also holds two buttons, and an interactive element
               cannot contain another. This way the clickable area is
               keyboard-reachable and announces itself. */''}
          ${/* 🚩 A `deleted` ITEM IS STILL A ROW (owner call 2026-10-13, for
               `GLB-45`): a file removed since the last publish is gone from the
               draft and STILL LIVE for learners, and a list that simply dropped
               it gives the admin no way to see that — every other unpublished
               change can hang a `Previous:` chip on the field it changed, and a
               deletion has no field left to hang one on.

               Disabled rather than merely tagged: the row is a record of
               something that is on its way out, so Preview and Delete are both
               withdrawn. Previewing it would open a file the draft says is gone,
               and deleting it twice means nothing. It comes back — with its
               actions — when the changes are discarded, which is the only
               control that acts on it. */''}
          ${(items || []).map(m => `
            <div class="cb-material__row${m.deleted ? ' is-deleted' : ''}">
              <button class="cb-material__open" type="button" ${m.deleted ? '' : `${o.open}="${esc(m.id)}"`}
                      ${m.deleted ? 'disabled aria-label="Deleted, not yet published"' : `aria-label="Preview ${esc(m.name)}"`}>
                <span class="cb-material__mark">${mark(m)}</span>
                <span class="cb-material__text">
                  <span class="cb-material__name">${esc(m.name)}</span>
                  <span class="cb-material__meta">${esc(sizeLabel(m.sizeBytes))}</span>
                </span>
              </button>
              ${/* DELETE, NOT A KEBAB (owner call 2026-09-22: *"this should be
                   delete option"*). The menu held exactly one item — Remove —
                   on all three surfaces, so it was two clicks and a popup to
                   reach the only thing it could do. Same rule `DOM-115`'s kebab
                   learned the day before: **a control that can only ever do one
                   thing is not a menu.**

                   The 2026-09-09 note here argued the other way — "a delete two
                   pixels from Preview is one slip away from taking a file out" —
                   and that is the cost being accepted. It is a file the admin
                   uploaded and can upload again; 🚩 it is also one of §12.106's
                   eight destructive actions with no confirm and no undo, and it
                   just went from two clicks to one. If any of them gets a
                   `GLB-11`, this is the one. */''}
              ${/* A DELETED ROW KEEPS ITS ACTIONS SLOT — the tag and the one thing
                   you can still do to it. Preview and Delete are gone (there is
                   nothing to preview that the draft still has, and deleting it
                   twice means nothing); Restore takes their place, so the row
                   that reports the change also undoes it. */''}
              ${m.deleted ? `
              <span class="cb-material__acts">
                <span class="cb-material__tag"
                      data-tooltip="Removed from this draft. Learners still have it until you publish.">Deleted</span>
                <button class="cb-icon-btn" type="button"
                        data-cb-mat-restore="${esc(m.id)}" data-cb-mat-ctx="${esc(label)}"
                        aria-label="Restore ${esc(m.name)}" data-tooltip="Restore">${ICON.restore}</button>
              </span>` : `
              <span class="cb-material__acts">
                <button class="cb-icon-btn" type="button" ${o.open}="${esc(m.id)}"
                        aria-label="Preview ${esc(m.name)}" data-tooltip="Preview">${ICON.eye}</button>
                ${/* 🚩 `remove: false` KEEPS PREVIEW AND DROPS DELETE — for a
                     READ-ONLY host (owner call 2026-10-13, `OBJ-06`'s preview
                     panel). Opening a resource is the point of showing it
                     there; deleting one from a panel whose only other buttons
                     are Publish and Edit is the destructive-by-accident shape
                     §12.106 tracks. Opt-OUT, because every other host is an
                     editor where removal is the reason the row has actions. */''}
                ${o.remove === false ? '' : `
                <button class="cb-icon-btn cb-icon-btn--danger" type="button"
                        data-cb-mat-del="${esc(m.id)}" data-cb-mat-ctx="${esc(label)}"
                        aria-label="Delete ${esc(m.name)}" data-tooltip="Delete">${ICON.trash}</button>`}
              </span>`}
            </div>`).join('')}
        </div>
      </div>`;
  }

  /**
   * Before upload: `DOM-132`'s illustrated empty state, then the dropzone under
   * it. The dashed box alone was carrying two jobs — saying the region is empty
   * AND saying it takes a drop — and it is only good at the second.
   *
   * `illus: false` drops the illustrated half (2026-09-22, for `DOM-145`'s split
   * rail). It is not a preference: the illustrated state is sized for a PANE and
   * a 4-column rail carrying a stack of fields has no room for a 200px drawing
   * above a 140px dropzone — the two together pushed Resources off the bottom of
   * the page. In a column that narrow the label above the box is already saying
   * the region is empty, which is the job the illustration was added to do.
   */
/* `drop: false` DROPS THE DROPZONE, the symmetric opt to `list`'s own (added
 * 2026-10-26 for `CRS-03`'s borrowed-object Resources panel, where an empty
 * list has to say *there are none* without also offering to add one). Without
 * it the only way to render a read-only empty state was for the host to call
 * `LMSEmptyState` directly and lose this component's copy and spacing — which
 * is a page writing its own markup, the thing the registry exists to stop. */
  function empty(opts) {
    const o = opts || {};
    const label = o.label || 'file';
    return `
      <div class="cb-material-empty${o.illus === false ? ' cb-material-empty--bare' : ''}">
        ${window.LMSEmptyState && o.illus !== false
          ? LMSEmptyState.html({ illus: 'box', title: o.title || 'Nothing here yet', body: o.body || '' })
          : ''}
        ${o.drop === false ? '' : `
        <div class="cb-drop cb-drop--lg" data-cb-act="${esc(o.pick)}" tabindex="0" role="button"
             aria-label="Upload ${esc(label)}">
          <span class="cb-drop__icon">${ICON.upload}</span>
          <span class="cb-drop__text">
            Drag and drop to upload or <span class="cb-drop__link">Browse Files</span>
          </span>
          <span class="cb-drop__meta">JPEG, PNG, GIF, PDF (2 mb)</span>
        </div>`}
      </div>`;
  }

  /* ===========================================================================
     THE PREVIEW PANEL  (added 2026-09-23)
     ---------------------------------------------------------------------------
     `CRS-03` wrote this — the overlay, the head with the file's name and size, the
     image-or-paged-viewer choice, the "not converted yet" fallback — as markup in
     `course-builder.html` plus forty lines in its script. `DOM-145` then needed the
     same thing for an event's Resources (owner call 2026-09-23: *"this should open
     the preview in preview panel like we do it for resources in course builder"*),
     and `DOM-145` is a MOUNTABLE COMPONENT: it has no page of its own to put
     markup in, so copying was not even available as the wrong answer. Its
     materials had been opening the raw blob in a browser tab, which is the
     browser's viewer rather than the product's.

     THIS MODULE, not a new one. It already owns the material vocabulary — the
     format-key map and the size label are here because a badge and a byte count
     rendered two different ways in two places is the drift `GLB-38` exists to
     stop — and a preview is that vocabulary applied to one file. 🚩 The header
     note above says this module does not PREVIEW files; that line is now narrower
     than it reads and means what it always meant: it does not READ or STORE them.
     Everything below renders `docPages` and `imageUrl` that are already on the
     record the host hands over, and no host's storage is known here.

     Built on first open and appended to `<body>`, the same arrangement `GLB-41`
     took the same day: a host calls a function, and a host that forgets a `<div>`
     stops being a failure mode. */

  let pv = null;          /* the built nodes, once */
  let pvId = null;        /* which material is showing, for the host's own Escape order */
  let pvBack = null;      /* the host's Back handler, or null for no Back */
  let pvUrl = null;       /* an object URL this panel made, to revoke on close */

  const PV_ICON = {
    back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>',
  };

  function pvBuild() {
    if (pv) { return pv; }
    const frag = document.createElement('div');
    frag.innerHTML = `
      <div class="csp-backdrop" data-mpv-backdrop></div>
      <aside class="overlay-panel lo-panel" data-mpv-panel aria-label="Material preview" aria-hidden="true">
        <div class="lo-panel__head">
          ${/* Back is offered only when the host says there is something behind
               this — `CRS-03` opens the preview from its Course material PANEL and
               wants the way back to it, and from its V2 material STAGE the list is
               a page behind the overlay rather than a panel it covers, so there
               the × is the whole story. The host decides by passing a handler or
               not; this module has no way to know. */''}
          <button class="cb-icon-btn cb-attach__back" type="button" data-mpv-back
                  aria-label="Back" data-tooltip="Back" hidden
                  style="border:none;background:none;flex:none">${PV_ICON.back}</button>
          <span class="cb-mat__id">
            <h2 class="lo-panel__title" data-mpv-title>—</h2>
            <span class="cb-mat__meta" data-mpv-meta></span>
          </span>
          <button class="cb-icon-btn" type="button" data-mpv-close aria-label="Close preview"
                  style="border:none;background:none;flex:none">${PV_ICON.close}</button>
        </div>
        <div class="lo-panel__body" data-mpv-body></div>
      </aside>`;
    [...frag.children].forEach(n => document.body.appendChild(n));

    pv = {
      backdrop: document.querySelector('[data-mpv-backdrop]'),
      panel: document.querySelector('[data-mpv-panel]'),
      back: document.querySelector('[data-mpv-back]'),
      close: document.querySelector('[data-mpv-close]'),
      title: document.querySelector('[data-mpv-title]'),
      meta: document.querySelector('[data-mpv-meta]'),
      body: document.querySelector('[data-mpv-body]'),
    };
    pv.close.addEventListener('click', () => closePreview());
    pv.backdrop.addEventListener('click', () => closePreview());
    pv.back.addEventListener('click', () => { const f = pvBack; closePreview(); if (f) { f(); } });
    /* Escape, which the page-owned version did not have on its own — `CRS-03`
       supplied it from its own key handler, so `DOM-145` would have inherited a
       panel with no keyboard way out. Both can fire: closing an already-closed
       panel does nothing, and `CRS-03`'s handler still returns first, which is
       what stops Escape taking the panel behind this one with it. */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && pvId) { closePreview(); }
    });
    return pv;
  }

  /**
   * Show one material.
   *   preview(m)                  — no Back
   *   preview(m, { back: fn })    — Back offered, `fn` runs after it closes
   */
  function preview(m, o) {
    if (!m) { return; }
    const opts = o || {};
    pvBuild();
    pvId = m.id;
    pvBack = typeof opts.back === 'function' ? opts.back : null;
    pv.back.hidden = !pvBack;

    const pages = (m.docPages || []).length;
    pv.title.textContent = m.name;
    pv.meta.textContent = sizeLabel(m.sizeBytes) + (pages ? ` · ${pages} page${pages === 1 ? '' : 's'}` : '');

    /* An image is not a document: it has no pages, so the paged viewer has
       nothing to show and would report "not converted yet" about a file that is
       perfectly viewable. It renders as itself instead. */
    const image = m.imageUrl
      ? `<div class="cb-mat-image"><img src="${esc(m.imageUrl)}" alt="${esc(m.name)}"></div>`
      : '';

    /* A PDF THE SESSION STILL HOLDS THE BYTES OF renders from those bytes.
       `DOM-145` keeps the `File` on the record (the same reference `GLB-17` keeps
       for an uploaded object) and used to open it in a browser TAB, which is what
       the owner asked to bring inside the panel — and a panel that answered "not
       converted yet" about a file the browser can render perfectly would be a
       worse answer than the tab was. The converter is still the route for
       everything else, and for this same PDF in a later session, when the bytes
       are gone (§16: uploaded bytes live in memory for one session).

       The URL is revoked on close, not on a timer: unlike the tab, the thing
       reading it is a frame this module owns and takes down itself. */
    const nativeBlob = !image && m.blob && (m.blob.type === 'application/pdf'
      || (m.ext || '').toLowerCase() === 'pdf');
    if (nativeBlob) {
      pvUrl = URL.createObjectURL(m.blob);
    }
    const native = nativeBlob
      ? `<div class="cb-mat-native"><iframe src="${esc(pvUrl)}" title="${esc(m.name)}"></iframe></div>`
      : '';

    const viewer = image || native || (window.LMSDocViewer && LMSDocViewer.html({
      pages: m.docPages, kind: m.docKind || 'page',
      formatLabel: (m.ext || '').toUpperCase() || 'Document',
    }));

    /* `lo-preview-fill` is the registered wrapper the stage rules are written
       against — the same one `OBJ-06` and the outline's object view use. */
    pv.body.innerHTML = viewer
      ? `<div class="lo-preview-fill">${viewer}</div>`
      : `<div class="lo-doc-page lo-doc-page--unsupported">
           ${window.LMSLoPreview ? LMSLoPreview.formatIcon(formatKey(m), 40) : ''}
           <p class="lo-doc-page__note">
             <strong>Not converted yet.</strong><br>
             The inline viewer renders pages produced by the document converter.
             This file has not been through it.
           </p>
         </div>`;
    /* Without a viewer there is no inner scroller, so the body has to be the one. */
    pv.body.classList.toggle('lo-panel__body--scroll', !viewer);

    pv.panel.classList.add('is-open');
    pv.panel.setAttribute('aria-hidden', 'false');
    pv.backdrop.classList.add('is-open');
    /* Only when the paged viewer is actually on screen — mounting it over an
       image, or over a PDF the browser is rendering itself, would wire a toolbar
       that is not there. */
    if (!image && !native && window.LMSDocViewer) { LMSDocViewer.mount(); }
    pv.close.focus({ preventScroll: true });
  }

  function closePreview() {
    if (!pv) { return; }
    pvId = null;
    pvBack = null;
    /* Ours to make, ours to release — an object URL outlives the node that used
       it and leaks the whole file until the tab closes. */
    if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; }
    pv.panel.classList.remove('is-open');
    pv.panel.setAttribute('aria-hidden', 'true');
    pv.backdrop.classList.remove('is-open');
    pv.body.innerHTML = '';
  }

  /**
   * THE RESOURCES ROW — a record's files under its main content, as buttons
   * (owner calls 2026-11-24, `[Figma qQgKJmYhSgDt0UUZdRoMWW 835-68003]`; first
   * built in `DOM-145`, lifted here when `ASM-02.C` and `OBJ-02` asked for it
   * the same afternoon).
   *
   * A secondary **Add resources** button · the FIRST file as SDS File
   * Attachment's compact chip (`.sds-attach--chip`) · **+N more** as a link.
   * Add resources and +N more both carry the host's `act` attribute, which
   * opens its Resources panel; the chip's name carries `open` (preview) and
   * its trash the fixed `data-cb-mat-del` — the panel list's own hooks, so the
   * row and the panel cannot act on a file two different ways.
   *
   * @param items   the record's files
   * @param opts.act      attribute string the two panel-openers carry,
   *                      e.g. `data-iev-act="event-resources"`
   * @param opts.open     attribute NAME the chip's preview carries
   * @param opts.pending  `GLB-45` — the resources have unpublished changes;
   *                      the button wears the amber dot the paperclip did
   * @param opts.openAttrs / opts.delAttrs  extra attributes for the chip's
   *                      preview and delete buttons, for a host whose handlers
   *                      need more than the file id — `CRS-03` resolves an
   *                      attachment by its owning object (2026-11-24)
   * @param opts.remove   false hides the chip's delete — for a host where the
   *                      files are read-only here (a library object in a course)
   */
  function row(items, opts) {
    const o = opts || {};
    const list = items || [];
    const first = list[0];
    const more = list.length - 1;
    return `<div class="lms-res">
      <button class="cf-btn cf-btn--secondary lms-res__add${o.pending ? ' has-unpub' : ''}" type="button" ${o.act || ''}
              ${o.pending ? 'aria-label="Add resources, unpublished changes" data-tooltip="Resources — unpublished changes waiting"' : ''}>
        ${ICON.plus}Add resources${o.pending ? '<span class="unpub-dot" aria-hidden="true"></span>' : ''}
      </button>
      ${first ? chip(first, o) : ''}
      ${more > 0 ? `<button class="cf-btn--link" type="button" ${o.act || ''}
          aria-label="Show all ${list.length} resources">+${more} more</button>` : ''}
    </div>`;
  }

  /* SDS File Attachment, compact: mark · name (extension never truncated) ·
     delete. The name is a button because it previews. */
  function chip(m, o) {
    const ext = String(m.ext || '').toLowerCase();
    const name = String(m.name || 'Untitled file');
    const stem = ext && name.toLowerCase().endsWith('.' + ext) ? name.slice(0, -(ext.length + 1)) : name;
    const mk = window.LMSLoPreview ? LMSLoPreview.formatIcon(formatKey(m), 16) : '';
    return `<span class="sds-attach sds-attach--chip">
      <button class="sds-attach__file" type="button" ${o.open ? `${o.open}="${esc(m.id)}"` : ''} ${o.openAttrs || ''}
              aria-label="Preview ${esc(name)}">
        <span class="sds-attach__type" aria-hidden="true">${mk}</span>
        <span class="sds-attach__name"><span class="sds-attach__stem">${esc(stem)}</span>${
          stem !== name ? `<span class="sds-attach__ext">.${esc(ext)}</span>` : ''}</span>
      </button>
      ${o.remove === false ? '' : `<button class="sds-attach__act" type="button" data-cb-mat-del="${esc(m.id)}" ${o.delAttrs || ''}
              aria-label="Remove ${esc(name)}" data-tooltip="Remove">${ICON.trash}</button>`}
    </span>`;
  }

  return { list, empty, row, preview, closePreview, previewId: () => pvId,
           sizeLabel, formatKey, FORMAT_KEY, ICON };
})();
