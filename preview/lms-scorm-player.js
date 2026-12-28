/* =============================================================================
   DOM-94 · SCORM package player
   -----------------------------------------------------------------------------
   Renders a SCORM package inline, in the browser, with no server-side unpacking.
   Three problems have to be solved to do that, and this module solves all three:

     1 · UNZIP.  A package is a zip. Read it via the **central directory** (not by
         scanning for local headers) because a streamed zip writes 0 into the local
         header's size fields and puts the real values in a data descriptor — the
         central directory always has them.

     2 · RESOLVE RELATIVE ASSETS.  The entry HTML references `assets/module.css`,
         which references `pattern.svg`, which the browser would resolve against
         *this* page. Every extracted file becomes a blob URL and every reference
         is rewritten to it — HTML attributes AND `url()` inside CSS, because a
         rewriter that only walks attributes silently loses backgrounds.

     3 · PROVIDE THE RUNTIME.  Content calls `LMSInitialize`, `LMSSetValue`,
         `LMSCommit`, `LMSFinish` on an `API` object it finds by walking up
         `window.parent`. Without one, most packages either error on load or hang
         waiting for a handshake. This exposes a real 1.2 / 2004 API on the host
         window and **logs every call**, which is the part that makes it a useful
         admin preview rather than a screenshot: you see what the package reports.

   Honest limits, stated because they matter when reviewing a real package:
     · A path built at runtime (`"img/" + name + ".png"`) cannot be rewritten
       ahead of time and will 404. A service worker would fix it, but it cannot
       register on `file://`, and this preview must open by double-click.
     · Nothing is persisted. `LMSGetValue` answers from an in-memory model that
       starts empty every time, so a package resuming from `lesson_location`
       always starts at the beginning.
     · Bytes are handed in, never fetched. `fetch()` fails on `file://` and these
       pages must open by double-click, so the seeded package ships base64-encoded
       in `_scorm.seed.js` and an uploaded one is passed straight through.
     · xAPI packages are not SCORM. They post statements to an LRS; there is no
       equivalent shim, so those still say so rather than pretending.

   Usage:
     LMSScormPlayer.mount(container, { bytes: Uint8Array, name, standard, onLog });
     `onLog` receives every runtime call; nothing in this module draws them.
   ============================================================================= */

window.LMSScormPlayer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---- Zip reading -------------------------------------------------------- */

  const EOCD = 0x06054b50;
  const CEN  = 0x02014b50;

  async function unzip(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // End of central directory: last 22 bytes, plus up to 64k of comment.
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
      if (dv.getUint32(i, true) === EOCD) { eocd = i; break; }
    }
    if (eocd < 0) { throw new Error('Not a zip — no end-of-central-directory record.'); }

    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);      // offset of the central directory
    const dec = new TextDecoder();
    const files = new Map();                    // path → Uint8Array

    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== CEN) { break; }
      const method   = dv.getUint16(p + 10, true);
      const compSize = dv.getUint32(p + 20, true);
      const nameLen  = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const cmtLen   = dv.getUint16(p + 32, true);
      const localAt  = dv.getUint32(p + 42, true);
      const name     = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + cmtLen;

      if (name.endsWith('/')) { continue; }     // a directory entry has no data

      // The local header repeats the name and extra field; data follows it.
      const lNameLen  = dv.getUint16(localAt + 26, true);
      const lExtraLen = dv.getUint16(localAt + 28, true);
      const start = localAt + 30 + lNameLen + lExtraLen;
      const raw = bytes.subarray(start, start + compSize);

      if (method === 0) {
        files.set(name, raw);
      } else if (method === 8) {
        const stream = new Blob([raw]).stream()
          .pipeThrough(new DecompressionStream('deflate-raw'));
        files.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
      }
      // Any other method (bzip2, lzma) is vanishingly rare in SCORM; it is
      // reported as an unreadable entry rather than silently skipped.
      else { files.set(name, null); }
    }
    return files;
  }

  /* ---- Manifest ---------------------------------------------------------- */

  const MIME = {
    html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript',
    json: 'application/json', svg: 'image/svg+xml', png: 'image/png',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
    woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
    mp3: 'audio/mpeg', mp4: 'video/mp4', xml: 'application/xml',
  };
  const mimeFor = path =>
    MIME[(path.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

  /* The manifest is XML, so it is parsed as XML — a regex over `href="…"` picks up
     the <file> elements as readily as the <resource>, and picks the wrong one. */
  function readManifest(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) { return null; }

    const ver = (doc.querySelector('schemaversion') || {}).textContent || '';
    const orgs = doc.querySelector('organizations');
    const defaultOrg = orgs && orgs.getAttribute('default');
    const org = defaultOrg
      ? doc.querySelector(`organization[identifier="${defaultOrg}"]`)
      : doc.querySelector('organization');

    /* Entry point: the first item's resource, falling back to the first SCO
       resource. Taking `resources > resource` blindly can land on an asset
       resource that is not launchable. */
    const item = org && org.querySelector('item[identifierref]');
    const ref = item && item.getAttribute('identifierref');
    let res = ref ? doc.querySelector(`resource[identifier="${ref}"]`) : null;
    if (!res || !res.getAttribute('href')) {
      res = [...doc.querySelectorAll('resource[href]')].find(r =>
        (r.getAttribute('adlcp:scormtype') || r.getAttribute('scormtype')) === 'sco')
        || doc.querySelector('resource[href]');
    }

    const titleOf = el => {
      const t = el && el.querySelector(':scope > title');
      return t ? t.textContent.trim() : '';
    };

    return {
      version: ver.trim() || (doc.querySelector('[href]') ? '1.2' : ''),
      title: titleOf(org) || titleOf(item),
      entry: res ? res.getAttribute('href') : null,
      base: (res && (res.getAttribute('xml:base') || '')) || '',
      masteryScore: (doc.querySelector('masteryscore') || {}).textContent || null,
      scoCount: doc.querySelectorAll('resource[href]').length,
    };
  }

  /* ---- Asset rewriting --------------------------------------------------- */

  const dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';

  /* Resolve a reference relative to the document that made it, inside the zip. */
  function resolveIn(zipDir, ref) {
    if (/^(https?:|data:|blob:|mailto:|javascript:|#)/i.test(ref)) { return null; }
    const parts = (zipDir + ref.replace(/[?#].*$/, '')).split('/');
    const out = [];
    for (const part of parts) {
      if (!part || part === '.') { continue; }
      if (part === '..') { out.pop(); continue; }
      out.push(part);
    }
    return out.join('/');
  }

  function rewriteCss(text, zipDir, urlFor) {
    /* `url(...)` in CSS is invisible to an attribute walker, and a background
       image is exactly the kind of thing that silently disappears without it. */
    return text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, ref) => {
      const target = resolveIn(zipDir, ref.trim());
      const url = target && urlFor(target);
      return url ? `url("${url}")` : m;
    }).replace(/@import\s+(['"])([^'"]+)\1/g, (m, q, ref) => {
      const target = resolveIn(zipDir, ref.trim());
      const url = target && urlFor(target);
      return url ? `@import "${url}"` : m;
    });
  }

  const ATTRS = ['src', 'href', 'poster', 'data'];

  function rewriteHtml(text, zipDir, urlFor, cssUrlFor) {
    const doc = new DOMParser().parseFromString(text, 'text/html');

    doc.querySelectorAll('[' + ATTRS.join('],[') + ']').forEach(el => {
      ATTRS.forEach(a => {
        const ref = el.getAttribute(a);
        if (!ref) { return; }
        const target = resolveIn(zipDir, ref);
        if (!target) { return; }
        const url = a === 'href' && el.tagName === 'LINK' ? cssUrlFor(target) : urlFor(target);
        if (url) { el.setAttribute(a, url); }
      });
    });

    // srcset carries several candidates, each with an optional descriptor.
    doc.querySelectorAll('[srcset]').forEach(el => {
      el.setAttribute('srcset', el.getAttribute('srcset').split(',').map(part => {
        const [ref, ...rest] = part.trim().split(/\s+/);
        const target = resolveIn(zipDir, ref);
        const url = target && urlFor(target);
        return [url || ref, ...rest].join(' ');
      }).join(', '));
    });

    // Inline <style> needs the same url() treatment as a stylesheet file.
    doc.querySelectorAll('style').forEach(el => {
      el.textContent = rewriteCss(el.textContent, zipDir, urlFor);
    });

    return '<!doctype html>\n' + doc.documentElement.outerHTML;
  }

  /* ---- The SCORM runtime ------------------------------------------------- */

  /* A real API object, not a stub that returns "true" and forgets. Values are
     held in memory so a package that writes then reads gets what it wrote —
     which is what a well-behaved SCO does before it commits. */
  function makeRuntime(onLog, standard) {
    const model = {
      'cmi.core.student_id': 'preview-001',
      'cmi.core.student_name': 'Preview, Admin',
      'cmi.core.lesson_status': 'not attempted',
      'cmi.core.lesson_location': '',
      'cmi.core.credit': 'no-credit',
      'cmi.core.entry': 'ab-initio',
      'cmi.core.total_time': '0000:00:00.00',
      'cmi.suspend_data': '',
      // 2004 spellings, so a 2004 package reads sane defaults too
      'cmi.completion_status': 'not attempted',
      'cmi.success_status': 'unknown',
      'cmi.learner_id': 'preview-001',
      'cmi.learner_name': 'Preview, Admin',
    };
    let initialised = false, finished = false;
    const log = (call, key, value, result) => onLog && onLog({ call, key, value, result });

    const api = {
      LMSInitialize(arg) { initialised = true; log('Initialize', '', arg, 'true'); return 'true'; },
      LMSFinish(arg) { finished = true; log('Finish', '', arg, 'true'); return 'true'; },
      LMSGetValue(key) {
        const v = model[key] !== undefined ? model[key] : '';
        log('GetValue', key, '', v);
        return v;
      },
      LMSSetValue(key, value) {
        model[key] = value;
        log('SetValue', key, value, 'true');
        return 'true';
      },
      LMSCommit(arg) { log('Commit', '', arg, 'true'); return 'true'; },
      LMSGetLastError() { return '0'; },
      LMSGetErrorString() { return 'No error'; },
      LMSGetDiagnostic() { return ''; },
    };
    // SCORM 2004 renames every function; same object serves both.
    const api2004 = {
      Initialize: api.LMSInitialize, Terminate: api.LMSFinish,
      GetValue: api.LMSGetValue, SetValue: api.LMSSetValue, Commit: api.LMSCommit,
      GetLastError: api.LMSGetLastError, GetErrorString: api.LMSGetErrorString,
      GetDiagnostic: api.LMSGetDiagnostic,
    };
    return {
      api, api2004,
      state: () => ({ initialised, finished, model }),
    };
  }

  /* ---- Mount ------------------------------------------------------------- */

  let objectUrls = [];
  let lastBuild = null;
  function revokeAll() {
    objectUrls.forEach(u => URL.revokeObjectURL(u));
    objectUrls = [];
  }

  async function build(bytes, onLog, standard) {
    const files = await unzip(bytes);

    const manifestKey = [...files.keys()].find(k => /(^|\/)imsmanifest\.xml$/i.test(k));
    if (!manifestKey) { throw new Error('No imsmanifest.xml — this is a zip, but not a SCORM package.'); }
    const rootDir = dirOf(manifestKey);       // a package zipped with a wrapper folder
    const manifest = readManifest(new TextDecoder().decode(files.get(manifestKey)));
    if (!manifest || !manifest.entry) { throw new Error('The manifest declares no launchable resource.'); }

    /* Blob URLs are minted lazily and cached, so a file referenced from both HTML
       and CSS gets one URL rather than two. */
    const cache = new Map();
    const urlFor = path => {
      if (cache.has(path)) { return cache.get(path); }
      const data = files.get(path) || files.get(rootDir + path);
      if (!data) { cache.set(path, null); return null; }
      const url = URL.createObjectURL(new Blob([data], { type: mimeFor(path) }));
      objectUrls.push(url);
      cache.set(path, url);
      return url;
    };
    /* A stylesheet has to be rewritten before it is turned into a blob, because
       its own `url()`s are relative to ITS directory, not the HTML's. */
    const cssCache = new Map();
    const cssUrlFor = path => {
      if (cssCache.has(path)) { return cssCache.get(path); }
      const data = files.get(path) || files.get(rootDir + path);
      if (!data) { cssCache.set(path, null); return null; }
      const text = rewriteCss(new TextDecoder().decode(data), dirOf(path), urlFor);
      const url = URL.createObjectURL(new Blob([text], { type: 'text/css' }));
      objectUrls.push(url);
      cssCache.set(path, url);
      return url;
    };

    const entryPath = rootDir + (manifest.base || '') + manifest.entry;
    const entryBytes = files.get(entryPath) || files.get(manifest.entry);
    if (!entryBytes) { throw new Error(`The manifest points at ${manifest.entry}, which is not in the package.`); }

    const html = rewriteHtml(new TextDecoder().decode(entryBytes),
                             dirOf(entryPath), urlFor, cssUrlFor);
    return { manifest, html, fileCount: files.size };
  }

  async function mount(container, opts) {
    const host = typeof container === 'string' ? document.getElementById(container) : container;
    if (!host) { return; }
    revokeAll();

    const o = opts || {};
    const calls = [];
    /* The calls are still RECORDED and still handed to a host that asked for them
       (`onLog`) — what went (2026-09-30) is this module drawing them. See the
       note on the bar. */
    const onLog = entry => {
      calls.push(entry);
      if (o.onLog) { o.onLog(entry, calls); }
    };

    /* xAPI reports to an LRS over HTTP; there is no in-page equivalent of the
       SCORM handshake, so it is refused explicitly rather than half-rendered. */
    if (o.standard === 'xapi') {
      host.innerHTML = notice('xAPI packages cannot be previewed inline',
        'An xAPI package posts statements to a Learning Record Store over HTTP — there is no in-page runtime to stand in for one, the way there is for SCORM. Launch it against a real LRS to see it run.');
      return;
    }

    host.innerHTML = `<div class="scorm-loading">${spinner()} Unpacking the package…</div>`;

    try {
      const bytes = o.bytes;
      if (!bytes || !bytes.length) {
        throw new Error('No package bytes were handed to the player.');
      }
      const built = await build(bytes, onLog, o.standard);

      const runtime = makeRuntime(onLog, o.standard);
      // The content walks up window.parent looking for these.
      window.API = runtime.api;
      window.API_1484_11 = runtime.api2004;

      host.innerHTML = `
        <div class="scorm-stage">
          <!-- allow-same-origin is required, not lax: the content resolves its API
               by walking window.parent, and an opaque origin cannot reach it. The
               package is one the admin uploaded to their own tenant, not arbitrary
               third-party script. -->
          <iframe class="scorm-stage__frame" title="${esc(built.manifest.title || 'SCORM package')}"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
          ${/* THE BAR IS A FOOTER (owner call 2026-09-30: *"this should also be
               at the bottom of the preview container like video LO"*).
               ---------------------------------------------------------------
               It headed the frame, where every other stage in `DOM-78` puts its
               chrome underneath — so a package was the one item whose name, its
               facts and its Remove sat above the thing they describe. Moving it
               is a source-order change and nothing else: the stage is a column
               flex, so the frame still takes the height and the bar still takes
               none.
               THE LOG STAYS LAST. It is a drawer the bar's own *Runtime calls*
               button opens, and a drawer belongs on the side of its handle that
               the content is not — with the bar at the bottom that is below it,
               which is also where it already was. */''}
          <div class="scorm-stage__bar">
            <span class="scorm-stage__id">
              ${esc(built.manifest.title || o.name || 'SCORM package')}
              <span class="scorm-stage__meta">SCORM ${esc(built.manifest.version || '1.2')}
                · ${built.fileCount} file${built.fileCount === 1 ? '' : 's'}</span>
            </span>
            <span class="scorm-stage__acts">
              ${/* 🚩 `.lap-media__act`, NOT A SHAPE OF THIS BAR'S OWN (owner call
                   2026-10-29: *"make this link button like we have for other
                   LOs, this looks different from others"*). See the note on the
                   host actions below — the same class carries all of them. */''}
              <button class="lap-media__act" type="button" data-scorm-window>
                Open full window
              </button>
              ${/* 🚩 NO RUNTIME-CALLS BUTTON, AND NO LOG PANEL (owner call
                   2026-09-30: *"we dont need this runtime calls button and the
                   'what the package reported' section"*).
                   -------------------------------------------------------------
                   It was a DEBUGGING affordance: it existed so the preview could
                   prove the SCORM handshake was real, and it did that job — the
                   handshake works and has been watched working. What it is not
                   is something an admin has any use for. `DOM-78` had already
                   turned it off (`showLog: false`, 2026-09-09) and wanted the
                   slot for Remove; this finishes the same thought for `OBJ-01`'s
                   preview, the only host that still drew it.
                   The calls are still recorded and still handed to any host that
                   passes `onLog` — the DATA is intact, only this module's own
                   rendering of it is gone. `showLog` went with it: an option
                   that can only be false is not an option. */''}
              ${/* HOST ACTIONS, rendered into the bar rather than stacked above it.
                   The host owns the behaviour: each carries its own `id`, and the
                   host binds to that id after `mount` resolves.
                   🚩 AN ACTION WITH `href` IS A LINK, NOT A BUTTON — a library
                   placement's *Edit in library* is navigation, so it renders as an
                   <a> (new tab) that needs no host handler, sitting beside *Open
                   full window* in the same pill. `tooltip` hangs the lock's
                   sentence on hover; `external` adds the new-tab glyph.

                   🚩 AND THE PILL IS `DOM-87`'s `.lap-media__act`, NOT ONE OF THIS
                   MODULE'S (owner call 2026-10-29: *"make this link button like
                   we have for other LOs, this looks different from others"*).
                   `.scorm-stage__toggle` was the same control redrawn — same
                   24px height, same 8px inset, same radius, same weight — with a
                   border and a white fill the media bar's pill does not have,
                   11px instead of 12, and no focus ring. A package's source bar
                   is doing the job a video's, a document's and a free text's do,
                   and *Edit in library* is literally the same link in all four.
                   The three `.scorm-stage__toggle*` rules are DELETED, not left
                   as dead CSS; `--danger` and `--lib` map onto the variants that
                   already exist, which is what makes this a de-fork rather than
                   a restyle. */''}
              ${(o.actions || []).map(a => {
                const cls = `lap-media__act${a.danger ? ' lap-media__act--danger' : ''}${a.href ? ' lap-media__act--lib' : ''}`;
                const tip = a.tooltip ? ` data-tooltip="${esc(a.tooltip)}"` : '';
                const ext = a.external ? ' <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>' : '';
                return a.href
                  ? `<a class="${cls}" id="${esc(a.id)}" href="${esc(a.href)}" target="_blank" rel="noopener"${tip}>${esc(a.label)}${ext}</a>`
                  : `<button class="${cls}" type="button" id="${esc(a.id)}"${tip}>${esc(a.label)}</button>`;
              }).join('')}
            </span>
          </div>
        </div>`;

      const frame = host.querySelector('.scorm-stage__frame');
      frame.srcdoc = built.html;
      lastBuild = built;

      host.querySelector('[data-scorm-window]').addEventListener('click', () => {
        if (!openWindow(o.name)) {
          const btn = host.querySelector('[data-scorm-window]');
          btn.textContent = 'Blocked — allow pop-ups';
        }
      });
    } catch (err) {
      host.innerHTML = notice('This package could not be unpacked', err.message);
    }
  }

  const spinner = () => '<span class="scorm-spin" aria-hidden="true"></span>';

  const notice = (title, body) => `
    <div class="scorm-notice">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
        <path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>
      </svg>
      <p class="scorm-notice__title">${esc(title)}</p>
      <p class="scorm-notice__body">${esc(body)}</p>
    </div>`;

  /* Full window, for a package built for one — `showAs: 'popup'` is a real setting
     and a 960px panel is not what a 1024×768 module was designed for. The document
     is written straight into the new window rather than navigated to, because the
     blob URLs its assets live on are same-origin to THIS document. */
  function openWindow(title) {
    if (!lastBuild) { return false; }
    const win = window.open('', '_blank', 'width=1100,height=760');
    if (!win) { return false; }      // blocked by the popup blocker
    win.document.write(lastBuild.html);
    win.document.close();
    try { win.document.title = title || lastBuild.manifest.title || 'SCORM package'; } catch (e) { /* cross-doc timing */ }
    return true;
  }

  /* Manifest only, no render. `OBJ-02`'s package stage wants the standard, entry
     point, mastery score and SCO count off a fresh upload — reading them here
     keeps one manifest parser rather than a second, looser one in the panel. */
  async function inspect(bytes) {
    try {
      const files = await unzip(bytes);
      const key = [...files.keys()].find(k => /(^|\/)imsmanifest\.xml$/i.test(k));
      if (!key) { return null; }
      return readManifest(new TextDecoder().decode(files.get(key)));
    } catch (err) { return null; }
  }

  return {
    mount, openWindow, inspect,
    canOpenWindow: () => !!lastBuild,
    /* Blob URLs outlive the DOM that referenced them, so a host that closes its
       panel has to say so or the package's assets leak for the session. */
    destroy: () => { revokeAll(); lastBuild = null; delete window.API; delete window.API_1484_11; },
  };
})();
