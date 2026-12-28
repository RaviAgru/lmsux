/* =============================================================================
   DOM-157 · Background upload monitor — `lms-upload-monitor.js`, `.ubg-*`
   -----------------------------------------------------------------------------
   ONE UPLOAD STATE, TWO PRESENTATIONS (owner call 2026-10-12). A batch of files
   is a single job from the moment it starts to the moment it finishes; what
   changes is where the admin is watching it from. So the job lives here, and
   both surfaces READ it:

     · the MODAL list — one row per file, while the dialog is open;
     · the BACKGROUND LINE — *4 objects uploading* beside the Add button, once
       the admin has pressed *Upload in background* and gone back to work.

   The alternative — the modal owning progress and handing it over on dismissal —
   needs the two to agree about a running job at exactly the moment one of them
   is being torn down. That is the bug this shape does not have: pressing the
   button changes which surface renders, never who owns the numbers.

   🚩 THE JOB OUTLIVES THE MODAL BY DESIGN. `runUpload` awaits file by file and
   has never cared what it reports to — it is handed a sink with `update`/`done`/
   `fail` and calls them. This adds one optional call, `item`, and existing sinks
   that do not have it are untouched (`LMSToast.progress` is still the sink for a
   drop on the table).

   THE ROW IS SDS **File Attachment** `[Figma EIr5CEfAzgj6zaOS1aDuWV 8740:37765]`,
   as it is used inside **Uploader** `[8754:6490]` — card with a 1px
   `border/neutralGrey/light2` at radius 4, 8/12 padding, the file-type mark,
   name + extension over size, a 16px action cluster on the right, and a 2px
   `bg/feedback/infoHigh` progress line along the bottom. The error variant takes
   an `errorHigh` border at 80% opacity and swaps the size line for the reason.
   🚩 THE FILE-TYPE MARK IS NOT REDRAWN HERE — `LMSLoPreview.formatIcon()` is
   already this project's transcription of the same SDS mark (`8738:36612`), with
   the graph-palette colour per format. A second one would be two marks for one
   thing, drifting the first time a format was added to either.
   ========================================================================= */
window.LMSUploadMonitor = (function () {
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  /* The job, or null when nothing is running. `items` is the whole batch from
     the first frame — a list that grows as files start would renumber itself
     under the reader, and the count in the line is the answer to *how much is
     left*, which needs the denominator up front. */
  let job = null;
  let listeners = [];

  const notify = i => { listeners.forEach(fn => { try { fn(job, i); } catch (e) { /* a dead host must not stop the others */ } }); };

  /* ---- What a row says --------------------------------------------------- */

  /* The design writes the name and its extension as two spans: the NAME
     ellipsises and the extension never does, so a long name loses its middle
     rather than its type. Split here so both surfaces do it identically. */
  function splitName(name) {
    const s = String(name || '');
    const i = s.lastIndexOf('.');
    return i > 0 ? { stem: s.slice(0, i), ext: s.slice(i) } : { stem: s, ext: '' };
  }

  /* `1.2 mb` — the design's casing, which is not this product's elsewhere; kept
     because it is the component's own and the row is the component. */
  const size = b => (!b && b !== 0) ? ''
    : b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(1)} mb`
    : `${Math.max(1, Math.round(b / 1024))} kb`;

  /* Extension → the key `LMSLoPreview.formatIcon` paints. Read off `GLB-22`'s
     own `EXT_MAP` rather than a second table: the formats this accepts and the
     marks it can draw must be the same list or a legal upload gets a blank
     page icon. */
  function formatKey(name) {
    const ext = String(name || '').split('.').pop().toLowerCase();
    const map = (window.LMSFileRead && LMSFileRead.EXT_MAP) || {};
    const hit = map[ext];
    if (!hit) { return null; }
    if (hit[1]) { return hit[1]; }            /* document → pdf · doc · ppt · xlsx */
    return hit[0] === 'video' ? 'mp4' : hit[0] === 'audio' ? 'mp3' : 'pkg';
  }

  const mark = name => (window.LMSLoPreview
    ? LMSLoPreview.formatIcon(formatKey(name), 26)
    : '');

  /* `GLB-16`'s glyph, for the hover hint on the background line. 14, to sit with
     12px text rather than with a field label. */
  const INFO_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    + 'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

  const ICON = {
    remove: '../src/assets/img/sds-icon-remove.svg',
    retry: '../src/assets/img/sds-icon-retry.svg',
    errorCircle: '../src/assets/img/sds-icon-error-circle.svg',
  };

  /* ---- One row, as File Attachment ---------------------------------------
     🚩 THE PERCENTAGE IS THE ROW'S, NOT THE BATCH'S. A single bar over *3 of 8*
     answers how far the BATCH is and leaves the admin unable to tell a stalled
     200MB video from a queue of small files moving fine. Per row, the slow one
     is visible as the slow one.
     🚩 A DONE ROW LOSES ITS BAR AND ITS ACTIONS, which is the design's first
     variant exactly: there is nothing to cancel and nothing left to watch. The
     remove × is deliberately NOT offered after the fact — it would mean deleting
     a learning object, which is `OBJ-01`'s job and not a progress list's. */
  function rowHtml(it, i, opts) {
    const o = opts || {};
    const pct = Math.max(0, Math.min(100, Math.round(it.pct || 0)));
    const st = it.state;
    const n = splitName(it.name);
    const running = st === 'uploading' || st === 'queued';
    return `
      <li class="ubg-row sds-attach sds-attach--${esc(st)}" data-ubg-row="${i}">
        <span class="sds-attach__row">
          <span class="sds-attach__file">
            <span class="sds-attach__type" aria-hidden="true">${mark(it.name)}</span>
            <span class="sds-attach__text">
              <span class="sds-attach__name">
                <span class="sds-attach__stem" data-tooltip="${esc(it.name)}">${esc(n.stem)}</span
                ><span class="sds-attach__ext">${esc(n.ext)}</span>
              </span>
              ${st === 'failed'
                ? `<span class="sds-attach__error" data-ubg-meta>
                     <img class="sds-attach__errmark" src="${ICON.errorCircle}" alt="" width="12" height="12">
                     ${esc(it.reason || 'Upload error.')}</span>`
                : `<span class="sds-attach__size" data-ubg-meta>${esc(size(it.size))}${
                     st === 'queued' ? ' · Waiting' : st === 'uploading' ? ` · ${pct}%` : ''}</span>`}
            </span>
          </span>
          ${/* 🚩 ACTIONS ARE OPT-IN AND NOTHING OPTS IN YET (2026-10-12).
               The node's row carries Cancel on an upload in flight and
               Retry + Remove on a failed one, and both were rendered here the
               moment the component was transcribed — with no handler behind
               either. A control that does nothing is worse than a missing one:
               it invites the admin to stop a 2 GB upload and then ignores them.
               Cancel needs `runUpload` to check a flag between files (the loop
               awaits one `objectFromFile` at a time, so a cancel lands on the
               NEXT file, not the running one) and Retry needs the `File` itself
               kept, which this module deliberately does not hold — it stores
               name and size so a job can outlive the picker. Both are small and
               neither is guessed at: §12.179.
               The markup stays, behind `actions: true`, so turning them on is
               wiring rather than rebuilding. */''}
          <span class="sds-attach__actions" data-ubg-actions>${
            o.actions !== true ? ''
            : st === 'failed'
              ? `<button class="sds-attach__act" type="button" data-ubg-retry="${i}" aria-label="Retry ${esc(it.name)}">
                   <img src="${ICON.retry}" alt="" width="10" height="10"></button>
                 <button class="sds-attach__act" type="button" data-ubg-remove="${i}" aria-label="Remove ${esc(it.name)}">
                   <img src="${ICON.remove}" alt="" width="10" height="10"></button>`
              : running
                ? `<button class="sds-attach__act" type="button" data-ubg-remove="${i}" aria-label="Cancel ${esc(it.name)}">
                     <img src="${ICON.remove}" alt="" width="10" height="10"></button>`
                : ''}</span>
        </span>
        ${o.bar === false ? '' : `
        <span class="sds-attach__progress" data-ubg-bar
              role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"
              aria-label="${esc(it.name)}" style="width:${running ? pct : 0}%"></span>`}
      </li>`;
  }

  const listHtml = () => !job ? ''
    : `<ul class="ubg-list">${job.items.map(rowHtml).join('')}</ul>`;

  /* ---- Patching, not repainting ------------------------------------------
     🚩 THE LIST IS PATCHED IN PLACE AND THE SPINNER IS NEVER REBUILT
     (owner-reported 2026-10-12: *"the spinner feels stuck or rerotating again
     and again"*).
     -------------------------------------------------------------------------
     It was: every `item()` call rewrote the whole surface with `innerHTML`. The
     ramp fires roughly every 90ms, so the spinner's `<svg>` was DESTROYED AND
     RECREATED ten times a second — and a CSS animation restarts from 0% on a
     fresh element. It was not a slow or stuttering rotation; it was the first
     fraction of one, over and over. The progress bars lost their `width`
     transition the same way and jumped rather than moved.
     So a render happens once per surface, and every tick after it touches only
     the three things that changed: the row's class, its meta text and its bar.
     Nothing that animates is ever replaced. */
  function patchRow(root, i) {
    if (!root || !job) { return; }
    const it = job.items[i];
    const el = root.querySelector(`[data-ubg-row="${i}"]`);
    if (!it || !el) { return; }
    const pct = Math.max(0, Math.min(100, Math.round(it.pct || 0)));
    const running = it.state === 'uploading' || it.state === 'queued';
    /* The whole row is replaced only when its STATE changes — failed grows an
       error line and a retry button, done loses its actions — which happens
       once per file rather than ten times a second. */
    if (!el.classList.contains(`sds-attach--${it.state}`)) {
      el.outerHTML = rowHtml(it, i);
      return;
    }
    const meta = el.querySelector('[data-ubg-meta]');
    if (meta) {
      meta.textContent = `${size(it.size)}${
        it.state === 'queued' ? ' · Waiting' : it.state === 'uploading' ? ` · ${pct}%` : ''}`;
    }
    const bar = el.querySelector('[data-ubg-bar]');
    if (bar) {
      bar.style.width = `${running ? pct : 0}%`;
      bar.setAttribute('aria-valuenow', String(pct));
    }
  }

  /* ---- The background line, left of Add object ---------------------------- */
  let line = null, lineHost = null;

  /* 🚩 COUNTS WHAT IS STILL MOVING, not what is in the batch. *4 objects
     uploading* on a batch of four with three already written is wrong in the one
     direction that matters — it says there is more left to wait for than there
     is. Finished rows stay in the HOVER list; they just stop being counted. */
  const pending = () => !job ? 0
    : job.items.filter(i => i.state === 'queued' || i.state === 'uploading').length;

  function headline() {
    if (!job) { return ''; }
    const d = job.items.filter(i => i.state === 'done').length;
    return `${d} of ${job.items.length} done`;
  }

  /* ---- Mounting -----------------------------------------------------------
     🚩 PLAIN TEXT, NOT A PILL (owner call 2026-10-12: *"keep this as simple text
     and not with a pill"*). It was a bordered, filled, fully-rounded chip —
     which is a CONTROL's dress, and this is a status: it cannot be pressed, and
     the only thing it does is answer a hover. Beside a filled primary it also
     read as a second button competing with the one real action in the toolbar.
     As text it says the same thing and claims nothing. */
  function mount(host) {
    lineHost = host || lineHost;
    if (!lineHost || line) { return; }
    line = document.createElement('div');
    line.className = 'ubg';
    line.innerHTML = `
      <span class="ubg-line" tabindex="0" role="status" aria-describedby="ubgPop">
        <span class="ubg-line__spin" aria-hidden="true">${
          '<svg class="ubg-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" '
          + 'stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">'
          + '<path d="M12 3a9 9 0 1 0 9 9" /></svg>'}</span>
        <span class="ubg-line__label" data-ubg-label></span>
        ${/* 🚩 THE ONLY THING SAYING THIS IS HOVERABLE (owner call 2026-10-12).
             Text with a spinner reads as a status and statuses are not usually
             worth pointing at — so the list behind it was discoverable by
             accident or not at all. `GLB-16`'s glyph is the mark this product
             already uses for *there is more here*, which is exactly the claim.
             NO `data-tooltip` of its own: the thing it promises is the card
             below, and a tooltip on the hint would cover the content it is
             advertising. `aria-hidden` for the same reason — the line is already
             `role="status"` with `aria-describedby` pointing at that card, so a
             screen reader is told about it rather than shown a dot. */''}
        <span class="ubg-line__hint lms-info-dot" aria-hidden="true">${INFO_ICON}</span>
      </span>
      <div class="ubg-pop" id="ubgPop" data-ubg-pop>
        <p class="ubg-pop__head" data-ubg-head></p>
        <div data-ubg-list></div>
      </div>`;
    lineHost.parentNode.insertBefore(line, lineHost);
    /* The one full render this surface gets. Everything after it is a patch —
       see the note on `patchRow`, which is the whole reason the spinner is
       built here and never again. */
    line.querySelector('[data-ubg-list]').innerHTML = listHtml();
    paintLine();
  }

  /* Text and head only. The spinner and the rows are left alone. */
  function paintLine() {
    if (!line) { return; }
    const n = pending();
    line.querySelector('[data-ubg-label]').textContent =
      `${n} object${n === 1 ? '' : 's'} uploading`;
    line.querySelector('[data-ubg-head]').textContent = headline();
  }

  function unmount() {
    if (line && line.parentNode) { line.parentNode.removeChild(line); }
    line = null;
  }

  /* ---- The public surface ------------------------------------------------ */

  /**
   * Open a job. `files` is `[{name, size}]` — the whole batch, in order.
   * Returns the sink `runUpload` reports to.
   */
  function begin(files, opts) {
    const o = opts || {};
    job = {
      items: (files || []).map(f => ({
        name: f.name, size: f.size, pct: 0, state: 'queued', reason: '',
      })),
      background: false,
      host: o.host || null,
    };
    notify();
    return {
      /* The batch line. Kept because `runUpload` sends it and because the toast
         sink needs it; the per-file rows are the truth here. */
      update() { /* per-item is the truth here — see `item` */ },
      item(i, patch) {
        const it = job && job.items[i];
        if (!it) { return; }
        Object.assign(it, patch);
        if (job.background && line) {
          patchRow(line.querySelector('[data-ubg-list]'), i);
          paintLine();
        }
        notify(i);
      },
      done(text) { finish(text, 'success'); },
      fail(text) { finish(text, 'error'); },
    };
  }

  /* 🚩 THE TOAST FIRES WHATEVER SURFACE WAS WATCHING (owner call: *"as soon as
     objects get uploaded, show toast on the page"*). A result that only appears
     where the upload was started is a result the admin misses exactly when they
     took the trouble to send it to the background. So this does not branch on
     `background` — the line goes, the modal closes, and the toast is the one
     thing that happens either way. */
  function finish(text, kind) {
    job = null;
    unmount();
    notify();
    if (window.LMSToast) {
      (kind === 'error' ? LMSToast.error : LMSToast.success)(text);
    }
  }

  /** Hand the running job to the background line and let the modal close. */
  function background(host) {
    if (!job) { return; }
    job.background = true;
    mount(host || job.host);
    notify();
  }

  const isRunning = () => !!job;
  const isBackground = () => !!(job && job.background);
  const onChange = fn => { listeners.push(fn); return () => { listeners = listeners.filter(f => f !== fn); }; };

  /**
   * ONE File Attachment card, for a host that is not a running job.
   *
   * 🚩 `DOM-120`'s refusal report draws its rows through THIS (owner call
   * 2026-10-12: *"use this pattern for these errors"* — the node's error
   * variant, `24933:56022`). It was a bespoke name-and-reason row that said the
   * same thing in different clothes, so a file refused BEFORE the upload and one
   * that failed DURING it looked like two unrelated kinds of problem.
   * `{ actions: false }` because a report is not a queue: there is nothing to
   * cancel and nothing to retry — the file was refused on its own facts, so a
   * retry would fail identically. The component's actions are a variant, and
   * this is the variant without them.
   */
  const attachHtml = (item, opts) => rowHtml(
    Object.assign({ state: 'failed', pct: 0 }, item), 0,
    Object.assign({ actions: false, bar: false }, opts || {}));

  return { begin, background, listHtml, headline, patchRow, attachHtml,
           isRunning, isBackground, onChange, mount, unmount };
})();
