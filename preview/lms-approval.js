/* =============================================================================
   GLB-57 · Maker / checker   ·   `lms-approval.js`
   -----------------------------------------------------------------------------
   `window.LMSApproval` — the one place a builder asks *may this admin publish
   this record, or only submit it?* Owner call 2026-11-27 (see
   `_approval.seed.js` for the words and the four records).

   WHAT CHANGES FOR A RECORD THAT NEEDS APPROVAL — and nothing else does:
     · the bar's primary reads **Save and Submit** instead of *Save and Publish*
       (`primaryLabel`);
     · the publish summary's confirm reads **Send for approval** instead of
       *Publish*, and its title says the same (`confirmLabel`, `title`);
     · confirming SAVES the edits (held, as a draft save holds them — the live
       version is untouched) and records a pending submission (`submit`), with a
       success toast naming the approver (`toast`).

   🚩 BEHAVIOUR ONLY — IT DRAWS NOTHING. Every builder keeps its own bar, dialog
   and save; this module supplies the words and the record of the submission,
   so the four cannot word the same act four ways.

   🚩 APPROVING IS BUILT FOR ONE SEEDED RECORD PER LIBRARY (2026-12-02) — see
   *THE APPROVER'S SIDE* below. A maker's submission still reaches no approver
   (§12.190): the two halves are seeded separately. Both are kept per browser
   in `lms.approval.v1` so a record reads the same after a reload.

     LMSApproval.needs('course', 'crs_1')         → true
     LMSApproval.primaryLabel('course', 'crs_1')  → 'Save and Submit'
     LMSApproval.confirmLabel('course', 'crs_1')  → 'Send for approval'
     LMSApproval.submit('course', 'crs_1')        → the approver
     LMSApproval.toast('course', 'crs_1', title)
   ============================================================================= */

window.LMSApproval = (function () {
  'use strict';

  const KEY = 'lms.approval.v1';
  const rules = () => window.LMS_APPROVAL_RULES || {};

  /** The approver for this record, or null when the admin may publish it. */
  function approverFor(kind, id) {
    if (!kind || !id) { return null; }
    return (rules()[kind] || {})[id] || null;
  }
  const needs = (kind, id) => !!approverFor(kind, id);

  const primaryLabel = (kind, id) => (needs(kind, id) ? 'Save and Submit' : 'Save and Publish');
  const confirmLabel = (kind, id) => (needs(kind, id) ? 'Send for approval' : 'Publish');
  /** The summary's title: `fallback` is the host's own publish title. */
  const title = (kind, id, fallback) => (needs(kind, id) ? 'Send for Approval' : fallback);

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function write(all) {
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* private mode */ }
  }

  /** Record the submission; returns the approver. */
  /* `opts.keepVersion` — the maker's *Publish without version change* (owner
     call 2026-12-29), sent with the submission because publishing is the
     approver's act and the choice would otherwise be lost.
     `opts.scope` — WHAT was sent, for a record that publishes in parts (owner
     call 2026-12-29; only the ILT today): `{ event, sessions: { <id>:
     'first-publish' | 'changes' | 'cancel' } }`. `LMS_APPROVAL_REVIEWS` seeds
     the same two keys, so both sides read one shape. `opts.firstPublish` —
     nothing is live yet, so *Recall* does not mention a live version. */
  function submit(kind, id, opts) {
    const approver = approverFor(kind, id);
    if (!approver) { return null; }
    const all = read();
    all[`${kind}:${id}`] = { state: 'pending', sentAt: new Date().toISOString(), approver,
                             by: (window.LMS_ME && window.LMS_ME.name) || null,
                             keepVersion: !!(opts && opts.keepVersion) };
    if (opts && opts.scope) { Object.assign(all[`${kind}:${id}`], { event: !!opts.scope.event, sessions: opts.scope.sessions || {} }); }
    if (opts && opts.firstPublish) { all[`${kind}:${id}`].firstPublish = true; }
    write(all);
    return approver;
  }
  const pendingOf = (kind, id) => read()[`${kind}:${id}`] || null;
  /** What the last submission asked for — the dialog's start state on a resubmission. */
  const keptVersion = (kind, id) => !!(pendingOf(kind, id) || {}).keepVersion;

  /* ===========================================================================
     WAITING ON THE APPROVER — LOCKED, WITH A WAY BACK (owner call 2026-12-24)
     ---------------------------------------------------------------------------
     *"we have to make the changes to this course after this disabled so that
     creator cannot make any changes to this, the save and submit button will
     disappear in this case and the top yellow banner will say, changes are
     submitted for approval with primary button to "recall" which shows a popup
     with confirmation to recall. once recalled, user can make further changes
     and submit again"*

     `isPending` is the builder's switch: while it is true the record is read
     only, the bar has no save, and `GLB-45`'s banner reads `PENDING.banner`
     with a *Recall* button. `openRecall` asks; confirming calls `recall`, which
     drops the submission (the held edits stay, as the maker's draft), and the
     host repaints editable.
     🚩 Kept per browser like everything else here: the approver never sees
     this submission (§12.190), so recalling tells nobody.
     ======================================================================= */
  const PENDING = {
    banner: 'Changes are submitted for approval',
    recall: 'Recall',
    recallTitle: 'Recall Submission?',
    recallConfirm: 'Recall changes',
  };
  const isPending = (kind, id) => {
    const p = needs(kind, id) ? pendingOf(kind, id) : null;
    return !!(p && p.state === 'pending');
  };
  function recall(kind, id) {
    const all = read();
    const p = all[`${kind}:${id}`];
    if (!p || p.state !== 'pending') { return false; }
    all[`${kind}:${id}`] = Object.assign({}, p, { state: 'recalled', recalledAt: new Date().toISOString() });
    write(all);
    return true;
  }
  /** `GLB-11` confirm; `onRecall` repaints the host once the record is editable. */
  function openRecall(o) {
    const opt = o || {};
    const p = pendingOf(opt.kind, opt.id);
    const who = (p && p.approver && p.approver.name) || 'The approver';
    const noun = opt.noun || 'record';
    window.LMSConfirm.open({
      title: PENDING.recallTitle,
      body: `${who} will no longer see these changes for approval. You can edit the ${noun} and submit it again.${
        p && p.firstPublish ? '' : ' The live version stays as it is.'}`,
      confirmLabel: PENDING.recallConfirm,
      onConfirm: () => {
        recall(opt.kind, opt.id);
        if (window.LMSToast) { window.LMSToast.success('Submission recalled'); }
        if (typeof opt.onRecall === 'function') { opt.onRecall(); }
      },
    });
  }

  /** SDS success toast — Noun + past verb, naming who acts next. `tail`
      replaces the second sentence where *the live version* is not the fact to
      give (a first publish, a cancellation). */
  function toast(kind, id, name, tail) {
    const a = approverFor(kind, id);
    if (!window.LMSToast) { return; }
    LMSToast.success(`“${name || 'This record'}” sent to ${a ? a.name : 'the approver'} for approval. `
      + (tail || 'The live version stays as it is until it is approved.'));
  }

  /* ===========================================================================
     THE APPROVER'S SIDE (owner call 2026-12-02)
     ---------------------------------------------------------------------------
     *"build a scenario for 1 LO, 1 course, 1 assesment and ILT where when the
     approver lands, he sees the change summary popup with "approve and
     publish" and "view details" button. if user clicks on view details, user
     lands in the edit mode with changes at field level highlighted. and on the
     top there will be approve and publish as main option instead of save and
     publish and send back as option in that menu button which opens the popup
     with send back message box mandatory."*

     The mirror of the maker's half above, and the same contract: WORDS AND THE
     RECORD OF THE DECISION, NOTHING DRAWN BUT THE SEND-BACK DIALOG. Each
     builder keeps its own publish summary (`GLB-45` cards / `DOM-163`) and
     passes it through `reviewSummary` so the four open the same dialog with
     the same title, buttons and submitter note.

     🚩 SEEDED (`LMS_APPROVAL_REVIEWS` in `_approval.seed.js`): one record per
     library whose held changes Maya Rao submitted and `LMS_ME` must approve.
     The decision is kept per browser under the same key as a submission, so a
     reviewed record stops asking after a reload. `resetReview` puts it back.

       LMSApproval.reviewOf('course', 'crs_25')   → { by, at, note } | null
       LMSApproval.reviewing('course', 'crs_25')  → true while it waits on me
       LMSApproval.REVIEW.primary                 → 'Approve and Publish'
       LMSApproval.reviewSummary({ kind, id, name, bodyHtml, landing,
                                   onApprove })
       LMSApproval.openReject({ kind, id, name, bodyHtml, onDone, onClose })
       LMSApproval.reviewBannerText(kind, id)     → `GLB-45` banner words
     ======================================================================= */
  const reviewSeed = () => window.LMS_APPROVAL_REVIEWS || {};
  const reviewKey = (kind, id) => `review:${kind}:${id}`;

  /* Bar and menu labels are Title Case (`language.md` §3: split and menu
     buttons); dialog buttons are sentence case. */
  const REVIEW = {
    primary: 'Approve and Publish',
    title: 'Review Changes',
    confirm: 'Approve and publish',
    viewDetails: 'View details',
    /* *Reject* replaced *Send Back* as the caret's row (2026-12-03); *Send
       back* lives on as the reject dialog's secondary. */
    reject: 'Reject',
    rejectTitle: 'Reject Changes',
    rejectConfirm: 'Confirm',
  };

  /** The submission waiting on THIS admin, or null once decided. */
  function reviewOf(kind, id) {
    if (!kind || !id) { return null; }
    const seed = (reviewSeed()[kind] || {})[id];
    if (!seed) { return null; }
    const done = read()[reviewKey(kind, id)];
    if (done && done.state !== 'pending') { return null; }
    const out = Object.assign({ kind, id }, seed);
    /* The parts already decided one by one no longer wait (2026-12-29). */
    const parts = (done && done.parts) || {};
    if (seed.sessions) {
      out.sessions = {};
      Object.keys(seed.sessions).forEach(k => { if (!parts[k]) { out.sessions[k] = seed.sessions[k]; } });
    }
    if (parts.event) { out.event = false; }
    return out;
  }
  const reviewing = (kind, id) => !!reviewOf(kind, id);

  function decide(kind, id, state, extra) {
    const all = read();
    const was = all[reviewKey(kind, id)] || {};
    all[reviewKey(kind, id)] = Object.assign({ state, at: new Date().toISOString(),
      by: (window.LMS_ME && window.LMS_ME.name) || null }, was.parts ? { parts: was.parts } : {}, extra || {});
    write(all);
  }
  /* 🚩 ONE PART DECIDED ON ITS OWN (owner call 2026-12-29: *"there should be a
     green check and red cross at a session level as well to approve only that
     sessions changes"*). `part` is a session id, or `event` for the ILT's own
     details. The review stays open for whatever is left and closes itself with
     the last part. */
  function decidePart(kind, id, part, state, extra) {
    const seed = (reviewSeed()[kind] || {})[id];
    if (!seed) { return; }
    const all = read();
    const rec = all[reviewKey(kind, id)] || { state: 'pending' };
    rec.parts = Object.assign({}, rec.parts, { [part]: Object.assign({ state, at: new Date().toISOString(),
      by: (window.LMS_ME && window.LMS_ME.name) || null }, extra || {}) });
    const left = Object.keys(seed.sessions || {}).some(k => !rec.parts[k]) || (seed.event && !rec.parts.event);
    if (!left) {
      rec.state = Object.keys(rec.parts).some(k => rec.parts[k].state === 'approved') ? 'approved' : 'rejected';
    }
    all[reviewKey(kind, id)] = rec;
    write(all);
  }
  /** `'approved'` | `'rejected'` | null while it still waits. `part` asks
      about one session (or `event`), which may be decided on its own. */
  const decisionOf = (kind, id, part) => {
    const rec = read()[reviewKey(kind, id)] || {};
    const own = part && rec.parts && rec.parts[part];
    return own ? own.state : (rec.state && rec.state !== 'pending' ? rec.state : null);
  };
  /** Demo reset — the record waits for review again. `?reset=1` on any page
      (`lms-nav.js`) puts the whole preview back instead. */
  function resetReview(kind, id) {
    const all = read();
    delete all[reviewKey(kind, id)];
    write(all);
  }
  /* 🚩 AN APPROVED ILT READS AS APPROVED AFTER A RELOAD (2026-12-29). Nothing
     stores a session (§12.88), so approving sends the admin on to `ILT-03`,
     which reads the seed and would still show a cancelled session *Scheduled*.
     The decision IS stored, and the seed says what was asked for, so the
     outcome is laid over the seeded rows once, as this file loads — after the
     seeds and before any page script. Preview only. */
  (function applyIltDecisions() {
    const reviews = reviewSeed().ilt || {};
    Object.keys(reviews).forEach(id => {
      const asked = reviews[id].sessions || {};
      (window.LMS_ILT_SESSIONS || []).forEach(row => {
        if (row.eventId !== id || !asked[row.id] || decisionOf('ilt', id, row.id) !== 'approved') { return; }
        if (asked[row.id] === 'cancel') { row.status = 'cancelled'; }
        if (asked[row.id] === 'first-publish') { row.status = 'scheduled'; }
        if (asked[row.id] === 'changes') { delete row.publishedWas; }
      });
    });
  })();

  /** `GLB-45`'s banner options while the record waits, or null. The button is
      caught by the lock below, so a host only has to draw the banner. */
  const pendingBanner = (kind, id) => (isPending(kind, id)
    ? { text: PENDING.banner, discard: false, action: { label: PENDING.recall, attr: 'data-apv-recall' } }
    : null);

  /* ---- THE LOCK — ONE FOR ALL FOUR BUILDERS (owner call 2026-12-24: *"apply
     the same lock to LO, assessment and ILT"*) --------------------------------
     Written in `CRS-03` the same day and moved here when the other three took
     it. A builder binds it once, naming its record and the element its form is
     in, and calls `apply()` after a full repaint:

       const lock = LMSApproval.bindLock({ kind: 'object', id: () => objectId,
         noun: 'learning object', root: '#loeCard', onRecall });
       lock.apply();

     Every field in the form and in the builders' side panels takes the native
     `disabled`, the rich text's `contenteditable` goes off, and clicks, drops,
     pastes and drags on anything non-native are refused. The looks are the
     `body.apv-locked` rules in `lms-preview.css`.
     🚩 ONLY EDITING IS DISABLED, NEVER BROWSING (owner call 2026-12-24:
     *"tabs should not be disabled, only disable things that cannot be editted,
     not the browsing functionalities"*). The test for `LOCK_ALLOW`: does the
     press change what the record HOLDS? If it only changes what is on screen —
     a tab, a fold, a view, a search of what is there, a preview, a link —
     it is on the list. A new browsing control on a builder belongs on it too.
     🚩 RE-APPLIED BY A MutationObserver, in the same task as the repaint: the
     builders repaint parts of themselves from dozens of handlers, and a lock
     that one repaint forgets is not a lock. Attributes are not observed, so
     its own writes do not wake it. */
  const LOCK_PANELS = '#lapPanel, #cbSideBody, #cbAttachPanel, [data-asma="side"], [data-asma="res"], [data-iltb="side"]';
  const LOCK_FIELDS = 'input:not([type="hidden"]), textarea, select, button';
  const LOCK_ALLOW = [
    '[data-apv-recall]',
    /* settings, opened to read */
    '[data-obj-act="settings"]', '[data-abv-act="settings"]', '[data-iev-act="event-settings"]', '[data-cb-act="lo-settings"]',
    /* a panel's own close and back */
    '.lap__close', '.lap__back', '.cb-attach__back', '#cbAttachClose',
    '[data-asma$="-close"]', '[data-iltb$="-close"]', '[data-iltb="side-back-step"]',
    /* tabs, links, and opening a file or an item to look at it */
    '[role="tab"]', 'a[href]', '[data-cb-vergoto]', '[data-cb-mat-goto]', '[data-scorm-window]',
    '[data-cb-material-open]', '[data-cb-attach-open]', '[data-lap-res-open]', '[data-abv-mat-open]',
    '[data-iltb-mat-open]', '[data-iltb-smat-open]', '.lms-res .cf-btn--link',
    /* folds and view switches */
    '[data-iev-act="rows-expand-all"]', '[data-iev-act="row-expand"]',
    '.cb-vnav__item', '.lms-acc-chev', '.abv-q__toggle', '[data-abv-collapse-all]',
    '[data-iev-act="sess-expand-all"]', '[data-iev-act="slots-expand-all"]', '[data-iev-act="sess-fold"]',
    '[data-iev-act="slot-acc"]', '[data-iev-act="view-cards"]', '[data-iev-act="view-table"]',
    /* finding a session in the table */
    '.iev-tbl__toolbar', '[data-iev-act="filters-clear"]',
    /* viewers, players, read-only links */
    '.doc-viewer', '.lms-vid', '.lms-aud', '.cb-readonly__link', '.cb-material__open',
  ].join(', ');
  let lock = null;
  const locked = () => document.body.classList.contains('apv-locked');
  const lockRoots = () => (lock ? `${lock.root}, ${LOCK_PANELS}` : LOCK_PANELS);
  function lockFields(on) {
    document.querySelectorAll(lockRoots()).forEach(root => {
      root.toggleAttribute('data-apv-root', on);
      root.querySelectorAll(LOCK_FIELDS).forEach(el => {
        if (el.closest(LOCK_ALLOW)) { return; }
        if (on && !el.disabled) { el.disabled = true; el.dataset.lockDis = '1'; }
        if (!on && el.dataset.lockDis) { el.disabled = false; delete el.dataset.lockDis; }
      });
      root.querySelectorAll(on ? '[contenteditable="true"]' : '[data-lock-ce]').forEach(el => {
        el.setAttribute('contenteditable', on ? 'false' : 'true');
        if (on) { el.dataset.lockCe = '1'; } else { delete el.dataset.lockCe; }
      });
    });
  }
  function refuse(e) {
    const t = e.target && (e.target.closest ? e.target : e.target.parentElement);
    if (!t || !lock) { return; }
    if (e.type === 'click' && t.closest('[data-apv-recall]')) {
      e.preventDefault(); e.stopPropagation();
      openRecall({ kind: lock.kind, id: lock.id(), noun: lock.noun,
        onRecall: () => { lock.apply(); if (lock.onRecall) { lock.onRecall(); } } });
      return;
    }
    if (!locked() || !t.closest(lockRoots()) || t.closest(LOCK_ALLOW)) { return; }
    /* A slider is a DIV that moves on the arrow keys, so `disabled` cannot
       reach it: every key but the ones that leave it is refused. */
    if (e.type === 'keydown' && (t.closest('[role="slider"], [data-prof-slider]')
      ? ['Tab', 'Escape'].includes(e.key) : e.key !== 'Enter' && e.key !== ' ')) { return; }
    e.preventDefault(); e.stopPropagation();
  }
  function bindLock(o) {
    lock = Object.assign({}, o);
    lock.isOn = () => isPending(lock.kind, lock.id());
    lock.apply = () => {
      const on = lock.isOn();
      document.body.classList.toggle('apv-locked', on);
      lockFields(on);
    };
    ['click', 'drop', 'dragover', 'dragstart', 'paste', 'keydown'].forEach(type =>
      document.addEventListener(type, refuse, true));
    new MutationObserver(() => { if (locked()) { lockFields(true); } })
      .observe(document.body, { childList: true, subtree: true });
    return lock;
  }

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayOf = iso => {
    const d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : '';
  };
  const escA = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NOTE_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';

  /**
   * Who submitted it, when, and what they said — `GLB-18`'s infoBlue single
   * alert, the same one `DOM-163` uses for its scope note, at the TOP of the
   * summary so the approver reads whose change it is before what it is.
   */
  function reviewNoteHtml(kind, id) {
    const r = reviewOf(kind, id);
    if (!r) { return ''; }
    const who = (r.by && r.by.name) || 'A colleague';
    const when = dayOf(r.at);
    return `
      <div class="sds-alert sds-alert--infoBlue sds-alert--single apv-note" role="status">
        <span class="sds-alert__icon">${NOTE_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${escA(who)} submitted these changes for your approval${when ? ` on ${escA(when)}` : ''}.</p>
          ${r.note ? `<p class="sds-alert__text apv-note__text">“${escA(r.note)}”</p>` : ''}
        </div>
      </div>`;
  }

  /**
   * The summary in review mode. The host passes its own change cards as
   * `bodyHtml`; this adds the submitter note and the buttons.
   *
   *   landing: true  — opened on arrival. ONE button, **View details**, which
   *                    only closes the dialog onto the form, where every
   *                    changed field already carries `GLB-45`'s `Previous:`
   *                    chip (owner call 2026-12-03: *"on this summary popup,
   *                    have only view details as button which basically
   *                    closes this popup"*). Approving is the bar's
   *                    *Approve and Publish*, once the approver has looked.
   *   landing: false — opened from that bar button: Cancel and
   *                    **Approve and publish**.
   *
   * `part` (2026-12-29) — one session of the submission: only that part is
   * decided, and the host passes *Reject* as `cancelLabel`.
   *
   * Approving records the decision and then calls `onApprove`, which is the
   * host's own publish — the approver's press puts the edits live exactly as
   * the maker's *Save and Publish* would have.
   */
  function reviewSummary(o) {
    const opt = o || {};
    const body = `<div class="apv-review">${reviewNoteHtml(opt.kind, opt.id)}${opt.bodyHtml || ''}</div>`;
    if (opt.landing) {
      window.LMSConfirm.open({
        title: REVIEW.title,
        bodyHtml: body,
        confirmLabel: REVIEW.viewDetails,
        hideCancel: true,
        over: true,
      });
    } else {
      window.LMSConfirm.open({
        title: REVIEW.title,
        bodyHtml: body,
        confirmLabel: opt.confirmLabel || REVIEW.confirm,
        cancelLabel: opt.cancelLabel,
        over: true,
        onConfirm: () => {
          if (opt.part) { decidePart(opt.kind, opt.id, opt.part, 'approved'); }
          else { decide(opt.kind, opt.id, 'approved'); }
          if (typeof opt.onApprove === 'function') { opt.onApprove(); }
        },
        onCancel: opt.onCancel,
      });
    }
    if (window.LMSTooltip && window.LMSTooltip.bind) {
      const m = confirmModal();
      if (m) { window.LMSTooltip.bind(m); }
    }
  }

  /**
   * The words for `GLB-45`'s amber banner while the record waits on this
   * admin — `bannerHtml({ text, discard: false })`. No discard: the edits are
   * the maker's, and the approver's way of refusing them is *Send Back*.
   */
  function reviewBannerText(kind, id) {
    const r = reviewOf(kind, id);
    if (!r) { return ''; }
    return `Changes from ${(r.by && r.by.name) || 'a colleague'} are waiting for your approval`;
  }

  /** SDS success toast for the approval — Noun + past verb, naming the maker.
      `did` replaces *approved and published* where that is not what happened. */
  function approvedToast(kind, id, name, did) {
    const r = (reviewSeed()[kind] || {})[id];
    const who = r && r.by ? r.by.name : null;
    if (!window.LMSToast) { return; }
    window.LMSToast.success(`“${name || 'This record'}” ${did || 'approved and published'}.${
      who ? ` ${who} has been notified.` : ''}`);
  }

  /**
   * *Reject* — the caret's one row while reviewing (owner call 2026-12-03:
   * *"instead of send back, have a reject button which shows the popup with
   * summary of changes along with a rejection reason box and primary CTA as
   * confirm and secondary as send back"*). It replaced 2026-12-02's *Send
   * Back* row, whose dialog was a message box alone.
   *
   * One `GLB-11` dialog with the host's own change cards (`bodyHtml`, the
   * same body `reviewSummary` shows) over a MANDATORY *Rejection reason* —
   * the asterisk marks it, and BOTH buttons refuse a blank reason and say why
   * (no disabled buttons, owner call 2026-09-07):
   *   **Confirm** (primary)   — the changes are rejected.
   *   Cancel (secondary) — closes; *Send back* was removed 2026-12-24.
   * The ×, Escape and the blanket only close it.
   *
   * 🚩 BOTH ONLY RECORD THE DECISION AND THE REASON (`review:<kind>:<id>` in
   * `lms.approval.v1`); neither publishes, and neither touches the maker's
   * held edits — what a rejection does to them, and what the maker sees, is
   * not decided (§12.190).
   *
   * `onDone(state)` is called with `'rejected'`.
   */
  function openReject(o) {
    const opt = o || {};
    const r = reviewOf(opt.kind, opt.id);
    const who = (r && r.by && r.by.name) || 'the submitter';
    const name = opt.name || 'This record';
    const finish = (state, reason) => {
      if (opt.part) { decidePart(opt.kind, opt.id, opt.part, state, { reason }); }
      else { decide(opt.kind, opt.id, state, { reason }); }
      if (window.LMSToast) {
        window.LMSToast.success(state === 'rejected'
          ? `Changes to “${name}” rejected. ${who} has been notified.`
          : `“${name}” sent back to ${who}.`);
      }
      if (typeof opt.onDone === 'function') { opt.onDone(state); }
    };
    /* 🚩 NO *Send back* (owner call 2026-12-24: *"remove send back option"*).
       The secondary is a plain Cancel now: Confirm rejects, Cancel only
       closes. `sent_back` is no longer written by anything. */
    window.LMSConfirm.open({
      title: REVIEW.rejectTitle,
      bodyHtml: `<div class="apv-review">${opt.bodyHtml || ''}</div>`,
      prompt: {
        label: 'Rejection reason',
        required: true,
        multiline: true,
        value: '',
        placeholder: `Tell ${who} why`,
        validate: v => (v.trim() ? '' : REASON_MISSING),
      },
      confirmLabel: opt.confirmLabel || REVIEW.rejectConfirm,
      over: true,
      onConfirm: reason => finish('rejected', reason),
      onCancel: how => {
        if (typeof opt.onClose === 'function') { opt.onClose(how); }
      },
    });
    const modal = confirmModal();
    if (window.LMSTooltip && window.LMSTooltip.bind && modal) { window.LMSTooltip.bind(modal); }
  }
  const REASON_MISSING = 'Add a reason before rejecting.';
  /* THE DIALOG `LMSConfirm` JUST OPENED, found by its title's id — NOT the
     first `.cf-modal` in the document: `OBJ-02` keeps its own (hidden) page
     dialogs in the markup, and the first one is its upload dialog. */
  const confirmModal = () => {
    const t = document.getElementById('lmsConfirmTitle');
    return t ? t.closest('.cf-modal') : null;
  };

  return { approverFor, needs, primaryLabel, confirmLabel, title, submit, pendingOf, toast,
           PENDING, isPending, recall, openRecall, pendingBanner, bindLock, keptVersion,
           REVIEW, reviewOf, reviewing, reviewNoteHtml, reviewBannerText, reviewSummary, openReject,
           approvedToast, resetReview, decisionOf, decidePart };
})();
