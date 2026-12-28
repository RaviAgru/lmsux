/* =============================================================================
   DOM-162 · Assign session   ·   `lms-assign-session.js`
   -----------------------------------------------------------------------------
   `window.LMSAssignSession` — register people who are ALREADY on a course onto
   one of its ILT sessions. Owner call 2026-11-25 (`CRS-10` Learner Management):
   *"add a bulk action and row level action of assigning a session to this
   learner management list where clicking on it will open a panel to have event
   selection (in case of multiple events) and session selection based on event
   selection and assign button in which users will be registered"* — and, the
   same turn: *"at a session level have a dropdown of the sessions list with
   capacity count there itself. If the number of users selected are more than
   available capacity, user should have a checkbox saying exceed capacity for
   this session"*.

   🚩 NOT `CRS-11` (`LMSAssignUsers`) WITH ANOTHER ROUTE. That panel's first
   step is CHOOSING PEOPLE and its ILT route enrols them on a course on the way;
   here the people are already chosen (a row, or the roster's selection) and
   already enrolled, so the whole job is the middle step on its own. Hosting it
   as a step of a three-step wizard would open on a step the admin has already
   done.

   🚩 PRESENTATIONAL ABOUT DATA. The host hands in the events and their open
   sessions (it knows which batches can still take people — `ILT-03`'s rule) and
   does the write in `onAssign` (through `LMSIltRoster.register`, so the
   registration key stays that module's). This file decides only what the panel
   shows and whether the pick is complete.

     LMSAssignSession.open({
       learners: [{ employeeId, name, title }],
       events: [{ id, name, sessions: [{ id, label, capacity, registered: [ids] }] }],
       onAssign: ({ eventId, sessionId, employeeIds, overCapacity }) => 'toast text',
     });

   PEOPLE MODE (2026-11-25) — the session is fixed, the admin picks who, from
   a list where anyone already on a batch of the event is disabled with the
   reason on the checkbox:

     LMSAssignSession.openForSession({ event, sessionId, people, onAssign });
   ============================================================================= */

window.LMSAssignSession = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* SDS Information-Circle, 24, filled — `GLB-18`'s Info glyph (2026-11-26). */
  /* The outline 16px mark the shared-ILT banner uses for its hover list. */
  const TIP_INFO_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>';
  const INFO_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v5.6M12 7.6v.2" stroke="var(--sds-icon-neutralGrey-negative)" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const CLOSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>';

  let el = null;
  let st = null;

  /* ---- Facts the panel derives ------------------------------------------- */

  const eventOf = () => (st ? st.events.find(e => e.id === st.eventId) || null : null);
  const sessionOf = () => {
    const ev = eventOf();
    return ev ? (ev.sessions || []).find(s => s.id === st.sessionId) || null : null;
  };
  /* Who is being seated: the people handed in (session mode) or the ticks
     (people mode). */
  const ids = () => (st.mode === 'people' ? [...st.sel] : st.learners.map(l => l.employeeId));

  /* `12/20 seats` — the seat count IN THE LIST (the owner's *"capacity count
     there itself"*), so the batch with room is visible before it is picked.
     A batch with no capacity set has nothing to divide by, so it says how many
     are on it. */
  function seatMeta(s) {
    const taken = (s.registered || []).length;
    const cap = Number(s.capacity) || 0;
    return cap ? `${taken}/${cap} seats` : `${taken} registered`;
  }

  /* Who this pick would ACTUALLY seat — people already on the batch are
     skipped by the write, so they must not count against its seats either. */
  function plan() {
    const s = sessionOf();
    if (!s) { return null; }
    /* 🚩 A MOVE SKIPS THE SEAT CHECKS (owner call 2026-11-26: *"this will not
       be needed in the flow when i am moving registered people in this session
       to a different session"*). People being moved hold THIS event's seat on
       the session they are leaving, so they are not on another batch of it —
       one seat per event. With `ignoreSeated`, nobody counts as already seated
       or as registered elsewhere; everyone selected is moved. (The preview's
       seed puts most people on every batch, which is what surfaced the note.) */
    const on = st.ignoreSeated ? new Set() : new Set(s.registered || []);
    const toAdd = ids().filter(id => !on.has(id));
    const cap = Number(s.capacity) || 0;
    const left = cap ? Math.max(0, cap - (s.registered || []).length) : Infinity;
    /* Already on ANOTHER batch of the same event — told, not blocked. Whether
       a second batch should MOVE them is §12.271. */
    const ev = eventOf();
    /* `elsewhereOf` (2026-11-26): WHO is on another batch of the event and
       WHICH one — the info banner names the count, Remove drops them, and an
       Assign MOVES them (the host releases the old seat, `ctx.elsewhere`). */
    const elsewhereOf = {};
    (st.ignoreSeated ? [] : (ev.sessions || [])).forEach(x => {
      if (x.id === s.id) { return; }
      (x.registered || []).forEach(id => { if (toAdd.includes(id) && !elsewhereOf[id]) { elsewhereOf[id] = x.id; } });
    });
    const elsewhere = Object.keys(elsewhereOf).length;
    return { s, toAdd, skipped: ids().length - toAdd.length, cap, left, over: toAdd.length > left, elsewhere, elsewhereOf };
  }

  /* ---- Markup ------------------------------------------------------------ */

  function learnersHtml() {
    const people = st.learners.map(l => ({ name: l.name, title: l.title }));
    if (!window.LMSPeople) { return esc(st.learners.map(l => l.name).join(', ')); }
    if (people.length === 1) {
      const l = st.learners[0];
      return LMSPeople.cell(people, { sub: LMSPeople.code(l.employeeId) });
    }
    return `<span class="asn-many">${LMSPeople.cell(people, { label: 'Employees', max: 5 })}
      <span class="asn-many__n">${people.length} employees</span></span>`;
  }

  function dropdown(cfg) {
    return window.LMSDropdown ? LMSDropdown.html(cfg) : '';
  }

  function bodyHtml() {
    const multi = st.events.length > 1;
    const ev = eventOf();
    const p = plan();
    const sessErr = st.tried && !st.sessionId;
    const evErr = st.tried && !st.eventId;
    const overErr = st.tried && p && p.over && !st.exceed;
    /* Nobody left to seat — every person chosen already holds a seat here.
       Assign would write nothing, so it refuses and says why. */
    const allOn = !!(p && !p.toAdd.length);

    const allText = st.learners.length === 1
      ? `${st.learners[0].name} already holds a seat on this session.`
      : 'Everyone selected already holds a seat on this session.';

    return `
      <div class="asn">
        <div class="cb-field asn-field">
          ${/* *Selected employee(s)* (owner call 2026-11-26: *"name this selected
               employees"*) — they were picked before this panel opened. */''}
          <p class="cb-field__label">${st.learners.length === 1 ? 'Selected employee' : 'Selected employees'}</p>
          ${learnersHtml()}
        </div>

        ${/* 🚩 THE EVENT FIELD ONLY WHEN THERE IS A CHOICE (*"in case of multiple
             events"*). With one event it is a read-only line rather than gone:
             the session names are batch names (*Batch A*), and without the event
             above them the admin is left to infer what they are a batch OF. */''}
        <div class="cb-field asn-field">
          <p class="cb-field__label">Event${multi ? '<span class="cb-req">*</span>' : ''}</p>
          ${multi ? dropdown({
            value: st.eventId,
            options: st.events.map(e => ({
              value: e.id, label: e.name,
              meta: `${e.sessions.length} session${e.sessions.length === 1 ? '' : 's'}`,
            })),
            placeholder: 'Select an event',
            attrs: 'data-asn="event"',
            ariaLabel: 'Event',
          }) : `<p class="asn-static">${esc(ev ? ev.name : '')}</p>`}
          ${evErr ? '<p class="cb-field__err">Select the event.</p>' : ''}
        </div>

        <div class="cb-field asn-field">
          <p class="cb-field__label">Session<span class="cb-req">*</span></p>
          ${ev ? dropdown({
            value: st.sessionId,
            options: (ev.sessions || []).map(s => ({ value: s.id, label: s.label, meta: seatMeta(s) })),
            placeholder: 'Select a session',
            attrs: 'data-asn="session"',
            ariaLabel: 'Session',
            noMatch: 'No session matches',
          }) : dropdown({ value: '', options: [], placeholder: 'Select an event first', disabled: true, ariaLabel: 'Session' })}
          ${sessErr ? '<p class="cb-field__err">Select the session.</p>'
            : st.tried && allOn ? '<p class="cb-field__err">Pick a session they are not already on.</p>'
            : p ? '' : '<p class="cb-field__hint">Only sessions that can still take people are listed.</p>'}
        </div>

        ${seatsBlock(p, false, '', false, true)}

        ${elsewhereBannerHtml(p)}

        ${overBlock(p, overErr)}

        ${/* REASON (2026-11-26, `DOM-159`'s move: *"have a field to write the
             reason for moving as well"*). Only when the caller asks for it
             (`opts.reason`), and then REQUIRED — the same rule as the Decline /
             Remove prompt. Written to `st` on input, never re-rendered while
             typing, so the caret stays. */''}
        ${st.reasonOpt ? `
        <div class="cb-field asn-field">
          <label class="cb-field__label" for="asnReason">${esc(st.reasonOpt.label || 'Reason')}<span class="cb-req">*</span></label>
          <textarea class="sds-input sds-textarea${st.tried && !st.reason.trim() ? ' sds-input--error' : ''}" id="asnReason" rows="3"
                    data-asn="reason" placeholder="${esc(st.reasonOpt.placeholder || '')}">${esc(st.reason)}</textarea>
          ${st.tried && !st.reason.trim() ? '<p class="cb-field__err">Add a reason.</p>' : ''}
        </div>` : ''}
      </div>`;
  }

    /* 🚩 A SEAT SUMMARY, NOT A HELPER LINE (owner call 2026-11-25: *"make this
     bigger and clearer"*, pointing at the 12px ghost sentence that carried
     all of it). Three figures the admin decides on — taken, left, to
     register — at Title XS in a bordered block, and the two qualifiers
     (skipped, elsewhere) as Body M lines under them. The field's helper
     goes back to saying what the LIST holds; the block says what the PICK
     does. */
  /* `takenOnly` (owner call 2026-11-25, on the people-mode panel: *"we need
     only seats taken here, nothing else"*) — that panel's list already shows
     who is in and who can be picked, and *Assign N* counts the picks, so Seats
     left and To register were two more numbers saying the same thing. The
     exceed-capacity consent below still does the arithmetic when it matters. */
  /* `seatedNoteHtml` (the already-seated line under the employees, with its
     link Remove) is RETIRED 2026-11-26 — that fact now lives in the one blue
     banner below (`elsewhereBannerHtml`). */


  /* 🚩 ALREADY ON ANOTHER BATCH → `GLB-18` INFO, INFORMATIVE SINGLE (owner
     call 2026-11-26: *"convert this into a blue info banner with title saying
     this text and subtext saying - if not removed, these employees will be
     moved to the selected session and have remove as a CTA to remove them from
     selection"*). It was a bullet in the seat summary. Session mode only;
     *Remove from selection* (owner call 2026-11-26, was *Remove* — "not very
     clear") drops them from the selection — not offered when it would empty
     it (everyone selected is elsewhere): the answer then is to Assign, which
     moves them, or to Cancel. */
  /* 🚩 ONE BANNER FOR BOTH (owner call 2026-11-26: *"why does this and the
     info blue banner have 2 different numbers? we need to handle this in the
     blue info banner itself"*). The two counts were two different groups —
     already ON the picked session (skipped) and on ANOTHER batch (moved) —
     shown in two places, so they read as one fact disagreeing with itself.
     Now one `--infoBlue --single` alert: a title with the total, a line per
     group saying what Assign does with them, and ONE *Remove from selection*
     that drops the moved group (both until 2026-11-27). Hidden when it would
     empty the selection. When
     everyone is already on the session the banner says so with no action;
     the Session field's error says to pick another on Assign. */
  function elsewhereBannerHtml(p) {
    if (!p) { return ''; }
    const on = new Set(st.ignoreSeated ? [] : (p.s.registered || []));
    const here = st.learners.filter(l => on.has(l.employeeId)).length;
    const away = p.elsewhere;
    if (!here && !away) { return ''; }
    const total = st.learners.length;
    const plural = (n, one, many) => (n === 1 ? one : many);
    /* 🚩 ONE IS NAMED, SEVERAL ARE COUNTED WITH THEIR NAMES ON AN INFO MARK
       (owner call 2026-12-03: *"in case of 1 show the name of the employee and
       for multiple show number but add a info icon at the end of line and show
       names list on hover"*). `who(list)` is the subject — the name, or the
       count; `dot(list)` is the mark for the END of that line, one name a line
       in `GLB-16`'s tooltip (the `spc-reuse__info` mark the shared-ILT banner
       uses), and nothing for one person, whose name is already in the line.
       Lines are HTML now; every name goes through `esc`. */
    const hereList = st.learners.filter(l => on.has(l.employeeId));
    const awayList = st.learners.filter(l => (p.elsewhereOf || {})[l.employeeId]);
    const who = list => (list.length === 1 ? esc(list[0].name) : String(list.length));
    const dot = list => {
      if (list.length < 2) { return ''; }
      const names = list.map(l => l.name);
      return ` <span class="spc-reuse__info" tabindex="0" role="note" aria-label="${esc(names.join(', '))}"
                     data-tooltip="${esc(names.join('\n'))}">${TIP_INFO_ICON}</span>`;
    };
    let title, lines;
    if (here === total) {
      title = total === 1 ? `${esc(st.learners[0].name)} already holds a seat on this session.`
        : `Everyone selected already holds a seat on this session.${dot(hereList)}`;
      lines = ['Pick another session to assign them.'];
    } else if (here && away) {
      title = `${here + away} of ${total} selected are already registered for this event.${dot(hereList.concat(awayList))}`;
      lines = [
        `${who(hereList)} already ${plural(here, 'holds', 'hold')} a seat on this session and will be skipped.${dot(hereList)}`,
        `${who(awayList)} ${plural(away, 'is', 'are')} on another session and will be moved to this one.${dot(awayList)}`,
      ];
    } else if (here) {
      title = here === 1 ? `${who(hereList)} already holds a seat on this session.`
        : `${here} of ${total} selected already hold a seat on this session.${dot(hereList)}`;
      lines = [`${plural(here, 'This employee', 'These employees')} will be skipped.`];
    } else {
      title = `${who(awayList)} ${plural(away, 'is', 'are')} registered on another session of this event.${dot(awayList)}`;
      lines = [`If not removed, ${plural(away, 'this employee', 'these employees')} will be moved to the selected session.`];
    }
    /* 🚩 DROPS ONLY THE ONES WHO WOULD BE MOVED (owner call 2026-11-27: *"make
       this remove 4 from selection"*) — the people on ANOTHER batch. Those
       already on this session are skipped by Assign either way, so dropping
       them changed nothing but the count; they stay. Offered while someone is
       elsewhere and someone would be left. The label carries the count
       (owner call 2026-11-27: *"make the text of CTA also 'remove 4 from
       selection'"*) — it names a different group from the banner's title
       total, so the number is not a repeat. */
    const canDrop = away > 0 && away < total;
    return `
      <div class="sds-alert sds-alert--infoBlue sds-alert--single asn-elsewhere" role="status">
        <span class="sds-alert__icon">${INFO_ICON}</span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${title}</p>
          ${lines.map(t => `<p class="sds-alert__text">${t}</p>`).join('')}
          ${canDrop ? `<div class="sds-alert__actions">
            <button class="cf-btn cf-btn--secondary cf-btn--sm" type="button" data-asn="drop-elsewhere">Remove ${away} from selection</button>
          </div>` : ''}
        </div>
      </div>`;
  }


  /* `noSkip` (2026-11-26): session mode states the skipped / already-seated
     fact under the employee list (`seatedNoteHtml`), so the summary leaves it
     out. */
  function seatsBlock(p, allOn, allText, takenOnly, noSkip) {
    if (!p) { return ''; }
    /* 🚩 THE REAL COUNT, NOT `cap - left` (owner call 2026-11-27: *"in this
       dropdown we show 9/8 but on selection we show 8/8 which makes
       confusing, in seats taken also show 9/8 so that overcapacity gets clear
       upfront"*). `left` is floored at 0, so a session already seated over
       capacity read as exactly full here while its dropdown row said 9/8.
       Over capacity, the figure takes the warning tone. */
    const taken = (p.s.registered || []).length;
    const notes = [];
    if (allOn) { notes.push(allText); }
    else if (p.skipped && !noSkip) {
      notes.push(`${p.skipped} already ${p.skipped === 1 ? 'holds' : 'hold'} a seat on this session and will be skipped.`);
    }
    if (p.elsewhere && !noSkip) {
      notes.push(`${p.elsewhere} ${p.elsewhere === 1 ? 'is' : 'are'} registered on another session of this event.`);
    }
    return `
      ${/* BARE WITH ONE FIGURE (owner call 2026-11-26: *"remove the box
           container since there is one metric here"*) — the bordered block
           groups three figures; around one it is a frame with nothing to
           group. */''}
      ${seatsSummaryHtml({ taken, capacity: p.cap, adding: p.toAdd.length, takenOnly,
                           notesHtml: notes.length ? `<ul class="asn-seats__notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '' })}`;
  }

  /* THE SEAT SUMMARY, EXPORTED (2026-12-03, owner call on `DOM-151`'s ILT
     step: *"use the seats layout that we use in the other popups, seats
     available taken to register layout"*). One renderer for both panels so
     the three figures cannot drift: *Seats taken* x / cap (warning tone over
     capacity), *Seats left* (black unless 0), *To register* (warning tone
     when it exceeds what is left). `takenOnly` is people mode's bare single
     figure; `notesHtml` rides under the figures. */
  function seatsSummaryHtml(o) {
    const taken = Number(o.taken) || 0;
    const cap = Number(o.capacity) || 0;
    const adding = Number(o.adding) || 0;
    const left = cap ? Math.max(0, cap - taken) : Infinity;
    const stat = (k, v, tone) => `
      <div class="asn-stat${tone ? ` asn-stat--${tone}` : ''}">
        <span class="asn-stat__k">${k}</span>
        <span class="asn-stat__v">${v}</span>
      </div>`;
    return `
      <div class="asn-seats${o.takenOnly ? ' asn-seats--bare' : ''}" aria-live="polite">
        <div class="asn-seats__stats">
          ${stat('Seats taken', cap ? `${taken}<span class="asn-stat__of"> / ${cap}</span>` : String(taken), cap && taken > cap ? 'warn' : '')}
          ${/* Seats left is BLACK unless it is 0 (owner call 2026-11-27: *"seats
               left should not be yellow, it should always be black until and
               unless it is 0"*) — it states the session, not this pick; the
               overflow is *To register*'s to show. */''}
          ${o.takenOnly ? '' : stat('Seats left', cap ? String(left) : 'No limit', cap && left === 0 ? 'warn' : '')}
          ${o.takenOnly ? '' : stat('To register', String(adding), cap && adding > left ? 'warn' : '')}
        </div>
        ${o.notesHtml || ''}
      </div>`;
  }

  /* 🚩 THE CHECKBOX APPEARS ONLY WHEN IT MEANS SOMETHING — more people to
     seat than seats left. It is the admin saying *yes, over*, and Assign will
     not go without it; it does not survive a change of session (or, in people
     mode, of who is ticked), because it was consent for THAT pick. */
  /* 🚩 RETIRED 2026-11-25 (owner call: *"instead of this checkbox, lets handle
     it via a confirmation popup to exceed the capacity"*). The consent moved to
     `GLB-19` at the moment it matters — Assign — in both modes (see `submit`);
     a checkbox the admin had to find and tick BEFORE pressing Assign asked the
     question in the wrong place. Kept, returning nothing, so its three call
     sites stay intact and the markup is on record. */
  function overBlock(p, overErr) {
    return '';
    // eslint-disable-next-line no-unreachable
    if (!(p && p.over)) { return ''; }
    return `
          <div class="asn-over">
            <label class="sds-check-row">
              <input type="checkbox" data-asn="exceed" ${st.exceed ? 'checked' : ''}>
              Exceed capacity for this session
            </label>
            <p class="${overErr ? 'cb-field__err' : 'cb-field__hint'} asn-over__hint">${overErr
              ? (st.mode === 'people' ? 'Tick this to seat them over capacity, or select fewer employees.'
                                      : 'Tick this to seat them over capacity, or select another session.')
              : `The session goes to ${(p.s.registered || []).length + p.toAdd.length} / ${p.cap}.`}</p>
          </div>`;
  }

  /* ---- PEOPLE MODE (owner call 2026-11-25) ---------------------------------
     *"add a user assignment icon (user with +) button at the end of session
     row … it opens a panel with list of users from learner management list
     and users can bulk select them and assign to that session. In this table
     if users are already registered to this session then disable those rows
     and have a tooltip on disabled checkbox with reasoning like already
     registered / registered on a different session"*.
     The SAME panel turned round: the session is fixed and the people are the
     question. A variant rather than a second panel — the seat summary, the
     exceed-capacity consent, the write and the toast are all this one's, and
     a second copy of them is where the two would start to disagree.
     🚩 ONLY *THIS* SESSION'S SEAT-HOLDERS ARE DISABLED (owner call 2026-11-27:
     *"disable only the people who are registered in this session but not on
     other sessions"* — reversing the 2026-11-25 rule that disabled both). A
     learner on ANOTHER batch of the event can be ticked; Assign then asks
     whether to move them (`submit`). Disabled rows sink to the end —
     `CRS-11`'s rule — so the people who CAN be picked are the list.
     🚩 PAGINATED (`DOM-71`, same call: *"add pagination and border to the
     employee table"*) — the header tick selects the PAGE's pickable rows. */

  /* `here` · the other batch's name · null. */
  function seatOf(employeeId) {
    const s = sessionOf();
    if (s && (s.registered || []).includes(employeeId)) { return { here: true, name: s.name || s.label }; }
    const other = (eventOf().sessions || []).find(x => x.id !== s.id && (x.registered || []).includes(employeeId));
    return other ? { here: false, name: other.name || other.label } : null;
  }

  /* 🚩 REGISTRATION STATUS, `ILT-03`'s SESSION IMPORT COLUMNS AND FILTER (owner
     call 2026-12-10: *"In this employee table use the same dropdown based
     filter and the table columns that we have in assign from sessions at ILT
     level learner assignment"*). Each person's livelier state across the
     event's sessions — registered over waitlisted over removed, this session
     winning a tie — and the session it is on. `seatOf` above is untouched: it
     is what locks a row and what Assign's move question reads, and only a
     REGISTERED seat means either. */
  const REG = {
    registered: { label: 'Registered',     tone: 'success' },
    waitlisted: { label: 'Waitlisted',     tone: 'warning' },
    closed:     { label: 'Removed',        tone: 'neutral' },
    none:       { label: 'Not registered', tone: 'neutral' },
  };
  const REG_ORDER = ['none', 'registered', 'waitlisted', 'closed'];
  function regInfo(employeeId) {
    const here = sessionOf();
    const list = [here].concat((eventOf().sessions || []).filter(x => here && x.id !== here.id)).filter(Boolean);
    for (const k of ['registered', 'waitlisted', 'closed']) {
      const s = list.find(x => (x[k] || []).includes(employeeId));
      if (s) { return { key: k, name: s.name || s.label }; }
    }
    return { key: 'none', name: '' };
  }

  function visiblePeople() {
    const q = st.find.trim().toLowerCase();
    const list = st.people.filter(r => (!st.regShow.size || st.regShow.has(regInfo(r.employeeId).key)))
      .filter(r => !q
      || String(r.name || '').toLowerCase().includes(q)
      || String(window.LMSPeople ? LMSPeople.code(r.employeeId) : r.employeeId).toLowerCase().includes(q));
    /* Free first, then on another batch (pickable, will be moved), then this
       session's seat-holders (disabled). */
    const rank = r => { const x = seatOf(r.employeeId); return !x ? 0 : x.here ? 2 : 1; };
    return [0, 1, 2].flatMap(k => list.filter(r => rank(r) === k));
  }
  const pageOf = list => (window.LMSPager ? LMSPager.slice(list, st.page, st.size) : list);

  function listHtml() {
    const all = visiblePeople();
    const rows = pageOf(all);
    const can = rows.filter(r => { const x = seatOf(r.employeeId); return !(x && x.here); });
    const on = can.filter(r => st.sel.has(r.employeeId)).length;
    const err = st.tried && !st.sel.size;
    if (!all.length) {
      return st.find.trim()
        ? `<p class="asn-none">No employee matches “${esc(st.find)}”.</p>`
        : '<p class="asn-none">Nobody on this course has the statuses you picked. Change the status filter to see others.</p>';
    }
    return `
      ${err ? '<p class="cb-field__err asn-list__err">Select at least one employee.</p>' : ''}
      <div class="course-table asn-table">
        <div class="course-table__scroll">
          <table class="course-table__table" aria-label="Employees on this course">
            ${/* 🚩 STATUS SECOND, SESSION THIRD, AND THE SESSION TAKES THE SLACK
                 (owner call 2026-12-10: *"make the registration status as 2nd
                 column and from session as third, reduce the width of the
                 employee column so that session name fits well, also use medium
                 black for the session name"*). Employee is fixed — a name over
                 a code needs little — and the session column is the auto one,
                 because a batch name is the longest thing in the row. */''}
            <colgroup><col style="width:48px"><col style="width:200px"><col style="width:150px"><col></colgroup>
            <thead>
              <tr>
                <th class="course-table__cell--check">
                  <input type="checkbox" class="course-table__checkbox" data-asn-all
                         aria-label="Select all employees who can be registered"
                         ${can.length && on === can.length ? 'checked' : ''} ${can.length ? '' : 'disabled'}>
                </th>
                <th>Employee</th><th>Registration status</th><th>From session</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => {
                const seat = seatOf(r.employeeId);
                const reg = regInfo(r.employeeId);
                const ticked = st.sel.has(r.employeeId);
                const locked = !!(seat && seat.here);
                const why = locked ? 'Already registered on this session' : '';
                return `
                <tr class="${ticked ? 'course-table__row--selected' : ''}${locked ? ' au-row--taken' : ''}">
                  <td class="course-table__cell--check">
                    ${/* The tooltip rides a WRAPPER: a disabled input fires no
                         mouse events, so a tooltip on the box itself would
                         never show — and the box is where the owner asked for
                         the reason. */''}
                    <span class="asn-ck"${why ? ` data-tooltip="${esc(why)}"` : ''}>
                      <input type="checkbox" class="course-table__checkbox" data-asn-sel="${esc(r.employeeId)}"
                             aria-label="${why ? `${esc(r.name)}: ${esc(why)}` : `Select ${esc(r.name)}`}"
                             ${ticked ? 'checked' : ''} ${locked ? 'disabled' : ''}>
                    </span>
                  </td>
                  <td>${window.LMSPeople
                    ? LMSPeople.cell([{ name: r.name, title: r.title }],
                        { label: 'Employee', lead: true, sub: LMSPeople.code(r.employeeId) })
                    : esc(r.name)}</td>
                  ${/* 🚩 TWO COLUMNS, NOT ONE TWO-LINE CELL (owner call 2026-12-10 —
                       see `regInfo`). The 2026-11-26 *Registered* over session
                       name became `ILT-03`'s *From session* · *Registration
                       status* pair, the status as a toned pill. */''}
                  <td><span class="course-table__status" data-tone="${REG[reg.key].tone}">${REG[reg.key].label}</span></td>
                  <td>${reg.name ? `<span class="asn-session sds-body-m-medium" data-tooltip="${esc(reg.name)}">${esc(reg.name)}</span>`
                    : '<span class="course-table__empty-cell">—</span>'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${window.LMSPager ? LMSPager.html({ page: st.page, pageSize: st.size, total: all.length,
                                           prefix: 'asnpg', noun: all.length === 1 ? 'employee' : 'employees' }) : ''}
      </div>`;
  }

  function peopleBodyHtml() {
    const p = plan();
    return `
      <div class="asn asn--people">
        <div data-asn-slot="seats">${seatsBlock(p, false, '', true, true)}</div>
        ${/* 🚩 THE CONSENT SITS UNDER THE SEATS, not under the list as it does
             in session mode: here the list is the long part, and a checkbox
             after twenty rows is one the admin never sees until Assign refuses.
             Beside the figures that make it necessary is where it reads. */''}
        <div data-asn-slot="over">${overBlock(p, st.tried && p && p.over && !st.exceed)}</div>
        <div class="asn-list">
          <div class="au-pick">
            <div class="au-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
              <input class="au-search__input" type="search" data-asn-find placeholder="Search employees"
                     aria-label="Search employees" autocomplete="off" value="${esc(st.find)}">
            </div>
            ${/* `DOM-131` step 1's status multiselect, same markup and width
                 (`.au-regdd`), at the row's far right. Every status listed;
                 *Not registered* pre-picked — the people this panel exists to
                 seat. Nothing picked shows everyone. */''}
            <span class="au-pick__gap"></span>
            <span class="au-regdd">${window.LMSDropdown ? LMSDropdown.html({
              multi: true,
              values: [...st.regShow],
              options: REG_ORDER.map(k => ({ value: k, label: REG[k].label })),
              placeholder: 'All statuses',
              attrs: 'data-asn-reg',
              ariaLabel: 'Registration status',
            }) : ''}</span>
          </div>
          <div data-asn-slot="list">${listHtml()}</div>
        </div>
      </div>`;
  }

  /* Everything but the search box — repainting it would take the caret with
     it on every keystroke (§16). */
  function repaintPeople() {
    if (st) { st.moveOk = false; }   /* consent was for THAT selection */
    const p = plan();
    const put = (k, html) => { const n = el.body.querySelector(`[data-asn-slot="${k}"]`); if (n) { n.innerHTML = html; } };
    put('seats', seatsBlock(p, false, '', true, true));
    put('list', listHtml());
    put('over', overBlock(p, st.tried && p && p.over && !st.exceed));
    syncAssign();
  }

  /* 🚩 THE COUNT SITS ON THE LEFT OF THE FOOT, NOT IN THE BUTTON (owner call
     2026-12-10: *"we dont have this button with number pattern, we show the
     selected number on the left part of the footer as X selected"*). It was
     *Assign 2*; it is now *Assign* with *2 employees selected* at the foot's
     left — `DOM-131`'s `.au-foot__note`, same words. People mode only: in
     session mode the people are handed in, so there is no selection to count. */
  function syncAssign() {
    const b = el && el.panel.querySelector('[data-asn="assign"]');
    if (!b || !st) { return; }
    b.textContent = st.confirmLabel || 'Assign';
    const note = el.panel.querySelector('[data-asn="count"]');
    if (note) {
      const n = st.sel ? st.sel.size : 0;
      note.textContent = st.mode === 'people' ? `${n} employee${n === 1 ? '' : 's'} selected` : '';
    }
  }

  function render() {
    if (!el || !st) { return; }
    el.body.innerHTML = st.mode === 'people' ? peopleBodyHtml() : bodyHtml();
    syncAssign();
  }

  /* ---- Chrome: built once, appended to <body> ---------------------------- */

  function chrome() {
    if (el) { return el; }
    const wrap = document.createElement('div');
    wrap.className = 'asn-chrome';
    wrap.innerHTML = `
      <div class="csp-backdrop" data-asn="back"></div>
      <aside class="overlay-panel lo-panel lo-panel--medium asn-panel" data-asn="panel"
             aria-label="Assign session" aria-hidden="true">
        <div class="lo-panel__head">
          ${/* BACK (2026-11-26) — shown only when the caller passes `back`: the
               panel then REPLACES the caller's panel rather than stacking on it,
               and this returns there. `OBJ-06`'s head-back chevron. */''}
          <button class="cb-icon-btn lap__back" type="button" data-asn="back-step" hidden
                  aria-label="Back" data-tooltip="Back" style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span class="lo-panel__headtext">
            <h2 class="lo-panel__title" data-asn="title">Assign session</h2>
            <span class="cb-mat__meta" data-asn="sub" hidden></span>
          </span>
          <button class="cb-icon-btn" type="button" data-asn="close" aria-label="Close"
                  style="border:none;background:none;flex:none">${CLOSE}</button>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll" data-asn="body"></div>
        <div class="lo-panel__foot">
          <span class="au-foot__note asn-foot__note" data-asn="count" aria-live="polite"></span>
          <button class="cf-btn cf-btn--secondary" type="button" data-asn="cancel">Cancel</button>
          <button class="cf-btn cf-btn--primary" type="button" data-asn="assign">Assign</button>
        </div>
      </aside>`;
    document.body.appendChild(wrap);
    el = {
      wrap,
      back: wrap.querySelector('[data-asn="back"]'),
      panel: wrap.querySelector('[data-asn="panel"]'),
      body: wrap.querySelector('[data-asn="body"]'),
    };
    wrap.addEventListener('click', e => {
      /* In REPLACE mode (`st.back`): Back and Cancel return to the caller's
         panel; X and the backdrop dismiss the whole stack (`st.onClose`). */
      if (e.target.closest('[data-asn="back-step"]')) { goBack(); return; }
      if (e.target.closest('[data-asn="cancel"]') && st && st.back) { goBack(); return; }
      if (e.target.closest('[data-asn="close"], [data-asn="cancel"], [data-asn="back"]')) { dismiss(); return; }
      if (e.target.closest('[data-asn="assign"]')) { submit(); return; }
      if (st && st.mode === 'people' && window.LMSPager) {
        const next = LMSPager.pageFrom(e.target, 'asnpg', st.page, visiblePeople().length, st.size);
        if (next != null) { if (next !== st.page) { st.page = next; repaintPeople(); } return; }
      }
      /* Unselect the people on another batch of the event (2026-11-27; it
         used to drop this session's seat-holders too). */
      if (e.target.closest('[data-asn="drop-elsewhere"]') && st) {
        const pl = plan();
        const gone = new Set(Object.keys((pl && pl.elsewhereOf) || {}));
        const keep = st.learners.filter(l => !gone.has(l.employeeId));
        if (keep.length) {
          const n = st.learners.length - keep.length;
          st.learners = keep;
          render();
          /* Toast (owner call 2026-11-27) — Noun + past verb; the count is
             the people on another session, the only group it drops. */
          if (n && window.LMSToast) { LMSToast.show(`${n} employee${n === 1 ? '' : 's'} removed from selection`); }
        }
        return;
      }
      /* Unselect the people already on the picked session. */
      if (e.target.closest('[data-asn="drop-seated"]') && st) {
        const s2 = sessionOf();
        const on = new Set((s2 && s2.registered) || []);
        const keep = st.learners.filter(l => !on.has(l.employeeId));
        if (keep.length) { st.learners = keep; render(); }
      }
    });
    /* `GLB-23` reports through a hidden input's bubbling `change`; the checkbox
       is a real one. Both re-render: the hint and the checkbox describe the
       CHOSEN batch and have to move with it. */
    wrap.addEventListener('change', e => {
      const k = e.target.dataset && e.target.dataset.asn;
      if (k === 'event') {
        st.eventId = e.target.value;
        const ev = eventOf();
        st.sessionId = ev && ev.sessions.length === 1 ? ev.sessions[0].id : '';
        st.exceed = false;
        render();
      } else if (k === 'session') {
        st.sessionId = e.target.value;
        st.exceed = false;
        render();
      } else if (k === 'exceed') {
        st.exceed = e.target.checked;
        if (st.mode === 'people') { repaintPeople(); } else { render(); }
      } else if (e.target.matches('[data-asn-sel]')) {
        const id = e.target.dataset.asnSel;
        if (e.target.checked) { st.sel.add(id); } else { st.sel.delete(id); }
        st.exceed = false;
        repaintPeople();
      } else if (st && e.target.matches('[data-asn-reg]')) {
        st.regShow = new Set(String(e.target.value || '').split(',').filter(Boolean));
        st.page = 1;
        repaintPeople();
      } else if (st && e.target.matches('[data-asnpg-size]')) {
        st.size = Number(e.target.value) || 10;
        st.page = 1;
        repaintPeople();
      } else if (e.target.matches('[data-asn-all]')) {
        const can = pageOf(visiblePeople())
          .filter(r => { const x = seatOf(r.employeeId); return !(x && x.here); }).map(r => r.employeeId);
        can.forEach(id => { if (e.target.checked) { st.sel.add(id); } else { st.sel.delete(id); } });
        st.exceed = false;
        repaintPeople();
      }
    });
    wrap.addEventListener('input', e => {
      if (st && e.target.matches('[data-asn-find]')) { st.find = e.target.value; st.page = 1; repaintPeople(); }
      if (st && e.target.matches('[data-asn="reason"]')) {
        st.reason = e.target.value;
        /* Clear the error in place once there is text — no repaint. */
        if (st.reason.trim()) {
          e.target.classList.remove('sds-input--error');
          const err = e.target.parentElement.querySelector('.cb-field__err');
          if (err) { err.remove(); }
        }
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && el && el.panel.classList.contains('is-open')
          && !(window.LMSDropdown && LMSDropdown.isOpen())) { if (st && st.back) { goBack(); } else { close(); } }
    });
    return el;
  }

  function submit() {
    if (!st) { return; }   /* a click landing after close */
    st.tried = true;
    const p = plan();
    if (!st.eventId || !st.sessionId || !p || !p.toAdd.length
        || (st.reasonOpt && !st.reason.trim())) {
      if (st.mode === 'people') { repaintPeople(); } else { render(); }
      return;
    }
    /* 🚩 PEOPLE ON ANOTHER BATCH ASK FIRST (owner call 2026-11-27: *"if user
       has selected people registered in other sessions when user clicks on
       assign, show them a warning saying, 4 people are already part of other
       session, would you like to move them to this session? with CTA to
       confirm and secondary CTA to proceed with remaining employees"*).
       `GLB-19`, `over` (this is an overlay). Confirm → they are moved (the
       host releases the old seat, `ctx.elsewhere`); the secondary drops them
       from the selection and assigns the rest — offered only when a rest
       exists. Capacity is asked AFTER, against whichever set goes ahead. */
    if (st.mode === 'people' && p.elsewhere && !st.moveOk && window.LMSConfirm) {
      const n = p.elsewhere;
      const rest = p.toAdd.length - n;
      /* WHO, NOT JUST HOW MANY (owner call 2026-12-03: *"show avatar name or
         avatar group in this popup as well"*) — `GLB-34` under the sentence,
         the same shape `learnersHtml` gives the panel's head: one person is
         avatar + name + code, several are the face group (names on hover)
         with *N employees* beside it. */
      const who = Object.keys(p.elsewhereOf)
        .map(id => st.people.find(r => r.employeeId === id)).filter(Boolean);
      const whoHtml = !window.LMSPeople || !who.length ? ''
        : who.length === 1
          ? LMSPeople.cell([{ name: who[0].name, title: who[0].title || who[0].department }],
              { sub: LMSPeople.code(who[0].employeeId) })
          : `<span class="asn-many">${LMSPeople.cell(who.map(r => ({ name: r.name, title: r.title || r.department })),
              { label: 'Employees', max: 5 })}<span class="asn-many__n">${who.length} employees</span></span>`;
      LMSConfirm.open({
        title: 'Move to this session?',
        bodyHtml: `<p>${n} ${n === 1 ? 'person is' : 'people are'} already part of ${n === 1 ? 'another session' : 'other sessions'}. `
          + `Would you like to move them to this session?</p>${whoHtml ? `<div class="asn-move-who">${whoHtml}</div>` : ''}`,
        confirmLabel: 'Move to this session',
        cancelLabel: rest > 0 ? 'Proceed with remaining' : 'Cancel',
        over: true,
        onConfirm: () => { if (st) { st.moveOk = true; submit(); } },
        onCancel: how => {
          if (how !== 'cancel' || rest <= 0 || !st) { return; }
          Object.keys(p.elsewhereOf).forEach(id => st.sel.delete(id));
          repaintPeople();   /* the ticks and the CTA count show the rest */
          submit();
        },
      });
      return;
    }
    /* OVER CAPACITY ASKS FIRST (2026-11-25) — `GLB-19`, `over` because this
       panel is an overlay (901). Not `danger`: seating over capacity is a
       judgement call the admin is entitled to make, not a destructive act. */
    /* 🚩 REWRITTEN 2026-11-27 (owner call: *"this information is not clear,
       design or write it better"*). It was one sentence carrying four numbers
       and the session's full name — *has 0 seats left. Assigning 11 takes it
       to 19 / 8* — so the reader had to do the arithmetic to find the one
       fact that matters: how far OVER it goes. Now: a question title that
       names the action (`language.md` modal rule), one plain sentence that
       states the outcome with the overage as its number, and the three
       figures as `.asn-stat`s — the panel's own *Seats taken* figure, so the
       dialog reads the way the panel behind it does. The session is not
       named: the panel it sits on already says which. */
    if (p.over && window.LMSConfirm) {
      confirmOverCapacity({
        verb: st.confirmLabel === 'Move' ? 'Move' : 'Assign',
        n: p.toAdd.length,
        taken: (p.s.registered || []).length,   /* real count — see `seatsBlock` */
        cap: p.cap,
        onConfirm: () => commit(p),
      });
      return;
    }
    commit(p);
  }

  /**
   * The over-capacity confirmation, PUBLIC (2026-11-27, owner call: *"this
   * panel and the assign on overcapacity look different, i like how the assign
   * panel shows that data"*). `DOM-159`'s *Move to session* popup asks the same
   * question, so it calls this rather than writing a sentence of its own — one
   * dialog, worded by `verb`: Assign / Move.
   *   confirmOverCapacity({ verb, n, taken, cap, onConfirm })
   */
  function confirmOverCapacity(o) {
    const verb = o.verb === 'Move' ? 'Move' : 'Assign';
    const ing = verb === 'Move' ? 'Moving' : 'Assigning';
    const n = o.n;
    const cap = o.cap;
    const taken = o.taken;
    const after = taken + n;
    const left = Math.max(0, cap - taken);
    const who = `${n} employee${n === 1 ? '' : 's'}`;
    const room = left ? `has ${left} seat${left === 1 ? '' : 's'} left` : 'is full';
    const stat = (k, v, warn) => `<div class="asn-stat${warn ? ' asn-stat--warn' : ''}">
        <span class="asn-stat__k">${k}</span><span class="asn-stat__v">${v}</span></div>`;
    LMSConfirm.open({
      title: `${verb} Over Capacity?`,
      bodyHtml: `<div class="asn-cap">
          <p class="asn-cap__lead">This session ${room}. ${ing} ${who} will put it
            <strong>${after - cap} over capacity</strong>.</p>
          <div class="asn-seats__stats">
            ${stat('Seats taken', `${taken}<span class="asn-stat__of"> / ${cap}</span>`, taken > cap)}
            ${stat(ing, String(n))}
            ${stat(`After ${ing.toLowerCase()}`, `${after}<span class="asn-stat__of"> / ${cap}</span>`, true)}
          </div>
        </div>`,
      confirmLabel: `${verb} anyway`,
      over: true,
      onConfirm: o.onConfirm,
    });
  }
  function commit(p) {
    const msg = typeof st.onAssign === 'function'
      ? st.onAssign({ eventId: st.eventId, sessionId: st.sessionId, employeeIds: ids(), overCapacity: p.over,
                      reason: st.reasonOpt ? st.reason.trim() : undefined,
                      /* { employeeId: otherSessionId } — the host moves them. */
                      elsewhere: p.elsewhereOf || {} })
      : '';
    if (st.back) { goBack(); } else { close(); }
    /* SUCCESS GREEN (owner call 2026-11-27: *"assign toast should be success
       green"*) — an assign or a move that went through, in every host. */
    if (msg && window.LMSToast) { LMSToast.success(msg); }
  }
  /* Replace mode: swap back to the caller's panel with no slide, then let it
     repaint (`st.back`). */
  function goBack() {
    if (!st || !st.back) { close(); return; }
    const fn = st.back;
    close({ instant: true });
    fn();
  }
  function dismiss() {
    const fn = st && st.onClose;
    close();
    if (typeof fn === 'function') { fn(); }
  }

  function close(how) {
    if (!el) { return; }
    if (window.LMSDropdown) { LMSDropdown.close(); }
    instant(how && how.instant);
    el.back.classList.remove('is-open');
    el.panel.classList.remove('is-open');
    el.panel.setAttribute('aria-hidden', 'true');
    st = null;
  }

  /* No slide for a swap between two panels that are meant to read as ONE
     panel changing view; restored after the frame so later opens still slide. */
  function instant(on) {
    if (!el) { return; }
    el.panel.classList.toggle('is-instant', !!on);
    if (on) { setTimeout(() => { if (el) { el.panel.classList.remove('is-instant'); } }, 60); }
  }

  function open(o) {
    const opts = o || {};
    const events = (opts.events || []).filter(e => e && (e.sessions || []).length);
    if (!events.length || !(opts.learners || []).length) { return false; }
    /* A list of one is pre-picked, at both levels — a dropdown with one option
       is a question with one answer. */
    /* `opts.eventId` (2026-12-01, `CRS-10`'s per-event link) pre-picks that
       event; its session too when it has only one. */
    const asked = opts.eventId ? events.find(e => e.id === opts.eventId) : null;
    const first = asked || (events.length === 1 ? events[0] : null);
    const eventId = first ? first.id : '';
    st = {
      mode: 'session',
      learners: opts.learners,
      events,
      eventId,
      sessionId: first && first.sessions.length === 1 ? first.sessions[0].id : '',
      exceed: false,
      tried: false,
      onAssign: opts.onAssign,
      /* `title` / `sub` / `confirmLabel` (2026-11-26) — `DOM-159`'s *Move to
         session* opens this same panel worded as a move. Defaults unchanged. */
      confirmLabel: opts.confirmLabel || null,
      /* `reason: { label, placeholder }` — a required Reason field. */
      reasonOpt: opts.reason || null,
      reason: '',
      /* REPLACE MODE (2026-11-26, owner call on `DOM-159`'s move: *"this panel
         should not open on top of the previous panel, it should navigate to
         this panel with a back in the panel header to navigate back to the
         table"*). `back` → the head's Back, Cancel and Escape (and a finished
         Move) return to the caller; `onClose` → X and the backdrop close the
         whole stack. `size: 'large'` matches the caller's width so the swap
         reads as one panel changing view, and `ownBackdrop: false` leaves the
         caller's dim in place. */
      ignoreSeated: !!opts.ignoreSeated,
      back: typeof opts.back === 'function' ? opts.back : null,
      onClose: typeof opts.onClose === 'function' ? opts.onClose : null,
    };
    const c = chrome();
    head(opts.title || 'Assign session', opts.sub || '');
    c.panel.querySelector('[data-asn="back-step"]').hidden = !st.back;
    c.panel.classList.toggle('asn-panel--large', opts.size === 'large');
    render();
    instant(!!st.back);
    if (opts.ownBackdrop !== false) { c.back.classList.add('is-open'); }
    c.panel.classList.add('is-open');
    c.panel.setAttribute('aria-hidden', 'false');
    return true;
  }

  function head(title, sub) {
    const c = chrome();
    c.panel.querySelector('[data-asn="title"]').textContent = title;
    c.panel.setAttribute('aria-label', title);
    const subEl = c.panel.querySelector('[data-asn="sub"]');
    subEl.textContent = sub || '';
    subEl.hidden = !sub;
  }

  /**
   * People mode — one session, pick who.
   *   LMSAssignSession.openForSession({
   *     event: { id, name, sessions: [{ id, name, label, capacity, registered: [ids] }] },
   *     sessionId,
   *     people: [{ employeeId, name, title }],
   *     onAssign: ctx => 'toast text',   // same ctx as `open`
   *   })
   */
  function openForSession(o) {
    const opts = o || {};
    const ev = opts.event;
    const sess = ev && (ev.sessions || []).find(x => x.id === opts.sessionId);
    if (!sess) { return false; }
    st = {
      mode: 'people',
      learners: [],
      events: [ev],
      eventId: ev.id,
      sessionId: sess.id,
      people: opts.people || [],
      sel: new Set(),
      find: '',
      /* The status filter's picks — *Not registered* by default (2026-12-10). */
      regShow: new Set(['none']),
      page: 1,
      size: 10,
      moveOk: false,
      exceed: false,
      tried: false,
      onAssign: opts.onAssign,
    };
    const c = chrome();
    head('Assign learners', sess.name || sess.label);
    render();
    c.back.classList.add('is-open');
    c.panel.classList.add('is-open');
    c.panel.setAttribute('aria-hidden', 'false');
    return true;
  }

  return { open, openForSession, close, isOpen: () => !!st, confirmOverCapacity, seatsSummaryHtml };
})();
