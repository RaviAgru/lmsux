/* =============================================================================
   GLB-40 · First-run empty state   ·   `lms-first-run.js`
   -----------------------------------------------------------------------------
   One switch in the global header that puts every LISTING page into the state a
   brand-new tenant sees: no rows, an illustration, a line explaining what the
   thing is, and the one action that ends the state.

   WHY A SWITCH AND NOT REAL EMPTINESS (owner call 2026-09-23: *"I want one
   mechanism to trigger the empty state for these pages when nothing is added to
   any table … a toggle or reset button in the top global header … since this is
   just a screen built for presentation purpose"*). The preview's six listings are
   seeded with 23 courses, 41 objects, 14 assessments, 5 events and so on, and a
   first-run screen is the one state a seeded preview can never reach. The
   alternatives were both worse: emptying the seeds makes the rest of the product
   undemonstrable, and hand-building six throwaway pages puts six copies of one
   pattern in the repo. This hides the populated region and draws the first-run
   screen over the page's own grey — **nothing is deleted, no store is touched**,
   and Skip puts the real page back instantly.

   The reference is `[Calibration · first-run lobbies]`, which the owner attached:
   illustration, title, a sentence of what-this-is, the create action, and a
   subtle **Skip to <things> →** underneath for someone who does not want the
   guided start.

   HOW IT FINDS ITS PLACE ON A PAGE IT DOES NOT KNOW
   Three conventions the six listings already share, so no page needed editing:
     · the header rail is `.sds-header-actions` — the switch is injected there;
     · the content lives in `.lc-full` or `.lc-with-panel` — that is what hides;
     · the add control is `.course-listing__create` — the screen's primary button
       FORWARDS to it rather than carrying its own copy of the add flow.
   Forwarding is the important one. Four of the six add controls are `GLB-24`
   menus with two or three routes inside them, one of them (`SPC-01`) is rendered
   by its page at runtime, and every one of them is wired to handlers this module
   cannot see. A button that re-implemented any of that would be a second add
   flow to keep in step with the first. 🚩 A forwarded menu opens anchored to the
   HEADER control, not to the button that was clicked — see §12.112.

   THE SKIP IS PER PAGE, the switch is global. A presenter walks Courses → skip →
   Objects → skip, and each page is still holding its own first-run screen when
   they arrive. The switch resets every skip, which is why the owner asked for it
   as *"a toggle or reset button"* — it is both.

   Usage: load the file. There is no call site.
     <script src="lms-empty-state.js"></script>
     <script src="lms-first-run.js"></script>
   ============================================================================= */

window.LMSFirstRun = (function () {
  'use strict';

  /* Same `lms.*.v1` shape as `GLB-17`, `GLB-20` and `GLB-32` use for their
     deltas. Presentation state, not record state — it holds a flag and a list of
     page keys, never anything about content. */
  const esc = v => String(v == null ? '' : v)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const KEY_ON   = 'lms.firstrun.v1';
  const KEY_SKIP = 'lms.firstrun.skip.v1';
  /* Which walkthroughs have been AUTO-SHOWN. Separate from `KEY_SKIP`, which
     records a screen the admin dismissed: skipping the empty state and having
     seen the film are different facts, and conflating them would re-open the
     dialog for anyone who skipped before it ever played. */
  const KEY_SEEN = 'lms.firstrun.seen.v1';

  /* -------------------------------------------------------------------------
     The six listings.

     Keyed by FILENAME. The alternative was `#libraryTabs[data-active]`, which is
     how `GLB-15` identifies a page — but `SPC-01` has no tab row (it is the page
     the tabs live inside), so that key would have covered five of six and needed
     a special case for the sixth anyway.

     `body` says what the entity IS, not what to do about it: a first-run screen
     is the one moment an admin has never seen the object before, and "You have no
     courses" tells someone who is looking at an empty table what they can already
     see. §11's vocabulary throughout — learning object, path, space.
     ------------------------------------------------------------------------- */
  const PAGES = {
    'course-listing.html': {
      page: 'CRS-01', noun: 'courses', action: 'Create course',  /* 2026-12-15, with the toolbar's button */
      title: 'No courses yet',
      body: 'A course is what a learner is assigned — learning objects, assessments and instructor-led sessions in the order they take them.',
      /* THE WALKTHROUGH IS THIS PAGE'S ALONE (owner call 2026-09-28: *"do the
         video thing for course page only"*). A course is the assembly — it is
         the one entity here made OUT of the other four — so it is the one whose
         first run is worth two minutes of someone's attention. The other four
         screens explain themselves in the sentence they already carry. */
      video: true,
    },
    'learning-objects.html': {
      page: 'OBJ-01', noun: 'learning objects', action: 'Add object',
      title: 'No learning objects yet',
      body: 'A learning object is one piece of content — a video, a document, a SCORM package. Courses are assembled from them, and every one is tagged to a skill.',
    },
    'assessments.html': {
      page: 'ASM-01', noun: 'assessments', action: 'Add assessment',
      title: 'No assessments yet',
      body: 'An assessment tests what a learner took in. Passing one writes verified proficiency back to the employee profile.',
      video: true,
    },
    'ilt-sessions.html': {
      page: 'ILT-01', noun: 'events', action: 'New Event',
      title: 'No instructor-led events yet',
      body: 'An event is an offering — a workshop, a classroom day. Its sessions are the batches a learner picks one of, each with its own dates, room and instructor.',
      video: true,
    },
    /* NO `spaces.html` ENTRY (owner call 2026-09-24: *"remove the empty state for
       spaces, we solved the education in the create tile itself"*).
       -----------------------------------------------------------------------
       `SPC-01` was in this list for one day and never fitted it. The reason it
       was here is the reason it is now out: **content cannot exist outside a
       space**, so a tenant provisions WITH one and this page cannot be empty —
       which meant its "first-run" state was never an empty state at all. It was a
       trimmed grid plus an explanation, and both halves have since found better
       homes: the tile is the invitation, and *How spaces work* in that tile is the
       explanation, on demand, for whoever asks rather than for everyone who opens
       the page.

       The switch still mounts here, because it is a global header control and the
       other five pages are one click away. It simply has nothing to do on this
       one — `pageKey()` returns null and `render()` bails, which is the same thing
       that happens on every page this module does not know. */
    'question-bank.html': {
      page: 'QBK-01', noun: 'questions', action: 'Add question',
      title: 'No questions yet',
      body: 'The bank is where questions live independently of any one assessment, so the same question can be pulled into many.',
    },
  };

  const pageKey = () => {
    const f = (location.pathname.split('/').pop() || '').toLowerCase();
    return PAGES[f] ? f : null;
  };

  /* ---- State ---------------------------------------------------------------
     `localStorage` rather than a variable, because the whole point is that the
     mode SURVIVES NAVIGATION: a presenter turns it on once and every listing they
     open is already holding its first-run screen. A preview page is a document
     load, so an in-memory flag would last exactly one click. */
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

  const isOn    = () => read(KEY_ON) === '1';
  const skipped = () => (read(KEY_SKIP) || '').split(',').filter(Boolean);
  const seen    = () => (read(KEY_SEEN) || '').split(',').filter(Boolean);
  function markSeen(k) {
    const set = seen();
    if (set.indexOf(k) < 0) { set.push(k); }
    write(KEY_SEEN, set.join(','));
  }

  /* 🚩 THE FILM IS SEEN PER SPACE, NOT PER PRODUCT (owner-reported 2026-10-05:
     *"when i created a new space and went inside it, it lands on the empty state
     but does not pop the video of course creation"*).
     ---------------------------------------------------------------------------
     `KEY_SEEN` held bare page keys, so the walkthrough played on the first empty
     course listing anybody ever landed on and never again — and the listing it
     played on was almost always the GLOBAL one, which is the least likely place
     to be empty. By the time an admin made their first space and walked into it,
     the one moment the film is actually for, it had already been spent.

     A space is a workspace, and landing in a brand-new empty one is a first run
     by every meaning of the phrase. So the key carries the space: `spc_007:
     course-listing.html`. The global listing keeps the bare key, so nothing
     already marked seen out there replays.

     🚩 Bounded on purpose — once per space, not once per visit — and Skip plus
     the header's play icon are both still there. An admin who makes ten spaces
     sees it ten times, which is the cost of the rule; the alternative on the
     table was never showing it to the person it was written for. */
  function filmKey(k) {
    const sp = window.LMSSpaceStore && LMSSpaceStore.current && LMSSpaceStore.current();
    return sp && sp.id ? `${sp.id}:${k}` : k;
  }

  /* `GLB-15`'s tab keys → the page each one opens. The tab row and this module
     identify a listing differently on purpose (see above), so the mapping is
     stated once here rather than either side guessing at the other's. `paths` has
     no page yet and is not in `PAGES`; it falls through to `false`, which is
     right — an unbuilt destination has no first-run screen to be in. */
  const TAB_PAGE = {
    courses: 'course-listing.html', objects: 'learning-objects.html',
    assessments: 'assessments.html', ilts: 'ilt-sessions.html',
    qbank: 'question-bank.html',
  };

  /* Whether THIS page's screen is actually on screen right now — set by
     `render()`. Intent (`isOn()` and not skipped) is all that can be known about
     the other four tabs, whose pages are not loaded; for the one we are on, the
     fact is knowable and is the better answer. */
  let screenUp = false;

  /* Is the tab `key`'s page currently showing its first-run screen? `GLB-15`
     asks this to decide whether to draw that tab's count or a zero.
     -------------------------------------------------------------------------
     THE CURRENT PAGE ANSWERS FROM FACT, the others from intent. A badge is a
     claim about what is on the page under it, so on a page whose screen failed
     to build — see `render()` — reporting zero would be the tab contradicting
     the 42 rows visible beneath it. That is the same class of mistake as the
     blank-page bug this pairs with, just pointing the other way. */
  const blanks = key => {
    const file = TAB_PAGE[key];
    if (!file) { return false; }
    if (file === pageKey()) { return screenUp; }
    return isOn() && skipped().indexOf(file) < 0;
  };

  function setOn(on) {
    write(KEY_ON, on ? '1' : null);
    /* RESET, not just off. Turning the switch on has to give a clean run every
       time — a presenter who skipped four pages in the last demo and switches it
       on again should not have to remember which four. */
    write(KEY_SKIP, null);
    /* The film comes back with the rest of it — a reset that left the
       walkthrough marked seen would make the demo unrepeatable. */
    write(KEY_SEEN, null);
    render();
  }

  function skip() {
    const k = pageKey();
    if (!k) { return; }
    const set = skipped();
    if (set.indexOf(k) < 0) { set.push(k); }
    write(KEY_SKIP, set.join(','));
    render();
  }

  /* ---- The page's own furniture -------------------------------------------- */

  /* `.lc-full` first: on four of the six it is the OUTER box and `.lc-with-panel`
     sits inside it, so matching the inner one would leave the outer's padding and
     background drawn around an empty hole. */
  const region = () => document.querySelector('.lc-full, .lc-with-panel');

  /* The page's add control, queried at CLICK time and never cached — `SPC-01`
     and `ASM-01` both render theirs at runtime.

     `:not(.lfr__cta)` IS LOad-BEARING. The screen's own button wears
     `.course-listing__create` so that it and the page's add button cannot drift
     apart in shape — which means without this it matches ITSELF, and the forward
     becomes the button clicking itself. It did not hang (the DOM spec's
     click-in-progress flag makes the re-entrant `click()` a no-op) — it did
     something worse, which was nothing at all, silently, on the one page where
     the real control sits below the CTA in document order. */
  const addBtn = () => {
    const cfg = PAGES[pageKey()] || {};
    return document.querySelector(cfg.add || '.course-listing__create:not(.lfr__cta)');
  };

  /* ---- The screen ---------------------------------------------------------- */

  const ARROW = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const PLUS = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke-linecap="round"/></svg>';

  const PLAY = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 6.8v10.4a.8.8 0 0 0 1.22.68l8.4-5.2a.8.8 0 0 0 0-1.36l-8.4-5.2A.8.8 0 0 0 9 6.8Z"/></svg>';

  /* -------------------------------------------------------------------------
     THE WALKTHROUGH — a container, and honestly a container (owner call
     2026-09-28: *"add a video container as well which walks through the course
     creation experience"*).

     🚩 THERE IS NO FILM. The repo holds no video asset of any kind, and this
     module is not the place to invent what one would say — so `src` is empty and
     the card renders its POSTER: the frame, the play mark, the title and the
     running time, which is what a video container looks like before it has a
     video in it. Drop a file at the path below, put that path in `src`, and the
     same card renders a real `<video>` with controls instead. Nothing else has
     to change.

     WHAT IT MUST NOT DO is offer a play button that plays nothing. On a screen
     built to be presented, a control that dead-ends in front of an audience is
     worse than no control, so with no `src` the poster is a `<figure>` and not a
     button — it reads as "a video goes here", which is true, and there is
     nothing on it to click. See §12.118.
     ------------------------------------------------------------------------- */
  /* THE CAPTION IS THE ONLY PROSE ON THIS SCREEN, and it has to be — the
     illustration and the "No courses yet" sentence came off `CRS-01` when the
     film took their place, so nothing else here says what a course IS. So it is
     a title and a sentence, not a title and a running time.

     The sentence is `DOM-132`'s lost body, rewritten to describe the film rather
     than the absence: same three entities, same §11 words (learning object,
     assessment, instructor-led session), same claim — that a course is an ORDER
     imposed on things that already exist, which is the one idea an admin needs
     before the first click and the one the walkthrough is there to show.

     NO DURATION. "2 min" was a fact about a film nobody has made; the rest of
     this caption describes what the product does, which is true whether or not
     anything has been recorded. Put the running time back when there is a
     running time. */
  /* THREE WALKTHROUGHS, ONE SHAPE (owner call 2026-09-30: *"add that video based
     empty state for assessment and ILT pages also"*). It was `CRS-01`'s alone
     from 2026-09-28, on the argument that a course is the ASSEMBLY — the one
     entity made out of the other four — so it is the one whose first run is
     worth two minutes. The owner's answer is that an assessment and an ILT event
     each have a creation flow of their own that a sentence cannot show: one has
     question types and scoring, the other has sessions, rooms and instructors.
     A learning object still has none, and `OBJ-01` keeps its sentence — it is
     the one entity here that IS just a file.

     🚩 STILL NO FILM, for any of the three. Every `src` is empty and each renders
     its poster; the posters are three transcriptions of one frame, deliberately,
     because three walkthroughs that looked like three different products would
     be worse than none. §12.118. */
  const WALKTHROUGHS = {
    'course-listing.html': {
    src: '',                                        // e.g. '../src/assets/video/course-walkthrough.mp4'
    /* THE SAME FILE SERVES BOTH STATES (owner call 2026-09-28: *"create and add a
       thumbnail to this video saying 'Build a course in 2 minutes' in SDS blue
       background and white text"*). With no `src` it is the placeholder's
       picture; with one it becomes the `<video poster>`, which is the frame a
       player shows before the first decode. One asset, so the screen cannot look
       like two different things either side of the day a film arrives.

       🚩 A SUPPLIED PNG AS OF 2026-10-05 (owner: *"use this image for video
       thumbnail"*). The SVG it replaces was built here from a one-line brief —
       blue ground, white words, nothing else — and a title card that says what
       the film is called is weaker than one that shows what the film is ABOUT:
       this one puts `CRS-03` itself on screen, so the reader sees the builder
       before they decide whether to watch two minutes of it.
       The SVG is KEPT, not deleted. It is the only one of the three posters that
       has a replacement; `ASM-01` and `ILT-01` still run the generated kind, and
       deleting this one would leave the pattern they follow with no example of
       itself. 🚩 It is also 1063×693 (≈1.53:1) against the SVG's exact 16:9, so
       `.lib-howto__video` crops rather than letterboxes — see the CSS note. */
    poster: '../src/assets/img/course-walkthrough-poster.png',
    title: 'Building your first course',
    blurb: 'Learning objects, assessments and instructor-led sessions, '
         + 'assembled into the order a learner takes them.',
    },
    /* Each blurb names what the ENTITY is, in §11's words, the way the course
       one does — not what the film shows, which nobody has decided yet. They are
       the `body` sentences these pages already carried, which is the right source:
       that text was written for exactly this reader. */
    'assessments.html': {
      src: '',
      poster: '../src/assets/img/assessment-walkthrough-poster.svg',
      title: 'Building your first assessment',
      blurb: 'Questions, scoring and a pass mark — and passing one writes '
           + 'verified proficiency back to the employee profile.',
    },
    'ilt-sessions.html': {
      src: '',
      poster: '../src/assets/img/ilt-walkthrough-poster.svg',
      title: 'Running your first ILT event',
      blurb: 'An event is the offering; its sessions are the batches a learner '
           + 'picks one of, each with its own dates, room and instructor.',
    },
  };

  function videoHtml(key) {
    const w = WALKTHROUGHS[key];
    if (!w) { return ''; }
    const stage = w.src
      ? `<video class="lfr__video-stage" src="${w.src}"
                ${w.poster ? `poster="${w.poster}"` : ''}
                controls preload="metadata" playsinline
                aria-label="${w.title}"></video>`
      /* `aria-hidden` on both the picture and the mark, and nothing focusable in
         the figure: the caption below already names what this is, so a screen
         reader gets the sentence rather than a play button that does not exist
         and a thumbnail that repeats the words under it. */
      : `<span class="lfr__video-stage lfr__video-stage--empty">
           ${w.poster ? `<img class="lfr__video-poster" src="${w.poster}" alt="" aria-hidden="true">` : ''}
           <span class="lfr__video-play" aria-hidden="true">${PLAY}</span>
         </span>`;
    return `
      <div class="lfr__media sds-grid">
        <figure class="lfr__video">
          ${stage}
          <figcaption class="lfr__video-cap">
            <span class="lfr__video-title">${w.title}</span>
            <span class="lfr__video-blurb">${w.blurb}</span>
          </figcaption>
        </figure>
      </div>`;
  }

  function screenHtml(cfg) {
    /* ONE SCREEN FOR ALL SIX, AND THE FILM IS A DIALOG (owner call 2026-10-01:
       *"use the normal illustration on this page but when user lands on the empty
       state for the first time, show the video popup upfront"*).
       -----------------------------------------------------------------------
       🚩 This REVERSES the 2026-09-28 call that put the film in the page and took
       the illustration out, and the reversal is better for a reason the first
       version could not see. The old argument was that a still drawing above a
       moving one says the same thing twice, so the page with a film should lead
       with it. True — ON THE FIRST VISIT. The flaw is that the first-run screen
       is not only a first visit: it is the state of an empty listing, which an
       admin can land on again a week later with the film long since watched. A
       page whose permanent empty state is a video poster asks that admin to
       re-decline a two-minute offer every time they arrive at an empty tab.

       A dialog separates the two jobs the one screen was doing. The PAGE says
       what the entity is and offers the button — the same illustration and
       sentence the other three always had, so all six now read alike. The FILM
       arrives once, unprompted, and after that lives behind the header's play
       icon, which already existed and already opens exactly this dialog.

       So: no `cfg.video` branch here at all. `videoHtml` survives only as the
       dialog's own markup source via `walkthrough()`. */
    return `
      <div class="lfr" id="lmsFirstRun">
        ${LMSEmptyState.html({ illus: 'box', title: cfg.title, body: cfg.body })}
        <div class="lfr__actions">
          <button class="cf-btn cf-btn--primary course-listing__create lfr__cta" type="button" data-lfr-add>
            ${PLUS}${cfg.action}
          </button>
        </div>
        ${/* ICON ONLY, IN THE BOTTOM-RIGHT CORNER, ON EVERY SCREEN (owner calls
             2026-09-28: *"move skip to courses as a small tertiary icon button at
             the bottom right of the screen... move the skip button to bottom for
             all other screens"*, then *"make this only icon and place it in
             bottom right corner"*). It was centred directly under the CTA, which
             put the way OUT of the screen in the same column as the way in, eight
             pixels apart — and on `CRS-01` the walkthrough now wants that column.
             A corner is where an escape hatch belongs: findable, and not on the
             path of the offer.

             I kept the label on the first pass, on the argument that an arrow
             alone names nothing. The owner overruled it, and the reasoning holds
             on this screen: the corner control on a page with exactly ONE offer
             has exactly one thing it can mean, and a skip that is as loud as the
             CTA is a skip competing with it. The words survive where they cost
             nothing — `aria-label` for a screen reader and `data-tooltip` for
             anyone who hovers, both carrying the noun so it still says WHERE it
             skips to. */''}
        <button class="lfr__skip" type="button" data-lfr-skip
                aria-label="Skip to ${cfg.noun}" data-tooltip="Skip to ${cfg.noun}">
          ${ARROW}
        </button>
      </div>`;
  }

  function render() {
    const k = pageKey();
    if (!k) { return; }
    const cfg = PAGES[k];
    const host = region();
    if (!host) { return; }
    const show = isOn() && skipped().indexOf(k) < 0;

    const existing = document.getElementById('lmsFirstRun');
    if (existing) { existing.remove(); }

    /* The `trim` branch went with the `spaces.html` entry on 2026-09-24 — it was
       that page's alone, and `SPC-01` no longer has a first-run state. */

    /* BUILD BEFORE YOU HIDE (owner-reported 2026-09-28: *"it shows number as 43
       and does not show any item"*).
       -----------------------------------------------------------------------
       This used to set `host.hidden = true` and THEN call `screenHtml`. Anything
       that threw in between — `LMSEmptyState` not loaded yet, a stale cached
       copy of one of these files, a seed that failed — left the listing hidden
       with nothing in its place AND skipped the recount two lines below, so the
       tab badge kept the real count it had rendered before this module loaded.
       A blank page under a badge reading 43: no error on screen, and the one
       number visible actively contradicts it.

       The HTML is built first now, so a failure happens while the table is still
       on screen and the page degrades to "the mode did not turn on" rather than
       to "everything is gone". The real table is always the better fallback: it
       is the content, and the first-run screen is a presentation device. */
    let screen = null;
    if (show) {
      try {
        screen = screenHtml(cfg);
      } catch (err) {
        /* Reported, not swallowed. A silent catch here is how the previous
           version hid its own failure. */
        if (window.console) { console.error('GLB-40: first-run screen failed to build', err); }
        screen = null;
      }
    }

    /* HIDDEN, never removed or emptied. The page's own table, toolbar, folder
       panel and every listener on them survive untouched, so Skip is a repaint
       and not a reload — and `SPC-01`'s create button, which lives INSIDE this
       region, still receives the forwarded click while hidden (a synthetic click
       bubbles to its delegated handler regardless of visibility). */
    host.hidden = show && !!screen;
    if (screen) { host.insertAdjacentHTML('afterend', screen); }
    /* Set BEFORE the recount below reads it through `blanks()`. */
    screenUp = !!screen;

    syncSwitch();
    /* The tab badges are a claim about content, so they answer to the mode too —
       see the comment on `countFor` in `lms-nav.js`. `blanks()` reads `screenUp`
       for THIS page, so one that failed to build keeps its real count rather
       than reporting a zero nothing on screen supports. */
    if (window.LMSNav && LMSNav.renderLibraryTabs) { LMSNav.renderLibraryTabs(); }

    /* THE FILM, ONCE, ON LANDING (owner call 2026-10-01). Three of the six
       listings have a walkthrough and those three are the ones the owner named —
       courses, assessments, ILTs — so `cfg.video` already carries the condition
       and nothing new decides it.

       Gated on `screen`, not on `show`: a screen that failed to build leaves the
       real table on the page, and opening a *here is how to make your first one*
       dialog over a populated listing would be the worse of the two failures.

       Marked seen BEFORE opening, so a dialog that throws cannot arm itself to
       reappear on every future landing. After this the header's play icon is the
       way back in — the same `openHowto`, so there is one dialog and one path to
       it. */
    if (screen) { maybeWalkthrough(); }
  }

  /**
   * Play this page's walkthrough once, if it has one and nobody has seen it here.
   *
   * 🚩 EXPORTED (owner-reported 2026-10-06: *"the empty state was fixed after
   * creating a new space but the video popup does not come up in that
   * scenario"*). It used to live inline in `render()`, which only runs while the
   * DEMO MODE is on — so the film was tied to a presentation toggle rather than
   * to the thing it explains. `CRS-01`'s real empty state calls this now, and
   * the two entry points share one rule, one key and one *seen* list: a tenant
   * who watched it in demo mode is not shown it again on their first real empty
   * space, and the reverse holds too.
   */
  function maybeWalkthrough() {
    const k = pageKey();
    const cfg = k && PAGES[k];
    if (!cfg || !cfg.video || !window.LMSNav || !LMSNav.openHowto) { return; }
    const tab = LMSNav.howtoTabFor && LMSNav.howtoTabFor(k);
    if (!tab) { return; }
    const fk = filmKey(k);
    if (seen().indexOf(fk) >= 0) { return; }
    /* Marked BEFORE opening, so a dialog that throws cannot arm itself to
       reappear on every future landing. */
    markSeen(fk);
    /* After paint. The screen it explains has just been inserted and the tab
       strip is still recounting; opening in the same tick puts a modal over a
       page the admin has not been shown yet. */
    requestAnimationFrame(() => LMSNav.openHowto(tab));
  }

  /* ---- The switch in the global header -------------------------------------- */

  const SWITCH_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2" stroke-linecap="round"/><path d="M18 3v4h-4M6 21v-4h4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function mountSwitch() {
    const rail = document.querySelector('.sds-header-actions');
    if (!rail || document.getElementById('lmsFirstRunSwitch')) { return; }
    const btn = document.createElement('button');
    btn.id = 'lmsFirstRunSwitch';
    btn.className = 'sds-icon-btn lfr-switch';
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = SWITCH_ICON;
    btn.addEventListener('click', () => setOn(!isOn()));
    /* Before the avatar, which is the account menu and is always the last thing
       in an SDS header rail. */
    const avatar = rail.querySelector('.sds-avatar');
    avatar ? rail.insertBefore(btn, avatar) : rail.appendChild(btn);
    syncSwitch();
  }

  function syncSwitch() {
    const btn = document.getElementById('lmsFirstRunSwitch');
    if (!btn) { return; }
    const on = isOn();
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.classList.toggle('is-on', on);
    /* The label says what the NEXT click does, which is the only thing a
       stateless icon cannot show on its own. */
    const label = on ? 'Exit empty-state preview' : 'Preview empty states';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('data-tooltip', label);
  }

  /* ---- Wiring --------------------------------------------------------------- */

  /* Set only while a forwarded click is running — see the comment at the call. */
  let forwardAnchor = null;

  /* Installed at CLICK time, not at load: `lms-menu.js` is loaded before this
     file on some pages and after it on others, and a wrapper that has to know
     which is a wrapper that silently does nothing on half of them. */
  function reAnchor() {
    if (!window.LMSMenu || LMSMenu.__lfrAnchored) { return; }
    const open = LMSMenu.open;
    LMSMenu.open = function (anchor, items, pick, opts) {
      return open.call(LMSMenu, forwardAnchor || anchor, items, pick, opts);
    };
    LMSMenu.__lfrAnchored = true;
  }

  document.addEventListener('click', e => {
    const skipEl = e.target.closest('[data-lfr-skip]');
    if (skipEl) { skip(); return; }
    const addEl = e.target.closest('[data-lfr-add]');
    if (!addEl) { return; }
    const real = addBtn();
    /* Nothing to forward to is worth saying out loud rather than a dead button —
       it means a listing changed its add control's class and this module is now
       pointing at nothing. */
    if (!real) {
      if (window.LMSToast) { LMSToast.info('This page has no add control to open.'); }
      return;
    }
    /* ANCHOR THE MENU TO THE BUTTON THAT WAS PRESSED (owner-reported 2026-09-23:
       *"when I am clicking here, why is the menu getting triggered on top"*).
       `GLB-24` anchors to the element it was opened from, and the element it is
       opened from is the page's header control — so a press in the middle of an
       empty page put its menu at the top-right corner, 400px away from the
       pointer and attached to a button nobody touched.

       Re-anchored HERE rather than in the four pages, and that is the whole
       argument for doing it this way: every add handler hardcodes its own anchor
       (`$('addBtn')`, `$('createBtn')`, …), so the alternative was four call
       sites learning about a presentation mode, or this screen declaring its own
       copy of each page's add items — the second add flow the forward exists to
       avoid. The shim is honest about its scope: for the duration of ONE
       synchronous forwarded click, a menu that opens belongs to the button that
       was pressed. `forwardAnchor` is cleared in a `finally`, so a handler that
       throws cannot leave the next menu on the page mis-anchored. */
    reAnchor();
    forwardAnchor = addEl;
    /* Several of the add handlers set `aria-expanded` on their OWN button before
       calling `GLB-24` — reasonable when they are the anchor, and wrong once the
       menu has been re-anchored to the CTA, which would leave the header button
       permanently announcing a menu that is not hanging off it. Restored to
       whatever it was, rather than assumed to be "false". */
    const wasExpanded = real.getAttribute('aria-expanded');
    try { real.click(); } finally {
      forwardAnchor = null;
      if (wasExpanded === null) { real.removeAttribute('aria-expanded'); }
      else { real.setAttribute('aria-expanded', wasExpanded); }
    }
    /* AND GET OUT OF THE WAY IF THE ADD ALREADY HAPPENED. Four of the six add
       controls open a `GLB-24` menu or a modal and the screen should stay put
       underneath it — the choice is still being made. `SPC-01`'s creates a space
       outright, and there the screen was covering its own result: the card
       appeared behind a page still saying *No spaces yet*. So the test is what
       the forward actually did, not which page we are on — anything that opened
       keeps the screen, anything that completed dismisses it.

       A tick later, because both the menu and the modal are opened by the click
       handler this one just triggered. */
    setTimeout(() => {
      const menuOpen = window.LMSMenu && LMSMenu.isOpen && LMSMenu.isOpen();
      const modalOpen = !!document.querySelector('.cf-modal:not([hidden]), .overlay-panel.is-open, dialog[open]');
      if (!menuOpen && !modalOpen) { skip(); }
    }, 0);
  });

  function init() {
    mountSwitch();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* THE WALKTHROUGH, READ BY SOMEONE ELSE (2026-09-30). `GLB-15.1`'s tab strip
     gained a play control that opens the same film in a modal, and there must be
     exactly one description of it — a second copy would be a second title, a
     second poster and a second day-the-film-arrives to remember. `videoHtml` is
     NOT exported with it: this module draws the film inside a full-page screen,
     the modal draws it inside a dialog, and those are two frames around one
     asset rather than one component. */
  return { isOn, setOn, skip, render, blanks, PAGES, maybeWalkthrough,
           walkthrough: k => WALKTHROUGHS[k] || null };
})();
