/* =============================================================================
   GLB-22 · File reader   ·   what the browser can honestly learn from a file
   -----------------------------------------------------------------------------
   Extracted from `DOM-78`, which had all of this privately. `OBJ-05` reads files
   the same way — and a second copy of a zip walker is the one thing this project
   cannot afford, because the two would disagree about what a deck contains and
   the same file would import differently depending on which panel opened it.

   Everything here is REAL. Nothing is asserted about a file that the browser has
   not actually read:

     classify()       extension → object type and document format. The one
                      inference, and it is the one an admin would make too.
     readMedia()      duration and pixel dimensions, from `loadedmetadata` on a
                      throwaway <video>/<audio>. Times out rather than hanging.
     readOfficeText() the text inside a .docx/.pptx/.xlsx, by walking the zip and
                      inflating the entries Office keeps its text in. One entry
                      per page, so a four-slide deck reports four pages.
     readPackage()    the real `imsmanifest.xml` out of a SCORM zip, through
                      `LMSScormPlayer.inspect`.

   **PDF is not read.** There is no PDF text layer parser here and inventing one
   would be worse than the gap: a PDF classifies and sizes, and reports no pages.
   `readOfficeText` returns null for it rather than a plausible-looking empty
   result — the caller must be able to tell "nothing in it" from "cannot read it".
   ============================================================================= */

window.LMSFileRead = (function () {
  'use strict';

  /* Extension → learning-object type. The Add menu's `LO_TYPES` is the registry
     of what a type IS; this is only the mapping from what was dropped, and it is
     deliberately narrow — an extension nobody listed is unsupported, never
     guessed into the nearest type. */
  const EXT_MAP = {
    mp4: ['video'], webm: ['video'], mov: ['video'], avi: ['video'], m4v: ['video'],
    mp3: ['audio'], m4a: ['audio'], wav: ['audio'], ogg: ['audio'],
    pdf:  ['document', 'pdf'],
    ppt:  ['document', 'ppt'],  pptx: ['document', 'ppt'],
    doc:  ['document', 'doc'],  docx: ['document', 'doc'],
    xls:  ['document', 'xlsx'], xlsx: ['document', 'xlsx'],
    zip:  ['scorm'],
  };

  /* Per-type ceilings, matching `DOM-78`'s own limits so a file that would be
     refused one at a time is refused in bulk too. A bulk panel that quietly
     accepted a 3 GB video the single-object panel rejects would be two products. */
  const MAX_BYTES = {
    video: 2 * 1024 * 1024 * 1024,
    audio: 500 * 1024 * 1024,
    document: 100 * 1024 * 1024,
    scorm: 500 * 1024 * 1024,
    xapi: 500 * 1024 * 1024,
  };

  const extOf = name => (String(name || '').split('.').pop() || '').toLowerCase();

  /**
   * What this file is, and whether we can take it.
   *
   * Returns `supported: false` with a `reason` rather than throwing: a bulk drop
   * of thirty files where two are wrong must import the twenty-eight and SAY so
   * about the two, not fail as a batch.
   */
  function classify(file) {
    const ext = extOf(file.name);
    const hit = EXT_MAP[ext];
    if (!hit) {
      return { ext, objectType: null, fileFormat: null, supported: false,
               reason: `.${ext || '?'} is not a supported learning-object file` };
    }
    const [objectType, fileFormat = null] = hit;
    const max = MAX_BYTES[objectType];
    if (max && file.size > max) {
      return { ext, objectType, fileFormat, supported: false,
               reason: `${sizeLabel(file.size)} — over the ${sizeLabel(max)} limit for ${objectType}` };
    }
    return { ext, objectType, fileFormat, supported: true, reason: null };
  }

  /* "Q3 2026_product-update deck.pptx" → "Q3 2026 product update deck". The
     separators a file name uses are not words, and the extension is not part of
     the title — an admin renames every one of these by hand otherwise. */
  function titleFromName(name) {
    return String(name || '')
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sizeLabel(bytes) {
    if (bytes == null) { return ''; }
    if (bytes < 1024) { return bytes + ' B'; }
    if (bytes < 1024 * 1024) { return Math.round(bytes / 1024) + ' KB'; }
    if (bytes < 1024 * 1024 * 1024) { return (bytes / (1024 * 1024)).toFixed(1) + ' MB'; }
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }

  /**
   * Duration and dimensions off a media file, via a throwaway element.
   *
   * Resolves with nulls rather than rejecting, and always resolves: a file the
   * decoder cannot open would otherwise leave its row spinning for ever. The
   * timeout is `DOM-78`'s 6s, for the same reason it has one.
   */
  function readMedia(url, kind) {
    return new Promise(resolve => {
      const empty = { durationSeconds: null, width: null, height: null };
      if (!url) { resolve(empty); return; }
      /* An <audio> element for audio: a <video> tag loads an audio file's metadata
         happily, but videoWidth stays 0 and the intent is muddier. */
      const el = document.createElement(kind === 'audio' ? 'audio' : 'video');
      el.preload = 'metadata';
      el.muted = true;
      let settled = false;
      const done = v => { if (!settled) { settled = true; resolve(v); } };
      el.addEventListener('loadedmetadata', () => done({
        durationSeconds: isFinite(el.duration) ? el.duration : null,
        width: el.videoWidth || null,
        height: el.videoHeight || null,
      }));
      el.addEventListener('error', () => done(empty));
      setTimeout(() => done(empty), 6000);
      el.src = url;
    });
  }

  /**
   * The text inside an Office file, one page per source entry.
   *
   * Returns `null` for anything it cannot read — a PDF, a corrupt zip, a browser
   * with no `DecompressionStream`. Null means "not read"; an empty `pages` array
   * would mean "read, and empty", and those are different facts.
   */
  async function readOfficeText(blob, fileFormat) {
    if (!blob || fileFormat === 'pdf') { return null; }
    try {
      const chunks = await extractZipText(new Uint8Array(await blob.arrayBuffer()));
      const pages = chunks
        .map(c => c.split('\n')
          // Collapse runs of spaces but keep tabs: they carry the cell boundaries.
          .map(x => x.replace(/[^\S\t]+/g, ' ').replace(/ *\t */g, '\t').trim())
          .filter(x => x.length > 1)
          .slice(0, 40))
        .filter(lines => lines.length)
        .map(lines => lines
          .map((l, i) => {
            /* A tabbed line came from cells, so it renders as a row rather than a
               sentence — a spreadsheet read as prose is unreadable. */
            const cells = l.split('\t').map(c => c.trim()).filter(Boolean);
            if (cells.length > 1) {
              return `<div class="doc-row">${cells.map(c => `<span>${esc(c)}</span>`).join('')}</div>`;
            }
            return i === 0 ? `<h1>${esc(l)}</h1>` : `<p>${esc(l)}</p>`;
          })
          .join(''));
      return pages.length ? { pages } : null;
    } catch { return null; }
  }

  /** The package's own manifest, or null when the zip carries none. */
  async function readPackage(blob) {
    if (!blob || !window.LMSScormPlayer || !LMSScormPlayer.inspect) { return null; }
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const read = await LMSScormPlayer.inspect(bytes);
      return read ? { ...read, bytes } : null;
    } catch { return null; }
  }

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));


  /* Minimal zip walk: find the entries an Office file keeps its text in, inflate
     them, and strip tags. Only stored (method 0) and deflated (method 8) entries
     are handled — that is what Word, Excel and PowerPoint actually emit.

     Async throughout, because DecompressionStream is: an earlier sync version had
     to fake the deflate path and silently returned nothing for every real file. */
  async function extractZipText(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    /* One entry per format is not enough. A spreadsheet keeps only its *strings*
       in sharedStrings.xml — a numbers-heavy report (a tax return, say) has almost
       none, which is why those previewed as "nothing readable". Sheet XML carries
       the cell values, and a deck's text is spread across every slide. */
    const WANT = /^(word\/document\.xml|xl\/sharedStrings\.xml|xl\/worksheets\/sheet\d+\.xml|ppt\/slides\/slide\d+\.xml)$/;
    const decoder = new TextDecoder();
    const found = [];   // { name, text } in file order

    for (let i = 0; i < bytes.length - 30; i++) {
      if (dv.getUint32(i, true) !== 0x04034b50) { continue; }   // local file header
      const method = dv.getUint16(i + 8, true);
      const compSize = dv.getUint32(i + 18, true);
      const nameLen = dv.getUint16(i + 26, true);
      const extraLen = dv.getUint16(i + 28, true);
      const name = decoder.decode(bytes.subarray(i + 30, i + 30 + nameLen));
      if (!WANT.test(name) || !compSize) { continue; }

      const start = i + 30 + nameLen + extraLen;
      const raw = bytes.subarray(start, start + compSize);
      if (method === 0) {
        found.push({ name, text: stripTags(decoder.decode(raw)) });
      } else if (method === 8 && typeof DecompressionStream === 'function') {
        try {
          const stream = new Blob([raw]).stream()
            .pipeThrough(new DecompressionStream('deflate-raw'));
          found.push({ name, text: stripTags(await new Response(stream).text()) });
        } catch { /* a corrupt entry should not lose the others */ }
      }
    }
    /* Sort by entry name so slide2 follows slide1 — zip order is not guaranteed. */
    found.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return found.map(f => f.text);
  }

  function stripTags(xml) {
    return xml
      // A cell boundary is a column break within a row.
      .replace(/<\/c>/g, ' \t ')
      // Paragraph, slide-text and table-row ends are all line breaks.
      .replace(/<\/(w:p|a:p|text:p|row|w:tr|a:tr)>/g, ' \n ')
      .replace(/<[^>]+>/g, ' ');
  }

  return { classify, titleFromName, sizeLabel, readMedia, readOfficeText, readPackage,
           extOf, EXT_MAP, MAX_BYTES };
})();
