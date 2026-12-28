/* GLB-26 · Settings field helpers
   ============================================================================
   The markup vocabulary of a settings page — a labelled field, a toggle row, a
   dropdown, a radio group, a paired group — extracted from `course-builder.js`
   so a second settings surface does not rewrite it.

   `CRS-03`'s Publish settings defined these as page functions. `ASM-02.B` needs
   the same layout (owner call 2026-09-04: "use the same layout that we used in
   the course publish settings page"), and copying eighty lines of markup into a
   second page is precisely the fork the component mandate forbids: the two
   copies would drift on the first change to either.

   The classes are unchanged — `.cb-settings`, `.cb-field`, `.cb-toggle-row`,
   `.folder-filter`, `.csp-radio-*`. This module owns no CSS. It is the assembly,
   not the design.

   Two behaviours are page-specific and injected rather than assumed:

     configure({ error, badge, info })

       `wide: true` on a field spans it across both grid columns — for a control
       that is a measure rather than a value (a textarea, a list, a picker).
       `.cb-field--wide` is `CRS-03`'s, so the two surfaces span the same way.

       error(key)  → a message string, or null. `CRS-03` shows publish-gate
                     errors here; `ASM-02.B` has none yet and passes nothing.
       badge(key)  → HTML appended under the control. `CRS-03` renders its
                     `GLB-03` inheritance badge; another page may render nothing.
       info(text)  → the `GLB-16` info dot. Defaults to a plain title attribute
                     if the page has no tooltip component loaded.

   Defaults are no-ops, so a page that wants none of the three calls nothing.

   🚩 `course-builder.js` still has its own copies and has NOT been moved onto
   this module. Its versions are wired to `shownError`, `tierBadge` and
   `infoDot`, which map onto the three hooks above, so the move is mechanical —
   but `CRS-03` is the most-exercised surface in the preview and swapping its
   field renderer is not a change to make in the same pass as a new page. Next
   time either is touched.

   Usage:
     const F = LMSSettingsFields;
     F.configure({ info: t => LMSInfo.dot(t) });
     F.field('Pass mark', 'passMark', F.suffix(F.number('passMark', 70), '%'))
*/
window.LMSSettingsFields = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  let hooks = { error: () => null, badge: () => '', info: null };

  /* 🚩 IT RETURNS THE HOOKS IT REPLACED (2026-11-10). This module is a
     SINGLETON and more than one surface can be alive on a page — `CRS-03` hosts
     its own settings form and `DOM-145`'s panels at the same time — so a host
     that points `error` at its own validation has to be able to put back
     whatever was there rather than clobbering the other surface's. Returning the
     previous set is the smallest thing that makes that possible, and it costs a
     caller who does not care exactly nothing. */
  function configure(next) {
    const prev = hooks;
    hooks = Object.assign({}, hooks, next || {});
    return prev;
  }

  /* `GLB-16`, byte for byte as `CRS-03` renders it — same class, same role, same
     icon. A settings page whose info dots look or behave differently from the
     other settings page is two components pretending to be one. */
  const INFO_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

  function infoDot(text) {
    if (!text) { return ''; }
    if (hooks.info) { return hooks.info(text); }
    return `<span class="lms-info-dot" tabindex="0" role="note"
                  aria-label="${esc(text)}" data-tooltip="${esc(text)}">${INFO_ICON}</span>`;
  }

  /* A labelled control with its hint, error and badge in the order the settings
     page has always used: label, control, then the notes UNDER it. A hint beside
     the control reads as a second field rather than as a note about the first. */
  function field(label, key, control, opts) {
    const o = opts || {};
    const err = hooks.error(key);
    return `
      <div class="cb-field${err ? ' has-error' : ''}${o.fill ? ' cb-field--fill' : ''}${o.wide ? ' cb-field--wide' : ''}${o.half ? ' cb-field--half' : ''}${o.disabled ? ' is-disabled' : ''}" data-cb-key="${esc(key)}">
        <label class="cb-field__label">${esc(label)}${o.required ? '<span class="cb-req">*</span>' : ''}${infoDot(o.info)}</label>
        ${control}
        ${err ? `<p class="cb-field__err">${esc(err)}</p>`
              : (o.hint ? `<p class="cb-field__hint">${o.hintHtml ? o.hint : esc(o.hint)}</p>` : '')}
        ${/* `badge: false` SUPPRESSES THE PAGE'S SLOT, for a field drawn in more
             than one place at once (2026-11-06, the multi-evaluator). The badge
             is a statement ABOUT the field — `GLB-03`'s inheritance tier on
             `CRS-03`, `GLB-45`'s `Previous:` revert here — and one field printed
             four times would print its revert four times, four controls each
             offering to undo the same edit. The field's HOME keeps the badge;
             the repeats are controls only. The default is unchanged. */''}
        ${o.badge === false ? '' : hooks.badge(key)}
      </div>`;
  }

  /* `opts.wide` (2026-11-26): spans both columns, as `field`'s does — first
     user `DOM-145`'s *Enable online meeting*. */
  function toggle(key, label, hint, value, opts) {
    const o = opts || {};
    return `
      <div class="cb-field${o.wide ? ' cb-field--wide' : ''}${o.disabled ? ' is-disabled' : ''}" data-cb-key="${esc(key)}">
        <div class="cb-toggle-row">
          ${/* Switch first — the platform pattern, see `.cb-toggle-row`. */''}
          <button class="sds-toggle" role="switch" type="button" data-cb-toggle="${esc(key)}"
                  aria-checked="${value ? 'true' : 'false'}" aria-label="${esc(label)}"
                  ${o.disabled ? 'disabled' : ''}></button>
          <div>
            <span class="cb-field__label">${esc(label)}${infoDot(o.info)}</span>
            ${hint ? `<p class="cb-field__hint">${o.hintHtml ? hint : esc(hint)}</p>` : ''}
            ${hooks.badge(key)}
          </div>
        </div>
      </div>`;
  }

  /* `GLB-23`'s dropdown shape. Not a native `<select>`, which ignores every SDS
     token and cannot be styled — the reason that component exists at all. */
  function select(key, options, value, opts) {
    const o = opts || {};
    const current = (options.find(([v]) => v === value) || [])[1] || o.empty || 'Select';
    return `
      <div class="folder-filter cb-select${o.disabled ? ' is-disabled' : ''}" data-cb-select="${esc(key)}">
        <button class="folder-filter__trigger" type="button" data-cb-select-trigger="${esc(key)}"
                aria-expanded="false" aria-haspopup="listbox" ${o.disabled ? 'disabled' : ''}>
          <span class="folder-filter__value"><span class="folder-filter__label">${esc(current)}</span></span>
          <span class="folder-filter__chevron">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </button>
        <div class="folder-filter__list" role="listbox" data-cb-select-list="${esc(key)}" hidden>
          ${o.empty ? `<button class="folder-filter__option${value == null ? ' folder-filter__option--selected' : ''}"
                   type="button" data-cb-set="${esc(key)}" data-value="">
             <span class="folder-filter__option-name">${esc(o.empty)}</span></button>` : ''}
          ${options.map(([v, l]) => `
            <button class="folder-filter__option${value === v ? ' folder-filter__option--selected' : ''}"
                    type="button" data-cb-set="${esc(key)}" data-value="${esc(v)}">
              <span class="folder-filter__option-name">${esc(l)}</span></button>`).join('')}
        </div>
      </div>`;
  }

  function radioGroup(key, options, value, opts) {
    const o = opts || {};
    return `<div class="csp-radio-group${o.inline ? ' csp-radio-group--inline' : ''}" role="radiogroup">
      ${options.map(([v, l, hint]) => `
        <label class="csp-radio-row cb-radio" data-cb-radio="${esc(key)}" data-value="${esc(v)}">
          <span class="csp-radio-input${value === v ? ' is-selected' : ''}">
            <span class="csp-radio-dot"></span>
          </span>
          <input type="radio" name="cb-${esc(key)}" class="sds-sr-only"
                 ${value === v ? 'checked' : ''} ${o.disabled ? 'disabled' : ''}>
          ${/* The per-option hint is an info dot beside the label now (owner call
               2026-11-03: *"move this to info tooltips beside options"*) — it was
               a line of body text under each option, which made a three-option
               group a six-line block. The dot keeps the explanation one hover
               away without the group paying for it in height. */''}
          <span class="csp-radio-label">${esc(l)}${hint ? infoDot(hint) : ''}</span>
        </label>`).join('')}
    </div>`;
  }

  function number(key, value, opts) {
    const o = opts || {};
    return `<input class="sds-input cb-input--narrow" type="number"
                   ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''}
                   value="${esc(value)}" data-cb-field="${esc(key)}" ${o.disabled ? 'disabled' : ''}>`;
  }

  /* A unit that belongs to the number, not to the label — "70 %" reads as one
     value, "Pass mark (%)" makes the reader carry the unit down to the box. */
  /* 🚩 `o.boxed` (2026-11-23, owner call: *"use the sds input with seats in
     the grey box inside the field pattern"*) — SDS Text Field's SUFFIX BOX: one
     32px bordered field, the unit in a `bg-neutralGrey-light3` box flush on its
     right edge. The default stays the inline word beside a narrow box, which
     every other host still draws; a variant, not a fork. The field takes its
     column's width, as an SDS text field does (min 200). */
  function suffix(control, unit, o) {
    if (o && o.boxed) {
      return `<span class="cb-suffix cb-suffix--boxed">${control}<span class="cb-suffix__box">${esc(unit)}</span></span>`;
    }
    return `<span class="cb-suffix">${control}<span>${esc(unit)}</span></span>`;
  }

  /* Two controls that are one decision — a toggle and the number it reveals.
     Held in one grid cell so the dependant stacks under its trigger instead of
     flowing into the next column. */
  function group() {
    const parts = [].slice.call(arguments).filter(Boolean);
    return `<div class="cb-group">${parts.join('')}</div>`;
  }

  /**
   * A DATE RANGE — two dates that are one answer.  `.lms-daterange`
   *
   * Added 2026-10-13 for `CRS-03`'s Course Validity (owner call: *"Course
   * Validity to have date range picker"*). Not two `field()` calls side by side,
   * which is what the settings grid would otherwise make of them: two labels,
   * two info dots and two error lines for a single question, laid out in two
   * columns where they could land on different ROWS at a narrow width. The pair
   * is one control, so it is one control.
   *
   * `lms-assign-users.js` has its own `.au-dates` copy of this shape — a from, a
   * word between them and a to. 🚩 Not ported in this pass: that one carries a
   * suggested-due-date affordance underneath that this has no concept of, and
   * swapping it blind is the kind of change that gets made in the same commit as
   * something else and then cannot be reviewed on its own. It is the obvious
   * second consumer, and the reason this lives here rather than in `CRS-03`.
   *
   * @param keys  `[fromKey, toKey]` — each input carries its own `data-cb-field`,
   *              so a host's existing field handler writes both with no new
   *              branch. That is the whole reason the keys are separate rather
   *              than one key holding a pair.
   * @param o.openEnded  label the empty TO as optional and say what empty means.
   *              Off by default: a range with no end is a real answer for a
   *              validity window and a mistake for a booking.
   * @param o.min  an ISO date the TO cannot precede — pass the current FROM, so
   *              the browser's own picker greys out the impossible half rather
   *              than leaving it to be caught on submit.
   */
  /* 🚩 `o.type` MAKES THIS A RANGE OF TIMES TOO (2026-11-10, for `ILT-02`'s slot
     From/To). A variant, not a second function: the SHAPE is the whole component
     — two legs under one label, an arrow between them, wrapping rather than
     squashing — and only the input's `type` differs. A `timeRange()` beside this
     would be forty identical lines waiting to drift on the first change to
     either. The class stays `.lms-daterange`, named for the first caller the way
     this repo names components, not re-coined per type. */
  function dateRange(keys, values, o) {
    const cfg = o || {};
    const [kFrom, kTo] = keys;
    const [vFrom, vTo] = values;
    const type = cfg.type === 'time' ? 'time' : 'date';
    /* `legends: false` (2026-11-25, `ILT-02`'s slot When row): the legs keep
       their aria-labels but draw no From/To line, so the pair can sit beside a
       plain field with the inputs on one baseline. The arrow says *range*. */
    const legends = cfg.legends !== false;
    const one = (key, value, label, extra) => `
      <label class="lms-daterange__leg">
        ${legends ? `<span class="lms-daterange__legend">${esc(label)}</span>` : ''}
        <input class="sds-input lms-daterange__input" type="${type}"
               value="${esc(value || '')}" data-cb-field="${esc(key)}"
               aria-label="${esc(label)}" ${extra || ''}>
      </label>`;
    return `
      <div class="lms-daterange" data-cb-daterange="${esc(kFrom)}">
        ${one(kFrom, vFrom, cfg.fromLabel || 'From')}
        ${/* AN ARROW, NOT THE WORD "to". The legends already read *From* and
             *To*; a third "to" between them says it twice, and at a narrow width
             the word wraps while the glyph never does. */''}
        <span class="lms-daterange__sep" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </span>
        ${one(kTo, vTo, cfg.toLabel || 'To', cfg.min ? `min="${esc(cfg.min)}"` : '')}
      </div>`;
  }

  function sectionTitle(text) { return `<h2 class="cb-sec__title">${esc(text)}</h2>`; }

  function note(text) { return `<p class="cb-note">${esc(text)}</p>`; }

  /* ---- The page ----------------------------------------------------------
     `CRS-03`'s Publish settings shell: a sticky pill bar across the top, then
     one `<section>` per category with its own big title. Both were rebuilt by
     hand on `ASM-02.B` at first — small section headings, no nav — which is how
     "the same layout" turned into a different page. Now there is one shell.

     `sections` is `[{ key, label, render() }]`. The nav and the sections are
     generated from the same list, so a category cannot exist in one and not the
     other. */
  /**
   * @param {Array}  sections  `{key, label, render}`
   * @param {string} active    the category the nav shows as current
   * @param {{nav?: 'pills'|'side'}} [opts]
   *   `pills` (the default) is the horizontal chip row across the top of a
   *   full-width form. `side` is SDS `Tabs/Vertical` — a 212px column beside the
   *   form, which is what a PANEL wants: a chip row inside a 960px panel puts a
   *   second horizontal band under the panel's own head (added 2026-09-09 for
   *   `ASM-02.B`'s settings panel; `CRS-03` has rendered the same two shapes from
   *   its own copy since 09-08).
   * @param {1|2} [opts.columns]
   *   Field columns, 2 by default. **1 for a form that is mostly toggles**
   *   (owner call 2026-09-09 on `ASM-02.B`: *"use one column layout for these
   *   settings since a lot of them are toggles and create confusion"*). A toggle
   *   row is a label on the left and a switch at the far right of its column, so
   *   in two columns the right-hand column's LABEL sits between the left row's
   *   label and its switch — three things on one line that belong to two
   *   different settings. One column makes each row unambiguous, at the cost of
   *   a longer scroll. An OPTION, not a change of default: `CRS-03`'s settings
   *   are mostly inputs and selects, which pair up fine.
   */
  /**
   * A multi-line field — the SDS textarea, so a host stops writing its own.
   *
   * `rows` is a starting height only; the control resizes vertically and the CSS
   * carries a 72px floor. `attr` takes the host's own hook (`data-cb-field`,
   * `data-af`, …) exactly as `field()` does for inputs, so nothing about the
   * host's event handling changes.
   */
  function textarea(key, value, o) {
    const cfg = o || {};
    const attr = cfg.attr || `data-cb-field="${esc(key)}"`;
    return `<textarea class="sds-input sds-textarea" ${attr} rows="${cfg.rows || 4}"
              placeholder="${esc(cfg.placeholder || '')}"
              ${cfg.ariaLabel ? `aria-label="${esc(cfg.ariaLabel)}"` : ''}>${esc(value || '')}</textarea>`;
  }

  /**
   * The settings page shell.
   * @param opts.nav      'pills' (default) · 'side' (SDS `Tabs/Vertical`) ·
   *                      **'none'** — no map at all (added 2026-09-09 for
   *                      `ILT-02`'s event and slot panels). A nav is a way of
   *                      finding a section you cannot see; over two categories
   *                      and five fields, every one of them is already on screen,
   *                      so the column was a 212px label for a list of two.
   *                      Section titles still carry the structure.
   * @param opts.columns  1 for a single field column, else the two-up grid.
   */
  function page(sections, active, opts) {
    const o = opts || {};
    const mode = o.nav || 'pills';
    const pills = mode === 'pills';
    const flat = mode === 'none';
    const single = Number(o.columns) === 1;
    return `
      <div class="cb-full__body cb-settings-page${pills ? ' cb-settings-page--pills' : ''}${
        flat ? ' cb-settings-page--flat' : ''}${
        single ? ' cb-settings-page--single' : ''}">
        ${flat ? '' : `
        <nav class="cb-vnav${pills ? ' cb-vnav--pills' : ''}" aria-label="Settings categories">
          ${sections.map(t => `
            <button class="cb-vnav__item${t.key === active ? ' is-active' : ''}"
                    type="button" data-cb-subtab="${esc(t.key)}"
                    aria-current="${t.key === active}"
              ><span class="cb-vnav__label">${esc(t.label)}</span></button>`).join('')}
        </nav>`}
        <div class="cb-sections" data-cb-sections>
          ${sections.map(t => `
            <section class="cb-set-section" id="set-${esc(t.key)}" aria-label="${esc(t.label)}">
              ${/* `noTitle: true` — the section's `<h2>` is withheld (a variant,
                   added 2026-11-10 for `ILT-02`'s Add/Edit session panel). For
                   the FIRST section of a nav-less form, whose heading sits
                   directly under the panel head and restates it: a panel called
                   *Edit session* over an `Identity` rule over the session's own
                   identity fields says the same thing twice in two type sizes.
                   🚩 THE SECTION, ITS ID AND ITS `aria-label` ALL STAY. This
                   withholds a VISUAL heading, not the structure — the landmark
                   is still named for assistive technology, the anchor still
                   resolves, and a nav that lists it (none does here) would still
                   have its label. That is the whole difference between this and
                   the host leaving the section out. */''}
              ${t.noTitle ? '' : `<h2 class="cb-set-title">${esc(t.label)}</h2>`}
              ${/* `note` — a line under the section title saying something true
                   of every field in it (a variant, 2026-11-10 for `ILT-02`'s
                   *When*, which states the timezone its three controls are read
                   in). 🚩 NOT the per-PANEL subtitle removed on 2026-09-09:
                   those paraphrased the title above a list that stated its own
                   contents. This carries a FACT the fields cannot — a time
                   control shows 09:30 and has nowhere to say *in which zone* —
                   and it is withheld when the caller has nothing to say. */''}
              ${t.note ? `<p class="cb-set-sub">${esc(t.note)}</p>` : ''}
              ${/* `bare: true` — the SECTION supplies its own `.cb-settings`
                   blocks (a variant, added 2026-09-09 for `ILT-02`). One grid per
                   section is right when a section is a flat list of fields; a
                   host that groups ROWS deliberately — a toggle with the field it
                   governs beside it, a select alone on its own line — cannot
                   express that inside a single grid, because the grid pairs
                   whatever is adjacent in source order. Nesting a second
                   `.cb-settings` inside this one would make it one grid CELL, so
                   the wrapper has to be the host's to omit. */''}
              ${t.bare ? t.render() : `<div class="cb-settings">${t.render()}</div>`}
            </section>`).join('')}
        </div>
      </div>`;
  }

  /* The sticky bar's height, measured rather than assumed: it wraps to two rows
     at narrow widths, and a constant would be wrong at exactly the widths where
     the overlap is worst. A section scrolled to `top: 0` otherwise lands under
     the bar and loses its own heading — the one line that says the click
     worked. */
  function navOffset(root) {
    const nav = root && root.querySelector('.cb-vnav');
    if (!nav || getComputedStyle(nav).position !== 'sticky') { return 0; }
    /* ONLY A HORIZONTAL BAR OVERLAPS THE SECTIONS. The vertical nav is sticky
       too, but it sits BESIDE the form in its own column and covers nothing, so
       counting its height pushed the spy's line ~200px down the scroller — the
       panel opened reading "Attempts" while it was scrolled to the top of
       Scoring (caught in `ASM-02.B`'s settings panel, 2026-09-09). Keyed on the
       pills class rather than on measuring the nav's width against the
       scroller's: the class is what DECIDES the shape. */
    if (!nav.classList.contains('cb-vnav--pills')) { return 0; }
    return Math.round(nav.getBoundingClientRect().height);
  }

  /* 🚩 A CLICK OWNS THE HIGHLIGHT FOR A MOMENT (2026-11-13). This is what
     replaces the end-pad below — see `bindScrollspy`. A section near the end
     cannot bring its top to the spy's line, so the scroll clamps and the spy
     would otherwise award the highlight to whatever did reach it, which is never
     the thing that was clicked. Marking it here and ignoring the scroll this
     very call provokes settles it at the source: the click is a statement of
     intent, and the spy is a guess about where the reader is. The lock expires
     on a timer rather than on a sync count, because one `scrollTop` write can
     coalesce into several scroll events or none. */
  const SPY_LOCK_MS = 250;
  function markActive(root, sec) {
    if (!root || !sec) { return; }
    const key = sec.id.replace('set-', '');
    root.querySelectorAll('[data-cb-subtab]').forEach(b => {
      const on = b.dataset.cbSubtab === key;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-current', String(on));
    });
    return key;
  }

  function scrollTo(root, sec) {
    if (!root || !sec) { return; }
    const from = root.scrollTop;
    const delta = sec.getBoundingClientRect().top - root.getBoundingClientRect().top - navOffset(root);
    root.__spyLock = Date.now() + SPY_LOCK_MS;
    root.__spyKey = markActive(root, sec);
    // Clamped, or a target near the end asks for a scrollTop the container cannot
    // reach — the scroll simply stops short; the highlight above is unaffected.
    root.scrollTop = Math.max(0, Math.min(from + delta, root.scrollHeight - root.clientHeight));
  }

  /* 🚩 THE END-PAD IS GONE (owner call 2026-11-13: *"remove the blank scroll at
     the bottom"*), and what it was buying is bought a better way.
     ---------------------------------------------------------------------------
     It padded the column so the LAST section could reach the top of the
     scroller, because a section that cannot reach the spy's line never wins it
     and its nav item never lights. The cost is a strict function of how SHORT
     the last section is, which is why it only became unbearable today: the
     assessment panel's last section is the weightage table, and on a paper with
     no questions that is one line of text — **701px of white under a 1630px
     form**, which the author has to scroll through to be sure the form has
     ended.
     Two changes replace it, and neither is the patch this comment used to warn
     about (*"if scrolled to the very end, highlight the last item"*, which stole
     the highlight from whatever had actually been clicked):
       · a CLICK marks its own section and locks the spy for a moment
         (`scrollTo`), so a target that cannot reach the line keeps the highlight
         it was given rather than losing it to the scroll's resting place;
       · and the spy treats *scrolled to the bottom* as the last section, which
         is now only reachable by the reader's own scrolling — where it is simply
         true. The two cases the old patch confused are separated by WHO moved
         the scroll. */
  function bindScrollspy(root, onActive) {
    if (!root) { return () => {}; }
    const col = root.querySelector('[data-cb-sections]');
    const sections = [...root.querySelectorAll('.cb-set-section')];
    if (!sections.length) { return () => {}; }

    /* Cleared, not skipped: a panel rendered before this change (or re-rendered
       from a cached node) can still be carrying the old inline value, and the
       pad was always written as an inline style. */
    if (col) { col.style.paddingBottom = ''; }

    let current = null;
    const sync = () => {
      /* A click has just spoken; let it stand. */
      if (root.__spyLock && Date.now() < root.__spyLock) { current = root.__spyKey; return; }
      // The same offset the click applies, or the two disagree.
      const top = root.getBoundingClientRect().top + navOffset(root) + 24;
      let win = sections[0];
      sections.forEach(sec => { if (sec.getBoundingClientRect().top <= top) { win = sec; } });
      /* 🚩 AT THE BOTTOM, THE LAST SECTION HAS WON — whatever the line says.
         With no end-pad a short final section never brings its top above the
         line, so without this the nav would go dead at exactly the moment the
         reader is looking at it. Safe here in a way it was not before, because a
         programmatic scroll is holding the lock above: this branch can only be
         reached by the reader's own scrolling, where *you are at the end of the
         form* is simply true. 2px, because a fractional scrollHeight never lands
         on an exact equality. */
      if (root.scrollHeight - root.scrollTop - root.clientHeight <= 2) {
        win = sections[sections.length - 1];
      }
      const key = win.id.replace('set-', '');
      if (key === current) { return; }
      current = key;
      root.querySelectorAll('[data-cb-subtab]').forEach(b => {
        const on = b.dataset.cbSubtab === key;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-current', String(on));
      });
      if (onActive) { onActive(key); }
    };

    root.addEventListener('scroll', sync, { passive: true });
    sync();
    return sync;
  }

  /* `infoDot` is exported now (2026-09-09): a host with a heading rather than a
     field wants the same affordance, and `ILT-02`'s Sessions heading was about to
     hand-write one. */
  return { configure, field, toggle, select, radioGroup, number, suffix, group, sectionTitle, note, esc, textarea, infoDot, dateRange,
           page, bindScrollspy, scrollTo };
})();
