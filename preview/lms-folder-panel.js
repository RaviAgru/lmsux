/* =============================================================================
   DOM-92 · Folder tree panel — shared
   -----------------------------------------------------------------------------
   Ported from Skill Admin [Figma je0rN3rj3Hxtvdd8EFxLk6 node 407-128482]
   ("Category Panel"): 313px wide, a 48px header carrying the title plus *Add* and
   a collapse control, 36px rows on a 40px pitch inset 12px from the left, an
   "All …" row at the top, and a footer card stating the depth cap.

   Replaces the toolbar dropdown on all three listing pages. A dropdown made
   switching folders a three-step gesture — open, find, pick, and the tree closed
   behind you every time. A panel keeps the whole tree on screen while you work,
   which is the point of having a tree at all.

   Depth still comes from `LMSFolders` (DOM-86) — this module renders and does not
   own the data. It reads through the same `init()` contract the host already set
   up, so a page that had the dropdown needs no new data wiring.

   Usage:
     LMSFolderPanel.init({
       mount: 'folderPanel',            // element id
       title: 'Folders',
       allLabel: 'All Courses',
       noun: 'folders',                 // plural, lower-case; the panel's own copy

       items: () => courses,            // for the total, and the "All" count
       folderKey: 'folderId',
       selected: () => selectedFolderId,
       onSelect: id => { … },           // host re-renders its own table
       onCreate: parentId => { … },     // host opens its DOM-68 modal
       onRowMenu: (id, anchorEl) => {}, // OPTIONAL — a hover kebab per row
       onToggle: collapsed => { … },    // host may re-measure
     });
     LMSFolderPanel.render();

   Nothing here touches the host's table, and the host never touches these rows.
   ============================================================================= */

window.LMSFolderPanel = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ICON = {
    /* Chevron, not a plus/minus: this expands a branch in place, which is the
       same gesture the dropdown used, so it keeps the same mark. */
    chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>',
    collapse: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
    expand: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>',
    kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    folders: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    hint: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h9M4 12h13M4 18h7"/><circle cx="19" cy="6" r="2"/><circle cx="20" cy="18" r="2"/></svg>',
  };

  let cfg = null;
  let collapsed = false;
  /* Search is part of the panel, not the toolbar: with the tree always on screen
     the filter belongs beside the thing it filters. */
  let query = '';

  function init(options) {
    cfg = Object.assign({
      mount: 'folderPanel',
      title: 'Folders',
      /* `QBK-01` mounts this panel over a CATEGORY tree, and the copy inside it
         said "folders" regardless — the search placeholder, the no-match line, the
         depth hint and the collapse/expand labels. A variant, not a fork: the tree,
         the depth cap and every interaction are unchanged, only the noun moves. */
      noun: 'folders',
      allLabel: 'All',
      /* Optional. Given a handler, every folder row grows a kebab revealed on
         hover — rename, move, delete and so on. Left unset the rows have no
         actions at all, which is how `ASM-01` and `QBK-01` stand today: this
         component does not decide that a page can edit its own tree. */
      onRowMenu: null,
      items: () => [],
      folderKey: 'folderId',
      selected: () => null,
      onSelect: () => {},
      onCreate: () => {},
      onToggle: () => {},
    }, options || {});
    bind();
  }

  const host = () => document.getElementById(cfg.mount);

  /* ---- Render ------------------------------------------------------------ */

  function render() {
    const el = host();
    if (!el || !cfg) { return; }
    el.classList.toggle('fpanel--collapsed', collapsed);

    if (collapsed) {
      /* A rail, not a hidden panel. The table gets the width back, but the way
         back in stays visible — a panel that vanishes entirely leaves no clue it
         existed, and the current folder scope would silently become invisible. */
      const sel = cfg.selected();
      el.innerHTML = `
        <button class="fpanel__rail" data-fp-toggle
                aria-label="Show ${esc(cfg.noun)}" aria-expanded="false"
                data-tooltip="${sel ? `${esc(cfg.title)} — filtered to ${esc(LMSFolders.nameOf(sel))}` : `Show ${esc(cfg.noun)}`}">
          <!-- Chevron first, folders glyph under it (owner call 2026-08-31). The
               chevron is the control — it is the only thing in this rail that does
               anything — and it now carries the same bordered box as the expanded
               head's toggle, so it reads as the button. The glyph below it just
               labels what the rail is. The dot stays with the glyph: it qualifies
               the folders, not the way back out. -->
          <span class="fpanel__rail-chev">${ICON.expand}</span>
          <span class="fpanel__rail-icon">${ICON.folders}</span>
          ${sel ? '<span class="fpanel__rail-dot" aria-hidden="true"></span>' : ''}
        </button>`;
      return;
    }

    const items = cfg.items() || [];
    LMSFolders.recount(items, cfg.folderKey);
    const selected = cfg.selected();
    const rows = LMSFolders.rowsFor(query);

    el.innerHTML = `
      <div class="fpanel__head">
        <span class="fpanel__title">${esc(cfg.title)}</span>
        <div class="fpanel__head-actions">
          <button class="fpanel__add" type="button" data-fp-create>${ICON.plus} Add</button>
          <button class="fpanel__icon-btn" type="button" data-fp-toggle
                  aria-label="Hide ${esc(cfg.noun)}" aria-expanded="true"
                  data-tooltip="Hide ${esc(cfg.noun)}">${ICON.collapse}</button>
        </div>
      </div>

      <div class="fpanel__search">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>
        <input type="text" id="fpSearch" value="${esc(query)}" autocomplete="off"
               placeholder="Search ${esc(cfg.noun)}" aria-label="Search ${esc(cfg.noun)}">
        ${query ? '<button class="fpanel__search-clear" type="button" data-fp-clear aria-label="Clear folder search">&times;</button>' : ''}
      </div>

      <div class="fpanel__tree" role="tree" aria-label="${esc(cfg.title)}">
        ${query ? '' : `
        <button class="fpanel__row${selected === null ? ' is-selected' : ''}"
                type="button" data-fp-folder="" role="treeitem" aria-selected="${selected === null}">
          <span class="fpanel__row-label">${esc(cfg.allLabel)}</span>
          <span class="fpanel__count">${items.length > 99 ? '99+' : items.length}</span>
        </button>`}
        ${rows.length ? rows.map(f => rowHtml(f, selected)).join('')
          : `<p class="fpanel__empty">No ${esc(cfg.noun)} match “${esc(query)}”</p>`}
      </div>

      <div class="fpanel__hint">
        <span class="fpanel__hint-icon">${ICON.hint}</span>
        <span>You can create up to ${LMSFolders.MAX_DEPTH} levels of ${esc(cfg.noun)}</span>
      </div>`;
  }

  function rowHtml(f, selected) {
    const parent = LMSFolders.hasChildren(f.id);
    const open = LMSFolders.expanded.has(f.id);
    /* Indent per level, and a leaf pads by the chevron's width so its label lines
       up with its siblings' rather than sitting where their chevrons are. */
    const pad = 8 + f.depth * 20;
    return `
      <button class="fpanel__row${selected === f.id ? ' is-selected' : ''}"
              type="button" data-fp-folder="${esc(f.id)}" role="treeitem"
              aria-level="${f.depth + 1}" aria-selected="${selected === f.id}"
              ${parent ? `aria-expanded="${open}"` : ''}
              style="padding-left:${pad}px">
        ${parent
          /* `data-toggle-folder` is DOM-86's contract — `LMSFolders.handleToggle`
             matches on exactly that attribute and calls `stopPropagation`, which
             is what stops an expand from also selecting. Spelling it the other way
             round silently turned every chevron into a second select target. */
          ? `<span class="fpanel__chev${open ? ' is-open' : ''}" data-toggle-folder="${esc(f.id)}"
                   role="button" tabindex="-1" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(f.name)}"
                   >${ICON.chevron}</span>`
          : '<span class="fpanel__chev fpanel__chev--leaf" aria-hidden="true"></span>'}
        <span class="fpanel__row-label">${esc(f.name)}</span>
        <span class="fpanel__count">${f.rollupCount > 99 ? '99+' : f.rollupCount}</span>
        ${/* A SPAN with a button role, not a `<button>`: the row itself is a
             button and nesting one inside another is invalid and unreliable.
             The chevron above solved this the same way, and the click handler
             stops propagation for the same reason — opening the menu must not
             also select the row. */''}
        ${cfg.onRowMenu ? `
          <span class="fpanel__kebab" data-fp-menu="${esc(f.id)}" role="button" tabindex="-1"
                aria-haspopup="menu" aria-label="Actions for ${esc(f.name)}"
                >${ICON.kebab}</span>` : ''}
      </button>`;
  }

  /* ---- Events ------------------------------------------------------------
     Delegated on the document once, so a re-render never loses its handlers. */

  let bound = false;
  function bind() {
    if (bound) { return; }
    bound = true;

    document.addEventListener('click', e => {
      const el = host();
      if (!el) { return; }

      if (e.target.closest('[data-fp-toggle]')) {
        e.stopPropagation();
        setCollapsed(!collapsed);
        return;
      }
      if (e.target.closest('[data-fp-create]')) {
        e.stopPropagation();
        // Whatever is filtered becomes the default parent — almost always where
        // the admin means to put the new folder.
        cfg.onCreate(cfg.selected());
        return;
      }
      if (e.target.closest('[data-fp-clear]')) {
        e.stopPropagation();
        query = '';
        render();
        return;
      }

      const menu = e.target.closest(`#${cfg.mount} [data-fp-menu]`);
      if (menu && cfg.onRowMenu) {
        e.stopPropagation();
        cfg.onRowMenu(menu.dataset.fpMenu, menu);
        return;
      }

      /* Expanding a branch must never also select it. LMSFolders.handleToggle
         reads `data-folder-toggle` and flips its own expansion set. */
      if (e.target.closest(`#${cfg.mount}`) && LMSFolders.handleToggle(e)) {
        render();
        return;
      }

      const row = e.target.closest(`#${cfg.mount} [data-fp-folder]`);
      if (row) {
        cfg.onSelect(row.dataset.fpFolder || null);
        render();
      }
    });

    document.addEventListener('input', e => {
      if (e.target.id !== 'fpSearch') { return; }
      query = e.target.value;
      const el = host();
      // Re-render only the tree, so the caret stays in the box.
      const tree = el.querySelector('.fpanel__tree');
      const rows = LMSFolders.rowsFor(query);
      const selected = cfg.selected();
      const items = cfg.items() || [];
      tree.innerHTML = (query ? '' : `
        <button class="fpanel__row${selected === null ? ' is-selected' : ''}"
                type="button" data-fp-folder="" role="treeitem" aria-selected="${selected === null}">
          <span class="fpanel__row-label">${esc(cfg.allLabel)}</span>
          <span class="fpanel__count">${items.length > 99 ? '99+' : items.length}</span>
        </button>`)
        + (rows.length ? rows.map(f => rowHtml(f, selected)).join('')
          : `<p class="fpanel__empty">No ${esc(cfg.noun)} match “${esc(query)}”</p>`);
      const clear = el.querySelector('[data-fp-clear]');
      if (!!query !== !!clear) { /* the clear button appeared or went */ render(); }
    });
  }

  function setCollapsed(next) {
    collapsed = !!next;
    render();
    cfg.onToggle(collapsed);
  }

  return {
    init, render, setCollapsed,
    isCollapsed: () => collapsed,
    /* The host clears the search when it clears its own filters, so the two do
       not disagree about what is on screen. */
    clearSearch: () => { query = ''; },
  };
})();
