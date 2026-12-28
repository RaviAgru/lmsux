/* ===========================================================================
   `DOM-156` — Nudge
   ---------------------------------------------------------------------------
   Built 2026-10-05 to Figma `508-40072`, with the reminder types taken from the
   *Enrolment & Assignment — UX Guide*'s **Notifications to design** table.

   🚩 A SIDE PANEL, not the modal the Figma draws (owner call, same day: *"make
   this side panel, not popup"*). It was built on `GLB-19` first, which fit the
   design exactly and was wrong for the content: this is a FORM — a type, two
   channels, a subject and two editors — and every other form of that size in
   this product is a panel. A modal also has to be small enough not to swallow
   the screen, which is what put the two editors at 72 and 120px tall and made
   the body a column you scroll inside a box that is itself floating. The panel
   is 760 (`lo-panel--medium`), the editors get the room, and the roster stays
   visible behind it — which matters, because the row being nudged is the only
   context the admin has for what they are writing.

   WHAT IT IS. Every *Nudge* in this product used to end in a toast — `CRS-10`'s
   row action said *Reminder sent to Priya* and `DOM-152`'s card said *Nudged H.
   Portman to take the register* — which is a lie in the shape of a confirmation:
   nothing was composed, so nothing could have been sent. This is the surface
   those two buttons were always pointing at.

   TWO AUDIENCES, ONE PANEL. A nudge is sent to whoever can unblock the thing:

     from `CRS-10`'s roster row   the LEARNER, who has not started or not finished
     from `DOM-152`'s card        the APPROVER, who has marking or a register to do

   The recipient is the panel's subject — named at the top, in `GLB-34` — and it
   is what picks the reminder type the panel opens on. Everything else is the
   admin's to change.

   THE NINE TYPES ARE THE GUIDE'S, VERBATIM. The table lists what the system
   sends and who it goes to; this panel is the manual version of the same nine.
   All nine are offered rather than the subset that fits the row, because the
   admin knows things the row does not — a seat really did open up, a session
   really is cancelled — and a dropdown that hides the type they came to send is
   worse than one carrying a type they will never pick.

   🚩 FOUR OF THE NINE ARE ANNOUNCEMENTS, NOT REMINDERS. *Request approved or
   declined*, *Seat offered from waitlist*, *Session cancelled* and *New round
   opened* describe a thing that has already happened, and the system sends them
   on its own. Sending one by hand is a duplicate unless the automatic one
   failed. They are in the list because the guide put them there and because
   re-sending a dropped notification is a real admin job; they are never
   preselected. Recorded as §12.166 — if the automatic sends are ever built, the
   decision to keep offering them manually should be re-taken, not inherited.

   COMPOSITION IS PREFILLED, NOT LOCKED. Picking a type fills the notification
   body, the email subject and the email content from a template with the
   recipient, the course and the date merged in. The admin can then say it
   better. Changing the type refills — it does NOT merge — because a half-edited
   *Due date approaching* under a *Session cancelled* heading is worse than
   losing two typed sentences, and the panel warns before it discards work.
   =========================================================================== */
window.LMSNudge = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* -------------------------------------------------------------------------
     The nine triggers.

     `to` is the guide's own *Goes to* column, shown under the type in the list
     so the admin can see at a glance when a type is addressed to somebody other
     than the person this panel is about — picking *Grace period ending* while
     nudging a learner is a mistake the list should be able to catch.

     `for` is which recipient the type is the natural default FOR. It drives the
     preselection only; it hides nothing.
     ---------------------------------------------------------------------- */
  const TYPES = [
    {
      value: 'approval_requested',
      label: 'Approval requested',
      to: 'Approver',
      for: 'approver',
      /* 🚩 WORDED FOR THREE CASES, not one. `CRS-10` routes every *Take action*
         card here — an assessment waiting to be marked, a session register
         waiting to be taken, and an enrolment waiting to be let through — and
         the guide's table has a trigger for the third only. *Approval requested*
         is the nearest of the nine and it is doing duty for all three, so the
         copy says *approval for* rather than *approval to join*: true of a mark,
         of a register and of a request, and specific enough to act on in each.
         The missing triggers are a real gap in the guide — §12.167. */
      subject: 'Approval needed: {course}',
      body: '{learner} is waiting on your approval for {course}.',
      email: '<p>Hi {to},</p><p><b>{learner}</b> is waiting on you to approve <b>{course}</b>.</p><p>It is sitting in your queue. If this is not yours to approve, decline it and it comes back to the admin.</p>',
    },
    {
      value: 'request_outcome',
      label: 'Request approved or declined',
      to: 'Learner, and their manager if they nominated',
      for: null,
      subject: 'Your request for {course} has been reviewed',
      body: 'Your request to join {course} has been reviewed. Open the course to see where you stand.',
      email: '<p>Hi {to},</p><p>Your request to join <b>{course}</b> has been reviewed.</p><p>Open the course from your learning list to see the outcome and, if you are in, to start.</p>',
    },
    {
      value: 'waitlist_offer',
      label: 'Seat offered from waitlist',
      to: 'Learner, with the offer expiry',
      for: null,
      subject: 'A seat has opened up in {course}',
      body: 'A seat is free in {course}. Claim it by {expires} or it passes to the next person waiting.',
      email: '<p>Hi {to},</p><p>Somebody gave up their place on <b>{course}</b> and you are next on the waitlist.</p><p>The seat is held for you until <b>{expires}</b>. After that it goes to the person behind you.</p>',
    },
    {
      value: 'offer_expiring',
      label: 'Offer about to expire',
      to: 'Learner',
      for: null,
      subject: 'Your seat in {course} expires {expires}',
      body: 'Your seat in {course} is still unclaimed and expires {expires}.',
      email: '<p>Hi {to},</p><p>You were offered a place on <b>{course}</b> and have not taken it yet.</p><p>The offer expires <b>{expires}</b>, and the seat then goes to the next person on the waitlist.</p>',
    },
    {
      value: 'due_soon',
      label: 'Due date approaching',
      to: 'Learner',
      for: 'learner',
      subject: '{course} is due on {due}',
      body: '{course} is due on {due} and you have not finished it yet.',
      email: '<p>Hi {to},</p><p>A reminder that <b>{course}</b> is due on <b>{due}</b>.</p><p>You can pick it up where you left off from your learning list — it does not have to be done in one sitting.</p>',
    },
    {
      value: 'grace_ending',
      label: 'Grace period ending',
      to: 'Manager, once',
      for: 'manager',
      subject: '{learner} is about to go past due on {course}',
      body: "{learner}'s grace period for {course} ends {due}. After that the record is past due.",
      email: '<p>Hi {to},</p><p><b>{learner}</b> has not completed <b>{course}</b> and the grace period ends <b>{due}</b>.</p><p>After that the record shows as past due and counts against your team. This is the only reminder you will get for it.</p>',
    },
    {
      value: 'session_cancelled',
      label: 'Session cancelled',
      to: 'Everyone registered or waitlisted',
      for: null,
      subject: '{course} — your session has been cancelled',
      body: 'The upcoming session for {course} has been cancelled. A new date will follow.',
      email: '<p>Hi {to},</p><p>The upcoming session for <b>{course}</b> has been cancelled.</p><p>Your place is kept and you will be told as soon as a new date is set. Nothing is needed from you.</p>',
    },
    {
      value: 'signoff_refused',
      label: 'Completion sign-off refused',
      to: 'Learner, with the reason',
      for: null,
      subject: '{course} needs another look',
      body: 'Your completion of {course} was not signed off. Reason: {reason}',
      email: '<p>Hi {to},</p><p>Your completion of <b>{course}</b> has not been signed off.</p><p><b>Reason:</b> {reason}</p><p>Put that right and submit again — your progress is still there.</p>',
    },
    {
      value: 'new_round',
      label: 'New round of a recurring course opened',
      to: 'Learner',
      for: null,
      subject: '{course} is open again',
      body: 'A new round of {course} has opened and is on your learning list.',
      email: '<p>Hi {to},</p><p>A new round of <b>{course}</b> has opened.</p><p>Your earlier completion stays on your record — this round is a fresh one, with its own due date.</p>',
    },
  ];

  const typeOf = v => TYPES.find(t => t.value === v) || null;

  const CLOSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>';
  const BACK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';

  /* Email subjects are a SELECT in the design, not a text field — a subject
     line is the one part of a notification an organisation standardises, and
     every type here already carries the one that belongs to it. The list is
     therefore the nine subjects; picking a type picks its own, and the admin can
     still borrow another type's wording without changing what they are sending. */
  function subjectOptions(ctx) {
    return TYPES.map(t => ({ value: t.value, label: merge(t.subject, ctx) }));
  }

  /* -------------------------------------------------------------------------
     Merge fields.

     `{reason}` and `{expires}` have no value on most rows — a nudge about a
     waitlist offer is sent from a roster that never held one — so they fall back
     to a visibly unfinished placeholder rather than to an empty string or to a
     plausible invention. An admin can see `[reason]` and fill it; they cannot
     see a date that was never true.
     ---------------------------------------------------------------------- */
  function merge(tpl, ctx) {
    return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => {
      const v = ctx[k];
      return v == null || v === '' ? `[${k}]` : v;
    });
  }

  /* ---------------------------------------------------------------------- */

  let st = null;

  /**
   * @param {{to:{name:string,id?:string,title?:string},
   *          learner?:string, course:string, due?:string, expires?:string,
   *          reason?:string, type?:string, role?:'learner'|'approver'|'manager',
   *          why?:string, onSend?:function}} opts
   */
  function open(opts) {
    const o = opts || {};
    /* 🚩 `recipients` — WHO, CHOSEN IN THE PANEL (owner call 2026-12-01: *"there
       will be a send reminder option which opens the nudge panel and user can
       select there itself to who to nudge which basically converts the top
       avatar in the panel into a dropdown selection of who to nudge"*).
       `[{ name, id?, title?, role, why, course? }]` — the first is preselected.
       Given, the head is a *Send to* `GLB-23` instead of the person cell, and
       picking a recipient re-points `{to}`, `{course}` and the default type.
       Absent, the panel is exactly what it was: one `to`, a person cell. */
    const recipients = Array.isArray(o.recipients) && o.recipients.length ? o.recipients : null;
    const to = (recipients && recipients[0]) || o.to || { name: 'Learner' };
    const role0 = (recipients && recipients[0].role) || o.role;
    const ctx = {
      to: to.name,
      learner: o.learner || to.name,
      course: (recipients && recipients[0].course) || o.course || 'this course',
      due: o.due || '',
      expires: o.expires || '',
      reason: o.reason || '',
    };

    /* THE TYPE THE PANEL OPENS ON. An explicit `type` from the caller wins; past
       that it is the default for the recipient's role, and past that nothing —
       an empty required dropdown, which is the design's own resting state and is
       more honest than guessing at a nudge nobody asked for. */
    const initial = o.type || (TYPES.find(t => t.for === role0) || {}).value || '';

    st = {
      ctx,
      to,
      role: role0 || 'learner',
      recipients,
      baseCourse: o.course || 'this course',
      type: initial,
      /* Both channels on, matching the design. A nudge with neither ticked is
         not a nudge, which is what `validate` enforces. */
      notify: true,
      email: true,
      subject: initial,
      onSend: typeof o.onSend === 'function' ? o.onSend : null,
      /* Presence is the switch: a caller with somewhere to go back TO says so by
         handing over the way back, rather than by a separate boolean that could
         disagree with it. */
      onBack: typeof o.onBack === 'function' ? o.onBack : null,
      /* Whether the admin has typed over the prefill. Changing the type after
         that is destructive, so it asks first. */
      dirty: false,
    };

    const c = chrome();
    c.body.innerHTML = bodyHtml(o);

    /* OVER, NOT BESIDE, when something opened this. `.overlay-panel` is 901, so
       a panel already on screen would sit ABOVE this one's backdrop and read as
       still live while it is not. Raising both — panel to 903, backdrop to 902 —
       puts the dim between them, which is what says the panel underneath is
       waiting rather than gone. */
    c.wrap.classList.toggle('nud-chrome--over', !!st.onBack);
    c.panel.classList.toggle('nud-panel--over', !!st.onBack);
    const backBtn = c.panel.querySelector('[data-nud="back-step"]');
    backBtn.hidden = !st.onBack;
    if (st.onBack) { backBtn.setAttribute('data-tooltip', o.backTip || 'Back'); }

    c.back.classList.add('is-open');
    c.panel.classList.add('is-open');
    c.panel.setAttribute('aria-hidden', 'false');
    fill();
    /* The type is the first thing to decide and the only field with no sensible
       default when the caller gave no role, so the panel opens pointing at it. */
    const focus = c.panel.querySelector(st.type ? '[data-field="nudgeBody"]' : '[data-dd-trigger]');
    if (focus) { focus.focus({ preventScroll: true }); }
  }

  /* -------------------------------------------------------------------------
     The panel, built once and appended to `<body>` — `GLB-41`'s contract, and
     for its reason: per-page markup is how a host ships without a footer and
     leaves the component nowhere to put its buttons. Two hosts open this one
     already and neither carries a line of it.
     ---------------------------------------------------------------------- */
  let el = null;

  function chrome() {
    if (el) { return el; }
    const wrap = document.createElement('div');
    wrap.className = 'nud-chrome';
    wrap.innerHTML = `
      <div class="csp-backdrop" data-nud="back"></div>
      <aside class="overlay-panel lo-panel lo-panel--medium nud-panel" data-nud="panel"
             aria-label="Nudge" aria-hidden="true">
        <div class="lo-panel__head">
          ${/* 🚩 BACK BELONGS TO THE PANEL IT LEADS TO, not to the one it came
               from — `CRS-11`'s rule (owner call 2026-10-04) applied here the
               same way, and asked for again on 2026-10-05: *"when going from
               here, the nudge panel should have back button in header"*.
               -------------------------------------------------------------
               Hidden unless the caller passes `onBack`. The roster row opens
               this as a first step and has nothing behind it; `DOM-152`'s card
               opens it from INSIDE a panel that stays on screen underneath, and
               that is the route that needs a way back to the list of
               outstanding checks it came from. */''}
          <button class="cb-icon-btn nud-back" type="button" data-nud="back-step" aria-label="Back" hidden
                  style="border:none;background:none;flex:none">${BACK}</button>
          <h2 class="lo-panel__title">Nudge</h2>
          <button class="cb-icon-btn" type="button" data-nud="close" aria-label="Close"
                  style="border:none;background:none;flex:none">${CLOSE}</button>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll nud-body" data-nud="body"></div>
        <div class="lo-panel__foot nud-foot">
          <p class="nud-err" data-nud-err hidden></p>
          <button class="cf-btn cf-btn--secondary" type="button" data-nud="cancel">Cancel</button>
          <button class="cf-btn cf-btn--primary" type="button" data-nud="send">Send</button>
        </div>
      </aside>`;
    document.body.appendChild(wrap);
    el = {
      wrap,
      back: wrap.querySelector('[data-nud="back"]'),
      panel: wrap.querySelector('[data-nud="panel"]'),
      body: wrap.querySelector('[data-nud="body"]'),
    };

    wrap.addEventListener('click', e => {
      /* 🚩 BACK BEFORE CLOSE, and they are different verbs even though both make
         this panel go away: Back hands control to whoever opened it, Close drops
         the draft and leaves the admin wherever they were. The selector order
         matters because `data-nud="back"` is the BACKDROP — close by clicking
         away — and `back-step` is the arrow. */
      if (e.target.closest('[data-nud="back-step"]')) {
        const go = st && st.onBack;
        close();
        if (go) { go(); }
        return;
      }
      if (e.target.closest('[data-nud="close"], [data-nud="cancel"], [data-nud="back"]')) { close(); return; }
      if (e.target.closest('[data-nud="send"]')) { if (validate()) { send(); close(); } return; }
      onClick(e);
    });
    wrap.addEventListener('change', onChange);
    wrap.addEventListener('input', onInput);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && el && el.panel.classList.contains('is-open')) { close(); }
    });
    return el;
  }

  function close() {
    if (!el) { return; }
    el.back.classList.remove('is-open');
    el.panel.classList.remove('is-open');
    el.panel.setAttribute('aria-hidden', 'true');
    st = null;
  }

  /* ---------------------------------------------------------------------- */

  function bodyHtml(o) {
    const ctx = st.ctx;
    /* `GLB-34` NAMES THE RECIPIENT, in the same stacked cell the roster uses —
       the design's second line is a presence string this product does not have,
       and the useful thing to put there is what makes this person the right
       person to nudge: their role on the row, or failing that their employee
       code. */
    const sub = o.why || st.to.title || (st.to.id ? LMSPeople.code(st.to.id) : '');
    return `
      <div class="nud">
        ${st.recipients ? `
        <div class="cf-field nud-who nud-who--pick">
          <label class="cf-field__label">Send to<span class="cf-field__required">*</span></label>
          ${LMSDropdown.html({
            /* The ROLE as `meta` (visible, at the row's end) and what they are
               holding up as the `hint` (its info dot) — *H. Portman · Instructor*
               reads at a glance, the session name is one hover away. */
            options: st.recipients.map((r, i) => ({ value: String(i), label: r.name,
              meta: r.roleLabel || '', hint: r.why || '' })),
            value: '0',
            placeholder: false,
            search: false,
            attrs: 'data-nud="to"',
            ariaLabel: 'Send to',
          })}
        </div>` : `
        <div class="nud-who">${LMSPeople.cell([{ name: st.to.name, title: st.to.title }],
          { sub: sub })}</div>`}

        <div class="cf-field">
          <label class="cf-field__label">Reminder type<span class="cf-field__required">*</span></label>
          ${LMSDropdown.html({
            options: TYPES.map(t => ({ value: t.value, label: t.label })),
            value: st.type,
            placeholder: 'Select',
            search: false,
            attrs: 'data-nud="type"',
          })}
          <p class="nud-to" data-nud-to>${st.type ? `Normally goes to: ${esc(typeOf(st.type).to)}` : ''}</p>
        </div>

        <div class="nud-chan">
          <span class="cf-field__label nud-chan__label">Send nudge on</span>
          <label class="nud-chk">
            <input type="checkbox" class="course-table__checkbox" data-nud="notify" checked>
            <span>Notification</span>
          </label>
          <label class="nud-chk">
            <input type="checkbox" class="course-table__checkbox" data-nud="email" checked>
            <span>Email</span>
          </label>
        </div>

        <div class="cf-field" data-nud-sec="notify">
          <label class="cf-field__label">Notification body<span class="cf-field__required">*</span></label>
          ${LMSRte.html({ field: 'nudgeBody', label: 'Notification body',
                          placeholder: 'Enter', count: false, minHeight: 104 })}
        </div>

        <div class="cf-field" data-nud-sec="email">
          <label class="cf-field__label">Email subject<span class="cf-field__required">*</span></label>
          ${LMSDropdown.html({
            options: subjectOptions(ctx),
            value: st.subject,
            placeholder: 'Select',
            search: false,
            attrs: 'data-nud="subject"',
          })}
        </div>

        <div class="cf-field" data-nud-sec="email">
          <label class="cf-field__label">Email content<span class="cf-field__required">*</span></label>
          ${LMSRte.html({ field: 'nudgeEmail', label: 'Email content',
                          placeholder: 'Enter', count: false, minHeight: 176 })}
        </div>

      </div>`;
  }

  const $ = sel => el.panel.querySelector(sel);

  /** Write the current type's templates into the two editors and the subject. */
  function fill() {
    const t = typeOf(st.type);
    LMSRte.set($('[data-field="nudgeBody"]'), t ? merge(t.body, st.ctx) : '');
    LMSRte.set($('[data-field="nudgeEmail"]'), t ? merge(t.email, st.ctx) : '');
    st.dirty = false;
    sections();
  }

  /** Hide what a cleared channel asks for, so Send cannot demand it. */
  function sections() {
    el.panel.querySelectorAll('[data-nud-sec]').forEach(sec => {
      sec.hidden = !st[sec.dataset.nudSec];
    });
  }

  function err(msg) {
    const box = $('[data-nud-err]');
    if (!box) { return; }
    box.textContent = msg || '';
    box.hidden = !msg;
  }

  /* ---------------------------------------------------------------------- */

  function onClick(e) {
    /* `DOM-81`'s toolbars live inside this panel and nothing else in here binds
       them. There is no commit to make — the editors ARE the draft and are read
       at Send — so all this does is let the component run the command and mark
       the draft as touched, which is what makes a type change ask first. */
    const edited = LMSRte.exec(e.target);
    if (edited !== null) { e.preventDefault(); st.dirty = true; }
  }

  function onInput(e) {
    if (e.target.matches && e.target.matches('[data-rte-surface]')) {
      st.dirty = true;
      err('');
    }
  }

  function onChange(e) {
    if (!st) { return; }
    const t = e.target;
    const key = t.dataset.nud;
    if (!key) { return; }

    if (key === 'notify' || key === 'email') {
      st[key] = t.checked;
      sections();
      err('');
      return;
    }

    if (key === 'subject') { st.subject = t.value; return; }

    /* THE RECIPIENT. Re-points the merge fields and, when the draft is
       untouched, the type to that person's default — a learner is reminded the
       course is due, an evaluator that a mark is waiting. An edited draft asks
       first, the same rule the type change follows. */
    if (key === 'to' && st.recipients) {
      const next = st.recipients[Number(t.value)];
      if (!next || next === st.to) { return; }
      if (st.dirty && !confirm('Changing who this goes to will replace what you have written. Continue?')) {
        LMSDropdown.set(t, String(st.recipients.indexOf(st.to)));
        return;
      }
      st.to = next;
      st.role = next.role || 'learner';
      st.ctx.to = next.name;
      st.ctx.course = next.course || st.baseCourse;
      const def = (TYPES.find(x => x.for === st.role) || {}).value || st.type;
      st.type = def;
      st.subject = def;
      LMSDropdown.set($('[data-nud="type"]'), def);
      /* The subject list is merged with `{course}`, so it is rebuilt for the
         new recipient rather than left naming the last one's. */
      const subj = $('[data-nud="subject"]');
      if (subj) {
        const holder = subj.closest('.lms-dd') || subj.parentElement;
        holder.outerHTML = LMSDropdown.html({ options: subjectOptions(st.ctx), value: def,
          placeholder: 'Select', search: false, attrs: 'data-nud="subject"' });
      }
      const toLine = $('[data-nud-to]');
      if (toLine) { toLine.textContent = def ? `Normally goes to: ${typeOf(def).to}` : ''; }
      fill();
      err('');
      return;
    }

    if (key === 'type') {
      const next = t.value;
      if (next === st.type) { return; }
      /* REFILL DISCARDS, SO IT ASKS. Merging a new template into an edited one
         produces a message that is neither, and silently keeping the old text
         under a new type is how the wrong reminder gets sent with the right
         label on it. */
      if (st.dirty && !confirm('Changing the reminder type will replace what you have written. Continue?')) {
        LMSDropdown.set(t, st.type);
        return;
      }
      st.type = next;
      st.subject = next;
      LMSDropdown.set($('[data-nud="subject"]'), next);
      const to = $('[data-nud-to]');
      if (to) { to.textContent = `Normally goes to: ${typeOf(next).to}`; }
      fill();
      err('');
    }
  }

  /* ---------------------------------------------------------------------- */

  function validate() {
    if (!st.type) { err('Pick a reminder type.'); return false; }
    if (!st.notify && !st.email) { err('Pick at least one way to send this.'); return false; }
    if (st.notify && LMSRte.isEmpty($('[data-field="nudgeBody"]'))) {
      err('The notification body is empty.');
      return false;
    }
    if (st.email && !st.subject) { err('Pick an email subject.'); return false; }
    if (st.email && LMSRte.isEmpty($('[data-field="nudgeEmail"]'))) {
      err('The email content is empty.');
      return false;
    }
    /* THE PLACEHOLDERS ARE A GATE, not a decoration. `[reason]` reaching a
       learner is worse than any of the empty-field cases above, because it looks
       like it was written on purpose. Only the channels being sent are checked —
       an unticked email can hold whatever the template left in it. */
    const left = ['nudgeBody', 'nudgeEmail']
      .filter(f => !$(`[data-field="${f}"]`).closest('[data-nud-sec]').hidden)
      .map(f => ($(`[data-field="${f}"]`).textContent.match(/\[(\w+)\]/g) || []))
      .flat();
    if (left.length) {
      err(`Fill in ${[...new Set(left)].join(' and ')} before sending.`);
      return false;
    }
    err('');
    return true;
  }

  function send() {
    /* 🚩 NOTHING IS SENT. There is no notification service behind this preview
       and the toast says what WOULD go where rather than claiming delivery —
       the same reason the old bare *Reminder sent* was wrong. */
    const ch = [st.notify && 'notification', st.email && 'email'].filter(Boolean).join(' and ');
    LMSToast.show(`${typeOf(st.type).label} queued for ${st.to.name} by ${ch}.`);
    if (st.onSend) { st.onSend({ type: st.type, notify: st.notify, email: st.email }); }
  }

  return { open, TYPES };
})();
