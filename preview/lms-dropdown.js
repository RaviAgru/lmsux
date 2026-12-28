/* =============================================================================
   GLB-23 · Dropdown   ·   [SDS: Dropdown 6673-124174]
   -----------------------------------------------------------------------------
   The SDS dropdown as a callable, so a page stops reaching for a native
   `<select>` — which is what `DOM-116` had, and a native select renders the OS
   widget, ignores every SDS token and cannot show a tree.

   There were already FOUR private copies of this markup when this was written —
   `course-builder`'s `select()`, `lo-authoring-panel`'s language picker,
   `lms-assessment-editor` and `lms-content-picker` — each with its own open/close
   wiring. This is the extraction. It does not migrate those four; that is
   recorded as debt in the component architecture rather than forked a fifth time
   silently.

   Two things it does that a hand-rolled copy in a panel gets wrong:

   - **The list is portalled to `<body>` and fixed-positioned.** Every copy so far
     is `position: absolute` inside its own wrapper, which is fine on a page and
     broken inside a scrolling panel: `overflow-y: auto` makes BOTH axes scrollable
     per spec, so the list of the last card in `DOM-116` was clipped at the panel's
     bottom edge. Same reason `GLB-16` and `DOM-99` portal.
   - **It flips up when there is no room below**, and closes on scroll rather than
     drifting away from its trigger.

   It reports through a hidden `<input>`: picking an option writes the value and
   dispatches a bubbling `change`. So a host that was reading
   `e.target.closest('[data-my-attr]').value` off a `<select>` keeps that code
   exactly — the swap is in the markup, not in the host's event handling.

   Usage
     LMSDropdown.html({
       value: folderId,                       // null → the placeholder option
       options: [{ value:'f1', label:'Compliance', depth:0 }, …],
                                              // + `meta: '12/20 seats'` → a count
                                              //   at the row's right edge
       placeholder: 'Unfiled',                // an option, not just ghost text
       stroke: false,                         // SDS *No Stroke* (2026-12-15): a
                                              // borderless text trigger + 12px
                                              // chevron, for inline/toolbar use
       search: 'menu',                        // SDS *Single Search* (2026-12-23):
                                              // a search row at the top of the
                                              // menu; the trigger stays a button
       searchPlaceholder: 'Search spaces',    // that row's ghost text
       emptyLabel: 'Not selected',            // the closed trigger's word while
                                              // nothing is picked (with
                                              // `placeholder: false`)
       disabled: true,                        // B-DD-8 grey trigger, will not open
                                              // (non-searchable only, 2026-11-25)
                                              // `false` → no empty row at all,
                                              // for a field that always has a value
       attrs: 'data-blk-folder="blk_1"',      // goes on the hidden input
       ariaLabel: 'Folder for Fire Safety',
       create: {                              // optional last row: make one here
         label: 'Add category',
         placeholder: 'Category name',
         run: name => LMSFolders.add(name, null),   // → {id, name} | null
       },
     });

   MULTI-SELECT (owner call 2026-09-22: *"categories will be a multiselect
   dropdown, use sds multiselect dropdown here"*, and the same for an object's
   reuse spaces). A VARIANT, not a second component — the trigger, the portalled
   list, the flip, the search and the create row are all the ones above:

     LMSDropdown.html({
       multi: true,
       values: ['lof_001', 'lof_011'],       // `value` is ignored when multi
       options: [...],
       placeholder: 'No category',           // ghost text only — see below
     });

   Three things change and nothing else:

   - **A row TOGGLES and the list stays open.** Picking is how you build a set,
     and a list that closed on the first tick would make the second pick cost a
     second opening. It still fires a bubbling `change` per toggle, so a host
     that re-reads the hidden input on `change` needs no new handler.
   - **The hidden input carries a comma-joined list.** One value or twenty, the
     host reads `input.value` exactly as before; empty is `''`. Ids with commas
     in them would break this and nothing in this product has one.
   - **No empty option row.** In single select the placeholder is a real option
     because picking it is how you clear the field; here unticking is, so the
     placeholder is ghost text on the trigger and nothing else.

   THE CREATE ROW (owner call 2026-09-09: *"user will have an add category option
   in the dropdown itself to add a new category"*). The component owns the UI —
   the row, the inline field, Enter to commit, Escape to back out — and the HOST
   owns the data through `run`, which is handed a trimmed name and returns the
   new record or null. That split is why this is not four copies: the four
   category dropdowns sit over three different trees, and none of that is the
   dropdown's business. A successful create SELECTS what it made and fires the
   same bubbling `change` a pick does, so a host needs no new handler at all.
   ============================================================================= */

window.LMSDropdown = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* THE CHIP'S REMOVE. 12px, because it sits inside a 24px chip inside a 32px
     field — the 16 the rest of this file uses would fill the chip. */
  const CHIP_X = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

  /* ---- THE MULTI-SELECT FIELD SHOWS ITS SELECTION AS CHIPS -------------------
     `[SDS: Dropdown — multi]`, owner call 2026-09-30: *"in sds multiselect
     dropdowns, the selected options get added in the field itself"*, with a
     reference image of three chips and a caret in one bordered field.
     ---------------------------------------------------------------------------
     THE PATTERN, so the next multiselect in this product is built the same way
     and this note is the thing to read first:

       · The trigger IS the selection. Not a summary of it — every chosen value
         is a chip in the field, each with its own remove.
       · A chip's × removes that value and does NOT open the list. The rest of
         the field opens it. One control, two hit areas, and the × has to stop
         propagation or every removal would also toggle the menu.
       · Empty shows the placeholder as ghost text, exactly as single-select does.
       · The field GROWS as chips wrap. It cannot be a fixed 32px row: four long
         names are two lines, and clipping them would hide the selection the
         pattern exists to show.
       · The list still ticks and still stays open — chips are a second view of
         the same state, not a second way to edit it.

     WHY THIS REPLACED A SUMMARY. The trigger used to read `Sales +2`, which is
     honest and unreadable: it names one of three and gives no way to remove any
     of them without reopening the list and hunting for the tick. The chips are
     the selection and the editing surface at once.

     🚩 Both consumers are reuse pickers — `DOM-78`'s *Where this object can be
     used* and `SPC-03`'s *Where this space's content can be used* — and `SPC-03`
     was a typeahead-plus-pills until today, which is the same idea built twice.
     It is this component in both places now. */
  /* 🚩 THE × IS A `<span role="button">`, NOT A `<button>` (owner-reported
     2026-10-05: *"why is this here outside the dropdown"*, on a chevron sitting
     under the field instead of in it).
     -------------------------------------------------------------------------
     A chip is drawn INSIDE the trigger, and on the non-searchable multi the
     trigger is itself a `<button>`. HTML forbids nesting one button in another,
     so the PARSER closed the trigger at the first chip's × — and everything
     after that point, the remaining chips and the chevron, became siblings of
     the trigger rather than children of it. The field looked right with one chip
     and spilled its own chevron onto the next line with any at all. Nothing in
     the CSS could have fixed it: the markup the browser built was not the markup
     this function emitted.

     A span loses nothing here. The × has always been `tabindex="-1"` — it was
     never in the tab order, because the way to remove a chip with a keyboard is
     to open the list and untick — and the click arrives through the same
     delegated `[data-dd-chip]` handler either way. `role="button"` keeps the
     label it already carried.

     The alternative was making the plain trigger a `<div role="combobox">` like
     the searchable one. That is arguably where this component ends up, but it
     moves focus handling and key bindings for every non-multi dropdown in the
     product to fix a bug in one branch of the markup. */
  function chipsHtml(opts, values) {
    return values.map(v => {
      const o = opts.find(x => String(x.value) === String(v));
      return `<span class="lms-dd__chip">${esc(o ? o.label : v)}<span
                class="lms-dd__chip-x" role="button" data-dd-chip="${esc(v)}"
                aria-label="Remove ${esc(o ? o.label : v)}" tabindex="-1">${CHIP_X}</span></span>`;
    }).join('');
  }

  const CHEV = '<svg width="16" height="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PLUS = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>';
  /* checkbox.md: a 16px tick at 1.6 stroke (B-DD-9) — same glyph as GLB-54's mask. */
  const TICK = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.4l2.6 2.6L12 5.4"/></svg>';
  /* `GLB-16`'s glyph, for an option carrying a `hint` — the same circle-and-i
     every info dot in the product draws, so a dot in a list and a dot beside a
     field label are one mark and not two. 14, not 16: it sits beside 14px row
     text rather than a 12px field label. */
  const SEARCH_16 = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>';
  const INFO_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

  /* One open at a time, module-wide. Two anchored lists on screen is always a
     bug — the same rule `DOM-99` holds. */
  let open = null;      // { wrap, list, trigger }

  let seq = 0;
  /* `cfg.create` per rendered instance, keyed by the wrapper's id. The list is
     portalled to <body> when open, so the row cannot reach its own config
     through the DOM — and `html()` is a pure string builder, so there is nowhere
     else to hang it. */
  const CREATE = Object.create(null);
  /* The option list per instance, for the same reason: the search filters it on
     every keystroke and the markup is a string, so the data has to live
     somewhere the handler can reach. */
  const OPTS = Object.create(null);
  let query = '';

  /* The option rows for an instance, filtered by the search. Split out because
     they are rebuilt on every keystroke and the first render must produce
     exactly what a keystroke would — two builders is how a filtered list comes
     to look different from an unfiltered one. */
  function rowsHtml(id, q) {
    const st = OPTS[id] || { opts: [] };
    const term = String(q || '').trim().toLowerCase();
    const chosen = new Set(st.multi ? (st.values || []).map(String) : []);
    const isOn = v => (st.multi ? chosen.has(String(v)) : String(v) === st.value);
    /* The tick box is drawn, not an `<input type=checkbox>`: the row is already
       a button with `role="option"` and `aria-selected`, which is what a
       listbox announces from — a real checkbox inside it would be a second
       focusable control per row saying the same thing twice. */
    /* 🚩 `hint` — AN OPTION THAT EXPLAINS ITSELF (2026-10-12, for `SPC-03`'s
       role picker, where four permissions have to be told apart at the moment
       one is chosen). A `GLB-16` dot at the end of the row; `space-between` on
       `.folder-filter__option` puts it at the right edge with no new CSS.
       🚩 NOT FOCUSABLE, unlike `GLB-16`'s standalone dot. That one carries
       `tabindex="0"` so a keyboard reaches it; this one is inside a
       `role="option"` in a listbox that arrow keys navigate, and a tab stop per
       row would break the one keyboard contract the list has. So the dot is
       `aria-hidden` and the hint is folded into the ROW's `aria-label` instead
       — the same words, reached the way this control is actually operated.
       A row with no hint gets no `aria-label` at all, so it keeps announcing
       from its own text and nothing changes for every existing caller. */
    /* 🚩 `meta` — A COUNT AT THE ROW'S RIGHT EDGE (2026-11-25, `DOM-162`'s
       session list: *"a dropdown of the sessions list with capacity count there
       itself"*). The existing `.folder-filter__option-count` — the folder
       pickers' count — so no new style; `space-between` on the row puts it at
       the end. Folded into the row's `aria-label` like `hint`, since a seat
       count read only by sighted users is half the fact. */
    const optionHtml = (v, label, selected, hint, meta) => `
      <button class="folder-filter__option${selected ? ' folder-filter__option--selected' : ''}"
              type="button" role="option" aria-selected="${selected}" data-dd-opt="${esc(v)}"
              data-dd-label="${esc(label)}"${(hint || meta) ? ` aria-label="${esc([label, meta, hint].filter(Boolean).join('. '))}"` : ''}>
        ${st.multi ? `<span class="lms-dd__tick" aria-hidden="true">${selected ? TICK : ''}</span>` : ''}
        <span class="folder-filter__option-name">${esc(label)}</span>
        ${meta ? `<span class="folder-filter__option-count" aria-hidden="true">${esc(meta)}</span>` : ''}
        ${hint ? `<span class="lms-info-dot" aria-hidden="true"
                        data-tooltip="${esc(String(hint).replace(/\s+/g, ' ').trim())}">${INFO_ICON}</span>` : ''}
      </button>`;
    /* NO INDENT ANY MORE (owner call 2026-09-09: one level of categorisation).
       `depth` is ignored rather than the option shape changing, so a host that
       still passes it is simply not indented. */
    const hits = st.opts.filter(o => !term || String(o.label).toLowerCase().includes(term));
    /* NO EMPTY ROW WHEN MULTI — unticking is how the set is cleared, so an
       option meaning "none" would be a row that has to un-pick every other row
       to mean anything. */
    const head = (st.multi || st.placeholder === false || term)
      ? ''
      : optionHtml('', st.placeholder || 'Select', !st.opts.some(o => String(o.value) === st.value));
    if (!hits.length) {
      /* `noMatch` (2026-11-23): the sentence was hard-coded to *category*, its
         first host, and read wrong on `ILT-02`'s timezone list. */
      return head + `<p class="lms-dd__empty">${esc(st.noMatch || 'No category matches')} \u201c${esc(q)}\u201d.</p>`;
    }
    return head + hits.map(o => optionHtml(o.value, o.label, isOn(o.value), o.hint, o.meta)).join('');
  }

  /* `Compliance` · `Compliance +2` · the placeholder when nothing is picked. */
  function summary(opts, values, placeholder) {
    if (!values.length) { return placeholder; }
    const first = opts.find(o => String(o.value) === values[0]);
    const name = first ? first.label : values[0];
    return values.length === 1 ? name : `${name} +${values.length - 1}`;
  }

  function html(cfg) {
    const opts = cfg.options || [];
    const multi = !!cfg.multi;
    const values = (multi ? (cfg.values || []) : []).map(String);
    const value = cfg.value == null ? '' : String(cfg.value);
    /* `emptyLabel` (2026-12-23, `GLB-59`): what the CLOSED trigger says while
       nothing is picked, for a host that passes `placeholder: false` (no empty
       row in the list) and still wants its own word there. */
    const placeholder = cfg.emptyLabel || cfg.placeholder || 'Select';
    const hit = opts.find(o => String(o.value) === value);
    /* WHAT THE CLOSED FIELD SAYS. One name reads as itself; several read as the
       first plus a count, because a trigger is one line and joining five
       category names into it produces an ellipsis that names nothing. The full
       set is one click away and is ticked in the list. */
    const current = multi ? summary(opts, values, placeholder) : (hit ? hit.label : placeholder);
    const filled = multi ? !!values.length : !!hit;
    const id = 'dd_' + (++seq);
    if (cfg.create) { CREATE[id] = cfg.create; }
    OPTS[id] = { opts, placeholder: cfg.placeholder, value, multi, values, noMatch: cfg.noMatch };
    /* A FIELD YOU CAN TYPE IN, whenever the list can also be added to (owner
       call 2026-09-09: *"the dropdown field itself is a search"*). The two go
       together: a list long enough to want creating from is long enough to want
       filtering, and the text typed to find something missing is the name of the
       thing to create. Opt out with `search: false`. */
    /* 🚩 `search: 'menu'` — SDS *Single Search* (2026-12-23, `CRS-03`'s space
       strip): the search is a 32px ROW AT THE TOP OF THE MENU with a trailing
       magnifier, and the trigger stays a plain button. The other searchable
       shape turns the TRIGGER into the input, which a borderless No Stroke
       trigger cannot be — there is no box to type in. */
    const menuSearch = cfg.search === 'menu';
    const searchable = menuSearch ? false : (cfg.search != null ? !!cfg.search : !!cfg.create);

    /* 🚩 A SECOND `optionHtml` LIVED HERE AND WAS NEVER CALLED — dead since the
       initial list started rendering through `rowsHtml` below, and still
       carrying the `depth` indent that `rowsHtml` dropped on 2026-09-09. Removed
       2026-10-12 rather than taught about `hint`: two option renderers side by
       side is how a feature gets added to the one that does not run. */

    return `
      <div class="folder-filter lms-dd${multi ? ' lms-dd--multi' : ''}${
             cfg.stroke === false ? ' lms-dd--nostroke' : ''}" data-dd="${id}">
        <!-- The value lives on a hidden input so the host's existing change
             handling is untouched by the swap away from a native select. -->
        <input type="hidden" value="${esc(multi ? values.join(',') : value)}" ${cfg.attrs || ''}>
        ${searchable ? `
          ${/* An INPUT that looks like the trigger, not a button beside one: the
               field shows the current value, and typing in it searches. Readonly
               until opened, so a closed dropdown cannot be typed into and the
               caret does not appear on a control that is not accepting text.

               🚩 A SEARCHABLE MULTI PUTS THE CHIPS BEFORE THE INPUT, and until
               2026-09-30 it did not — chips were added to the plain trigger only,
               so `SPC-03`'s reuse picker got them and CATEGORY, which is
               searchable because it carries a create row, silently kept the old
               `Compliance +2` summary. Found by measuring after the pattern was
               supposed to be everywhere. The input's own value stays EMPTY when
               multi: the chips are the display, the input is only the search, and
               writing a summary into it would say the selection twice. */''}
          <div class="folder-filter__trigger folder-filter__trigger--search${
                 multi ? ' folder-filter__trigger--chips' : ''}" data-dd-trigger
               role="combobox" aria-expanded="false" aria-haspopup="listbox">
            ${multi ? `<span class="lms-dd__chips" data-dd-chips>${
                 values.length ? chipsHtml(opts, values) : ''}</span>` : ''}
            <input class="folder-filter__label folder-filter__search${
                     multi ? (values.length ? '' : ' is-placeholder') : (filled ? '' : ' is-placeholder')}"
                   data-dd-search type="text"
                   value="${multi ? '' : esc(current)}" readonly autocomplete="off"
                   ${multi && !values.length ? `placeholder="${esc(placeholder)}"` : ''}
                   ${cfg.ariaLabel ? `aria-label="${esc(cfg.ariaLabel)}"` : ''}>
            <span class="folder-filter__chevron">${CHEV}</span>
          </div>`
        : `
          <button class="folder-filter__trigger${multi ? ' folder-filter__trigger--chips' : ''}"
                  type="button" data-dd-trigger${cfg.disabled ? ' disabled' : ''}
                  aria-expanded="false" aria-haspopup="listbox"
                  ${cfg.ariaLabel ? `aria-label="${esc(cfg.ariaLabel)}"` : ''}>
            ${multi
              ? `<span class="folder-filter__value lms-dd__chips" data-dd-chips>${
                   values.length ? chipsHtml(opts, values)
                     : `<span class="folder-filter__label is-placeholder">${esc(placeholder)}</span>`}</span>`
              : `<span class="folder-filter__value"><span class="folder-filter__label${
                   filled ? '' : ' is-placeholder'}">${esc(current)}</span></span>`}
            <span class="folder-filter__chevron">${CHEV}</span>
          </button>`}
        <div class="folder-filter__list lms-dd__list" role="listbox" hidden>
          ${menuSearch ? `
            <label class="lms-dd__search">
              <input class="lms-dd__search-input" data-dd-search data-dd-menu type="text"
                     placeholder="${esc(cfg.searchPlaceholder || 'Search')}" autocomplete="off"
                     aria-label="${esc(cfg.searchPlaceholder || 'Search')}">
              <span class="lms-dd__search-icon">${SEARCH_16}</span>
            </label>` : ''}
          <div class="lms-dd__rows" data-dd-rows>${rowsHtml(id, '')}</div>
          ${/* PINNED, not last-in-the-scroll (owner-reported 2026-09-09: *"I
               still cannot see the create category button"*). The list scrolls
               now, so a row at the end of it is a row you have to go looking
               for — and this is the one row that has to be reachable when
               nothing in the list matches. */''}
          ${cfg.create ? `
            <div class="lms-dd__foot" data-dd-foot>
              <button class="folder-filter__create" type="button" data-dd-create>
                ${PLUS}<span data-dd-create-label>${esc(cfg.create.label || 'Add')}</span>
              </button>
              <p class="lms-dd__new-hint" data-dd-new-hint hidden></p>
            </div>` : ''}
        </div>
      </div>`;
  }

  /* Fixed to the viewport under the trigger, flipped above it when the space
     below cannot hold the list. Width follows the trigger, which is what SDS
     means by pinning the menu to the field. */
  function place(wrap, list) {
    const r = wrap.getBoundingClientRect();
    list.style.position = 'fixed';
    list.style.left = r.left + 'px';
    list.style.width = r.width + 'px';
    /* NO STROKE: the trigger is as wide as its words, so a list matched to it
       would cut its own options. It takes a menu's width instead and keeps
       its RIGHT edge under the trigger's, because an inline text dropdown
       sits at the end of a row and a list hanging right would leave the page. */
    if (wrap.classList.contains('lms-dd--nostroke')) {
      const w = Math.max(r.width, 240);
      list.style.width = w + 'px';
      /* LEFT-ALIGNED WHEN IT FITS (2026-12-23): the first real caller, `CRS-03`'s
         space strip, sits at the START of a row, where hanging the list right
         pushed it out over the side rail. It still hangs right when the
         viewport would cut it. */
      const fitsRight = r.left + w <= window.innerWidth - 8;
      list.style.left = (fitsRight ? r.left : Math.max(8, r.right - w)) + 'px';
    }
    list.style.right = 'auto';
    list.style.top = '0px';                        // measured, then corrected
    const h = list.offsetHeight;
    const below = window.innerHeight - r.bottom;
    const flip = below < h + 8 && r.top > below;
    list.style.top = (flip ? Math.max(8, r.top - h) : r.bottom) + 'px';
    wrap.classList.toggle('lms-dd--flip', flip);
  }

  /* Write a value into the wrapper and tell the host. One path for a picked
     option and for a freshly created one, so a create cannot drift from a pick
     — which is how "it selects but the form does not know" bugs happen. */
  function commit(wrap, value, label) {
    const input = wrap.querySelector('input[type=hidden]');
    const lbl = wrap.querySelector('.folder-filter__label');
    input.value = value;
    /* 🚩 A SEARCHABLE TRIGGER IS AN `<input>` AND TAKES `.value` (fixed
       2026-11-12). This wrote `textContent` unconditionally, which on an input
       sets nothing visible — and then `close()` restored `box.value` from
       `ddWas`, the label stashed when the list OPENED. So a searchable
       single-select showed the OLD name after every pick: the host got the
       right value on `change` and the field said the wrong thing.

       It stayed hidden because every host of a searchable single-select so far
       re-renders its own markup on `change` — `ILT-01`'s category cell redraws
       the table, `DOM-146`'s panel redraws the field — so the stale label was
       replaced before anyone saw it. `GLB-29`'s spaces picker is the first that
       deliberately does NOT re-render (a repaint would orphan the portalled
       list), and it surfaced immediately.

       `toggleValue` below has had the branch since it was written; this is the
       same three lines, which is the argument for them being one function one
       day. Written here rather than merged in passing — `commit`'s shape is
       *this pick is finished* and the multi path's is *there may be another*. */
    if (lbl.tagName === 'INPUT') {
      if (lbl.dataset.ddWas != null) { lbl.dataset.ddWas = label; } else { lbl.value = label; }
    } else {
      lbl.textContent = label;
    }
    lbl.classList.toggle('is-placeholder', !value);
    close();
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* THE MULTI PATH. The same three jobs as `commit` — write the value, say what
     the field now reads, tell the host — and one difference: it does NOT close.
     Kept separate rather than branched inside `commit`, whose whole shape is
     "this pick is finished" where a toggle's is "there may be another". */
  function toggleValue(wrap, value) {
    const id = wrap.getAttribute('data-dd');
    const st = OPTS[id];
    if (!st) { return; }
    const v = String(value);
    const at = st.values.indexOf(v);
    if (at === -1) { st.values.push(v); } else { st.values.splice(at, 1); }

    const input = wrap.querySelector('input[type=hidden]');
    const lbl = wrap.querySelector('.folder-filter__label');
    input.value = st.values.join(',');

    /* CHIPS FIRST. A chip trigger has no `.folder-filter__label` once anything is
       picked — the placeholder span it would have written to is replaced by the
       chips — so the summary path below must not run for it. */
    const chips = wrap.querySelector('[data-dd-chips]');
    if (chips) {
      const box = wrap.querySelector('[data-dd-search]');
      chips.innerHTML = st.values.length
        ? chipsHtml(st.opts, st.values)
        /* The plain trigger has no input to hold a placeholder, so the chips slot
           carries it; the searchable one puts it back on the input instead. */
        : (box ? '' : `<span class="folder-filter__label is-placeholder">${esc(st.placeholder || 'Select')}</span>`);
      if (box) {
        box.placeholder = st.values.length ? '' : (st.placeholder || 'Select');
        /* Never a summary — see the trigger's note. `ddWas` is what `close()`
           restores, so it has to be emptied too or the field would show the old
           label again the moment the list closed. */
        if (box.dataset.ddWas != null) { box.dataset.ddWas = ''; }
      }
      wrap.classList.toggle('is-filled', !!st.values.length);
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    const text = summary(st.opts, st.values, st.placeholder || 'Select');
    /* The searchable trigger is an `<input>` and the plain one a `<span>`; one
       takes `.value` and the other `.textContent`, and writing the wrong one is
       silent. While the list is OPEN a searchable field is showing what was
       typed, so the label it returns to on close is stashed instead. */
    if (lbl.tagName === 'INPUT') {
      if (lbl.dataset.ddWas != null) { lbl.dataset.ddWas = text; } else { lbl.value = text; }
    } else {
      lbl.textContent = text;
    }
    lbl.classList.toggle('is-placeholder', !st.values.length);
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function close() {
    if (!open) { return; }
    const { wrap, list, trigger } = open;
    /* The field goes back to showing the value rather than the search text. */
    const box = wrap.querySelector('[data-dd-search]') || list.querySelector('[data-dd-search]');
    if (box && box.hasAttribute('data-dd-menu')) {
      box.value = '';
    } else if (box) {
      box.readOnly = true;
      if (box.dataset.ddWas != null) { box.value = box.dataset.ddWas; }
      box.placeholder = '';
    }
    query = '';
    list.hidden = true;
    /* Home again, so the wrapper owns its own list between openings and nothing
       is orphaned in <body> if the host re-renders while closed. */
    wrap.appendChild(list);
    list.removeAttribute('style');
    wrap.classList.remove('folder-filter--open', 'lms-dd--flip');
    trigger.setAttribute('aria-expanded', 'false');
    open = null;
  }

  function openFor(wrap) {
    close();
    const list = wrap.querySelector('.lms-dd__list');
    const trigger = wrap.querySelector('[data-dd-trigger]');
    if (!list || !trigger) { return; }
    document.body.appendChild(list);
    list.hidden = false;
    wrap.classList.add('folder-filter--open');
    trigger.setAttribute('aria-expanded', 'true');
    open = { wrap, list, trigger };
    place(wrap, list);

    /* A searchable field accepts text only while it is open, and opens EMPTY —
       the current value is already shown by the selected row, and leaving it in
       the box would filter the list down to the one thing you are trying to
       change away from. */
    const box = wrap.querySelector('[data-dd-search]') || list.querySelector('[data-dd-search]');
    /* A MENU SEARCH opens empty over the full list — the last opening may have
       left the rows filtered — and takes the focus, as SDS says a menu with a
       search row does. */
    if (box && box.hasAttribute('data-dd-menu')) {
      query = '';
      box.value = '';
      const rows = list.querySelector('[data-dd-rows]');
      if (rows) { rows.innerHTML = rowsHtml(wrap.getAttribute('data-dd'), ''); }
      place(wrap, list);
      box.focus();
    } else if (box) {
      query = '';
      box.readOnly = false;
      box.dataset.ddWas = box.value;
      box.value = '';
      box.placeholder = box.dataset.ddWas || 'Search';
      box.focus();
      box.select();
    }
  }

  document.addEventListener('click', e => {
    /* A CHIP'S × REMOVES, AND DOES NOT OPEN. It is inside the trigger, so without
       this the same click would also toggle the menu — remove a chip and the list
       flies open, remove another and it shuts. Matched BEFORE the trigger for
       that reason; `stopPropagation` alone would not help, because the trigger
       branch below matches by `closest` on the same event. */
    const chip = e.target.closest('[data-dd-chip]');
    if (chip) {
      e.preventDefault();
      e.stopPropagation();
      toggleValue(chip.closest('[data-dd]'), chip.dataset.ddChip);
      return;
    }
    const trigger = e.target.closest('[data-dd-trigger]');
    if (trigger) {
      e.preventDefault();
      e.stopPropagation();
      const wrap = trigger.closest('[data-dd]');
      if (open && open.wrap === wrap) { close(); } else { openFor(wrap); }
      return;
    }
    const opt = e.target.closest('[data-dd-opt]');
    if (opt && open) {
      e.preventDefault();
      e.stopPropagation();
      const multiSt = OPTS[open.wrap.getAttribute('data-dd')];
      if (multiSt && multiSt.multi) {
        toggleValue(open.wrap, opt.getAttribute('data-dd-opt'));
        /* Repainted from the new set rather than toggled in place: the search
           may be filtering, and the clicked row is the only one whose state
           changed but not the only one that has to agree with the input. */
        const rows = open.list.querySelector('[data-dd-rows]');
        if (rows) { rows.innerHTML = rowsHtml(open.wrap.getAttribute('data-dd'), query); }
        place(open.wrap, open.list);
        return;
      }
      open.list.querySelectorAll('[data-dd-opt]').forEach(b => {
        const on = b === opt;
        b.classList.toggle('folder-filter__option--selected', on);
        b.setAttribute('aria-selected', String(on));
      });
      /* Bubbles, so the host's delegated `change` listener catches it exactly as
         it caught the <select>'s. */
      commit(open.wrap, opt.getAttribute('data-dd-opt'), opt.getAttribute('data-dd-label'));
      return;
    }

    /* The create row COMMITS what was typed in the field above. There is no
       second little input any more: the search is the name, which is the whole
       point of retitling the row to *Add \u201c<what you typed>\u201d as category*. With
       nothing typed it focuses the field instead of creating a blank. */
    if (e.target.closest('[data-dd-create]') && open) {
      e.preventDefault();
      e.stopPropagation();
      const box = open.wrap.querySelector('[data-dd-search]');
      if (!String(query || '').trim()) {
        if (box) { box.focus(); }
        const hint = open.list.querySelector('[data-dd-new-hint]');
        if (hint) { hint.hidden = false; hint.textContent = 'Type a name first.'; }
        return;
      }
      createFrom(query);
      return;
    }

    if (open && !e.target.closest('.lms-dd__list')) { close(); }
  }, true);

  /* THE SEARCH. Rebuilds the rows and retitles the create row to what was typed
     (owner call 2026-09-09: *"if the user is typing a name not in the list it
     should say Add \u201ccatalogue\u201d as category"*) — so the row stops being a
     generic invitation and becomes the specific thing about to happen. The
     typed text IS the name, which is why the separate little field it used to
     open is gone. */
  document.addEventListener('input', e => {
    const box = e.target.closest && e.target.closest('[data-dd-search]');
    if (!box || !open) { return; }
    query = box.value;
    const rows = open.list.querySelector('[data-dd-rows]');
    if (rows) { rows.innerHTML = rowsHtml(open.wrap.getAttribute('data-dd'), query); }
    syncCreateRow();
    place(open.wrap, open.list);
  });

  /* What the create row says, and whether it is offered at all. An exact name
     match offers nothing: the thing already exists and is in the list above. */
  function syncCreateRow() {
    if (!open) { return; }
    const id = open.wrap.getAttribute('data-dd');
    const cfg = CREATE[id];
    const foot = open.list.querySelector('[data-dd-foot]');
    if (!cfg || !foot) { return; }
    const label = foot.querySelector('[data-dd-create-label]');
    const term = String(query || '').trim();
    const taken = (OPTS[id] || { opts: [] }).opts
      .some(o => String(o.label).toLowerCase() === term.toLowerCase());
    foot.hidden = !!term && taken;
    if (label) {
      label.textContent = term
        ? `Add \u201c${term}\u201d as category`
        : (cfg.label || 'Add');
    }
    const hint = foot.querySelector('[data-dd-new-hint]');
    if (hint) { hint.hidden = true; }
  }

  document.addEventListener('keydown', e => {
    const box = e.target.closest && e.target.closest('[data-dd-search]');
    if (box && open) {
      /* ENTER takes the obvious answer: the one row left after filtering, or —
         when the search matches nothing — the category it offers to create. */
      if (e.key === 'Enter') {
        e.preventDefault();
        const only = open.list.querySelectorAll('[data-dd-opt]');
        const term = String(query || '').trim();
        if (only.length === 1 && term) {
          commit(open.wrap, only[0].getAttribute('data-dd-opt'), only[0].getAttribute('data-dd-label'));
        } else if (term) {
          createFrom(term);
        }
        return;
      }
      /* ONE STEP AT A TIME: Escape clears the search before it closes the
         dropdown. The visible thing goes first — `GLB-29`'s rule. */
      if (e.key === 'Escape' && String(query || '')) {
        e.preventDefault(); e.stopPropagation();
        box.value = '';
        box.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (e.key !== 'Escape') { return; }
    }
    if (e.key === 'Escape' && open) {
      const t = open.trigger;
      close();
      t.focus();
    }
  });

  /* `cancelCreate` is deleted with the inline field it closed (2026-09-09): the
     search box is the only input now, and Escape in it clears the query. */

  /* The host makes the record; this selects it. A `run` that returns null or
     throws leaves the field open with its text intact — the name is usually
     rejected for being a duplicate, and clearing it would make the admin retype
     what they just read. */
  /* Takes the TYPED TEXT, not a field — the search box is the only input now. */
  function createFrom(text) {
    if (!open) { return; }
    const cfg = CREATE[open.wrap.getAttribute('data-dd')];
    const hint = open.list.querySelector('[data-dd-new-hint]');
    const box = open.wrap.querySelector('[data-dd-search]');
    const name = String(text || '').trim();
    const fail = msg => {
      if (!hint) { return; }
      hint.hidden = false;
      hint.textContent = msg;
      hint.classList.add('is-error');
      if (box) { box.focus(); }
    };
    if (!name) { return fail('Give it a name.'); }
    if (!cfg || typeof cfg.run !== 'function') { return fail('Cannot add one here.'); }
    let made = null;
    try { made = cfg.run(name); } catch (err) { made = null; }
    if (!made || !made.id) { return fail(cfg.failText || `“${name}” could not be added.`); }
    const stNew = OPTS[open.wrap.getAttribute('data-dd')];
    if (stNew && stNew.multi) {
      /* The new option has to reach the LIST as well as the set, or it is ticked
         and invisible — `rowsHtml` draws from `st.opts`. */
      stNew.opts.push({ value: made.id, label: made.name || name });
      toggleValue(open.wrap, made.id);
      if (box) { box.value = ''; }
      query = '';
      const rows = open.list.querySelector('[data-dd-rows]');
      if (rows) { rows.innerHTML = rowsHtml(open.wrap.getAttribute('data-dd'), ''); }
      syncCreateRow();
      place(open.wrap, open.list);
      return;
    }
    commit(open.wrap, made.id, made.name || name);
  }

  /* Closed, not repositioned: a list that follows its trigger through a scroll
     still ends up over unrelated content, and the trigger can leave the viewport
     entirely. Capture phase so a scrolling panel counts, not just the window.

     EXCEPT ITS OWN SCROLLING (owner-reported 2026-09-09: *"the drop closes on
     scroll, the list does scroll inside the dropdown"*). The list has a
     max-height now, so scrolling INSIDE it is how a long list is read — and
     closing on that made the list unusable the moment it grew. The page moving
     under it still closes it; the list moving inside itself does not. */
  window.addEventListener('scroll', e => {
    if (open && e.target && open.list.contains(e.target.nodeType === 1 ? e.target : open.list)) { return; }
    if (open && e.target === open.list) { return; }
    close();
  }, true);
  window.addEventListener('resize', () => close());

  /* SET A VALUE FROM OUTSIDE (2026-10-05, for `DOM-156`). Two cases needed it
     and neither is a pick: a second field that follows the first — choosing a
     reminder type chooses its email subject — and PUTTING A VALUE BACK when the
     host refuses the change the user just made. It routes through `commit`, so
     an external set and a click land identically, `change` included; a host that
     re-enters on that event has to no-op when the value is already what it
     wanted, which is cheap and is the only alternative to a second silent path
     through this component. */
  function set(el, value) {
    const wrap = el && (el.closest('.lms-dd') || (el.classList && el.classList.contains('lms-dd') ? el : null));
    if (!wrap) { return; }
    const st = OPTS[wrap.getAttribute('data-dd')];
    const hit = st && st.opts.find(o => String(o.value) === String(value));
    commit(wrap, value == null ? '' : String(value),
           hit ? hit.label : (st ? (st.placeholder || 'Select') : 'Select'));
  }

  return { html, close, set, isOpen: () => !!open };
})();
