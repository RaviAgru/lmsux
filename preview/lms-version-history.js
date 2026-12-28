/* =============================================================================
   DOM-115 · Version history — shared panel
   -----------------------------------------------------------------------------
   [Figma qQgKJmYhSgDt0UUZdRoMWW node 215-28618] — a timeline: newest at the top
   with a filled dot and a "Latest" pill, older entries strung on a connecting
   rule.

   Extracted from `course-builder.js` the moment `CRS-01`'s row kebab needed the
   same panel. Every versioned record in this product eventually wants it —
   `OBJ-01` already offers "See version history" as a stub — and a second copy is
   how the restore rule below quietly becomes two different rules.

   **L13: saving an edit IS the new version.** So this is a log of saves, not of a
   command. An entry has an author and a time and nothing to configure, and there
   is no "create version" control anywhere on the panel.

   **Restore adds; it does not roll back.** The host writes the chosen snapshot as
   a NEW version above the current one, so both the version restored *from* and
   the one restored *to* stay in the history and stay restorable. A destructive
   rollback would contradict L13 the moment somebody wanted the newer one back,
   and a history that only grows is the only shape that stays honest under an
   implicit-versioning rule. The module enforces the SHAPE — Restore is absent
   from the latest row, where it would do nothing — and the host performs the
   write, because only the host knows which store the record lives in.

   Usage:
     LMSVersionHistory.open({
       title:       'Operations Talent Mapping',   // meta line under the heading
       versions:    [{ no, at, by:{name,imageUrl}, snapshot }],   // any order
       previewHref: no => `course-preview.html?id=crs_1&v=${no}`, // null hides Preview
       onRestore:   no => { …host writes… return updatedVersionsArray; },
     });
     LMSVersionHistory.close();

   `onRestore` returns the new list so the panel repaints from what was actually
   written rather than from what it assumed would be.

   The panel is built on demand and reused, the same way `GLB-11` builds its
   dialog — a fourth copy of the overlay shell in page markup is a fourth place
   for it to drift.
   ============================================================================= */

window.LMSVersionHistory = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* The same Darwin AI mark the header and the builders carry — this summary is
     agent-written, and the mark is how the product says so. */
  const AI_MARK = '<img src="../src/assets/img/sds-icon-darwin-ai.svg" width="12" height="12" alt="">';

  const ICON = {
    /* Counter-clockwise arrow — "bring that back", not "undo the last thing".
       Restore adds the old version on top, so the glyph must not read as a
       rollback. */
    restore: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>',
    /* The same left chevron `DOM-112`'s back button draws, at the same weight —
       two panels with a back step should not have two different arrows. */
    back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    kebab: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  };

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* "Jan 12, 2026, 12:24 PM" — the Figma's own format, 12-hour with a meridiem,
     because a version list is read as a narrative rather than scanned as data. */
  function stamp(iso) {
    const d = new Date(iso);
    if (isNaN(d)) { return String(iso || ''); }
    const h = d.getHours(), h12 = h % 12 || 12;
    return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}, ${h12}:${
      String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }

  let dom = null;
  let cfg = null;

  function build() {
    const backdrop = document.createElement('div');
    backdrop.className = 'csp-backdrop';

    const panel = document.createElement('aside');
    /* Small: the body is a timeline of dates and names and needs no more width. */
    panel.className = 'overlay-panel lo-panel lo-panel--small vh-panel';
    panel.setAttribute('aria-label', 'Version history');
    panel.setAttribute('aria-hidden', 'true');
    /* BACK, before the title — `DOM-112`'s shape exactly (its own back chevron
       sits in the same slot for the same reason), because a panel opened FROM
       another panel has somewhere to return to and a panel opened from a menu
       does not. `cfg.onBack` is what decides: absent, the button stays hidden and
       the head is what it always was.

       BACK AND CLOSE ARE NOT THE SAME BUTTON, which is why both are here. Back
       returns to whatever opened this — the settings panel, still scrolled where
       it was. Close dismisses the stack and puts you back on the page. One
       control doing both would be a guess about which the admin meant. */
    panel.innerHTML = `
      <div class="lo-panel__head">
        <button class="cb-icon-btn vh-back" type="button" data-tooltip="Back" hidden
                style="border:none;background:none;flex:none">${ICON.back}</button>
        <span class="vh-id">
          <h2 class="lo-panel__title">Version History</h2>
          <span class="vh-meta"></span>
        </span>
        <button class="cb-icon-btn vh-close" type="button" aria-label="Close version history"
                style="border:none;background:none;flex:none">${ICON.close}</button>
      </div>
      <div class="lo-panel__body vh-body"></div>`;

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);

    dom = { backdrop, panel,
            meta: panel.querySelector('.vh-meta'),
            body: panel.querySelector('.vh-body'),
            back: panel.querySelector('.vh-back'),
            close: panel.querySelector('.vh-close') };

    dom.close.addEventListener('click', close);
    /* THE BACKDROP GOES BACK, not closes, when there is somewhere to go back to.
       Clicking outside a stacked panel means "I am done with this one" — and the
       thing underneath it is the panel you came from, which is still on screen
       behind the dim. Dismissing both would throw away a surface the admin never
       asked to leave. */
    dom.backdrop.addEventListener('click', () => (cfg && cfg.onBack ? goBack() : close()));
    dom.back.addEventListener('click', goBack);
    dom.panel.addEventListener('click', onClick);
    /* Outside the kebab closes it — the panel's own click handler runs first and
       returns early for its own hooks, so this only fires for everything else. */
    dom.panel.addEventListener('click', e => {
      if (e.target.closest('[data-vh-menu],.row-actions__menu')) { return; }
      dom.panel.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
      dom.panel.querySelectorAll('[data-vh-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen()) { close(); }
    });
  }

  /* The summary. NOT a language model — it is derived from what the record
     actually differs by, and where the data does not say, it says that instead of
     inventing a change. `v.summary` wins if the host has one (a real audit line
     beats a derived sentence); otherwise it is built from the version's own
     fields, and the first version gets the one thing that is always true of it.

     🚩 §12.73: no version record carries a DIFF. `_versions.seed.js` has an
     author, a timestamp and a number, so a real "what changed" needs the audit
     trail (`OBJ-04`/`ASM-05`) joined to it — which is a data question, not a
     rendering one. Until then this reads as an honest summary of what IS known,
     and it never claims a field changed that nothing recorded. */
  function summary(v, latest) {
    if (v.summary) { return v.summary; }
    if (v.no === 1) { return 'First version — created and saved.'; }
    const bits = [];
    if (v.note) { bits.push(v.note); }
    if (v.durationMinutes != null) { bits.push(`duration set to ${v.durationMinutes} min`); }
    if (v.status) { bits.push(`status ${v.status}`); }
    if (bits.length) { return bits.join(' · '); }
    return latest
      ? 'Latest save. No change detail was recorded for this version.'
      : 'Saved. No change detail was recorded for this version.';
  }

  /* WHAT A ROW'S MENU WOULD CONTAIN — asked by the renderer AND by the click,
     so a kebab is drawn only where it has something to open (owner-reported
     2026-09-21: *"nothing happens on clicking this, the menu does not show
     up"*).
     ---------------------------------------------------------------------------
     Both items are conditional: Preview needs a `previewHref` and Restore is
     absent on the LATEST version, because restoring the version you are already
     on is a no-op dressed as an action. For an OBJECT there is no preview — see
     `OBJ-01`'s note, `OBJ-06` renders the current record and pointing it at a
     version would show the wrong thing while looking right — so on an object's
     latest row both were absent and the menu correctly refused to open. What was
     wrong is that the BUTTON was still drawn: the click was handled, the guard
     fired, and nothing happened, which reads as broken rather than as empty. */
  function menuItems(no) {
    const isLatest = sorted()[0] && sorted()[0].no === no;
    const items = [];
    if (cfg.previewHref) { items.push(['preview', `Preview v.${no}`, ICON.eye]); }
    if (cfg.onRestore && !isLatest) { items.push(['restore', `Restore v.${no}`, ICON.restore]); }
    return items;
  }

  function onClick(e) {
    /* The kebab. Built here rather than as markup in the row because both items
       are conditional — Restore is absent on the latest version and when the host
       gives no `onRestore`, Preview is absent when it gives no `previewHref` —
       and an empty menu should not open at all. */
    const mk = e.target.closest('[data-vh-menu]');
    if (mk) {
      e.stopPropagation();
      const openAlready = mk.getAttribute('aria-expanded') === 'true';
      dom.panel.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
      dom.panel.querySelectorAll('[data-vh-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (openAlready) { return; }

      const no = Number(mk.dataset.vhMenu);
      /* Icons, because two items that read as a wall of text are two items you
         have to finish reading to tell apart — and the eye and the restore arrow
         already carry those meanings on the row this menu replaced. */
      const items = menuItems(no);
      if (!items.length) { return; }

      const menu = document.createElement('div');
      menu.className = 'row-actions__menu';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = items.map(([k, label, icon]) =>
        `<button class="row-actions__menu-item row-actions__menu-item--icon" role="menuitem"
                 data-vh-${k}="${no}"><span class="row-actions__menu-icon">${icon}</span>${label}</button>`).join('');
      mk.parentElement.appendChild(menu);
      mk.setAttribute('aria-expanded', 'true');
      return;
    }

    const pv = e.target.closest('[data-vh-preview]');
    if (pv) {
      const href = cfg.previewHref && cfg.previewHref(Number(pv.dataset.vhPreview));
      /* A new tab, so the old version sits beside the current one rather than
         replacing it — comparing is the reason to open a version at all. */
      dom.panel.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
      if (href) { window.open(href, '_blank', 'noopener'); }
      return;
    }
    const rs = e.target.closest('[data-vh-restore]');
    if (rs && cfg.onRestore) {
      dom.panel.querySelectorAll('.row-actions__menu').forEach(m => m.remove());
      const next = cfg.onRestore(Number(rs.dataset.vhRestore));
      /* Repaint from what the host actually wrote. If it returns nothing the host
         declined — leave the panel exactly as it was rather than guessing. */
      if (Array.isArray(next)) { cfg.versions = next; render(); }
    }
  }

  /* Newest first, whatever order the host keeps them in — the panel reads top-down
     and the latest save is the one an admin is checking against. */
  const sorted = () => (cfg.versions || []).slice().sort((a, b) => b.no - a.no);

  function render() {
    dom.meta.textContent = cfg.title || '';
    const list = sorted();

    dom.body.innerHTML = list.length
      ? `<ol class="vh">${list.map((v, i) => {
          const latest = i === 0;
          const who = (v.by && v.by.name) || 'Unknown';
          return `<li class="vh__row${latest ? ' is-latest' : ''}">
            <span class="vh__rail" aria-hidden="true"><span class="vh__dot"></span></span>
            <span class="vh__main">
              <span class="vh__line">
                <span class="vh__when">${esc(stamp(v.at))} (v.${v.no})</span>
                ${latest ? '<span class="vh__latest">Latest</span>' : ''}
              </span>
              <span class="vh__by">
                <span class="course-table__avatar">${v.by && v.by.imageUrl
                  ? `<img src="${esc(v.by.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">`
                  : ''}<span class="course-table__avatar-initial">${esc(who[0])}</span></span>
                <span class="vh__name">${esc(who)}</span>
              </span>
              ${/* WHAT CHANGED. A date, an author and a version number tell you a
                   save happened; none of them tell you whether this is the
                   version you want, which is the only question this panel is
                   opened to answer. Marked as AI-written, because it is a
                   summary and not a field somebody typed — and because a wrong
                   one should read as a guess rather than as a record. */''}
              ${summary(v, latest) ? `<span class="vh__sum">
                <span class="vh__sum-mark" aria-hidden="true">${AI_MARK}</span>
                <span class="vh__sum-text">${esc(summary(v, latest))}</span>
              </span>` : ''}
            </span>
            ${/* One kebab, not two icons (owner call 2026-09-04). Restore and
                 Preview are both rare and one of them is consequential; a pair
                 of bare icons on every row read as the row's primary content and
                 put Restore one mis-click from the version you were reading. */''}
            ${menuItems(v.no).length ? `
              <span class="vh__acts">
                <div class="row-actions__kebab-wrap">
                  <button class="cb-icon-btn" type="button" data-vh-menu="${v.no}"
                          aria-haspopup="menu" aria-expanded="false"
                          aria-label="Actions for v.${v.no}" data-tooltip="Actions">${ICON.kebab}</button>
                </div>
              </span>` : ''}
          </li>`;
        }).join('')}</ol>`
      : `<p class="vh__empty"><strong>No history yet</strong>
           <span>Every save adds a version. This record has only ever been saved once.</span></p>`;
  }

  /* Close first, THEN hand control back: the host's `onBack` re-shows whatever
     opened this, and running it while this panel is still up would put two
     panels on screen for a frame. */
  function goBack() {
    const back = cfg && cfg.onBack;
    close();
    if (back) { back(); }
  }

  function open(options) {
    cfg = options || {};
    if (!dom) { build(); }
    /* Per-open, not per-build: the same panel serves a host that has a back
       destination and one that does not, and the button has to follow the CALL
       rather than the first call. */
    dom.back.hidden = !cfg.onBack;
    dom.back.setAttribute('aria-label', cfg.backLabel || 'Back');
    render();
    dom.backdrop.classList.add('is-open');
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => dom.close.focus());
  }

  function close() {
    if (!dom) { return; }
    dom.backdrop.classList.remove('is-open');
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
  }

  const isOpen = () => !!dom && dom.panel.classList.contains('is-open');

  return { open, close, isOpen, stamp };
})();
