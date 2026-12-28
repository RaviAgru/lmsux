/* =============================================================================
   DOM-116 · Bulk upload panel   ·   OBJ-05
   -----------------------------------------------------------------------------
   [SDS: Panel - Right 6673-138474] · [SDS: Uploader 24971-41438]

   The answer to the tedious case `DOM-78` cannot fix. `DOM-78` authors ONE
   object well: pick a type, attach a source, fill in details, save. An admin
   arriving with thirty files has to run that loop thirty times, and picks the
   type by hand thirty times for files whose type is written on the end of their
   own names.

   So this panel inverts the order. **The files are the input and the type is
   derived**, not chosen: drop anything supported, and each file becomes one row
   of a draft learning object with its type, format, title and readable facts
   already filled in. What is left is what a machine genuinely cannot know — what
   the object should be called, and where it belongs.

   Deliberately NOT a variant of `DOM-78`, for the reason the architecture doc
   already gives about `DOM-92` and `DOM-97`: they share a shell and nothing else.
   `DOM-78` is one record across four tabs; this is N records in one list. Fusing
   them would give one component two unrelated data contracts.

   What it will not do:

   - **It creates drafts, never published objects.** Publishing needs at least one
     skill on the object (`OBJ-03.2`), and a skill is exactly the thing that cannot
     be read off a file. A bulk publish would either block on thirty skill pickers
     or publish thirty untagged objects; both are worse than a draft.
   - **It never guesses a type it cannot see.** An unrecognised extension is a row
     in an error state with the file name and the reason, not a silent drop and
     not a nearest-match guess. The rest of the batch still imports.
   - **It reports only what was actually read.** Reading goes through `GLB-22`,
     which reads Office text, media duration and SCORM manifests for real and
     says so when it cannot — a PDF reports no page count rather than a made-up
     one. See that module's header for why.

   Public API
     LMSBulkUpload.open({ folderId, onDone })
     LMSBulkUpload.close()
   ============================================================================= */

window.LMSBulkUpload = (function () {
  'use strict';

  /* Shadowed on purpose — the host page owns `$` and `esc` at top level and
     re-declaring either there is a SyntaxError, not a shadow. Same convention
     as `DOM-78`. */
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ICON = {
    upload: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/></svg>',
    down:   '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v13M6 13l6 6 6-6"/></svg>',
    trash:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    /* [SDS: Edit] — the same glyph `OBJ-01`'s row actions use, because it opens
       the same panel on the same kind of thing. */
    edit:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    close:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>',
    warn:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
  };

  /* Type labels, kept identical to the Add menu's `LO_TYPES` — the same object
     must not be called "File" in one surface and "Document" in the next. */
  const TYPE_LABEL = {
    video: 'Video', audio: 'Audio', document: 'File & PDF',
    scorm: 'SCORM', xapi: 'xAPI',
  };

  /* Where a row's type is genuinely ambiguous, and only there. A `.pptx` is a
     document and offering a dropdown that says so is a control with one option.

     **Empty for now, by owner call 2026-08-31: xAPI is not being implemented, so
     a `.zip` is a SCORM package and there is nothing to choose.** The mechanism
     stays because the ambiguity is real and comes back the moment xAPI does —
     restoring the field is this one line:

       const TYPE_CHOICES = { zip: ['scorm', 'xapi'] };

     `typeFieldHtml` renders nothing for a key that is absent, so the card falls
     back to its two fields with no other change. */
  const TYPE_CHOICES = {};

  /* =========================================================================
     Contexts
     -------------------------------------------------------------------------
     `repository` (`OBJ-01`) fills the library and stops. `course` (`CRS-03`) is
     filling a course that is being built right now, so the objects have to be
     usable the moment the panel closes — the admin drops six files into an
     outline, not into a shelf.

     BOTH CREATE DRAFTS AS OF 2026-09-22 (owner-reported: *"when I uploaded a
     learning object it shows as published in the course content, but in actual
     learning objects it gets added as draft — here also it should be in draft
     state"*).
     -------------------------------------------------------------------------
     `course` published them, on the 2026-08-31 reasoning that *"an admin adding
     files from inside a course has already decided those files are course
     content."* True, and it is no longer an argument for publishing them,
     because the same day settled that **adding is not publishing**: `DOM-100`
     stopped requiring published content on the way IN, and publishing the COURSE
     takes everything in it live on the way out. So a file dropped into an outline
     is course content that is not ready yet, which is what `draft` means.

     🚩 It was also an `L2` violation in plain sight. `L2` is *an object with no
     skill cannot be published*, and this path published straight from a filename
     with `skills: []` — verified, `status: 'published'` and `skills: 0` on a
     freshly uploaded record. `PUBLISH_REQUIRES_SKILL` is the gate that would have
     caught it and it is off (§12.39, marked TEMPORARY since 2026-08-31); with
     both contexts creating drafts there is nothing left for it to refuse here,
     and the rule is enforced where publishing actually happens.

     The contexts now differ only in COPY — what the panel calls the button and
     what it says happens next — which is the difference that was worth having.
     ========================================================================= */
  const CONTEXTS = {
    repository: {
      /* THE KEY, on the object. Three places used to ask `status === 'published'`
         to mean "am I in a course" — which was a proxy that worked only while the
         two contexts differed by status, and stopped being true the moment they
         both created drafts. A context that names itself cannot go stale. */
      key: 'repository',
      status: 'draft',
      cta: n => `Create ${n} draft${n === 1 ? '' : 's'}`,
      ctaEmpty: 'Create drafts',
      note: 'Created as drafts. Tag them and publish when they are ready.',
    },
    course: {
      key: 'course',
      status: 'draft',
      cta: n => `Add ${n} to the course`,
      ctaEmpty: 'Add to the course',
      note: 'Added to this course as drafts. They publish with the course, once each has a skill.',
    },
  };

  /* 🚩 TEMPORARY — owner call 2026-08-31, master reference §12.39.
     `L2` and the sitemap's `OBJ-03.2` block publish until at least one skill is
     attached, and `DOM-78` enforces exactly that (`canPublish`). Bulk publish
     cannot satisfy it: a skill is the one thing no file carries, and thirty skill
     pickers in a row is not a flow. It is switched OFF here rather than deleted,
     so restoring the rule is this one constant and the block below it.

     `DOM-78`'s own gate is UNTOUCHED — single-object authoring still requires a
     skill before publishing. Only this batch path bypasses it. */
  const PUBLISH_REQUIRES_SKILL = false;

  let dom = null;
  let st = null;
  let seq = 0;
  /* Was a `GLB-23` list open when Escape was pressed? See `wire()`. */
  let ddWasOpen = false;

  /* =========================================================================
     DOM — built once, on first open, and appended to <body>
     -------------------------------------------------------------------------
     Same contract as `DOM-78`: dropping this panel into another page costs one
     <script> tag and one call, with no page markup to keep in sync.
     ========================================================================= */
  function ensureDom() {
    if (dom) { return; }
    const backdrop = document.createElement('div');
    backdrop.className = 'csp-backdrop';
    backdrop.id = 'blkBackdrop';

    const panel = document.createElement('aside');
    panel.className = 'overlay-panel lo-panel lo-panel--authoring blk-panel';
    panel.id = 'blkPanel';
    panel.setAttribute('aria-label', 'Bulk upload');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <div class="lo-panel__head">
        <h2 class="lo-panel__title">Bulk upload</h2>
        <button class="course-listing__icon-btn" type="button" id="blkClose" aria-label="Close bulk upload"
                style="border:none;background:none;flex:none">${ICON.close}</button>
      </div>
      <div class="lo-panel__body blk-body" id="blkBody"></div>
      <div class="lo-panel__foot blk-foot" id="blkFoot"></div>
      <input type="file" id="blkFile" multiple hidden
             accept=".mp4,.webm,.mov,.avi,.m4v,.mp3,.m4a,.wav,.ogg,.pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.zip">`;

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);
    dom = { backdrop, panel, body: panel.querySelector('#blkBody'),
            foot: panel.querySelector('#blkFoot'),
            file: panel.querySelector('#blkFile'), close: panel.querySelector('#blkClose') };
    wire();
  }

  /* =========================================================================
     Rows
     ========================================================================= */

  /**
   * One dropped file becomes one row, immediately — before anything is read.
   *
   * The row appears first and fills in second, because reading a 200 MB video's
   * metadata is not instant and a drop that shows nothing for two seconds reads
   * as a drop that failed. An unsupported file gets a row too: it is the only
   * way the admin finds out which of the thirty files was refused.
   */
  function addFiles(list) {
    const files = [...(list || [])];
    if (!files.length) { return; }
    files.forEach(f => {
      const c = LMSFileRead.classify(f);
      const row = {
        id: 'blk_' + (++seq),
        file: f,
        name: f.name,
        sizeBytes: f.size,
        ext: c.ext,
        objectType: c.objectType,
        fileFormat: c.fileFormat,
        title: LMSFileRead.titleFromName(f.name),
        folderId: st.folderId,
        phase: c.supported ? 'reading' : 'error',
        error: c.reason,
        facts: null,
        durationMinutes: null,
        docPages: null,
        pageCount: null,
        packageBytes: null,
        objectUrl: null,
      };
      st.rows.push(row);
      if (c.supported) { read(row); }
    });
    render();
  }

  /**
   * Fill in what the browser can actually learn. Every branch ends by re-rendering
   * that ONE row rather than the list: a title the admin is halfway through typing
   * must survive its neighbour finishing its read.
   */
  async function read(row) {
    try {
      if (row.objectType === 'video' || row.objectType === 'audio') {
        row.objectUrl = URL.createObjectURL(row.file);
        const meta = await LMSFileRead.readMedia(row.objectUrl, row.objectType);
        if (meta.durationSeconds != null) {
          row.durationMinutes = Math.max(1, Math.round(meta.durationSeconds / 60));
          row.facts = fmtDuration(meta.durationSeconds)
            + (meta.width ? ` · ${meta.width}×${meta.height}` : '');
        } else {
          row.facts = 'Duration unreadable — set it on the object';
        }
      } else if (row.objectType === 'document') {
        const read = await LMSFileRead.readOfficeText(row.file, row.fileFormat);
        if (read) {
          row.docPages = read.pages;
          row.pageCount = read.pages.length;
          row.facts = `${row.pageCount} page${row.pageCount === 1 ? '' : 's'} read`;
        } else {
          /* Two different facts, and the admin needs to be able to tell them
             apart: a PDF was never sent to a reader, an Office file was and came
             back empty. */
          row.facts = row.fileFormat === 'pdf'
            ? 'PDF text is not read here — pages appear after conversion'
            : 'Nothing readable inside';
        }
      } else if (row.objectType === 'scorm') {
        const pkg = await LMSFileRead.readPackage(row.file);
        if (pkg) {
          row.packageBytes = pkg.bytes;
          /* The manifest's own title beats the file name — "fire-safety-v3-FINAL.zip"
             is a file name; "Fire Safety Essentials" is what the package calls
             itself. Only when the admin has not typed over it already. */
          if (pkg.title && row.title === LMSFileRead.titleFromName(row.name)) {
            row.title = pkg.title;
          }
          row.facts = [pkg.version ? `SCORM ${pkg.version}` : 'SCORM',
                       pkg.scoCount ? `${pkg.scoCount} SCO${pkg.scoCount === 1 ? '' : 's'}` : null,
                       pkg.masteryScore != null ? `mastery ${pkg.masteryScore}` : null]
            .filter(Boolean).join(' · ');
        } else {
          /* Not an error, and no longer a prompt: with the standard picker gone
             (see TYPE_CHOICES) there is nothing the admin can do about this here,
             so the card states the fact and stops short of asking. */
          row.facts = 'No imsmanifest.xml in the package';
        }
      }
      row.phase = 'ready';
    } catch (err) {
      row.phase = 'error';
      row.error = 'Could not be read';
    }
    renderRow(row);
    renderCount();
    renderFoot();
    /* Last one in the batch? In direct mode that is the signal to commit. Called
       from here rather than from `addFiles`, because `read` is async and
       `addFiles` has long since returned by the time the files are actually read. */
    maybeAutoCommit();
  }

  function removeRow(id) {
    const at = st.rows.findIndex(r => r.id === id);
    if (at === -1) { return; }
    const [row] = st.rows.splice(at, 1);
    if (row.objectUrl) { URL.revokeObjectURL(row.objectUrl); }
    render();
  }

  const readyRows = () => st.rows.filter(r => r.phase === 'ready');

  /* =========================================================================
     Render
     ========================================================================= */

  function render() {
    dom.body.innerHTML = st.rows.length ? listHtml() : emptyHtml();
    dom.body.classList.toggle('lo-panel__body--scroll', !!st.rows.length);
    renderFoot();
  }

  function emptyHtml() {
    return `
      <div class="blk-empty">
        <button type="button" class="sds-uploader" data-blk-pick>
          <span class="sds-uploader__icon">${ICON.upload}</span>
          <span class="sds-uploader__text">Drag and drop to upload or <span class="sds-uploader__link">Browse Files</span></span>
          <span class="sds-uploader__hint">MP4, MP3, PDF, PPT, DOC, XLSX, SCORM .zip — as many as you like</span>
        </button>
        <p class="blk-empty__note">
          Each file becomes one learning object. The type, format and title are read
          from the file; ${st.ctx.key === 'course'
            ? 'everything lands as a <strong>draft</strong> in this course and publishes with it.'
            : 'everything lands as a <strong>draft</strong> for you to tag and publish.'}
        </p>
      </div>`;
  }

  /* Three bands under a rule: the way to add more, then what you have, then the
     files themselves.

     The dropzone keeps its own line above the divider rather than sharing a row
     with a control that acts on the list below it — a drop target and a folder
     picker on one line read as one control with two halves. Below the rule the
     heading counts what arrived and *Folder for all* sits opposite it, which is
     where a control that writes to every row belongs: over the list, not inside
     the strip that feeds it. */
  function listHtml() {
    return `
      <div class="blk-strip">
        <button type="button" class="sds-uploader sds-uploader--strip" data-blk-pick>
          <span class="sds-uploader__icon">${ICON.upload}</span>
          <span class="sds-uploader__text">Drag and drop to upload or <span class="sds-uploader__link">Browse Files</span></span>
        </button>
      </div>
      <div class="blk-sechead">
        <h3 class="blk-sechead__title" id="blkCount">${countLabel()}</h3>
        ${folderAllHtml()}
      </div>
      <div class="blk-list" id="blkList">${st.rows.map(rowHtml).join('')}</div>`;
  }

  /* The refused files are counted here and nowhere else. It used to sit in the
     panel header, which put a warning about two rows three inches above them. */
  function countLabel() {
    const n = st.rows.length;
    const bad = st.rows.filter(r => r.phase === 'error').length;
    return [`${n} file${n === 1 ? '' : 's'} uploaded`,
            bad ? `${bad} cannot be imported` : null].filter(Boolean).join(' · ');
  }

  /* One control that answers the question every bulk drop raises: these thirty
     files are thirty rows, and they almost always belong in the same folder.
     Per-card folder still wins — this only writes into the cards. */
  function folderAllHtml() {
    if (!folderRows().length) { return ''; }
    return `
      <label class="blk-allfolder">
        <span class="blk-allfolder__label">Folder for all</span>
        ${folderSelectHtml(st.folderId, 'data-blk-allfolder', 'Folder for all files')}
      </label>`;
  }

  /**
   * The learning-object folder tree.
   *
   * **Not `LMSFolders.tree()`.** `DOM-86` is one implementation bound per page to
   * that page's own shelf: on `OBJ-01` it holds object folders, but on `CRS-03` it
   * is bound to COURSE folders. Reading it there would have listed course folders
   * in this picker and written `fld_…` ids onto learning objects — a folder id from
   * the wrong id space entirely, and silently, because nothing validates it.
   *
   * So the host says which list it means, and the fallback is the object-folder
   * seed rather than whatever the page happens to have configured.
   */
  function folderRows() {
    if (st.folders) { return st.folders(); }
    const raw = window.LMS_OBJECT_FOLDERS || [];
    /* Parent before child, so the indent reads as a tree. The seed carries `depth`
       already; this only fixes the ORDER, which the seed does not guarantee. */
    const out = [];
    const walk = parentId => raw
      .filter(f => (f.parentId || null) === parentId)
      .forEach(f => { out.push(f); walk(f.id); });
    walk(null);
    return out;
  }

  /* `GLB-23`, not a native `<select>`: the OS widget ignores every SDS token and
     cannot indent a tree. Depth is real padding on the option now, where the
     `<select>` had to fake it with non-breaking spaces. */
  function folderSelectHtml(value, attrs, ariaLabel) {
    const rows = folderRows();
    return LMSDropdown.html({
      value: value || '',
      placeholder: 'Unfiled',
      options: rows.map(f => ({ value: f.id, label: f.name, depth: f.depth || 0 })),
      attrs, ariaLabel,
    });
  }

  /* =========================================================================
     The card  ·  [Figma qQgKJmYhSgDt0UUZdRoMWW node 220-29285]
     -------------------------------------------------------------------------
     Two bands, not one row. The first band is what the FILE is — its format
     mark, its own name, and the facts read out of it — and none of that is
     editable, because none of it is a decision. The second band is what the
     OBJECT will be: labelled fields, the only things the admin actually has to
     answer.

     Cramming both into one line, which is what this was, put an unlabelled text
     input next to an unlabelled select next to a run of grey facts, and nothing
     said which of them mattered.
     ========================================================================= */
  function rowHtml(r) {
    if (r.phase === 'error') {
      /* No field band: there is no object coming, so there is nothing to name or
         file. The card collapses to its first band and says why. */
      return `
        <div class="blk-card blk-card--error" data-blk-row="${r.id}">
          <div class="blk-card__head">
            <span class="blk-card__mark blk-card__mark--warn">${ICON.warn}</span>
            <span class="blk-card__id">
              <span class="blk-card__file">${esc(r.name)}</span>
              <span class="blk-card__facts blk-card__facts--error">${esc(r.error || 'Cannot be imported')}</span>
            </span>
            <button class="blk-card__x" type="button" data-blk-remove="${r.id}"
                    aria-label="Remove ${esc(r.name)}" data-tooltip="Remove">${ICON.trash}</button>
          </div>
        </div>`;
    }
    return `
      <div class="blk-card" data-blk-row="${r.id}">
        <div class="blk-card__head">
          <span class="blk-card__mark">${markFor(r)}</span>
          <span class="blk-card__id">
            <span class="blk-card__file">${esc(r.name)}</span>
            <span class="blk-card__facts">${factsHtml(r)}</span>
          </span>
          <span class="blk-card__acts">
            <!-- Edit before Remove. It is the constructive action of the two, and it
                 is disabled until the file has been read — DOM-78 needs the source
                 the read produces, and an Edit that opened an empty panel would be
                 worse than one that waits. -->
            <button class="blk-card__x" type="button" data-blk-edit="${r.id}"
                    ${r.phase === 'reading' ? 'disabled' : ''}
                    aria-label="Edit ${esc(r.name)}"
                    data-tooltip="${r.phase === 'reading' ? 'Still reading the file' : 'Open in the authoring panel'}"
                    >${ICON.edit}</button>
            <button class="blk-card__x" type="button" data-blk-remove="${r.id}"
                    aria-label="Remove ${esc(r.name)}" data-tooltip="Remove">${ICON.trash}</button>
          </span>
        </div>
        <div class="blk-card__fields">
          <label class="blk-field">
            <span class="cf-field__label">Learning object name</span>
            <!-- Prefilled, unlike the design's empty field: deriving the title from
                 the file name is the point of the panel. The file name stays above
                 it so an edited title never loses its provenance. -->
            <input class="sds-input" type="text" value="${esc(r.title)}"
                   data-blk-title="${r.id}" placeholder="Enter here"
                   aria-label="Learning object name for ${esc(r.name)}">
          </label>
          <label class="blk-field">
            <span class="cf-field__label">Folder</span>
            ${folderSelectHtml(r.folderId, `data-blk-folder="${r.id}"`, `Folder for ${esc(r.name)}`)}
          </label>
          ${typeFieldHtml(r)}
        </div>
      </div>`;
  }

  /* Two segments, pipe-separated, exactly as the design has it: type and size.
     Nothing else.

     The read facts — page count, duration, `SCORM 1.2 · 1 SCO · mastery 70` — were
     a third segment and came out by owner call: on a stack of cards they made the
     one line that should identify a file at a glance into the longest thing on the
     card. They are still READ, and still land on the record (duration, `docPages`,
     the manifest's title); they are simply not narrated here. `r.facts` is kept in
     state for that reason — nothing about the reading changed, only its display.

     `Reading…` stays. It is a status, not a fact about the file, and the Create
     button is disabled while any card is still reading — without it that button
     reads as broken rather than waiting. */
  function factsHtml(r) {
    const parts = [TYPE_LABEL[r.objectType] || r.objectType,
                   LMSFileRead.sizeLabel(r.sizeBytes)];
    if (r.phase === 'reading') { parts.push('Reading…'); }
    return parts.map((p, i) =>
      (i ? '<span class="blk-card__sep">|</span>' : '') + esc(p)).join('');
  }

  /* A third field only where the type is genuinely ambiguous. A `.pptx` is a
     document, and a dropdown that says so is a control with one option. */
  function typeFieldHtml(r) {
    const choices = TYPE_CHOICES[r.ext];
    if (!choices) { return ''; }
    return `
      <label class="blk-field">
        <span class="cf-field__label">Standard</span>
        ${LMSDropdown.html({
          value: r.objectType,
          placeholder: 'Select',
          options: choices.map(k => ({ value: k, label: TYPE_LABEL[k] })),
          attrs: `data-blk-type="${r.id}"`,
          ariaLabel: `Standard for ${esc(r.name)}`,
        })}
      </label>`;
  }

  /* The repository's own format mark for documents, so a card here and the row it
     becomes in the table carry the same badge. Media and packages have no format
     mark in the table either — they get the type glyph. */
  function markFor(r) {
    if (r.objectType === 'document' && window.LMSLoPreview) {
      return LMSLoPreview.formatIcon(r.fileFormat || 'file', 26);
    }
    if (window.LMSLoPreview && (r.objectType === 'scorm' || r.objectType === 'xapi')) {
      return LMSLoPreview.formatIcon('pkg', 26);
    }
    const glyph = r.objectType === 'audio'
      ? '<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>'
      : '<rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-3v10l-6-3z"/>';
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg>`;
  }

  /**
   * Re-render one card's FACTS, not the whole card. See `read()` for why: a title
   * halfway through being typed must survive its neighbour finishing its read, and
   * replacing the card would also drop focus and the caret.
   */
  function renderRow(r) {
    const el = dom.body.querySelector(`[data-blk-row="${r.id}"]`);
    if (!el) { return; }
    if (r.phase === 'error') {
      const tmp = document.createElement('div');
      tmp.innerHTML = rowHtml(r).trim();
      el.replaceWith(tmp.firstElementChild);
      return;
    }
    const facts = el.querySelector('.blk-card__facts');
    if (facts) { facts.innerHTML = factsHtml(r); }
    /* The manifest can rename the object, and only when the admin has not typed
       over it — `read()` has already made that call, so this just reflects it. */
    const title = el.querySelector('[data-blk-title]');
    if (title && title.value !== r.title && document.activeElement !== title) {
      title.value = r.title;
    }
    const mark = el.querySelector('.blk-card__mark');
    if (mark) { mark.innerHTML = markFor(r); }
    /* Edit is gated on the read, and this is where the read finishes. */
    const edit = el.querySelector('[data-blk-edit]');
    if (edit) {
      edit.disabled = r.phase === 'reading';
      edit.title = r.phase === 'reading' ? 'Still reading the file' : 'Open in the authoring panel';
    }
  }

  function renderCount() {
    const el = dom.body.querySelector('#blkCount');
    if (el) { el.textContent = countLabel(); }
  }

  function renderFoot() {
    const n = readyRows().length;
    const reading = st.rows.some(r => r.phase === 'reading');
    dom.foot.innerHTML = `
      <span class="blk-foot__note">${n ? esc(st.ctx.note) : ''}</span>
      <button class="cf-btn cf-btn--secondary" type="button" data-blk-cancel>Cancel</button>
      <button class="cf-btn cf-btn--primary" type="button" data-blk-create
              ${n && !reading ? '' : 'disabled'}>
        ${n ? esc(st.ctx.cta(n)) : esc(st.ctx.ctaEmpty)}
      </button>`;
  }

  function fmtDuration(seconds) {
    const s = Math.round(seconds);
    const m = Math.floor(s / 60);
    return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
  }

  /* =========================================================================
     Handing one card to `DOM-78` and getting it back
     -------------------------------------------------------------------------
     A card is a draft that does not exist yet, and sometimes one of thirty needs
     more than a name and a folder — a description, a duration, a skill. Rather
     than make the admin create the batch and then hunt that one object down in
     the table, Edit opens the real authoring panel on it.

     The bulk panel is SUSPENDED, not closed: its rows, their typed titles and
     their folders all stay in `st`. Two overlays on screen at once would give the
     admin two things to dismiss and bury the list behind the panel that came from
     it — the same call `DOM-112` makes about its file viewer.

     Back returns to the list unchanged. Save means that one object is real now, so
     its card is gone from the list when the admin lands back on it — leaving it
     would invite creating the same object twice.
     ========================================================================= */

  /** Hide the panel without touching its state. `close()` is what discards. */
  function suspend() {
    dom.backdrop.classList.remove('is-open');
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
  }

  function resume() {
    if (!st) { return; }
    dom.backdrop.classList.add('is-open');
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    render();
  }

  /* Which row the editor is open for, or null. The panel's body holds either the
     queue or the editor, never both, so this is what tells Close which of the two
     it is dismissing. */
  let editorRow = null;

  /* The queue comes back into the body the editor was using. `render()` rewrites
     `dom.body.innerHTML`, which detaches the editor's own pane — harmless, and
     the reason the editor's listeners survive it is that they are bound to that
     pane rather than to the body it was sitting in. */
  function restoreList() {
    editorRow = null;
    dom.foot.hidden = false;
    if (!st) { return; }
    render();
  }

  function editRow(id) {
    const r = st.rows.find(x => x.id === id);
    if (!r || r.phase !== 'ready') { return; }
    if (!window.LOAuthoringPanel) { return; }

    /* IN THIS PANEL'S OWN BODY, not over it (2026-09-08).
       -----------------------------------------------------------------------
       `OBJ-02` is a page now, and a page is exactly what this row cannot use:
       the object does not exist yet — it is a `File` held in this queue — so a
       navigation would lose it. The editor mounts wherever it is given a host,
       so the host is this panel's body: the list goes away, the editor takes its
       place, and the head's Back brings the queue back. That is `DOM-112`'s
       precedent — a back button inside one panel beats stacking a second overlay
       the admin then has to close twice.

       `suspend()` is deliberately NOT called any more. It hid this panel so the
       editor could sit over it; now the editor is inside it, and hiding it would
       hide the editor. */
    editorRow = id;
    dom.foot.hidden = true;
    dom.body.classList.remove('lo-panel__body--scroll');
    dom.body.innerHTML = '';
    LOAuthoringPanel.open({
      host: dom.body,
      /* The panel's own context, not this one's: opened from inside a course it
         offers the course-only Show/Hide setting, which is the whole reason
         `DOM-78` takes a context at all. */
      type: r.objectType,
      context: st.ctx.key === 'course' ? 'course' : 'repository',
      /* A queued file is a NEW object — there is no library copy to differ from,
         so the save writes the record itself. */
      scope: 'library',
      closeOnSave: true,
      folderId: r.folderId,
      /* The file itself, so `DOM-78` runs its own attach and read rather than
         being handed a half-built source. */
      file: r.file,
      /* Whatever the card says right now, including an edit the admin made in the
         list — re-deriving it from the file name there would throw that away. */
      title: r.title,

      /* Back — and after a save, which `closeOnSave` routes here too. Either way
         the queue comes back, minus the row if it was saved. */
      onBack() { restoreList(); },

      onSave(record, status) {
        /* `DOM-78` builds the record; it is saved here rather than there because
           this panel is the one that knows the card has to go with it. */
        LMSObjectStore.save(record, { source: 'OBJ-05' });
        const at = st ? st.rows.findIndex(x => x.id === id) : -1;
        if (at !== -1) {
          const [gone] = st.rows.splice(at, 1);
          if (gone.objectUrl) { URL.revokeObjectURL(gone.objectUrl); }
        }
        /* The host refreshes its table from the store — the same callback the batch
           commit uses, because the effect on the list behind is identical. */
        if (st && st.onDone) { st.onDone([record]); }
        const emptied = st && !st.rows.length;
        /* After `DOM-78`'s own close, not during its save: it removes `is-open`
           from its panel on the way out, and re-showing this one first would put
           the two mid-transition on top of each other. */
        requestAnimationFrame(() => {
          if (emptied) { close(); } else { resume(); }
          if (window.LMSToast) {
            LMSToast.success(`“${record.title}” ${status === 'published' ? 'published' : 'added as a draft'}.`
              + (emptied ? '' : ` ${st.rows.length} file${st.rows.length === 1 ? '' : 's'} still to go.`));
          }
        });
      },
    });
  }

  /* =========================================================================
     Commit
     ========================================================================= */

  /**
   * One row becomes one object record, shaped exactly as `DOM-78` shapes one.
   *
   * Same defaults on purpose: an object created here and an object created there
   * must be the same kind of thing, or the repository holds two populations that
   * behave differently for no reason the admin can see.
   */
  function recordFor(r, i) {
    const now = new Date();
    return {
      id: `obj_bulk_${now.getTime().toString(36)}_${i}`,
      title: r.title.trim() || LMSFileRead.titleFromName(r.name) || 'Untitled',
      objectType: r.objectType,
      status: st.ctx.status,
      sourceKind: 'file',
      provider: null,
      fileFormat: r.objectType === 'document' ? r.fileFormat : null,
      durationMinutes: r.durationMinutes,
      credits: null,
      languages: ['English'],
      versionNo: 1,
      viewCount: 0,
      usedInCount: 0,
      folderId: r.folderId || null,
      /* Empty. Skills are the one thing no file carries — which is exactly why the
         repository context leaves these as drafts, and why the course context needs
         `PUBLISH_REQUIRES_SKILL` switched off to publish them at all. */
      skills: [],
      tags: [],
      owner: { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
      lastModified: now.toISOString().slice(0, 10),
      showAs: (r.objectType === 'scorm' || r.objectType === 'xapi') ? 'popup' : null,
      selected: false,
      descriptionHtml: null,
      contentHtml: null,
      autoplay: true,
      /* Only what was really read. A PDF has no pages here and says so rather than
         carrying an empty array that would render as a blank document. */
      docKind: r.objectType === 'document' ? (r.fileFormat === 'ppt' ? 'slide' : 'page') : null,
      docPages: r.docPages,
      pageCount: r.pageCount,
      /* In memory only, same as `DOM-78`: there is no server here, so the bytes
         are dropped on reload and the preview says so. */
      packageBytes: r.packageBytes,
      /* THE FILE ITSELF, for every type (2026-09-21). A `File` is a `Blob` the
         browser already holds, so carrying the reference costs nothing — and
         without it the object the admin just uploaded had no file on it at all,
         so Download refused with "its content streams from the content server"
         about a video sitting on their own laptop. `GLB-17` keeps it on the
         session-only channel beside `packageBytes`; it does not survive a
         reload, and the refusal then says THAT instead. */
      sourceFile: r.file || null,
    };
  }

  /**
   * Direct mode's trigger: every row has stopped reading, so commit.
   *
   * Waits for the LAST row rather than committing per file, so six files land as
   * one batch — which is what `onDone(records)` promises the host, and what lets
   * `CRS-03` add six adjacent outline nodes in the order they were picked.
   *
   * A batch where every file failed commits nothing and says so, because
   * `create()` returns early on no ready rows and the refusals would otherwise be
   * silent — the panel that normally displays them is not on screen here.
   */
  function maybeAutoCommit() {
    if (!st || !st.direct) { return; }
    if (st.rows.some(r => r.phase === 'reading')) { return; }
    const bad = st.rows.filter(r => r.phase === 'error');
    if (!readyRows().length) {
      if (window.LMSToast && bad.length) {
        LMSToast.error(`${bad.length} file${bad.length === 1 ? '' : 's'} could not be added: `
          + bad.map(r => `${r.name} — ${r.error}`).join('; '));
      }
      close();
      return;
    }
    if (window.LMSToast && bad.length) {
      LMSToast.error(`${bad.length} file${bad.length === 1 ? '' : 's'} skipped: `
        + bad.map(r => `${r.name} — ${r.error}`).join('; '));
    }
    create();
  }

  function create() {
    const rows = readyRows();
    if (!rows.length) { return; }
    const records = rows.map(recordFor);

    /* The gate, kept as code rather than as a comment in a doc. Off by owner call —
       see `PUBLISH_REQUIRES_SKILL`. When it comes back on, a batch that would
       publish untagged objects refuses instead of publishing them. */
    if (PUBLISH_REQUIRES_SKILL && st.ctx.status === 'published') {
      const untagged = records.filter(rec => !rec.skills.length);
      if (untagged.length) {
        if (window.LMSToast) {
          LMSToast.error(`${untagged.length} object${untagged.length === 1 ? '' : 's'} `
            + 'cannot be published without a skill. Open each one to tag it.');
        }
        return;
      }
    }

    records.forEach(rec => LMSObjectStore.save(rec, { source: 'OBJ-05' }));
    const n = records.length;
    /* The host decides what "done" means: `OBJ-01` refreshes its table, `CRS-03`
       drops every record into the outline. Neither is this panel's business. */
    if (st.onDone) { st.onDone(records); }
    const inCourse = st.ctx.key === 'course';
    close();
    if (window.LMSToast && !inCourse) {
      /* A course commit toasts from `CRS-03` instead — the thing that happened
         there is the ADD, and that surface is the one that can say so. */
      LMSToast.success(`${n} draft${n === 1 ? '' : 's'} created. Tag each one with a skill to publish it.`);
    }
  }

  /* =========================================================================
     Events — delegated once, so re-rendering never rebinds
     ========================================================================= */
  function wire() {
    /* One body, two occupants. With the editor in it, Close means "back to the
       queue" — closing the whole panel from inside the editor would discard the
       queue as well as the edit, which is two things the admin did not ask to
       lose. The editor's own discard guard runs first. */
    dom.close.addEventListener('click', () => {
      if (editorRow) { LOAuthoringPanel.requestLeave(restoreList); return; }
      close();
    });
    dom.backdrop.addEventListener('click', close);

    dom.file.addEventListener('change', e => {
      addFiles(e.target.files);
      e.target.value = '';        // so the same file can be picked twice
    });

    dom.panel.addEventListener('click', e => {
      if (e.target.closest('[data-blk-pick]')) { dom.file.click(); return; }
      const ed = e.target.closest('[data-blk-edit]');
      if (ed) { editRow(ed.dataset.blkEdit); return; }
      const rm = e.target.closest('[data-blk-remove]');
      if (rm) { removeRow(rm.dataset.blkRemove); return; }
      if (e.target.closest('[data-blk-cancel]')) { close(); return; }
      if (e.target.closest('[data-blk-create]')) { create(); return; }
    });

    /* `input`, not `change`: the footer counts rows, and a title typed but not
       blurred is still the title the admin means. */
    dom.panel.addEventListener('input', e => {
      const t = e.target.closest('[data-blk-title]');
      if (!t) { return; }
      const r = st.rows.find(x => x.id === t.dataset.blkTitle);
      if (r) { r.title = t.value; }
    });

    dom.panel.addEventListener('change', e => {
      const all = e.target.closest('[data-blk-allfolder]');
      if (all) {
        st.folderId = all.value || null;
        st.rows.forEach(r => { r.folderId = st.folderId; });
        render();
        return;
      }
      const f = e.target.closest('[data-blk-folder]');
      if (f) {
        const r = st.rows.find(x => x.id === f.dataset.blkFolder);
        if (r) { r.folderId = f.value || null; }
        return;
      }
      const t = e.target.closest('[data-blk-type]');
      if (t) {
        const r = st.rows.find(x => x.id === t.dataset.blkType);
        if (r) { r.objectType = t.value; renderRow(r); }
      }
    });

    /* Drag anywhere on the panel. The dropzone is the affordance, but nobody aims
       for it once they have seen one work — the same call `CRS-03`'s material pane
       makes. */
    const zone = () => dom.body.querySelector('.sds-uploader');
    dom.panel.addEventListener('dragover', e => {
      if (!e.dataTransfer || !e.dataTransfer.types.includes('Files')) { return; }
      e.preventDefault();
      const z = zone();
      if (z) { z.classList.add('is-dragover'); }
    });
    dom.panel.addEventListener('dragleave', e => {
      if (e.target === dom.panel || e.target === dom.body) {
        const z = zone();
        if (z) { z.classList.remove('is-dragover'); }
      }
    });
    dom.panel.addEventListener('drop', e => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) { return; }
      e.preventDefault();
      const z = zone();
      if (z) { z.classList.remove('is-dragover'); }
      addFiles(e.dataTransfer.files);
    });

    document.addEventListener('keydown', e => {
      /* `GLB-23` first. Escape with a dropdown open means "close the dropdown" —
         both handlers used to fire and the panel went with it, losing every title
         the admin had typed. The dropdown's own handler has already run by the
         time this does, so the guard reads the state before it. */
      if (e.key === 'Escape' && st && !ddWasOpen) { close(); }
      ddWasOpen = false;
    });
    /* Captured before `GLB-23`'s own bubble-phase handler clears it. */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { ddWasOpen = window.LMSDropdown ? LMSDropdown.isOpen() : false; }
    }, true);
  }

  /* =========================================================================
     Open / close
     ========================================================================= */
  function open(opts) {
    const o = opts || {};
    ensureDom();
    st = {
      rows: [], folderId: o.folderId || null, onDone: o.onDone || null,
      ctx: CONTEXTS[o.context] || CONTEXTS.repository,
      /* `() => [{ id, name, depth }]`. See `folderRows()` for why the host has to
         say, rather than this panel reading the page's `DOM-86` binding. */
      folders: typeof o.folders === 'function' ? o.folders : null,
      /* DIRECT mode. `CRS-03`'s `Upload` picks files and wants the objects in the
         outline, with no staging step to confirm — the admin picking six files
         into a course they are building has already made the decision the panel
         would ask them to make again. The panel still does all the work: read the
         files, apply the size limits, build the records, report the refusals. It
         just commits as soon as every row is read instead of waiting.

         Same module rather than a second file→record path, which would be the
         third copy of the extension map and the read limits. */
      direct: !!o.direct,
    };
    render();
    /* Files handed in, rather than dropped or picked. `addFiles` reads them
       asynchronously, so `maybeAutoCommit` waits for the last row. */
    if (o.files && o.files.length) { addFiles(o.files); }
    /* Direct mode is headless: opening the panel and closing it a moment later
       would be a flash of a form the admin never asked for. */
    if (st.direct) { return; }
    dom.backdrop.classList.add('is-open');
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    /* The close button, not the dropzone: focusing the drop target paints a focus
       ring on the one thing the admin is about to drag onto, which reads as
       already-active. `DOM-78` focuses its dialog for the same reason. */
    requestAnimationFrame(() => dom.close.focus());
  }

  function close() {
    if (!dom || !st) { return; }
    st.rows.forEach(r => { if (r.objectUrl) { URL.revokeObjectURL(r.objectUrl); } });
    st = null;
    dom.backdrop.classList.remove('is-open');
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
    dom.body.innerHTML = '';
  }

  return { open, close, isOpen: () => !!st };
})();
