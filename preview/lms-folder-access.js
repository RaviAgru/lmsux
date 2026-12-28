/* =============================================================================
   DOM-122 · Folder access — shared
   -----------------------------------------------------------------------------
   Who can see into a folder. Extracted from `learning-objects.js` on 2026-09-02
   when `CRS-01`'s category rows gained the same action: two pages needed one
   panel, and the alternative was a second copy of the inheritance rule, which is
   the part nobody would keep in step.

   The one thing a folder has that an object does not is a boundary. An object's
   audience is decided by the courses that use it; a folder is a place, and a
   place can be off-limits.

   Two states and nothing in between, because a half-restricted folder is a
   question nobody can answer:

     Everyone   every learning admin sees it. The default, and what every seeded
                folder is today.
     Restricted visible only to the named segments. `DOM-105`'s audiences from
                `_segments.seed.js`, not a free-text list — the same rule `L2`
                applies to skills applies here: named entities, maintained where
                they are owned.

   **Restriction is inherited, not per-level.** A child of a restricted folder is
   restricted by its parent whether or not it says so itself, because the only way
   to reach it is through the parent. The panel says so rather than letting an
   admin believe they have widened access they cannot widen.

   The module owns the panel and the write; the HOST owns the array. `setFolders`
   hands the new list back rather than the module reaching into a page's state,
   which is the same split `DOM-86` uses.

   Usage:
     LMSFolderAccess.open(folderId, {
       folders:    () => loFolders,
       setFolders: next => { loFolders = next; },
       nodeById: id => …,            // optional; defaults to LMSFolders.byId
       rootLabel:  'All Objects',      // what the breadcrumb calls the root
       noun:       'folder',           // 'folder' | 'category' — copy only
       onChange:   () => { … },        // re-init DOM-86 and repaint
     });

     LMSFolderAccess.restrictionOf(id)   // { mode, segments }
     LMSFolderAccess.inheritedFrom(id)   // the nearest restricted ancestor, or null

   🚩 Master reference §12.43: `restrictedTo` has no home in the schema — there is
   no folder table and no segment table — so this models what the design needs and
   nothing validates it yet.
   ============================================================================= */

window.LMSFolderAccess = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const $ = id => document.getElementById(id);

  let cfg = null;
  let fsId = null;
  let fsDraft = null;
  /* The typeahead's query. Panel state, not draft state — it is never saved and
     it resets with the panel. */
  let fsQuery = '';
  let mounted = false;

  /** What this folder says about itself, ignoring its ancestors. */
  /* How the panel finds its SUBJECT. Injectable because the subject stopped
     being only a folder (owner call 2026-09-04): a learning object gets the same
     panel, and an object is not in `LMSFolders`. Defaults to the folder tree, so
     every existing caller is unchanged. */
  const nodeById = id => (cfg && cfg.nodeById ? cfg.nodeById(id) : LMSFolders.byId(id));

  function restrictionOf(id) {
    const f = nodeById(id);
    if (!f) { return { mode: 'all', segments: [] }; }
    return {
      mode: f.restrictedTo && f.restrictedTo.length ? 'restricted' : 'all',
      segments: (f.restrictedTo || []).slice(),
    };
  }

  /** The nearest ancestor that is restricted, if any — what a child inherits. */
  function inheritedFrom(id) {
    let cur = nodeById(id);
    cur = cur && cur.parentId ? LMSFolders.byId(cur.parentId) : null;
    while (cur) {
      if (cur.restrictedTo && cur.restrictedTo.length) { return cur; }
      cur = cur.parentId ? LMSFolders.byId(cur.parentId) : null;
    }
    return null;
  }

  /* The panel builds itself on first use. Two pages carrying the same 20 lines of
     overlay markup is the fork this extraction exists to remove — and a page that
     adds the action later should not have to remember the HTML too. */
  function mount() {
    if (mounted) { return; }
    mounted = true;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="csp-backdrop" id="fsBackdrop"></div>
      <aside class="overlay-panel lo-panel lo-panel--small" id="fsPanel"
             aria-label="Manage access" aria-hidden="true">
        <div class="lo-panel__head">
          <span class="cb-mat__id">
            <h2 class="lo-panel__title" id="fsTitle">—</h2>
            <span class="cb-mat__meta" id="fsMeta"></span>
          </span>
          <button class="cb-icon-btn" type="button" id="fsClose" aria-label="Close"
                  data-tooltip="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" id="fsBody"></div>
        <div class="lo-panel__foot">
          <button class="cf-btn cf-btn--secondary" type="button" id="fsCancel">Cancel</button>
          <button class="cf-btn cf-btn--primary" type="button" id="fsSave">Save</button>
        </div>
      </aside>`;
    while (wrap.firstElementChild) { document.body.appendChild(wrap.firstElementChild); }

    $('fsClose').addEventListener('click', close);
    $('fsCancel').addEventListener('click', close);
    $('fsBackdrop').addEventListener('click', close);
    $('fsBody').addEventListener('change', onBodyChange);
    $('fsBody').addEventListener('click', onBodyClick);
    $('fsBody').addEventListener('input', onBodyInput);
    $('fsSave').addEventListener('click', save);
    /* The panel's own Escape, so a host does not have to remember to add one —
       and captured on document because the panel is a body-level overlay. */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && fsId) { e.stopPropagation(); close(); }
    });
  }

  function open(id, options) {
    mount();
    cfg = Object.assign({
      folders: () => [],
      setFolders: () => {},
      rootLabel: 'All',
      noun: 'folder',
      onChange: () => {},
    }, options || {});

    const f = nodeById(id);
    if (!f) { return; }
    fsId = id;
    fsQuery = '';
    fsDraft = restrictionOf(id);
    $('fsTitle').textContent = f.name;
    /* Where it sits, because two folders can share a name at different depths and
       the panel is the last chance to notice you opened the wrong one. */
    const path = pathOf(id).slice(0, -1).map(x => x.name).join(' / ');
    $('fsMeta').textContent = path ? `in ${path}` : `in ${cfg.rootLabel}`;
    render();
    $('fsBackdrop').classList.add('is-open');
    $('fsPanel').classList.add('is-open');
    $('fsPanel').setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => $('fsClose').focus());
  }

  function pathOf(id) {
    const out = [];
    let cur = id ? nodeById(id) : null;
    while (cur) { out.unshift(cur); cur = cur.parentId ? LMSFolders.byId(cur.parentId) : null; }
    return out;
  }

  function close() {
    if (!fsId) { return; }
    fsId = null; fsDraft = null; fsQuery = '';
    $('fsBackdrop').classList.remove('is-open');
    $('fsPanel').classList.remove('is-open');
    $('fsPanel').setAttribute('aria-hidden', 'true');
  }

  function render() {
    const all = window.LMS_SEGMENTS || [];
    const chosen = fsDraft.segments;
    const parent = inheritedFrom(fsId);
    const restricted = fsDraft.mode === 'restricted';
    /* What is left to add, and what the current query matches. `available` no
       longer prints a count — "7 of 10 available" implied a cap that does not
       exist (owner call 2026-09-02) — but it still decides whether the field is
       usable at all, which is the one thing about it worth saying.
       Suggestions only while there is a query: a menu that is open before you
       type covers the list you are about to add to. */
    const available = all.filter(sg => !chosen.includes(sg.id));
    const q = fsQuery.trim().toLowerCase();
    const suggestions = restricted && q
      ? available.filter(sg => sg.name.toLowerCase().includes(q)
          || (sg.definition || '').toLowerCase().includes(q)).slice(0, 8)
      : [];
    const noun = esc(cfg.noun);

    const radio = (v, label, sub) => `
      <label class="csp-radio-row fs-radio">
        <span class="csp-radio-input${fsDraft.mode === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
        <input type="radio" name="fsMode" value="${v}" class="sds-sr-only" ${fsDraft.mode === v ? 'checked' : ''} data-fs-mode="${v}">
        <span class="fs-radio__text"><span class="csp-radio-label">${label}</span>
          <span class="fs-radio__sub">${sub}</span></span>
      </label>`;

    $('fsBody').innerHTML = `
      ${parent ? `<div class="fs-inherit">
          <p class="fs-inherit__title">Already restricted by “${esc(parent.name)}”</p>
          <p class="fs-inherit__body">The only way into this ${noun} is through its parent, so
            whatever you set here cannot widen who reaches it — it can only narrow it further.</p>
        </div>` : ''}

      <div class="lap-field">
        <span class="lap-field__label">Who can see this ${noun}</span>
        ${radio('all', 'Everyone', `Every learning admin sees this ${noun} and what is in it.`)}
        ${radio('restricted', 'Restricted', 'Only the audiences you name below.')}
      </div>

      ${/* SEARCH AND ADD, matching `CRS-03`'s User assignments (owner call
           2026-09-02). It was a checkbox per segment, every segment on screen —
           fine at five and unusable at fifty, and it made picking two audiences
           an exercise in reading the other forty-eight. Same shape as the
           assignments picker: a typeahead over what is not yet picked, then the
           picked ones as cards you can remove.

           NO "create new segment". The assignments page has one because assigning
           a course is where an admin discovers they need an audience that does
           not exist; naming who can SEE a folder is not that moment, and a
           segment created here would be a side effect of a permissions dialog. */''}
      <div class="lap-field${restricted ? '' : ' fs-off'}" data-fs-seglist>
        <label class="lap-field__label" for="fsSegSearch">Restricted to${
          chosen.length ? ` <span class="lap-src" style="letter-spacing:0">${chosen.length} selected</span>` : ''}</label>

        <div class="cb-typeahead fs-pick">
          <input class="sds-input" id="fsSegSearch" type="text" autocomplete="off"
                 role="combobox" aria-expanded="${suggestions.length ? 'true' : 'false'}"
                 aria-controls="fsSegList" value="${esc(fsQuery)}"
                 placeholder="${available.length ? 'Search User Assignments by name' : 'Everything is already added'}"
                 ${restricted && available.length ? '' : 'disabled'}>
          <div class="lo-add-menu cb-typeahead__menu" id="fsSegList" ${suggestions.length ? '' : 'hidden'}>
            ${suggestions.map(sg => `
              ${/* `.lo-add-item`, the shared typeahead row — NOT a class of this
                    panel's own. An earlier pass wrote `.lo-add-menu__item`, a name
                    that does not exist, so the buttons fell back to inline
                    defaults and the menu laid out as centred wrapping chips. */''}
              <button class="lo-add-item" type="button" data-fs-add="${esc(sg.id)}">
                <span>
                  <span class="lo-add-item__label">${esc(sg.name)}</span>
                  <span class="lo-add-item__sub">${sg.userCount.toLocaleString()} people · ${esc(sg.definition || '')}</span>
                </span>
              </button>`).join('')}
          </div>
        </div>

        ${chosen.length ? `<div class="fs-segs">${chosen.map(id => {
          const sg = all.find(x => x.id === id);
          if (!sg) { return ''; }
          return `
            ${/* Two lines, not three (owner call 2026-09-02). The DEFINITION moved
                  to the info dot: on a row you have already chosen, the name is
                  what you are checking and the rule behind it is what you look up
                  when you doubt the name. It stays visible in the SUGGESTIONS,
                  where you are choosing between segments and the rule is the
                  thing that tells them apart.
                  "from HCM" / "saved audience" went entirely — where a segment
                  came from is not a fact an admin acts on here, and it was
                  competing with the headcount, which is. */''}
            <div class="fs-seg fs-seg--picked">
              <span class="fs-seg__text">
                <span class="fs-seg__name">${esc(sg.name)}${
                  sg.definition ? `<span class="lms-info-dot" tabindex="0" role="note"
                    aria-label="${esc(sg.definition)}" data-tooltip="${esc(sg.definition)}"
                    ><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span>` : ''}</span>
                <span class="fs-seg__meta">${sg.userCount.toLocaleString()} people</span>
              </span>
              <button class="sds-btn-icon fs-seg__remove" type="button" data-fs-remove="${esc(sg.id)}"
                      aria-label="Remove ${esc(sg.name)}" data-tooltip="Remove"
                      ${restricted ? '' : 'disabled'}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M9 7V4h6v3"/></svg>
              </button>
            </div>`;
        }).join('')}</div>` : ''}

        ${restricted && !chosen.length
          ? `<p class="fs-warn">Pick at least one audience, or nobody but you will see this ${noun}.</p>` : ''}
      </div>`;

    /* Restricted with nothing named is not a state worth saving. */
    $('fsSave').disabled = fsDraft.mode === 'restricted' && !chosen.length;
  }

  function onBodyChange(e) {
    const mode = e.target.closest('[data-fs-mode]');
    if (mode) { fsDraft.mode = mode.dataset.fsMode; render(); return; }
  }

  /**
   * Add and remove, plus the typeahead's own input.
   *
   * 🚩 This is the SECOND typeahead written by hand in this codebase — `CRS-03`'s
   * segment picker is the first, and `DOM-127`'s taxonomy search is a third
   * variation. They share the `.cb-typeahead` markup and CSS but not the ten
   * lines of behaviour, which is the same debt `GLB-25` records for the
   * drag-and-drop plumbing. Recorded rather than extracted mid-change; the next
   * one should be the extraction.
   */
  function onBodyClick(e) {
    const add = e.target.closest('[data-fs-add]');
    if (add) {
      const id = add.dataset.fsAdd;
      if (!fsDraft.segments.includes(id)) { fsDraft.segments = fsDraft.segments.concat([id]); }
      /* The query clears on add. Leaving it would leave the menu open over the
         list, showing the near-misses of a search that has already succeeded. */
      fsQuery = '';
      render();
      const box = document.getElementById('fsSegSearch');
      if (box) { box.focus(); }
      return;
    }
    const rm = e.target.closest('[data-fs-remove]');
    if (rm) {
      fsDraft.segments = fsDraft.segments.filter(x => x !== rm.dataset.fsRemove);
      render();
    }
  }

  function onBodyInput(e) {
    if (e.target.id !== 'fsSegSearch') { return; }
    fsQuery = e.target.value;
    render();
    /* Re-render replaces the input, so the caret has to be put back — at the end,
       which is where it was, because this only ever grows by a keystroke. */
    const box = document.getElementById('fsSegSearch');
    if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
  }

  function save() {
    const f = nodeById(fsId);
    if (!f) { close(); return; }
    const id = fsId;
    const next = fsDraft.mode === 'restricted' ? fsDraft.segments.slice() : [];
    const write = list => {
      cfg.setFolders(cfg.folders().map(x => x.id === id
        ? Object.assign({}, x, { restrictedTo: list }) : x));
      cfg.onChange();
    };
    write(next);
    const name = f.name;
    close();
    LMSToast.show(next.length
      ? `“${name}” is now restricted to ${next.length} audience${next.length === 1 ? '' : 's'}.`
      : `“${name}” is visible to everyone.`);
  }

  /* The lock that tells a listing a folder is restricted — the indicator, not
     the panel. It lives here because the RULE lives here: `restrictionOf` and
     `inheritedFrom` are the two questions it asks, and a page that renders the
     glyph itself has to re-answer both and get the inherited case right.
     `OBJ-01` had it inline; `ASM-01` needs the same lock on the same folders,
     because one shared shelf means one restriction — so it is extracted rather
     than copied.

     Inherited counts, not just own: the boundary is real either way, and a
     restriction the list does not show is a restriction nobody remembers
     setting. Returns '' when the folder is open to everyone, so a caller can
     concatenate it unconditionally. */
  const LOCK_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

  function lockHtml(folder) {
    if (!folder) { return ''; }
    const own = (folder.restrictedTo || []).length;
    const inherited = !own && inheritedFrom(folder.id);
    if (!own && !inherited) { return ''; }
    const label = own
      ? `Restricted to ${own} audience${own === 1 ? '' : 's'}`
      : `Restricted by “${inherited.name}”`;
    return `<span class="lo-folder-lock" data-tooltip="${esc(label)}">${LOCK_ICON}</span>`;
  }

  return { open, close, restrictionOf, inheritedFrom, lockHtml, LOCK_ICON,
           isOpen: () => !!fsId };
})();
