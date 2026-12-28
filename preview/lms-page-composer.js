/* =============================================================================
   DOM-117 · Page composer   ·   the `rich_page` (HTML Content) type
   -----------------------------------------------------------------------------
   [SDS: Panel - Right 6673-138474]
   Section chooser: [Figma KHD2zivGi8L2AvAC9K0CoE node 21209-66492]

   A page builder in the Wix sense: **the page IS the editor**. There is no edit
   view and no preview view — you type on the thing the learner will read, drop a
   picture into the space where the picture goes, and add a section between two
   sections. An earlier pass split those into an Edit tab of collapsed field cards
   and a Preview tab; owner call 2026-08-31 removed the split, because a form that
   describes a layout is not a layout, and checking your work should not be a mode.

   Two views remain, and they are not two editors:

     Design   the canvas. Direct manipulation, and the only place structure is
              created — you cannot invent a layout the learner view will not honour.
     Code     the same page as HTML. Live while you work on the canvas, and
              editable: paste markup and the canvas takes it.

   **How the two stay honest.** `blocks` is the source of truth and `toHtml()` is
   a projection of it, stamped with `data-pgc-*` so `fromHtml()` can read its own
   output straight back. Round-tripping our own markup is therefore lossless.
   Markup we did NOT emit cannot be parsed into fields — nothing could — so it is
   preserved verbatim as a **Code snippet** section, which is a real section type
   with a real place in the chooser. Paste a table and you get a section holding
   that table, not a mangled approximation and not a silent drop.

   Public API
     LMSPageComposer.SECTIONS               kind → definition
     LMSPageComposer.newBlock(kind)
     LMSPageComposer.canvasHtml(blocks, o)  the editable page (Design)
     LMSPageComposer.toHtml(blocks)         the page as the learner gets it
     LMSPageComposer.fromHtml(html)         HTML → blocks, for the Code view
     LMSPageComposer.chooserHtml()          the section chooser
     LMSPageComposer.textOf / isEmpty
     LMSPageComposer.wire(root, handlers)
   ============================================================================= */

window.LMSPageComposer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const attr = v => esc(v);

  /* Prose ↔ text. A blank line is a paragraph; `innerText` gives exactly that
     back out of the canvas, so the round trip needs no parser. */
  const paras = t => String(t || '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    .map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const lines = t => String(t || '').split('\n').map(l => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);

  /* An editable hole in the page. `ph` is what shows when it is empty — a blank
     region with no prompt is indistinguishable from a finished one. */
  function ed(b, key, ph, tag, cls) {
    const v = b[key] == null ? '' : b[key];
    return `<${tag || 'div'} class="${cls || ''}${v ? '' : ' is-empty'}" contenteditable="true"
      data-pgc-edit="${attr(key)}" data-pgc-of="${attr(b.id)}" data-ph="${attr(ph || '')}"
      role="textbox">${key === 'body' || key === 'quote' ? paras(v) : esc(v)}</${tag || 'div'}>`;
  }

  function edList(b, key, ph) {
    const items = lines(b[key]);
    const tag = b.style === 'number' ? 'ol' : 'ul';
    return `<${tag} class="pg-list${items.length ? '' : ' is-empty'}" contenteditable="true"
      data-pgc-edit="${attr(key)}" data-pgc-of="${attr(b.id)}" data-ph="${attr(ph)}"
      >${items.map(l => `<li>${esc(l)}</li>`).join('') || '<li><br></li>'}</${tag}>`;
  }

  /* A media slot. Clicking it opens the picker anchored to it — the picture is
     replaced where the picture is, not in a field somewhere else. */
  function media(b, key, alt, cls) {
    const url = b[key];
    return `<button type="button" class="pg-media ${cls || ''}${url ? '' : ' is-empty'}"
      data-pgc-media="${attr(key)}" data-pgc-of="${attr(b.id)}"
      aria-label="${url ? 'Replace image' : 'Add an image'}">
      ${url ? `<img class="pg-img" src="${attr(url)}" alt="${attr(alt || '')}">`
            : `<span class="pg-media__hint">${GLYPH.image}<span>Add an image</span></span>`}
      <span class="pg-media__swap">${GLYPH.swap}</span>
    </button>`;
  }

  const GLYPH = {
    image: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-6 6"/></svg>',
    swap: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    grip: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><circle cx="6" cy="4" r="1.1"/><circle cx="10" cy="4" r="1.1"/><circle cx="6" cy="8" r="1.1"/><circle cx="10" cy="8" r="1.1"/><circle cx="6" cy="12" r="1.1"/><circle cx="10" cy="12" r="1.1"/></svg>',
    dup: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    del: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    plus: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>',
  };

  /* The chooser's thumbnails — schematic, not screenshots, exactly as the design
     draws them: white shapes on a tinted tile, so "Image and Text" is recognised
     by its shape before the label is read. 100×55, per the Figma. */
  const THUMB = {
    heading:  '<rect x="14" y="16" width="52" height="8" rx="4"/><rect x="14" y="30" width="72" height="5" rx="2.5"/>',
    text:     '<rect x="14" y="14" width="72" height="5" rx="2.5"/><rect x="14" y="25" width="72" height="5" rx="2.5"/><rect x="14" y="36" width="48" height="5" rx="2.5"/>',
    image:    '<rect x="26" y="12" width="48" height="31" rx="4"/><circle cx="38" cy="23" r="3.4" class="pg-thumb__hole"/><path d="M30 39l10-9 8 7 6-5 8 7z" class="pg-thumb__hole"/>',
    text_image:'<rect x="12" y="12" width="34" height="31" rx="4"/><rect x="54" y="18" width="34" height="6" rx="3"/><rect x="54" y="30" width="24" height="6" rx="3"/>',
    video:    '<rect x="12" y="12" width="34" height="31" rx="4"/><path d="M25 21v13l11-6.5z" class="pg-thumb__hole"/><rect x="54" y="18" width="34" height="6" rx="3"/><rect x="54" y="30" width="24" height="6" rx="3"/>',
    quote:    '<circle cx="29" cy="27" r="12"/><path d="M24 30a5 5 0 0 1 10 0z" class="pg-thumb__hole"/><circle cx="29" cy="23" r="3.6" class="pg-thumb__hole"/><rect x="50" y="19" width="38" height="6" rx="3"/><rect x="50" y="31" width="26" height="6" rx="3"/>',
    faq:      '<rect x="16" y="14" width="58" height="6" rx="3"/><circle cx="82" cy="17" r="3"/><rect x="16" y="26" width="58" height="6" rx="3"/><circle cx="82" cy="29" r="3"/><rect x="16" y="38" width="40" height="6" rx="3"/><circle cx="82" cy="41" r="3"/>',
    list:     '<circle cx="20" cy="17" r="3"/><rect x="30" y="14" width="56" height="6" rx="3"/><circle cx="20" cy="29" r="3"/><rect x="30" y="26" width="56" height="6" rx="3"/><circle cx="20" cy="41" r="3"/><rect x="30" y="38" width="38" height="6" rx="3"/>',
    callout:  '<rect x="12" y="14" width="76" height="28" rx="5"/><rect x="18" y="21" width="4" height="14" rx="2" class="pg-thumb__hole"/><rect x="28" y="22" width="42" height="4" rx="2" class="pg-thumb__hole"/><rect x="28" y="30" width="30" height="4" rx="2" class="pg-thumb__hole"/>',
    cta:      '<rect x="28" y="20" width="44" height="16" rx="8"/>',
    code:     '<path d="M38 18l-10 10 10 10M62 18l10 10-10 10" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" class="pg-thumb__stroke"/>',
    divider:  '<rect x="14" y="26" width="72" height="4" rx="2"/>',
  };
  const thumb = kind => `<span class="pg-thumb"><svg viewBox="0 0 100 55" aria-hidden="true">${
    THUMB[kind] || THUMB.text}</svg></span>`;

  /* =========================================================================
     The registry
     -------------------------------------------------------------------------
     `canvas(b)` draws the section WITH its editing holes; `render(b)` draws the
     same section for the learner. They are deliberately separate functions and
     deliberately the same markup otherwise — a section that looked different in
     the two would defeat the point of editing on the page.

     `fields` no longer builds a form; it declares which keys `fromHtml` should
     restore and what `textOf` should count.
     ========================================================================= */
  const SECTIONS = {
    heading: {
      label: 'Heading', group: 'Text', keys: ['eyebrow', 'title', 'standfirst'],
      canvas: b => `
        ${ed(b, 'eyebrow', 'Eyebrow', 'p', 'pg-eyebrow')}
        ${ed(b, 'title', 'Section heading', 'h2', 'pg-h2')}
        ${ed(b, 'standfirst', 'A line or two under the heading', 'p', 'pg-standfirst')}`,
      render: b => `
        ${b.eyebrow ? `<p class="pg-eyebrow">${esc(b.eyebrow)}</p>` : ''}
        <h2 class="pg-h2">${esc(b.title || '')}</h2>
        ${b.standfirst ? `<p class="pg-standfirst">${esc(b.standfirst)}</p>` : ''}`,
    },

    text: {
      label: 'Text', group: 'Text', keys: ['title', 'body'],
      canvas: b => `
        ${ed(b, 'title', 'Subheading', 'h3', 'pg-h3')}
        ${ed(b, 'body', 'Write the section. Leave a blank line between paragraphs.', 'div', 'pg-prose')}`,
      render: b => `
        ${b.title ? `<h3 class="pg-h3">${esc(b.title)}</h3>` : ''}
        <div class="pg-prose">${paras(b.body)}</div>`,
    },

    image: {
      label: 'Image', group: 'Media', keys: ['image', 'alt', 'caption'],
      canvas: b => `<figure class="pg-figure">${media(b, 'image', b.alt)}
        ${ed(b, 'caption', 'Caption', 'figcaption', 'pg-caption')}</figure>`,
      render: b => `<figure class="pg-figure">${imgOrHole(b.image, b.alt)}
        ${b.caption ? `<figcaption class="pg-caption">${esc(b.caption)}</figcaption>` : ''}</figure>`,
    },

    text_image: {
      label: 'Image and Text', group: 'Media', keys: ['title', 'body', 'image', 'alt', 'side'],
      canvas: b => `<div class="pg-split${b.side === 'left' ? ' pg-split--flip' : ''}">
          <div class="pg-split__text">
            ${ed(b, 'title', 'Subheading', 'h3', 'pg-h3')}
            ${ed(b, 'body', 'Write the section.', 'div', 'pg-prose')}
          </div>
          <div class="pg-split__media">${media(b, 'image', b.alt)}</div>
        </div>`,
      render: b => `<div class="pg-split${b.side === 'left' ? ' pg-split--flip' : ''}">
          <div class="pg-split__text">
            ${b.title ? `<h3 class="pg-h3">${esc(b.title)}</h3>` : ''}
            <div class="pg-prose">${paras(b.body)}</div>
          </div>
          <div class="pg-split__media">${imgOrHole(b.image, b.alt)}</div>
        </div>`,
      /* The one arrangement choice a section carries. It lives on the hover
         toolbar rather than in a form, because it is a thing you do TO the layout
         while looking at it. */
      toolbar: b => `<button type="button" class="pg-tool" data-pgc-flip="${attr(b.id)}"
        aria-label="Swap sides" data-tooltip="Swap sides">${GLYPH.swap}</button>`,
    },

    video: {
      label: 'Video and Text', group: 'Media', keys: ['title', 'body', 'url', 'poster'],
      canvas: b => `<div class="pg-split">
          <div class="pg-split__text">
            ${ed(b, 'title', 'Subheading', 'h3', 'pg-h3')}
            ${ed(b, 'body', 'What the video covers.', 'div', 'pg-prose')}
            ${ed(b, 'url', 'Paste the video URL', 'p', 'pg-videourl')}
          </div>
          <div class="pg-split__media">${videoHtml(b, true)}</div>
        </div>`,
      render: b => `<div class="pg-split">
          <div class="pg-split__text">
            ${b.title ? `<h3 class="pg-h3">${esc(b.title)}</h3>` : ''}
            <div class="pg-prose">${paras(b.body)}</div>
          </div>
          <div class="pg-split__media">${videoHtml(b, false)}</div>
        </div>`,
    },

    quote: {
      label: 'Testimonials', group: 'Media', keys: ['quote', 'name', 'role', 'avatar'],
      canvas: b => `<blockquote class="pg-quote">
          ${ed(b, 'quote', 'What they said', 'div', 'pg-quote__text')}
          <footer class="pg-quote__by">
            ${media(b, 'avatar', '', 'pg-media--avatar')}
            <span>${ed(b, 'name', 'Name', 'span', 'pg-quote__name')}
                  ${ed(b, 'role', 'Role', 'span', 'pg-quote__role')}</span>
          </footer>
        </blockquote>`,
      render: b => `<blockquote class="pg-quote">
          <div class="pg-quote__text">${paras(b.quote)}</div>
          ${(b.name || b.role) ? `<footer class="pg-quote__by">
            ${b.avatar ? `<img class="pg-quote__avatar" src="${attr(b.avatar)}" alt="">` : ''}
            <span>${b.name ? `<span class="pg-quote__name">${esc(b.name)}</span>` : ''}
                  ${b.role ? `<span class="pg-quote__role">${esc(b.role)}</span>` : ''}</span>
          </footer>` : ''}
        </blockquote>`,
    },

    faq: {
      label: 'FAQs', group: 'Text', keys: ['title', 'items'],
      /* One question and answer per line pair, separated by `|`. A nested editor
         inside a nested editor is a worse trade than one convention to learn. */
      canvas: b => `
        ${ed(b, 'title', 'Frequently asked questions', 'h3', 'pg-h3')}
        ${ed(b, 'items', 'Question | Answer — one per line', 'div', 'pg-faq-edit')}
        <div class="pg-faq">${faqRows(b.items)}</div>`,
      render: b => `
        ${b.title ? `<h3 class="pg-h3">${esc(b.title)}</h3>` : ''}
        <div class="pg-faq">${faqRows(b.items)}</div>`,
    },

    list: {
      label: 'Key points', group: 'Text', keys: ['title', 'items', 'style'],
      canvas: b => `${ed(b, 'title', 'Subheading', 'h3', 'pg-h3')}${edList(b, 'items', 'One point per line')}`,
      render: b => {
        const tag = b.style === 'number' ? 'ol' : 'ul';
        return `${b.title ? `<h3 class="pg-h3">${esc(b.title)}</h3>` : ''}
          <${tag} class="pg-list">${lines(b.items).map(l => `<li>${esc(l)}</li>`).join('')}</${tag}>`;
      },
      toolbar: b => `<button type="button" class="pg-tool" data-pgc-liststyle="${attr(b.id)}"
        aria-label="Bulleted or numbered" data-tooltip="Bulleted or numbered">${b.style === 'number' ? '1.' : '•'}</button>`,
    },

    callout: {
      label: 'Callout', group: 'Emphasis', keys: ['tone', 'title', 'body'],
      canvas: b => `<aside class="pg-callout pg-callout--${attr(b.tone || 'info')}">
          ${ed(b, 'title', 'Callout title', 'p', 'pg-callout__title')}
          ${ed(b, 'body', 'The point they should not miss.', 'div', 'pg-prose')}
        </aside>`,
      render: b => `<aside class="pg-callout pg-callout--${attr(b.tone || 'info')}">
          ${b.title ? `<p class="pg-callout__title">${esc(b.title)}</p>` : ''}
          <div class="pg-prose">${paras(b.body)}</div>
        </aside>`,
      toolbar: b => `<button type="button" class="pg-tool" data-pgc-tone="${attr(b.id)}"
        aria-label="Change tone" data-tooltip="Note · Important · Good practice">${
          b.tone === 'warning' ? '!' : b.tone === 'success' ? '✓' : 'i'}</button>`,
    },

    cta: {
      label: 'Button', group: 'Emphasis', keys: ['label', 'url', 'note'],
      canvas: b => `<div class="pg-sec--cta">
          ${ed(b, 'label', 'Button text', 'span', 'pg-cta')}
          ${ed(b, 'url', 'https://…', 'p', 'pg-cta__url')}
          ${ed(b, 'note', 'Note under the button', 'p', 'pg-cta__note')}
        </div>`,
      render: b => `<div class="pg-sec--cta">
          <a class="pg-cta" href="${attr(b.url || '#')}" target="_blank" rel="noopener noreferrer">${esc(b.label || 'Open')}</a>
          ${b.note ? `<p class="pg-cta__note">${esc(b.note)}</p>` : ''}
        </div>`,
    },

    code: {
      label: 'Code snippet', group: 'Emphasis', keys: ['html'],
      /* Also where anything `fromHtml` did not emit ends up — see the header. The
         canvas renders it live, because a snippet you cannot see is a snippet you
         cannot check. */
      canvas: b => `<div class="pg-code">
          <p class="pg-code__label">Code snippet</p>
          <textarea class="pg-code__src" data-pgc-edit="html" data-pgc-of="${attr(b.id)}"
            rows="4" placeholder="&lt;p&gt;Paste HTML here&lt;/p&gt;">${esc(b.html || '')}</textarea>
          <div class="pg-code__out">${b.html || '<span class="pg-code__empty">Nothing to render yet</span>'}</div>
        </div>`,
      render: b => b.html || '',
    },

    divider: {
      label: 'Divider', group: 'Emphasis', keys: [],
      canvas: () => '<hr class="pg-hr">',
      render: () => '<hr class="pg-hr">',
    },
  };

  function imgOrHole(url, alt) {
    return url ? `<img class="pg-img" src="${attr(url)}" alt="${attr(alt || '')}">`
               : `<div class="pg-img pg-img--empty" role="img" aria-label="No image"></div>`;
  }

  function videoHtml(b, editable) {
    const host = (() => { try { return new URL(b.url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
    const inner = `${b.poster ? `<img class="pg-img" src="${attr(b.poster)}" alt="">` : ''}
      <span class="pg-video__play">${GLYPH.play}</span>
      ${host ? `<span class="pg-video__host">${esc(host)}</span>` : ''}`;
    if (!editable) { return `<div class="pg-video">${inner}</div>`; }
    return `<button type="button" class="pg-video pg-media" data-pgc-media="poster" data-pgc-of="${attr(b.id)}"
      aria-label="Choose a poster image">${inner}<span class="pg-media__swap">${GLYPH.swap}</span></button>`;
  }

  function faqRows(items) {
    return lines(items).map(l => {
      const [q, ...rest] = l.split('|');
      return `<details class="pg-faq__row"><summary>${esc((q || '').trim())}</summary>
        <p>${esc(rest.join('|').trim())}</p></details>`;
    }).join('') || '<p class="pg-faq__empty">No questions yet.</p>';
  }

  let seq = 0;
  const uid = kind => 'pgb_' + (++seq) + '_' + kind;

  const DEFAULTS = { text_image: { side: 'right' }, list: { style: 'bullet' }, callout: { tone: 'info' } };
  function newBlock(kind) {
    if (!SECTIONS[kind]) { return null; }
    const b = { id: uid(kind), kind };
    (SECTIONS[kind].keys || []).forEach(k => { b[k] = ''; });
    return Object.assign(b, DEFAULTS[kind] || {});
  }

  /* =========================================================================
     The canvas
     ========================================================================= */

  function canvasHtml(blocks, opts) {
    const list = blocks || [];
    const o = opts || {};
    if (!list.length) {
      return `<div class="pg pg--canvas pg--empty">
        <div class="pgc-empty">
          <p class="pgc-empty__title">Start the page</p>
          <p class="pgc-empty__body">Add a section, then type straight onto it.</p>
          ${addBtnHtml(0, true)}
        </div>
      </div>`;
    }
    return `<div class="pg pg--canvas" data-pgc-canvas>
      ${list.map((b, i) => secHtml(b, i, o.selectedId)).join('')}
      ${addBtnHtml(list.length)}
    </div>`;
  }

  function secHtml(b, i, selectedId) {
    const def = SECTIONS[b.kind];
    if (!def) { return ''; }
    return `<section class="pg-sec pg-sec--${attr(b.kind)}${b.id === selectedId ? ' is-selected' : ''}"
      data-pgc-block="${attr(b.id)}" data-pgc-index="${i}">
      <div class="pg-sec__tools" contenteditable="false">
        <span class="pg-tool pg-tool--grip" draggable="true" data-pgc-drag="${attr(b.id)}"
              data-tooltip="Drag to reorder">${GLYPH.grip}</span>
        ${def.toolbar ? def.toolbar(b) : ''}
        <button type="button" class="pg-tool" data-pgc-dup="${attr(b.id)}" aria-label="Duplicate section" data-tooltip="Duplicate">${GLYPH.dup}</button>
        <button type="button" class="pg-tool pg-tool--danger" data-pgc-del="${attr(b.id)}" aria-label="Remove section" data-tooltip="Remove">${GLYPH.del}</button>
      </div>
      ${def.canvas(b)}
    </section>`;
  }

  /**
   * One always-visible, full-width Add at the FOOT of the page. Owner call
   * 2026-08-31.
   *
   * It was a hairline between every pair of sections that became a `+` on hover.
   * That put the commonest control on the page behind a hover and made the page
   * twitch as the cursor crossed it — an affordance you have to hunt for is worse
   * than one extra drag. New sections land at the end and are dragged into place,
   * which is the same gesture reordering already uses.
   */
  function addBtnHtml(index) {
    return `<button type="button" class="pgc__add-btn" data-pgc-open="${index}">
      ${GLYPH.plus} Add a section</button>`;
  }

  /* [Figma 21209-66492] — label left, schematic thumbnail right, one card per
     layout. The thumbnail is the point: you recognise "Image and Text" by its
     shape long before you read it. */
  function chooserHtml() {
    const groups = {};
    Object.keys(SECTIONS).forEach(k => {
      const g = SECTIONS[k].group || 'Other';
      (groups[g] = groups[g] || []).push(k);
    });
    return `<div class="pg-chooser__head">
        <span>Add section</span>
        <button type="button" class="pg-chooser__x" data-pgc-close aria-label="Close">${GLYPH.close}</button>
      </div>
      <div class="pg-chooser__body">${
        Object.keys(groups).map(g => `
          <p class="pg-chooser__group">${esc(g)}</p>
          ${groups[g].map(k => `
            <button type="button" class="pg-chooser__item" data-pgc-add="${k}">
              <span class="pg-chooser__label">${esc(SECTIONS[k].label)}</span>
              ${thumb(k)}
            </button>`).join('')}`).join('')}
      </div>`;
  }

  /* =========================================================================
     Projection and parsing
     ========================================================================= */

  /**
   * The learner's page.
   *
   * Stamped with `data-pgc-kind` and one `data-v-*` per field. That is what makes
   * the Code view a real round trip rather than a one-way export: `fromHtml` reads
   * its own annotations back into typed blocks, and only markup it did not write
   * has to be preserved verbatim.
   */
  function toHtml(blocks) {
    const list = (blocks || []).filter(b => SECTIONS[b.kind]);
    if (!list.length) { return ''; }
    return `<div class="pg">\n${list.map(b => {
      if (b.kind === 'code') { return `  ${b.html || ''}`; }
      const data = (SECTIONS[b.kind].keys || [])
        .map(k => ` data-v-${k}="${attr(b[k] || '')}"`).join('');
      return `  <section class="pg-sec pg-sec--${attr(b.kind)}" data-pgc-kind="${attr(b.kind)}"${data}>${
        SECTIONS[b.kind].render(b)}</section>`;
    }).join('\n')}\n</div>`;
  }

  /**
   * HTML → blocks.
   *
   * Anything carrying our own `data-pgc-kind` comes back as the typed section it
   * was. Everything else becomes a **Code snippet** block holding the markup
   * verbatim — because no parser can turn arbitrary HTML into typed fields, and
   * the two honest options are "keep it exactly" or "throw it away". It keeps it.
   */
  function fromHtml(html) {
    const host = document.createElement('div');
    host.innerHTML = String(html || '');
    const root = host.querySelector('.pg') || host;
    const out = [];
    let buffer = '';
    const flush = () => {
      const t = buffer.trim();
      buffer = '';
      if (t) { out.push(Object.assign(newBlock('code'), { html: t })); }
    };
    [...root.childNodes].forEach(n => {
      if (n.nodeType === 1 && n.hasAttribute('data-pgc-kind')) {
        const kind = n.getAttribute('data-pgc-kind');
        if (SECTIONS[kind]) {
          flush();
          const b = newBlock(kind);
          (SECTIONS[kind].keys || []).forEach(k => {
            if (n.hasAttribute('data-v-' + k)) { b[k] = n.getAttribute('data-v-' + k); }
          });
          out.push(b);
          return;
        }
      }
      buffer += n.nodeType === 1 ? n.outerHTML : (n.textContent || '');
    });
    flush();
    return out;
  }

  function textOf(blocks) {
    return (blocks || []).map(b => {
      const def = SECTIONS[b.kind];
      if (!def) { return ''; }
      if (b.kind === 'code') { return String(b.html || '').replace(/<[^>]*>/g, ' '); }
      return (def.keys || []).filter(k => !['image', 'avatar', 'poster', 'url', 'side', 'style', 'tone', 'alt'].includes(k))
        .map(k => b[k] || '').join(' ');
    }).join(' ').replace(/\s+/g, ' ').trim();
  }

  const isEmpty = blocks => !(blocks || []).length || !textOf(blocks);

  /* =========================================================================
     Events
     ========================================================================= */
  function wire(root, h) {
    const get = h.get;
    const set = next => h.set(next);
    const idx = id => get().findIndex(b => b.id === id);
    const patch = (id, k, v) => set(get().map(b => b.id === id ? { ...b, [k]: v } : b));

    root.addEventListener('click', e => {
      const open = e.target.closest('[data-pgc-open]');
      if (open) { h.openChooser(Number(open.dataset.pgcOpen), open); return; }
      if (e.target.closest('[data-pgc-close]')) { h.closeChooser(); return; }

      const add = e.target.closest('[data-pgc-add]');
      if (add) {
        const b = newBlock(add.dataset.pgcAdd);
        const at = h.chooserIndex();
        const next = get().slice();
        next.splice(at == null ? next.length : at, 0, b);
        set(next);
        h.closeChooser();
        h.rerender(b.id);
        return;
      }
      const dup = e.target.closest('[data-pgc-dup]');
      if (dup) {
        const at = idx(dup.dataset.pgcDup);
        if (at === -1) { return; }
        const copy = { ...get()[at], id: uid(get()[at].kind) };
        const next = get().slice(); next.splice(at + 1, 0, copy);
        set(next); h.rerender(copy.id); return;
      }
      const del = e.target.closest('[data-pgc-del]');
      if (del) {
        const at = idx(del.dataset.pgcDel);
        if (at === -1) { return; }
        const next = get().slice(); const [gone] = next.splice(at, 1);
        set(next); h.rerender(null);
        if (h.onRemove) { h.onRemove(gone, at); }
        return;
      }
      const flip = e.target.closest('[data-pgc-flip]');
      if (flip) {
        const b = get()[idx(flip.dataset.pgcFlip)];
        patch(b.id, 'side', b.side === 'left' ? 'right' : 'left'); h.rerender(b.id); return;
      }
      const ls = e.target.closest('[data-pgc-liststyle]');
      if (ls) {
        const b = get()[idx(ls.dataset.pgcListstyle)];
        patch(b.id, 'style', b.style === 'number' ? 'bullet' : 'number'); h.rerender(b.id); return;
      }
      const tone = e.target.closest('[data-pgc-tone]');
      if (tone) {
        const b = get()[idx(tone.dataset.pgcTone)];
        const order = ['info', 'warning', 'success'];
        patch(b.id, 'tone', order[(order.indexOf(b.tone || 'info') + 1) % 3]); h.rerender(b.id); return;
      }
      const m = e.target.closest('[data-pgc-media]');
      if (m) { e.preventDefault(); h.openMedia(m.dataset.pgcOf, m.dataset.pgcMedia, m); return; }

      const sec = e.target.closest('[data-pgc-block]');
      if (sec && h.select) { h.select(sec.dataset.pgcBlock); }
    });

    /* Typing on the page. `innerText` rather than `innerHTML`: the fields are text
       and the section owns its own markup — reading HTML back would let a paste
       smuggle structure into a field that has no way to render it. */
    root.addEventListener('input', e => {
      const el = e.target.closest('[data-pgc-edit]');
      if (!el) { return; }
      /* `textContent`, not `innerText`, for single-line fields: `innerText` returns
         what is RENDERED, so the eyebrow's `text-transform: uppercase` was being
         typed back into the record and a heading became permanently shouted after
         one blur. Multi-line fields still need `innerText` — it is the only one
         that gives the line breaks back. */
      const v = el.tagName === 'TEXTAREA' ? el.value
        : el.dataset.pgcMultiline ? el.innerText.replace(/\u00a0/g, ' ')
        : el.textContent.replace(/\u00a0/g, ' ').trim();
      patch(el.dataset.pgcOf, el.dataset.pgcEdit, v);
      el.classList.toggle('is-empty', !v.trim());
      if (h.onEdit) { h.onEdit(); }
    });

    /* Some sections show DERIVED output next to the field that feeds it — the FAQ
       accordion, the video's host label, a code snippet's render. Those cannot
       update on every keystroke (the re-render would take the caret), so they
       refresh when the caret leaves. Only these kinds, and only on the way out:
       re-rendering every blur would fight the toolbar clicks that cause it. */
    const DERIVED = { faq: true, video: true, code: true };
    root.addEventListener('focusout', e => {
      const el = e.target.closest('[data-pgc-edit]');
      if (!el) { return; }
      const b = get().find(x => x.id === el.dataset.pgcOf);
      if (!b || !DERIVED[b.kind]) { return; }
      setTimeout(() => {
        /* Still the same page, and focus has genuinely left this field. */
        if (document.activeElement !== el) { h.rerender(b.id); }
      }, 0);
    });

    /* Paste as text, for the same reason. */
    root.addEventListener('paste', e => {
      const el = e.target.closest('[contenteditable][data-pgc-edit]');
      if (!el) { return; }
      e.preventDefault();
      const t = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, t);
    });

    /* ---- Drag to reorder, from the grip only — the rest of a section is text
       you are trying to select. Midpoint test, as `DOM-97`. ------------------ */
    let dragId = null;
    root.addEventListener('dragstart', e => {
      const grip = e.target.closest('[data-pgc-drag]');
      if (!grip) { return; }
      dragId = grip.dataset.pgcDrag;
      const sec = root.querySelector(`[data-pgc-block="${dragId}"]`);
      if (sec) { sec.classList.add('is-dragging'); }
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', dragId); } catch {}
    });
    root.addEventListener('dragend', () => {
      dragId = null;
      root.querySelectorAll('.pg-sec').forEach(s =>
        s.classList.remove('is-dragging', 'is-over-top', 'is-over-bottom'));
    });
    root.addEventListener('dragover', e => {
      if (!dragId) { return; }
      e.preventDefault();
      const sec = e.target.closest('[data-pgc-block]');
      root.querySelectorAll('.pg-sec').forEach(s => s.classList.remove('is-over-top', 'is-over-bottom'));
      if (!sec || sec.dataset.pgcBlock === dragId) { return; }
      const r = sec.getBoundingClientRect();
      sec.classList.add(e.clientY < r.top + r.height / 2 ? 'is-over-top' : 'is-over-bottom');
    });
    root.addEventListener('drop', e => {
      if (!dragId) { return; }
      e.preventDefault();
      const sec = e.target.closest('[data-pgc-block]');
      if (!sec || sec.dataset.pgcBlock === dragId) { return; }
      const from = idx(dragId);
      const over = idx(sec.dataset.pgcBlock);
      const r = sec.getBoundingClientRect();
      const after = e.clientY >= r.top + r.height / 2;
      const next = get().slice();
      const [moved] = next.splice(from, 1);
      let to = over + (after ? 1 : 0);
      if (from < to) { to -= 1; }
      next.splice(to, 0, moved);
      set(next);
      h.rerender(dragId);
    });
  }

  return { SECTIONS, newBlock, canvasHtml, chooserHtml, toHtml, fromHtml, textOf, isEmpty, wire, thumb };
})();
