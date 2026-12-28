/* =============================================================================
   DOM-158 · Pill quick-filter  [SDS: Pill Filter 45279-64418]
   `[Figma NF4wcU7KerU1nq5eX8p3IY 715-286327]` · `[Figma EIr5CEfAzgj6zaOS1aDuWV 22483-80457]`
   -----------------------------------------------------------------------------
   A row of named pills, each opening a small popover of options with its own
   Apply. Built for `DOM-100`'s toolbar (owner call 2026-11-02: *"convert this
   into pill based quick filters outside itself for space and type of object"*),
   replacing the funnel button that opened `DOM-73`'s full-height filter panel.

   🚩 WHY A PILL ROW BEATS A FUNNEL HERE, and it is not *fewer clicks*. A funnel
   is one control that admits nothing about what it holds: the admin has to open
   a panel to learn that this list can be cut by Space and by Type, and the
   badge on it says how many filters are on without saying which. The pills name
   the cuts ON THE TOOLBAR and carry their own value, so the state of the list is
   readable without opening anything. That is worth the horizontal space on a
   960px panel with two facets; it would not be on a table with nine.

   🚩 AND THE PANEL WAS COVERING THE TABLE. `DOM-73`'s shell is full-height and
   stacked OVER the picker, which is why it needed draft-then-apply — *a tick
   that filtered live would be a change you could not see until you closed the
   thing that made it*. A popover anchored to its own pill leaves the table
   visible beside it. Apply is kept anyway, because the SDS node has it and
   because a multi-select list you are part-way through is not a filter yet.

   WHAT IT IS NOT: `GLB-21`/`DOM-99`'s menu. A menu picks ONE thing and closes;
   this holds a selection open, accumulates ticks and commits on a button. They
   look alike at 24px and behave nothing alike, which is exactly why this is its
   own component rather than a menu variant.

   Usage:
     LMSPillFilter.mount(hostEl, {
       filters: [
         { key: 'space', label: 'Space', multi: true,
           options: () => [[id, name, depth], …], value: () => new Set(…) },
         { key: 'type',  label: 'Type',  multi: true,
           options: () => [[v, label], …],        value: () => new Set(…) },
       ],
       onApply: (key, value) => { … },   // value: Array for multi · id|null for single
     });
     🚩 `multi: false` (radios, plus an `allLabel` row) is still built and still
     works, and has had NO live caller since 2026-11-02 — `DOM-100`'s Space pill
     was the only one and the owner made it multi. Kept because a single-answer
     filter is a real shape the next host may want; delete it if a year passes
     and nothing asks.
     LMSPillFilter.refresh(hostEl);      // repaint from value() after a render

   The host owns the state. This component never holds the applied value — it
   reads `value()` on every paint and hands the new one back through `onApply`,
   which is the same contract `DOM-100`'s own facets already had with its panel.
   ============================================================================= */

window.LMSPillFilter = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The node's icons at the node's geometry: a 12 × 6.32 chevron and a 10px
     cross, each centred in a 16px box. Drawn inline in the project's own idiom
     rather than linked as files — every glyph in this product is an inline path
     (`TYPE_ICON`, `LMSMenu.ICON`, the picker's `I`), and a component that
     fetched two SVGs would be the only one that cannot open from `file://`. */
  const CHEV = dir => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"
      stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
      aria-hidden="true"><path d="${dir === 'up' ? 'M2 11.16 8 4.84l6 6.32' : 'M2 4.84 8 11.16l6-6.32'}"/></svg>`;
  /* The node's cross is 10px of ink centred in the 16px box — 3 → 13 on both
     axes. Drawn to that span rather than eyeballed, so the two icons sit on the
     same optical weight as the chevron's 12 × 6.32. */
  const CROSS = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"
      stroke="currentColor" stroke-width="1.6" stroke-linecap="round"
      aria-hidden="true"><path d="M13 3 3 13M3 3l10 10"/></svg>`;

  /* One open popover at a time, across every host — two filter popovers on
     screen is the same bug two anchored menus is, and for the same reason. */
  let open = null;        // { host, key, pop, pill, draft }

  function cfgOf(host) { return host && host.__pfCfg; }
  function filterOf(host, key) {
    const c = cfgOf(host);
    return c && (c.filters || []).find(f => f.key === key);
  }

  /* The applied value, normalised. A single-select filter answers with an id or
     null; a multi answers with a Set. Both are read fresh on every paint — see
     the contract note above. */
  function valueOf(f) {
    const v = f.value ? f.value() : null;
    if (!f.multi) { return v == null || v === '' ? null : String(v); }
    return v instanceof Set ? new Set(v) : new Set(v || []);
  }
  const isSet = (f, v) => (f.multi ? v.size > 0 : v !== null);

  /* What the pill PRINTS once something is chosen. The SDS selected state has
     one value slot, so a multi-select with several ticks shows the first and
     counts the rest — *Type: Video +2*. Naming one and counting the others beats
     *3 selected*, which makes the admin open the pill to learn anything at all. */
  function valueLabel(f, v) {
    const opts = f.options ? f.options() : [];
    const nameOf = id => {
      const hit = opts.find(o => String(o[0]) === String(id));
      return hit ? hit[1] : id;
    };
    if (!f.multi) { return nameOf(v); }
    const list = [...v];
    return list.length === 1 ? nameOf(list[0]) : `${nameOf(list[0])} +${list.length - 1}`;
  }

  function pillHtml(f) {
    const v = valueOf(f);
    const on = isSet(f, v);
    const openHere = !!(open && open.key === f.key);
    /* 🚩 THE DISMISS REPLACES THE CHEVRON, it does not join it. The node draws
       exactly one icon container, and a pill carrying both would be two targets
       4px apart at 24px tall — the chevron is how you change the value and the
       cross is how you drop it, and at that size nobody hits the one they meant.
       So an unset pill opens, and a set pill is cleared from the cross and still
       opens from anywhere else on it. */
    const icon = on ? CROSS : CHEV(openHere ? 'up' : 'down');
    return `<span class="sds-pfilter" data-pf-key="${esc(f.key)}">
      <button class="sds-pfilter__pill" type="button" data-pf-open="${esc(f.key)}"
              aria-haspopup="dialog" aria-expanded="${openHere}"
              ${on ? 'data-pf-on="1"' : ''} ${openHere ? 'data-pf-live="1"' : ''}>
        <span class="sds-pfilter__text">
          <span class="sds-pfilter__label">${esc(f.label)}</span>${on ? `<span class="sds-pfilter__sep">:</span>
          <span class="sds-pfilter__value">${esc(valueLabel(f, v))}</span>` : ''}
        </span>
        ${on
          ? `<span class="sds-pfilter__icon" role="button" tabindex="0" data-pf-clear="${esc(f.key)}"
                   aria-label="Clear ${esc(f.label)} filter">${icon}</span>`
          : `<span class="sds-pfilter__icon">${icon}</span>`}
      </button>
    </span>`;
  }

  function paint(host) {
    const c = cfgOf(host);
    if (!c) { return; }
    host.innerHTML = (c.filters || []).filter(f => {
      /* A filter with nothing to offer is not drawn. The question shelf has a
         Status facet and the merged one does not; a pill that opens an empty
         list is a control you learn to distrust (the same rule `DOM-100`'s own
         facets follow, and why `assessments` has no Status group). */
      const opts = f.options ? f.options() : [];
      return opts.length > 0;
    }).map(pillHtml).join('');
  }

  /* ---- The popover -------------------------------------------------------- */

  function rowsHtml(f, draft) {
    const opts = f.options ? f.options() : [];
    const head = f.multi ? '' : `
      <label class="sds-check-row sds-pfilter__row">
        <input type="radio" name="pfOpt" value="" ${draft.one ? '' : 'checked'}>
        <span>${esc(f.allLabel || 'All')}</span>
      </label>`;
    return head + opts.map(([v, label, depth]) => `
      <label class="sds-check-row sds-pfilter__row"${depth ? ` style="padding-left:${depth * 16}px"` : ''}>
        <input type="${f.multi ? 'checkbox' : 'radio'}"${f.multi ? '' : ' name="pfOpt"'}
               value="${esc(v)}"
               ${f.multi ? (draft.many.has(String(v)) ? 'checked' : '')
                         : (String(draft.one) === String(v) ? 'checked' : '')}>
        <span>${esc(label)}</span>
      </label>`).join('');
  }

  function openPopover(host, key) {
    const f = filterOf(host, key);
    if (!f) { return; }
    const wasHere = !!(open && open.host === host && open.key === key);
    close();
    if (wasHere) { paint(host); return; }      /* a second press on the same pill shuts it */

    const v = valueOf(f);
    const draft = { one: f.multi ? null : v, many: f.multi ? new Set([...v].map(String)) : new Set() };

    const pop = document.createElement('div');
    pop.className = 'sds-pfilter__pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', f.label);
    pop.innerHTML = `
      <div class="sds-pfilter__body" data-pf-body>${rowsHtml(f, draft)}</div>
      <div class="sds-pfilter__foot">
        <button class="cf-btn cf-btn--primary sds-pfilter__apply" type="button" data-pf-apply>Apply</button>
      </div>`;
    document.body.appendChild(pop);

    open = { host, key, pop, draft };
    paint(host);                                /* the pill flips to its open face */
    place(pop, host.querySelector(`[data-pf-open="${cssEsc(key)}"]`));

    pop.addEventListener('change', e => {
      const input = e.target.closest('input');
      if (!input) { return; }
      if (f.multi) {
        if (input.checked) { draft.many.add(input.value); } else { draft.many.delete(input.value); }
      } else {
        draft.one = input.value || null;
      }
    });
    pop.addEventListener('click', e => {
      if (!e.target.closest('[data-pf-apply]')) { return; }
      const out = f.multi ? [...draft.many] : draft.one;
      const c = cfgOf(host);
      close();
      if (c && c.onApply) { c.onApply(key, out); }
    });
  }

  /* `CSS.escape` where the browser has it; the fallback covers the ids this
     component actually sees (facet keys, which are plain words) without
     pretending to be a general escaper. */
  const cssEsc = s => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/[^\w-]/g, '\\$&'));

  /* Fixed and portalled to `<body>`, the same reason `DOM-99` is: the toolbar
     sits inside `.overlay-panel`, and a popover laid out inside it is clipped
     by that panel's own rounding and overflow. Flips above the pill when there
     is no room below, and clamps to the viewport either way. */
  function place(pop, pill) {
    if (!pill) { return; }
    const a = pill.getBoundingClientRect();
    const m = pop.getBoundingClientRect();
    const gap = 8;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    let top = a.bottom + gap;
    if (top + m.height > vh - 8) {
      const above = a.top - m.height - gap;
      top = above >= 8 ? above : Math.max(8, vh - m.height - 8);
    }
    let left = a.left;
    left = Math.max(8, Math.min(left, vw - m.width - 8));
    pop.style.top = Math.round(top) + 'px';
    pop.style.left = Math.round(left) + 'px';
  }

  function close() {
    if (!open) { return; }
    const host = open.host;
    if (open.pop && open.pop.parentNode) { open.pop.parentNode.removeChild(open.pop); }
    open = null;
    if (host && host.isConnected) { paint(host); }
  }

  /* ---- Mounting ----------------------------------------------------------- */

  function mount(host, cfg) {
    if (!host) { return; }
    host.__pfCfg = cfg || {};
    host.classList.add('sds-pfilter-row');
    if (!host.__pfBound) {
      host.__pfBound = true;
      host.addEventListener('click', e => {
        /* 🚩 CLEAR IS TESTED FIRST, and it has to be: the cross lives INSIDE the
           pill button, so a press on it matches both selectors and the open
           handler would run on the way out — clearing the filter and then
           opening the popover for the one just cleared. */
        const clear = e.target.closest('[data-pf-clear]');
        if (clear) {
          e.stopPropagation();
          const f = filterOf(host, clear.getAttribute('data-pf-clear'));
          const c = cfgOf(host);
          close();
          if (f && c && c.onApply) { c.onApply(f.key, f.multi ? [] : null); }
          return;
        }
        const btn = e.target.closest('[data-pf-open]');
        if (btn) { e.stopPropagation(); openPopover(host, btn.getAttribute('data-pf-open')); }
      });
      /* The cross is a `role="button"` inside a real `<button>` — it cannot be a
         nested `<button>`, which is invalid — so it gets its keyboard half here. */
      host.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') { return; }
        const clear = e.target.closest('[data-pf-clear]');
        if (!clear) { return; }
        e.preventDefault(); e.stopPropagation();
        clear.click();
      });
    }
    paint(host);
  }

  function refresh(host) { if (host && cfgOf(host)) { paint(host); } }

  /* Dismiss without applying — an unfinished selection is not a filter, so
     escaping leaves the list exactly as it was. */
  document.addEventListener('click', e => {
    if (!open) { return; }
    if (e.target.closest('.sds-pfilter__pop')) { return; }
    if (e.target.closest('.sds-pfilter-row')) { return; }
    close();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && open) { e.stopPropagation(); close(); }
  }, true);
  window.addEventListener('resize', close);
  /* Capture, so a scroll inside the picker's own body closes it too — the
     popover is `position: fixed` and would otherwise hang in place while the
     pill it belongs to scrolls away. */
  window.addEventListener('scroll', close, true);

  return { mount, refresh, close, ICON: { chevron: CHEV, cross: CROSS } };
})();
