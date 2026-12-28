/* =============================================================================
   DOM-129 · Used in — shared
   -----------------------------------------------------------------------------
   Which courses a piece of content appears in. Opened from the **Used In** count
   on `OBJ-01` (owner call 2026-09-02), where that number had been a tooltip and a
   toast — it stated the count and then refused to say what it counted, which is
   the one thing an admin clicking a number wants.

   The list is the point, so every row is the course: its name, its status, and
   where in that course the item sits. A row navigates to `CRS-03` with the course
   open, because "used in" is only useful if you can get to the thing using it.

   TWO SOURCES, layered, which is the same rule `atcCourses()` follows on `OBJ-01`:

     seed   `_usage.seed.js`, exported from `content_usage` in `lms.db`. The
            authoritative graph, and the one `usedInCount` was counted from.
     live   whatever the session has done since — an object added to a course
            through `DOM-114` or `CRS-03` is in that course's outline and belongs
            in this list immediately, with no reload.

   The host supplies the live half, because only it knows which store the outlines
   live in. Passing nothing is legitimate: a page with no course store shows the
   seeded graph alone rather than breaking.

   A count that disagrees with the list is REPORTED, not hidden. `usedInCount` is
   a number on the record and this panel is a list of rows; when the record claims
   more than the graph can name, the panel says so instead of quietly showing a
   shorter list and letting the column look wrong.

   Usage:
     LMSUsedIn.open({
       title: 'Cash Handling SOP',
       kind: 'learning object',
       claimed: o.usedInCount,          // what the record says
       entries: LMSUsedIn.forObject(o.id, liveRows),
     });

     LMSUsedIn.forObject(objectId, live)   // merged, seeded first
   ============================================================================= */

window.LMSUsedIn = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const $ = id => document.getElementById(id);

  /* `CRS-01`'s vocabulary. 🚩 As of 2026-09-30 it is the SAME four keys the
     object one has — draft · published · unpublished · archived — so the
     distinction this comment was written to guard has narrowed to the class
     names and the tones. It is still its own map, because `OBJ-01`'s prints raw
     enum values for anything it does not know and these four are read here as a
     COURSE's states, states no learning object has. Reusing `OBJ-01`'s map printed raw
     enum values here, which is the trap `DOM-107` and `DOM-114` both hit before
     this.

     🚩 A FOURTH COPY of the course status vocabulary, which §12.125 does not
     list — it names three and there are four. Found on 2026-09-30 only because
     `retired` was being removed and this was still printing it; four copies of a
     vocabulary shared with a COLOUR is the drift that open question is about.
     `retired` is aliased rather than dropped, for the same reason it is
     everywhere else: a course saved before today can still carry it. */
  const STATUS = {
    draft:       { label: 'Draft',       cls: 'is-draft' },
    published:   { label: 'Published',   cls: 'is-live' },
    unpublished: { label: 'Unpublished', cls: 'is-review' },
    archived:    { label: 'Archived',    cls: 'is-archived' },
  };
  STATUS.retired = STATUS.archived;
  STATUS.in_review = STATUS.unpublished;

  let mounted = false;
  let open_ = false;

  /**
   * @param {string} objectId
   * @param {Array} [live] `[{ courseId, courseTitle, courseStatus, position }]`
   *   from the host's own store. Seeded rows win on identity: a course in both is
   *   listed once, because the object is in it once.
   */
  function forObject(objectId, live) {
    const seeded = (window.LMS_OBJECT_USAGE || []).filter(r => r.objectId === objectId);
    const seen = new Set(seeded.map(r => r.courseId || `title:${r.courseTitle}`));
    const extra = (live || []).filter(r => !seen.has(r.courseId || `title:${r.courseTitle}`));
    return seeded.concat(extra);
  }

  function mount() {
    if (mounted) { return; }
    mounted = true;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="csp-backdrop" id="uiBackdrop"></div>
      <aside class="overlay-panel lo-panel lo-panel--small" id="uiPanel"
             aria-label="Used in" aria-hidden="true">
        <div class="lo-panel__head">
          <span class="cb-mat__id">
            <h2 class="lo-panel__title" id="uiTitle">—</h2>
            <span class="cb-mat__meta" id="uiMeta"></span>
          </span>
          <button class="sds-btn-icon" type="button" id="uiClose" aria-label="Close" data-tooltip="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" id="uiBody"></div>
      </aside>`;
    while (wrap.firstElementChild) { document.body.appendChild(wrap.firstElementChild); }
    $('uiClose').addEventListener('click', close);
    $('uiBackdrop').addEventListener('click', close);
    $('uiBody').addEventListener('click', e => {
      const row = e.target.closest('[data-ui-course]');
      if (row) { location.href = LMSSpaceStore.go(`course-builder.html?id=${encodeURIComponent(row.dataset.uiCourse)}`); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && open_) { e.stopPropagation(); close(); }
    });
  }

  function open(o) {
    mount();
    const opts = o || {};
    const entries = opts.entries || [];
    $('uiTitle').textContent = opts.title || 'Used in';
    /* No `esc()`: this goes through `textContent`, which escapes on its own, and
       escaping twice printed "File &amp;amp; PDF" in the header. */
    $('uiMeta').textContent = `${opts.kind || 'item'} · ${count(entries.length)}`;
    $('uiBody').innerHTML = entries.length
      ? listHtml(entries)
      : emptyHtml(opts.claimed);
    open_ = true;
    $('uiBackdrop').classList.add('is-open');
    $('uiPanel').classList.add('is-open');
    $('uiPanel').setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => $('uiClose').focus());
  }

  function close() {
    if (!open_) { return; }
    open_ = false;
    $('uiBackdrop').classList.remove('is-open');
    $('uiPanel').classList.remove('is-open');
    $('uiPanel').setAttribute('aria-hidden', 'true');
  }

  function listHtml(entries) {
    return `<ul class="ui-list">${entries.map(rowHtml).join('')}</ul>`;
  }

  /* `gapHtml` is gone (owner call 2026-09-02). It reported the record's
     `usedInCount` against the rows this panel could name, in both directions —
     honest, and noise: the number it was reconciling is a preview artefact
     (`_usage.seed.js` was exported before this session's outlines existed), and
     an admin opening "used in" wants the list, not a footnote about how it was
     counted. The EMPTY state keeps its version of the same idea, because there
     the count is all there is and "used in 3 courses, none nameable here" is the
     only thing the panel can say. */

  function rowHtml(r) {
    const st = STATUS[r.courseStatus] || { label: r.courseStatus || '—', cls: '' };
    const where = r.position ? `Item ${r.position}` : '';
    /* No link where the course is not in this preview. A row that navigates
       nowhere is worse than a row that says it cannot. */
    const tag = r.courseId ? 'button' : 'div';
    return `
      <li>
        <${tag} class="ui-row${r.courseId ? '' : ' ui-row--flat'}"
          ${r.courseId ? `type="button" data-ui-course="${esc(r.courseId)}"` : ''}>
          <span class="ui-row__main">
            <span class="ui-row__title">${esc(r.courseTitle)}</span>
            <span class="ui-row__meta">
              <span class="ui-status ${st.cls}">${esc(st.label)}</span>
              ${where ? `<span class="ui-row__sep" aria-hidden="true">·</span><span>${esc(where)}</span>` : ''}
              ${r.courseId ? '' : '<span class="ui-row__sep" aria-hidden="true">·</span><span>not in this catalog</span>'}
            </span>
          </span>
          ${r.courseId ? `<span class="ui-row__go" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
          </span>` : ''}
        </${tag}>
      </li>`;
  }

  /**
   * Two different empty states, because they mean opposite things.
   *
   * Zero and claiming zero is a fact about the object — nobody has used it. Zero
   * while the record claims otherwise is a fact about the preview, and saying
   * "not used in any course" there would contradict the column the admin just
   * clicked.
   */
  function emptyHtml(claimed) {
    if (claimed) {
      return `
        <div class="ui-empty">
          <p class="ui-empty__title">Used in ${count(claimed)}, none of them nameable here</p>
          <p class="ui-empty__body">The record's count comes from the used-in graph; the courses
            behind it are not in this preview's catalog.</p>
        </div>`;
    }
    return `
      <div class="ui-empty">
        <p class="ui-empty__title">Not used in any course yet</p>
        <p class="ui-empty__body">Add it to one from this row's actions, or from the course
          builder's own <em>Add</em> menu.</p>
      </div>`;
  }

  /* =========================================================================
     THE COUNT'S HOVER — A CARD, NOT A LINE OF TEXT (owner call 2026-11-13:
     *"design the list properly with a header as X courses in 14px title and
     list in 12px. also handle the scenario where the list is more than 5, show
     5 in tooltip with a view more button in it which opens the panel"*).
     -------------------------------------------------------------------------
     WHAT THIS REPLACES: `tipFor`, a `\n`-joined string on `data-tooltip` — a
     heading, six titles and a `+N more` line, all at one size, one colour and
     one weight, held apart by `white-space: pre-line`. It said the right words
     with no way to tell which of them was the heading, and its remainder line
     was a dead end: *+3 more* names a thing to do and offers nothing to do it
     with.

     🚩 IT IS `[SDS: Popover]`, NOT `[SDS: Tooltip]`, and the owner's two
     requirements are what decide that — not a preference for a richer box.
     The Tooltip page is explicit on both counts: tooltips are *non-interactive*
     and Figma *has no title style; a title + body tooltip is not in Figma (use
     a Popover)*. A header over a list with a button under it is three things a
     tooltip may not be, so this moves to the hover CARD this codebase already
     runs for skills on `OBJ-01` and co-instructors on `ILT-01` — which is the
     Popover's shape, already registered, already placed by `GLB-33`.

     🚩 FIVE, AND THEN A DOOR. The cap was six and it was arbitrary; five is
     the owner's number and the remainder is now a CONTROL carrying the same
     `data-*` hook the count itself carries, so it lands in the host's existing
     delegated handler and opens `DOM-129`'s panel with no new wiring. The card
     is a glance; the panel is the reading. The glance now says where the
     reading is.

     🚩 ONE CELL FOR BOTH LISTINGS. `OBJ-01` counts object usage and `ASM-01`
     counts assessment usage, from two different sources, and both used to build
     their own `<td>` around a shared tooltip string — including two copies of
     the zero state. The whole cell is authored here now, so the column cannot
     hover two ways or explain zero two ways.

     🚩 PLAIN TEXT STILL, ESCAPED HERE. These are TITLES — tenant data — so
     every one of them goes through `esc()` before it reaches the markup. The
     card is an innerHTML surface like any other.
     ========================================================================= */
  const MAX_CARD = 5;

  const count = n => `${n} ${n === 1 ? 'course' : 'courses'}`;

  /**
   * The **Used in** cell, whole — zero state, count, hover card and the way
   * into the panel.
   *
   * @param {Array}  entries  `forObject()`'s rows, or the host's own.
   * @param {Object} opts
   * @param {string} opts.attr  the delegated hook the host already listens on
   *                            (`data-usedin` on `OBJ-01`, `data-asm-usedin` on
   *                            `ASM-01`) — written on the count AND on the
   *                            card's button, so either opens the panel.
   * @param {string} opts.id    the record id that hook carries.
   */
  function cellHtml(entries, opts) {
    const o = opts || {};
    const list = (entries || []).map(e => String(e.courseTitle || '').trim()).filter(Boolean);
    const n = list.length;
    /* 🚩 NOT A CONTROL AT ZERO (owner call 2026-11-12: *"when 0 it should not
       be clickable"*). A `<span>`, not a disabled button: there is no action
       being withheld, so there is nothing for a disabled state to mean. One
       sentence, so it stays a real `GLB-16` tooltip — the card is for lists. */
    if (!n) {
      return '<span class="lo-used-in lo-used-in--zero"'
        + ' data-tooltip="Not used in any course yet" tabindex="0" role="note">0</span>';
    }
    const hook = `${o.attr}="${esc(o.id)}"`;
    const shown = list.slice(0, MAX_CARD);
    const rest = n - shown.length;
    /* The button's `aria-label` carries the count, because *View all 8* read on
       its own does not say what is being counted. */
    const more = rest
      ? `<button class="ui-card__more" type="button" ${hook}
                 aria-label="View all ${esc(String(n))} courses in the side panel">View all ${esc(String(n))}</button>`
      : '';
    return `<span class="sds-tooltip-wrapper ui-hover">
        <button class="lo-used-in" ${hook}
                aria-label="Used in ${esc(count(n))} — open the list">${n}</button>
        <span class="sds-tooltip-card ui-card">
          <strong class="ui-card__head">${esc(count(n))}</strong>
          <span class="ui-card__list">
            ${shown.map(t => `<span class="ui-card__row">${esc(t)}</span>`).join('')}
          </span>
          ${more}
        </span>
      </span>`;
  }

  return { open, close, forObject, cellHtml, isOpen: () => open_ };
})();
