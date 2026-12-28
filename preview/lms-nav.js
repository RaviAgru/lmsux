/* =============================================================================
   WHO IS SIGNED IN
   -----------------------------------------------------------------------------
   One definition, because the preview had three (owner call 2026-10-01: *"since
   this is me, the avatar here and the avatar in the global header should
   match"*). The global header drew `pravatar img=44`, which is **nobody in the
   seed** — not one of the five people `_courses.seed.js`, `_audit.seed.js` and
   `_versions.seed.js` name. `CRS-11` stamped *Maya Rao* on every row it assigned.
   The space panel listed *Priya Sharma* as the member who is me. Three surfaces,
   three answers, and the roster was the one that showed: a course I had just
   assigned said somebody else had done it.

   Priya Sharma, because that is the one the owner pointed at and called me, and
   because she is already the actor on the seeded `admin` enrolments and the
   author of `crs_1`'s latest version.

   HERE for the same reason `?reset=1` is here — this is the module all the admin
   pages load, so it costs no script tag and no HTML edit.

   🚩 `img=47` is ALSO Farida Qureshi's image in `_content-folders.seed.js`. That
   predates this and is left alone: it is a seed-data collision, not a question
   about who is signed in, and fixing it here would hide it. See §12.149.
   ============================================================================= */
window.LMS_ME = window.LMS_ME || {
  id: 'emp_priya',
  name: 'Priya Sharma',
  imageUrl: 'https://i.pravatar.cc/48?img=47',
};

/* The header's avatar is a CSS background, so the one place that knows who is
   signed in has to write it. Left in the stylesheet as a fallback for a page
   that somehow loads without this module — a grey circle is worse than a wrong
   face, but an EMPTY one is worse than both. */
(function () {
  function paintMe() {
    /* 🚩 THE HEADER'S AVATAR ONLY (2026-12-08). `GLB-34`'s pile emits
       `.sds-avatar` on every face too, so a bare `.sds-avatar` painted the
       signed-in user's photo and name onto any pile rendered before
       DOMContentLoaded — found on `CAT-01`'s *People with access*, where every
       face's tooltip read *Priya Sharma*. `GLB-34`'s faces always carry
       `.course-table__avatar`; the header's never does. */
    document.querySelectorAll('.sds-avatar:not(.course-table__avatar)').forEach(el => {
      if (!window.LMS_ME || !LMS_ME.imageUrl) { return; }
      el.style.backgroundImage = `url('${LMS_ME.imageUrl}')`;
      if (!el.getAttribute('data-tooltip')) { el.setAttribute('data-tooltip', LMS_ME.name); }
      el.setAttribute('aria-label', `Account menu — ${LMS_ME.name}`);
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', paintMe);
  } else { paintMe(); }
}());

/* =============================================================================
   `?reset=1` — PUT THE PREVIEW BACK TO ITS SEED
   -----------------------------------------------------------------------------
   Added 2026-09-30, after a space-scoped listing came up with the wrong tab
   badge and an empty table for the owner and could not be reproduced on a clean
   profile. It was not a bug in the page: every store here is *seed + a delta in
   `localStorage`*, and a few days of clicking around leaves a delta that no
   longer agrees with the seed — spaces renamed, objects created, folders
   selected, saved views applied. Verified both ways: with storage cleared the
   same URL is correct (`Learning Objects 8`, 8 rows), and nothing about
   `file://` is involved.

   That matters most for SHARING. A zip recipient starts with an empty store and
   sees the seed exactly as it shipped, so the preview is fine in the case it is
   sent for — but whoever has been *using* it has no way back, and a preview you
   cannot reset is one bad click from looking broken for good.

   HERE, because `lms-nav.js` is the one module all eleven admin pages load, so
   this costs no script tag and no HTML edit. It CLEARS AND RELOADS rather than
   clearing in place: the stores are lazy, a page that had already read one would
   keep the old value for the rest of its life, and a full reload is the only
   thing that guarantees every module starts from the same state. `location
   .replace` so the reset does not sit in history to be re-run by Back.

   Namespaced on `lms.` and enumerated backwards, because deleting while
   iterating `localStorage` by index skips entries. Nothing outside the preview
   is touched. */
(function () {
  try {
    const p = new URLSearchParams(location.search);
    if (!p.has('reset')) { return; }
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.indexOf('lms.') === 0) { localStorage.removeItem(k); }
    }
    p.delete('reset');
    const q = p.toString();
    location.replace(location.pathname + (q ? '?' + q : '') + location.hash);
  } catch (e) {
    /* Storage unavailable (private mode, or a browser that blocks it on
       `file://`) means there is nothing stored to reset, so there is nothing to
       report either — the page is already showing the seed. */
  }
}());

/* =============================================================================
   Shared module sub-nav
   -----------------------------------------------------------------------------
   One list, rendered by every page. Add a page here and both the link and its
   active state appear everywhere — the nav was previously duplicated as static
   markup per page, so new pages stayed unreachable.

   Destinations without a page yet render as explicitly unavailable rather than
   as links that silently do nothing.

   Usage:  <nav class="sub-nav" id="subNav" data-active="objects"></nav>
           <script src="lms-nav.js"></script>
   ============================================================================= */

/* FOUR items, not seven. `[Figma qQgKJmYhSgDt0UUZdRoMWW node 224-34250]` folded
   Assessments and Question Bank off the module strip and under **Content
   Library**, which is where `OBJ-01` lives too — the three of them are one
   library of things a course is assembled from, and giving each its own module
   slot said they were three unrelated destinations. **ILTs joined them on
   2026-09-09** (owner call) for exactly the same reason: an instructor-led
   session is a thing a course is assembled FROM, and it was the last member of
   that set still claiming a module of its own.

   The page IDs do not move: `ASM-01`, `QBK-01` and `ILT-01` change position in
   the IA, not identity (sitemap rule — IDs are permanent, never renumbered). Nor
   do the filenames, so every cross-link (`?q=`, `course-builder.html?id=`,
   `DOM-116`'s ILT picker) still lands. */
/* RESTRUCTURED 2026-09-09 — `[Figma qQgKJmYhSgDt0UUZdRoMWW 351-27061]`, owner
   call. Courses and Learning Paths come OFF the strip and become tabs inside a
   SPACE, alongside objects, assessments and ILTs; Catalogue and Assignments take
   their place. The strip is now four modules that answer four different
   questions — what happened (Dashboard), what exists and who may touch it
   (Content Spaces), what learners can find (Catalogue), who has to do it
   (Assignments) — where before it was one question asked five ways.

   `CRS-01` and `PTH-01` do not move as PAGES: their ids, filenames and every
   cross-link are unchanged (sitemap rule — ids are permanent). What changed is
   where they are reached from.

   THE LABEL IS **Content Spaces** (owner call 2026-09-30: *"name this content
   spaces"*), closing §12.90(c) — the two designs had disagreed since 09-09:
   `351-27061` says Content Library, `350-24315` says Content Spaces. It was held
   at Content Library on the reasoning that `351-27061` was the node the owner
   called "the page structure"; the owner has now picked the other one, which is
   also the name the module's own page (`SPC-01`), its store (`GLB-32`) and every
   comment in this file already used for the thing itself. The disagreement was
   only ever about the STRIP.

   🚩 `key: 'library'` and `data-active="library"` are unchanged, on six pages and
   in this file. They are a hook, not a label — renaming them would touch every
   library page to change a string nobody sees, and the sitemap's rule about
   permanent ids is the same instinct one level down. */
const LMS_NAV = [
  /* 🚩 HIDDEN 2026-12-14 (owner call: *"hide dashboard also for now"*).
     `DSH-01` is unbuilt and drew as a greyed *not built yet* item; hidden,
     not removed — un-hiding is deleting the `hidden` line. */
  { key: 'dashboard', label: 'Dashboard',       href: null,            page: 'DSH-01',
    hidden: true },
  { key: 'library',   label: 'Content Spaces',  href: 'spaces.html',   page: 'SPC-01' },
  /* COURSES, ACROSS EVERY SPACE (owner call 2026-09-30: *"add a tab here with
     name courses and show all courses from all spaces in that tab"* — *"this will
     be used to manage the users and track all the users in a course, assign
     courses to users, track assignments and ILT sessions"*).
     -------------------------------------------------------------------------
     Courses came OFF this strip on 2026-09-09 to become a tab inside a space,
     and this is not that decision reversed. A space's Courses tab answers *what
     is in this space*; this answers *who is on which course*, which no space can
     — the roster for a course does not belong to the space the course is filed
     in. Same table meanwhile, because the owner asked for exactly that and the
     features go on top of it.

     🚩 IT IS A MODE OF `CRS-01`, not a second page — `course-listing.html?all=1`,
     which is why the href carries a query string where every other entry here is
     a bare filename. `SPC-02` is the precedent: *not a page of its own*, the same
     listing under a different scope. Registered as `CRS-09` so it has an id to be
     referred to by. See §12.130 for when it should stop being a mode. */
  { key: 'courses',   label: 'Courses',         href: 'course-listing.html?all=1', page: 'CRS-09' },
  /* 🚩 LEARNING PATHS — `PTH-01` JOINS THE STRIP after Courses (owner call
     2026-12-07: *"add another tab after this as learning paths with similar
     layout as courses with create learning path button which we will create
     after this"*). Courses group into paths (§3's chain), so the tab sits
     beside the thing it is built from. The space row's own Paths tab stays
     hidden (2026-10-21) — paths are not filed in spaces. */
  /* 🚩 HIDDEN 2026-12-14 (owner call: *"from here as well, hide it"*, after
     the space row's tab). Hidden, not removed — `learning-paths.html` still
     opens and the builder still works; un-hiding is deleting the line.
     🚩 SHOWN AGAIN 2026-12-23 (owner call: *"bring back the learning path tabs
     in both places that we had hidden earlier"*). */
  { key: 'paths',     label: 'Learning Paths',  href: 'learning-paths.html', page: 'PTH-01' },
  { key: 'catalogue', label: 'Catalog',       href: 'catalogue.html', page: 'CAT-01' },
  /* 🚩 ASSIGNMENT RULES — `ASG-01` RETURNS TO THE STRIP (owner call
     2026-12-02: *"add a tab called assignment rules with a table grid … and
     create rule button"*). The slot left on 2026-10-03 (below) because it was
     a promise with no page; this time it arrives WITH the page, and as rules —
     the standing half of *who has to do it* — rather than a list of
     individual assignments, which live on `CRS-10`. Title Case, as every tab. */
  { key: 'rules',     label: 'Assignment Rules', href: 'assignment-rules.html', page: 'ASG-01' },
  /* 🚩 ASSIGNMENTS REMOVED FROM THE STRIP (owner call 2026-10-03: *"remove this
     tab"*). It had been drawn `is-unavailable` since the strip was written —
     a disabled item is a promise with a date on it, and this one has had no
     date for a month. `ASG-01` stays in the sitemap: the surface is still
     specified, it just no longer advertises itself from every page.
     What the strip loses is the written half of its own framing — *what exists ·
     what learners can find · who has to do it*. The third is still true of the
     product (assigning happens on `CRS-10` and `CRS-11`); it simply has no
     module-level home yet. */
];

/* =============================================================================
   A SPACE's tabs — `GLB-15` second variant
   -----------------------------------------------------------------------------
   The row under the module strip: `[Figma … node 224-35155]`, an SDS Tabs
   Horizontal at 48px with a trailing count badge per tab.

   SAME COMPONENT, NEW HOME (2026-09-09). This was the Content Library's own tab
   row, sitting above three sibling listings. It is now the tab row INSIDE a
   space — `[350-25175]` — and it gained the two modules that came off the strip,
   so a space shows every kind of content it holds in one place. Each tab is the
   existing listing page, scoped by `?space=`; nothing inside them changed.

   Rendered from one list for the same reason the strip is: five pages each
   carrying their own copy of the other four is five places to forget.

   🚩 The design labels the first tab **"Learning activities"**. Held at
   "Learning Objects" by owner call 2026-08-31 — §11 still says learning object,
   and renaming the entity is a separate pass. Recorded as §12.41.
   ============================================================================= */
const LMS_LIBRARY_TABS = [
  /* COURSES FIRST (owner call 2026-09-23). It came off the module strip into
     this row on 2026-09-09 and landed where the strip had it — fourth, after the
     three kinds of content. That order is the assembly order, which is the
     BUILDER's order, not the visitor's: a course is the thing a learner is
     assigned and the thing an admin opens most, and the objects, assessments and
     events below it are what one is made of. Leading with the output and
     following with its parts is the order the rest of the row already reads in.
     The ROW is ordered here and nowhere else — every page renders from this
     list, so none of them need touching. */
  { key: 'courses',     label: 'Courses',          href: 'course-listing.html',   page: 'CRS-01',
    count: () => len(null, window.LMS_COURSES) },
  { key: 'objects',     label: 'Learning Objects', href: 'learning-objects.html', page: 'OBJ-01',
    count: objectCount },
  { key: 'assessments', label: 'Assessments',      href: 'assessments.html',      page: 'ASM-01',
    count: () => len(null, window.LMS_ASSESSMENT_SEED) },
  /* Beside Assessments (owner call 2026-09-09), off the module strip. The count
     is EVENTS as of 2026-09-09 — what `ILT-01` lists and what its own heading
     counts, since the table was restructured so the offering is the row and its
     batches are a column inside it. It counted SESSIONS before, which is why the
     tab said 14 over a list of 5. A course still points at a session; the strip
     counts what the page it leads to shows. There is no live store for ILT yet,
     so the seed is the only source; `len` handles that by design. */
  { key: 'ilts',        label: 'ILTs',             href: 'ilt-sessions.html',     page: 'ILT-01',
    count: () => len(null, window.LMS_ILT_EVENTS) },
  /* THE MERGED CONTENT TAB — only in a space `GLB-32.mergesContent` names
     (owner call 2026-10-21). It stands in for Learning Objects, Assessments and
     ILTs together, so its count is the three added up and its page is
     `OBJ-01` — the table that already has the columns, the filters, the bulk
     bar and the panel, now holding three kinds of row.

     🚩 `hidden: true` is the DEFAULT and `mergedOnly` is what lifts it, rather
     than the other way round: every space that has not opted in must be exactly
     as it was, and a tab that appears everywhere unless suppressed is one
     forgotten guard away from appearing everywhere. */
  { key: 'content',     label: 'Content',          href: 'learning-objects.html', page: 'OBJ-01',
    hidden: true, mergedOnly: true,
    count: () => null },
  /* HIDDEN, not removed — owner call 2026-10-21: *"hide learning paths for now
     from here"*. Same treatment as Question Bank below and for the same reason:
     the entry keeps its key, label and page id so un-hiding is deleting one
     line, and a flagged entry stays honest where a commented-out one rots.

     🚩 This REVERSES the argument the entry was added with, which was that
     drawing an unbuilt destination disabled *says so, and saying so is better
     than leaving the set looking complete*. That holds for a destination
     somebody is about to build; it stops holding once the greyed tab has sat
     there long enough to be furniture. `PTH-01` is still unbuilt and still in
     the sitemap — what changed is that the row now reads as four working tabs
     rather than four plus a permanent apology.

     🚩 Unlike Question Bank, this one can never come back through the `active`
     escape hatch on the filter below: that keeps a hidden tab visible on its own
     page, and `PTH-01` has no page to be on. `href` stays `null` so it cannot
     be linked to by accident if it is ever un-hidden before it is built. */
  /* 🚩 UN-HIDDEN 2026-12-11 (owner call: *"lets start with the table grid
     inside a separate tab inside a space and the one outside as well"*).
     `PTH-01` is built; the comment above is the history of why it was hidden.
     🚩 HIDDEN AGAIN 2026-12-14 (owner call: *"hide learning path tabs for now,
     just hide it, do not remove"*). Only the way in goes: the entry keeps its
     href and count, `learning-paths.html?space=` still opens but lights
     no tab (`hiddenEverywhere`, owner 2026-12-14: *"it is not hidden"*), and
     un-hiding is deleting the `hidden` line.
     🚩 SHOWN AGAIN 2026-12-23 (owner call: *"bring back the learning path tabs
     in both places that we had hidden earlier"*). */
  { key: 'paths',       label: 'Learning Paths',   href: 'learning-paths.html',   page: 'PTH-01',
    count: () => len(null, window.LMS_PATHS) },
  /* HIDDEN, not removed — owner call 2026-09-07: "hide question bank for now.
     dont delete it". `QBK-01` is built and still works; `question-bank.html`
     opens directly, and `ASM-02.B` still pulls from the bank through `DOM-100`.
     Only the tab is gone, so nothing that depends on the module breaks and the
     entry (with its href, page id and count) is here to un-hide by deleting one
     line. Kept in this list rather than commented out for exactly that reason:
     a commented-out entry rots, a flagged one stays honest. */
  { key: 'qbank',       label: 'Question Bank',    href: 'question-bank.html',    page: 'QBK-01',
    hidden: true,
    count: () => len(null, window.LMS_QUESTIONS) },
];

/* A count the page can actually stand behind, or none at all. The store is
   preferred where it is initialised — on `OBJ-01` the badge has to include the
   objects created this session — and the seed is the fallback for the two tabs
   whose module is not the one being looked at. `null` means "this page does not
   hold that data", and the badge is then omitted rather than showing a zero that
   would read as an empty module. */
/* 🚩 `authoritative` EXISTS BECAUSE `live.length` ALONE IS AMBIGUOUS
   (owner-reported 2026-09-28: *"it shows number as 43 and does not show any
   item"*). An empty `live` can mean two opposite things — the store has not been
   initialised on this page, or it has and the library is genuinely empty — and
   this function used to read both as "fall back to the seed". Delete every
   object and the badge went on reporting the 41 that shipped, above a table
   correctly showing none. The table was right; the badge was the one lying.

   So the caller that CAN tell says so. `GLB-17.isReady()` answers "has a page
   called `init()`", and when it has, zero is an answer this page can stand
   behind rather than a gap to paper over. */
function len(live, seed, authoritative) {
  try {
    if (Array.isArray(live) && (live.length || authoritative)) { return live.length; }
  } catch (e) { /* a store queried before init() must not take the nav with it */ }
  return Array.isArray(seed) ? seed.length : null;
}

/* The objects tab is the only one reading a live store, so it is the only one
   that has a readiness to report. */
function objectCount() {
  const store = window.LMSObjectStore;
  const ready = !!(store && typeof store.isReady === 'function' && store.isReady());
  return len(store && store.all(), window.LMS_OBJECT_SEED, ready);
}

/* SDS caps the badge; a four-digit count would blow the tab's width open. */
const badge = n => (n == null ? '' :
  `<span class="sds-tab__badge">${n > 99 ? '99+' : n}</span>`);

const LMS_NAV_BRAND = `
  <span class="sub-nav-brand" aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 5.5A1.5 1.5 0 0 1 4.5 4H9a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H3z"/>
      <path d="M21 5.5A1.5 1.5 0 0 0 19.5 4H15a3 3 0 0 0-3 3v12a2.5 2.5 0 0 1 2.5-2.5H21z"/>
    </svg>
  </span>`;

/* =============================================================================
   Builder mode — `GLB-15` variant
   -----------------------------------------------------------------------------
   `CRS-03` replaces the module links with a breadcrumb and the record's own
   actions. Same 48px charcoal strip, same brand mark, so the app does not appear
   to change chrome when you open a course; only the contents of the bar differ.

   A variant of the sub-nav rather than a second component: forking it would give
   two bars to keep in sync, and the strip's height is what every fixed overlay on
   the page measures itself against.

   Usage:
     <nav class="sub-nav sub-nav--builder" id="subNav"></nav>
     LMSNav.builder({
       crumbs:  [{ label:'Courses', href:'course-listing.html' },
                 { label:'New Course', badge:{ label:'Draft', tone:'neutral' } }],
       actions: [{ key:'settings', label:'Course Settings', icon:'gear' }, …],
       onAction: key => { … },
     });
   ============================================================================= */

const LMS_NAV_ICONS = {
  /* `CRS-10`'s *Edit Course* (2026-09-30). The same pencil `OBJ-01`, `ASM-01`
     and every row-action rail draws — this set is the bar's own copy, and a
     seventh entry is cheaper than a caller passing raw SVG past the component. */
  pencil: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  caret: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grid: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="15" width="7" height="5" rx="1"/><rect x="14" y="15" width="7" height="5" rx="1"/></svg>',
  people: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 8.5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-2-4.5"/></svg>',
};

window.LMSNav = {
  builder(cfg) {
    const nav = document.getElementById('subNav');
    if (!nav) { return; }
    const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    /* SCOPE-PRESERVING CRUMBS. A crumb is the way back out of a record, and the
       place you came from was inside a space — a bare `learning-objects.html`
       lands on the whole library with the space header gone (owner call
       2026-09-09). `scopedHref` and NOT `link`: `link` appends unconditionally,
       which put a space on the one crumb whose whole job is to leave one —
       `Spaces` came out as `spaces.html?space=spc_002`. `scopedHref` knows which
       pages carry a scope and which are the way out, and is a no-op outside a
       space either way. */
    const spaceLink = href => (window.LMSSpaceStore ? LMSSpaceStore.scopedHref(href) : href);

    /* THE SPACE LEADS THE TRAIL when there is one (owner call 2026-09-24: *"add
       the space name also to this breadcrumb"*).
       -----------------------------------------------------------------------
       A record opened from inside a space already had scope-preserving crumbs —
       *Assessments* went back to the space's Assessments tab, not the library's —
       but the trail never SAID which space, so two records from two spaces read
       identically and the crumb's first hop was a promise you could not check
       before clicking it. Inside `Branch Operations` it now reads **Branch
       Operations / Assessments / New Assessment**.

       ADDED HERE, not in the six pages that call this. Every record bar builds
       its crumbs the same way and none of them knows about spaces; putting it in
       one place also means a page added tomorrow is right without being told.
       Outside a space `current()` is null and nothing changes.

       🚩 NOT WHEN THE CALLER ALREADY NAMES THE SPACE (owner-reported 2026-09-25:
       *"why is the space name repeated twice"*). A space's own library bar is
       built by `renderLmsNav` below as `Spaces / <name>` — through this same
       `builder()`, because a space IS a record and forking the bar would give two
       to keep in step — so prepending here made it read *Branch Operations /
       Spaces / Branch Operations*.

       An explicit opt-out, not a label comparison. Matching `space.name` against
       the last crumb would work today and break the day a space is called
       *Spaces*, or the day two spaces share a name. The caller knows whether its
       trail is already about the space, and saying so costs one property. */
    const space = cfg.spaceCrumb === false
      ? null
      : (window.LMSSpaceStore && LMSSpaceStore.current());
    /* The crumb points at the SPACE, which is its first tab scoped — a space has
       no page of its own (`spaceHref` in `spaces.js` says the same, and is the
       other place this destination is written). NOT `spaces.html`: that is the
       list, and a crumb carrying a space's name that lands on every other space
       is the one destination it cannot mean. `spaceLink` adds the scope.

       `course-listing.html` since 2026-09-25, following the space cards — Courses
       leads the tab row as of 2026-09-24, and a crumb that opened a different tab
       from the card would be two answers to *where does a space open*. */
    const trail = space
      ? [{ label: space.name, href: 'course-listing.html' }].concat(cfg.crumbs || [])
      : (cfg.crumbs || []);
    /* A crumb may carry a STATUS BADGE (owner call 2026-09-28: *"add a course
       status badge here beside the course name"*). It is `{ label, tone }`, and
       it is `.course-table__status` — the SAME badge `CRS-01`'s table and the
       course picker draw, same four tones, same tokens — because a Draft that
       looked different in the bar from the one in the listing would be two status
       models sharing one vocabulary. `DOM-136`'s row badge made the same call.

       A SIBLING of the crumb span, never a child: the crumb is `max-width: 220px`
       with `text-overflow: ellipsis`, so a badge inside it would be the part a
       long course name cut off — and a half-shown state is worse than none. */
    /* PAST TWO LEVELS THE TRAIL COLLAPSES TO `..` (owner call 2026-09-29: *"for a
       3rd level breadcrumb, we show only '..' here"*).
       -------------------------------------------------------------------------
       A record opened inside a space carries three — space / Courses / this
       course — and the third is the one that matters: the crumb bar sits in the
       page's left third, the course name is the only thing on it nobody can
       guess, and it was the part being squeezed by two ancestors the admin had
       just walked through. Everything above the parent becomes one `..`.

       IT STILL NAVIGATES, to the LAST crumb it swallowed — `..` means *up from
       here*, and the nearest hidden ancestor is what that is. With three crumbs
       only one is hidden so there is no ambiguity; with four the link goes to the
       nearest, not the root. Its `title` and `aria-label` name that destination,
       because two dots on their own are not a place. */
    const shown = trail.length > 2 ? trail.slice(-2) : trail;
    const hidden = trail.length > 2 ? trail.slice(0, -2) : [];
    /* The nearest swallowed ancestor that has somewhere to go. Falls back to the
       last hidden one so the label is still honest when none of them links. */
    const up = [...hidden].reverse().find(c => c.href) || hidden[hidden.length - 1];

    const sep = '<span class="sub-nav-crumb__sep" aria-hidden="true">/</span>';
    /* `GLB-16`'s glyph, the same circle-and-i every other info dot in this
       project draws — at 14px, the size the crumb's 14px text sits on. */
    const INFO_DOT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
      + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
    const dots = hidden.length
      ? (up && up.href
          ? `<a class="sub-nav-crumb sub-nav-crumb--dots" href="${esc(spaceLink(up.href))}"
                data-tooltip="${esc(up.label)}" aria-label="Back to ${esc(up.label)}">..</a>`
          : `<span class="sub-nav-crumb sub-nav-crumb--dots" data-tooltip="${esc(up ? up.label : '')}"
                   aria-hidden="true">..</span>`) + sep
      : '';

    const crumbs = dots + shown.map((c, i, all) => {
      const last = i === all.length - 1;
      const body = last || !c.href
        ? `<span class="sub-nav-crumb${last ? ' is-current' : ''}"${last ? ' aria-current="page"' : ''}>${esc(c.label)}</span>`
        : `<a class="sub-nav-crumb" href="${esc(spaceLink(c.href))}">${esc(c.label)}</a>`;
      const badge = c.badge
        ? `<span class="course-table__status sub-nav-crumb__badge"
                 data-tone="${esc(c.badge.tone || 'neutral')}">${esc(c.badge.label)}</span>`
        : '';
      /* 🚩 `note` — THE CRUMB'S OWN DESCRIPTION, on a `GLB-16` dot (owner call
         2026-10-22, on `SPC-02`: *"add a info tooltip beside this to show the
         description of space on hover if available"*).
         -------------------------------------------------------------------
         A space's description is the one thing about it that is nowhere on
         the page it opens: the bar names it, the tabs count what is in it,
         and WHY it exists lives in `SPC-03` behind the Settings button. One
         dot answers it without spending a line of the header on text that is
         the same on every visit.

         🚩 *IF AVAILABLE* IS LOAD-BEARING. A space with no description gets
         no dot — an affordance that opens an empty card is worse than none,
         and it is the same rule `SPC-01`'s reuse column already follows for
         its own dot.

         🚩 A SIBLING OF THE CRUMB, never a child, for the reason the badge
         above is: the crumb is `max-width: 220px` with an ellipsis, so a dot
         inside it would be the part a long name cuts off.

         `data-tooltip` and not a hover CARD: this is a sentence, which is
         exactly what `GLB-16` carries — the card exists for pills and rows. */
      const note = (last && c.note)
        ? `<span class="lms-info-dot sub-nav-crumb__note" tabindex="0" role="note"
                 aria-label="${esc(c.note)}" data-tooltip="${esc(c.note)}">${INFO_DOT}</span>`
        : '';
      return (i ? sep : '') + body + badge + note;
    }).join('');

    const actions = (cfg.actions || []).map(a => {
      const icon = a.icon ? (LMS_NAV_ICONS[a.icon] || '') : '';
      /* 🚩 `tertiary` IS GONE (2026-10-27). It was a third weight on the dark
         strip — the label alone, no border — added 2026-10-21 for `SPC-02`'s
         Settings when that bar held exactly one action and the outline was
         *drawing a box round the only thing in the row*. The owner has put the
         border back now that a kebab sits beside it, which leaves the weight
         with no caller; `GLB-18`'s own `--warning` set the rule for that case
         — a shape nothing uses is a shape that comes back meaning something
         else. Two weights remain: `--primary` is a white fill, the default is
         outlined. */
      const cls = ['sub-nav-btn', a.primary ? 'sub-nav-btn--primary' : '',
                   a.iconOnly ? 'sub-nav-btn--icon' : ''].filter(Boolean).join(' ');
      /* A split button is one control with two targets, so it is one element with
         two buttons inside — not two buttons that happen to sit together. */
      if (a.split) {
        /* `.lap-gate` on the wrapper, not the button: a disabled button fires no
           pointer events, so a tooltip on it never shows. The reason the action is
           blocked has to hang off something still hoverable — the same fix
           `DOM-78` needed. */
        return `<span class="sub-nav-split lap-gate" data-nav-gate="${esc(a.key)}">
                  <button class="${cls}" type="button" data-nav-act="${esc(a.key)}">${icon}${esc(a.label)}</button>
                  <button class="sub-nav-btn sub-nav-btn--primary sub-nav-split__more" type="button"
                          data-nav-act="${esc(a.key)}:more" aria-label="More publish options"
                          aria-haspopup="menu">${LMS_NAV_ICONS.caret}</button>
                </span>`;
      }
      /* 🚩 AN ICON-ONLY ACTION CARRIES ITS LABEL AS A TOOLTIP (owner call
         2026-11-12: *"on hover show 'preview as learner' tooltip"*, of the eye
         on `ASM-02.C`'s strip).
         -------------------------------------------------------------------
         `iconOnly` already means *the label exists but is not drawn* — it goes
         to `aria-label`, so a screen reader has always been told what the eye
         does and a sighted admin never was. `GLB-16` is the other half of that
         same sentence, and every page rendering this strip already loads it.

         HERE RATHER THAN ON THE ONE BUTTON: the eye is not a special case, it
         is the first icon-only action anyone hovered. The kebab beside it
         (*More actions*) was equally mute, and `OBJ-02`'s row kebab has carried
         exactly this tooltip since it was built — so one line here settles the
         strip to match the tables instead of leaving the next icon to be
         reported again.

         A LABELLED button gets none: its label is on screen, and a tooltip
         repeating the word under the cursor is noise. */
      return `<button class="${cls}" type="button" data-nav-act="${esc(a.key)}"
                      ${a.iconOnly ? `aria-label="${esc(a.label)}" data-tooltip="${esc(a.label)}"` : ''}>${icon}${a.iconOnly ? '' : esc(a.label)}</button>`;
    }).join('');

    /* Three equal thirds, so the tab strip is centred on the PAGE rather than on
       whatever is left after the breadcrumb — a breadcrumb that grows with the
       course name would otherwise shove the tabs off-centre as you type. */
    const tabs = (cfg.tabs || []).map(t => `
      <button class="sub-nav-tab${t.active ? ' is-active' : ''}" type="button"
              role="tab" aria-selected="${!!t.active}" data-nav-tab="${esc(t.key)}">
        ${t.icon && LMS_NAV_ICONS[t.icon] ? `<span class="sub-nav-tab__icon">${LMS_NAV_ICONS[t.icon]}</span>` : ''}
        ${esc(t.label)}
      </button>`).join('');

    nav.innerHTML = `
      <div class="sub-nav-third sub-nav-third--start">
        ${LMS_NAV_BRAND}
        <nav class="sub-nav-crumbs" aria-label="Breadcrumb">${crumbs}</nav>
      </div>
      <div class="sub-nav-third sub-nav-third--center">
        ${tabs ? `<div class="sub-nav-tabs" role="tablist" aria-label="Course">${tabs}</div>` : ''}
      </div>
      <div class="sub-nav-third sub-nav-third--end">
        <div class="sub-nav-actions">${actions}</div>
      </div>`;

    /* Bound once. `builder()` re-renders on every tab change, so binding here
       each time would stack a listener per render and fire N times on click. */
    if (!nav.dataset.navBound) {
      nav.dataset.navBound = '1';
      nav.addEventListener('click', e => {
        const tab = e.target.closest('[data-nav-tab]');
        if (tab) { if (LMSNav._onTab) { LMSNav._onTab(tab.dataset.navTab); } return; }
        const btn = e.target.closest('[data-nav-act]');
        if (btn && LMSNav._onAction) { LMSNav._onAction(btn.dataset.navAct, btn); }
      });
    }
    LMSNav._onTab = cfg.onTab;
    LMSNav._onAction = cfg.onAction;
  },
};

/* Auto-rendered from `data-active`, exactly as the module strip is — a page adds
   one element and gets the row, its active state and its counts. */
/* Named and re-callable, not a one-shot IIFE. The badges are DERIVED counts, and
   a derived number rendered once is a stored one with extra steps: uploading an
   object into a space put it in the table and left the tab beside it reading the
   old figure. It re-runs whenever `GLB-17` reports a change — see the subscribe
   at the bottom of this function. */
function renderLibraryTabs() {
  const el = document.getElementById('libraryTabs');
  if (!el) { return; }
  let active = el.dataset.active;
  /* A hidden tab is still rendered when it is the page you are ON, or the page
     would lose its own active tab and the row would misrepresent where you are.
     Hiding a tab removes the way IN, not the label for the place. */
  /* Every tab keeps the space it is opened in — `?space=` is what makes this a
     tab row rather than five separate pages, and it has to survive the click. */
  const scoped = href => (window.LMSSpaceStore ? LMSSpaceStore.link(href) : href);

  /* AND SO DOES THE COUNT. Inside a space the badge must say how much of THIS
     space each tab holds, not how much the library holds — the row sits under a
     breadcrumb reading "Spaces / Branch Operations", and "41" there is a number
     about somewhere else. `counts()` is the same derivation the space cards use,
     so a card claiming six objects and a tab claiming forty-one cannot both be
     on screen. */
  const space = window.LMSSpaceStore && LMSSpaceStore.current();
  const inSpace = space ? LMSSpaceStore.counts(space) : null;
  const COUNT_KEY = { objects: 'objects', assessments: 'assessments', ilts: 'ilts',
                      courses: 'courses', paths: 'paths' };
  const countFor = t => {
    /* `GLB-40`'s empty-state preview zeroes the badge of every tab still holding
       its first-run screen (2026-09-23). A row of "23 · 41 · 14 · 5" over a page
       saying *No courses yet* is the mode contradicting itself in the same
       viewport — the badge is the strongest claim on the page that content
       exists. Per TAB, not globally, because Skip is per page: a tab the
       presenter has already skipped past is showing its real table, so it gets
       its real number back. */
    if (window.LMSFirstRun && LMSFirstRun.blanks(t.key)) { return 0; }
    if (!inSpace) { return t.count(); }
    /* The merged tab's badge is the three it stands for, added up — a Content
       tab reading 14 over a table holding 20 rows is the badge disagreeing with
       the list under it. */
    if (t.key === 'content') { return inSpace.objects + inSpace.assessments + inSpace.ilts; }
    const key = COUNT_KEY[t.key];
    /* A tab the space model does not track — Question Bank — keeps its library
       count rather than reporting a zero it cannot stand behind. */
    return key ? inSpace[key] : t.count();
  };

  /* WHICH SET OF TABS THIS SPACE SHOWS (owner call 2026-10-21).
     -------------------------------------------------------------------------
     In a merged space the three content tabs collapse into one; everywhere else
     the row is untouched, which is the whole point of the fork. The swap is
     done HERE, in the one place the row is built, rather than by editing
     `LMS_LIBRARY_TABS` per page — the list is the order and the order is shared.

     🚩 `active` is remapped too. `OBJ-01` tells this module it is `objects`,
     and in a merged space there is no Objects tab for it to light up — the row
     would render with nothing current, which reads as "you are nowhere".
     Assessments and ILTs are remapped the same way: they are still reachable by
     URL (nothing was deleted), and a space that shows Content should light
     Content when you are standing on any of the three. */
  const merged = window.LMSSpaceStore && LMSSpaceStore.mergesContent(space);
  const MERGED_INTO_CONTENT = ['objects', 'assessments', 'ilts'];
  if (merged && MERGED_INTO_CONTENT.indexOf(active) !== -1) { active = 'content'; }
  const visible = t => {
    if (t.mergedOnly) { return merged; }
    if (merged && MERGED_INTO_CONTENT.indexOf(t.key) !== -1) { return false; }
    /* `hiddenEverywhere` drops the own-page exception — Learning Paths
       (2026-12-14, *"it is not hidden"*). Question Bank keeps it. */
    return !t.hidden || (t.key === active && !t.hiddenEverywhere);
  };

  el.innerHTML = LMS_LIBRARY_TABS.filter(visible).map(t => {
    const on = t.key === active;
    const inner = `${t.label}${badge(countFor(t))}`;
    /* The active tab is not a link to itself. */
    if (on) { return `<span class="sds-tab is-active" aria-current="page">${inner}</span>`; }
    /* A tab whose page does not exist yet says so rather than rendering a link
       that goes nowhere — the same treatment the module strip gives an unbuilt
       destination. */
    if (!t.href) {
      return `<span class="sds-tab is-unavailable" data-tooltip="${t.page} — not built yet"
                    aria-disabled="true">${inner}</span>`;
    }
    return `<a class="sds-tab" href="${scoped(t.href)}">${inner}</a>`;
  }).join('') + helpVideoHtml(active);
}

/* ---- The how-to control, at the end of the tab strip -----------------------
   Owner call 2026-09-30: *"have a small video play icon on the right most which
   on hover says how to create … and on click opens the video creation demo video
   that we had in empty state in a popup modal"*.
   ---------------------------------------------------------------------------
   THE SAME FILM `GLB-40` SHOWS, read from it rather than described again — one
   title, one poster, one day-it-arrives to remember. The first-run screen shows
   it to somebody who has nothing yet; this shows it to somebody who has content
   and wants to know how the next thing is made, which is the same question asked
   from the other end.

   🚩 ONLY WHERE THERE IS A FILM TO SHOW. `WALKTHROUGHS` maps a tab to a
   walkthrough and today only `courses` has one, so the control appears on that
   tab alone. That is deliberate: a play icon on five tabs that opens the course
   film four times over would be worse than four missing icons. Add an entry when
   a film exists — nothing else has to change.

   It sits AFTER the tabs and outside the tab list semantically: it is not a tab,
   it opens nothing on this page, and giving it `role="tab"` would put a control
   in the strip's arrow-key order that changes no view. */
/* TAB KEY → the `GLB-40` page whose walkthrough it opens. Three now (owner call
   2026-09-30: *"…and the post creation icon in the nav bar for them"*); a tab
   with no entry draws no control, which is still true of Learning Objects and
   Question Bank. The map is TAB→FILE rather than a second copy of the
   walkthrough, so the film's title, poster and blurb stay in one place. */
const WALKTHROUGHS = {
  courses:     { file: 'course-listing.html', tip: 'How to create a course' },
  assessments: { file: 'assessments.html',    tip: 'How to create an assessment' },
  ilts:        { file: 'ilt-sessions.html',   tip: 'How to run an ILT event' },
};

/* Module-scope. `builder()` has its own `esc` and every other escaping in this
   file is inside it — a second copy of four characters beats reaching into a
   closure that was never meant to export one. */
/* The play triangle `GLB-40` draws on its own poster. Copied rather than
   exported: it is six numbers of path data, and `LMSFirstRun` publishing an icon
   would make this module depend on that one for a glyph rather than for the
   walkthrough it actually reads from it. 🚩 If a third surface wants it, that is
   the moment for an icon module — the registry already notes one is missing. */
const PLAY_MARK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 6.8v10.4a.8.8 0 0 0 1.22.68l8.4-5.2a.8.8 0 0 0 0-1.36l-8.4-5.2A.8.8 0 0 0 9 6.8Z"/></svg>';

const navEsc = v => String(v == null ? '' : v)
  .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function helpVideoHtml(active) {
  const w = WALKTHROUGHS[active];
  if (!w || !window.LMSFirstRun || typeof LMSFirstRun.walkthrough !== 'function'
      || !LMSFirstRun.walkthrough(w.file)) { return ''; }
  const tip = w.tip;
  return `
    ${/* 🚩 A LINK BUTTON WITH A WORD ON IT (owner call 2026-10-07: *"make
         this a light grey sds link button with circles question mark icon"* and
         *"and help text"*).
         -------------------------------------------------------------------
         It was a bare 32px icon button carrying a PLAY triangle, which said
         *there is a film here* — true, and the wrong promise to lead with: the
         thing being offered is help, and the film is how it happens to be
         delivered. A play glyph alone also reads as a control for media already
         on the page, which on a listing there is none of.
         `.cf-btn--link` is the REGISTERED variant (see its note beside
         `.cb-link-btn`); `.lib-tabs__help` keeps only what is this instance's —
         the push to the right-hand end of the tab strip and the grey. The
         tooltip still carries the specific sentence (*How to create a course*),
         so the label can stay one word without losing what it opens. */''}
    <button class="cf-btn--link lib-tabs__help" type="button" data-nav-howto="${navEsc(active)}"
            aria-label="${navEsc(tip)}" data-tooltip="${navEsc(tip)}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"/>
        <path d="M9.6 9.3a2.5 2.5 0 1 1 3.1 2.45c-.55.16-.7.55-.7 1.05v.5"/>
        <path d="M12 16.6v.4"/>
      </svg>
      Help
    </button>`;
}
renderLibraryTabs();

/* ---- The how-to modal ------------------------------------------------------
   Built on first open and appended to `<body>`, the arrangement `GLB-41` and
   `GLB-38`'s preview both use: a dialog that exists on five pages should not be
   markup in five HTML files.

   🚩 IT SHOWS WHAT THERE IS, AND NO LONGER SAYS SO. `GLB-40`'s walkthrough has
   no `src` — the repo holds no video asset — so with none this renders the
   POSTER alone, and with one it renders a real `<video controls>`.

   There was a line under the poster reading *This walkthrough has not been
   recorded yet*, and the owner removed it (2026-09-30: *"remove this extra text
   below the video"*). Worth knowing what that costs, because §12.118 is about
   exactly this: on the first-run screen the poster is a `<figure>` with nothing
   to click, so nothing is promised. Here a button was asked for, and the line
   was what kept the promise honest once it had been made. Without it the modal
   opens on a still captioned *Build a course in 2 minutes* and the only signal
   that there is no film is that nothing happens.

   That is the owner's call to make and it is cheap to reverse — one `<p>`. The
   real fix is the file: put a path in `WALKTHROUGH.src` and both this and the
   first-run screen become real players with no other change. §12.118. */
let howtoEl = null;

function howtoModal() {
  if (howtoEl) { return howtoEl; }
  const back = document.createElement('div');
  back.className = 'cf-blanket lib-howto__back';
  back.hidden = true;
  const modal = document.createElement('div');
  modal.className = 'cf-modal lib-howto';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'libHowtoTitle');
  modal.hidden = true;
  modal.innerHTML = `
    <header class="cf-modal__header">
      <h2 class="cf-modal__title" id="libHowtoTitle"></h2>
      <button class="cf-modal__close" type="button" data-howto-close aria-label="Close">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>
      </button>
    </header>
    <div class="lib-howto__body" data-howto-body></div>`;
  document.body.append(back, modal);
  back.addEventListener('click', closeHowto);
  modal.addEventListener('click', e => {
    if (e.target.closest('[data-howto-close]')) { closeHowto(); }
  });
  howtoEl = { back, modal };
  return howtoEl;
}

function closeHowto() {
  if (!howtoEl) { return; }
  howtoEl.back.hidden = true;
  howtoEl.modal.hidden = true;
  /* Stop the film with the dialog. A `<video>` left in the DOM goes on playing
     behind a closed modal, which is audible and impossible to find. */
  const v = howtoEl.modal.querySelector('video');
  if (v) { v.pause(); }
  howtoEl.modal.querySelector('[data-howto-body]').innerHTML = '';
}

function openHowto(tab) {
  const entry = WALKTHROUGHS[tab];
  const w = entry && LMSFirstRun.walkthrough(entry.file);
  if (!w) { return; }
  const { back, modal } = howtoModal();
  modal.querySelector('#libHowtoTitle').textContent = w.title;
  modal.querySelector('[data-howto-body]').innerHTML = `
    ${w.src
      ? `<video class="lib-howto__video" src="${navEsc(w.src)}"
                ${w.poster ? `poster="${navEsc(w.poster)}"` : ''}
                controls autoplay preload="metadata" playsinline
                aria-label="${navEsc(w.title)}"></video>`
      : `<div class="lib-howto__video lib-howto__video--empty">
           ${w.poster ? `<img src="${navEsc(w.poster)}" alt="" aria-hidden="true">` : ''}
           ${/* A PLAY MARK, CENTRED, AND DELIBERATELY NOT A BUTTON (owner call
                2026-09-30: *"have a play button at the center just for demo
                purpose"*).
                ----------------------------------------------------------------
                A `<span>` with `aria-hidden` and `pointer-events: none`, which is
                exactly what `GLB-40`'s own poster does — so the stage LOOKS like
                a player, which is the demo's whole purpose, without offering a
                click that dead-ends. §12.118's rule survives intact: what it
                refuses is a dead CONTROL, not a picture of one.
                The day `WALKTHROUGH.src` gets a path this branch is not taken at
                all — the `<video controls>` above replaces it, mark and all. */''}
           <span class="lib-howto__play" aria-hidden="true">${PLAY_MARK}</span>
         </div>`}
    <p class="lib-howto__blurb">${navEsc(w.blurb)}</p>`;
  back.hidden = false;
  modal.hidden = false;
  modal.querySelector('[data-howto-close]').focus();
}

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nav-howto]');
  if (b) { openHowto(b.dataset.navHowto); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && howtoEl && !howtoEl.modal.hidden) { closeHowto(); }
});
/* Exposed so `GLB-40` can recount when its switch flips — it loads AFTER this
   file (it injects into the header rail this one does not own), so the first
   render always happens before the mode is readable. */
window.LMSNav.renderLibraryTabs = renderLibraryTabs;

/* `GLB-40` opens the walkthrough on a first landing (owner call 2026-10-01), so
   the dialog needs a caller other than the header button. Exported rather than
   duplicated: one modal, one open path, and the auto-open and the icon land in
   exactly the same place. `fileToTab` lets `GLB-40` ask in the key it already
   holds — the page filename — instead of keeping a second copy of this map. */
window.LMSNav.openHowto = openHowto;
window.LMSNav.howtoTabFor = file => {
  const hit = Object.keys(WALKTHROUGHS).find(k => WALKTHROUGHS[k].file === file);
  return hit || null;
};

/* The store is the count's source, so the store is what says when to recount.
   `GLB-17` notifies on save, remove, reset AND on a change made in another tab,
   so all four keep the badge honest without any page wiring it up. */
if (window.LMSObjectStore && typeof LMSObjectStore.subscribe === 'function') {
  LMSObjectStore.subscribe(() => renderLibraryTabs());
}

(function renderLmsNav() {
  const nav = document.getElementById('subNav');
  if (!nav) { return; }
  // Builder mode is driven by the page, not by this auto-render.
  if (nav.classList.contains('sub-nav--builder')) { return; }

  /* INSIDE A SPACE the module strip becomes a breadcrumb — `Spaces / <name>` —
     with the space's own settings and menu on the right `[Figma
     qQgKJmYhSgDt0UUZdRoMWW 350-25175]`. Any library page opened with `?space=`
     gets it, which is why no page has to know about it: the scope is in the URL
     and the strip follows.

     It is `builder()`, not a third variant. That mode is already "a record's
     breadcrumb and its actions on the charcoal strip", and a space is a record —
     forking it would give two bars to keep in step for one idea.

     The two actions are dispatched as an EVENT rather than routed here: this
     module must not learn what a space's settings panel is, and five listing
     pages would each have to hand it a callback otherwise. */
  const space = window.LMSSpaceStore && LMSSpaceStore.current();
  if (space) {
    nav.classList.add('sub-nav--builder');
    LMSNav.builder({
      crumbs: [{ label: 'Spaces', href: 'spaces.html' },
               /* 🚩 THE STATUS TAG, beside the name (owner call 2026-10-27:
                  *"add active/archived tag beside the space name like we do for
                  other objects and courses"*). `builder()` already draws a
                  `badge` on the last crumb — it is how `CRS-03` prints *Draft*
                  and `ASM-02` its status — so a space asking for the same
                  treatment needed the VALUE, not a new shape. Unconditional,
                  unlike the note: *Active* is as much a fact as *Archived*, and
                  a tag that appears only in trouble teaches the admin to read
                  its absence instead of reading it.

                  The description on a dot beside it — see `note` in
                  `builder()`. Absent on a space that has none, which is why
                  that one IS the raw field rather than a fallback sentence. */
               { label: space.name,
                 badge: LMSSpaceStore.statusMeta(space),
                 note: space.description || null }],
      /* This trail IS the space's, so the automatic space crumb would print its
         name twice — see the note in `builder()`. */
      spaceCrumb: false,
      tabs: [],
      /* 🚩 THE KEBAB IS BACK, AND THE PANEL'S FOOTER GAVE IT THE VERB (owner
         call 2026-10-27: *"remove archive and delete space from this panel and
         move it into a kebab menu beside the settings button outside in the
         black header"*).
         -------------------------------------------------------------------
         2026-10-05 deleted it with *"we dint need this kebab since delete is
         already there in settings panel"*, and the half of that call which was
         right is preserved: ONE verb, ONE door. The two have swapped places
         rather than both existing. What changed is which door — a lifecycle
         action is something you do TO a space, not a setting ON it, so reaching
         it through a form of editable fields put it behind the wrong thing. */
      actions: [
        /* 🚩 LABELLED, NOT ICON-ONLY (owner call 2026-10-21: *"add settings text
           with this icon"*).
           -------------------------------------------------------------------
           A bare gear on a dark bar is a control that has to be hovered to be
           read, and this one is the ONLY action on the bar — so there is nothing
           beside it to infer its meaning from, and nothing competing for the
           width a word costs. It is also the only route to `SPC-03`, which makes
           discoverability the whole job: an admin who does not find it cannot
           rename the space, change its colour or manage its access. (Deleting
           is the kebab's now — 2026-10-27.)
           *Settings*, not *Space settings* — the bar's crumb already names the
           space two inches to the left, so the first word was the heading
           repeating itself. */
        /* 🚩 SECONDARY, WITH ITS BORDER BACK (owner call 2026-10-27: *"make the
           settings buttons a secondary button with white border in the
           header"*), closing 2026-10-21's *"make it tertiary with no border"*.
           That call's reasoning was that the outline *was drawing a box round
           the only thing in the row rather than distinguishing it from
           anything* — and it is the premise that has changed, not the logic:
           the kebab now sits beside it, so there IS something to be
           distinguished from, and a borderless label next to a borderless
           icon button would read as two halves of one control. */
        { key: 'space-settings', label: 'Settings', icon: 'gear' },
        /* 🚩 THE KEBAB CARRIES THE LIFECYCLE VERB AND NOTHING ELSE. Which verb
           — Archive, Delete or Restore — depends on what the space holds, and
           only `SPC-03`'s module knows that rule, so this emits the OPEN and
           `lms-space-panel.js` fills the menu. The bar stays a bar. */
        { key: 'space-menu', label: 'More actions', icon: 'kebab', iconOnly: true },
      ],
      /* The BUTTON still goes with the event, not just the key: `builder` hands
         it to `_onAction` as the second argument and a future action that opens
         a menu will need the element it hangs off. */
      onAction: (key, btn) => document.dispatchEvent(
        new CustomEvent('lms:space-action', { detail: { key, space, anchor: btn } })),
    });
    return;
  }

  const active = nav.dataset.active;

  /* The page this strip is being drawn on, so an ACTIVE item can tell "you are
     here" from "you are somewhere under here". */
  const here = (location.pathname.split('/').pop() || '').toLowerCase();

  /* `hidden` on a strip item (2026-12-14) means hidden EVERYWHERE, its own
     page included (owner call: *"it is not hidden"*, standing on
     `learning-paths.html` with the item still lit). That page then shows the
     strip with nothing current — accepted. */
  nav.innerHTML = LMS_NAV_BRAND + LMS_NAV.filter(item => !item.hidden).map(item => {
    const isActive = item.key === active;
    if (isActive) {
      /* AN ACTIVE ITEM IS STILL A LINK WHEN ITS PAGE IS NOT THIS ONE (owner call
         2026-09-25: *"clicking on Content Library should always land on the
         spaces page"*).
         -------------------------------------------------------------------
         `data-active="library"` is set on SIX pages — `SPC-01` and the five
         listings a space's tabs open — because all six are inside the Content
         Library and the strip should say so. Rendering every one of them as a
         `<span>` conflated two different facts: *this item is the section you are
         in* and *this item is the page you are on*. On five of the six it made the
         only route back to the spaces list a dead word.

         Still `is-active` and still `aria-current="page"` — the highlight and the
         announcement are about the SECTION, which is what `data-active` names. Only
         the element changes, and only where there is somewhere to go. */
      if (item.href && item.href.toLowerCase() !== here) {
        return `<a class="sub-nav-link is-active" aria-current="page" href="${item.href}">${item.label}</a>`;
      }
      return `<span class="sub-nav-link is-active" aria-current="page">${item.label}</span>`;
    }
    if (!item.href) {
      // Not a link: nothing to navigate to yet, and a dead <a> reads as broken.
      return `<span class="sub-nav-link is-unavailable"
                    data-tooltip="${item.page} — not built yet"
                    aria-disabled="true">${item.label}</span>`;
    }
    return `<a class="sub-nav-link" href="${item.href}">${item.label}</a>`;
  }).join('');
})();
