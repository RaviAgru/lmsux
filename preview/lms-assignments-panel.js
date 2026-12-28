/* =============================================================================
   DOM-168 · Assignments panel — which assignments hold one enrolment
   -----------------------------------------------------------------------------
   Owner call 2026-12-07, on `CRS-10`'s *Assigned by* cell: *"there is one
   scenario in rule based where there could 3 different rules working on 1
   user … each different rule determines the current assignment rule, next
   assignment date, current due date so we have to highlight which one is
   getting picked, we do this to maintain compliance across different
   conflicting rules."* The owner's layout:

       Assignments                                            ✕
       Ravi Kumar · Fire safety
       Enrolled · In progress 40% · Mandatory · Due 20 Feb 2027
       (progress dropped from the panel, owner call 2026-12-08)
       Open (3)
       Fire safety – Plants · RUL-012                 Mandatory
       Assigned on 25 Jan 2027 · Due 24 Feb 2027
       Next cycle 25 Jan 2028
       [Started this enrolment]
       …

   ONE ENROLMENT, SEVERAL ASSIGNMENTS. Each rule (or one-time assignment) that
   reaches the same person for the same course is an ASSIGNMENT; the learner
   holds ONE enrolment. Three things on that enrolment come from exactly one
   of its assignments, and the panel tags which:

     · **Started this enrolment** — the earliest *Assigned on*.
     · **Sets due date** — the earliest due date among the MANDATORY open
       assignments (all open ones if none is mandatory). Earliest is the
       compliance-safe pick: a later due date never relaxes an earlier one.
     · **Earliest next cycle** — the earliest *Next cycle* among those that
       repeat.

   🚩 The three picks are read off the owner's example (20 Feb beats 24 Feb;
   5 Aug 2027 beats 25 Jan 2028) — the spec has no conflict rule yet. §12.300
   records them for confirmation, including whether an optional assignment can
   ever set the due date.

   API
     LMSAssignmentsPanel.open({
       name, course,               // the summary card's who and what
       enrolment: { label, tone },  // status tag
       assignments: [{             // one per rule or one-time assignment
         kind: 'rule' | 'one_time',
         ruleId, title, code,      // rule: title + code (host resolves names)
         by,                       // one-time: who assigned it
         priority: 'mandatory' | 'optional',
         assignedAt, dueAt, nextAt,
         open: true,               // false → the *Closed* group
       }],
     });
     LMSAssignmentsPanel.resolve(assignments) → { started, due, next }  (indexes)
   ========================================================================== */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* The DATE as stored, not as the local clock reads it: a due of
     `…T23:59:59Z` is that day, not the next one east of UTC. Three-letter
     months per the copy rules (*Sep*, never *Sept*). */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = iso => {
    if (!iso) { return ''; }
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return `${d} ${MON[m - 1]} ${y}`;
  };
  const t = iso => (iso ? new Date(iso).getTime() : Infinity);

  function minBy(list, key, keep) {
    let best = -1;
    list.forEach((a, i) => {
      if (!keep(a) || !a[key]) { return; }
      if (best < 0 || t(a[key]) < t(list[best][key])) { best = i; }
    });
    return best;
  }

  function resolve(list) {
    const open = a => a.open !== false;
    const anyMandatory = list.some(a => open(a) && a.priority === 'mandatory');
    return {
      started: minBy(list, 'assignedAt', () => true),
      /* Requirement: the earliest-assigned open MANDATORY assignment makes the
         enrolment mandatory; with none, the earliest open one (§12.300). */
      requirement: minBy(list, 'assignedAt', a => open(a) && (!anyMandatory || a.priority === 'mandatory')),
      due: minBy(list, 'dueAt', a => open(a) && (!anyMandatory || a.priority === 'mandatory')),
      next: minBy(list, 'nextAt', open),
    };
  }

  const CLOSE = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  let wrap = null;

  function mount() {
    if (wrap) { return; }
    wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="csp-backdrop" id="aspBackdrop"></div>
      <aside class="overlay-panel lo-panel lo-panel--small asp-panel" id="aspPanel" aria-label="Assignments" aria-hidden="true">
        <div class="lo-panel__head">
          <h2 class="lo-panel__title asp-title">Assignments<span class="sds-badge sds-badge--neutral sds-badge--compact" id="aspCount"></span></h2>
          <button class="sds-btn-icon" type="button" id="aspClose" aria-label="Close" data-tooltip="Close">${CLOSE}</button>
        </div>
        <div class="lo-panel__body lo-panel__body--scroll asp-body" id="aspBody"></div>
      </aside>`;
    document.body.appendChild(wrap);
    wrap.querySelector('#aspClose').addEventListener('click', close);
    wrap.querySelector('#aspBackdrop').addEventListener('click', close);
    /* JUMP TO THE SOURCE: scroll the card into view and BLINK it — a cue
       that lands and goes, not a selection that stays (owner call 2026-12-07:
       *"on clicking i just want a blinking highlight, not this selection
       state"*). The class comes off when the animation ends, so a second
       click blinks again. */
    wrap.querySelector('#aspBody').addEventListener('click', e => {
      const b = e.target.closest('[data-asp-jump]');
      if (!b) { return; }
      const card = wrap.querySelector(`#aspBody [data-asp-i="${b.dataset.aspJump}"]`);
      if (!card) { return; }
      card.classList.remove('asp-item--blink');
      void card.offsetWidth;            // restart the animation on a repeat click
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      card.classList.add('asp-item--blink');
      card.addEventListener('animationend', () => card.classList.remove('asp-item--blink'), { once: true });
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && wrap.querySelector('#aspPanel').classList.contains('is-open')) { close(); }
    });
  }

  const nameOf = a => (a.kind === 'rule' ? (a.title || 'Rule') : 'One-time assignment');
  const sourceOf = a => (a.kind === 'rule' ? (a.code || a.title || 'Rule') : (a.by ? `One-time, by ${a.by}` : 'One-time'));

  /* THE ENROLMENT, FIRST. Who and what, then the values in force — each
     resolved value names the assignment it came from, which is the question
     this panel exists to answer. */
  function summaryHtml(o, list, picks) {
    const due = picks.due >= 0 ? list[picks.due] : null;
    const started = picks.started >= 0 ? list[picks.started] : null;
    const req = picks.requirement >= 0 ? list[picks.requirement] : null;
    /* Each *From …* is a button to the card it names (owner call 2026-12-07:
       *"make these clickable to highlight the rule card in below list"*). */
    const src = i => (i >= 0 ? { i, label: sourceOf(list[i]) } : null);
    const next = picks.next >= 0 ? list[picks.next] : null;
    /* No progress row (owner call 2026-12-08: *"remove progress bar from
       here"*) — the CRS-10 row already shows it. The derived values pair up
       two to a row (owner call 2026-12-07). Every value a rule decides says
       which one (*"enrollment and requirement are also derived from rules so
       have the from rul line for them as well"*). */
    const kv = (k, v, from) => `
      <div class="asp-kv">
        <dt class="asp-kv__k">${k}</dt>
        <dd class="asp-kv__v">${v}${from ? `<button class="asp-kv__from" type="button" data-asp-jump="${from.i}">From ${esc(from.label)}</button>` : ''}</dd>
      </div>`;
    return `
      <section class="asp-card asp-summary" aria-label="Enrolment">
        <div class="asp-who">
          <span class="course-table__avatar course-table__avatar--32"><span class="course-table__avatar-initial">${esc((o.name || '?')[0])}</span></span>
          <span class="asp-who__text">
            <span class="asp-who__name">${esc(o.name || '')}</span>
            <span class="asp-who__course">${esc(o.course || '')}</span>
          </span>
        </div>
        <dl class="asp-kvs">
          ${o.enrolment ? kv('Enrolment', `<span class="course-table__status" data-tone="${esc(o.enrolment.tone || 'neutral')}">${esc(o.enrolment.label)}</span>`, src(picks.started)) : ''}
          ${kv('Requirement', req && req.priority === 'mandatory' ? 'Mandatory' : 'Optional', src(picks.requirement))}
          ${due ? kv('Due date', esc(day(due.dueAt)), src(picks.due)) : ''}
          ${next ? kv('Next cycle', esc(day(next.nextAt)), src(picks.next)) : ''}
        </dl>
      </section>`;
  }

  function itemHtml(a, i, picks) {
    const tags = [];
    if (picks.started === i) { tags.push('Started this enrolment'); }
    if (picks.due === i) { tags.push('Sets due date'); }
    if (picks.next === i) { tags.push('Earliest next cycle'); }
    const facts = [
      ['Assigned on', a.assignedAt],
      ['Due', a.dueAt],
      ['Next cycle', a.nextAt],
    ].filter(f => f[1]);
    const sub = a.kind === 'rule' ? (a.code || '') : (a.by ? `By ${a.by}` : '');
    return `
      <li class="asp-card asp-item${tags.length ? ' asp-item--picked' : ''}" data-asp-i="${i}">
        <div class="asp-item__head">
          <span class="asp-item__text">
            <span class="asp-item__title">${esc(nameOf(a))}</span>
            ${sub ? `<span class="asp-item__sub">${esc(sub)}</span>` : ''}
          </span>
          <span class="asp-item__req">${a.priority === 'optional' ? 'Optional' : 'Mandatory'}</span>
        </div>
        <dl class="asp-facts">${facts.map(([k, v]) => `
          <div class="asp-fact"><dt>${k}</dt><dd>${esc(day(v))}</dd></div>`).join('')}
        </dl>
        ${tags.length ? `<p class="asp-item__tags">${tags.map(x => `<span class="sds-badge sds-badge--info">${x}</span>`).join('')}</p>` : ''}
      </li>`;
  }

  function groupHtml(label, items, picks, all, showLabel) {
    if (!items.length) { return ''; }
    return `
      <section class="asp-group">
        ${showLabel ? `<h3 class="asp-group__title">${label}<span class="sds-badge sds-badge--neutral sds-badge--compact">${items.length}</span></h3>` : ''}
        <ul class="asp-list">${items.map(a => itemHtml(a, all.indexOf(a), picks)).join('')}</ul>
      </section>`;
  }

  function open(o) {
    mount();
    const list = (o.assignments || []).slice();
    const picks = resolve(list);
    const openOnes = list.filter(a => a.open !== false);
    const closed = list.filter(a => a.open === false);
    wrap.querySelector('#aspCount').textContent = String(list.length);
    /* Group labels only when there is something to tell apart — one group
       under a header that already counts it would say the count twice. */
    wrap.querySelector('#aspBody').innerHTML = summaryHtml(o, list, picks) +
      /* Info dot (owner call 2026-12-07, content rewritten to the copy rules):
         why one enrolment can show values from several assignments. */
      `<h3 class="asp-section">Assignments on this enrolment${window.LMSSettingsFields
        ? LMSSettingsFields.infoDot('Each value above can come from a different assignment. The one picked keeps the learner compliant across all rules.')
        : ''}</h3>` +
      groupHtml('Open', openOnes, picks, list, !!closed.length) +
      groupHtml('Closed', closed, picks, list, true);
    wrap.querySelector('#aspPanel').classList.add('is-open');
    wrap.querySelector('#aspPanel').setAttribute('aria-hidden', 'false');
    wrap.querySelector('#aspBackdrop').classList.add('is-open');
  }

  function close() {
    if (!wrap) { return; }
    wrap.querySelector('#aspPanel').classList.remove('is-open');
    wrap.querySelector('#aspPanel').setAttribute('aria-hidden', 'true');
    wrap.querySelector('#aspBackdrop').classList.remove('is-open');
  }

  window.LMSAssignmentsPanel = { open, close, resolve, day };
}());
