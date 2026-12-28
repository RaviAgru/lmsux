/* =============================================================================
   DOM-105 · Segment picker — EXTRACTED as a module (2026-12-08)
   -----------------------------------------------------------------------------
   The registry's own instruction: *"The wiring now exists twice (`CRS-03`'s
   `renderSegmentList` and `ASG-02`'s `renderSegList`); extract a module on a
   third host."* `DOM-155`'s Learner audience is the third host, so this is the
   extraction. The MARKUP is `DOM-105`'s, unchanged — the search with its
   floating `lo-add-menu` (`.cb-typeahead`), one `.cb-seg-opt` per match (name,
   then headcount · rule), and one `.cb-seg` line per chosen item (name,
   headcount, remove). No new CSS.

   🚩 THE TWO OLDER HOSTS ARE NOT MIGRATED in this pass. `CRS-03` and `ASG-02`
   keep their own wiring; moving them onto this module is recorded as debt in
   the component architecture rather than done blind under a catalog rebuild.

   `noun` sets what the copy calls the items, because the same list is a *user
   segment* on `CRS-03`/`ASG-02` and a *User Assignment* on `DOM-155`
   (§12.291, §12.302). The empty-state lines are the catalog PRD's EC-16,
   EC-30 and EC-31; a host can pass its own.

   Usage
     LMSSegmentPicker.html({ key: 'catUa', values: ['seg_001'], noun: 'User Assignment',
                             placeholder: 'Search User Assignments' });
     LMSSegmentPicker.bind(rootEl, {
       key: 'catUa',
       get: () => draft.userAssignmentIds,
       set: ids => { draft.userAssignmentIds = ids; rerender(); },
     });
   `bind` is delegated on `rootEl` (a panel appended to <body> binds on the
   panel itself — §16, *an overlay panel that is a sibling of the delegated
   root gets no events*). It returns an `unbind()`.
   ============================================================================= */
window.LMSSegmentPicker = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n || 0).toLocaleString('en-IN');
  const all = () => window.LMS_SEGMENTS || [];
  const byId = id => all().find(s => s.id === id) || null;
  const TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>';

  const plural = (n, one, many) => (n === 1 ? one : many);
  const nounOf = cfg => cfg.noun || 'user segment';
  const nounsOf = cfg => cfg.nouns || `${nounOf(cfg)}s`;

  /* The line for one chosen item. A headcount of 0 is stated, not hidden — it
     is the catalog's EC-23 (*matches nobody right now*). */
  function lineHtml(sg, key) {
    const zero = !sg.userCount;
    return `
      <div class="cb-seg" data-segp-line="${esc(sg.id)}">
        <span class="cb-seg__text">
          <span class="cb-seg__name">${esc(sg.name)}</span>
          <span class="cb-seg__meta"${zero ? ' tabindex="0" data-tooltip="No active employees match this User Assignment right now."' : ''}><strong>${num(sg.userCount)}</strong> ${plural(sg.userCount, 'employee', 'employees')}</span>
        </span>
        <button class="cb-icon-btn" type="button" data-segp-remove="${esc(key)}" data-id="${esc(sg.id)}"
                aria-label="Remove ${esc(sg.name)}" data-tooltip="Remove">${TRASH}</button>
      </div>`;
  }

  function html(cfg) {
    const key = cfg.key;
    const values = (cfg.values || []).map(byId).filter(Boolean);
    return `
      <div class="cb-typeahead" data-segp="${esc(key)}">
        <input class="sds-input" type="text" autocomplete="off" data-segp-q="${esc(key)}"
               role="combobox" aria-expanded="false" aria-controls="segp-${esc(key)}"
               aria-label="${esc(cfg.placeholder || `Search ${nounsOf(cfg)}`)}"
               placeholder="${esc(cfg.placeholder || `Search ${nounsOf(cfg)}`)}">
        <div class="lo-add-menu cb-typeahead__menu" id="segp-${esc(key)}" hidden></div>
      </div>
      ${values.length ? `<div class="cb-segs" data-segp-lines="${esc(key)}">${values.map(sg => lineHtml(sg, key)).join('')}</div>` : ''}`;
  }

  /* The floating list: items not yet chosen whose name or rule matches, eight
     at most (`DOM-105`'s cap). Three empty states, because they are three
     different facts. */
  function listHtml(cfg, chosen, term) {
    const q = String(term || '').trim().toLowerCase();
    if (!all().length) {
      return `<p class="cb-seg-opt__none">${esc(cfg.emptyNone || `No ${nounsOf(cfg)} yet.`)}</p>`;
    }
    const left = all().filter(sg => !chosen.includes(sg.id));
    const hits = left
      .filter(sg => !q || sg.name.toLowerCase().includes(q) || String(sg.definition || '').toLowerCase().includes(q))
      .slice(0, 8);
    if (hits.length) {
      return hits.map(sg => `
        <button class="lo-add-item cb-seg-opt" type="button" data-segp-add="${esc(cfg.key)}" data-id="${esc(sg.id)}">
          <span class="cb-seg-opt__name">${esc(sg.name)}</span>
          <span class="cb-seg-opt__meta">${num(sg.userCount)} ${plural(sg.userCount, 'employee', 'employees')} · ${esc(sg.definition)}</span>
        </button>`).join('');
    }
    const msg = !left.length
      ? (cfg.emptyAll || `No ${nounsOf(cfg)} to add.`)
      : (cfg.emptyMatch || `No ${nounsOf(cfg)} found.`);
    return `<p class="cb-seg-opt__none">${esc(msg)}</p>`;
  }

  function bind(root, cfg) {
    const key = cfg.key;
    const box = () => root.querySelector(`[data-segp-q="${key}"]`);
    const menu = () => root.querySelector(`#segp-${key}`);
    function openList(term) {
      const m = menu();
      const b = box();
      if (!m || !b) { return; }
      m.innerHTML = listHtml(cfg, cfg.get() || [], term);
      m.hidden = false;
      b.setAttribute('aria-expanded', 'true');
    }
    function closeList() {
      const m = menu();
      const b = box();
      if (m) { m.hidden = true; }
      if (b) { b.setAttribute('aria-expanded', 'false'); }
    }
    const onInput = e => { if (e.target.matches && e.target.matches(`[data-segp-q="${key}"]`)) { openList(e.target.value); } };
    const onFocus = e => { if (e.target.matches && e.target.matches(`[data-segp-q="${key}"]`)) { openList(e.target.value); } };
    const onClick = e => {
      const add = e.target.closest(`[data-segp-add="${key}"]`);
      if (add) {
        const ids = (cfg.get() || []).slice();
        if (!ids.includes(add.dataset.id)) { ids.push(add.dataset.id); }
        cfg.set(ids);
        /* Back in the search: one item is usually the first of several. */
        const b = box();
        if (b) { b.focus(); }
        return;
      }
      const rm = e.target.closest(`[data-segp-remove="${key}"]`);
      if (rm) { cfg.set((cfg.get() || []).filter(id => id !== rm.dataset.id)); return; }
      if (!e.target.closest(`[data-segp="${key}"]`)) { closeList(); }
    };
    const onKey = e => {
      if (e.key === 'Escape' && e.target.matches && e.target.matches(`[data-segp-q="${key}"]`)) {
        const m = menu();
        if (m && !m.hidden) { e.stopPropagation(); closeList(); }
      }
    };
    root.addEventListener('input', onInput);
    root.addEventListener('focusin', onFocus);
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey, true);
    return function unbind() {
      root.removeEventListener('input', onInput);
      root.removeEventListener('focusin', onFocus);
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKey, true);
    };
  }

  return { html, bind, byId };
})();
