/* =============================================================================
   `ASM-02.C` · Assessment builder, single panel — the PAGE
   -----------------------------------------------------------------------------
   The builder is `DOM-147` (`lms-assessment-authoring.js`), a component with two
   hosts: this page and `CRS-03`'s pane (owner call 2026-09-09). What is left
   here is what belongs to a page rather than to the builder: the record bar, the
   learner preview, loading from the store, and publish.
   ============================================================================= */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED);

  /* `?id=` opens a stored record; nothing opens a new one.
     The mapping this used to do inline now lives in the component as
     `fromSeed` (2026-09-30) — `CRS-03` opens borrowed assessments in edit mode
     and needs the identical conversion, and three of the fields are renamed
     across the two shapes, so one copy of that list is the only safe number. */
  const record = (() => {
    const id = new URLSearchParams(location.search).get('id');
    const existing = id ? LMSAssessmentStore.get(id) : null;
    return existing ? LMSAssessmentAuthoring.fromSeed(existing) : LMSAssessmentAuthoring.blank();
  })();

  const asm = LMSAssessmentAuthoring.mount($('abPaneBody'), {
    record,
    /* THIS PAGE DRAWS SETTINGS ITSELF (owner call 2026-09-22: *"move this
       settings as a button beside Save and Publish"*). The module's floating
       gear over the overview artwork exists for a host with no record bar —
       `CRS-03`'s pane — and this page has had one all along, so it was one
       control in two places with the wrong one showing. */
    /* 🚩 `inline` SINCE 2026-11-24 (owner call: *"put the settings icon where
       we had attachment icon before this for LO, assessment and ILT"*). The
       gear moves from this bar to the card's chrome row, into the corner the
       resources paperclip held before resources moved under the evaluators.
       Reverses 2026-09-22's `host` by owner call; the bar's gear is removed
       below so the control is not in two places. */
    settings: 'inline',
    /* THE ART AND THE KIND LINE GO IN THE PAGE'S OWN COLUMN (owner call
       2026-11-10). This page's grid has three columns to the right of the form
       that were empty; `CRS-03`'s pane has none, which is why this is a host
       option and not a change to the component. See the `<aside>` in the HTML. */
    hero: 'aside',
    asideEl: $('abvAside'),
    /* `GLB-59`'s space selector in the card's chrome row (owner call
       2026-12-23) — the library page's, not `CRS-03`'s pane's. */
    spaceStrip: true,
    onChange: () => renderNav(),
    /* `GLB-57`'s approver (owner call 2026-12-02): while Maya Rao's held
       edits wait on this admin, `GLB-45`'s banner says whose they are and
       offers no discard. `reviewing` is hoisted; `record.id` is set here. */
    /* `GLB-57`'s maker, once submitted (owner call 2026-12-24). */
    pendingBanner: () => (window.LMSApproval ? LMSApproval.pendingBanner('assessment', record.id) : null),
    bannerText: () => (reviewing() ? LMSApproval.reviewBannerText('assessment', record.id) : ''),
  });

  /* 🚩 THE DIRTY FLAG LIVES IN THE COMPONENT, NOT IN `record` (2026-11-04).
     `mount()` takes `record` and does `Object.assign(blank(), record)` — a COPY
     — so `touch()` sets `dirty` on the component's own state and the page's
     object never hears about it. `record.dirty` has therefore been permanently
     false since this page was written. Nothing showed, because the only thing
     reading it was the `state` option below — which `GLB-15.builder` accepts and
     does not render (§12; the retired two-panel builder passed it too, equally
     silently). Found while gating the new Discard item on the same condition,
     where it would have been dead on arrival for the same reason.
     Guarded against `asm` being undefined, because `mount` can notify during
     its own first render — before the `const` above is bound. */
  const isDirty = () => !!(typeof asm !== 'undefined' && asm && asm.record().dirty);

  /* 🚩 THE NAME ON SCREEN, READ FROM THE FORM (owner-reported 2026-11-12:
     *"when i am adding a name, it does not reflect in the header"*).
     -----------------------------------------------------------------------
     The same split `isDirty()` records directly above, caught a third time:
     `mount()` takes `record` and COPIES it, so every keystroke in the Name
     field lands on the component's state and `record.title` is whatever the
     record was called when the page loaded — the empty string, on a new one.
     The breadcrumb read `record.title`, so it said *New Assessment* for as
     long as the page stayed open, however much had been typed. `onChange` was
     already repainting the bar on every edit; it was repainting it from the
     wrong object.

     One reader, because the preview panel's heading made the identical read
     and would have gone on saying *New Assessment* over an assessment with a
     name. Guarded against `asm` being undefined for `isDirty`'s reason: `mount`
     notifies during its own first render, before the `const` is bound. */
  const liveTitle = () => {
    const live = (typeof asm !== 'undefined' && asm) ? asm.record().title : record.title;
    return String(live || '').trim() || 'New Assessment';
  };

  /* IS THERE A RECORD IN THE STORE YET — the one question both kebab items turn
     on, so the bar and the menu read it from one place rather than each deciding
     for itself whether this draft exists. */
  const isSaved = () => !!(record.id && LMSAssessmentStore.get(record.id));

  /* `GLB-47` on this page too — the kebab's Copy link and Audit log go through
     the same module `OBJ-01`'s assessment rows use. No `changed` of its own:
     neither item writes to the record, so there is nothing for the bar to
     repaint. */
  if (window.LMSAssessmentActions) {
    LMSAssessmentActions.init({ source: 'ASM-02.C' });
  }

function renderNav() {
  LMSNav.builder({
    /* 🚩 THE RECORD'S STATUS, beside its name (owner call 2026-10-13: *"add
       status badge here like we have for course status as well"*). `GLB-15` has
       taken `{ label, tone }` on a crumb since 2026-09-28 — `CRS-03` passes one
       and this builder never did, so an admin deep in an editor had no statement
       anywhere on screen of whether what they were editing was live.
       `LMSAssessmentStore.statusMeta` is the vocabulary, so this badge and
       `ASM-01`'s table column cannot disagree; `null` for an unknown status
       renders nothing rather than a raw key. */
    crumbs: [{ label: 'Assessments', href: 'assessments.html' },
             { label: liveTitle(),
               badge: LMSAssessmentStore.statusMeta(record.status || 'draft') }],
    tabs: [],
    actions: [
      /* 🚩 THE WEIGHTS ARE SWAPPED (owner call 2026-11-13: *"interchange
         settings and preview. make preview as secondary button and settings as
         icon"*), which REVERSES which of the two gives up its label.
         -------------------------------------------------------------------
         The constraint is unchanged and still the reason only one of them is
         worded: two labelled tertiaries either side of one primary is three
         words competing for the same corner. What changes is which one wins the
         word, and the owner's answer is the better one — the old rule picked
         the glyph that was *easiest to recognise* (an eye) and gave the label to
         the one that was *least worth reading* (a gear is the most settled icon
         in the suite; nobody has had to learn it since 2015). Preview is the
         action an admin takes once per record and hesitates over, because what
         it does depends on what it opens; Settings is the one they take twenty
         times and already know the shape of. The label belongs on the hesitant
         one.
         Order is interchanged too, not just the weights: the glyph leads, the
         worded tertiary sits next to the primary, which is the arrangement this
         strip has always had — only the occupants moved.
         🚩 `ILT-02` CARRIES THE IDENTICAL PAIR and was changed in the same
         breath. Its own comment cites this bar as the source of the rule, so
         leaving it would have left the two record bars disagreeing about which
         of their two tertiaries is worth a word — which is exactly the drift
         both comments were written to prevent. `OBJ-02` keeps its labelled
         Settings: it has no Preview, so there is no competition to resolve and
         a lone glyph in the corner would be a puzzle rather than a saving.
         The gear's full label stays as its `aria-label` and its `GLB-16`
         tooltip. */
      /* (No gear here since 2026-11-24 — it is on the card. See `settings`.) */
      /* Worded, and the full phrase is the label now that it is drawn — *Preview*
         alone would ask *preview as whom?*, which is the question the
         `aria-label` was answering all along. */
      { key: 'preview', label: 'Preview', icon: 'eye' },
      /* *Save and Submit* where this admin may only submit (`GLB-57`);
         *Approve and Publish* where the held edits wait on this admin's
         approval (owner call 2026-12-02: *"on the top there will be approve
         and publish as main option instead of save and publish"*). */
      /* Gone while the submission waits — *Recall* is on the banner (owner
         call 2026-12-24, `CRS-03`'s rule). */
      ...(awaiting() ? [] : [{ key: 'publish',
        label: reviewing() ? LMSApproval.REVIEW.primary
          : (needsApproval() ? LMSApproval.primaryLabel('assessment', record.id) : 'Save and Publish'),
        primary: true, split: true }]),
      /* 🚩 WITHHELD UNTIL THE RECORD EXISTS (2026-11-10). The kebab holds
         `GLB-47`'s Copy link and Audit log and nothing else since the route to
         the retired two-panel builder was deleted — and both of those are
         withheld on a record that has never been saved (see the `more` branch).
         An always-present kebab would therefore open an EMPTY box on a new
         draft, which is worse than no kebab: a control that opens nothing reads
         as broken rather than as not-yet-applicable. `save()` repaints this bar,
         so the first draft save brings it in. */
    /* 🚩 ALWAYS DRAWN SINCE 2026-12-10 (owner call: *"when in draft, it should
       only say discard, after first publish it should say copy link and audit
       log"*). The empty-box reason above is gone: a draft's menu is *Discard*,
       so it is never empty. See the `more` branch. */
      { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
    ],
    onAction: onNavAction,
    state: isDirty() ? 'Unsaved changes' : (record.mode === 'edit' ? 'Saved' : ''),
  });
}

function onNavAction(key, anchor) {
  if (key === 'preview') { openPreview(); return; }
  if (key === 'settings') { asm.openSettings(); return; }
  if (key === 'publish') { publish(); return; }
  /* SAVE AS DRAFT LIVES UNDER THE SPLIT'S CARET (owner call 2026-09-24: *"save as
     draft should be with this button and not in kebab menu. Kebab menu will only
     have discard and leave"*), which is what `CRS-03` has always done and what
     the split button is FOR: one control, two ways to commit. Saving without
     publishing is a variant of Save and Publish; it is not a record action like
     version history or discard, and it had been sitting with those.

     🚩 The caret was DEAD on both assessment builders until this. `GLB-15` emits
     `publish:more` for any `split: true` action and neither `onNavAction`
     answered it, so the chevron beside the primary opened nothing — for as long
     as the split button has been in this bar. Nobody reported it, which is what a
     control with no handler looks like: not broken, just inert. */
  /* 🚩 DISCARD MOVED UNDER THE CARET, BESIDE SAVE AS DRAFT (owner call
     2026-11-04: *"Discard all changes should be with 'save and publish' menu
     button like other LOs"*).
     -----------------------------------------------------------------------
     `OBJ-02`'s publish split has held exactly this pair since 2026-11-02 — and
     the word is *Discard all changes*, not *Discard and leave*, because it is
     the same act there and a second phrasing for one verb is two things as far
     as a reader is concerned. The caret is the right home for the same reason
     Save as draft was moved into it on 2026-09-24: this control is *what do I
     do with the edits I have made*, and all three answers belong together.

     🚩 WITHHELD WHEN THERE IS NOTHING TO DISCARD, the gate `OBJ-02` uses — the
     item appears exactly when there are unsaved changes, never as a live-looking
     control that reverts nothing. `isDirty()` is this page's version of
     `hasPendingChanges()` — see its own note above for why `record.dirty` was
     not it.
     🚩 AND IT STILL LEAVES. There is no in-place revert on this page — the
     component holds the edits and has no baseline to restore to (`OBJ-02` has
     `GLB-45`'s published version to fall back on; an assessment has no version
     store, §12) — so discarding is navigating away without saving, which is what
     the old item did. The label says *all changes* rather than *and leave*
     because that is what is being lost; the confirm says where you end up. */
  if (key === 'publish:more' && reviewing()) {
    /* 🚩 ONE ROW FOR THE APPROVER (owner call 2026-12-02: *"send back as
       option in that menu button which opens the popup with send back message
       box mandatory"*). Save as draft and Discard come out: the edits are the
       maker's, and *Send Back* is how the approver refuses them. The dialog
       and its mandatory message are `GLB-57`'s. */
    /* *Reject* since 2026-12-03 (owner call: *"instead of send back, have a
       reject button which shows the popup with summary of changes along with
       a rejection reason box"*) — the summary's own cards, through
       `confirmPublishChanges({ reject })`. */
    LMSMenu.open(anchor, [{ value: 'reject', label: LMSApproval.REVIEW.reject }], v => {
      if (v !== 'reject') { return; }
      confirmPublishChanges({ review: true, reject: true });
    }, { align: 'right' });
    return;
  }
  if (key === 'publish:more') {
    /* 🚩 THE GATE IS NOW *IS THERE ANYTHING TO DISCARD*, NOT *HAS THE FORM BEEN
       TYPED IN* (2026-11-05). `isDirty()` answers only for the current session,
       and a published assessment that was draft-saved yesterday has real pending
       changes with a clean dirty flag — the item would have been withheld at
       exactly the moment the banner above was offering the same undo. Two
       readings of one question, which is what `hasPendingChanges()` exists to
       stop. Both still count: a never-published draft has no baseline and only
       the dirty flag can speak for it. */
    const canDiscard = isDirty() || (asm.isPublished() && asm.hasPendingChanges());
    const items = [{ value: 'draft', label: 'Save as draft' }].concat(canDiscard
      ? [{ separator: true }, { value: 'discard', label: 'Discard all changes', danger: true }]
      : []);
    LMSMenu.open(anchor, items, v => {
      if (v === 'draft') { save('draft'); LMSToast.show('Saved as a draft.'); return; }
      if (v === 'discard') { confirmDiscard(); }
    }, { align: 'right' });
    return;
  }
  if (key === 'more') {
    /* 🚩 COPY LINK AND AUDIT LOG (owner call 2026-11-04: *"here also it should
       have copy link and audit log"*, in the same breath as the row kebab's).
       `GLB-47.menuFor(_, 'page')` is that pair, and it is the same list
       `OBJ-01`'s assessment rows are built from — the whole reason the module
       exists is that this kebab and that one act on one record.

       🚩 WITHHELD ON A RECORD THAT HAS NEVER BEEN SAVED. A link to an
       assessment that is not in the store opens nothing, and an audit log is
       about what HAPPENED — nothing has happened to an unsaved draft. The same
       rule `OBJ-02`'s kebab follows for the same two items — and the reason
       `renderNav` withholds the whole kebab until then, now that these two are
       everything it holds. */
    /* 🚩 A DRAFT GETS *DISCARD* ONLY (owner call 2026-12-10, see `renderNav`),
       saved or not — the same menu `OBJ-02`, `ILT-02` and `CRS-03` show. Copy
       link and Audit log arrive with the first publish. Nothing unsaved means
       nothing to lose, so it just leaves; otherwise `confirmDiscard` asks. */
    if (!isSaved() || (record.status || 'draft') === 'draft') {
      LMSMenu.open(anchor, [{ value: 'discard', label: 'Discard', danger: true }], v => {
        if (v !== 'discard') { return; }
        if (isDirty()) { confirmDiscard(); return; }
        location.href = LMSSpaceStore.go('assessments.html');
      }, { align: 'right' });
      return;
    }
    if (!window.LMSAssessmentActions) { return; }
    LMSMenu.open(anchor, LMSAssessmentActions.menuFor(record, 'page'),
      v => LMSAssessmentActions.run(v, record), { align: 'right' });
  }
}

/* =============================================================================
   *Discard all changes* — TWO ACTS WEARING ONE LABEL, and which one it is
   depends on whether there is anything to go back TO (2026-11-05)
   -----------------------------------------------------------------------------
   This item used to navigate away, and the note above it said why: *there is no
   in-place revert on this page — the component holds the edits and has no
   baseline to restore to*. `GLB-45` is that baseline, so the published case now
   does what `OBJ-02` does — puts every tracked field back and stays on the page.

   🚩 THE DRAFT CASE IS UNCHANGED AND MUST BE. A record that has never been live
   has no published version; *discard* there can only mean *throw away what is on
   screen*, and the only place that leaves you is the list. One label, because it
   is one promise (*the edits I have made stop existing*); two endings, because
   the two records genuinely differ in where that leaves you — and the confirm
   says which.
   ========================================================================== */
function confirmDiscard() {
  if (asm.isPublished() && asm.hasPendingChanges()) { discardToPublished(); return; }
  LMSConfirm.open({
    title: 'Discard All Changes',
    bodyHtml: '<p style="margin:0">Everything written since the last save is lost, and you go back '
      + 'to the assessment list.</p>'
      + (record.mode === 'edit'
        ? '<p style="margin:12px 0 0">The saved version of this assessment is untouched.</p>'
        : '<p style="margin:12px 0 0">Nothing has been saved yet, so no record is left behind.</p>'),
    confirmLabel: 'Discard',
    danger: true,
    onConfirm: () => { location.href = LMSSpaceStore.go('assessments.html'); },
  });
}

/* What the STORE is currently holding that differs from the published version —
   as opposed to what is merely on screen.
   🚩 THE TWO HALVES COME BACK DIFFERENTLY, and the distinction is the audit
   log's. A discard can be pressed over changes that exist only in the form (the
   banner does not wait for a draft save), and rewriting the store for those is a
   write that reverses nothing with a log entry under it recording somebody
   discarding work that was never kept. So the STORE and the LOG see only this
   list; the typed half is undone by the component and leaves no trace, which is
   what an unsaved edit has always done on this page. */
function storedChanges() {
  const rec = record.id ? LMSAssessmentStore.get(record.id) : null;
  /* `DOM-147.storedChanges` since 2026-11-25 — the listing's mark asks the same
     question, and a seeded `heldBack` record now counts here too, so discarding
     its change writes the store and the mark clears. */
  return rec ? LMSAssessmentAuthoring.storedChanges(rec) : [];
}

function discardToPublished() {
  const stored = storedChanges();
  /* The component owns the dialog so the banner's revert icon and this menu item
     ask one question — see `confirmDiscardAll` in `DOM-147`. It hands back the
     list it reverted; everything below is the half a HOST owns. */
  asm.discardChanges(() => {
    if (stored.length) {
      const was = LMSAssessmentStore.get(record.id);
      /* 🚩 THE STATUS IS CARRIED, NOT RE-DERIVED. Discarding changes is not
         unpublishing: the record stays exactly as live as it was, and the
         baseline survives with it (`LMSUnpublished.discard` deliberately keeps
         the snapshot — a published record this module thought had never been
         published would show no banner on the NEXT edit). */
      const rec = Object.assign({}, was, asm.toUpdate(), { status: was.status });
      LMSAssessmentStore.save(rec);
      if (window.LMSAuditLog) {
        /* AUDITED. Somebody's held work stops existing, and a log that records
           the draft save but not its reversal shows an edit that never ended. */
        LMSAuditLog.append({
          entityType: 'assessment', entityId: rec.id,
          action: 'assessment.changes_discarded',
          source: 'ASM-02.C',
          summary: `Discarded ${stored.length} unpublished change${stored.length === 1 ? '' : 's'}: `
                 + `${stored.map(c => c.label).join(', ')}. The published version was not affected.`,
        });
      }
    }
    record.status = asm.record().status;
    record.dirty = false;
    renderNav();
    /* NEUTRAL, never green (owner call 2026-10-13, on the object editor's). Green
       reads as *that worked, well done*, and a reversal is not an achievement. */
    LMSToast.neutral(`Changes discarded. “${asm.record().title || 'This assessment'}” is back to its published version.`);
  });
}

function openPreview() {
  if (!asm.questions().length) {
    LMSToast.error('Add a question first — there is nothing to sit yet.');
    return;
  }
  /* `GLB-41` owns the panel as of 2026-09-23 — see `ASM-01`, which wrote the
     original this file had copied. */
  LMSAssessmentPreview.open(asm.toRecord(), { title: liveTitle() });
}

const closePreview = () => LMSAssessmentPreview.close();

function save(status, opts) {
  const o = opts || {};
  const stored = record.id ? LMSAssessmentStore.get(record.id) : null;
  /* =========================================================================
     GLB-45 · THE BASELINE AND THE VERSION ARE STAMPED BEFORE THE RECORD IS BUILT
     -------------------------------------------------------------------------
     `markPublished` writes both onto the form's state, and `toUpdate()` reads
     the form — so the order matters and it is the only order that works. Doing
     it afterwards would save a record whose `publishedSnapshot` was the previous
     publish's, and the very next keystroke would draw chips against a baseline
     one version stale.

     🚩 AND ONLY ON A PUBLISH. A draft save must not move the baseline: three
     admins draft-saving in turn all have to see *Previous: what learners
     currently get*, which is the only baseline that answers the question the
     banner is asking. `LMSUnpublished`'s header argues this at length and names
     a second call site as the thing that would break it. This is the one. */
  let entry = null;
  if (status === 'published') {
    const was = currentVersionNo();
    const next = o.keepVersion ? was : nextVersionNo();
    /* 🚩 THE ENTRY IS BUILT HERE, WHERE `next` IS, and not in the dialog that
       asked for it. The dialog says *v1 → v2* from the record's own number; the
       real next version is the max of that and a seeded history, which can be
       higher. Built in two places, those two numbers disagree the first time an
       assessment carries seeded versions — and the one that would be wrong is
       the one written into the history. */
    if (next !== was) { entry = versionEntryFor(next, o.changes); }
    asm.markPublished(next);
  }
  /* `toUpdate` over a stored record, `toRecord` when there is none: the creation
     defaults belong to a record being MADE, and merging them over an existing one
     reset its attempts, its verified skills and its statistics (2026-09-30). */
  const rec = stored
    ? Object.assign({}, stored, asm.toUpdate())
    : asm.toRecord();
  /* `keepStatus` — a SUBMISSION of a live record (`GLB-57`, 2026-12-24). The
     edits are held and nothing goes live, but the record is still what learners
     have: writing *draft* here demoted `asm_012` the moment it was sent, under
     a toast saying the live version stays as it is. */
  if (o.keepStatus && stored && stored.status) { status = stored.status; }
  rec.status = status;
  /* The HISTORY entry, where the number actually moved. `ASM-01`'s
     `restoreAssessmentVersion` writes this exact shape and `assessmentVersions`
     reads it, so a version created here appears in the panel that restores it —
     §12 recorded for a year that saving an assessment produced no version at
     all, which is `L13` (*saving an edit IS the new version*) unmet. It is met
     for a PUBLISH; a draft save still records nothing, deliberately, because a
     draft is not a thing anybody has ever been shown. */
  if (entry) { rec.versions = [entry].concat(versionList()); }
  /* Published without a version change: the current entry takes the new values,
     so restoring that version gives what learners on it now have. */
  if (status === 'published' && o.keepVersion) {
    const no = currentVersionNo();
    rec.versions = versionList().map(v => (v.no === no
      ? Object.assign({}, v, { snapshot: versionSnapshotOf() }) : v));
  }
  record.id = rec.id;
  record.status = status;
  record.mode = 'edit';
  record.dirty = false;
  /* 🚩 THE COMPONENT'S OWN COPY HAS TO MOVE TOO (2026-11-05). `mount()` takes
     `record` and does `Object.assign(blank(), record)` — a COPY — so writing
     `record.status` here has never reached the form's state. It did not show
     while the only reader was the breadcrumb badge, which reads this object;
     `GLB-45` reads the component's, and a first publish that left the state
     saying *draft* would leave the record with no baseline and no banner for
     ever. The same split `isDirty()`'s note above already records. */
  const live = asm.record();
  live.id = rec.id;
  live.status = status;
  live.mode = 'edit';
  live.dirty = false;
  LMSAssessmentStore.save(rec);
  /* Repaint the form, not just the bar: a publish moves the baseline, so every
     chip, the banner and the deleted tag are now describing a comparison that
     no longer has two sides. Without this they stay on screen naming a previous
     value that IS the current one. */
  asm.render();
  renderNav();
  return rec;
}

/* The history this record already has — its own, or the seed's. `ASM-01`'s
   `assessmentVersions`, read the same way round so the two cannot disagree about
   which list is authoritative. */
function versionList() {
  const rec = record.id ? LMSAssessmentStore.get(record.id) : null;
  const own = rec && rec.versions;
  return ((own && own.length) ? own : ((window.LMS_ASSESSMENT_VERSIONS || {})[record.id] || [])).slice();
}

/* 🚩 THE VERSION THIS RECORD IS ACTUALLY ON — the max of what it CLAIMS and what
   its history SHOWS, and both halves are load-bearing.
   -----------------------------------------------------------------------------
   `OBJ-02` wrote down the first half on 2026-10-21: `_versions.seed.js` carries
   entries for a handful of records, so for every other one `max(history) + 1`
   computes **1** and a record at v1 publishes a major change, announces
   *Upgraded v1 → v2*, and stays at v1.

   🚩 THE SECOND HALF COST A SEPARATE BUG HERE (2026-11-05, caught by publishing
   `asm_001` and reading the store back). That record has NO `versionNo` in the
   seed — so it claims 1 — while `_versions.seed.js` gives it a history of 1, 2
   and 3. The dialog said *v1 → v2* and the record landed on **v4**: the next
   version was computed from both and the CURRENT one from the record alone, so
   the two numbers in front of the admin were not the two numbers being written.
   One function answers *where is this record now*, and every other number is
   derived from it — the chips, the history entry and the toast cannot disagree
   because there is nothing left for them to disagree about. */
function currentVersionNo() {
  const fromHistory = versionList().reduce((n, v) => Math.max(n, v.no || 0), 0);
  return Math.max(fromHistory, Number(asm.record().versionNo) || 1);
}

function nextVersionNo() {
  const current = currentVersionNo();
  if (!asm.isPublished() || !asm.versionMoves()) { return current; }
  return current + 1;
}

function versionEntryFor(no, changes) {
  return {
    no,
    at: new Date().toISOString().slice(0, 16),
    /* 🚩 No auth model in the preview, so every save is the same person — the
       same hard-coding `restoreAssessmentVersion` and `CRS-03` carry. §12.36. */
    by: { name: 'You', imageUrl: null },
    /* 🚩 §12.73's diff question, answered for this entity: the entry NAMES the
       panes that moved rather than claiming a field-by-field history nothing
       records. `DOM-115` prints `summary` when there is one and falls back to
       *Latest save* when there is not, so this is strictly more than the panel
       had — and it never says a field changed that nothing recorded. */
    summary: changes && changes.length
      ? `Published ${changes.length} change${changes.length === 1 ? '' : 's'}: `
        + LMSUnpublished.groupChanges(changes, CHANGE_GROUPS).map(g => g.label).join(', ')
      : null,
    snapshot: versionSnapshotOf(),
  };
}

function versionSnapshotOf() {
  return {
    title: asm.record().title.trim() || 'Untitled assessment',
    status: 'published',
    passingScore: asm.record().passingScore,
  };
}

/* The panes an assessment's changes can belong to, in the order the editor
   presents them. 🚩 THE LIST LIVES WITH THE HOST, never in `GLB-45` — the module
   knows how to group, not what an assessment's surfaces are called, and the same
   rule keeps `OBJ-02`'s three and `CRS-03`'s two out of it. */
const CHANGE_GROUPS = [
  { where: 'main',      label: 'Assessment Details', icon: 'file' },
  { where: 'questions', label: 'Questions',          icon: 'list' },
  { where: 'resources', label: 'Resources',          icon: 'clip' },
  { where: 'settings',  label: 'Settings',           icon: 'gear' },
];

/* `GLB-57` maker/checker (owner call 2026-11-27): this record may only be
   SUBMITTED by this admin. Both summaries keep their shape and swap their
   title and confirm; confirming saves the edits as held changes and records
   the submission instead of publishing. */
function needsApproval() { return !!(window.LMSApproval && record.id && LMSApproval.needs('assessment', record.id)); }
/* `GLB-57`'s OTHER HALF (owner call 2026-12-02): this admin is the CHECKER
   and the held edits are somebody else's — `asm_016`, seeded. Only for a
   published record: there is nothing to approve on a draft. */
function reviewing() {
  return !!(window.LMSApproval && record.id && record.status === 'published'
    && LMSApproval.reviewing('assessment', record.id));
}
function sendForApproval(opts) {
  const rec = save('draft', { keepStatus: true });
  LMSApproval.submit('assessment', record.id, opts);
  LMSApproval.toast('assessment', record.id, (rec && rec.title) || record.title);
  applyApprovalLock();
}
/* Submitted and waiting (owner call 2026-12-24: *"apply the same lock to LO,
   assessment and ILT"*): read only until recalled. */
function awaiting() { return !!(window.LMSApproval && record.id && LMSApproval.isPending('assessment', record.id)); }
let approvalLock = null;
function applyApprovalLock() {
  if (!window.LMSApproval) { return; }
  if (!approvalLock) {
    approvalLock = LMSApproval.bindLock({ kind: 'assessment', id: () => record.id, noun: 'assessment',
      root: '#abPaneBody', onRecall: applyApprovalLock });
  }
  asm.render();
  renderNav();
  approvalLock.apply();
}

function publish() {
  /* 🚩 THE ERROR FRAMEWORK, NOT A BLOCKER DIALOG (owner call 2026-11-03: *"implement
     error handling framework for mandatory fields in the form and also the sds alert
     banner error framework for settings panel as well as in page content"*). The
     component now owns the surfacing — `tryPublish()` reddens the fields, raises the
     content and settings banners, and scrolls to the first miss. The host's job
     shrinks to a toast and an early return, the shape `CRS-03`'s publish gate has. */
  const res = asm.tryPublish();
  if (!res.ok) {
    LMSToast.error(`${res.count} ${res.count === 1 ? 'field needs' : 'fields need'} attention before publishing.`);
    return;
  }
  /* 🚩 A FIRST PUBLISH NOW HAS ITS OWN DIALOG (owner call 2026-11-13: *"on
     first time save and publish, have a popup for assessments similar to the
     popup we designed for courses first time publish"*), **which reverses what
     stood here.**
     -------------------------------------------------------------------------
     The old note was right about the thing it was looking at and wrong about
     the thing it was not. It argued that the three scenarios `GLB-45`'s dialog
     describes are all about CHANGES to something already live — no previous
     version, no baseline, no version decision — so a first publish would be *a
     confirm step with nothing in it*. True of THAT dialog; the course side had
     already answered it differently a month earlier, and `DOM-131`'s first
     publish shape is the answer: not a delta, a READ of what is about to go
     live and of the settings nobody has looked at. That content exists here too,
     and the smaller this form gets the more of it there is — every field the
     owner moved out of the panel this morning left the defaults behind it
     untouched and unseen.
     🚩 FIRST PUBLISH ONLY. A republish still goes to `confirmPublishChanges`,
     which is about versions and placements and has nothing to do with this. */
  if (!asm.isPublished() || !window.LMSUnpublished) { openFirstPublishSummary(); return; }
  /* The approver's press opens the same summary as a review (no *View
     details* — they are already in the details). */
  confirmPublishChanges(reviewing() ? { review: true } : null);
}

/* =============================================================================
   `DOM-158` · First-publish summary (owner call 2026-11-13)
   -----------------------------------------------------------------------------
   *"on first time save and publish, have a popup for assessments similar to the
   popup we designed for courses first time publish. on the left, have a
   assesment summary card, and in the right part have settings list that are not
   there on the form upfront like Randomization, early exit, repetations, result
   display with edit icons which closes that popup and opens settings panel"*.

   🚩 IT IS `DOM-131`'s SHAPE, NOT A COPY OF ITS CODE. The course dialog's left
   card / right facts layout, its `.pub-split` and `.pub-set*` classes and its
   pencil-per-row are all registered and all reused; what differs is the two
   things that are about THIS record — the card and the four settings — and both
   of those come from the authoring component rather than being assembled here.
   A host that built the card itself would be deciding what an assessment looks
   like in a second place (§16's oldest lesson, and `ILT-03`'s `eventIntroHtml`
   is the precedent that settled it one entity over).

   🚩 IT IS NOT A GATE. `tryPublish()` has already passed by the time this
   opens — anything that BLOCKS a publish is a red field and a banner, never a
   line in a dialog. This is the last read of what is about to go live, which is
   a different job: an admin who has been editing for an hour cannot hold the
   whole record in their head, and publishing is the one action here with an
   audience.

   🚩 WHY THE RIGHT COLUMN IS THE SETTINGS AND NOT A CHECKLIST. Every one of
   the four has a DEFAULT NOBODY CHOSE, and after this morning's removals none
   of them appears on the form at all — the card states what the admin typed and
   this states what they inherited. The test is `DOM-131`'s own: *would an admin
   be unhappy to discover this after learners had it?*
   ============================================================================= */
const PUB_PENCIL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
  + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';

function openFirstPublishSummary() {
  const facts = asm.summaryFacts();
  const rows = facts.map(f => `
    <div class="pub-set">
      <span class="pub-set__text">
        <span class="pub-set__label">${esc(f.label)}</span>
        <span class="pub-set__value">${esc(f.value)}</span>
      </span>
      <button class="pub-set__edit" type="button" data-pub-goto="${esc(f.goto)}"
              aria-label="Edit ${esc(f.label)}" data-tooltip="Edit in Settings">${PUB_PENCIL}</button>
    </div>`).join('');

  LMSConfirm.open({
    /* Short and nameless, which is the call `DOM-131`'s title took on 2026-10-21:
       the record's name is on the card directly below it and in the bar behind
       the dialog, so in the heading it would only make the heading long. */
    title: needsApproval() ? LMSApproval.title('assessment', record.id) : 'Publish Assessment',
    bodyHtml: `
      <div class="pub-split pub-split--asm">
        <div class="pub-split__card">${asm.summaryCardHtml()}</div>
        ${/* *Settings* over the column (owner call 2026-11-27: *"have a
             header of Settings on top of this"*) — it says what the four rows
             are: values from the Settings panel, which is where each pencil
             goes. */''}
        <div class="pub-split__facts"><h4 class="pub-split__facts-h">Settings</h4>${rows}</div>
      </div>`,
    confirmLabel: needsApproval() ? LMSApproval.confirmLabel('assessment', record.id) : 'Publish',
    /* `hideCancel` — the dialog asks ONE thing, and every row already carries
       its own way to act on what it shows. The X and Escape still dismiss it,
       which is what *not now* means here. `DOM-131` settled this on 2026-10-05
       when its *Edit settings* button came out for the same reason. */
    hideCancel: true,
    onConfirm: () => (needsApproval() ? sendForApproval() : finishPublish({})),
  });

  /* 🚩 BOUND BY HAND, and `DOM-131`'s note says why it has to be: `GLB-19`
     appends its modal to `<body>`, which is outside any delegated listener this
     page binds to its own shell. The course dialog's Preview button fell into
     exactly this trap first and its test caught it.
     CLOSE, THEN ROUTE: the dialog is a question about values the admin is being
     sent to change, so leaving it open behind the settings panel would be a
     stale summary sitting over the thing that invalidates it. */
  document.querySelectorAll('.cf-modal [data-pub-goto]').forEach(btn => {
    btn.addEventListener('click', () => {
      const section = btn.dataset.pubGoto;
      LMSConfirm.close();
      asm.openSettingsAt(section);
    });
  });
}

function finishPublish(opts) {
  const o = opts || {};
  const rec = save('published', o);
  const n = asm.questions().length;
  /* Approved by the checker (`GLB-57`) — the toast names the act and the
     maker, not the question count. */
  if (o.approved) {
    LMSApproval.approvedToast('assessment', rec.id, rec.title);
    return;
  }
  if (o.upgraded) {
    LMSToast.success(`“${rec.title}” published as v.${rec.versionNo}. `
      + 'Attempts already sat are unchanged — this applies to attempts started from now on.');
  } else {
    LMSToast.success(`“${rec.title}” published — ${n} question${n === 1 ? '' : 's'}.`);
  }
}

/* =============================================================================
   `DOM-159` · The assessment's publish dialog (owner call 2026-11-05)
   -----------------------------------------------------------------------------
   🚩 IT IS BUILT HERE AND NOT THROUGH `LMSUnpublished.confirmPublish`, and the
   module's own header says why: that dialog's every sentence is about an object
   inside COURSES — which courses receive the change, which stay on the version
   they are pinned to, what a placement override does to it. None of that is true
   of an assessment. A course holds a REFERENCE to an object and a pin for it; an
   assessment is GATED BY courses and paths (its `attachments`) and there is no
   per-placement pin to move. Passing a different noun into that copy would make
   it read correctly and mean something that is not the case.

   What IS shared is everything that can be: `impactHtml` draws the version line,
   `cardsHtml` draws the change cards, `groupChanges` folds the diff. `CRS-03`
   made exactly this split on 2026-10-21 — its own dialog, the module's
   renderers — and the argument was the same one: two publish dialogs rendering
   one field table their own way is two chances to render it differently.

   🚩 WHAT A VERSION UPGRADE MEANS HERE, stated rather than assumed, because this
   is the first place the product says it: **an attempt is scored against the
   version it was sat on.** `GLB-14` makes a submitted attempt immutable, which is
   what makes a new version safe to publish mid-course — nobody's result moves.
   `restoreAssessmentVersion`'s toast has said the same thing from the other
   direction since `ASM-01` was built.
   ========================================================================== */
function confirmPublishChanges(opts) {
  const review = !!(opts && opts.review);
  const changes = asm.pendingChanges();
  const version = currentVersionNo();
  const gates = (LMSAssessmentStore.get(record.id) || {}).attachments || [];
  const n = gates.length;

  /* Live state: the escape turns a version upgrade into an in-place publish, so
     it is a flag over ONE renderer rather than a second dialog. */
  /* 🚩 OFFERED ON EVERY VERSION UPGRADE (owner call 2026-12-29: *"I want this
     toggle on the popups for courses, assessments where there is a version
     upgrade … so that user has the control of when to change the version or
     not"*). It was offered for wording edits alone; a changed pass mark or a
     deleted question is the publisher's call now too. Not on the approver's
     landing summary or the reject dialog: neither publishes, so it would do
     nothing there. */
  const canKeep = asm.versionMoves() && !(review && (opts.reject || opts.landing));
  /* A recalled submission reopens on the choice it was sent with. */
  let keepVersion = canKeep && needsApproval() && LMSApproval.keptVersion('assessment', record.id);
  const moves = () => asm.versionMoves() && !keepVersion;

  const esc2 = s => esc(s);
  const gateTip = gates.map(a => `${a.title}${a.targetType ? ` · ${a.targetType === 'path' ? 'Path' : 'Course'}` : ''}`).join('\n');
  /* What to CALL the things using this assessment, read off the list rather than
     fixed. `attachments` holds courses AND paths; *2 courses* over a list whose
     tooltip names a path is the plate contradicting its own disclosure one hover
     later, and *2 courses and paths* over two courses is the plate hedging about
     something it can see. */
  const hasPath = gates.some(a => a.targetType === 'path');
  const hasCourse = gates.some(a => a.targetType !== 'path');
  const placeWord = count => (hasPath && hasCourse
    ? 'courses and paths'
    : (hasPath ? (count === 1 ? 'path' : 'paths') : (count === 1 ? 'course' : 'courses')));
  const INFO_DOT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const INFO_FILL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="10" fill="currentColor"/>'
    + '<path d="M12 11v6M12 7.5v.5" stroke="var(--sds-bg-neutralWhite-default)" stroke-width="2.2" stroke-linecap="round"/></svg>';

  /* `GLB-18`'s neutral plate. 🚩 THE LIST IS A `GLB-16` TOOLTIP ON AN INFO DOT,
     never an accordion — SDS's Alert has no disclosure and giving it one is the
     fork the component rules exist to stop (§16, owner call 2026-10-26). The
     target TYPE rides each line as a suffix, because what an assessment gates is
     courses AND paths and a plain list would silently call them all courses. */
  function alertHtml(titleHtml, textHtml) {
    return `
      <div class="sds-alert sds-alert--infoSolid pubimp__alert" role="status">
        <span class="sds-alert__icon">${INFO_FILL}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${titleHtml}${n ? `
            <span class="lms-info-dot pubimp__alert-tip" tabindex="0" role="note"
                  aria-label="${esc2(gates.map(a => a.title).join(', '))}"
                  data-tooltip="${esc2(gateTip)}">${INFO_DOT}</span>` : ''}</p>
          <p class="sds-alert__text">${textHtml}</p>
        </div>
      </div>`;
  }

  /* 🚩 THE QUESTIONS CARD IS BUILT FROM ROWS, NOT FROM `where`. Everything the
     paper can report is a different KIND of fact — a question left, a question
     arrived, six of them were edited, the order moved — and `fieldRowHtml` can
     only say *Question 3 · Options · Updated* once per field, which on a
     thirty-question rewrite is thirty rows in a 190px box. Same treatment
     `CRS-03`'s Course Content card takes, through the same `plainRowHtml`, so a
     deletion looks like a deletion in both dialogs.

     🚩 AND THE QUESTION-SCOPED CHANGES ARE THEN WITHHELD FROM `cardsHtml`.
     Anything whose `where` no card declares is collected into the FIRST card
     rather than dropped — which is right, and would here dump every question
     edit into *Assessment Details*. */
  function questionRows() {
    const mine = changes.filter(c => (c.where || 'main') === 'questions');
    if (!mine.length) { return []; }
    const paper = mine.find(c => c.key === 'questions');
    const now = new Set(asm.questions().map(q => q.id));
    /* 🚩 NO `questions` ROW MEANS THE MEMBERSHIP DID NOT MOVE, NOT THAT THERE
       WAS NONE. Defaulting `was` to an empty set made every edited question fail
       the *was it there before* test below, so a publish that changed six stems
       and nothing else drew NO Questions card at all — the single most common
       edit on this surface, reported as touching only Details and Settings.
       Found by publishing a stem change and counting the cards. */
    const was = paper ? new Set((paper.previous || []).map(q => q.id)) : new Set(now);
    const gone = paper ? (paper.previous || []).filter(q => !now.has(q.id)) : [];
    const came = paper ? asm.questions().filter(q => !was.has(q.id)) : [];
    /* One row per question TOUCHED, not per field — a question whose stem and
       explanation both moved is one thing that changed, and naming it twice
       would make six edits look like twelve. */
    const edited = [];
    mine.forEach(c => {
      const m = /^q:([^:]+):/.exec(c.key);
      if (!m || !now.has(m[1]) || !was.has(m[1])) { return; }
      if (!edited.includes(m[1])) { edited.push(m[1]); }
    });
    const nameOf = id => {
      const q = asm.questions().find(x => x.id === id);
      const at = asm.questions().indexOf(q);
      return `Question ${at + 1}`;
    };
    const rows = gone.map(q => ({ icon: 'trash', tone: 'removed', strike: true, text: q.name || 'Untitled question' }))
      .concat(came.map(q => ({ icon: 'plus', tone: 'added', text: nameOf(q.id) })))
      .concat(edited.map(id => ({ icon: 'pencil', text: nameOf(id) })));
    const max = (window.LMSUnpublished && LMSUnpublished.listMax) || 6;
    const out = rows.slice(0, max);
    /* 🚩 THE CAP IS STATED, NEVER SILENT. */
    if (rows.length > max) { out.push({ more: true, text: `+${rows.length - max} more` }); }
    /* A reorder is neither a gain nor a loss, so it takes no tone and goes last —
       `CRS-03`'s *Order changed* row, same glyph. */
    if (mine.some(c => c.key === 'questionOrder')) { out.push({ icon: 'order', text: 'Order changed' }); }
    return out;
  }

  /* =========================================================================
     THREE CARDS, AND RESOURCES IS A ROW INSIDE THE FIRST (owner call 2026-11-05:
     *"our max popup width is 816px so for assessments lets move resources into
     the 'assessment details' section as a parameter and just keep it as Resources
     - X added, Y deleted"*).
     -------------------------------------------------------------------------
     816 is the dialog's ceiling and it is the width of THREE cards. An
     assessment has FOUR panes where an object has three, so a publish touching
     all of them either widens past the ceiling or folds one in — and Resources is
     the one to fold, because it is the only one whose whole contribution is a
     COUNT. Name and Description have values worth printing side by side; a
     resource list has membership, and *1 added, 2 deleted* says it in a line.

     🚩 THE FOLD IS AN ABSENCE, NOT A REMAPPING. `cardsHtml` collects any change
     whose `where` no card declares into the FIRST `where`-backed card — the
     orphan rule, which exists so a change can never be published without being
     named — so not declaring a Resources card IS the instruction. Nothing had to
     move `materials` onto `where: 'main'`, which would have taken the amber dot
     off the paperclip that opens the panel (see the field's own note).
     ===================================================================== */
  function cardsFor() {
    const qRows = questionRows();
    const defs = [];
    CHANGE_GROUPS.forEach(g => {
      if (g.where === 'resources') { return; }
      if (g.where === 'questions') {
        if (qRows.length) { defs.push({ label: g.label, icon: g.icon, rows: qRows }); }
        return;
      }
      defs.push(g);
    });
    return LMSUnpublished.cardsHtml(changes.filter(c => (c.where || 'main') !== 'questions'), defs);
  }

  function bodyHtml() {
    const up = moves();
    return `
      <div class="pubimp">
        ${LMSUnpublished.impactHtml({
          label: up ? 'Upgraded' : 'No Change',
          from: up ? version : null,
          to: up ? version + 1 : version,
          trailing: canKeep ? LMSUnpublished.keepToggleHtml(keepVersion) : '',
          /* 🚩 THE ONE FACT THAT MAKES THIS SAFE TO PRESS, and the product has
             never stated it anywhere: an attempt is scored against the version it
             was sat on, because `GLB-14` freezes a submitted attempt. Without it
             the line says a number is about to change and leaves the admin to
             guess whether four hundred half-finished attempts are about to be
             re-marked — which is the guess that makes somebody not publish.
             Only where the version MOVES: on *No change* there is no new version
             for anybody to be moved onto. */
          /* 🚩 THREE SENTENCES, NOT TWO, AND THE THIRD IS THE ESCAPE'S. *No
             Change* means two different things here and only one of them is
             *nothing a learner is scored on moved*: with the toggle on, it HAS
             moved and the admin has chosen to keep the number.
             Printing the no-change sentence over that would be the dialog
             contradicting the control the admin had just pressed — the same
             failure the object dialog's plate was rebuilt to avoid, derived
             rather than fixed for exactly this reason. */
          note: up
            ? 'Attempts already sat stay scored against the version they were taken on. '
              + 'Anyone who starts an attempt after this publish sits the new one.'
            : (keepVersion
              ? `Your changes go live in v${version}. Attempts already taken are not re-scored.`
              : 'Details and filing only — nothing a learner is scored on has moved.'),
        })}

        ${cardsFor() || '<p class="pubimp__fields">Nothing has changed since this was last published</p>'}

        ${/* 🚩 A VERSION UPGRADE DOES NOT REACH THE COURSES USING IT, AND THIS
             SENTENCE SAID THE OPPOSITE FOR A DAY (owner call 2026-11-05: *"keep
             this simple as, this assessment was used in 2 courses - there is no
             impact on them until the course author goes and updates the version
             of the assessment manually for those courses"*).
             -----------------------------------------------------------------
             It read *Those 2 courses use v4 for every attempt started from now
             on*, which is a statement that a new version is pushed — the exact
             thing a version upgrade is FOR NOT doing. The model is `OBJ-02`'s and
             it is the whole point of the mechanism: a placement stays on the
             version it has until its own owner moves it, which is what makes an
             upgrade safe to publish while four hundred people are mid-course.
             The old wording would have made an admin hesitate over a change that
             costs those courses nothing.
             🚩 *USED IN*, NOT *GATES* — the owner's word, and the plainer one.
             The noun follows the DATA rather than being fixed: an assessment's
             `attachments` hold courses and paths, so saying *courses* over a list
             containing a path would be the sentence miscounting its own tooltip. */''}
        ${!n
          ? alertHtml('Not used anywhere yet',
              'So this changes nothing for learners today. It is available to add from now on.')
          : alertHtml(
              `Used in <b>${n}</b> ${placeWord(n)}`,
              up
                ? `There is no impact on ${n === 1 ? 'it' : 'them'} until
                   ${n === 1 ? 'its author updates' : 'their authors update'}
                   the assessment's version there.
                   Anything that adds this assessment from now on gets <b>v${version + 1}</b>.`
                : `Publishing updates this assessment everywhere it is used, in place.
                   ${keepVersion
                     ? 'It stays on the version it is on, so nothing a learner has already sat is re-scored.'
                     : 'Nothing a learner is scored on has moved, so no attempt is affected.'}`)}
      </div>`;
  }

  /* Repaint IN PLACE — reopening would lose focus and flash the backdrop for
     what is a change of wording. 🚩 FOUND BY ITS OWN NODE, never by
     `.cf-modal__body`: several modals can be in the document at once and
     `querySelector` returns the first in document order, which is not this one. */
  function repaint() {
    const el2 = document.querySelector('.cf-modal.is-open .pubimp')
             || document.querySelector('.cf-modal .pubimp');
    if (!el2 || !el2.parentElement) { return; }
    const wrap = document.createElement('div');
    wrap.innerHTML = bodyHtml();
    const next = wrap.firstElementChild;
    if (next) {
      el2.parentElement.replaceChild(next, el2);
      if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind(next); }
    }
  }

  /* 🚩 THE TOGGLE NEEDS `click` AND MUST NOT READ THE DOM. A `<button
     role="switch">` fires no `change` and holds no `checked` — its state is
     `aria-checked`, which this code WRITES rather than reads, and `repaint()`
     replaces the node on every tick. So the flip is `!keepVersion` off the
     closure. */
  const onClick = e => {
    const sw = e.target.closest && e.target.closest('[data-pubimp-keep]');
    if (!sw) { return; }
    keepVersion = !keepVersion;
    repaint();
    /* The switch that was pressed was replaced with the body. */
    const again = document.querySelector('.cf-modal [data-pubimp-keep]');
    if (again) { again.focus(); }
  };
  document.addEventListener('click', onClick, true);
  const unbind = () => document.removeEventListener('click', onClick, true);

  /* 🚩 THE APPROVER SEES THIS SAME SUMMARY (owner call 2026-12-02: *"when
     the approver lands, he sees the change summary popup with "approve and
     publish" and "view details" button"*). Same cards, same version line and
     toggle; `GLB-57.reviewSummary` adds the submitter's note and the two
     buttons, and approving runs the ordinary publish below. */
  /* The reject dialog shows the same cards (owner call 2026-12-03). Back to
     `ASM-01` once decided — the approver's part is done; the toast is read
     first, as after `CRS-03`'s publish. */
  if (review && opts.reject) {
    LMSApproval.openReject({
      kind: 'assessment', id: record.id, name: liveTitle(),
      bodyHtml: bodyHtml(),
      onDone: () => setTimeout(() => { location.href = LMSSpaceStore.go('assessments.html'); }, 1200),
      onClose: unbind,
    });
    return;
  }
  if (review) {
    LMSApproval.reviewSummary({
      kind: 'assessment', id: record.id, name: liveTitle(),
      bodyHtml: bodyHtml(),
      landing: !!opts.landing,
      onApprove: () => {
        unbind();
        finishPublish({ keepVersion, upgraded: moves(), changes, approved: true });
      },
      /* *View details* closes onto the form, where every changed field
         already carries its `Previous:` chip — nothing else to do. */
      onCancel: unbind,
    });
    return;
  }

  LMSConfirm.open({
    /* The record's name is in the breadcrumb behind the dialog and in the form
       the admin has been typing in; the only thing it would do in this heading is
       make the heading's width depend on what somebody called their assessment
       (owner call 2026-10-21, on the object dialog). */
    titleHtml: needsApproval() ? LMSApproval.title('assessment', record.id) : 'Publish changes',
    bodyHtml: bodyHtml(),
    confirmLabel: needsApproval() ? LMSApproval.confirmLabel('assessment', record.id) : 'Publish',
    over: true,
    onConfirm() {
      unbind();
      if (needsApproval()) { sendForApproval({ keepVersion }); return; }
      const up = moves();
      finishPublish({ keepVersion, upgraded: up, changes });
    },
    onCancel() { unbind(); },
  });
}

/* The old boot lived here and loaded the record a second time — the load at the
   top of this file is the one that runs, before the component is mounted, so it
   has a record to mount ON. This block is gone rather than left as a duplicate
   that silently disagreed (it wrote `state`, which no longer exists here). */

  renderNav();
  if (awaiting()) { applyApprovalLock(); }

  /* 🚩 THE APPROVER LANDS ON THE SUMMARY (owner call 2026-12-02). The
     publish gate first, as the bar's press runs it: a record that cannot be
     published must not open on a dialog offering to publish it — it opens on
     the form with the gate's fields and banners lit instead. */
  if (reviewing() && asm.isPublished() && window.LMSUnpublished) {
    const res = asm.tryPublish();
    if (res.ok) {
      confirmPublishChanges({ review: true, landing: true });
    } else {
      LMSToast.error(`${res.count} ${res.count === 1 ? 'field needs' : 'fields need'} attention before this can be approved.`);
    }
  }
})();
