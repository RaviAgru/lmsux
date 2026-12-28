/* GLB-29 · Move to folder  (was `DOM-121`, on `OBJ-01` only)
   ============================================================================
   Extracted 2026-09-07, when `ASM-01`'s folder rows and assessment rows both
   needed the same dialog. Three call sites on a second page is not a case for
   copying 250 lines — it is what the no-fork rule exists to prevent — and the
   shared folder shelf (`GLB-28`) makes a divergence here worse than untidy: two
   dialogs enforcing two readings of the depth limit against ONE tree would let
   a move be legal on the assessments page and illegal on the objects page.

   WHAT MOVED AND WHAT DID NOT
   ---------------------------------------------------------------------------
   All of the behaviour, unchanged: browse one level at a time, whole-tree
   search, create-a-folder-in-place, and the legality rules. The host keeps the
   two things that are genuinely its own — **what it means to move** (an object
   writes `folderId` to `LMSObjectStore`, an assessment writes to its own store,
   a folder gets reparented and its subtree's depths recomputed) and **the toast
   that reports it**, because only the host knows what it wrote.

   The tree itself is not in the contract. `LMSFolders` is already configured
   per page with a live `get`/`set` over that page's array, so this module asks
   `LMSFolders` and cannot be pointed at a different tree than the page it is
   running on. That is also why `folderPath` and `subtreeHeight`, which were
   host functions, live here now: they are arithmetic over `LMSFolders`, and two
   copies of them was how "too deep" came to have two answers.

   IT OWNS ITS OWN DOM. The markup used to sit in `learning-objects.html`;
   copying it into `assessments.html` would have been the same fork in a
   different language, and these preview pages have no partials. So the module
   builds its blanket and modal once, on first open, appended to `<body>` —
   which is where an overlay has to be anyway (§16: overlay panels are siblings
   of the page shell, not descendants, or a delegated handler bound to the shell
   never sees them).

   Usage:
     LMSMoveTo.open({
       ids: ['obj_1', 'obj_2'],        // items being moved…
       folderId: 'lof_005',            // …OR one folder. Not both.
       rootLabel: 'All Objects',
       noun: 'objects',                // plural, for the "Move 3 objects" title
       itemFolderId: id => ...,        // where that item sits today
       onMoveItems: (ids, targetId, whereLabel) => {},
       onMoveFolder: (folder, targetId, whereLabel) => {},
       onTreeChange: () => {},         // a folder was created in the dialog
     });
*/
window.LMSMoveTo = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const FOLDER_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  /* A chevron, not a tick. The rows do not RECORD a choice — they go somewhere —
     and a tick on a row that navigates promises the click will select. */
  const CHEVRON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>';
  const TICK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6"/></svg>';
  /* A space is a container, not a folder — the listing's own space icon, so the
     row in this dialog and the row in `SPC-01` are the same thing. */
  const SPACE_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/></svg>';
  const SEARCH_ICON = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"'
    + ' stroke-width="1.5"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>';

  /* 'folders' (the original) or 'spaces'. A SECOND MODE, not a second dialog
     (owner call 2026-09-09: *"move to now becomes a space selector rather than
     folder selector"*): the action is the same one in the same kebab slot, and
     what changed underneath it is where a record LIVES — a space, since spaces
     became the access container. Two dialogs called Move to, one per destination
     kind, is the fork this component exists to prevent. */
  let mode = 'folders';
  let cfg = null;
  let ids = [];
  let folder = null;      // the folder being moved, or null
  let target = null;      // where you are STANDING; null = root
  let creating = false;
  let query = '';
  let dom = null;

  const $ = id => document.getElementById(id);
  const toast = (msg, opts) => { if (window.LMSToast) { LMSToast.show(msg, opts); } };
  const rootLabel = () => (cfg && cfg.rootLabel) || 'All folders';

  /* ---- tree arithmetic, previously duplicated per page -------------------- */

  /** Root-first ancestry, the folder itself last. */
  function folderPath(id) {
    const out = [];
    let cur = id ? LMSFolders.byId(id) : null;
    while (cur) { out.unshift(cur); cur = cur.parentId ? LMSFolders.byId(cur.parentId) : null; }
    return out;
  }

  /** How many levels live BELOW a folder. A folder with children cannot be
      moved as deep as a leaf one — its whole subtree still has to fit. */
  function subtreeHeight(id) {
    const kids = treeAll().filter(f => f.parentId === id);
    return kids.length ? 1 + Math.max.apply(null, kids.map(k => subtreeHeight(k.id))) : 0;
  }

  /** EVERY folder, not the visible ones. `rowsFor('')` returns `visibleTree()`,
      which omits collapsed branches — a destination you cannot see is still a
      destination, so this reads the flat array through `LMSFolders.all`. */
  function treeAll() {
    return (LMSFolders.all ? LMSFolders.all() : []).slice();
  }

  /** Why this destination will not work, or null. Only meaningful for a folder
      move: an item can go anywhere that exists. */
  function illegal(targetId) {
    if (!folder) { return null; }
    if (targetId === folder.id) { return 'Itself'; }
    if (LMSFolders.subtreeIds(folder.id).has(targetId)) { return 'Inside itself'; }
    if ((folder.parentId || null) === (targetId || null)) { return 'Already here'; }
    const t = targetId ? LMSFolders.byId(targetId) : null;
    const newDepth = t ? t.depth + 1 : 0;
    if (newDepth + subtreeHeight(folder.id) >= LMSFolders.MAX_DEPTH) { return 'Too deep'; }
    return null;
  }

  /* ---- the dialog's own DOM, built once ---------------------------------- */

  function ensureDom() {
    if (dom) { return dom; }
    const blanket = document.createElement('div');
    blanket.className = 'cf-blanket';
    blanket.id = 'mfBlanket';
    blanket.hidden = true;

    const modal = document.createElement('div');
    modal.className = 'cf-modal cf-modal--browse';
    modal.id = 'mfModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'mfTitle');
    modal.hidden = true;
    /* The markup `learning-objects.html` carried, class for class — `.cf-modal__header`
       and `.cf-modal__footer .mf-foot` are the registered names, and `.mf-foot`
       already lays the footer out, so no spacer element is wanted. Create on the
       left, the commit on the right, and no Cancel: the header carries a close
       and two ways out of one dialog is one too many (owner call 2026-08-31). */
    modal.innerHTML = `
      <header class="cf-modal__header">
        <h2 class="cf-modal__title" id="mfTitle">Move to Folder</h2>
        <button class="cf-modal__close" type="button" id="mfClose" aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
        </button>
      </header>
      <div class="cf-modal__body mf-browse" id="mfBody"></div>
      <footer class="cf-modal__footer mf-foot">
        <button class="mf-newbtn" type="button" id="mfNewOpen">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5h5"/></svg>
          New folder
        </button>
        <button class="cf-btn cf-btn--primary" type="button" id="mfMove">Move here</button>
      </footer>`;

    document.body.appendChild(blanket);
    document.body.appendChild(modal);
    dom = { blanket, modal };
    bind();
    return dom;
  }

  /* ---- render ------------------------------------------------------------- */

  /**
   * ONE LEVEL AT A TIME, the way OneDrive does it (owner call 2026-09-02).
   *
   * `target` does not mean "the row I ticked"; it means **where I am standing**.
   * The body shows a crumb trail and the folders inside the current one; a row
   * walks in, the crumb walks back out, and *Move here* commits to wherever you
   * have got to. Nothing is indented because only one level is ever on screen.
   */
  function render() {
    if (mode === 'spaces') { return renderSpaces(); }
    const here = target ? LMSFolders.byId(target) : null;
    const path = target ? folderPath(target) : [];

    /* The folder being moved is OMITTED, not listed and disabled — the title
       already says which folder this is about, so the one missing row is the one
       the header names. Dropping it also removes any need to guard its
       descendants: they were only reachable by walking through it. */
    const hide = folder ? folder.id : null;
    const kids = treeAll()
      .filter(f => (f.parentId || null) === (target || null) && f.id !== hide)
      .sort((a, b) => a.name.localeCompare(b.name));

    const crumbs = [{ id: null, name: rootLabel() }]
      .concat(path.map(f => ({ id: f.id, name: f.name })));
    const crumbHtml = crumbs.map((c, i) => {
      const last = i === crumbs.length - 1;
      return (i ? '<span class="mf-crumb__sep" aria-hidden="true">/</span>' : '')
        + (last
          ? `<span class="mf-crumb__here" aria-current="true">${esc(c.name)}</span>`
          : `<button type="button" class="mf-crumb__link" data-mf-go="${c.id == null ? '' : esc(c.id)}">${esc(c.name)}</button>`);
    }).join('');

    const rowHtml = f => {
      const n = treeAll().filter(x => (x.parentId || null) === f.id).length;
      return `
        <button type="button" class="mf-row" data-mf-go="${esc(f.id)}">
          <span class="mf-row__icon">${FOLDER_ICON}</span>
          <span class="mf-row__name">${esc(f.name)}</span>
          ${n ? `<span class="mf-row__count">${n}</span>` : ''}
          <span class="mf-row__go" aria-hidden="true">${CHEVRON}</span>
        </button>`;
    };

    /* Room for a new folder here — and, when a folder is being moved, room for
       its whole subtree inside that new folder too. */
    const need = folder ? 1 + subtreeHeight(folder.id) : 0;
    const canCreate = (!here || (here.depth + 1) < LMSFolders.MAX_DEPTH)
                   && ((here ? here.depth + 1 : 0) + need) < LMSFolders.MAX_DEPTH;
    const where = here ? here.name : rootLabel();

    /* Whole-tree search — a search that only looks where you already are
       answers a question nobody asked. A hit shows its PATH, because two
       folders can share a name and the path is what tells them apart. */
    const q = query.trim().toLowerCase();
    const blocked = new Set();
    if (folder) {
      blocked.add(folder.id);
      LMSFolders.subtreeIds(folder.id).forEach(id => blocked.add(id));
    }
    const hits = q
      ? treeAll()
          .filter(f => !blocked.has(f.id) && f.name.toLowerCase().indexOf(q) >= 0)
          .sort((a, b) => a.name.localeCompare(b.name))
          .slice(0, 12)
      : [];

    const hitHtml = f => {
      const trail = folderPath(f.id).slice(0, -1).map(x => x.name).join(' / ');
      return `
        <button type="button" class="mf-row mf-row--hit" data-mf-go="${esc(f.id)}">
          <span class="mf-row__icon">${FOLDER_ICON}</span>
          <span class="mf-row__text">
            <span class="mf-row__name">${esc(f.name)}</span>
            <span class="mf-row__path">${esc(trail || rootLabel())}</span>
          </span>
          <span class="mf-row__go" aria-hidden="true">${CHEVRON}</span>
        </button>`;
    };

    $('mfBody').innerHTML = `
      <div class="mf-search">
        <span class="mf-search__icon" aria-hidden="true">${SEARCH_ICON}</span>
        <input class="sds-input mf-search__input" id="mfSearch" type="search" autocomplete="off"
               placeholder="Search folders" value="${esc(query)}" aria-label="Search folders">
      </div>
      ${q
        ? (hits.length
            ? `<div class="mf-list">${hits.map(hitHtml).join('')}</div>`
            : `<p class="mf-empty">No folder matches “${esc(query)}”.</p>`)
        : `<nav class="mf-crumb" aria-label="Folder path">${crumbHtml}</nav>
           ${kids.length
             ? `<div class="mf-list">${kids.map(rowHtml).join('')}</div>`
             : `<p class="mf-empty">No folders in ${esc(where)}.${
                  canCreate ? ' Move here, or create one below.' : ' Move here.'}</p>`}`}
      ${creating && canCreate
        ? `<div class="mf-new">
             <label class="cf-field__label" for="mfNewName">New folder in ${esc(where)}</label>
             <div class="mf-new__row">
               <input class="sds-input" id="mfNewName" type="text" placeholder="Folder name" autocomplete="off">
               <button class="cf-btn cf-btn--primary" type="button" id="mfNewSave">Create</button>
             </div>
             <p class="mf-new__hint" id="mfNewHint">Up to ${LMSFolders.MAX_DEPTH} levels of folders.</p>
           </div>`
        : ''}
      ${!canCreate
        ? `<p class="mf-cap">“${esc(where)}” is at the ${LMSFolders.MAX_DEPTH}-level limit — it cannot hold another folder.</p>`
        : ''}`;

    /* Both footer controls stay PRESSABLE. Owner call 2026-09-07: disabled
       buttons are not a pattern in this system — they were `disabled` here, at
       the depth cap and on an illegal destination, and a dead button is a
       question the interface refuses to answer. Each now explains itself in a
       toast, and the tooltip (`data-tooltip`, GLB-16) still carries the reason on hover. */
    $('mfNewOpen').dataset.tooltip = canCreate
      ? `Create a folder in ${where}`
      : `“${where}” is at the ${LMSFolders.MAX_DEPTH}-level limit`;
    if (creating) { requestAnimationFrame(() => { const b = $('mfNewName'); if (b) { b.focus(); } }); }

    const btn = $('mfMove');
    btn.textContent = 'Move here';
    btn.dataset.tooltip = whyNot() ? `${whyNot()} — ${where}` : `Move to ${where}`;

    /* Truncated labels get their full text on hover (`GLB-16`). After the write,
       because a width cannot be measured before the paint that produced it. */
    if (window.LMSTooltip && LMSTooltip.markTruncated) {
      LMSTooltip.markTruncated($('mfBody'), '.mf-crumb__link, .mf-crumb__here, .mf-row__name, .mf-row__path');
    }
  }

  /**
   * The spaces view.
   *
   * 🚩 **A DROPDOWN, NOT A LIST** (owner call 2026-11-12: *"convert this into a
   * dropdown selected for spaces instead of this list"*, made on `ASM-01`'s
   * dialog and true of all three hosts, since there is one component).
   * ---------------------------------------------------------------------------
   * It began as a list because the folder view beside it is one, and the
   * arguments for that shape were about the FOLDER view's problems: the rows
   * carried a tick rather than a chevron *because the chevron promises a level
   * below and there isn't one*, and a search box sat above them because a list
   * of rows needs filtering. Every one of those notes is an explanation of why
   * this view is a worse version of the other — which is the signal that it is
   * the wrong control, not a control needing another caveat.
   *
   * What the spaces view actually asks is *pick one from a flat closed set*,
   * which is the definition of `GLB-23`. One row of chrome instead of six, the
   * current space READ OFF THE CLOSED FIELD rather than inferred from a
   * highlight, the search kept (`GLB-23` has its own, portalled and flipping),
   * and the dialog stops being two different browsers wearing one frame.
   *
   * 🚩 **THE FIELD IS ALWAYS FILLED, so there is no placeholder option.**
   * `placeholder: false` — picking the empty row would mean *out of every
   * space*, and `GLB-32` has no such destination offered anywhere in the
   * product: a record is moved BETWEEN spaces, and taking one out entirely is
   * what deleting it does. A record that is in no space today (possible in the
   * unscoped library) opens on ghost text instead, which is the one case the
   * closed field cannot state as a name.
   *
   * The space the items are in today is still the opening selection — `open()`
   * seeds `target` from it — so nothing about the behaviour changed, only where
   * the admin reads it.
   */
  function renderSpaces() {
    const spaces = window.LMSSpaceStore ? LMSSpaceStore.all() : [];
    const now = target && window.LMSSpaceStore ? LMSSpaceStore.get(target) : null;

    $('mfBody').innerHTML = `
      <div class="mf-pick">
        <label class="mf-pick__label" for="mfSpaceField">Space</label>
        ${window.LMSDropdown
          ? LMSDropdown.html({
              value: target || '',
              options: spaces.map(sp => ({ value: sp.id, label: sp.name })),
              /* 🚩 `false`, NOT THE CURRENT SPACE'S NAME. `GLB-23`'s
                 `placeholder` is a real OPTION, not ghost text, so passing the
                 name of the space the record is already in put that name in the
                 list twice — once as the empty row and once as itself. The
                 field always has a value here, which is exactly what `false`
                 is for. The one case that needs a word is a record in no space
                 at all, and there the empty row is the honest answer. */
              placeholder: now ? false : 'Not in a space',
              search: true,
              attrs: 'data-mf-space="1" id="mfSpaceField"',
              ariaLabel: 'Space to move to',
            })
          : '<p class="mf-empty">The space picker is not loaded on this page.</p>'}
      </div>`;

    syncSpaceFooter();
  }

  /* The footer, after a pick. 🚩 SEPARATE FROM `renderSpaces` BECAUSE A PICK
     MUST NOT REDRAW THE BODY: `GLB-23` portals its list to `<body>` and keys it
     to the trigger that opened it, so replacing `mfBody`'s innerHTML while that
     list is open leaves an orphaned list over a trigger that no longer exists.
     The folder view can re-render freely — its list IS the body. */
  function syncSpaceFooter() {
    const btn = $('mfMove');
    if (!btn) { return; }
    btn.textContent = 'Move';
    const to = target && window.LMSSpaceStore ? LMSSpaceStore.get(target) : null;
    btn.dataset.tooltip = whyNot() ? whyNot() : `Move to ${to ? to.name : 'the selected space'}`;
  }

  /** The reason *Move here* would do nothing, or ''. */
  function whyNot() {
    if (mode === 'spaces') {
      if (!target) { return 'Pick a space'; }
      const from = ids.length && cfg.itemSpaceId ? (cfg.itemSpaceId(ids[0]) || null) : null;
      return ids.length === 1 && from === target ? 'Already here' : '';
    }
    if (folder) { return illegal(target) || ''; }
    if (ids.length === 1 && cfg.itemFolderId
        && (cfg.itemFolderId(ids[0]) || null) === (target || null)) { return 'Already here'; }
    return '';
  }

  /* ---- create in place ---------------------------------------------------- */

  function createFolder() {
    const box = $('mfNewName');
    const hint = $('mfNewHint');
    if (!box) { return; }
    const name = (box.value || '').trim();
    const fail = msg => { hint.textContent = msg; hint.classList.add('mf-new__hint--error'); };
    if (!name) { return fail('Give the folder a name.'); }
    const clash = treeAll().some(f =>
      (f.parentId || null) === (target || null) && f.name.toLowerCase() === name.toLowerCase());
    if (clash) { return fail('A folder with that name is already here.'); }
    const made = LMSFolders.add(name, target);
    if (!made) { return fail('That would be one level too deep.'); }
    /* Walks into it on creation: you made it in order to move something into it,
       and standing in it is what "chosen" means now. */
    target = made.id;
    creating = false;
    render();
    if (cfg.onTreeChange) { cfg.onTreeChange(); }
  }

  /* ---- open / close ------------------------------------------------------- */

  function open(options) {
    cfg = options || {};
    mode = cfg.mode === 'spaces' ? 'spaces' : 'folders';
    ids = (cfg.ids || []).slice();
    folder = cfg.folderId ? LMSFolders.byId(cfg.folderId) : null;
    query = '';
    creating = false;

    /* Opens WHERE THE THING ALREADY IS, not at the root — that is the folder the
       admin has in mind when they pick Move to, so the first screen is the one
       they can orient from. */
    target = mode === 'spaces'
      ? (ids.length && cfg.itemSpaceId ? (cfg.itemSpaceId(ids[0]) || null) : null)
      : (folder ? (folder.parentId || null)
                : (ids.length && cfg.itemFolderId ? (cfg.itemFolderId(ids[0]) || null) : null));

    ensureDom();
    const dest = mode === 'spaces' ? 'space' : 'folder';
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);   // modal titles are Title Case (OC-3)
    $('mfTitle').textContent = folder
      ? `Move “${folder.name}”`
      : (ids.length === 1 ? `Move to ${cap(dest)}` : `Move ${ids.length} ${cap(cfg.noun || 'items')} to a ${cap(dest)}`);
    /* No New folder in the spaces view: a space is created in `SPC-01`, with a
       name, a description and an access list, and none of that belongs in a
       move dialog. The footer keeps its shape — the button is hidden, not
       replaced by a stand-in. */
    $('mfNewOpen').hidden = mode === 'spaces';
    render();
    dom.blanket.hidden = false;
    dom.modal.hidden = false;
    requestAnimationFrame(() => { const c = $('mfClose'); if (c) { c.focus(); } });
  }

  function close() {
    ids = []; folder = null; creating = false;
    if (!dom) { return; }
    dom.blanket.hidden = true;
    dom.modal.hidden = true;
  }

  /* ---- listeners, bound once on the module's own DOM --------------------- */

  function bind() {
    $('mfClose').addEventListener('click', close);
    dom.blanket.addEventListener('click', close);
    $('mfNewOpen').addEventListener('click', () => {
      const here = target ? LMSFolders.byId(target) : null;
      const need = folder ? 1 + subtreeHeight(folder.id) : 0;
      const canCreate = (!here || (here.depth + 1) < LMSFolders.MAX_DEPTH)
                     && ((here ? here.depth + 1 : 0) + need) < LMSFolders.MAX_DEPTH;
      if (!canCreate) {
        toast(`“${here ? here.name : rootLabel()}” is at the ${LMSFolders.MAX_DEPTH}-level limit — it cannot hold another folder.`,
              { type: 'error' });
        return;
      }
      creating = true;
      render();
    });

    $('mfBody').addEventListener('click', e => {
      /* One handler for both directions: a row walks in, a crumb walks out. */
      const go = e.target.closest('[data-mf-go]');
      if (go) {
        target = go.dataset.mfGo || null;
        creating = false;
        /* 🚩 NOTHING IN THE SPACES VIEW EMITS `data-mf-go` ANY MORE — it is a
           `GLB-23` field, which reports through a hidden input's `change`. The
           guard stays as a guard: a stray row in this mode would otherwise walk
           the FOLDER tree, which is not a thing this view has. */
        if (mode === 'spaces') { return; }
        /* Picking a search result puts you INSIDE that folder with the search
           cleared, so the crumb comes back and *Move here* means what it says. */
        query = '';
        render();
        return;
      }
      if (e.target.closest('#mfNewSave')) { createFolder(); }
    });

    /* The spaces field reports like a `<select>`: a bubbling `change` on the
       hidden input `GLB-23` writes. Only the FOOTER is refreshed — see
       `syncSpaceFooter` for why the body must not be. */
    $('mfBody').addEventListener('change', e => {
      if (!e.target.matches('[data-mf-space]')) { return; }
      target = e.target.value || null;
      syncSpaceFooter();
    });

    /* Repaint on every keystroke and put the caret back — the field is inside
       the subtree being replaced. */
    $('mfBody').addEventListener('input', e => {
      if (e.target.id !== 'mfSearch') { return; }
      const at = e.target.selectionStart;
      query = e.target.value;
      render();
      const next = $('mfSearch');
      if (next) { next.focus(); try { next.setSelectionRange(at, at); } catch (err) {} }
    });

    $('mfBody').addEventListener('keydown', e => {
      if (e.target.id === 'mfSearch') {
        /* Escape clears the search before it closes the dialog — one Escape,
           one job, and the visible thing goes first. */
        if (e.key === 'Escape' && query) { e.stopPropagation(); query = ''; render(); }
        return;
      }
      if (e.target.id !== 'mfNewName') { return; }
      if (e.key === 'Enter') { e.preventDefault(); createFolder(); }
      if (e.key === 'Escape') { e.stopPropagation(); creating = false; render(); }
    });

    $('mfMove').addEventListener('click', () => {
      if (mode === 'spaces') {
        const why = whyNot();
        const sp = target && window.LMSSpaceStore ? LMSSpaceStore.get(target) : null;
        if (why) {
          toast(why === 'Already here'
            ? `Already in ${sp ? sp.name : 'this space'}. Pick a different one, or close this.`
            : 'Pick a space to move to.', { type: 'error' });
          return;
        }
        const moving = ids.slice();
        const to = target;
        const where = sp ? sp.name : 'the space';
        close();
        if (cfg.onMoveItems) { cfg.onMoveItems(moving, to, where); }
        return;
      }
      const here = target ? LMSFolders.byId(target) : null;
      const where = here ? here.name : rootLabel();
      const why = whyNot();
      if (why) {
        toast(why === 'Already here'
          ? `Already in ${where}. Walk to a different folder, or close this.`
          : `Cannot move here — ${why.toLowerCase()}.`, { type: 'error' });
        return;
      }
      /* The host commits and toasts: the write is its own, and so is the sentence
         that describes it. */
      if (folder) {
        const f = folder;
        close();
        if (cfg.onMoveFolder) { cfg.onMoveFolder(f, target, where); }
        return;
      }
      const moving = ids.slice();
      close();
      if (cfg.onMoveItems) { cfg.onMoveItems(moving, target, where); }
    });
  }

  return { open, close, folderPath, subtreeHeight };
})();
