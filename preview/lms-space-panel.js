/* =============================================================================
   `SPC-02` / `SPC-03` · Space panel — create, and settings
   -----------------------------------------------------------------------------
   ONE PANEL AND ONE FORM (owner call 2026-09-09). Creating a space and changing
   one afterwards are the same fields — name, description, who has access — so
   this is one form opened in two modes rather than a create dialog and a separate
   access panel. It was briefly two, with settings showing only the member list;
   that made the name reachable from a `Rename` menu item and the description
   reachable from nowhere at all.

     LMSSpacePanel.create({ onDone: space => … })     `SPC-02.1`
     LMSSpacePanel.settings(spaceId, { onDone })      `SPC-03`
     LMSSpacePanel.remove(spaceId, { onDone })        the delete confirm

   It also SELF-INSTALLS the `lms:space-action` listener that `GLB-15`'s in-space
   breadcrumb dispatches, so the gear and kebab on the charcoal strip work on every
   page inside a space — `OBJ-01`, `ASM-01`, `ILT-01`, `CRS-01`, `PTH-01` — without
   any of them learning what a space is. Including the file is the integration.

   `Rename` is gone from the space kebab as a consequence: this panel renames, and
   two ways to rename one thing is one more than the number of places anybody
   looks.

   WHY IT IS A PANEL AND NOT THE DIALOG IT WAS. `createSpace()` used to be
   `LMSConfirm` with a single name field (owner call 2026-09-09 replaces it). A
   one-field dialog makes access something you go and find afterwards, on a space
   that already exists and is already visible to a default set of people — so the
   first state every space passes through is one nobody chose. Name, description
   and access in one panel means a space's access is decided before the space is.

   -----------------------------------------------------------------------------
   THE ACCESS MODEL is the Figma share panel, and deliberately so — it is the
   pattern people already know, and its constraints are the right ones:

     · a list of MEMBERS, each a person or a group, each with one permission
     · `owner` · `edit` · `view`, and nothing between them

   NO GENERAL-ACCESS SETTING (owner call 2026-09-09). It was a second, coarser
   way to say the same thing the list already says, and the two could disagree:
   "anyone at the company can view" plus a row reading "Can view" is a row that
   grants nothing, and the panel then had to explain itself. Access to a space is
   the list, and only the list — who is not on it has none.

   Two rules the editor enforces rather than explains:

   1. **Exactly one owner, and it cannot be removed or demoted.** Something has to
      be able to grant access back. The owner row has no dropdown and no remove.
   2. **A group can never be owner.** Ownership is a responsibility, and an
      audience cannot hold one — `seg_004` cannot be asked anything.

   A GROUP is an `LMS_SEGMENTS` audience — the same objects `ASG-01` assigns to
   and `DOM-122` restricts folders with. No free-text people, no ad-hoc lists: the
   same rule `L2` applies to skills.

   🚩 This is the FOURTH hand-written typeahead (`CRS-03`'s segment picker,
   `DOM-122`'s, `DOM-127`'s taxonomy search, this). `DOM-122` already recorded
   that the next one should be the extraction and this is that one — but it
   searches TWO populations at once, which none of the other three do, so it is
   written here and the extraction is recorded in §12 rather than attempted
   half-way through a change. See master reference §12.91.

   🚩 No schema. `LMS Data/schema.sql` has no space table and nothing for these
   grants — §12.90.
   ============================================================================= */

window.LMSSpacePanel = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const $ = id => document.getElementById(id);

  /* `GLB-30`'s info dot, the same markup `DOM-93` renders — a `data-tooltip` the
     shared tooltip picks up, plus the identical `aria-label` so the text reaches
     a screen reader rather than only a pointer. */
  const INFO_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  function infoDot(text) {
    if (!text) { return ''; }
    const flat = String(text).replace(/\s+/g, ' ').trim();
    return `<span class="lms-info-dot" tabindex="0" role="note"
                  aria-label="${esc(flat)}" data-tooltip="${esc(flat)}">${INFO_ICON}</span>`;
  }

  const TRASH_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 7h16M10 11v6M14 11v6"/>
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/>
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>`;

  /* A box with its lid down — archiving puts a space away, it does not destroy
     it, and the trash can beside that label would promise the wrong thing. */
  const ARCHIVE_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="4" width="18" height="4" rx="1"/>
    <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/>
    <path d="M10 12h4"/></svg>`;

  const RESTORE_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>`;

  /* `OBJ-01`'s *Copy link* chain-link, at this menu's 15px. Same action, same
     glyph — an admin who has copied an object's link should recognise this one
     without reading the label. */
  const LINK_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/>
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>`;

  /* The chip's dismiss glyph — `.lap-skill-x`'s, so the pill here and the one in
     `DOM-93`'s reuse field are the same control. */
  /* The product's search glyph — `.search-wrap` positions it inside the field on
     the right, which is where every other search box in this preview carries
     one. */
  const SEARCH_ICON = '<svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>';

  const X_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* 🚩 FOUR NAMED ROLES (owner call 2026-10-12), replacing *Can edit* / *Can
     view* / *Admin*.
     ---------------------------------------------------------------------------
     The pair said what someone could DO to the space and nothing about what
     happens to their work. These say both, and the line between the two middle
     ones is the only thing that distinguishes them: a publisher's change is
     live, a creator's waits.
     🚩 `edit` KEEPS ITS KEY. *Content Creator* is what *Can edit* always meant,
     and every record in the seed and in a saved draft holds `edit` — renaming
     the key would have left those rows pointing at an option that no longer
     exists, which `GLB-23` renders as a dropdown with nothing selected. The
     LABEL is the thing the call changed. `admin` is migrated on read instead;
     see `normaliseRole`.
     🚩 THE HINTS ARE THE SPEC, not a gloss on it — they are the only place in
     the product that says what a role can do, so they are written to be read
     once, in a dropdown, while choosing. Each names its own ceiling in the same
     position, so the four read as a ladder rather than four paragraphs. */
  const ROLES = [
    { value: 'owner',   label: 'Owner',
      hint: 'Full control, including space settings and who holds each role.' },
    { value: 'publish', label: 'Content Publisher',
      hint: 'Creates and publishes content, and approves what creators submit.' },
    { value: 'edit',    label: 'Content Creator',
      hint: 'Creates and edits content. Changes go live once a publisher approves them.' },
    { value: 'view',    label: 'View only',
      hint: 'Sees everything. Changes nothing.' },
  ];

  /* 🚩 `admin` IS GONE AND ITS HOLDERS BECOME OWNERS (2026-10-12). It existed to
     be a grantable owner without the word — and the four roles make *Space
     Owner* grantable outright, so the workaround has nothing left to work
     around. Mapped on READ rather than migrated in the store: a saved draft or a
     seeded record written before today still says `admin`, and a value with no
     matching option renders as an empty dropdown. Anything unrecognised falls to
     `view`, because a member whose permission cannot be read should hold the
     least of them, never the most. */
  const ROLE_VALUES = ROLES.map(r => r.value);
  const normaliseRole = r => (r === 'admin' ? 'owner'
    : ROLE_VALUES.indexOf(r) >= 0 ? r : 'view');

  /* 🚩 OWNER IS A ROLE YOU CAN GIVE, AND GIVING IT IS A TRANSFER (owner call
     2026-10-06: *"add a option of owner here"*).
     ---------------------------------------------------------------------------
     The panel holds EXACTLY ONE owner and is built around that: the owner's row
     has no dropdown and no remove, because something has to be able to grant
     access back. Adding *Owner* as an ordinary choice would have produced two of
     them, both un-removable, with no way to demote either — so picking it moves
     the role rather than copying it, and the previous owner lands on `edit`
     rather than losing the space they just handed over.
     🚩 PEOPLE ONLY. A user segment cannot own a space: the owner is the one
     person who can let anyone else in, and "the Sales segment can let people in"
     names no one who can be asked. So the row is built per member rather than
     from one shared list. */
  /* 🚩 THE GRANTABLE ROLE IS *Admin*; *Owner* IS THE CREATOR'S AND NOBODY
     ELSE'S (owner call 2026-10-06: *"make this admin, owner remains as it"*).
     ---------------------------------------------------------------------------
     The dropdown briefly offered *Owner* itself, which made the word mean two
     things in one column: the person who MADE the space — permanent, never
     editable — and anyone since handed the same powers. One of those is a fact
     about the record and the other is a permission, and a reader cannot tell
     them apart when both rows say *Owner*. So the grant has its own word, and
     the creator's label stays what it has always been.
     🚩 PEOPLE ONLY, unchanged: a user segment cannot be an admin of a space
     for the same reason it could not own one — *"the Sales segment can let
     people in"* names nobody who can be asked. */
  /* 🚩 PEOPLE ONLY, for *Owner* — unchanged in substance from the rule
     `admin` used to carry: a user segment cannot own a space, because the owner
     is who you ask to let someone in and *"the Sales segment can let people in"*
     names nobody. The other three are open to a segment; publishing and viewing
     are things a group can do, granting access is not. Expressed as a filter
     rather than a second list, so the four stay defined in exactly one place. */
  const rolesFor = m => (m.kind === 'user'
    ? ROLES
    : ROLES.filter(r => r.value !== 'owner'));

  /**
   * The member whose row is LOCKED — never editable, never removable.
   *
   * 🚩 **ONLY A `creator: true` FLAG LOCKS A ROW NOW (2026-10-21).** The
   * fallback — *the one holding `owner`* — is gone with the default-owner rule:
   * a space created from today has no owner at all until somebody assigns one,
   * and whoever they assign is a role the admin CHOSE and may change again.
   * Inferring permanence from the role would re-freeze exactly the row the
   * owner's call just made editable.
   *
   * It still reads the flag, because the SIX SEEDED SPACES AND EVERY SPACE MADE
   * BETWEEN 2026-10-06 AND TODAY carry one, and their creator's row is
   * genuinely locked — this change is not retroactive and must not quietly
   * unlock records that were written under the old rule. A space created from
   * now on has no flagged member, so nothing in it is locked.
   */
  function creatorOf(members) {
    return (members || []).find(m => m.creator) || null;
  }
  const isCreator = m => {
    const c = creatorOf(draft && draft.members);
    return !!c && c.kind === m.kind && c.id === m.id;
  };

  /** The signed-in admin. One stand-in for the whole preview — §12.36. */
  const ME = 'ins_001';

  let mounted = false;
  let cfg = null;
  let mode = null;        /* 'create' | 'settings' */
  let spaceId = null;     /* access mode only */
  let draft = null;       /* { name, description, members[] } */
  let query = '';         /* the typeahead's text — panel state, never saved */
  let touched = false;    /* has the name field been left empty ON PURPOSE */

  const people = () => window.LMS_INSTRUCTORS || [];
  const groups = () => window.LMS_SEGMENTS || [];

  const personById = id => people().find(p => p.id === id) || null;
  const groupById = id => groups().find(g => g.id === id) || null;
  const targetOf = m => (m.kind === 'group' ? groupById(m.id) : personById(m.id));

  /* ---- Mount --------------------------------------------------------------- */

  /* Body-level, once, and built here rather than in `spaces.html` — a page that
     gains this panel later should not have to remember the markup too. Same split
     `DOM-122` uses. */
  function mount() {
    if (mounted) { return; }
    mounted = true;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="csp-backdrop" id="spPanelBackdrop"></div>
      <aside class="overlay-panel lo-panel lo-panel--medium" id="spPanel"
             aria-label="Space" aria-hidden="true">
        <div class="lo-panel__head">
          ${/* 🚩 THE RECORD'S IDENTITY IS THE HEAD'S SUBTEXT (owner call
               2026-11-02: *"make this as the sebtext in the panel header and
               remove from here"*). It was the first row of the BODY — a
               `.lap-field` holding `.sp-ident`, above the Name input.
               -------------------------------------------------------------
               A panel head that reads *Settings* names the ACTION and not the
               thing, which is the gap the body row was opened to fill
               (2026-10-27). Filling it one line lower made the body's first
               scrollable row carry the one fact that must never scroll away:
               an admin who had paged down to the access list could no longer
               see WHICH space they were editing. In the head it is fixed, it
               sits with the word it qualifies, and the body starts on an
               editable field like every other panel's does.
               🚩 THE SAME `.sp-ident` COMPONENT, in a `--sub` variant — not a
               second two-weight line written for the head. The 2026-10-27 call
               (*"Space Name(Space code)", space name in bold and space code in
               book*) is the shape; the variant only steps it down to subtitle
               scale so the name does not out-weigh the 16px title above it.
               🚩 `.lo-panel__headtext` IS THE STACK the 56px head was already
               measured for — `.lo-panel__head`'s note sizes it for "a 42px
               title-and-subtitle stack", which until now nothing in this panel
               built. Create mode leaves it empty and the head stays one line. */''}
          <div class="lo-panel__headtext">
            <h2 class="lo-panel__title" id="spPanelTitle">—</h2>
            <p class="sp-ident sp-ident--sub" id="spPanelIdent" hidden></p>
          </div>
          <button class="cb-icon-btn" type="button" id="spPanelClose" aria-label="Close"
                  data-tooltip="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" id="spPanelBody"></div>
        ${/* DELETE, IN THE FOOTER, ON THE LEFT (owner call 2026-09-29: *"place
             delete space here in the left side as a link button with icon and
             remove it from the kebab menu on space"*). It was a kebab entry on
             `SPC-01`, two clicks from the record and reachable before the admin
             had seen anything the space holds; deleting a space is a decision
             made while LOOKING at what is in it, and this panel is where they are
             looking. The confirm dialog that names the contents is unchanged.

             A LINK BUTTON, not a destructive one: it sits in the same row as Save
             and a filled red button opposite a filled primary is a footer asking
             which of two commitments you meant. `--danger` colours it; the
             CONFIRM is what protects the action, which is the pattern this
             product already uses for every other irreversible thing.

             `hidden` in create mode — there is nothing to delete yet — and the
             `--spread` modifier only pushes Cancel/Save right when it is on
             screen, so the create footer is unchanged. */''}
        <div class="lo-panel__foot sp-foot">
          ${/* 🚩 ARCHIVE / DELETE / RESTORE HAVE LEFT THIS FOOTER (owner call
               2026-10-27: *"remove archive and delete space from this panel and
               move it into a kebab menu beside the settings button outside in
               the black header"*). They are `GLB-15`'s kebab now — see
               `spaceMenuItems` and the `lms:space-action` listener.
               -------------------------------------------------------------
               🚩 THIS REVERSES 2026-10-05's *"we dint need this kebab since
               delete is already there in settings panel"* — the call that
               deleted the bar's kebab BECAUSE this footer carried the verb. The
               two have swapped places rather than both existing, which is the
               half of that call that was right and is preserved: one verb, one
               door. What changed is WHICH door. A lifecycle action is something
               you do TO a space, not a setting ON it, and reaching it meant
               opening a form full of editable fields — so this footer's primary
               (*Save changes*) and its quiet destructive neighbour were
               answering two different questions from one row.
               🚩 `spaceMenuItems` carries that rule over intact: the verbs are
               still chosen from the RECORD rather than the draft (Unarchive
               when archived; otherwise Archive, joined by Delete when the space
               is empty — 2026-11-02). It is `spaceMenuItems` now. */''}
          <span class="sp-foot__spacer"></span>
          ${/* 🚩 CANCEL IS BACK, AS THE SECONDARY (owner call 2026-11-02:
               *"have 2 CTAs here 'save' as primary and 'cancel' as
               secondary"*), reversing 2026-10-06's *no Cancel on either face of
               this footer*.
               -------------------------------------------------------------
               That call was right about the MECHANICS and it is worth saying
               what has not changed: the panel is still a draft held apart from
               the record, `close()` still discards it, and the X, Escape and
               the backdrop still do exactly what this button does. Nothing is
               written until the primary is pressed.
               What it was wrong about is the PAIR. A footer holding one filled
               button is a row that only offers the commitment — the way out is
               real but it is chrome, 20px away in the opposite corner, and the
               reader has to know that leaving discards rather than saves. A
               named Cancel beside Save says so in the place the decision is
               being made, which is what every other committing footer in this
               product does.
               🚩 SECONDARY, NOT A LINK. The instruction names the variant, and
               it is the right one: this is a two-outcome footer, so the two
               outcomes are two buttons at two weights, not a button and a piece
               of text.
               🚩 IT ROUTES THROUGH `close()`, the one door every dismissal uses
               — so a confirm-on-dirty, if this panel ever grows one, still has a
               single place to live. */''}
          <button class="cf-btn cf-btn--secondary" type="button" id="spPanelCancel">Cancel</button>
          <button class="cf-btn cf-btn--primary" type="button" id="spPanelSave">Create space</button>
        </div>
      </aside>

      ${/* THE ACCESS PANEL, over the settings one. Its own aside rather than a
           swapped body, for `CRS-11`'s reason: the settings underneath keep their
           scroll position, their half-typed description and their unsaved colour,
           and coming back lands exactly where you left. No footer — every change
           in here writes to the same `draft` the moment it is made, and the only
           commit is the settings panel's own Save. A footer with its own Save
           would be a second promise about the same data. */''}
      <div class="csp-backdrop" id="spAccessBackdrop"></div>
      <aside class="overlay-panel lo-panel lo-panel--medium sp-access" id="spAccessPanel"
             aria-label="Who can access" aria-hidden="true">
        <div class="lo-panel__head">
          <button class="cb-icon-btn" type="button" id="spAccessBack" aria-label="Back"
                  data-tooltip="Back to space settings" style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <h2 class="lo-panel__title" id="spAccessTitle">Who can access</h2>
          <span style="flex:1 1 auto"></span>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" id="spAccessBody"></div>
      </aside>`;
    while (wrap.firstElementChild) { document.body.appendChild(wrap.firstElementChild); }

    $('spPanelClose').addEventListener('click', close);
    /* The same `close()` the X, the backdrop and Escape call — one door out, so
       the discard rule has one implementation (owner call 2026-11-02). */
    $('spPanelCancel').addEventListener('click', close);

    $('spPanelBackdrop').addEventListener('click', close);
    $('spPanelSave').addEventListener('click', save);
    $('spPanelBody').addEventListener('click', onClick);
    $('spPanelBody').addEventListener('input', onInput);
    $('spPanelBody').addEventListener('change', onChange);
    /* THE SAME THREE HANDLERS, because the rows in there ARE `memberRow`s —
       `data-sp-role` and `data-sp-remove` resolve identically whichever panel
       they were clicked in, and a second set of handlers is how the two lists
       would start disagreeing about what *Can view* means. */
    $('spAccessBody').addEventListener('click', onClick);
    $('spAccessBody').addEventListener('change', onChange);
    /* Repaints the LIST, never the shell — see `renderAccess`. */
    $('spAccessBody').addEventListener('input', e => {
      if (e.target.id !== 'spAccessSearch') { return; }
      accessQuery = e.target.value;
      paintAccessList();
    });
    $('spAccessBack').addEventListener('click', closeAccess);
    $('spAccessBackdrop').addEventListener('click', closeAccess);
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !mode) { return; }
      e.stopPropagation();
      /* The TOP panel first — Escape on a stack closes one layer, and closing the
         settings panel out from under an open access list would discard the
         draft the admin is in the middle of auditing. */
      if (accessOpen) { closeAccess(); return; }
      close();
    });
  }

  /* ---- Open / close -------------------------------------------------------- */

  function create(options) {
    mount();
    cfg = Object.assign({ onDone: () => {} }, options || {});
    mode = 'create';
    spaceId = null;
    query = ''; touched = false;
    /* OWNER ONLY — the state a space starts in, and the one the panel
       opens on. `ins_001` stands in for the signed-in admin; the preview has no
       session, which is why this is the one id hard-coded anywhere in the flow. */
    draft = {
      name: '', description: '',
      /* BLUE ON A NEW SPACE (owner call 2026-09-30: *"bring blue to the first and
         keep it as default selection"*), which reverses the `null` this carried
         from 2026-09-29.
         -------------------------------------------------------------------
         The argument for `null` was that `GLB-39` hashes the id when `icon` is
         unset, so an un-chosen space still gets a stable mark and the row showed
         what the card would ACTUALLY look like rather than a default nobody
         picked. True, and it had a cost the owner saw: the picker opened with no
         swatch lit at all, so a row of eight colours said nothing about which one
         you were getting. A lit default is the clearer trade — and `compliance`
         is the first swatch, so the selection reads as *the first one* rather
         than as an arbitrary pick. The hash fallback is untouched and still
         covers any space that reaches `GLB-39` without an icon. */
      icon: 'compliance',
      /* 🚩 **THE CREATOR, AS AN EDITABLE OWNER ROW** (owner call 2026-11-02:
         *"lets keep this as the default state for who has access and remove the
         'Add me' button"*). This is the THIRD reading of this field and it
         settles between the two before it:
           · 2026-10-06 — creator stamped in as a LOCKED, uneditable Owner.
           · 2026-10-21 — nobody at all, with an *Add me* link to put yourself on.
           · today — creator on the list from the start, as an ORDINARY ROW the
             admin can demote, re-role or remove like any other.
         -------------------------------------------------------------------
         What the *Add me* arrangement got wrong was the ratio: adding yourself
         is the commonest thing anybody does on this panel, and `problems()`
         will not let a space save without an Owner — so the empty default made
         the near-universal case a second click, and the rarer case (a space the
         creator does not keep access to) a single `×`. Starting with the row
         present reverses that, and costs the rare case nothing: removing a row
         is the same gesture it already was.
         🚩 WHAT IS *NOT* RESTORED is the 2026-10-06 lock. The row is editable,
         which is the whole of what the 10-21 call asked for; only the way it
         gets there has changed, from a link you press to a row that is already
         in the list. Hence no *Add me* button — if an admin removes themselves
         and wants back, the search box directly above finds them like anyone
         else, and a shortcut PAST a control is only worth its space when it
         saves the common case rather than the rare one.
         🚩 MAKING A SPACE AND BEING ABLE TO REACH IT ARE STILL TWO FACTS. The
         creator is RECORDED by `createdBy` on the record (stamped by
         `LMSSpaceStore.create`) and GRANTED by this row — §12.200's separation
         holds, and that is why a removal here leaves *Created by* intact. */
      members: [{ kind: 'user', id: ME, role: 'owner' }],
      /* `all` on a new space: content is made to be used, and a space that
         defaulted to locked would quietly make every object in it unusable
         elsewhere until somebody found this field. */
      reuse: { mode: 'all', spaceIds: [] },
    };
    show('Create a space', 'Create space');
  }

  /**
   * An archived space is read before it is edited.
   *
   * 🚩 THE RULE WAS `SPC-01`'s AND IS THE MODULE'S NOW (owner call 2026-10-28:
   * *"for a archived space, settings should first trigger the unarchive popup
   * that we built before opening settings panel"*).
   * ---------------------------------------------------------------------------
   * `SPC-01` has had this since 2026-10-26 (*"when user clicks on settings for
   * an archived space, user should get a popup to say 'unarchive to edit
   * settings'"*) and it lived in `spaces.js` as a private `openSettings`
   * wrapper — which is why the IN-SPACE strip's gear walked straight past it:
   * that button calls `LMSSpacePanel.settings` directly, as do the card gear
   * and the access column. A rule enforced by one of four callers is not a
   * rule. It sits on the entry point now, so every door obeys it and a fifth
   * caller inherits it without knowing it exists.
   *
   * 🚩 THE DIALOG CARRIES THE VERB, it does not only name it — the reasoning
   * `SPC-01` wrote and this inherits. A dialog that tells you what to do and
   * leaves you to find the control is a dead end, and here it would be a real
   * one. *Unarchive* restores and then RESUMES whatever was asked for, which
   * is what makes the sentence true: `settings` resumes into settings and
   * `access` into access, rather than both landing on the same panel because
   * one of them is implemented through the other.
   *
   * 🚩 WITHOUT `GLB-11` IT LETS THE PANEL THROUGH rather than blocking with no
   * way forward — stranding every archived space is worse than editing one.
   * Every page that loads this module loads `lms-confirm.js` today, so it is a
   * guard against a future page rather than a live path.
   *
   * @returns {boolean} true when the dialog took over and the caller must stop.
   */
  function gateArchived(id, options, resume) {
    const s = LMSSpaceStore.get(id);
    if (!s || !s.archived || !window.LMSConfirm) { return false; }
    const done = (options && typeof options.onDone === 'function') ? options.onDone : () => {};
    LMSConfirm.open({
      title: 'Unarchive to Edit Settings',
      body: `“${esc(s.name)}” is archived, so its name, access and reuse rule are read-only. `
          + 'Unarchive it to make changes — nothing inside it has been deleted, and it '
          + 'returns to the list exactly as it was.',
      confirmLabel: 'Unarchive',
      /* The host's own `onDone` fires FIRST so the list or the strip behind the
         dialog is repainted before the panel covers it — a space that is no
         longer archived must not still read *Archived* underneath. */
      onConfirm: () => restore(id, { onDone: space => { done(space); resume(); } }),
    });
    return true;
  }

  function settings(id, options) {
    if (gateArchived(id, options, () => settings(id, options))) { return; }
    mount();
    const s = LMSSpaceStore.get(id);
    if (!s) { return; }
    cfg = Object.assign({ onDone: () => {} }, options || {});
    mode = 'settings';
    spaceId = id;
    query = ''; touched = false;
    const a = s.access || {};
    draft = {
      name: s.name, description: s.description || '',
      /* What the card is showing, picked or hashed — see `keyOf`. The swatch row
         has to light the current one even for a space nobody has chosen for. */
      icon: window.LMSSpaceMark ? LMSSpaceMark.keyOf(s) : null,
      /* COPIED, not referenced — Cancel has to mean cancel, and the store hands
         back live seed objects. The copy is also where `admin` becomes `owner`
         and anything unreadable becomes `view` — see `normaliseRole`. Done on the
         way IN so every later reader (both member lists, `save`, the role
         handler) sees one vocabulary and none of them has to know there was
         another. */
      members: (a.members || []).map(m =>
        Object.assign({}, m, { role: normaliseRole(m.role) })),
      /* Normalised by the store, so a space that predates the field opens on
         `all` — which is what it has been behaving as. */
      reuse: LMSSpaceStore.reuseOf(s),
    };
    /* 🚩 *Save*, NOT *Save changes* (owner call 2026-11-02: *"Make this 'Save'
       instead of save changes"*). The footer is a PAIR now, and that is what
       changed the reading: opposite a named Cancel, *changes* is the word
       answering a question Cancel has already asked — the two buttons together
       say commit-or-discard, so the primary only has to name the commit. */
    show('Settings', 'Save');
  }

  function show(title, saveLabel) {
    $('spPanelTitle').textContent = title;
    $('spPanelSave').textContent = saveLabel;
    /* 🚩 THE HEAD'S SUBTEXT, SETTINGS ONLY (owner call 2026-11-02). In create
       the space does not exist yet — `LMSSpaceStore.create` mints the code at
       birth — so the line would either sit empty or quote a number a cancelled
       create would burn. `hidden` rather than blanked, so the head collapses to
       one line instead of reserving an empty one.
       🚩 THE RECORD'S NAME, NOT `draft.name`, and written ONCE on open rather
       than on every `render()`: the input below is what edits the name, and a
       head that re-typed itself on each keystroke would make the identity of
       the thing being edited move while it was being edited. It follows on
       save, with everything else. */
    const ident = $('spPanelIdent');
    const rec = mode === 'settings' && window.LMSSpaceStore
      ? (LMSSpaceStore.get(spaceId) || null) : null;
    if (rec) {
      ident.innerHTML = `<span class="sp-ident__name">${esc(rec.name || '')}</span>`
        + `<span class="sp-ident__code">(${esc(LMSSpaceStore.codeOf(rec))})</span>`;
      ident.hidden = false;
    } else {
      ident.textContent = '';
      ident.hidden = true;
    }
    /* Settings only — `mode` is the one thing that decides it, and reading it
       here rather than at both call sites means a third mode cannot forget. */
    /* The footer is one primary in both modes now that the lifecycle verb has
       moved to `GLB-15`'s kebab, so there is nothing left to spread apart. */
    render();
    $('spPanelBackdrop').classList.add('is-open');
    $('spPanel').classList.add('is-open');
    $('spPanel').setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      const first = $('spName');
      if (first) { first.focus(); }
    });
  }

  function close() {
    if (!mode) { return; }
    /* The stack goes with it. `draft` is about to be null and the access panel
       renders off it, so leaving it open would be a panel over a closed one with
       nothing behind its next repaint. */
    closeAccess();
    mode = null; spaceId = null; draft = null; query = '';
    $('spPanelBackdrop').classList.remove('is-open');
    $('spPanel').classList.remove('is-open');
    $('spPanel').setAttribute('aria-hidden', 'true');
  }

  /* ---- Render -------------------------------------------------------------- */

  /* WHICH VERB THE LIFECYCLE SLOT OFFERS. Three states and one entry, because
     they are one slot — *what you do to this space when you are finished with
     it* — and three items would make the admin choose between verbs two of
     which are never available at once.

     🚩 MOVED OUT OF THE PANEL FOOTER AND INTO `GLB-15`'s KEBAB (2026-10-27),
     and the RULE came with it unchanged — which is the whole reason it is a
     function and was never a fixed label. Built on open rather than repainted
     on every render: a menu is read at the moment it opens, so *when* the
     contents are counted is exactly *when the menu is asked for*, where the
     footer had to be repainted because it was permanently on screen while the
     contents changed underneath it. */
  function spaceMenuItems(id) {
    const out = [];
    /* 🚩 THE RECORD, NOT `draft`. `draft` carries the four things this panel
       EDITS — name, description, icon, members — and none of the id arrays a
       count is taken from, so `counts(draft)` reported every space as empty and
       the footer offered Delete on a space holding twenty objects. The contents
       are not editable here, so reading them from the store is also the only
       place they are true. */
    const rec = window.LMSSpaceStore && LMSSpaceStore.get(id);
    if (!rec) { return out; }
    /* 🚩 COPY LINK IS FIRST AND IT IS ON BOTH BRANCHES (owner call 2026-10-27).
       -------------------------------------------------------------------------
       First because it is the only entry here that does not change the space:
       the lifecycle verb below is a decision, this is a way of pointing someone
       at what is already on screen, and putting the harmless one under the
       consequential one makes the admin read past Archive to reach it. The
       separator is the same division `OBJ-01`'s kebab draws between its
       Copy link group and its Lifecycle group.

       On the ARCHIVED branch too, because archiving takes a space off a list and
       does not make its id invalid (see `get`) — the link still opens, and
       *here is the archived space I am asking you about* is exactly the message
       somebody needs to send. A menu that hid it there would be withholding the
       address of a page the admin is standing on. */
    out.push({ key: 'space-copy-link', label: 'Copy link', icon: LINK_ICON });
    out.push({ separator: true });
    if (rec.archived) {
      /* 🚩 *UNARCHIVE*, NOT *RESTORE* (owner call 2026-10-27: *"we dont call it
         restore on our platform"*). `SPC-01`'s row kebab has said **Unarchive**
         since it was built, so this footer was the only surface using the other
         word for the same transition — and *Restore* carries a second meaning
         here anyway (a VERSION is restored, from `GLB-14`). One verb per act. */
      out.push({ key: 'space-restore', label: 'Unarchive space', icon: RESTORE_ICON });
      return out;
    }
    const c = LMSSpaceStore.counts(rec);
    const empty = !(c.objects + c.assessments + c.ilts + c.courses + c.paths);
    /* 🚩 NEITHER ENTRY IS RED (owner call 2026-10-27: *"delete space text should
       not be in red"*, correcting the `danger` this shipped with for an hour).
       -------------------------------------------------------------------------
       It is the 2026-09-30 call again, in its new home: *"this should not be
       red, keep it as SDS link button in black or grey"*. The rule that call
       set is about WHEN the colour is spent, not about which control spends it
       — red marks the moment a destructive thing is actually being asked for,
       and `GLB-19`'s confirm already draws that way. A resting menu entry has
       not asked for anything yet; it is a list of what this space can be put
       through, and one line of it shouting turns the menu into a warning about
       itself. The trash GLYPH carries the weight, which is the same division
       the footer button kept before this moved. */
    /* 🚩 AN EMPTY SPACE GETS BOTH VERBS (owner call 2026-11-02: *"empty spaces
       will also have options to archive, so have 2 options for empty spaces —
       archive space, delete space"*).
       -------------------------------------------------------------------------
       The 2026-10-05 rule was *Delete only when empty, Archive otherwise*, and
       it read the contents as though they decided the ADMIN'S INTENT. They do
       not — they decide what is SAFE. A full space cannot be deleted because
       deleting a container must not destroy records that outlive it; nothing
       about that says an empty space must not be archived. And archiving an
       empty one is a real thing to want: a space emptied out at the end of a
       programme is exactly the one you want off the list but still resolvable,
       with its access list and its name intact, in case the programme comes
       back. Forcing Delete there was offering the irreversible verb as the only
       way to tidy up.

       So: EMPTINESS NOW GATES DELETE ONLY. Archive is always available; Delete
       appears when there is nothing to lose. The pair is the whole menu's
       argument — two ways to take a space off the list, one of them undoable.

       ARCHIVE FIRST, DELETE LAST, and the order is the same one `OBJ-01`'s
       kebab uses: the reversible verb above the one that ends the record. The
       destructive entry is the floor of the menu so it cannot be reached by
       overshooting something else. Both keep the trash/box glyph and neither is
       red — see the note above, which is unchanged by this. */
    out.push({ key: 'space-archive', label: 'Archive space', icon: ARCHIVE_ICON });
    if (empty) { out.push({ key: 'space-delete', label: 'Delete space', icon: TRASH_ICON }); }
    return out;
  }

  /* ---- The access panel ---------------------------------------------------- */

  let accessOpen = false;
  let accessQuery = '';

  /* 🚩 ONLY PAST TEN NAMES (owner call 2026-10-05: *"have a icon search in this
     panel above the list to search people in this list, only if it is more than
     10 names"*). Six or eight rows are read, not searched, and a box over them
     is a control costing a line to answer a question nobody has. Deliberately
     higher than `ROLL_AT`: five is when a list stops fitting a settings panel,
     ten is when a list stops being scannable. */
  const SEARCH_AT = 10;

  function openAccess() {
    accessOpen = true;
    accessQuery = '';
    /* 🚩 THE CLASSES GO ON BEFORE THE RENDER (2026-10-21), and the order is not
       cosmetic. `renderAccess` can decide to CLOSE — it does, whenever the list
       has dropped to `ROLL_AT` or fewer (its own rule, see the note there) — and
       `closeAccess` removes classes. Rendering first meant that decision was
       taken against a panel that was not open yet: it cleared nothing, set
       `accessOpen = false`, and then these three lines opened the panel anyway.
       The result was an open panel with an empty body and a module that believed
       it was shut — every later `render()` returned at `if (!accessOpen)`.
       It had been unreachable while the only caller was the *see all* link
       inside the settings panel, which is only drawn above `ROLL_AT`; opening
       the panel from `SPC-01`'s listing is what made a small space reach it. */
    $('spAccessBackdrop').classList.add('is-open');
    $('spAccessPanel').classList.add('is-open');
    $('spAccessPanel').setAttribute('aria-hidden', 'false');
    renderAccess();
    /* The panel may have closed itself on that render — do not pull focus into
       something that is no longer on screen. */
    if (accessOpen) { $('spAccessBack').focus({ preventScroll: true }); }
  }

  function closeAccess() {
    accessOpen = false;
    $('spAccessBackdrop').classList.remove('is-open');
    $('spAccessPanel').classList.remove('is-open');
    $('spAccessPanel').setAttribute('aria-hidden', 'true');
  }

  /* 🚩 THE LAST REMOVAL CLOSES IT. Taking people out until five are left leaves
     a panel showing a list the settings panel is about to draw inline anyway,
     and a *Back* that returns to the same rows — so it hands control back rather
     than becoming a second copy of what is behind it. */
  function renderAccess() {
    if (!accessOpen) { return; }
    if (draft.members.length <= ROLL_AT) { closeAccess(); return; }
    /* 🚩 THE COUNT IS A BADGE, not a `· 6` (owner call 2026-10-05: *"use sds
       number badge for number"*). Same call `ILT-02`'s Sessions heading took on
       2026-09-23, and the same reasoning: a middot joins two things of equal
       weight, and these are not — the heading names the panel and the number is
       a fact about what is in it. `sds-badge--neutral --compact` is the
       registered grey one, used as-is.
       `innerHTML`, so the number has to be a number: `draft.members.length` is
       an array length and cannot carry markup, which is why it goes in without
       escaping and nothing else here does. */
    $('spAccessTitle').innerHTML =
      `Who can access <span class="sds-badge sds-badge--neutral sds-badge--compact"
        >${draft.members.length}</span>`;
    /* 🚩 THE SHELL IS REBUILT ONLY WHEN IT HAS TO BE. `render()` calls through
       here on every role change and every removal, and this panel is the one
       place in the component holding a text field somebody may be mid-word in —
       rewriting the body would take the caret with it. So the search box is
       built when its PRESENCE changes (crossing `SEARCH_AT` by removing people)
       and left alone otherwise; the list repaints on its own below.

       🚩 NO NOTE above it (owner call 2026-10-05: *"remove this text from
       here"*). It read *Everyone with access to this space. Add people from
       Space settings.* — written on the theory that an absent search box reads
       as a missing feature. It does not: the panel is titled *Who can access*,
       it was reached by a row saying *can access*, and the way back to where you
       add people is the arrow beside the title. A sentence explaining the
       absence of a control is one every visit pays for to answer a question only
       the first visit asks. */
    const want = draft.members.length > SEARCH_AT;
    const have = !!$('spAccessSearch');
    /* 🚩 ...AND ONCE WHEN IT IS EMPTY. `want !== have` alone is a change test on
       a body that starts with nothing in it, so the first open of a space with
       6–10 members (above `ROLL_AT`, below `SEARCH_AT`) asked for no search box,
       found no search box, built nothing, and `paintAccessList()` returned on a
       missing host — an empty panel under a correct title and count. The list
       wrapper is the thing that must exist either way, so its absence is the
       second reason to build. */
    const built = !!$('spAccessPanel').querySelector('[data-sp-access-list]');
    if (want !== have || !built) {
      $('spAccessBody').innerHTML = `
        ${want ? `
          <div class="search-wrap search-wrap--always sp-access__search">
            <input class="sds-input" id="spAccessSearch" type="search"
                   placeholder="Search this list" aria-label="Search people with access"
                   autocomplete="off" value="${esc(accessQuery)}">
            ${SEARCH_ICON}
          </div>` : ''}
        <div class="sp-members" data-sp-access-list></div>`;
      if (!want) { accessQuery = ''; }
    }
    paintAccessList();
  }

  const accessMatches = () => {
    const q = accessQuery.trim().toLowerCase();
    if (!q) { return draft.members; }
    return draft.members.filter(m => {
      const t = targetOf(m);
      return t && t.name.toLowerCase().includes(q);
    });
  };

  /** The rows only — safe to call while the search field has focus. */
  function paintAccessList() {
    const host = $('spAccessPanel').querySelector('[data-sp-access-list]');
    if (!host) { return; }
    const list = accessMatches();
    host.innerHTML = list.length
      ? list.map(memberRow).join('')
      : '<p class="sp-access__none">Nobody on this list matches that name.</p>';
  }

  function render() {
    /* 🚩 BOTH LISTS, ALWAYS. A role change or a removal fires in whichever panel
       is on top and then repaints THIS body — so without the second call the
       access panel would keep showing the role it had before the dropdown that
       changed it, which is the one place in this component where two views of
       one array exist. */
    renderAccess();
    const taken = new Set(draft.members.map(m => `${m.kind}:${m.id}`));
    const q = query.trim().toLowerCase();

    /* ONE query over TWO populations. People and audiences are both "who", and
       an admin adding access does not know in advance which of the two the name
       they have in mind is — so they type it and the menu sorts that out.
       People first: a name is the more specific match, and a group that happens
       to contain the word should not sit above the person you meant. */
    const hits = !q ? [] : []
      .concat(people()
        .filter(p => !taken.has(`user:${p.id}`) && p.name.toLowerCase().includes(q))
        .map(p => ({ kind: 'user', id: p.id, target: p })))
      .concat(groups()
        .filter(g => !taken.has(`group:${g.id}`)
          && (g.name.toLowerCase().includes(q) || (g.definition || '').toLowerCase().includes(q)))
        .map(g => ({ kind: 'group', id: g.id, target: g })))
      .slice(0, 8);

    $('spPanelBody').innerHTML = `
      ${/* 🚩 THE BANNER LEADS THE PANEL, and only after a press (`touched`).
           Nothing is red before the admin has asked to save — the same rule
           `CRS-03`'s `shownError` enforces and for the same reason: a form that
           reds itself on open is flagging a space for being new. */''}
      ${touched && problems().length ? alertHtml(problems()) : ''}

      ${/* THE SPACE'S IDENTITY HAS LEFT THE BODY (owner call 2026-11-02: *"make
           this as the sebtext in the panel header and remove from here"*) — it
           is `.lo-panel__headtext`'s second line now, written by `show()`.
           The 2026-10-27 call that put it here is NOT reversed: the heading
           still reads *Settings* and the record is still named beside it, in
           two weights on one line. Only the altitude changed, and for the one
           reason the body placement could not answer — the body scrolls, so the
           fact that says WHICH space you are editing disappeared the moment you
           paged down to the access list. */''}


      ${/* NAME AND DESCRIPTION IN BOTH MODES. They are the space's own facts, and
           a settings panel that could not reach them left renaming to a menu item
           and the description to nothing at all. */''}
      <div class="lap-field">
        <label class="lap-field__label" for="spName">Name<span class="cb-req">*</span></label>
        <input class="sds-input" id="spName" type="text" autocomplete="off" maxlength="80"
               value="${esc(draft.name)}" placeholder="Compliance and Risk">
        ${touched && !draft.name.trim()
          ? '<p class="sp-err">A space needs a name.</p>' : ''}
      </div>

      ${/* Optional, and it says so. A space's description is what tells the next
           admin whether their new course belongs in here — worth asking for at
           the moment the space is made, not worth blocking on. */''}
      <div class="lap-field">
        <label class="lap-field__label" for="spDesc">Description</label>
        <textarea class="sds-input sp-textarea" id="spDesc" rows="3" maxlength="240"
                  placeholder="What belongs in this space?">${esc(draft.description)}</textarea>
      </div>

      ${/* THE COLOUR (owner call 2026-09-29: *"add a simple color selector here
           for spaces. with simple color circles, we will need 6-7 options only"*).
           -------------------------------------------------------------------
           `GLB-39`'s OWN EIGHT, not a new palette. The mark module already picks
           a colour per space — it hashes the id when nobody has chosen — and
           `SPC-01`'s folder cards tint their tab and their wash from the same
           token. A second list of colours here would be two answers to "what
           colour is this space", and the card would follow whichever one the
           renderer happened to read.

           🚩 EIGHT, not the six or seven asked for. They are the tiles that
           already exist, and dropping one would leave the spaces currently hashed
           onto it showing a colour the picker cannot set or clear. Say the word
           and it is one line in `LMSSpaceMark` — but it has to come out of the
           palette, not out of the picker.

           EACH COLOUR CARRIES A GLYPH. That is the model `GLB-39` was built on
           (a storefront for operations, a shield for compliance), so choosing
           vermillion also chooses the storefront. The circles are plain colour as
           asked, and each one's `title` names the pair so the link is
           discoverable rather than a surprise on save. */''}
      ${!window.LMSSpaceMark ? '' : `
      <div class="lap-field">
        <label class="lap-field__label">Colour</label>
        <div class="sp-swatches" role="radiogroup" aria-label="Space colour">
          ${LMSSpaceMark.swatches().map(sw => `
            <button class="sp-swatch${sw.key === draft.icon ? ' is-on' : ''}" type="button"
                    role="radio" aria-checked="${sw.key === draft.icon}"
                    data-sp-icon="${esc(sw.key)}"
                    style="--sp-swatch: var(${sw.token});"
                    data-tooltip="${esc(sw.colour)} · ${esc(sw.key)}"
                    aria-label="${esc(sw.key)}"></button>`).join('')}
        </div>
      </div>`}

      ${/* ---- Access ---------------------------------------------------------
           The same editor in both modes. In create it is the second half of the
           form; in access it is the whole panel. */''}
      ${/* A RULE, splitting the panel in two (owner call 2026-09-30: *"add a
           divider above the who can access field to divide them into
           identification and access"*).
           -------------------------------------------------------------------
           The panel is two different questions — what this space IS (name,
           description, colour) and who may touch it — and above a certain length
           a flat column of fields stops saying where one ends. One line, not two
           headings: the fields below it already say *Who has access* and *Where
           this space's content can be used*, so a second label above them would
           be the panel naming the same thing twice.

           🚩 The opposite call was made on `CRS-03`'s settings on 2026-09-28
           (*"remove dividers between sections"*), and both are right. There the
           sections carry their own headings and a rule under each one drew a box
           round something already named; here there is no heading to divide, so
           the rule IS the division. */''}
      <div class="sp-rule" role="presentation"></div>
      ${/* ---- Reuse: the tier above every object in this space ---------------
           Owner call 2026-09-09: *"define if the objects inside this space can be
           reusable by other spaces or only this space"*. The same three modes an
           object has, set once here.

           A DEFAULT, not a lock, because `L5` is locked: three-tier inheritance,
           every overrideable field showing where its value came from and
           resettable one tier up. An object opens reading "Inherited from
           <space>" and may still set its own.

           🚩 MOVED ABOVE THE ACCESS LIST (owner call 2026-10-21: *"place this
           above the who can access field"*), reversing the 2026-09-09 placement
           — which read *under the access list: who can reach the space is what
           people come here to answer; what its contents may be reused for is set
           once and left*. That was true of the panel as a LIST of fields and
           false of the panel as a PAGE: the access editor grows with the space,
           and on a well-shared one it is a search box plus eight rows, so a
           single dropdown underneath it is below the fold on exactly the spaces
           an admin is most likely to be auditing. A field that is *set once and
           left* is one nobody scrolls to find — which is an argument for putting
           it where it will be SEEN, not for putting it last.
           It also reads better as a pair with the rule above: this field and the
           access list are both ACCESS questions — who may reach the space, and
           where its content may travel — so the division the rule draws is still
           identity above, access below. */''}
      <div class="lap-field">
        ${/* NOT "Reuse" (owner call 2026-09-09: *"reuse is not very clear"*). One
             word naming a concept the admin has to already hold — it said neither
             what is being reused nor by whom. The label asks the question the
             radios answer, in the order the sentence runs: WHERE can THIS SPACE'S
             CONTENT be USED. Each option then finishes it. */''}
        ${/* The rule moved into the dot beside the heading (owner call
             2026-09-09). It explains how the field BEHAVES — that it is a default
             and an object may override it — which is worth having and is not
             worth a line of prose above every visit. */''}
        <span class="lap-field__label sp-section">Where this space&rsquo;s content can be used${
          infoDot('Applies to every learning object in this space. An object can override it in its own settings.')}</span>
        ${/* A dropdown, matching the object's — see `DOM-93`'s reuse field for
             why, and so the two levels read as one control asked twice. */''}
        ${/* HALF WIDTH (owner call 2026-09-09). The values are three short
             phrases, so a control stretched to the panel's full 760 put "Any
             space" at one end and its chevron at the other with 600px of nothing
             between them. Half is also the measure the panel's other dropdowns
             already sit at, so the column lines up. */''}
        <div class="sp-half">${LMSDropdown.html({
          value: draft.reuse.mode,
          options: ['all', 'selected', 'none'].map(v => ({ value: v, label: REUSE_COPY[v][0] })),
          /* No empty row: reuse always has a value — its own or the one it
             inherits — so "Select" would offer to un-answer it. */
          placeholder: false,
          attrs: 'data-sp-reuse',
          ariaLabel: "Where this space's content can be used",
        })}</div>
        ${/* NO explanation under the control (owner call 2026-09-09). It restated
             the option you had just picked — "Only certain spaces" followed by
             "…and in the spaces you name below", with the picker for those spaces
             directly beneath it. The field's own hint above already frames the
             whole thing. */''}
        ${draft.reuse.mode === 'selected' ? reusePickerHtml() : ''}
      </div>

      <div class="lap-field">
        ${/* A SECTION heading, not a field label (owner call 2026-09-09). Name and
             Description are single controls with a caption each; these two are
             blocks — a member list, a mode plus a picker — and at 12px they read
             as another caption rather than as the start of something. */''}
        ${/* 🚩 REQUIRED, AND IT SAYS SO (owner call 2026-11-02: *"this should
             have the mandatory astriks mark like name field"*). `problems()`
             has refused to save a space without an Owner since 2026-10-21, so
             the field was already mandatory — the asterisk only stops that
             being a thing you discover from an error banner. The same `.cb-req`
             mark the Name label carries, because they are the same promise.
             🚩 THE ASTERISK IS ABOUT THE *OWNER*, NOT ABOUT A HEAD COUNT. The
             rule is "at least one Owner", which is narrower than "at least one
             person" — a space with four viewers and nobody who can change it is
             still blocked. The banner row is where that precision lives; the
             mark here says only *this field cannot be left as it is*, which is
             what an asterisk means everywhere else in the product. */''}
        <label class="lap-field__label sp-section" for="spMemberSearch">Who has access<span class="cb-req">*</span></label>
        <div class="cb-typeahead sp-pick">
          <input class="sds-input" id="spMemberSearch" type="text" autocomplete="off"
                 role="combobox" aria-expanded="${hits.length ? 'true' : 'false'}"
                 aria-controls="spMemberList" value="${esc(query)}"
                 ${/* 🚩 *user segments*, NOT *groups* (owner call 2026-10-06).
                      §11's word for an audience is SEGMENT — `CRS-11`'s filter
                      calls it *User segment*, `CAT-01`'s audience field reads
                      the same list — and this panel was the one surface still
                      calling them groups. One population, one name, or an admin
                      has to work out that the groups here are the segments
                      there. */''}
                 placeholder="Add people or User Assignments">
          <div class="lo-add-menu cb-typeahead__menu" id="spMemberList" ${hits.length ? '' : 'hidden'}>
            ${/* 🚩 A FACE OR A GROUP MARK ON EVERY HIT (owner call 2026-10-21:
                 *"show avatar or user group icon in the search dropdown as well
                 to make identification clearer"*).
                 -----------------------------------------------------------
                 The list below has carried one since it was built; the dropdown
                 was a column of names and subtitles, where *Branch Operations —
                 India* and a person called *Branch* are told apart only by
                 reading the second line. The same two marks, so a row looks
                 identical before and after it is picked — which is the whole
                 point of putting one here: what you choose is what you get.

                 🚩 AND THE INFO DOT CAME OFF THESE ROWS (owner call, same pass:
                 *"remove this info tooltip only from search dropdown, have it
                 in the list though"*). It carries a segment's DEFINITION, which
                 is a thing you check about an audience you have already chosen —
                 and in a dropdown it is a hover target inside a row whose whole
                 job is to be clicked, one pixel from the click that adds it. In
                 the list it stays, where the row is a record rather than a
                 choice. `subFor` already prints the headcount here, which is the
                 half that helps you PICK. */''}
            ${hits.map(h => `
              <button class="lo-add-item lo-add-item--who" type="button"
                      data-sp-add="${esc(h.kind)}:${esc(h.id)}">
                ${h.kind === 'group' ? groupMark() : avatar(h.target)}
                <span>
                  <span class="lo-add-item__label"><span class="lo-add-item__labeltext">${
                    esc(h.target.name)}</span></span>
                  <span class="lo-add-item__sub">${subFor(h)}</span>
                </span>
              </button>`).join('')}
          </div>
          ${q && !hits.length
            ? '<p class="sp-nohit">No person or User Assignment matches that name.</p>' : ''}
        </div>
        ${/* 🚩 NO *ADD ME* LINK (owner call 2026-11-02: *"remove the 'Add me'
             button. We dont need the 'Add me' button anymore, if user wants to
             add himself after he has removed himslef, he can search himself and
             add"*).
             ---------------------------------------------------------------
             The link existed as the other half of the empty default: with
             nobody on the list, the creator adding themselves was the first
             thing anybody did, so a shortcut PAST the search box earned its
             line. `create()` now seeds that row instead — so the shortcut's
             whole job is done before the panel opens, and what is left is a
             control for the one case it was never for: getting BACK on a list
             you deliberately took yourself off. That case is rare, it is
             already served by the search box directly above, and a link that
             only appears after you remove yourself reads as the form arguing
             with the removal. Searching your own name is a lookup a form should
             not make you do — which is why the row is there from the start, not
             why there is a second control to avoid it. */''}

        ${/* 🚩 NO BOX WHEN THERE IS NOBODY IN IT (owner call 2026-10-21:
             *"remove this divider"*).
             ---------------------------------------------------------------
             `.sp-members` is a BORDERED CONTAINER (owner call 2026-09-30 — the
             rows were hairlines bleeding into the fields either side, and the
             border makes the access list one object). With no rows it collapses
             to zero height and renders as a 1px line across the panel: a
             divider nobody asked for, under a link, separating nothing from
             nothing.

             🚩 THE STATE ONLY BECAME REACHABLE TODAY. Until the default owner
             was dropped a few hours ago, every space had at least the creator's
             row, so the container was never empty and the border was never
             alone. Omitting the element is better than hiding it with CSS:
             `:empty` would not match anyway (the template leaves whitespace text
             nodes inside), and a `:has()` guard would be a rule explaining a box
             that should simply not be there. */''}
        ${draft.members.length ? `
          <div class="sp-members">
            ${draft.members.length > ROLL_AT
              ? draft.members.slice(0, SHOW_FIRST).map(memberRow).join('')
                + rollRow(draft.members.slice(SHOW_FIRST), draft.members.length)
              : draft.members.map(memberRow).join('')}
          </div>` : ''}
      </div>`;

    /* 🚩 NEVER DISABLED (owner call 2026-10-21, and §16's standing rule since
       2026-10-01: *a button stays live and answers when the action cannot
       proceed*).
       -----------------------------------------------------------------------
       A disabled primary is a refusal with no reason attached: it states that
       something is wrong without saying what, it fires no hover so its own
       tooltip cannot explain it either, and on this panel the missing thing was
       usually scrolled past. Pressing it is how the admin ASKS what is wrong —
       `save()` validates, paints the banner and takes them to the first row. */
    $('spPanelSave').disabled = false;
  }

  /* =========================================================================
     WHAT A SPACE CANNOT BE SAVED WITHOUT (owner call 2026-10-21)
     -------------------------------------------------------------------------
     *"do not keep a disabled button, keep it always enabled and if user clicks
     on it use the alert banner error pattern in the panel for mandatory fields.
     Adding atleast 1 owner to space is mandatory."*

     🚩 **AN OWNER IS NOW MANDATORY, WHICH CLOSES §12.201.** Dropping the default
     owner this morning made it possible to save a space nobody could reach, and
     §12.201 recorded that the guarantee had gone with no replacement. This is
     the replacement, and it is the better one: the old rule MADE you the owner,
     this one makes you CHOOSE one. A space still cannot end up orphaned, and
     who holds it is now a decision somebody took rather than a side effect of
     who happened to press Create.

     🚩 THE RULES ARE A LIST, NOT A BOOLEAN, because the banner names them. A
     single *this form is invalid* tells an admin to go hunting across six
     fields; `key` is what the banner's row scrolls to and focuses.
     ===================================================================== */
  function problems() {
    const out = [];
    if (!draft.name.trim()) {
      out.push({ key: 'spName', label: 'Name', message: 'A space needs a name.' });
    }
    /* 🚩 THE REUSE LIST IS A BANNER ROW TOO (owner call 2026-10-27: *"this
       should also show up in the error banner"*). It was field-level only,
       which left the banner counting *1 field needs attention* over a form
       holding two — and the banner is the one thing on this panel that answers
       *why did the button I pressed do nothing*, so an omission there is the
       omission that matters. Both surfaces read this list now; neither has its
       own copy of the rule.
       In DECLARATION ORDER, not severity order: the rows are a map of the form,
       and a reader following them top to bottom should be walking down the
       panel rather than around it. */
    if (draft.reuse.mode === 'selected' && !draft.reuse.spaceIds.length) {
      out.push({ key: 'spReusePick',
                 label: 'Where this space\u2019s content can be used',
                 message: 'Name at least one space, or choose This space only.' });
    }
    /* 🚩 OWNER, NOT *anybody*. A space with four viewers and no owner is still a
       space nobody can change — including nobody who can grant the access that
       would fix it. The role that matters is the one that can let people in. */
    if (!draft.members.some(m => m.role === 'owner')) {
      out.push({ key: 'spMemberSearch', label: 'Who has access',
                 message: 'A space needs at least one Owner.' });
    }
    return out;
  }

  /* `GLB-18`'s SDS Alert, ERROR variant — the same banner `CRS-03`'s overview
     form and its settings page draw, down to the clickable rows (owner call:
     *"use the alert banner error pattern in the panel… We have built this
     banner error pattern in other places already"*). Ported by shape rather
     than extracted: that one reads `state.errors` and routes through
     `focusErrorField`, both of which are the builder's. What is shared is the
     markup and the classes, which is what makes the two read as one pattern.
     🚩 NO *Show more* AND NO DISMISS. The builder's banner caps at five rows
     because a course has forty fields; this panel has two rules, so a cap is
     machinery for a list that cannot reach it — and a dismiss would let an
     admin hide the only explanation of why the button they just pressed did
     nothing. */
  function alertHtml(items) {
    return `
      <div class="sds-alert sds-alert--error sp-alert" role="alert">
        <span class="sds-alert__icon">${ERROR_FILL}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${items.length} ${
            items.length === 1 ? 'field needs' : 'fields need'} attention</p>
          <ul class="sds-alert__list">
            ${items.map(it => `
              <li><button class="sds-alert__link" type="button" data-sp-errgoto="${esc(it.key)}"
                          >${esc(it.label)} — ${esc(it.message)}</button></li>`).join('')}
          </ul>
        </div>
      </div>`;
  }

  /* The filled circle `CRS-03`'s banner uses. 🚩 Fifth copy of this glyph in the
     preview — the icon module the registry keeps asking for would take them. */
  /* The filled circle-i `DOM-131`'s info banner uses, at the alert's 14px. */
  const INFO_FILL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="10" fill="currentColor"/>'
    + '<path d="M12 11v6M12 7.5v.5" stroke="var(--sds-bg-neutralWhite-default)"'
    + ' stroke-width="2.2" stroke-linecap="round"/></svg>';

  const ERROR_FILL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="10" fill="currentColor"/>'
    + '<path d="M12 7v6M12 16.5v.5" stroke="var(--sds-bg-neutralWhite-default)"'
    + ' stroke-width="2.2" stroke-linecap="round"/></svg>';

  const REUSE_COPY = {
    all:      ['Any space', 'Courses and paths anywhere can use this content.'],
    selected: ['Only certain spaces', 'Courses and paths in this space, and in the spaces you name below.'],
    none:     ['This space only', 'Nothing outside this space can use it.'],
  };

  /* `GLB-23`'s MULTI VARIANT, the same control `DOM-78` uses for the identical
     setting (owner call 2026-09-30: *"this should be multiselect dropdown, we
     already have it in the LO settings panel for this setting, use the same
     here"*).
     -------------------------------------------------------------------------
     This was a typeahead over a list of hits plus a row of `.sds-pill`s beneath
     it — the same idea as the object's, built a second time, three weeks after
     the object's had been moved OFF exactly that shape for exactly this reason
     (owner call 2026-09-22: *"make this a multiselect dropdown since users might
     not know the names of the spaces"*). A search box answers *which of these do
     you mean*; the question here is *which of these are there*, and a tenant has
     a handful of spaces.

     The selection is chips in the field now — see `chipsHtml` in
     `lms-dropdown.js` — so the pills went with the typeahead: they were the
     second half of the pattern this component now carries whole.

     🚩 `reuseHits` and `reuseQuery` are dead with it, and so are the
     `data-sp-reuse-add` / `data-sp-reuse-rm` handlers; `data-sp-reuse-spaces`
     reads the hidden input on `change` like every other `GLB-23` host. */
  function reusePickerHtml() {
    const offer = LMSSpaceStore.all().filter(sp => sp.id !== spaceId);
    return `
      ${/* 🚩 AN ID, SO THE BANNER ROW HAS SOMEWHERE TO GO (2026-10-27). Every
           other row aims at a real field (`spName`, `spMemberSearch`); this one
           is a `GLB-23` dropdown whose own id is minted inside that module and
           is not knowable here, so the WRAPPER carries the handle and
           `data-sp-errgoto` focuses the trigger inside it. */''}
      <div class="sp-reuse-pick" id="spReusePick">
        ${LMSDropdown.html({
          multi: true,
          values: draft.reuse.spaceIds,
          placeholder: 'Choose spaces',
          options: offer.map(sp => ({ value: sp.id, label: sp.name })),
          attrs: 'data-sp-reuse-spaces',
          ariaLabel: 'Spaces this space\u2019s content can be used in',
        })}
      </div>
      ${/* 🚩 AFTER A PRESS, NEVER BEFORE (owner call 2026-10-27: *"show this as a
           field level error text only if user clicks in create space or save
           changes without selecting any, or else dont show this"*).
           -------------------------------------------------------------------
           It used to appear the instant *Only certain spaces* was chosen —
           which is the instant the list is necessarily empty, so the panel
           reddened itself in response to the admin doing the first half of a
           two-step action correctly. The same rule the name field and the
           banner already keep (`touched`), and the same argument stated at the
           banner: *nothing is red before the admin has asked to save*.

           🚩 AND IT NOW BLOCKS, WHICH IS WHAT MAKES IT VISIBLE AT ALL. Gating
           a message on the press without stopping the press would have hidden
           it forever — `save()` closes the panel, so the one moment it is
           allowed to appear is a moment the admin never sees. The two halves
           are one change: see the guard in `save`.

           🚩 IT IS RENDERED, NOT HIDDEN. `hidden` was the right shape while the
           message was live and toggled on every pick; now its presence IS the
           state, and leaving an empty `<p>` in the DOM would put a margin under
           a dropdown that has nothing to say. The `change` patch still hides it
           the moment a space is picked, which is the one case where it has to
           go without a repaint. */''}
      ${touched && !draft.reuse.spaceIds.length ? `
        <p class="fs-warn" data-sp-reuse-warn>Name at
           least one space, or this is the same as <em>This space only</em>.</p>` : ''}`;
  }

  /* 🚩 THE DESIGNATION, NOT THE WORD *Employee* (owner call 2026-10-05: *"this
     should be the employee designation"*). Every internal person on this list
     carried the same meta line, which told the admin nothing they could not see
     from the absence of an org — the useful second line under a name on an
     ACCESS list is what the person does, because that is what makes granting
     them access reasonable or not.
     `Employee` survives as the FALLBACK, for an internal person the directory
     has no title for; an external keeps `<org> · external`, where the employer
     is the fact that matters and a job title is not ours to know. */
  /* 🚩 A SEGMENT'S DEFINITION GOES IN THE DOT, not on the line (owner call
     2026-10-05: *"for user segments, show only name and no. of people with a
     info icon beside no. of people, which shows the remaining text in
     tooltip"*). It read *2,140 people · Job family = Retail · Employment type =
     Full-time* — a rule of two clauses today and of six the moment somebody
     builds a real audience, on a 40px row inside a panel, wrapping or clipping
     either way. The COUNT is what an admin weighs when granting access, and the
     rule is what they check when the count surprises them: one belongs on the
     line, the other behind `GLB-16`.
     The dot carries the definition only — *2,140 people* is already on screen
     and a tooltip that repeats what it is attached to says nothing. A segment
     with no definition gets no dot rather than one reading *Audience*. */
  const subFor = h => (h.kind === 'group'
    ? `${(h.target.userCount || 0).toLocaleString()} people`
    : (h.target.internal
        ? esc(h.target.title || 'Employee')
        : `${esc(h.target.org || 'External')} · external`));

  /* 🚩 THE DOT SITS BESIDE THE NAME, not beside the count (owner call
     2026-10-05, revising the same day's placement). On the count it read as a
     footnote on the NUMBER — *1,284 people ⓘ* invites "why that figure?" — when
     what it actually explains is which people, which is the thing the name is
     short for. Beside the name it is the usual shape: a title with a note on it.
     Separated from `subFor` rather than branched inside it, because both call
     sites now place the two pieces themselves and a function returning a name
     line AND a meta line would be the wrong seam. */
  const dotFor = h => (h.kind === 'group' && h.target.definition
    ? infoDot(h.target.definition) : '');

  /* ===========================================================================
     SCALE — `ROLL_AT` and the access panel
     ---------------------------------------------------------------------------
     Owner call 2026-10-05: *"we have to handle this for scale. so after more
     than 5 people have a row looking like this clicking on which opens a panel
     with back icon saying who can access and has only the list of people who
     have access, they can only be removed from there and edit access, they
     cannot add new users there"*.

     A space with four people is a list; a space with forty is a scrollbar inside
     a panel that also holds a name, a description, eight colours and a reuse
     rule — the access section grows without limit and pushes everything under it
     off screen. Past five the section collapses to ONE row — a pile of faces, a
     name and a count, and a chevron — and the full list moves to a panel of its
     own where it has the height to be read.

     🚩 NO TYPEAHEAD IN THERE, which is the owner's call and is also the right
     split: adding access is a decision you make from the settings panel, where
     you can see what the space holds and who already has it. The access panel is
     for AUDITING one — reading down forty names, demoting one, removing another.
     Two verbs, not three, and the one it drops is the one that would need a
     second search field on a screen whose whole job is a list.

     🚩 IT EDITS THE SAME `draft`. Nothing commits until the settings panel is
     saved, so Cancel there still discards a removal made in here — which is why
     this is a panel over that one rather than a destination of its own.
     ======================================================================== */
  const ROLL_AT = 5;
  /* 🚩 THREE ROWS SURVIVE THE ROLL-UP (owner call 2026-10-05, revising the same
     day's all-or-nothing): *"show atleast 3 rows here upfront and after that
     show this grouped people"*. Collapsing the whole list to one row answered
     the height problem and lost something the section is for — who has access is
     a fact you read at a glance, and a pile of faces with a count is a fact you
     have to open a panel to learn. Three named rows and then the rest grouped
     keeps the glance and still caps the section at four rows however many
     members there are. */
  const SHOW_FIRST = 3;

  /* Faces, overlapping, newest-first — `GLB-34`'s pile, built here because that
     component draws PEOPLE and this list is people AND segments, and a segment
     has to read as a group mark rather than as somebody with a name. */
  function pileHtml(members) {
    /* TWO, because the pile is sized to the avatar column the rows above it use
       — see `.sp-roll__pile`. A third face inside 28px would be a sliver. */
    return `<span class="sp-roll__pile">${members.slice(0, 2).map(m => {
      const t = targetOf(m);
      if (!t) { return ''; }
      return `<span class="sp-roll__face">${m.kind === 'group' ? groupMark() : avatar(t)}</span>`;
    }).join('')}</span>`;
  }

  /** *Arun Sethi and 3 others* — the first NAME of the group this row stands
      for, because a count alone ("4 more people") says how many without saying
      who, and the whole point of the row is that it is still a bit of a list. */
  function rollLabel(members) {
    const first = members.map(targetOf).filter(Boolean)[0];
    const rest = members.length - 1;
    if (!first) { return `${members.length} with access`; }
    return rest > 0
      ? `${esc(first.name)} and ${rest} other${rest === 1 ? '' : 's'}`
      : esc(first.name);
  }

  /** @param rest the members NOT already drawn as rows above it. */
  function rollRow(rest, total) {
    return `
      <button class="sp-roll" type="button" data-sp-access
              aria-label="See all ${total} people and User Assignments who can access this space">
        ${pileHtml(rest)}
        <span class="sp-roll__label">${rollLabel(rest)}</span>
        <span class="sp-roll__cta">can access
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
        </span>
      </button>`;
  }

  function memberRow(m, i) {
    const t = targetOf(m);
    if (!t) { return ''; }
    /* 🚩 THE CREATOR IS LOCKED — not every owner, and not merely the last one
       (owner call 2026-10-06: *"the creator of the space will always be non
       editable owner like before, that cannot be edited, others can be
       edited"*).
       -----------------------------------------------------------------------
       Two earlier readings of this row were both wrong, and in the same way:
       they inferred WHO was permanent from the role rather than being told.
       Freezing every owner made the role a one-way door; freezing the last one
       standing kept the space from reaching zero owners but moved the lock from
       row to row as roles changed — so which row was permanent depended on what
       the admin had just done. The creator is a fact about the record, it does
       not move, and because that row is always an owner it still guarantees a
       space can never be left with nobody able to grant access back. */
    const locked = isCreator(m);
    return `
      <div class="sp-member">
        <span class="sp-member__who">
          ${m.kind === 'group' ? groupMark() : avatar(t)}
          <span class="sp-member__text">
            <span class="sp-member__name"><span class="sp-member__nametext">${
              esc(t.name)}</span>${dotFor({ kind: m.kind, target: t })}</span>
            <span class="sp-member__meta">${subFor({ kind: m.kind, target: t })}</span>
          </span>
        </span>
        ${locked
          ? `${/* No dropdown and no remove: this is the creator's row. It is also
                  what keeps the space from reaching zero owners.

                  But it still occupies BOTH slots: the label sits in the role
                  column and an empty box holds the remove column open, so the
                  owner's permission lines up with every dropdown under it
                  instead of floating out at the right edge on its own. */''}
             ${/* The SAME WORDS as the option it mirrors (2026-10-12): this row
                  reads *Owner* because that is what the dropdown under it
                  offers, and one permission with two names in one column is the
                  confusion the 10-06 note was already about. It carries the
                  hint too — it is the one row that cannot be opened to find out
                  what the role means. */''}
             <span class="sp-member__role sp-member__owner">Owner${
               infoDot(ROLES[0].hint)}</span>
             <span class="sp-member__remove" aria-hidden="true"></span>`
          : `<span class="sp-member__role">
               ${LMSDropdown.html({
                 value: m.role,
                 options: rolesFor(m),
                 /* 🚩 NO *Select* ROW (owner call 2026-10-06: *"remove select
                    from this"*). `GLB-23` offers the placeholder as a real
                    option so a single select can be CLEARED back to nothing —
                    right for a filter, wrong here: a member with no permission
                    is not a state this panel can hold, so the row was an option
                    that either did nothing or silently meant *edit*. Every
                    member arrives with a role now, so there is never an empty
                    value for it to represent either. */
                 placeholder: false,
                 attrs: `data-sp-role="${esc(m.kind)}:${esc(m.id)}"`,
                 ariaLabel: `Permission for ${esc(t.name)}`,
               })}
             </span>
             <button class="sds-btn-icon sp-member__remove" type="button"
                     data-sp-remove="${esc(m.kind)}:${esc(m.id)}"
                     aria-label="Remove ${esc(t.name)}" data-tooltip="Remove">
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
             </button>`}
      </div>`;
  }

  /* @param extra an extra class, for a host that needs another size — the link
     under the search box wants 20px where a member row wants 28. Same shape
     `LMSPeople.avatar` takes, so the two helpers stay swappable. */
  const avatar = (p, extra) => `
    <span class="course-table__avatar sp-member__avatar${extra ? ` ${extra}` : ''}">
      ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
      <span class="course-table__avatar-initial">${esc((p.name || '?')[0])}</span>
    </span>`;

  /* A group is not a person and must not be drawn as one — a circle with an
     initial reads as somebody, and "Engineering — all" is not somebody. */
  const groupMark = () => `
    <span class="sp-member__avatar sp-member__avatar--group" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="3.5"/><path d="M22 20v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>
    </span>`;


  /* ---- Events -------------------------------------------------------------- */

  function onClick(e) {
    /* THE COLOUR, first — it is a `<button>` inside the body and every other hook
       below reads a different attribute, so order is only about keeping the
       cheapest test at the top. Re-renders rather than toggling the class by
       hand: the swatch row is the only thing that changes, but `render` is what
       keeps `aria-checked` and the class in step, and two writes that can
       disagree is what one render prevents. */
    const swatch = e.target.closest('[data-sp-icon]');
    if (swatch) {
      const key = swatch.dataset.spIcon;
      /* PRESSING THE LIT ONE CLEARS IT, back to the hashed default. A radio group
         normally cannot be un-set, but this one has a real "nothing chosen"
         state that the product already renders — and without this the first
         press would be irreversible. */
      draft.icon = draft.icon === key ? null : key;
      render();
      return;
    }

    const add = e.target.closest('[data-sp-add]');
    if (add) {
      const [kind, id] = add.dataset.spAdd.split(':');
      /* 🚩 `view` ON ADD (owner call 2026-10-06: *"by default when someone is
         added they will have can view access"*). This reverses the note that
         stood here — that somebody you go looking for by name is somebody you
         want working in the space, so `edit` saved a click. It does, and that is
         the wrong thing to optimise for an ACCESS control: the cost of the two
         mistakes is not symmetric. Defaulting to `view` and being wrong costs
         one click; defaulting to `edit` and being wrong hands someone write
         access to a space nobody reviewed. Least privilege wins that trade. */
      draft.members = draft.members.concat([{ kind, id, role: 'view' }]);
      query = '';
      render();
      const box = $('spMemberSearch');
      if (box) { box.focus(); }
      return;
    }
    /* A banner row goes to the field it is about. The field is on this panel —
       the banner is a summary of one short form, not a separate screen — so it
       scrolls and focuses rather than navigating. */
    const errGoto = e.target.closest('[data-sp-errgoto]');
    if (errGoto) {
      const el = $(errGoto.dataset.spErrgoto);
      if (el) {
        /* 🚩 THE FIELD, OR THE CONTROL INSIDE IT (2026-10-27). Two of the three
           rows name an input and focus it directly; the reuse row names a
           `GLB-23` dropdown — a wrapper whose own trigger is a `<button>` in
           the plain variant and a `<div role="combobox">` wrapping a search
           `<input>` in the searchable one. The selector takes the FOCUSABLE
           thing in either case (the button, else the input), never the bare
           `[data-dd-trigger]`, because focusing a div is a silent no-op.
           Resolving the target here rather than giving the banner a second kind
           of row keeps *a row goes to its field* true for every rule. */
        const target = el.matches('input, select, textarea, button, [tabindex]')
          ? el : (el.querySelector('button[data-dd-trigger], input:not([type="hidden"]), select, textarea, button') || el);
        /* `preventScroll`, then scroll by hand: a bare `.focus()` reveals the
           field by scrolling whatever ancestor it has to, which on a panel
           inside a page means the PAGE moves too (§16). Scrolled on the FIELD,
           not the control, so the label comes into view with it. */
        if (target.focus) { target.focus({ preventScroll: true }); }
        el.scrollIntoView({ block: 'center' });
      }
      return;
    }
    if (e.target.closest('[data-sp-access]')) { openAccess(); return; }
    const rm = e.target.closest('[data-sp-remove]');
    if (rm) {
      const key = rm.dataset.spRemove;
      draft.members = draft.members.filter(m => `${m.kind}:${m.id}` !== key);
      render();
    }
  }

  /* The banner's rows ONLY — safe to call while a field has focus, which is the
     whole reason it exists separately from `render`. */
  function repaintAlert() {
    const host = $('spPanelBody');
    if (!host) { return; }
    const have = host.querySelector('.sp-alert');
    if (!touched) { if (have) { have.remove(); } return; }
    const items = problems();
    if (!items.length) { if (have) { have.remove(); } return; }
    const wrap = document.createElement('div');
    wrap.innerHTML = alertHtml(items);
    const next = wrap.firstElementChild;
    if (have) { have.replaceWith(next); } else { host.insertBefore(next, host.firstChild); }
  }

  function onInput(e) {
    if (e.target.id === 'spName') {
      draft.name = e.target.value;
      touched = true;
      /* NO re-render on a keystroke. Re-rendering replaces the input the caret
         is in, which `DOM-122`'s typeahead has to work around every time — and
         since Save is never disabled (see `render`), a keystroke now changes
         nothing outside this field at all.
         🚩 EXCEPT THE BANNER, once there is one. A standing list of problems
         that still names a field the admin has just fixed is the panel arguing
         with the form in front of it, so the rows are repainted in place —
         never the whole body, which would take the caret with it. */
      repaintAlert();
      return;
    }
    if (e.target.id === 'spDesc') { draft.description = e.target.value; return; }
    if (e.target.id === 'spMemberSearch') {
      query = e.target.value;
      render();
      /* Re-render replaces the input, so the caret goes back — at the end, which
         is where it was, since this field is only ever typed into forwards. */
      const box = $('spMemberSearch');
      if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
    }
  }

  function onChange(e) {
    const ru = e.target.closest('[data-sp-reuse]');
    if (ru) { draft.reuse.mode = ru.value; render(); return; }
    /* THE SPACES, and NOT through `render()` — repainting replaces the dropdown
       the tick came from, which closes it, and a multi-select that closes on
       every pick is a single select with extra steps. `DOM-78` learned this and
       wrote `patchReusePick`; the only thing that has to move here is the
       warning, so it is patched directly rather than earning a function. */
    const rus = e.target.closest('[data-sp-reuse-spaces]');
    if (rus) {
      draft.reuse.spaceIds = String(rus.value || '').split(',').filter(Boolean);
      const warn = $('spPanelBody').querySelector('[data-sp-reuse-warn]');
      if (warn) { warn.hidden = !!draft.reuse.spaceIds.length; }
      return;
    }
    /* `GLB-23` reports through a hidden input that dispatches a bubbling
       `change`, so a dropdown reads exactly like the `<select>` it replaced. */
    const role = e.target.closest('[data-sp-role]');
    if (role) {
      const key = role.dataset.spRole;
      /* 🚩 A SPACE CAN HAVE SEVERAL OWNERS, so *Owner* is a GRANT and touches
         nobody else's row (owner call 2026-10-06: *"there could be multiple
         owners to a space so do not update others roles basis this"*). This
         replaces a transfer written the same day on the assumption of exactly
         one — which demoted the sitting owner to `edit` on every pick, quietly
         taking a permission away from someone the admin had not mentioned.
         The invariant it was protecting is still real, just weaker than it
         looked: not *exactly one* owner but **at least one**, which `memberRow`
         now enforces by withholding the controls from the LAST owner only. */
      draft.members = draft.members.map(m =>
        (`${m.kind}:${m.id}` === key ? Object.assign({}, m, { role: role.value }) : m));
      render();
    }
  }

  /* ---- Save ---------------------------------------------------------------- */

  function save() {
    /* 🚩 *Only certain spaces* WITH NOTHING CHOSEN IS NOT A SAVE (2026-10-27).
       It is the one state in this panel that means something different from
       what it says: the mode claims a list and the list is empty, which the
       store would normalise to *This space only* — so an admin who picked the
       mode, missed the picker and pressed Save would get a setting they did not
       choose and no sign of it. Blocked rather than silently normalised, and
       the field says why.
       🚩 BEFORE `close()` AND BEFORE THE STORE, like the name guard below it:
       `touched` plus a repaint is how both of them surface. */
    if (draft.reuse.mode === 'selected' && !draft.reuse.spaceIds.length) {
      touched = true; render(); return;
    }
    const access = { members: draft.members };
    /* Normalised on the way out, the same rule `DOM-142` follows: only the
       `selected` mode keeps a list, because a list nothing reads goes stale and
       then surprises whoever switches the mode back. */
    const reuse = draft.reuse.mode === 'selected'
      ? { mode: 'selected', spaceIds: draft.reuse.spaceIds.slice() }
      : { mode: draft.reuse.mode };
    if (mode === 'create') {
      const name = draft.name.trim();
      if (!name) { touched = true; render(); return; }
      const space = LMSSpaceStore.create({
        name, description: draft.description.trim(), access, reuse, icon: draft.icon,
      });
      close();
      LMSToast.show(`“${name}” created.`);
      cfg.onDone(space);
      return;
    }
    const name = draft.name.trim();
    if (!name) { touched = true; render(); return; }
    LMSSpaceStore.update(spaceId, {
      name, description: draft.description.trim(), access, reuse,
      /* Written even when null — that is "no choice, hash it", and a patch that
         omitted the key could not clear a colour once one had been set. */
      icon: draft.icon,
    });
    const s = LMSSpaceStore.get(spaceId);
    close();
    LMSToast.show(`“${s.name}” updated.`);
    cfg.onDone(s);
  }

  /* ---- Delete ------------------------------------------------------------- */

  /* THE SUMMARY IS THE POINT (owner call 2026-09-09). Deleting a space was
     blocked outright while it held anything, which is safe and unhelpful: it told
     an admin "no" without telling them what stood in the way. The dialog now
     names exactly what is inside, so the decision is made against the contents
     rather than against a rule.

     🚩 WHAT HAPPENS TO THE CONTENT IS NOT DECIDED — master reference §12.93. The
     dialog says so rather than implying either answer, and the space is removed
     from the listing while its records stay in their stores. */
  /* ===========================================================================
     ARCHIVE ALWAYS; DELETE ONLY WHEN EMPTY
     ---------------------------------------------------------------------------
     Owner call 2026-10-05: *"this will be delete only if there are no objects in
     the space, other than that it will be only archive spaces"*, **widened on
     2026-11-02**: *"empty spaces will also have options to archive, so have 2
     options for empty spaces — archive space, delete space"*.

     The dialog this replaces offered to delete a space AND EVERYTHING IN IT,
     with a summary of what would go — eight objects, three courses, access for
     twelve people — behind one red button. That is a correct warning about an
     action that should not be on the screen: a space is a container other
     records live in, and nothing else in this product lets you destroy a
     container's contents by destroying the container. Objects outlive the course
     that uses them; they should outlive the space that files them.

     So the contents gate DELETE, and only delete:

       any        **Archive space** — the space leaves `SPC-01`'s list, and every
                  object, assessment, event, course and path inside it stays
                  exactly where it is. Reversible, so it is never withheld.
       empty too  **Delete space** — nothing is lost, and the record goes.

     🚩 THE 2026-11-02 WIDENING IS NOT A REVERSAL. The 10-05 call was read as
     *the contents choose the verb*; what it actually constrains is DELETE, and
     the second half — *other than that it will be only archive* — was a
     statement about full spaces, not a ban on archiving empty ones. An emptied
     space is exactly the one an admin wants off the list but still resolvable,
     name and access list intact; offering only Delete there made the
     irreversible verb the only way to tidy up.

     🚩 ARCHIVING RESOLVES, DELETING DOES NOT. `LMSSpaceStore.get` and `spaceOf`
     look past the archive flag on purpose — a page scoped to an archived space
     still has to name it in a breadcrumb, and a record inside one is still
     inside it. Only `SPC-01`'s own list hides them, behind a *Show archived*
     toggle that appears when there are any.

     🚩 AND DELETE NOW ACTUALLY DELETES. It wrote `{ deleted: true }`, which
     nothing in the product read — the toast said the space was gone and the card
     stayed. `__deleted` is the flag every other store uses and `all()` filters
     it now.
     ======================================================================== */
  /**
   * What a space holds, counted the way the SPACE'S OWN TABS count it (owner-
   * reported 2026-10-21: *"this content is wrong, make sure it matched the
   * actual content"*).
   *
   * 🚩 **THE BUG WAS A HARD-CODED LIST OF FIVE ENTITY KINDS.** The dialog named
   * learning objects, assessments, ILT events, courses AND LEARNING PATHS —
   * and the product has no learning paths: `PTH-01` is unbuilt, there is no
   * store for them (`counts()` says so in its own comment, returning the raw
   * seed array length because it has nothing to check against), and the tab is
   * `hidden: true` in `LMS_LIBRARY_TABS` so no surface anywhere offers them.
   * The dialog was the one place in the product still claiming a space contains
   * something an admin can never open.
   *
   * 🚩 **AND IT MISSED THE MERGED-CONTENT SHAPE.** A space in
   * `GLB-32.mergesContent` draws TWO tabs — Courses and Content, the last
   * standing in for objects, assessments and ILTs together (owner call
   * 2026-10-21) — so listing those three separately here described a space the
   * admin had never seen.
   *
   * So the rows are derived from `LMS_LIBRARY_TABS` and `mergesContent`, which
   * is the one place that decides what a space is made of. A hard-coded list
   * beside it is a second answer that goes stale silently — it already had,
   * twice, in the two ways above. When `PTH-01` ships and its tab un-hides, this
   * dialog gains the row without being touched.
   */
  function contentsOf(s) {
    const c = LMSSpaceStore.counts(s);
    const merged = !!(window.LMSSpaceStore.mergesContent
      && LMSSpaceStore.mergesContent(s));
    /* The nouns are the dialog's — a tab says *Learning Objects* because it is a
       destination, a sentence says *8 learning objects* because it is prose. The
       KEYS are the tab list's, which is what keeps the two in step. */
    /* 🚩 TWO ROWS, NOT FOUR (owner call 2026-10-21: *"keep it simple — 4
       courses, 10 learning objects (sum of all)"*).
       -----------------------------------------------------------------------
       The tab list still decides WHAT a space can hold — that is the fix one
       revision earlier, and it is what keeps learning paths out — but this
       dialog no longer itemises the content kinds. It is a confirm, read in a
       second before a decision, and *8 learning objects · 4 assessments · 1 ILT
       event* asks the reader to add three numbers to answer the question they
       actually have, which is *how much is in here*. Four rows was the dialog
       showing its working.

       🚩 EVERYTHING THAT IS NOT A COURSE IS A *LEARNING OBJECT* HERE, which is
       the owner's own `(sum of all)`. It is a looser use of the word than §11
       allows — an assessment is not a learning object, and the merged Content
       tab was named *Content* on 2026-10-21 for exactly that reason — so it is
       worth naming the trade: this is the admin's vocabulary at a moment when
       the distinction cannot change their answer, and nothing is lost because
       archiving keeps all of it either way. §12.202. Where the kinds DO matter —
       the tabs, the counts column, `holds()` — they are still separate. */
    const SUM_KEYS = ['objects', 'assessments', 'ilts', 'content'];
    const held = k => (k === 'content' ? (c.objects + c.assessments + c.ilts) : (c[k] || 0));
    const live = (window.LMS_LIBRARY_TABS || [])
      .filter(t => (t.mergedOnly ? merged : (!t.hidden && !(merged && MERGED_KEYS.indexOf(t.key) !== -1))))
      .map(t => t.key);
    /* 🚩 FALLBACK WHEN THE TAB LIST IS NOT ON THE PAGE. `lms-nav.js` defines it
       and every host of this panel loads that — but a panel that silently
       reported a space as EMPTY would offer Delete where it should offer
       Archive, which is the one failure here that destroys something. The
       fallback is the kinds the tab list shows today, never paths. */
    const keys = live.length ? live
      : (merged ? ['courses', 'content'] : ['courses', 'objects', 'assessments', 'ilts']);
    const courses = keys.indexOf('courses') !== -1 ? held('courses') : 0;
    const content = keys.filter(k => SUM_KEYS.indexOf(k) !== -1)
      .reduce((n, k) => n + held(k), 0);
    return [
      [courses, 'course'],
      [content, 'learning object'],
    ].filter(([n]) => n > 0);
  }

  /* The three kinds the merged Content tab stands in for — the same list
     `lms-nav.js` filters by, stated here because this module cannot reach its
     local `MERGED_INTO_CONTENT`. 🚩 If one moves, both move. */
  const MERGED_KEYS = ['objects', 'assessments', 'ilts'];

  function remove(id, options) {
    const s = LMSSpaceStore.get(id);
    if (!s) { return; }
    const cb = Object.assign({ onDone: () => {} }, options || {});
    const bits = contentsOf(s);
    const total = bits.reduce((a, [n]) => a + n, 0);
    const people = LMSSpaceStore.members(s).length;
    const peopleLabel = `${people} ${people === 1 ? 'person or User Assignment' : 'people and User Assignments'}`;
    /* The verb has to agree with the count the label carries — *1 person or user
       segment KEEP their access* was in both dialogs. */
    const peopleKeep = people === 1 ? 'keeps' : 'keep';

    /* 🚩 THE CALLER NAMES THE VERB NOW (2026-11-02, with the two-entry menu).
       -------------------------------------------------------------------------
       This function used to derive it: no contents meant Delete, contents meant
       Archive, and one menu entry routed here for both. An empty space offers
       BOTH verbs since the owner's call above, so the contents can no longer
       say which one was pressed — `intent` does.

       🚩 BUT EMPTINESS IS STILL THE GATE ON DELETE, and it is enforced HERE and
       not only in the menu. `wants === 'delete'` on a space holding anything
       falls back to Archive rather than throwing or proceeding: the rule that a
       container must not destroy records which outlive it is a property of the
       action, not of the menu that happens to offer it, and a second entry
       point built later must meet the same wall. The default — no `intent` —
       keeps the old behaviour exactly, so a caller that has not been taught the
       option still gets the verb the contents imply. */
    const wants = (options && options.intent) || (total ? 'archive' : 'delete');

    if (!total && wants === 'delete') {
      LMSConfirm.open({
        /* THE NAME IN THE TITLE (owner call 2026-10-21). Both dialogs take it:
           this panel can be reached from a row, a card and a record bar, so
           *this space* asks the admin to remember which one they pressed — and
           on the one dialog in this module that destroys something, that is the
           wrong thing to leave to memory. */
        title: `Delete “${s.name}”?`,
        /* `bodyHtml`, NOT `body` — `GLB-19` escapes `body` into a single `<p>`. */
        bodyHtml: `<p class="pub-lead">“${esc(s.name)}” is empty, so nothing is lost.
          Access for ${peopleLabel} goes with it.</p>`,
        confirmLabel: 'Delete space',
        danger: true,
        onConfirm: () => {
          LMSSpaceStore.update(id, { __deleted: true });
          LMSToast.show(`“${s.name}” deleted.`);
          cb.onDone(s);
        },
      });
      return;
    }

    /* 🚩 AN EMPTY SPACE ARCHIVES WITHOUT THE SUMMARY (2026-11-02). The body
       below leads on *N items in this space* and breaks them down, which is the
       whole point of it — the admin is being shown what survives. With nothing
       inside, that lead reads *0 items in this space* over an empty list: two
       pieces of furniture stating an absence. What is actually true of an empty
       archive is only what the banner already says, so the banner is the whole
       body, with the one fact the summary was carrying — that the access list
       comes with it — left in place. */
    const summary = total
      ? `<p class="pub-lead sp-sum__total">${total} item${total === 1 ? '' : 's'} in this space</p>
        <ul class="sp-sum">${bits.map(([n, noun]) =>
          `<li class="sp-sum__row"><span class="sp-sum__n">${n}</span>
             <span class="sp-sum__label">${esc(noun)}${n === 1 ? '' : 's'}</span></li>`).join('')}</ul>`
      : `<p class="pub-lead">“${esc(s.name)}” is empty, so there is nothing to keep —
          archiving is how you take it off the list without deleting it.</p>`;

    LMSConfirm.open({
      title: `Archive “${s.name}”?`,
      /* 🚩 THE LEAD IS NOW A COUNT, NOT A SENTENCE (owner call 2026-10-21:
         *"keep it simple — 22 items in this space"*). It read *“X” holds 22
         items, and archiving keeps every one of them* — the name again (it is
         in the title now), the count, and a reassurance, in one line doing three
         jobs. The count is what the rows are a breakdown OF, so it leads them
         and says nothing else; the reassurance moved into the banner below,
         where it sits with the rest of what archiving does. */
      bodyHtml: `${summary}
        ${/* 🚩 `GLB-18`'s ALERT, INFO VARIANT — neutral grey, never amber (owner
             call 2026-10-21: *"move the text after that into a info neutral
             alert banner"*, and the same call `DOM-131`'s side-effect banner
             took on 10-04: *"use info color, this should not sound like a
             warning. keep it neutral grey"*).
             -------------------------------------------------------------
             It was a loose paragraph under the list, which read as a footnote
             to the counts; it is not about the counts, it is about what the
             VERB does. In the banner it becomes the second half of the dialog —
             here is what is in the space, here is what archiving does to it —
             and the neutral tone is load-bearing: nothing here is a warning.
             Archiving destroys nothing and is reversible, which is precisely
             why it is the action being offered instead of Delete. */''}
        <div class="sds-alert sds-alert--info sp-archive-note" role="status">
          <span class="sds-alert__icon">${INFO_FILL}</span>
          <div class="sds-alert__body">
            <p class="sds-alert__text">${total ? 'Nothing is deleted — archiving keeps every item. ' : ''}The space
              comes off the spaces list and stops being offered as a destination,
              ${esc(peopleLabel)} ${peopleKeep} their access, and you can unarchive it at any time.</p>
          </div>
        </div>`,
      confirmLabel: 'Archive space',
      onConfirm: () => {
        LMSSpaceStore.update(id, { archived: true });
        LMSToast.show(`“${s.name}” archived.`);
        /* Re-read for the reason `restore` states — same patch mechanism, same
           stale copy, and this one is the direction a status tag is MORE likely
           to be repainted in. */
        cb.onDone(LMSSpaceStore.get(id) || s);
      },
    });
  }

  /**
   * The space's address on the clipboard (owner call 2026-10-27).
   *
   * 🚩 WHAT THE LINK POINTS AT: `course-listing.html?space=…`, which is the
   * address `SPC-01`'s own card links to — a space has no page of its own, it
   * has a scoped library, and Courses is the tab that library opens on. Built
   * through `LMSSpaceStore.link` rather than by concatenation, so the one place
   * that knows how a space is named in a URL stays the one place.
   *
   * 🚩 ABSOLUTE, and the `execCommand` fallback is not legacy cruft — both for
   * the reasons `lms-object-actions.js` states at `shareLink`: a relative href
   * is useless the moment it leaves this tab, and `navigator.clipboard` is
   * ABSENT on `file://`, which this preview must also open from (§16). The same
   * two paths are written out here rather than imported because `GLB-17`'s
   * panel loads on pages that do not carry `DOM-129`'s module.
   */
  function copyLink(id) {
    const s = LMSSpaceStore.get(id);
    if (!s) { return; }
    const url = new URL(LMSSpaceStore.link('course-listing.html', id),
                        window.location.href).href;
    const ok = (() => {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(
          () => LMSToast.show(`Link to “${s.name}” copied — anyone with access to this space can open it.`,
                              { type: 'success' }),
          () => fallbackCopy(url, s));
        return true;
      }
      return fallbackCopy(url, s);
    })();
    return ok;
  }

  function fallbackCopy(url, s) {
    let ok = false;
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      /* Off-screen but focusable: `display: none` cannot be selected, and a
         visible field would steal the page's scroll position. */
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) { ok = false; }
    /* Refused, and on `file://` it sometimes will be. Better to hand over the
       URL than to claim a copy that did not happen. */
    LMSToast.show(ok
      ? `Link to “${s.name}” copied — anyone with access to this space can open it.`
      : `Could not reach the clipboard here. The link is ${url}`,
      { type: ok ? 'success' : 'error' });
    return ok;
  }

  /** Put an archived space back on the list. Spoken of as *unarchive* in every
      label and toast (2026-10-27); the function keeps its name because
      `LMSSpacePanel.restore` is called from `SPC-01` and the rename would buy
      nothing an admin can see. */
  function restore(id, options) {
    const s = LMSSpaceStore.get(id);
    if (!s) { return; }
    const cb = Object.assign({ onDone: () => {} }, options || {});
    LMSSpaceStore.update(id, { archived: false });
    LMSToast.show(`“${s.name}” unarchived.`, { type: 'success' });
    /* 🚩 RE-READ, DO NOT HAND BACK `s` (2026-10-28). `update` patches a SEEDED
       space through a delta rather than in place, so the record captured above
       still says `archived: true` — and a handler that repaints a status tag
       from it draws *Archived* on a space that has just been brought back.
       Found exactly that way, on `GLB-15`'s crumb badge. The name is read off
       the pre-update copy on purpose: the toast is about the space the admin
       pressed the button on, and nothing here renames it. */
    cb.onDone(LMSSpaceStore.get(id) || s);
  }

  /* ---- The in-space strip ------------------------------------------------- */

  /* `GLB-15`'s breadcrumb dispatches this; every page inside a space gets the
     gear and the kebab by loading this file. `spaces.html` has no such strip, so
     the listener is simply never fired there. */
  document.addEventListener('lms:space-action', e => {
    const d = e.detail || {};
    if (!d.space) { return; }
    /* A DELETE FROM INSIDE THE SPACE has nowhere to stay — the page you are on is
       that space. Back to the index, which is also the confirmation that it is
       gone. Settings just repaints the strip: the name may have changed. */
    /* 🚩 THE MENU IS BUILT AT THE MOMENT IT OPENS (2026-10-27), from the record
       rather than from `draft` — the same rule the footer button followed, and
       the reason it has to be built here rather than declared in `GLB-15`: only
       this module knows that a space can always be ARCHIVED and can be DELETED
       only when it is empty, and the bar must not learn it. A space with no
       entries (it cannot happen today — every state yields at least two) simply
       opens nothing. */
    if (d.key === 'space-menu') {
      const items = spaceMenuItems(d.space.id);
      if (!items.length || !window.LMSMenu) { return; }
      /* A separator has no key and no label — map it straight through rather
         than translating it into an item with three undefined fields, which is
         what `GLB-21` would then try to draw a row for. */
      LMSMenu.open(d.anchor, items.map(it => (it.separator
        ? { separator: true }
        : { value: it.key, label: it.label, icon: it.icon })),
        key => runSpaceAction(key, d.space.id), { align: 'right' });
      return;
    }
    if (d.key === 'space-settings') {
      /* The CRUMB is repainted, not the whole nav — the nav's space mode is built
         once at load from the URL, and rebuilding it here would need the module
         to know how. The only thing the panel can change on this strip is the
         name, so that is the only thing put back. */
      settings(d.space.id, { onDone: space => {
        const crumb = document.querySelector('.sub-nav-crumb.is-current');
        if (crumb) { crumb.textContent = space.name; }
        /* 🚩 AND THE STATUS TAG (2026-10-28). The only thing this panel could
           change on the strip used to be the name; unarchiving through the
           gate above changes the BADGE too, and a crumb still reading
           *Archived* beside a space that has just been brought back is the
           strip disagreeing with the panel over it. Repainted in place for the
           same reason the name is — the nav's space mode is built once at load
           from the URL and this module must not learn how to rebuild it. */
        const badge = document.querySelector('.sub-nav-crumb__badge');
        if (badge) {
          const m = LMSSpaceStore.statusMeta(space);
          badge.dataset.tone = m.tone;
          badge.textContent = m.label;
        }
      } });
      return;
    }
  });

  /**
   * The lifecycle verbs, from wherever they are pressed.
   *
   * 🚩 IT CLOSES THE SETTINGS PANEL FIRST, and that rule outlived the button it
   * was written for: `remove` opens `GLB-11`'s confirm, and a dialog over a
   * right-hand panel is two overlays deep for one question. The panel is
   * usually not open when the kebab is pressed — `close()` is a no-op then —
   * but it CAN be, because the bar is still reachable behind it.
   */
  function runSpaceAction(key, id) {
    const done = (cfg && cfg.onDone) || (() => {});
    close();
    if (key === 'space-copy-link') { copyLink(id); return; }
    if (key === 'space-restore') { restore(id, { onDone: done }); return; }
    /* Archive and Delete are still ONE ROUTE — `remove` owns both dialogs, both
       toasts and the content summary they share, and splitting them here would
       be a second place that has to agree with it about what an empty space is.
       🚩 What changed on 2026-11-02 is that the key now travels WITH the call:
       an empty space offers both verbs, so `remove` can no longer read the
       intent off the contents. It still enforces the gate — asking to delete a
       space holding anything archives it instead — so this line names what was
       pressed and does not decide whether it is allowed. */
    if (key === 'space-archive' || key === 'space-delete') {
      remove(id, { intent: key === 'space-delete' ? 'delete' : 'archive', onDone: done });
    }
  }

  /* 🚩 EXPORTED FOR `SPC-01`'s *Default reuse access* COLUMN (2026-10-21). The
     listing has to print the same three phrases this panel offers, and a second
     copy of them there would be two vocabularies for one setting — the kind that
     drifts the first time one of them is reworded. The panel owns the COPY
     because it owns the control; the store owns the VALUE (`reuseOf`
     normalises). Two modules, one answer each, neither duplicated. */
  /**
   * Open a space's settings AND raise *Who can access* over it (2026-10-21).
   *
   * Owner call: `SPC-01`'s *People with access* cell *"on clicking open the page
   * which we open the selected panel"* — the stacked access list, reached today
   * only from inside the settings panel.
   *
   * 🚩 IT GOES THROUGH `settings()` FIRST, rather than opening the access panel
   * alone. Three reasons, and they are the same reason: the access panel is a
   * LAYER. It reads `draft`, which `settings()` builds; its Back button says
   * *Back to space settings* and would otherwise return to nothing; and
   * `renderAccess` closes itself when the list drops to five or fewer members
   * (its own rule — see the note there), which from the listing has to land the
   * admin somewhere sensible rather than nowhere. Opening settings underneath
   * makes all three correct for free: a small space lands on the settings panel
   * with its member list inline, which is the same information one layer down.
   */
  function access(id, options) {
    /* 🚩 GATED HERE TOO, AND IT RESUMES INTO `access` — not into `settings`.
       This function is implemented THROUGH `settings`, so without its own gate
       the dialog would be raised by the call below and its resume would land on
       the settings panel: the admin asks *who can reach this*, unarchives, and
       is handed a different panel. Same rule, one layer up, because the layer
       is the thing being asked for. */
    if (gateArchived(id, options, () => access(id, options))) { return; }
    settings(id, options);
    /* 🚩 ASKED BEFORE OPENING, not left to `renderAccess` to undo. The access
       panel exists because a long list stops fitting the settings panel; at
       `ROLL_AT` or fewer the settings panel draws the members inline and the
       layer closes itself. Opening it only to have it close is a flash of a
       panel and a backdrop for nothing — so a small space goes straight to the
       settings panel, where the same list is one layer down. */
    if (draft && draft.members.length > ROLL_AT) { openAccess(); }
  }

  return { create, settings, access, remove, restore, copyLink, REUSE_COPY };
})();
