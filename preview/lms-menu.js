/* =============================================================================
   DOM-99 · Context menu  [SDS: Contextual Menu]
   -----------------------------------------------------------------------------
   An anchored menu with **two levels of submenu**. Built for `CRS-03`'s + Add,
   where the first choice is the ENTITY (learning object · assessment · ILT), the
   second is where it comes from (add existing · upload · create), and the third
   — under Create — is the object type. A flat list of twenty would bury the two
   decisions that matter under the ones that follow from them.
   Two is the limit by intent, not by construction: a third level is a menu
   nobody can hold in their head, and the depth is now the product's to justify
   rather than the component's to prevent.

   Fixed-positioned and portalled to `<body>`, for the same reason `GLB-16` is: a
   menu opened from inside a scrolling panel is clipped by that panel's
   `overflow`, and the outline panel scrolls.

   Rules it holds so callers do not have to:

   - **One menu at a time.** Opening anywhere closes whatever was open, including
     from another consumer — two anchored menus on screen is always a bug.
   - **It flips rather than overflows.** Below the anchor by default, above when
     there is no room; submenus flip left when they would leave the viewport.
   - **A submenu opens on hover AND on click.** Hover alone is unusable by
     keyboard and hostile on touch; click alone feels broken to a mouse.
   - **Closing is the caller's business only if it wants it.** Picking a leaf item
     closes the whole menu and fires `onPick(value)` once.

   Usage:
     LMSMenu.open(anchorEl, [
       { value:'section', label:'Section', icon:'…', hint:'Group content' },
       { separator:true },
       { label:'Learning object', items:[ { value:'lo:video', label:'Video' }, … ] },
     ], value => { … }, { align: 'left' });

   `align` decides which edge the menu shares with its anchor. `'right'` is the
   default because most anchors here are row kebabs sitting at the right edge of a
   narrow panel, where the menu has to extend leftward to stay on screen. A wide
   left-hand anchor — the outline's `+ Add` — wants `'left'`, so the menu opens
   rightward *from* the button instead of hanging back across the panel.

   `matchAnchor: true` makes the TOP-LEVEL menu exactly as wide as its anchor
   (owner call 2026-11-02: *"width of this menu should be same as the width of
   'Add content' CTA"*).
   -----------------------------------------------------------------------------
   🚩 IT IS A VARIANT, NOT THE DEFAULT, and the anchor's shape is why. A kebab is
   24px wide and a menu matched to it would be unreadable, so the component's own
   `min-width: 216px / max-width: 300px` is correct for every anchor that is an
   ICON. It is wrong for one that is a BLOCK BUTTON: `+ Add content` takes the
   full 313px rail, and a 216px menu under a 281px button reads as belonging to
   something else on the row. Matching is only honest where the anchor is already
   a full-width control, so the caller — which is the only thing that knows that
   — asks for it.

   `title` + `search` — THE PICKER VARIANT (2026-12-24, first caller `CRS-09`'s
   *Create course*: *"opens a single select dropdown kind of interaction near
   it itself with a title saying select a space to continue and search"*).
   -----------------------------------------------------------------------------
     LMSMenu.open(btn, spaces.map(s => ({ value: s.id, label: s.name, icon })),
       id => …, { align: 'right', title: 'Select a space to continue',
                  search: { placeholder: 'Search spaces', noMatch: 'No space matches' } });
   A title row, then `GLB-23`'s Single Search row (`.lms-dd__search`, the same
   markup the dropdown's menu search draws, so the two read as one control),
   then the rows in a list that scrolls past 8. Typing filters by label; Enter
   takes the one row left; the box is focused on open. Flat lists only — the
   filter does not look inside submenus. 280px wide (`.lmenu--picker`).

   🚩 SUBMENUS ARE NOT MATCHED. They hang off a ROW, not off the anchor, and a
   third-level type list forced to the width of a button two levels up would be
   an arbitrary measurement. They keep the component's own min/max.
   ============================================================================= */

window.LMSMenu = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The picker's search glyph — `GLB-23`'s own 16px magnifier. */
  const SEARCH = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>';

  /* 16px, the component's trailing slot — `.lmenu__chev` boxes it. */
  const CHEVRON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>';

  let root = null;       // the open menu element
  let anchorEl = null;
  let onPick = null;
  let align = 'right';

  function close() {
    if (root && root.parentNode) { root.parentNode.removeChild(root); }
    if (anchorEl) { anchorEl.setAttribute('aria-expanded', 'false'); }
    root = null; anchorEl = null; onPick = null;
  }

  /* A KEY PER ITEM, not the array index (2026-09-09). With one level of submenu
     an index was unique enough; with two, a nested item and a root item both
     numbered 0 and `[data-lmenu-subof="0"]` matched whichever came first in the
     document — the objects submenu opened the types under Section. */
  let key = 0;

  function itemHtml(it) {
    const i = ++key;
    if (it.separator) { return '<div class="lmenu__sep" role="separator"></div>'; }
    /* A heading may carry a leading glyph (2026-12-24, `CRS-09`'s *Recent*). */
    if (it.heading) {
      return `<p class="lmenu__heading">${it.icon ? `<span class="lmenu__heading-icon">${it.icon}</span>` : ''}${esc(it.heading)}</p>`;
    }

    const hasSub = Array.isArray(it.items) && it.items.length;
    const cls = ['lmenu__item', it.danger ? 'lmenu__item--danger' : '',
                 it.disabled ? 'is-disabled' : ''].filter(Boolean).join(' ');
    return `
      ${/* `tooltip` (2026-09-09): a reason for a row whose LABEL is already
           unambiguous — a disabled "Create new" needs to say why, and a hint
           line under two words is a paragraph where a hover will do. On the ROW,
           not the button: a `disabled` button fires no pointer events, so a
           tooltip on it never shows. */''}
      <div class="lmenu__row" data-lmenu-row="${i}"${
        it.tooltip ? ` data-tooltip="${esc(it.tooltip)}" tabindex="0"` : ''}>
        <button class="${cls}" type="button" role="menuitem"
                ${it.disabled ? 'disabled' : ''}
                ${hasSub ? `aria-haspopup="menu" aria-expanded="false" data-lmenu-sub="${i}"`
                         : `data-lmenu-pick="${esc(it.value)}"`}>
          ${it.icon ? `<span class="lmenu__icon">${it.icon}</span>` : ''}
          <span class="lmenu__label">${esc(it.label)}
            ${it.hint ? `<span class="lmenu__hint">${esc(it.hint)}</span>` : ''}</span>
          ${it.tag ? `<span class="lmenu__tag">${esc(it.tag)}</span>` : ''}
          ${hasSub ? `<span class="lmenu__chev">${CHEVRON}</span>` : ''}
        </button>
        ${hasSub ? `<div class="lmenu lmenu--sub" role="menu" data-lmenu-subof="${i}" hidden>
          ${it.items.map(x => itemHtml(x)).join('')}
        </div>` : ''}
      </div>`;
  }

  function open(anchor, items, pick, opts) {
    close();
    anchorEl = anchor;
    onPick = pick;
    align = (opts && opts.align) === 'left' ? 'left' : 'right';

    root = document.createElement('div');
    const picker = !!(opts && (opts.search || opts.title));
    root.className = picker ? 'lmenu lmenu--picker' : 'lmenu';
    root.setAttribute('role', 'menu');
    key = 0;
    const rows = items.map(x => itemHtml(x)).join('');
    if (picker) {
      const sr = opts.search || null;
      const ph = sr && sr.placeholder ? sr.placeholder : 'Search';
      root.innerHTML = `
        ${opts.title ? `<p class="lmenu__title">${esc(opts.title)}</p>` : ''}
        ${sr ? `<label class="lms-dd__search lmenu__search">
          <input class="lms-dd__search-input" data-lmenu-search type="text" placeholder="${esc(ph)}"
                 autocomplete="off" aria-label="${esc(ph)}">
          <span class="lms-dd__search-icon">${SEARCH}</span>
        </label>` : ''}
        <div class="lmenu__list">${rows}
          <p class="lmenu__empty" data-lmenu-empty hidden>${esc(sr && sr.noMatch ? sr.noMatch : 'No matches')}</p>
        </div>`;
    } else {
      root.innerHTML = rows;
    }
    document.body.appendChild(root);
    if (anchor) { anchor.setAttribute('aria-expanded', 'true'); }
    if (picker) { root.setAttribute('aria-label', opts.title || 'Menu'); }

    /* 🚩 BEFORE `place()`, because `place` measures the box to decide where it
       goes — setting the width afterwards would position a menu of one width and
       paint one of another. `border-box` is global (`* { box-sizing }`), so the
       anchor's rect is the whole button and the menu's is the whole menu:
       assigning one to the other needs no padding or border arithmetic. Both
       bounds are overridden, or the component's own min/max would clamp an
       anchor narrower than 216 or wider than 300 — the second is the live case,
       since a 313px rail's button is both. */
    if (opts && opts.matchAnchor && anchor) {
      const w = anchor.getBoundingClientRect().width;
      if (w) { root.style.width = Math.round(w) + 'px'; root.style.minWidth = '0'; root.style.maxWidth = 'none'; }
    }

    place(root, anchor);
    bind(root, items);
    const box = root.querySelector('[data-lmenu-search]');
    if (box) { bindSearch(root, box); box.focus(); }
    return root;
  }

  /* The picker's filter: hide rows whose label does not contain the query,
     show the empty line when none are left, Enter takes the only one. */
  function bindSearch(el, box) {
    const rows = () => Array.from(el.querySelectorAll('.lmenu__list > .lmenu__row'));
    const empty = el.querySelector('[data-lmenu-empty]');
    box.addEventListener('input', () => {
      const q = box.value.trim().toLowerCase();
      let shown = 0;
      rows().forEach(r => {
        const lbl = (r.querySelector('.lmenu__label') || r).textContent.toLowerCase();
        const hit = !q || lbl.includes(q);
        r.hidden = !hit;
        if (hit) { shown++; }
      });
      if (empty) { empty.hidden = shown > 0; }
      /* A heading names the unfiltered list (*Recent*); a filtered one is a
         search result, so the heading steps aside while there is a query. */
      el.querySelectorAll('.lmenu__list > .lmenu__heading').forEach(h => { h.hidden = !!q; });
    });
    box.addEventListener('keydown', e => {
      if (e.key !== 'Enter') { return; }
      const left = rows().filter(r => !r.hidden);
      if (left.length !== 1) { return; }
      e.preventDefault();
      const btn = left[0].querySelector('[data-lmenu-pick]');
      if (btn && !btn.disabled) { btn.click(); }
    });
  }

  /* Fixed coordinates, measured after the menu is in the document so the box
     being positioned is the box that will be painted. */
  function place(el, anchor) {
    const a = anchor.getBoundingClientRect();
    const m = el.getBoundingClientRect();
    const gap = 6;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    let top = a.bottom + gap;
    if (top + m.height > vh - 8) {
      const above = a.top - m.height - gap;
      top = above >= 8 ? above : Math.max(8, vh - m.height - 8);
    }
    /* Shares an edge with the anchor, then clamped either way — an anchor near a
       viewport edge would otherwise push the menu off-screen. */
    let left = align === 'left' ? a.left : a.right - m.width;
    left = Math.max(8, Math.min(left, vw - m.width - 8));

    el.style.top = Math.round(top) + 'px';
    el.style.left = Math.round(left) + 'px';
  }

  function placeSub(sub, row) {
    const r = row.getBoundingClientRect();
    const s = sub.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    let left = r.right + 2;
    if (left + s.width > vw - 8) { left = r.left - s.width - 2; }   // flip
    let top = r.top;
    if (top + s.height > vh - 8) { top = Math.max(8, vh - s.height - 8); }

    sub.style.top = Math.round(top) + 'px';
    sub.style.left = Math.round(Math.max(8, left)) + 'px';
  }

  function bind(el, items) {
    /* TWO LEVELS (owner call 2026-09-09: *"move the item types inside the nested
       menu under Create"*). Closing "everything except this one" was right while
       there was one level; with two it shut a submenu's own PARENT the moment a
       child opened. What has to close is the SIBLINGS — anything that is neither
       the newly-opened panel nor an ancestor of it. */
    const closeSubs = except => {
      el.querySelectorAll('.lmenu--sub').forEach(s => {
        if (s === except || (except && s.contains(except))) { return; }
        s.hidden = true;
        const t = el.querySelector(`[data-lmenu-sub="${s.dataset.lmenuSubof}"]`);
        if (t) { t.setAttribute('aria-expanded', 'false'); }
      });
    };

    const openSub = trigger => {
      const i = trigger.dataset.lmenuSub;
      const sub = el.querySelector(`[data-lmenu-subof="${i}"]`);
      if (!sub) { return; }
      closeSubs(sub);
      sub.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      placeSub(sub, trigger.closest('.lmenu__row'));
    };

    el.addEventListener('click', e => {
      const sub = e.target.closest('[data-lmenu-sub]');
      if (sub) {
        e.stopPropagation();
        const i = sub.dataset.lmenuSub;
        const panel = el.querySelector(`[data-lmenu-subof="${i}"]`);
        if (panel && !panel.hidden) { closeSubs(null); } else { openSub(sub); }
        return;
      }
      const pick = e.target.closest('[data-lmenu-pick]');
      if (pick) {
        e.stopPropagation();
        const value = pick.dataset.lmenuPick;
        const cb = onPick;
        close();
        if (cb) { cb(value); }
      }
    });

    /* Hover opens a submenu too — a mouse expects it, and waiting for a click on
       a chevron that already looks like a disclosure feels broken. */
    el.addEventListener('mouseover', e => {
      const row = e.target.closest('.lmenu__row');
      if (!row) { return; }
      /* `:scope >` — a row that CONTAINS a submenu also contains that submenu's
         rows, so an unscoped query from a parent row found a grandchild's
         trigger and opened the wrong panel. */
      const trigger = row.querySelector(':scope > [data-lmenu-sub]');
      if (trigger) { openSub(trigger); return; }
      /* A leaf row closes whatever is open BESIDE it, at its own level and
         below — not the panel it is sitting in, which is what `closeSubs(null)`
         used to do from a nested row. */
      const mine = row.closest('.lmenu');
      el.querySelectorAll('.lmenu--sub').forEach(sub => {
        if (sub.parentElement && sub.parentElement.closest('.lmenu') === mine) {
          sub.hidden = true;
          const t = el.querySelector(`[data-lmenu-sub="${sub.dataset.lmenuSubof}"]`);
          if (t) { t.setAttribute('aria-expanded', 'false'); }
        }
      });
    });
  }

  /* Anywhere else closes. Capture phase, so a consumer's own click handler cannot
     swallow the dismissal first. */
  document.addEventListener('mousedown', e => {
    if (!root) { return; }
    if (e.target.closest('.lmenu')) { return; }
    if (anchorEl && anchorEl.contains(e.target)) { return; }
    close();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root) { close(); } });
  window.addEventListener('resize', () => { if (root) { close(); } });
  window.addEventListener('scroll', e => {
    if (!root) { return; }
    if (e.target && e.target.closest && e.target.closest('.lmenu')) { return; }
    close();
  }, true);

  /* The glyphs the listings' `Add … ▾` menus use.
     -------------------------------------------------------------------------
     Here because there were already TWO identical copies — `ASM-01` and
     `QBK-01` — and `CRS-01` was about to make a third (owner call 2026-09-09:
     *"use icons like we have in add assessment button menu"*). Three copies of
     one glyph is how two of them end up different, which on an icon reads as two
     different actions. The menu is the right owner: every consumer of these
     already has it loaded, and these are the rows' furniture rather than any one
     page's art.

     🚩 16px AS OF 2026-11-12, which is the Contextual Menu's leading-icon size
     (`[SDS: Contextual Menu 7654:9190]`, and the SDS icon scale has no 18).
     They were 18 on the reasoning that the glyph should match the rows' label
     size; the component sizes the icon against the 32px ROW, not the type.
     `.lmenu__icon` sizes the BOX and scales whatever is in it, so a caller
     passing an older 18px glyph still lands at 16 — these are corrected because
     they are the module's own, not because anything would break. */
  const ICON = {
    import: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>',
    create: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    /* Darwin AI's own mark (2026-09-28), not a generic sparkle — `CRS-03`'s
       *Build with AI* uses this exact asset, and an agent that is one brand in the
       builder and a stroke glyph in the menu that opens it is two agents as far as
       the reader is concerned. An `<img>` because it is a two-part gradient the
       icon rail's `currentColor` cannot express, which is the same reason the
       global header carries it as a file. */
    ai: '<img src="../src/assets/img/sds-icon-darwin-ai.svg" width="16" height="16" alt="">',
  };

  return { open, close, ICON, isOpen: () => !!root };
})();
