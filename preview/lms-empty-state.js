/* =============================================================================
   DOM-132 · Illustrated empty state  [SDS: SDS Illustrations]
   -----------------------------------------------------------------------------
   An SDS illustration, a title and a line of body copy, centred. Transcribed
   from `[Figma DSFTAoWloYDdFS1F0v64h5]` — nodes `8526:42967` (skills),
   `8527:42793` (segments), `8527:42900` (learners, published) and `8528:43313`
   (learners, not yet published), all four of which are the same frame with a
   different illustration and different words.

   That is the reason this is a component. Before it, five surfaces had five
   hand-rolled empty states — `.cb-prof__empty` was a bare `<p>`, `.cb-segs-empty`
   and `.lrn-locked` were a title and a body in a dashed box, and none of them had
   an illustration. Five sets of type and spacing decisions for one pattern.

   WHY THE ILLUSTRATIONS ARE FILES AND NOT INLINE SVG
   The rest of this codebase draws its glyphs inline, because a UI icon is a
   16-24px path that inherits `currentColor`. These are 122px illustrations with
   their own palette — one is 29 separate vector leaves — and inlining them would
   put 30KB of artwork in a template string. They live in
   `src/assets/img/sds-illus-*.svg`, exported from Figma rather than redrawn.

   `search` is worth a note: Figma exports that illustration as **22 separate
   vector files** placed on the 150px frame, not as one drawing. They are composed
   into a single local SVG at their own geometry (see the comment in the file), so
   the repo owns one asset instead of 22 URLs that expire in a week.

   GEOMETRY. The frame is 150×150 and the artwork inside it is ~122 — that gap is
   the illustration's own breathing room and is part of the design, so the outer
   box and the leaf are sized separately rather than the art being stretched to
   150. `box` and `locked` are 122 in a 150 frame; `search` IS the frame, because
   several of its leaves sit outside a 122 square.

   Usage:
     LMSEmptyState.html({ illus: 'box', title: 'No skills yet',
                          body: 'Search above to add the ones this course develops.' })

   `body` takes HTML — the learners state puts a button in it that navigates to
   another destination. It is a trusted template string from the calling page, not
   user input; anything from a record has to be escaped by the caller.
   ============================================================================= */

window.LMSEmptyState = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* file, and the leaf's own size inside the 150px frame. Not one global size:
     `search` is composed on the frame and the other two are centred art, so a
     single number would crop one or float the others. */
  const ILLUS = {
    box:    { file: 'sds-illus-empty-box.svg', leaf: 122 },
    locked: { file: 'sds-illus-locked.svg',    leaf: 122.148 },
    /* 🚩 THE SAME TWO DRAWINGS WITHOUT THE ALERT (2026-10-05). An EMPTY STATE
       and an EXPLAINER are not the same picture: the box with an exclamation
       says *nothing here, and that is worth noticing*, which is right over *No
       courses yet* and wrong over *holds every kind of content*; the padlock
       with an exclamation says *you have hit a wall*, where `SPC-01`'s *decides
       who can reach it* is a boundary working as intended — so that one takes a
       TICK. Separate files rather than edits, because both originals are still
       the right art on the screens they were made for. */
    boxPlain: { file: 'sds-illus-box.svg',        leaf: 122 },
    lockedOk: { file: 'sds-illus-locked-ok.svg',  leaf: 122.148 },
    search: { file: 'sds-illus-search.svg',    leaf: 150 },
    /* `[Figma qQgKJmYhSgDt0UUZdRoMWW 280-17265]`, owner-supplied 2026-09-30 for
       the video stage that cannot show a preview. Composed on the 150 frame like
       `search` rather than centred like the other two, so it takes the full leaf.
       🚩 It is LINE ART ON LIGHT — the only illustration here that constrains its
       host's background, which is why `.lap-media__stage--illus` exists. */
    processing: { file: 'processing.svg', leaf: 150 },
  };

  /* Relative to the page, which is what every other asset reference on these
     pages uses — the preview is served as files, not from a bundler. */
  const BASE = '../src/assets/img/';

  function html(o) {
    const opts = o || {};
    /* 🚩 `illus: null` DRAWS NO PICTURE — a variant, not a host hiding one with
       CSS (owner call 2026-11-12 on `ASM-02.C`: *"remove illustration to reduce
       the height or else the CTA goes very low out of the fold"*).
       -----------------------------------------------------------------------
       The art is 150px of frame plus its gap, which is most of this block's
       350px. That is the right trade where the empty state IS the screen — a
       listing with no records, a panel with nothing in it — and the wrong one
       where it sits at the FOOT of a long form: the page above it has already
       said what this is, and the one thing the state has to deliver is the
       button, which the picture pushes under the fold.
       `undefined` still means *the default box*, so every existing caller is
       untouched; only an explicit null opts out. */
    const art = opts.illus === null ? null : (ILLUS[opts.illus] || ILLUS.box);
    return `
      <div class="lms-empty${art ? '' : ' lms-empty--noart'}${
        opts.mod ? ` lms-empty--${esc(opts.mod)}` : ''}">
        ${/* `alt=""`: the title says the same thing in words directly underneath,
             so naming the picture would read it out twice. */''}
        ${!art ? '' : `<span class="lms-empty__illus">
          ${/* No `loading="lazy"`. An empty state's illustration is the first
                thing in the region and is always in view, so lazy buys nothing
                and costs a frame — it painted the words before the picture on
                every repaint, which reads as the image being broken. */''}
          <img src="${BASE}${art.file}" alt="" width="${art.leaf}" height="${art.leaf}">
        </span>`}
        <div class="lms-empty__text">
          <p class="lms-empty__title">${esc(opts.title || '')}</p>
          ${opts.body ? `<p class="lms-empty__body">${opts.body}</p>` : ''}
          ${/* 🚩 THE ACTION IS INSIDE THE BLOCK (owner call 2026-10-06: *"put the
               CTA inside this container, there is a lot of space between the text
               and button"*). `CRS-01` appended it as a SIBLING of `.lms-empty`,
               which meant the gap was whatever the two elements' margins happened
               to add up to — 40-odd px, and answerable only by tuning one of them
               against the other. Inside, the block owns the rhythm: the button is
               the third line of a four-part unit (picture, title, sentence,
               action), spaced like the rest of it.
               Markup, not a label-and-handler pair: an empty state's action is a
               link on one surface and a menu trigger on the next, and a component
               that tried to own both would be guessing. */''}
          ${opts.action ? `<div class="lms-empty__action">${opts.action}</div>` : ''}
        </div>
      </div>`;
  }

  /* ===========================================================================
     `forListing` — the empty state a LISTING shows  (2026-10-06)
     ---------------------------------------------------------------------------
     Owner call: *"follow the same empty state UI and handling for all other
     pages as well"*, after `CRS-01` got one.

     🚩 EXTRACTED RATHER THAN COPIED FIVE TIMES. `CRS-01` had this as thirty
     lines inside `renderTable`; four more copies is how `DOM-71`'s nine
     pagination blocks happened, and this one carries BEHAVIOUR — which element
     to hide, which empty it is, when the walkthrough may play — so the copies
     would not merely duplicate, they would drift.

     TWO EMPTIES, and the distinction is the whole reason this is not one
     branch. Nothing here AT ALL is an invitation: the illustration, the sentence
     and the one action that fills it. Nothing MATCHING is a dead end reached by
     typing: a different illustration and a way back out. Telling somebody who
     filtered to Archived that they have no objects is false, and leads them to
     make another one.

     WHAT THE HOST OWNS: its own count, whether it is narrowed, and what its
     actions DO. This module owns what the state looks like and which chrome goes
     with it — a toolbar of controls for narrowing a list is furniture when there
     is no list, and must stay when narrowing is how you got here.
     ======================================================================== */
  function forListing(o) {
    const cfg = o || {};
    const root = cfg.root || document;
    const shell = typeof cfg.shell === 'string' ? root.querySelector(cfg.shell) : cfg.shell;
    const toolbar = typeof cfg.toolbar === 'string' ? root.querySelector(cfg.toolbar) : cfg.toolbar;
    if (!shell) { return; }

    const id = cfg.id || 'lmsListEmpty';
    let host = document.getElementById(id);
    const none = (cfg.count || 0) === 0;
    /* `GLB-40`'s own screen is already on the page when the demo mode is on;
       two empty states stacked would be the page agreeing with itself twice. */
    const demoOn = !!document.getElementById('lmsFirstRun');

    if (!none || demoOn) {
      if (host) { host.remove(); }
      shell.hidden = false;
      if (toolbar) { toolbar.hidden = false; }
      return;
    }

    const narrowed = !!cfg.narrowed;
    const page = cfg.page || (location.pathname.split('/').pop() || '').toLowerCase();
    const copy = (window.LMSFirstRun && LMSFirstRun.PAGES[page]) || {};

    shell.hidden = true;
    /* The toolbar goes only on the TRUE empty — on the no-match branch every one
       of its controls is the way back out. */
    if (toolbar) { toolbar.hidden = !narrowed; }

    if (!host) {
      host = document.createElement('div');
      host.id = id;
      host.className = 'lms-empty-host';
      shell.parentNode.insertBefore(host, shell.nextSibling);
    }

    host.innerHTML = narrowed
      ? html({
          illus: 'search',
          title: cfg.noMatchTitle || `No ${copy.noun || 'records'} match`,
          body: cfg.noMatchBody || 'Try a different search, or clear the filters.',
          action: cfg.clearLabel === null ? '' :
            `<button class="cf-btn cf-btn--secondary" type="button" data-le-act="clear">${
              esc(cfg.clearLabel || 'Clear search and filters')}</button>`,
        })
      : html({
          illus: cfg.illus || 'box',
          title: copy.title || cfg.title || '',
          body: copy.body || cfg.body || '',
          /* 🚩 `addMenu: false` DROPS THE MENU ARIA (2026-11-11). The button
             mirrors its toolbar twin, and on four of the five listings that twin
             is a `DOM-99` menu trigger — so the pair was hardcoded here.
             `ASM-01`'s became a plain navigation that day (owner call: *"remove
             import option from here and land add assessment directly on the
             builder"*), and `aria-haspopup="menu"` on a button that navigates
             promises a screen reader a menu that never opens. A flag rather than
             a second branch: the markup is identical otherwise, and the default
             keeps every other host unchanged. */
          action: cfg.addLabel === null ? '' :
            `<button class="cf-btn cf-btn--primary course-listing__create" type="button" data-le-act="add"${
              cfg.addMenu === false ? '' : ' aria-haspopup="menu" aria-expanded="false"'}>${PLUS}${
              esc(cfg.addLabel || copy.action || 'Add')}</button>`,
        });

    /* 🚩 THE WALKTHROUGH IS THE EMPTY STATE'S, not the demo toggle's — and only
       on the TRUE empty. A listing filtered down to nothing is not somebody's
       first course, and offering to explain what one IS to an admin who has
       twenty is the film answering a question nobody asked. `GLB-40` owns the
       once-per-space rule and the seen list; this only says when the moment is. */
    if (!narrowed && cfg.walkthrough !== false
        && window.LMSFirstRun && LMSFirstRun.maybeWalkthrough) {
      LMSFirstRun.maybeWalkthrough();
    }
  }

  const PLUS = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke-linecap="round"/></svg>';

  return { html, forListing, ILLUS };
})();
