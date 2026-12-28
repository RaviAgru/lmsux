/* ===========================================================================
   `DOM-81` — Rich text editor
   ---------------------------------------------------------------------------
   EXTRACTED FROM `lo-authoring-panel.js` (2026-10-05) so a SECOND host could
   have one. `DOM-156` (Nudge) needs two editors and the rule is *never fork a
   component* — the only honest way to give it one was to lift the shared half
   out of the 5,600-line panel that had been its only home.

   WHAT MOVED and what did not, because the split is the whole point:

     moved   markup (`html`), the toolbar definitions, which editor a toolbar
             button belongs to (`surfaceFor`), what a command DOES (`exec`),
             and how text is counted (`countWords`, `countChars`).
     stayed  every host's own persistence. `lo-authoring-panel` writes
             `st[field]` and re-derives a page's duration from its word count;
             `DOM-156` fills a draft notification. Neither is this component's
             business, and pulling them in is what would have made the
             extraction a rewrite instead of a lift.

   So a host owns three lines: render `html()`, call `exec()` when a toolbar
   button is clicked, and commit on `input`. `lo-authoring-panel`'s `commitRte`
   and `updateRteCount` are unchanged and still live there.

   IDS DERIVE FROM THE FIELD and every lookup goes through `[data-rte-surface]`
   — the constraint carried over verbatim from the original. Hardcoded ids are
   what kept one pane from holding two editors, and this panel holds two.
   =========================================================================== */
window.LMSRte = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* One toolbar definition, so no two editors in this product can drift apart.
     `page` is a VARIANT, not a fork: it adds the block-level tools a page needs
     on top of the inline set every editor gets. */
  const TOOLS = {
    blocks: `
      <button class="sds-rte__btn sds-rte__btn--wide" data-block="h2" data-tooltip="Heading" aria-label="Heading">H2</button>
      <button class="sds-rte__btn sds-rte__btn--wide" data-block="h3" data-tooltip="Subheading" aria-label="Subheading">H3</button>
      <button class="sds-rte__btn sds-rte__btn--wide" data-block="p" data-tooltip="Body text" aria-label="Body text">¶</button>
      <span class="sds-rte__sep"></span>`,
    inline: `
      <button class="sds-rte__btn" data-cmd="bold" data-tooltip="Bold" aria-label="Bold"><b>B</b></button>
      <button class="sds-rte__btn" data-cmd="italic" data-tooltip="Italic" aria-label="Italic"><i>I</i></button>
      <button class="sds-rte__btn" data-cmd="underline" data-tooltip="Underline" aria-label="Underline"><u>U</u></button>
      <span class="sds-rte__sep"></span>`,
    lists: `
      <button class="sds-rte__btn" data-cmd="insertUnorderedList" data-tooltip="Bulleted list" aria-label="Bulleted list">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="1.5" fill="currentColor" stroke="none"/></svg>
      </button>
      <button class="sds-rte__btn" data-cmd="insertOrderedList" data-tooltip="Numbered list" aria-label="Numbered list">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 6h11M10 12h11M10 18h11M3 6h2M3 12h2M3 18h2"/></svg>
      </button>
      <span class="sds-rte__sep"></span>`,
    /* Page-only: a quote, a code block and a rule are structure, and structure is
       what separates a page from a paragraph of description. */
    structure: `
      <button class="sds-rte__btn" data-block="blockquote" data-tooltip="Quote" aria-label="Quote">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 17h3l2-4V7H5v6h3zM15 17h3l2-4V7h-6v6h3z"/></svg>
      </button>
      <button class="sds-rte__btn" data-block="pre" data-tooltip="Code block" aria-label="Code block">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/></svg>
      </button>
      <button class="sds-rte__btn" data-cmd="insertHorizontalRule" data-tooltip="Divider" aria-label="Divider">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 12h18"/></svg>
      </button>
      <span class="sds-rte__sep"></span>`,
    link: `
      <button class="sds-rte__btn" data-cmd="createLink" data-tooltip="Insert link" aria-label="Insert link">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>
      </button>
      <button class="sds-rte__btn" data-cmd="removeFormat" data-tooltip="Clear formatting" aria-label="Clear formatting">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5h13v2M9 5v14M6 19h7M15 15l6 6M21 15l-6 6"/></svg>
      </button>`,
  };

  /**
   * `field` is on the surface, not inferred at the handler: the same editor
   * writes `descriptionHtml` for a video and `contentHtml` for a page, and
   * guessing from the host would silently write to the wrong one the first
   * time a host gained a second editor.
   *
   * @param {{field:string,label:string,placeholder?:string,variant?:'page',
   *          count?:boolean,minHeight?:number}} opts
   */
  function html(opts) {
    const o = opts || {};
    const page = o.variant === 'page';
    const tools = page
      ? TOOLS.blocks + TOOLS.inline + TOOLS.lists + TOOLS.structure + TOOLS.link
      : TOOLS.inline + TOOLS.lists + TOOLS.link;
    const uid = esc(o.field);
    /* The count is OPT-OUT rather than always-on. `OBJ-02` wants it — a
       description has a budget — and a nudge does not: a reminder is three
       lines and a character counter under it reads as a limit nobody set. */
    const count = o.count !== false;
    const style = o.minHeight ? ` style="min-height:${Number(o.minHeight)}px"` : '';
    return `
      <div class="sds-rte${page ? ' sds-rte--page' : ''}" id="lapRte-${uid}" data-rte="${uid}">
        <div class="sds-rte__toolbar" role="toolbar" aria-label="Formatting">${tools}</div>
        <div class="sds-rte__surface" id="lapRteSurface-${uid}" data-rte-surface
             contenteditable="true" role="textbox"
             aria-multiline="true" aria-label="${esc(o.label)}"
             data-field="${uid}"${style}
             data-placeholder="${esc(o.placeholder || '')}"></div>
        ${count ? `<div class="sds-rte__foot sds-rte__foot--count-only">
          <span data-rte-count>0 characters</span>
        </div>` : ''}
      </div>`;
  }

  /** The editor a toolbar button belongs to — never "the first one on screen". */
  function surfaceFor(el) {
    const rte = el && el.closest('.sds-rte');
    return rte ? rte.querySelector('[data-rte-surface]') : null;
  }

  /**
   * Run the command a toolbar button carries and hand back the surface it ran
   * on, so the host can commit. Returns `null` when the click was not on a
   * toolbar button, which is how a host's delegated handler decides to fall
   * through to its own cases.
   */
  function exec(target) {
    const btn = target && target.closest && target.closest('[data-cmd], [data-block]');
    if (!btn) { return null; }
    const surface = surfaceFor(btn);
    if (surface) { surface.focus(); }

    if (btn.dataset.block) {
      /* Block-level tools go through formatBlock, which is a different command
         shape from the inline ones — it takes a tag, and pressing the same tag
         again has to toggle back to a paragraph or there is no way out of a
         heading. */
      const want = btn.dataset.block;
      const current = (document.queryCommandValue('formatBlock') || '').toLowerCase();
      document.execCommand('formatBlock', false, current === want ? 'p' : want);
      return surface;
    }

    const cmd = btn.dataset.cmd;
    if (cmd === 'createLink') {
      const href = prompt('Link URL');
      if (href) { document.execCommand('createLink', false, href); }
    } else {
      document.execCommand(cmd, false, null);
    }
    return surface;
  }

  /** Words, the way the host that derives a reading time counts them. */
  function countWords(text) {
    return String(text || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function countChars(text) {
    return String(text || '').trim().length;
  }

  /** Whether an editor has anything in it — required-field validation. */
  function isEmpty(surface) {
    return !surface || !surface.textContent.trim();
  }

  /**
   * Write content INTO an editor. `contenteditable` takes its content as a
   * PROPERTY, never as markup — written into the template it would re-escape
   * itself on every repaint, which is the bug this helper exists to prevent a
   * second host from rediscovering.
   */
  function set(surface, markup) {
    if (surface) { surface.innerHTML = markup || ''; }
  }

  return { html, surfaceFor, exec, countWords, countChars, isEmpty, set, TOOLS };
})();
