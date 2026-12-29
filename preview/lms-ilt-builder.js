/* =============================================================================
   `DOM-145` · ILT event builder — the component, mounted by its hosts
   -----------------------------------------------------------------------------
   Owner call 2026-09-09: *"this builder should be the same as the individual ILT
   builder — think of it as the same ILT builder component being used in both
   places."* So it is one component with two hosts:

     `ILT-02`  — a page whose record bar carries Settings, Save and Preview, and
                 whose body is this builder.
     `CRS-03`  — the course builder's pane, for an ILT event created inside a
                 course. It has no record bar of its own, so the EVENT's settings
                 move to an icon in the section head (`eventSettings: 'inline'`).

   Everything below was `ilt-event.js` and is unchanged in behaviour: the same
   card, the same three settings panels, the same draft-session flow, the same
   learner preview. What changed is ownership — the record comes from the host
   and goes back through `onChange`, and the panels are the component's own DOM
   rather than markup each page has to carry.

   THE MODEL (B6.1), because every decision below follows from it:

     Event      what is being offered — name, description, provider, materials.
                "A container and nothing more."
     Session    a bookable INSTANCE of it, a batch. Everything operational:
                instructors, capacity, waitlist, deadlines, reserved seats,
                attendance requirement, feedback.
     Time Slot  one occurrence within a session. Modality, start, end, venue or
                join link.

   Sessions under one event are ALTERNATES — a learner registers for one, and
   registering auto-enrols them in the course. B6's test for which level a
   setting belongs to: *if two batches of the same course could legitimately
   differ on it, it is a session property.*

   🚩 B6 CONTRADICTS THE OWNER'S 2026-08-27 FIELD SHEET on two settings, and this
   component follows B6 because the owner pointed at B6 and asked for its flow.
   Waitlist and minimum registration are in the session panel; the sheet had both
   out of MVP and master reference §12.33 records that.

   Usage:
     const b = LMSIltBuilder.mount(hostEl, {
       record,                       // LMSIltBuilder.blank() for a new one
       onChange(record) {},          // fires on every edit; the host owns saving
       eventSettings: 'host' | 'inline',
       hero: 'band'|'aside'|'none',  // 'band' (default) → gradient strip + art
                                     // above the card; 'aside' → neither, and
                                     // the host is handed them for its own
                                     // column (`asideEl`); 'none' → neither and
                                     // nowhere to put them, the plain card a
                                     // video or audio LO draws
       asideEl: Element,             // where `hero: 'aside'` paints the kind
                                     // line and the illustration
     });

   ONE LAYOUT (2026-11-10). The event's head over its sessions, full card width —
   what `ILT-02` opens and what `CRS-03`'s pane mounts.

   🚩 THERE WERE TWO UNTIL TODAY. `layout: 'stacked' | 'split'` offered a second
   shell from 2026-09-22 (owner call: *"one more version of ILT creation which
   looks a little better visually … all the event details on the left side and
   the sessions on the right"*, to `[Figma qQgKJmYhSgDt0UUZdRoMWW 409-27341]`) —
   a tinted 4-column rail carrying the whole record beside an 8-column sessions
   column. It lost its way in on 2026-09-29 (*"hide the new version here as
   well"*) and was deleted on owner call 2026-11-10: *"remove this version of
   standalone ILT builder from the code as well so that you dont have to verify 2
   layouts everytime we make changes to ILTs."* That is the cost a hidden variant
   keeps charging — every change to a shared field had to be checked twice, on a
   shell nothing linked to. The `cfg.layout` option, `eventRailHtml`, the
   `.ievs*` markup and its CSS are gone; `?ui=split` on `ilt-event.html` is no
   longer read. See §13.
     b.openEventSettings(); b.openPreview(); b.addSession(); b.record(); b.destroy();
   ============================================================================= */

window.LMSIltBuilder = (function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const uid = p => `${p}_${Math.random().toString(36).slice(2, 9)}`;

  let seq = 0;

  /* `SET-06`'s values — see `_ilt-defaults.seed.js` for why a copied default is
     not an inherited one. The `||` chain is what happens when the file is not
     loaded at all, which is every host that has not added the seed yet.
     🚩 MODULE SCOPE, not `mount`'s. `fromSeed` is module-level and reads them to
     give a seeded session the same defaults a new one gets — it threw on the
     first load when these lived inside `mount`, which is the whole reason the
     two copies of these numbers were worth collapsing in the first place. */
  const ILT_DEFAULTS = () => window.LMS_ILT_DEFAULTS || {};
  const FEEDBACK_FORMS = () => window.LMS_FEEDBACK_FORMS || [];
  const feedbackOn = () => ILT_DEFAULTS().enableFeedbackOnIlts !== false;


  /* A new event: no sessions, and the host decides whether to add one. `ILT-02`
     opens empty (its empty state is the call to action); a course-created event
     gets one straight away, because an event with no batch cannot be taken. */
  function blank() {
    return {
      id: null,
      no: 'EVT-00001',
      code: '',
      name: '',
      description: '',
      provider: null,
      /* AN EVENT IS A LEARNING OBJECT (owner call 2026-11-10), so it carries the
         two things every LO-shaped record carries about where it lives:
         `folderId` is its CATEGORY on the shared `GLB-28` shelf — the seed has
         had it since 2026-09-09 and `blank()` never did, so a new event could not
         be filed and a seeded one lost its filing on open (see `fromSeed`) —
         and `reuse` is `L5`'s override, NULL while the space's default applies.
         See `GLB-49` for why null and not a copy. */
      folderId: null,
      reuse: null,
      materials: [],
      status: 'draft',
      sessions: [],
      dirty: false,
      panel: null,
      /* Has Save and Publish been pressed with no name? A VIEW flag, like
         `panel` and `openSessions` beside it — the error is a thing this screen
         is showing, not a fact about the event. */
      nameTried: false,
      settingsTab: null,
      draftSlot: null,
      draftSession: null,
      /* THE SESSION AS IT WAS WHEN THE PANEL OPENED (owner calls 2026-11-10:
         *"edit panel should also have the bottom panel buttons for save and
         cancel"*, then *"have panel buttons to save in edit time slots also"*).
         A VIEW flag like `panel` beside it: the record is the live session,
         this is the copy Cancel puts back. Taken on open over a committed
         session, dropped the moment the panel closes either way.
         🚩 ALWAYS THE SESSION, even when the panel is a SLOT's. A slot lives
         inside its session, so one baseline at the session restores either
         level — and it restores a slot's REMOVAL too, which a copy of the slot
         alone could not. */
      recordSnapshot: null,
      openSessions: {},
    };
  }


  /* THE SEED → THE COMPONENT'S RECORD.
     -----------------------------------------------------------------------------
     Lives here rather than in a host because BOTH hosts need it now: `ILT-02`
     opening `?id=`, and `CRS-03` opening an event it borrowed from the module
     (owner call 2026-09-09: *"when a user adds an existing event to the course,
     even then it should open in edit mode in the course builder always"*). Two
     copies of a migration is two answers to "what is this event".

     THE SEED IS FLAT and B6's model is not: a seeded session carries
     `startAt`/`endAt`/`roomId`/`virtualLink`/`delivery` directly, because it was
     built to the 2026-08-27 field sheet, which had no slot level. `seedSlots`
     bridges that — one implicit sitting per session, or the several a row now
     may carry. */
  /* THE SITTINGS OF A SEEDED SESSION.
     -----------------------------------------------------------------------------
     🚩 THE SEED CAN NOW CARRY SEVERAL (2026-11-11, owner call: *"seed some more
     time slots so that people can see how it looks when multiple time slots are
     there"*) — the half of §12.247 that was answerable without re-modelling
     anything: every seeded session derived exactly ONE slot, so `ILT-01`'s
     *Slots* column read `1` fourteen times and the per-slot attendance the
     register was built for had one register per session everywhere.

     `slots` is a PREVIEW-ONLY field on the seed, like `slotName` beside it: the
     flat `ilt_session` export predates the slot level and has no column for
     either. A session WITHOUT it still derives one implicit sitting from its own
     `startAt`/`endAt`/`roomId` — B6.4's *"a session with one slot is an ordinary
     single-sitting session; the slot is created implicitly and the author never
     sees the concept"* — so twelve of the fifteen rows are untouched.

     🚩 THE FLAT ROW IS THE ENVELOPE. Where a session carries slots, its own
     `startAt` is the first sitting's start and its `endAt` is the last one's
     end, so everything that reads the flat shape — `ILT-01`'s *Next session*,
     the course outline, `GLB-36` — keeps saying exactly what it said before.

     🚩 AND THE IDS ARE STABLE, which fixes a bug rather than merely tidying
     one. They were `uid('slot')`, minted fresh on every call, so an attendance
     mark — stored by `DOM-160` against the slot id — was lost on reload, and
     `CRS-10` had to cache the whole projection for the life of the page or its
     own buttons would address slots that no longer existed. `slot_<session>_<n>`
     is derived from the row, so a register survives a refresh. */
  function seedSlots(s) {
    const rows = (s.slots && s.slots.length) ? s.slots : [{}];
    return rows.map((row, i) => {
      const modality = row.modality || s.delivery;
      const roomId = row.roomId !== undefined ? row.roomId : s.roomId;
      return {
        id: `slot_${s.id}_${i + 1}`,
        /* The session's own title is the last fallback rather than `''` — a
           sitting has to be named (`slotErrors` has required it since the
           settings panel was built), and naming it after the batch it is the
           only sitting of is true, if dull. */
        name: row.name || s.slotName || s.title || '',
        description: row.description || '',
        modality: modality === 'online' ? 'online' : 'in_person',
        date: String(row.start || s.startAt || '').slice(0, 10),
        start: row.start || s.startAt || null,
        end: row.end || s.endAt || null,
        /* THE ROOM'S NAME, NOT ITS ID — the builder holds the name, and the
           seed (the real `ilt_session` shape) holds the key. An id with no
           matching room reads as no venue rather than as a raw key. */
        venueRef: ((window.LMS_ROOMS || []).find(r => r.id === roomId) || {}).name || '',
        link: row.link !== undefined ? row.link : (s.virtualLink || null),
        /* HYBRID (2026-11-27) — an in-person row may ask for a meeting too
           (`onlineMeeting`), and either kind may pin Teams on or off
           (`autoTeams`; absent = Teams when there is no pasted link). */
        onlineMeeting: !!row.onlineMeeting,
        autoTeams: row.autoTeams !== undefined ? row.autoTeams : null,
        /* 🚩 INSTRUCTORS AND ZONE ARE THE SLOT'S (2026-11-23). The flat seed
           holds both on the session, so every sitting inherits them — a row
           may override either with its own. */
        instructorIds: (row.instructorIds || s.instructorIds || []).slice(),
        /* `notStartedFrom` on the session (2026-11-27): slots from that index
           on have not started — see `slotNotStarted`. */
        notStarted: s.notStartedFrom != null && i >= Number(s.notStartedFrom),
        /* 🚩 `started` IS THE SEED'S ALONE (owner call 2026-12-02: *"disable
           edit on the slots whose time has already passed or started"*). Same
           seeded answer as `notStarted`, read the other way — but only a SEEDED
           slot carries it, so a slot added or duplicated in the builder is
           never locked (`notStarted` absent reads as markable, which would
           have locked every new slot). See `slotStarted`. */
        started: !(s.notStartedFrom != null && i >= Number(s.notStartedFrom)),
        timezone: row.timezone || s.timezone || ILT_DEFAULTS().timezone || 'Asia/Kolkata',
        colour: null,
      };
    });
  }

  function fromSeed(id) {
    const record = blank();
    if (!id) { return null; }
    /* 🚩 THROUGH `GLB-51` SINCE 2026-11-12, falling back to the raw seed.
       The store is seed + this browser's edits, so an event cloned, renamed or
       re-statused from `ILT-01` opens here as the admin left it — before today
       this read the frozen seed and a clone could not be opened at all. The
       fallback matters: `CRS-03` is a second host and does not load the store,
       so `all` has to resolve either way. */
    const all = (window.LMSIltStore ? LMSIltStore.apply() : null) || window.LMS_ILT_EVENTS || [];
    const ev = all.find(x => x.id === id);
    if (!ev) { return null; }
    record.id = ev.id;
    /* The seed has no `no` — it predates the event level having an ID of its own
       (B6.2). Derived from position so each seeded event reads differently;
       every one printing EVT-00001 would look like a bug in the sequence rather
       than a gap in the seed. 🚩 The seed wants the column. */
    record.no = ev.no || `EVT-${String(all.indexOf(ev) + 1).padStart(5, '0')}`;
    record.code = ev.code || '';
    record.name = ev.name || '';
    record.description = ev.description || '';
    record.provider = ev.provider || null;
    /* 🚩 THE SEED HAS CARRIED THIS SINCE 2026-09-09 AND NOTHING READ IT (found
       2026-11-10, wiring Category into the settings panel). `ILT-01` files and
       filters events by `folderId`, so every seeded event HAS a category on the
       list — and opening one in the builder read a record that did not have the
       key, so the panel would have shown *No category* for an event filed under
       Financial Crime, and saving would have un-filed it. */
    record.folderId = ev.folderId || null;
    /* 🚩 THE RECORD'S OWN STATUS, NOT A HARD-CODED WORD (2026-11-12). This read
       `record.status = 'published'` from the day the four states were added,
       which §12.239 (1) recorded as the open half: *`fromSeed` hard-codes
       `published` on anything in the module*. `GLB-51` holds a real one now and
       defaults an untouched seeded event to exactly that word, so the literal
       moves into the store where it can be overwritten instead of sitting here
       where it could not. */
    record.status = ev.status || 'published';
    /* 🚩 EVENT-LEVEL `publishedWas` (2026-12-29) — the event's own field
       baseline for the approver's *Event details* diff, the mirror of a
       session's `publishedWas`. Preview-only, like the session one; `ILT-02`
       lays it over the page-open snapshot (§12.88 / §12.295(4)). */
    record.publishedWas = ev.publishedWas || null;

    /* THE SEED IS FLAT and B6's model is not: a seeded session carries
       `startAt`/`endAt`/`roomId`/`virtualLink`/`delivery` directly, because it
       was built to the 2026-08-27 field sheet, which had no slot level. The
       sittings come from `seedSlots` — see its note for the preview-only
       `slots` array a session may now carry, and for why the flat row is the
       envelope of them when it does. */
    record.sessions = (window.LMS_ILT_SESSIONS || [])
      .filter(s => s.eventId === ev.id)
      .map((s, i) => ({
        id: s.id,
        /* Same for the session: the seed carries a tenant `code` and no
           system ID, so the ID is derived from position within the event. */
        no: `SES-${String(i + 1).padStart(5, '0')}`,
        code: s.code || '',
        name: s.title || '',
        description: s.description || '',
        instructorIds: (s.instructorIds || []).slice(),
        capacity: s.capacityMax || null,
        minRegistration: null,
        /* A SEEDED SESSION TAKES THE SAME DEFAULTS A NEW ONE DOES (2026-11-10).
           The seed predates all five of these fields, so they were hard-coded
           here as well as in `addSession` — two copies of one tenant default,
           already disagreeing with the sheet's fallback. One source now. */
        /* A seeded `fullBehaviour` wins over the default (2026-11-24): two
           sessions carry one so both of `DOM-159`'s queue variants exist. */
        /* `approval` is retired (2026-12-03) and reads as `waitlist`. */
        fullBehaviour: (fb => (fb === 'approval' ? 'waitlist' : fb))(
          s.fullBehaviour || ILT_DEFAULTS().sessionCapacityFullBehavior || 'show_full'),
        autoManageWaitlist: ILT_DEFAULTS().autoManageWaitlist !== false,
        offerWindowHours: ILT_DEFAULTS().waitlistOfferWindowHours || 24,
        /* 🚩 A DATE, NOT AN INSTANT. The seed carries `registrationClosesAt` as
           a full timestamp; the field is a date and the rule is 23:59 on it, so
           the time half is dropped rather than rendered into a control that
           cannot show it. */
        registrationDeadline: s.registrationClosesAt ? String(s.registrationClosesAt).slice(0, 10) : null,
        attendanceRule: 'all',
        attendanceSlots: null,
        attendanceMethod: ILT_DEFAULTS().attendanceMethod || 'manual',
        /* The seed's own `qrAttendance` (1/0) — the toggle that replaced the
           method dropdown (2026-11-27). */
        qrAttendance: !!s.qrAttendance,
        timezone: s.timezone || ILT_DEFAULTS().timezone || 'Asia/Kolkata',
        feedbackForm: ILT_DEFAULTS().defaultIltSessionFeedbackForm || null,
        tried: false,
        published: s.status !== 'draft',
        cancelled: s.status === 'cancelled',
        registered: (s.registrations && s.registrations.registered) || 0,
        /* `roster` (2026-11-26): a seeded session may NAME its people —
           `{ registered, waitlisted, requested: [employeeId], offers: {id:
           hoursAgo} }` — so one course can demo every queue state with
           different people on every batch. `DOM-159` reads it; absent, it
           derives the split as before. */
        roster: s.roster || null,
        slots: seedSlots(s),
      }));
    /* `GLB-45` FOR SESSIONS — THE PUBLISHED BASELINE (owner call 2026-12-01:
       *"there is no versioning concept but there will be a maker checker and
       draft state handling that will be needed from published. and since the
       publish is at a session level we need to handle it at that level"*).
       Every live session carries `publishedSnapshot`, what learners currently
       get. A seed row may name `publishedWas`, the values that were live
       before the edits now sitting on it, which is how a seeded session opens
       with unpublished changes; without it the snapshot IS the record. */
    record.sessions.forEach(sx => {
      if (!sx.published || sx.cancelled) { return; }
      const row = (window.LMS_ILT_SESSIONS || []).find(r => r.id === sx.id) || {};
      sx.publishedSnapshot = sessionBaseline(sx, row.publishedWas);
    });
    return record;
  }

  /* A session as published: a deep copy without the view flags and the
     baseline itself. `was` lays earlier values over it — session keys
     directly, slot keys under `slots: { <slotId>: {...} }`. */
  const SNAP_SKIP = ['publishedSnapshot', 'tried'];
  function sessionBaseline(sess, was) {
    const copy = JSON.parse(JSON.stringify(sess, (k, v) => (SNAP_SKIP.includes(k) ? undefined : v)));
    const w = was || {};
    Object.keys(w).forEach(k => { if (k !== 'slots') { copy[k] = JSON.parse(JSON.stringify(w[k])); } });
    Object.keys(w.slots || {}).forEach(id => {
      /* `null` (2026-12-02, first user `ilte_007`): the slot was NOT in the
         published version — it was added since, so the baseline drops it and
         `sessionChanges` reports it as added. */
      if (w.slots[id] === null) {
        copy.slots = (copy.slots || []).filter(x => x.id !== id);
        return;
      }
      const sl = (copy.slots || []).find(x => x.id === id);
      if (sl) { Object.assign(sl, JSON.parse(JSON.stringify(w.slots[id]))); }
    });
    return copy;
  }

  /* The component's own panels. Built once per instance and appended to the
     body: a host should not have to carry markup for a component's chrome, and
     two hosts carrying slightly different copies of it is how the settings panel
     came to differ from the preview panel in the first place. */
  function buildChrome(n) {
    const wrap = document.createElement('div');
    wrap.className = 'iltb-chrome';
    wrap.innerHTML = `
      <div class="csp-backdrop" data-iltb="side-back"></div>
      <aside class="overlay-panel lo-panel" data-iltb="side" aria-label="Settings" aria-hidden="true">
        <div class="lo-panel__head">
          ${/* BACK (2026-11-25) — on the session's Resources view (back to the
               form) and on the *Time slots* chain Add session opens (back to
               Edit session). `panelBack` decides which. */''}
          <button class="cb-icon-btn lap__back" type="button" data-iltb="side-back-step" hidden
                  aria-label="Back to session" data-tooltip="Back"
                  style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          ${/* The head's subtext slot (2026-11-25): the TIME SLOT panel names the
               session it belongs to, so a chain of *Add* → *Create another* never
               loses track of which batch is being filled. */''}
          <span class="lo-panel__headtext">
            <h2 class="lo-panel__title" data-iltb="side-title">Settings</h2>
            <span class="cb-mat__meta" data-iltb="side-sub" hidden></span>
          </span>
          <button class="cb-icon-btn" type="button" data-iltb="side-close" aria-label="Close"
                  style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
          </button>
        </div>
        <div class="lo-panel__body lo-panel__body--flat sds-scroll" data-iltb="side-body"></div>
        <div class="lo-panel__foot" data-iltb="side-foot" hidden></div>
      </aside>

      <div class="csp-backdrop" data-iltb="pv-back"></div>
      <aside class="overlay-panel ap-panel" data-iltb="pv" aria-label="Event preview" aria-hidden="true">
        <div class="ap-panel__head">
          <div class="ap-panel__id">
            <h2 class="ap-panel__title" data-iltb="pv-title">Preview</h2>
          </div>
          <button class="course-listing__icon-btn" type="button" data-iltb="pv-close" aria-label="Close preview"
                  style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
          </button>
        </div>
        <div class="ap-panel__body">
          <div class="ap-stage"><div class="ap-stage__scroll" data-iltb="pv-body"></div></div>
        </div>
      </aside>
      ${/* The materials picker. On the component's own chrome, like the panels:
           a host should not have to carry markup for this component's plumbing,
           and two hosts carrying slightly different copies of it is how the
           settings panel came to differ from the preview panel. */''}
      <input type="file" data-iltb="mat-file" multiple hidden
             accept=".jpg,.jpeg,.png,.gif,.pdf">`;
    document.body.appendChild(wrap);
    const q = k => wrap.querySelector(`[data-iltb="${k}"]`);
    return {
      wrap,
      side: q('side'), sideBack: q('side-back'), sideBody: q('side-body'),
      sideFoot: q('side-foot'), sideTitle: q('side-title'), sideSub: q('side-sub'), sideClose: q('side-close'),
      sideBackStep: q('side-back-step'),
      pv: q('pv'), pvBack: q('pv-back'), pvBody: q('pv-body'),
      pvTitle: q('pv-title'), pvClose: q('pv-close'),
      matFile: q('mat-file'),
    };
  }

  /* ===========================================================================
     THE PURE HALF OF THIS COMPONENT — above `mount`, and therefore exportable
     ---------------------------------------------------------------------------
     Moved here on 2026-11-11, when `CRS-10`'s Sessions tab needed the session
     card and `LMSIltBuilder.sessionCardHtml` could not see it.

     🚩 THE TRAP, WRITTEN DOWN BECAUSE IT COST AN HOUR AND LOOKS LIKE NOTHING:
     almost everything in this file lives INSIDE `mount()`, written at the same
     two-space indent as the module's own declarations. `esc`, `ICONS`,
     `fmtDate`, `factHtml`, `slotWhere` and the rest READ as module-level and
     are not — only `blank`, `fromSeed` and `buildChrome` above `mount` ever
     were, which is exactly what the `ROOMS()` note already says in passing
     (*"reads `window.LMS_ROOMS` inline there because it is module-level and
     these were not"*). So the IIFE's `return { … }` cannot name any of them,
     and a `sessionCardHtml: sessionChoiceHtml` added to it throws
     `is not defined` at load — taking the whole component down, on every page
     that loads it, for a line that parses perfectly.

     What moved is the PURE half and only that: escaping, the fixed clock, the
     instructor lookup, the icon set, the five session states, the date and time
     formatters, the fact column, and the session card itself. Not one of them
     reads `state`, `cfg` or `el`. Everything that does — `sessionById`,
     `notify`, `touch`, `PROVIDERS`, the panels, the handlers — stayed inside
     `mount` where it belongs, and still sees all of this through the closure,
     so no call site changed.

     🚩 THE RULE THIS SETS: anything `mount` needs a copy of per instance stays
     in `mount`; anything that is a function of its ARGUMENTS belongs up here.
     A helper added below that only transforms a session or a slot is in the
     wrong place, and the next export will find out the same way this one did.
     ======================================================================== */


  /* 🚩 NO `esc` HERE. `mount` carried its own, identical to the module's at the
     top of this file — harmless while the two were in different scopes and a
     redeclaration the moment this half came up to join it. The one above is the
     one everything now uses, which is what it should always have been. */
  /* THE SAME FIXED INSTANT `ILT-01` READS (`LMS_ILT_NOW`, in the seed beside the
     dates it is relative to). This page used the real clock, so with the seed
     dated around August 2026 every batch here read Completed while the list one
     click away called the same three upcoming. A demo cannot be two dates. */
  const NOW = () => new Date(window.LMS_ILT_NOW || Date.now());
  /* 🚩 A SEEDED FLAG, NOT THE CLOCK (owner call 2026-11-27: *"I dont want
     this to follow the actual time to mark these states since that will
     create a problem when i am presenting this on a later day"*). Reading
     the slot's start against the date made every future slot read *Not
     started yet* at once, and would change the demo day by day. A slot is
     not started when the seed says so (`notStarted`, set by the session's
     `notStartedFrom` in `fromSeed`) — so a session can show its first slot
     markable and the rest not, and look the same on any day. A slot added in
     the builder carries no flag and stays markable. */
  const slotNotStarted = sl => !!(sl && sl.notStarted);
  /* A CANCELLED SESSION HAS NO REGISTER (owner call 2026-12-03: *"attendance
     should not be clickable and say session cancelled"*) — plain text where
     the count-link was, on the card and in the table alike. Checked before
     *Not started yet*: cancelled is the stronger reason. */
  const CANCELLED_ATT = '<span class="iev-adm__notyet">Session cancelled</span>';
  /* A slot that has started (or finished) can no longer be edited — only
     duplicated (owner call 2026-12-02). The seeded flag, not the clock, for the
     reason above; copies clear it (`Duplicate slot`, the panel's clone, a
     duplicated session). */
  const slotStarted = sl => !!(sl && sl.started);
  const STARTED_WHY = 'Slot already started and cannot be edited. It can only be duplicated.';

  /* THE SLOT PENCIL, ONE MARKUP FOR THE CARD AND THE TABLE. A started slot
     draws it disabled with `STARTED_WHY` on a wrapper — a disabled control
     fires no hover (`adminAssignBtnHtml`'s rule). `small` is the table's SDS
     Small. `active` is the card's open-panel highlight. */
  function slotEditBtn(sess, slot, small, active) {
    const sz = small ? ' sds-btn-icon--s' : '';
    const nm = esc(slot.name || 'this time slot');
    if (slotStarted(slot)) {
      return `<span class="iev-btn-why" data-tooltip="${esc(STARTED_WHY)}">
        <button class="sds-btn-icon${sz}" type="button" disabled
                aria-label="Edit ${nm} (already started)">${ICONS.edit}</button></span>`;
    }
    return `<button class="sds-btn-icon${sz}${active ? ' is-active' : ''}" type="button" data-iev-act="slot-settings"
              data-iev-id="${esc(slot.id)}" data-iev-sid="${esc(sess.id)}"
              aria-label="Edit ${nm}" data-tooltip="Edit slot">${ICONS.edit}</button>`;
  }

  /* 🚩 A DELETED SLOT STAYS ON THE LIST UNTIL THE CHANGES ARE PUBLISHED (owner
     call 2026-12-02: *"handle deleted slots as disabled untill the changes are
     published"*). Removing a slot from a PUBLISHED session takes it out of the
     record, but learners still have it — the baseline (`publishedSnapshot`)
     does — so a list that simply dropped it hid a held change with no field to
     hang a `Previous:` on. `DOM-115`'s deleted-resource row is the precedent
     (`lms-materials.js`, 2026-10-13): the row stays, disabled, tagged
     *Deleted*, and Restore replaces its actions. Publish moves the baseline and
     the row goes; Discard puts it back as a live slot.
     The ghosts are the SNAPSHOT's slots the record no longer has, flagged
     `removed`, each placed after the live slot that preceded it in the
     snapshot. Display only — nothing here writes `sess.slots`. Drafts and
     cancelled sessions have no baseline, so a removal there is immediate. */
  function removedSlots(sess) {
    const snap = sess && sess.published && !sess.cancelled ? sess.publishedSnapshot : null;
    if (!snap) { return []; }
    const live = new Set((sess.slots || []).map(x => x.id));
    return (snap.slots || []).filter(x => !live.has(x.id));
  }
  function slotsWithRemoved(sess) {
    const live = (sess && sess.slots) || [];
    const gone = removedSlots(sess);
    if (!gone.length) { return live; }
    const order = (sess.publishedSnapshot.slots || []).map(x => x.id);
    const out = live.slice();
    gone.forEach(g => {
      let at = 0;
      for (let k = order.indexOf(g.id) - 1; k >= 0; k -= 1) {
        const j = out.findIndex(x => x.id === order[k]);
        if (j > -1) { at = j + 1; break; }
      }
      out.splice(at, 0, Object.assign({}, g, { removed: true }));
    });
    return out;
  }
  const slotDeletedTag = () => `<span class="course-table__status" data-tone="neutral"
      data-tooltip="Removed from this draft. Learners still have it until you publish.">Deleted</span>`;
  function slotRestoreBtn(sess, slot, small) {
    return `<button class="sds-btn-icon${small ? ' sds-btn-icon--s' : ''}" type="button" data-iev-act="slot-restore"
              data-iev-id="${esc(slot.id)}" data-iev-sid="${esc(sess.id)}"
              aria-label="Restore ${esc(slot.name || 'this time slot')}" data-tooltip="Restore">${ICONS.restore}</button>`;
  }
  /* `DOM-164` · the slot's QR button (owner call 2026-11-27), admin mode and
     only on a session with *Enable QR based attendance* on. The host routes
     `data-ilt-qr` to `LMSIltRoster.openQr`. */
  const QR_GLYPH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h3M21 17v4h-4M17 17h.01"/></svg>';
  /* `small` — the table's 24px; the card's is the kebab's 32. */
  /* None on a CANCELLED session (2026-12-03) — nobody can check in to it.
     None on a FINALISED one either (owner call 2026-12-10: *"showing QR does
     not make sense for attendance finalised sessions"*) — a check-in would
     write a mark that only *Update attendance*, with a reason, may now write. */
  const slotQrBtn = (sess, sl, small) => (sess && sess.qrAttendance && !sess.cancelled && !finalised(sess)
    ? `<button class="sds-btn-icon${small ? ' sds-btn-icon--s' : ' iev-adm__qr--row'} iev-adm__qr" type="button" data-ilt-qr="${esc(sl.id)}"
               aria-label="Attendance QR for ${esc(sl.name || 'this slot')}" data-tooltip="Attendance QR">${QR_GLYPH}</button>`
    : '');
  const INSTRUCTORS = () => window.LMS_INSTRUCTORS || [];
  const instructorById = id => INSTRUCTORS().find(i => i.id === id) || null;
  /* ---- Icons -------------------------------------------------------------- */

  /* *Used in N courses* (owner call 2026-11-27: *"add info icon beside this
     to show course names on hover and make 2 courses a medium font"*). The
     count is `body/m/medium`; the names ride an info mark's tooltip, one a
     line — `usedInNames` from the host, which owns the course lookup. No
     names, no mark. */
  /* The pending-queue mark beside a seat count — SDS Exclamation-Circle, 16,
     filled, `icon-feedback-warning` with the negative cut-out; *N waiting* on
     hover and for screen readers. Its own `data-tooltip` wins over the seat
     button's *Manage registrations* (the tooltip reads the nearest one). */
  const PEND_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v6.2M12 16.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const pendHtml = n => `<span class="iev-adm__pend" role="img" aria-label="${n} waiting" data-tooltip="${n} waiting">${PEND_ICON}</span>`;
  const USED_IN_INFO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>';
  function usedInHtml(n, names) {
    const list = (names || []).filter(Boolean);
    return `Used in <span class="ap-fact__em">${n} course${n === 1 ? '' : 's'}</span>${list.length
      ? `<span class="spc-reuse__info" tabindex="0" role="note" aria-label="${esc(list.join(', '))}"
               data-tooltip="${esc(list.join('\n'))}">${USED_IN_INFO}</span>` : ''}`;
  }
  const ICONS = {
    restore: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    /* 2026-11-25 — the admin card's *Assign learners* (`DOM-162`, people mode). */
    userPlus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M19 8v6M16 11h6"/></svg>',
    /* 2026-11-23 — the Sessions header's view pair and filter (`SPC-01`'s and
       `DOM-75`'s own glyphs), and `DOM-91`'s row chevron and expand-all box. */
    viewCards: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    viewList: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    filter: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
    chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    boxPlus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
    boxMinus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12h8"/></svg>',
    /* A paperclip, not `GLB-38`'s upload arrow: the arrow is what a DROPZONE
       says (put a file here), and this control opens a picker. */
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.5 12.6 21a5 5 0 0 1-7.1-7.1l8.5-8.4a3.3 3.3 0 1 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    /* `GLB-23`'s own glyph, at the dot's 14px. Only the FALLBACK path draws it —
       where `LMSSettingsFields` is loaded the component supplies its own, and
       two drawings of one mark on one page is how they come to differ. */
    info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/></svg>',
    /* 🚩 A LOCATION PIN, NOT A BUILDING (`[Figma qQgKJmYhSgDt0UUZdRoMWW 730-30724]`,
       owner reference 2026-11-10). The node names its instance *Location Pin*,
       and the glyph has to cover a room, a campus and a city — a building said
       *office* about a line that is often just *Mumbai HQ · Training Room 1*. */
    room: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.5s7-5.9 7-11.5a7 7 0 1 0-14 0c0 5.6 7 11.5 7 11.5Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    /* The ONLINE counterpart (owner call 2026-11-10: *"for location, when it is
       online, have a video icon with 'online - meeting link'"*). A camera, not
       the chain link that was here: the row is answering WHERE this sitting
       happens, and *on a call* is a place in a way that *a URL exists* is not. */
    video: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="12.5" height="12" rx="2.5"/><path d="M15 10.8l4.6-2.6a.6.6 0 0 1 .9.5v6.6a.6.6 0 0 1-.9.5L15 13.2"/></svg>',
    link: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
    warn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
    calendar: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    /* The pencil every other surface uses for "change this where it is set". */
    pencil: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    /* THE SAME GLYPH AT BUTTON SIZE. `pencil` is 13 because it sits beside 13px
       text; an icon BUTTON standing next to the 16px kebab has to be 16 or the
       pair sits visibly unequal. Same path either way — one shape, two sizes,
       not two drawings of a pencil. */
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    /* SDS Add-Square (`GLB-53`'s `add-square`, drawn here because not every
       host of this builder loads `lms-icons.js`) — the session head's add-slot
       button, 2026-12-15. */
    addSquare: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M2 3.41667C2 2.63427 2.63427 2 3.41667 2H12.5833C13.3658 2 14 2.63426 14 3.41667V12.5833C14 13.3658 13.3658 14 12.5833 14H3.41667C2.63427 14 2 13.3658 2 12.5833V3.41667ZM3.41667 3C3.18655 3 3 3.18655 3 3.41667V12.5833C3 12.8135 3.18655 13 3.41667 13H12.5833C12.8135 13 13 12.8135 13 12.5833V3.41667C13 3.18654 12.8135 3 12.5833 3H3.41667Z" fill="currentColor"/><path fill-rule="evenodd" clip-rule="evenodd" d="M8 4.75C8.27614 4.75 8.5 4.97386 8.5 5.25V10.75C8.5 11.0261 8.27614 11.25 8 11.25C7.72386 11.25 7.5 11.0261 7.5 10.75V5.25C7.5 4.97386 7.72386 4.75 8 4.75Z" fill="currentColor"/><path fill-rule="evenodd" clip-rule="evenodd" d="M4.75 8C4.75 7.72386 4.97386 7.5 5.25 7.5H10.75C11.0261 7.5 11.25 7.72386 11.25 8C11.25 8.27614 11.0261 8.5 10.75 8.5H5.25C4.97386 8.5 4.75 8.27614 4.75 8Z" fill="currentColor"/></svg>',
    /* ✓ / ✕ for the inline name editor, matching `OBJ-01`'s. */
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg>',
    close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  /* ---- Session state, derived (B6.9) --------------------------------------
     *"Only Draft and Cancelled are set by a person; the other three are derived
     from the slot dates and from whether attendance has been finalised, so
     nobody has to remember to move a session on."*

     So a session stores `draft` or `cancelled` and nothing else — every other
     value is computed here. That is why there is no state control in the session
     panel: it would be a field that lies four times out of five. */
  /* 🚩 `tone`, NOT `cls` (2026-11-10). The five states are drawn by the house
     PRIMARY status badge now (`.course-table__status[data-tone]`), which has
     four tones — so the mapping is stated here, once, rather than in five
     stylesheet rules this component owned alone:
       draft → neutral · scheduled → info · in progress → warning ·
       completed → success · cancelled → neutral.
     Every one of those is the colour the old `.iev-state` chip already used; the
     component changed, the vocabulary did not. `cancelled` shares `neutral` with
     `draft` and is told apart by its word — the chip drew it in a lighter grey,
     which the primary badge has no slot for and which was never the thing
     carrying the meaning. */
  const SESSION_STATE_META = {
    draft:      { label: 'Draft',       tone: 'neutral' },
    scheduled:  { label: 'Scheduled',   tone: 'info' },
    progress:   { label: 'In progress', tone: 'warning' },
    completed:  { label: 'Completed',   tone: 'success' },
    cancelled:  { label: 'Cancelled',   tone: 'neutral' },
  };

  function sessionState(sess) {
    if (sess.cancelled) { return 'cancelled'; }
    if (!sess.published) { return 'draft'; }
    const slots = (sess.slots || []).filter(s => s.start && s.end);
    if (!slots.length) { return 'draft'; }
    const now = NOW();
    const first = new Date(slots.reduce((a, s) => (s.start < a ? s.start : a), slots[0].start));
    const last = new Date(slots.reduce((a, s) => (s.end > a ? s.end : a), slots[0].end));
    if (now < first) { return 'scheduled'; }
    /* B6: Completed is "all slots finished AND attendance finalised". Attendance
       is `ILT-03`, so a finished session sits in `completed` here and the
       distinction lands with the attendance surface rather than being faked. */
    if (now > last) { return 'completed'; }
    return 'progress';
  }

  /* ---- Formatting --------------------------------------------------------- */

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function fmtDate(iso) {
    if (!iso) { return null; }
    const d = new Date(iso);
    if (isNaN(d)) { return null; }
    return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }
  /* 🚩 TWELVE HOUR, AM/PM (`[Figma qQgKJmYhSgDt0UUZdRoMWW 730-30724]`, 2026-11-10:
     *12:30 PM - 1:00 PM*). It was zero-padded 24-hour, which put the row at odds
     with the panel that writes it — `<input type="time">` renders in the
     viewer's locale and shows *09:30 AM* in the slot form — so one sitting read
     two ways a scroll apart. No leading zero on the hour, which is what the
     reference prints and what a clock face says. */
  function fmtTime(iso) {
    if (!iso) { return null; }
    const d = new Date(iso);
    if (isNaN(d)) { return null; }
    const h = d.getHours();
    const h12 = h % 12 || 12;
    return `${h12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
  /* 🚩 `fmtDuration` IS GONE (2026-11-23): its last reader was the slot
     panel's Duration row, which the owner's reference drops. */

  /* The date, in the three pieces the card stacks: `[Figma-less owner reference,
     2026-09-09]` — a month over a large day over the year, which is how a date
     reads at a glance in a list of them. Null when the slot has no date yet; the
     block then draws its own empty state rather than printing "No date set" as a
     sentence in the middle of the row. */
  function dateParts(iso) {
    if (!iso) { return null; }
    const d = new Date(iso);
    if (isNaN(d)) { return null; }
    return { mon: MONTHS[d.getMonth()].toUpperCase(), day: String(d.getDate()).padStart(2, '0'), yr: d.getFullYear() };
  }

  /* One labelled column. `value` null prints the not-set voice rather than an
     empty cell — a blank under a label reads as a rendering fault, and these are
     exactly the fields the gap warning is counting. */
  /* `value` is TEXT and is escaped. `opts.html` is a rendered component and is
     not — the instructor column holds `GLB-34`'s cell, which is markup by the
     time it gets here. Two parameters rather than one that guesses: a helper
     that decides whether to escape by sniffing its input is one bad record away
     from injecting a record's own text. */
  function factHtml(label, value, sub, edit, html) {
    return `
      <span class="iev-fact">
        <span class="iev-fact__k">${esc(label)}</span>
        ${/* THE TEXT IS ITS OWN SPAN, and it is the only thing that truncates.
             With the value as a bare text node, `overflow: hidden` on the row
             clipped the PENCIL instead — a two-instructor session lost the
             control that edits it, which is the worst thing a long value could
             take with it. */''}
        ${/* A COMPONENT IS NOT PUT INSIDE `.iev-fact__t`. That span is the
             truncating text, and `markTruncated` reads its `textContent` — with
             `GLB-34`'s cell inside it, the whole hover card's text was measured,
             found clipped, and handed to the plain dark tooltip, which then
             printed "F A Instructors Farida Qureshi Arun Sethi" over the card
             that says it properly. A component manages its own truncation. */''}
        ${/* 🚩 THE `edit` SLOT IS DEAD AND THE PARAMETER IS KEPT (2026-11-10).
             Every caller now passes null — the owner removed the capacity and
             instructor pencils, which were the only two — so the branch that
             drew `.iev-fact__edit` is gone. The ARGUMENT position stays so the
             `html` caller's signature is unchanged; four of the six call sites
             already passed `null` here and would otherwise all have had to
             shuffle up by one for a removal that is about the card, not about
             the helper. */''}
        <span class="iev-fact__v${(value || html) ? '' : ' is-unset'}">${html || `<span class="iev-fact__t">${
          esc(value || 'Not set')}${
          value && sub ? `<span class="iev-fact__sub">${esc(sub)}</span>` : ''}</span>`}</span>
      </span>`;
  }

  function slotWhen(slot) {
    const d = fmtDate(slot.start);
    if (!d) { return 'No date set'; }
    const t = fmtTime(slot.start), e = fmtTime(slot.end);
    return `${d} · ${t}${e ? `–${e}` : ''}`;
  }

  /* =============================================================================
     THE SESSION CARD, AT MODULE SCOPE — one card, two readers
     -----------------------------------------------------------------------------
     Lifted out of `mount()` on 2026-11-11, when `CRS-10` gained a **Sessions**
     tab (owner call: *"use a UI similar to the ILT preview but since it is an
     admin view, it will not have a registration button, instead at a session
     level the capacity will be clickable to manage registrations"*).

     🚩 WHY A LIFT AND A `mode`, RATHER THAN A SECOND RENDERER IN `CRS-10`. The
     card is four columns on a shared grid, a grey head, a date block and a slot
     list — and it already serves two readers by reusing ONE function (the 09-09
     call: *"use the same layout as the ILT creation of sessions for preview as
     well"*). A third copy in the course page would have been the fork the
     working rules forbid outright, and the first thing to drift would be the
     column alignment, which is the one property three hosts cannot each own.

     What the modes change is only what the four columns SAY, which is the
     distinction the learner/admin split already drew:

       mode            SEATS column            ACTIONS column     SLOT's 4th cell
       ------------    --------------------    ---------------    ---------------
       `learner`       "4 seats left"          Register button    empty
       `admin`         "16 / 20" as a BUTTON   empty              Attendance button

     🚩 THE ADMIN'S HOOKS ARE NOT `data-iev-act`. That attribute is dispatched by
     `mount()`'s own delegated listener, which is not present on a page that only
     borrowed the renderer — a host would be emitting a hook nothing listens to,
     and worse, a host that DID mount a builder would fire the builder's handler
     instead of its own. `data-ilt-capacity` and `data-ilt-attend` carry the
     session and slot id for the host to bind, and the builder never listens to
     either.

     These five are pure functions of `sess` — no `state`, no `el` — which is why
     the lift is mechanical. `learnerSessions()` and `previewHtml()` stayed in
     `mount()`: they read `state.sessions` and are about one open builder.
     ========================================================================== */
  const sessionStart = sess => (sess.slots || [])
    .map(sl => sl.start).filter(Boolean).sort()[0] || null;
  const sessionFull = sess => !!sess.capacity && (sess.registered || 0) >= sess.capacity;
  const seatsLeft = sess => (sess.capacity ? Math.max(0, sess.capacity - (sess.registered || 0)) : null);

  /* What the button says, whether it can be pressed, and why not. One function,
     because the four full-behaviours and the deadline are one decision. */
  function registerCta(sess) {
    const deadline = sess.registrationDeadline ? new Date(sess.registrationDeadline) : null;
    if (deadline && deadline < NOW()) {
      return { label: 'Registration closed', disabled: true,
               why: `Registration closed on ${fmtDate(sess.registrationDeadline)}.` };
    }
    if (sessionFull(sess)) {
      if (sess.fullBehaviour === 'waitlist') {
        return { label: 'Join the waitlist', disabled: false,
                 why: 'This batch is full. A freed seat is offered to the queue in join order.' };
      }
      return { label: 'Full', disabled: true, why: 'Every seat on this batch is taken.' };
    }
    return { label: 'Register', disabled: false, why: null };
  }

  /* THE SAME CARD THE BUILDER DRAWS (owner call 2026-09-09: *"use the same
     layout as the ILT creation of sessions for preview as well"*).
     ---------------------------------------------------------------------------
     `.iev-sess` · `.iev-row` · `.iev-date` · `.iev-fact` — the classes, the four
     columns and the grey head are the admin card's, so a batch reads the same
     whichever side of the product you are on and there is one layout to keep
     right. What differs is only what the columns SAY:

       · CAPACITY becomes SEATS — an admin reads "16 / 20", a learner reads "4
         seats left". Same number, and only one of those two is a decision;
       · the gear and the kebab become the Register button, in the same cell;
       · a slot row has no actions at all, so its fourth cell is empty and the
         columns still land on the head's.

     The event's own description is on the panel above; THIS one is the batch's,
     which is the thing that differs between two dates of the same offering. */

  /* ---- A SLOT'S DATE BLOCK AND ITS TWO LINES, shared ------------------------
     Extracted 2026-11-11 (owner call: *"the layout here does not match the
     actual ILT builder where we had time slot name in one line and time and
     location in the line below it"*).

     🚩 THE PREVIEW CARD HAD THE OLD ROW AND NOBODY NOTICED FOR A DAY. The
     builder's slot row was rebuilt on 2026-11-10 into two lines — a name, then
     a clock and a room as icons — and `sessionChoiceHtml` kept drawing the
     four-column `TIME` / `LOCATION` version it had been copied from. Two
     renderers, one row, and the one nobody was editing silently became the old
     design. That is the same failure the card's own lift was meant to prevent,
     one level down, so the fix is the same shape: ONE function, called by both.

     What is NOT in here is the row's wrapper or its fourth cell — the builder
     puts a settings pencil there, the learner nothing, the admin an attendance
     button, and that is the only part that genuinely differs. */

  /* A DESCRIPTION, AS AN INFO DOT BESIDE THE NAME (owner call 2026-11-11: *"add
     info tooltips for session name and time slot name to show description on
     hover"*).
     ---------------------------------------------------------------------------
     🚩 IT REPLACES A PARAGRAPH, and that is what makes it a gain rather than a
     relocation. A session's description was a full line of prose between the
     card's head and its slot list (`.iev-pv__lead`) — so three batches of one
     event spent three lines on text that is usually one sentence of context and
     is read once. A slot's description was not drawn at all; the record has
     carried one since B6 and no surface showed it.
     Beside the name, both are reachable in the place you are already looking at
     the thing they describe, and the card stays the height of its facts.
     🚩 `GLB-23`'s own dot, via `LMSSettingsFields.infoDot` where the host loads
     it, with this file's `data-tooltip` as the fallback — `ILT-01`'s row and
     `CRS-10`'s tab do not load the settings module, and a dot that renders as
     nothing there would make the description unreachable on two of its three
     hosts. */
  function descDot(text) {
    const t = String(text == null ? '' : text).trim();
    if (!t) { return ''; }
    if (window.LMSSettingsFields && LMSSettingsFields.infoDot) { return LMSSettingsFields.infoDot(t); }
    return `<span class="lms-info-dot" tabindex="0" role="note"
                  aria-label="${esc(t)}" data-tooltip="${esc(t)}">${ICONS.info || ''}</span>`;
  }

  function slotBodyHtml(slot) {
    /* The date block reads the DAY, not the start — a slot dated but not yet
       timed has no `start`, and printing *no date* over a day the author has
       already chosen is the row disagreeing with the panel. */
    const d = dateParts(slot.start || (slot.date ? `${slot.date}T00:00` : null));
    const from = fmtTime(slot.start), to = fmtTime(slot.end);
    const time = from ? `${from}${to ? ` – ${to}` : ''}` : null;
    return `
      <span class="iev-date${d ? '' : ' is-empty'}" aria-hidden="${!d}">
        ${d
          ? `<span class="iev-date__mon">${esc(d.mon)}</span>
             <span class="iev-date__day">${esc(d.day)}</span>
             <span class="iev-date__yr">${esc(d.yr)}</span>`
          : `<span class="iev-date__mon">—</span>
             <span class="iev-date__day">··</span>
             <span class="iev-date__yr">no date</span>`}
      </span>
      <span class="iev-slot__text">
        ${/* 🚩 THE NAME LINE IS WITHHELD WHEN THERE IS NO NAME, rather than
             drawn empty or filled with *Untitled*. Most slots are never named —
             B6.4's implicit single sitting — so an empty first line would be the
             common case paying for the rare one, and a placeholder would invent
             a title the record does not have. */''}
        ${String(slot.name || '').trim()
          ? `<span class="iev-slot__name">${esc(slot.name)}${descDot(slot.description)}</span>`
          : ''}
        <span class="iev-slot__meta">
          <span class="iev-slot__bit${time ? '' : ' is-unset'}">
            <span class="iev-slot__mark" aria-hidden="true">${ICONS.clock}</span>
            <span class="iev-slot__bit-t">${esc(time || 'No time set')}</span>
            ${/* 🚩 NO DURATION ON THE ROW (owner call 2026-11-11: *"we dont
                 need this duration here"*). It rode the time range as an aside
                 — *9:00 AM – 5:00 PM 8h* — and it is the one fact on the line
                 that is DERIVED from the two beside it: both ends are printed,
                 so the row was doing the subtraction for a reader who can see
                 the operands. It cost a third grey value on a line that is
                 already time plus venue, and it will cost more now that a
                 session can stack several sittings. The slot panel
                 dropped its Duration row too on 2026-11-23. */''}
          </span>
          ${slotPlaces(slot).map(pl => `<span class="iev-slot__bit">
            <span class="iev-slot__mark${pl.online ? ' is-online' : ''}" aria-hidden="true">${pl.online ? ICONS.video : ICONS.room}</span>
            <span class="iev-slot__bit-t">${esc(pl.text)}</span>
          </span>`).join('')}
        </span>
      </span>`;
  }

  /* THE ADMIN CARD'S FOLD — state and behaviour, module-level (2026-11-23).
     ---------------------------------------------------------------------------
     One Set of open session ids and ONE delegated listener for every host of
     the admin card. The chevron toggles; so does the head's empty space (the
     builder's rule — the Seats number, the instructor hover card and the info
     dot keep their own jobs). Patched in place: a host repaint would rebuild
     the tab and drop the scroll, and the Set means the next repaint draws the
     card as the admin left it anyway. Bound once, at load — the component's
     pure half runs once per page. */
  const ADM_OPEN = new Set();
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) { return; }
    const sec = t.closest('.iev-adm__sess');
    if (!sec) { return; }
    const onChev = t.closest('[data-iev-admfold]');
    const onHead = t.closest('.iev-sess__head') && !t.closest('button, a, input, [tabindex], [data-hover-card]');
    if (!onChev && !onHead) { return; }
    const id = sec.dataset.ievAdm;
    if (!id) { return; }
    const open = !ADM_OPEN.has(id);
    if (open) { ADM_OPEN.add(id); } else { ADM_OPEN.delete(id); }
    sec.classList.toggle('is-collapsed', !open);
    admPatch(sec, open);
    admSyncExpandAll();
  });

  /* One card's fold, patched in place — the chevron's state and name follow. */
  function admPatch(sec, open) {
    sec.classList.toggle('is-collapsed', !open);
    const btn = sec.querySelector('[data-iev-admfold]');
    if (btn) {
      btn.setAttribute('aria-expanded', String(open));
      const nm = (sec.querySelector('.iev-sess__name') || {}).textContent || 'this session';
      btn.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} time slots in ${nm}`);
    }
  }
  /* *Expand all* for the admin cards (owner call 2026-11-26, `ILT-03`: *"add
     expand all toggle near the sessions header"*). The builder's own toggle
     (`sess-expand-all`) drives `state.closedSessions`, which this card does not
     read, so this is the ADMIN card's twin: same SDS Toggle + label, driven by
     `ADM_OPEN`, read off the cards on the page so any host gets it by printing
     `admExpandAllHtml`. A single fold keeps it honest (above). */
  /* SCOPED (2026-11-26): `CRS-10` now draws several events' lists on one page,
     so a toggle governs the cards inside its nearest `[data-adm-scope]` — the
     whole document where there is none (`ILT-03`, one event). */
  const admScopeOf = el => (el && el.closest && el.closest('[data-adm-scope]')) || document;
  function admSyncExpandAll() {
    document.querySelectorAll('.sds-toggle[data-ilt-admexpand]').forEach(t => {
      const all = [...admScopeOf(t).querySelectorAll('.iev-adm__sess')];
      const on = all.length > 0 && all.every(x => !x.classList.contains('is-collapsed'));
      t.setAttribute('aria-checked', String(on));
    });
  }
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest && e.target.closest('[data-ilt-admexpand]');
    if (!t) { return; }
    const all = [...admScopeOf(t).querySelectorAll('.iev-adm__sess')];
    const open = !(all.length > 0 && all.every(x => !x.classList.contains('is-collapsed')));
    all.forEach(sec => {
      const id = sec.dataset.ievAdm;
      if (!id) { return; }
      if (open) { ADM_OPEN.add(id); } else { ADM_OPEN.delete(id); }
      admPatch(sec, open);
    });
    admSyncExpandAll();
  });
  function admExpandAllHtml(list) {
    const on = (list || []).length > 0 && list.every(x => ADM_OPEN.has(x.id));
    return `<span class="iev-slots-expand iev-sec__expand">
      <button class="sds-toggle" type="button" role="switch" data-ilt-admexpand
              aria-checked="${on}" aria-label="Expand all sessions"></button>
      <button class="iev-slots-expand__label" type="button" data-ilt-admexpand>Expand all</button>
    </span>`;
  }

  /* THE ADMIN SESSION KEBAB (2026-11-26) — one delegated listener, like the
     fold above, so both hosts (`CRS-10`, `ILT-03`) get it without learning
     anything. One row today: *Import attendance*, a stub that announces the
     hand-off to the suite's Import Center (no import flow is specified here —
     §12.277). */
  document.addEventListener('click', e => {
    const k = e.target && e.target.closest && e.target.closest('[data-ilt-sessmenu]');
    if (!k || !window.LMSMenu) { return; }
    e.stopPropagation();
    /* 🚩 *Finalise attendance* (owner call 2026-12-10) — a finished session
       inside the auto-finalise window can be closed early by hand. Once
       finalised, *Import attendance* goes (owner: hide it — an import would
       bypass the reason `Update attendance` asks for) and the kebab is drawn
       disabled (`adminAssignBtnHtml`), so this never opens empty. */
    const R = window.LMSIltRoster;
    const id = k.getAttribute('data-ilt-sessmenu');
    const sess = R && R.session ? R.session(id) : null;
    const items = [{ value: 'import-attendance', label: 'Import attendance' }];
    if (sess && sessionState(sess) === 'completed' && !R.isFinalised(sess)) {
      items.push({ value: 'finalise', label: 'Finalise attendance' });
    }
    LMSMenu.open(k, items, v => {
      if (v === 'import-attendance' && window.LMSToast) { LMSToast.show('Redirecting to import center…'); }
      if (v === 'finalise') { R.confirmFinalise(id); }
    });
  });

  function sessionChoiceHtml(sess, opts) {
    const o = opts || {};
    const admin = o.mode === 'admin';
    /* THE ADMIN CARD FOLDS (owner call 2026-11-23: *"convert these to also
       accordion in both places"* — `CRS-10`'s Sessions tab and `ILT-03`). The
       open set is the MODULE's (`ADM_OPEN`), not a host's: this renderer is
       pure and two pages call it, so the fold and its memory live with the
       card and neither page had to learn anything. Closed by default, as the
       builder's cards and `CRS-10`'s event folds are. */
    const admOpen = admin && ADM_OPEN.has(sess.id);
    const cta = registerCta(sess);
    const left = seatsLeft(sess);
    const slots = (sess.slots || []).slice()
      .sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
    const instructors = (sess.instructorIds || []).map(instructorById).filter(Boolean);

    /* 🚩 THE ADMIN READS THE NUMBER THE HOST HOLDS, not `sess.registered`. The
       record's scalar is the seed's snapshot; `CRS-10` approves requests and
       the count has to move as it does. `o.registered` is that live number, and
       it falls back to the record so a host that passes nothing still draws
       something true. */
    const taken = admin && o.registered != null ? o.registered : (sess.registered || 0);
    const adminLeft = sess.capacity ? Math.max(0, sess.capacity - taken) : null;

    /* SEATS: "4 seats left" for the learner — a decision — against "16 / 20" for
       the admin, which is B6.10's pair, *neither number means anything alone*.
       🚩 THE NUMBER IS THE CONTROL — settled 2026-11-12 after a round trip.
       It was clickable (2026-11-11: *"the capacity will be clickable to manage
       registrations"*), then text with a *Manage registrations* button beside
       it, then clickable again: *"buttons are looking very heavy, instead lets
       make the numbers clickable for session and timeslot attendance and get
       rid of the buttons. sessions numbers open registrations panel, attendance
       opens the attendance panel"*. The middle step is what settles it — a card
       stacking one 24px bordered button per sitting put a column of chrome
       beside rows whose own content is 12px type, and on a six-batch event that
       is the heaviest thing on the page. Both numbers are links now, which is
       also the honest reading: the figure IS what the panel is about, so the
       click lands on its object rather than on a label for it. The verb lives
       in the tooltip, where a link's does.
       A pending count still rides the number the way `.cb-icon-btn--count`'s
       badge rides the paperclip — a session with people waiting has to say so
       without the panel being open. */
    const seatsHtml = admin
      ? `<button class="iev-pv__seats iev-adm__seats iev-adm__numlink${adminLeft === 0 ? ' is-out' : ''}"
                 type="button" data-ilt-capacity="${esc(sess.id)}"
                 data-tooltip="Manage registrations">
           ${/* 🚩 NO AVATAR PILE (owner call 2026-11-11, an hour after asking
                for one: *"remove avatar group, does not make much sense"*). It
                drew the first three people registered in front of the
                fraction. Tried and withdrawn: the roster has no photos, so the
                faces were three initials — *B I D* — which named nobody and
                read as a fourth and fifth thing to decode beside two numbers.
                The `people` option went with it; a pile wants photographs and
                a cell with room for them, and this has neither. */''}
           <span class="iev-adm__num">${taken}${sess.capacity ? ` / ${sess.capacity}` : ''}</span>
           ${/* 🚩 THE PENDING COUNT SAYS WHAT IT COUNTS (owner call 2026-11-11:
                *"write clearly as 3 waiting, writing 3 numbers does not make it
                very clear"*). It was a bare badge reading `3` next to `17 / 45`,
                which put THREE unlabelled numbers in a row — and the badge
                pattern it borrowed (`.cb-icon-btn__n` on the paperclip) works
                precisely because a paperclip has no other number on it. Here
                the glyph the number was supposed to qualify is itself a pair of
                numbers. One word fixes it and nothing else had to change. */''}
           ${/* 🚩 NOW A FILLED ALERT GLYPH (owner call 2026-11-27: *"convert
                this into a filled alert icon, on hover show 4 waiting"*) — the
                words moved into the tooltip, so the 2026-11-11 *say what it
                counts* rule still holds, one hover away. */''}
           ${o.pending ? pendHtml(o.pending) : ''}
         </button>`
      : (left == null
        ? '<span class="iev-pv__seats">Open registration</span>'
        : `<span class="iev-pv__seats${left === 0 ? ' is-out' : left <= 3 ? ' is-low' : ''}">${
            left === 0 ? 'No seats left' : `${left} seat${left === 1 ? '' : 's'} left`}</span>`);

    /* 🚩 ASSIGN LEARNERS AT THE END OF THE ADMIN HEAD (owner call 2026-11-25:
       *"add a user assignment icon (user with +) button at the end of session
       row which is to assign users to the session"*). OPT-IN (`o.assign`):
       `CRS-10` asks for it, `ILT-03` already has *Assign learners* on its
       header and does not. A Secondary icon-only button (`.cb-icon-btn`) with
       the verb in its tooltip; `data-ilt-assign` is the host's hook, the same
       family as `data-ilt-capacity`. 🚩 A batch that cannot take people —
       draft, cancelled, finished — keeps the button DISABLED with the reason on
       a wrapper (a disabled control fires no hover), so the column stays a
       column. */
    const assignHtml = admin && o.assign ? adminAssignBtnHtml(sess) : '';

    return `
      <section class="iev-sess iev-pv__sess${admin ? ' iev-adm__sess' : ''}${
                assignHtml ? ' iev-adm__sess--assign' : ''}${
                admin && sess.cancelled ? ' is-cancelled' : ''}${
                admin && !admOpen ? ' is-collapsed' : ''}" data-iev-adm="${esc(sess.id)}">
        <div class="iev-sess__head iev-row">
          ${admin ? `<span class="iev-sess__lead">
          <button class="lms-acc-chev" type="button" data-iev-admfold
                  aria-expanded="${admOpen}" aria-controls="ievAdmSlots-${esc(sess.id)}"
                  aria-label="${admOpen ? 'Hide' : 'Show'} time slots in ${esc(sess.name || 'this session')}">${ICONS.chevron}</button>` : ''}
          <span class="iev-sess__text">
            <span class="iev-sess__title">
              <span class="iev-sess__name">${esc(sess.name || 'Untitled session')}</span>${
                descDot(sess.description)}
            </span>
            ${/* 🚩 THE STATE BADGE IS THE ADMIN'S ONLY (2026-11-11). A learner
                 is offered published, uncancelled batches and nothing else —
                 `learnerSessions()` has filtered the rest out, so every chip
                 would read *Scheduled* and say nothing. An admin sees the whole
                 shelf, draft included, and which ones are live is the first
                 thing they are reading for. Same `SESSION_STATE_META` and the
                 same house badge `ILT-01`'s column and the builder's own card
                 draw, so one session is one state everywhere.
                 🚩 ON ITS OWN LINE UNDER THE NAME (owner call 2026-11-11:
                 *"status will be below the session name"*), which is
                 `.iev-sess__state`'s existing slot — the builder's own card has
                 put it there since the state chip was added, and the preview
                 card was the one place drawing it inline. Beside a name that
                 can run to *Branch Induction — September intake · Day 1* the
                 badge was being pushed off the measure by the title's own
                 length, so where it landed depended on what the batch was
                 called. */''}
            ${admin ? (() => {
              const m = SESSION_STATE_META[sessionState(sess)] || SESSION_STATE_META.draft;
              return `<span class="iev-sess__state"><span class="course-table__status" data-tone="${
                esc(m.tone)}">${esc(m.label)}</span>${finalisedHtml(sess)}</span>`;
            })() : ''}
          </span>
          ${admin ? '</span>' : ''}
          ${/* 🚩 CAPACITY SITS AT THE RIGHT-HAND END FOR THE ADMIN (owner call
               2026-11-11: *"keep capacity on the right most end"*), where the
               learner's Register button is — which is the symmetry that makes
               it right rather than merely asked for: the fourth cell is the
               cell you ACT in on this card, and for an admin the capacity IS
               the action. It also lands directly above the slot rows' Attendance
               buttons, so the two things an admin presses on an event form one
               column instead of two.
               The vacated second track is not left empty and is not closed up
               either — the NAME takes it, `span 2`. The grid is shared with the
               slot rows beneath (date · Time · Location · action), so dropping
               a track would walk Instructor and Seats off the columns under
               them; spanning keeps all four edges and hands the slack to the
               one cell that was being clipped. */''}
          ${admin ? '' : factHtml('Seats', null, null, null, seatsHtml)}
          ${factHtml(instructors.length > 1 ? 'Instructors' : 'Instructor', null, null, null,
            LMSPeople.cell(instructors, { label: 'Instructors', empty: 'To be confirmed', max: 3 }))}
          ${admin
            ? factHtml('Seats', null, null, null, seatsHtml) + assignHtml
            : `<span class="iev-sess__acts">
                 <button class="cf-btn cf-btn--primary iev-pv__cta" type="button"
                         data-iev-act="pv-register" data-iev-id="${esc(sess.id)}"
                         ${cta.disabled ? 'disabled' : ''}
                         ${cta.why ? `data-tooltip="${esc(cta.why)}"` : ''}>${esc(cta.label)}</button>
               </span>`}
        </div>

        <div class="iev-slots"${admin ? ` id="ievAdmSlots-${esc(sess.id)}"` : ''}>
          ${/* 🚩 THE DESCRIPTION PARAGRAPH IS GONE, not moved twice — it is the
               info dot on the name now. See `descDot`. */''}
          ${/* EVERY slot: a two-day session is two days a learner has to be free
               for, and a card showing only the first date is a promise the
               second day breaks. */''}
          ${slots.map(sl => `
              <div class="iev-slot iev-row">
                ${/* THE QR BUTTON AT THE ROW'S END (owner call 2026-11-27: *"place
                     it at the end of the row exactly how we placed the kebab
                     menu at session level"*) — out of the grid, pinned to the
                     right strip the slot row reserves for the head's assign +
                     kebab pair, on the kebab's own spot. */''}
                ${admin ? slotQrBtn(sess, sl) : ''}
                ${slotBodyHtml(sl)}
                ${/* THE SLOT'S INSTRUCTORS, ADMIN ONLY (owner call 2026-11-23:
                     *"add instructors to slots here as well"*) — the builder's
                     labelled fact, same cell, on the track under the head's
                     Instructor column (see `.iev-adm__sess .iev-slot`). A
                     learner's card does not get it: their row ends in nothing
                     and the head already names who runs the batch. */''}
                ${admin ? (() => {
                  const ppl = (sl.instructorIds || []).map(instructorById).filter(Boolean);
                  return factHtml(ppl.length > 1 ? 'Instructors' : 'Instructor', null, null, null,
                    LMSPeople.cell(ppl, { label: 'Instructors', empty: 'Not set', max: 3 }));
                })() : ''}
                ${/* The fourth cell. EMPTY for a learner — a slot row has no
                     actions, and the builder's own row keeps the cell for its
                     pencil, so dropping it here would put the two out of line.
                     🚩 FOR THE ADMIN IT IS ATTENDANCE (owner call 2026-11-11:
                     *"at a time slot level there will be attendance management"*)
                     — at the SLOT and not at the session, which is the whole
                     point of the level: a two-day batch is two registers, and a
                     learner who came on Tuesday and not on Wednesday is a fact a
                     session-level control cannot hold. The label carries how far
                     the register has got, so a list of slots says which ones are
                     still outstanding without opening any of them. */''}
                <span class="iev-sess__acts">${!admin ? '' : (() => {
                  const mk = o.attendance ? (o.attendance(sl.id) || null) : null;
                  const done = mk && mk.marked ? mk.marked : 0;
                  const of = mk && mk.total != null ? mk.total : taken;
                  const all = !!(of && done >= of);
                  return `
                    ${/* 🚩 THE COUNT COMES OUT OF THE BUTTON AND BECOMES A FACT
                         (owner call 2026-11-12: *"bring the 0/17 outside like we
                         have seats and have a mark attendance CTA beside it"*).
                         It was `<em>` inside the label, which made the control
                         read *Mark attendance 0/17* — a four-word string in
                         which the only CHANGING part was the least prominent,
                         and a button whose width moved as the register filled.
                         As a label–value pair it is the same anatomy as Seats
                         in the head directly above it, in the same column, so a
                         batch now reads down one edge: how many seats are
                         taken, then how many of them turned up. `.iev-fact`,
                         not new markup — this is the card's own pair. */''}
                    ${/* 🚩 THE NUMBER IS THE CONTROL HERE TOO (same 2026-11-12
                         call as the seats fraction — see `seatsHtml`). The
                         *Mark attendance* button it replaces was a bordered
                         24px control repeated once per SITTING, so a four-slot
                         batch drew four of them in a column: the heaviest thing
                         on a card whose own content is 12px type.
                         🚩 DRAWN EVEN WHEN NOBODY IS REGISTERED, as `0/0`
                         rather than withheld. The button used to carry the
                         route in that case; a fact that disappears would take
                         the only way into the register with it, and `0/0` is
                         the true answer to *how far has this got* on a sitting
                         with nobody in it. */''}
                    ${/* 🚩 NOT STARTED YET (owner call 2026-11-27: *"attendance
                         can only be marked when the slot time starts"*). Before
                         the slot's start the register cannot be opened, so the
                         value is plain text, not the number-link. `slotNotStarted`
                         is shared with the table's Attendance cell. */''}
                    <span class="iev-fact iev-adm__attfact${all ? ' is-done' : ''}">
                      <span class="iev-fact__k">Attendance</span>
                      <span class="iev-fact__v">${sess.cancelled ? CANCELLED_ATT : slotNotStarted(sl)
                        ? `<span class="iev-adm__notyet">Not started yet${descDot('Attendance can be marked once the slot starts.')}</span>`
                        : `<button
                           class="iev-adm__numlink" type="button"
                           data-ilt-attend="${esc(sl.id)}"
                           data-ilt-session="${esc(sess.id)}"
                           data-tooltip="Mark attendance"
                        ><span class="iev-adm__num">${done}/${of || 0}</span></button>`}</span>
                    </span>`;
                })()}</span>
              </div>`).join('')}
        </div>
      </section>`;
  }
  function slotWhere(slot) {
    if (slot.modality === 'online') {
      /* 🚩 ONE LINE FOR ONLINE, WHATEVER THE LINK (owner call 2026-11-10:
         *"for location, when it is online, have a video icon with 'online -
         meeting link'"*). It read *Online · join link set* / *Online · no link
         yet* — a location column reporting on the state of a FIELD, in a row
         whose other two facts report what the sitting IS. The missing link is
         not lost by this: `slotErrors` refuses to save an online slot without
         one, which is a better place to say it than a grey line on a card. */
      return 'Online - meeting link';
    }
    /* THE VALUE ITSELF, now that it is one (2026-11-11). It was a room id
       resolved through a lookup; a venue that is free text is already the thing
       the fact column prints. */
    return String(slot.venueRef || '').trim() || 'No venue yet';
  }

  /* 🚩 BOTH PLACES, WHEN A SLOT HAS BOTH (owner call 2026-11-27: *"now that
     online can also have venue and offline can have a meeting link, handle
     this scenario as well"*). The slot form has allowed it since 2026-11-26 —
     an in-person slot with *Enable online meeting* on, an online slot with its
     optional venue — but the card and the table printed only the modality's
     own place, so a hybrid room read as a plain classroom. Now: the
     modality's place FIRST (it is what the admin chose), the other second.
     · in person            → venue
     · in person + meeting  → venue · Online meeting
     · online               → Online - meeting link
     · online + venue       → Online - meeting link · venue
     The meeting reads as *MS Teams meeting* when Teams makes it, the pasted
     link otherwise — the table's detail line; the card keeps its words. */
  const slotVenue = slot => String(slot.venueRef || '').trim();
  function slotMeetingDetail(slot) {
    /* `teamsOn`'s rule, restated: it lives inside the settings panel's
       closure, out of reach of the renderers. */
    const teams = slot.autoTeams != null ? !!slot.autoTeams : !slot.link;
    if (teams) { return 'MS Teams meeting'; }
    return String(slot.link || '').trim() || 'No link yet';
  }
  function slotPlaces(slot) {
    const venue = { online: false, text: slotVenue(slot) || 'No venue yet' };
    if (slot.modality === 'online') {
      const out = [{ online: true, text: 'Online - meeting link' }];
      if (slotVenue(slot)) { out.push({ online: false, text: slotVenue(slot) }); }
      return out;
    }
    return slot.onlineMeeting ? [venue, { online: true, text: 'Online meeting' }] : [venue];
  }

  /* =========================================================================
     THE EVENT'S OWN HEADER — eyebrow, name, description, facts.
     -------------------------------------------------------------------------
     🚩 EXTRACTED FROM `previewHtml` 2026-11-12, owner call on `ILT-03`: *"we
     already have this summary in ILT preview panel, reuse this same"*. It was
     inline in the learner preview and `ILT-03` had just grown a second, larger
     summary of the same record — two blocks naming one event, which is how a
     name ends up bold in one place and medium in the other.
     It reads a RECORD rather than the builder's `state`, so a host that has
     never mounted a builder can draw it; `previewHtml` passes `state`, which is
     that shape already.
     🚩 `sessions` IS PASSED IN rather than taken off the record. The preview
     counts what a LEARNER is offered (published, uncancelled, not auto-hidden)
     and `ILT-03` counts what EXISTS — the same fact answered against two
     populations, and only the caller knows which it means.
     ========================================================================= */
  function eventIntroHtml(src, opts) {
    const P = window.LMSAssessmentPlayer || {};
    const o = opts || {};
    const list = o.sessions || src.sessions || [];
    /* Modality is the union across the batches, the same reading `ILT-01`'s
       Type column takes. */
    const kinds = [...new Set((src.sessions || []).flatMap(x => (x.slots || []).map(sl => sl.modality)))];
    const mode = kinds.length > 1 ? 'In person and online'
               : kinds[0] === 'online' ? 'Online' : 'In person';
    const n = list.length;
    const admin = o.mode === 'admin';

    /* =====================================================================
       TWO AUDIENCES, TWO FACT LINES — and the split is the whole reason this
       renderer takes a `mode` (owner call 2026-11-12, on `ILT-03`: *"use
       vertical line dividers for this, dont use icons and show no. of
       sessions, Provider and ILT code"*).

       A LEARNER is deciding whether to attend: how many sittings they can pick
       from, and WHERE it happens. Each fact gets its glyph, because the line is
       read one item at a time.

       An ADMIN is identifying a record: how big the offering is, who runs it,
       and the CODE they will quote in a mail or an audit — the one fact a
       learner has no use for and an admin looks for first. Modality goes,
       because every batch below prints its own venue and the roll-up only
       repeats them; the icons go with it, because a meta line of three
       identifiers is scanned as one string and three glyphs in it are three
       things to step over. Rules between them, which is this product's meta
       separator since this morning (`.cb-meta__sep`).
       🚩 *to choose from* IS THE LEARNER'S CLAUSE AND ONLY THEIRS: a page
       offering the admin who SCHEDULES these a choice of batch is a sentence
       addressed to the wrong person. */
    if (admin) {
      const bits = [
        /* `noCount` (2026-11-24): `ILT-03` heads its batch list with the count
           itself, so its fact line does not say it twice. */
        o.noCount ? null : `${n} session${n === 1 ? '' : 's'}`,
        /* `usedIn` (2026-11-24): `ILT-03`'s course count, in the place the
           session count left. */
        o.usedIn == null ? null
          : (o.usedIn ? { html: usedInHtml(o.usedIn, o.usedInNames) } : 'Not used in any course yet'),
        src.provider || null,
        src.code || null,
      ].filter(Boolean);
      /* 🚩 NO *INSTRUCTOR-LED* EYEBROW ON THE ADMIN PAGE (owner call
         2026-11-12: *"remove this header"*). It earns its place in the learner
         PANEL, which opens over a builder and has to say what kind of thing is
         being previewed; on `ILT-03` the charcoal crumb directly above reads
         *ILTs / <name>*, so the eyebrow was a second, quieter answer to a
         question the page had already answered an inch higher. */
      /* 🚩 `aside` IS THE HOST'S MARKUP AND THE RENDERER NEVER LOOKS AT IT.
         `ILT-03` puts *Assign learners* here; this module knows what an event
         IS and nothing about what a given page lets you do to one. A `slot`
         rather than an `actions: []` array for the same reason `factHtml` takes
         `html`: the moment this signed off on button shapes, two hosts would be
         negotiating their toolbars through a component that renders neither. */
      return `
        <div class="ap-intro__row">
          <div class="ap-intro__text">
            <h1 class="ap-intro__title">${esc(String(src.name || '').trim() || 'Untitled event')}</h1>
            ${String(src.description || '').trim()
              ? `<p class="ap-intro__lead">${esc(src.description)}</p>` : ''}
            <div class="ap-facts ap-facts--meta">${
              bits.map(b => `<span class="ap-fact">${typeof b === 'string' ? esc(b) : b.html}</span>`)
                  .join('<span class="cb-meta__sep" aria-hidden="true">·</span>')
            }</div>
          </div>
          ${o.aside ? `<div class="ap-intro__aside">${o.aside}</div>` : ''}
        </div>`;
    }

    const facts = [
      { icon: (P.ICON || {}).list || '', text: `${n} session${n === 1 ? '' : 's'} to choose from` },
      { icon: ICONS.room, text: mode },
    ];
    if (src.provider) { facts.push({ icon: (P.ICON || {}).shield || '', text: src.provider }); }

    return `
        <p class="ap-eyebrow">Instructor-led</p>
        <h1 class="ap-intro__title">${esc(String(src.name || '').trim() || 'Untitled event')}</h1>
        ${String(src.description || '').trim()
          ? `<p class="ap-intro__lead">${esc(src.description)}</p>` : ''}
        <div class="ap-facts">
          ${facts.map(f => `<span class="ap-fact">${f.icon}${esc(f.text)}</span>`).join('')}
        </div>`;
  }

  /* The same block with its own box, for a host that is NOT the preview panel.
     🚩 TWO FUNCTIONS RATHER THAN A FLAG, because the preview's wrapper also
     holds the session list and the notes under it — one `.ap-intro` around the
     whole panel. A host that wants only the header gets only the header, in a
     wrapper of its own, and neither caller has to know about the other's. */
  function eventIntroBlockHtml(src, opts) {
    return `<div class="ap-intro iev-pv iev-pv--rec">${eventIntroHtml(src, opts)}</div>`;
  }


  /* ===========================================================================
     THE SESSIONS TABLE, ITS SEARCH AND ITS FILTER — SHARED (2026-11-24)
     ---------------------------------------------------------------------------
     Lifted out of `mount` on the owner's call for `ILT-03` (*"build the table
     view here as well with search and filter in that view … since it is view
     only so there will be no add slot or kebab menu"*). The builder's table had
     been written inside the closure, so the only way to give `ILT-03` the same
     table was a second copy — a fork. Everything below is a function of its
     arguments (the rule `sessionChoiceHtml` set when it moved up here), and
     both hosts call it:

       · `ILT-02`'s builder — `mode` unset: names open their panels, *Add slot*
         and a kebab on every row.
       · `ILT-03` — `mode: 'admin'`: view-only. No actions column; the seat
         count is `DOM-159`'s way in and each slot gains an Attendance column
         that is `DOM-160`'s — the same `data-ilt-capacity` / `data-ilt-attend`
         hooks the admin CARD already carries, so the page's one listener
         serves both views.

     🚩 THE FILTER PANEL IS A CONTROLLER, not markup in a host's chrome: it
     builds its own `DOM-75` aside on first use and binds its own events, so a
     page that does not `mount` the builder still gets one.
     ======================================================================== */

  /* A SLOT'S OWN STATUS — derived from its dates the way `sessionState` derives
     the session's (B6.9), plus its session's cancellation. §12.266. */
  const SLOT_STATE_META = {
    upcoming:  { label: 'Upcoming',    tone: 'info' },
    progress:  { label: 'In progress', tone: 'warning' },
    completed: { label: 'Completed',   tone: 'success' },
    cancelled: { label: 'Cancelled',   tone: 'neutral' },
    undated:   { label: 'No date',     tone: 'neutral' },
  };
  function slotState(sess, slot) {
    if (sess.cancelled) { return 'cancelled'; }
    if (!slot.start || !slot.end) { return 'undated'; }
    const now = NOW();
    if (now < new Date(slot.start)) { return 'upcoming'; }
    if (now > new Date(slot.end)) { return 'completed'; }
    return 'progress';
  }

  /* The zone's short name for the slot's own day, e.g. GMT+5:30 or BST. */
  function tzShort(tz, iso) {
    if (!tz) { return ''; }
    try {
      const p = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'short' })
        .formatToParts(iso ? new Date(iso) : NOW()).find(x => x.type === 'timeZoneName');
      return p ? p.value : tz;
    } catch (e) { return tz; }
  }

  /* ---- Filtering ----------------------------------------------------------- */

  const emptySessFilters = () => ({ state: [], instructor: [], from: '', to: '', flags: [] });
  const sessFilterCount = f => (f.state.length + f.instructor.length + f.flags.length + ((f.from || f.to) ? 1 : 0));

  /* THE SEATED COUNT IS THE HOST'S. The builder reads the record's `registered`;
     `ILT-03` reads `DOM-159`'s live register — so Over capacity and Below
     minimum answer about the same number the Seats column prints. */
  const seated = (s, taken) => (taken ? taken(s) : (s.registered || 0));

  /* THE FIVE FILTERS as `DOM-75` facets, over the host's sessions: State ·
     Instructor · Slot dates (a from/to pair) · Capacity (below minimum, over
     capacity). */
  function sessFacets(sessions, taken) {
    return [
      { key: 'state', label: 'Status',
        values: () => Object.keys(SESSION_STATE_META).filter(k => sessions.some(s => sessionState(s) === k)),
        labelFor: v => SESSION_STATE_META[v].label,
        match: (s, v) => sessionState(s) === v },
      { key: 'instructor', label: 'Instructor',
        values: () => {
          const ids = [];
          sessions.forEach(s => (s.instructorIds || []).forEach(id => { if (!ids.includes(id)) { ids.push(id); } }));
          return ids;
        },
        labelFor: v => (instructorById(v) || {}).name || v,
        match: (s, v) => (s.instructorIds || []).includes(v) },
      { key: 'dates', label: 'Slot dates', kind: 'dates' },
      { key: 'flags', label: 'Capacity',
        values: () => ['below', 'over'],
        labelFor: v => (v === 'below' ? 'Below minimum' : 'Over capacity'),
        match: (s, v) => (v === 'below'
          ? s.minRegistration != null && s.minRegistration !== '' && seated(s, taken) < Number(s.minRegistration)
          : !!s.capacity && seated(s, taken) > Number(s.capacity)) },
    ];
  }

  /* ANY slot in the range puts the session in it. */
  function inSlotDates(s, f) {
    if (!f.from && !f.to) { return true; }
    return (s.slots || []).some(sl => {
      const d = sl.date || (sl.start ? String(sl.start).slice(0, 10) : '');
      if (!d) { return false; }
      return (!f.from || d >= f.from) && (!f.to || d <= f.to);
    });
  }

  function sessMatches(s, f, facets) {
    return facets.every(fc => {
      if (fc.kind === 'dates') { return inSlotDates(s, f); }
      const chosen = f[fc.key] || [];
      return !chosen.length || chosen.some(v => fc.match(s, v));
    });
  }

  /* What the search reads: the batch's name and code, and each sitting's name,
     venue and instructors. */
  function sessMatchesQuery(sess, q) {
    const needle = String(q || '').trim().toLowerCase();
    if (!needle) { return true; }
    const hay = [sess.name, sess.no]
      .concat((sess.slots || []).flatMap(sl => [sl.name, sl.venueRef,
        ...(sl.instructorIds || []).map(id => (instructorById(id) || {}).name)]))
      .filter(Boolean).join(' ').toLowerCase();
    return hay.includes(needle);
  }

  /* One call for both narrowings, so a host cannot apply one and forget the
     other. */
  function filterSessions(sessions, f, q, taken) {
    const facets = sessFacets(sessions, taken);
    return sessions.filter(s => sessMatches(s, f, facets) && sessMatchesQuery(s, q));
  }

  /* ---- The table view's toolbar row ----------------------------------------
     `TPL-01`'s toolbar: the always-open `.search-wrap` on the left, the
     `DOM-75` filter button on the right, `SPC-01`'s *N of M* line while a query
     is live. The field's id is stable so a host's repaint can put the caret
     back. `o.id` (2026-11-27) — a host drawing SEVERAL toolbars on one page
     (`CRS-10`, one per event) gives each its own; the default is unchanged. */
  function sessToolbarHtml(o) {
    const q = o.q || '';
    const fid = o.id || 'ievSessFind';
    const n = o.filterCount || 0;
    return `
      <div class="course-listing__toolbar iev-tbl__toolbar">
        <div class="course-listing__filters">
          <div class="search-wrap search-wrap--always">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14" stroke-linecap="round"/></svg>
            <input class="sds-input" id="${esc(fid)}" data-iev-find type="search" value="${esc(q)}"
                   placeholder="Search session, slot, instructor or venue" aria-label="Search sessions" autocomplete="off">
            <button class="search-clear" type="button" data-iev-act="find-clear" aria-label="Clear search"${q ? '' : ' hidden'}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4l8 8M12 4l-8 8" stroke-linecap="round"/></svg>
            </button>
          </div>
        </div>
        <div class="course-listing__tools">
          <button class="course-listing__icon-btn" type="button" data-iev-act="filter-open"
                  aria-label="Filter sessions" data-tooltip="Filter">${ICONS.filter}${n ? `<span class="filter-dot">${n}</span>` : ''}</button>
        </div>
      </div>
      ${q.trim() ? `<p class="search-count" role="status" aria-live="polite">${o.shown} of ${o.total} session${o.total === 1 ? '' : 's'}</p>` : ''}`;
  }

  /* An empty result, with the way back. */
  function sessNoMatchHtml() {
    return `<div class="iev-empty">${window.LMSEmptyState ? LMSEmptyState.html({
      illus: 'search',
      title: 'No sessions match these filters',
      body: `<button class="cf-btn cf-btn--secondary" type="button" data-iev-act="filters-clear">Clear filters</button>`,
    }) : ''}</div>`;
  }

  /* ---- The table (`DOM-91`) -----------------------------------------------
     Widths: the builder's sum to 676 fixed plus the Session column against the
     860px floor; the admin's drop the 148px action column and spend part of it
     on the slot rows' Attendance column. The unsized column takes the rest
     (`DOM-91`: no width on the one cell read in full). */
  /* 🚩 SESSION IS A FIXED 220 (owner call 2026-11-24) and clips with
     `GLB-16`'s measured tooltip; the unsized columns after it share the rest. */
  /* 🚩 NO INSTRUCTORS ON THE SESSION ROW; STATUS LEADS, SEATS CLOSE (owner
     call 2026-11-24: *"remove instructors from session row in table view. Keep
     status as first column for both session and slot. keep registrations and
     attendance as last columns"*). Who runs a batch is a fact of each SLOT
     since instructors moved down (2026-11-23), and the slot rows carry it.
     🚩 …AND THE REST SHARE EVENLY (owner call 2026-11-24: *"distribute the
     other columns evenly"*). Status, Time slots, Registered / capacity and
     Instructors carry NO width, so `table-layout: fixed` splits what is left
     after the chevron, Session and (builder only) the action pair into four
     equal tracks. */
  const TABLE_COLS = [
    { key: 'expand', label: '', width: 44 },
    { key: 'session', label: 'Session', width: 220 },
    /* *Status*, not *State* (owner call 2026-11-24). */
    { key: 'state', label: 'Status' },
    { key: 'slots', label: 'Time slots' },
    { key: 'seats', label: 'Registered / capacity' },
  ];
  /* THE SLOT TABLE TAKES THE SAME RULE (owner call 2026-11-24: *"same with the
     nested table"*): Slot is a fixed 220 and clips with a tooltip, # and the
     builder's kebab keep their fixed widths, and every other column carries
     NO width so the remainder splits evenly. # is 40, not 32: at 32 its 12px
     side padding left the glyph 8px and the header clipped to *#…*.
     🚩 SLOT IS 183, NOT 220 — SO THE SLOT'S SECOND COLUMN SITS UNDER THE
     SESSION'S *STATUS* (owner call 2026-11-24: *"make sure that the status and
     date and time are aligned together"*; Status became the slot's second
     column too, the same day). The parent's Status text starts at chevron 44
     + Session 220 + 12 padding = 276; the child's at the `.ilt-nest--flow`
     inset 44 + table border 1 + # 40 + Slot + 8 padding. Slot = 183 is what
     makes the two land on one line. Change any of those numbers and this one
     moves with it. */
  /* 🚩 NO STATUS ON THE BUILDER'S SLOT ROW (owner call 2026-12-02: *"remove
     status at slot level"*). What a slot's dates mean for the AUTHOR is
     whether it can still be edited, and that is said on the pencil now
     (`slotStarted`). Date and time takes the Status track, so it sits under
     the session's Status (the 183 above still lands it there). The admin's
     nested table keeps its Status column. */
  const NEST_COLS = [
    { key: 'n', label: '#', width: 40 },
    { key: 'slot', label: 'Slot', width: 183 },
    { key: 'when', label: 'Date and time' },
    { key: 'mode', label: 'Mode' },
    { key: 'people', label: 'Instructors' },
    { key: 'acts', label: '', width: 72 },   /* edit + kebab, 2026-11-25 */
  ];
  const NEST_COLS_ADMIN = [
    { key: 'n', label: '#', width: 40 },
    { key: 'slot', label: 'Slot', width: 183 },
    { key: 'status', label: 'Status' },
    { key: 'when', label: 'Date and time' },
    { key: 'mode', label: 'Mode' },
    { key: 'people', label: 'Instructors' },
    { key: 'att', label: 'Attendance' },
  ];

  function slotNestRow(sess, slot, i, o) {
    const admin = o.mode === 'admin';
    const online = slot.modality === 'online';
    const d = slot.start || (slot.date ? `${slot.date}T00:00` : null);
    const day = d ? new Date(d) : null;
    const dayLabel = day && !isNaN(day) ? `${day.getDate()} ${MONTHS[day.getMonth()]} ${day.getFullYear()}` : null;
    const from = fmtTime(slot.start), to = fmtTime(slot.end);
    const time = from ? `${from}${to ? ` – ${to}` : ''}${slot.timezone ? ` · ${tzShort(slot.timezone, slot.start)}` : ''}` : 'No time set';
    const names = (slot.instructorIds || []).map(instructorById).filter(Boolean).map(p => p.name);
    const st = SLOT_STATE_META[slotState(sess, slot)];
    const title = `<span class="ilt-nest__title">${esc(slot.name || 'Untitled time slot')}</span>`;
    let last;
    if (admin) {
      /* DOM-160's way in — the number IS the control, as on the admin card. */
      const mk = o.attendance ? (o.attendance(slot.id, sess) || null) : null;
      const done = mk && mk.marked ? mk.marked : 0;
      const of = mk && mk.total != null ? mk.total : seated(sess, o.taken);
      last = `<td><span class="iev-adm__attcell">${sess.cancelled ? CANCELLED_ATT : slotNotStarted(slot)
        ? `<span class="iev-adm__notyet">Not started yet${descDot('Attendance can be marked once the slot starts.')}</span>`
        : `<button class="iev-adm__numlink" type="button" data-ilt-attend="${esc(slot.id)}"
                  data-ilt-session="${esc(sess.id)}" data-tooltip="Mark attendance"
                ><span class="iev-adm__num">${done}/${of || 0}</span></button>`}${slotQrBtn(sess, slot, true)}</span></td>`;
    } else if (slot.removed) {
      /* A DELETED SLOT, STILL LIVE (owner call 2026-12-02) — Restore in place
         of the pair, `DOM-115`'s deleted-resource rule. See `slotsWithRemoved`. */
      last = `<td class="course-table__cell--actions"><span class="iev-tbl__acts">${slotRestoreBtn(sess, slot, true)}</span></td>`;
    } else {
      /* EDIT + KEBAB (owner call 2026-11-25: *"edit icon with kebab at a slot
         level"*) — the card's own pair, SDS Small. The pencil opens the session
         panel with this slot's fold open. A started slot's pencil is disabled
         with the reason (`slotEditBtn`). */
      last = `<td class="course-table__cell--actions"><span class="iev-tbl__acts">
                ${slotEditBtn(sess, slot, true)}
                <button class="sds-btn-icon sds-btn-icon--s" type="button" data-iev-act="slot-menu"
                  data-iev-id="${esc(slot.id)}" data-iev-sid="${esc(sess.id)}"
                  aria-label="More actions for ${esc(slot.name || 'this time slot')}"
                  aria-haspopup="menu" data-tooltip="More actions">${ICONS.kebab}</button>
              </span></td>`;
    }
    const gone = !admin && slot.removed;
    return `<tr${gone ? ' class="ilt-nest__row--removed"' : ''}>
      <td><span class="course-table__num">${i + 1}</span></td>
      <td>
        ${/* PLAIN TEXT, NOT A BUTTON (owner call 2026-11-25: *"clicking in this
             should not open the edit panel"*) — the row's pencil is the way in
             now, so a name that also opened the panel was a second, invisible
             route to the same place. */''}
        ${gone ? `<span class="ilt-nest__titlerow">${title}${slotDeletedTag()}</span>` : title}
        ${slot.description ? `<span class="ilt-nest__code">${esc(slot.description)}</span>` : ''}
      </td>
      ${admin ? `<td><span class="course-table__status" data-tone="${st.tone}">${esc(st.label)}</span></td>` : ''}
      <td>${dayLabel
        ? `<span class="ilt-nest__when">${esc(dayLabel)}<span class="ilt-nest__sub">${esc(time)}</span></span>`
        : '<span class="course-table__empty-cell">—</span>'}</td>
      ${/* Mode, then the modality's own place, then the other place when the
           slot has both (2026-11-27 — see `slotPlaces`). */''}
      <td><span class="ilt-nest__when">${online ? 'Online' : 'In person'}<span class="ilt-nest__sub ilt-nest__wt">${esc(online ? slotMeetingDetail(slot) : (slotVenue(slot) || 'No venue yet'))}</span>${
        online && slotVenue(slot) ? `<span class="ilt-nest__sub ilt-nest__wt">Also at ${esc(slotVenue(slot))}</span>`
        : !online && slot.onlineMeeting ? `<span class="ilt-nest__sub ilt-nest__wt">Also online · ${esc(slotMeetingDetail(slot))}</span>` : ''}</span></td>
      <td>${names.length
        ? `<span class="ilt-nest__where"><span class="ilt-nest__wt">${esc(names.join(', '))}</span></span>`
        : '<span class="course-table__empty-cell">Not set</span>'}</td>
      ${last}
    </tr>`;
  }

  /* THE ADMIN'S *ASSIGN LEARNERS* BUTTON, ONE MARKUP FOR THE CARD AND THE
     TABLE ROW (2026-11-25 — `ILT-03` asked for it on its table as well as its
     cards). `size: 's'` is the table's SDS Small; the card keeps Medium.
     Draft / cancelled / finished batches draw it disabled with the reason on
     a wrapper (a disabled control fires no hover). */
  /* ATTENDANCE FINALISED (owner call 2026-12-10: *"just add a text with check
     mark beside the completed status tag as 'attendance finalised'"*). The
     state stays *Completed*; whether it is finalised is `DOM-160`'s answer
     (`LMSIltRoster.isFinalised` — by hand, or 3 days after the last slot). */
  const finalised = sess => !!(window.LMSIltRoster && LMSIltRoster.isFinalised && LMSIltRoster.isFinalised(sess));
  function finalisedHtml(sess) {
    if (!finalised(sess)) { return ''; }
    return `<span class="iev-fin sds-body-s-medium" tabindex="0" data-tooltip="${esc(LMSIltRoster.finalisedNote(sess))}">${
      ICONS.check}Attendance finalised</span>`;
  }

  function adminAssignBtnHtml(sess, size) {
    const st = sessionState(sess);
    const why = st === 'draft' ? 'A draft session cannot take learners'
      : st === 'cancelled' ? 'This session is cancelled'
      : st === 'completed' ? 'This session has finished' : '';
    /* 🚩 TERTIARY, TOP-ALIGNED, WITH A KEBAB (owner call 2026-11-26: *"use
       tertiary button for this which is top aligned and also have kebab menu
       with option to import attendance which on click just shows a toast
       saying 'redirecting to import center..'"*). Was a Secondary
       `.cb-icon-btn`. The pair sits in one wrapper so the card head keeps one
       last track and the table one last cell. The disabled reason stays on
       the assign button's own wrapper — the kebab is never disabled. */
    const sz = size === 's' ? ' sds-btn-icon--s' : '';
    const nm = esc(sess.name || 'this session');
    return `<span class="iev-adm__assign">
      <span class="iev-adm__assign-btn"${why ? ` data-tooltip="${esc(why)}"` : ''}>
        <button class="sds-btn-icon${sz}" type="button" data-ilt-assign="${esc(sess.id)}"
                aria-label="Assign learners to ${nm}"
                ${why ? 'disabled' : 'data-tooltip="Assign learners"'}>${ICONS.userPlus}</button>
      </span>
      ${/* 🚩 DISABLED ON A CANCELLED SESSION (2026-12-03): its one item is
           *Import attendance*, and a cancelled session has no register. The
           reason rides a wrapper, as on the assign button. */''}
      ${st === 'cancelled' || finalised(sess)
        ? `<span class="iev-adm__assign-btn" data-tooltip="${st === 'cancelled' ? 'This session is cancelled' : 'Attendance is finalised'}">
             <button class="sds-btn-icon${sz}" type="button" disabled
                     aria-label="More actions for ${nm}">${ICONS.kebab}</button></span>`
        : `<button class="sds-btn-icon${sz}" type="button" data-ilt-sessmenu="${esc(sess.id)}"
              aria-label="More actions for ${nm}" aria-haspopup="menu" data-tooltip="More actions">${ICONS.kebab}</button>`}
    </span>`;
  }

  /* `GLB-55` BESIDE A SESSION'S NAME IN THE TABLE VIEW (owner call
     2026-12-02: *"in table view it will have the alert marker like we have in
     outer tables"*). `o.changes(sess)` is the host's live answer — `DOM-145`
     passes `sessionPending` — and without it the seed's `publishedWas` stands
     in (`ILT-03`, `CRS-10`; §12.88). *Pending approval* under `GLB-57`. */
  function sessChangeMark(sess, o) {
    if (!window.LMSChangeMark) { return ''; }
    const row = (window.LMS_ILT_SESSIONS || []).find(r => r.id === sess.id) || {};
    const held = o.changes ? !!o.changes(sess) : !!(row.publishedWas && sess.published && !sess.cancelled);
    /* A function answers per session (2026-12-29): `DOM-145` knows which ones
       were sent, so an unsent edit beside them reads *unpublished*. */
    const approval = typeof o.approval === 'function' ? !!o.approval(sess)
      : !!o.approval || !!(window.LMSApproval && row.eventId && LMSApproval.needs('ilt', row.eventId));
    return LMSChangeMark.html({ unpublished: held, approval });
  }

  function sessTableRow(sess, o) {
    const admin = o.mode === 'admin';
    const closed = o.closed || {};
    /* The builder's rows include slots deleted since the last publish
       (`slotsWithRemoved`); the count cell is the live ones only. */
    const slots = (admin ? (sess.slots || []) : slotsWithRemoved(sess)).slice()
      .sort((a, b) => String(a.start || '￿').localeCompare(String(b.start || '￿')));
    const live = (sess.slots || []).length;
    const has = slots.length > 0;
    const open = has && !closed[sess.id];
    const meta = SESSION_STATE_META[sessionState(sess)];
    const taken = seated(sess, o.taken);
    const seats = `${taken} / ${sess.capacity || '—'}`;
    const pending = admin && o.pending ? o.pending(sess) : 0;
    const cls = [open && 'course-table__row--expanded', sess.cancelled && 'ilt-row--cancelled'].filter(Boolean).join(' ');
    const title = `<span class="ilt-nest__title">${esc(sess.name || 'Untitled session')}</span>`;
    const cols = (admin && !o.assign ? TABLE_COLS.length : TABLE_COLS.length + 1);
    const nest = admin ? NEST_COLS_ADMIN : NEST_COLS;
    return `<tr${cls ? ` class="${cls}"` : ''} data-iev-row="${esc(sess.id)}">
      <td class="course-table__cell--expand">${has ? `
        <button class="asm-exp${open ? ' is-open' : ''}" type="button" data-iev-act="row-expand" data-iev-id="${esc(sess.id)}"
                aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} time slots in ${esc(sess.name || 'this session')}"
                data-tooltip="${open ? 'Hide time slots' : `Show ${slots.length} time slot${slots.length === 1 ? '' : 's'}`}">${ICONS.chevron}</button>` : ''}</td>
      <td>
        <span class="ilt-nest__titlerow">${title}${sessChangeMark(sess, o)}</span>
        ${o.isDraft && o.isDraft(sess) ? '' : `<span class="ilt-nest__code">${esc(sess.no)}</span>`}
      </td>
      <td><span class="iev-state-cell"><span class="course-table__status" data-tone="${meta.tone}">${esc(meta.label)}</span>${
        admin ? finalisedHtml(sess) : ''}</span></td>
      <td><span class="course-table__num">${live}</span></td>
      ${/* ADMIN: the count opens `DOM-159`, with the queue beside it — the card's
           own pair (`.iev-adm__numlink`, `.iev-adm__pend`). */''}
      <td>${admin
        ? `<button class="iev-adm__numlink" type="button" data-ilt-capacity="${esc(sess.id)}"
                   data-tooltip="Manage registrations"><span class="iev-adm__num">${esc(seats)}</span>${
                   pending ? pendHtml(pending) : ''}</button>`
        : `<span class="course-table__num">${esc(sess.capacity ? String(sess.capacity) : 'No cap')}</span>`}</td>
      ${admin ? (o.assign ? `<td class="course-table__cell--actions"><span class="iev-tbl__acts">${adminAssignBtnHtml(sess, 's')}</span></td>` : '') : `<td class="course-table__cell--actions">
        ${/* ONE SIZE IN THE ROW (2026-11-24): *+ Slot*, the pencil and the
             kebab are all SDS Small — `.cf-btn--sm` and `.sds-btn-icon--s`.
             *+ Slot* (owner call 2026-11-26, was *Add slot*) stays SECONDARY;
             the pencil and kebab are tertiary. The same afternoon tried Primary
             *+ Slot* with a Secondary pencil and reverted it within minutes:
             *"make slot button secondary and edit back to tertiary"*. */''}
        <span class="iev-tbl__acts">${o.rowActs ? o.rowActs(sess) : ''}
          <button class="cf-btn cf-btn--secondary cf-btn--sm" type="button" data-iev-act="add-slot" data-iev-id="${esc(sess.id)}"
                  aria-label="Add a time slot to ${esc(sess.name || 'this session')}">${ICONS.plus}Slot</button>
          ${/* EDIT (owner call 2026-11-25: *"have a edit icon also at session
               level in table"*) — the card head's pencil, here. */''}
          <button class="sds-btn-icon sds-btn-icon--s" type="button" data-iev-act="session-settings" data-iev-id="${esc(sess.id)}"
                  aria-label="Edit ${esc(sess.name || 'this session')}" data-tooltip="Edit session">${ICONS.edit}</button>
          <button class="sds-btn-icon sds-btn-icon--s" type="button" data-iev-act="session-menu" data-iev-id="${esc(sess.id)}"
                  aria-label="More actions for ${esc(sess.name || 'this session')}"
                  aria-haspopup="menu" data-tooltip="More actions">${ICONS.kebab}</button>
        </span>
      </td>`}
    </tr>${open ? `
    <tr class="ilt-nest-row">
      <td class="ilt-nest__cell" colspan="${cols}"><div class="ilt-nest ilt-nest--flow">
        <table class="ilt-nest__table">
          <colgroup>${nest.map(c => `<col${c.width ? ` style="width:${c.width}px"` : ''}>`).join('')}</colgroup>
          <thead><tr>${nest.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
          <tbody>${slots.map((sl, i) => slotNestRow(sess, sl, i, o)).join('')}</tbody>
        </table>
      </div></td>
    </tr>` : ''}`;
  }

  /**
   * The nested sessions-and-slots table.
   * @param list  the sessions to draw (already narrowed by the host)
   * @param o     { mode: 'admin' | undefined, closed: {id: true}, taken(s),
   *                pending(s), attendance(slotId, s), isDraft(s) }
   */
  function sessionTableHtml(list, opts) {
    const o = opts || {};
    const admin = o.mode === 'admin';
    const closed = o.closed || {};
    const expandable = list.filter(s => (admin ? (s.slots || []) : slotsWithRemoved(s)).length);
    const allOpen = expandable.length > 0 && expandable.every(s => !closed[s.id]);
    return `
      <div class="course-table iev-tbl${admin ? ' iev-tbl--admin' : ''}">
        <div class="course-table__scroll">
          <table class="course-table__table" aria-label="Sessions and time slots">
            <colgroup>${TABLE_COLS.map(c => `<col${c.width ? ` style="width:${c.width}px"` : ''}>`).join('')}${admin ? (o.assign ? '<col style="width:88px">' /* assign + kebab, Small: 24 + 8 + 24 + 24 padding + 1 rule = 81 (2026-11-26; was 56) */ : '') : `<col style="width:${o.rowActs && list.some(x => o.rowActs(x)) ? 224 : 160}px">` /* 224 while a row carries the approver's check and cross (2026-12-29: + 2 × 32); + Slot · edit · kebab: 67 + 8 + 24 + 8 + 24 + 24 padding + 1 rule = 156, on the 8-grid 160 (2026-11-26: was 180, sized for *Add slot*; owner: *"fix column width, there is left blank space in it"*) */}</colgroup>
            <thead><tr>${TABLE_COLS.map(c => c.key === 'expand'
              ? `<th class="course-table__cell--expand">${expandable.length ? `
                  <button class="asm-exp asm-exp--all" type="button" data-iev-act="rows-expand-all"
                          aria-label="${allOpen ? 'Collapse all' : 'Expand all'}"
                          data-tooltip="${allOpen ? 'Collapse all' : `Expand all ${expandable.length}`}">${allOpen ? ICONS.boxMinus : ICONS.boxPlus}</button>` : ''}</th>`
              /* *CAPACITY* IN THE BUILDER (owner call 2026-12-02: *"make this
                 also as only capacity"*) — its cell already states only the cap
                 (see `sessTableRow`); the admin's cell is *registered / capacity*
                 and keeps that header. */
              : `<th>${esc(c.key === 'seats' && !admin ? 'Capacity' : c.label)}</th>`).join('')}${admin && !o.assign ? '' : '<th class="course-table__cell--actions"><span class="sds-sr-only">Actions</span></th>'}</tr></thead>
            <tbody>${list.map(s => sessTableRow(s, o)).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  /* ---- The filter panel (`DOM-75`), as a controller -------------------------
     `sessFilterPanel({ sessions, get, set, taken })` → `{ open, close, isOpen,
     destroy }`. Draft-then-apply like every `DOM-75`; its own aside, built on
     first open and appended to `<body>`, with its own listeners — which is what
     lets `ILT-03`, a page that never mounts the builder, have one. */
  function sessFilterPanel(cfg) {
    let wrap = null, aside = null, back = null, body = null;
    let draft = emptySessFilters();
    const facets = () => sessFacets(cfg.sessions(), cfg.taken);

    function bodyHtml() {
      const f = draft;
      const all = cfg.sessions();
      const fs = facets();
      return fs.map((fc, i) => {
        const open = i === 0 || (fc.kind === 'dates' ? !!(f.from || f.to) : (f[fc.key] || []).length > 0);
        let n = 0;
        let rows;
        if (fc.kind === 'dates') {
          n = (f.from || f.to) ? 1 : 0;
          rows = `<div class="iev-flt-dates">${window.LMSSettingsFields
            ? LMSSettingsFields.dateRange(['fltFrom', 'fltTo'], [f.from, f.to], { min: f.from || '' }) : ''}</div>`;
        } else {
          const chosen = f[fc.key] || [];
          n = chosen.length;
          const vals = fc.values();
          rows = vals.length ? vals.map(v => {
            /* Counts read the pool with THIS facet cleared — `DOM-75`'s rule. */
            const others = Object.assign({}, f, { [fc.key]: [] });
            const c = all.filter(s => sessMatches(s, others, fs) && fc.match(s, v)).length;
            return `<label class="sds-check-row">
              <input type="checkbox" ${chosen.includes(v) ? 'checked' : ''} data-iev-facet="${esc(fc.key)}" data-value="${esc(String(v))}">
              <span>${esc(fc.labelFor(v))}</span><span class="ck-meta">${c}</span>
            </label>`;
          }).join('') : '<p class="cb-field__hint">Nothing to filter by yet.</p>';
        }
        const badge = n ? `<span class="filter-accordion-count">${n}</span>` : '';
        return `<section class="filter-section">
          <button type="button" class="csp-accordion-trigger${open ? '' : ' is-collapsed'}" data-iev-acc aria-expanded="${open}">
            <span class="filter-accordion-label">${esc(fc.label)}${badge}</span>
            <svg class="csp-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="csp-accordion-body${open ? '' : ' is-hidden'}">${rows}</div>
        </section>`;
      }).join('');
    }
    const paint = () => { body.innerHTML = bodyHtml(); };

    function build() {
      if (wrap) { return; }
      wrap = document.createElement('div');
      wrap.className = 'iltb-filter';
      wrap.innerHTML = `
        <div class="csp-backdrop" data-iltf="back"></div>
        <aside class="overlay-panel" data-iltf="panel" aria-label="Filter sessions" aria-hidden="true">
          <div class="filter-panel__head">
            <div class="filter-panel__title">Filters</div>
            <button class="course-listing__icon-btn" type="button" data-iltf="close" aria-label="Close filter"
                    style="border:none;background:none">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
            </button>
          </div>
          <div class="filter-panel__body" data-iltf="body"></div>
          <div class="filter-panel__footer">
            <button class="btn-clear-filters" type="button" data-iltf="clear">Clear all</button>
            <div class="filter-panel__footer-actions">
              <button class="cf-btn cf-btn--primary" type="button" data-iltf="apply">Apply filters</button>
            </div>
          </div>
        </aside>`;
      document.body.appendChild(wrap);
      aside = wrap.querySelector('[data-iltf="panel"]');
      back = wrap.querySelector('[data-iltf="back"]');
      body = wrap.querySelector('[data-iltf="body"]');
      back.addEventListener('click', close);
      wrap.querySelector('[data-iltf="close"]').addEventListener('click', close);
      wrap.querySelector('[data-iltf="clear"]').addEventListener('click', () => { draft = emptySessFilters(); paint(); });
      wrap.querySelector('[data-iltf="apply"]').addEventListener('click', () => {
        if (draft.from && draft.to && draft.to < draft.from) {
          if (window.LMSToast) { LMSToast.error('The end date is before the start date. Move one of them.'); }
          return;
        }
        cfg.set(JSON.parse(JSON.stringify(draft)));
        close();
      });
      aside.addEventListener('click', e => {
        const acc = e.target.closest('[data-iev-acc]');
        if (!acc) { return; }
        const collapsed = acc.classList.toggle('is-collapsed');
        acc.setAttribute('aria-expanded', String(!collapsed));
        const b = acc.nextElementSibling;
        if (b) { b.classList.toggle('is-hidden', collapsed); }
      });
      aside.addEventListener('change', e => {
        const t = e.target;
        const fk = t.dataset && t.dataset.ievFacet;
        if (fk) {
          const list = draft[fk] || [];
          const v = t.dataset.value;
          draft[fk] = t.checked ? list.concat(v) : list.filter(x => x !== v);
          paint();
        } else if (t.dataset && (t.dataset.cbField === 'fltFrom' || t.dataset.cbField === 'fltTo')) {
          paint();
        }
      });
      /* Draft only while typing; nothing filters until Apply. */
      aside.addEventListener('input', e => {
        const k = e.target.dataset && e.target.dataset.cbField;
        if (k === 'fltFrom') { draft.from = e.target.value || ''; }
        if (k === 'fltTo') { draft.to = e.target.value || ''; }
      });
      document.addEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape' && isOpen()) { close(); } }
    function open() {
      build();
      draft = JSON.parse(JSON.stringify(cfg.get()));
      paint();
      aside.classList.add('is-open');
      back.classList.add('is-open');
      aside.setAttribute('aria-hidden', 'false');
    }
    function close() {
      if (!aside) { return; }
      aside.classList.remove('is-open');
      back.classList.remove('is-open');
      aside.setAttribute('aria-hidden', 'true');
    }
    const isOpen = () => !!aside && aside.classList.contains('is-open');
    function destroy() {
      document.removeEventListener('keydown', onKey);
      if (wrap) { wrap.remove(); }
      wrap = aside = back = body = null;
    }
    return { open, close, isOpen, destroy };
  }

  /* The Cards · Table pair — `SPC-01`'s `.tb-seg`, shared so `ILT-03`'s head
     draws the same two buttons with the same hooks. */
  function viewPairHtml(cards) {
    return `
        <span class="tb-seg" role="group" aria-label="View">
          <button class="course-listing__icon-btn" type="button" data-iev-act="view-cards"
                  aria-pressed="${cards}" aria-label="Card view" data-tooltip="Cards">${ICONS.viewCards}</button>
          <button class="course-listing__icon-btn" type="button" data-iev-act="view-table"
                  aria-pressed="${!cards}" aria-label="Table view" data-tooltip="Table">${ICONS.viewList}</button>
        </span>`;
  }

  function mount(hostEl, options) {
    const cfg = options || {};
    const n = ++seq;
    const ids = { name: `iltbName_${n}` };
    const el = buildChrome(n);
    const state = Object.assign(blank(), cfg.record || {});

    /* Delegation, scoped. See the comment on the click handler. */
    const owns = t => !!t && (hostEl.contains(t) || el.wrap.contains(t));
    const listeners = [];
    const on = (type, fn) => {
      const wrapped = e => { if (owns(e.target)) { fn(e); } };
      document.addEventListener(type, wrapped);
      listeners.push([type, wrapped]);
    };


  const $ = id => document.getElementById(id);
  const uid = p => `${p}_${Math.random().toString(36).slice(2, 9)}`;
  const F = window.LMSSettingsFields;


  /* 🚩 `ROOMS()` AND `roomById` ARE DELETED (2026-11-11), with the Venue picker
     that was their only caller inside this scope. Deleted rather than left
     dormant: a helper nothing reaches is a helper somebody re-attaches, and the
     seed they read is a six-row stand-in for a register that does not exist
     (§12.240). `fromSeed` still resolves a seeded `roomId` to the room's name,
     and reads `window.LMS_ROOMS` inline there because it is module-level and
     these were not — which is the bug that deleting them now prevents from
     coming back. `ILT-01`, `CRS-07` and the course outline each hold their own
     lookup and are untouched. */
  /* The provider register is `ILT-06` and does not exist; B6.2 points this field
     at it. Derived from the seed so the picker is honest about what is on file
     rather than inventing a catalogue. 🚩 recorded as a gap. */
  const PROVIDERS = () => {
    const seen = new Set();
    (window.LMS_ILT_EVENTS || []).forEach(e => { if (e.provider) { seen.add(e.provider); } });
    return [...seen];
  };

  /* THE ONE SENTENCE, in one place. The toast said it and now the field says
     it, and two copies of a message about one rule is how they come to disagree
     about what the rule is. */
  /* 🚩 *This field is mandatory.* (owner call 2026-11-11: *"just say 'this
     field is mandatory'"*). It read *The event needs a name before it can be
     published* — a sentence that explained the CONSEQUENCE to somebody standing
     in front of a red field with an asterisk on its label, and that named a
     moment (publishing) they had not asked for yet. The banner above it now
     carries the field's name, so the line under the box only has to say what is
     wrong with the box. */
  const NAME_ERR = 'This field is mandatory.';
  /* The event's own outstanding fields, in `GLB-18`'s `{key: message}` shape.
     One entry today and the shape is the point: the banner, the inline message
     and the Save-and-Publish gate all read this, so a second event-level rule
     is one line here rather than three edits in three places. */
  const EVENT_FIELD_LABEL = { name: 'Event name' };
  const eventErrors = () => (nameMissing() ? { name: NAME_ERR } : {});



  /* ---- State -------------------------------------------------------------- */

  /* THE RECORD lives on the instance and comes from the host — the shape is
     `blank()`'s, which is what `ILT-02` held as a page-level `state` before this
     was a component. Nothing here writes to a store: ILT has no delta store yet
     (§12.88), so the host decides what "save" means — a page writes the seed, a
     course keeps it on the outline node until publish. */

  /* A committed session, or the one being drafted in the panel — every reader
     and writer below then stops caring which, exactly as `panelSlot` does for a
     slot. Without this the panel could not render a field of the thing it is
     building. */
  const sessionById = id => state.sessions.find(s => s.id === id)
    || (state.draftSession && state.draftSession.sess.id === id ? state.draftSession.sess : null);
  const slotIn = (sess, id) => (sess ? (sess.slots || []).find(x => x.id === id) : null) || null;

  /* The host owns the record's chrome — its title bar, its dirty state, its
     Save. The builder says "this changed" and stops there. */
  function notify() { if (cfg.onChange) { cfg.onChange(state); } }
  function touch() { state.sessions.forEach(syncInstructors); state.dirty = true; notify(); }

  /* THE SESSION'S INSTRUCTORS ARE ITS SLOTS' (2026-11-23, owner call: *"move
     the instructors to time slot level instead of session level"*).
     -------------------------------------------------------------------------
     `sess.instructorIds` stays on the record as the UNION, in slot order, so
     the first slot's lead is the session's lead. It is WRITTEN, not computed
     at read, because `ILT-01`, `CRS-10`, the course outline, `GLB-36` and the
     card head all read the field directly, and none of them should have to
     know that a session no longer owns it. One writer, called from `touch()`,
     which every mutation already goes through. */
  function syncInstructors(sess) {
    if (!sess) { return; }
    const ids = [];
    (sess.slots || []).forEach(sl => (sl.instructorIds || []).forEach(id => {
      if (!ids.includes(id)) { ids.push(id); }
    }));
    sess.instructorIds = ids;
  }




  /* ---- Inline rename: REMOVED 2026-11-10 ---------------------------------
     Owner call: *"remove inline edits from here"*. What stood here was the
     editor's whole machinery — `renamingSessionId`, the ✓ / ✕ commit, the
     not-empty validation and the focus dance — about sixty lines, and every one
     of them is gone with the pencil that opened it. Deleted rather than left
     dormant: an editor nothing can reach is an editor somebody re-attaches, and
     its validation (*a name is required*) now contradicts the record, which
     makes the name optional and auto-names the batch instead.

     🚩 THE CSS STAYS. `.lo-rename*` is `OBJ-01`'s inline-rename look and three
     other surfaces draw it; the master reference's note that this markup had
     been hand-written on a FOURTH page and wants to be a component is still
     open — one caller fewer, not one problem fewer. */

  /* ---- Render ------------------------------------------------------------- */

  /**
   * Does this host draw the record's column instead of the band?
   *
   * TWO THINGS HAVE TO BE TRUE, and asking for both is deliberate rather than
   * belt-and-braces: `hero: 'aside'` is the host SAYING so, and `asideEl` is the
   * host having somewhere to put it. A page that asked for the aside and passed
   * no node would otherwise lose its illustration and its kind line entirely —
   * silently, because nothing on the card would be missing. Same contract
   * `DOM-147` states for its own switch.
   */
  function hasAside() { return cfg.hero === 'aside' && !!cfg.asideEl; }

  /**
   * Does this host draw the gradient masthead?
   *
   * 🚩 ASKED POSITIVELY, AND SEPARATELY FROM `hasAside()` (2026-11-11). The
   * band's four sites were written as `hasAside()` while there were two modes,
   * which quietly made *no aside* mean *band* — true until `hero: 'none'`
   * arrived hours later for `CRS-03`'s pane (owner call: *"do same changes to
   * ILT creation inside the course as well"*). Two predicates, because the
   * question *is there a band* and the question *is there a column* have three
   * answers between them, not two.
   *
   * `'band'` is still the DEFAULT, so a host that passes no `hero` is unchanged
   * — which is what `ilt-sessions.js`'s detached preview mount relies on.
   */
  function hasBand() { return cfg.hero !== 'aside' && cfg.hero !== 'none'; }

  /**
   * The host's own column: what the band used to hold.
   *
   * Painted from HERE rather than left to the page, which is `DOM-147`'s rule
   * and the same one: the kind line is the component's statement of what the
   * record is and the artwork is the component's asset. What the page owns is
   * WHERE the column sits — one `grid-column` in its own stylesheet.
   *
   * 🚩 ONE WRAPPER, and it is load-bearing rather than tidy: the column is as
   * tall as the page beside it, so on an event with a dozen sessions a
   * bottom-anchored block sits a thousand pixels down and the two columns read
   * as dead space for the whole first screen. `.rec-aside__inner` is what the
   * stylesheet makes sticky.
   */
  function renderAside() {
    const box = cfg.asideEl;
    if (!box || !hasAside()) { return; }
    box.innerHTML = `
      <div class="rec-aside__inner">
        <p class="rec-aside__kind loe-name__meta">
          <span class="cb-meta__part">${ICONS.calendar}Instructor-led</span>
        </p>
        <img class="rec-aside__art" src="../src/assets/img/ilt-event-illustration.svg"
             alt="" width="1340" height="815">
      </div>`;
  }

  /* ===========================================================================
     A LIBRARY ILT IN A COURSE IS LOCKED (owner call 2026-12-03: *"when i added
     a exisiting ILT, why is editable here? it should follow the same edit in
     library format that we do for other LOs"*)
     ---------------------------------------------------------------------------
     🚩 REVERSES THE 2026-09-09 CALL (*"when a user adds an existing event to
     the course, even then it should open in edit mode in the course builder
     always"*). A borrowed event now reads as a borrowed object and a borrowed
     assessment do: its sessions, time slots, settings and resources are the
     LIBRARY's — the same everywhere the event is used — so they are read-only
     here, and `GLB-18`'s info banner with a padlock says so and carries
     *Edit in library* (`ILT-02`, NEW TAB: the course builder holds an unsaved
     draft, §12.80). The NAME and DESCRIPTION stay editable, as an assessment's
     overview does in a course — they are the placement's words.

     A DOM PASS after each paint, `lo-authoring-panel`'s `lockRegion` and
     `ASM-02.C`'s, for their reason: one pass cannot be forgotten by a renderer
     that does not know it exists. The VIEW controls survive — card/table,
     expand all, fold, filters, find — because a locked event is still read.
     The click dispatcher refuses the same acts, so a stale node cannot reach
     an edit either. `cfg.libraryRef = { id, href? }`; a host that passes none
     (`ILT-02`, `CRS-03` for an event created in the course) is unchanged. */
  const LOCKED_ACTS = new Set(['add-session', 'add-slot', 'slot-add-another', 'session-menu', 'slot-menu',
    'session-settings', 'slot-settings', 'event-settings', 'event-resources', 'sess-res-open', 'slot-restore',
    'revert-field', 'slots-save', 'slot-del', 'slot-clone']);
  const LOCK_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const EXTERNAL_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';
  const libraryHref = () => (cfg.libraryRef.href
    || `ilt-event.html?id=${encodeURIComponent(cfg.libraryRef.id)}`);
  function lockedBannerHtml() {
    return `
      <div class="sds-alert sds-alert--info lms-locked-alert iev-locked" role="note">
        <span class="sds-alert__icon">${LOCK_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__text">This ILT comes from the library, so its sessions, settings and resources are the same everywhere it is used. Edit them in the library.</p>
        </div>
        <a class="cb-link-btn sds-alert__action" href="${esc(libraryHref())}" target="_blank" rel="noopener">Edit in library${EXTERNAL_ICON}</a>
      </div>`;
  }
  function lockBorrowed(card) {
    card.querySelectorAll('[data-iev-act]').forEach(el => {
      if (!LOCKED_ACTS.has(el.dataset.ievAct)) { return; }
      /* The started-slot pencil sits in a tooltip wrapper; it goes with it. */
      const wrap = el.closest('.iev-btn-why');
      (wrap || el).remove();
    });
    /* The empty state's body was the Add button — a locked event with no
       sessions says so and nothing more. */
    /* At the foot of the event's own form, under the description — inside
       its inset, so it lines up with the fields — and directly above the
       Sessions it is about. */
    const body = card.querySelector('.iev-ov__body');
    if (body) { body.insertAdjacentHTML('beforeend', lockedBannerHtml()); }
  }

  function render() {
    const card = hostEl;
    const focus = document.activeElement;
    const focusKey = focus && focus.dataset ? (focus.dataset.ievName || focus.id || null) : null;
    const caret = focus && focus.selectionStart != null ? focus.selectionStart : null;

    /* ONE STRING FOR THE SESSIONS SECTION. It was built separately from the
       layout switch because a `split` copy of this markup is how the two shells
       would have started disagreeing about a batch; there is one shell now, and
       the shape is kept because it still says plainly that the event's head and
       its sessions are two independent pieces. */
    const sessionsHtml = `
      <div class="iev-sec">
        <div class="iev-sec__head">
          ${/* B6.1: sessions under one event are ALTERNATES, and that is not
               guessable from a list of them — a learner picks one, not all.
               IN THE DOT, not under the heading (owner call 2026-09-09): it is a
               definition, read once and then known, and a permanent two-line
               paragraph between the heading and the batches made every visit pay
               for the first one. `GLB-16`'s dot, the same affordance every
               settings field uses for exactly this. */''}
          ${/* THE COUNT IS A BADGE BESIDE THE HEADING (owner call 2026-09-23:
               *"remove this subtext and put this number in a sds badge beside
               sessions header"*). It was a right-hand meta, then a subheading
               under the heading (2026-09-09), and the subheading is what a badge
               does without taking a second line: a count is a fact about the
               heading, not a sentence about the list. `sds-badge` (`[SDS: Badge
               6673-55779]`) in the neutral compact size — the same pill
               `OBJ-01`, `ASM-01` and `QB-01` use for their `+n` overflow counts.

               THE NUMBER ONLY, no unit. "batch" was defining the word Sessions,
               which is the info dot's job and it says it better; on the badge it
               would have been a definition repeated on every render. */''}
          <span class="iev-sec__id">
            <h2 class="iev-sec__title">Sessions${LMSSettingsFields.infoDot
              ? LMSSettingsFields.infoDot('Each session is a batch of this event. A learner registers for one of them, and registering enrols them in the course.')
              : ''}</h2>
            ${state.sessions.length
              ? `<span class="sds-badge sds-badge--neutral sds-badge--compact">${state.sessions.length}</span>`
              : ''}
            ${/* 🚩 *EXPAND ALL* BESIDE THE HEADING (owner call 2026-11-25: *"have
                 expand all here as well beside the sessions header"*) — the same
                 SDS Toggle + label the Time slots section carries, and where
                 `ASM-02.C`'s Questions bar puts its own: it says how the list is
                 shown, so it sits with the heading that names the list. CARD
                 VIEW ONLY: the table has its own expand-all box in its header
                 row, and two controls for one fold would disagree. */''}
            ${state.sessions.length && state.sessView !== 'table' ? (() => {
              const allOpen = state.sessions.every(x => !state.closedSessions[x.id]);
              return `<span class="iev-slots-expand iev-sec__expand">
                <button class="sds-toggle" type="button" role="switch" data-iev-act="sess-expand-all"
                        aria-checked="${allOpen}" aria-label="Expand all sessions"></button>
                <button class="iev-slots-expand__label" type="button" data-iev-act="sess-expand-all">Expand all</button>
              </span>`;
            })() : ''}
          </span>
          ${/* NO EVENT GEAR HERE. It was in this head for one pass and moved up
               into the record's own chrome row (owner call, same day) — beside
               the name and the meta, where `DOM-78` puts it, rather than in the
               head of one of the record's sections. */''}
          ${/* THE ADD BUTTON LIVES HERE ONCE THERE ARE SESSIONS (owner call). With
               none it is the empty state's own call to action — one offer on
               screen, in the place the eye is already looking. `[Figma
               qQgKJmYhSgDt0UUZdRoMWW 379-26713]`. */''}
          ${/* 2026-11-23: the view pair and the filter join it, right-aligned
               as one group — see `sessToolsHtml`. Withheld with no sessions,
               where there is nothing to view two ways or to filter. */''}
          ${state.sessions.length ? sessToolsHtml() : ''}
        </div>
        ${state.sessions.length
          ? sessionsBodyHtml()
          : `<div class="iev-empty">${LMSEmptyState.html({
               illus: 'search',
               title: 'No Sessions added yet',
               body: addSessionBtn(),
             })}</div>`}
      </div>`;

    card.innerHTML = `${eventHeadHtml()}${sessionsHtml}`;
    if (cfg.libraryRef) { lockBorrowed(card); }
    /* The aside lives OUTSIDE `hostEl`, so a repaint of the card cannot touch
       it — it is written on every render anyway, which costs one `innerHTML` on
       static markup and removes the only way the two can fall out of step. */
    renderAside();

    if (focusKey) {
      const back = card.querySelector(`[data-iev-name="${focusKey}"]`)
                 || card.querySelector(`#${focusKey}`);
      if (back) {
        back.focus({ preventScroll: true });
        if (caret != null && back.setSelectionRange) { back.setSelectionRange(caret, caret); }
      }
    }
    /* The venue is the one value here that can outrun its column (`GLB-16`).
       `.iev-fact__v--where` replaced `.iev-slot__where` when the row became
       labelled columns. */
    /* Every fact value and every batch name, not just the venue (2026-09-09).
       With the columns fixed, any of them can be the one that clips. */
    if (window.LMSTooltip) {
      LMSTooltip.markTruncated(card, '.iev-fact__t');
      LMSTooltip.markTruncated(card, '.iev-sess__name');
      /* The table view's clipping cells (2026-11-23). */
      LMSTooltip.markTruncated(card, '.iev-tbl .ilt-nest__title, .iev-tbl .ilt-nest__code, .iev-tbl .ilt-nest__sub, .iev-tbl .ilt-nest__wt, .iev-tbl thead th');
      /* THE SLOT ROW'S OWN TRUNCATING CELL (2026-11-11), added with the
         free-text venue. The row has clipped at `.iev-slot__bit-t` since it
         became two lines, and it never needed a tooltip because the only thing
         long enough to clip was a six-row demo seed of short room names. A
         typed venue is an address — *Taj Lands End — Ballroom 3, 4th floor* —
         so the ellipsis now hides something a reader has to be able to get at.
         Same call, same root, after the same paint. */
      LMSTooltip.markTruncated(card, '.iev-slot__bit-t');
    }
  }

  /* The event's name IS the page (owner call). `.loe-name__*` is `OBJ-02`'s
     header, reused rather than re-styled: an inline-editable record title with
     its actions on the same row and its identity underneath. */
  function eventHeadHtml() {
    /* THE META LINE IS GONE (2026-09-24). It had been provider-only since
       2026-09-09 — *"show only Internal delivery here with an edit icon"* — on
       the reasoning that the ID and the status were saying what the page already
       said, and that the provider was the one DECISION on the line, so it kept
       its place and gained a pencil. Both halves still hold; what changed is that
       the provider is now an editable control on this card rather than a fact
       about it, so there is no read-only line left for it to be the only member
       of. `state.no` is still on the rail and in the panel's Identity block. */

    /* THE CHROME ROW — `DOM-78`'s header, when the host has no record bar
       (owner call 2026-09-09: *"add this kind of header to the ILT builder panel
       as well, where the settings on the right trigger the event settings panel,
       since that is missing in the ILT creation inside the course"*).
       `ILT-02` renders none: its record bar above the card already carries the
       meta, and the same control twice is the drift these bars exist to prevent.

       NO GEAR ANY MORE (owner call 2026-09-25: *"we don't need this here since
       everything is outside"*), which finishes what the record bar's Settings
       started a day earlier for the same reason. The 2026-09-09 call put it here
       because the panel was where an event's fields lived and this pane had no
       other way in. The card has carried name, provider, event code, description
       and resources since 2026-09-24, so the gear opened a panel showing what was
       already on screen — and Resources, the one thing it was still used for, has
       its own button on the card.

       THE EVENT ID TAKES THE SECOND SLOT (owner call 2026-09-25: *"put event ID
       here"*, answering the gap the gear left in the same breath). Removing the
       gear made the panel's Identity section unreachable from this pane, and
       every field in it is on the card except the ID — the (since-deleted) split
       rail printed it under its heading and this card never did.

       IT REPLACES THE SESSION COUNT rather than joining it. That count has been
       on the Sessions heading's own badge since 2026-09-23, eighty pixels below
       this line, and a meta row that repeats the heading under it is the
       duplication this session has spent the day removing. What is left is the
       two things nothing else on the card says: what the record IS, and which
       record it is. */
    /* THE BAND'S OWN CONTROLS (owner call 2026-09-30), the arrangement
       `ASM-02.C` and `CRS-03`'s assessment pane already use: an icon row pinned
       to the top-right of the hero band, above the card rather than inside it.
       Resources is the only one here — the event's SETTINGS are the record bar's
       in every host that has one, and the 2026-09-09 call that put them there is
       untouched.
       THE COUNT RIDES ON THE BUTTON, as it did on the labelled version and for
       the same reason: an event with files has to say so without the panel being
       open, and it is what distinguishes a paperclip from a second gear. */
    /* 🚩 THE PAPERCLIP IS GONE (owner call 2026-11-24: *"I want a new button
       kind of interaction for the resources below the description field"*,
       `[Figma qQgKJmYhSgDt0UUZdRoMWW 835-68003]`). Resources are reached from
       `resourcesRow()` under the description now — one way in, where the files
       are SHOWN, rather than an icon that could only count them. What is left
       here is the inline gear, so a host with a record bar draws nothing. */
    const toolsHtml = () => (cfg.eventSettings === 'inline' ? `
      <div class="iev-ov__tools">
        <div class="tb-seg">
        <button class="cb-icon-btn" type="button" data-iev-act="event-settings"
                aria-label="Event settings" data-tooltip="Event settings"
        >${ICONS.gear}</button>
        </div>
      </div>` : '');

    /* ONE HEADER IN BOTH HOSTS (2026-11-10), the move `ASM-02.C` made on
       2026-11-03 for the same reason and in the same words. This row drew in
       `CRS-03`'s pane ONLY (`eventSettings: 'inline'`) and the standalone page
       got a plain `.ap-eyebrow` reading *Instructor-led training* in a different
       size and spacing — two renderings of one fact.

       🚩 THE EVENT CODE CAME OFF IT THE SAME DAY (owner call 2026-11-10:
       *"remove this code from here"*), hours after the row was made
       unconditional partly to carry it.
       -----------------------------------------------------------------------
       It is the third thing to go in one session and the three are one decision:
       *Event ID* and the editable *Event code* collapsed into a single read-only
       **LO code** in the settings panel, and now the system number stops being
       printed on the card at all. What is left is the one line that never
       changes — what this record IS — which is the eyebrow `ASM-02.C` opens with
       and what this row replaced.

       🚩 SO THE STACKED SHELL NOW SHOWS `state.no` NOWHERE. The panel's LO code
       is `state.code` (the tenant string), not this number. The SPLIT rail still
       prints *Event ID: EVT-00001* under its heading, and `CRS-03`'s pane is
       this same row, so it loses the number too. The value is untouched —
       `nextNo('EVT', …)` still assigns it, `fromSeed` still derives it, and
       `ILT-01` still has it — it is simply not surfaced on this surface.
       Recorded in §12 rather than treated as a tidy-up, because *where an admin
       reads an event's system number* is a question this card has now answered
       three different ways in one day. */
    /* 🚩 AND IT CARRIES THE PAPERCLIP WHEN THERE IS NO BAND (2026-11-11), the
       correction `ASM-02.C` made the day before in the owner's own words
       (*"bring back the assessments header on top and align the attachment icon
       with it like we have for video audio type LOs"*).
       -----------------------------------------------------------------------
       `.iev-ov__tools` is pinned to the band by `position: absolute` — it floats
       in the wash because the wash is there to have something floating in it.
       With `hero: 'aside'` there is no band, so an absolutely-placed row would
       sit on top of the card's first field with nothing to line up against.
       `.loe-name__chrome` is `OBJ-02`'s row — meta line left, icon buttons
       right, `space-between` — which is the shared component doing exactly this
       job, so the row moves INTO it rather than being re-placed beside it. */
    const chrome = `
      <div class="loe-name__chrome">
        ${/* `GLB-59`'s space item before the kind (owner call 2026-12-23), on
             the library page only (`spaceStrip`) — see the assessment
             builder's chrome row for why `CRS-03`'s pane leaves it out. */''}
        ${cfg.spaceStrip && window.LMSContextStrip ? `<div class="lms-ctx">
          ${LMSContextStrip.space({ kind: 'ilt', recordId: state.id || null })}` : ''}
        <p class="loe-name__meta">
          <span class="cb-meta__part">${ICONS.calendar}Instructor-led</span>
        </p>
        ${cfg.spaceStrip && window.LMSContextStrip ? '</div>' : ''}
        ${hasBand() ? '' : `<div class="loe-name__actions">${toolsHtml()}</div>`}
      </div>`;

    /* THE HERO BAND (owner call 2026-09-24: *"this version looks very bland right
       now. I want this to look as good as the single column assessment builder.
       Use the same top gradient background style and container for event details
       section. Use the illustration that is there in the ILTs new version"*).
       -----------------------------------------------------------------------
       The stacked shell had been a white card with a name input at the top of it
       — correct, and indistinguishable from a form. `ASM-02.C` solved the same
       problem for the same kind of record: a wash, an illustration, and the
       record's own fields on a white card straddling the band's lower edge, so
       the page opens by saying what it is before asking anything.

       `.ab-ov`'S OWN RULES, by grouped selector rather than a copy — the wash is
       a four-stop gradient tuned by owner call and a second one tuned to look
       like it is how two surfaces meant to match drift apart. What this host sets
       is only what differs: the bleed past `.epg__card--body`'s padding, and a
       shorter band, because the ILT illustration is landscape where the
       assessment's is nearly square.

       THE SPLIT SHELL'S ILLUSTRATION, which is the part that makes this one
       product rather than two: `layout: 'split'` opens with that drawing, and the
       two shells are meant to be arrangements of one record, not two looks. */
    /* 🚩 THE BAND IS A HOST SWITCH NOW (owner call 2026-11-11: *"for ILT also,
       follow the same layout that we recently updated for standalone assessment
       builder … put the illustration in the right 2 empty columns"*), the same
       `hero: 'band' | 'aside'` option `DOM-147` took on 2026-11-10 and for the
       same reason: the 268px masthead spends the top of the fold on a picture,
       and `ILT-02` has two grid columns standing empty to its right.
       -----------------------------------------------------------------------
       `aside` drops THE ART, not the card: the wash, the pull and the white body
       box are undone in CSS (`#ievPage`-scoped), because what makes them wrong is
       the host, not the component. `CRS-03`'s ILT pane passes no `asideEl`, has a
       rail where those columns are, and keeps the band it has had since
       2026-09-24 — one component, two arrangements, exactly as the assessment
       beside it. */
    return `
      <div class="cb-view iev-ov${hasBand() ? '' : ' iev-ov--plain'}">
        ${/* ON THE BAND, where `ASM-02.C`'s row sits — see the CSS for why it
             took three attempts to land there. With no band it rides the chrome
             row instead; see `chrome` above. */''}
        ${hasBand() ? toolsHtml() : ''}
        ${!hasBand() ? '' : `
        <div class="iev-ov__art">
          <img class="ap-hero ab-ov__hero" src="../src/assets/img/ilt-event-illustration.svg"
               alt="" width="1340" height="815">
        </div>`}
        <div class="iev-ov__body">
      ${/* 🚩 THE CHROME ROW LEADS THE CARD (owner call 2026-12-23: *"this will
           always be at the top for all LOs, all error and other banners always
           come below it"*). It was row 1 of the name block, under both banners;
           it is its own `.loe-name--head` now, as on `OBJ-02`. */''}
      <div class="loe-name loe-name--head">${chrome}</div>
      ${eventPendingBannerHtml()}
      ${/* 🚩 THE EVENT'S ERRORS AS A BANNER (owner call 2026-11-11: *"use
           banner based error framework here as well"*) — *as well* being the
           session and slot panels, which took `GLB-18` on 2026-11-10, and
           `CRS-03`'s publish validation before them. The card was the last
           surface in this builder still reporting only under the field.
           -------------------------------------------------------------------
           `errorBannerHtml` IS THE PANELS' RENDERER, not a copy: it has been
           parameterised on its labels since the slot panel became its second
           host, so the event is simply the third. The inline message stays —
           the banner is a SUMMARY with a jump, which is exactly the pair
           `CRS-03` draws, and a reader who is already at the field should not
           have to look up to find out what is wrong with it.
           🚩 SAME GATE AS THE FIELD (`nameTried`), so a new event is not
           greeted by a complaint about a box nobody has touched. */''}
      ${errorBannerHtml(eventErrors(), EVENT_FIELD_LABEL)}
      <div class="loe-name loe-name--with-actions">
        ${/* 🚩 A FIELD, NOT A HEADING (owner call 2026-11-10: *"convert this into
             a normal sds mandatory text input"*) — the change `OBJ-02` made on
             2026-10-27 in the owner's near-identical words, arriving at the last
             surface that was listed there as keeping the old treatment.
             -----------------------------------------------------------------
             It was `.loe-name__input`: a 20/600 underlined box with a
             `aria-label` and nothing visible naming it. That treatment made the
             field look like the page's title, which cost it everything a field
             has — a visible label, a required mark, a box that says where to
             type, and an error that can appear under it. The event's name is the
             one thing that gates publishing, which is the strongest reason of all
             to draw it like the others rather than like a heading.

             🚩 `.iev-f`, NOT `OBJ-02`'s `.loe-name__row`. That row exists to hand
             a field the label/mark/error a `field()` would bring, with a 4px gap
             the LO panel's node specifies; this card already has a field wrapper
             of its own and the Description sits in one directly below. Two
             stacked fields with two different label gaps is the drift, so the
             name takes the wrapper its neighbour uses. It is also the wrapper the
             RAIL draws the same field in, so the two shells now agree down to the
             class — which is what a layout variant is supposed to mean.

             🚩 THE LABEL IS VISIBLE NOW. `aria-label` was the honest version of a
             field with no label; with a `*` to carry, an invisible label hides the
             one thing the asterisk is attached to.

             🚩 THE CHROME ROW KEEPS `.loe-name`, the name does not. `CRS-03`'s
             section view made exactly this split when its own title stopped being
             a heading: the meta line and the 12px under it are the block every
             record draws above its name, and that part is unchanged. */''}
        <div class="iev-f iev-f--name${nameMissing() ? ' has-error' : ''}" data-iev-field="name">
          <label class="iev-f__label" for="${ids.name}">Event name<span class="cb-req">*</span></label>
          <input class="sds-input" id="${ids.name}" type="text" data-iev-name="${ids.name}"
                 value="${esc(state.name)}" placeholder="Name this event"
                 required aria-required="true"
                 ${nameMissing() ? 'aria-invalid="true"' : ''}
                 autocomplete="off">
          ${/* AFTER A PRESS, NEVER BEFORE — the rule `OBJ-02`'s name, `SPC-03`'s
               fields and `GLB-45`'s banner all keep. A new event opens with an
               empty name by definition, and a card that reddens on open is
               flagging a record for being new. `nameTried` is set by `flagName`,
               which is what Save and Publish calls instead of hand-querying the
               DOM for something to focus. */''}
          ${nameMissing() ? `<p class="cb-field__err" data-iev-name-err>${esc(NAME_ERR)}</p>` : ''}
        </div>
        ${/* 🚩 PROVIDER AND EVENT CODE LEFT THIS CARD (owner call 2026-11-10:
             *"only the name and description stay outside"*), which reverses the
             2026-09-24 call that put them here and the 2026-09-22 one that put
             them on the rail. Both of those were the same argument — *the card
             IS the event's form now, so a pencil to a panel holding the same
             field is a round trip* — and it held for as long as the panel was a
             thin drawer. It stops holding once the panel is the record's
             IDENTITY: an event is a learning object, so it is filed, spaced and
             governed, and five such fields on a card between the name and the
             description would bury the two things a learner actually reads.
             The card is the author's surface; the panel is the record's.

             🚩 RESOURCES ARE ON THE CARD TOO since 2026-11-24 — not as a field
             but as `resourcesRow()` under the description, the way in to the
             same Resources panel the paperclip used to open. */''}
        ${/* THE DESCRIPTION, ON THE CARD (owner call 2026-09-09: *"bring the
             description field outside"*). It is the one thing under Identity a
             learner actually reads — every session of this event shows it — so
             it belongs beside the name rather than behind a settings gear. The
             panel keeps its copy: both write `state.description` through the
             same `data-cb-field` hook, and the panel repaints from state, so the
             two cannot disagree. */''}
        <div class="iev-f">
          <p class="iev-f__label">Description</p>
          ${descControl()}
          ${resourcesRow()}
        </div>
      </div>
        </div>
      </div>`;
  }

  /* ---- `eventRailHtml` IS GONE (2026-11-10) -------------------------------
     The split shell's 4-column tinted rail — illustration, *Instructor Led
     Training*, the Event ID, then the name, description and resources down the
     column (`[Figma qQgKJmYhSgDt0UUZdRoMWW 409-27341]`, owner call 2026-09-22).
     Deleted with the layout option it was the whole of; nothing is lost, because
     every field on it was the SAME field as the card's — same `state`, same
     hooks, same controls below. The one thing it showed that the card does not
     show in the same place is the Event ID, and the card's chrome row has
     printed that beside *Instructor-led* since 2026-09-25.
     🚩 `resourcesControl` went with it — only the rail called it; the settings
     panel builds its Materials section from `LMSMaterials` directly, which is
     why the paperclip is unaffected. §12.107 (the description wants `DOM-81`'s
     RTE) survives the deletion and is now a question about the card.

     ---- The event's editable controls, authored once ------------------------
     Built here rather than inline so the CARD and the settings PANEL cannot
     drift: both write the same state through the same hooks, and two copies of a
     dropdown's option list or a textarea's placeholder is two things to keep in
     step for one record. */

  /* `GLB-23` rather than `GLB-26`'s `select()`: the registered dropdown portals
     its list, which matters inside a scrolling rail, and `F.select` is one of the
     private copies `GLB-23` was extracted to replace. 🚩 The PANEL still draws
     `F.select` for this same field — both write `state.provider` and both repaint
     from it, so they cannot disagree about the value, but they are two
     implementations of one control and the panel's is the one to migrate. */
  const providerControl = () => LMSDropdown.html({
    value: state.provider || '',
    /* Blank IS a value here — an event with no provider is delivered internally,
       which is what the panel's `empty` has always said. */
    placeholder: 'Internal delivery',
    options: PROVIDERS().map(name => ({ value: name, label: name })),
    attrs: 'data-iev-provider',
    ariaLabel: 'Provider',
  });

  /* 🚩 `codeControl` IS GONE (2026-11-10). It was the editable tenant business
     code; the code is the record's fixed system identifier now and the panel
     states it read-only. Removed rather than left unused, because an input
     nothing renders is an input somebody re-renders. Its `input` handler went
     with it, and `ids.code` went later the same day with the rail that was the
     last thing labelling it. */

  /* WHAT `GLB-49` NEEDS TO KNOW ABOUT AN EVENT, in one place: which space
     vocabulary to look it up under, what to call it in the copy, and this
     panel's own read-only row rather than the assessment panel's. */
  /* EMPTY *AND* ASKED FOR — see the markup's note on why both halves matter. */
  const nameMissing = () => !!state.nameTried && !String(state.name || '').trim();

  const loOpts = () => ({
    kind: 'ilt',
    recordId: state.id,
    noun: 'event',
    listName: 'ILTs',
    readOnly,
  });

  /* CATEGORY — `GLB-23` over the shared `GLB-28` shelf.
     ---------------------------------------------------------------------------
     🚩 THE OPTIONS COME FROM THE SEED, NOT FROM `LMSFolders` (found 2026-11-10,
     before this shipped). `LMSFolders` is a SINGLETON CONFIGURED PER PAGE, and
     `CRS-03` binds it to `_course-folders.seed.js` — Categories, a different
     vocabulary for a different thing (an event is not filed beside the courses
     that place it). An event panel opened in that pane would have offered COURSE
     categories and written a course folder id onto `folderId`, which `ILT-01`
     would then have failed to resolve. The assessment panel is safe from exactly
     this because its host reads `LMS_ASSESSMENT_FOLDERS` directly rather than
     through the singleton; this does the same with the shelf's own global.

     The walk is `lms-assessment-authoring`'s `folderOptions`, by parent, so the
     list comes out in TREE order rather than seed order.

     🚩 ADD-A-CATEGORY IS THE HOST'S TO GRANT (`cfg.categoryAdd`), for the same
     reason: creating a folder WRITES, and only the host knows whether its
     `LMSFolders` is pointed at this shelf. `ILT-02` passes one; `CRS-03`'s pane
     does not, so there the field files into the shelf and does not extend it —
     which is the right answer anyway, since making a content category from
     inside a course is a side effect nobody asked for. */
  const categoryOptions = () => {
    const all = window.LMS_CONTENT_FOLDERS || [];
    const rows = [];
    (function walk(parentId) {
      all.filter(f => (f.parentId || null) === parentId)
        .forEach(f => { rows.push(f); walk(f.id); });
    })(null);
    return rows.map(f => ({ value: f.id, label: f.name, depth: f.depth || 0 }));
  };

  const categoryField = () => {
    if (!window.LMSDropdown) { return ''; }
    const options = categoryOptions();
    if (!options.length) { return ''; }
    return F.field('Category', 'folderId',
      LMSDropdown.html({
        value: state.folderId || '',
        placeholder: 'No category',
        options,
        attrs: 'data-iev-folder',
        ariaLabel: 'Category',
        create: cfg.categoryAdd ? {
          label: 'Add category',
          placeholder: 'Category name',
          run: name => cfg.categoryAdd(name),
          failText: 'That could not be added — the tree may be at its depth limit.',
        } : null,
      }),
      { info: 'Where this event sits in the shared content shelf, beside the objects and assessments that teach the same thing. Filing is organisation only — it never changes who can register.' });
  };

  /* `[Figma qQgKJmYhSgDt0UUZdRoMWW 835-68003]` — the event's resources UNDER
     THE DESCRIPTION (owner call 2026-11-24): *"the upload button opens the
     panel and +3 also opens the panel. We need to name upload as 'add
     resources'"*.
     ---------------------------------------------------------------------------
     `GLB-38`'s `LMSMaterials.row` since the same afternoon, when `ASM-02.C`
     and `OBJ-02` asked for the same row — see it there. The button and +N more
     carry `event-resources`, the paperclip's old key. */
  function resourcesRow() {
    return window.LMSMaterials ? LMSMaterials.row(state.materials || [], {
      act: 'data-iev-act="event-resources"', open: MAT_CTX.open,
    }) : '';
  }

  const descControl = () => `
    <div class="iev-desc">
      ${LMSSettingsFields.textarea('description', state.description, {
        rows: 3,
        placeholder: 'Shown to learners and instructors on every session under this event',
        ariaLabel: 'Event description',
      })}
    </div>`;

  /* The one Add control, rendered in two places — never both at once. A primary
     `.cf-btn`, which is what `[Figma 379-26713]` specifies and what every other
     primary on these pages already is. */
  function addSessionBtn() {
    return `<button class="cf-btn cf-btn--primary" type="button" data-iev-act="add-session">
      ${ICONS.plus}Add session
    </button>`;
  }

  /* ONE list, read twice: the row's gap flag and the publish gate. Two lists
     drift, and the pair that drifted here would be the worst kind — a row saying
     a batch is incomplete beside a menu that schedules it anyway. */
  function sessionGaps(sess) {
    const slots = sess.slots || [];
    const gaps = [];
    if (!slots.length) { gaps.push('a time slot'); }
    if (slots.some(s => !(s.instructorIds || []).length)) { gaps.push('an instructor on every slot'); }
    if (slots.some(s => !s.start || !s.end)) { gaps.push('a date on every slot'); }
    /* `teamsOn` (2026-11-26): a Teams-ticked slot needs no pasted link — the
       same test `slotErrors` makes, which this had not caught up with. */
    if (slots.some(s => (s.modality === 'online' || s.onlineMeeting) && !teamsOn(s) && !String(s.link || '').trim())) { gaps.push('a meeting link'); }
    /* TRIMMED (2026-11-11, with the free-text venue). It was a picked id, where
       `!value` is the whole question; a typed string can be one space, which is
       empty to a reader and full to `!`. The same test `slotErrors` makes, so
       the row's gap flag and the panel's error cannot disagree about one slot. */
    if (slots.some(s => s.modality === 'in_person' && !String(s.venueRef || '').trim())) { gaps.push('a venue'); }
    return gaps;
  }

  /* ===========================================================================
     THE SESSIONS LIST'S TWO VIEWS (2026-11-23; table, search and filter lifted
     into the shared half 2026-11-24 — see `sessionTableHtml`)
     ---------------------------------------------------------------------------
     What stays here is the builder's STATE for them and the head that switches
     them: `SPC-01`'s `.tb-seg` Cards · Table pair beside Add session. The view
     is remembered per browser; search and filters reset on load and apply to
     the table only (card view draws neither control, so it applies neither).
     ======================================================================== */

  const VIEW_KEY = 'lms.iltb.sessview.v1';
  if (!state.sessView) {
    let v = null;
    try { v = window.localStorage.getItem(VIEW_KEY); } catch (e) { v = null; }
    state.sessView = v === 'table' ? 'table' : 'cards';
  }
  if (!state.sessFilters) { state.sessFilters = emptySessFilters(); }
  /* Collapsed table rows, not expanded ones: a table you switch to should show
     its slots, which is the reason to switch to it. */
  if (!state.tableClosed) { state.tableClosed = {}; }
  /* The card view's folded batches — see `sessionHtml`. */
  if (!state.closedSessions) { state.closedSessions = {}; }
  if (state.sessQuery == null) { state.sessQuery = ''; }

  /* `DOM-75`, through the shared controller. */
  const fltPanel = sessFilterPanel({
    sessions: () => state.sessions,
    get: () => state.sessFilters,
    set: f => { state.sessFilters = f; render(); },
  });

  function setSessView(v) {
    state.sessView = v === 'table' ? 'table' : 'cards';
    try { window.localStorage.setItem(VIEW_KEY, state.sessView); } catch (e) { /* per-viewer only */ }
    render();
  }

  const visibleSessions = () => (state.sessView !== 'table'
    ? state.sessions.slice()
    : filterSessions(state.sessions, state.sessFilters, state.sessQuery));

  /* The header's right-hand group: Add session and the view pair. The filter
     is the table view's own toolbar row (2026-11-24), not this head. */
  function sessToolsHtml() {
    const cards = state.sessView !== 'table';
    return `
      <span class="iev-sec__tools">
        ${addSessionBtn()}
        ${viewPairHtml(cards)}
      </span>`;
  }

  function sessionsBodyHtml() {
    const list = visibleSessions();
    /* The toolbar stays up on an empty result — it holds the search and filter
       that emptied the table. */
    if (state.sessView === 'table') {
      return sessToolbarHtml({ q: state.sessQuery, filterCount: sessFilterCount(state.sessFilters),
                               shown: list.length, total: state.sessions.length })
        + (list.length
          ? sessionTableHtml(list, { closed: state.tableClosed, isDraft: isDraftSession,
              changes: sess => sessionPending(sess) || !!sentAs(sess), approval: sess => !!sentAs(sess), rowActs: reviewBtnsHtml })
          : sessNoMatchHtml());
    }
    if (!list.length) { return sessNoMatchHtml(); }
    return `<div class="iev-list">${list.map(sessionHtml).join('')}</div>`;
  }

  function sessionHtml(sess) {
    const st = sessionState(sess);
    const meta = SESSION_STATE_META[st];
    const slots = sess.slots || [];
    /* CAPACITY ONLY IN THE BUILDER (owner call 2026-12-02: *"keep only
       capacity in edit mode, no X/Y"*) — this card is where a session is
       SET UP, so it states the cap; who has taken the seats is `ILT-03`'s
       and `CRS-10`'s question, and their cards keep *registered / capacity*. */
    const seats = sess.capacity ? String(sess.capacity) : 'No cap';
    const instructors = (sess.instructorIds || []).map(instructorById).filter(Boolean);

    /* What is MISSING is stated on the row, not discovered at Schedule. B6.4a's
       full pre-schedule checklist is `ILT-04`; these are the ones this page can
       answer on its own, and a batch that cannot run should say so where it is
       being built. */
    const gaps = sessionGaps(sess);
    /* THE FOLD (owner call 2026-11-23: *"convert these also into accordions
       like we have in session management page inside the course"*) — `CRS-10`'s
       event fold, one level down, and closed by default as that one is: the
       head already carries the batch's state, instructors and seats, so a
       closed card is a summary rather than a gap. 🚩 `state.openSessions` IS
       THE OPEN SET, and it is the field the 2026-09-09 note kept *"until the
       fold returns"* — `addSession`, `addSlot` and the clone flow already write
       it, so a batch you have just made or just added a sitting to opens
       itself. */
    /* 🚩 OPEN BY DEFAULT (owner call 2026-11-24: *"keep the accordions by
       default open"*), reversing the closed default of the day before. The
       set that is remembered is now the CLOSED one (`state.closedSessions`),
       so every batch starts open and one the author folds stays folded across
       repaints. `openSessions` is no longer read here. */
    const open = !state.closedSessions[sess.id];

    return `
      <section class="iev-sess${sess.cancelled ? ' is-cancelled' : ''}${open ? '' : ' is-collapsed'}" data-iev-sess="${esc(sess.id)}">
        ${sessionStripHtml(sess)}
        ${/* THE HEAD IS THE SAME LABELLED-COLUMN ROW AS A SLOT (owner call
             2026-09-09, `[Figma qQgKJmYhSgDt0UUZdRoMWW 383-27257]`): name where
             the date block is, then two columns landing exactly on the slot
             row's two. The card then reads as one table with a grey header
             rather than as a heading above a list of rows. */''}
        <div class="iev-sess__head iev-row">
          ${/* 🚩 THE FOLD IS BACK (owner call 2026-11-23), reversing *"we don't
               need this accordion closing arrow, these will always be open
               cards"* (2026-09-09). The chevron sits INSIDE the first cell, not
               as a fifth column: the head and the slot rows share one grid, and
               a new column would push Instructor and Capacity off the slot
               row's lines. Its own BUTTON, because the head holds two others
               (edit, kebab) and a button cannot contain a button — the head's
               empty space toggles too (see the click handler), which is what
               `CRS-10`'s whole-head button gives you there. */''}
          <span class="iev-sess__lead">
          <button class="lms-acc-chev" type="button" data-iev-act="sess-fold" data-iev-id="${esc(sess.id)}"
                  aria-expanded="${open}" aria-controls="ievSlots-${esc(sess.id)}"
                  aria-label="${open ? 'Hide' : 'Show'} time slots in ${esc(sess.name || 'this session')}">${ICONS.chevron}</button>
          <span class="iev-sess__text">
            ${/* 🚩 THE NAME IS PLAIN TEXT NOW (owner call 2026-11-10: *"remove
                 inline edits from here"*).
                 -----------------------------------------------------------
                 It was text plus a hover pencil opening an inline ✓ / ✕ editor
                 (owner call 2026-09-09, `OBJ-01`'s affordance). That was the
                 right answer while the panel beside it was called *Session
                 settings* — a drawer of rules you would not open to fix a
                 typo. The panel is **Edit session** now and the button two
                 columns right is a pencil that opens it, so the card carried
                 two pencils for one record: one that edits the name in place
                 and one that edits everything including the name. The panel is
                 the one that stays, because it is the one that can also tell
                 you the name is optional and what it will be called instead.

                 🚩 AND THE NAME IS NO LONGER REFUSABLE, which is what the
                 inline editor's validation was FOR. The sheet made the field
                 optional and auto-named (*Session (N)*), so *a batch with no
                 name is unfindable* — the 2026-09-09 argument for ✓ / ✕ — is
                 not a state the record can reach any more.

                 🚩 `.is-unnamed` STAYS AND SO DOES ITS PLACEHOLDER. A draft
                 the author has not named yet still has to read as something in
                 the list, and *Name this session* is what it reads as until the
                 auto-name lands on save. */''}
              <span class="iev-sess__title">
                <span class="iev-sess__name${sess.name ? '' : ' is-unnamed'}">${esc(sess.name || 'Name this session')}</span>
              </span>
              ${/* 🚩 THE STATUS BADGE SITS UNDER THE NAME (owner call 2026-11-10:
                   *"move this badge below the session name"*), where it was in
                   the actions group beside the pencil and the kebab.
                   -----------------------------------------------------------
                   It is a FACT about the record, not an action on it, and an
                   actions group is where you go to DO something — so a badge in
                   it was the one item you could not press, sitting where every
                   neighbour is pressable. Under the name it reads as what that
                   name currently IS, which is the shape `CRS-01`'s and
                   `ASM-01`'s rows and `GLB-15`'s record crumb all use: the
                   record, then its state.
                   🚩 It also stops the actions group changing WIDTH with the
                   state — *In progress* is twice *Draft*, so the pencil and the
                   kebab moved left and right depending on where the batch was in
                   its life, and a control that relocates by a word's length is a
                   control you have to find again each time. */''}
              <span class="iev-sess__state">
                <span class="course-table__status" data-tone="${esc(meta.tone)}">${esc(meta.label)}</span>
              </span>
            ${/* NO INSTRUCTOR HERE WHILE THE SESSION IS OPEN — it is the first
                 labelled fact directly below (2026-09-09). Collapsed, the strip
                 is not rendered and the meta line is the only place it can be
                 said, so it comes back. Same rule for the seats chip. */''}
            ${/* NO SESSION NUMBER (owner call 2026-09-09: *"we don't need SES-00001
                 upfront, only slot data is fine"*). It is a system-issued id
                 nobody scans a list by — the batch NAME is what an admin reads,
                 and the id was taking the first position under it.
                 🚩 It survives where it is actually used: the session settings
                 panel's **Session ID** field, which is learner-visible on
                 calendar invitations and joining instructions, and every export
                 that carries it. */''}
            ${/* NO META LINE AT ALL (owner call 2026-09-09: *"remove this text"*).
                 What was left of it was a slot COUNT over a list of those very
                 slots — the rows underneath are the count, and more precisely.
                 The instructor left it when the card stopped collapsing (it is a
                 column on every row now) and the SES number before that. */''}
          </span>
          </span>
          ${/* CAPACITY AND INSTRUCTOR, as columns rather than as a chip and a
               row-level fact. Both belong to the BATCH — a two-day session has
               one instructor and twenty seats, not one of each per day — and the
               instructor was being repeated identically down every slot row,
               which is how a session-level fact reads as a slot-level one. */''}
          ${/* 🚩 NO PENCIL ON THE FACT (owner call 2026-11-10: *"remove in line
               edits from capacity and instructors as well"*), which retires the
               2026-09-09 call that asked for one (*"have an edit icon with
               capacity and instructor which opens the panel and highlights that
               field"*). Those pencils never edited in place — they opened the
               panel and flashed the field — but by the time the head also
               carries a labelled Edit pencil that opens the SAME panel, three
               controls on one row did one job, and the two on the facts were
               the ones that had to be hovered to be found. The VALUES stay: the
               head is where a batch is READ. */''}
          ${/* 🚩 INSTRUCTOR FIRST, CAPACITY SECOND (owner call 2026-11-11:
               *"interchange positions of capacity and instructors"*). It also
               settles a disagreement rather than merely reordering two cells:
               the SHARED admin card has read name · Instructor · Seats since
               capacity moved to the right-hand end on 11-11, and this head —
               the same batch, one surface away — still read name · Capacity ·
               Instructor. Two orders for one record is the kind of difference
               nobody notices and everybody pays for.
               WHO runs it is also the more identifying of the two: a batch is
               told apart from its neighbours by its trainer far more often than
               by its seat count. */''}
          ${/* `GLB-34` (owner call 2026-09-09: *"this can have multiple
               instructors — use the SDS avatar + name, or an avatar group for
               multiple, and on hover list like we have in LO tables"*). One
               instructor reads as a face and a name; two or more read as the
               overlapped group with the names one hover away, which is the same
               cell `ILT-01` puts in its Instructor column. A comma-joined string
               was the wrong shape at both counts — it truncated at two names and
               said nothing about who was cut off. */''}
          ${/* 🚩 DERIVED FROM THE SLOTS (2026-11-23): `sess.instructorIds` is
               the union of its slots' (`syncInstructors`), so this column is the
               slot rows below it summed — one face and a name for one trainer,
               `GLB-34`'s pile for several. The label follows the count. */''}
          ${factHtml(instructors.length > 1 ? 'Instructors' : 'Instructor', null, null, null,
            LMSPeople.cell(instructors, {
              label: 'Instructors',
              empty: 'Not set',
              emptyTip: 'A session cannot run without one — it is required before the batch can be scheduled.',
              max: 3,
            }))}
          ${factHtml('Capacity', seats)}
          <span class="iev-sess__acts">
            ${/* 🚩 THE GAP FLAG IS GONE (owner call 2026-11-10: *"remove this"*).
                 It was an amber triangle and a count, tooltipped with what the
                 batch still needed — added when the publish refusal was a toast
                 and nothing else. `sessionGaps()` STAYS and is untouched: it is
                 still the publish gate, and the toast still names every missing
                 thing at the moment the admin asks to schedule. What changes is
                 that the row no longer carries a standing warning next to a
                 status badge that already says *Draft* — two marks for one fact,
                 one of which the admin can do nothing about from the row.
                 🚩 WHAT IS LOST, SAID PLAINLY: the slot-level gaps (a date on
                 every slot, a venue, a join link) have no field in the session
                 panel to paint an error on, so they are now only ever reported
                 by the publish toast. §12. */''}
            ${/* THE PRIMARY STATUS BADGE (owner call 2026-11-10: *"use a primary
                 status badge for 'draft' states"*). `.course-table__status` is
                 the house's primary — a tinted plate with a 3px left rule — and
                 the CSS beside it says so in as many words, against the DOT its
                 secondary uses. It is what `CRS-01`, `ASM-01` and `GLB-15`'s
                 record crumb all draw, so a Draft here and a Draft on the
                 listing are finally the same object.
                 🚩 ALL FIVE STATES MOVE, not just Draft. The owner named Draft
                 because that is the one on screen; leaving the other four on the
                 old `.iev-state` chip would be two components for one value, and
                 the next person to read the card would have to know which state
                 they were looking at to know which component drew it. The TONES
                 are the chip's own, carried over unchanged. */''}
            ${/* 🚩 A PENCIL, NOT A GEAR (owner call 2026-11-10: *"change this to
                 edit icon"*). The glyph was a gear while the panel it opened was
                 called *Session settings*; the panel is **Edit session** now, so
                 a gear was the one part of that rename left behind — and the
                 SLOT row an inch below has used `ICONS.edit` for the same
                 gesture all along, which made one card carry two marks for
                 *open this record and change it*. The label and the tooltip move
                 with it; `session-settings` stays the ACTION key, because that
                 is the panel's level and not the button's name. */''}
            ${/* 🚩 ADD SLOT IN THE HEAD TOO (owner call 2026-12-15: *"add another
                 square + icon here to add slot since the add slot button moved
                 much below when more slots are added"*). The same `add-slot`
                 action as *+ Add time slot* under the last slot, which stays;
                 this one is always at the top of the card. */''}
            <button class="sds-btn-icon" type="button" data-iev-act="add-slot" data-iev-id="${esc(sess.id)}"
                    aria-label="Add a time slot to ${esc(sess.name || 'this session')}"
                    data-tooltip="Add time slot">${ICONS.addSquare}</button>
            <button class="sds-btn-icon${state.panel && state.panel.level === 'session' && state.panel.id === sess.id ? ' is-active' : ''}"
                    type="button" data-iev-act="session-settings" data-iev-id="${esc(sess.id)}"
                    aria-label="Edit ${esc(sess.name || 'this session')}"
                    data-tooltip="Edit session">${ICONS.edit}</button>
            <button class="sds-btn-icon" type="button" data-iev-act="session-menu" data-iev-id="${esc(sess.id)}"
                    aria-label="More actions for ${esc(sess.name || 'this session')}"
                    aria-haspopup="menu" data-tooltip="More actions">${ICONS.kebab}</button>
          </span>
        </div>

        ${/* The strip that carried Instructor and Capacity above the slots is
             GONE (owner call 2026-09-09). They are columns on the slot row now —
             the reference's five facts on one line. */''}
        <div class="iev-slots" id="ievSlots-${esc(sess.id)}">
            ${/* 🚩 NO EMPTY-STATE LINE (owner call 2026-11-10: *"remove this
                 box"*). It read *No time slots yet — a session needs at least
                 one* in a bordered strip directly above `+ Add time slot`, which
                 is the same sentence with a verb on it: a line saying there is
                 nothing here, stacked on a control that offers to put something
                 here, is the empty state stated twice.
                 It was written when a new session ARRIVED with a blank slot, so
                 this line only ever appeared after the author had deleted one —
                 a rare path where a reminder was plausible. A session now starts
                 with no slots at all, which makes it the FIRST thing on every
                 new batch, and *you have none* is not news to someone who has
                 just created it. `+ Add time slot` is the whole answer.
                 🚩 The rule it was stating is not lost: `sessionGaps` refuses to
                 publish a session with no slot, and says so in the toast. */''}
            ${/* Deleted-but-still-live slots in place (`slotsWithRemoved`). */''}
            ${slotsWithRemoved(sess).map(s => slotHtml(sess, s)).join('')}
            <button class="iev-add iev-add--slot" type="button"
                    data-iev-act="add-slot" data-iev-id="${esc(sess.id)}">
              ${ICONS.plus} Add time slot
            </button>
          </div>
      </section>`;
  }

  /* A TIME SLOT, in the owner's reference layout (2026-09-09): a stacked date
     block, a rule, then labelled columns.
     -------------------------------------------------------------------------
     THE REFERENCE PUTS FIVE FACTS ON ONE ROW — date, time, instructor, capacity,
     location — because in that design a session IS a date. Here it is not: a
     session is a batch that carries the instructor and the capacity, and holds
     one or more slots that each carry a date, a time and a place (B6.4). So the
     five facts are split across the two levels rather than repeated on every
     slot: instructor and capacity sit once on the session, above its slots, and
     the date-time-place three sit on the slot they belong to. Repeating the
     session's two on each row would have been truer to the picture and false
     about the record. */
  function slotHtml(sess, slot) {
    /* 🚩 THE ROW'S BODY IS `slotBodyHtml`, shared with the preview card — see
       its note for the day the two drifted. What stays here is the wrapper's
       hook and the settings pencil, which is the builder's alone. */
    const gone = !!slot.removed;
    return `
      <div class="iev-slot iev-row${gone ? ' iev-slot--removed' : ''}" data-iev-slot="${esc(slot.id)}">
        ${slotBodyHtml(slot)}
        ${/* THE SLOT'S INSTRUCTORS AS A LABELLED FACT (owner call 2026-11-23:
             *"make this similar as we have for sessions. instructors header
             with avatar group"*) — `factHtml` over `GLB-34`, exactly the head's
             cell, in the grid track that sits under the head's Instructor
             column (see `.iev-list .iev-slot`). It replaced a 16px pile on the
             meta line, the same afternoon. The head's own column is the union
             of these (`syncInstructors`). */''}
        ${(() => {
          const ppl = (slot.instructorIds || []).map(instructorById).filter(Boolean);
          return factHtml(ppl.length > 1 ? 'Instructors' : 'Instructor', null, null, null,
            LMSPeople.cell(ppl, { label: 'Instructors', empty: 'Not set', max: 3 }));
        })()}
        ${/* The *Deleted* tag takes the Capacity track a slot row leaves empty
             (`.iev-list .iev-slot.iev-row`), so the Instructor column above
             and below stays on one edge. */''}
        ${gone ? `<span class="iev-slot__gone">${slotDeletedTag()}</span>` : ''}
        <span class="iev-sess__acts">${gone ? `
          ${slotRestoreBtn(sess, slot)}` : `
          ${/* PENCIL, NOT A GEAR (owner call 2026-09-09: *"change this to
                       edit icon"*). A slot's panel is its date, time, room and
                       instructor — the row's own facts — so the button edits this
                       row rather than configuring it.
                       🚩 THE SESSION HEAD IS A PENCIL TOO AS OF 2026-11-10. This
                       note used to end *the SESSION head keeps the gear: that
                       panel carries the batch's rules, which are settings* —
                       true until the panel was renamed **Edit session** and the
                       gear went with the old name. Both levels now say the same
                       thing with the same mark, which is what the row and the
                       head being one card argues for. */''}
          ${slotEditBtn(sess, slot, false, !!(state.panel && state.panel.level === 'slot' && state.panel.id === slot.id))}
          <button class="sds-btn-icon" type="button" data-iev-act="slot-menu"
                  data-iev-id="${esc(slot.id)}" data-iev-sid="${esc(sess.id)}"
                  aria-label="More actions for this time slot"
                  aria-haspopup="menu" data-tooltip="More actions">${ICONS.kebab}</button>`}
        </span>
      </div>`;
  }

  /* ---- Mutations ---------------------------------------------------------- */

  function nextNo(prefix, list, key) {
    const nums = list.map(x => Number(String(x[key] || '').replace(/\D/g, '')) || 0);
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    return `${prefix}-${String(next).padStart(5, '0')}`;
  }

  function addSession() {
    const sess = {
      id: uid('ilts'),
      no: nextNo('SES', state.sessions, 'no'),
      code: '',
      /* 🚩 PREFILLED, NOT A PLACEHOLDER (owner call 2026-11-10: *"have this name
         prefilled here"*), which overrides the sheet's own wording for field 2
         — *shown as placeholder text and saved as the name*.
         -------------------------------------------------------------------
         A placeholder is a PROMISE about what will happen if you do nothing,
         and the author has to know the convention to read it as one; a value is
         the thing itself, already true, and overtyping it is the same gesture
         as filling an empty box. It also means the toast and the card after Add
         say the name the author was looking at, rather than one that appeared
         when they pressed the button.
         🚩 `applyAutoName` AND THE PLACEHOLDER BOTH STAY. The author can still
         clear the box, and an empty name is still saved as the auto one — this
         changes where the convention is SHOWN, not what it does. */
      name: '',
      description: '',
      /* DERIVED, NOT EDITED (2026-11-23): the union of the slots' own
         instructors, kept current by `syncInstructors` on every `touch()`. */
      instructorIds: [],
      capacity: null,
      minRegistration: null,
      /* COPIED FROM `SET-06` AT CREATION, NOT INHERITED (owner sheet 2026-11-10).
         A batch already being registered for must not have its waitlist rules
         move under it because somebody edited a global, so the values are taken
         once, here, and never read again. See `_ilt-defaults.seed.js`.
         🚩 `show_full` IS THE SHEET'S OWN FALLBACK for an empty global, and an
         empty global is the state every tenant starts in. It replaces a
         hard-coded `waitlist`, which quietly made every new batch waitlisted —
         and therefore made the two waitlist fields below mandatory — on a tenant
         that had never asked for a waitlist. */
      fullBehaviour: ILT_DEFAULTS().sessionCapacityFullBehavior || 'show_full',
      autoManageWaitlist: ILT_DEFAULTS().autoManageWaitlist !== false,
      offerWindowHours: ILT_DEFAULTS().waitlistOfferWindowHours || 24,
      registrationDeadline: null,
      /* 🚩 A RULE IN SLOTS, NOT A PERCENTAGE (owner call 2026-11-23: *"bring
         back the attendance required field which is basically a drop down to
         select 'all slots' and 'custom no. of slots'"*). It replaces the
         sheet's mandatory 1–100 % (2026-11-10), which the panel then counted in
         slots anyway — rounding up — so the admin typed a percentage to mean a
         number of sittings. *All slots* is the old default of 100 said in the
         unit it was always evaluated in. `attendanceSlots` is read only when
         the rule is `custom`, and kept when it moves away and back. */
      attendanceRule: 'all',
      attendanceSlots: null,
      /* 2026-11-23, from the owner's reference. `attendance_source`'s enum;
         *manual* where the tenant default is unset. */
      attendanceMethod: ILT_DEFAULTS().attendanceMethod || 'manual',
      /* QR attendance (2026-11-27) — off on a new session. */
      qrAttendance: false,
      /* THE ZONE ITS SLOTS ARE READ IN. The seed has carried `timezone` on
         every session since it was written and the builder never read it, so
         the slot panel showed 09:30 in no stated zone at all — see the *When*
         section's note. Session-level because that is where the seed puts it;
         a slot is one sitting of a batch and does not move continent. */
      timezone: ILT_DEFAULTS().timezone || 'Asia/Kolkata',
      feedbackForm: ILT_DEFAULTS().defaultIltSessionFeedbackForm || null,
      /* Has a publish been attempted on this session? A VIEW flag — it decides
         whether `sessionErrors` paints, nothing about the batch. */
      tried: false,
      published: false,
      cancelled: false,
      registered: 0,
      /* 🚩 NO SLOT (owner call 2026-11-10: *"dont add a blank time slot by
         default"*), reversing the reading of B6.4 this line was built on.
         -------------------------------------------------------------------
         B6.4 says *a session with one slot is an ordinary single-sitting
         session; the slot is created implicitly and the author never sees the
         concept* — and that was taken to mean the slot should be MADE up front
         so the author never meets an empty state. What it actually produced was
         a row reading *no date · Not set · No venue yet* on every new session:
         the author did see the concept, in its worst possible state, and had to
         go and fix a thing they never asked for.
         The empty state is the honest version: *+ Add time slot* is already the
         card's own affordance, and pressing it opens the slot panel as a DRAFT
         with an **Add** in its foot — which is the confirmation the owner asked
         for in the same breath, and which the pre-made slot was bypassing. The
         publish gate still refuses a session with no slot, with a toast. */
      slots: [],
    };
    /* Named here rather than in the literal above, because `autoSessionName`
       excludes the session's own id from the taken set and therefore needs the
       object. It is not in `state.sessions` yet either way. */
    sess.name = autoSessionName(sess);
    /* NOT INTO THE EVENT YET (owner call 2026-09-09). A session carries the
       facts a batch cannot run without — its name, its capacity, its instructor,
       its registration deadline — and dropping an empty one into the list made
       the gap flag the first thing anybody saw. It is built in the panel and the
       panel's Add commits it, which is what a draft SLOT has done all along. */
    state.draftSession = { sess };
    /* The panel opens with ONE new slot already open in its Time slots
       section — a session cannot publish without one, so the form starts
       where the author has to go next. Delete it to add the session alone. */
    openSessionPanel(sess.id, { newSlot: true });
  }

  /* Commit the draft, appended at the end: sessions are ordered as the author
     added them (a slot sorts by start time; a batch has no such key). */
  function commitDraftSession() {
    const d = state.draftSession;
    if (!d) { return; }
    /* 🚩 ADD REFUSES AN INCOMPLETE DRAFT (owner call 2026-11-10: *"dont add a
       session to event without adding all details"*).
       -----------------------------------------------------------------------
       Until now Add always committed and the sheet's mandatory fields were
       enforced only at PUBLISH — which let a half-filled batch into the event's
       list, where the only sign of it was a Draft badge that every new session
       wears anyway. The gate moves to the door it belongs at.
       🚩 IT IS `sessionErrors`, NOT `sessionGaps`. The gaps list includes *a
       time slot*, and a slot can only be added to a session that already exists
       — gating Add on it would make the session impossible to create. What Add
       checks is every field this panel actually draws; the slot stays a publish
       gate, where it can be satisfied. */
    d.sess.tried = true;
    const bad = sessionErrors(d.sess);
    /* …AND EVERY SLOT IN THE PANEL (2026-11-25, the merged panel): a session
       and its sittings are saved together, so a half-filled slot stops the
       Save the same way a missing capacity does. */
    const badSlots = gateSlots(d.sess);
    if (Object.keys(bad).length || badSlots) {
      renderPanel();
      scrollPanelTop();
      LMSToast.error('Some details are still missing — the panel shows which.');
      return;
    }
    /* THE AUTO-NAME MATERIALISES HERE (owner sheet 2026-11-10, field 2): the
       placeholder is what an empty box SHOWS, and *saved as the name* is what
       Add does with it. Computed against the event as it stands at this moment,
       which is why it is not resolved when the draft was created. */
    applyAutoName(d.sess);
    commitSlotDrafts(d.sess);
    state.sessions.push(d.sess);
    state.draftSession = null;
    touch();
    closePanel();
    /* 🚩 STRAIGHT ON TO ITS FIRST TIME SLOT (owner call 2026-11-25: *"after
       clicking on add session show a toast saying session added and open the
       add time slot panel … this sorts out the flow in one sequence instead of
       users going and manually clicking add time slot every time"*). A session
       cannot publish without a slot (`sessionGaps`), so the next thing the
       author has to do is always this one; the panel opens on it rather than
       leaving them to find the card's strip. Closing it is still a choice — the
       session is already saved. */
    /* SDS success toast (owner call 2026-11-25: *"session and time slot added
       should be sds success toasts, not neutral"*). */
    /* One panel now (2026-11-25): the slots were added WITH the session, so
       there is no slot panel to go on to. */
    LMSToast.success('Session added');
  }

  function discardDraftSession() {
    state.draftSession = null;
  }

  /**
   * **Edit session**'s Save (owner call 2026-11-10).
   *
   * The writes already happened — this panel edits live — so what Save does is
   * ACCEPT them: it drops the snapshot Cancel would have restored, takes the
   * auto-name the way closing already did, and shuts the panel. 🚩 Behind the
   * same gate Add is behind: `sessionErrors`, not `sessionGaps`, so a mandatory
   * field emptied during the edit is caught here and a missing time slot is
   * still left to publish, where it can be fixed.
   */
  function saveSession() {
    const sess = sessionById(state.panel && state.panel.id);
    if (!sess) { closePanel(); return; }
    sess.tried = true;
    const bad = sessionErrors(sess);
    const badSlots = gateSlots(sess);
    if (Object.keys(bad).length || badSlots) {
      renderPanel();
      scrollPanelTop();
      LMSToast.error('Some details are still missing — the panel shows which.');
      return;
    }
    applyAutoName(sess);
    commitSlotDrafts(sess);
    /* Cleared BEFORE the close, or `closePanel` reads a live snapshot as "left
       without saving" and puts the edit straight back. */
    state.recordSnapshot = null;
    touch();
    closePanel();
    /* A live session's edits are HELD (2026-12-01), so the toast says what
       makes them live. */
    LMSToast.success(sessionPending(sess)
      ? `“${sess.name.trim() || sess.no}” saved. Publish the changes to make them live.`
      : `“${sess.name.trim() || sess.no}” saved.`);
  }

  function newSlot() {
    return {
      id: uid('slot'),
      /* NAME AND DESCRIPTION (owner call 2026-11-10: *"add name and description
         fields to timeslot as well"*), the pair the event and the session each
         carry, now at the third level.
         🚩 THE NAME IS MANDATORY (owner call 2026-11-10: *"make slot name
         mandatory"*), reversing the call hours earlier that added it as optional
         with *blank is the normal case*. That reading leaned on B6.4 — *"a
         session with one slot is an ordinary single-sitting session; the slot is
         created implicitly and the author never sees the concept"* — so most
         slots would read by their DATE. The author does see the concept: the
         slot has its own row, its own pencil and its own panel, and a list of
         sittings told apart only by a date is a list nobody can talk about.
         🚩 STILL NO AUTO-NAME, unlike the session's *Session (N)*: the call
         asked for the field to be required, not for the builder to answer it.
         `slotErrors` enforces it at Add and at Save; blank is where a new slot
         starts, which is why it is still `''` here.
         🚩 THE DESCRIPTION STAYS OPTIONAL. */
      name: '',
      description: '',
      /* Has a commit been attempted on this slot? A VIEW flag, the twin of
         `sess.tried` — it decides whether `slotErrors` paints, nothing about
         the sitting. A slot derived from the seed leaves it undefined, which
         reads the same way: a record nobody has pressed Add or Save on yet. */
      tried: false,
      modality: 'in_person',
      /* 🚩 THE DAY, HELD SEPARATELY FROM THE TWO INSTANTS (bug, found in the
         preview 2026-11-10, the hour the three controls landed).
         -------------------------------------------------------------------
         `start` and `end` are the record and stay so. But the composer rebuilds
         them from *the day plus two times*, and it was reading the day back out
         of `start`/`end` — which on a half-filled form are BOTH null. So typing
         a date, then a time, produced nothing: the date went in, made no
         complete instant, was not stored anywhere, and the next keystroke
         re-read it as empty. A slot could only ever be dated by filling the
         boxes in an order nobody would guess.
         🚩 `start`/`end` ARE STILL THE TRUTH for every reader — `sessionState`,
         `firstSlotDate`, the sort, EC-16, the seed. `date` is the day as the
         author typed it, which is what lets a partial answer survive until it
         is complete; the two can only disagree while the form is half-filled,
         and the composer writes both on every keystroke. */
      date: '',
      start: null,
      end: null,
      venueRef: null,
      link: null,
      /* 2026-11-25 — *Add MS Teams link*, ticked by default; see `teamsOn`. */
      autoTeams: true,
      /* 2026-11-23 — WHO RUNS THIS SITTING, and the zone its two times are
         read in. Both moved down from the session; `addSlot` seeds the zone
         from the session's so a new sitting starts where its batch is. */
      instructorIds: [],
      timezone: ILT_DEFAULTS().timezone || 'Asia/Kolkata',
      colour: null,
    };
  }

  /* 🚩 ONE PANEL FOR EVERY SLOT OF A SESSION, AS ACCORDIONS (owner call
     2026-11-25: *"convert each slot details into an accordion format with a
     'add another slot' link button instead of 'create another' which basically
     creates another timeslot form. Have a delete icon for each accordion time
     slot. If i click edit on any of the timeslot outside, open this same panel
     with that accordion expanded. adding a slot also opens this same panel with
     a new time slot form at the bottom expanded"*).
     ---------------------------------------------------------------------------
     The panel is the SESSION's slot list: every committed slot as a fold, then
     the new ones (`state.slotDrafts`, not in the record until Save) at the
     bottom. `state.panel.id` is the ACTIVE slot — the one whose fields were
     last touched — so `setField`, the people search and the timezone pick all
     keep writing through `panelSlot()` unchanged; a capture listener on the
     aside points it at whichever form the event came from.
     Committed slots edit live under the session snapshot `openPanel` takes,
     so X / Escape / Back undo everything; Save validates every slot and commits
     the new ones. */
  /* Who owns the slots in the open panel. */
  const slotOwnerId = () => (state.panel ? (state.panel.level === 'slot' ? state.panel.sid : state.panel.id) : null);

  /* OPEN THE SESSION PANEL with its slot section set up. `slotId` opens that
     fold (the card's slot pencil); `newSlot` appends a new open fold at the
     bottom (the card's *Add time slot*, and Add session itself). */
  function openSessionPanel(sid, o) {
    const opts = o || {};
    const sess = sessionById(sid);
    if (!sess) { return; }
    state.slotDrafts = [];
    state.slotOpen = new Set(opts.slotId ? [opts.slotId] : []);
    /* A slot holding unpublished changes opens with the panel (2026-12-01):
       its `Previous:` values are inside the fold, and a closed fold hides the
       one thing the strip on the card sent the admin to find. */
    sessionChanges(sess).forEach(c => { if (c.slot && !c.kind) { state.slotOpen.add(c.slot); } });
    state.activeSlotId = opts.slotId || null;
    state.openSessions[sid] = true; delete state.closedSessions[sid];
    if (opts.newSlot) { pushDraftSlot(sess); }
    openPanel({ level: 'session', id: sid });
    /* 🚩 NO SCROLL ON OPEN — EXCEPT FOR A SLOT'S OWN PENCIL. Add session and
       the card's *Add time slot* open at the session's top (owner call
       2026-11-25: *"by default dont scroll to the time slot form, handle it
       using the error framework banner"*). Editing ONE slot is different, and
       the owner said so the same evening: *"editing time slot should open the
       panel with that timeslot's accordion open and scroll to it
       automatically"* — the admin pressed the pencil on that slot, so the slot
       is what they came for. */
    if (opts.slotId) { revealSlotForm(opts.slotId); }
    /* 🚩 AND THE CARD'S *ADD TIME SLOT* SCROLLS TO ITS NEW FOLD NOW (owner call
       2026-11-27: *"clicking on add time slot does not scroll to the new
       timeslot accordion added in the panel, check and fix"*) — reversing the
       2026-11-25 call above for this button only. The admin asked for a slot,
       so the slot is what they came for, the pencil's reasoning. Add session
       still opens at the top. */
    else if (opts.newSlot && opts.reveal && state.activeSlotId) { revealSlotForm(state.activeSlotId); }
  }
  function pushDraftSlot(sess) {
    const slot = newSlot();
    if (sess.timezone) { slot.timezone = sess.timezone; }
    state.slotDrafts = (state.slotDrafts || []).concat(slot);
    if (!state.slotOpen) { state.slotOpen = new Set(); }
    state.slotOpen.add(slot.id);
    state.activeSlotId = slot.id;
    return slot;
  }
  /* The card's *Add time slot* (no panel yet), or the foot's *+ Time slot*
     (panel open on this session): either way a new open fold at the bottom. */
  function addSlot(sid) {
    const sess = sessionById(sid);
    if (!sess) { return; }
    if (state.panel && state.panel.level === 'session' && state.panel.id === sid) {
      if (state.panel.sub) { state.panel.sub = null; }
      const slot = pushDraftSlot(sess);
      renderPanel();
      revealSlotForm(slot.id);
      return;
    }
    openSessionPanel(sid, { newSlot: true, reveal: true });
  }
  function editSlot(sid, id) { openSessionPanel(sid, { slotId: id }); }
  /* After the panel's paint, on a timer rather than a frame: a frame callback
     waits for the next composite, which a backgrounded tab never makes. Smooth,
     so the admin sees the panel travel to the slot rather than open on it. */
  function revealSlotForm(id) {
    setTimeout(() => {
      const f = el.sideBody.querySelector(`[data-iev-slotacc="${id}"]`);
      if (f) { f.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    }, 60);
  }
  /* Every slot in the panel checked at once; the ones with gaps open. Returns
     how many failed. */
  /* To the banner — the settings page is this panel's scroller. */
  function scrollPanelTop() {
    const pg = el.sideBody && el.sideBody.querySelector('.cb-settings-page');
    if (pg) { pg.scrollTop = 0; }
    if (el.sideBody) { el.sideBody.scrollTop = 0; }
  }
  function gateSlots(sess) {
    const all = ((sess && sess.slots) || []).concat(state.slotDrafts || []);
    let bad = 0;
    all.forEach(sl => {
      sl.tried = true;
      if (Object.keys(slotErrors(sl)).length) { bad += 1; state.slotOpen.add(sl.id); }
    });
    return bad;
  }
  /* New slots join the session in START ORDER (B6.4). */
  function commitSlotDrafts(sess) {
    const added = (state.slotDrafts || []).length;
    sess.slots = (sess.slots || []).concat(state.slotDrafts || [])
      .sort((x, y) => String(x.start || '\uffff').localeCompare(String(y.start || '\uffff')));
    state.slotDrafts = [];
    return added;
  }
  /* 🚩 DELETE ASKS FIRST (owner call 2026-11-25: *"confirmation popup on
     delete"*). `GLB-19`, destructive. The body says what really happens: a
     saved slot leaves the session when the session is saved (closing without
     Save brings it back); a new one simply goes. */
  function confirmSlotDelete(id) {
    const sess = sessionById(slotOwnerId());
    if (!sess) { return; }
    const drafts = state.slotDrafts || [];
    const draft = drafts.find(x => x.id === id);
    const slot = draft || (sess.slots || []).find(x => x.id === id);
    if (!slot) { return; }
    const nm = String(slot.name || '').trim();
    if (!window.LMSConfirm) { deleteSlotInPanel(id); return; }
    LMSConfirm.open({
      title: 'Delete time slot?',
      body: draft
        ? `${nm ? `“${nm}”` : 'This time slot'} has not been saved yet and will be discarded.`
        : `${nm ? `“${nm}”` : 'This time slot'} will be removed from “${sess.name.trim() || sess.no}” when you save the session. Anyone registered keeps their seat on the session.`,
      confirmLabel: 'Delete',
      danger: true,
      /* `over`: opened from INSIDE the side panel (901); without it the dialog
         sits at 101 behind the panel — caught in the preview. */
      over: true,
      onConfirm: () => deleteSlotInPanel(id),
    });
  }
  /* 🚩 A CLONE IS A NEW SLOT, NOT A SAVED ONE. It joins `slotDrafts` — open,
     at the bottom, scrolled to — so it reaches the session only on *Save
     session*, exactly like *+ Time slot*, and closing without Save drops it.
     Every field comes across as the table kebab's *Duplicate slot* copies them
     (name included: the admin renames the copy, nothing guesses a name);
     `tried` resets so the copy does not open painted with the source's errors.
     Deep-copied — the instructor list is an array and must not be shared. */
  function cloneSlotInPanel(id) {
    const sess = sessionById(slotOwnerId());
    if (!sess) { return; }
    const src = (state.slotDrafts || []).find(x => x.id === id)
      || (sess.slots || []).find(x => x.id === id);
    if (!src) { return; }
    const copy = Object.assign(JSON.parse(JSON.stringify(src)), { id: uid('slot'), tried: false, started: false });
    state.slotDrafts = (state.slotDrafts || []).concat(copy);
    if (!state.slotOpen) { state.slotOpen = new Set(); }
    state.slotOpen.add(copy.id);
    state.activeSlotId = copy.id;
    if (state.panel && state.panel.sub) { state.panel.sub = null; }
    renderPanel();
    revealSlotForm(copy.id);
    if (window.LMSToast) { LMSToast.success('Time slot cloned. Save to keep it.'); }
  }
  function toggleAllSlots() {
    const sess = sessionById(slotOwnerId());
    if (!sess) { return; }
    const all = (sess.slots || []).concat(state.slotDrafts || []);
    if (!state.slotOpen) { state.slotOpen = new Set(); }
    const allOpen = all.length > 0 && all.every(x => state.slotOpen.has(x.id));
    all.forEach(x => { if (allOpen) { state.slotOpen.delete(x.id); } else { state.slotOpen.add(x.id); } });
    renderPanel();
  }
  function toggleSlotAcc(id) {
    if (!state.slotOpen) { state.slotOpen = new Set(); }
    if (state.slotOpen.has(id)) { state.slotOpen.delete(id); } else { state.slotOpen.add(id); }
    renderPanel();
  }
  /* The fold's delete. A new slot simply goes; a committed one comes out of the
     session LIVE — under the snapshot, so closing without Save puts it back. */
  function deleteSlotInPanel(id) {
    const p = state.panel;
    const sess = sessionById(slotOwnerId());
    if (!sess) { return; }
    const di = (state.slotDrafts || []).findIndex(x => x.id === id);
    if (di > -1) { state.slotDrafts.splice(di, 1); }
    else { sess.slots = (sess.slots || []).filter(x => x.id !== id); }
    state.slotOpen.delete(id);
    if (state.activeSlotId === id) { state.activeSlotId = null; }
    render();
    renderPanel();
  }
  function discardDraftSlot() {
    state.draftSlot = null;
    state.slotDrafts = [];
  }

  function removeSession(sid) {
    const at = state.sessions.findIndex(s => s.id === sid);
    if (at === -1) { return; }
    const [sess] = state.sessions.splice(at, 1);
    if (state.panel && state.panel.level !== 'event') { closePanel(); }
    touch();
    render();
    LMSToast.show(`“${sess.name.trim() || sess.no}” deleted.`);
  }

  function removeSlot(sid, id) {
    const sess = sessionById(sid);
    if (!sess) { return; }
    const at = (sess.slots || []).findIndex(x => x.id === id);
    if (at === -1) { return; }
    const [slot] = sess.slots.splice(at, 1);
    if (state.panel && state.panel.level === 'slot' && state.panel.id === id) {
      /* 🚩 DROP THE BASELINE FIRST (bug, caught in the preview the hour the
         slot panel gained a Cancel). Removing the slot whose panel is open
         CLOSES that panel, and `closePanel` restores a standing snapshot —
         which contains the session WITH the slot in it, so the removal undid
         itself and the toast said it had not. A removal is a commit, not an
         abandoned edit. Scoped to this one close: a slot removed from the CARD
         while the session panel is open leaves that panel's baseline alone, so
         its Cancel still means *undo everything since I opened this*. */
      state.recordSnapshot = null;
      closePanel();
    }
    touch();
    render();
    LMSToast.show('Time slot removed.');
  }

  /** Restore a deleted-but-still-live slot (`slotsWithRemoved`): the snapshot's copy goes back into the record at its place. */
  function restoreSlot(sid, id) {
    const sess = sessionById(sid);
    const g = sess && removedSlots(sess).find(x => x.id === id);
    if (!g) { return; }
    const order = (sess.publishedSnapshot.slots || []).map(x => x.id);
    let at = 0;
    for (let k = order.indexOf(id) - 1; k >= 0; k -= 1) {
      const j = sess.slots.findIndex(x => x.id === order[k]);
      if (j > -1) { at = j + 1; break; }
    }
    sess.slots.splice(at, 0, JSON.parse(JSON.stringify(g)));
    touch(); render();
    LMSToast.show('Time slot restored.');
  }

  /* ---- Kebabs ------------------------------------------------------------- */

  function openSessionMenu(sess, anchor) {
    const st = sessionState(sess);
    const items = [];

    /* 🚩 A SESSION THAT IS IN THE SUBMISSION UNDER REVIEW HAS NO ACTS OF ITS OWN
       (2026-12-29): the approver decides it from the bar, so publishing,
       cancelling or deleting it here would go round the review. */
    const inReview = !!reviewText() && !!sentAs(sess);
    if (!sess.published && !sess.cancelled && !inReview) {
      /* 🚩 THE ROW NAMES THE ACTION, NEVER THE FLOW (owner call 2026-12-29:
         *"these options will always be publish session, approval flows are
         triggered based on permission. the action user takes does not
         change"*). Whether it publishes or is sent for approval is the popup's
         to say. *Publish changes* below follows the same rule. */
      items.push({ value: 'publish', label: 'Publish session' });
    }
    /* HELD CHANGES (2026-12-01): publish them (sent to the checker under
       `GLB-57`), and a way back to the published values. */
    /* 🚩 NEITHER ROW FOR THE APPROVER (owner call 2026-12-02). The held
       changes are the maker's, submitted for the EVENT: they are released
       together from the bar's *Approve and Publish* or refused together with
       *Send Back*. A per-session publish here would release part of a
       submission behind the review, and a discard would throw away somebody
       else's work without a word to them. */
    if (sessionPending(sess) && !reviewText()) {
      items.push({ value: 'publish-changes', label: 'Publish changes' });
      items.push({ value: 'discard-changes', label: 'Discard changes' });
      items.push({ separator: true });
    }
    items.push({ value: 'clone', label: 'Clone session' });
    /* 🚩 NO *Settings* ROW (owner call 2026-11-10: *"remove this from kebab menu
       since edit already opens it"*). It opened the session panel — which is
       exactly what the pencil immediately left of this kebab now does, and has
       a label and a tooltip saying so. A menu row that repeats the control
       beside it costs a row, a separator and a reading.
       🚩 ONE SEPARATOR NOW, NOT TWO. They were bracketing the row that left; two
       in a row would have drawn a divider against a divider, and a menu of
       Publish · Clone · Delete needs exactly one break — between what you do to
       a session and what ends it. */
    items.push({ separator: true });

    /* B6.9: *"Delete a session — draft only, and only with nobody registered.
       Anything else is a cancellation."* Both are offered, and which one is
       DESTRUCTIVE-labelled depends on the state, so the menu never presents
       delete as a way out of a session people are booked onto. */
    if (inReview) {
      items.pop();   /* the separator above, with nothing left under it */
    } else if (st === 'draft' && !(sess.registered > 0)) {
      items.push({ value: 'delete', label: 'Delete session', danger: true });
    } else if (!sess.cancelled) {
      items.push({ value: 'cancel', label: 'Cancel session', danger: true });
    } else {
      items.push({ value: 'reinstate', label: 'Reinstate session' });
    }

    LMSMenu.open(anchor, items, v => {
      if (v === 'publish-changes') { publishSessionChanges(sess); return; }
      if (v === 'discard-changes') { discardSessionChanges(sess); return; }
      if (v === 'publish') {
        /* The gate is the SAME set of facts the row's gap flag reports. It was
           three of them at first — name, instructor, at least one slot — and it
           scheduled a two-slot session whose second slot had no date at all,
           because `sessionState` only reads slots that have one. A batch that
           cannot run must not reach Scheduled, and the row was already saying
           so an inch away from the menu. */
        /* 🚩 THE NAME IS NO LONGER A GAP (owner sheet 2026-11-10). It was the
           first thing unshifted onto this list; the sheet makes the field
           optional and auto-names the batch instead, so publishing one that was
           never named now NAMES it rather than refusing. */
        applyAutoName(sess);
        const gaps = sessionGaps(sess);
        /* 🚩 AND THE SHEET'S OWN MANDATORY FIELDS JOIN THE GATE (2026-11-10):
           capacity, instructor, attendance requirement, the waitlist window when
           the behaviour is Waitlist, and a feedback form while the tenant has
           feedback switched on. `sess.tried` is what lets the panel PAINT them —
           the toast says a batch cannot be scheduled, and opening the panel then
           shows which fields and why, rather than making the admin guess from a
           sentence. */
        sess.tried = true;
        const bad = Object.keys(sessionErrors(sess));
        if (gaps.length || bad.length) {
          touch(); render();
          if (state.panel && state.panel.level === 'session' && state.panel.id === sess.id) { renderPanel(); }
          LMSToast.error(gaps.length
            ? `This session needs ${gaps.join(', ')} before it can be scheduled.`
            : 'Some session settings are incomplete — open the session to see which.');
          return;
        }
        /* 🚩 THROUGH THE SUMMARY NOW (owner call 2026-12-03: *"I still dont see
           any popup on the session level publish"*). The gate above stays in
           front of it — a dialog that then refuses is a question with no
           answer — and confirming does what this branch always did. */
        publishFirstSession(sess);
        return;
      }
      if (v === 'clone') {
        const copy = JSON.parse(JSON.stringify(sess));
        copy.id = uid('ilts');
        copy.no = nextNo('SES', state.sessions, 'no');
        copy.name = `${sess.name.trim() || sess.no} (copy)`;
        copy.published = false; copy.cancelled = false; copy.registered = 0;
        delete copy.publishedSnapshot;
        copy.slots = (copy.slots || []).map(s => Object.assign({}, s, { id: uid('slot'), started: false }));
        state.sessions.splice(state.sessions.indexOf(sess) + 1, 0, copy);
        state.openSessions[copy.id] = true; delete state.closedSessions[copy.id];
        touch(); render();
        LMSToast.show('Session cloned. Its dates come across — change them before scheduling.');
        return;
      }
      /* 🚩 NO `settings` BRANCH (2026-11-10) — the row that sent it is gone, and
         the pencil beside the kebab is the way in. 🚩 The SLOT menu still has
         both a *Settings* row and a pencil on its row, which is the same pair
         for the same reason; left alone because the owner's call named the
         session's. Say the word. */
      if (v === 'delete') {
        LMSConfirm.open({
          title: 'Delete This Session?',
          bodyHtml: `<p class="pub-lead">“${esc(sess.name.trim() || sess.no)}” is a draft with nobody
                 registered, so it can be deleted outright. A session anyone has booked is
                 cancelled instead — that notifies them and releases the roster.</p>`,
          confirmLabel: 'Delete session',
          danger: true,
          onConfirm: () => removeSession(sess.id),
        });
        return;
      }
      if (v === 'cancel') {
        /* Under maker/checker a cancellation is a REQUEST (2026-12-29). */
        if (needsApproval()) { requestCancel(sess); return; }
        LMSConfirm.open({
          title: 'Cancel This Session?',
          bodyHtml: `<p class="pub-lead">Registered learners, the instructors and their managers are
                 notified. Learners return to the course as unregistered so they can pick another
                 session; waitlisted learners are released. Course enrolment is retained — the
                 learner still owes the course.</p>`,
          confirmLabel: 'Cancel session',
          danger: true,
          onConfirm: () => {
            const was = sessionState(sess);
            sess.cancelled = true;
            auditLog('ilt.session_status', [{ label: 'Status', from: was, to: 'cancelled' }],
              `Cancelled session “${sessLabel(sess)}”.`);
            touch(); render();
            LMSToast.show(`“${sess.name.trim() || sess.no}” cancelled.`);
          },
        });
        return;
      }
      if (v === 'reinstate') {
        sess.cancelled = false;
        auditLog('ilt.session_status', [{ label: 'Status', from: 'cancelled', to: sessionState(sess) }],
          `Reinstated session “${sessLabel(sess)}”.`);
        touch(); render();
      }
    });
  }

  function openSlotMenu(sess, slot, anchor) {
    /* 🚩 NO *Settings* ROW (owner call 2026-11-10: *"remove settings from here
       since edit takes to settings"*) — the same removal the SESSION kebab took
       earlier the same day, arriving at the level that was left alone because
       that call named only the session's. The pencil immediately left of this
       kebab opens the slot panel, is labelled *Edit slot*, and has done since
       2026-09-09; a menu row repeating the control beside it costs a row and a
       reading. */
    /* A STARTED SLOT CAN ONLY BE DUPLICATED (owner call 2026-12-02) — and
       its menu says so by holding nothing else: *Remove slot* and its rule are
       LEFT OUT, not drawn disabled (owner, the same afternoon: *"remove this
       option instead of keeping it disabled"*). The pencil beside the kebab
       carries the reason. */
    const started = slotStarted(slot);
    LMSMenu.open(anchor, [
      { value: 'duplicate', label: 'Duplicate slot' },
    ].concat(started ? [] : [
      { separator: true },
      /* 🚩 THE LAST SLOT IS REMOVABLE NOW (owner call 2026-11-10: *"lets allow
         remove slot for 1 slot as well, just that when users tries to publish a
         session without any time slot, show a error"* — an error TOAST).
         ---------------------------------------------------------------------
         It was a disabled row reading *Remove slot (a session needs one)*,
         which stated a publish rule as an edit rule. Those are different
         things: a DRAFT session with no slot is a perfectly ordinary state —
         it is what every session is a second after Add — and refusing to let
         the author clear a wrong slot before adding the right one made them
         keep a row they had already decided against.
         🚩 THE RULE IS NOT RELAXED, ONLY MOVED. `sessionGaps()` already lists
         *a time slot* first, and the publish handler already refuses with a
         toast naming it, so the error the owner asks for was there before this
         row unlocked — it is now the only place the rule is enforced, which is
         where a publish rule belongs. */
      { value: 'remove', label: 'Remove slot', danger: true },
    ]), v => {
      /* 🚩 NO `settings` BRANCH (2026-11-10) — the row that sent it is gone and
         the row's pencil is the way in. Both kebabs are now actions ONLY: what
         you do TO a slot, and what removes it. */
      if (v === 'duplicate') {
        const copy = Object.assign({}, slot, { id: uid('slot'), started: false });
        sess.slots.splice(sess.slots.indexOf(slot) + 1, 0, copy);
        touch(); render();
      }
      if (v === 'remove' && !slotStarted(slot)) { removeSlot(sess.id, slot.id); }
    });
  }

  /* =============================================================================
     The settings panels — one shell, three bodies
     -----------------------------------------------------------------------------
     Owner call: *"there will be settings icon at all levels which opens the
     settings panel with those details."* The three levels differ by which
     fields they hold, so this is one panel driven by `state.panel` rather than
     three asides — the same arrangement `DOM-135` uses on `CRS-03`.

     Every field is `GLB-26`, so this page's settings look and behave like
     `CRS-03`'s and `ASM-02.B`'s rather than being a third dialect.
     ============================================================================= */

  /* ONE LAYOUT FOR ALL THREE BODIES (owner call 2026-09-09: *"use the same left
     right column layout for this settings that we used for assessments and
     course settings"*).
     ---------------------------------------------------------------------------
     `GLB-26`'s `page()` with `nav: 'side'` — SDS `Tabs/Vertical` on the left, the
     form scrolling on the right, exactly as `CRS-03` and `ASM-02.B` have it. It
     replaces a single column of `sectionTitle()` headings, which in a panel this
     long meant scrolling to find out what was in it.

     TWO COLUMNS of fields, not `ASM-02.B`'s one: that panel went single because
     it is mostly toggles, and a toggle's switch at the far right of its column
     lands between the neighbouring label and ITS switch. These are inputs,
     selects and dates — two of them pair without that ambiguity, which is the
     same reason `CRS-03` stayed two.

     The event panel gets the nav with only two categories. A nav on two of the
     three levels and not the third would make the panel change shape depending on
     which gear opened it, and the panel is the same panel. */
  const settingsPage = (sections, opts) =>
    F.page(sections, state.settingsTab || sections[0].key,
      Object.assign({ nav: 'side' }, opts || {}));

  /* NO SUBTITLES (owner call 2026-09-09: *"remove this text"*). Each panel had a
     line under its title explaining what that level covers — *"the same for
     every batch"*, *"this batch only"*, *"when and where exactly"*. They were
     written when the three panels were one long unlabelled form; the panel now
     opens with a nav column naming its categories, and a sentence that
     paraphrases the title above a list that states the contents is the third
     answer to a question already answered twice. */
  /* WIDTH FOLLOWS THE FORM (owner call 2026-09-09: *"use medium size column for
     this panel"*). The event and slot panels lost their nav column and their
     second field column in the same pass, so 960px of panel held one 640px
     measure and 300px of nothing — SDS Panel-Right · Medium is the size for a
     form this shape. The SESSION panel stays Large: it has the 212px nav and two
     field columns, which is what Large is for.
     🚩 Applied to the SLOT panel as well as the event's. The owner's words named
     one, but the two are now the same layout down to the class list, and a panel
     that changes width between two identical forms reads as a bug. Say the word
     and the slot goes back to Large.

     🚩 AND TO THE SESSION PANEL AS OF 2026-11-10 (owner call: *"use sds medium
     size panel with 760px width"*), so all three levels are Medium and `ILT-02`
     has one panel width instead of two. It was the last Large one, and the note
     this replaces said why: *the SESSION panel stays Large — it has the 212px
     nav and two field columns, which is what Large is for.* The nav went in the
     same session, which took 212px of the reason with it; the field columns
     stay, and at 760 they are the same two-up the event's form had before it
     went single. A panel that changes size depending on which gear opened it is
     the thing the width rule exists to prevent. */
  const PANELS = {
    event:   { title: 'Event settings',   body: eventSettingsHtml,   width: 'medium' },
    /* 🚩 NOT *Session settings* (owner call 2026-11-10: *"lets not call this
       session settings, lets name it add session and edit session panel"*). The
       title is resolved per OPEN rather than stated here, because the same panel
       is both: **Add session** over a draft the author is still building, **Edit
       session** over one already on the event. `settings` stays the PANELS key —
       it is the level's name, not the heading's. */
    session: { title: () => (isDraftSession(sessionById(state.panel && state.panel.id)) ? 'Add session' : 'Edit session'),
               body: sessionSettingsHtml, width: 'medium' },
    /* 🚩 NO `slot` LEVEL (2026-11-25): slots are a section of the session panel
       now — see `slotsSectionHtml`. */
  };

  /**
   * Baseline a COMMITTED record on the way into an editing panel.
   *
   * 🚩 The panels still edit live — every keystroke writes the record and the
   * card behind the panel repaints, which is what lets an author see what they
   * are doing. What a foot adds (owner calls 2026-11-10) is a way to *undo*
   * that in one press, and an undo needs something to go back to. This is it: a
   * structural copy, taken once per open.
   *
   * 🚩 THE SESSION IS ALWAYS WHAT IS COPIED, for the slot panel as well as the
   * session's. A slot is a member of `sess.slots`, so the session's copy
   * already contains it — and a copy of the SLOT alone could not put back a
   * slot the author removed while the panel was open.
   *
   * 🚩 NOT FOR A DRAFT, at either level. A draft is not in the record yet, so
   * its Cancel is `discardDraftSession` / `discardDraftSlot` — there is nothing
   * to restore, only something to throw away.
   * 🚩 NOT FOR A `only`-FILTERED PANEL (Resources). It edits the EVENT's
   * materials, not a session, so a session baseline would promise a revert it
   * could not deliver.
   */
  function takeRecordSnapshot(spec) {
    const sid = spec && !spec.only
      ? (spec.level === 'session' ? spec.id : spec.level === 'slot' ? spec.sid : null)
      : null;
    const live = sid ? sessionById(sid) : null;
    const drafting = !live ? true
      : spec.level === 'session' ? isDraftSession(live)
      : false; /* slots: new ones live in `slotDrafts`, outside the record */
    if (!live || drafting) { state.recordSnapshot = null; return; }
    /* Already baselined this panel — a second `openPanel` on the one that is
       already open (the pencil is a toggle, but a deep link is not) must NOT
       re-baseline, or the edits made since would become the thing Cancel
       restores.
       🚩 KEYED ON THE LEVEL TOO, not just the session. Stepping from **Edit
       session** into one of ITS slots is a move to another record, and the
       slot panel's Cancel has to mean *undo the slot*, not *undo everything
       since you opened the session*. Re-baselining at the step keeps the
       session edits and starts the slot's undo where the author thinks it
       starts. */
    const snap = state.recordSnapshot;
    if (snap && snap.sid === live.id && snap.level === spec.level) { return; }
    state.recordSnapshot = { sid: live.id, level: spec.level, data: JSON.parse(JSON.stringify(live)) };
  }

  /* Put the copy back where the live record stands. By INDEX rather than by
     mutating the object in place: a slot added during the edit has to disappear
     again, and `Object.assign` over an array property leaves whatever the edit
     left behind in any key the snapshot happens not to carry. */
  function restoreRecordSnapshot() {
    const snap = state.recordSnapshot;
    state.recordSnapshot = null;
    if (!snap) { return false; }
    const i = state.sessions.findIndex(s => s.id === snap.sid);
    if (i < 0) { return false; }
    state.sessions[i] = snap.data;
    touch();
    return true;
  }

  function openPanel(spec) {
    const p = PANELS[spec.level];
    if (!p) { return; }
    /* Each level has its own categories, so a tab remembered from the session
       panel would name a section the slot panel does not have — and `page()`
       would then light nothing. Cleared on open; the scrollspy names the first
       one as soon as it binds. */
    if (!state.panel || state.panel.level !== spec.level) { state.settingsTab = null; }
    state.panel = spec;
    takeRecordSnapshot(spec);
    /* A FOCUSED panel is titled by what it holds, not by the page it came from —
       *Resources*, the way `CRS-03` heads its own Course resources. */
    setPanelTitle(spec, p);
    /* One aside, three levels, and now two widths. Toggled rather than set, so
       moving from a session's panel to a slot's resizes instead of keeping
       whichever width opened first. */
    /* A FILTERED panel is a Resources panel, so it takes `DOM-112`'s width —
       the same one `DOM-147` uses for the same body (2026-09-30). Three
       surfaces showing one `GLB-38` list at three widths was the complaint.
       EXCLUSIVE with `--medium`: both modifiers set the same property at the
       same specificity, so which one won would be decided by their order in the
       stylesheet — a rule that works until someone reorders the file. */
    el.side.classList.toggle('lo-panel--authoring', !!spec.only);
    el.side.classList.toggle('lo-panel--medium', !spec.only && p.width === 'medium');
    el.side.classList.add('is-open');
    el.side.setAttribute('aria-hidden', 'false');
    el.sideBack.classList.add('is-open');
    renderPanel();
    render();          /* the gear it was opened from lights up */
  }

  /* The head, with the count as a badge when this is the Resources panel (owner
     call 2026-09-30) — `.sds-tab__badge`, the same one `DOM-112` and `DOM-147`
     carry. Its own function because `renderPanel` has to repaint it after an
     upload or a removal, not only on open. */
  function setPanelTitle(spec, p) {
    const s2 = spec || state.panel;
    if (!s2) { return; }
    /* The session's Resources view: *Resources* with its count, the session's
       name under it. */
    if (s2.sub === 'resources') {
      const sess = sessionById(s2.id);
      const k = ((sess && sess.materials) || []).length;
      el.sideTitle.innerHTML = `Resources${k ? ` <span class="sds-tab__badge">${k}</span>` : ''}`;
      if (el.sideSub) {
        const nm = sess ? (String(sess.name || '').trim() || sess.no || '') : '';
        el.sideSub.textContent = nm; el.sideSub.hidden = !nm;
      }
      return;
    }
    const n = (state.materials || []).length;
    if (s2.only === 'materials' && n) {
      el.sideTitle.innerHTML = `${esc(s2.title || (p && p.title) || '')} <span class="sds-tab__badge">${n}</span>`;
      return;
    }
    /* A title may be a FUNCTION, for a panel whose heading depends on the record
       it opened over — the session's *Add* vs *Edit*. Resolved at paint, so a
       draft that commits while the panel stays open re-heads itself. */
    const t = s2.title || (p && p.title) || '';
    el.sideTitle.textContent = typeof t === 'function' ? t() : t;
    /* 🚩 THE SESSION'S NAME UNDER *Time slot* (owner call 2026-11-25: *"open the
       add time slot panel with the name of this session as the subtext in the
       Time slot panel header"*). Every slot panel, add or edit — the question
       *which batch is this sitting in* has the same answer either way. */
    if (el.sideSub) {
      const sess = s2.level === 'slot' ? sessionById(s2.sid) : null;
      const sub = sess ? (String(sess.name || '').trim() || sess.no || '') : '';
      el.sideSub.textContent = sub;
      el.sideSub.hidden = !sub;
    }
  }

  function togglePanel(spec) {
    const p = state.panel;
    /* `only` is part of what makes two panels the same one (2026-09-25). Without
       it, pressing *Attach files* while the gear's full event panel is open read
       as "the same panel" and CLOSED it, which is the opposite of what a button
       naming a destination should do. */
    const same = p && p.level === spec.level && p.id === spec.id && p.only === spec.only;
    if (same) { closePanel(); return; }
    openPanel(spec);
  }

  function closePanel() {
    /* AN EXISTING SESSION TAKES ITS AUTO-NAME ON THE WAY OUT (2026-11-10). A
       draft gets one at Add; one already on the event is saved continuously, so
       *saved as the name* happens when the author stops editing it. 🚩 Only for
       a COMMITTED session — a draft is about to be discarded two lines down, and
       naming something on its way to the bin is pointless work. */
    if (state.panel && state.panel.level === 'session' && !state.draftSession
        && !state.recordSnapshot) {
      applyAutoName(sessionById(state.panel.id));
    }
    /* Closing with a draft open discards it — the X, the backdrop and Escape all
       mean "I did not add this", the same as Cancel. A slot half-configured and
       silently kept is the state the draft exists to prevent. */
    discardDraftSlot();
    discardDraftSession();
    /* AND THE SAME RULE FOR A COMMITTED RECORD, now that **Edit session** and
       **Time slot** both have a Cancel (owner calls 2026-11-10). A snapshot
       still standing at close means the author left by the X, the backdrop or
       Escape without pressing Save — which on a panel carrying Save and Cancel
       is the Cancel, exactly as it already is on the Add panels beside them.
       Save clears the snapshot before it calls this, so a SAVED record falls
       straight through. */
    restoreRecordSnapshot();
    state.panel = null;
    if (el.sideBackStep) { el.sideBackStep.hidden = true; }
    el.side.classList.remove('lo-panel--authoring');
    el.side.classList.remove('is-open');
    el.side.setAttribute('aria-hidden', 'true');
    el.sideBack.classList.remove('is-open');
    el.sideBody.innerHTML = '';
    el.sideFoot.hidden = true;
    el.sideFoot.innerHTML = '';
    render();
  }

  /* Through `rerender`'s contract rather than `innerHTML =`: a settings panel
     repaints on every keystroke, and the caret and the scroll position have to
     survive it. Same reason `CRS-03`'s panel does it. */
  function renderPanel() {
    if (!state.panel) { return; }
    const p = PANELS[state.panel.level];
    if (!p) { return; }
    const host = el.sideBody;
    const keepScroll = host.scrollTop;
    const openPage = host.querySelector('.cb-settings-page');
    const keepPage = openPage ? openPage.scrollTop : 0;
    const active = document.activeElement;
    const key = active && active.dataset ? active.dataset.cbField || active.dataset.cbKey || null : null;
    const caret = active && active.selectionStart != null ? active.selectionStart : null;
    /* Several slot forms share the panel: put focus back in the SAME one. */
    const activeForm = active && active.closest ? active.closest('[data-iev-slotform]') : null;
    const formId = activeForm ? activeForm.dataset.ievSlotform : null;

    /* NO `.iev-set` WRAPPER any more (2026-09-09). `.cb-settings-page` has to be
       a direct child of the flex body to take its height and become the scroller
       — through a `display: block` wrapper it grew to its content's full 2676px,
       the body scrolled instead, and a nav column that is sticky inside a box
       that never scrolls is a nav column that scrolls away. `ASM-02.B` paints its
       settings form into the body the same way, for the same reason. */
    const sub = state.panel.sub === 'resources' && state.panel.level === 'session';
    host.innerHTML = sub ? sessionResourcesBodyHtml(sessionById(state.panel.id) || {}) : p.body();
    if (el.sideBackStep) {
      const chain = inSlotChain();
      el.sideBackStep.hidden = !(sub || chain);
      el.sideBackStep.setAttribute('aria-label', 'Back to session');
    }
    setPanelTitle(state.panel, p);
    renderPanelFoot();

    /* `.cb-settings-page` carries its own `overflow-y: auto`, so from here it —
       not the panel body — is the scroller the sticky nav column lives in. The
       scroll to preserve across a repaint is therefore ITS scrollTop; the body's
       is 0 and always was. */
    const page = host.querySelector('.cb-settings-page');
    if (page) {
      /* Layout FIRST. Assigning `scrollTop` to a subtree the browser has not laid
         out yet is assigning it to an element whose scroll height is still 0, so
         the value clamps to 0 and the panel jumps to the top on every keystroke
         (measured, 2026-09-09: set 300, read back 0). Reading `offsetHeight`
         flushes the layout the assignment depends on. */
      void page.offsetHeight;
      page.scrollTop = keepPage;
    }
    LMSSettingsFields.bindScrollspy(page, key => { state.settingsTab = key; });

    host.scrollTop = keepScroll;
    if (key) {
      const scope = (formId && host.querySelector(`[data-iev-slotform="${formId}"]`)) || host;
      const back = scope.querySelector(`[data-cb-field="${key}"]`);
      if (back) {
        back.focus({ preventScroll: true });
        if (caret != null && back.setSelectionRange) { back.setSelectionRange(caret, caret); }
      }
    }
  }

  /**
   * The footer, and only where there is something to commit or undo.
   *
   * These panels edit LIVE — a settings change is the change — which for a long
   * time was taken to mean an existing record needs no foot, because Save would
   * be a button that does nothing. A draft was the one exception: Add is the
   * whole point, and its Cancel means *discard* rather than *close*.
   *
   * 🚩 **Edit session** NOW CARRIES THE PAIR TOO (owner call 2026-11-10: *"edit
   * panel should also have the bottom panel buttons for save and cancel"*).
   * -------------------------------------------------------------------------
   * The argument against it was about the writes; the complaint is about the
   * EXIT. Add session and Edit session are the same panel over the same form,
   * and one of them ended in two buttons while the other ended in nothing —
   * leaving an author who had just changed a batch's capacity to work out, from
   * an X alone, whether that had taken. A foot answers it: Save is the
   * confirmation, and Cancel is the way back out — which live editing had left
   * with no answer at all, since every keystroke was already the change.
   *
   * 🚩 SESSION ONLY, for now. The event panel and the slot panel still edit
   * live with no foot; the call named the one the owner had open. See §12.235.
   * Save is NOT a no-op either, now that it has to mean something: it runs the
   * same `sessionErrors` gate Add runs, so a required field cleared during an
   * edit cannot be saved away — it can only be fixed or cancelled.
   */
  function renderPanelFoot() {
    const foot = el.sideFoot;
    const p = state.panel;
    /* The Resources view commits nothing — every add and delete is live — so it
       has no foot; Back is the way out. */
    if (p && p.sub) { foot.hidden = true; foot.innerHTML = ''; return; }
    if (p && p.level === 'slot') {
      foot.hidden = false;
      /* 🚩 *+ Add another slot* LIVES IN THE FOOT, on the left (owner call
         2026-11-25: *"put this in the panel footer"*) — under a long fold it
         scrolled out of reach; pinned beside Save it is always one click away.
         A link button, not a checkbox: it makes the next form now, open at the
         bottom of the list. */
      foot.innerHTML = `
        <button class="cf-btn--link iev-slots-add" type="button" data-iev-act="slot-add-another">
          ${ICONS.plus} Add another slot
        </button>
        <button class="cf-btn cf-btn--primary" type="button" data-iev-act="slots-save">Save</button>`;
      return;
    }
    const dsess = state.draftSession;
    /* A session draft (owner call 2026-09-09): the panel is where it is built,
       so the panel's foot is what commits it. */
    const draftingSess = !!(dsess && p && p.level === 'session' && p.id === dsess.sess.id);
    /* A COMMITTED session, in the panel that edits it — the snapshot is the
       test, because it is taken under exactly those conditions and nowhere
       else. (The slot level's foot is above — the accordion, 2026-11-25.) */
    const snap = state.recordSnapshot;
    const editingSess = !!(snap && p && p.level === 'session' && p.id === snap.sid);

    foot.hidden = !(draftingSess || editingSess);
    if (foot.hidden) { foot.innerHTML = ''; return; }

    /* 🚩 *+ Time slot* · *Save session* (owner call 2026-11-25: *"name this
       save session and have a secondary button beside this to say + time slot
       which creates another timeslot accordion"*). The same pair on Add and on
       Edit — it is one panel for the batch and its sittings either way — and
       no Cancel on either: X, backdrop and Escape discard (the add panel's
       call, extended to the merged one).
       🚩 *Save*, NOT *Save session* (owner call 2026-11-26: *"make this save
       everywhere - remove 'session' from it"*) — on Add and on Edit alike. */
    foot.innerHTML = `
      <button class="cf-btn cf-btn--secondary" type="button" data-iev-act="slot-add-another">${ICONS.plus} Time slot</button>
      <button class="cf-btn cf-btn--primary" type="button" data-iev-act="${editingSess ? 'sess-save' : 'draft-session-add'}">Save</button>`;
  }


  /* ---- Event materials (B6.2) ---------------------------------------------
     The hook names `GLB-38` writes into the markup, and the input behind them.
     One hidden `<input type=file>` per instance, appended to the component's
     own chrome — a host should not have to carry markup for a component's
     plumbing, which is the rule the settings and preview panels already follow.

     🚩 Bytes are held in memory, as everywhere else in this preview: the file's
     name, size and extension are the record, and the blob dies with the tab
     (§16). There is no ILT store to persist them to yet either — §12.88.
     -------------------------------------------------------------------------- */
  /* `resource`, not `event material` (2026-09-30). The label is the word that
     reaches the upload button's accessible name and the row menu — and three
     surfaces calling one thing *resources*, *materials* and *event materials*
     is the drift the owner named. The panel, the button and the empty state all
     say Resources now. */
  const MAT_CTX = { pick: 'iltb-mat-pick', open: 'data-iltb-mat-open', label: 'resource' };
  const MAT_MAX = 2 * 1024 * 1024;

  /* Matches the dropzone's `accept`, so what previews as an image is exactly what
     the picker let in — the same list `CRS-03` keeps for the same reason. */
  const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

  /* The Resources panel's whole body — `GLB-38`'s list, or its empty state.
     Shared by the section entry above and the filtered panel, so the two cannot
     say different things about the same files. */
  function resourcesBodyHtml() {
    return (state.materials || []).length
      ? LMSMaterials.list(state.materials, MAT_CTX)
      : LMSMaterials.empty(Object.assign({
          /* `DOM-112`'s and `DOM-147`'s wording exactly; only the sentence under
             it is this entity's, which is the one thing that should differ
             between three panels doing one job. */
          title: 'No resources yet',
          body: 'Files that go with the offering itself — a joining pack, a pre-read, a map. Every session under this event shows them.',
        }, MAT_CTX));
  }

  /* ---- Session resources (2026-11-25) --------------------------------------
     The same `GLB-38` pieces and the same file reader as the event's, pointed
     at `sess.materials`. 🚩 ONE HIDDEN FILE INPUT for both levels: `matTarget`
     names the session the next pick is for, and the event's own pick clears
     it, so a picker opened for one can never land files on the other. */
  const SMAT_CTX = { pick: 'iltb-smat-pick', open: 'data-iltb-smat-open', label: 'session resource' };
  /* 🚩 THE EVENT'S PATTERN, ONE LEVEL DOWN (owner call 2026-11-25: *"use the
     same pattern that we used in the outside form, just that the resources
     panel will have a back button to go back to this again"*). `GLB-38`'s row
     — *Add resources* · the first file as a chip · *+N more* — and both the
     button and +N open the session's Resources VIEW. 🚩 A VIEW OF THIS PANEL
     (`state.panel.sub`), not a second panel: the side panel is single, and
     opening another would discard a draft session and restore an edit's
     snapshot. Back returns to the form exactly as it was. */
  function sessionResourcesHtml(sess) {
    if (!window.LMSMaterials) { return ''; }
    return LMSMaterials.row(sess.materials || [], {
      act: 'data-iev-act="sess-res-open"',
      open: SMAT_CTX.open,
      delAttrs: `data-cb-mat-ctx="${SMAT_CTX.label}"`,
    });
  }
  /* The Resources view's body — the event panel's `resourcesBodyHtml`, over the
     session's files, with the dropzone as the way in. */
  function sessionResourcesBodyHtml(sess) {
    const list = sess.materials || [];
    return `<div class="iev-sres-view">${list.length
      ? LMSMaterials.list(list, SMAT_CTX)
      : LMSMaterials.empty(Object.assign({
          title: 'No resources yet',
          body: 'Files for this session only — a batch-specific joining note or pre-read. Learners on this session see them with the event’s resources.',
        }, SMAT_CTX))}</div>`;
  }
  function openSessionResources() {
    if (!state.panel || state.panel.level !== 'session') { return; }
    state.panel.sub = 'resources';
    el.sideBody.scrollTop = 0;
    renderPanel();
  }
  function backFromSessionResources() {
    if (!state.panel || !state.panel.sub) { return; }
    state.panel.sub = null;
    renderPanel();
  }

  /* Is the open panel a draft slot in the chain Add session started? */
  function inSlotChain() {
    const p = state.panel;
    return !!(p && p.level === 'slot' && state.slotChainSid && p.sid === state.slotChainSid);
  }

  /* The head's Back, for both places it appears. On the session's Resources
     view it returns to the form; on a chained slot it goes to **Edit session**
     for that session — the draft slot is discarded on the way, exactly as the
     X would discard it, because Back is leaving it unsaved. */
  function panelBack() {
    if (state.panel && state.panel.sub) { backFromSessionResources(); return; }
    if (inSlotChain()) {
      const sid = state.slotChainSid;
      state.slotChainSid = null;
      closePanel();
      openPanel({ level: 'session', id: sid });
    }
  }
  function addSessionMaterials(sid, files) {
    const sess = sessionById(sid);
    if (!sess) { return; }
    const { ok, tooBig } = readMaterials(files);
    if (ok.length) {
      sess.materials = (sess.materials || []).concat(ok);
      touch();
      render();
      renderPanel();
    }
    if (tooBig.length && window.LMSToast) {
      LMSToast.error(`${tooBig.length} file${tooBig.length === 1 ? '' : 's'} over the 2 MB limit — not added.`);
    }
  }
  function removeSessionMaterial(id) {
    const sess = sessionById(state.panel && state.panel.id);
    if (!sess) { return; }
    const at = (sess.materials || []).findIndex(m => m.id === id);
    if (at === -1) { return; }
    const [gone] = sess.materials.splice(at, 1);
    touch();
    render();
    renderPanel();
    if (window.LMSToast) { LMSToast.show(`“${gone.name}” removed.`); }
  }
  function previewSessionMaterial(id) {
    const sess = sessionById(state.panel && state.panel.id);
    const m = sess && (sess.materials || []).find(x => x.id === id);
    if (m) { LMSMaterials.preview(m); }
  }

  /* The file reader both levels share — split out of `addMaterials` on
     2026-11-25 so the session's add does not copy it. */
  function readMaterials(files) {
    const ok = [];
    const tooBig = [];
    [...files].forEach(f => {
      if (f.size > MAT_MAX) { tooBig.push(f); return; }
      ok.push({
        id: uid('mat'),
        name: f.name,
        sizeBytes: f.size,
        ext: (f.name.split('.').pop() || '').toLowerCase(),
        /* The file itself, for the session — the same reference `GLB-17` keeps
           for an uploaded object rather than a read copy of the bytes. */
        blob: f,
        /* An image previews as itself, from the bytes the browser already holds —
           there is nothing for the document converter to do. Set here for the
           same reason `CRS-03` sets it at upload: `GLB-38`'s panel reads the
           field, not the file, so a material that arrives without one can only
           be reported as unconverted. */
        imageUrl: IMAGE_EXTS.includes((f.name.split('.').pop() || '').toLowerCase())
          ? URL.createObjectURL(f) : null,
      });
    });
    return { ok, tooBig };
  }

  function addMaterials(files) {
    const { ok, tooBig } = readMaterials(files);
    if (ok.length) {
      state.materials = (state.materials || []).concat(ok);
      touch();
    /* BOTH SURFACES, not just the panel (2026-09-22). Materials were only ever
       in the event settings panel, so a write repainted that and nothing else —
       and the card carries them as *Resources*, where an upload landed in
       `state` and appeared nowhere. §16's own trap: *a repaint has to include the
       surface being edited, not the surface behind it.*

       🚩 THE PAINT IS UNCONDITIONAL, AND THE REASON OUTLIVED THE LAYOUTS. It
       once read `if (cfg.layout === 'split')`, because nothing on the stacked
       card read `materials` — true until Resources moved onto it, at which point
       an upload wrote state, repainted a panel nobody had open, and left the
       button still reading *Attach files*. A condition that encodes which
       surfaces happen to show a field today is a condition that goes stale the
       day one more does. `render()` restores focus and caret, so painting
       always costs nothing. */
    render();
    renderPanel();
    }
    if (tooBig.length && window.LMSToast) {
      LMSToast.error(`${tooBig.length} file${tooBig.length === 1 ? '' : 's'} over the 2 MB limit — not added.`);
    }
  }

  /* PREVIEW — `GLB-38`'s panel, the one `CRS-03`'s Course material opens.
     ---------------------------------------------------------------------------
     Three answers in three days, and the last is the owner's (2026-09-23: *"this
     should open the preview in preview panel like we do it for resources in
     course builder"*). It said "not built yet" first, which was true of a VIEWER
     — `DOM-87` renders converted pages and an event material has never been
     through a converter. Then it opened the blob in a browser TAB, on the
     reasoning that the bytes are right here and every browser previews an image
     or a PDF natively. Both were about what could be rendered; neither asked
     WHERE, and the answer to that was already in the product one module over.

     A tab is the browser's viewer, not this one's: it loses the file's name, its
     size, the way back, and the fact that you were in the middle of building an
     event. The panel keeps all four, and it is the same panel a course's
     resources open in — which is the whole of the owner's call.

     `GLB-38` reads `imageUrl` for an image and `blob` for a PDF, so the native
     rendering the tab was there for is not lost, it just happens inside the
     product. A SEEDED material has no bytes (they live in memory for one session,
     §16) and no converted pages either, so the panel's own *not converted yet*
     covers it — which is why the toast that used to say so is gone: it said the
     same thing, worse, before showing anything. */
  function previewMaterial(id) {
    const m = (state.materials || []).find(x => x.id === id);
    if (!m) { return; }
    LMSMaterials.preview(m);
  }

  function removeMaterial(id) {
    const at = (state.materials || []).findIndex(m => m.id === id);
    if (at === -1) { return; }
    const [gone] = state.materials.splice(at, 1);
    touch();
    /* Both surfaces AND both layouts — see `addMaterials`, where the same
       layout test went stale the day the stacked card grew a Resources control.
       A removal that repainted only the panel leaves a card listing a file that
       is no longer on the record, which is the worse half of the same bug. */
    render();
    renderPanel();
    if (window.LMSToast) {
      LMSToast.show(`“${gone.name}” removed.`);
    }
  }

  /* ---- Event (B6.2) ------------------------------------------------------- */

  function eventSettingsHtml() {
    const SECTIONS = [
      /* IDENTITY, REBUILT AS THE LO'S OWN (owner call 2026-11-10: *"these will
         be event level settings, since event it a LO itself so the settings
         panel here will have LO Code, Provider, Space, Space Reusability,
         Category. Only the name and description stay outside"*).
         ---------------------------------------------------------------------
         It is the same split `DOM-146` made for assessments and `CRS-03` makes
         for courses: what an author WRITES and a learner READS stays on the
         card — the name and the description — and what the record is FILED and
         GOVERNED by comes in here. Three of these five are new to ILT; the two
         that were here changed shape.

         🚩 **ONE SYSTEM CODE, NOT TWO.** *Event ID* (`state.no`, EVT-00001) and
         *Event code* (the editable tenant string) are now a single read-only
         **LO code**, which is exactly the move assessments made on 2026-11-03
         (*"make Assessment Code LO code"*, *"match LO code behavior"*) and is
         what the owner's word for this field means. The editable tenant code is
         gone from every surface with it.
         🚩 `state.no` IS NOT DELETED and is not orphaned — the card's chrome row
         prints it beside *Instructor-led*, so the sequence is still visible. It
         is simply not a FIELD any more. `nextNo('EVT', …)` still assigns it.
         (The split rail printed it as *Event ID* in its intro until that shell
         was deleted on 2026-11-10; the chrome row is the only copy now.)

         🚩 **PROVIDER MOVED TO `GLB-23`**, closing a flag this file has carried
         since 2026-09-22: the panel drew `F.select` while both shells drew the
         registered dropdown, two implementations of one control. The shells no
         longer draw it at all, so the panel's is the only one left and it is the
         registered one. The hook was `data-ievs-provider` and is
         `data-iev-provider` since 2026-11-10 — `ievs` named the split shell, and
         a prefix naming a deleted layout is a prefix somebody reads as live. */
      /* 🚩 NO VISIBLE HEADING (owner call 2026-11-10: *"remove this header"*,
         the same call made against the session panel's). This is the only
         section the gear's panel draws — Materials is `onlyKey` and reachable
         only from the paperclip — so an `Identity` rule sat under a head reading
         **Event settings** with nothing to be distinguished FROM. A heading
         divides; with one section there is nothing on the other side of it.
         🚩 `noTitle` withholds the `<h2>` and keeps the `<section>`, its `id`
         and its `aria-label`, so the landmark is still named. That is also why
         this is not the same as the earlier decision to keep `settingsPage`'s
         shell for the single-section case: the shell is what carries the field
         GRID (one column until 2026-11-13, two since). One takes the heading
         off; the other would have taken the layout with it. */
      { key: 'identity', label: 'Identity', noTitle: true, bare: true, render: () => `
      <div class="cb-settings">
        ${F.field('LO code', 'code', readOnly(state.code || 'Issued when you save'), {
          info: 'System-issued and fixed. Quote it when raising anything about this event.' })}
        ${F.field('Provider', 'provider', providerControl(), {
          info: 'The training partner delivering this event. An ILT provider supplies people, not a catalog. Blank means delivered internally.' })}
        ${window.LMSLoIdentity ? LMSLoIdentity.space(loOpts()) : ''}
        ${/* THE OWNER'S OWN WORDS FOR IT — *Space Reusability*, where the
             assessment panel says *Reusability* for the same field. 🚩 One field
             with two labels is a vocabulary question, not a layout one; recorded
             in §12 rather than unified on my own call. */''}
        ${window.LMSLoIdentity ? LMSLoIdentity.reuse(state, Object.assign(loOpts(), { label: 'Space Reusability' })) : ''}
        ${/* CATEGORY — the SHARED `GLB-28` shelf, the same tree and the same
             control `ILT-01`'s in-row category cell draws, read through
             `LMSFolders.tree()` rather than off a second copy of the list. An
             event has filed into this shelf since 2026-09-09; until today the
             only place to set it was the listing's pencil. */''}
        ${categoryField()}
      </div>` },

      /* NO DESCRIPTION SECTION (owner call 2026-09-21: *"we don't need this here
         since it is already available outside"*). The card carries the field —
         it was moved out there on 2026-09-09 precisely because it is the one
         thing under Identity a learner reads — and the panel kept a second copy
         wired to the same `state.description`. Two editors for one field, on
         two surfaces, is a thing to keep in sync for no gain; the card is the
         one that stays, because it is the one you can see while writing. */

      /* MATERIALS (owner call 2026-09-21: *"add a section to attach files here
         to the event"*). The record has carried `materials: []` since `blank()`
         was written and nothing had ever filled it. At the EVENT level, not the
         session's: a joining pack, a pre-read or a map is true of the offering,
         and repeating it on every batch is the duplication `[MAP]` B6.1 splits
         these levels to avoid. `GLB-38` draws the list and the dropzone — the
         same ones `CRS-03`'s Course material and `DOM-112` draw.

         `--bleed` because this section holds no form fields (owner call
         2026-09-23: *"this is not center aligned to the panel"*). The one-column
         page caps `.cb-settings` at a 640px MEASURE and left-aligns it, which is
         right for a label and the control it belongs to and wrong for a file
         list and a dropzone: the empty state centres itself inside that 640 and
         so lands 36px left of the panel's own centre, which is what reads as the
         misalignment. Bleeding the section makes it centre on the panel and
         gives the list and the dropzone one shared edge. */
      /* NO `.cb-settings` WRAPPER (owner call 2026-09-30: *"keep this center
         aligned vertically and horizontally everywhere"*). That wrapper is the
         settings form's measure, and inside it the empty state centred on the
         FORM's column rather than on the panel — which is what made this one
         look different from the other two. `resourcesBodyHtml` is the bare body
         `DOM-112` and `DOM-147` put in their panels; nothing around it, so
         `.cb-material-empty` is a direct child of the panel body and its own
         centring is the panel's. */
      /* 🚩 MATERIALS IS NO LONGER A SECTION OF THE GEAR'S PANEL (owner call
         2026-11-10: *"we dont need materials in this panel"*), but it is still a
         SECTION — the paperclip over the hero band asks for `only: 'materials'`
         and gets this body alone, which is the route the 2026-09-25 call built
         and the one an admin actually uses.
         ---------------------------------------------------------------------
         It landed in the gear's panel on 2026-09-21, when the gear was the only
         way to anything on an event. Since 2026-09-30 the band has carried its
         own paperclip with a count on it, so the files have a door of their own
         — and the settings panel is the record's IDENTITY now, which a dropzone
         is not. Two doors to one panel where one of them is the right size is
         one door too many. `onlyKey` is what keeps it reachable. */
      { key: 'materials', label: 'Materials', bare: true, onlyKey: true, render: resourcesBodyHtml },
    ];
    /* ONE COLUMN, this panel only (owner call 2026-09-09: *"we don't need a
       2 column layout for this particular panel since it has very less number of
       fields"*). Five fields across two columns is a grid holding two rows and a
       gap — the pairing exists to save vertical space in a form of sixty, and
       there is none to save here. The SESSION panel keeps two: it has twenty.
       AND NO NAV (owner call, same pass: *"we don't need the side navigation here
       since it has very less fields"*) — two categories and five fields, all of
       them on screen at once, so the column was a 212px map of a list you can
       already see. The section titles keep the structure. */
    /* ONE SECTION WHEN THE CALLER ASKED FOR ONE (owner-reported 2026-09-25:
       *"after I upload a file, why do all fields show up — it should only show
       the materials; when I reopen it looks correct"*).
       -----------------------------------------------------------------------
       The card's *Attach files* opened the whole event panel and SCROLLED it to
       Materials, which looked right for one reason that stops being true the
       moment you use it: with the illustrated empty state in place the page is
       taller than the panel, so scrolling put Materials at the top and Identity
       out of view. Upload a file and `GLB-38` swaps ~400px of empty state for a
       56px row — the content now FITS, there is nothing left to scroll, and
       Identity is back on screen. Measured: scrollTop 372 before the upload and 0
       after, with Materials sitting 372px down a page that can no longer move.

       So the scroll was never the mechanism, only a side effect of the content
       being tall. `CRS-03` answers the same question properly — Course resources
       is its OWN panel, not the course settings page scrolled to a section — and
       this is that: the button asks for `only: 'materials'` and gets a panel
       holding one section. The gear still opens all of them. */
    const only = state.panel && state.panel.only;
    /* `onlyKey` sections are reachable ONLY by a caller naming them. The gear
       opens the panel with no `only` and gets everything that is not one. */
    const shown = only ? SECTIONS.filter(sec => sec.key === only)
                       : SECTIONS.filter(sec => !sec.onlyKey);
    /* ONE SECTION → NO SETTINGS SHELL (owner-reported 2026-09-30: *"why is
       materials written here"*, and *"all of them should have same UI"*).
       -----------------------------------------------------------------------
       `settingsPage` draws each section under its own `<h2>`, which is right in
       a form of six and absurd in a panel of one: the panel head already said
       **Resources** and the shell printed **Materials** underneath it — the same
       thing, twice, in two words. The heading was never the point of the filter;
       the SECTION was.
       So a filtered panel renders the section's body alone, which is exactly
       what `DOM-112` and `DOM-147`'s Resources panels hold — `GLB-38`'s list or
       its empty state, nothing around it. Three panels, one body. */
    /* 🚩 THE BARE RENDER IS STILL THE FILTERED CASE ONLY, and this is why
       (caught in the preview, 2026-11-10): the shell is also what carries the
       field grid. Dropping it for the gear's now-single section — on the
       argument that an `<h2>` reading *Identity* under a head reading *Event
       settings* is a heading over the only thing there is — took the panel's
       layout with it, which is a decision an owner call owns either way. The
       duplication the 2026-09-30 call named was *Resources* over *Materials*,
       the same word twice; a panel and the section inside it are not that, and
       the session panel prints its section titles for the same reason. */
    /* 🚩 …AND IT IS INSET 16px ON EVERY SIDE (owner-reported 2026-11-24: *"why
       is there no 16px padding on all sides"*). This body is `--flat` because
       the settings page brings its own measure; a bare section brings none, so
       `GLB-38`'s dropzone and list ran into the panel's edges. The inset belongs
       to the filtered render, not to the shared body. */
    if (only) { return `<div class="lo-panel__inset">${shown.map(sec => sec.render()).join('')}</div>`; }
    /* 🚩 TWO COLUMNS — **REVERSING THE 2026-09-09 PIN** (owner call
       2026-11-13: *"improve this layout with 2 columns like we have in other LO
       settings panel"*).
       -----------------------------------------------------------------------
       The pin read *"we don't need a 2 column layout for this particular panel
       since it has very less number of fields"*, and it was true of the panel it
       was made against: **two** fields, where a two-up grid is one pair and an
       empty cell. **The panel it governs now has five**, rebuilt as the LO's own
       identity on 2026-11-10 — LO code, Provider, Space, Space Reusability,
       Category — and at 760px that is a 640px measure carrying one field per
       361px-tall screen with half the panel standing empty beside it.
       🚩 AND THE OTHER HALF OF THE CALL IS THE REASON TO FOLLOW IT RATHER THAN
       JUST OBEY IT: *like we have in other LO settings panel*. An ILT event is an
       LO, and `DOM-146`'s assessment panel and `CRS-03`'s course settings both
       draw this same identity set two-up. Three LO settings panels, one grid.
       🚩 THE SLOT PANEL IS NOT CHANGED — its `columns: 1` is a SEPARATE owner
       call of the same day (*"we don't need a 2 column layout for this as well"*)
       over a form whose `half`/`wide` fields were measured against one column. */
    return settingsPage(shown, { columns: 2, nav: 'none' });
  }

  /* ---- Session (B6.3) ----------------------------------------------------- */

  /* =========================================================================
     THE SESSION PANEL — `ILT-02`'s Add session / Edit session form
     -------------------------------------------------------------------------
     Rebuilt 2026-11-10 to the owner's thirteen-field sheet, which arrived with a
     column each for type, mandatory, validation, default and dependency. Three
     things about the panel itself changed with it:

     · **IT IS NOT CALLED *Session settings*** (owner call). It is **Add session**
       while a draft is open and **Edit session** afterwards — the panel is the
       session's creation flow, not a drawer of preferences on something that
       already exists, and it has been the creation flow since `addSession`
       stopped dropping an empty batch into the list on 2026-09-09.
     · **NO SIDE NAV** (owner call: *"Lets not have the left nav selection inside
       the panel for this. It will be a form with section headers"*). The nav was
       added when this was the one panel of three with twenty fields; a form you
       scroll with headings in it is what the owner wants, and `GLB-26`'s
       `nav: 'none'` already draws exactly that — the same shape the event and
       slot panels have had since 2026-09-09.
     · **TWO COLUMNS STAY.** The 2026-09-09 call that put the other two panels on
       one column was about having *very less number of fields*; this one still
       has thirteen, and they are inputs and selects rather than toggles, which is
       the pairing case `CRS-03` keeps.

     🚩 THE SHEET REVERSES SIX EARLIER CALLS. They are the owner's to reverse and
     each is marked at its field, but collected here because a reader who knows
     the old panel will not otherwise believe the new one:
       1. Session name was MANDATORY; it is optional and auto-named.
       2. Session code was an editable tenant string beside a read-only ID; the
          two are one read-only system code, exactly as the event's became.
       3. Capacity was *blank means unlimited*; it is mandatory, 1 or more.
       4. Minimum registration *auto-cancelled the session*; it never cancels.
       5. Attendance requirement was *blank means any attendance*; it is
          mandatory and defaults to 100.
       6. Re-register deadline and Access for absentees are not on the sheet and
          are gone.
     ========================================================================= */

  const FULL_BEHAVIOUR = [
    ['show_full', 'Show as full'],
    ['waitlist', 'Waitlist'],
    /* 🚩 NO *Overcapacity on approval* (owner call 2026-12-03: *"we are
       removing the approve to overcapacity option from the ILT from both
       builder and management so only waitlist will be there everywhere"*).
       It was the `approval` key (renamed 2026-11-27); a record still carrying
       it is read as `waitlist` (`fromSeed`). Waitlist is now the only QUEUE —
       Show as full and Auto-hide queue nobody. */
    ['auto_hide', 'Auto-hide'],
  ];

  /* THE AUTO-NAME (field 2). *"An empty name, or one of spaces only, takes
     'Session' with a running count per ILT event"* — shown as PLACEHOLDER while
     the box is empty and written as the real name when the session is saved.
     -------------------------------------------------------------------------
     🚩 THE LOWEST FREE NUMBER, not the session count. Add three, name the second
     one yourself, delete it, add another: a count would hand the new one a
     number already taken by the first, and the sheet's own rule is that a
     duplicate name is allowed but it should not be MANUFACTURED. Scanning for a
     gap also means the names stay stable as batches come and go. */
  function autoSessionName(sess) {
    const taken = new Set(state.sessions
      .filter(x => x.id !== (sess && sess.id))
      .map(x => String(x.name || '').trim())
      .filter(Boolean));
    let n = 1;
    while (taken.has(`Session (${n})`)) { n += 1; }
    return `Session (${n})`;
  }

  /* Materialise it. Called where the sheet says — when the session is SAVED,
     which for a draft is its Add and for an existing one is leaving the panel. */
  function applyAutoName(sess) {
    if (sess && !String(sess.name || '').trim()) { sess.name = autoSessionName(sess); }
  }

  /* VALIDATION, by field key, as the sheet writes it. Returns a message or null.
     -------------------------------------------------------------------------
     🚩 MANDATORY MEANS *TO ADD, AND TO PUBLISH* (2026-11-10) — not *to leave
     the panel*. The sheet's own word is mandatory and the owner's call is *dont
     add a session to event without adding all details*, so Add enforces this
     set and so does Publish. What stays true is the sentence below: these paint
     only after a press.
     🚩 CLOSING IS STILL FREE. Cancel and the X discard the draft outright, so a
     form that refuses to CLOSE until a capacity is typed would be trapping the
     author in a record they have decided against — which is a different thing
     from refusing to ADD it.
     They paint only after a press (`sess.tried`), which is the rule `OBJ-02`'s
     name, the event's name and `SPC-03`'s fields all keep: a draft opened and
     not yet filled is not a draft doing anything wrong. */
  /* THE FIELD LABELS THE BANNER NAMES. Keyed the same as `sessionErrors` and
     the same as the `data-cb-key` on each field row, so a banner line, the
     error under the control and the jump between them cannot drift. */
  /* 🚩 NO `instructors` (2026-11-23) — the field moved to the time slot and
     its error went with it, into `SLOT_FIELD_LABEL`. */
  const SESSION_FIELD_LABEL = {
    capacity: 'Capacity',
    minRegistration: 'Minimum registration',
    attendanceSlots: 'Slots required',
    offerWindowHours: 'Waitlist offer window',
    registrationDeadline: 'Registration deadline',
    feedbackForm: 'Feedback form',
  };

  function sessionErrors(sess) {
    const out = {};
    const cap = sess.capacity;
    if (cap == null || cap === '' || !(Number(cap) >= 1) || Number(cap) % 1 !== 0) {
      out.capacity = 'A whole number of 1 or more.';
    }
    const min = sess.minRegistration;
    if (min != null && min !== '') {
      if (!(Number(min) >= 0) || Number(min) % 1 !== 0) {
        out.minRegistration = 'A whole number of 0 or more.';
      } else if (cap != null && cap !== '' && Number(min) > Number(cap)) {
        /* EC-11 */
        out.minRegistration = `It cannot be higher than the capacity of ${cap}.`;
      }
    }
    /* CUSTOM ATTENDANCE: a whole number of slots, 1 or more, and never more
       than the session has — checked against the slots only once there are
       any, because a new session is configured before its sittings exist. */
    if (sess.attendanceRule === 'custom') {
      const a = sess.attendanceSlots;
      const n = (sess.slots || []).length;
      if (a == null || a === '' || !(Number(a) >= 1) || Number(a) % 1 !== 0) {
        out.attendanceSlots = 'A whole number of 1 or more.';
      } else if (n && Number(a) > n) {
        out.attendanceSlots = `This session has ${n} time slot${n === 1 ? '' : 's'}.`;
      }
    }
    if (sess.fullBehaviour === 'waitlist') {
      const w = sess.offerWindowHours;
      if (w == null || w === '' || !(Number(w) >= 1 && Number(w) <= 168) || Number(w) % 1 !== 0) {
        out.offerWindowHours = 'A whole number of hours from 1 to 168.';
      }
    }
    /* EC-15: on or before the date of the FIRST time slot. */
    const first = firstSlotDate(sess);
    if (sess.registrationDeadline && first && sess.registrationDeadline > first) {
      out.registrationDeadline = `On or before the first time slot, ${first}.`;
    }
    if (feedbackOn() && !sess.feedbackForm) {
      out.feedbackForm = 'Pick a feedback form.';
    }
    return out;
  }

  /* The first slot's DATE — the sheet compares dates, not instants, because the
     deadline closes at 23:59 on its own day. `YYYY-MM-DD`, which is both what
     `<input type="date">` reads and what sorts correctly as a string. */
  function firstSlotDate(sess) {
    const starts = (sess.slots || []).map(s => s.start).filter(Boolean).sort();
    return starts.length ? String(starts[0]).slice(0, 10) : null;
  }

  /* THE BANNER (owner call 2026-11-10: *"use banner error pattern for mandatory
     fields"*) — `GLB-18`'s error alert, the shape `CRS-03`'s publish validation
     and `ASM-02.C`'s band both draw: a count, then one line per field, each a
     jump to the control.
     -------------------------------------------------------------------------
     🚩 IT USES `GLB-18`'s CLASSES AND ITS OWN HOOKS. The alert IS the component
     — `.sds-alert--error`, `__icon`, `__body`, `__title`, `__list`, `__link` —
     and what differs between hosts is only which attribute the links carry and
     whether there is a peek/expand. `DOM-147`'s copy has `data-abv-*` and a
     *show 5 more*; a session has seven possible errors and never needs to fold.
     🚩 AFTER A PRESS, NEVER BEFORE — `sess.tried`, the same gate the inline
     errors use, so a half-built draft is not greeted by a list of complaints. */
  const ERR_ICON_ILT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>';

  /* 🚩 `labels` IS A PARAMETER (2026-11-10), because the slot panel gained the
     same banner. It was reading `SESSION_FIELD_LABEL` off the closure, which is
     the one line that made this a session renderer rather than a general one.
     🚩 Renamed off `sessionErrorBannerHtml` on 2026-11-11 when the EVENT CARD
     became its third host — a name that says *session* on a function three
     levels of one record call is the next fork waiting to happen. */
  function errorBannerHtml(err, labels) {
    const keys = Object.keys(err);
    if (!keys.length) { return ''; }
    const label = labels || SESSION_FIELD_LABEL;
    return `
      <div class="sds-alert sds-alert--error iev-err" role="alert">
        <span class="sds-alert__icon">${ERR_ICON_ILT}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${keys.length} ${keys.length === 1 ? 'field needs' : 'fields need'} attention</p>
          <ul class="sds-alert__list">
            ${keys.map(k => `
              <li><button class="sds-alert__link" type="button" data-iev-errgoto="${esc(k)}"
                      >${esc(label[k] || k)} — ${esc(err[k])}</button></li>`).join('')}
          </ul>
        </div>
      </div>`;
  }

  /* ===========================================================================
     UNPUBLISHED SESSION CHANGES — `GLB-45` at session level (owner call
     2026-12-01: *"in draft state if there are any changes from previous
     published state, there will be a overall banner at the top saying
     unpublished changes. at a session level if there are any unpublished
     changes, we need to add a yellow strip at the top of the session card to
     say unpublished changes and in the edit form there will the previous
     values with revert. There will be one scenario where maker checker is
     there so in that case the banners and the messaging changes to changes
     pending for approval before publish"*).
     ---------------------------------------------------------------------------
     A session is the unit that publishes, so it is the unit that holds a
     baseline (`publishedSnapshot`, set where a session goes live and in
     `fromSeed`). What differs from it is computed, never stored, which is
     `GLB-45`'s rule: nothing but a publish moves the baseline.
     🚩 Edits to a published session are HELD from now on: Save writes the
     record and the strip says so. Publishing them is the kebab's *Publish
     changes* (or *Send for approval* under `GLB-57`). The learner preview
     still reads the record as edited, not the snapshot — §12.295.
     =========================================================================== */
  const yesNo = v => (v ? 'On' : 'Off');
  /* A `YYYY-MM-DD` as *17 Sep 2026*, the form the slot folds already print. */
  const dayText = v => {
    const [y, m, d] = String(v || '').slice(0, 10).split('-');
    return y && m && d ? `${Number(d)} ${SLOT_MONTHS[Number(m) - 1]} ${y}` : 'Not set';
  };
  const pickLabel = list => v => ((list.find(([k]) => k === v) || [])[1] || (v == null || v === '' ? 'Not set' : String(v)));
  const SESSION_TRACKED = [
    { key: 'sname', label: 'Session name', get: x => x.name || '' },
    { key: 'registrationDeadline', label: 'Registration deadline', show: dayText },
    { key: 'minRegistration', label: 'Minimum registration' },
    { key: 'capacity', label: 'Capacity' },
    { key: 'fullBehaviour', label: 'When full', show: v => pickLabel(FULL_BEHAVIOUR)(v) },
    { key: 'offerWindowHours', label: 'Waitlist offer window' },
    { key: 'autoManageWaitlist', label: 'Auto-manage waitlist', show: yesNo },
    { key: 'qrAttendance', label: 'QR based attendance', show: yesNo, get: x => !!x.qrAttendance },
    { key: 'attendanceRule', label: 'Attendance required', show: v => pickLabel(ATTENDANCE_RULES)(v || 'all') },
    { key: 'attendanceSlots', label: 'Slots required' },
    { key: 'feedbackForm', label: 'Feedback form',
      show: v => ((FEEDBACK_FORMS().find(f => f.id === v) || {}).name || (v ? String(v) : 'Not set')) },
  ];
  const SLOT_TRACKED = [
    { key: 'slotName', label: 'Slot name', get: x => x.name || '' },
    { key: 'slotDescription', label: 'Slot description', get: x => x.description || '' },
    { key: 'slotTimezone', label: 'Timezone', get: x => x.timezone || '' },
    { key: 'slotDate', label: 'Date', get: x => datePart(x.start) || x.date || '', show: dayText },
    { key: 'slotFrom', label: 'Time', get: x => [timePart(x.start), timePart(x.end)],
      show: v => (v[0] && v[1] ? `${fmtTime(`2000-01-01T${v[0]}`)} – ${fmtTime(`2000-01-01T${v[1]}`)}` : 'Not set') },
    { key: 'modality', label: 'Mode', show: v => (v === 'online' ? 'Online' : 'In person') },
    { key: 'onlineMeeting', label: 'Online meeting', show: yesNo, get: x => !!x.onlineMeeting },
    { key: 'venueRef', label: 'Venue', get: x => x.venueRef || '' },
    { key: 'link', label: 'Meeting link', get: x => x.link || '' },
    { key: 'instructors', label: 'Instructors', get: x => (x.instructorIds || []).slice(),
      show: v => (v.length ? v.map(id => (instructorById(id) || {}).name || id).join(', ') : 'None') },
  ];
  const valOf = (f, rec) => (f.get ? f.get(rec) : rec[f.key]);
  const blankish = v => v == null || v === '' || (Array.isArray(v) && !v.length);
  const sameVal = (a, b) => (blankish(a) && blankish(b)) || JSON.stringify(a) === JSON.stringify(b);
  const textOfVal = (f, v) => (f.show ? f.show(v) : (blankish(v) ? 'Not set' : String(v)));

  /** Every difference between a live session and its published baseline:
      `{ key, slot, label, previousText }`, plus whole slots added or removed
      (`kind: 'slot-added' | 'slot-removed'`). Empty for a draft. */
  function sessionChanges(sess) {
    const snap = sess && sess.published && !sess.cancelled ? sess.publishedSnapshot : null;
    if (!snap) { return []; }
    const out = [];
    SESSION_TRACKED.forEach(f => {
      const was = valOf(f, snap);
      const now = valOf(f, sess);
      if (!sameVal(was, now)) { out.push({ key: f.key, slot: null, label: f.label, previousText: textOfVal(f, was), currentText: textOfVal(f, now) }); }
    });
    const before = new Map((snap.slots || []).map(sl => [sl.id, sl]));
    const now = new Set((sess.slots || []).map(sl => sl.id));
    (sess.slots || []).forEach(sl => {
      const old = before.get(sl.id);
      if (!old) { out.push({ kind: 'slot-added', slot: sl.id, label: sl.name || 'Time slot' }); return; }
      SLOT_TRACKED.forEach(f => {
        const was = valOf(f, old);
        const now = valOf(f, sl);
        if (!sameVal(was, now)) {
          out.push({ key: f.key, slot: sl.id, slotName: sl.name || 'Time slot', label: f.label,
                     previousText: textOfVal(f, was), currentText: textOfVal(f, now) });
        }
      });
    });
    (snap.slots || []).filter(sl => !now.has(sl.id))
      .forEach(sl => out.push({ kind: 'slot-removed', slot: sl.id, label: sl.name || 'Time slot' }));
    return out;
  }
  const sessionPending = sess => sessionChanges(sess).length > 0;
  /* `GLB-57`: the host says whether this admin may only submit. */
  const needsApproval = () => (typeof cfg.approval === 'function' ? !!cfg.approval() : !!cfg.approval);
  /* `GLB-57`'s APPROVER SIDE (owner call 2026-12-02): the host's answer to
     *are these held changes waiting on THIS admin?* — the banner's words
     while they are (`LMSApproval.reviewBannerText`), '' otherwise. A second
     option rather than a reading of `approval`: the maker submits, the
     checker releases, and one record is never both. */
  const reviewText = () => String((typeof cfg.review === 'function' ? cfg.review() : cfg.review) || '');

  /* The `Previous:` slot under one field, with its revert — `CRS-03`'s exact
     markup (`coursePrevSlotInner`), through `GLB-26`'s `badge` hook. */
  const REVERT_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';
  function prevBadge(changes, key, slotId) {
    const hit = changes.find(c => c.key === key && (c.slot || null) === (slotId || null));
    if (!hit || !window.LMSUnpublished) { return ''; }
    return `<span class="lms-prev-slot">${LMSUnpublished.chipHtml(hit.previousText)}<button class="lms-revert" type="button"
      data-iev-act="revert-field" data-iev-key="${esc(key)}"${slotId ? ` data-iev-slot="${esc(slotId)}"` : ''}
      aria-label="Revert to the published value" data-tooltip="Revert">${REVERT_ICON}</button></span>`;
  }

  /** One field back to its published value. */
  function revertField(sess, key, slotId) {
    const snap = sess && sess.publishedSnapshot;
    if (!snap) { return; }
    if (!slotId) {
      const prop = key === 'sname' ? 'name' : key;
      sess[prop] = JSON.parse(JSON.stringify(snap[prop] == null ? null : snap[prop]));
    } else {
      const sl = (sess.slots || []).find(x => x.id === slotId);
      const old = (snap.slots || []).find(x => x.id === slotId);
      if (!sl || !old) { return; }
      const MAP = { slotName: ['name'], slotDescription: ['description'], slotTimezone: ['timezone'],
        slotDate: ['start', 'end', 'date'], slotFrom: ['start', 'end'], modality: ['modality'],
        onlineMeeting: ['onlineMeeting', 'autoTeams'], venueRef: ['venueRef'], link: ['link'],
        instructors: ['instructorIds'] };
      (MAP[key] || [key]).forEach(k => { sl[k] = JSON.parse(JSON.stringify(old[k] == null ? null : old[k])); });
    }
    touch(); render(); renderPanel();
  }

  /* ===========================================================================
     WHAT WAS SENT FOR APPROVAL (owner call 2026-12-29)
     ---------------------------------------------------------------------------
     *"once sent, every session card will have pending approval banner and at
     the top level the banner will be there with recall functionality. here if
     publish all sessions is unchecked then only the top banner will be there
     and not the session level banner since the sessions will not be sent for
     approval in this case"*

     `cfg.submission()` is the host's submission record while one is waiting:
       { event: true|false, sessions: { <session id>: 'first-publish' |
                                        'changes' | 'cancel' } }
     The same shape on both sides of `GLB-57`: the maker's own submission
     (`LMSApproval.submit`) and the one waiting on this approver
     (`LMS_APPROVAL_REVIEWS`). The strip follows THIS record, not the diff, so
     a draft or a cancellation can carry one and a session left out does not.
     ======================================================================= */
  const submission = () => (typeof cfg.submission === 'function' ? cfg.submission() : null) || null;
  const sentAs = sess => ((submission() || {}).sessions || {})[sess.id] || null;
  const SENT_STRIP = {
    'first-publish': { maker: 'Pending approval', checker: 'Pending your approval' },
    changes: { maker: 'Changes pending approval', checker: 'Changes pending your approval' },
    cancel: { maker: 'Cancellation pending approval', checker: 'Cancellation pending your approval' },
  };

  /** The yellow strip across the top of a session card: what was sent, or
      else edits nobody has sent yet. */
  function sessionStripHtml(sess) {
    const sent = SENT_STRIP[sentAs(sess)];
    if (!sent && !sessionPending(sess)) { return ''; }
    const text = sent ? (reviewText() ? sent.checker : sent.maker) : 'Unpublished changes';
    return `<div class="iev-sess__strip"><span class="iev-sess__strip-text" role="status">${ICONS.warn}<span>${esc(text)}</span></span>${
      reviewBtnsHtml(sess)}</div>`;
  }
  /** The approver's own answer to one session (owner call 2026-12-29: *"a green
      check and red cross at a session level as well"*), on the strip and in the
      table row. Sentiment colours, because each IS the sentiment. */
  function reviewBtnsHtml(sess) {
    if (!reviewText() || !sentAs(sess) || typeof cfg.onReviewSession !== 'function') { return ''; }
    const btn = (act, label, icon) => `<button class="sds-btn-icon sds-btn-icon--s iev-review iev-review--${act}" type="button"
        data-iev-act="review-${act}" data-iev-id="${esc(sess.id)}"
        aria-label="${label} ${esc(sessTitle(sess))}" data-tooltip="${label} session">${icon}</button>`;
    return `<span class="iev-review__acts">${/* The check on the RIGHT (owner call 2026-12-29), where the popup keeps *Approve*. */''}${btn('reject', 'Reject', ICONS.close)}${btn('approve', 'Approve', ICONS.check)}</span>`;
  }

  /** The event card's banner: the submission's, on either side of the
      approval; else any session holding changes, or the host's own
      event-level ones (`cfg.eventPending`). */
  function eventPendingBannerHtml() {
    if (!window.LMSUnpublished) { return ''; }
    /* Submitted and waiting on the approver (`GLB-57`, owner call 2026-12-24):
       the host's banner with *Recall*, whatever is held. */
    const waiting = typeof cfg.pendingBanner === 'function' ? cfg.pendingBanner() : null;
    if (waiting) { return LMSUnpublished.bannerHtml(waiting); }
    /* Waiting on THIS admin: always said, held session edits or not. */
    if (reviewText()) { return LMSUnpublished.bannerHtml({ text: reviewText(), discard: false }); }
    const any = state.sessions.some(sessionPending)
      || (typeof cfg.eventPending === 'function' && cfg.eventPending());
    if (!any) { return ''; }
    return LMSUnpublished.bannerHtml({ discard: false, text: needsApproval()
      ? 'This ILT has changes pending approval before publishing' : 'This ILT has unpublished changes' });
  }

  /* ---- `DOM-128` entries (owner call 2026-12-02: *"audit log is recorded
     only on publishing of sessions after changes or changing statuses"*) ----
     One entry per publish, its rows grouped under the SESSION's name; a
     slot's row is prefixed with the SLOT's name (*"for slots level data have
     slot name prefix … session names remain as headers"*). Nothing is
     written for a draft save, an add or a remove on its own: the publish that
     carries them lists them. Needs the event's id, so a new unsaved event
     logs nothing. */
  const sessLabel = sess => String(sess.name || '').trim() || 'Untitled session';
  function auditLog(action, details, summary) {
    const id = cfg.eventId || state.id;
    if (!window.LMSAuditLog || !id || !(details && details.length) && !summary) { return; }
    LMSAuditLog.append({ entityType: 'ilt', entityId: id, action, summary: summary || undefined, details });
  }
  /** Rows for a session going live for the first time. */
  function firstPublishRows(sess) {
    const g = sessLabel(sess);
    return [
      { group: g, label: 'Status', from: 'draft', to: 'scheduled' },
      { group: g, label: 'Time slots', to: (sess.slots || []).map(sl => sl.name || 'Time slot') },
    ];
  }
  /** Rows for a live session's held changes. */
  function changeRows(sess) {
    const g = sessLabel(sess);
    return sessionChanges(sess).map(c => {
      if (c.kind === 'slot-added') { return { group: g, label: 'Time slot added', to: c.label }; }
      if (c.kind === 'slot-removed') { return { group: g, label: 'Time slot removed', from: c.label }; }
      return { group: g, label: c.slot ? `${c.slotName} · ${c.label}` : c.label, from: c.previousText, to: c.currentText };
    });
  }

  /* ===========================================================================
     `DOM-163` · ONE PUBLISH SUMMARY, TWO SCOPES (owner call 2026-12-02: *"since
     in ILT there is change publishing at session level and also at a event
     level, design summary popups for both level. dont make 2 different
     designs, think of it like system and sub system change publishes"*)
     ---------------------------------------------------------------------------
     THE EVENT IS THE SYSTEM, A SESSION IS A SUBSYSTEM, AND THE SUMMARY IS ONE
     SHAPE AT TWO ZOOMS. Both draw `GLB-45`'s change cards — the cards every
     other publish dialog in the product draws — with the SAME card kinds:

       event publish     Event details · Sessions (slots counted per session)
       session publish                   Session details · Time slots

     The session popup is the event popup scoped to one session: the event's
     own card drops out, and nothing else changes shape. Rows inside the
     Sessions / Time slots cards are GROUPED UNDER THE SESSION'S NAME in both
     scopes (`{ heading }`), so a session's block reads identically whether it
     is the whole dialog or one part of the event's. Three cards is also the
     ceiling `GLB-45` set for the 816 dialog (*"our max popup width is
     816px"*): sessions are rows inside a card, never a card each, so the
     dialog does not widen with the number of batches.

     Each card row is `GLB-45`'s own: a field as *Label* over *New (O̶l̶d̶)*, a
     slot added in green, a slot deleted struck through. Under the cards sits
     the SCOPE alert — the same `GLB-18 --infoBlue --single` plate in both
     scopes: on a session it says only this session moves; on the event it
     carries the checkbox for the sessions' held changes (owner call
     2026-12-02, *one checkbox for all*) and, as before, the draft sessions'.
     ======================================================================= */
  const sessTitle = sess => String((sess && sess.name) || '').trim() || 'Untitled session';
  /** `GLB-45` rows for the Sessions and Time slots cards, grouped by session. */
  /* SESSION SCOPE ROWS (`publishSessionChanges`). 🚩 GROUPED BY TIME SLOT,
     NOT BY SESSION (owner call 2026-12-03: *"here in time slots, we are
     showing session headers again, show timeslot header and inside each show
     what got edited, this is a little confusing as of now"*). The popup is
     ONE session's, so a session heading only repeated what the admin had
     just clicked; it is gone from both cards. Time slots: added and removed
     slots first, as whole-slot rows (`+ name`, struck name), then one heading
     per EDITED slot with its changed fields under it, labelled by field. */
  function summaryRows(list) {
    const sRows = [];
    const tRows = [];
    (list || []).forEach(sess => {
      const ch = sessionChanges(sess);
      ch.filter(c => !c.kind && !c.slot)
        .forEach(c => sRows.push({ change: { label: c.label, currentText: c.currentText, previousText: c.previousText } }));
      ch.filter(c => c.kind === 'slot-added').forEach(c => tRows.push({ icon: 'plus', tone: 'added', text: c.label }));
      ch.filter(c => c.kind === 'slot-removed').forEach(c => tRows.push({ icon: 'trash', tone: 'removed', strike: true, text: c.label }));
      const bySlot = new Map();
      ch.filter(c => c.slot && !c.kind).forEach(c => {
        if (!bySlot.has(c.slot)) { bySlot.set(c.slot, { name: c.slotName, rows: [] }); }
        bySlot.get(c.slot).rows.push({ change: { label: c.label, currentText: c.currentText, previousText: c.previousText } });
      });
      bySlot.forEach(g => tRows.push({ heading: g.name }, ...g.rows));
    });
    return { sRows, tRows };
  }
  /**
   * The cards, for either scope.
   * @param o.scope     'event' | 'session'
   * @param o.event     event-level rows (`{ change }`), event scope only
   * @param o.sessions  the sessions whose held changes are described
   * @param o.heldKey   marks the held-change rows / Time slots card so the
   *                    host's checkbox can grey them while they are not included
   * @param o.drafts    event scope: draft sessions, listed as added sessions
   * @param o.draftKey  marks those rows for the draft checkbox
   */
  /* 🚩 THE EVENT SCOPE FOLDS SLOTS INTO THE SESSION (owner call 2026-12-03:
     *"we dont need separate boxes for session and slots for event level
     publish, we will only have event details and sessions as boxes, inside
     sessions just show the session header with edited session details and
     slots as 2 edited, 1 removed, 1 added"*). Per session: its heading, its
     own field rows, then ONE *Time slots* row counting what moved — the slot
     names are on hover. The SESSION scope keeps its Time slots card, where
     the slot rows are the detail being published. */
  function slotCountRow(ch) {
    const edited = [];
    const seen = new Set();
    ch.filter(c => c.slot && !c.kind).forEach(c => {
      if (!seen.has(c.slot)) { seen.add(c.slot); edited.push(c.slotName); }
    });
    const removed = ch.filter(c => c.kind === 'slot-removed').map(c => c.label);
    const added = ch.filter(c => c.kind === 'slot-added').map(c => c.label);
    const parts = [];
    const tip = [];
    if (edited.length) { parts.push(`${edited.length} edited`); tip.push(`Edited: ${edited.join(', ')}`); }
    if (removed.length) { parts.push(`${removed.length} removed`); tip.push(`Removed: ${removed.join(', ')}`); }
    if (added.length) { parts.push(`${added.length} added`); tip.push(`Added: ${added.join(', ')}`); }
    return parts.length
      ? { change: { label: 'Time slots', icon: 'order', currentText: parts.join(', '), previousText: '', tip: tip.join('\n') } }
      : null;
  }
  function eventSessionRows(list) {
    const rows = [];
    (list || []).forEach(sess => {
      const ch = sessionChanges(sess);
      const own = ch.filter(c => !c.kind && !c.slot)
        .map(c => ({ change: { label: c.label, currentText: c.currentText, previousText: c.previousText } }));
      const slots = slotCountRow(ch);
      if (!own.length && !slots) { return; }
      rows.push({ heading: sessTitle(sess) }, ...own, ...(slots ? [slots] : []));
    });
    return rows;
  }
  function publishSummaryHtml(o) {
    const opt = o || {};
    const { sRows, tRows } = summaryRows(opt.sessions);
    const ev = opt.scope === 'event';
    /* 🚩 NEW SESSIONS ARE ROWS IN THE SESSIONS CARD (owner call 2026-12-03:
       *"I added a new session here but it does not show up here as added"*).
       A draft session added to a live event was only counted in the scope
       plate's checkbox; it is now `+ <name>` in green at the top of the card,
       before the live sessions' edits. Each kind greys on its OWN box
       (`opt.draftKey` / `opt.heldKey`), so the greying is per row here — a
       card-level grey would hide the drafts when only the held box was off. */
    const draftRows = ev ? (opt.drafts || []).map(sx => ({ icon: 'plus', tone: 'added', text: sessTitle(sx),
      heldKey: opt.draftKey || null })) : [];
    const held = ev ? eventSessionRows(opt.sessions) : sRows;
    const sessionRows = draftRows.concat(opt.heldKey ? held.map(r => Object.assign({ heldKey: opt.heldKey }, r)) : held);
    const defs = ev ? [
      { label: 'Event details', icon: 'file', rows: opt.event || [] },
      { label: 'Sessions', icon: 'list', rows: sessionRows },
    ] : [
      { label: 'Session details', icon: 'list', rows: sessionRows },
      { label: 'Time slots', icon: 'order', rows: tRows, heldKey: opt.heldKey || null },
    ];
    const cards = LMSUnpublished.cardsHtml([], defs);
    return cards ? `<div class="pubimp">${cards}</div>` : '';
  }
  /** The scope plate under the cards — one markup for both scopes. `check`
      puts a checkbox in it (`{ attr, label, checked }`); `names` hangs the
      list on an info dot beside the title; `text` is a line under it. */
  const SCOPE_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  function scopeAlertHtml(o) {
    const opt = o || {};
    const names = opt.names || [];
    return `
      <div class="sds-alert sds-alert--infoBlue sds-alert--single pub-ilt__check" role="status">
        <span class="sds-alert__icon">${SCOPE_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${esc(opt.title)}${names.length ? `
            <span class="lms-info-dot" tabindex="0" role="note" aria-label="${esc(names.join(', '))}"
                  data-tooltip="${esc(names.join('\n'))}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span>` : ''}</p>
          ${/* `text` (2026-12-03): a line under the title saying what the box
               does — the merged *waiting to be published* plate. */''}
          ${opt.text ? `<p class="sds-alert__text pub-ilt__check-text">${esc(opt.text)}</p>` : ''}
          ${opt.check ? `
          <label class="sds-check-row pub-ilt__check-row">
            <input type="checkbox" ${opt.check.attr}${opt.check.checked ? ' checked' : ''}>
            <span>${esc(opt.check.label)}</span>
          </label>` : ''}
        </div>
      </div>`;
  }
  /** Sessions that are live and hold changes learners do not have yet. */
  const heldSessions = () => state.sessions.filter(sx => sx.published && !sx.cancelled && sessionPending(sx));

  /** What stops this session being scheduled, in words; empty when nothing
      does. The one gate for publishing it AND for sending it for approval: a
      session the approver could not publish must not reach them. */
  function sessionBlockers(sess) {
    sess.tried = true;
    const gaps = sessionGaps(sess);
    if (gaps.length) { return gaps; }
    return Object.keys(sessionErrors(sess)).length ? ['incomplete session settings'] : [];
  }

  /** The held changes go live — one session's, through its gate. Returns
      `{ ok, why }`; the callers own the toast. */
  function commitSessionChanges(sess) {
    const why = sessionBlockers(sess);
    if (why.length) { return { ok: false, why }; }
    const rows = changeRows(sess);
    sess.publishedSnapshot = sessionBaseline(sess);
    return { ok: true, rows };
  }

  /** One session sent for approval from its own menu (owner call 2026-12-29).
      The HOST records it (`cfg.onSubmit`), because the record, the lock and
      the *Recall* banner are the page's. `event` is true when approving it
      also publishes an event that is not live yet. */
  function submitSession(sess, kind, event) {
    if (typeof cfg.onSubmit !== 'function') { return; }
    cfg.onSubmit({ event: !!event, sessions: { [sess.id]: kind }, name: sessTitle(sess), kind });
  }

  /* CANCELLING UNDER MAKER/CHECKER (owner call 2026-12-29: *"if someone is
     requesting cancellation … it should show a popup for send for approval as
     a status change at session level"*). `GLB-45`'s change card holding one
     row, *Status: Cancelled (Scheduled)*, over what it does to the people
     booked. The approver's review draws the same body. */
  const CANCEL_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5 22 20H2L12 3.5Z" fill="currentColor"/><path d="M12 9.5v4.4M12 16.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.1" stroke-linecap="round"/></svg>';
  function cancelSummaryHtml(sess) {
    const roster = sess.roster || {};
    const enrolled = Array.isArray(roster.registered) ? roster.registered.length : (sess.registered || 0);
    const waiting = Array.isArray(roster.waitlisted) ? roster.waitlisted.length : 0;
    const first = (sess.slots || []).map(x => x.start).filter(Boolean).sort()[0] || null;
    const cards = LMSUnpublished.cardsHtml([], [{ label: 'Session details', icon: 'list', rows: [
      { heading: [sessTitle(sess), first ? `Starts ${fmtDate(first)}` : ''].filter(Boolean).join(' · ') },
      { change: { label: 'Status', currentText: SESSION_STATE_META.cancelled.label,
                  previousText: SESSION_STATE_META[sessionState(sess)].label } },
    ] }]);
    const people = [
      enrolled ? `${enrolled} enrolled ${enrolled === 1 ? 'learner returns' : 'learners return'} to the course to pick another session.` : '',
      waiting ? `${waiting} waitlisted ${waiting === 1 ? 'learner is' : 'learners are'} released.` : '',
      'Instructors and managers are notified. Course enrolment is kept.',
    ].filter(Boolean).join(' ');
    return `<div class="pub-ilt"><div class="pubimp">${cards}</div>
      <div class="sds-alert sds-alert--warning sds-alert--single" role="status">
        <span class="sds-alert__icon">${CANCEL_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">The session is cancelled once approved</p>
          <p class="sds-alert__text">${esc(people)}</p>
        </div>
      </div></div>`;
  }
  function requestCancel(sess) {
    LMSConfirm.open({
      title: 'Send for Approval',
      bodyHtml: cancelSummaryHtml(sess),
      confirmLabel: 'Send for approval',
      over: true,
      onConfirm: () => submitSession(sess, 'cancel', false),
    });
  }

  /** Kebab: the subsystem publish — this session's summary, then its changes
      go live (or to the checker). */
  /* ===========================================================================
     `DOM-163` · A SESSION'S FIRST PUBLISH (owner call 2026-12-03: *"I still
     dont see any popup on the session level publish"*)
     ---------------------------------------------------------------------------
     The event's first-publish summary one zoom in, as the change summary is
     (system and subsystem, owner call 2026-12-02): `ilt-event.js`'s
     `firstPublishHtml` is the event's card beside its SESSIONS; this is the
     session's card beside its TIME SLOTS — same `.pub-split--half`, same
     `.pub-asm--art` card with the event's picture, same list rows — and the
     same scope plate under it as the session's change summary.
     ======================================================================= */
  function firstSessionHtml(sess) {
    const slots = (sess.slots || []).slice().sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
    const first = slots.map(x => x.start).filter(Boolean)[0] || null;
    const facts = [
      first ? `Starts ${fmtDate(first)}` : 'No date yet',
      `${slots.length} time slot${slots.length === 1 ? '' : 's'}`,
      sess.capacity ? `${sess.capacity} seats` : 'No seat cap',
    ];
    const card = `
      <div class="pub-asm pub-asm--art">
        <div class="pub-asm__cover" aria-hidden="true">
          <img class="pub-asm__art pub-asm__art--wide" src="../src/assets/img/ilt-event-illustration.svg" alt="">
        </div>
        <div class="pub-asm__body">
          <p class="pub-asm__kind">Session${sess.no ? ` · ${esc(sess.no)}` : ''}</p>
          <p class="pub-asm__title">${esc(sessTitle(sess))}</p>
          <ul class="pub-asm__facts pub-asm__facts--grid">${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
        </div>
      </div>`;
    const rows = slots.length ? slots.map(sl => `
      <div class="pub-ilt__sess">
        <span class="pub-ilt__name">${esc(String(sl.name || '').trim() || 'Time slot')}</span>
        <span class="pub-ilt__meta">${esc(slotWhen(sl))}</span>
      </div>`).join('') : '<p class="pub-ilt__none">No time slots yet.</p>';
    return `
      <div class="pub-split pub-split--half">
        <div class="pub-split__card">${card}</div>
        <div class="pub-split__facts pub-ilt__list sds-scroll"><h4 class="pub-split__facts-h">Time slots</h4>${rows}</div>
      </div>`;
  }
  /* 🚩 A SESSION CANNOT BE LIVE IN AN EVENT THAT IS NOT (owner call
     2026-12-03: *"ILT being published is prerequisite to publish atleast one
     session, so if the ILT is unpublished, show that the ILT will also moves
     to published and will be available for use, you can publish other
     sessions separately"*). So the first session published in a draft (or
     unpublished) event publishes the event with it. The event's status is the
     HOST's — `ILT-02` writes it to `GLB-51`, re-stamps its baseline and
     redraws its bar — so the builder asks through two hooks:
       canPublishEvent()  the host's own gate (the event's name); false stops
                          the press before the dialog, and the host has
                          already flagged the field.
       onEventPublish()   the host publishes the event.
     A host that passes neither (`CRS-03`'s pane) gets the status set on the
     record it handed in. */
  function publishFirstSession(sess) {
    const name = sessTitle(sess);
    const withEvent = state.status !== 'published';
    if (withEvent && typeof cfg.canPublishEvent === 'function' && cfg.canPublishEvent() === false) {
      LMSToast.error('The ILT needs a name before its first session can be published.');
      return;
    }
    /* The same popup under maker/checker, sent instead of published (owner
       call 2026-12-29: *"it will show the same first time publish popup that
       we have at session level with send for approval"*). */
    const approval = needsApproval();
    LMSConfirm.open({
      title: approval ? 'Send for Approval' : 'Publish Session',
      bodyHtml: `<div class="pub-ilt">${firstSessionHtml(sess)}${scopeAlertHtml({
        title: approval
          ? (withEvent
            ? 'The ILT is sent with this session and is published once approved. Its other sessions stay draft; send them separately.'
            : 'Only this session is sent for approval. The ILT and its other sessions are not changed.')
          : (withEvent
            ? 'The ILT is also published and becomes available to use. Its other sessions stay draft; publish them separately.'
            : 'Only this session is published. The ILT and its other sessions are not changed.') })}</div>`,
      confirmLabel: approval ? 'Send for approval' : 'Publish',
      over: true,
      onConfirm: () => {
        if (approval) { submitSession(sess, 'first-publish', withEvent); return; }
        sess.published = true;
        sess.publishedSnapshot = sessionBaseline(sess);
        auditLog('ilt.sessions_published', firstPublishRows(sess));
        if (withEvent) {
          if (typeof cfg.onEventPublish === 'function') { cfg.onEventPublish(); }
          else { state.status = 'published'; }
        }
        touch(); render();
        LMSToast.success(withEvent
          ? `“${name}” is scheduled and bookable, and the ILT is now published.`
          : `“${name}” is scheduled and bookable.`);
      },
    });
    if (window.LMSTooltip && LMSTooltip.bind) {
      const m = document.querySelector('.cf-modal');
      if (m) { LMSTooltip.bind(m); }
    }
  }

  function publishSessionChanges(sess) {
    const name = String(sess.name || '').trim() || 'This session';
    const approval = needsApproval();
    /* The gate runs BEFORE the summary: a dialog listing changes that then
       refuses to publish them is a question asked with no answer. It runs for
       a submission too since 2026-12-29 — the approver has no way to fix it. */
    sess.tried = true;
    const gaps = sessionGaps(sess);
    const bad = Object.keys(sessionErrors(sess));
    if (gaps.length || bad.length) {
      render();
      LMSToast.error(gaps.length
        ? `This session needs ${gaps.join(', ')} before its changes can be ${approval ? 'sent for approval' : 'published'}.`
        : 'Some session settings are incomplete. Open the session to see which.');
      return;
    }
    const cards = publishSummaryHtml({ scope: 'session', sessions: [sess] });
    LMSConfirm.open({
      title: approval ? 'Send for Approval' : 'Publish changes',
      bodyHtml: `<div class="pub-ilt">${cards}${scopeAlertHtml({
        title: approval
          ? 'Only this session is sent for approval. The ILT and its other sessions are not changed.'
          : 'Only this session is published. The ILT and its other sessions are not changed.' })}</div>`,
      confirmLabel: approval ? 'Send for approval' : 'Publish',
      over: true,
      onConfirm: () => {
        if (approval) { submitSession(sess, 'changes', false); return; }
        const res = commitSessionChanges(sess);
        if (!res.ok) { render(); LMSToast.error(`This session needs ${res.why.join(', ')} before its changes can be published.`); return; }
        auditLog('ilt.sessions_published', res.rows);
        touch(); render();
        LMSToast.success(`Changes to “${name}” published.`);
      },
    });
    if (window.LMSTooltip && LMSTooltip.bind) {
      const m = document.querySelector('.cf-modal.is-open') || document.querySelector('.cf-modal:last-of-type');
      if (m) { LMSTooltip.bind(m); }
    }
  }

  /** Kebab: back to what learners currently get. */
  function discardSessionChanges(sess) {
    const name = String(sess.name || '').trim() || 'this session';
    LMSConfirm.open({
      title: `Discard Changes to “${name}”?`,
      body: 'The session goes back to its published values. Your unpublished edits are lost.',
      confirmLabel: 'Discard',
      onConfirm: () => {
        const snap = JSON.parse(JSON.stringify(sess.publishedSnapshot));
        Object.keys(snap).forEach(k => { sess[k] = snap[k]; });
        sess.publishedSnapshot = sessionBaseline(sess);
        touch(); render();
        LMSToast.success(`Changes to “${name}” discarded.`);
      },
    });
  }

  function sessionSettingsHtml() {
    const sess = sessionById(state.panel.id);
    if (!sess) { return '<p class="cb-field__hint">This session is gone.</p>'; }

    const waitlisted = sess.fullBehaviour === 'waitlist';
    const err = sess.tried ? sessionErrors(sess) : {};
    /* `GLB-26` paints `has-error` and the message from its configured hook; the
       ILT builder is the only consumer on this page, so it is pointed here for
       the length of one render and put back. Scoped rather than set once at
       mount because `CRS-03` hosts this builder AND its own settings form. */
    /* `badge` carries `GLB-45`'s `Previous:` + revert under each changed
       field (2026-12-01). The slot forms set their own while they render. */
    const changes = sessionChanges(sess);
    const prev = F.configure({ error: k => err[k] || null, badge: k => prevBadge(changes, k, null) });
    const page = settingsPage(sessionSections(sess, waitlisted, err), { columns: 2, nav: 'none' });
    F.configure({ error: prev.error, badge: prev.badge });
    /* ABOVE the form, inside the scroller, so it scrolls away once read rather
       than pinning a list of complaints over the fields being fixed. */
    return sessionBannerHtml(sess, err) + page;
  }

  /* 🚩 ONE BANNER FOR THE SESSION AND ITS SLOTS (owner call 2026-11-25: the
     error framework handles the time slots). `GLB-18`'s error alert, same
     markup as `errorBannerHtml`, listing the session's own gaps and then each
     tried slot's, prefixed with the slot's name. A slot line carries
     `data-iev-errslot`, so the jump opens that fold before it lands. */
  function sessionBannerHtml(sess, err) {
    const items = Object.keys(err).map(k => ({ k, text: `${SESSION_FIELD_LABEL[k] || k} — ${err[k]}`, slot: null }));
    const drafts = state.slotDrafts || [];
    (sess.slots || []).concat(drafts).forEach((sl, i) => {
      if (!sl.tried) { return; }
      const se = slotErrors(sl);
      const nm = String(sl.name || '').trim() || (drafts.includes(sl) ? 'New time slot' : `Time slot ${i + 1}`);
      Object.keys(se).forEach(k => items.push({ k, slot: sl.id, text: `${nm} · ${SLOT_FIELD_LABEL[k] || k} — ${se[k]}` }));
    });
    if (!items.length) { return ''; }
    return `
      <div class="sds-alert sds-alert--error iev-err" role="alert">
        <span class="sds-alert__icon">${ERR_ICON_ILT}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${items.length} ${items.length === 1 ? 'field needs' : 'fields need'} attention</p>
          <ul class="sds-alert__list">
            ${items.map(it => `
              <li><button class="sds-alert__link" type="button" data-iev-errgoto="${esc(it.k)}"${
                it.slot ? ` data-iev-errslot="${esc(it.slot)}"` : ''}>${esc(it.text)}</button></li>`).join('')}
          </ul>
        </div>
      </div>`;
  }

  const ATTENDANCE_RULES = [
    ['all', 'All slots'],
    ['custom', 'Custom number of slots'],
  ];
  /* THE ATTENDANCE METHODS (owner call 2026-11-23: *"Manual (marked by
     instructor) / Self-Scan QR (learner scans a QR code to mark their
     attendance) / Instructor Scan QR (instructor scans each learner's unique QR
     code)"*). This REPLACES the first list, which was `attendance_source`'s
     schema enum (manual · webinar_auto · both) taken as a stand-in — and it
     answers §12.32 (4) / §12.265: QR attendance is in, the webinar auto-capture
     is out.
     🚩 SHORT NAMES IN THE CONTROL, the explanations in the info dot: the two
     QR descriptions run past 40 characters and a half-width trigger would clip
     them mid-sentence. Sentence case per SDS. */
  const ATTENDANCE_METHODS = [
    ['manual', 'Manual (marked by instructor)'],
    ['qr_self', 'Self-scan QR'],
    ['qr_instructor', 'Instructor scan QR'],
  ];

  /* RESTRUCTURED 2026-11-23 to the owner's reference (*"Restructure this panel
     to like the attached image for field structure. We have to move the
     instructors to time slot level instead of session level"*).
     -------------------------------------------------------------------------
     Five headed sections became two, and the order is the reference's:
       · (unheaded) code on edit · name · description
       · Registration — capacity | when full, minimum | deadline, then the two
         waitlist fields when the behaviour is Waitlist
       · Attendance and feedback — method, feedback form, and the attendance
         requirement once there are slots to count it in
     🚩 *INSTRUCTORS* IS GONE FROM THIS PANEL. It is a field of each time slot
     now (see `slotSettingsHtml`), reversing the 2026-09-09 call *"instructor is
     also part of the session and not time slot"*. `sess.instructorIds` stays
     on the record as the DERIVED union of its slots' — `syncInstructors` —
     because five other surfaces read it and none of them should have to know.
     🚩 LABELS ARE SENTENCE CASE, which is the SDS default for a field label
     (`sapien-ds` core rules) and what the reference draws. The sheet's Title
     Case names (*Full Capacity Behaviour*) were the sheet's, not SDS's.
     🚩 WHAT THE REFERENCE DRAWS AND THIS DOES NOT: an empty name box with a
     *Leave blank to use Session (N)* hint. The owner called the PREFILL and
     removed that hint on 2026-11-10; both calls stand. */
  function sessionSections(sess, waitlisted, err) {
    return [
      /* 🚩 NO VISIBLE HEADING (owner call 2026-11-10: *"remove this header"*) —
         it sits under a panel head that already names the record. `noTitle`
         withholds the `<h2>`, not the section: the landmark keeps its name. */
      { key: 'identity', label: 'Identity', noTitle: true, bare: true, render: () => `
      ${/* SESSION CODE — EDIT ONLY (owner call 2026-11-10): it is issued on the
           first save, so an Add panel has nothing to state. When it is withheld
           the name block drops its `--gap`, or the panel would open on air. */''}
      ${isDraftSession(sess) ? '' : `
      <div class="cb-settings">
        ${F.field('Session code', 'sno', readOnly(sess.no), {
          info: 'System-issued on the Session auto-numbering row (SES, five digits) and fixed. Unique across sessions; quote it when raising anything about this batch.' })}
      </div>`}
      <div class="cb-settings${isDraftSession(sess) ? '' : ' cb-settings--gap'}">
        ${/* NOT MANDATORY — an empty name is saved as the auto one (EC-09 allows
             duplicates). Prefilled rather than placeholder-only (2026-11-10). */''}
        ${F.field('Session name', 'sname',
          textInput('sname', sess.name, autoSessionName(sess), { maxlength: 200 }), {
          wide: true,
          info: 'Up to 200 characters. Left blank, the batch is saved under the name shown in the box. Two sessions in one event may share a name — a second Monday cohort is a real thing, so no warning is shown.' })}
        ${/* 🚩 SESSION DESCRIPTION REMOVED (owner call 2026-11-25: *"remove
             description from session form"*). Commented, not deleted —
             `sess.description` stays on the record and the learner card still
             reads it for seeded sessions; nothing can write a new one now.
             §12.274.
        ${F.field('Session description', 'sdescription',
          F.textarea('sdescription', sess.description, { rows: 3,
            placeholder: 'What learners should know about this session',
            ariaLabel: 'Session description' }), { wide: true,
          info: 'Batch-specific notes. Distinct from the event description, which is common to every batch.' })} */''}
        ${/* 🚩 SESSION RESOURCES (owner call 2026-11-25: *"add the add resources
             functionality at a session level as well"*). The event's own control,
             one level down: `GLB-38`'s *Add resources* button, with the session's
             files listed under it (`list`, `drop: false` — the button is the way
             in). Inline rather than the event's focused Resources panel, because
             this IS a panel: there is one side panel, and swapping it out would
             discard a draft session. Files live on `sess.materials`. */''}
        ${/* NO *Resources* LABEL (owner call 2026-11-25: *"remove 'resources'
             header from this"*) — the button already says *Add resources*, the
             event's own row has no label either. A plain wide field wrapper
             keeps its place in the grid. */''}
        <div class="cb-field cb-field--wide" data-cb-key="sresources">${sessionResourcesHtml(sess)}</div>
      </div>` },

      /* REGISTRATION — the four fields that decide who gets a seat and until
         when, paired two by two as the reference pairs them: the number and
         what happens at it; the floor and the cut-off. */
      { key: 'registration', label: 'Registration', bare: true, render: () => `
      <div class="cb-settings">
        ${/* 🚩 THE ORDER IS THE OWNER'S (2026-11-23: *"keep the order as
             registration deadline, minimum registration, capacity, when
             full"*) — so the two-column grid reads deadline | minimum, then
             capacity | when full, and When full sits directly above the two
             waitlist fields it reveals. */''}
        ${/* REGISTRATION DEADLINE — A DATE, NOT A DATETIME: it closes at 23:59
             on the day in each learner's Company time zone. `max` is the first
             slot's date (EC-15). */''}
        ${F.field('Registration deadline', 'registrationDeadline',
          dateInput('registrationDeadline', sess.registrationDeadline, {
            max: firstSlotDate(sess) || '',
          }), {
          hint: firstSlotDate(sess)
            ? `On or before ${esc(firstSlotDate(sess))}, the first time slot.`
            /* 🚩 NOTHING WHEN THERE ARE NO SLOTS (owner call 2026-11-23:
               *"remove this line"*) — it read *Blank keeps it open until the
               first slot starts*. The info dot still says what blank means. */
            : '',
          info: 'Registration closes at 23:59 on this date, read in each learner’s Company time zone — it is not linked to a time slot’s Timezone. It must fall on or before the first time slot, and a slot saved to start before it is refused. Left blank, registration stays open until the first slot starts.' })}

        ${/* MINIMUM REGISTRATION — 🚩 IT NEVER CANCELS THE SESSION; below it
             the session warns and the L&D Admin is notified. */''}
        ${F.field('Minimum registration', 'minRegistration',
          F.suffix(numInput('minRegistration', sess.minRegistration, false, { min: 0, step: 1 }), 'seats', { boxed: true }), {
          /* No hint line (owner call 2026-11-23: *"remove this and move this
             to the info tooltip"*) — *blank means no minimum* leads the dot. */
          info: 'Blank means no minimum. Otherwise a whole number of 0 or more, never higher than the capacity. It never cancels the session: while the session is Scheduled and seated registrations are below it, the session shows a warning, and the L&D Admin is notified when the registration deadline passes below it.' })}

        ${/* CAPACITY — MANDATORY, 1 or more (sheet 2026-11-10). An uncapped
             batch has no waitlist, no full behaviour and no minimum. */''}
        ${F.field('Capacity', 'capacity',
          F.suffix(numInput('capacity', sess.capacity, false, { min: 1, step: 1 }), 'seats', { boxed: true }), {
          required: true,
          info: 'The only capacity in the model — courses and paths carry none. Admin assignment always seats a learner regardless, over capacity if necessary, and that is audit-logged with actor and reason.' })}

        ${/* WHEN FULL — mandatory, copied from the global at creation, falling
             back to *Show as full*. It gates the two waitlist fields below. */''}
        ${F.field('When full', 'fullBehaviour',
          F.select('fullBehaviour', FULL_BEHAVIOUR, sess.fullBehaviour || 'show_full'), {
          required: true,
          info: 'What a learner meets once every seat is taken. Copied from the global ILT default when the session is created; when that is not set, a session starts at Show as full.' })}
      </div>

      ${/* 🚩 HIDDEN, NOT DISABLED, unless the behaviour is Waitlist — and the
           values are KEPT when it moves away and back (sheet, both rows). */''}
      ${waitlisted ? `
      <div class="cb-settings cb-settings--gap">
        ${F.field('Waitlist offer window', 'offerWindowHours',
          F.suffix(numInput('offerWindowHours', sess.offerWindowHours, false, { min: 1, max: 168, step: 1 }), 'hours', { boxed: true }), {
          required: true,
          info: 'How long an offered seat is held before it passes to the next in the queue — 1 to 168 hours. Applies to automatic and manual offers alike. Copied from the global ILT default when the session is created.' })}
        ${F.toggle('autoManageWaitlist', 'Auto-manage waitlist',
          'A freed seat is offered to the queue in join order automatically.',
          sess.autoManageWaitlist, {
          info: 'Copied from the global ILT default when the session is created.' })}
      </div>` : ''}` },

      /* ATTENDANCE AND FEEDBACK — how presence is recorded, what counts as
         attended, and the form a learner fills afterwards. */
      { key: 'attendance', label: 'Attendance and feedback', bare: true, render: () => `
      <div class="cb-settings">
        ${/* 🚩 A QR TOGGLE, NOT A METHOD DROPDOWN (owner call 2026-11-27:
             *"Instead of this, just add a toggle here to say 'enable QR based
             attendance' with a info tooltip saying - Instructors can generate a
             QR from Management screen for attendees to scan and mark
             attendance"*). The three-way *Attendance method* (manual · self-scan
             QR · instructor-scan QR, 2026-11-23) is gone: marking by hand is
             always available, so the only question is whether QR is on too.
             Writes `sess.qrAttendance` through the panel's generic toggle
             handler. `ATTENDANCE_METHODS` and `attendanceMethod` are kept,
             unread, for the record. */''}
        ${F.toggle('qrAttendance', 'Enable QR based attendance', '', !!sess.qrAttendance, {
          wide: true,
          info: 'Instructors can generate a QR from the management screen for attendees to scan and mark attendance.' })}

        ${/* ATTENDANCE REQUIRED (owner call 2026-11-23) — *All slots* or a
             custom count, and the count field appears BESIDE the select only
             for Custom: the grid's two columns are the pair, select in the
             first, number in the second. Shown on every session again, Add
             included — the rule does not need the slots to exist to be set. */''}
        ${F.field('Attendance required', 'attendanceRule',
          F.select('attendanceRule', ATTENDANCE_RULES, sess.attendanceRule || 'all'), {
          required: true,
          info: 'What a learner must attend for the session to count as attended. All slots means every sitting; a custom number means at least that many, in any order.' })}
        ${sess.attendanceRule === 'custom' ? F.field('Slots required', 'attendanceSlots',
          F.suffix(numInput('attendanceSlots', sess.attendanceSlots, false, { min: 1, step: 1 }), 'slots', { boxed: true }), {
          required: true,
          hint: attendanceHint(sess),
          info: 'At least this many of the session’s time slots. It cannot be more than the session has.' }) : ''}

        ${/* FEEDBACK FORM — 🚩 WITHHELD when the tenant's *Enable Feedback on
             ILTs* is off, and NO *None* option when it is on. */''}
        ${feedbackOn() ? F.field('Feedback form', 'feedbackForm',
          F.select('feedbackForm', FEEDBACK_FORMS().map(f => [f.id, f.name]), sess.feedbackForm,
            { empty: 'Select a form' }), {
          required: true,
          wide: true,
          info: 'From the Feedback Form Template library. Copied from the global ILT default when the session is created, and changeable to any other template here. It attaches to the session and never rolls into the course rating — a bad venue is not a bad course.' }) : ''}
      </div>

      ${/* 🚩 NO *WHAT COMES NEXT* BANNER (owner call 2026-11-23: *"remove
           this banner"*). It told an Add panel that slots come after saving and
           that attendance waited on them; the attendance rule no longer waits,
           and *+ Add time slot* on the card is the instruction. */''}` },
      /* 🚩 TIME SLOTS, IN THE SESSION PANEL (owner call 2026-11-25: *"merge
         session and timeslots into one panel where after the sessions form,
         there is a time slots section with the timeslot accordions"*). The
         accordion the slot panel carried an hour earlier, as the session
         form's last section — one panel, one Save, for the batch and its
         sittings. */
      /* The heading is the section's own so it can carry a COUNT BADGE (owner
         call 2026-11-25: *"have a count badge with this header"*) — the
         `.sds-tab__badge` the Resources panel's title wears; committed and new
         slots both count. `noTitle` withholds the plain `<h2>`. */
      { key: 'slots', label: 'Time slots', noTitle: true, bare: true, render: () => {
        const all = (sess.slots || []).concat(state.slotDrafts || []);
        const n = all.length;
        const open = state.slotOpen || new Set();
        const allOpen = n > 0 && all.every(x => open.has(x.id));
        /* 🚩 *EXPAND ALL* — AN SDS TOGGLE beside the heading, on its LEFT side
           since the later call the same evening (owner call
           2026-11-25: *"a expand all toggle with the time slots header"*). On
           when every fold is open; switching it opens or closes them all. Only
           with at least one slot — a switch over nothing is a control with no
           effect. The label is a button too, so the words are clickable. */
        return `
          <div class="iev-slots-head">
            <h2 class="cb-set-title iev-slots-title">Time slots${n ? ` <span class="sds-tab__badge">${n}</span>` : ''}</h2>
            ${n ? `<span class="iev-slots-expand">
              <button class="sds-toggle" type="button" role="switch" data-iev-act="slots-expand-all"
                      aria-checked="${allOpen}" aria-label="Expand all time slots"></button>
              <button class="iev-slots-expand__label" type="button" data-iev-act="slots-expand-all">Expand all</button>
            </span>` : ''}
          </div>`
          + slotsSectionHtml(sess);
      } },
    ];
  }

  /* What the custom count is OUT OF, once there is something to count — the
     slot total, said under the box. Nothing before the first slot exists. */
  function attendanceHint(sess) {
    const n = (sess.slots || []).length;
    if (!n) { return ''; }
    return `Out of ${n} time slot${n === 1 ? '' : 's'} in this session.`;
  }

  /* A session the author is still adding, as opposed to one already on the
     event. The panel's TITLE and the Session Code's wording both turn on it. */
  function isDraftSession(sess) {
    return !!(state.draftSession && sess && state.draftSession.sess.id === sess.id);
  }

  /* ---- Time slot (B6.4) --------------------------------------------------- */

  /* ---- Slot validation (2026-11-10) ---------------------------------------
     The session panel's gate, one level down. Owner call: *"make slot name
     mandatory"* — and once the panel has a gate at all, the three other fields
     it already STARS have to go through the same door, or one form would be
     refusing a missing name while waving through a missing venue with the same
     red asterisk on it.
     🚩 MANDATORY MEANS *TO ADD, AND TO SAVE* — not *to leave the panel*. Cancel
     and the X still discard a draft and revert an edit outright, exactly as one
     level up: refusing to CLOSE until a venue is picked traps the author in a
     record they have decided against.
     🚩 They paint only after a press (`slot.tried`), the rule every other form
     on this page keeps.
     -------------------------------------------------------------------------- */
  const SLOT_FIELD_LABEL = {
    slotName: 'Slot name',
    venueRef: 'Venue',
    link: 'Meeting link',
    slotTimezone: 'Timezone',
    slotDate: 'Date',
    slotFrom: 'Time',
    instructors: 'Instructors',
  };

  function slotErrors(slot) {
    const out = {};
    if (!slot) { return out; }
    /* 🚩 MANDATORY, REVERSING THE CALL OF EARLIER THE SAME DAY that made it
       optional *and blank the normal case*. No auto-name comes with it, unlike
       the session's: the owner asked for the field to be required, not for the
       builder to answer it on the author's behalf. */
    if (!String(slot.name || '').trim()) {
      out.slotName = 'Name this time slot.';
    }
    /* A meeting is asked for online, or in person with *Enable online
       meeting* on (2026-11-26). */
    if ((slot.modality === 'online' || slot.onlineMeeting) && !teamsOn(slot) && !String(slot.link || '').trim()) {
      out.link = 'Paste the meeting link.';
    }
    if (slot.modality !== 'online' && !String(slot.venueRef || '').trim()) {
      /* TRIMMED, like the name two lines up and for the same reason: a field
         holding one space is empty to a reader and full to `!value`. The WRITE
         stores what was typed — trimming on every keystroke would eat the space
         between *Training* and *Room 2* as it is typed. */
      out.venueRef = 'Name the room this slot runs in.';
    }
    const day = slot.date || datePart(slot.start) || datePart(slot.end);
    if (!day) { out.slotDate = 'Pick the date this slot runs on.'; }
    if (!timePart(slot.start) || !timePart(slot.end)) {
      out.slotFrom = 'Give both a start and an end time.';
    }
    /* 2026-11-23: mandatory here now, exactly as it was on the session. */
    if (!(slot.instructorIds || []).length) {
      out.instructors = 'Pick at least one instructor.';
    }
    return out;
  }

  /* A draft slot lives on `state`, a committed one inside its session — one
     lookup so every reader and writer below stops caring which. */
  function panelSlot() {
    const p = state.panel;
    if (!p || (p.level !== 'slot' && p.level !== 'session')) { return null; }
    const id = p.level === 'slot' ? p.id : state.activeSlotId;
    if (!id) { return null; }
    const d = (state.slotDrafts || []).find(x => x.id === id);
    if (d) { return d; }
    return slotIn(sessionById(slotOwnerId()), id);
  }

  /* The two halves of a slot's Delivery (2026-11-26), drawn in either order by
     the mode. Venue is REQUIRED in person, optional online. The meeting block
     is the Teams checkbox (ticked by default) over the link, which is
     disabled while Teams is ticked and required when it is not. */
  function venueHtml(slot, required) {
    return F.field('Venue', 'venueRef',
      textInput('venueRef', slot.venueRef, 'Name the room', { maxlength: 200 }), {
      wide: true,
      required,
      info: required
        ? 'Where the slot runs. Typed today — a room register to pick from is `ILT-06` and does not exist yet.'
        : 'Optional for an online slot — fill it if people can also attend in a room.' });
  }
  function meetingHtml(slot) {
    return `
        <div class="cb-field cb-field--wide iev-meeting" data-cb-key="autoTeams">
          <label class="sds-check-row iev-teams">
            <input type="checkbox" data-iev-teams ${teamsOn(slot) ? 'checked' : ''}>
            Add MS Teams link
          </label>
        </div>
        ${F.field('Meeting link', 'link',
            textInput('link', teamsOn(slot) ? '' : slot.link,
              teamsOn(slot) ? 'A Microsoft Teams link will be automatically created for this slot' : 'https://…',
              { disabled: teamsOn(slot) }), {
            wide: true,
            required: !teamsOn(slot),
            info: 'Ticked above, a Microsoft Teams meeting is created for this slot. Untick to paste a link from another tool.' })}`;
  }

  /* ONE SLOT'S FORM — the body of one fold. Was the whole panel until the
     accordion (2026-11-25); its fields, sections and rules are unchanged. */
  function slotFormHtml(sess, slot) {
    const online = slot.modality === 'online';
    const err = slot.tried ? slotErrors(slot) : {};

    const SECTIONS = [
      /* 🚩 UNHEADED, like the session panel's own first block (2026-11-10). It
         sits directly under a head reading **Time slot**, and *Identity* over a
         slot's name and description would be the panel's title said twice. */
      { key: 'identity', label: 'Identity', noTitle: true, bare: true, render: () => `
      <div class="cb-settings">
        ${/* 🚩 MANDATORY (owner call 2026-11-10: *"make slot name mandatory"*),
             reversing the call of earlier the same day that added this field as
             optional with *blank is the normal case* — the reading of B6.4 that
             a one-slot session's slot *is created implicitly and the author
             never sees the concept*, so most slots are read by their date.
             The author does see the concept: the slot has its own row, its own
             pencil and its own panel, and a list of sittings where the only
             thing telling them apart is a date is a list that cannot be talked
             about. 🚩 NO AUTO-NAME COMES WITH IT, unlike the session's *Session
             (N)*: the call asked for the field to be required, not for the
             builder to answer it. The placeholder still says what the field is
             for; it is now a hint rather than a promise about blank. */''}
        ${F.field('Slot name', 'slotName',
          textInput('slotName', slot.name, 'Day 1 — Foundations', { maxlength: 200 }), {
          wide: true,
          required: true,
          info: 'Names this sitting. On a multi-day batch it says what the day covers — “Day 1 — Foundations” — and it is what the slot is called wherever a date alone would not be enough.' })}
        ${F.field('Slot description', 'slotDescription',
          F.textarea('slotDescription', slot.description, {
            rows: 3,
            placeholder: 'Shown on this time slot only',
            ariaLabel: 'Slot description',
          }), {
          wide: true,
          info: 'What happens in this sitting specifically. Distinct from the session description, which is common to every slot in the batch.' })}
      </div>` },

      /* 🚩 ONE DATE AND TWO TIMES, NOT TWO DATETIMES (owner call 2026-11-10:
         *"for when - have only a date picker and from and to time picker"*).
         ---------------------------------------------------------------------
         `datetime-local` asked for the day twice and let the two answers
         disagree — a slot is one sitting on one day, and a control that can
         express *starts Tuesday, ends Friday* is a control offering a state the
         model has no word for. Three fields say the same thing and cannot.
         🚩 THE STORAGE IS UNCHANGED. `slot.start` / `slot.end` are still local
         wall-clock `YYYY-MM-DDTHH:mm` — `sessionState`, `firstSlotDate`, the
         slot sort, EC-16 and the seed all read them — and the writer composes
         the three controls back into that pair. This is a change of CONTROL,
         not of record.
         🚩 AND THE SECTION STATES ITS ZONE. A time input shows 09:30 and has
         nowhere to say *in which zone*; the seed has carried `timezone` on every
         session since it was written and nothing read it. `note` is `GLB-26`'s
         new section sub-line. */
      /* 🚩 WHEN COMES BEFORE DELIVERY (owner call 2026-11-25: *"move when above
         the delivery section"*) — the day and hours are what an author has in
         hand first; the room or link follows from them. */
      /* 🚩 THE ZONE IS A FIELD NOW, NOT A SUB-LINE (2026-11-23, the owner's
         reference). *Times are in Asia/Kolkata* stated the session's zone and
         offered no way to change it; a slot is where a time is typed, so the
         zone it is read in sits first in the same section and belongs to the
         slot. 🚩 AND THE DURATION ROW IS GONE — the reference has none, and
         both ends it was derived from are on screen directly above it. */
      { key: 'when', label: 'When', bare: true, render: () => `
      <div class="cb-settings">
        ${/* TIMEZONE — `GLB-23`'s searchable single-select over the runtime's
             own IANA list (`Intl.supportedValuesOf`), so no zone is invented
             here and none is missing. Half width, like the date under it. */''}
        ${F.field('Timezone', 'slotTimezone', timezoneSelect(slot.timezone || (sess && sess.timezone)), {
          required: true,
          half: true,
          info: 'The zone the date and times below are read in. Starts at the session’s zone; a learner sees the slot converted to their own.' })}
        ${/* 🚩 DATE AND TIME SHARE ONE ROW (owner call 2026-11-25: *"keep time
             zone in one row and date and time in one row to make it compact"*).
             `.iev-when-row` is a two-track grid inside the single-column form:
             the date takes half (lined up under Timezone), the From → To pair the other half. The pair drops
             its From/To legends here (`legends: false`, `GLB-26`) so both
             fields are label-over-control and their inputs share one baseline;
             the arrow carries the range and each leg keeps its aria-label. */''}
        <div class="iev-when-row">
          ${F.field('Date', 'slotDate', dateInput('slotDate', slot.date || datePart(slot.start) || datePart(slot.end)), { required: true })}
          ${F.field('Time', 'slotFrom',
            F.dateRange(['slotFrom', 'slotTo'], [timePart(slot.start), timePart(slot.end)], { type: 'time', legends: false }),
            { required: true })}
        </div>
      </div>` },

      /* 🚩 WHERE IS NOT A SECTION ANY MORE (owner call 2026-11-10: *"move this
         field to the delivery section and switch based on the option selected,
         we dont need a separate section for this"*).
         ---------------------------------------------------------------------
         A *Where* heading over one field that is EITHER a room OR a link was a
         section whose whole content was decided by a radio in the section
         above it — the reader had to look up to know what they were being
         asked. Venue and Join link are the second half of the modality answer,
         not a separate question, so they sit under it and swap with it.
         🚩 THE OTHER MODALITY'S VALUE IS STILL CLEARED on the switch (see
         `setField`), which is B6.4's rule and the reason a session cannot end
         up holding a room and a Zoom link at once. Moving the control changes
         where it is drawn, not what switching does. */
      { key: 'delivery', label: 'Delivery', bare: true, render: () => `
      <div class="cb-settings">
        ${/* 🚩 THE MODALITY RADIO IS BACK, AND EACH ANSWER HAS ITS OWN FORM
             (owner call 2026-11-26: *"lets bring back the online offline radio
             button. For offline, the venue will be mandatory with enable online
             meeting toggle and work as it is now. for online keep the ms meeting
             checkbox by default with meeting link field and venue field below it
             as non mandatory"*). Supersedes the same day's toggle-only form.
             ---------------------------------------------------------------
             · IN PERSON — Venue (required), then *Enable online meeting*
               (`slot.onlineMeeting`); on, the Teams checkbox and Meeting link
               appear beneath it, exactly as before.
             · ONLINE — the Teams checkbox (ticked by default) and Meeting link
               first, then Venue, OPTIONAL.
             `slot.modality` is the radio again, so the table's Mode column and
             the card read what the admin chose; a hybrid in-person slot is
             `in_person` + `onlineMeeting`. */''}
        ${F.field('Mode', 'modality', F.radioGroup('modality', [
            ['in_person', 'In person'],
            ['online', 'Online'],
          ], online ? 'online' : 'in_person', { inline: true }), {
          wide: true,
          info: 'Set per slot, so one session can mix a classroom day and an online follow-up.' })}

        ${online ? `${meetingHtml(slot)}${venueHtml(slot, false)}` : `${venueHtml(slot, true)}
        ${F.toggle('onlineMeeting', 'Enable online meeting', '', !!slot.onlineMeeting, {
            wide: true,
            info: 'Adds a meeting link to an in-person slot, for people joining remotely.' })}
        ${slot.onlineMeeting ? meetingHtml(slot) : ''}`}
      </div>

      ${/* 🚩 THE ROOM-vs-SESSION CAPACITY NOTE IS DELETED WITH THE PICKER
           (2026-11-11). It read *This room seats 20 and the session is capped at
           40* — the one thing a slot could say about the session around it, and
           it was true only because the picked value WAS a record with a
           `capacity` on it. A typed string has no seats.
           🚩 DELETED, NOT MATCHED BACK. Looking the text up against
           `LMS_ROOMS[].name` would put the warning back for the six seeded
           rooms and silently withhold it for every other venue — a check that
           fires on some records and not others, with nothing on screen saying
           which, is worse than no check. B6 still flags the reverse case on
           `ILT-01`. Recorded in §12 as part of the room-register gap, because
           it is that register, not this control, that has to come back first. */''}` },

      /* INSTRUCTORS — MOVED HERE FROM THE SESSION (owner call 2026-11-23:
         *"We have to move the instructors to time slot level instead of
         session level"*). A two-day batch can have a different trainer each
         day, which the session-level field could not say.
         `GLB-50`, the same multi-select search the session used, scoped to
         this slot. The session's own list is DERIVED from these
         (`syncInstructors`), so nothing else on the page changes shape. */
      { key: 'instructors', label: 'Instructors', bare: true, render: () => `
      <div class="cb-settings">
        ${window.LMSPeopleSearch ? LMSPeopleSearch.html({
          scope: `slot:${slot.id}`,
          key: 'instructors',
          label: 'Instructors',
          ids: slot.instructorIds || [],
          people: INSTRUCTORS(),
          required: true,
          wide: true,
          lead: 'Lead',
          placeholder: 'Search employees and trainers…',
          ariaLabel: 'Instructors',
          noHit: 'No active employee or trainer matches that name.',
          info: 'Active employees and trainers who run this time slot. One or more; the first listed is the lead, and is who resolves when an assessment’s evaluator is set to ILT session instructor.',
        }) : ''}
      </div>` },

    ];
    /* ONE COLUMN here too (owner call 2026-09-09: *"we don't need a 2 column
       layout for this as well"*). Five fields across three categories — the same
       reason the event panel is single. Only the SESSION panel keeps two, and
       only because it has twenty. No nav either (owner call), for the reason the
       event panel has none. */
    /* `GLB-26` paints `has-error` and the message from its configured hook;
       pointed here for the length of one render and put back, exactly as the
       session panel does it — two settings surfaces can be alive on a page at
       once (`CRS-03` hosts its own form and this builder's panels). */
    const changes = sessionChanges(sess);
    const prev = F.configure({ error: k => err[k] || null, badge: k => prevBadge(changes, k, slot.id) });
    const page = settingsPage(SECTIONS, { columns: 1, nav: 'none' });
    F.configure({ error: prev.error, badge: prev.badge });
    /* ABOVE the form, inside the scroller, so it scrolls away once read rather
       than pinning a list of complaints over the fields being fixed. */
    /* Section ids carry the slot's id: several forms share the panel now, and
       a duplicated `id` is how a label or a scroll lands on the wrong one. */
    /* No banner of its own: the session panel's banner reports every fold
       (`sessionBannerHtml`, 2026-11-25) — one error framework per panel. */
    return page.replace(/id="set-/g, `id="set-${slot.id}-`);
  }

  const SLOT_TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>';
  /* `DOM-160`'s duplicate glyph (`lms-page-composer.js` `dup`), at this row's 16. */
  const SLOT_COPY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>';
  const SLOT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* The fold head's second line: the day and the hours, or what is missing. */
  function slotAccMeta(slot) {
    const day = slot.date || datePart(slot.start) || '';
    const [y, m, d] = day.split('-');
    const dayTxt = day ? `${Number(d)} ${SLOT_MONTHS[Number(m) - 1]} ${y}` : 'No date yet';
    const from = timePart(slot.start), to = timePart(slot.end);
    return from && to ? `${dayTxt} · ${from} – ${to}` : dayTxt;
  }

  /* THE TIME SLOTS SECTION of the session panel: every slot as a fold
     (committed first, in start order, then the new ones). */
  function slotsSectionHtml(sess) {
    const drafts = state.slotDrafts || [];
    const list = (sess.slots || []).slice()
      .sort((x, y) => String(x.start || '\uffff').localeCompare(String(y.start || '\uffff')))
      .concat(drafts);
    const open = state.slotOpen || new Set();
    const folds = list.map((slot, i) => {
      const isNew = drafts.includes(slot);
      const on = open.has(slot.id);
      const nErr = slot.tried ? Object.keys(slotErrors(slot)).length : 0;
      const title = String(slot.name || '').trim() || (isNew ? 'New time slot' : `Time slot ${i + 1}`);
      return `
        <section class="iev-slotacc${on ? '' : ' is-collapsed'}${nErr ? ' has-error' : ''}"
                 data-iev-slotacc="${esc(slot.id)}" data-iev-slotform="${esc(slot.id)}">
          <div class="iev-slotacc__head" data-iev-act="slot-acc" data-iev-id="${esc(slot.id)}">
            <button class="lms-acc-chev" type="button" data-iev-act="slot-acc" data-iev-id="${esc(slot.id)}"
                    aria-expanded="${on}" aria-label="${on ? 'Collapse' : 'Expand'} ${esc(title)}">${ICONS.chevron}</button>
            <span class="iev-slotacc__text">
              <span class="iev-slotacc__title">${esc(title)}</span>
              <span class="iev-slotacc__meta">${nErr
                ? `<span class="iev-slotacc__err">${nErr} ${nErr === 1 ? 'field needs' : 'fields need'} attention</span>`
                : esc(slotAccMeta(slot))}</span>
            </span>
            ${/* DELETE AND CLONE ON THE HEAD, NO KEBAB (owner call 2026-11-26:
                 *"keep delete and clone outside itself. delete on left and clone
                 (copy icon) on right, show delete icon only on hover of card and
                 have a confirmation popup on deletion"*) — reverting the kebab
                 the same call-day put here. Both tertiary. Delete is hidden
                 until the fold is hovered or holds focus (`.iev-slotacc__del`
                 in CSS): it keeps its box, so Clone never shifts; and
                 `:focus-within` keeps it reachable by keyboard. Delete still
                 asks first (`confirmSlotDelete`, `GLB-19`). */''}
            <button class="sds-btn-icon sds-btn-icon--danger iev-slotacc__del" type="button" data-iev-act="slot-del" data-iev-id="${esc(slot.id)}"
                    aria-label="Delete ${esc(title)}" data-tooltip="Delete slot">${SLOT_TRASH}</button>
            <button class="sds-btn-icon" type="button" data-iev-act="slot-clone" data-iev-id="${esc(slot.id)}"
                    aria-label="Clone ${esc(title)}" data-tooltip="Clone slot">${SLOT_COPY}</button>
          </div>
          ${on ? `<div class="iev-slotacc__body">${slotFormHtml(sess, slot)}</div>` : ''}
        </section>`;
    }).join('');
    return `
      <div class="iev-slots-sec">
        ${list.length ? `<div class="iev-slotaccs">${folds}</div>`
          : '<p class="iev-slots-none">No time slots yet — a session needs at least 1 before it can be published. Use <strong>+ Time slot</strong> below.</p>'}
      </div>`;
  }

  /* ---- Field primitives this page adds -----------------------------------
     `GLB-26` has no text, number or date-time input — `CRS-03` reads those from
     its own `state` through page-local renderers. Three one-liners here rather
     than a fourth dialect, and 🚩 they are the next thing to move INTO `GLB-26`
     when a third settings surface needs them. */

  /* `o.maxlength` — the sheet caps Session Name at 200. Enforced on the ELEMENT
     as well as on the write, because a paste is not a keystroke and the browser
     is the only thing that sees one before it lands. */
  const textInput = (key, value, ph, o) => {
    const c = o || {};
    return `<input class="sds-input" type="text" data-cb-field="${esc(key)}" value="${esc(value || '')}"
            placeholder="${esc(ph || '')}" autocomplete="off"
            ${c.maxlength ? `maxlength="${c.maxlength}"` : ''}${c.disabled ? ' disabled' : ''}>`;
  };

  /* 🚩 *ADD MS TEAMS LINK* (owner call 2026-11-25: *"below the join link, have
     a checkbox to say 'add ms teams link' checked by default, if unchecked,
     activate the link field"*). Ticked, the slot's meeting is a Teams one the
     product creates, so there is nothing to paste and the field is disabled;
     unticked, the field is the author's to fill. A slot that predates the
     flag and already HAS a pasted link reads as unticked, so a seeded link is
     never silently replaced. How and when the Teams meeting is actually
     created is integration work — §12.273. */
  const teamsOn = slot => (slot.autoTeams != null ? !!slot.autoTeams : !slot.link);

  /* `GLB-26`'s own, so the width and the spinner treatment match every other
     settings surface. `value` is normalised because the component prints it
     straight in and `null` would render the word.
     🚩 `o` CARRIES THE SHEET'S RANGES (2026-11-10). They were all `min: 0` with
     no ceiling, which let 0 seats and a 4000-hour offer window into fields the
     sheet bounds at 1-and-up and 1-to-168. The browser's own clamp is not the
     validation — `sessionErrors` is — but a spinner that will not step below 1
     is the cheapest half of it. */
  const numInput = (key, value, disabled, o) => {
    const c = o || {};
    return F.number(key, value == null ? '' : value, {
      min: c.min == null ? 0 : c.min,
      max: c.max,
      disabled: !!disabled,
    });
  };

  const dtInput = (key, value) =>
    `<input class="sds-input" type="datetime-local" data-cb-field="${esc(key)}"
            value="${esc(value || '')}">`;

  /* A DATE, with no time (2026-11-10, the Registration Deadline). The rule is
     *23:59 on the chosen date in the learner's own Company time zone*, so a time
     control would be asking for an answer the model does not keep and implying
     a time zone it does not use. `max` is the first slot's date, so the picker
     itself refuses the out-of-range day (EC-15) rather than only the save. */
  const dateInput = (key, value, o) => {
    const c = o || {};
    return `<input class="sds-input" type="date" data-cb-field="${esc(key)}"
            value="${esc(value || '')}" ${c.max ? `max="${esc(c.max)}"` : ''}>`;
  };

  /* A TIME, with no date (2026-11-10). Paired with `dateInput` it replaces the
     `datetime-local` the slot's start and end used to be — see the *When*
     section for why one date and two times is the honest shape. */
  const timeInput = (key, value) =>
    `<input class="sds-input" type="time" data-cb-field="${esc(key)}"
            value="${esc(value || '')}">`;

  /* THE TWO HALVES OF A STORED INSTANT. `slot.start` is local wall-clock
     `YYYY-MM-DDTHH:mm`, so the split is positional and needs no Date — which is
     the point: parsing it would re-introduce the browser's own zone into a value
     that is deliberately not in one. */
  const datePart = v => (v ? String(v).slice(0, 10) : '');
  const timePart = v => (v ? String(v).slice(11, 16) : '');

  /* THE SLOT'S TIMEZONE CONTROL (2026-11-23). Replaced `timezoneNote`, the
     sub-line that stated the session's zone under *When*.
     🚩 THE LIST IS THE RUNTIME'S. `Intl.supportedValuesOf('timeZone')` is the
     IANA set the browser knows, so the preview neither invents a short list
     nor drops a zone a tenant runs in; the offset beside each name is DERIVED
     (`shortOffset`), so it stays right across DST. Built once and cached —
     four hundred formatters per repaint would be felt on every keystroke.
     🚩 A ZONE THE RUNTIME DOES NOT LIST (an old seed value) is added rather
     than shown as blank: the record holds it, so the control has to say it. */
  let TZ_OPTIONS = null;
  function tzLabel(tz) {
    try {
      const off = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' })
        .formatToParts(NOW()).find(p => p.type === 'timeZoneName');
      return off ? `${tz} (${off.value})` : tz;
    } catch (e) { return tz; }
  }
  function timezoneSelect(value) {
    if (!TZ_OPTIONS) {
      let ids = [];
      try { ids = Intl.supportedValuesOf('timeZone'); } catch (e) { ids = []; }
      TZ_OPTIONS = ids.map(tz => ({ value: tz, label: tzLabel(tz) }));
    }
    const v = value || ILT_DEFAULTS().timezone || 'Asia/Kolkata';
    const opts = TZ_OPTIONS.some(o => o.value === v) ? TZ_OPTIONS : [{ value: v, label: tzLabel(v) }].concat(TZ_OPTIONS);
    return LMSDropdown.html({
      options: opts,
      value: v,
      search: true,
      placeholder: false,
      noMatch: 'No timezone matches',
      attrs: 'data-iev-slottz',
    });
  }

  /* No padlock (owner call 2026-10-27, applied across every derived field).
     Text where the row's neighbours are inputs already says the value is not
     being asked for; the glyph only repeated it. */
  const readOnly = v => `<p class="cb-readonly">${esc(v)}</p>`;

  /* ---- Writing a panel field back to its record --------------------------
     One router, because the three panels write to three different records and
     the FIELD does not know which — the open panel does. */
  function setField(key, value) {
    const p = state.panel;
    if (!p) { return; }

    if (p.level === 'event') {
      if (key === 'name') { state.name = value; notify(); }
      /* 🚩 NO `code` BRANCH (2026-11-10). The LO code is system-issued and the
         panel states it read-only; a writer for it would be a way to change a
         value the UI says cannot change. */
      else if (key === 'description') { state.description = value; }
      else if (key === 'provider') { state.provider = value || null; }
      touch(); render(); return;
    }

    /* A SLOT'S FIELD IN THE SESSION PANEL (2026-11-25, the merge) goes to the
       slot branch below — the keys are the slot form's own, so they cannot be
       mistaken for a session field. */
    const SLOT_KEYS = ['slotName', 'slotDescription', 'modality', 'onlineMeeting', 'venueRef', 'link', 'autoTeams',
      'slotTimezone', 'slotDate', 'slotFrom', 'slotTo', 'start', 'end'];
    const slotField = p.level === 'slot' || (p.level === 'session' && SLOT_KEYS.includes(key) && !!panelSlot());

    if (p.level === 'session' && !slotField) {
      const sess = sessionById(p.id);
      if (!sess) { return; }
      const NUM = { capacity: 1, minRegistration: 1, offerWindowHours: 1, attendanceSlots: 1 };
      /* 200 ON THE WRITE AS WELL AS ON THE ELEMENT. `maxlength` stops typing and
         stops a paste in the browsers that honour it; this is what stops a value
         arriving any other way from being stored over the cap. */
      if (key === 'sname') { sess.name = String(value).slice(0, 200); }
      /* 🚩 NO `scode` BRANCH (2026-11-10). The Session Code is the system number
         now and the panel states it read-only — the editable tenant string the
         sheet replaced it with is gone from the form, so a writer for it would
         be a way to change a value nothing asks for. */
      else if (key === 'sdescription') { sess.description = value; }
      else if (key === 'fullBehaviour') {
        /* 🚩 NOTHING IS RESET ANY MORE (owner sheet 2026-11-10, both waitlist
           rows: *"the value is kept when the behaviour changes away and back"*).
           This used to force `autoManageWaitlist` true on Waitlist and false on
           everything else, on B6.3's *greyed AND reset* — so an admin who looked
           at Approval-to-exceed and came back found their own answer rewritten.
           The two fields are HIDDEN off Waitlist now, which is the sheet's word,
           and a hidden value that is never read is not a value that leaks. */
        sess.fullBehaviour = value;
      }
      else if (key === 'feedbackForm') { sess.feedbackForm = value || null; }
      else if (key === 'attendanceMethod') { sess.attendanceMethod = value || 'manual'; }
      else if (key === 'attendanceRule') { sess.attendanceRule = value === 'custom' ? 'custom' : 'all'; }
      else if (key === 'registrationDeadline') { sess.registrationDeadline = value || null; }
      else if (NUM[key]) { sess[key] = value === '' ? null : Number(value); }
      touch(); render(); renderPanel(); return;
    }

    if (slotField) {
      const slot = panelSlot();
      if (!slot) { return; }
      /* *Enable online meeting* (2026-11-26). On: Teams is ticked by default
         (the owner's words) and any pasted link starts clean. Off: the link
         goes. The venue is kept either way — it is on screen either way. */
      if (key === 'onlineMeeting') {
        /* In person only (2026-11-26): the hybrid switch. On, Teams is ticked
           by default and a pasted link starts clean; off, the link goes. */
        slot.onlineMeeting = !!value;
        slot.link = null;
        if (value) { slot.autoTeams = true; }
      }
      else if (key === 'modality') {
        slot.modality = value;
        /* 2026-11-26: the venue is on screen in both modes now, so it is KEPT.
           Online starts with Teams ticked; the in-person meeting switch goes
           off (online already carries the meeting). */
        if (value === 'online') { if (slot.autoTeams == null) { slot.autoTeams = true; } slot.onlineMeeting = false; }
        else { slot.link = slot.onlineMeeting ? slot.link : null; }
      }
      else if (key === 'slotName') { slot.name = String(value).slice(0, 200); }
      else if (key === 'slotDescription') { slot.description = value; }
      else if (key === 'venueRef') { slot.venueRef = String(value || '').slice(0, 200); }
      else if (key === 'link') { slot.link = value; }
      /* Ticking hands the link back to Teams, so a pasted one is cleared — the
         same rule as the modality switch: a hidden value must not read back. */
      else if (key === 'autoTeams') { slot.autoTeams = !!value; if (slot.autoTeams) { slot.link = null; } }
      else if (key === 'slotTimezone') { slot.timezone = value || null; }
      /* THE THREE CONTROLS, COMPOSED BACK INTO `start` / `end` (2026-11-10).
         Whichever of the three moved, the other two are read off the record as
         it stands, so there is one place that knows the shape of a stored
         instant and it is `datePart`/`timePart` above.
         🚩 A HALF-ANSWER STORES NULL rather than a malformed string: no date, or
         no time on that end, and that end is simply not set — which is exactly
         what the row's *no date* block and `sessionGaps` already read. */
      else if (key === 'slotDate' || key === 'slotFrom' || key === 'slotTo') {
        const cur = {
          /* `slot.date` first: on a half-filled form it is the only place the
             day survives. The two instants are the fallback for a record
             written before this field existed. */
          date: slot.date || datePart(slot.start) || datePart(slot.end),
          from: timePart(slot.start),
          to: timePart(slot.end),
        };
        if (key === 'slotDate') { cur.date = value || ''; }
        if (key === 'slotFrom') { cur.from = value || ''; }
        if (key === 'slotTo') { cur.to = value || ''; }
        const nextStart = (cur.date && cur.from) ? `${cur.date}T${cur.from}` : null;
        /* EC-16, re-applied here because the start is now composed rather than
           typed — the same rule, at the one place a start can change. */
        if (nextStart) {
          const owner = sessionById(slotOwnerId());
          const dl = owner && owner.registrationDeadline;
          if (dl && cur.date < dl) {
            LMSToast.error(`This slot starts before the registration deadline of ${dl}. Move the deadline first, or start the slot on or after it.`);
            renderPanel();
            return;
          }
        }
        slot.date = cur.date;
        slot.start = nextStart;
        slot.end = (cur.date && cur.to) ? `${cur.date}T${cur.to}` : null;
      }
      else if (key === 'start' || key === 'end') {
        /* EC-16 (owner sheet 2026-11-10, field 9): *"When a time slot is saved
           with a Start date earlier than the Registration Deadline date, the
           slot save is blocked with a validation error."* Blocked at the SLOT,
           not at the deadline, because the deadline was set first and is the
           thing the batch has already told its learners.
           🚩 The comparison is by DATE. The deadline closes at 23:59 on its day,
           so a slot starting later that same day is legal and only an earlier
           DAY is not. */
        if (key === 'start' && value) {
          const owner = sessionById(slotOwnerId());
          const dl = owner && owner.registrationDeadline;
          if (dl && String(value).slice(0, 10) < dl) {
            LMSToast.error(`This slot starts before the registration deadline of ${dl}. Move the deadline first, or start the slot on or after it.`);
            renderPanel();
            return;
          }
        }
        slot[key] = value || null;
      }
      touch(); render(); renderPanel(); return;
    }
  }

  /* =============================================================================
     THE LEARNER'S VIEW — `ILT-02` preview
     -----------------------------------------------------------------------------
     Owner call 2026-09-09: *"a panel with the event preview where the details are
     shown, and every session will have a register button."*

     B6.1 is the whole design of this screen: the sessions under one event are
     ALTERNATES, so a learner reads the offering once and then chooses ONE batch.
     That is why the event's name, description and provider are stated at the top
     and the batches are a list of choices under it, each with its own button —
     not a page per session.

     WHAT A LEARNER CAN SEE, and why each rule is here rather than invented:
       · a DRAFT batch is not offered — B6 publishes sessions one at a time, and
         a learner seeing an unpublished date would register for something the
         admin has not finished;
       · a CANCELLED batch is not offered;
       · `auto_hide` means exactly that once it is full (B6.3's four behaviours);
       · past the registration deadline the button is closed, with the date;
       · full is not one state but three, and the button says which: Waitlist →
         *Join the waitlist*, Show as full → disabled, Auto-hide → the row is
         gone. (*Approval to exceed* → *Request a seat* retired 2026-12-03.)

     NOTHING HERE WRITES. Register reports that it is a preview — the admin is
     looking at their own event, and an admin who registers themselves by
     clicking the thing they were asked to check is a bug, not a feature.
     🚩 Real registration is the learner app's, and the roster it writes to is
     `ILT-03`.
     ========================================================================== */

  const previewOpen = () => el.pv.classList.contains('is-open');

  /* The batches a learner is offered, in the order they run. Undated last: a
     session with no date cannot be chosen by when, and it sorts nowhere. */
  function learnerSessions() {
    return state.sessions
      .filter(sess => sess.published && !sess.cancelled)
      .filter(sess => !(sessionFull(sess) && sess.fullBehaviour === 'auto_hide'))
      .slice()
      .sort((a, b) => {
        const x = sessionStart(a), y = sessionStart(b);
        if (!x && !y) { return 0; }
        if (!x) { return 1; }
        if (!y) { return -1; }
        return new Date(x) - new Date(y);
      });
  }


  function previewHtml() {
    const list = learnerSessions();
    const hidden = state.sessions.length - list.length;

    return `
      <div class="ap-intro iev-pv">
        ${eventIntroHtml(state, { sessions: list })}

        <h2 class="iev-pv__choose">Choose a session${LMSSettingsFields.infoDot
          ? LMSSettingsFields.infoDot('A learner registers for ONE of these. Registering enrols them in the course.')
          : ''}</h2>

        ${/* 🚩 NOT `list.map(sessionChoiceHtml)` any more — the card took a second
             argument on 2026-11-11 and `map` would hand it the INDEX, which is a
             number where it now expects an options object. Harmless today
             (`0..n.mode` is undefined, so it draws the learner card) and one
             added option away from a bug nobody would look for here. */''}
        ${list.length ? `<div class="iev-pv__list">${list.map(x => sessionChoiceHtml(x)).join('')}</div>` : `
          <div class="iev-pv__empty">${LMSEmptyState.html({
            illus: 'search',
            title: 'Nothing to register for yet',
            body: 'Sessions appear here once they are published. Publish one from its own row.',
          })}</div>`}

        ${hidden > 0 && list.length ? `
          <p class="iev-pv__note">${hidden} session${hidden === 1 ? ' is' : 's are'} not shown —
             draft, cancelled, or hidden because it is full.</p>` : ''}
      </div>`;
  }


  function openPreview() {
    el.pvTitle.textContent = state.name.trim() || 'New Event';
    el.pvBody.innerHTML = previewHtml();
    el.pvBack.classList.add('is-open');
    el.pv.classList.add('is-open');
    el.pv.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => el.pvClose.focus());
  }

  function closePreview() {
    el.pvBack.classList.remove('is-open');
    el.pv.classList.remove('is-open');
    el.pv.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    /* A host that mounted this ONLY to show the preview — `ILT-01`'s row eye —
       has nothing left to do once it closes, and an instance left behind keeps
       its panels in the body and its listeners on `document`. */
    if (cfg.onPreviewClose) { cfg.onPreviewClose(); }
  }

  /* ---- Events ------------------------------------------------------------- */

  const card = () => hostEl;

  /* DELEGATED, BUT ONLY OVER THIS INSTANCE. The builder can be mounted twice on
     one page (a course pane and, later, anything else), and a listener on
     `document` that answers for every instance would write the last-mounted
     record from the first one's buttons. `owns()` is the guard; menus are not
     covered by it because `DOM-99` reports its picks through a callback rather
     than through the DOM. */
  on('click', e => {
    const t = e.target;

    /* The settings nav. Lit before the scroll rather than after it, so the click
       is acknowledged immediately; `bindScrollspy` confirms it when the scroll
       lands. Same handler `ASM-02.B` uses. */
    const navItem = t.closest('[data-cb-subtab]');
    if (navItem) {
      const host = el.sideBody;
      state.settingsTab = navItem.dataset.cbSubtab;
      host.querySelectorAll('[data-cb-subtab]').forEach(b => {
        const on = b === navItem;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-current', String(on));
      });
      LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'),
        host.querySelector(`#set-${CSS.escape(navItem.dataset.cbSubtab)}`));
      return;
    }

    /* THE SESSION FOLD (2026-11-23). The chevron is the control; the head's
       EMPTY space toggles too, which is what `CRS-10`'s whole-head button
       gives there — anything interactive on the head (edit, kebab, the
       instructor hover card) is left to do its own job. Patched in place, not
       `render()`, so the scroll position and every other card stay put. */
    const foldHead = t.closest('.iev-sess__head');
    const foldBtn = t.closest('[data-iev-act="sess-fold"]');
    if (foldBtn || (foldHead && !t.closest('button, a, input, [tabindex], [data-hover-card]'))) {
      const sec = t.closest('.iev-sess');
      const sid = sec && sec.dataset.ievSess;
      if (sid) {
        const open = !!state.closedSessions[sid];
        if (open) { delete state.closedSessions[sid]; } else { state.closedSessions[sid] = true; }
        sec.classList.toggle('is-collapsed', !open);
        /* Keep the head's *Expand all* switch honest — this fold is patched in
           place, so nothing else would repaint it. */
        const all = hostEl.querySelector('.sds-toggle[data-iev-act="sess-expand-all"]');
        if (all) { all.setAttribute('aria-checked', String(state.sessions.every(x => !state.closedSessions[x.id]))); }
        const btn = sec.querySelector('[data-iev-act="sess-fold"]');
        if (btn) {
          btn.setAttribute('aria-expanded', String(open));
          const nm = (sessionById(sid) || {}).name || 'this session';
          btn.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} time slots in ${nm}`);
        }
        return;
      }
    }

    /* The page's own actions. */
    const act = t.closest('[data-iev-act]');
    if (act && cfg.libraryRef && LOCKED_ACTS.has(act.dataset.ievAct)) { return; }
    if (act) {
      const key = act.dataset.ievAct;
      const id = act.dataset.ievId;
      const sid = act.dataset.ievSid;

      /* A PREVIEW REGISTERS NOBODY. The admin is looking at their own event;
         the button is here so they can see it, not press it into effect. */
      if (key === 'pv-register') {
        const sess = sessionById(id);
        LMSToast.show(`Preview only — nobody was registered for “${(sess && sess.name) || 'this session'}”.`);
        return;
      }
      if (key === 'add-session') { addSession(); return; }
      if (key === 'revert-field') {
        revertField(sessionById(state.panel && state.panel.id), act.dataset.ievKey, act.dataset.ievSlot || null);
        return;
      }
      /* 2026-11-23 — the Sessions list's views, filter and table rows. */
      if (key === 'view-cards' || key === 'view-table') { setSessView(key === 'view-table' ? 'table' : 'cards'); return; }
      if (key === 'filter-open') { fltPanel.open(); return; }
      if (key === 'filters-clear') { state.sessFilters = emptySessFilters(); state.sessQuery = ''; render(); return; }
      if (key === 'find-clear') {
        state.sessQuery = ''; render();
        const box = document.getElementById('ievSessFind');
        if (box) { box.focus({ preventScroll: true }); }
        return;
      }
      if (key === 'row-expand') {
        if (state.tableClosed[id]) { delete state.tableClosed[id]; } else { state.tableClosed[id] = true; }
        render(); return;
      }
      if (key === 'rows-expand-all') {
        const exp = visibleSessions().filter(x => slotsWithRemoved(x).length);
        const allOpen = exp.every(x => !state.tableClosed[x.id]);
        exp.forEach(x => { if (allOpen) { state.tableClosed[x.id] = true; } else { delete state.tableClosed[x.id]; } });
        render(); return;
      }
      /* The approver's check and cross (2026-12-29); the host owns the popups. */
      if (key === 'review-approve' || key === 'review-reject') { cfg.onReviewSession(id, key.slice(7)); return; }
      if (key === 'add-slot') { addSlot(id); return; }
      /* The slot accordion (2026-11-25). */
      if (key === 'slot-add-another') { if (state.panel) { addSlot(slotOwnerId()); } return; }
      if (key === 'slot-acc') { toggleSlotAcc(id); return; }
      if (key === 'slot-del') { confirmSlotDelete(id); return; }
      if (key === 'slot-clone') { cloneSlotInPanel(id); return; }
      if (key === 'slots-expand-all') { toggleAllSlots(); return; }
      if (key === 'sess-expand-all') {
        const allOpen = state.sessions.every(x => !state.closedSessions[x.id]);
        if (allOpen) { state.sessions.forEach(x => { state.closedSessions[x.id] = true; }); }
        else { state.closedSessions = {}; }
        render();
        return;
      }

      if (key === 'new-sess-note-x') { state.newSessionNote = null; renderPanel(); return; }
      if (key === 'draft-cancel') { closePanel(); return; }
      if (key === 'draft-session-add') { commitDraftSession(); return; }
      if (key === 'draft-session-cancel') { closePanel(); return; }
      if (key === 'sess-save') { saveSession(); return; }

      /* Cancel is just `closePanel` — the restore lives there, because the X,
         the backdrop and Escape have to do the same thing these buttons do. */
      if (key === 'sess-cancel' || key === 'slot-cancel') { closePanel(); return; }
      if (key === 'event-settings') { togglePanel({ level: 'event' }); return; }
      /* THE CARD'S *Attach files* — the same panel, holding only its Materials
         section. See `eventSettingsHtml` for why this is a focused panel rather
         than the full one scrolled to a section. `only` is part of the spec, so
         `togglePanel`'s same-panel test sees a resources panel and an event panel
         as different things: pressing Attach files while the gear's panel is open
         swaps to Resources instead of closing it. */
      if (key === 'event-resources') {
        togglePanel({ level: 'event', only: 'materials', title: 'Resources' });
        return;
      }
      /* Straight to the field that sets it, not just to the panel — a settings
         drawer opened at the top is a second search for the thing you clicked.
         Deferred a frame: the panel's body does not exist until it has painted. */
      /* `goto-event` is the general form and `goto-provider` the name it was
         born with — the split rail had a second pencil (the event code) and a
         third would have been a third branch. That shell is gone; the general
         form is kept, because the next pencil is a `data-iev-key` and not a
         fourth branch. `data-iev-key` names the field,
         exactly as `goto-session` did one level down until 2026-11-10, when the
         session's fact pencils were removed and took it with them. */
      if (key === 'goto-provider' || key === 'goto-event') {
        const wantKey = act.dataset.ievKey || 'provider';
        if (!(state.panel && state.panel.level === 'event')) { togglePanel({ level: 'event' }); }
        requestAnimationFrame(() => {
          const host = el.sideBody;
          /* A FIELD first, then a SECTION (2026-09-24). `data-cb-key` is on a
             field row, which is what every caller wanted until the card's
             *Attach files* asked for Materials — and Materials is a `bare`
             SECTION holding `GLB-38`, not a field, so the field lookup found
             nothing and the button opened the panel at the top. `GLB-26` gives
             every section an `id` of `set-<key>`, so the fallback costs one
             selector and makes `goto-event` work for either. */
          const row = host.querySelector(`[data-cb-key="${wantKey}"]`)
                   || host.querySelector(`#set-${wantKey}`);
          if (!row) { return; }
          /* `GLB-26`'s own scroll, not `scrollIntoView`: the scroller is
             `.cb-settings-page` now, and `scrollIntoView` would scroll whichever
             ancestor it decided on — including the page behind the panel. */
          LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'), row);
          row.classList.remove('is-flash');
          void row.offsetWidth;
          row.classList.add('is-flash');
          const ctl = row.querySelector('button, input, select');
          if (ctl) { ctl.focus({ preventScroll: true }); }
        });
        return;
      }
      /* 🚩 `goto-session` IS RETIRED (2026-11-10). It opened this session's panel
         and flashed the field a fact's pencil named; both pencils went with the
         owner's call to take inline edits off capacity and instructor, so
         nothing emits the key. Deleted rather than kept warm — the EVENT level's
         `goto-event` stays and is still live, so the pattern is not lost, and a
         handler for a hook nothing sends is a handler nobody tests. */
      if (key === 'session-settings') {
        if (state.panel && state.panel.level === 'session' && state.panel.id === id) { closePanel(); return; }
        openSessionPanel(id);
        return;
      }
      if (key === 'slot-settings') {
        const sx = sessionById(sid);
        if (slotStarted(slotIn(sx, id))) { return; }   /* the pencil is disabled; belt and braces */
        editSlot(sid, id); return;
      }
      if (key === 'slot-restore') { restoreSlot(sid, id); return; }
      if (key === 'session-menu') { openSessionMenu(sessionById(id), act); return; }
      if (key === 'slot-menu') {
        const sess = sessionById(sid);
        openSlotMenu(sess, slotIn(sess, id), act);
        return;
      }
            /* `fold` is gone with the chevron (2026-09-09). */
      /* 🚩 `drop-instructor` WENT WITH THE CHIP ROW (2026-11-10). The instructor
         field is `GLB-50` now and the component owns its own remove, clear-all,
         chevron and search — see the handler below. */
    }

    /* A BANNER LINE JUMPS TO ITS FIELD (2026-11-10). The same two steps the
       retired `goto-session` took from a fact's pencil — scroll the settings
       page to the row, flash it, focus its first control — except the row is
       already in the open panel, so there is no panel to open first. */
    const errGoto = t.closest && t.closest('[data-iev-errgoto]');
    if (errGoto) {
      /* 🚩 THE EVENT BANNER'S LINES POINT AT THE CARD, not at a panel row
         (2026-11-11). One hook, two destinations, tried in that order: a panel
         row if the panel is open, otherwise the field on the card. A second
         attribute would have been a second handler to keep in step for a
         difference that is only *where the field is*. */
      if (!state.panel) {
        const f = hostEl.querySelector(`[data-iev-field="${errGoto.dataset.ievErrgoto}"]`);
        if (f) {
          f.scrollIntoView({ block: 'center', behavior: 'smooth' });
          f.classList.remove('is-flash');
          void f.offsetWidth;
          f.classList.add('is-flash');
          const box = f.querySelector('input, select, textarea');
          if (box) { box.focus({ preventScroll: true }); }
        }
        return;
      }
      /* A SLOT LINE in the session banner: open its fold, repaint, then land
         inside that fold. */
      const sid2 = errGoto.dataset.ievErrslot;
      if (sid2) {
        if (!state.slotOpen) { state.slotOpen = new Set(); }
        state.slotOpen.add(sid2);
        state.activeSlotId = sid2;
        renderPanel();
      }
      const form = sid2 ? el.sideBody.querySelector(`[data-iev-slotform="${sid2}"]`)
        : errGoto.closest('[data-iev-slotform]');
      const row = (form || el.sideBody).querySelector(`[data-cb-key="${errGoto.dataset.ievErrgoto}"]`);
      if (row) {
        /* After the repaint that opened the fold, and instant: a smooth scroll
           started in the same tick is cancelled by the repaint's own scroll
           restore (caught in the preview, 2026-11-25). */
        if (form) { setTimeout(() => row.scrollIntoView({ block: 'center' }), 0); }
        else { LMSSettingsFields.scrollTo(el.sideBody.querySelector('.cb-settings-page'), row); }
        row.classList.remove('is-flash');
        void row.offsetWidth;
        row.classList.add('is-flash');
        const ctl = row.querySelector('input, select, textarea, button');
        if (ctl) { ctl.focus({ preventScroll: true }); }
      }
      return;
    }

    /* THE INSTRUCTOR SEARCH (`GLB-50`, 2026-11-10) — add, remove, clear, open.
       🚩 SCOPED TO THE OPEN PANEL, which is also what makes the pair it
       passes correct: the component writes whatever `set` it is handed, and a
       session's instructors are that session's. Unlike the evaluator — whose
       instances all pass one pair on purpose — two session panels could never be
       open at once, so the open panel IS the scope. */
    /* 🚩 THE SLOT PANEL SINCE 2026-11-23 — the field moved down a level, and
       the pair it hands the component is the open slot's. A draft slot is
       read through `panelSlot()`, so Add and Edit write the same way. */
    if (window.LMSPeopleSearch && state.panel && (state.panel.level === 'slot' || state.panel.level === 'session')) {
      const slot = panelSlot();
      if (slot && t.closest('[data-psm-scope]')) {
        const r = LMSPeopleSearch.write(e, {
          get: () => slot.instructorIds || [],
          set: ids => { slot.instructorIds = ids; },
        });
        if (r.handled) {
          touch(); render(); renderPanel();
          const box = r.scope && el.sideBody.querySelector(`[data-psm-search][data-psm-scope="${r.scope}"]`);
          if (box) { box.focus({ preventScroll: true }); }
          return;
        }
      }
    }

    /* `GLB-26`'s controls: a toggle, a radio, a dropdown option, a dropdown
       trigger. Same four the other settings surfaces bind. */
    const tog = t.closest('[data-cb-toggle]');
    if (tog && !tog.disabled) {
      const key = tog.dataset.cbToggle;
      const p = state.panel;
      /* The slot's *Enable online meeting* — a SLOT field, routed through
         `setField` like every other one (the capture listener has already
         made this fold the active slot). */
      if (key === 'onlineMeeting') {
        const sl = panelSlot();
        if (sl) { setField('onlineMeeting', !sl.onlineMeeting); }
        return;
      }
      if (p && p.level === 'session') {
        const sess = sessionById(p.id);
        if (sess) { sess[key] = !sess[key]; touch(); render(); renderPanel(); }
      }
      return;
    }

    const opt = t.closest('[data-cb-set]');
    if (opt) { setField(opt.dataset.cbSet, opt.dataset.value); return; }

    const radio = t.closest('[data-cb-radio]');
    if (radio) { setField(radio.dataset.cbRadio, radio.dataset.value); return; }

    const trigger = t.closest('[data-cb-select-trigger]');
    const list = trigger && document.querySelector(`[data-cb-select-list="${trigger.dataset.cbSelectTrigger}"]`);
    document.querySelectorAll('[data-cb-select-list]').forEach(l => { if (l !== list) { l.hidden = true; } });
    document.querySelectorAll('[data-cb-select-trigger]').forEach(b => {
      if (b !== trigger) { b.setAttribute('aria-expanded', 'false'); }
    });
    if (trigger && list) {
      const open = list.hidden;
      list.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
    }
  });

  /* Typing. The page's two inline names write straight to the record; a panel
     field routes through `setField`. */
  on('input', e => {
    const el = e.target;

    if (el.id === ids.name) {
      state.name = el.value;
      touch();
      /* The nav's crumb only — a full `render()` here would replace the input
         being typed into. */
      notify();
      /* 🚩 NO `renderPanel()` HERE ANY MORE (2026-11-10). It repainted the
         panel's own *Event name* field as you typed, to stop two controls over
         one value drifting. The panel has no name field now — the name is the
         card's alone — so this was a repaint of a panel that cannot disagree. */
      /* THE ERROR CLEARS ON THE FIRST CHARACTER, AND BY PATCH (2026-11-10).
         `render()` here would replace the input being typed into — the reason
         this handler has never called it — so the two things the error state
         owns are undone in place: the wrapper's `has-error` and the line under
         the field. `nameTried` STAYS set, so emptying the box again brings the
         message straight back rather than waiting for another press. */
      if (state.nameTried) {
        const wrap = el.closest('.iev-f--name');
        const msg = wrap && wrap.querySelector('[data-iev-name-err]');
        const bad = !el.value.trim();
        if (wrap) { wrap.classList.toggle('has-error', bad); }
        el.toggleAttribute('aria-invalid', bad);
        if (msg && !bad) { msg.remove(); }
        if (wrap && bad && !msg) {
          const p = document.createElement('p');
          p.className = 'cb-field__err';
          p.setAttribute('data-iev-name-err', '');
          p.textContent = NAME_ERR;
          wrap.appendChild(p);
        }
      }
      return;
    }

    /* 🚩 THE EVENT CODE'S WRITER WENT WITH THE FIELD (2026-11-10). It was
       `data-ievs-code` (the `ievs` prefix of the since-deleted split shell), its own hook rather than `data-cb-field` because that
       routes through `setField`, which is panel-scoped. The code is read-only
       and system-issued now, so there is nothing on any surface to type into. */

    /* THE INSTRUCTOR SEARCH TYPING (`GLB-50`, 2026-11-10). Its own branch
       because the box carries the component's hook rather than `data-cb-field`,
       and because the panel has to REPAINT on every keystroke — the dropdown
       under the box is what changed — and then put the caret back by scope. */
    if (window.LMSPeopleSearch && el.hasAttribute && el.hasAttribute('data-psm-search')
        && state.panel && (state.panel.level === 'slot' || state.panel.level === 'session')) {
      const slot = panelSlot();
      if (slot) {
        const pos = el.selectionStart;
        const r = LMSPeopleSearch.write(e, {
          get: () => slot.instructorIds || [],
          set: ids => { slot.instructorIds = ids; },
        });
        if (r.handled) {
          renderPanel();
          const box = el.ownerDocument.querySelector(`[data-psm-search][data-psm-scope="${r.scope}"]`);
          if (box) {
            box.focus({ preventScroll: true });
            if (pos != null && box.setSelectionRange) { try { box.setSelectionRange(pos, pos); } catch (err) {} }
          }
        }
        return;
      }
    }

    /* THE TABLE VIEW'S SEARCH (2026-11-24). `render()` puts focus and the caret
       back by the field's id, so typing survives the repaint. */
    if (el.hasAttribute && el.hasAttribute('data-iev-find')) {
      state.sessQuery = el.value;
      render();
      return;
    }

    const field = el.dataset && el.dataset.cbField;
    if (field) { setField(field, el.value); }
  });

  /* THE RAIL'S PROVIDER (2026-09-22). `GLB-23` reports a pick as a bubbling
     `change` on its hidden input — which is the whole reason it is a drop-in for
     a native select — so this is the builder's first `change` listener, scoped
     by `owns()` like every other one. `state.provider` is blank for "internal
     delivery", which is what the placeholder says and what the panel's own
     `empty` has always meant. */
  on('change', e => {
    const t = e.target;
    if (!t || !t.closest) { return; }

    /* THE SLOT'S TIMEZONE (2026-11-23) — `GLB-23` reports through its hidden
       input like the provider below; routed into `setField` so it is written
       where every other slot field is. */
    const tzIn = t.closest('[data-iev-slottz]');
    if (tzIn) { setField('slotTimezone', tzIn.value); return; }
    /* *Add MS Teams link* (2026-11-25). */
    const teams = t.closest('[data-iev-teams]');
    if (teams) { setField('autoTeams', teams.checked); return; }


    const prov = t.closest('[data-iev-provider]');
    if (prov) {
      state.provider = prov.value || null;
      touch(); render();
      if (state.panel && state.panel.level === 'event') { renderPanel(); }
      return;
    }

    /* CATEGORY (2026-11-10) — the shared `GLB-28` shelf. `render()` as well as
       `renderPanel()`, because `LMSFolders.add` can have just put a NEW folder
       in the tree and anything else on screen reading it has to see it. */
    const folder = t.closest('[data-iev-folder]');
    if (folder) {
      state.folderId = folder.value || null;
      touch(); render();
      if (state.panel && state.panel.level === 'event') { renderPanel(); }
      return;
    }

    /* SPACE REUSABILITY (2026-11-10) — routed to `GLB-49`'s one writer, so this
       panel and the assessment panel cannot write `L5`'s tier two different
       ways. The repaint is the panel's: the three option labels are written
       from the holding space's name and the effective value changes with the
       pick, so the control has to redraw itself. */
    if (window.LMSLoIdentity) {
      const r = LMSLoIdentity.writeChange(state, e);
      if (r.handled) {
        touch();
        if (state.panel && state.panel.level === 'event') { renderPanel(); }
      }
    }
  });

  /* MATERIALS. `GLB-38` emits `data-cb-act` for its dropzones, `data-cb-mat-del`
     for a row's delete and `MAT_CTX.open` for its preview — the same hooks
     `CRS-03` listens for, and `owns()` keeps one instance from answering for
     another's.

     🚩 THE `el.wrap.contains(…)` GUARDS ARE GONE, and they were a live bug
     (owner-reported 2026-09-22: *"preview not working"*). `el.wrap` is the
     builder's CHROME — its panels — which was the only place materials lived
     when this was written. The split rail put them on the CARD, so every click
     on a rail material row failed the guard and fell through to nothing: no
     preview, no menu, not even the "not built yet" message. `owns()` above
     already covers both, which is what it is for. */
  on('click', e => {
    const t = e.target;
    if (!owns(t)) { return; }
    const pick = t.closest(`[data-cb-act="${MAT_CTX.pick}"]`);
    if (pick) { state.matTarget = null; el.matFile.click(); return; }
    /* Session level (2026-11-25): its own button, and its rows say which list
       they belong to through `data-cb-mat-ctx`. */
    const sOpenView = t.closest('[data-iev-act="sess-res-open"]');
    if (sOpenView) { openSessionResources(); return; }
    const sPick = t.closest(`[data-cb-act="${SMAT_CTX.pick}"]`);
    if (sPick) { state.matTarget = state.panel && state.panel.id; el.matFile.click(); return; }
    const del = t.closest('[data-cb-mat-del]');
    if (del) {
      if (del.dataset.cbMatCtx === SMAT_CTX.label) { removeSessionMaterial(del.dataset.cbMatDel); }
      else { removeMaterial(del.dataset.cbMatDel); }
      return;
    }
    const sOpen = t.closest(`[${SMAT_CTX.open}]`);
    if (sOpen) { previewSessionMaterial(sOpen.getAttribute(SMAT_CTX.open)); return; }
    const open = t.closest(`[${MAT_CTX.open}]`);
    if (open) { previewMaterial(open.getAttribute(MAT_CTX.open)); }
  });

  el.matFile.addEventListener('change', e => {
    if (e.target.files && e.target.files.length) {
      if (state.matTarget) { addSessionMaterials(state.matTarget, e.target.files); }
      else { addMaterials(e.target.files); }
    }
    state.matTarget = null;
    e.target.value = '';
  });

  el.sideClose.addEventListener('click', closePanel);
  el.sideBackStep.addEventListener('click', panelBack);
  /* THE ACTIVE SLOT (2026-11-25). Every slot form in the accordion writes
     through `panelSlot()`, which reads `state.panel.id`; this points it at the
     form an event starts in, BEFORE the page's bubbling handlers run. */
  ['focusin', 'input', 'change', 'click', 'keydown'].forEach(type => {
    el.side.addEventListener(type, e => {
      const p = state.panel;
      if (!p || !e.target || !e.target.closest) { return; }
      const f = e.target.closest('[data-iev-slotform]');
      if (!f) { return; }
      if (p.level === 'slot') { p.id = f.dataset.ievSlotform; }
      else if (p.level === 'session') { state.activeSlotId = f.dataset.ievSlotform; }
    }, true);
  });
  el.sideBack.addEventListener('click', closePanel);
  el.pvClose.addEventListener('click', closePreview);
  el.pvBack.addEventListener('click', closePreview);

  on('keydown', e => {
    /* The preview is the thing in FRONT when both are open, so Escape closes it
       first. (It used to come second: the inline name editor owned both keys
       while it was open, and that editor went on 2026-11-10.) */
    if (e.key === 'Escape' && previewOpen()) { closePreview(); return; }
    /* On the session's Resources view Escape steps BACK, as the head's arrow
       does — closing would throw away the session form underneath. */
    if (e.key === 'Escape' && state.panel && state.panel.sub) { backFromSessionResources(); return; }
    if (e.key === 'Escape' && state.panel) { closePanel(); }
  });


  /* ---- The instance's API -------------------------------------------------- */

  render();

  return {
    record: () => state,
    render,
    addSession,
    /* SAVE AND PUBLISH'S ANSWER TO AN UNNAMED EVENT (2026-11-10). The host used
       to toast and then hand-query `#ievCard .loe-name__input, #ievCard
       .ievs__name` (the split shell's input, itself since deleted) for something
       to focus — a page reaching into the component's
       markup for a class the component is free to change, which is exactly what
       just happened to `.loe-name__input`. The builder owns the field, so it
       owns the flag, the message and the focus; the host asks and is told
       whether it may proceed. */
    flagName() {
      state.nameTried = true;
      if (String(state.name || '').trim()) { return true; }
      render();
      const box = hostEl.querySelector(`[data-iev-name="${ids.name}"]`);
      if (box) { box.focus(); }
      return false;
    },
    /* The event's outstanding fields, for a host that has to describe them —
       `ilt-event.js`'s refusal toast counts them. The builder owns what makes a
       record valid, so it owns this; a host counting its own would be a second
       rule to keep in step with the banner. */
    errors: () => eventErrors(),
    /* THE PUBLISH SUMMARY'S SESSIONS (owner call 2026-11-27: *"when publishing
       the ILT, there is a possibility that user has not published the
       individual sessions yet … a checkbox saying, 4 sessions are not
       published yet, publish them with ILT publish"*). `draftSessions` is who
       the checkbox counts; `publishDraftSessions` runs EACH through the row
       menu's own gate — auto-name, `sessionGaps`, `sessionErrors` — so a batch
       that could not be scheduled from its row is not scheduled from here
       either. Returns who went live and who was held, with why. */
    draftSessions: () => state.sessions.filter(sx => !sx.published && !sx.cancelled),
    /* `opts.ids` (2026-12-29): only these — an approval publishes what was
       SENT, never a draft the maker left out. */
    publishDraftSessions(opts) {
      const ids = (opts && opts.ids) || null;
      const done = [];
      const blocked = [];
      const rows = [];
      state.sessions.filter(sx => !sx.published && !sx.cancelled && (!ids || ids.includes(sx.id))).forEach(sess => {
        applyAutoName(sess);
        const why = sessionBlockers(sess);
        if (why.length) {
          blocked.push({ name: String(sess.name || '').trim() || 'Untitled session', why });
          return;
        }
        sess.published = true;
        sess.publishedSnapshot = sessionBaseline(sess);
        rows.push(...firstPublishRows(sess));
        done.push(String(sess.name || '').trim());
      });
      auditLog('ilt.sessions_published', rows);
      touch(); render();
      return { done, blocked };
    },
    /* `DOM-163`'s system scope (2026-12-02) — the event's summary draws the
       same cards and the same plate the session kebab's does (see
       `publishSummaryHtml`), so the host asks the builder for both rather
       than drawing its own. `publishHeldSessions` runs each held session
       through `commitSessionChanges` — the gate the kebab uses — and returns
       who went and who was held, with why. */
    publishSummaryHtml,
    scopeAlertHtml,
    heldSessions,
    /* Which of these may be sent for approval, and which not, with why — the
       same `{ done, blocked }` the two publishes return, but `done` is ids
       and nothing is published (2026-12-29). */
    checkSessions(list) {
      const done = [];
      const blocked = [];
      (list || []).forEach(sess => {
        applyAutoName(sess);
        const why = sessionBlockers(sess);
        if (why.length) { blocked.push({ name: sessTitle(sess), why }); } else { done.push(sess.id); }
      });
      return { done, blocked };
    },
    /* The bodies the approver's review draws, so it reads as the maker's own
       popup did (2026-12-29). */
    firstSessionHtml,
    cancelSummaryHtml,
    publishHeldSessions(opts) {
      const ids = (opts && opts.ids) || null;
      const done = [];
      const blocked = [];
      const rows = [];
      heldSessions().filter(sx => !ids || ids.includes(sx.id)).forEach(sess => {
        const res = commitSessionChanges(sess);
        if (!res.ok) { blocked.push({ name: sessTitle(sess), why: res.why }); return; }
        rows.push(...res.rows);
        done.push(sessTitle(sess));
      });
      if (rows.length) { auditLog('ilt.sessions_published', rows); }
      touch(); render();
      return { done, blocked };
    },
    /* 🚩 CANCEL A SESSION FROM OUTSIDE THE KEBAB (2026-12-29) — the approver's
       *Approve and Publish* on a cancellation request runs the same
       write the kebab's *Cancel session* does, minus the confirm dialog (the
       approval IS the confirmation). Returns `{ ok }`. */
    cancelSession(sessId) {
      const sess = state.sessions.find(sx => sx.id === sessId);
      if (!sess || sess.cancelled) { return { ok: false }; }
      const was = sessionState(sess);
      sess.cancelled = true;
      auditLog('ilt.session_status', [{ label: 'Status', from: was, to: 'cancelled' }],
        `Cancelled session “${sessLabel(sess)}” on approval.`);
      touch(); render();
      return { ok: true };
    },
    openEventSettings: () => togglePanel({ level: 'event' }),
    openPreview,
    /* Gone for good: the listeners come off, the panels leave the DOM. A host
       that swaps views — `CRS-03`'s pane does it on every click in the outline —
       would otherwise stack an instance per visit. */
    destroy() {
      listeners.forEach(([type, fn]) => document.removeEventListener(type, fn));
      el.wrap.remove();
      fltPanel.destroy();
    },
  };
  }

  /* 🚩 `sessionCardHtml` IS PUBLIC (2026-11-11). `CRS-10`'s Sessions tab draws
     this card and has no builder mounted — it is reading a record, not editing
     one — so the renderer is exported rather than reached through an instance.
     See the block comment above `sessionStart` for the modes. */
  /* 🚩 `eventIntroHtml` IS EXPORTED AS THE BLOCK, not as the bare inner markup:
     a host that could place the pieces itself would be free to place them
     differently, which is the whole failure the extraction was for. */
  return {
    mount, blank, fromSeed,
    sessionCardHtml: sessionChoiceHtml,
    /* 2026-11-26 — `ILT-03`: the admin card's *Expand all* and a way to open
       one card by default. */
    admExpandAllHtml,
    admOpen: id => { if (id) { ADM_OPEN.add(id); } },
    eventIntroHtml: eventIntroBlockHtml,
    /* 2026-11-23 — `ILT-03`'s Assign learners offers only sessions that can
       still take people, and B6.9's derived state is how it knows. */
    sessionState,
    SESSION_STATE_META,
    /* 2026-11-24 — `ILT-03`'s table view: the same table, toolbar, narrowing
       and filter panel the builder draws, in `admin` mode. */
    sessionTableHtml,
    sessToolbarHtml,
    sessNoMatchHtml,
    sessFilterPanel,
    filterSessions,
    emptySessFilters,
    sessFilterCount,
    viewPairHtml,
  };
})();
