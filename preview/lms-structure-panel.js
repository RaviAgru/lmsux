/* =============================================================================
   DOM-97 · Course structure panel — `CRS-03`
   -----------------------------------------------------------------------------
   Ported from Learning Management LMS
   [Figma qQgKJmYhSgDt0UUZdRoMWW nodes 162-14724 and 164-19185], the left column
   of the builder. Two groups, one divider between them:

     Course Details    fixed rows — Course Overview, Course Material (48px)
     Course Structure   + Add, then the outline: sections and objects (56px)

   It is the **navigation for the Content tab**. Every row selects a view that
   renders in the 9-column pane beside it, so this panel and that pane are two
   views of one list. Nothing here knows a view by name.

   THE OUTLINE IS A TWO-LEVEL TREE, and that shape is load-bearing:

     · A **section** holds objects and can be collapsed, renamed and reordered.
     · An **object** lives either inside a section or loose at the root.
     · Depth stops at two. Sections do not nest — a course outline that can nest
       arbitrarily becomes a file system, and the completion rules (`CRS-03.2`)
       have no vocabulary for "a section inside a section".

   Drag and drop therefore has to answer three questions, not one: which item
   moved, into which section (or the root), and at which index within it. The
   panel computes all three and hands the host a single `{ id, sectionId, index }`
   — the host owns the array, so the reorder and its persistence stay in one place.

   Deliberately NOT a variant of `DOM-92`. The folder panel renders a tree of one
   entity and filters a table; this renders a record's own outline and switches an
   editor. They share the 313px width and the collapse-to-rail idea, nothing else.

   TWO VARIANTS, one component:

     `panel` (default)  the 3-column column beside the editing pane — Course
                        Details rows, a divider, then the outline. `CRS-03`
                        classic.
     `wide`             the outline ALONE, filling a pane of its own, with room
                        for per-row actions. `CRS-03.V2`'s Course structure view,
                        where the broader navigation has moved to a left rail and
                        this is no longer navigation but the thing being edited.

   The wide variant drops the Course Details group — it belongs to the panel's job
   as navigation, which it no longer has — and turns on `rowActions`. Everything else (the two-level tree, drag and drop, the
   section fold, the kebab, + Add) is the same code. A second outline renderer
   was the alternative, and two of those drift the first time a drop rule changes.

   Usage:
     LMSStructurePanel.init({
       mount: 'structurePanel',
       variant: 'panel',                // 'panel' | 'wide'
       rowActions: obj => '',           // wide only — HTML before the kebab
       itemMark: obj => '',             // GLB-45 — HTML on the row's sub-line
       steps: () => [{ …, note: '' }],  // GLB-45 — HTML on a step's SUB-LINE
       groups: () => [{ title, rows: [{ key, label, icon, info }] }],
       active: () => state.view,               // 'info' | 'material' | 'lo:<id>' | 'sec:<id>'
       outline: () => state.outline,           // [{ kind:'section', id, title, collapsed, items:[…] }
                                               //  | { kind:'object', id, title, objectType, … }]
       onSelect: key => {},
       onAdd: anchorEl => {},                  // + Add → DOM-99 context menu
       onRowMenu: (id, anchorEl) => {},        // row kebab
       onSectionToggle: id => {},
       onMove: ({ id, sectionId, index }) => {},
     });
     LMSStructurePanel.render();
   ============================================================================= */

window.LMSStructurePanel = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ICON = {
    /* SDS trash. 🚩 Fourth copy of a bin in this preview — the icon module the
       registry keeps asking for would take this one too. */
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    /* The settings nav's own error mark, copied so the two rows that report a
       blocked publish report it identically. 🚩 Third copy of this glyph in the
       preview (`course-builder`, `lo-authoring-panel`, here) — the icon module
       the registry keeps asking for would take all three. */
    errorFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v6M12 16.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>',
    /* SDS **Bullseye-arrow**, the target — the rail's Skills & Competencies row
       (owner call 2026-09-28: *"use the SDS target icon here"*). It was the info
       circle, which is the glyph of the row above it: two destinations wearing
       one icon is a list with no icons.

       THE SAME GEOMETRY `CRS-03.V2`'s rail carries (`V2_ICON.skills`), restated
       at 16 rather than shared, because that map lives in `course-builder.js` and
       this component must not reach into its host — the same division `assignments`
       already follows by carrying the owner's asset in both. 🚩 Drawn to the
       component's shape rather than transcribed from its node, and §12.59 records
       why: the SDS search finds it only in the Mobile Sapien library as a
       component SET, which returns a key and no node id. */
    skills: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.2a8.6 8.6 0 1 1-7.7-7.7"/><path d="M17.2 12a5.2 5.2 0 1 1-5.2-5.2"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M12 12l6.2-6.2"/><path d="M16.6 3.6l1.6 2.2 2.2 1.6-4.4.6z"/></svg>',
    /* The stepper's two filled marks. They sit INSIDE a 24px circle the CSS
       draws, so these are the glyph alone at the size it reads at there. */
    stepTick: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    stepBang: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 6v7M12 17v.5"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    material: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h7l5 5v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v5h5"/><path d="M4 8v11a3 3 0 0 0 3 3h9"/></svg>',
    hint: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    chevronRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>',
    chevronDown: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    grip: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="6" cy="4" r="1.1"/><circle cx="10" cy="4" r="1.1"/><circle cx="6" cy="8" r="1.1"/><circle cx="10" cy="8" r="1.1"/><circle cx="6" cy="12" r="1.1"/><circle cx="10" cy="12" r="1.1"/></svg>',
    kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    /* The ILT mark, the same calendar the Add menu and the picker use. */
    calendar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    pencil: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12 9.5 17.5 20 7"/></svg>',
    close: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    /* The User assignments glyph — the owner's asset (2026-09-09,
       `userassignement.svg`). A FILLED mark on a 32 viewBox, not the stroked
       24-box people icon it replaces, which was copied from `GLB-15` as a
       stand-in because the design's asset was not to hand.

       `fill="currentColor"` rather than the file's `#4D4D4D`: that hex IS
       `--sds-icon-neutral-label`, which is what `.sds-btn-icon` already sets, so
       inheriting keeps it token-driven and lit/hover states keep working.

       🚩 Still a second copy — `CRS-03`'s `V2_ICON.assignments` carries the same
       glyph for the same destination in the other shell, and neither map is
       exported. Same debt the note here recorded before. */
    people: '<svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5.67162 24.8307C5.67162 21.2116 8.20015 18.1805 11.5877 17.4119C12.0105 17.3159 12.2755 16.8952 12.1796 16.4724C12.0836 16.0495 11.6629 15.7845 11.2401 15.8805C7.15307 16.8079 4.10137 20.4623 4.10137 24.8307V25.763C4.10156 26.1964 4.45309 26.5481 4.8865 26.5482H8.61687C9.0502 26.548 9.40181 26.1964 9.402 25.763C9.402 25.3295 9.05032 24.9781 8.61687 24.9779H5.67162V24.8307Z" fill="currentColor"/><path d="M10.3331 8.97834C10.3333 7.35224 11.6521 6.03412 13.2783 6.03412C13.5337 6.03413 13.7808 6.06677 14.0154 6.12715C14.4352 6.23491 14.8632 5.98159 14.9713 5.56182C15.0791 5.14202 14.8257 4.71401 14.4059 4.60597C14.0447 4.51304 13.6667 4.46388 13.2783 4.46387C10.7849 4.46387 8.7631 6.48503 8.76284 8.97834C8.76284 11.4719 10.7847 13.4938 13.2783 13.4938C13.6667 13.4938 14.0447 13.4447 14.4059 13.3517C14.8257 13.2437 15.079 12.8157 14.9713 12.3959C14.8632 11.9761 14.4352 11.7228 14.0154 11.8306C13.7808 11.8909 13.5337 11.9236 13.2783 11.9236C11.652 11.9236 10.3331 10.6047 10.3331 8.97834Z" fill="currentColor"/><path d="M12.0848 24.8307C12.0848 20.6297 15.4907 17.224 19.6917 17.2238C20.3879 17.2238 21.0616 17.3173 21.7005 17.4917C22.1188 17.6057 22.5504 17.3589 22.6646 16.9406C22.7786 16.5224 22.5318 16.0908 22.1135 15.9766C21.3412 15.7658 20.5288 15.6536 19.6917 15.6536C14.6234 15.6537 10.5145 19.7624 10.5145 24.8307V25.7631C10.5145 26.1966 10.8662 26.5481 11.2997 26.5482H17.136C17.5694 26.548 17.9211 26.1966 17.9211 25.7631C17.921 25.3297 17.5693 24.9782 17.136 24.978H12.0848V24.8307Z" fill="currentColor"/><path d="M16.7463 8.97834C16.7466 7.35225 18.0654 6.03412 19.6916 6.03412C21.3175 6.03437 22.6355 7.35241 22.6358 8.97834C22.6358 10.6045 21.3177 11.9233 19.6916 11.9236C18.0653 11.9236 16.7463 10.6047 16.7463 8.97834ZM15.1761 8.97834C15.1761 11.4719 17.198 13.4938 19.6916 13.4938C22.1849 13.4936 24.2061 11.4717 24.2061 8.97834C24.2058 6.48518 22.1847 4.46412 19.6916 4.46387C17.1982 4.46387 15.1763 6.48502 15.1761 8.97834Z" fill="currentColor"/><path fill-rule="evenodd" clip-rule="evenodd" d="M23.4332 18.8677C23.8224 18.8677 24.1379 19.1832 24.1379 19.5724V27.2952C24.1379 27.6844 23.8224 27.9999 23.4332 27.9999C23.044 27.9999 22.7285 27.6844 22.7285 27.2952V19.5724C22.7285 19.1832 23.044 18.8677 23.4332 18.8677Z" fill="currentColor"/><path fill-rule="evenodd" clip-rule="evenodd" d="M18.8682 23.4342C18.8682 23.045 19.1837 22.7295 19.5728 22.7295H27.2957C27.6849 22.7295 28.0004 23.045 28.0004 23.4342C28.0004 23.8234 27.6849 24.1389 27.2957 24.1389H19.5728C19.1837 24.1389 18.8682 23.8234 18.8682 23.4342Z" fill="currentColor"/></svg>',
    gear: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    /* Paperclip, for Course material's head action (owner call 2026-09-09) — the
       file glyph it replaced said "a document", where the point is "files
       attached to this". The SAME path `course-builder.js` draws as `ICONS.clip`
       on `DOM-112`'s object-attachment button, so the two levels of the one idea
       are the one mark. 🚩 Third copy of the same debt this map already carries
       for `gear` and `material`: that icon set is not exported. */
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05 12.3 20.2a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.8"/></svg>',
    outline: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    section: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/></svg>',
    exam: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>',
  };

  /* Enter commits, Escape cancels. Both are what a text box in a list is expected
     to do, and without them the only way out of the editor is the mouse. */
  function handleKey(e) {
    if (!renaming || !e.target.closest('[data-sp-rename-input]')) { return; }
    if (e.key === 'Enter') { e.preventDefault(); commitRename(host()); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelRename(); }
  }

  const NOOP = () => {};
  let cfg = null;
  /* Which section is being renamed in place, if any. One at a time: two open
     editors in one list means two drafts and no way to tell which the Enter key
     belongs to. */
  let renaming = null;

  function init(options) {
    cfg = Object.assign({
      mount: 'structurePanel',
      variant: 'panel',
      detailsTitle: 'Course Details',
      /* "Course Content" (owner call 2026-09-08, per the Figma) — the same
         words the overview card's Edit routes to, so the label an admin clicks
         and the label they arrive at match. */
      structureTitle: 'Course Content',
      /* Wide only. Returns the buttons that sit between an object's title and its
         kebab — attach, preview, edit on `CRS-03.V2`. The panel does not know what
         they do: they carry the host's own `data-cb-act` and bubble to the host's
         delegated handler, so this component gains no knowledge of the builder. */
      rowActions: () => '',
      /* `GLB-45`'s mark, beside the type-and-duration line (owner call
         2026-10-21: *"the LOs that have unpublished changes will have an orange
         alert icon with on hover 'unpublished changes' beside the duration
         line"*).
         ---------------------------------------------------------------------
         `(o) => '<markup>'` for any row, both variants. The panel does not know
         what an unpublished change IS — that is a diff between the course's
         published baseline and its outline, which lives in `CRS-03` — so this is
         a hook and not a feature: the host returns the glyph and its tooltip, the
         panel decides only WHERE on the row it goes.

         🚩 ON THE SUB-LINE, not after the title. Same reasoning the status chip
         was given and the same slot: the rail is 313px and the title row already
         carries a grip, a mark, a pencil and a kebab, so a fifth thing competing
         with the title is what makes this rail unreadable. The sub-line has room
         and is where the row's facts already are. */
      itemMark: () => '',
      /* Commit an inline section rename. The panel owns the editor and the host
         owns the record — same split as `onMove`, which hands over a resolved
         `{id, sectionId, index}` rather than mutating the array itself. */
      onSectionRename: NOOP,
      /* An OBJECT's title, renamed in place. Separate from `onSectionRename`
         because the two write to different things: a section lives in the course
         outline, an object lives in the library and is only referenced here. */
      onItemRename: NOOP,
      /* 🚩 THE STEPPER (owner call 2026-10-05, `[Figma qQgKJmYhSgDt0UUZdRoMWW
         517-42431 / 522-43302 / 522-43592]`): *"I want a small redesign of this
         structure… this use sds steppers components here and makes the layout
         cleaner as well"*.
         ---------------------------------------------------------------------
         `() => [{ key, label, state, act }]` — three rows that REPLACE the two
         group headings. Building a course is a sequence (describe it, fill it,
         decide how it goes out) and the panel had been presenting it as two
         unrelated lists with a gear in one of their corners.

         `state` is the HOST's: `'todo' | 'current' | 'done' | 'error'`. This
         module knows what rows exist and nothing about whether a course is
         described or publishable, which is the same division `r.errors` already
         follows.

         `mark` is markup the host hangs beside a step's LABEL — `GLB-45`'s
         unpublished-changes alert, by the same hook-not-a-feature argument as
         `itemMark`. See `stepRowHtml` for why it is not the numbered circle.

         OPT-IN. With no `steps` the panel draws the two group heads it always
         drew — `PTH-02` and `ILT-02` are listed as consumers and neither is
         wired yet, and neither is obviously a three-step flow. */
      steps: null,
      groups: () => [],
      /* `[{ key, label, icon }]` — the icon tiles under the menu. Opt-in; see
         `headActionsHtml` — each entry is
         `{ key, label, icon, where, count?, tip? }`. `where` is 'details' or
         'structure' and names which heading it sits in; `count()` adds a badge
         when it returns a non-zero number; `tip(n)` overrides the tooltip. */
      tiles: () => [],
      onTile: null,
      active: () => null,
      outline: () => [],
      onSelect: NOOP, onAdd: NOOP, onRowMenu: NOOP,
      onSectionToggle: NOOP, onMove: null,
    }, options || {});
    const el = host();
    if (el && !el.dataset.spBound) {
      el.dataset.spBound = '1';
      el.addEventListener('click', handleClick);
      el.addEventListener('keydown', handleKey);
      bindDrag(el);
    }
    return api;
  }

  const host = () => document.getElementById(cfg ? cfg.mount : 'structurePanel');

  /* ---- Render ------------------------------------------------------------- */

  function render() {
    const el = host();
    if (!el || !cfg) { return; }
    const wide = cfg.variant === 'wide';
    el.classList.toggle('spanel--wide', wide);

    /* The panel does not collapse (owner call 2026-09-09: *"remove the collapse
       functionality"*). It used to fold to a 56px icon rail to give the editing
       pane room. Two things took that job away from it: the pane became a full
       editor with its own settings drawer, so the room is bought by the drawer
       rather than by the outline getting out of the way; and the outline now
       carries the three tile destinations (`DOM-136`), so a folded panel hid
       navigation that exists nowhere else. `railHtml`, `setCollapsed`,
       `isCollapsed` and the `onToggle` callback went with it. */
    if (wide) { el.innerHTML = structureHtml(); focusRename(el); markTruncated(el); return; }

    /* 🚩 `variant: 'steps'` — THE STEP ROWS AND NOTHING ELSE (2026-12-11,
       `PTH-02`; owner call: *"here we need structure on the right so we will
       only have a tab on the left"*). A path's outline is the RIGHT pane's job
       (`DOM-33`), so the rail is only the stepper: every declared step, in the
       host's order, drawn by the same `stepRowHtml` `CRS-03` uses — same marks,
       same `current`, same chevron. No outline, no `+ Add`, no tiles: a second
       tree beside the timeline would be the same structure drawn twice, which
       is what this panel's own history keeps removing. A variant, not a fork. */
    const stepsOnly = cfg.variant === 'steps';
    el.classList.toggle('spanel--steps', stepsOnly);
    if (stepsOnly) {
      el.innerHTML = `<div class="spanel__group spanel__group--steps">${(steps() || []).map(stepRowHtml).join('')}</div>`;
      return;
    }

    /* 🚩 NO STANDALONE DIVIDER IN STEPPER MODE (owner-reported 2026-10-05:
       *"there is a duplicate divider below course overview"*). Every step row
       draws its own rule, so the one this used to insert BETWEEN the two groups
       landed a second line directly under step 1's. The groups are still two
       elements — the second one grows and the first does not — they just no
       longer need a separator drawn for them. */
    el.innerHTML = detailsHtml()
      + (steps() ? '' : `<div class="spanel__divider"></div>`)
      + structureHtml();
    focusRename(el);
    markTruncated(el);
  }

  /* A NAME TOO LONG FOR THE ROW GETS ITS FULL TEXT ON HOVER (owner-reported
     2026-09-30: *"on hover tooltip for truncated text is missing here"*).
     -------------------------------------------------------------------------
     This panel is 340px and the names in it are course content — *Customer
     Conversations Masterclass* does not fit and never will — so the ellipsis is
     the normal state of the column rather than an edge case, and without this
     the only way to read a title was to open it.
     `GLB-16`'s `markTruncated`, which is the one implementation of this test:
     it compares `scrollWidth` against `clientWidth` and only writes a tooltip
     where there is genuinely something hidden, then REMOVES it if the row is
     ever wide enough — a stale tooltip on a label that now fits is the failure
     mode a one-off `title` attribute would have.
     After every render, because the marks are a function of the rendered width;
     and on resize, because the pane can change width without the outline
     re-rendering. */
  function markTruncated(el) {
    if (!window.LMSTooltip) { return; }
    LMSTooltip.markTruncated(el, '.spanel__item-title');
    LMSTooltip.markTruncated(el, '.spanel__sec-name');
    LMSTooltip.markTruncated(el, '.spanel__item-sub');
  }

  /* `render()` replaces the row wholesale, so the editor has to be re-focused
     every time — including the renders the HOST triggers, which is why this lives
     here and not in the click handler. Guarded on `activeElement` so a repaint
     caused by something else does not steal the caret back to the start. */
  function focusRename(el) {
    if (!renaming) { return; }
    const input = el.querySelector('[data-sp-rename-input]');
    if (!input || document.activeElement === input) { return; }
    input.focus();
    input.select();
  }

  function startRename(id) {
    renaming = id;
    render();
  }

  function cancelRename() {
    if (!renaming) { return; }
    renaming = null;
    render();
  }

  /**
   * Commit whatever is in the box.
   *
   * An empty name is a cancel, not an error: a section called "" cannot be
   * clicked back open, and refusing with a message would be a dialog for a
   * mistake the admin has already noticed. An unchanged name is a cancel too —
   * writing it would mark the record dirty for nothing.
   */
  /** Section or object — one editor, two writes. */
  function nodeFor(id) {
    const outline = cfg.outline() || [];
    for (const n of outline) {
      if (n.id === id) { return n; }
      if (n.kind === 'section') {
        const hit = (n.items || []).find(x => x.id === id);
        if (hit) { return hit; }
      }
    }
    return null;
  }

  function commitRename(el) {
    const id = renaming;
    const input = el.querySelector('[data-sp-rename-input]');
    if (!id || !input) { return; }
    const name = input.value.trim();
    const before = nodeFor(id);
    renaming = null;
    if (name && (!before || before.title !== name)) {
      /* Routed by what it IS, not by which handler is set: a section renames the
         outline node, an object renames the library record the node points at. */
      if (before && before.kind === 'section') { cfg.onSectionRename(id, name); }
      else { cfg.onItemRename(id, name); }
    }
    render();
  }

  /* ---- The stepper -------------------------------------------------------- */

  /** The steps the host declared, or null when it declared none. */
  const steps = () => (typeof cfg.steps === 'function' ? cfg.steps() : cfg.steps) || null;
  const stepAt = key => (steps() || []).find(s => s.key === key) || null;

  /**
   * One step row. The MARK carries the state and the row carries the label, so
   * a step that is current, done or in error is one class on the wrapper rather
   * than three markup shapes.
   *
   * 🚩 THE RIGHT-HAND SLOT IS THIS MODULE'S, not the host's. A step with
   * `select` gets a chevron — it opens something, and every row in this product
   * that opens something says so the same way. A step with `tiles: '<where>'`
   * gets that region's head actions, which is the machinery that already draws
   * the resources paperclip WITH its count and its tooltip: the host declaring
   * which region a step owns is a fact about the step, where re-emitting the
   * paperclip would be a second copy of a control that already has one.
   */
  function stepRowHtml(st) {
    if (!st) { return ''; }
    const state = st.state || 'todo';
    const mark = state === 'done' ? ICON.stepTick
               : state === 'error' ? ICON.stepBang
               : esc(st.n == null ? '' : st.n);
    /* A step that goes somewhere is a button; one that only labels the section
       under it is not, because a control that does nothing is worse than a
       heading that admits it is one. */
    const tag = st.select ? 'button' : 'div';
    const attrs = st.select
      ? ` type="button" data-sp-select="${esc(st.select)}"${
          state === 'error' ? ` aria-label="${esc(st.label)} — has errors"` : ''}`
      : '';
    /* 🚩 `current` IS A SECOND CLASS, NOT A STATE (owner-reported 2026-10-06:
       *"i am on the settings page but publish settings is not bold"*).
       -----------------------------------------------------------------------
       The host collapses four conditions into one word and `error` beats
       `current`, which is right for the MARK — a red bang says more than a blue
       number — and wrong for everything else, because the two answer different
       questions: *what is wrong with this step* and *which step am I standing
       on*. Collapsed, arriving at a step to fix its errors silently un-bolded
       the one row the panel should be pointing at.
       So the state still drives the mark, and `--current` rides alongside it.
       The CSS already resolves the overlap correctly: `--error`'s mark rule sits
       below `--current`'s at equal specificity, so the bang still wins the
       glyph, and the bold is a different property from the colour `--error`
       sets on the label. */
    const cur = st.current ? ' spanel__step--current' : '';
    /* 🚩 THE STEP'S KEY, ON THE ROW (2026-10-26). A host that patches its own
       `st.note` between renders — `CRS-03` does, on every keystroke in the pane
       editor — needs a handle on the row, and `data-sp-select` is not one: a
       step with `tiles` has no `select` at all, which is exactly the case
       (Course Content) that needed patching first. The key is already the
       host's own name for the step, so this exposes something that exists
       rather than inventing an id. Read-only as far as this module is
       concerned; nothing in here keys off it. */
    return `
      <div class="spanel__step spanel__step--${esc(state)}${state === 'current' ? '' : cur}"${
        st.key ? ` data-sp-step="${esc(st.key)}"` : ''}>
        <${tag} class="spanel__step-main"${attrs}>
          <span class="spanel__step-mark" aria-hidden="true">${mark}</span>
          ${/* 🚩 `st.note` — THE HOST'S OWN NOTE, ON A SUB-LINE AND NOT IN THE
               NUMBERED CIRCLE (2026-10-21, owner call: *"if course configuration
               and course details have unpublished changes, they should also have
               the orange exclaimation mark"*; moved under the label and given
               words on 2026-10-27: *"at this levels — have a text along with
               this alert icon 'unpublished changes' and put it below the title
               as subtext. At a object level, only icon suffices"*).
               -------------------------------------------------------------
               Two facts, two places. The circle carries the step's STATE — the
               number, the tick, the red bang — which answers *is this step
               finished and is anything wrong with it*; `GLB-45`'s amber alert
               answers *does this surface hold something learners are not getting
               yet*, and a published step with a held edit is complete and
               correct. Folding it into the circle would mean a step reading
               *error* for work that is perfectly valid — the same line `OBJ-01`
               draws by keeping its mark out of the Status column.

               🚩 A SUB-LINE, WHICH IS WHY THE LABEL NOW HAS A COLUMN AROUND IT.
               A naked glyph beside a label is a tooltip waiting to be found —
               fine on an outline ROW, where the same mark repeats down the rail
               and one hover teaches all of them, and wrong on three steps that
               never repeat: whichever of the three an admin meets first is the
               only one that could have taught them. Three steps have room for
               the words; a 56px outline row does not, which is exactly why the
               object level keeps the icon alone.

               INSIDE the button, so it travels with the words rather than
               sitting out by the chevron: `.spanel__step-act` is the row's
               action slot and a notice there reads as something to press. */''}
          <span class="spanel__step-text">
            <span class="spanel__step-label">${esc(st.label)}</span>
            ${st.note || ''}
          </span>
        </${tag}>
        ${st.tiles ? `<span class="spanel__step-act">${headActionsHtml(st.tiles)}</span>`
          : st.select ? `<span class="spanel__step-act spanel__step-chev">${ICON.chevronRight}</span>`
          : ''}
      </div>`;
  }

  function detailsHtml() {
    const active = cfg.active();
    const rows = cfg.groups() || [];
    return `
      <div class="spanel__group">
        ${/* 🚩 THE STEP ROW REPLACES THE HEADING AND THE MENU UNDER IT (2026-10-05).
             In stepper mode *Course Overview* IS step 1 — it was a group titled
             *Course Details* holding a one-row menu whose only row was Course
             Overview, which is a heading, a list and an item all naming the same
             destination. The step row is the destination. */''}
        ${steps() ? stepRowHtml(stepAt('overview')) : `
        <div class="spanel__group-head">
          <p class="spanel__group-title">${esc(cfg.detailsTitle)}</p>
          ${headActionsHtml('details')}
        </div>`}
        ${steps() ? '' : `
        <div class="spanel__menu" role="tablist" aria-label="${esc(cfg.detailsTitle)}">
          ${rows.map(r => `
            <button class="spanel__menu-row${active === r.key ? ' is-active' : ''}${
                      r.errors ? ' has-error' : ''}" type="button"
                    role="tab" aria-selected="${active === r.key}" data-sp-select="${esc(r.key)}"
                    ${r.errors ? `aria-label="${esc(r.label)} — ${r.errors} ${r.errors === 1 ? 'error' : 'errors'}"` : ''}>
              <span class="spanel__menu-icon">${ICON[r.icon] || ICON.info}</span>
              <span class="spanel__menu-label">${esc(r.label)}</span>
              ${r.info ? `<span class="spanel__menu-info" data-tooltip="${esc(r.info)}">${ICON.hint}</span>` : ''}
              ${/* THE ERROR MARK (owner call 2026-09-30: *"if there are any errors
                   in this tab while publishing, it should have the red
                   exclamation like we have in settings panel tabs"*).
                   -----------------------------------------------------------
                   The same `errorFill` glyph and the same `has-error` row state
                   the settings panel's side nav has carried since it was built —
                   a blocked publish already listed the reason there and said
                   nothing here, so *Course Overview* looked fine while holding
                   the field that refused the publish.
                   The HOST supplies the count: this module knows what rows exist
                   and nothing about validation, so `r.errors` is a number the
                   caller works out. Zero or absent draws nothing. */''}
              ${r.errors
                ? `<span class="spanel__menu-err" aria-hidden="true">${ICON.errorFill}</span>`
                : ''}
              <span class="spanel__menu-chev">${ICON.chevronRight}</span>
            </button>`).join('')}
        </div>`}
      </div>`;
  }

  /**
   * The icon actions in a group's heading.
   *
   * `[Figma qQgKJmYhSgDt0UUZdRoMWW 331-18698]`, owner call 2026-09-09: Publish
   * settings and User assignments sit beside *Course Details*, Course material
   * beside *Course Content*. They were a row of three 40px tiles under the
   * Course Overview row (`[323-17120]` / `[317-16250]`, 2026-09-08).
   *
   * WHY THE MOVE IS RIGHT, not just newer: the tiles sat in the flow of the
   * menu, directly under a row that navigates, so three buttons that open a
   * PANEL over the page read as three more destinations in that list. In the
   * heading they are what a heading's trailing actions always are — things you
   * can do to the region named on the left — and each now sits beside the
   * heading whose region it belongs to. Course material is content, so it heads
   * Course Content; settings and assignments are the record's, so they head
   * Course Details.
   *
   * `.sds-btn-icon` is the design's `Button · Tertiary · Medium · icon Alone ·
   * backgroundOn` and is already registered (`SDS-BTN-ICON`) — transparent, 32px,
   * neutral fill on hover. NOT `.cb-icon-btn`, which is bordered: three boxed
   * buttons in a heading read as a toolbar competing with the title, which is
   * most of what was wrong with the tiles.
   *
   * OPT-IN via `cfg.tiles`, like `cfg.secondary` — `PTH-02` and `ILT-02` share
   * this component and have no such panels. Each entry names its own `where`, so
   * the component places them rather than the host guessing at two lists.
   */
  function headActionsHtml(where) {
    const tiles = (typeof cfg.tiles === 'function' ? cfg.tiles() : cfg.tiles) || [];
    const mine = tiles.filter(t => (t.where || 'details') === where);
    if (!mine.length) { return ''; }
    return `
      <div class="spanel__head-actions">
        ${mine.map(t => {
          /* An OPTIONAL count, read on every render rather than passed in once —
             `cfg.tiles` is already a function for the same reason. Course
             material has one (owner call 2026-09-09: *"show the number of
             attachments when attached"*); settings and assignments have nothing
             to count. Zero prints nothing at all: a badge reading 0 is a badge
             saying "look here" about an empty list. */
          const n = typeof t.count === 'function' ? (t.count() || 0) : 0;
          /* An OPTIONAL alert, same shape as `count` and read the same way. A
             tile opens a PANEL, so anything wrong behind it is invisible until
             you press — the dot is the only thing that can say *the problem is
             in here* about a surface that is not on screen (owner call
             2026-09-30: *"have a red dot on settings icon"*).
             It takes the badge's slot when a tile has both, which nothing does
             today: an error outranks a count, and two marks on one 32px button
             is neither. */
          const alert = typeof t.alert === 'function' ? !!t.alert() : !!t.alert;
          const label = `${t.label}${n ? ` (${n})` : ''}`;
          /* The alert has to reach the accessible name, not just the tooltip —
             a dot that only exists as a colour says nothing to a screen reader,
             and this one is load-bearing: it is what tells you a publish is
             still blocked. */
          const aria = `${label}${alert ? ' — needs attention' : ''}`;
          return `
          <button class="sds-btn-icon" type="button" data-sp-tile="${esc(t.key)}"
                  aria-label="${esc(aria)}" data-tooltip="${esc(
                    (t.tip ? t.tip(n) : label) + (alert ? ' — needs attention' : ''))}">
            ${ICON[t.icon] || ICON.info}
            ${alert
              ? '<span class="lms-count-dot lms-count-dot--alert"></span>'
              : n ? `<span class="lms-count-dot">${esc(n)}</span>` : ''}
          </button>`;
        }).join('')}
      </div>`;
  }

  /**
   * ADD IS THE LAST THING IN THE LIST, not a control in the heading. Owner call
   * 2026-09-02.
   *
   * In the head it was a 24px button in the top-right corner, permanently the
   * same distance from the title and an increasing distance from whatever you
   * had just added. Building a course is a sequence — section, its objects, next
   * section — and every step of it meant travelling back up to the corner. As
   * the last row of the outline the button is always exactly where the work
   * left off, and in the empty state it is directly under the banner saying
   * there is nothing here, which is the one moment the way out should be the
   * next thing your eye lands on.
   *
   * A FOOTER OUTSIDE THE SCROLLER, ALWAYS AT THE BOTTOM (owner call 2026-09-28:
   * *"the add content and AI button should always be sticky at the bottom"*).
   * This REVERSES the 2026-09-02 reading directly above, which put the row
   * inside the outline so it would follow the content and never strand itself
   * under a short list. Two things changed under that argument. The row is no
   * longer one button — it is the panel's whole action bar, primary plus the
   * agent — and a bar that is sometimes halfway up the panel is a bar you have
   * to look for. And `position: sticky` inside the scroller meant the row's
   * white background sat ON TOP of the outline, slicing whatever section box
   * happened to be passing behind it; the stray rule that left above the button
   * is the second half of the same owner call. Outside the scroller there is
   * nothing to slice: the outline ends, the footer begins, and the row is in the
   * same place on every course.
   *
   * Superseded, kept for the record — the original reasoning:
   * INSIDE the outline, after the drop tail, rather than as a sibling below it:
   * the outline is the scroller, so a sibling would pin itself to the bottom of
   * the panel and sit in white space a screen away from a short list — which is
   * the same fault as the corner, wearing a different position. As the last
   * child it follows the content, which is what "below what you added" means.
   *
   * The head lost its wrapper when `+ Add` left it, and got one back on
   * 2026-09-09 when Course material moved in beside the title — see
   * `headActionsHtml`. `+ Add` is still at the bottom of the list; a heading
   * action and a list action are not the same thing.
   */
  function structureHtml() {
    const outline = cfg.outline() || [];
    return `
      <div class="spanel__group spanel__group--grow">
        ${/* No heading in the wide variant (owner call 2026-09-02). On `CRS-03`
             the panel is a column of its own and "Course Structure" is what
             names it; on `CRS-03.V2` the page head above it already says
             "Course structure", so this was the same word twice, 30px apart, and
             the second one made the outline look like a subsection of itself.
             The tree keeps its `aria-label` either way, so nothing is lost to a
             screen reader by dropping the visible copy. */''}
        ${/* 🚩 STEP 2 IN STEPPER MODE. The heading and its head-actions become
             the step row, whose `act` slot carries what the heading's corner did
             — on `CRS-03` that is the resources paperclip and its count. */''}
        ${steps() ? stepRowHtml(stepAt('content')) : (cfg.variant === 'wide' ? '' : `
          <div class="spanel__group-head">
            <p class="spanel__group-title">${esc(cfg.structureTitle)}</p>
            ${headActionsHtml('structure')}
          </div>`)}
        <div class="spanel__outline sds-scroll" role="tree" aria-label="${esc(cfg.structureTitle)}"
             data-sp-root>
          ${outline.length ? outline.map(nodeHtml).join('') : emptyHtml()}
          ${outline.length ? rootTailHtml() : ''}
        </div>
        ${/* A second action beside `+ Add`, OPT-IN via `cfg.secondary` — the
               course builder wants "Build with AI" here and `PTH-02` and
               `ILT-02` do not, so this component must not grow it for
               everybody. Two halves when it is present, full width when it is
               not: the row is the same row either way, which is why the
               splitting is CSS on a wrapper rather than two different buttons. */''}
        <div class="spanel__foot">
          <div class="spanel__add-row${cfg.secondary ? ' spanel__add-row--split' : ''}">
            ${/* **Add content**, and it takes the row (owner call 2026-09-28: *"make
                 the add a wider button and change Build with AI into an icon-only
                 button, which will leave space to increase the width of add"*).
                 -----------------------------------------------------------
                 Two equal buttons said the two were equal choices. They are not:
                 adding content is what an author opens this panel to do, and the
                 agent is the alternative offered beside it. Naming the primary
                 *Add content* rather than *Add* is the same correction in words —
                 at 313px the bare verb was a button that did not say what it
                 added, next to one that did. */''}
            <button class="cf-btn cf-btn--primary spanel__add spanel__add--block" type="button" data-sp-add
                    aria-haspopup="menu" aria-expanded="false">${ICON.plus} Add content</button>
            ${cfg.secondary ? `
              ${/* ICON ONLY. The mark is Darwin AI's own and is the same one the
                   global header carries, so it is already the thing in this
                   product that means *the agent* — the label was spelling out a
                   brand the reader has been looking at since they logged in. Its
                   words survive as the accessible name and the tooltip. */''}
              <button class="cf-btn cf-btn--secondary spanel__add spanel__add--block spanel__add--icon"
                      type="button" data-sp-secondary
                      aria-label="${esc(cfg.secondary.label)}" data-tooltip="${esc(cfg.secondary.label)}">
                ${cfg.secondary.icon || ''}
              </button>` : ''}
          </div>
        </div>
        ${/* 🚩 STEP 3 SITS BELOW `+ Add`, INSIDE THIS GROUP (2026-10-05,
             `[517-42431]`). Publish settings used to be a gear in the *Course
             Details* heading, two groups above the content it governs — a
             destination disguised as a corner control, and the one thing in the
             panel an author reaches LAST presented first.
             Below the add row rather than after the group, because the outline
             grows and `+ Add` is pinned to the bottom of it: a step placed
             outside would float away from the flow it ends. */''}
        ${steps() ? stepRowHtml(stepAt('publish')) : ''}
      </div>`;
  }

  function nodeHtml(node) {
    return node.kind === 'section' ? sectionHtml(node) : objectHtml(node, null);
  }

/* Duration, from the same `DOM-98` helper the format icons come from — this panel
   already depends on it, so there is no new coupling and no second opinion about
   what "1h 17m" looks like. Blank when unknown: an object with no stated duration
   should say nothing rather than "0 min", which is a claim. */
  const dur = m => (m && window.LMSLoPreview ? LMSLoPreview.durationLabel(m) : '');

  /* THE SEPARATOR IS AN ELEMENT (owner call 2026-09-30: *"increase the size of
     dot between these video - 52 min and space of 2px"*).
     -------------------------------------------------------------------------
     It was a `·` inside the string, which meant it was 11px like the words and
     spaced by whatever two space characters happen to measure at that size.
     Neither is settable from a stylesheet while it is text. As a span it takes
     its own size and its own 2px, and both meta lines in this panel — the
     object's and the section's — get it from one place.

     `aria-hidden`, because it is punctuation between two facts: a screen reader
     reading *Video middle dot 52 min* is worse than the pause it already gets
     from two separate text nodes.

     RETURNS HTML, so the two call sites escape the PARTS rather than the
     result — `esc()` around the whole thing would print the tag. */
  const dotSep = '<span class="spanel__dot" aria-hidden="true">·</span>';
  const joinDot = parts => parts.filter(Boolean).map(esc).join(dotSep);

  /* A section's own line: how much is in it and how long it takes. Summed from
     the items rather than stored, so it cannot disagree with them — and it skips
     the objects with no duration rather than counting them as zero, which is why
     the count and the time are two facts and not one. */
  function sectionMeta(items) {
    const n = items.length;
    const mins = items.reduce((t, o) => t + (Number(o.durationMinutes) || 0), 0);
    const parts = [`${n} item${n === 1 ? '' : 's'}`];
    if (mins) { parts.push(dur(mins)); }
    return joinDot(parts);
  }

  function sectionHtml(sec) {
    const active = cfg.active() === `sec:${sec.id}`;
    const items = sec.items || [];
    const editing = renaming === sec.id;
    return `
      <div class="spanel__section${sec.collapsed ? ' is-collapsed' : ''}" data-sp-section="${esc(sec.id)}">
        ${/* THE WHOLE ROW SELECTS (owner call 2026-09-30: *"click area is very
             small when it is only limited to name click ... other than the icon
             buttons and the dragger, and other actions, i should be able to
             click and open the right panel"*).
             -----------------------------------------------------------------
             On the ROW rather than on a bigger button, because the row is not a
             button: it contains four of them. Every one of those is matched
             FIRST in `handleClick` — rename, add, fold, menu, tile — and the
             grip returns on its own, so what is left to fall through is the
             padding, the sub-line and the gaps, which is exactly the dead area
             this call is about.
             NOT while renaming: the input's own guard stops a click inside the
             box, but the row's padding around it would still select and throw
             the half-typed name away. */''}
        <div class="spanel__sec-row${active ? ' is-active' : ''}${editing ? ' is-renaming' : ''}"
             ${editing ? '' : `data-sp-select="sec:${esc(sec.id)}"`}
             data-sp-drag="section" data-sp-id="${esc(sec.id)}"
             ${/* A draggable row swallows the caret: text selection inside the input
                  becomes a drag of the row. Off for as long as the editor is open. */''}
             draggable="${editing ? 'false' : 'true'}" role="treeitem" aria-expanded="${!sec.collapsed}">
          <span class="spanel__grip" data-sp-grip aria-hidden="true">${ICON.grip}</span>
          ${editing ? `
            <input class="sds-input spanel__rename" type="text" data-sp-rename-input
                   value="${esc(sec.title)}" aria-label="Section name" autocomplete="off">
            <button class="spanel__icon-btn spanel__icon-btn--ok" type="button" data-sp-rename-ok
                    aria-label="Save name" data-tooltip="Save">${ICON.check}</button>
            <button class="spanel__icon-btn" type="button" data-sp-rename-cancel
                    aria-label="Cancel rename" data-tooltip="Cancel">${ICON.close}</button>`
          : `
            ${/* Name and pencil are ONE group, so the pencil sits against the end
                 of the title rather than out at the right edge with the count and
                 the fold — those act on the section, this acts on the word next to
                 it. The group grows; the name inside it does not, or the pencil
                 would be pushed back out to where it started. */''}
            <span class="spanel__sec-id">
              <span class="spanel__sec-line">
                ${/* THE NAME SELECTS AGAIN (owner call 2026-09-30, the one that
                     gave sections a pane). It renamed on click from 2026-09-08,
                     when the pane was removed on the grounds that a section held
                     nothing a 340px row could not edit — *"we don't need to make
                     the section clickable and show anything on right — make the
                     section name inline editable"*. A description is what breaks
                     that: the row still cannot hold one, so there has to be a
                     route to the surface that can, and the row itself is the only
                     route an object row would ever have taught anyone to look
                     for.

                     🚩 AND SINCE 2026-10-05 IT IS THE ONLY ROUTE. The pencil
                     beside it is gone (owner call: *"remove inline edit from here
                     since we already have a right container now"*) — see below.
                     Click the name, see the thing, rename it there. */''}
                <button class="spanel__sec-name" type="button" data-sp-select="sec:${esc(sec.id)}"
                        aria-label="Open ${esc(sec.title)}">
                  ${esc(sec.title)}
                </button>
                ${/* 🚩 NO PENCIL (owner call 2026-10-05: *"remove inline edit from
                     here since we already have a right container now"*).
                     -----------------------------------------------------------
                     It was added 2026-09-08 as a HINT rather than a route — the
                     name button beside it renamed too, and the icon was there to
                     say *this word is editable*. Both halves of that argument
                     have since gone: on 2026-09-30 the name button stopped
                     renaming and started opening `DOM-150`, which holds the name
                     field along with the description and the unlock toggle, so
                     the pencil became the only inline editor AND a second way to
                     change one field of a record whose other fields are only
                     reachable through the pane. Two editors for one name, in
                     different places, is how they drift.

                     🚩 The `data-sp-rename` HOOK STAYS LIVE — the `wide` variant
                     still draws a pencil on OBJECT rows, and the inline editor,
                     its commit and its cancel are all still reached through it.
                     Nothing below this is dead. */''}
              </span>
              ${/* The count was a badge at the right end of the row, next to the
                   kebab and the fold — a number sitting among controls, reading
                   as one. Under the name it is what it always was: a fact about
                   the section, next to the section's own words. Owner call
                   2026-09-02, and it brought the duration with it, which the
                   badge had no room for. */''}
              <span class="spanel__sec-sub">${sectionMeta(items)}</span>
            </span>
            ${/* 🚩 A BIN, NOT A KEBAB (owner call 2026-10-01: *"keep the delete
                 icon outside itself but show it only when i hover on the
                 section"*). The menu had exactly one entry — *Delete section* —
                 ever since settings moved into the pane on 2026-09-30, so it was
                 a menu wrapping a single command, which is the same thing the
                 space card's kebab was when it became a gear. Two clicks for one
                 action, and the first click told you nothing you did not know.
                 Shown on HOVER (and on focus — see the CSS) because unlike the
                 fold beside it this one destroys something, and a permanently
                 visible bin on every section row is a permanent invitation. */''}
            <button class="spanel__icon-btn spanel__del" type="button" data-sp-del="${esc(sec.id)}"
                    aria-label="Delete ${esc(sec.title)}" data-tooltip="Delete section">${ICON.trash}</button>
            <button class="spanel__icon-btn" type="button" data-sp-fold="${esc(sec.id)}"
                    aria-label="${sec.collapsed ? 'Expand' : 'Collapse'} ${esc(sec.title)}">
              ${sec.collapsed ? ICON.chevronRight : ICON.chevronDown}
            </button>`}
        </div>
        ${sec.collapsed ? '' : `
          <div class="spanel__sec-body" data-sp-drop-section="${esc(sec.id)}">
            ${/* The empty branch is the SAME dashed box the whole-outline empty
                 state draws, with this section's own words — `[Figma
                 522-43302]`. It was already a drop target and already said the
                 right sentence; what it did not do was look like somewhere
                 content goes. */''}
            ${items.length ? items.map(o => objectHtml(o, sec.id)).join('')
              : `${/* 🚩 A BUTTON, AND IT SAYS SO ON HOVER (owner call 2026-10-07:
                       *"when hovering on this, convert this into a dash bordered
                       add button from where he can add more elements"*).
                       ---------------------------------------------------------
                       The box was already a dashed drop target and already said
                       the right sentence — but dropping is the only way it
                       offered to fill a section, and dragging is the one gesture
                       that needs something to drag. An empty section is exactly
                       the case where there is nothing anywhere to drag FROM, so
                       the only affordance on screen was the one that could not
                       be used. The resting state is unchanged; the hover swaps
                       the sentence for the action it was describing. */''}
                 <button class="spanel__sec-empty" type="button"
                         data-sp-drop-empty="${esc(sec.id)}"
                         data-sp-add-section="${esc(sec.id)}"
                         aria-label="Add content to ${esc(sec.title || 'this section')}">
                   <span class="spanel__sec-empty__rest">No content added to this section</span>
                   <span class="spanel__sec-empty__add" aria-hidden="true">${ICON.plus}Add content</span>
                 </button>`}
          </div>`}
      </div>`;
  }

  function objectHtml(o, sectionId) {
    const active = cfg.active() === `lo:${o.id}`;
    const editing = renaming === o.id;
    /* ONE SQUARE, ONE LINE GLYPH — `[Figma qQgKJmYhSgDt0UUZdRoMWW 360-21220]`,
       owner call 2026-09-09. It was `formatIcon`: a drawn page with a folded
       corner and a coloured DOC / GS / PKG chip on it, which is the FILE FORMAT.
       The design asks what the item IS — video, assessment, SCORM — and answers
       it with a 16px line glyph in a 36px grey square.

       Format was the wrong fact for this row anyway: the line underneath already
       reads "File & PDF · 18 min", so the badge spelled the format a second time
       in a louder voice, and three different coloured chips down a column made
       the outline look like a file browser rather than a course.

       `LMSLoPreview.typeIcon` is the project's registered per-type glyph set —
       the same one `OBJ-01`'s rows and `CRS-03`'s type picker draw, so a type
       looks identical wherever it is offered. The design supplies one icon
       (Play); this needs twelve, which is why the set is the source and the
       node is the specification for the BOX around it.

       An assessment keeps `ICON.exam` — it is not an object type, so `typeIcon`
       has nothing for it — but it now sits in the same square as everything
       else, where it used to have a blue box of its own. */
    const isAsm = o.itemType === 'assessment';
    /* AN ILT IS A THIRD ENTITY, like an assessment (2026-09-09, owner call:
       *"use the calendar icon for ILT here"*). `typeIcon` only knows object
       types, so an event fell through to an empty `<svg>` — the ring in the
       screenshot was the box, not a glyph — and its type line printed the raw
       `ilt`. Both are named here, beside the assessment's, rather than taught to
       `LMSLoPreview`, which is the OBJECT vocabulary. */
    const isIlt = o.itemType === 'ilt';
    /* 🚩 ALL THREE KINDS GO THROUGH `typeMark` NOW (2026-11-12, with the
       owner's *"keep them consistent at all places"*). This row used to split:
       an object got a local `<svg>` wrapped round `typeIcon`, while an
       assessment took `ICON.exam` and an ILT `ICON.calendar` from this file's
       own set — on the reasoning, recorded above, that `LMSLoPreview` is the
       OBJECT vocabulary and those two are other entities.
       The owner's frame settles it by naming all three: *Assessment* is
       File-Multiple Check and *ILT (New)* is Class Lesson, beside the seven
       object types. So the map holds the whole outline's vocabulary, the two
       local glyphs are no longer reachable from here, and a course item is one
       mark wherever it is drawn. `typeMark` reads `itemType` before
       `objectType`, which is exactly this row's distinction. */
    const mark = window.LMSLoPreview ? LMSLoPreview.typeMark(o, 16) : '';
    const typeLabel = isAsm ? 'Assessment'
      : isIlt ? 'Instructor-led'
      : (window.LMSLoPreview ? (LMSLoPreview.TYPE_LABEL[o.objectType] || o.objectType) : o.objectType);
    return `
      ${/* Same call, same reasoning as the section row above: the title button
           was the only live area, and the sub-line, the status chip and the
           padding around them were not. */''}
      <div class="spanel__item${active ? ' is-active' : ''}${sectionId ? ' spanel__item--nested' : ''}${editing ? ' is-renaming' : ''}"
           ${editing ? '' : `data-sp-select="lo:${esc(o.id)}"`}
           data-sp-drag="object" data-sp-id="${esc(o.id)}"
           data-sp-parent="${esc(sectionId || '')}" draggable="${editing ? 'false' : 'true'}" role="treeitem">
        <span class="spanel__grip" data-sp-grip aria-hidden="true">${ICON.grip}</span>
        ${editing ? `
          <span class="spanel__mark">${mark}</span>
          <input class="sds-input spanel__rename" type="text" data-sp-rename-input
                 value="${esc(o.title)}" aria-label="Title" autocomplete="off">
          <button class="spanel__icon-btn spanel__icon-btn--ok" type="button" data-sp-rename-ok
                  aria-label="Save title" data-tooltip="Save">${ICON.check}</button>
          <button class="spanel__icon-btn" type="button" data-sp-rename-cancel
                  aria-label="Cancel rename" data-tooltip="Cancel">${ICON.close}</button>`
        : `
        ${/* Title and pencil in ONE group, the same fix a section row needed: the
             title button is the flexible child, so a pencil left as its sibling
             was pushed to the far end of the row and read as a fourth action
             beside the kebab instead of an edit on the words. The GROUP grows
             now; the button inside it is shrink-to-fit. */''}
        <span class="spanel__item-id">
          <button class="spanel__item-main${o.missing ? ' is-missing' : ''}" type="button" data-sp-select="lo:${esc(o.id)}">
            <span class="spanel__mark">${mark}</span>
            <span class="spanel__item-text">
              <span class="spanel__item-title">${esc(o.title)}</span>
              ${/* Type and duration on one line (owner call 2026-09-02). The
                   separator only appears with something after it — "Video ·"
                   with nothing following reads as a truncation. */''}
              ${/* The mark rides AFTER the duration and before the status chip —
                   `GLB-45`'s hook; see `itemMark` in `init`. */''}
              ${/* THE DRAFT TAG rides right after the type · duration, which is
                   the *beside the secondary texts* the owner asked for; the
                   `GLB-45` mark and the (hidden) full status chip follow it. A
                   draft never carries the unpub mark — `placementIsChanged` is
                   false for something with no published counterpart — so the two
                   never share the line, and the order between them is moot. */''}
              <span class="spanel__item-sub">${joinDot([typeLabel, dur(o.durationMinutes)])}${
                draftTag(o)}${cfg.itemMark(o) || ''}${statusChip(o)}</span>
            </span>
          </button>
          ${/* An object whose reference is broken has no title to rename — the
               pencil would edit a placeholder. */''}
          ${cfg.variant === 'wide' && !o.missing ? `
            <button class="spanel__sec-edit spanel__item-edit" type="button" data-sp-rename="${esc(o.id)}"
                    aria-label="Rename ${esc(o.title)}" data-tooltip="Rename">${ICON.pencil}</button>` : ''}
        </span>`}
        ${cfg.variant === 'wide' ? `<span class="spanel__row-acts">${cfg.rowActions(o) || ''}</span>` : ''}
        <button class="spanel__icon-btn" type="button" data-sp-menu="${esc(o.id)}"
                aria-label="Actions for ${esc(o.title)}">${ICON.kebab}</button>
      </div>`;
  }

  /* THE ITEM'S OWN STATUS, on the row (owner call 2026-09-22: *"we will have the
     status badge per LO on this panel — draft, published, unpublished"*).
     ---------------------------------------------------------------------------
     A course is built out of records that each have a life of their own, and
     until now the outline said what every item WAS and never what state it was
     in — so an admin could assemble a course entirely out of drafts and find out
     at publish. `DOM-98`'s `STATUS_META` is the vocabulary, the same four labels
     and tones `OBJ-01`'s column uses, because a badge that named the states
     differently in two places would be a second status model.

     ON THE SUB-LINE, not a column of its own: the rail is 313px and the row
     already carries a grip, a mark, two lines of text and a kebab. Unknown
     values render NOTHING rather than a raw enum — an assessment's `retired` has
     no entry here, and printing the word would leak a database value into the
     UI. */
  /* 🚩 HIDDEN SINCE 2026-10-05 (owner call: *"hide these statuses and the publish
     action inside the kebab menu for each object"*), behind `SHOW_ITEM_STATUS`.
     -------------------------------------------------------------------------
     The badge was added to answer a real problem — a course assembled entirely
     out of drafts, discovered at publish — and that problem was answered a
     second time, better, on 2026-09-22: **publishing the course publishes
     everything left in it**, and `DOM-131`'s Content readiness names anything
     that cannot go. So the per-row badge is now reporting a state the admin does
     not have to act on, on a 313px rail that already carries a grip, a mark, two
     lines of text and a kebab. The per-item *Publish* in the kebab went with it
     for the same reason: an item-by-item publish is work the course publish
     already does, and leaving it offered a second, slower route to the same
     place.

     🚩 FLAGGED, NOT DELETED. `STATUS_META` is still the shared vocabulary with
     `OBJ-01`'s column, the statuses are still real and still read by the publish
     gate, and a surface that wants them back — a readiness view, a bulk publish —
     needs this renderer rather than a re-derivation. §12.173. */
  const SHOW_ITEM_STATUS = false;

  function statusChip(o) {
    if (!SHOW_ITEM_STATUS) { return ''; }
    const meta = window.LMSLoPreview && LMSLoPreview.STATUS_META[o && o.status];
    if (!meta) { return ''; }
    return ` <span class="spanel__status" data-tone="${esc(meta.tone)}">${esc(meta.label)}</span>`;
  }

  /* 🚩 A DRAFT TAG, AND ONLY DRAFT (owner call 2026-11-02: *"When a LO is being
     created inside a course, just have a 'draft tag' beside the secondary texts.
     Once it is published, we dont have any tags. After that it behaves with
     unpublished changes and version handling that we already have."*).
     -------------------------------------------------------------------------
     This is the narrow half of the full `statusChip` that has been hidden since
     2026-10-05 — draft is the ONE state worth a tag on this rail, because it is
     the one the row cannot otherwise show: a draft object is not live yet and
     will be published with the course, and nothing else on the line says so (a
     freshly created object is a draft, which is the *being created inside a
     course* the owner names). The other three stay silent and each for its own
     reason: **published** is the expected state, so the 2026-10-05 argument for
     hiding it holds unchanged; **unpublished** changes are the orange `itemMark`'s
     job, not a status tag's — the *version handling we already have*; **archived**
     cannot be added to a course at all.
     Same `STATUS_META` vocabulary and `.spanel__status` styling the full chip
     uses, so the one state it shows is identical to `OBJ-01`'s Draft badge rather
     than a second rendering of it. */
  function draftTag(o) {
    if (!o || o.status !== 'draft') { return ''; }
    const meta = (window.LMSLoPreview && LMSLoPreview.STATUS_META.draft) || { label: 'Draft', tone: 'neutral' };
    return ` <span class="spanel__status" data-tone="${esc(meta.tone)}">${esc(meta.label)}</span>`;
  }

  /* A drop target past the last node, so an object can be pulled OUT of a section
     back to the root. Without it the only root positions are "before an existing
     root node", and a course whose every object is in section 1 has none. */
  function rootTailHtml() {
    return `<div class="spanel__root-tail" data-sp-drop-tail aria-hidden="true"></div>`;
  }

  /* Icon and one line, nothing else.
     The body copy and the CTA both came out by owner call 2026-08-31: the CTA
     carried the same `data-sp-add` as the panel's own + Add a few pixels away, so
     it was one action offered twice, and the sentence under the title only
     described what that second button did. An empty state should say the state —
     the way out is already on screen, and since 2026-09-02 it is directly
     underneath this box rather than up in the heading. */
  /* "No Content Yet" in a dashed box — the design's own empty state (owner call
     2026-09-08, [Figma node 323-17120]). It replaces an illustrated `DOM-132`
     state with an icon and a sentence: at 314px wide inside a panel whose next
     element is `+ Add`, the illustration was the largest thing on the panel and
     the sentence said what the button underneath it already offers. The dashed
     border is the same treatment an empty SECTION uses, which is the point —
     both mean "something goes here". */
  /* 🚩 A DASHED DROP BOX, not a line of grey text (2026-10-05, `[517-42431]`).
     The words are the same; what changed is that the panel's empty state now
     looks like the thing it is — somewhere content GOES. A bare sentence in the
     middle of a column reads as a status message about a panel that is still
     loading. */
  function emptyHtml() {
    /* 🚩 THE BOX CARRIES STEP 2's ERROR (owner call 2026-10-05: *"when error in
       this sections, change this container also to red shade to say, add atleast
       one object to publish"*).
       -----------------------------------------------------------------------
       The step's mark says SOMETHING is wrong and the empty box is the only
       thing on screen that can say what — a red ① two rows up, over a grey
       *No Content Yet*, leaves the admin to connect them. Read off the step
       rather than taken as a new option: this module still knows nothing about
       validation, and the host has already told it the answer. With no `steps`
       (every other consumer) there is no error state and the box reads as it
       always did. */
    const bad = (stepAt('content') || {}).state === 'error';
    /* 🚩 THE WORDS DO NOT CHANGE (owner call 2026-10-05, refining the same day's
       first pass: *"keep only the border light red, keep the text, no content
       yet - the default one"*). The box tints and says nothing new — what is
       missing is already named by step 2's red mark directly above it and spelled
       out in the banner beside it, so a third wording of one fact was the panel
       joining a chorus. The box's job here is to be the thing the eye lands on
       when the mark says *in this step*. */
    return `<div class="spanel__empty${bad ? ' spanel__empty--error' : ''}">No Content Yet</div>`;
  }

  /* ---- Events ------------------------------------------------------------- */

  function handleClick(e) {
    /* The icon tiles first and on their own: they open a PANEL rather than
       selecting a view, so they must not fall through to `data-sp-select`. */
    const tile = e.target.closest('[data-sp-tile]');
    if (tile) {
      e.stopPropagation();
      if (cfg.onTile) { cfg.onTile(tile.dataset.spTile, tile); }
      return;
    }
    /* Rename first: its three controls sit inside a row whose other handlers —
       select, fold, menu — would otherwise fire underneath them. */
    const ok = e.target.closest('[data-sp-rename-ok]');
    if (ok) { e.stopPropagation(); commitRename(host()); return; }
    const cancel = e.target.closest('[data-sp-rename-cancel]');
    if (cancel) { e.stopPropagation(); cancelRename(); return; }
    const rename = e.target.closest('[data-sp-rename]');
    if (rename) { e.stopPropagation(); startRename(rename.dataset.spRename); return; }
    /* A click in the box is a click in the box, not a row selection. */
    if (e.target.closest('[data-sp-rename-input]')) { e.stopPropagation(); return; }

    const add = e.target.closest('[data-sp-add]');
    if (add) { e.stopPropagation(); cfg.onAdd(add); return; }

    /* 🚩 BEFORE the row/section selection branches below, and it carries the
       SECTION it belongs to. The host needs that to aim the insertion — an Add
       that appended wherever the last click happened to leave `activeSectionId`
       would put content in a different section from the box that was pressed. */
    const addSec = e.target.closest('[data-sp-add-section]');
    if (addSec && cfg.onAddToSection) {
      e.stopPropagation();
      cfg.onAddToSection(addSec.dataset.spAddSection, addSec);
      return;
    }

    const second = e.target.closest('[data-sp-secondary]');
    if (second && cfg.secondary && cfg.secondary.onClick) {
      e.stopPropagation();
      cfg.secondary.onClick(second);
      return;
    }

    const fold = e.target.closest('[data-sp-fold]');
    if (fold) { cfg.onSectionToggle(fold.dataset.spFold); return; }

    /* Before `[data-sp-menu]`, and before the row's own select: a bin inside a
       selectable row must not also open the row it is about to delete. */
    const del = e.target.closest('[data-sp-del]');
    if (del) {
      e.stopPropagation();
      /* 🚩 FALLS BACK TO THE MENU rather than to a no-op. `course-builder.js`
         records the lesson at `onSectionRename`: a callback defaulting to
         nothing turns a missing wire into a button that appears to work. A host
         that has not wired `onSectionDelete` gets the one-entry menu it had
         before — worse, and not broken. */
      if (cfg.onSectionDelete) { cfg.onSectionDelete(del.dataset.spDel, del); }
      else { cfg.onRowMenu(del.dataset.spDel, del); }
      return;
    }

    const menu = e.target.closest('[data-sp-menu]');
    if (menu) { e.stopPropagation(); cfg.onRowMenu(menu.dataset.spMenu, menu); return; }

    /* The grip is the drag handle and nothing else. It sits inside a row that
       now selects, so without this a click that did not travel far enough to
       start a drag would open the row — which is the one gesture someone
       reaching for the grip did not mean. */
    if (e.target.closest('[data-sp-grip]')) { return; }

    /* The wide variant's host-supplied row actions (`cfg.rowActions`) are markup
       this module does not know the hooks for, so they cannot be matched by name
       above. The WRAPPER is ours, and that is enough: a click anywhere in it
       belongs to the host's button, not to the row underneath it. No consumer
       today — `CRS-03.V2` was the last — but the slot is documented, and the row
       becoming clickable is what makes its absence a bug rather than nothing. */
    if (e.target.closest('.spanel__row-acts')) { return; }

    /* LAST, and on purpose: `closest` walks up from the target, so a control
       inside a selectable row would match this too. Everything above returns
       before it. */
    const sel = e.target.closest('[data-sp-select]');
    if (sel) { cfg.onSelect(sel.dataset.spSelect); }
  }

  /* ---- Drag and drop ------------------------------------------------------
     Two draggable kinds share one gesture. An object can land in a section, at
     the root, or in an empty section; a section can only be reordered among
     other sections, because sections do not nest.
     ----------------------------------------------------------------------- */

  function bindDrag(el) {
    let dragKind = null;
    let dragId = null;

    el.addEventListener('dragstart', e => {
      const row = e.target.closest('[data-sp-drag]');
      if (!row || !cfg.onMove) { return; }
      dragKind = row.dataset.spDrag;
      dragId = row.dataset.spId;
      row.classList.add('is-dragging');
      el.classList.add(`spanel--dragging-${dragKind}`);
      e.dataTransfer.effectAllowed = 'move';
      // Firefox will not start a drag without payload, even an unused one.
      e.dataTransfer.setData('text/plain', dragId);
    });

    el.addEventListener('dragover', e => {
      if (!dragId) { return; }
      const target = resolveTarget(e, el, dragKind, dragId);
      clearMarks(el);
      if (!target) { return; }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      paintTarget(target);
    });

    el.addEventListener('drop', e => {
      if (!dragId) { return; }
      const target = resolveTarget(e, el, dragKind, dragId);
      e.preventDefault();
      if (target) {
        cfg.onMove({
          kind: dragKind,
          id: dragId,
          sectionId: target.sectionId,
          index: target.index,
        });
      }
      endDrag(el);
      dragKind = null; dragId = null;
    });

    el.addEventListener('dragend', () => { endDrag(el); dragKind = null; dragId = null; });
    el.addEventListener('dragleave', e => {
      if (e.target === el) { clearMarks(el); }
    });
  }

  /**
   * Where the pointer currently is, expressed as { sectionId, index } plus the
   * element to paint. Returns null when the drop is not legal — dropping a
   * section inside a section, or an item onto itself.
   */
  function resolveTarget(e, el, kind, dragId) {
    if (kind === 'section') {
      const secRow = e.target.closest('.spanel__sec-row');
      if (!secRow) { return null; }
      if (secRow.dataset.spId === dragId) { return null; }
      const after = isAfter(e, secRow);
      return { scope: 'root', sectionId: null, el: secRow, after,
               index: rootIndexOf(el, secRow) + (after ? 1 : 0) };
    }

    // An object dropped on an empty section's placeholder goes into that section.
    const empty = e.target.closest('[data-sp-drop-empty]');
    if (empty) {
      return { scope: 'section', sectionId: empty.dataset.spDropEmpty, el: empty,
               after: false, index: 0 };
    }

    const item = e.target.closest('.spanel__item');
    if (item) {
      if (item.dataset.spId === dragId) { return null; }
      const after = isAfter(e, item);
      const sectionId = item.dataset.spParent || null;
      return { scope: sectionId ? 'section' : 'root', sectionId, el: item, after,
               index: siblingIndexOf(item) + (after ? 1 : 0) };
    }

    /* A section HEADER is a legal target for an object: it means "first item in
       this section", which is the only way to reach position 0 of a section that
       already has items. */
    const secRow = e.target.closest('.spanel__sec-row');
    if (secRow) {
      return { scope: 'section', sectionId: secRow.dataset.spId, el: secRow,
               after: true, index: 0 };
    }

    // Past everything: back to the root, at the end.
    if (e.target.closest('[data-sp-drop-tail]')) {
      return { scope: 'root', sectionId: null, el: e.target.closest('[data-sp-drop-tail]'),
               after: true, index: rootCount(el) };
    }
    return null;
  }

  /* Above or below the midpoint decides which side of a row it lands on. Without
     this test every drop inserts *before*, so dragging an item down one place
     does nothing at all. */
  const isAfter = (e, row) => {
    const box = row.getBoundingClientRect();
    return e.clientY > box.top + box.height / 2;
  };

  const rootIndexOf = (el, secRow) => {
    const roots = [...el.querySelectorAll('[data-sp-root] > .spanel__section, [data-sp-root] > .spanel__item')];
    return roots.indexOf(secRow.closest('.spanel__section'));
  };
  const rootCount = el =>
    el.querySelectorAll('[data-sp-root] > .spanel__section, [data-sp-root] > .spanel__item').length;
  const siblingIndexOf = item => {
    const sibs = [...item.parentElement.children].filter(c => c.classList.contains('spanel__item'));
    return sibs.indexOf(item);
  };

  function paintTarget(t) {
    if (t.el.classList.contains('spanel__sec-row') && t.scope === 'section') {
      // "Into this section" is a container highlight, not an insertion line.
      const sec = t.el.closest('.spanel__section');
      if (sec) { sec.classList.add('is-drop-into'); }
      return;
    }
    t.el.classList.add(t.after ? 'is-drop-after' : 'is-drop-before');
  }

  function clearMarks(el) {
    el.querySelectorAll('.is-drop-before, .is-drop-after, .is-drop-into').forEach(n =>
      n.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-into'));
  }

  function endDrag(el) {
    clearMarks(el);
    el.querySelectorAll('.is-dragging').forEach(n => n.classList.remove('is-dragging'));
    el.classList.remove('spanel--dragging-object', 'spanel--dragging-section');
  }

  /* `startRename` is public so the row kebab's own Rename can open the SAME
     editor. Two rename paths that opened two different things is what `CRS-03.V2`
     had: the kebab's route navigated to a section detail view, which that shell
     does not draw, so the menu item did nothing at all there. */
  /* Truncation is a function of the rendered WIDTH, and this panel can change
     width without its contents re-rendering — the pane's settings drawer opens
     over it, the window resizes. So the marks are recomputed on resize as well
     as on render, which is the same pairing `CRS-01` uses for its title column. */
  window.addEventListener('resize', () => { const el = host(); if (el) { markTruncated(el); } });

  const api = { init, render, startRename, ICON };
  return api;
})();
