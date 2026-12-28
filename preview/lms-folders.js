/* =============================================================================
   DOM-86 · Folder tree — shared logic
   -----------------------------------------------------------------------------
   Extracted from course-listing so Learning Objects can have the same folder
   behaviour without a second copy of it. Courses and learning objects keep
   SEPARATE folder sets — a course folder and an object folder are different
   things and must not be filed together — but the tree logic, the search
   semantics and the expand/collapse rules are identical, and that is what lives
   here.

   The host page supplies its own data through `init()`:

     LMSFolders.init({
       get:  () => folders,          // current array
       set:  next => { folders = next; },
       countKey: 'objectCount',      // where the per-folder count lives
     });

   Nothing in here touches the DOM except `chevron()`, which returns markup —
   placement, menus and modals stay with the page that owns them.

   Depth is capped at MAX_DEPTH: a picker indents 16px per level, and past three
   levels the label has no room left in a table cell.
   ============================================================================= */

window.LMSFolders = (function () {
  'use strict';

  const MAX_DEPTH = 3;

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let cfg = { get: () => [], set: () => {}, countKey: 'itemCount' };

  /* Parents start collapsed; ids here are the ones currently open. */
  const expanded = new Set();

  function init(options) {
    cfg = Object.assign({ get: () => [], set: () => {}, countKey: 'itemCount' }, options || {});
  }

  /* =========================================================================
     ONE LEVEL (owner call 2026-09-09: *"there will be only one level of
     categorisation in the system now so remove the tree structure"*).
     -------------------------------------------------------------------------
     Flattened HERE rather than in the seeds, because the nesting lives in three
     places: the seed arrays, the persisted store (`lms.contentFolders.v1` holds
     a whole array, so a browser that has one keeps its parents), and any folder
     created before today. One normalisation on read covers all three, and
     flipping this switch back restores every existing parent untouched — where
     rewriting the seeds would have thrown the hierarchy away for good.

     `parentId: null` and `depth: 0` on every row is all it takes: the tree
     walker, the pickers' indents, the depth cap, the breadcrumb and the
     roll-up counts are all derived from those two fields, so they collapse on
     their own rather than each needing a branch.
     ========================================================================= */
  const ONE_LEVEL = true;

  /* The host's array as it actually is. WRITES go through this, never through
     `all()`: `all()` is the flattened READING of the data, and saving it back
     would erase the parents the switch above is meant to leave intact. */
  const raw = () => cfg.get() || [];

  const all = () => {
    const rows = raw();
    if (!ONE_LEVEL) { return rows; }
    return rows.map(f => (f.parentId == null && !f.depth
      ? f
      : Object.assign({}, f, { parentId: null, depth: 0 })));
  };
  const hasChildren = id => all().some(f => f.parentId === id);
  const byId = id => all().find(f => f.id === id) || null;
  const nameOf = id => (byId(id) || {}).name || 'No folder';

  /**
   * Depth-first flatten with subtree roll-up counts, so a parent's badge counts
   * everything filed anywhere beneath it. Without the roll-up a parent holding
   * only sub-folders reads as empty, which is worse than no count at all.
   */
  function tree() {
    const key = cfg.countKey;
    const map = new Map(all().map(f => [f.id, { ...f, children: [], rollupCount: f[key] || 0 }]));
    const roots = [];
    map.forEach(n => {
      const p = n.parentId && map.get(n.parentId);
      (p ? p.children : roots).push(n);
    });
    // Deepest first, so a count has already rolled into a child before that
    // child rolls into its own parent.
    [...map.values()].sort((a, b) => b.depth - a.depth).forEach(n => {
      const p = n.parentId && map.get(n.parentId);
      if (p) { p.rollupCount += n.rollupCount; }
    });
    const out = [];
    (function walk(ns) { ns.forEach(n => { out.push(n); walk(n.children); }); })(roots);
    return out;
  }

  /** Depth-first, skipping anything under a collapsed parent. */
  function visibleTree() {
    const hidden = new Set();
    return tree().filter(n => {
      if (n.parentId && (hidden.has(n.parentId) || !expanded.has(n.parentId))) {
        hidden.add(n.id);
        return false;
      }
      return true;
    });
  }

  /**
   * Rows for any folder picker. A query keeps matching folders *plus their
   * ancestors*, so a deep match still shows the path that leads to it — a bare
   * filtered list would strand "AML & KYC" with no indication of where it sits.
   */
  function rowsFor(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) { return visibleTree(); }
    const everything = tree();
    const keep = new Set();
    everything.forEach(f => {
      if (!f.name.toLowerCase().includes(q)) { return; }
      keep.add(f.id);
      let p = f.parentId;
      while (p) { keep.add(p); p = (byId(p) || {}).parentId; }
    });
    return everything.filter(f => keep.has(f.id));
  }

  /* Chevron for a row. Suppressed while searching — the tree is already pruned,
     so a collapse control would only mislead. */
  function chevron(f, searching) {
    if (!hasChildren(f.id) || searching) {
      return '<span class="fld-chev fld-chev--leaf" aria-hidden="true"></span>';
    }
    const open = expanded.has(f.id);
    return `<span class="fld-chev${open ? ' fld-chev--open' : ''}" data-toggle-folder="${esc(f.id)}"
                  role="button" tabindex="0" aria-expanded="${open}"
                  aria-label="${open ? 'Collapse' : 'Expand'} ${esc(f.name)}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </span>`;
  }

  /* Toggling expansion must never also pick the folder. Returns true when it
     handled the event, so the caller can stop. */
  function handleToggle(e) {
    const chev = e.target.closest('[data-toggle-folder]');
    if (!chev) { return false; }
    e.stopPropagation();
    const id = chev.dataset.toggleFolder;
    if (expanded.has(id)) { expanded.delete(id); } else { expanded.add(id); }
    return true;
  }

  /** A folder plus everything nested beneath it. */
  function subtreeIds(id) {
    const ids = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      all().forEach(f => {
        if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); grew = true; }
      });
    }
    return ids;
  }

  /** Options for a parent picker: anything that could still take a child. */
  function parentOptions() {
    return tree().filter(f => f.depth < MAX_DEPTH - 1);
  }

  function add(name, parentId) {
    /* Nothing can be created inside anything while the system is one level —
       the callers still pass a parent (the move dialog, the tree panel), and
       honouring it would put a row back into a hierarchy the reader flattens. */
    if (ONE_LEVEL) { parentId = null; }
    const parent = parentId ? byId(parentId) : null;
    const depth = parent ? parent.depth + 1 : 0;
    if (depth >= MAX_DEPTH) { return null; }
    const folder = {
      id: 'fld_' + Math.random().toString(36).slice(2, 8),
      name: name.trim(),
      parentId: parentId || null,
      depth,
      [cfg.countKey]: 0,
      /* A folder is a record, not just a node. `OBJ-01` shows Owner and Last
         Modified for folders alongside objects, and a folder created at runtime
         has to carry them or its row reads as half-broken next to a seeded one.
         `cfg.owner` lets the host name the current admin; the fallback keeps this
         module usable by a page that has not said. */
      owner: (cfg.owner && cfg.owner()) || { name: 'Maya Rao', imageUrl: 'https://i.pravatar.cc/48?img=45' },
      createdOn: new Date().toISOString().slice(0, 10),
      lastModified: new Date().toISOString().slice(0, 10),
    };
    cfg.set(raw().concat([folder]));
    // Reveal it: expand every ancestor, not just the immediate parent — a depth-2
    // folder stays hidden while its grandparent is collapsed.
    let p = parentId;
    while (p) { expanded.add(p); p = (byId(p) || {}).parentId; }
    return folder;
  }

  /** Counts are derived, never hand-set — otherwise the badge lies. */
  function recount(items, folderKey) {
    const key = cfg.countKey;
    const fk = folderKey || 'folderId';
    cfg.set(raw().map(f => ({ ...f, [key]: items.filter(i => i[fk] === f.id).length })));
  }

  /* `all` is exported for `GLB-29`, which needs EVERY folder rather than the
     visible ones: `rowsFor('')` returns `visibleTree()`, so a collapsed branch
     is absent from it, and a move dialog that cannot see a collapsed folder
     cannot offer it as a destination. `tree()` would answer too, but it
     allocates a map and rolls up counts to settle a question about parentage.
     Read-only — the array belongs to the host, and `cfg.set` is still the only
     way to change it. */
  return {
    MAX_DEPTH, init, all, tree, visibleTree, rowsFor, chevron, handleToggle,
    subtreeIds, parentOptions, add, recount, hasChildren, byId, nameOf,
    expanded,
  };
})();
