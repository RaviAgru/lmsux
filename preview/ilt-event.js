/* =============================================================================
   `ILT-02` · ILT event builder — the PAGE
   -----------------------------------------------------------------------------
   The builder itself is `DOM-145` (`lms-ilt-builder.js`), a component with two
   hosts: this page and `CRS-03`'s pane (owner call 2026-09-09: *"think of it as
   the same ILT builder component being used in both places"*). Everything about
   the event, its sessions, its slots, the three settings panels and the learner
   preview moved there unchanged.

   WHAT IS LEFT HERE is what belongs to a PAGE rather than to the builder:

     · the record bar (`GLB-15`) — crumbs, Preview, Settings, Save, the kebab;
     · loading the record from the seed, including the flat-seed→B6 migration
       (one slot derived per seeded session — B6.4's own words: *"a session with
       one slot is an ordinary single-sitting session; the slot is created
       implicitly and the author never sees the concept"*);
     · publish, which is this surface's answer to "may this be offered?" — an
       event publishes on its own and its SESSIONS publish one at a time from
       their own rows, or an event would schedule dates nobody had finished.

   The Settings gear is the builder's own (`eventSettings: 'inline'`, owner call
   2026-11-24), on the card's chrome row — the bar no longer carries one.

   ONE SHELL (2026-11-10). This page had a second layout behind `?ui=split` from
   2026-09-22 — the same record, record bar, load and publish, with only
   `DOM-145`'s internal arrangement differing, which is why it was a query param
   over one host rather than a second page. `ILT-01` stopped offering it on
   2026-09-29 and the owner deleted it on 2026-11-10: *"remove this version of
   standalone ILT builder from the code as well so that you dont have to verify 2
   layouts everytime we make changes to ILTs."* `ui` is no longer read here at
   all — a bookmarked `?ui=split` opens the one builder rather than being
   refused, which is what an unrecognised value always did. See `DOM-145`'s own
   header for what went with it.
   ============================================================================= */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const uid = p => `${p}_${Math.random().toString(36).slice(2, 9)}`;

  /* The next number in a sequence, from what is already there. */
  function nextNo(prefix, list, key) {
    const n = list.reduce((max, x) => {
      const m = /(\d+)$/.exec(String((x && x[key]) || ''));
      return m ? Math.max(max, +m[1]) : max;
    }, 0);
    return `${prefix}-${String(n + 1).padStart(5, '0')}`;
  }

  /* `GLB-51` FIRST — `LMSIltBuilder.fromSeed` reads through it, so the load
     below gets this browser's edits rather than the frozen seed. */
  if (window.LMSIltStore) { LMSIltStore.init(window.LMS_ILT_EVENTS || []); }

  const record = LMSIltBuilder.blank();
  const params = new URLSearchParams(location.search);

  /* THE RECORD. `DOM-145` owns the seed→record migration now — `CRS-03` needs
     the same one to open a borrowed event, and two copies of it would be two
     answers to what an event is. This page's share is what to do when there is
     no `?id=`, and what to say when the id names nothing. */
  (function load() {
    const id = params.get('id');
    if (!id) {
      record.no = nextNo('EVT', window.LMS_ILT_EVENTS || [], 'no');
      return;
    }
    const loaded = LMSIltBuilder.fromSeed(id);
    if (!loaded) {
      LMSToast.error(`No event “${id}” — opening a new one instead.`);
      record.no = nextNo('EVT', window.LMS_ILT_EVENTS || [], 'no');
      return;
    }
    Object.assign(record, loaded);
  })();

  /* THE CATEGORY SHELF (`GLB-28`), shared with `OBJ-01`, `ASM-01` and `ILT-01`.
     -------------------------------------------------------------------------
     An event has carried a category since 2026-09-09 and the only place to set
     one was `ILT-01`'s in-row pencil; the settings panel draws the field as of
     2026-11-10, so the page has to have the shelf loaded. This is `ILT-01`'s own
     init verbatim, `countKey` included — one tree, one writer, so a category
     added from the builder is there when the listing next reads it.
     🚩 `LMSFolders` is a SINGLETON configured per page. That is fine here (this
     page has one shelf and one consumer) and is the reason `categoryField`
     renders nothing rather than an empty picker on a host that never ran this. */
  let iltFolders = (window.LMSContentFolders
    ? LMSContentFolders.init(window.LMS_CONTENT_FOLDERS || [])
    : (window.LMS_CONTENT_FOLDERS || []).slice());
  if (window.LMSFolders) {
    LMSFolders.init({
      get: () => iltFolders,
      set: next => {
        iltFolders = next;
        if (window.LMSContentFolders) { LMSContentFolders.set(next); }
      },
      countKey: 'iltCount',
    });
  }

  /* ---- The record's lifecycle (2026-11-10) ---------------------------------
     Owner call: *"have states like draft/published/unpublished/archived at
     event level like other LOs, so add that badge to the event black header for
     ILTs as well"*.
     ---------------------------------------------------------------------------
     🚩 THIS IS NOT A NEW MODEL, IT IS THE ONE `publish()` ALREADY CLAIMED. That
     function has said since 2026-09-09 that *an event answers "may this be
     offered?", so publishing it is the four-state content question (B6.9)* —
     and then only ever wrote `published`. An event is a learning object, so it
     takes the learning object's four states, with `CRS-03`'s own labels and
     tones so a Draft on this bar and a Draft on a course's bar are one object.

     🚩 NOT THE SESSION'S FIVE. `SESSION_STATE_META` in the builder is Draft ·
     Scheduled · In progress · Completed · Cancelled, three of which are DERIVED
     from slot dates — because a session answers *what is happening to it?* The
     event answers *may this be offered at all?*, which is the content question
     every other record on this product answers with these four. Two levels, two
     vocabularies, deliberately (B6.9). */
  /* 🚩 BOTH TABLES MOVED OUT ON 2026-11-12, and this page reads them rather
     than holding them (owner call: *"implement same actions and functionalities
     like Learning object and Assessments table for ILT as well"*, which gave
     `ILT-01`'s rows the same four verbs). The labels and tones are `GLB-51`'s,
     the moves are `GLB-52`'s, and three surfaces — this bar, the row kebab and
     the bulk bar — now cannot grow three names for one transition. What stays
     here is the one thing that is this bar's: the SUBMENU shape, which a record
     bar has room for and a row kebab does not. */
  const ILT_STATUS = (window.LMSIltStore && LMSIltStore.STATUS_META) || {
    draft:       { label: 'Draft',       tone: 'neutral' },
    published:   { label: 'Published',   tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived:    { label: 'Archived',    tone: 'warning' },
  };

  /* The hint on Unarchive is this bar's own and has no equivalent on a row —
     a submenu row has width for it, a kebab item does not. */
  const MOVE_HINT = { unpublished: 'Back to unpublished — publish it separately' };

  function statusMenuItems() {
    const moves = window.LMSIltActions
      ? LMSIltActions.movesFor(live.status)
      : [['published', 'Publish'], ['archived', 'Archive']];
    return moves.map(([value, label]) => {
      const it = { value: `status:${value}`, label };
      const hint = live.status === 'archived' ? MOVE_HINT[value] : null;
      if (hint) { it.hint = hint; }
      return it;
    });
  }

  /* ---- The record's own nav ------------------------------------------------ */

  function renderNav() {
    LMSNav.builder({
      crumbs: [
        { label: 'ILTs', href: 'ilt-sessions.html' },
        /* 🚩 THE BADGE, ON THE CRUMB (owner call 2026-11-10). `GLB-15` has
           drawn one for `CRS-03` and `SPC-02` since they were built and this
           bar never asked for it, so an event was the one record on the product
           whose header could not say whether it was live. An event with no
           status is a DRAFT — never blank, because the badge's whole job is to
           answer *is this live?* at a glance and a gap answers nothing. A NEW
           event is the case that falls through to it: `blank()` starts at
           draft, while `fromSeed` sets `published` on anything already in the
           module, which is what a seeded event is. */
        { label: live.name.trim() || 'New Event',
          badge: ILT_STATUS[live.status] || ILT_STATUS.draft },
      ],
      tabs: [],
      /* ONE BAR FOR BOTH SHELLS, AND SETTINGS IS BACK IN IT (owner call
         2026-11-10: *"here also we will have settings and preview both like we
         have for assessments"*).
         -----------------------------------------------------------------------
         The 2026-09-24 call removed Settings — *"we don't need settings here
         anymore since everything is on page. Change this to preview button"* —
         and it was right about its own moment: the panel then held Identity, and
         every field in Identity had just been moved onto the card. A gear
         opening a drawer that repeats the page is a gear with nothing to open.

         What changed is what is IN the panel. An event is a learning object, so
         it is filed, spaced and governed, and those five fields are not things
         an author writes while building — they are what the record IS. They do
         not belong on the card, so the panel has something to hold again, so the
         bar needs the way in. The 2026-09-24 call is not overridden so much as
         spent: its premise stopped being true today.

         🚩 THE GEAR GIVES UP ITS LABEL, NOT THE EYE (owner call 2026-11-13,
         on `ASM-02.C`: *"interchange settings and preview. make preview as
         secondary button and settings as icon"*). The constraint is the one
         this bar has always run — two labelled tertiaries either side of one
         primary is three words competing for the same corner, so one of them
         gives up its label — and only the answer moved: the gear is the most
         settled glyph in the suite and Preview is the action whose meaning
         depends on what it opens, so the word goes to Preview. Changed here in
         the same breath as `ASM-02.C` because this bar cites that one as its
         source; two record bars disagreeing about which tertiary is worth a
         word is the drift both comments exist to prevent. See that file for
         the full reasoning.

         ONE BAR FOR BOTH SHELLS still holds, and more cleanly than before: the
         two shells now hold the SAME fields (name, description, resources) and
         offer the same actions, so there is nothing left to differ about. */
      actions: [
        /* 🚩 NO GEAR IN THE BAR SINCE 2026-11-24 (owner call: *"put the settings
           icon where we had attachment icon before this for LO, assessment and
           ILT"*). It is on the card's chrome row now — `eventSettings: 'inline'`
           below — in the corner the resources paperclip held before resources
           moved under the description. One way in, on the record. */
        { key: 'preview', label: 'Preview', icon: 'eye' },
        /* 🚩 A SPLIT BUTTON (owner call 2026-11-10: *"this will also have same
           menu cta with save as draft as well like other LOs"*), which is
           `GLB-15`'s `split: true` and `CRS-03`'s exact arrangement: the face
           commits, the caret holds *Save as draft*. One decision with two
           answers, so one control — not two buttons that happen to sit
           together. Until today this bar had no way to save WITHOUT publishing,
           which on a record that now has four states is the one gap that made
           the other three unreachable from the primary action.

           🚩 THE LABEL IS FIXED, NOT KEYED ON THE STATUS (owner call
           2026-11-10: *"this should be save and publish"*). It read **Save** on
           a published event and **Save and Publish** otherwise, on the reading
           that there is nothing left to publish once it is live. That is wrong
           twice over. It is wrong about the ACT: a published event still has
           unpublished edits, and pressing this is what puts them in front of
           learners — which is publishing, and is the one thing the button has
           to be unambiguous about. And it is wrong about the FAMILY: `CRS-03`,
           `OBJ-02` and both assessment builders all say *Save and Publish* at
           every status, so an event that renamed its primary action halfway
           through its life was the odd one out in the call that asked for it to
           match them. The caret beside it is where *Save as draft* lives, which
           is the distinction the two labels were trying to carry. */
        /* *Save and Submit* where this admin may only submit (`GLB-57`). */
        /* *Approve and Publish* where the held changes wait on this admin
           (`GLB-57`'s approver side, owner call 2026-12-02). */
        /* Gone while the submission waits — *Recall* is on the banner (owner
           call 2026-12-24, `CRS-03`'s rule). */
        ...(awaiting() ? [] : [{ key: 'publish', label: reviewing() ? LMSApproval.REVIEW.primary
            : (needsApproval() ? LMSApproval.primaryLabel('ilt', live.id) : 'Save and Publish'),
          primary: true, split: true }]),
        { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
      ],
      onAction: handleNavAction,
    });
  }

  function handleNavAction(key) {
    if (key === 'preview') { builder.openPreview(); return; }
    /* Back in the bar as of 2026-11-10 — see `renderNav`. The branch never left,
       because `openEventSettings` stayed the front door for the card's resources
       paperclip and for `CRS-03`'s own gear. */
    if (key === 'settings') { builder.openEventSettings(); return; }
    if (key === 'publish') { publish(); return; }
    /* The caret's half of the split button. One row today — `CRS-03` also
       carries *Discard all changes*, which belongs to `GLB-45`'s unpublished-
       changes machinery and this record has none of (§12.88: there is no ILT
       store to hold a baseline against). */
    if (key === 'publish:more') {
      /* 🚩 THE APPROVER'S CARET HOLDS ONE ROW — *Reject* since 2026-12-03
         (owner call: *"instead of send back, have a reject button which shows
         the popup with summary of changes along with a rejection reason
         box"*; it was *Send Back*, 2026-12-02). *Save as draft* goes: the
         edits are the maker's, and an approver's draft save would leave them
         neither released nor returned. */
      if (reviewing()) {
        LMSMenu.open(document.querySelector('[data-nav-act="publish:more"]'), [
          { value: 'reject', label: LMSApproval.REVIEW.reject },
        ], v => { if (v === 'reject') { reject(); } });
        return;
      }
      LMSMenu.open(document.querySelector('[data-nav-act="publish:more"]'), [
        { value: 'save', label: 'Save as draft' },
      ], v => { if (v === 'save') { saveDraft(); } });
      return;
    }
    if (key === 'more') {
      /* 🚩 COPY LINK AND AUDIT LOG ONLY (owner call 2026-12-02: *"keep only
         copy link and audit log like other LOs"*) — `OBJ-02`'s kebab, one
         record over, through `GLB-52.run` (the dispatcher `ILT-01`'s row
         kebab uses). *Add session* is on the card; the status moves
         (*Unpublish*, *Archive*, flattened an hour earlier) and *Delete
         event* stay on `ILT-01`'s row kebab, where `GLB-52.menuFor` offers
         them. `setEventStatus` is kept for the publish path.
         🚩 A NEW, NEVER-SAVED EVENT HAS NO RECORD for either to act on. Both
         stay live (no disabled rows, owner call 2026-10-01) and say why. */
      const saved = !!(live.id && window.LMSIltActions && LMSIltActions.recordOf(live.id));
      /* 🚩 A DRAFT GETS *DISCARD* AND NOTHING ELSE (owner call 2026-12-10:
         *"copy link, audit log should not be there for draft state, it should
         only have discard option"*). `CRS-03`'s draft ⋮ since 2026-12-09, and
         `OBJ-02`'s menu for an unsaved object: leave without saving, asking
         first only when there is something unsaved to lose. */
      if ((live.status || 'draft') === 'draft') {
        LMSMenu.open(document.querySelector('[data-nav-act="more"]'),
          [{ value: 'discard', label: 'Discard', danger: true }],
          v => { if (v === 'discard') { discardAndLeave(saved); } });
        return;
      }
      LMSMenu.open(document.querySelector('[data-nav-act="more"]'), [
        { value: 'share', label: 'Copy link' },
        { value: 'audit_log', label: 'Audit log' },
      ], v => {
        if (!saved) { LMSToast.error('Save the event first. It has no link or history yet.'); return; }
        LMSIltActions.run(v, live.id);
      });
    }
  }

  /**
   * Leave without saving — the draft ⋮'s *Discard* (2026-12-10). Copy matches
   * `CRS-03`'s `discardAndLeave`, which went through the copy skill.
   */
  function discardAndLeave(saved) {
    const go = () => {
      location.href = window.LMSSpaceStore ? LMSSpaceStore.go('ilt-sessions.html') : 'ilt-sessions.html';
    };
    if (!live.dirty) { go(); return; }
    LMSConfirm.open({
      title: saved ? 'Discard Changes?' : 'Discard This Event?',
      body: saved
        ? 'Changes made since the last save will be lost and cannot be undone. The saved draft stays as it is.'
        : 'This event has not been saved yet. Discarding it removes everything entered so far and cannot be undone.',
      confirmLabel: saved ? 'Discard changes' : 'Discard event',
      danger: true,
      onConfirm: go,
    });
  }

  /**
   * The caret's *Save as draft*.
   *
   * 🚩 IT DOES NOT DEMOTE A PUBLISHED EVENT, which is `CRS-03`'s rule for the
   * same row: *save as draft* names the act (write it down without putting it
   * in front of anyone), not a destination. Unpublishing is a status move and
   * lives in the kebab with the other three.
   * 🚩 AND IT DOES NOT GATE ON THE NAME. A draft is allowed to be unfinished —
   * that is what a draft is — so the missing name is REPORTED rather than
   * refused, the way `CRS-03` reports its outstanding fields. No `flagName()`
   * here on purpose: it focuses the box, which is right when a press was
   * refused and wrong when it succeeded.
   */
  function saveDraft() {
    live.dirty = false;
    renderNav();
    builder.render();
    const name = String(live.name || '').trim();
    LMSToast.success(`“${name || 'Untitled event'}” saved as a draft.${
      name ? '' : ' It needs a name before it can be published.'}`);
  }

  /* A move from the kebab. `publish()` stays the primary button's path — it has
     the name gate and the draft-sessions count to report — so this is every
     OTHER move, and `published` is routed back into it rather than setting the
     field twice in two places with two different sets of checks. */
  /* A move from the kebab, DELEGATED TO `GLB-52` SINCE 2026-11-12 — the write,
     the audit entry and the archive confirm are all the module's now, which is
     what makes this bar and `ILT-01`'s row do the same thing to the same record.
     `publish` is still routed back into this page's own `publish()`: it has the
     name gate and the draft-batch count to report, and the module's gate cannot
     flag a field in a form it cannot see.

     🚩 A NEW EVENT HAS NO STORED RECORD, so there is nothing for the module to
     write to and this falls back to setting the field on `live` alone. That is
     unchanged behaviour, and it is the remaining half of §12.88: an event
     created here is not persisted anywhere until it is saved, and `saveDraft`
     still does not save. Flagged rather than quietly fixed — creation from the
     builder is a separate piece of work from today's call. */
  function setEventStatus(to) {
    if (to === 'published') { publish(); return; }
    const was = live.status || 'draft';
    if (was === to) { return; }
    const after = () => {
      live.status = to;
      renderNav();
      builder.render();
    };
    if (live.id && window.LMSIltActions && LMSIltActions.recordOf(live.id)) {
      if (to === 'archived') {
        LMSIltActions.archive(live.id, after, { sessions: live.sessions });
        return;
      }
      LMSIltActions.run(was === 'archived' ? 'restore' : 'unpublish', live.id, { onChanged: after });
      return;
    }
    const WORD = { unpublished: 'unpublished', archived: 'archived', draft: 'moved to draft' };
    after();
    LMSToast.show(`“${live.name.trim() || 'This event'}” ${WORD[to] || to}.`, { type: 'success' });
  }

  /* `GLB-57` maker/checker (owner call 2026-11-27) — the publish summary
     below swaps its title and confirm, and confirming records a submission
     instead of publishing. */
  function needsApproval() { return !!(window.LMSApproval && live.id && LMSApproval.needs('ilt', live.id)); }
  /* `GLB-57`'S APPROVER SIDE (owner call 2026-12-02) — the held changes on
     this event were submitted by somebody else and wait on this admin. */
  function reviewing() { return !!(window.LMSApproval && live.id && LMSApproval.reviewing('ilt', live.id)); }
  /* 🚩 WHAT IS WAITING, SESSION BY SESSION (owner call 2026-12-29). An ILT
     publishes at the session, so a submission names its parts:
       { event: true|false, sessions: { <id>: 'first-publish' | 'changes' |
                                        'cancel' } }
     — the maker's own (`LMSApproval.submit`) while it is pending, or the one
     waiting on this approver (`LMS_APPROVAL_REVIEWS.ilt`). One shape, so the
     builder's strips and the review below read either side the same way. */
  function submissionFor(id) {
    if (!window.LMSApproval || !id) { return null; }
    const rec = LMSApproval.reviewOf('ilt', id)
      || (LMSApproval.isPending('ilt', id) ? LMSApproval.pendingOf('ilt', id) : null);
    return rec ? { event: !!rec.event, sessions: rec.sessions || {} } : null;
  }
  /** Ids of the submitted sessions of one kind. */
  const idsOf = (sub, kind) => Object.keys((sub && sub.sessions) || {}).filter(k => sub.sessions[k] === kind);
  const sessionsOf = (sub, kind) => {
    const ids = idsOf(sub, kind);
    return (live.sessions || []).filter(sx => ids.includes(sx.id));
  };

  /** Every maker send comes through here — the event's from the bar, a
      session's from its own menu. Records it, says so, locks the form. */
  function sendForApproval(o) {
    const firstPublish = live.status !== 'published';
    LMSApproval.submit('ilt', live.id, { scope: { event: o.event, sessions: o.sessions }, firstPublish });
    live.dirty = false;
    const tail = o.kind === 'cancel' ? 'The session stays scheduled until the cancellation is approved.'
      : (firstPublish || o.kind === 'first-publish') ? 'It is published once approved.' : '';
    LMSApproval.toast('ilt', live.id, o.name, tail);
    applyApprovalLock();
  }

  /* Submitted and waiting (owner call 2026-12-24: *"apply the same lock to LO,
     assessment and ILT"*): read only until recalled. */
  function awaiting() { return !!(window.LMSApproval && live.id && LMSApproval.isPending('ilt', live.id)); }
  let approvalLock = null;
  function applyApprovalLock() {
    if (!window.LMSApproval) { return; }
    if (!approvalLock) {
      approvalLock = LMSApproval.bindLock({ kind: 'ilt', id: () => live.id, noun: 'ILT',
        root: '#ievCard', onRecall: applyApprovalLock });
    }
    renderNav();
    builder.render();
    approvalLock.apply();
  }

  function publish() {
    /* THE BUILDER OWNS THE FIELD, SO IT OWNS THE REFUSAL (2026-11-10). This read
       the name off `live` and then reached into the component's markup for
       `.loe-name__input` to focus — a page keyed to a class the component is
       free to change, which is precisely what happened the day the name became
       an ordinary `.sds-input`. `flagName()` sets the field's error state, draws
       the message under it, focuses the right box in whichever shell is open,
       and answers whether publishing may go on.
       🚩 THE TOAST STAYS AND IS NOW A COUNT (2026-11-11), which is
       `CRS-03`'s refusal to the word. The card grew `GLB-18`'s banner the same
       day, so the sentence the toast used to carry — *The event needs a name
       before it can be published* — was the third copy of one fact, and the
       shortest-lived of the three. What a toast is for here is saying why
       nothing happened; the banner and the field say what and where. */
    if (!builder.flagName()) {
      const n = Object.keys(builder.errors()).length || 1;
      LMSToast.error(`${n} ${n === 1 ? 'field needs' : 'fields need'} attention before publishing.`);
      return;
    }
    if (reviewing()) { openReview(false); return; }
    openPublishSummary();
  }

  /* ===========================================================================
     `GLB-57` · THE APPROVER'S REVIEW (owner call 2026-12-02: *"when the
     approver lands, he sees the change summary popup with "approve and
     publish" and "view details" button. if user clicks on view details, user
     lands in the edit mode with changes at field level highlighted"*)
     ---------------------------------------------------------------------------
     `DOM-163`'s event-scope cards — Event details, Sessions, Time slots — in
     `LMSApproval.reviewSummary`, which adds the submitter's note and the two
     buttons. NO CHECKBOX: the submission is the event's held changes as one
     piece, so approving releases all of them; the maker's own summary is
     where a subset could have been chosen.
     `landing` is the arrival — one button, *View details*, which only closes
     the dialog (owner call 2026-12-03); the session strips and `Previous:`
     chips mark what changed. Otherwise it is the bar's *Approve and Publish*
     (Cancel and *Approve and publish*).
     ======================================================================= */
  /** The submission's cards — the review and the reject dialog show the same,
      and each is the body the MAKER confirmed (2026-12-29):
      · an event that was never live  → its first-publish card and sessions;
      · one session's first publish   → that session's card and time slots;
      · a cancellation                → its status change and who it touches;
      · anything else                 → the change cards. */
  function reviewBodyHtml() {
    const sub = submissionFor(live.id) || { event: false, sessions: {} };
    const drafts = sessionsOf(sub, 'first-publish');
    const held = sessionsOf(sub, 'changes');
    const cancels = sessionsOf(sub, 'cancel');
    if (sub.event && !baseline) { return `<div class="pub-ilt">${firstPublishHtml(drafts)}</div>`; }
    if (!sub.event && !held.length && !cancels.length && drafts.length === 1) {
      return `<div class="pub-ilt">${builder.firstSessionHtml(drafts[0])}</div>`;
    }
    const cards = builder.publishSummaryHtml({ scope: 'event', event: sub.event && baseline ? eventRows() : [],
      sessions: held, drafts });
    const parts = (cards ? [`<div class="pub-ilt">${cards}</div>`] : []).concat(cancels.map(sx => builder.cancelSummaryHtml(sx)));
    return parts.join('') || '<div class="pub-ilt"><p class="pub-ilt__none">No changes to the event since it was published.</p></div>';
  }

  function openReview(landing) {
    LMSApproval.reviewSummary({
      kind: 'ilt',
      id: live.id,
      name: String(live.name || '').trim() || 'Untitled event',
      bodyHtml: reviewBodyHtml(),
      landing,
      /* 🚩 READ BEFORE THE DECISION IS RECORDED (bug, 2026-12-29).
         `reviewSummary` marks the review approved and THEN calls this, so by
         the time it runs `reviewOf` is null and nothing says what was asked
         for: approving a cancellation published nothing and cancelled nothing.
         The submission is captured as the dialog opens. */
      onApprove: (sub => () => approve(sub))(submissionFor(live.id)),
    });
  }

  /** The approval runs each part of the submission as the maker's own publish
      would have, and nothing that was not sent: a draft or an edit the maker
      left out stays where it is. */
  function approve(sub) {
    const cancels = sessionsOf(sub, 'cancel');
    const names = cancels.map(sessName);
    cancels.forEach(sx => builder.cancelSession(sx.id));
    const drafts = idsOf(sub, 'first-publish');
    const held = idsOf(sub, 'changes');
    const res = drafts.length ? builder.publishDraftSessions({ ids: drafts }) : null;
    const heldRes = held.length ? builder.publishHeldSessions({ ids: held }) : null;
    const onlyCancel = names.length && !sub.event && !drafts.length && !held.length;
    /* The toast names what was decided on: the session, when it was only one. */
    const one = !sub.event && Object.keys(sub.sessions).length === 1
      ? sessionsOf(sub, sub.sessions[Object.keys(sub.sessions)[0]])[0] : null;
    finishPublish(res, heldRes, { approved: true, name: one ? sessName(one) : null,
                                  did: onlyCancel ? 'cancelled' : null });
  }

  /* ONE SESSION OF THE SUBMISSION (owner call 2026-12-29: *"on the approver
     side there should be a green check and red cross at a session level as
     well to approve only that sessions changes. on clicking, show the change
     summary/ first time publish popup for that session only with
     approve/reject buttons"*).
     The check opens that session's review with *Reject* and *Approve*; the
     cross goes straight to the reject dialog, same summary over the mandatory
     reason. The rest of the submission keeps waiting, and the admin stays on
     the page to decide it.
     🚩 A SESSION CANNOT BE LIVE IN AN ILT THAT IS NOT (owner call 2026-12-03),
     so approving a first publish inside a draft ILT approves the ILT with it;
     the popup says so. */
  function sessionReviewHtml(sx, kind, act) {
    if (kind === 'cancel') { return builder.cancelSummaryHtml(sx); }
    if (kind === 'changes') {
      return `<div class="pub-ilt"><p class="pub-ilt__name">${escH(sessName(sx))}</p>${
        builder.publishSummaryHtml({ scope: 'session', sessions: [sx] })}</div>`;
    }
    const withEvent = act === 'approve' && live.status !== 'published';
    return `<div class="pub-ilt">${builder.firstSessionHtml(sx)}${withEvent ? builder.scopeAlertHtml({
      title: 'The ILT is also published and becomes available to use. Its other sessions are not changed.' }) : ''}</div>`;
  }
  function reviewSession(sessId, act) {
    const sx = (live.sessions || []).find(x => x.id === sessId);
    const kind = ((submissionFor(live.id) || {}).sessions || {})[sessId];
    if (!sx || !kind || !reviewing()) { return; }
    const done = () => { renderNav(); builder.render(); };
    if (act === 'reject') {
      LMSApproval.openReject({ kind: 'ilt', id: live.id, part: sessId, name: sessName(sx),
        bodyHtml: sessionReviewHtml(sx, kind, act), confirmLabel: 'Reject', onDone: done });
      return;
    }
    if (kind !== 'cancel') {
      const { blocked } = builder.checkSessions([sx]);
      if (blocked.length) {
        builder.render();
        LMSToast.error(`This session needs ${blocked[0].why.join(', ')} before it can be approved.`);
        return;
      }
    }
    LMSApproval.reviewSummary({ kind: 'ilt', id: live.id, part: sessId, name: sessName(sx),
      bodyHtml: sessionReviewHtml(sx, kind, act), confirmLabel: 'Approve', cancelLabel: 'Reject',
      onCancel: how => { if (how === 'cancel') { reviewSession(sessId, 'reject'); } },
      onApprove: () => {
        if (kind === 'cancel') { builder.cancelSession(sessId); }
        if (kind === 'changes') { builder.publishHeldSessions({ ids: [sessId] }); }
        if (kind === 'first-publish') {
          builder.publishDraftSessions({ ids: [sessId] });
          if (live.status !== 'published') {
            publishEventInPlace();
            LMSApproval.decidePart('ilt', live.id, 'event', 'approved');
          }
        }
        LMSApproval.approvedToast('ilt', live.id, sessName(sx), kind === 'cancel' ? 'cancelled' : null);
        done();
      } });
  }

  /** The event goes live without leaving the page: a session of it was
      published first, by its author or by an approver. */
  function publishEventInPlace() {
    if (live.id && window.LMSIltActions && LMSIltActions.recordOf(live.id)) {
      LMSIltActions.setStatus(live.id, 'published');
    }
    live.status = 'published';
    baseline = snapOf(live);
    renderNav();
  }

  /** *Reject* — `GLB-57`'s dialog: the cards, a mandatory reason, *Confirm*
      or *Send back*. Nothing is published or lost either way. On to `ILT-03`,
      where publishing goes, once the toast has been read. */
  function reject() {
    LMSApproval.openReject({
      kind: 'ilt',
      id: live.id,
      name: String(live.name || '').trim() || 'Untitled event',
      bodyHtml: reviewBodyHtml(),
      onDone: () => {
        renderNav();
        builder.render();
        setTimeout(() => {
          location.href = LMSSpaceStore.go(`ilt-management.html?id=${encodeURIComponent(live.id)}`);
        }, 1200);
      },
    });
  }

  /* ===========================================================================
     `DOM-163` · ILT publish summary (owner call 2026-11-27)
     ---------------------------------------------------------------------------
     *"I want a summary popup for ILT publish also where there is a summary of
     the changes made after first time publish and a summary of sessions and
     slots in first time publish. … when publishing the ILT, there is a
     posibilty that user has not published the individual sessions yet, in
     that scenario, user should see a checkbox saying, 4 sessions are not
     published yet, publish them with ILT publish."*

     TWO SHAPES, THE OTHER BUILDERS' TWO:
     · FIRST PUBLISH — `DOM-158`'s split: the event's card on the left (the
       `.pub-asm` summary card, reused rather than forked), its sessions on the
       right, each with its slots under it and a Draft tag where it is not
       live yet.
     · REPUBLISH — `GLB-45`'s change cards (`cardsHtml` + `plainRowHtml`):
       Event details (fields that moved), Sessions and Time slots (added in
       green, removed struck through, edited with the pencil).
     Plus, in either, the checkbox when any session is still draft. OFF by
     default — the reason sessions publish one at a time (a batch nobody has
     finished setting up must not go bookable) still holds; ticking it runs
     each through its row's own gate (`publishDraftSessions`), and any it
     cannot schedule are named in the toast.

     🚩 THE BASELINE IS THE EVENT AS THIS PAGE OPENED IT. §12.88 — there is no
     ILT store holding a published snapshot, and no edit here survives a reload,
     so for a published event the record as loaded IS the published version.
     Re-stamped on every publish. A never-published event has none, which is
     what makes it a first publish.
     ======================================================================= */
  const EVENT_FIELDS = [
    ['name', 'Name'], ['description', 'Description'], ['provider', 'Provider'],
    ['folderId', 'Category'], ['reuse', 'Reuse'], ['materials', 'Resources'], ['code', 'Code'],
  ];
  const clone = v => JSON.parse(JSON.stringify(v == null ? null : v));
  const snapOf = rec => {
    const out = {};
    EVENT_FIELDS.forEach(([k]) => { out[k] = clone(rec[k]); });
    out.sessions = clone((rec.sessions || []).filter(sx => !sx.cancelled));
    return out;
  };
  /* Set below, once `live` exists — see `const live`. */
  let baseline = null;

  const escH = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sessName = sx => String((sx && sx.name) || '').trim() || 'Untitled session';
  /** The EVENT's own fields that moved since `baseline`, as `GLB-45` field
      rows for the *Event details* card.
      🚩 SESSIONS ARE NO LONGER DIFFED HERE (2026-12-02). Since 2026-12-01 a
      live session holds its edits against its OWN baseline
      (`publishedSnapshot`) until its own publish, so this page's
      page-open snapshot was listing session edits that an event publish did
      not actually put live. The Sessions and Time slots cards now come from
      the builder (`publishSummaryHtml`) and read the sessions' own held
      changes — the same rows the session kebab's summary draws. */
  const textish = v => (v == null || typeof v === 'string' || typeof v === 'number' ? String(v == null ? '' : v) : '');
  function eventRows() {
    const was = baseline;
    const now = snapOf(live);
    return EVENT_FIELDS.filter(([k]) => JSON.stringify(was[k]) !== JSON.stringify(now[k]))
      .map(([k, label]) => ({ change: {
        label,
        /* A value that is not text (resources, reuse) folds to *Updated* —
           `GLB-45`'s own rule for a value it cannot print in a card. The
           category is an id, so it folds too. */
        currentText: k === 'folderId' ? '' : textish(now[k]),
        previousText: k === 'folderId' ? '' : textish(was[k]),
      } }));
  }

  const dayOf = iso => {
    const d = iso ? new Date(iso) : null;
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d && !isNaN(d) ? `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : 'No date';
  };
  const timeOf = iso => {
    const d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
  };

  /** First publish: the event card and a short list of its sessions.
      🚩 SIMPLER, WITH ART (owner call 2026-11-27: *"design this card better
      with illustration like we did for assessment, on the right side it is
      just too much information, just keep it simple"*). The card takes
      `DOM-158`'s `--art` treatment — cover band, then a two-column fact grid —
      with the event's own picture (`ilt-event-illustration.svg`, the one
      `DOM-145` draws beside the builder). The right column is one line per
      session — name, Draft tag, *date · N time slots · mode* — under a
      *Sessions* heading; the per-slot breakdown went. */
  function firstPublishHtml(only) {
    const list = only || (live.sessions || []).filter(sx => !sx.cancelled);
    /* SESSIONS ONLY (owner call 2026-11-27: *"just keep sessions here,
       nothing else adds value"*) — slots, mode and provider came out. */
    const facts = [`${list.length} session${list.length === 1 ? '' : 's'}`];
    const card = `
      <div class="pub-asm pub-asm--art">
        <div class="pub-asm__cover" aria-hidden="true">
          <img class="pub-asm__art pub-asm__art--wide" src="../src/assets/img/ilt-event-illustration.svg" alt="">
        </div>
        <div class="pub-asm__body">
          <p class="pub-asm__kind">ILT event${live.code ? ` · ${escH(live.code)}` : ''}</p>
          <p class="pub-asm__title">${escH(String(live.name || '').trim() || 'Untitled event')}</p>
          ${live.description ? `<p class="pub-asm__desc">${escH(live.description)}</p>` : ''}
          <ul class="pub-asm__facts pub-asm__facts--grid">${facts.map(f => `<li>${escH(f)}</li>`).join('')}</ul>
        </div>
      </div>`;
    const firstDay = sx => (sx.slots || []).map(x => x.start).filter(Boolean).sort()[0] || null;
    const rows = list.length ? list.map(sx => {
      const sl = sx.slots || [];
      return `
      <div class="pub-ilt__sess">
        <span class="pub-ilt__name">${escH(sessName(sx))}${sx.published ? ''
          : ' <span class="course-table__status pub-ilt__draft" data-tone="neutral">Draft</span>'}</span>
        ${/* *Starts <date>, N time slots* (owner call 2026-11-27: *"keep this as
             starts <Date>, X time slots, remove the in person online part"*). */''}
        <span class="pub-ilt__meta">${firstDay(sx) ? `Starts ${escH(dayOf(firstDay(sx)))}` : 'No date yet'}, ${
          sl.length} time slot${sl.length === 1 ? '' : 's'}</span>
      </div>`;
    }).join('') : `<p class="pub-ilt__none">${only ? 'No sessions are waiting for approval with this ILT.'
      : 'No sessions yet — learners will see the event with nothing to register for.'}</p>`;
    return `
      <div class="pub-split pub-split--half">
        <div class="pub-split__card">${card}</div>
        <div class="pub-split__facts pub-ilt__list sds-scroll"><h4 class="pub-split__facts-h">Sessions</h4>${rows}</div>
      </div>`;
  }

  function openPublishSummary() {
    const first = !baseline;
    const approval = needsApproval();
    const drafts = builder.draftSessions();
    /* `DOM-163`'s SYSTEM SCOPE (owner call 2026-12-02) — the event's own
       fields plus every live session's held changes, drawn by the same
       renderer the session kebab's summary uses. */
    const evRows = first ? [] : eventRows();
    const held = first ? [] : builder.heldSessions();
    /* Nothing moved and nothing waiting — a toast, as on every other builder. */
    if (!first && !evRows.length && !held.length && !drafts.length) {
      LMSToast.neutral('No changes detected — nothing to publish.');
      return;
    }
    /* 🚩 ONE BANNER, ONE CHECKBOX FOR EVERY SESSION THAT IS WAITING (owner
       call 2026-12-03: *"we dont need 2 banners for these, merge into one
       banner with a single checkbox, write a better copy to tell about
       it"*). It was two plates — live sessions' held edits (ticked) and
       never-published sessions (unticked). Both kinds are now listed in the
       Sessions card above it, so one box says *publish what is listed*.
       🚩 TICKED BY DEFAULT, drafts included — Claude's call when merging the
       two defaults: every session it will publish is named in the card, and
       a draft that is not ready is still refused by its own gate and named in
       the toast (`publishDraftSessions`). Unticked, the rows grey and nothing
       but the event goes.
       🚩 DRAFTS COUNT UNDER MAKER/CHECKER TOO SINCE 2026-12-29 (owner call:
       *"it should be same first time publish popup with send for approval …
       if publish all sessions is unchecked then only the top banner will be
       there"*). They were left out until then. Ticked, each is sent with the
       event and carries its own strip; unticked, only the event is sent. */
    const n = drafts.length;
    const h = held.length;
    let withAll = true;
    const total = n + h;
    const one = total === 1;
    const kinds = [];
    if (h) { kinds.push(one ? 'It has unpublished edits' : `${h} ${h === 1 ? 'has' : 'have'} unpublished edits`); }
    if (n) { kinds.push(one ? 'It has never been published' : `${n} ${n === 1 ? 'has' : 'have'} never been published`); }
    const later = approval
      ? ` Untick to leave ${one ? 'it' : 'them'} out of this submission.`
      : ` Untick to leave ${one ? 'it' : 'them'} for now and publish ${one ? 'it from its' : 'each from its own'} menu later.`;
    const waitHtml = total ? builder.scopeAlertHtml({
      title: `${total} session${one ? ' is' : 's are'} waiting to be published`,
      names: held.map(sx => `${sessName(sx)} (edited)`).concat(drafts.map(sx => `${sessName(sx)} (new)`)),
      text: `${kinds.join(' and ')}.${later}`,
      check: { attr: 'data-pub-ilt-all', checked: withAll,
               label: approval ? `Send ${one ? 'it' : 'them'} for approval with the ILT`
                               : (one ? 'Publish it with the ILT' : total === 2 ? 'Publish both with the ILT' : `Publish all ${total} with the ILT`) },
    }) : '';
    /* New draft sessions are listed in the Sessions card too (2026-12-03),
       greyed until their box is ticked. */
    const cards = first ? '' : builder.publishSummaryHtml({ scope: 'event', event: evRows, sessions: held, heldKey: 'sessions',
      drafts, draftKey: 'drafts' });
    const body = first
      ? firstPublishHtml()
      : (cards || '<p class="pub-ilt__none">No changes to the event since it was published.</p>');
    const greyOut = (key, out) => document.querySelectorAll(`.cf-modal [data-pubimp-held="${key}"]`)
      .forEach(c => c.classList.toggle('is-held', out));
    const onChange = e => {
      if (!e.target || !e.target.matches || !e.target.matches('[data-pub-ilt-all]')) { return; }
      withAll = e.target.checked;
      greyOut('drafts', !withAll);
      greyOut('sessions', !withAll);
    };
    document.addEventListener('change', onChange, true);
    const unbind = () => document.removeEventListener('change', onChange, true);
    LMSConfirm.open({
      title: approval ? LMSApproval.title('ilt', live.id) : (first ? 'Publish ILT' : 'Publish changes'),
      bodyHtml: `<div class="pub-ilt">${body}${waitHtml}</div>`,
      confirmLabel: approval ? LMSApproval.confirmLabel('ilt', live.id) : 'Publish',
      over: true,
      onConfirm: () => {
        unbind();
        if (approval) {
          /* Only what the approver could publish is sent; the rest is named. */
          const okHeld = builder.checkSessions(withAll ? held : []);
          const okDraft = builder.checkSessions(withAll ? drafts : []);
          const blocked = okHeld.blocked.concat(okDraft.blocked);
          const sessions = {};
          okHeld.done.forEach(id => { sessions[id] = 'changes'; });
          okDraft.done.forEach(id => { sessions[id] = 'first-publish'; });
          const event = first || !!evRows.length;
          if (blocked.length) {
            LMSToast.error(`${blocked.length} session${blocked.length === 1 ? '' : 's'} could not be sent for approval: `
              + blocked.map(x => `${x.name} (needs ${x.why.join(', ')})`).join('; ') + '.');
          }
          if (!event && !Object.keys(sessions).length) {
            if (!blocked.length) { LMSToast.neutral('No changes detected — nothing to send for approval.'); }
            builder.render();
            return;
          }
          sendForApproval({ event, sessions, name: String(live.name || '').trim() || 'Untitled event' });
          return;
        }
        const heldRes = (withAll && h) ? builder.publishHeldSessions() : null;
        const res = (withAll && n) ? builder.publishDraftSessions() : null;
        finishPublish(res, heldRes);
      },
      onCancel: unbind,
    });
    if (window.LMSTooltip && LMSTooltip.bind) {
      const m = document.querySelector('.cf-modal:last-of-type');
      if (m) { LMSTooltip.bind(m); }
    }
  }

  function finishPublish(res, heldRes, opts) {
    const approved = !!(opts && opts.approved);
    /* An event answers "may this be offered?", so publishing it is the four-state
       content question (B6.9). Its SESSIONS each answer "what is happening to
       it?" and are published one at a time from their own row — an event that
       published every draft batch with it would schedule dates nobody had
       finished setting up. */
    /* THE WRITE GOES TO `GLB-51` WHERE THERE IS A RECORD TO WRITE (2026-11-12).
       `live.status` is still set either way, because the badge and the card
       read it; the store call is what makes it survive the tab, and what makes
       `ILT-01`'s row agree with this bar a second later. */
    if (live.id && window.LMSIltActions && LMSIltActions.recordOf(live.id)) {
      LMSIltActions.setStatus(live.id, 'published');
    }
    live.status = 'published';
    live.dirty = false;
    baseline = snapOf(live);
    renderNav();
    builder.render();
    const drafts = live.sessions.filter(s => !s.published && !s.cancelled).length;
    /* Sessions the checkbox could not schedule — named, so the admin knows
       which rows still need work (2026-11-27). */
    /* Held session changes a gate refused (2026-12-02) — named the same way. */
    if (heldRes && heldRes.blocked.length) {
      LMSToast.error(`Changes to ${heldRes.blocked.length} session${heldRes.blocked.length === 1 ? '' : 's'} could not be published: `
        + heldRes.blocked.map(b => `${b.name} (needs ${b.why.join(', ')})`).join('; ') + '.');
    }
    if (res && res.blocked.length) {
      LMSToast.error(`${res.blocked.length} session${res.blocked.length === 1 ? '' : 's'} could not be published: `
        + res.blocked.map(b => `${b.name} (needs ${b.why.join(', ')})`).join('; ') + '.');
    }
    /* SDS SUCCESS, AND IT SAYS WHERE IT IS GOING (owner call 2026-11-25:
       *"event published should be success toast and say - event published -
       redirecting to management.."*). The redirect below is a second or two
       away, so the toast names it — a page that changes under the admin with
       no warning reads as a glitch. The draft-session count is kept: it is the
       one thing still to do, and it is what the longer delay exists for. */
    const going = !!live.id;
    const left = drafts ? ` ${drafts} session${drafts === 1 ? '' : 's'} still draft.` : '';
    /* The approver's toast names the maker instead (`GLB-57`, 2026-12-02). */
    if (approved) {
      LMSApproval.approvedToast('ilt', live.id, opts.name || String(live.name || '').trim() || 'Untitled event', opts.did);
    } else {
      LMSToast.success(drafts
        ? `Event published.${left}${going ? ' Redirecting to management…' : ''}`
        : (going ? 'Event published — redirecting to management…' : 'Event published.'));
    }
    /* 🚩 ON TO THE MANAGEMENT VIEW (owner call 2026-11-25: *"after ILT save and
       publish, user should be redirected to the management view"*) — `ILT-03`,
       the event's sessions, registrations and attendance, which is where the
       work goes once the event is live. `CRS-03`'s publish → `CRS-10` already
       does this, and the same two rules carry over: DEFERRED, so the toast is
       read before the page goes (a toast dies with its page), and longer when
       it names draft sessions still to publish. Only with an id — an event
       that is not yet a record has no management page to land on. */
    if (live.id) {
      setTimeout(() => {
        location.href = LMSSpaceStore.go(`ilt-management.html?id=${encodeURIComponent(live.id)}`);
      }, drafts ? 2600 : 1200);
    }
  }


  /* THE BUILDER. `onChange` is the page's whole share of an edit: the record is
     the builder's to change and the record BAR is the page's to keep honest. */
  /* 🚩 NO SHELL CHOICE ANY MORE (2026-11-10). This read `params.get('ui')` and
     added `.epg__card--wide` + `.epg--flush` for the split layout; both the
     branch and the two classes went with that layout. The card stays at eight of
     the grid's twelve columns, which is the measure a form read top to bottom
     wants and what this page has always opened at. `params` is still read for
     `?id=` above. */

  const builder = LMSIltBuilder.mount($('ievCard'), {
    record,
    /* `inline` since 2026-11-24 — see the bar's actions above. */
    eventSettings: 'inline',
    /* THE RECORD'S COLUMN, NOT THE BAND (owner call 2026-11-11: *"for ILT also,
       follow the same layout that we recently updated for standalone assessment
       builder … put the illustration in the right 2 empty columns"*). The same
       pair `assessment-builder-v2.js` passes `DOM-147`, and the same contract:
       the component paints the column, this page owns only the `grid-column` it
       sits in. `CRS-03`'s ILT pane passes neither and keeps its band. */
    hero: 'aside',
    asideEl: $('ievAside'),
    /* `GLB-59`'s space selector in the card's chrome row (owner call
       2026-12-23) — the library page's, not `CRS-03`'s pane's. */
    spaceStrip: true,
    /* THIS PAGE'S `LMSFolders` IS BOUND TO THE SHARED CONTENT SHELF (see the
       init above), so it is allowed to extend it — which is what the hook says.
       `CRS-03` passes nothing, because there the singleton holds course
       Categories; see `categoryField`. */
    categoryAdd: name => (window.LMSFolders ? LMSFolders.add(name, null) : null),
    /* `GLB-57` FOR THE HELD SESSION CHANGES (2026-12-01): the banner, the
       strip and the kebab say *pending approval* / *Send for approval* where
       this admin may only submit. Read off `record.id`, not `needsApproval()`:
       that one reads `live`, which is not assigned until after this mount and
       the first render calls this. `eventId` is what `LMSApproval.toast` names
       the approver from. */
    approval: () => !!(window.LMSApproval && record.id && LMSApproval.needs('ilt', record.id)),
    /* The approver's banner words while the held changes wait on this admin
       (owner call 2026-12-02); '' otherwise. Read off `record.id` for the
       same reason as `approval`. */
    review: () => (window.LMSApproval && record.id && LMSApproval.reviewing('ilt', record.id)
      ? LMSApproval.reviewBannerText('ilt', record.id) : ''),
    pendingBanner: () => (window.LMSApproval ? LMSApproval.pendingBanner('ilt', record.id) : null),
    eventId: record.id || null,
    /* What is waiting, session by session, and the way a session's own menu
       sends one (2026-12-29) — see `submissionFor` / `sendForApproval`. */
    submission: () => submissionFor(record.id),
    onSubmit: sendForApproval,
    /* The approver's check and cross on one session (2026-12-29). */
    onReviewSession: reviewSession,
    /* A session's first publish in a draft event publishes the event too
       (owner call 2026-12-03 — see `publishFirstSession` in the builder). The
       event's gate is this page's (`flagName`), and so is the write: `GLB-51`
       where there is a stored record, the status on `live`, `DOM-163`'s
       baseline and the bar. No redirect — the admin is mid-way through
       publishing sessions one at a time. Read at press time, so `builder`
       and `live` exist by then. */
    canPublishEvent: () => builder.flagName(),
    onEventPublish: () => publishEventInPlace(),
    onChange: () => renderNav(),
  });

  /* THE BUILDER'S RECORD, NOT THE ONE HANDED TO IT (bug, 2026-09-22).
     -------------------------------------------------------------------------
     `mount()` takes the record as a SEED — `Object.assign(blank(), cfg.record)`,
     so a partial record gets the defaults — which means the object it edits is a
     COPY and this page's `record` stops being the event the moment anything is
     typed. Two things were broken by it and both are the whole point of the
     page: the crumb went on reading *New Event* however the event was named, and
     **Save and Publish refused every new event** with "the event needs a name",
     because it was reading the name off a record nobody had written to. Nothing
     about it looked wrong, which is why it survived: the field held the text, the
     card rendered it, and only the two things that read `record` disagreed.

     `live` is the builder's own object, so the page reads and writes the record
     the builder is editing. `record` above stays the SEED it always was — it is
     what gets passed IN, and renaming it would make the load code read as if it
     were mutating something live. */
  const live = builder.record();
  /* `DOM-163`'s baseline — the event as this page opened it, when it has been
     live (see `openPublishSummary`).
     🚩 A SEEDED `publishedWas` MOVES THE BASELINE BACK (2026-12-29) — for the
     approver scenarios (`ilte_007`), the event's own fields were
     edited before the page opened, so the page-open snapshot is the NEW value
     and would diff to nothing. Laying `live.publishedWas` over a copy makes the
     baseline the OLD value, so `eventRows()` shows the Event details change the
     maker submitted. Preview-only; a real store keeps this snapshot on publish. */
  baseline = (live.status === 'published' || live.status === 'unpublished')
    ? snapOf(live.publishedWas && !(window.LMSApproval && LMSApproval.decisionOf('ilt', live.id, 'event') === 'approved') ? Object.assign({}, live, live.publishedWas) : live)
    : null;

  /* ---- `GLB-52`'s host wiring ---------------------------------------------
     The module owns the verbs; this page owns the bar and the card. `changed`
     is the whole contract, and on this surface it is smaller than `ILT-01`'s:
     there is no list to re-read, only a badge and a primary that have to agree
     with the record the module just wrote. */
  if (window.LMSIltActions) {
    LMSIltActions.init({
      source: 'ILT-02',
      changed: () => {
        const rec = live.id ? LMSIltActions.recordOf(live.id) : null;
        if (rec) { live.status = rec.status; }
        renderNav();
        builder.render();
      },
      toast: (m, o) => LMSToast.show(m, o),
    });
  }

  renderNav();
  if (awaiting()) { applyApprovalLock(); }

  /* THE APPROVER LANDS ON THE SUMMARY (owner call 2026-12-02) — once, on
     arrival, and only when the event would pass the name gate a press of
     *Approve and Publish* runs; a nameless event opens on its form, which
     is where the gate would send the admin anyway. */
  if (reviewing() && String(live.name || '').trim()) { openReview(true); }

  /* FOCUS A NEW EVENT'S NAME, whichever shell drew it. `[data-iev-name]` is the
     builder's own hook and is identical in both — which is what this used to
     approximate with a pair of layout-specific class names, one of which
     (`.loe-name__input`) stopped existing when the name became an ordinary SDS
     field on 2026-11-10. The hook is the contract; the classes never were. */
  if (!live.name) {
    const el = document.querySelector('#ievCard [data-iev-name]');
    if (el) { el.focus(); }
  }
})();
