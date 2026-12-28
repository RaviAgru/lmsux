/* GLB-27 · Agentic AI panel
   ============================================================================
   Darwinbox's agentic chat panel, ported from the owner's reference bundle
   (`~/Downloads/calibration-sds/Agentic Chat Screen`, exported from
   `[Figma y35AT22JZlc48q8xSJPnw9 · Agentic-Chat-Screen]`). Recorded in master
   reference §12.3, which is where the scope question still lives.

   THIS IS THE CONTAINER ONLY. It opens from the global header's star and holds a
   convincing conversation, and it does nothing to the page it is docked beside.
   Wiring it to real jobs — build me a course structure, draft questions for this
   assessment — is the next pass, by owner instruction: "we will build the actual
   functionality once this is perfect."

   WHAT WAS TRANSCRIBED, and what was translated:

   · **Dark, as the reference is.** It is the suite's AI surface and looking
     unlike the page it sits beside appears to be the point — a black panel next
     to a white admin page reads as a different kind of thing, which it is.
     Flagged rather than assumed: §12.3 notes that an SDS light translation is
     the other option and this is not my call to make silently.
   · **A turn is a LIST OF BLOCKS, not a paragraph.** The reference defines seven
     kinds — text, stats, list, cards, confirm, suggestions, chart — and that is
     the important part of the design: the agent answers with structure, so an
     admin can read a result rather than parse prose about it.
   · **The agent narrates its work** (`thinking-card`): a named sub-agent, steps
     ticking in one at a time, a live elapsed count, then it collapses to
     "N Tasks Completed · Took Ns" and reopens on click.
   · **It asks before acting** (`confirm` block). Both of those are product
     stances rather than decoration, and they are the two things most worth
     keeping when this is wired to something real: an agent that edits a course
     without showing its working and asking first is a different product.
   · **React → vanilla.** Same as every other module here; the preview has no
     build step. `useState` became one `state` object and one `render()`, and the
     reference's per-component `<style>` keyframes moved into `lms-preview.css`.
   · **430px → three grid columns** (owner call). The reference is a fixed 430;
     this docks at 25% of the viewport, the 3 of 12 the owner asked for, with a
     320px floor so it does not become unusable on a laptop. The PAGE REFLOWS
     into the remaining nine — it is not an overlay — which is why this sets
     `--lms-ai-w` on the root rather than just painting itself on top.

   Usage:
     LMSAiPanel.toggle();   // what the header star calls
     LMSAiPanel.open();  LMSAiPanel.close();  LMSAiPanel.isOpen();
     LMSAiPanel.ask('Draft five questions on cash handling');  // programmatic
*/
window.LMSAiPanel = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  /* Lucide's set, matched to the reference's imports so the panel does not
     acquire a second icon vocabulary. */
  const I = {
    sparkle: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>',
    check:   '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12 9 17 20 6"/></svg>',
    chevDown:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    chevUp:  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>',
    collapse:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5l7 7-7 7M4 5v14"/></svg>',
    newChat: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14a2 2 0 0 1-2 2H8l-4 3V6a2 2 0 0 1 2-2h7"/><path d="M18 3v6M15 6h6"/></svg>',
    history: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    close:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    send:    '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12 2-12 2z"/></svg>',
    mic:     '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    up:      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>',
    down:    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10M15 17H7V9"/></svg>',
    flat:    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    people:  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20v-1a4 4 0 0 0-8 0v1"/><circle cx="12" cy="8" r="3"/></svg>',
  };

  /* ---- The engine ---------------------------------------------------------
     Canned, exactly as the reference's is — intent in, a scripted turn out,
     nothing called. It is LMS-shaped rather than the reference's calibration
     examples so the panel can be judged in context, but every number here is
     invented and the panel says so on first open. */
  const GREETING = {
    blocks: [
      { kind: 'text', text: 'Hello Ravi.\nI can read the catalog, draft content and answer questions about compliance. What would you like to do?' },
      { kind: 'note', text: 'Nothing here is wired up yet — this panel is the surface, and the answers below are scripted.' },
      { kind: 'suggestions', chips: ['Draft a course outline', 'Write questions on cash handling', 'What is past due?', 'Tag this to skills'] },
    ],
  };

  const TURNS = [
    { match: /outline|structure|course/i, turn: {
      agentName: 'Course Architect', thinkingMs: 4200,
      steps: ['Reading the branch operations skill map',
              'Finding published objects that cover it',
              'Ordering them shortest-first within each section',
              'Checking every section has an assessment'],
      blocks: [
        { kind: 'text', text: 'Here is a three-section outline built from objects already in the library:' },
        { kind: 'list', title: 'Proposed structure', items: [
          { title: '1 · Before you start', subtitle: 'New Joiner Handbook · Customer Conversations', meta: '1h 17m' },
          { title: '2 · Core practice', subtitle: 'Secure Coding · Cash Handling SOP · Branch Safety', meta: '1h 27m' },
          { title: '3 · Check', subtitle: 'Branch Cash Handling Check', meta: '12m' },
        ] },
        { kind: 'confirm', title: 'Add these three sections?', description: 'They will be added to the outline you have open. Nothing is published.',
          confirmLabel: 'Add to outline', cancelLabel: 'Let me edit first' },
      ] } },

    { match: /question|assessment|quiz/i, turn: {
      agentName: 'Item Writer', thinkingMs: 3800,
      steps: ['Reading the objects tagged Cash Handling Procedures',
              'Drafting five items across two difficulties',
              'Checking none repeats an existing bank question'],
      blocks: [
        { kind: 'text', text: 'Five drafts. All are multiple choice, one is deliberately harder than the rest:' },
        { kind: 'list', title: 'Draft questions', items: [
          { title: 'What must you verify before accepting a deposit over the threshold?', meta: 'Medium' },
          { title: 'A customer asks to split a deposit across three days. What do you do?', meta: 'Hard' },
          { title: 'Which register records a demand draft?', meta: 'Easy' },
          { title: 'Who authorises a refund over ₹50,000?', meta: 'Easy' },
          { title: 'When is Enhanced Due Diligence required?', meta: 'Medium' },
        ] },
        { kind: 'note', text: 'They would arrive as drafts marked AI-generated, unreviewed — nothing goes into an assessment unread.' },
        { kind: 'confirm', title: 'Add all five as drafts?', description: 'They land in the question bank tagged for review, not in an assessment.',
          confirmLabel: 'Add as drafts', cancelLabel: 'Show me one at a time' },
      ] } },

    { match: /past due|compliance|overdue|behind/i, turn: {
      agentName: 'Compliance Reader', thinkingMs: 3000,
      steps: ['Reading current assignment records',
              'Excluding people whose due date has not passed',
              'Grouping by branch'],
      blocks: [
        { kind: 'text', text: 'Across mandatory courses, 11.4% of records are past due right now:' },
        { kind: 'stats', title: 'Past due', items: [
          { label: 'All mandatory', value: '11.4%', tone: 'down' },
          { label: 'AML & KYC', value: '18.2%', tone: 'down' },
          { label: 'Code of Conduct', value: '4.1%', tone: 'up' },
          { label: 'Data Privacy', value: '9.8%', tone: 'flat' },
        ] },
        { kind: 'chart', title: 'By region', bars: [
          { label: 'North', value: 22 }, { label: 'West', value: 14 },
          { label: 'South', value: 9 }, { label: 'East', value: 6 },
        ] },
        { kind: 'note', text: 'Current status, not historical completions — the KPI is records past due today.' },
      ] } },

    { match: /skill|tag|competenc/i, turn: {
      agentName: 'Taxonomy Mapper', thinkingMs: 2600,
      steps: ['Reading the object’s title, description and transcript',
              'Matching against the HCM skill taxonomy',
              'Discarding matches below confidence'],
      blocks: [
        { kind: 'text', text: 'Three skills from the taxonomy look right for this. Nothing free-text — these are real ids:' },
        { kind: 'cards', title: 'Suggested skills', cards: [
          { name: 'Cash Handling Procedures', meta: 'Banking Operations', dot: '#3A7DFF' },
          { name: 'AML & KYC', meta: 'Compliance & Risk', dot: '#7E5AF3' },
          { name: 'Branch Compliance', meta: 'Compliance & Risk', dot: '#22C55E' },
        ] },
        { kind: 'confirm', title: 'Tag all three?', description: 'Each is added at Working level, which you can change per skill.',
          confirmLabel: 'Tag them', cancelLabel: 'Pick individually' },
      ] } },
  ];

  const FALLBACK = {
    agentName: 'Router', thinkingMs: 1600,
    steps: ['Reading the request', 'Looking for a capability that fits'],
    blocks: [
      { kind: 'text', text: 'I do not have that wired up yet. This panel is the surface only — the jobs behind it are the next piece of work.' },
      { kind: 'suggestions', chips: ['Draft a course outline', 'Write questions on cash handling', 'What is past due?', 'Tag this to skills'] },
    ],
  };

  /* ---- Providers ---------------------------------------------------------
     A page registers what it can do; the panel stays ignorant of the domain.
     This is the whole reason the panel is a `GLB-` and not a page section: the
     assistant is suite chrome, and the jobs belong to the surfaces that own the
     data. A provider is:

       LMSAiPanel.register({
         id:    'asm-questions',
         match: /question|item|quiz/i,      // or match: () => boolean
         plan:  (prompt) => ({ agentName, steps, blocks }) | null,
       });

     `plan` returning null means "not me after all" and the next provider — or
     the canned demo set — gets a look. Registered providers are consulted BEFORE
     the canned turns, so a real capability always beats a scripted one. */
  const providers = [];

  function register(p) {
    if (!p || typeof p.plan !== 'function') { return; }
    providers.push(p);
  }

  function planResponse(text) {
    for (let i = 0; i < providers.length; i++) {
      const p = providers[i];
      const fits = typeof p.match === 'function' ? p.match(text)
                 : p.match ? p.match.test(text) : true;
      if (!fits) { continue; }
      const turn = p.plan(text);
      if (turn) { return turn; }
    }
    const hit = TURNS.find(t => t.match.test(text));
    return hit ? hit.turn : FALLBACK;
  }

  /* ---- State --------------------------------------------------------------
     `picked` holds the selection inside every `picks` block, keyed by the
     block's action id, so a re-render — and the panel re-renders on every step
     tick — does not lose what the admin has ticked. `actions` holds the
     callbacks those blocks were given, because a block is rendered as an HTML
     string and a string cannot carry a function. */
  const state = { open: false, messages: [], busy: false, seq: 0, picked: {}, actions: {}, doneActions: {} };
  let dom = null;
  const timers = [];

  const clearTimers = () => { while (timers.length) { clearTimeout(timers.pop()); } };

  /* ---- Blocks ------------------------------------------------------------- */
  function blockHtml(b) {
    switch (b.kind) {
      case 'text':
        return `<div class="aip-text">${esc(b.text)}</div>`;

      /* Not in the reference's seven. Added because a scripted panel that does
         not say it is scripted is the one thing this must not be — and because
         the same block will earn its place later for "here is what I could not
         check". Styled as an aside, not a card: it is about the answer, not part
         of it. */
      case 'note':
        return `<p class="aip-note">${esc(b.text)}</p>`;

      case 'stats':
        return card(b.title, `<div class="aip-grid">
          ${b.items.map(it => `
            <div class="aip-stat">
              <span class="aip-stat__label">${esc(it.label)}</span>
              <span class="aip-stat__value">${esc(it.value)}
                <span class="aip-stat__tone aip-stat__tone--${it.tone || 'flat'}">${
                  it.tone === 'up' ? I.up : it.tone === 'down' ? I.down : I.flat}</span>
              </span>
            </div>`).join('')}
        </div>`);

      case 'list':
        return card(b.title, `<div class="aip-list">
          ${b.items.map(it => `
            <div class="aip-list__row">
              <span class="aip-list__text">
                <span class="aip-list__title">${esc(it.title)}</span>
                ${it.subtitle ? `<span class="aip-list__sub">${esc(it.subtitle)}</span>` : ''}
              </span>
              ${it.meta ? `<span class="aip-list__meta">${esc(it.meta)}</span>` : ''}
            </div>`).join('')}
        </div>`);

      case 'cards':
        return card(b.title, `<div class="aip-grid">
          ${b.cards.map(c => `
            <div class="aip-card">
              <span class="aip-card__top">
                <span class="aip-card__dot" style="background:${esc(c.dot)}"></span>
                <span class="aip-card__name">${esc(c.name)}</span>
              </span>
              <span class="aip-card__meta">${I.people}${esc(c.meta)}</span>
            </div>`).join('')}
        </div>`);

      case 'confirm':
        return card(b.title, `
          <p class="aip-card__body">${esc(b.description)}</p>
          <div class="aip-actions">
            <button class="aip-btn aip-btn--primary" type="button" data-aip-send="${esc(b.confirmLabel)}">
              ${I.check}${esc(b.confirmLabel)}</button>
            <button class="aip-btn" type="button" data-aip-send="${esc(b.cancelLabel)}">${esc(b.cancelLabel)}</button>
          </div>`);

      case 'suggestions':
        return `<div class="aip-chips">
          ${b.chips.map(c => `<button class="aip-chip" type="button" data-aip-send="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>`;

      /* The one that does something. A list of proposals, each tickable, with a
         confirm that hands the HOST the ids it chose — the panel neither knows
         nor cares what they are. Everything ticked by default: the agent was
         asked for these, so the cheap path is "add them all" and the work is in
         removing the ones you do not want, not in finding the ones you do. */
      case 'picks': {
        const aid = b.actionId;
        const sel = state.picked[aid] || new Set();
        const done = state.doneActions[aid];
        const n = sel.size;
        return card(b.title, `
          <div class="aip-picks${done ? ' is-done' : ''}">
            ${b.items.map(it => {
              const on = sel.has(it.id);
              /* `indent` is how a provider expresses hierarchy without this
                 block learning what a section is: a flat, independently
                 tickable list that LOOKS like the structure it describes. The
                 host reassembles the tree from what came back — it is the one
                 that knows a section can hold an object. */
              return `<label class="aip-pick${on ? ' is-on' : ''}${it.indent ? ' aip-pick--child' : ''}${it.group ? ' aip-pick--group' : ''}">
                  <input type="checkbox" ${on ? 'checked' : ''} ${done ? 'disabled' : ''}
                         data-aip-pick="${esc(aid)}" data-aip-item="${esc(it.id)}">
                  <span class="aip-pick__box">${I.check}</span>
                  <span class="aip-pick__text">
                    <span class="aip-pick__label">${esc(it.label)}</span>
                    ${it.sub ? `<span class="aip-pick__sub">${esc(it.sub)}</span>` : ''}
                  </span>
                  ${it.meta ? `<span class="aip-pick__meta">${esc(it.meta)}</span>` : ''}
                </label>`;
            }).join('')}
          </div>
          ${done
            ? `<p class="aip-picks__done">${I.check}${esc(done)}</p>`
            : `<div class="aip-actions">
                <button class="aip-btn aip-btn--primary" type="button" data-aip-accept="${esc(aid)}"
                        ${n ? '' : 'disabled'}>${I.check}${esc(b.confirmLabel || 'Add selected')}${n ? ` (${n})` : ''}</button>
                <button class="aip-btn" type="button" data-aip-dismiss="${esc(aid)}">${esc(b.cancelLabel || 'Not now')}</button>
              </div>`}`);
      }

      case 'chart': {
        const max = Math.max.apply(null, b.bars.map(x => x.value).concat([100]));
        return card(b.title, `<div class="aip-chart">
          ${b.bars.map(x => `
            <div class="aip-chart__col">
              <span class="aip-chart__val">${x.value}%</span>
              <span class="aip-chart__bar" style="height:${Math.round((x.value / max) * 100)}%"></span>
              <span class="aip-chart__label">${esc(x.label)}</span>
            </div>`).join('')}
        </div>`);
      }

      default: return '';
    }
  }

  const card = (title, inner) => `<div class="aip-block">
      <p class="aip-block__title">${esc(title)}</p>${inner}
    </div>`;

  /* ---- The thinking card -------------------------------------------------
     Its own state per message, because two turns can be on screen and only the
     newest is running. `shown` is how many steps have ticked in. */
  function thinkingHtml(m) {
    const totalSec = Math.max(1, Math.round(m.totalMs / 1000));
    if (m.collapsed) {
      return `<button class="aip-think aip-think--done" type="button" data-aip-expand="${m.id}">
          <span class="aip-think__spark">${I.sparkle}</span>
          <span class="aip-think__label">${m.steps.length} Tasks Completed</span>
          <span class="aip-think__time">Took ${totalSec} Sec</span>
          ${I.chevDown}
        </button>`;
    }
    return `<div class="aip-think">
        <div class="aip-think__head">
          <span class="aip-think__spark${m.done ? '' : ' is-live'}">${I.sparkle}</span>
          ${m.done
            ? `<span class="aip-think__label">${m.steps.length} Tasks Completed</span>`
            : `<span class="aip-think__label aip-think__label--live">Super Agent is working…</span>`}
          <span class="aip-think__time">${m.done ? `Took ${totalSec} Sec` : `${m.elapsed}s`}</span>
          ${m.done ? `<button class="aip-think__toggle" type="button" data-aip-collapse="${m.id}"
                        aria-label="Collapse">${I.chevUp}</button>` : ''}
        </div>
        <p class="aip-think__agent">${I.sparkle}${esc(m.agentName)}</p>
        <div class="aip-think__steps">
          ${m.steps.slice(0, m.shown).map((s, i) => {
            const live = i === m.shown - 1 && !m.done;
            return `<div class="aip-step${live ? ' is-live' : ''}">
                <span class="aip-step__mark">${live
                  ? '<span class="aip-dots"><i></i><i></i><i></i></span>'
                  : I.check}</span>
                <span class="aip-step__text">${esc(s)}</span>
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  /* ---- Render ------------------------------------------------------------- */
  function shellHtml() {
    return `
      <div class="aip__head">
        <div class="aip__head-left">
          <button class="aip__icon aip__icon--flush" type="button" data-aip-close
                  aria-label="Collapse assistant">${I.collapse}</button>
          <button class="aip__icon" type="button" data-aip-reset aria-label="New chat">${I.newChat}</button>
        </div>
        <div class="aip__head-right">
          <button class="aip__icon" type="button" data-aip-noop aria-label="History">${I.history}</button>
          <button class="aip__icon" type="button" data-aip-close aria-label="Close assistant">${I.close}</button>
        </div>
      </div>
      <div class="aip__scroll" data-aip-scroll>
        <span class="aip__glow" aria-hidden="true"></span>
        <div class="aip__thread" data-aip-thread></div>
      </div>
      <div class="aip__composer">
        <div class="aip__field">
          <textarea class="aip__input" rows="1" data-aip-input
                    placeholder="Ask me Anything!"></textarea>
          <button class="aip__icon aip__icon--send" type="button" data-aip-submit
                  aria-label="Send">${I.send}</button>
          <button class="aip__icon" type="button" data-aip-noop aria-label="Voice">${I.mic}</button>
        </div>
      </div>`;
  }

  function threadHtml() {
    return state.messages.map(m => {
      if (m.role === 'user') {
        return `<div class="aip-user">${esc(m.text)}</div>`;
      }
      if (m.role === 'thinking') { return thinkingHtml(m); }
      return `<div class="aip-turn">${m.blocks.map(blockHtml).join('')}</div>`;
    }).join('');
  }

  function render() {
    if (!dom) { return; }
    dom.thread.innerHTML = threadHtml();
  }

  function scrollToEnd() {
    if (!dom) { return; }
    dom.scroll.scrollTo({ top: dom.scroll.scrollHeight, behavior: 'smooth' });
  }

  /* ---- Turn-taking -------------------------------------------------------- */
  function send(raw, opts) {
    const text = String(raw || '').trim();
    if (!text || state.busy) { return; }
    const silent = !!(opts && opts.silent);
    const turn = planResponse(text);
    const think = {
      id: ++state.seq, role: 'thinking', agentName: turn.agentName,
      steps: turn.steps, totalMs: turn.thinkingMs,
      shown: 0, elapsed: 0, done: false, collapsed: false,
    };
    if (!silent) { state.messages.push({ id: ++state.seq, role: 'user', text }); }
    state.messages.push(think);
    state.busy = true;
    if (dom) { dom.input.value = ''; syncSubmit(); }
    render();
    scrollToEnd();

    /* Steps tick in on the reference's cadence — `totalMs / steps`, floored at
       400ms so a two-step turn does not flash past unread. */
    const perStep = Math.max(400, Math.floor(turn.thinkingMs / turn.steps.length));
    turn.steps.forEach((_, i) => {
      timers.push(setTimeout(() => {
        think.shown = i + 1;
        if (i === turn.steps.length - 1) {
          think.done = true;
          timers.push(setTimeout(() => { think.collapsed = true; render(); }, 900));
        }
        render();
        scrollToEnd();
      }, (i + 1) * perStep));
    });

    const tick = setInterval(() => {
      if (think.done) { clearInterval(tick); return; }
      think.elapsed += 1;
      render();
    }, 1000);

    timers.push(setTimeout(() => {
      /* Every `picks` block gets an action id, its callback parked where the
         click handler can find it, and everything ticked. Done here rather than
         in the provider so a provider only has to describe the block. */
      (turn.blocks || []).forEach(b => {
        if (b.kind !== 'picks') { return; }
        b.actionId = 'act' + (++state.seq);
        state.actions[b.actionId] = b;
        state.picked[b.actionId] = new Set(b.items.map(i => i.id));
      });
      state.messages.push({ id: ++state.seq, role: 'assistant', blocks: turn.blocks });
      state.busy = false;
      render();
      scrollToEnd();
      syncSubmit();
    }, turn.thinkingMs + 250));
  }

  function syncSubmit() {
    if (!dom) { return; }
    dom.submit.disabled = state.busy || !dom.input.value.trim();
    dom.input.disabled = state.busy;
  }

  function reset() {
    clearTimers();
    state.messages = [{ id: ++state.seq, role: 'assistant', blocks: GREETING.blocks }];
    state.busy = false;
    render();
    if (dom) { dom.scroll.scrollTop = 0; syncSubmit(); }
  }

  /* ---- Mount and dock ---------------------------------------------------- */
  function mount() {
    if (dom) { return; }
    const el = document.createElement('aside');
    el.className = 'aip';
    el.id = 'lmsAiPanel';
    el.setAttribute('aria-label', 'Assistant');
    el.innerHTML = shellHtml();
    document.body.appendChild(el);

    dom = {
      root: el,
      thread: el.querySelector('[data-aip-thread]'),
      scroll: el.querySelector('[data-aip-scroll]'),
      input: el.querySelector('[data-aip-input]'),
      submit: el.querySelector('[data-aip-submit]'),
    };

    el.addEventListener('click', e => {
      /* Every hook this handler answers for has to be in this list, or the
         early return below swallows the click before its branch is reached —
         which is exactly what happened when `accept` and `dismiss` were added
         with handlers and not with selectors: the count updated, the button
         looked live, and pressing it did nothing at all. */
      const t = e.target.closest([
        '[data-aip-send]', '[data-aip-close]', '[data-aip-reset]', '[data-aip-submit]',
        '[data-aip-collapse]', '[data-aip-expand]', '[data-aip-noop]',
        '[data-aip-accept]', '[data-aip-dismiss]',
      ].join(','));
      if (!t) { return; }
      if (t.hasAttribute('data-aip-close')) { close(); return; }
      if (t.hasAttribute('data-aip-reset')) { reset(); return; }
      if (t.hasAttribute('data-aip-submit')) { send(dom.input.value); return; }
      if (t.hasAttribute('data-aip-send')) { send(t.getAttribute('data-aip-send')); return; }
      if (t.hasAttribute('data-aip-accept')) {
        const aid = t.getAttribute('data-aip-accept');
        const block = state.actions[aid];
        const sel = state.picked[aid];
        if (!block || !sel || !sel.size) { return; }
        /* Order matters: the block is marked done BEFORE the host's callback
           runs, so a host that re-renders the page (all of them do) cannot land
           back here and add the same questions twice. */
        const chosen = block.items.filter(i => sel.has(i.id));
        state.doneActions[aid] = (block.doneLabel || 'Added') + ' — ' + chosen.length +
          (chosen.length === 1 ? ' item' : ' items');
        render();
        if (typeof block.onAccept === 'function') { block.onAccept(chosen.map(i => i.id), chosen); }
        return;
      }
      if (t.hasAttribute('data-aip-dismiss')) {
        const aid = t.getAttribute('data-aip-dismiss');
        state.doneActions[aid] = 'Dismissed';
        render();
        return;
      }
      if (t.hasAttribute('data-aip-collapse') || t.hasAttribute('data-aip-expand')) {
        const id = +(t.getAttribute('data-aip-collapse') || t.getAttribute('data-aip-expand'));
        const m = state.messages.find(x => x.id === id);
        if (m) { m.collapsed = t.hasAttribute('data-aip-collapse'); render(); }
        return;
      }
      /* History and voice are in the reference's header and are not built. They
         say so rather than doing nothing, which is the same contract the unbuilt
         nav links keep. */
      if (t.hasAttribute('data-aip-noop') && window.LMSToast) {
        LMSToast.show('Not built yet — the panel is the surface; history and voice come with the real thing.');
      }
    });

    /* `change`, not the delegated click: clicking a `<label>` fires a click on
       the label AND a synthesised one on the input, so toggling from the click
       handler flipped twice and appeared to do nothing. */
    el.addEventListener('change', e => {
      const cb = e.target.closest('[data-aip-pick]');
      if (!cb) { return; }
      const aid = cb.getAttribute('data-aip-pick');
      const id = cb.getAttribute('data-aip-item');
      const sel = state.picked[aid];
      if (!sel) { return; }
      if (cb.checked) { sel.add(id); } else { sel.delete(id); }
      render();
    });

    dom.input.addEventListener('input', syncSubmit);
    dom.input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(dom.input.value); }
    });

    reset();
  }

  function open() {
    mount();
    state.open = true;
    /* The page REFLOWS rather than being covered: the root carries the width as
       a variable so anything that docks right — `.overlay-panel`, and any future
       right-anchored thing — can sit beside the panel instead of under it. */
    document.documentElement.classList.add('lms-ai-open');
    dom.root.classList.add('is-open');
    document.querySelectorAll('[data-ai-toggle]').forEach(b => b.setAttribute('aria-expanded', 'true'));
    setTimeout(() => { if (dom) { dom.input.focus(); } }, 120);
  }

  function close() {
    if (!dom) { return; }
    state.open = false;
    document.documentElement.classList.remove('lms-ai-open');
    dom.root.classList.remove('is-open');
    document.querySelectorAll('[data-ai-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }

  const toggle = () => (state.open ? close() : open());
  const isOpen = () => state.open;

  /* The header star, on every page. Delegated from `document` so it works
     whether the header is static markup or rendered later. */
  document.addEventListener('click', e => {
    if (e.target.closest('[data-ai-toggle]')) { e.preventDefault(); toggle(); }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.open && !document.querySelector('.cf-modal.is-open, .overlay-panel.is-open')) {
      close();
    }
  });

  /* `ask` is what a page's own button calls: open, then run a prompt as though
     the admin had typed it. `opts.silent` sends the turn WITHOUT the user bubble
     — for a button whose label is not a sentence anybody said. */
  function ask(text, opts) {
    open();
    send(text, opts);
  }

  /* `say` posts a turn the admin did not ask for — no user bubble, no thinking
     card, no delay (2026-09-28). `ask` cannot do this: it runs the prompt through
     the providers, and what a host wants here is to REPORT, not to be answered.
     `CRS-03`'s create-with-AI flow uses it to close the conversation after it has
     built the course, because a toast is gone in four seconds and this is the
     last line of something the admin has been talking to. */
  function say(turn) {
    if (!turn || !turn.blocks) { return; }
    open();
    (turn.blocks || []).forEach(b => {
      if (b.kind !== 'picks') { return; }
      b.actionId = 'act' + (++state.seq);
      state.actions[b.actionId] = b;
      state.picked[b.actionId] = new Set(b.items.map(i => i.id));
    });
    state.messages.push({ id: ++state.seq, role: 'assistant', blocks: turn.blocks });
    render();
    scrollToEnd();
  }

  return { open, close, toggle, isOpen, ask, say, reset, register };
})();
