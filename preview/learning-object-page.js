/* =============================================================================
   OBJ-02 · Learning Object editor — the PAGE
   -----------------------------------------------------------------------------
   Owner call 2026-09-08, per [Figma qQgKJmYhSgDt0UUZdRoMWW node 280-17259]. This
   reverses the 2026-08-18 decision that made `OBJ-02` a right-docked panel: the
   panel could not give the media the room the course builder wanted, so the
   editor is a page — one card carrying the name, the stage and the description,
   with everything else behind Settings in the top bar.

   THIS FILE IS THE FRAME, NOT THE EDITOR. Every field, the uploader, the
   metadata read, the taxonomy editors and the discard dialog are
   `LOAuthoringPanel`'s and are rendered by the same functions the classic course
   builder's pane calls. What lives here is what a frame owes the editor:

     · the record to open, read off the URL
     · a host element to render into (`#loeCard`)
     · the top bar's buttons, driven by the editor's `onChrome` report
     · where a save goes — the library, or this course's placement
     · what leaving means, and the guard in front of it

   Routes in:
     learning-object.html?id=obj_013                     edit, from `OBJ-01`
     learning-object.html?type=video&folder=fld_2        create, from `OBJ-01`
     learning-object.html?id=obj_013&course=crs_1&node=n7
                                                         edit THIS PLACEMENT.
                                                         🚩 NO CALLER since
                                                         2026-09-28 — `CRS-03.V2`
                                                         was the only one. The
                                                         mode still works if
                                                         addressed by URL.
   ============================================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const esc = v => String(v == null ? '' : v)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The record's settings gear, drawn on the card's name row (2026-11-24). */
  const GEAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

  /* The name row's paperclip. Delegated on `document` because the row lives
     INSIDE the editor's pane — `#lapBody` is rewritten on every render, so a
     listener bound to the button would go with the first repaint. */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-obj-act="resources"]');
    if (b && window.LOAuthoringPanel) { LOAuthoringPanel.openResources(); return; }
    const g = e.target.closest && e.target.closest('[data-obj-act="settings"]');
    if (g && window.LOAuthoringPanel) { toggleSettingsPanel(); }
  });

  /* The gear opens Settings — or SWITCHES to it when the shared panel is
     showing Resources, rather than closing it. */
  function toggleSettingsPanel() {
    const P = window.LOAuthoringPanel;
    if (!P) { return; }
    if (P.settingsOpen() && P.panelMode && P.panelMode() === 'settings') { P.closeSettings(); }
    else { P.openSettings(); }
  }

  const objectId = qs.get('id') || '';
  const courseId = qs.get('course') || '';
  const nodeId = qs.get('node') || '';
  /* A placement edit is a course edit. Both ids are required for it — a course
     without the node is ambiguous the moment the same object is in a course
     twice, which is legal and happens. */
  const scope = (courseId && nodeId) ? 'course' : 'library';

  /* Where the crumb goes back to. Derived, never taken from the URL: a `return`
     parameter is an open redirect, and there are only two callers. */
  /* Scoped, so going back lands in the space you came from rather than on the
     whole library with the header gone. `scopedHref` is a no-op outside a
     space, and this page carries `?space=` because `objectEditHref` put it there. */
  /* No `&ui=v2` any more (2026-09-28): that parameter picked `CRS-03.V2`, which
     was the only caller that ever opened this page in course scope — it edited a
     placement in a new tab, and the back-link had to return to the shell it came
     from. The shell is removed, so this returns to the builder plainly. */
  const backHref = LMSSpaceStore.scopedHref(scope === 'course'
    ? `course-builder.html?id=${encodeURIComponent(courseId)}`
    : 'learning-objects.html');
  const backLabel = scope === 'course' ? 'Course' : 'Learning Objects';

  /* The record. In course scope this is the RESOLVED item — the library record
     with this placement's overrides already merged over it — so the editor opens
     showing what the course shows, which is the whole point of the scope. */
  let record = null;
  let courseRow = null;      // { course, node } while in course scope

  /* RESOURCES ATTACHED BEFORE THE RECORD EXISTS (owner-reported 2026-10-26:
     *"upload is working on editing an object but not when i am creating a new
     object and trying to add resources in that session"*).
     -------------------------------------------------------------------------
     A new object has no `record` until the first save — `objectId` is empty, so
     `base` is null — and `onResourceSave` opened with `if (!record) { return; }`.
     The panel accepted the file, handed it over, and this page threw it away: no
     error, no toast, the list simply re-rendered empty. Every other field on a
     new object survives until save because the PANEL holds it in `st`;
     attachments are the one thing the panel deliberately does NOT keep in its
     own state (see `onResourceSave`'s note there — they go to the host so a
     course and the library cannot hold two copies), so the host is the only
     place they can wait, and this page had nowhere for them to wait.

     🚩 A BUFFER, NOT AN EARLY `LMSObjectStore.save`. Minting the record on the
     first attachment would put a half-built object in the repository the moment
     somebody dragged a PDF in — visible in `OBJ-01`, counted in a space, and
     left there if they then closed the tab. The editor's contract is that
     nothing exists until Save; this keeps it.

     Flushed in `onSave` and replaced by the real record, so it is live for
     exactly one transition and nothing reads it afterwards. */
  let pendingAttachments = [];

  /* The attachments as they stand, wherever they currently live. Every reader
     goes through this rather than `record.attachments`, or the ones that did not
     would disagree with the panel about what is attached — which is how the
     paperclip's count came to be right and its list empty. */
  const attachmentsNow = () => (record ? (record.attachments || []) : pendingAttachments);

  function loadCourseRow() {
    if (!window.LMSCourseStore) { return null; }
    /* INITIALISE FIRST. `GLB-20` returns null for every id until it has been
       handed the seed, and without this the page silently fell back to library
       scope — the course-only hint vanished and a save would have written
       straight through to the shared object, which is the one behaviour this
       route exists to prevent. It failed QUIETLY, which is what made it worth a
       comment. */
    LMSCourseStore.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES);
    /* `{ details, outline }` — `GLB-20` returns the pair, not a record. */
    const course = LMSCourseStore.get(courseId);
    if (!course) { return null; }
    const node = findNode(course.outline || [], nodeId);
    return node ? { course, node } : null;
  }

  function findNode(outline, id) {
    for (const n of outline) {
      if (n.kind === 'section') {
        const hit = (n.items || []).find(x => x.id === id || x.nodeId === id);
        if (hit) { return hit; }
      } else if (n.id === id || n.nodeId === id) { return n; }
    }
    return null;
  }

  /* The library record with the placement's overrides on top. The same merge
     `CRS-03`'s `resolve()` does, and deliberately the same ORDER: overrides last,
     so an edit made in the course wins over the library's value. */
  function resolvedRecord(base, node) {
    return Object.assign({}, base, (node && node.overrides) || {});
  }

  /* ---- Chrome ------------------------------------------------------------- */

  /* The editor's last report. The nav is re-rendered from it, so the buttons and
     the reason a publish is blocked always describe the editor's current state
     rather than the state it was in when the page loaded. */
  let chrome = {
    canSave: false, canPublish: false, publishBlockedReason: '',
    chipText: 'Draft', dirty: false, title: '', typeLabel: '', mode: 'create',
  };

  /**
   * `{ label, tone }` for the crumb, or null when the status is one nothing has
   * a word for — better no badge than a raw key beside the record's name.
   *
   * `LMSLoPreview.STATUS_META` is the vocabulary: the SAME four labels and tones
   * `OBJ-01`'s table column draws, so the badge an admin reads in the list and
   * the badge they read here cannot disagree about what *Unpublished* looks
   * like. `CRS-03` makes the same call with `LMSAddToCourse.STATUS_META` — the
   * badge belongs to the record's model, not to the chrome that draws it.
   *
   * `chrome.status` FIRST, `record.status` only as a fallback: the editor reports
   * it live, so publishing from this bar repaints the crumb without a reload, and
   * a NEW object reads `draft` before it has a record at all.
   */
  function statusBadge() {
    const meta = window.LMSLoPreview && LMSLoPreview.STATUS_META;
    if (!meta) { return null; }
    const key = chrome.status || (record && record.status) || 'draft';
    return meta[key] || null;
  }

  function renderNav() {
    const name = (chrome.title || '').trim()
      || (record && record.title)
      || `New ${chrome.typeLabel || 'Learning Object'}`;

    LMSNav.builder({
      crumbs: [
        { label: backLabel, href: backHref },
        /* The record's own name, live. It changes as the admin types in the name
           field, because the crumb naming a record is the crumb naming what is on
           screen — a stale one reads as a different page. */
        /* 🚩 WITH ITS STATUS (owner call 2026-10-13: *"add status badge here like
           we have for course status as well"*), which is `CRS-03`'s own
           arrangement — `GLB-15` has taken `{ label, tone }` on a crumb since
           2026-09-28, and this page simply never passed one.
           ---------------------------------------------------------------------
           It answers the same question there and here: an admin deep in an editor
           cannot see the listing row that used to be the only place a record's
           state was written down, and *is this live yet* governs what every
           button on this bar does. One statement of the record's state, in the
           place the record is named. See `statusBadge` for the vocabulary. */
        { label: name, badge: statusBadge() },
      ],
      actions: [
        /* Settings first, then the save decision — reading order is "configure,
           then commit", and the primary belongs at the end of the row. */
        /* 🚩 NO SETTINGS HERE SINCE 2026-11-24 (owner call: *"put the settings
           icon where we had attachment icon before this for LO, assessment and
           ILT"*). The gear is on the card's name row — `nameActions` — in the
           corner the resources paperclip held before resources moved under the
           preview stage (`belowContent`). */
        /* PREVIEW, as `ILT-02` and `ASM-02.C` carry it (owner call 2026-11-24:
           *"add preview button here as well like we have for ILT and
           assessment"*) — the same labelled secondary, left of the primary. */
        { key: 'preview', label: 'Preview', icon: 'eye' },
        /* Gone while the submission waits — *Recall* is on the banner (owner
           call 2026-12-24, `CRS-03`'s rule). */
        ...(awaiting() ? [] : [{ key: 'publish', label: primaryLabel(), primary: true, split: true }]),
        { key: 'more', label: 'More actions', icon: 'kebab', iconOnly: true },
      ],
      onAction: handleNavAction,
    });

    /* The reason, on the split's wrapper. `LMSNav.builder` puts `.lap-gate`
       there for exactly this — and the button itself is NEVER disabled (owner
       call 2026-09-07: "disabled buttons are not part of our system patterns"),
       so the tooltip is the hover half of an explanation whose click half is an
       error toast. See `handleNavAction`. */
    const gate = document.querySelector('[data-nav-gate="publish"]');
    if (gate) {
      if (chrome.publishBlockedReason) {
        gate.setAttribute('data-tooltip', chrome.publishBlockedReason);
        gate.setAttribute('data-tooltip-placement', 'bottom');
      } else {
        gate.removeAttribute('data-tooltip');
        gate.removeAttribute('data-tooltip-placement');
      }
    }
    /* The gear's lit state and its `GLB-45` dot moved onto the card with the
       gear itself (2026-11-24) — see `nameActions`. */
    document.title = `${name} — OBJ-02`;
  }

  /**
   * What the primary button says.
   *
   * A published object cannot be published again — saving it publishes the
   * changes, which is what `canPublish` returns false for. The old panel
   * expressed that by disabling *Save & publish* and leaving plain *Save* beside
   * it; a page has ONE primary, and a permanently dead primary on every
   * already-published object is the worst version of this. So the label follows
   * the record: publishing where that is the decision, saving where it is not.
   */
  const isPublished = () => chrome.status === 'published';
  /* 🚩 *Save and Publish* ON A LIVE RECORD TOO (2026-10-13). It said *Save
     changes*, which was right for a product where saving a published object
     pushed straight through to learners — and that is exactly what the
     unpublished-changes call ends. There are two acts now and the primary is
     the one that reaches learners, on a draft and on a live record alike; the
     arrow holds *Save as draft*. One label, because it is one decision. */
  /* *Save and Submit* where this admin may only submit (`GLB-57`, owner call
     2026-11-27). */
  const needsApproval = () => !!(window.LMSApproval && objectId && LMSApproval.needs('object', objectId));
  /* 🚩 THE APPROVER'S HALF (`GLB-57`, owner call 2026-12-02: *"on the top
     there will be approve and publish as main option instead of save and
     publish and send back as option in that menu button"*). True while this
     record's held edits are somebody else's submission waiting on `LMS_ME` —
     seeded for `obj_110` only. Library scope only: a course placement is not
     what was submitted. */
  const reviewing = () => !!(window.LMSApproval && LMSApproval.reviewing && objectId
    && scope === 'library' && LMSApproval.reviewing('object', objectId));
  /* Submitted and waiting on the approver (owner call 2026-12-24: *"apply the
     same lock to LO, assessment and ILT"*): read only until recalled. */
  const awaiting = () => !!(window.LMSApproval && objectId && scope === 'library'
    && LMSApproval.isPending('object', objectId));
  let approvalLock = null;
  function applyApprovalLock() {
    if (!window.LMSApproval) { return; }
    if (!approvalLock) {
      approvalLock = LMSApproval.bindLock({ kind: 'object', id: () => (scope === 'library' ? objectId : null),
        noun: 'learning object', root: '#loeCard', onRecall: applyApprovalLock });
    }
    renderNav();
    LOAuthoringPanel.refreshPending();
    approvalLock.apply();
  }
  const primaryLabel = () => (reviewing() ? LMSApproval.REVIEW.primary
    : needsApproval() ? LMSApproval.primaryLabel('object', objectId) : 'Save and Publish');
  /* Set for the one publish an approval makes, so `onSave` announces the
     approval instead of a plain publish. */
  let approving = false;
  /* Set for the one draft save a submission makes, so `onSave` announces the
     submission instead of a draft. */
  let submitting = false;
  /* This publish keeps its version number — read by `logSave`. */
  let keeping = false;

  /**
   * Has anything moved since the last save?
   *
   * 🚩 ONE TEST FOR BOTH SAVE ROUTES (owner call 2026-10-13: *"if no changes are
   * done, even save as draft should say, no changes detected in toast"*). The
   * publish path grew this guard first; a draft save that writes an identical
   * record and announces *Draft saved* is the same false report, and it also
   * appends an audit entry and a version candidate for a save that moved
   * nothing.
   *
   * Two readings, because neither alone is enough:
   *   · `isDirty()` — edits typed in this session and not yet saved
   *   · `liveChanges()` — what the editor holds that differs from the PUBLISHED
   *     version, which covers changes already draft-saved
   *
   * A record being CREATED is never "unchanged": it does not exist yet, so the
   * first save is always meaningful and `canSave()` is the only gate it needs.
   */
  function nothingChanged() {
    if (!window.LOAuthoringPanel) { return false; }
    if (chrome.mode !== 'edit') { return false; }
    if (LOAuthoringPanel.isDirty && LOAuthoringPanel.isDirty()) { return false; }
    const live = LOAuthoringPanel.liveChanges ? LOAuthoringPanel.liveChanges() : [];
    return live.length === 0;
  }

  /**
   * Publish, after showing what it reaches.
   *
   * The dialog is `GLB-45`'s and the course list is `GLB-29`'s — this function
   * is only the join, plus the one thing neither module can do: carrying out
   * the admin's answer about the courses.
   */
  /* `[{ label, value, wide }]` for the first-publish dialog. Type and code
     are one row (*"type & code"*), in the `OBJ-01` kind line's form. */
  function firstPublishFacts(rec) {
    const P = window.LOAuthoringPanel;
    const live = (P && P.liveRecord && (() => { try { return P.liveRecord(); } catch (e) { return null; } })()) || rec;
    const L = window.LMSLoPreview || {};
    const type = (L.TYPE_LABEL && L.TYPE_LABEL[live.objectType]) || 'Learning object';
    const code = live.code || (window.LMSObjectStore && LMSObjectStore.codeOf ? LMSObjectStore.codeOf(rec.id) : '');
    const n = attachmentsNow().length;
    return [
      { label: 'Name', value: String(live.title || chrome.title || '').trim() || 'Untitled', wide: true },
      { label: 'Type and code', value: code ? `${type} · ${code}` : type, wide: true },
      { label: 'Duration', value: live.durationMinutes != null && L.durationLabel ? L.durationLabel(live.durationMinutes) : '—' },
      { label: 'Resources', value: String(n) },
    ];
  }

  function publishWithImpact() {
    const rec = (objectId && LMSObjectStore.get(objectId)) || null;
    if (!window.LMSUnpublished || !rec) { LOAuthoringPanel.save('published'); return; }

    const courses = (window.LMSUsedIn && window.LMSAddToCourse)
      ? LMSUsedIn.forObject(rec.id, LMSAddToCourse.courses()
          .filter(c => c.holds.has(rec.id))
          .map(c => ({ courseId: c.id, courseTitle: c.title, courseStatus: c.status })))
      : [];

    /* What this publish does to the version — `GLB-45`'s rule, applied here so
       the dialog states it rather than guessing. 🚩 NO CHANGES IS NOT A MINOR
       CHANGE: `isMinor` requires at least one, so an unchanged republish would
       fall through to *creates a new version*, which it does not. */
    /* 🚩 THE EDITOR'S LIVE STATE, not the stored record. Publishing writes what
       is on screen, so that is what has to be measured — see `liveChanges` for
       the bug this fixes: a file swapped and published WITHOUT a draft save
       first reported *Current version*, because the stored record still held the
       old file and only the title was being patched over it. */
    const changeSet = (LOAuthoringPanel.liveChanges && LOAuthoringPanel.liveChanges().length)
      ? LOAuthoringPanel.liveChanges()
      : LMSUnpublished.diff(
          Object.assign({}, rec, { title: chrome.title || rec.title }),
          LOAuthoringPanel.trackedFields ? LOAuthoringPanel.trackedFields() : []);
    const versionMoves = changeSet.length > 0 && !LMSUnpublished.isMinor(changeSet);

    /* 🚩 HAS THIS EVER BEEN LIVE — AND THE BASELINE IS NOT THE TEST.
       -----------------------------------------------------------------------
       I used `LMSUnpublished.published(rec)`, which asks *do we have a recorded
       baseline* — and every object seeded as `published` has none, because the
       baseline is only written when something publishes through this flow. So
       the whole existing library reported *Publishing for the first time* about
       records that have been live for months (owner-reported on Cash Handling
       SOP, which the seed publishes).

       The STATUS is what knows. `unpublished` counts as having been live — it
       is the state a published record is taken DOWN to, so republishing it is
       not a first publish either. Same class of mistake as the §12.55 backfill:
       a missing baseline means *we have not recorded it*, never *it did not
       happen*. */
    const everLive = rec.status === 'published' || rec.status === 'unpublished'
                  || LMSUnpublished.published(rec);
    const firstPublish = !everLive;

    /* 🚩 NOTHING TO PUBLISH IS A TOAST, NOT A DIALOG (owner-reported 2026-10-13:
       *"I did not make any changes … This should show a neutral toast saying no
       changes detected only"*). A confirmation that asks *where should this
       change apply?* about no change at all is the dialog talking past the
       admin — and it would then write a version entry for a save that moved
       nothing.

       🚩 `isDirty()` IS HALF THE TEST, and it has to be. A seeded record has no
       baseline, so `changeSet` is empty whatever the admin typed — asking the
       diff alone would refuse to publish real edits on exactly the records that
       cannot report them. The editor's own dirty flag answers for the live
       session; the diff answers for changes already draft-saved. */
    const dirty = !!(window.LOAuthoringPanel && LOAuthoringPanel.isDirty && LOAuthoringPanel.isDirty());
    /* 🚩 `everLive` is the extra condition THIS route needs and the draft route
       does not: publishing a record that has never been live is meaningful even
       with no changes, because it is the act that makes it live. Saving a draft
       again is not. */
    if (everLive && nothingChanged()) {
      LMSToast.neutral('No changes detected — nothing to publish.');
      return;
    }

    LMSUnpublished.confirmPublish({
      noun: 'object',
      firstPublish,
      /* The first-publish summary (owner calls 2026-12-15) — *"keep only
         name, type & code, duration, no. of resources and version"*. Read off
         the LIVE record, because a first publish writes what is on screen; the
         version row is the dialog's own. A republish passes neither and keeps
         *Publish changes*. */
      facts: firstPublish ? firstPublishFacts(rec) : null,
      firstTitle: 'Publish Learning Object',
      /* So the dialog can say *the edits on screen* where the diff cannot name
         them — see its own note. */
      dirty,
      version: rec.versionNo || 1,
      versionMoves,
      /* A recalled submission reopens on the choice it was sent with. */
      keepVersion: needsApproval() && LMSApproval.keptVersion('object', objectId),
      changes: changeSet,
      courses,
      title: needsApproval() ? LMSApproval.title('object', objectId) : null,
      confirmLabel: needsApproval() ? LMSApproval.confirmLabel('object', objectId) : null,
      onConfirm({ propagate, keepVersion, pushAll }) {
        /* 🚩 SEND FOR APPROVAL INSTEAD (`GLB-57`). The edits are held as a
           draft save holds them, the submission is recorded, and the course
           choices above are the approver's to make when they publish — so no
           freeze and no push happen here. */
        if (needsApproval()) {
          submitting = { keepVersion };
          LOAuthoringPanel.save('draft');
          submitting = false;
          return;
        }
        /* 🚩 FREEZE BEFORE PUBLISHING, never after. The frozen value has to be
           what the courses show NOW — once the record is republished the old
           values are gone from it, and an override written then would freeze the
           NEW value, the exact opposite of what was asked for.
           🚩 Only when there is no version upgrade. An upgrade already leaves
           existing courses where they are, so freezing on top of it would pin
           them twice and make a later re-link impossible to reason about. */
        const upgrading = versionMoves && !keepVersion;
        /* 🚩 NEVER ON A FIRST PUBLISH. There is no previous version to freeze a
           course at — the only thing those courses are showing today is an
           unpublished placeholder, and pinning them to it would withhold the
           content they are waiting for. It was safe only by accident (an empty
           baseline makes `freezeInCourses` return early); the dialog no longer
           asks, so the guard says so too. */
        if (!firstPublish && !upgrading && !propagate) { freezeInCourses(rec, courses); }
        keeping = keepVersion;
        LOAuthoringPanel.save('published', { keepVersion });
        keeping = false;
        /* 🚩 AFTER PUBLISHING, which is the opposite of the freeze above and for
           the mirror reason: a freeze has to capture what the courses show
           BEFORE the record moves, where a push has to point them at a version
           that does not exist until the save has cut it. Reading the new number
           off the store rather than computing `version + 1` — `save` decides
           whether the version moved at all (the minor-change rule can hold it),
           and a pin invented here would be a course pointing at nothing. */
        if (pushAll) { pushVersionToCourses(rec, courses); }
      },
    });
  }

  /* ===========================================================================
     `GLB-57` · THE APPROVER'S REVIEW (owner call 2026-12-02)
     ---------------------------------------------------------------------------
     *"when the approver lands, he sees the change summary popup with "approve
     and publish" and "view details" button. if user clicks on view details,
     user lands in the edit mode with changes at field level highlighted."*

     The body is THIS PAGE'S OWN publish summary — `GLB-45`'s version line and
     the three cards `confirmPublish` draws (Learning Object Details ·
     Resources · Settings), from the same change set — handed to
     `LMSApproval.reviewSummary`, which adds the maker's note and the buttons.
     🚩 THE VERSION TOGGLE, BUT NO PUSH BOX (toggle: owner call 2026-12-29, *"add
     for all learning objects as well"*). Approving is publishing, so *Approve
     and Publish* offers it as the course and assessment reviews do; the landing
     summary and the reject dialog publish nothing and leave it out. Courses
     stay on their pins, which is what *Publish* with nothing touched does.
     ======================================================================= */
  const REVIEW_CARDS = [
    { where: 'main',      label: 'Learning Object Details', icon: 'file' },
    { where: 'resources', label: 'Resources', icon: 'clip', list: true },
    { where: 'settings',  label: 'Settings', icon: 'gear' },
  ];

  function reviewChangeSet(rec) {
    return (LOAuthoringPanel.liveChanges && LOAuthoringPanel.liveChanges().length)
      ? LOAuthoringPanel.liveChanges()
      : LMSUnpublished.diff(
          Object.assign({}, rec, { title: chrome.title || rec.title }),
          LOAuthoringPanel.trackedFields ? LOAuthoringPanel.trackedFields() : []);
  }

  function reviewUpgrades(changes) {
    return changes.length > 0 && !LMSUnpublished.isMinor(changes);
  }

  function reviewImpactHtml(rec, up, trailing) {
    const version = rec.versionNo || 1;
    return LMSUnpublished.impactHtml({
      label: up ? 'Upgraded' : 'No Change', from: up ? version : null, to: up ? version + 1 : version, trailing });
  }

  function reviewBodyHtml(rec, trailing) {
    const changes = reviewChangeSet(rec);
    return `<div class="pubimp">${reviewImpactHtml(rec, reviewUpgrades(changes), trailing)}${
      LMSUnpublished.cardsHtml(changes, REVIEW_CARDS)
        || '<p class="pubimp__fields">Nothing differs from the published version</p>'}</div>`;
  }

  /**
   * `landing` — opened on arrival (*View details* only, which closes it — owner
   * call 2026-12-03) or from
   * the bar's *Approve and Publish* (Cancel). Either way the record must pass
   * the same gate *Save and Publish* does; a landing that cannot publish
   * stays quiet and leaves the bar's toast to explain.
   */
  function openReview(landing) {
    const rec = objectId ? LMSObjectStore.get(objectId) : null;
    if (!rec || !window.LMSUnpublished || !chrome.canSave || !chrome.canPublish) { return; }
    const name = chrome.title || rec.title;
    const canKeep = !landing && reviewUpgrades(reviewChangeSet(rec));
    let keepVersion = false;
    const toggle = () => (canKeep ? LMSUnpublished.keepToggleHtml(keepVersion) : '');
    LMSApproval.reviewSummary({
      kind: 'object', id: objectId, name,
      bodyHtml: reviewBodyHtml(rec, toggle()),
      landing,
      onApprove() {
        approving = true;
        keeping = keepVersion;
        LOAuthoringPanel.save('published', { keepVersion });
        keeping = false;
        approving = false;
        renderNav();
      },
      /* *View details* just closes onto the form: every changed field on the
         card already carries its `Previous:` chip, and a held SETTING lights
         the gear's amber dot, where its chip is one press away. 🚩 The drawer
         is NOT opened for them — it covers the card and the record bar, so
         landing in it would hide the description's chip and *Approve and
         Publish* both. */
    });
    const body = canKeep && document.querySelector('.cf-modal .pubimp');
    if (!body) { return; }
    /* `GLB-11` builds the modal synchronously and drops it on close, so the
       listener goes with it. */
    body.addEventListener('click', e => {
      if (!e.target.closest('[data-pubimp-keep]')) { return; }
      keepVersion = !keepVersion;
      body.querySelector('.pubimp__impact').outerHTML = reviewImpactHtml(rec, !keepVersion, toggle());
      body.querySelector('[data-pubimp-keep]').focus();
    });
  }

  /** *Reject* — `GLB-57`'s dialog (owner call 2026-12-03): the same cards as
      the review, a mandatory reason, *Confirm* or *Send back*; then back to
      the library, as a publish would leave the approver nothing more to do. */
  function reject() {
    const rec = objectId ? LMSObjectStore.get(objectId) : null;
    LMSApproval.openReject({
      kind: 'object', id: objectId, name: chrome.title || (rec && rec.title),
      bodyHtml: rec ? reviewBodyHtml(rec) : '',
      onDone() {
        renderNav();
        setTimeout(() => { location.href = backHref; }, 1200);
      },
    });
  }

  /**
   * Keep each listed course showing what it shows today.
   *
   * A course holds a REFERENCE, so the only way to stop it tracking the library
   * is the mechanism `CRS-03` already has for a deliberately-different
   * placement: the outline node's own `overrides`. See the note in
   * `lms-unpublished.js` for why this is the only available answer and §12.186
   * for what it costs.
   *
   * Existing overrides WIN — a course that had already been given its own title
   * for this object keeps it. Freezing would otherwise quietly overwrite a
   * decision somebody made on purpose.
   */
  function freezeInCourses(rec, courses) {
    if (!window.LMSCourseStore) { return; }
    const snap = rec[LMSUnpublished.KEY] || {};
    const keys = Object.keys(snap).filter(k => k === 'title' || k === 'descriptionHtml');
    if (!keys.length) { return; }
    /* The ones actually frozen, BY NAME. A count plus the full candidate list
       was the first version and it lied: the usage graph can name a course whose
       outline does not hold this object (§12.186), so *1 course kept — A, B*
       claimed two. An audit entry that names a course it did not touch is worse
       than one that names none. */
    const frozenNames = [];
    courses.forEach(c => {
      const course = c.courseId && LMSCourseStore.get(c.courseId);
      if (!course || !course.outline) { return; }
      let touched = false;
      const walk = nodes => (nodes || []).forEach(n => {
        if (n.kind === 'section') { walk(n.items); return; }
        if ((n.ref || n.id) !== rec.id) { return; }
        n.overrides = n.overrides || {};
        keys.forEach(k => {
          if (k in n.overrides) { return; }
          n.overrides[k] = snap[k];
          touched = true;
        });
      });
      walk(course.outline);
      if (touched) {
        LMSCourseStore.save(c.courseId, course.details, course.outline);
        frozenNames.push(c.courseTitle || c.courseId);
      }
    });
    const frozen = frozenNames.length;
    if (frozen) {
      /* 🚩 AUDITED, and this is the entry that matters most in the whole log:
         a frozen placement silently stops tracking the library, and a year later
         the override is indistinguishable from one an author typed on purpose
         (§12.186). This is the only record of WHY those courses differ. */
      if (window.LMSAuditLog) {
        LMSAuditLog.append({
          entityType: 'object', entityId: rec.id,
          action: 'object.frozen_in_courses',
          summary: `${frozen} course${frozen === 1 ? '' : 's'} kept at the previous version on publish `
                 + `— ${frozenNames.join(', ')}. `
                 + `${frozen === 1 ? 'That placement holds' : 'Those placements hold'} their own copy of these `
                 + 'fields now and no longer follow the library.',
        });
      }
      LMSToast.show(`${frozen} course${frozen === 1 ? '' : 's'} kept at the current version — `
        + 'they now hold their own copy of these fields.');
    }
  }

  /**
   * Move every listed course's placement onto the version just published —
   * *Push this version to all existing courses* (owner call 2026-10-28).
   *
   * This is `CRS-03`'s `adoptLibraryVersion` driven from the library end, in
   * one act instead of once per course owner. The difference in WHO acts is the
   * whole reason the two writes differ:
   *
   * 🚩 `version`, NOT `versionPending`. In the builder an adoption is a DRAFT
   * intention — the course owner clicked it, and it stays discardable until
   * they publish their course. Nobody is going to publish on behalf of the
   * twelve courses this touches, so a pending pin here would be an update that
   * never arrives and a dozen courses quietly carrying somebody else's unsaved
   * decision. The subtext the owner wrote says *automatically updated*, and the
   * committed pin is the only write that is.
   *
   * 🚩 A PENDING PIN IS DROPPED, not merged. It can only be an adoption of a
   * version this one is newer than (the builder refuses `from >= to`), so
   * leaving it would park the placement behind the pin just written.
   *
   * 🚩 THE PUBLISHED BASELINE MOVES WITH IT, and this is the part that is easy
   * to miss: `publishedVersions` is what `CRS-03` compares a placement against
   * to decide it has unpublished changes. Moving the pin and not the baseline
   * would give every one of these courses an amber banner for a change its
   * owner did not make and cannot discard. Only where the key already exists —
   * a course that has never been published has no baseline to keep in step, and
   * inventing one would claim it had been live.
   *
   * 🚩 OVERRIDES ARE UNTOUCHED, the same as in the builder. `resolve()` layers
   * them over the pinned version, so a course that renamed this object keeps
   * its own name through the push.
   */
  function pushVersionToCourses(rec, courses) {
    if (!window.LMSCourseStore) { return; }
    /* Off the STORE, after the save — see the call site. `save` can decline to
       move the version (the minor-change rule), in which case there is nothing
       to push and every placement is already on it. */
    const stored = (window.LMSObjectStore && LMSObjectStore.get(rec.id)) || null;
    const to = stored && stored.versionNo;
    if (!to) { return; }

    const movedNames = [];
    courses.forEach(c => {
      const course = c.courseId && LMSCourseStore.get(c.courseId);
      if (!course || !course.outline) { return; }
      let touched = false;
      const walk = nodes => (nodes || []).forEach(n => {
        if (n.kind === 'section') { walk(n.items); return; }
        /* A PENDING object is not in the library and has no version to be
           pinned to — it goes live with the course that holds it. */
        if (n.pending || (n.ref || n.id) !== rec.id) { return; }
        if (n.version === to && !n.versionPending) { return; }
        n.version = to;
        delete n.versionPending;
        touched = true;
      });
      walk(course.outline);
      if (!touched) { return; }
      const details = Object.assign({}, course.details);
      if (details.publishedVersions && rec.id in details.publishedVersions) {
        details.publishedVersions = Object.assign({}, details.publishedVersions, { [rec.id]: to });
      }
      LMSCourseStore.save(c.courseId, details, course.outline);
      movedNames.push(c.courseTitle || c.courseId);
    });

    const moved = movedNames.length;
    if (!moved) { return; }
    /* 🚩 NAMED, NOT COUNTED — the same correction `freezeInCourses` took. The
       usage graph can name a course whose outline does not hold this object
       (§12.186), so only the placements actually rewritten are reported. */
    if (window.LMSAuditLog) {
      LMSAuditLog.append({
        entityType: 'object', entityId: rec.id,
        action: 'object.version_pushed',
        summary: `v${to} pushed to ${moved} course${moved === 1 ? '' : 's'} on publish `
               + `— ${movedNames.join(', ')}. `
               + `${moved === 1 ? 'That placement' : 'Those placements'} no longer `
               + `${moved === 1 ? 'needs' : 'need'} its course owner to update it.`,
      });
    }
    LMSToast.show(`v${to} pushed to ${moved} course${moved === 1 ? '' : 's'}.`);
  }

  function handleNavAction(key) {
    if (key === 'settings') { toggleSettingsPanel(); return; }
    if (key === 'preview') {
      const P = window.LOAuthoringPanel;
      if (!P) { return; }
      /* Live, never disabled (§16): with nothing uploaded there is nothing to
         show, and the toast says what is missing. */
      if (!P.contentReady()) {
        if (window.LMSToast) { LMSToast.error('Add the content first — there is nothing to preview yet.'); }
        return;
      }
      /* `OBJ-06`'s panel — the one the listing opens from an object's name
         (owner call 2026-11-24: *"reuse it"*) — over the form's current state.
         NO FOOTER: its one hand-off is Edit, and this page IS the editor. */
      LMSLoPreviewPanel.open(P.liveRecord(), { foot: null });
      return;
    }
    if (key === 'publish') {
      /* Nothing to save at all — no file, no written page. That is the one thing
         neither label can do anything about, and it is said out loud rather than
         drawn as a dead control. */
      if (!chrome.canSave) {
        LMSToast.error(chrome.publishBlockedReason || 'There is nothing to save yet.');
        return;
      }
      if (!chrome.canPublish) {
        /* The reason is already on the tooltip; it is said again for anyone who
           clicked rather than hovered. Saving as a draft is still open to them,
           which the toast points at rather than leaving them stuck. */
        LMSToast.error(`${chrome.publishBlockedReason} — or save it as a draft from the arrow.`);
        return;
      }
      if (reviewing()) { openReview(false); return; }
      publishWithImpact();
      return;
    }
    /* The approver's caret holds ONE row, *Reject* (2026-12-03; *Send Back*
       before, which is now the reject dialog's secondary) — the other answer
       to the submission. *Save as draft* and *Discard* are the maker's verbs on
       the maker's edits, so they are not offered here. */
    if (key === 'publish:more' && reviewing()) {
      LMSMenu.open(document.querySelector('[data-nav-act="publish:more"]'),
        [{ value: 'reject', label: LMSApproval.REVIEW.reject }],
        v => { if (v === 'reject') { reject(); } });
      return;
    }
    if (key === 'publish:more') {
      /* The other save decision. On a published record there is no "draft" to
         save to without unpublishing it, which is a different act and belongs in
         the record's own kebab — so the menu offers what actually applies. */
      /* 🚩 *SAVE AS DRAFT* IS OFFERED ON A PUBLISHED RECORD NOW (2026-10-13).
         It was not, and the note here said why: *on a published record there is
         no "draft" to save to without unpublishing it*. That was true until
         today. `GLB-45` is precisely the thing that makes a draft of a live
         record expressible — the published version stays live, the edit is held
         beside it, and the next open reports it. So the entry applies to both
         states and the branch collapses to one list.

         🚩 DISCARD IS BACK IN THIS MENU — AS WELL AS the banner (owner call
         2026-11-02: *"add it here as well"*, pointing here after the course
         builder's Save menu got the same item). The 2026-10-13 note above and
         the 2026-10-27 kebab cut both said *discard belongs on the banner, not
         two clicks from Publish* — this is the owner adding a SECOND route to
         it, not undoing that, so the banner keeps its copy and this gains one.
         🚩 WITHHELD WHEN THERE IS NOTHING TO DISCARD — `hasPendingChanges()` is
         the same gate the banner is drawn on, so the item is here exactly when
         the banner is, never as a live-looking control that reverts nothing.
         It calls the panel's own `discardChanges`, the same flow the banner's
         button runs, so the two cannot describe one undo two ways. */
      const canDiscard = window.LOAuthoringPanel
        && typeof LOAuthoringPanel.hasPendingChanges === 'function'
        && LOAuthoringPanel.hasPendingChanges();
      const items = [{ value: 'save', label: 'Save as draft' }].concat(canDiscard
        ? [{ separator: true }, { value: 'discard', label: 'Discard all changes', danger: true }]
        : []);
      LMSMenu.open(document.querySelector('[data-nav-act="publish:more"]'), items, v => {
        if (v === 'discard') { LOAuthoringPanel.discardChanges(); return; }
        if (v !== 'save') { return; }
        /* Nothing moved — say so instead of writing an identical record and
           announcing a save. See `nothingChanged`. */
        if (nothingChanged()) {
          LMSToast.neutral('No changes detected — nothing to save.');
          return;
        }
        if (!chrome.canSave) {
          LMSToast.error(chrome.publishBlockedReason || 'There is nothing to save yet.');
          return;
        }
        LOAuthoringPanel.save('draft');
      });
      return;
    }
    if (key === 'more') { openRecordMenu(); }
  }

  /**
   * The record's own actions — the same list `OBJ-01`'s row kebab shows.
   *
   * `GLB-31` owns both, which is the whole reason it exists: the row and this
   * page act on one record, and an admin who learns the kebab in the listing
   * should not have to re-learn it here. What differs is only the FILTER — Edit,
   * Preview and Move to are dropped because the page or its Settings drawer
   * already does them (owner call 2026-09-08).
   *
   * A record that does not exist yet has none of them: there is nothing to
   * clone, archive or version until it has been saved once.
   */
  function openRecordMenu() {
    const anchor = document.querySelector('[data-nav-act="more"]');
    const rec = objectId ? LMSObjectStore.get(objectId) : null;

    /* 🚩 DISCARD HAS LEFT THE KEBAB OF A SAVED RECORD (owner call 2026-10-27:
       *"remove discard changes from this menu since we already have it on the
       page"*).
       -----------------------------------------------------------------------
       It is the second half of the 2026-10-13 move noted at `publish:more`:
       *Discard moves to the BANNER, where the thing being discarded is named
       and counted*. That call took it out of the publish split and left it
       here, so a saved record carried the same verb twice — once in `GLB-45`'s
       banner, which says what will be lost, and once in a menu, which does not.
       The banner is the better of the two and duplicating it only made the
       kebab's copy look like a different, quieter action.

       🚩 IT STAYS FOR A RECORD THAT HAS NEVER BEEN SAVED, and that is not an
       exception being smuggled back in — there is no banner on that page
       (nothing has been published, so there is nothing to report pending
       against) and the 2026-09-08 call still holds: *"show the menu with
       discard always"* so the button never answers with a toast. An unsaved
       object has exactly one thing that can be done to it, the menu shows that
       one thing, and the moment a save gives it a banner the banner takes the
       job over. */
    /* 🚩 …AND NOW FOR EVERY DRAFT, SAVED OR NOT (owner call 2026-12-10: *"make
       it consistent across everything object - LO, assessment, ILT, course.
       when in draft, it should only say discard, after first publish it should
       say copy link and audit log"*). A saved draft used to get Copy link and
       Audit log here; it now gets *Discard*, and those two arrive with the
       first publish. `leave()` still goes through the editor's guard, so a
       saved draft with nothing unsaved just leaves and keeps its last save. */
    const status = chrome.status || (rec && rec.status) || 'draft';
    if (!rec || status === 'draft') {
      LMSMenu.open(anchor, [{ value: 'discard', label: 'Discard', destructive: true }],
                   v => { if (v === 'discard') { leave(); } });
      return;
    }

    const items = LMSObjectActions.menuFor(rec, scope === 'course' ? 'page-course' : 'page');

    /* Two record actions, so the switch is short — and it stays a switch rather
       than a map because `GLB-31` owns which items exist and this owns only
       what to do with the two that reach here. Everything else the row kebab
       offers was cut from this surface by owner call; if one comes back,
       `menuFor` is where it comes back, and this gains a line.
       🚩 NO `discard` BRANCH: the only route that still emits it is the unsaved
       menu above, which carries its own one-line handler. */
    LMSMenu.open(anchor, items, v => {
      /* `GLB-31`'s opener, so this page and `OBJ-01`'s row show one log for one
         record. The SAVED record, not the editor's draft — an audit log is about
         what happened, and nothing has happened to an unsaved edit. */
      /* 🚩 ONE PANEL (2026-10-21): `version_history` is no longer offered and
         its branch went with it. The versions are rows in the log.
         🚩 NO `onRestore` FROM THIS PAGE, and that is a real limitation rather
         than an oversight — see `openVersions`'s tombstone below. */
      if (v === 'audit_log') {
        LMSObjectActions.auditLog(rec, {
          onPreview: no => previewVersionHere(rec, no),
          onRestore: no => restoreVersionHere(rec, no),
        });
        return;
      }
      /* SHARE copies the object's link — `GLB-31`'s, so this page and `OBJ-01`'s
         row hand out the same URL and report it the same way (2026-09-22). It
         needs the SAVED record rather than the editor's draft: a link to an
         object that has not been written yet opens nothing. */
      if (v === 'share') { LMSObjectActions.share(rec); return; }
      /* Manage access is not here and is no longer offered (owner call
         2026-09-22, and gone from `menuFor`'s page scope). Access merged into
         the settings drawer on 2026-09-09 and this page's Settings button
         already opens it; the item had been sitting in the menu doing nothing
         ever since. */
    });
  }

  /* 🚩 `openVersions` IS GONE (2026-10-21, the `DOM-115` merge) — the versions
     are rows in `DOM-128` now, reached through the same *Audit log* item.
     🚩 **AND THIS PAGE CAN RESTORE AS OF 2026-10-27**, closing §12.197 (owner
     call: *"version upgrades should have preview and restore options here as
     well"*). The objection stands and is answered rather than overruled: a
     restore must not rewrite the record this page is editing, and there was no
     re-hydrate path onto the restored values. So it does not rewrite anything —
     `LOAuthoringPanel.applyVersion` types the version's values INTO the form,
     `GLB-45` reports them as unpublished changes against the published
     baseline, and the admin reviews and saves. See that function for the whole
     argument; the short version is that the step this page was missing was not
     a re-hydrate, it was a review.
     🚩 **AND PREVIEW IS OFFERED TOO (owner call 2026-10-27, same breath).** Not
     through `DOM-129` — that panel is markup in `OBJ-01` plus a page's worth of
     state it cannot be separated from in passing — but through the editor's own
     side panel, which already opens in three other modes and is the surface
     this page actually owns. §12.214 stands as the PARITY gap it always was:
     the two surfaces now both offer a preview and they are not the same panel.
     See `openVersionPreview`. */

  /** The version, read-only, in the editor's own panel. */
  function previewVersionHere(o, no) {
    const v = versionOf(o, no);
    if (!v) { return; }
    /* The log CLOSES. The panel it would open behind is the same right-hand
       slot, and two overlays in one slot is the stacking bug the restore
       confirm just taught us — `OBJ-01`'s own preview closes it for the same
       reason. */
    if (window.LMSAuditLog) { LMSAuditLog.close(); }
    /* The panel's footer gets the SAME handler the menu item calls — two doors,
       one room, and the room is this page's. */
    LOAuthoringPanel.openVersionPreview(v, {
      onRestore: ver => restoreVersionHere(o, ver.no),
      /* The log was CLOSED to open this — one right-hand slot, one panel in it
         — so the way back has to reopen it rather than reveal it. Same options,
         so the panel comes back with its own Preview and Restore intact. */
      onBack: () => LMSObjectActions.auditLog(o, {
        onPreview: no => previewVersionHere(o, no),
        onRestore: no => restoreVersionHere(o, no),
      }),
    });
  }

  /**
   * Put a version's values into the FORM.
   *
   * 🚩 NO CONFIRM (owner call 2026-10-27: *"restore should directly land on the
   * page with edited fields, no need of confirmation popup in between this
   * flow"*).
   * ---------------------------------------------------------------------------
   * The dialog it replaces was defensible for `OBJ-01`'s restore, which WRITES
   * a new version the moment it is pressed. This one writes nothing: it types
   * into a form whose every change is already marked with a `Previous:` chip,
   * announced by a banner, and reversible from that banner's Discard. Asking
   * *are you sure* before an action the surface itself can undo is a dialog
   * guarding the wrong thing — and it sat between the admin and the one screen
   * that actually answers the question, which is the form with the chips on it.
   * The toast names what moved; the fields show it.
   */
  function restoreVersionHere(o, no) {
    const v = versionOf(o, no);
    if (!v || !v.snapshot) { return; }
    if (window.LMSAuditLog) { LMSAuditLog.close(); }
    const moved = LOAuthoringPanel.applyVersion(v.snapshot) || [];
    if (!moved.length) {
      LMSToast.neutral(`v.${no} matches what the form already holds — nothing changed.`);
      return;
    }
    /* NOT AUDITED HERE. Nothing has happened to the record yet; the save that
       follows is the event and records itself. An entry written now would log a
       restore the admin can still walk away from. */
    LMSToast.success(`v.${no} restored into the form — ${moved.join(', ')}. `
                   + 'Review and save to keep it, or discard it from the banner.');
  }

  /** One version off the store's list. */
  function versionOf(o, no) {
    const list = (window.LMSObjectStore && LMSObjectStore.versions(o.id)) || [];
    return list.find(x => x.no === no) || null;
  }

  /* ---- Leaving ------------------------------------------------------------ */

  /* The editor owns the discard guard — only it knows what is unsaved and can
     list it — so leaving asks it first and navigates in its callback. */
  function leave() {
    LOAuthoringPanel.requestLeave(() => { location.href = backHref; });
  }

  /* The crumb is a link, and a link would navigate straight past the guard. */
  function wireCrumb() {
    document.getElementById('subNav').addEventListener('click', e => {
      const a = e.target.closest('a.sub-nav-crumb');
      if (!a) { return; }
      if (!LOAuthoringPanel.isDirty()) { return; }
      e.preventDefault();
      leave();
    });
  }

  /* The browser's own guard, for the routes this page cannot intercept — a
     closed tab, a typed URL, the back button. Deliberately the plain
     `returnValue` form: a custom string has not been shown by any browser for
     years, and the dialog is the browser's to word. */
  window.addEventListener('beforeunload', e => {
    if (!LOAuthoringPanel.isDirty()) { return; }
    e.preventDefault();
    e.returnValue = '';
  });

  /* ---- Saving ------------------------------------------------------------- */

  /**
   * WHERE A SAVE GOES. The one thing about this page that is not cosmetic.
   *
   * `library`: through `GLB-17`, so `OBJ-01` and every course holding the
   * reference get the same record — an object in the repository is shared, not
   * copied.
   *
   * `course`: onto the outline NODE, as an override, and the library record is
   * not touched (owner call 2026-09-08). An object added to a course arrives
   * carrying the library's values and can then be made relevant to that course;
   * those edits belong to the placement. `resolve()` merges `node.overrides` last
   * so the course's rows, its preview and its learner page all show the edited
   * version while the library keeps its own.
   *
   * Only CHANGED fields are written. A full copy of the record would freeze the
   * placement against the library the moment it was opened — a later fix to the
   * shared object would stop reaching a course that had merely been looked at.
   */
  /* The diff itself is `GLB-20`'s — see `LMSCourseStore.overridesFor`. It has to
     be the same one the classic builder's pane uses, or the two frames would
     disagree about which fields a placement had overridden. */

  /**
   * One audit entry per save, summarising every field that moved.
   *
   * 🚩 ONE ENTRY, NOT ONE PER FIELD (owner call 2026-10-13: *"if multiple
   * changes happened during a publish, summarize them into 1 text instead
   * creating 1 item for each change"*). A publish that moved five settings is
   * one act, by one person, at one moment — five rows would make the log longest
   * exactly where it is hardest to read, and an auditor scanning for *when did
   * the file change* would meet five identical timestamps and have to
   * reassemble the event themselves.
   *
   * WHAT IT COMPARES depends on the act, and the two are genuinely different
   * questions:
   *   · a DRAFT save → what moved since the last save, which is what the admin
   *     just did
   *   · a PUBLISH → what moved since the last PUBLISHED version, which is what
   *     learners are about to receive — and is the whole held-back set, not
   *     just the keystrokes since the previous draft
   *
   * The version line rides along rather than becoming a second entry, for the
   * same reason the fields do: *Published changes · v2 → v3* is one event.
   */
  function logSave(prior, saved, status) {
    if (!window.LMSAuditLog || !window.LMSUnpublished || !saved) { return; }
    const fields = LOAuthoringPanel.trackedFields ? LOAuthoringPanel.trackedFields() : [];
    if (!fields.length) { return; }

    if (!prior) {
      LMSAuditLog.append({
        entityType: 'object', entityId: saved.id, action: 'object.created',
        summary: `Created as ${saved.objectType || 'a learning object'}.`,
      });
      return;
    }

    const changes = status === 'published'
      /* Against the baseline the record CARRIED before this save — `saved`
         already holds the new one, so reading it would compare the publish
         against itself and report nothing. */
      ? LMSUnpublished.diff(
          Object.assign({}, saved, { [LMSUnpublished.KEY]: prior[LMSUnpublished.KEY] }), fields)
      : LMSUnpublished.diff(Object.assign({}, saved, { [LMSUnpublished.KEY]: snapshotOf(prior, fields) }), fields);

    const names = changes.map(c => c.label);
    const versionMoved = prior.versionNo !== saved.versionNo;

    /* NOTHING MOVED — and that is not an entry. A save that changed no tracked
       field is somebody pressing the button twice, and a log that records it
       twice is a log people stop reading. The exception is a publish, which is
       an event even when it carries no change: it is the moment the record
       reached learners. */
    if (!names.length && status !== 'published') { return; }

    LMSAuditLog.append({
      entityType: 'object', entityId: saved.id,
      action: status === 'published' ? 'object.published' : 'object.draft_saved',
      summary: summarise(names, status, versionMoved, prior, saved),
      /* The version pair as the old→new chips, where it moved. Minor changes do
         not move it (`GLB-45`), so this is absent exactly when it should be. */
      before: versionMoved ? `v${prior.versionNo}` : null,
      after: versionMoved ? `v${saved.versionNo}` : null,
      /* 🚩 THE VERSION THIS HAPPENED AT, for `DOM-128`'s headline — *Changes
         published to v2* — and deliberately NOT `versionNo`, which is what
         decides who carries the Preview/Restore kebab. A publish that moved
         nothing did not make a version and must not claim one. */
      atVersion: saved.versionNo,
    });
  }

  /**
   * Resources added, removed or replaced (owner list, 2026-10-21).
   *
   * 🚩 **ONE ENTRY FOR THE WHOLE CHANGE**, the same rule `logSave` follows and
   * for the same reason: dropping two files and adding one is one act at one
   * moment, and three rows with identical timestamps make an auditor reassemble
   * the event themselves.
   *
   * 🚩 **REPLACED IS NOT ADDED-PLUS-REMOVED, and the log should not say it is.**
   * Swapping a worksheet for a newer one is the most common thing that happens
   * to a resource list, and reporting it as *1 added, 1 removed* makes an
   * auditor open both to work out they are the same document. Named by the
   * SHAPE of the delta — one out and one in, in the same save — which is as
   * close to intent as two lists can get.
   *
   * Compared by id, so a file removed and re-added under the same id reports as
   * neither, and the names are carried because *which* is the question that
   * follows *what* and a log that cannot answer it sends the reader to the panel.
   */
  function logResources(before, after) {
    if (!window.LMSAuditLog || !record) { return; }
    const had = new Set((before || []).map(a => a && a.id));
    const has = new Set((after || []).map(a => a && a.id));
    const added = (after || []).filter(a => a && !had.has(a.id));
    const gone = (before || []).filter(a => a && !has.has(a.id));
    if (!added.length && !gone.length) { return; }
    const names = list => list.map(a => `“${a.name || 'Untitled'}”`).join(', ');
    let summary;
    if (added.length === 1 && gone.length === 1) {
      summary = `${names(gone)} replaced with ${names(added)}.`;
    } else {
      summary = [
        added.length ? `${added.length} added — ${names(added)}` : '',
        gone.length ? `${gone.length} removed — ${names(gone)}` : '',
      ].filter(Boolean).join('. ') + '.';
    }
    LMSAuditLog.append({
      entityType: 'object', entityId: record.id,
      action: 'object.resources_changed', summary,
    });
  }

  /** The tracked fields of a record, as a baseline to diff the next save against. */
  function snapshotOf(record, fields) {
    const snap = {};
    fields.forEach(f => {
      snap[f.key] = typeof f.get === 'function' ? f.get(record) : record[f.key];
    });
    return snap;
  }

  /**
   * The one line. A LIST OF NAMES, not a count — *Changed 5 settings* is the
   * number an auditor already has from the row and not the thing they came for,
   * which is always *which ones*. Capped at four plus a remainder so the entry
   * stays one line in a panel that is read by scanning.
   */
  function summarise(names, status, versionMoved, prior, saved) {
    const verb = status === 'published' ? 'Published' : 'Saved';
    if (!names.length) {
      return status === 'published'
        ? 'Published with no changes to the record.'
        : 'Saved with no changes.';
    }
    const head = names.slice(0, 4);
    const rest = names.length - head.length;
    const list = head.join(', ') + (rest ? ` and ${rest} more` : '');
    const version = versionMoved
      ? ` New version v${saved.versionNo}.`
      /* SAID OUT LOUD when a change did NOT move the version — it is the one
         thing about this entry an auditor might otherwise read as a mistake,
         and `GLB-45`'s minor rule is invisible from here. */
      : (keeping ? ` Published without version change, still v${saved.versionNo}.`
        : (status === 'published' ? ' Minor change — version unchanged.' : ''));
    return `${verb} ${names.length} change${names.length === 1 ? '' : 's'}: ${list}.${version}`;
  }

  function onSave(rec, status) {
    if (scope === 'course') {
      if (!courseRow) { LMSToast.error('This course is no longer available.'); return; }
      const base = LMSObjectStore.get(objectId) || {};
      courseRow.node.overrides = LMSCourseStore.overridesFor(base, rec);
      /* `GLB-20` stores details and outline as two values under the course id —
         the node was mutated in place inside `courseRow.course.outline`, so this
         writes the whole outline back with the override on it. */
      LMSCourseStore.save(courseId, courseRow.course.details, courseRow.course.outline);
      const n = Object.keys(courseRow.node.overrides).length;
      LMSToast.success(n
        ? `Saved for this course — ${n} field${n === 1 ? '' : 's'} differ${n === 1 ? 's' : ''} from the library copy.`
        : 'Saved. Nothing differs from the library copy.');
      return;
    }

    const id = objectId || rec.id;
    /* READ BEFORE THE WRITE — the audit entry compares what was stored against
       what is about to be, and afterwards there is nothing left to compare. */
    const prior = id ? LMSObjectStore.get(id) : null;
    /* 🚩 THE BUFFERED ATTACHMENTS GO IN HERE, and this is the only place they
       can. `buildRecord` does not carry them — the panel keeps attachments out
       of its own state on purpose (see `onResourceSave`) — so a new object saved
       without this line is saved without the files that were dropped on it.
       Only when there is no `record` yet: on an existing one the store already
       holds them and `rec` has no attachments to overwrite with. */
    const toSave = Object.assign({}, rec, id ? { id } : {});
    if (!record && pendingAttachments.length) { toSave.attachments = pendingAttachments.slice(); }
    LMSObjectStore.save(toSave, { source: 'OBJ-02' });
    const saved = LMSObjectStore.get(id) || rec;
    /* 🚩 ADOPT WHAT WAS JUST WRITTEN. `changed` re-reads through `objectId`,
       which is empty for the whole life of a create session — so without this
       `record` stays null after the first save and the SECOND resource dropped
       in the same session would be thrown away exactly as the first one was.
       The buffer is emptied with it: two places holding attachments is how they
       start disagreeing. */
    if (!record) { record = saved; pendingAttachments = []; }
    logSave(prior, saved, status);
    /* 🚩 THE INTENT, NOT THE RECORD'S STATUS (owner-reported 2026-10-13: *"when
       i am saving as draft, why does the toast say 'saved and published'"*).
       -------------------------------------------------------------------------
       This branched on `saved.status`, and the note that used to be here
       explained why: a published object saved with `'draft'` was how *Save
       changes* worked, so reading the intent would have announced "saved as a
       draft" about a record that was still live — the toast telling the admin
       their object had been unpublished when it had not.

       That reasoning was right for a product where saving a live record pushed
       straight through to learners, and `GLB-45` is exactly the call that ends
       it. A draft save now genuinely does NOT publish: the live version is
       untouched and the edit is held beside it. So the record's status is no
       longer the answer to "what did this press do" — it says what the object
       IS, and both paths leave it published. The INTENT is the only thing that
       separates them.

       🚩 NEUTRAL, NOT SUCCESS (same call: *"it should use neutral toast saying
       draft saved successfully"*). Green is the product saying *that worked, you
       are done* — which is true of a publish and is the wrong note for a draft,
       where the work is explicitly NOT finished and something is still waiting
       to go live. The banner on the next open is the other half of that
       sentence; a green tick here would be arguing with it. */
    if (approving) {
      LMSApproval.approvedToast('object', id, saved.title);
    } else if (submitting) {
      LMSApproval.submit('object', id, submitting);
      LMSApproval.toast('object', id, saved.title);
      applyApprovalLock();
    } else if (status === 'published') {
      LMSToast.success(`“${saved.title}” saved and published.`);
    } else {
      LMSToast.neutral(saved.status === 'published'
        /* A live record with an edit held back — say which, because *Draft
           saved* on an object whose badge reads Published is the one case where
           the admin could reasonably think they had just unpublished it. */
        ? `Draft saved. “${saved.title}” stays published until you publish the changes.`
        : `Draft saved. “${saved.title}” is not live yet.`);
    }
  }

  /* ---- Boot -------------------------------------------------------------- */

  function boot() {
    if (!window.LOAuthoringPanel) { return; }
    LMSObjectStore.init(window.LMS_OBJECT_SEED);

    /* The folder tree, so the Details pane's folder picker has shelves to offer.
       Same wiring `OBJ-01` uses, and through `GLB-28` for the same reason: the
       tree is shared with the assessment library, so a folder renamed there is
       renamed here. Read-only on this page — an editor is not where a folder is
       created — so `set` writes the shared store and nothing else. */
    let loFolders = window.LMSContentFolders
      ? LMSContentFolders.init(window.LMS_CONTENT_FOLDERS || window.LMS_OBJECT_FOLDERS)
      : window.LMS_OBJECT_FOLDERS;
    if (window.LMSFolders) {
      LMSFolders.init({
        get: () => loFolders,
        set: next => {
          loFolders = next;
          if (window.LMSContentFolders) { LMSContentFolders.set(next); }
        },
        countKey: 'objectCount',
      });
    }

    materialiseHeldEdit(objectId);
    const base = objectId ? LMSObjectStore.get(objectId) : null;
    if (objectId && !base) {
      /* A dangling id is stated, not redirected away from: an admin who followed
         a stale link needs to know the object is gone, not to arrive somewhere
         else with no explanation. */
      $('loeCard').innerHTML =
        '<div class="epg__gone"><h1>This learning object is no longer in the repository.</h1>'
        + `<p><a href="${backHref}">Back to ${backLabel}</a></p></div>`;
      LMSNav.builder({ crumbs: [{ label: backLabel, href: backHref }, { label: 'Not found' }] });
      return;
    }

    if (scope === 'course') {
      courseRow = loadCourseRow();
      if (!courseRow) {
        /* REFUSED, not downgraded. The URL asked to edit this object for one
           course; falling back to the library copy would edit the object every
           other course shares, which is the opposite of what was asked and is
           invisible until someone notices a course they never touched has
           changed. */
        $('loeCard').innerHTML =
          '<div class="epg__gone"><h1>That item is no longer in this course.</h1>'
          + '<p>It may have been removed from the outline since this link was opened. '
          + `Editing the shared object instead would change it for every course that uses it.</p>`
          + `<p><a href="${backHref}">Back to the course</a> · `
          + `<a href="learning-object.html?id=${encodeURIComponent(objectId)}">Edit the library copy</a></p></div>`;
        LMSNav.builder({ crumbs: [{ label: backLabel, href: backHref }, { label: 'Not in this course' }] });
        return;
      }
    }
    record = courseRow ? resolvedRecord(base, courseRow.node) : base;

    wireCrumb();

    /* `GLB-31`'s host for this page. There is no local record array here — the
       store IS the set — so `all` reads through and `set` is a no-op: a write
       has already gone to the store by the time the module calls it. `changed`
       re-reads the record rather than redrawing a table, because what this page
       shows of the record is its name in the crumb and the state of its
       buttons. */
    LMSObjectActions.init({
      all: () => LMSObjectStore.all(),
      set: () => {},
      changed: () => { record = objectId ? LMSObjectStore.get(objectId) : record; renderNav(); },
      toast: (msg, opts) => LMSToast.show(msg, opts),
      courseStatusMeta: () => (window.CRS_STATUS_META || {}),
      source: 'OBJ-02',
    });

    LOAuthoringPanel.open(editorOpts());

    /* 🚩 ARRIVED WITH `?restore=<no>` — `OBJ-01`'s audit-log restore hands the
       job here now rather than writing a version itself (owner call 2026-10-28),
       so the two restore doors land on one screen and run one flow. This is the
       SAME call the in-page audit log makes (`restoreVersionHere`): type the
       version into the form, mark it as unpublished changes, let the admin save.
       ONLY ON A SAVED RECORD — a create has no versions, and the param would be
       a dangling reference. The panel is open and `st` is live by here, which is
       what `applyVersion` writes into. */
    const restoreNo = Number(qs.get('restore'));
    if (record && restoreNo) { restoreVersionHere(record, restoreNo); }

    renderNav();

    /* `GLB-57` — the approver lands on the summary (owner call 2026-12-02).
       After the first paint, so *View details* closes onto a drawn form. */
    if (reviewing()) { setTimeout(() => openReview(true), 0); }
    applyApprovalLock();
  }

  /**
   * The seeded `heldBack` for THIS record, made a real baseline — the same
   * `materialiseHeldEdits` `OBJ-01` runs at boot, for the one record this
   * page opens. Without it a link straight to an approval record (no listing
   * first) has no baseline, so there are no `Previous:` chips and nothing to
   * review. Same pair a real publish uses (`snapshot` + `trackedFields`), and
   * a no-op once a baseline exists.
   */
  function materialiseHeldEdit(id) {
    if (!id || !window.LMSUnpublished || !LOAuthoringPanel.trackedFields) { return; }
    const o = LMSObjectStore.get(id);
    if (!o || !o.heldBack || o[LMSUnpublished.KEY]) { return; }
    const fields = LOAuthoringPanel.trackedFields();
    if (!fields || !fields.length) { return; }
    const base = LMSUnpublished.snapshot(o, fields)[LMSUnpublished.KEY];
    LMSObjectStore.save(
      Object.assign({}, o, { [LMSUnpublished.KEY]: Object.assign({}, base, o.heldBack) }),
      { source: 'seed:held' });
  }

  /* Every input this page hands the editor, named once.
     -------------------------------------------------------------------------
     It had a second caller — a `reopen()` that re-opened the editor after
     Unpublish or Archive changed the record's status underneath it — and both
     of those actions were cut from this surface by owner call, so there is one
     caller again. Kept as a function anyway: it is the page's whole contract
     with `DOM-78`, and a thirty-line object literal buried mid-`boot()` is
     harder to check against the editor's inputs than a named one. */
  function editorOpts() {
    return {
      host: $('loeCard'),
      type: (record && record.objectType) || qs.get('type') || 'video',
      /* `context` still decides which TABS exist — Settings is course-only — and
         `scope` decides where a save lands. Two different questions that used to
         share one input. */
      context: courseRow ? 'course' : 'repository',
      scope: courseRow ? 'course' : 'library',
      object: record || undefined,
      folderId: qs.get('folder') || undefined,
      /* The same accessor `OBJ-01` passes — `folderRows()` walks a tree. */
      folders: () => (window.LMSFolders ? LMSFolders.tree() : []),
      /* `?tab=details|settings` opens with the drawer already up — the route a
         Preview panel's "Edit details" takes, so it lands where it said it
         would rather than on the media. */
      tab: qs.get('tab') || undefined,
      /* THE EDITOR'S OWN HEADER, on this page too (owner call 2026-09-30: *"have
         this same header in the LO creation page from LO table"*).
         ---------------------------------------------------------------------
         `CRS-03`'s pane has had it since 09-09 and this page passed neither half,
         so `nameFieldHtml` drew no chrome row at all — the same editor with two
         different heads depending on where you opened it.

         The classes are the component's (`cb-meta__part`, `cb-meta__sep`); what
         the host supplies is WHICH facts, which is the division the editor's own
         comment draws — *the row is the editor's and the buttons are the host's*.
         🚩 `CRS-03` builds the same line in `objectSubtitleHtml`, and as of
         2026-10-27 the two carry the SAME THREE FACTS — type, version, duration.
         They stopped differing when the version came here (owner call: *"the
         version tag … should be sds grey label component carrying the version
         name"*); the old split was that only a COURSE needed the version,
         because it points at a borrowed record that can move on without it, and
         the owner's reading is that the library page wants it too — on `OBJ-02`
         it answers *which version am I editing*, which is the question the
         version history panel is opened to settle.
         🚩 SO THE "IF A THIRD CALLER APPEARS" NOTE IS NOW UNDERSOLD: there are
         still two, but they are no longer one shape with a variation — they are
         the same line built twice, and the next edit to either is the one that
         should lift them. Not lifted here because `objectSubtitleHtml` lives in
         `course-builder.js` and this page cannot reach it; lifting means a new
         shared module, which is a change to make on purpose. §12. */
      nameMeta() {
        /* THE RECORD'S TYPE, not `chrome.typeLabel`. `nameMeta` is called during
           the editor's FIRST render and `onChrome` reports after it, so reading
           the chrome here printed the fallback *Learning object* on load and the
           real type only once something else repainted — which is the shape of
           bug that looks like a wrong label until you reload and it is right. */
        /* On CREATE there is no record yet, so the key comes off the URL — and
           it is a KEY (`video`), not a label. Run through the same map rather
           than printed raw, or a new object's header reads *video · —* in
           lower case beside a heading that says *New Video*. */
        const key = (record && record.objectType) || qs.get('type') || '';
        const type = (window.LMSLoPreview && LMSLoPreview.TYPE_LABEL[key])
          || (chrome && chrome.typeLabel)
          || 'Learning object';
        /* 🚩 NO DURATION PART WHEN THERE IS NO DURATION (owner call 2026-10-27),
           the same rule `objectSubtitleHtml` takes in `CRS-03` — see its note
           for why `—` is right in a table cell and wrong on a meta line. The
           separator goes with it, which is why the two are built together
           rather than concatenated unconditionally. */
        const mins = record && record.durationMinutes;
        const dur = mins
          ? (window.LMSLoPreview ? LMSLoPreview.durationLabel(mins) : `${mins} min`)
          : '';
        /* 🚩 THE VERSION, AS `CRS-03` DRAWS IT — `.lms-ver-label`, the SDS grey
           label, beside the type rather than inside its name. ONLY ON A SAVED
           RECORD: a create has no version yet (`LMSObjectStore` mints it at
           birth), and printing `V1` over an unsaved form would claim a library
           record that does not exist — the same guard `objectSubtitleHtml`
           keeps for a pending object. */
        const ver = (record && record.versionNo)
          /* No leading space (2026-12-23): the part is a flex row with its own
             4px gap — `.lms-ctx` also zeroes the badge's margin for the same
             reason. */
          ? `<span class="sds-badge sds-badge--neutral sds-badge--compact sds-badge--plain lms-ver-label">V${esc(String(record.versionNo))}</span>` : '';
        /* 🚩 THE TYPE MARK, WHICH THIS PAGE HAS NEVER DRAWN (owner-reported
           2026-11-12: *"You removed the icon from here"* — I had not, but the
           report is the right one: `CRS-03`'s pane puts `itemTypeIcon` on the
           identical line and this host printed the words alone, so one meta
           line read two ways depending on which surface you opened the record
           from. `LMSLoPreview.typeMark` is the shared renderer both now call,
           which is also what makes the Figma artwork land here. */
        const mark = (window.LMSLoPreview && key)
          ? LMSLoPreview.typeMark(key, 16) : '';
        /* A CLOCK BEFORE THE DURATION (owner call 2026-12-23: *"add a time icon
           in front of it"*). `CRS-03`'s `objectSubtitleHtml` has drawn its
           `deco('clock')` there all along; this is the same glyph at the meta
           line's 16, so the two lines agree again. */
        const CLOCK_16 = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/></svg>';
        const kind = `<span class="cb-meta__part">${mark}${esc(type)}${ver}</span>`
             + (dur ? '<span class="cb-meta__sep" aria-hidden="true">·</span>'
                      + `<span class="cb-meta__part">${CLOCK_16}${esc(dur)}</span>` : '');
        /* 🚩 `GLB-59`'s SPACE ITEM BEFORE THE KIND (owner call 2026-12-23: *"do
           this for all types of objects … add this space selector to it as
           well and make this consistent across all"*). This page only —
           `CRS-03`'s pane builds its own line in `objectSubtitleHtml` and
           leaves it out, since an object opened inside a course is that
           course's item. The kind keeps the meta line's own class so
           `.lms-ctx .loe-name__meta` dresses it as it does on `ASM-02`/`ILT-02`. */
        if (!window.LMSContextStrip) { return kind; }
        return `<span class="lms-ctx">${LMSContextStrip.space({ kind: 'object', recordId: (record && record.id) || null })}`
             + `<span class="loe-name__meta">${kind}</span></span>`;
      },
      /* ONE BUTTON, and no gear (owner call, same breath: *"have only the
         attachment icon"*). This page's record bar already carries Settings, and
         `CRS-03`'s pane does not — which is exactly why that host draws two here
         and this one draws one. The row is the same row; what hangs on it follows
         what the frame around it already offers.

         DISABLED UNTIL THERE IS CONTENT. A resource is a thing attached to an
         object, and an object with no media is not yet a thing to attach to —
         the owner's rule, and the tooltip says so rather than leaving a dead
         button to be puzzled over. 🚩 This is the one place on this page that
         disables a control; `disabled buttons are not part of our system
         patterns` (2026-09-07) applied to the PUBLISH gate, where the answer is
         an explanation on click. Here there is nothing to explain after the
         fact — the button has no panel to open yet — so it is genuinely inert
         and says why on hover. */
      /* 🚩 THE GEAR, WHERE THE PAPERCLIP WAS (owner calls 2026-11-24). The
         paperclip's job — resources, their count and their `GLB-45` state —
         moved to `belowContent`; the record bar's Settings moved here. Lit while
         the panel shows Settings (not Resources), with the bar's old amber dot
         when a setting is held back. */
      nameActions() {
        const P = window.LOAuthoringPanel;
        const on = !!(P && P.settingsOpen() && P.panelMode && P.panelMode() === 'settings');
        const waiting = !!(P && P.pendingIn && P.pendingIn('settings'));
        return `<button class="cb-icon-btn${on ? ' is-active' : ''}${waiting ? ' has-unpub' : ''}" type="button"
                  data-obj-act="settings"
                  aria-label="Settings${waiting ? ', unpublished changes' : ''}"
                  data-tooltip="${waiting ? 'Settings — unpublished changes waiting' : 'Settings'}">${GEAR}${
                  waiting ? '<span class="unpub-dot" aria-hidden="true"></span>' : ''}</button>`;
      },
      /* `GLB-38`'s resources row UNDER THE PREVIEW (owner call 2026-11-24:
         *"here below the preview box"*). Only once there is content — a
         resource attaches to an object, which is the rule the paperclip's
         disabled state used to say. */
      belowContent() {
        const P = window.LOAuthoringPanel;
        if (!P || !P.contentReady() || !window.LMSMaterials || !LMSMaterials.row) { return ''; }
        return LMSMaterials.row(attachmentsNow(), {
          act: 'data-obj-act="resources"',
          open: 'data-lap-res-open',
          pending: !!(P.pendingIn && P.pendingIn('resources')),
        });
      },
      /* WHERE THE FILES LIVE, and the reason the owner's last clause is already
         true: *"when that LO gets added to a course, the course by default
         inherits those resources as LO resources in the course."*
         ---------------------------------------------------------------------
         They are `record.attachments` on the OBJECT, in `GLB-17` — the very
         field `CRS-03`'s attachments panel reads and writes. There is no course
         copy to keep in step, so a course does not *inherit* them so much as
         read them: attach a transcript here and every course using this object
         shows it, including the ones added before the file was. That is the
         behaviour asked for, and it needed no new model — only a way in from
         this page, which is what the button above is.
         🚩 The flip side, worth knowing: removing one here removes it from every
         course too. Same field, one source. */
      onResourceList: () => attachmentsNow(),
      onResourceSave(list) {
        /* No record yet — hold them until Save mints one. 🚩 NO AUDIT ENTRY
           either, and that is right rather than an omission: `DOM-128` starts at
           the first publish (2026-10-22), and there is not even a record here to
           write an entry against. The creation save logs what the object
           arrived with, attachments included. */
        if (!record) { pendingAttachments = list.slice(); return; }
        /* 🚩 READ THE OLD LIST BEFORE THE NEW ONE LANDS. The entry has to say
           WHAT happened — added, removed, or replaced — and that is a comparison
           of two lists, which stops being possible one line later. */
        const before = (record.attachments || []).slice();
        record.attachments = list;
        /* `source` so the store's subscribers can tell this from a course-side
           edit — the same tag `CRS-03` saves under from its own panel. */
        if (window.LMSObjectStore && record.id) {
          LMSObjectStore.save({ ...record, attachments: list }, { source: 'OBJ-02' });
        }
        logResources(before, list);
      },
      /* `GLB-57`'s approver: the banner names the maker and has no discard
         while the review is open, and is the ordinary banner after. */
      pendingNote: () => (reviewing() ? LMSApproval.reviewBannerText('object', objectId) : null),
      pendingDiscard: () => !reviewing(),
      pendingBanner: () => (awaiting() ? LMSApproval.pendingBanner('object', objectId) : null),
      onChrome(next) { chrome = next; renderNav(); },
      onSettingsToggle() { renderNav(); },
      onSave,
      onLeave() { location.href = backHref; },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
