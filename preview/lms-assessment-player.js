/* =============================================================================
   DOM-93 · Assessment player — shared
   -----------------------------------------------------------------------------
   Renders an assessment the way a learner sits it, and scores it. Built as a
   standalone module BEFORE the builder exists, because `CRS-02` needs exactly
   this when an admin imports a seeded assessment into a course — the preview is
   the reusable part, the builder is not.

   Two independent dimensions, both read off the assessment record:

     questionDisplay : 'all_at_once' | 'one_per_page'
     feedbackTiming  : 'at_end'      | 'per_question'

   All four combinations are real products:
     one_per_page + at_end       — the proctored exam
     one_per_page + per_question — a coached knowledge check
     all_at_once  + at_end       — a competency test you can review before submitting
     all_at_once  + per_question — an induction quiz that confirms as you go

   🚩 Neither field exists in LMS Data/schema.sql. `feedback_policy` there says
   *what* to reveal, never *when*, and there is no display column at all. Owner
   call 2026-08-20; raised as master reference §12.19.

   Scoring is honest about what it cannot do: a `short_answer` question has no
   machine-checkable answer, so it is excluded from the automatic score and
   reported as awaiting manual grading (`ASM-03`'s job). A result that silently
   marked those wrong would be worse than one that says it does not know.

   Usage:
     LMSAssessmentPlayer.mount(container, assessment, {
       onExit: () => { … },        // Submit / Close on the result screen
       context: 'preview',         // 'preview' | 'course'
     });

   Nothing here reads the page it is mounted in, and nothing writes an attempt —
   this is a preview, and it says so.
   ============================================================================= */

window.LMSAssessmentPlayer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The stem is rich text as of 2026-11-03 (`ASM-02.C` authors it in a `.cb-rte`).
     An HTML value renders as markup; a legacy plain-text stem is escaped and its
     newlines become `<br>`, so older seeds read exactly as before. The same
     migrate-on-read `stemHtml` does in the authoring host. */
  const stemMarkup = q => {
    const raw = String((q && q.stem) || '');
    if (!raw) { return ''; }
    if (/<[a-z][\s\S]*>/i.test(raw)) { return raw; }
    return esc(raw).replace(/\n/g, '<br>');
  };
  /* The review list is a one-line label per question, so it takes the stem as
     plain text — block markup (a list, a divider) would break the row. */
  const stemPlain = q => {
    const raw = String((q && q.stem) || '');
    if (!raw || !/<[a-z][\s\S]*>/i.test(raw)) { return esc(raw.trim()); }
    const d = document.createElement('div');
    d.innerHTML = raw;
    return esc((d.textContent || '').replace(/\s+/g, ' ').trim());
  };

  /* `scenario` is kept ONLY so seeded records that still carry it render. It is
     not a type any more (owner call 2026-09-04) — see §12.70. It was always a
     multiple choice with a longer stem, and it reads as one here. */
  const QTYPE_LABEL = {
    mcq: 'Single choice', multi_select: 'Multi choice', true_false: 'True / false',
    matching: 'Matching', ordering: 'Ordering', short_answer: 'Short answer',
    fill_blank: 'Fill in the blank', file_upload: 'File upload',
    scenario: 'Single choice',
  };

  const ICON = {
    tick: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12 9 17 20 6"/></svg>',
    cross: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    hand: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 11V6a2 2 0 1 1 4 0v5"/><path d="M8 11V8a2 2 0 1 1 4 0v3"/><path d="M16 11V9a2 2 0 1 1 4 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7v-3a2 2 0 1 1 4 0"/></svg>',
    clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    shield: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>',
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05 12.25 20.2a5.5 5.5 0 0 1-7.78-7.78l8.49-8.49a3.67 3.67 0 1 1 5.19 5.19l-8.5 8.49a1.83 1.83 0 1 1-2.59-2.59l7.78-7.78"/></svg>',
    list: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    /* HOW MANY GOES. The suite's `line-arrow-rotate-right-2` — the same drawing
       `GLB-45`'s reset and every revert in the product use — because *again* is
       one idea and it gets one mark. 14px and stroke 1.7, matching `clock` and
       `shield` beside it: this set exists so an `.ap-fact` glyph is never drawn
       twice at two weights. Added 2026-11-05 for `ASM-02.C`'s attempts fact. */
    repeat: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  };


  /* Inline SVG, not an image file: a component that gets reconstructed on the
     Claude Design canvas has to carry its own art, and every colour here is an
     SDS token so it follows the theme instead of fighting it. The motif is the
     thing being previewed — answer rows, one chosen, and a verified tick. */
  const HERO = `
    <svg class="ap-hero" viewBox="0 0 240 132" role="img" aria-label="" focusable="false">
      <defs>
        <linearGradient id="apHeroSheet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--sds-bg-neutralWhite-default)"/>
          <stop offset="1" stop-color="var(--sds-bg-neutralGrey-light1)"/>
        </linearGradient>
      </defs>

      <!-- soft ground -->
      <ellipse cx="120" cy="120" rx="86" ry="9" fill="var(--sds-bg-neutralBlue-light1)"/>

      <!-- back card, offset, to give the stack depth -->
      <rect x="52" y="16" width="140" height="88" rx="10"
            fill="var(--sds-bg-neutralBlue-light1)"/>

      <!-- front sheet -->
      <rect x="42" y="24" width="140" height="88" rx="10" fill="url(#apHeroSheet)"
            stroke="var(--sds-border-neutralGrey-light2)"/>

      <!-- question line -->
      <rect x="58" y="38" width="80" height="6" rx="3" fill="var(--sds-border-neutralGrey-default)"/>
      <rect x="58" y="49" width="52" height="5" rx="2.5" fill="var(--sds-bg-neutralGrey-light2)"/>

      <!-- answer rows; the second is the chosen one -->
      <rect x="58" y="64" width="108" height="13" rx="4"
            fill="var(--sds-bg-neutralWhite-default)" stroke="var(--sds-border-neutralGrey-light2)"/>
      <rect x="58" y="82" width="108" height="13" rx="4"
            fill="var(--sds-bg-neutralBlue-light1)" stroke="var(--sds-border-neutralBlue-active)"/>
      <circle cx="66" cy="88.5" r="3.4" fill="var(--sds-bg-neutralBlue-active)"/>
      <rect x="75" y="86" width="60" height="5" rx="2.5" fill="var(--sds-border-neutralBlue-active)" opacity=".45"/>
      <rect x="75" y="68" width="46" height="5" rx="2.5" fill="var(--sds-bg-neutralGrey-light2)"/>
      <circle cx="66" cy="70.5" r="3.4" fill="none" stroke="var(--sds-border-neutralGrey-default)"/>

      <!-- verified tick, the thing an assessment actually produces -->
      <circle cx="178" cy="98" r="17" fill="var(--sds-bg-feedback-successHigh)"/>
      <path d="M170 98.5l5.5 5.5L187 92" fill="none" stroke="var(--sds-bg-neutralWhite-default)"
            stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

  let host = null;
  let asm = null;
  let opts = {};
  /* phase: 'intro' → 'taking' → 'result'. Intro exists because an admin opening a
     preview wants to read the question set before deciding to sit it. */
  let st = null;

  function freshState() {
    return {
      phase: 'intro',
      index: 0,
      /* questionId → answer. Shape depends on type: a string for mcq/scenario, an
         array for multi_select, a boolean for true_false, a {left: right} map for
         matching, a string for short_answer. */
      answers: {},
      /* Questions whose feedback has been revealed. Only used when
         feedbackTiming === 'per_question'. */
      revealed: new Set(),
      attempt: 1,
    };
  }

  const questions = () => (asm.items || []).filter(q => q.kind === 'question');
  const perQuestion = () => asm.feedbackTiming === 'per_question';
  const onePerPage = () => asm.questionDisplay === 'one_per_page';
  const autoGradable = q => !q.manualGrade;

  /* ---- Scoring ------------------------------------------------------------ */

  function isCorrect(q, given) {
    if (q.manualGrade) { return null; }          // not machine-checkable
    if (given === undefined || given === null || given === '') { return false; }

    switch (q.questionType) {
      case 'true_false':
        return given === q.correct;
      /* Case- and whitespace-insensitive, and any one of the accepted answers
         counts. Nothing cleverer: an author who wants "10 lakh" as well as
         "1000000" adds it to the list, which is honest about what is matched. */
      case 'fill_blank': {
        const norm = v => String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
        return (q.accepted || []).some(a => norm(a) && norm(a) === norm(given));
      }
      case 'multi_select': {
        const want = [...(q.correct || [])].sort().join(',');
        const got = [...(given || [])].sort().join(',');
        return want === got;
      }
      case 'matching':
        // Every pair has to be right; a partially correct match is not a pass.
        return (q.pairs || []).every(p => (given || {})[p.left] === p.right);
      case 'ordering': {
        // The whole sequence must match the authored order — no partial credit,
        // the same all-or-nothing rule matching takes. `given` is the learner's
        // id array; `q.options` order is the correct one.
        const want = (q.options || []).map(o => o.id);
        return Array.isArray(given) && given.length === want.length
          && want.every((id, i) => given[i] === id);
      }
      default:
        return given === q.correct;
    }
  }

  function score() {
    const qs = questions();
    const auto = qs.filter(autoGradable);
    const manual = qs.filter(q => !autoGradable(q));
    let earned = 0, possible = 0;
    auto.forEach(q => {
      possible += q.points;
      if (isCorrect(q, st.answers[q.id])) { earned += q.points; }
    });
    const pct = possible ? Math.round((earned / possible) * 1000) / 10 : null;
    return {
      earned, possible, pct,
      correctCount: auto.filter(q => isCorrect(q, st.answers[q.id])).length,
      autoCount: auto.length,
      manualCount: manual.length,
      manualPoints: manual.reduce((n, q) => n + q.points, 0),
      /* Pass/fail is provisional while anything awaits manual grading — a 70%
         auto score on an exam with 5 unmarked points is not yet a pass. */
      passed: pct != null && pct >= asm.passingScore,
      provisional: manual.length > 0,
    };
  }

  const answered = q => {
    const a = st.answers[q.id];
    if (a === undefined || a === null) { return false; }
    if (Array.isArray(a)) { return a.length > 0; }
    if (typeof a === 'object') { return Object.keys(a).length === (q.pairs || []).length; }
    if (typeof a === 'string') { return a.trim() !== ''; }
    return true;
  };
  const allAnswered = () => questions().every(answered);

  /* ---- Render ------------------------------------------------------------- */

  function render() {
    if (!host) { return; }
    host.innerHTML =
      st.phase === 'intro'  ? introHtml()
      : st.phase === 'result' ? resultHtml()
      : takingHtml();
    /* Restore the caret and scroll position nobody expects to lose: a re-render
       on every keystroke would otherwise fight a short-answer box. */
    const focusId = host.dataset.refocus;
    if (focusId) {
      const el = host.querySelector(`[data-answer="${focusId}"]`);
      if (el) { el.focus(); if (el.setSelectionRange) { const n = el.value.length; el.setSelectionRange(n, n); } }
      delete host.dataset.refocus;
    }
  }

  /* The admin's instructions. Since 2026-11-03 `ASM-02.B` writes this as HTML (a
     rich-text field), so it is rendered as-is. A record written before that is
     plain text with newlines — shown as bullets, the shape it had when it was
     authored that way. The tag test is `instructionsHtml`'s, mirrored here. */
  function introInstructionsHtml() {
    const raw = String(asm.instructions || '');
    if (!raw.trim()) { return ''; }
    if (/<[a-z][\s\S]*>/i.test(raw)) {
      return `<div class="ap-delivery ap-delivery--rich">${raw}</div>`;
    }
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    return lines.length
      ? `<ul class="ap-delivery">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`
      : '';
  }

  function introHtml() {
    const qs = questions();
    if (!qs.length) {
      return `<div class="ap-centre">
          <div class="ap-empty">
            <strong>No questions yet</strong>
            This assessment has nothing to preview. Add questions before publishing it.
          </div>
        </div>`;
    }

    const facts = [
      [ICON.list, `${qs.length} question${qs.length === 1 ? '' : 's'}`],
      [ICON.clock, asm.timeLimitMinutes ? `${asm.timeLimitMinutes} min` : 'No time limit'],
      [ICON.shield, `${asm.passingScore}% to pass`],
    ];

    /* A start screen, not a form. One line telling you what you are about to sit,
       the three numbers that matter, and how it will behave — then the button is
       in the box's own footer, where every other action lives. */
    return `
      <div class="ap-centre">
        <div class="ap-intro">
          ${HERO}
          ${/* WHOSE SCREEN IS THIS. `context: 'course'` is a LEARNER sitting the
               assessment inside `CRS-08`, where the attempt is scored and the
               result decides whether the lesson completes — calling that a
               preview would be the product lying about what is at stake. The
               default stays the admin's preview, which records nothing. */''}
          <p class="ap-eyebrow">${opts.context === 'course' ? 'Assessment' : 'Assessment preview'}</p>
          <h3 class="ap-intro__title">${esc(asm.title)}</h3>
          ${/* THE DESCRIPTION (owner-reported 2026-09-09: *"this preview does not
               have the description"*). It is the one line the admin writes FOR
               this screen — `ASM-02.B`'s overview shows it directly under the
               title — and it was the only thing on that overview the preview did
               not render. Omitted when empty rather than printed as a blank
               line. */''}
          ${asm.description ? `<p class="ap-intro__lead">${esc(asm.description)}</p>` : ''}
          <div class="ap-facts">
            ${facts.map(([ico, text]) => `<span class="ap-fact">${ico}${esc(text)}</span>`).join('')}
          </div>

          ${/* THE ADMIN'S INSTRUCTIONS, not the delivery rules (owner call
               2026-09-09: *"the bullet points below should be the instructions
               the user adds in overview... we need not show the settings details
               in these bullet points"*).
               ---------------------------------------------------------------
               What was here described how the assessment BEHAVES — one question
               at a time, feedback at the end, how many attempts — derived from
               Settings. Three of the four numbers a learner needs are already in
               the fact row above, and the rest is the product explaining its own
               configuration on the screen where someone is about to start.
               `state.instructions` is what the admin wrote to be read here.

               🚩 It also carried a real defect: the last line read "2 attempts,
               scored on the ." whenever `attemptScoring` was empty — a sentence
               built around a value nothing guarantees. Gone with the list.

               Lines, because `ASM-02.B` now edits this field as lines. A record
               written before that is one paragraph and renders as one bullet,
               which is correct rather than merely tolerable. */''}
          ${introInstructionsHtml()}

          <!-- The action sits with the text that explains it, not in the box's
               footer — on a start screen the footer is a long way from the reason
               you would press it. The footer is hidden for this phase. -->
          <div class="ap-intro__go">
            <button class="cf-btn cf-btn--primary cf-btn--lg" data-ap="start">Take the assessment</button>
            <span class="ap-intro__note">${opts.context === 'course'
              ? 'Your score is kept against this course.'
              : 'Nothing is recorded — this is a preview.'}</span>
          </div>
        </div>
      </div>`;
  }

  function takingHtml() {
    const qs = questions();
    const shown = onePerPage() ? [qs[st.index]] : qs;
    const done = onePerPage() ? st.index + 1 : qs.filter(answered).length;
    const label = onePerPage()
      ? `${st.index + 1} of ${qs.length}`
      : `${qs.filter(answered).length} of ${qs.length} answered`;

    return `
      <div class="ap-rail">
        <div class="ap-rail__bar"><span style="width:${(done / qs.length) * 100}%"></span></div>
        <span class="ap-rail__label">${label}</span>
      </div>
      <div class="ap-centre">
        <div class="ap-questions${onePerPage() ? ' ap-questions--single' : ''}">
          ${shown.map(q => questionHtml(q, qs.indexOf(q) + 1)).join('')}
        </div>
      </div>`;
  }

  function questionHtml(q, number) {
    const given = st.answers[q.id];
    const revealed = perQuestion() && st.revealed.has(q.id);
    const correct = revealed ? isCorrect(q, given) : null;

    return `
      <section class="ap-q${revealed ? ' is-revealed' : ''}" data-q="${esc(q.id)}">
        <p class="ap-q__num"><span>${number}</span>${arrowSvg()}</p>
        <h4 class="ap-q__stem">${stemMarkup(q)}</h4>
        <p class="ap-q__meta">
          <span class="ap-chip">${esc(QTYPE_LABEL[q.questionType] || q.questionType)}</span>
          <span class="ap-q__pts">${q.points} point${q.points === 1 ? '' : 's'}</span>
          ${q.questionType === 'multi_select' ? '<span class="ap-q__hint">Choose all that apply</span>' : ''}
        </p>

        <div class="ap-q__body">${inputHtml(q, given, revealed)}</div>

        ${revealed ? feedbackHtml(q, correct) : ''}
        ${revealed || !perQuestion() ? '' : `
          <div class="ap-q__foot">
            <button class="cf-btn cf-btn--secondary" data-check="${esc(q.id)}"
                    ${answered(q) ? '' : 'disabled'}>Check answer</button>
            <span class="ap-q__hint"${answered(q) ? ' hidden' : ''}>Answer to continue</span>
          </div>`}
      </section>`;
  }

  const arrowSvg = () =>
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>';

  /* A, B, C … beside each option, the way a form that expects keyboard use marks
     them. It also gives the reveal states something to colour that is not the text. */
  const KEYS = 'ABCDEFGH';

  /* Ordering — the learner's starting arrangement. Stable (sorted by text), never
     random: `Math.random` is unavailable in this project's scripts and a fixed
     order is what keeps the preview reviewable, the same reason matching sorts its
     options. Almost never the authored order, which is the point. */
  function initialOrder(q) {
    return (q.options || []).slice()
      .sort((a, b) => String(a.text).localeCompare(String(b.text)) || String(a.id).localeCompare(String(b.id)))
      .map(o => o.id);
  }
  const ORDER_UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  const ORDER_DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>';
  /* The arranged list, reused by `inputHtml` and patched in place by the move
     handler so a reorder does not redraw the whole player. When locked, each row
     is marked right or wrong against the position it should hold. */
  function orderListHtml(q, order, locked) {
    const byId = new Map((q.options || []).map(o => [o.id, o.text]));
    const want = (q.options || []).map(o => o.id);
    return `<ol class="ap-order" data-order-list="${esc(q.id)}">
      ${order.map((oid, i) => `
        <li class="ap-order__item${locked ? (want[i] === oid ? ' is-correct' : ' is-wrong') : ''}">
          <span class="ap-order__pos">${i + 1}</span>
          <span class="ap-order__text">${esc(byId.get(oid) || oid)}</span>
          ${locked ? '' : `<span class="ap-order__moves">
            <button class="ap-order__move" type="button" data-order-move="up"
                    data-answer="${esc(q.id)}" data-oid="${esc(oid)}"
                    aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${ORDER_UP}</button>
            <button class="ap-order__move" type="button" data-order-move="down"
                    data-answer="${esc(q.id)}" data-oid="${esc(oid)}"
                    aria-label="Move down" ${i === order.length - 1 ? 'disabled' : ''}>${ORDER_DOWN}</button>
          </span>`}
        </li>`).join('')}
    </ol>`;
  }

  function inputHtml(q, given, locked) {
    const dis = locked ? 'disabled' : '';

    if (q.questionType === 'true_false') {
      return `<div class="ap-options">
        ${[[true, 'True'], [false, 'False']].map(([v, label], i) => `
          <label class="ap-option${given === v ? ' is-picked' : ''}${
            locked ? (q.correct === v ? ' is-correct' : (given === v ? ' is-wrong' : '')) : ''}">
            <input type="radio" name="q-${esc(q.id)}" ${given === v ? 'checked' : ''} ${dis}
                   data-answer="${esc(q.id)}" data-value="${v}">
            <span class="ap-option__key">${KEYS[i]}</span>
            <span class="ap-option__text">${label}</span>
          </label>`).join('')}
      </div>`;
    }

    if (q.questionType === 'multi_select') {
      const set = new Set(given || []);
      return `<div class="ap-options">
        ${(q.options || []).map((o, i) => `
          <label class="ap-option${set.has(o.id) ? ' is-picked' : ''}${
            locked ? ((q.correct || []).includes(o.id) ? ' is-correct' : (set.has(o.id) ? ' is-wrong' : '')) : ''}">
            <input type="checkbox" ${set.has(o.id) ? 'checked' : ''} ${dis}
                   data-answer="${esc(q.id)}" data-value="${esc(o.id)}">
            <span class="ap-option__key">${KEYS[i]}</span>
            <span class="ap-option__text">${esc(o.text)}</span>
          </label>`).join('')}
      </div>`;
    }

    if (q.questionType === 'matching') {
      /* Every right-hand value is offered against every left-hand item. Sorted,
         not shuffled: `Math.random()` is unavailable in this project's scripts and
         a stable order is also what makes the preview reviewable. */
      const rights = (q.pairs || []).map(p => p.right).slice().sort();
      const map = given || {};
      return `<div class="ap-match">
        ${(q.pairs || []).map(p => `
          <div class="ap-match__row${locked ? (map[p.left] === p.right ? ' is-correct' : ' is-wrong') : ''}">
            <span class="ap-match__left">${esc(p.left)}</span>
            <select class="ap-select" data-answer="${esc(q.id)}" data-left="${esc(p.left)}" ${dis}>
              <option value="">Choose…</option>
              ${rights.map(r => `<option value="${esc(r)}" ${map[p.left] === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
            </select>
            ${locked && map[p.left] !== p.right
              ? `<span class="ap-match__answer">${esc(p.right)}</span>` : ''}
          </div>`).join('')}
      </div>`;
    }

    if (q.questionType === 'ordering') {
      /* The learner arranges the options into the right sequence with up/down.
         Starting order is STABLE, not random (`Math.random` is unavailable here and
         a fixed order keeps the preview reviewable): the options sorted by text,
         which is almost never the authored order. `given` holds the arrangement
         once they move anything. */
      const order = Array.isArray(given) && given.length === (q.options || []).length
        ? given : initialOrder(q);
      return orderListHtml(q, order, locked);
    }

    if (q.questionType === 'short_answer') {
      return `<textarea class="ap-textarea" rows="4" ${dis}
                data-answer="${esc(q.id)}"
                placeholder="Type your answer…">${esc(given || '')}</textarea>
        <p class="ap-q__hint">${ICON.hand} Graded by a person, not automatically — it does not count towards the score below.</p>`;
    }

    /* Fill in the blank. One line, not a textarea: the answer is a word or a
       phrase, and a four-row box asks for a paragraph. Scored automatically
       against the accepted list — which is what separates it from short answer,
       where there is no key and a person marks it. */
    if (q.questionType === 'fill_blank') {
      const right = locked && isCorrect(q, given);
      return `<input class="sds-input ap-blank${locked ? (right ? ' is-correct' : ' is-wrong') : ''}"
                 type="text" ${dis} data-answer="${esc(q.id)}"
                 value="${esc(given || '')}" placeholder="Type the missing word or phrase…">
        ${locked && !right && (q.accepted || []).length
          ? `<p class="ap-q__hint">Accepted: ${(q.accepted || []).map(esc).join(' · ')}</p>`
          : ''}`;
    }

    /* File upload. The learner attaches something and a person marks it, so this
       is `manualGrade` for the same reason short answer is. The preview does not
       take the file anywhere — nothing here writes an attempt — and it says so
       rather than pretending to upload. */
    if (q.questionType === 'file_upload') {
      return `<label class="ap-upload${given ? ' is-filled' : ''}">
          <input type="file" class="sds-sr-only" ${dis} data-answer="${esc(q.id)}">
          <span class="ap-upload__icon">${ICON.clip}</span>
          <span class="ap-upload__text">${given
            ? esc(given)
            : `Choose a file${q.acceptHint ? ` — ${esc(q.acceptHint)}` : ''}`}</span>
        </label>
        <p class="ap-q__hint">${ICON.hand} Graded by a person, not automatically — it does not count towards the score below.</p>`;
    }

    // mcq — and `scenario`, which is the same question with a longer stem
    return `<div class="ap-options">
      ${(q.options || []).map((o, i) => `
        <label class="ap-option${given === o.id ? ' is-picked' : ''}${
          locked ? (q.correct === o.id ? ' is-correct' : (given === o.id ? ' is-wrong' : '')) : ''}">
          <input type="radio" name="q-${esc(q.id)}" ${given === o.id ? 'checked' : ''} ${dis}
                 data-answer="${esc(q.id)}" data-value="${esc(o.id)}">
          <span class="ap-option__key">${KEYS[i]}</span>
          <span class="ap-option__text">${esc(o.text)}</span>
        </label>`).join('')}
    </div>`;
  }

  function feedbackHtml(q, correct) {
    if (q.manualGrade) {
      return `<div class="ap-fb ap-fb--manual">
          <span class="ap-fb__mark">${ICON.hand}</span>
          <div>
            <strong>Sent for marking</strong>
            ${q.modelAnswer ? `<p class="ap-fb__body">What a good answer covers: ${esc(q.modelAnswer)}</p>` : ''}
          </div>
        </div>`;
    }
    return `<div class="ap-fb ${correct ? 'ap-fb--right' : 'ap-fb--wrong'}">
        <span class="ap-fb__mark">${correct ? ICON.tick : ICON.cross}</span>
        <div>
          <strong>${correct ? 'Correct' : 'Not quite'}</strong>
          ${q.explanation ? `<p class="ap-fb__body">${esc(q.explanation)}</p>` : ''}
        </div>
      </div>`;
  }

  function resultHtml() {
    const s = score();
    const qs = questions();
    const tone = s.pct == null ? 'none' : s.passed ? 'pass' : 'fail';

    /* Two facts under the number, not four. The percentage already says how it
       went; points and the bar to clear are the only figures that add anything,
       and the correct-count was a third way of saying the same thing. */
    return `
      <div class="ap-centre"><div class="ap-result">
        <div class="ap-result__score ap-result__score--${tone}">
          <span class="ap-result__pct">${s.pct == null ? '—' : s.pct + '%'}</span>
          <span class="ap-result__verdict">${
            s.pct == null ? 'Awaiting marking' : s.passed ? 'Passed' : 'Not passed'}</span>
          <span class="ap-result__sub">${s.earned}/${s.possible} points · ${asm.passingScore}% needed</span>
        </div>

        ${s.provisional ? `
          <p class="ap-result__note">
            ${ICON.hand} ${s.manualCount} question${s.manualCount === 1 ? '' : 's'}
            ${s.manualCount === 1 ? 'needs' : 'need'} marking by a person — this score can only go up.
          </p>` : ''}

        <ol class="ap-review">
          ${qs.map((q, i) => {
            const given = st.answers[q.id];
            const ok = isCorrect(q, given);
            const mark = q.manualGrade ? 'manual' : ok ? 'right' : 'wrong';
            /* A question you got right needs no explanation — you already know.
               Only the ones that went wrong carry the detail, which is what keeps
               this list readable at ten questions instead of five. */
            const detail = q.manualGrade
              ? '<span class="ap-review__given">Sent for marking</span>'
              : ok ? ''
              : `<span class="ap-review__given">${givenLabel(q, given)}</span>
                 <span class="ap-review__right">${correctLabel(q)}</span>
                 ${q.explanation ? `<span class="ap-review__why">${esc(q.explanation)}</span>` : ''}`;
            return `<li class="ap-review__item ap-review__item--${mark}">
              <span class="ap-review__mark">${
                q.manualGrade ? ICON.hand : ok ? ICON.tick : ICON.cross}</span>
              <div class="ap-review__body">
                <span class="ap-review__stem">${i + 1}. ${stemPlain(q)}</span>
                ${detail}
              </div>
            </li>`;
          }).join('')}
        </ol>
      </div></div>`;
  }

  /* What the learner actually put, in words — the review is unreadable without it. */
  function givenLabel(q, given) {
    if (given === undefined || given === null || given === '' ||
        (Array.isArray(given) && !given.length)) {
      return '<em>Not answered</em>';
    }
    if (q.questionType === 'true_false') { return `You: ${given ? 'True' : 'False'}`; }
    if (q.questionType === 'short_answer' || q.questionType === 'fill_blank') {
      return `You: “${esc(String(given).slice(0, 120))}”`;
    }
    if (q.questionType === 'file_upload') { return `You: ${esc(String(given).slice(0, 120))}`; }
    if (q.questionType === 'matching') {
      const n = (q.pairs || []).filter(p => given[p.left] === p.right).length;
      return `You matched ${n} of ${(q.pairs || []).length}`;
    }
    if (q.questionType === 'ordering') {
      const byId = new Map((q.options || []).map(o => [o.id, o.text]));
      return 'You: ' + esc((given || []).map(id => byId.get(id) || id).join(' → '));
    }
    const byId = new Map((q.options || []).map(o => [o.id, o.text]));
    const list = Array.isArray(given) ? given : [given];
    return 'You: ' + esc(list.map(id => byId.get(id) || id).join(', '));
  }

  function correctLabel(q) {
    if (q.questionType === 'true_false') { return `Answer: ${q.correct ? 'True' : 'False'}`; }
    if (q.questionType === 'matching') { return 'Answer: retake to see the pairs'; }
    /* Ordering has no `correct` field — the options' own order is the answer. */
    if (q.questionType === 'ordering') {
      return 'Answer: ' + esc((q.options || []).map(o => o.text).join(' → '));
    }
    /* Fill in the blank has no `correct` — it has a list, and every entry in it
       is a right answer. Without this the review row read "Answer:" and then
       nothing, which is worse than no line at all. */
    if (q.questionType === 'fill_blank') {
      const list = (q.accepted || []).filter(a => String(a).trim());
      return list.length ? `Answer: ${esc(list.join(' · '))}` : 'Answer: none was set';
    }
    const byId = new Map((q.options || []).map(o => [o.id, o.text]));
    const list = Array.isArray(q.correct) ? q.correct : [q.correct];
    return 'Answer: ' + esc(list.map(id => byId.get(id) || id).join(', '));
  }

  /* ---- Footer — owned by the player, because what it offers depends on phase */

  function footerHtml() {
    const qs = questions();
    if (!qs.length) {
      return `<button class="cf-btn cf-btn--primary" data-ap="exit">Close</button>`;
    }
    // Intro carries its own button, inline with the copy — see introHtml.
    if (st.phase === 'intro') { return ''; }
    if (st.phase === 'result') {
      /* Retake and Submit, per the owner's spec. Submit is the learner-facing
         action; here it closes the preview and says plainly that no attempt was
         written, because pretending otherwise in an admin preview would be a lie
         about the learner's record. */
      return `<button class="cf-btn cf-btn--secondary" data-ap="retake">Retake</button>
              <button class="cf-btn cf-btn--primary" data-ap="submit">Submit</button>`;
    }

    // taking
    if (onePerPage()) {
      const last = st.index === qs.length - 1;
      const q = qs[st.index];
      const mustCheck = perQuestion() && !st.revealed.has(q.id);
      /* No counter here — the rail at the top of the box already carries it, and
         two of them in one frame is one too many. */
      return `
        <span class="ap-foot__note"></span>
        <button class="cf-btn cf-btn--tertiary" data-ap="back" ${st.index === 0 ? 'disabled' : ''}>Back</button>
        ${last
          ? `<button class="cf-btn cf-btn--primary" data-ap="finish"
                     ${mustCheck || !answered(q) ? 'disabled' : ''}>See result</button>`
          : `<button class="cf-btn cf-btn--primary" data-ap="next"
                     ${mustCheck || !answered(q) ? 'disabled' : ''}>Next</button>`}`;
    }
    return `<span class="ap-foot__note">${allAnswered() ? '' : 'Answer every question to submit'}</span>
            <button class="cf-btn cf-btn--primary" data-ap="finish"
                    ${allAnswered() ? '' : 'disabled'}>Submit answers</button>`;
  }

  function renderFooter() {
    const foot = opts.footer && document.getElementById(opts.footer);
    if (!foot) { return; }
    const html = footerHtml();
    foot.innerHTML = html;
    // An empty action bar is still a 57px band with a border. Hide it.
    foot.hidden = !html;
  }

  /* The rail is drawn once by `takingHtml` and answering does not re-render, so
     in all-at-once mode it sat at "0 of N answered" through the whole attempt
     while the footer beside it correctly ungated Submit. Two counters of the
     same thing disagreeing reads as a broken page, so the rail redraws wherever
     the footer does. Only these two nodes change — the questions are left alone,
     which is the point of not re-rendering. */
  function renderRail() {
    if (!host) { return; }
    const bar = host.querySelector('.ap-rail__bar span');
    const label = host.querySelector('.ap-rail__label');
    if (!bar || !label) { return; }
    const qs = questions();
    if (!qs.length) { return; }
    const done = onePerPage() ? st.index + 1 : qs.filter(answered).length;
    bar.style.width = `${(done / qs.length) * 100}%`;
    label.textContent = onePerPage()
      ? `${st.index + 1} of ${qs.length}`
      : `${done} of ${qs.length} answered`;
  }

  function draw() { render(); renderFooter(); }

  /* Reflect the current answer on an already-rendered question, without touching
     its markup. Only the `is-picked` class and the check button's gate move. */
  function syncPicked(q) {
    const sec = host.querySelector(`[data-q="${q.id}"]`);
    if (!sec) { return; }
    const given = st.answers[q.id];
    sec.querySelectorAll('.ap-option').forEach(label => {
      const input = label.querySelector('input');
      if (!input) { return; }
      const v = input.dataset.value;
      const picked = q.questionType === 'true_false' ? given === (v === 'true')
        : Array.isArray(given) ? given.includes(v)
        : given === v;
      label.classList.toggle('is-picked', !!picked);
    });
    const check = sec.querySelector('[data-check]');
    if (check) { check.disabled = !answered(q); }
    const hint = sec.querySelector('.ap-q__foot .ap-q__hint');
    if (hint) { hint.hidden = answered(q); }
  }

  /* ---- Events — delegated once on the document --------------------------- */

  let bound = false;
  function bind() {
    if (bound) { return; }
    bound = true;

    document.addEventListener('click', e => {
      if (!host) { return; }

      const act = e.target.closest('[data-ap]');
      if (act && (host.contains(act) || (opts.footer && document.getElementById(opts.footer)?.contains(act)))) {
        const qs = questions();
        switch (act.dataset.ap) {
          case 'start':  st.phase = 'taking'; st.index = 0; break;
          case 'next':   st.index = Math.min(qs.length - 1, st.index + 1); break;
          case 'back':   st.index = Math.max(0, st.index - 1); break;
          case 'finish': st.phase = 'result'; break;
          case 'retake': {
            const n = st.attempt + 1;
            st = freshState();
            st.attempt = n;
            st.phase = 'taking';
            break;
          }
          case 'submit': if (opts.onExit) { opts.onExit(score()); } return;
          case 'exit':   if (opts.onExit) { opts.onExit(null); } return;
        }
        draw();
        return;
      }

      const check = e.target.closest('[data-check]');
      if (check && host.contains(check)) {
        st.revealed.add(check.dataset.check);
        draw();
      }

      /* Ordering's up/down. Reordering is structural, so unlike the radio/select
         answers it rebuilds the list — but only that list, patched in place, so the
         rest of the page (and any scroll) is untouched. */
      const move = e.target.closest('[data-order-move]');
      if (move && host.contains(move)) {
        const id = move.dataset.answer;
        const q = questions().find(x => x.id === id);
        if (!q) { return; }
        const cur = (Array.isArray(st.answers[id]) && st.answers[id].length === (q.options || []).length)
          ? st.answers[id].slice() : initialOrder(q);
        const at = cur.indexOf(move.dataset.oid);
        const to = at + (move.dataset.orderMove === 'up' ? -1 : 1);
        if (at >= 0 && to >= 0 && to < cur.length) {
          cur.splice(to, 0, cur.splice(at, 1)[0]);
          st.answers[id] = cur;
          const listEl = host.querySelector(`[data-order-list="${id}"]`);
          if (listEl) { listEl.outerHTML = orderListHtml(q, cur, false); }
          renderFooter();
          renderRail();
        }
      }
    });

    /* Radio, checkbox and select answers.

       These PATCH rather than re-render. A full `draw()` on every change replaced
       the inputs mid-interaction: the remaining nodes were detached, so their own
       change events arrived with `host.contains(target) === false` and were
       dropped — set four matching rows quickly and three of them vanished. It also
       threw away focus and, in all-at-once mode, the scroll position. Nothing
       structural depends on an answer, so nothing structural needs redrawing:
       only the picked styling and the footer's gate. */
    document.addEventListener('change', e => {
      if (!host || !host.contains(e.target)) { return; }
      const id = e.target.dataset.answer;
      if (!id) { return; }
      const q = questions().find(x => x.id === id);
      if (!q) { return; }

      if (e.target.tagName === 'SELECT') {
        const map = Object.assign({}, st.answers[id]);
        if (e.target.value) { map[e.target.dataset.left] = e.target.value; }
        else { delete map[e.target.dataset.left]; }
        st.answers[id] = map;
      } else if (e.target.type === 'checkbox') {
        const set = new Set(st.answers[id] || []);
        e.target.checked ? set.add(e.target.dataset.value) : set.delete(e.target.dataset.value);
        st.answers[id] = [...set];
      } else if (e.target.type === 'radio') {
        const raw = e.target.dataset.value;
        st.answers[id] = q.questionType === 'true_false' ? raw === 'true' : raw;
      }
      syncPicked(q);
      renderFooter();
      renderRail();
    });

    /* Short answer. Re-rendering on every keystroke would fight the caret, so the
       value is stored and only the footer redraws — the gate on Next depends on it. */
    document.addEventListener('input', e => {
      if (!host || !host.contains(e.target)) { return; }
      const id = e.target.dataset.answer;
      if (!id) { return; }
      /* A textarea (short answer), a text input (fill in the blank), or a file
         input, whose "answer" is the file's NAME — the preview stores what it can
         show back and never reads the bytes. */
      if (e.target.type === 'file') {
        const f = e.target.files && e.target.files[0];
        st.answers[id] = f ? f.name : '';
        /* The ONLY one that re-renders: the control has to show the chosen
           file's name, and a file input has no caret to lose. Typing must not
           re-render — that is what the note above this handler is about. */
        render();
      } else if (e.target.tagName === 'TEXTAREA' || e.target.type === 'text') {
        st.answers[id] = e.target.value;
      } else {
        return;
      }
      renderFooter();
      renderRail();
    });
  }

  /* ---- API --------------------------------------------------------------- */

  function mount(container, assessment, options) {
    host = typeof container === 'string' ? document.getElementById(container) : container;
    asm = assessment;
    opts = options || {};
    st = freshState();
    bind();
    draw();
  }

  return {
    mount,
    /* The start screen's art and its three fact glyphs, exposed so `ASM-02.B`'s
       overview can wear the same face as the thing it is building (owner call
       2026-09-09). Exposed rather than copied: an admin composing a start screen
       that looks SLIGHTLY different from the one learners see is worse than no
       art at all, and two copies of an inline SVG diverge the first time either
       is touched. */
    HERO,
    ICON,
    reset: () => { st = freshState(); draw(); },
    phase: () => st && st.phase,
    score,
    /* So a host can label its own chrome without duplicating the rules. */
    describe: () => ({
      display: asm.questionDisplay, timing: asm.feedbackTiming,
      questions: questions().length,
    }),
  };
})();
