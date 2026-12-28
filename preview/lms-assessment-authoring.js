/* =============================================================================
   `DOM-147` · Assessment authoring, single panel — the component
   -----------------------------------------------------------------------------
   Owner call 2026-09-09: *"integrate this exact container in the course
   builder's Assessment ▸ Create new flow, where on Create new this container
   becomes the right container for creating the assessment within the course
   builder."* So `ASM-02.C` is a component with two hosts, the way `ILT-02`
   became `DOM-145` the same day:

     `ASM-02.C`  — a page whose record bar carries Preview, Save and the kebab.
     `CRS-03`    — the course builder's pane, for an assessment created inside a
                   course.

   Everything below was `assessment-builder-v2.js` and behaves identically: the
   overview card on its artwork band, the derived facts with their pencils, the
   instruction lines, the question accordions with one open at a time, the add
   menu with the bank first, and the settings panel (`DOM-146`).

   WHAT THE HOST OWNS: the record (handed in, and returned on every edit through
   `onChange`), saving, and the record bar. The component owns its settings
   panel's DOM, because a host should not carry markup for a component's chrome.

   🚩 NOT TOUCHED, deliberately: how an EXISTING assessment behaves in a course.
   That still resolves to `DOM-93`'s player in the pane, which is the owner's
   call — a borrowed assessment is previewed, not edited, from inside a course.

   Usage:
     const a = LMSAssessmentAuthoring.mount(hostEl, {
       settings: 'host' | 'inline',   // 'host' → the frame draws Settings itself
       hero: 'band'|'aside'|'none',   // 'band' (default) → gradient strip + art
                                      // above the card; 'aside' → neither, and
                                      // the host is handed them for its own
                                      // column (`asideEl`); 'none' → neither
                                      // and nowhere to put them — the plain
                                      // card a video or audio LO draws
       asideEl:  Element,             // where `hero: 'aside'` paints the kind
                                      // line and the illustration
       record,                        // LMSAssessmentAuthoring.blank()
       onChange(record) {},
     });
     a.openSettings(); a.record(); a.destroy();
   ============================================================================= */

window.LMSAssessmentAuthoring = (function () {
  'use strict';

  const $ = id => document.getElementById(id);

  /* A blank record, in the shape both hosts and `GLB-14` already use. */
  function blank() {
    return {
      id: null,
      mode: 'create',
      title: '',
      description: '',
      status: 'draft',
      items: [],
      dirty: false,
      /* GLB-45. `versionNo` is the number every assessment surface already
         displays (`ASM-01`'s kebab, `GLB-47`'s audit pill); `publishedSnapshot`
         is the baseline this builder diffs against and is written at publish and
         nowhere else — see `LMSUnpublished`'s header for why that is the one rule
         the feature rests on. A record that has never been live carries null, and
         a null baseline is what makes a draft show no chips. */
      versionNo: 1,
      publishedSnapshot: null,
      code: '',
      instructions: '',
      assessmentType: 'standard',
      /* COURSE-PLACEMENT PURPOSE (owner call 2026-11-03). Only meaningful in a
         course — how this placement uses the assessment. Stored on the record; the
         control is drawn in the overview only in course context. */
      coursePurpose: 'general',
      folderId: null,
      openQ: null,
      settingsTab: null,
      /* ERROR FRAMEWORK (owner call 2026-11-03: *"implement error handling
         framework for mandatory fields in the form and also the sds alert banner
         error framework for settings panel as well as in page content"*). Errors
         exist from the first keystroke but STAY QUIET until a publish is attempted,
         exactly as `CRS-03` gates them on `showErrors` — a form that reddens before
         the author has finished typing is scolding, not helping. `errAlertExpanded`
         drives the banner's Show-more; `errAlertDismissed` hides the content banner
         after the author closes it, and a publish attempt re-arms it. */
      showErrors: false,
      errAlertExpanded: false,
      errAlertDismissed: false,
      passingScore: 70,
      timeLimitMinutes: 0,
      estimatedDuration: null,
      skills: [],
      /* RESOURCES — files that go WITH the assessment (owner call 2026-09-30:
         *"have resources button here for assessments and ILTs as well. they can
         also have their resources"*).
         🚩 NOT `attachments`, which is already taken and means the OPPOSITE on
         this entity: on `ASM-01` an assessment's `attachments` are what it GATES
         — the courses and objects that require it — and the column reads *Gates
         nothing*. Two meanings on one key would be a silent collision, so this
         takes `DOM-145`'s word for the same idea, which is also what an ILT
         event already calls its files. */
      materials: [],
      customWeighting: false,
      /* *Never* for a new assessment (owner call 2026-11-25: *"by default never
         selected"*). Seeded and saved records keep their own value. */
      allowRepetitions: 'never',
      attemptsAllowed: 0,
      earlyExitBehavior: 'resume',
      randomizeScope: 'none',
      randomizationPool: null,
      allowQuestionNavigation: false,
      lockUntilCorrect: false,
      proctoring: 'none',
      showAnswersWhen: 'when_passed',
      showCorrectAnswers: true,
      showCorrectIncorrectLabels: true,
      showScore: true,
      showStatsAfterCompletion: false,
      hideQuestionsAnsweredCorrectly: false,
      gradingTurnaroundDays: 7,
      evaluatorType: null,
      /* MANY EVALUATORS, with the single key mirrored (owner call 2026-11-06).
         `evaluatorIds` is the value; `evaluatorId` is its first, kept because
         the seed, the player and `ASM-02.B` all read that name. See
         `LMSAssessmentSettings.evaluatorField`. */
      evaluatorIds: [],
      evaluatorId: null,
      reuse: null,
    };
  }

  /* The settings panel is the component's own DOM — see the header. */
  /* ---- Resources (owner call 2026-09-30) ---------------------------------
     Files that come WITH the assessment — a formula sheet, a case pack, the
     policy it tests against. `DOM-145`'s event materials in every respect that
     matters: same `GLB-38` list and dropzone, same hidden input owned by the
     component rather than by its host, same in-memory bytes (§16).

     The COUNT rides on the button, which is the distinction `DOM-78` settled on
     2026-09-30 for the same pair of controls: a gear has no number and never
     will, so a paperclip reading `2` is plainly acting on something of its own
     rather than being a second "more options".
     --------------------------------------------------------------------- */
  const MAT_CTX = { pick: 'abv-mat-pick', open: 'data-abv-mat-open', label: 'resource' };
  const MAT_MAX = 2 * 1024 * 1024;
  const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

  function buildChrome() {
    const wrap = document.createElement('div');
    wrap.className = 'asma-chrome';
    wrap.innerHTML = `
      <div class="csp-backdrop" data-asma="side-back"></div>
      ${/* 🚩 MEDIUM, DOWN FROM THE DEFAULT LARGE (owner call 2026-11-13: *"we
           dont need left navigation any more since the form has become smaller.
           use the sds medium panel width"*). The 960 was sized for a form with
           seven sections and a vertical nav column eating 212 of it; after the
           morning's three removals and the Attempts/Delivery merge there are
           four sections and no nav, and a 960px drawer holding a two-column form
           of nine fields is a drawer mostly made of margin. `--medium` is the
           SDS size by NAME rather than a width of this panel's own — the same
           rule `--authoring` was introduced for, one panel over. */''}
      <aside class="overlay-panel lo-panel lo-panel--medium" data-asma="side"
             aria-label="Assessment settings" aria-hidden="true">
        <div class="lo-panel__head">
          <h2 class="lo-panel__title">Settings</h2>
          <button class="cb-icon-btn" type="button" data-asma="side-close" aria-label="Close"
                  style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
          </button>
        </div>
        <div class="lo-panel__body lo-panel__body--flat sds-scroll" data-asma="side-body"></div>
      </aside>
      ${/* A SECOND PANEL, not a second tab in the first (2026-09-30). Resources
           are not a setting — nothing about them is a rule the assessment runs
           by — and burying a file list six categories down a settings form is
           how `CRS-03`'s course material ended up with a route of its own too.
           Its own backdrop, so the two panels cannot half-close each other. */''}
      <div class="csp-backdrop" data-asma="res-back"></div>
      ${/* `--authoring`, NOT the default Large (owner call 2026-09-30: *"width of
           this panel should be same as other resource panel, infact all of them
           should have same UI"*). `DOM-112` — the object's Resources — is the
           panel this is a copy of, and it has been `--authoring` since the day it
           was sized; I opened a new one at the shell's default and produced a
           third width for one idea. The class is the whole fix: a consumer picks
           a size by NAME here precisely so two panels showing the same thing
           cannot end up at two numbers. */''}
      <aside class="overlay-panel lo-panel lo-panel--authoring" data-asma="res"
             aria-label="Assessment resources" aria-hidden="true">
        <div class="lo-panel__head">
          <h2 class="lo-panel__title">Resources</h2>
          <button class="cb-icon-btn" type="button" data-asma="res-close" aria-label="Close"
                  style="border:none;background:none;flex:none">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M6 18 18 6"/></svg>
          </button>
        </div>
        <div class="lo-panel__body cb-attach__body" data-asma="res-body"></div>
      </aside>
      ${/* The component's own input. A host should not carry markup for a
           component's plumbing — the same rule the two panels above follow. */''}
      <input type="file" multiple hidden data-asma="res-file"
             accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.webp,.mp4,.mp3,.zip">`;
    document.body.appendChild(wrap);
    const q = k => wrap.querySelector(`[data-asma="${k}"]`);
    return { wrap, side: q('side'), sideBack: q('side-back'),
             sideBody: q('side-body'), sideClose: q('side-close'),
             res: q('res'), resBack: q('res-back'), resBody: q('res-body'),
             resClose: q('res-close'), resFile: q('res-file') };
  }

  /* =========================================================================
     GLB-45 · WHAT AN ASSESSMENT TRACKS BETWEEN PUBLISHES
     -------------------------------------------------------------------------
     The field table `LMSUnpublished` compares against, declared HERE for the
     reason `lo-authoring-panel.js` declares the object's there: the module knows
     how to diff, not what an assessment is made of.

     🚩 IT IS NOT A FLAT TABLE, AND THAT IS THE WHOLE DIFFERENCE FROM AN OBJECT.
     An object's content is ONE file; an assessment's is a PAPER — a list of
     questions each carrying six things an author can change. A single `items`
     field would diff correctly and be useless: one row reading *Questions ·
     Updated* cannot carry a `Previous:` chip beside the option that moved, and a
     revert on it would throw away every other edit in the paper. So the table is
     BUILT PER RECORD: the assessment-level fields, plus six synthetic fields per
     question, keyed `q:<id>:<field>` — the same key shape the error framework
     already uses for a question (`q:<id>:stem`), so one id scheme answers both.

     🚩 THE SYNTHETIC FIELDS ARE EMITTED ONLY FOR A QUESTION THE BASELINE ALSO
     HAS. A question added since the publish has no previous stem, and hanging
     *Previous: Empty* under every field of a brand-new card would be the form
     describing its own blankness — the same reason `diff()` returns nothing for a
     record that has never been published. Its arrival is reported once, by
     `questions`, which is what actually changed.

     ── WHAT IS MAJOR (owner call 2026-11-05) ────────────────────────────────
     The owner handed over seventeen changes as the list that upgrades a version,
     and it is the list below: resources · question text · question options ·
     option ordering · correct answer · explanation · weightage · time limit ·
     allow repetitions · attempts allowed · question navigation · show answers
     when · hide questions answered correctly · show correct answers · show
     correct/incorrect labels · pass mark · randomisation scope. Plus the one
     the list implies rather than states: a question ADDED OR DELETED, because a
     learner who completed the old paper did not complete this one.

     🚩 RESOURCES ARE MAJOR HERE AND MINOR ON AN OBJECT, and that is not an
     inconsistency to be tidied. An object's resources are supplementary — a
     worksheet beside the video. An assessment's are the formula sheet, the case
     pack, the policy it tests against: material the learner has IN FRONT OF THEM
     while being scored. Swapping it changes the exam conditions, which is the
     same test (*did they complete something different?*) landing on the other
     side of the line.

     Everything the owner's list does NOT name is minor — name, description,
     instructions, the record's filing, the evaluator, early-exit behaviour and
     the randomisation POOL. 🚩 The pool is the one judgement call in that
     sentence: it decides how many of the paper a learner sits, which is material,
     and it is not on the list. It stays minor because the list is the call and a
     silently-promoted field is worse than a recorded gap. §12.
     ===================================================================== */

  /* The evaluator roster, with the preview's fallback where no seed is loaded —
     `_ilt.seed.js` owns `LMS_INSTRUCTORS` and not every host that mounts this
     component loads it. */
  function evaluatorPeople() {
    const roster = window.LMS_INSTRUCTORS;
    if (Array.isArray(roster) && roster.length) { return roster; }
    return [
      { id: 'emp_001', name: 'Priya Sharma', title: 'L&D Manager', internal: true },
      { id: 'emp_002', name: 'Arun Sethi', title: 'Learning Operations Lead', internal: true },
      { id: 'emp_003', name: 'Maya Rao', title: 'Talent Development Specialist', internal: true },
      { id: 'emp_004', name: 'Ravi Krishnan', title: 'Compliance Manager', internal: true },
      { id: 'emp_005', name: 'Farida Qureshi', title: 'Regional Sales Manager', internal: true },
    ];
  }

  const HAS_TAGS_M = /<[a-z][\s\S]*>/i;

  /** Rich text (or the legacy plain string) as the words a chip or a diff needs. */
  function plainText(raw) {
    const s = String(raw == null ? '' : raw);
    if (!s) { return ''; }
    if (!HAS_TAGS_M.test(s)) { return s.trim(); }
    const d = document.createElement('div');
    d.innerHTML = s;
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }

  /* A chip sits under a field in a form, not in a diff viewer — it says WHAT
     moved and the control beside it is where you read the whole of it. 60 is the
     object editor's own cap on `descriptionHtml`, so the two surfaces clip at the
     same place. */
  const clip = (s, n) => {
    const t = String(s == null ? '' : s);
    return t.length > n ? `${t.slice(0, n).trim()}…` : t;
  };
  const qList = rec => (((rec && rec.items) || []).filter(i => i.kind === 'question'));
  const deep = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const onOff = v => (v ? 'On' : 'Off');
  const byId = (a, b) => (String(a.id) < String(b.id) ? -1 : 1);

  /* WHICH OF THE SIX A TYPE ACTUALLY HAS. A true/false question has a correct
     answer and no options; an ordering question has options whose ORDER is the
     answer and therefore no separate correct field. Emitting a field a type
     cannot hold would put a chip under a control that does not exist. */
  const Q_SHAPE = {
    mcq:          { opts: 'options', correct: true },
    scenario:     { opts: 'options', correct: true },   // retired, still rendered
    multi_select: { opts: 'options', correct: true },
    ordering:     { opts: 'options', order: true },
    matching:     { opts: 'pairs' },
    fill_blank:   { opts: 'accepted' },
    file_upload:  { opts: 'acceptHint' },
    true_false:   { correct: true },
    short_answer: {},
  };
  const OPTS_LABEL = { options: 'Options', pairs: 'Pairs',
                       accepted: 'Accepted answers', acceptHint: 'What to submit' };

  /* The option list's CONTENT, order-insensitive where the order is separately
     tracked. Sorted by id for an ordering question so a reorder shows up on
     `optionOrder` alone and not on both rows at once; left in document order
     everywhere else, because nothing can move an mcq's options. */
  function optionValue(q) {
    const shape = Q_SHAPE[q.questionType] || {};
    if (shape.opts === 'options') {
      const list = (q.options || []).map(o => ({ id: o.id, text: o.text || '' }));
      return shape.order ? list.slice().sort(byId) : list;
    }
    if (shape.opts === 'pairs') { return (q.pairs || []).map(p => ({ left: p.left || '', right: p.right || '' })); }
    if (shape.opts === 'accepted') { return (q.accepted || []).slice(); }
    if (shape.opts === 'acceptHint') { return q.acceptHint || ''; }
    return null;
  }

  function optionWords(q, v) {
    const shape = Q_SHAPE[q.questionType] || {};
    if (shape.opts === 'acceptHint') { return clip(v, 60) || 'Empty'; }
    const list = v || [];
    if (!list.length) { return 'None'; }
    const words = shape.opts === 'pairs'
      ? list.map(p => `${p.left || '—'} → ${p.right || '—'}`)
      : list.map(o => (typeof o === 'string' ? o : o.text) || '(blank)');
    return clip(words.join(', '), 60);
  }

  /** The answer, as words — an id or a flag is not a value an admin can read. */
  function correctWords(q, v) {
    if (q.questionType === 'true_false') { return v === true ? 'True' : v === false ? 'False' : 'Not set'; }
    const texts = id => {
      const o = (q.options || []).find(x => x.id === id);
      return (o && o.text) || `Option ${id}`;
    };
    if (Array.isArray(v)) { return v.length ? clip(v.map(texts).join(', '), 60) : 'None ticked'; }
    return v ? clip(texts(v), 60) : 'Not set';
  }

  /* The six synthetic fields for one question. `i` is its CURRENT position, so
     the label names the card the admin is looking at rather than the one it was
     in when the baseline was taken. */
  function questionFields(q, i) {
    const shape = Q_SHAPE[q.questionType] || {};
    const at = r => qList(r).find(x => x.id === q.id) || null;
    const name = `Question ${i + 1}`;
    /* Every one of these is MAJOR — the owner's list is the per-question half of
       it almost entirely, and each is a thing the learner is scored against. */
    const out = [
      { key: `q:${q.id}:stem`, label: `${name} · Text`, where: 'questions',
        get: r => { const x = at(r); return x ? x.stem || '' : null; },
        set: (r, v) => { const x = at(r); if (x) { x.stem = v || ''; } },
        show: v => clip(plainText(v), 60) || 'Empty' },
    ];
    if (shape.opts) {
      out.push({ key: `q:${q.id}:options`, label: `${name} · ${OPTS_LABEL[shape.opts]}`, where: 'questions',
        get: r => { const x = at(r); return x ? optionValue(x) : null; },
        /* 🚩 CONTENT ONLY, AND THE ORDER SURVIVES IT. A revert here puts the
           published option TEXTS back and restores an option deleted since; it
           does not reshuffle, because `optionOrder` is the field that means
           order and a control labelled Options must not quietly do two things.
           Ids the baseline does not have are dropped — they are options added
           since, which is exactly what this is reverting. */
        set: (r, v) => {
          const x = at(r);
          if (!x) { return; }
          if (shape.opts === 'acceptHint') { x.acceptHint = v || ''; return; }
          if (shape.opts === 'accepted') { x.accepted = (v || []).slice(); return; }
          if (shape.opts === 'pairs') { x.pairs = deep(v) || []; return; }
          const want = v || [];
          const pos = new Map((x.options || []).map((o, n) => [o.id, n]));
          x.options = want.slice()
            .sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e6) - (pos.has(b.id) ? pos.get(b.id) : 1e6))
            .map(o => ({ id: o.id, text: o.text || '' }));
          /* An answer pointing at an option that no longer exists would make the
             question unscoreable, so it is pruned with them. */
          const live = new Set(x.options.map(o => o.id));
          if (Array.isArray(x.correct)) { x.correct = x.correct.filter(id => live.has(id)); }
          else if (x.correct && !live.has(x.correct)) { x.correct = x.options.length ? x.options[0].id : null; }
        },
        show: v => optionWords(q, v) });
    }
    if (shape.order) {
      out.push({ key: `q:${q.id}:optionOrder`, label: `${name} · Option order`, where: 'questions',
        get: r => { const x = at(r); return x ? (x.options || []).map(o => o.id) : null; },
        set: (r, ids) => {
          const x = at(r);
          if (!x) { return; }
          const rank = new Map((ids || []).map((id, n) => [id, n]));
          x.options = (x.options || []).slice()
            .sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : 1e6) - (rank.has(b.id) ? rank.get(b.id) : 1e6));
        },
        /* The SEQUENCE as words, which is what an ordering question's answer is.
           Falls back to the ids only where an option has no text yet.
           🚩 THE WORDS ARE RESOLVED AGAINST THE CURRENT OPTIONS, NOT THE
           BASELINE'S, and that is deliberate: this chip's job is to let the
           admin find the steps on the screen in front of them and put them back,
           so it has to call each one what the form is calling it now. An option
           renamed AND moved therefore shows its new text in the old order —
           which is the true statement (*these, in this sequence*) rather than a
           reconstruction of a screen that no longer exists. `correctWords` reads
           an mcq's answer id the same way for the same reason. */
        show: ids => {
          const x = q;
          const words = (ids || []).map(id => {
            const o = (x.options || []).find(y => y.id === id);
            return (o && o.text) || id;
          });
          return words.length ? clip(words.join(' → '), 60) : 'None';
        } });
    }
    if (shape.correct) {
      out.push({ key: `q:${q.id}:correct`, label: `${name} · Correct answer`, where: 'questions',
        get: r => { const x = at(r); return x ? (x.correct === undefined ? null : x.correct) : null; },
        set: (r, v) => { const x = at(r); if (x) { x.correct = deep(v); } },
        show: v => correctWords(q, v) });
    }
    out.push({ key: `q:${q.id}:explanation`, label: `${name} · Explanation`, where: 'questions',
      get: r => { const x = at(r); return x ? x.explanation || '' : null; },
      set: (r, v) => { const x = at(r); if (x) { x.explanation = v || ''; } },
      show: v => clip(plainText(v), 60) || 'Empty' });
    out.push({ key: `q:${q.id}:weight`, label: `${name} · Weightage`, where: 'questions',
      get: r => { const x = at(r); return x ? (x.weight == null ? 1 : x.weight) : null; },
      set: (r, v) => { const x = at(r); if (x) { x.weight = v == null ? 1 : v; } },
      /* 🚩 ABSENT IS 1, the same normalisation `blankQuestion` writes. A question
         seeded before weightage existed carries nothing, and without this every
         one of them reported a weight change nobody made the first time the
         settings panel wrote its default back. Same shape as `mobilePlayable`
         on an object, same reason. */
      same: (a, b) => (a == null ? 1 : a) === (b == null ? 1 : b),
      show: v => String(v == null ? 1 : v) });
    return out;
  }

  const REPEAT_WORD = { never: 'Never', if_not_passed: 'If not passed', always: 'Always' };
  const ANSWERS_WORD = { when_passed: 'When passed', never: 'Never', always: 'Always' };
  const RANDOM_WORD = { none: 'Off', question: 'Question order', option: 'Option order', both: 'Both' };
  const REUSE_WORD = { all: 'Any space', selected: 'Only certain spaces', none: 'Its own space only' };

  function folderName(id) {
    if (!id) { return 'No category'; }
    const all = window.LMS_ASSESSMENT_FOLDERS || [];
    const hit = all.find(f => f.id === id);
    return (hit && hit.name) || id;
  }

  /* The assessment-level half of the table. */
  function recordFields() {
    return [
      { key: 'title', label: 'Name', minor: true, where: 'main' },
      { key: 'description', label: 'Description', minor: true, where: 'main',
        show: v => clip(v, 60) || 'Empty' },
      { key: 'instructions', label: 'Instructions', minor: true, where: 'main',
        show: v => clip(plainText(v), 60) || 'Empty' },

      /* RESOURCES — the owner's #1, and major. See the header for why this field
         falls on the other side of the line from an object's `attachments`.
         Tracked by the facts that survive a reload: a blob and an object URL are
         session state (§16) and comparing them would report every reopen as a
         change. 🚩 The snapshot is also what a revert RESTORES from, so it keeps
         enough to draw a row — name, size, extension. It cannot keep the BYTES,
         so a restored deletion comes back as a row with no preview. Same
         lossiness the object's resources carry, and for the same reason. */
      /* 🚩 `where` IS STILL `resources` AND THE CARD IS NOT (owner call
         2026-11-05: *"for assessments lets move resources into the Assessment
         Details section as a parameter and just keep it as Resources - X added,
         Y deleted"*, because the dialog's ceiling is 816 and an assessment has a
         fourth pane an object does not).
         -------------------------------------------------------------------
         The two are different questions and this is the first field in the
         product where they diverge. `where` names the SURFACE THAT EDITS the
         field — it is what puts the amber dot on the paperclip, and resources
         are still edited in the resources panel. Which CARD the change is
         reported in is the host's layout decision, and `ASM-02.C` makes it by
         simply not declaring a Resources card: `cardsHtml` collects anything
         whose `where` no card claims into the FIRST one, which is exactly this.
         Moving `where` to `main` would have drawn the row in the right place and
         taken the dot off the control that opens the panel. */
      { key: 'materials', label: 'Resources', where: 'resources',
        /* A DELTA ROW, not a value pair. `GLB-45` reads both off the field: the
           paperclip because a row reporting membership must not wear a pencil,
           and `count` because *1 added, 2 deleted* is the whole of what happened
           where *2 files (1 file)* is arithmetic for the reader to do. */
        count: true, icon: 'clip',
        get: r => (r.materials || []).map(m => ({ id: m.id, name: m.name,
                                                  sizeBytes: m.sizeBytes == null ? null : m.sizeBytes,
                                                  ext: m.ext || null })),
        set: (r, v) => {
          const held = new Map((r.materials || []).map(m => [m.id, m]));
          r.materials = (v || []).map(m => (held.get(m.id) || Object.assign({}, m)));
        },
        show: v => ((v && v.length) ? `${v.length} file${v.length === 1 ? '' : 's'}` : 'None') },

      /* ---- Settings the owner's list does NOT name: minor ---- */
      { key: 'code', label: 'LO code', minor: true, where: 'settings',
        show: v => v || 'Not issued' },
      { key: 'folderId', label: 'Category', minor: true, where: 'settings', show: folderName },
      { key: 'estimatedDuration', label: 'Estimated duration', minor: true, where: 'settings',
        show: v => (v == null ? 'Not set' : `${v} min`) },
      { key: 'earlyExitBehavior', label: 'On early exit', minor: true, where: 'settings',
        show: v => (v === 'restart' ? 'Restart' : 'Resume') },
      { key: 'randomizationPool', label: 'Randomisation pool', minor: true, where: 'settings',
        show: v => (v == null ? 'All questions' : `${v} questions`) },
      /* 🚩 NO `where: 'settings'` ANY MORE (2026-11-13). `GLB-45` groups the
         unpublished-changes list by the surface a change was made ON, and dots
         the gear when the Settings group is non-empty — so leaving this here
         would have pointed an admin at a drawer that no longer contains the
         field. It falls back to `main`, which is the card it is now on. */
      { key: 'evaluatorIds', label: 'Evaluators', minor: true,
        /* The diff is `JSON.stringify` on both sides (`LMSUnpublished.diff`), so
           an array compares correctly without a custom `get`. `show` names them
           — a chip reading *Previous: emp_004, emp_011* is two raw keys in front
           of an admin, which is the failure this hook exists to prevent. */
        show: v => {
          const ids = Array.isArray(v) ? v : (v ? [v] : []);
          if (!ids.length) { return 'Not set'; }
          const roster = evaluatorPeople();
          return ids.map(id => {
            const who = roster.find(p => p.id === id || p.employeeId === id);
            return (who && who.name) || id;
          }).join(', ');
        } },
      { key: 'reuse', label: 'Reusability', minor: true, where: 'settings',
        get: r => ((r.reuse && r.reuse.mode) ? r.reuse.mode : null),
        set: (r, v) => { r.reuse = v ? Object.assign({}, r.reuse || {}, { mode: v }) : null; },
        show: v => (v ? (REUSE_WORD[v] || v) : 'Inherited from its space') },

      /* ---- The ten settings the owner's list DOES name: major ---- */
      { key: 'timeLimitMinutes', label: 'Time limit',
        show: v => (v > 0 ? `${v} min` : 'No time limit') },
      /* ON THE CARD since 2026-11-25 (it left the Settings drawer), so no
         `where: 'settings'` — see `attemptsAllowed` below for why that matters. */
      { key: 'allowRepetitions', label: 'Allow repetitions',
        show: v => REPEAT_WORD[v] || 'Not set' },
      /* 🚩 NO `where: 'settings'` (2026-11-13), the same correction the
         evaluator took an hour earlier and for the same reason: `GLB-45` groups
         pending changes by the surface they were made ON and dots the gear when
         the Settings group is non-empty. The attempts LIMIT left the panel with
         the owner's *"remove number of attempts from here"* — the value is typed
         on the overview card now — so a change to it filed under Settings would
         point an admin at a drawer the field is no longer in. `passingScore`
         below takes the same change, its Scoring section having gone the same
         minute, and `timeLimitMinutes` took it an hour later when its own toggle
         left Delivery — all three of the card's number fields have one home now,
         and none of them is the drawer. */
      { key: 'attemptsAllowed', label: 'Attempts allowed',
        show: v => (v > 0 ? String(v) : 'Unlimited') },
      { key: 'allowQuestionNavigation', label: 'Allow moving between questions', where: 'settings',
        /* 🚩 THE RECORD STORES 1/0 AND THE FORM HOLDS A BOOLEAN, so an untouched
           record reported this as changed the first time it was saved back.
           Normalised on BOTH sides rather than coerced in `get`: a `get` also
           feeds `snapshot()`, so it would write the cast into the baseline. */
        same: (a, b) => !!a === !!b, show: onOff },
      { key: 'showAnswersWhen', label: 'Show answers', where: 'settings',
        show: v => ANSWERS_WORD[v] || 'Not set' },
      { key: 'showCorrectAnswers', label: 'Show correct answers', where: 'settings',
        same: (a, b) => !!a === !!b, show: onOff },
      { key: 'showCorrectIncorrectLabels', label: 'Show correct / incorrect labels',
        where: 'settings', same: (a, b) => !!a === !!b, show: onOff },
      { key: 'passingScore', label: 'Pass mark',
        show: v => (v == null ? 'Not set' : `${v}%`) },
      { key: 'randomizeScope', label: 'Randomise', where: 'settings',
        show: v => RANDOM_WORD[v] || 'Off' },
    ];
  }

  /**
   * The whole table for one record.
   *
   * @param snap  the published baseline, when there is one. Its presence is what
   *              decides whether a question gets synthetic fields — see the
   *              header. Pass `null` when SNAPSHOTTING, where every question on
   *              the paper is by definition part of the baseline being taken.
   */
  function trackedFields(rec, snap) {
    const out = recordFields();

    /* THE PAPER ITSELF — which questions are on it. Major: a learner who sat the
       five-question version did not sit this one.

       🚩 `same` COMPARES THE ID SET AND NOTHING ELSE, and it has to. `get` hands
       back whole questions so a revert can put a deleted one BACK — there is
       nowhere else the baseline keeps them — but the default value compare would
       then flip this field on every stem keystroke, so one edit would be reported
       twice: once by `q:<id>:stem` and once as the paper changing. */
    out.push({ key: 'questions', label: 'Questions', where: 'questions',
      get: r => qList(r).map(q => Object.assign(deep(q),
        { name: clip(plainText(q.stem), 40) || 'Untitled question' })).slice().sort(byId),
      same: (a, b) => (a || []).map(q => q.id).sort().join(',') === (b || []).map(q => q.id).sort().join(','),
      /* Survivors keep the edits made since — this field means MEMBERSHIP, and a
         restore that also rolled back six other fields would be a discard wearing
         a smaller label. Questions added since are dropped, which is the half of
         membership that goes the other way. */
      set: (r, v) => {
        const have = new Map(qList(r).map(q => [q.id, q]));
        const back = (v || []).map(q => {
          if (have.has(q.id)) { return have.get(q.id); }
          const copy = deep(q);
          delete copy.name;
          return copy;
        });
        r.items = ((r.items || []).filter(i => i.kind !== 'question')).concat(back);
      },
      show: v => {
        const n = (v || []).length;
        return `${n} question${n === 1 ? '' : 's'}`;
      } });

    /* ORDER IS MINOR. The same questions in a different sequence is the same
       paper — and on an assessment that randomises question order it is not even
       the sequence the learner gets. */
    out.push({ key: 'questionOrder', label: 'Question order', minor: true, where: 'questions',
      get: r => qList(r).map(q => q.id),
      /* 🚩 COMPARED OVER THE QUESTIONS BOTH SIDES HAVE, and without this every
         delete reported a reorder it did not make. Removing the last question
         shortens the id list, which a plain value compare reads as *the sequence
         changed* — so the publish dialog's Questions card printed a deleted row
         AND an *Order changed* row for one act. The question this field asks is
         *did the surviving questions move relative to each other*, so the
         comparison has to ask it: both sides filtered to the intersection, then
         matched. An insertion at the top is correctly silent for the same
         reason — nothing that was there moved past anything else that was. */
      same: (a, b) => {
        const A = a || [];
        const B = b || [];
        const inA = new Set(A);
        const inB = new Set(B);
        return A.filter(id => inB.has(id)).join(',') === B.filter(id => inA.has(id)).join(',');
      },
      set: (r, ids) => {
        const rank = new Map((ids || []).map((id, n) => [id, n]));
        const qs = qList(r).slice()
          .sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : 1e6) - (rank.has(b.id) ? rank.get(b.id) : 1e6));
        r.items = ((r.items || []).filter(i => i.kind !== 'question')).concat(qs);
      },
      /* 🚩 THE SAME WORD ON BOTH SIDES, DELIBERATELY. There is no readable value
         for a sequence of ids, and printing one would be a chip the admin has to
         decode; equal texts make the publish dialog's row read *Order changed ·
         Updated*, which is the whole of what happened. */
      show: () => 'Order changed' });

    qList(rec).forEach((q, i) => {
      if (snap && !(`q:${q.id}:stem` in snap)) { return; }
      questionFields(q, i).forEach(f => out.push(f));
    });
    return out;
  }

  function mount(hostEl, options) {
    const cfg = options || {};
    const el = buildChrome();
    const state = Object.assign(blank(), cfg.record || {});

    /* COURSE PLACEMENT (owner call 2026-11-03). `courseContext` adds the two
       placement fields to the overview — Assessment purpose and a per-placement
       Evaluator. `libraryRef`, set only for a BORROWED assessment, locks everything
       but those placement fields: the questions, the resources and the settings are
       the library's, edited there, the same contract the LO editor has. These are
       per-instance, so a component mounted standalone (`settings: 'host'`) sees
       neither and behaves exactly as before. */
    /* =======================================================================
       GLB-45 · BACKFILL THE BASELINE FOR A RECORD THAT WAS LIVE BEFORE THIS
       FEATURE EXISTED (2026-11-05)
       -----------------------------------------------------------------------
       A published assessment that has never been published THROUGH this builder
       carries no `publishedSnapshot` — which is every seeded one, and they are
       exactly the records that have been live longest. Without this the diff is
       empty whatever the admin does, so the banner, the chips, the deleted tag
       and the version impact would all be dormant on the records the feature is
       most about, and would quietly start working the first time somebody
       republished. `OBJ-02` hit this and fixed it the same way.

       🚩 IT IS TAKEN AT OPEN, BEFORE A SINGLE KEYSTROKE, which is what makes it
       honest: at that moment the form holds exactly what is published, so the
       derived baseline and a real one are the same values. Taking it any later
       would silently adopt the admin's edits as *what learners get*.

       🚩 AND ONLY FOR A PUBLISHED RECORD. A draft has no published version, and
       stamping one would make `diff()` start answering a question whose honest
       answer is *this does not exist for learners yet*. */
    if (window.LMSUnpublished && state.status === 'published' && !state[LMSUnpublished.KEY]) {
      /* `baselineOf` — the same snapshot, plus any seeded `heldBack` (2026-11-25),
         which is what lets a seeded record open WITH a pending change. */
      state[LMSUnpublished.KEY] = baselineOf(state);
    }

    const inCourse = !!cfg.courseContext;
    const libRef = (cfg.libraryRef && cfg.libraryRef.id) ? cfg.libraryRef : null;
    const locked = !!libRef;

    /* WIRE THE SETTINGS FORM'S ERROR HOOK (owner call 2026-11-03). `F.field` paints
       `has-error` + `.cb-field__err` from `LMSSettingsFields`'s configured `error(key)`
       — dormant until now. Pointed at `shownError`, so a settings field (Evaluator,
       the pass mark) reddens the moment a publish is attempted with it unfilled.
       Settings keys are unique; the question stem's `F.field` key is the bare `stem`
       and is NOT in the error map (question errors are keyed `q:<id>:stem` and painted
       in-page), so no stem lights up through this shared hook. */
    if (window.LMSSettingsFields && LMSSettingsFields.configure) {
      /* 🚩 `badge` IS `GLB-45`'s CHIP SLOT HERE, and that is what the hook was
         always for — `GLB-26` describes it as *HTML appended under the control*
         and `CRS-03` fills it with an inheritance badge. One hook, one slot per
         field, so every settings control gets its `Previous:` chip without this
         component knowing which controls `DOM-146` happens to draw.
         🚩 THE REVERT GOES BESIDE THE CHIP, NOT AT AN EDGE. The hook hands back
         markup placed AFTER the control, and the controls here are dropdowns,
         toggles and radio groups — composite things with no right edge the
         node's reset button can sit against. The object editor's settings pane
         reaches the same answer the same way.
         An untracked key gets an EMPTY slot, which has no box: the field renders
         exactly as it did, and the slot is what lets a chip appear later without
         repainting the panel. */
      LMSSettingsFields.configure({
        error: key => shownError(key),
        badge: key => prevSlot(key, true),
      });
    }

    /* Delegated, but only over this instance's own DOM — the component can be
       mounted twice on one page, and a `document` listener answering for every
       instance would write the last-mounted record from the first one's
       controls. (`DOM-145` records the same rule for the same reason.) */
    const owns = t => !!t && (hostEl.contains(t) || el.wrap.contains(t));
    const listeners = [];
    const on = (type, fn) => {
      const wrapped = e => { if (owns(e.target)) { fn(e); } };
      document.addEventListener(type, wrapped);
      listeners.push([type, wrapped]);
    };

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s)
  .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = p => `${p}_${Math.random().toString(36).slice(2, 9)}`;

/* `ASM-02.B`'s glyphs and vocabulary, copied — see the 🚩 above. */
/* 🚩 THE OWNER'S OWN FOUR MARKS, RESTORED FOR THE PUBLISH CARD (2026-11-13).
   -----------------------------------------------------------------------------
   These are Figma `724-30008`'s icons — questions, time, pass, attempts — and
   they were deleted on 2026-11-12 with the fact ROW they belonged to, on the
   reasoning that *a labelled field does not need a glyph to say what it
   measures*. That reasoning was right and still is: the row became three
   labelled fields, and a glyph beside a label is a second way of saying the
   label.
   🚩 IT IS THE OPPOSITE CASE HERE, which is why they come back rather than new
   ones being drawn (owner call: *"use icons for the bottom pointers"*). The
   publish card's facts carry NO labels — *2 questions*, *70% to pass* — they are
   bare values in a 216px column, and the glyph is the only thing that says which
   of the four you are looking at before you read it. A list that earns an icon
   is one where nothing else names the row.
   Restored verbatim from the commit that removed them (`a570d6d`), at 14 rather
   than 12: they sit beside `body/s/book` here instead of a fact row's larger
   value. */
const FACT_ICON = {
  questions: '<svg width="14" height="14" viewBox="-1 -1 12 12" fill="currentColor" aria-hidden="true"><path d="M0.798752 1.18041C1.00969 1.18041 1.18069 1.00941 1.18069 0.798474C1.18069 0.58754 1.00969 0.41654 0.798752 0.41654C0.587818 0.41654 0.416818 0.58754 0.416818 0.798474C0.416818 1.00941 0.587818 1.18041 0.798752 1.18041Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0 0.798589C0 0.357543 0.357543 0 0.798589 0C1.23964 0 1.59718 0.357543 1.59718 0.798589C1.59718 1.23964 1.23964 1.59718 0.798589 1.59718C0.357543 1.59718 0 1.23964 0 0.798589ZM0.798589 0.833311C0.817767 0.833311 0.833311 0.817767 0.833311 0.798589C0.833311 0.779412 0.817767 0.763868 0.798589 0.763868C0.779412 0.763868 0.763868 0.779412 0.763868 0.798589C0.763868 0.817767 0.779412 0.833311 0.798589 0.833311Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M3.05591 0.798407C3.05591 0.568294 3.24245 0.381751 3.47256 0.381751H9.58351C9.81362 0.381751 10.0002 0.568294 10.0002 0.798407C10.0002 1.02852 9.81362 1.21506 9.58351 1.21506H3.47256C3.24245 1.21506 3.05591 1.02852 3.05591 0.798407Z"/><path d="M0.798752 5.38175C1.00969 5.38175 1.18069 5.21075 1.18069 4.99982C1.18069 4.78888 1.00969 4.61788 0.798752 4.61788C0.587818 4.61788 0.416818 4.78888 0.416818 4.99982C0.416818 5.21075 0.587818 5.38175 0.798752 5.38175Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.000163078 4.99982C0.000163078 4.55877 0.357706 4.20123 0.798753 4.20123C1.2398 4.20123 1.59734 4.55877 1.59734 4.99982C1.59734 5.44086 1.2398 5.79841 0.798753 5.79841C0.357706 5.79841 0.000163078 5.44086 0.000163078 4.99982ZM0.798753 5.03454C0.81793 5.03454 0.833474 5.01899 0.833474 4.99982C0.833474 4.98064 0.81793 4.9651 0.798753 4.9651C0.779575 4.9651 0.764031 4.98064 0.764031 4.99982C0.764031 5.01899 0.779575 5.03454 0.798753 5.03454Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M3.05591 4.99975C3.05591 4.76964 3.24245 4.58309 3.47256 4.58309H9.58351C9.81362 4.58309 10.0002 4.76964 10.0002 4.99975C10.0002 5.22986 9.81362 5.4164 9.58351 5.4164H3.47256C3.24245 5.4164 3.05591 5.22986 3.05591 4.99975Z"/><path d="M0.798752 9.58289C1.00969 9.58289 1.18069 9.41186 1.18069 9.20096C1.18069 8.99005 1.00969 8.81902 0.798752 8.81902C0.587818 8.81902 0.416818 8.99005 0.416818 9.20096C0.416818 9.41186 0.587818 9.58289 0.798752 9.58289Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.000163078 9.20096C0.000163078 8.75996 0.357684 8.40237 0.798753 8.40237C1.23982 8.40237 1.59734 8.75996 1.59734 9.20096C1.59734 9.64195 1.23982 9.99955 0.798753 9.99955C0.357684 9.99955 0.000163078 9.64195 0.000163078 9.20096ZM0.798753 9.23568C0.817952 9.23568 0.833474 9.22014 0.833474 9.20096C0.833474 9.18177 0.817952 9.16623 0.798753 9.16623C0.779553 9.16623 0.764031 9.18177 0.764031 9.20096C0.764031 9.22014 0.779553 9.23568 0.798753 9.23568Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M3.05591 9.20109C3.05591 8.97098 3.24245 8.78444 3.47256 8.78444H9.58351C9.81362 8.78444 10.0002 8.97098 10.0002 9.20109C10.0002 9.4312 9.81362 9.61775 9.58351 9.61775H3.47256C3.24245 9.61775 3.05591 9.4312 3.05591 9.20109Z"/></svg>',
  time: '<svg width="14" height="14" viewBox="-1 -1 12 12" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M0 0.416667C0 0.186548 0.186548 0 0.416667 0H9.58333C9.81345 0 10 0.186548 10 0.416667C10 0.646785 9.81345 0.833333 9.58333 0.833333H0.416667C0.186548 0.833333 0 0.646785 0 0.416667Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M1.52791 0.416667C1.52791 0.186548 1.71446 0 1.94458 0H8.05569C8.28581 0 8.47236 0.186548 8.47236 0.416667V2.17949C8.47236 3.99811 6.88576 5.41667 5.00014 5.41667C3.11451 5.41667 1.52791 3.99811 1.52791 2.17949V0.416667ZM2.36125 0.833333V2.17949C2.36125 3.47632 3.51069 4.58333 5.00014 4.58333C6.48958 4.58333 7.63903 3.47632 7.63903 2.17949V0.833333H2.36125Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M1.52791 7.82051C1.52791 6.00189 3.11451 4.58333 5.00014 4.58333C6.88576 4.58333 8.47236 6.00189 8.47236 7.82051V9.58333C8.47236 9.81345 8.28581 10 8.05569 10H1.94458C1.71446 10 1.52791 9.81345 1.52791 9.58333V7.82051ZM5.00014 5.41667C3.51069 5.41667 2.36125 6.52368 2.36125 7.82051V9.16667H7.63903V7.82051C7.63903 6.52368 6.48958 5.41667 5.00014 5.41667Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0 9.58333C0 9.35321 0.186548 9.16667 0.416667 9.16667H9.58333C9.81345 9.16667 10 9.35321 10 9.58333C10 9.81345 9.81345 10 9.58333 10H0.416667C0.186548 10 0 9.81345 0 9.58333Z"/></svg>',
  pass: '<svg width="14" height="14" viewBox="-1 -1 12 12" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M0 5C0 2.23858 2.23858 0 5 0C7.76146 0 10 2.23858 10 5C10 7.76146 7.76146 10 5 10C2.23858 10 0 7.76146 0 5ZM5 0.833333C2.69881 0.833333 0.833333 2.69881 0.833333 5C0.833333 7.30122 2.69881 9.16667 5 9.16667C7.30122 9.16667 9.16667 7.30122 9.16667 5C9.16667 2.69881 7.30122 0.833333 5 0.833333Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M7.37416 2.90768C7.55419 3.05101 7.58394 3.31315 7.44061 3.49318L4.72585 6.90309C4.72585 6.90309 4.72584 6.9031 4.72584 6.9031C4.46118 7.23553 3.97355 7.2795 3.65529 6.99328C3.65528 6.99327 3.65527 6.99327 3.65526 6.99326L2.60714 6.05078C2.43603 5.89691 2.42205 5.63346 2.57592 5.46235C2.72979 5.29124 2.99323 5.27726 3.16435 5.43112L4.13655 6.30535L6.78866 2.97414C6.93199 2.79411 7.19412 2.76435 7.37416 2.90768ZM4.07389 6.38405C4.07391 6.38403 4.07394 6.384 4.07396 6.38397ZM4.21243 6.37358C4.21245 6.3736 4.21247 6.37361 4.21249 6.37363Z"/></svg>',
  attempts: '<svg width="14" height="14" viewBox="-1 -1 12 12" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M1.41025 2.1795C1.41025 0.975798 2.38605 0 3.58975 0C4.79345 0 5.76925 0.975798 5.76925 2.1795C5.76925 3.38321 4.79345 4.359 3.58975 4.359C2.38605 4.359 1.41025 3.38321 1.41025 2.1795ZM3.58975 0.833339C2.84629 0.833339 2.24359 1.43604 2.24359 2.1795C2.24359 2.92297 2.84629 3.52567 3.58975 3.52567C4.33321 3.52567 4.93591 2.92297 4.93591 2.1795C4.93591 1.43604 4.33321 0.833339 3.58975 0.833339Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M9.84343 5.73231C10.0231 5.87607 10.0523 6.13827 9.9085 6.31797L7.08797 9.84363C6.94738 10.0194 6.69264 10.0517 6.5126 9.91668L5.10234 8.85898C4.91824 8.7209 4.88093 8.45974 5.019 8.27564C5.15707 8.09154 5.41824 8.05423 5.60234 8.1923L6.68952 9.00769L9.25777 5.79738C9.40153 5.61769 9.66373 5.58856 9.84343 5.73231Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.83407 8.46131C0.868134 6.96859 2.08886 5.76898 3.58977 5.76898C4.76721 5.76898 5.77322 6.50742 6.16797 7.54789C6.24959 7.76305 6.49018 7.87129 6.70534 7.78967C6.9205 7.70804 7.02874 7.46745 6.94711 7.25229C6.43362 5.89881 5.12469 4.93564 3.58977 4.93564C1.6072 4.93564 0 6.54284 0 8.52541V8.87798C0 9.1081 0.186549 9.29465 0.41667 9.29465H3.87623C4.10635 9.29465 4.2929 9.1081 4.2929 8.87798C4.2929 8.64786 4.10635 8.46131 3.87623 8.46131H0.83407Z"/></svg>',
};

const ICONS = {
  /* 🚩 THIS SET HAD NO `clip` and nothing said so: the Resources button shipped
     as the literal string *undefined* beside its count badge, because an unknown
     key on an icon map is not an error, it is a missing property that
     interpolates. Owner-reported 2026-09-30, and it is the second time today a
     private icon set has been the problem — `DOM-78` kept its own copies of
     `TYPE_ICON.video` and `.audio` for the same reason, that a module reaches
     for what is nearest.
     The path is `DOM-97`'s and `CRS-03`'s, character for character, so the
     paperclip on an assessment is the paperclip on an object. */
  clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05 12.3 20.2a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.9-7.8"/></svg>',
  tick: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12 9 17 20 6"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
  info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  pencil: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  /* A CLIPBOARD WITH A TICK, for the record-type mark on the pane's chrome row.
     Not the `list` glyph the questions fact already uses eighty pixels below it:
     one mark meaning *this is an assessment* and another meaning *this many
     questions* cannot be the same drawing. `DOM-145` uses a calendar for the
     same job, which is the same idea one entity over. */
  assessment: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m9 13 2 2 4-4"/></svg>',
  gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
  /* Move up / move down, lifted OUT of the kebab onto the head (owner call
     2026-11-03). SDS ARROWS — a shaft with an arrowhead, the vertical twins of
     the `M4 12h15M13 6l6 6-6 6` arrow the suite uses — not bare chevrons (owner
     call 2026-11-03), so a reorder reads as a move, not a disclosure. */
  arrowUp: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  arrowDown: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  /* The six-dot grip `DOM-136` and `ASM-02.B`'s outline both use — the suite's
     one mark for *this can be picked up*. Same glyph, so a reorder affordance
     does not have to be learned twice. */
  /* 18, up from 14 (owner call 2026-11-04: *"make the drag icon bigger by 4px
     here"*). The six dots are the smallest mark on the card and the only one
     that has to read as a TEXTURE rather than as a glyph — at 14 the gaps
     between the rows closed up and it read as a smudge. The `.abv-q__grip` box
     grows with it; the head's left padding lives on that box's `margin-left`,
     so the 2px the mark gains on each side comes out of the gap to the chevron
     rather than shifting the row. */
  grip: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>',
  /* DOWN when closed, flipped up when open (owner call 2026-09-09) — the
     disclosure every accordion in the suite uses. It was a right-pointing
     chevron rotated 90°, which reads as "go into this" rather than "unfold it",
     and at rest pointed the wrong way for a row that opens downward. */
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  /* `GLB-45`'s reset glyph — `line-arrow-rotate-right-2`, the same path
     `lo-authoring-panel.js` (`I.revert`), `course-builder.js` (`REVERT_ICON`)
     and the banner's discard all draw. A field revert on an assessment is the
     same act it is on an object, so it is the same mark; a private copy of this
     drawing is how one of the three ends up pointing the other way. */
  revert: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
    + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
};

const QI = {
  list:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/></svg>',
  checks:  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6h10M10 12h10M10 18h10"/><polyline points="3 6 4.4 7.4 6.6 5"/><polyline points="3 17 4.4 18.4 6.6 16"/></svg>',
  tick:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="8 12 11 15 16 9"/></svg>',
  shuffle: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 8l3-3h4"/><polyline points="18 3 21 5.5 18 8"/><polyline points="18 14.5 21 17 18 19.5"/></svg>',
  bubble:  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 15a2 2 0 0 1-2 2H8l-4 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/></svg>',
  bank:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M8 5v14M12 9h5M12 13h5"/></svg>',
  pencil:  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  clip:    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.05 12.25 20.2a5.5 5.5 0 0 1-7.78-7.78l8.49-8.49a3.67 3.67 0 1 1 5.19 5.19l-8.5 8.49a1.83 1.83 0 1 1-2.59-2.59l7.78-7.78"/></svg>',
  ordered: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 5.5 5 5v4M4 15h2l-2 3h2"/></svg>',
};

const Q_TYPES = [
  { key: 'mcq',          label: 'Single Choice',     hint: 'One correct answer from options', icon: QI.list },
  { key: 'true_false',   label: 'True / False',      hint: 'True or false statement',         icon: QI.tick },
  { key: 'multi_select', label: 'Multi Choice',      hint: 'Multiple correct answers',        icon: QI.checks },
  /* 🚩 FILL IN THE BLANK REMOVED FROM THE MENU (owner call 2026-11-03: *"remove
     fill in the blank type for now"*). Menu-only, the `scenario` pattern: the type
     still RENDERS and SCORES (its `answerFieldsHtml` branch, the player's
     `fill_blank` case, and the `fill_blank` labels all stay) so any seeded
     fill-in-the-blank question still opens and grades — it just cannot be ADDED any
     more. Re-add its `{ key: 'fill_blank', … }` line here to bring it back. */
  { key: 'matching',     label: 'Matching',          hint: 'Match items to their pairs',      icon: QI.shuffle },
  { key: 'ordering',     label: 'Ordering',          hint: 'Put the options in the correct order', icon: QI.ordered },
  { key: 'short_answer', label: 'Short Answer',      hint: 'Open text, manually graded',      icon: QI.bubble },
  { key: 'file_upload',  label: 'File Upload',       hint: 'Submit a file, manually graded',  icon: QI.clip },
];

const typeLabel = key => {
  const t = Q_TYPES.find(x => x.key === key);
  return t ? t.label : LMSAssessmentStore.typeLabel(key);
};

/* 🚩 ORPHANED 2026-10-01 — its only emitter, the overview's Assessment type
   radio group, was removed by owner call. Kept rather than deleted because
   `state.assessmentType` is still stored and still saved, and §12.148 is open on
   where the control goes; a deleted const would have to be re-derived the moment
   that question is answered. Delete it if §12.148 closes with *the field goes*. */
const ASSESSMENT_TYPES = [['standard', 'Standard'], ['pre_post', 'Pre / Post']];
const DIFFICULTY = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
/* The course-placement purpose (owner call 2026-11-03). What role this assessment
   plays where it sits: a general check, a diagnostic before the content, or the
   evaluative test it is judged on. */
const COURSE_PURPOSES = [['general', 'General'], ['diagnostic', 'Diagnostic'], ['evaluative', 'Evaluative']];

/* =============================================================================
   WHAT THE THREE PURPOSES MEAN — the field's info tooltip (owner call
   2026-11-04: *"add a info tooltip with these details in it"*, with the copy,
   and *"see if you can shorten the text without changing the meaning"*)
   -----------------------------------------------------------------------------
   🚩 THREE FACTS PER OPTION AND ALL NINE SURVIVE THE CUT. The owner's text runs
   to 95 words; this is 48, and the shortening is all redundancy rather than
   detail. What each entry has to say is WHEN it runs, whether it COUNTS toward
   the course score, and what it is FOR:

     General      — (no position) · counts, at its weightage · ordinary checks
     Diagnostic   — before the content · never counts, whatever the weightage ·
                    pair with an Evaluative one to show progress
     Evaluative   — after the content · counts, at its weightage · pair with a
                    Diagnostic one to show progress AND gain

   What went: *Used to assess a learner's …* three times (the field's own label
   already says these are assessments), *Diagnostic assessments* / *Evaluative
   assessments* restating the term that heads the row, and *Select this option
   for* — the reader is in the picker, so every row is already a choice they can
   make. 🚩 *regardless of the configured weightage* is KEPT as *whatever the
   weightage*: it is the one counter-intuitive rule here — a diagnostic can
   carry a weight and still not count — and dropping it to save three words
   would have been the one cut that changed meaning.

   🚩 RICH, because it is a DEFINITION LIST and not a sentence. `GLB-16`'s
   `data-tooltip-html` renders through `innerHTML`, so the contract is *markup
   the product authored* — this is a literal with nothing interpolated into it,
   which is the only shape that is allowed to reach it. `data-tooltip` carries
   the same copy as flat text and is what the listeners key on and what
   assistive technology reads off the anchor, so a browser that never gets the
   markup still gets the sentence. */
const PURPOSE_DEFS = [
  ['General', '(default)',
   'Counts toward the course score at its weightage. For ordinary knowledge checks and graded tests.'],
  ['Diagnostic', '(pre-test)',
   'Measures what the learner already knows, before the content. Never counts toward the score, '
   + 'whatever the weightage. Pair with an Evaluative one to show progress.'],
  ['Evaluative', '(post-test)',
   'Measures what they know after the content. Counts toward the score at its weightage. '
   + 'Pair with a Diagnostic one to show progress and gain.'],
];
/* The flat fallback and the `aria-label`, one string. A blank line between
   entries, which `GLB-16` renders with `pre-line` — see `show()`, where a
   newline in `data-tooltip` is what turns that on. */
const PURPOSE_TEXT = PURPOSE_DEFS.map(([t, w, d]) => `${t} ${w} — ${d}`).join('\n\n');
const PURPOSE_HTML = `<div class="sds-tip__defs">${PURPOSE_DEFS.map(([t, w, d]) =>
  `<p class="sds-tip__def"><b>${t}</b> <i>${w}</i><br>${d}</p>`).join('')}</div>`;
const PURPOSE_INFO = `<span class="lms-info-dot" tabindex="0" role="note"
        aria-label="Assessment purpose. ${esc(PURPOSE_TEXT)}"
        data-tooltip="${esc(PURPOSE_TEXT)}"
        data-tooltip-html="${esc(PURPOSE_HTML)}">${ICONS.info}</span>`;

/* ---- State ---------------------------------------------------------------
   THE RECORD is the instance's and comes from the host — `blank()` above is its
   shape, which is `GLB-14`'s plus the two pieces of view state this surface
   needs (`openQ`, `settingsTab`). A page writes the store; a course keeps it on
   the outline node until publish; the component does not know the difference. */

const questions = () => state.items.filter(i => i.kind === 'question');
const findQ = id => questions().find(q => q.id === id) || null;

/* The host owns the record's chrome — its bar, its dirty flag, its Save. The
   component says "this changed" and stops. */
function notify() { if (cfg.onChange) { cfg.onChange(state); } }
/* 🚩 `syncPending()` RIDES `touch()`, WHICH IS THE ONE FUNNEL EVERY EDIT GOES
   THROUGH. The chips, the banner, the deleted tag and the two surface dots are
   four readings of one fact, and patching them anywhere else is how one of them
   ends up a keystroke behind the others. It must not `render()` — this runs on
   every keystroke, and a repaint would take the caret out of the field the chip
   is about (§16). */
function touch() { state.dirty = true; pendingDirty(); syncPending(); notify(); }

/* =============================================================================
   GLB-45 · the instance half — what is pending, and how to put it back
   -----------------------------------------------------------------------------
   The table is module-level (it is the RECORD's vocabulary); this is the part
   that needs `state`, `hostEl` and the panel.

   🚩 IT IS DORMANT WITHOUT A BASELINE, which is what keeps `CRS-03` untouched.
   An assessment created inside a course lives on an outline node and has never
   been published as a library record, so `state.publishedSnapshot` is null, the
   diff is empty, and every surface below renders exactly as it did before. A
   BORROWED assessment is read-only here and edited in the library, where the
   baseline is. Nothing had to be branched on `inCourse` to get that.
   ========================================================================== */

const UK = () => (window.LMSUnpublished ? LMSUnpublished.KEY : 'publishedSnapshot');
const hasBaseline = () => !!(window.LMSUnpublished && state[UK()]);

/** The table as it applies to the record on screen right now. */
function trackedNow() { return trackedFields(state, state[UK()] || null); }

/**
 * What differs from the published version — LIVE, from the form rather than
 * from the store.
 *
 * The owner's rule for the object editor applies unchanged (*"we have to show
 * this in real time as soon as any field is edited"*): a typed-and-unsaved
 * change is a pending change for the purpose of SHOWING it. Storing it is still
 * the save's business, and closing the page still discards it.
 */
/* 🚩 MEMOISED FOR THE LENGTH OF ONE PAINT, and it has to be. Every chip slot on
   the page asks this question — three per question card, one per settings field,
   one per weight row — and each answer rebuilds a table that is six fields per
   question long. On a thirty-question paper that is tens of thousands of
   comparisons per keystroke for a value that cannot have moved between two of
   them. The cache is dropped by `touch()`, `render()` and the two panel
   repaints, which is every path that can change what the answer is. */
let pendingCache = null;
function pendingDirty() { pendingCache = null; }
function pendingChanges() {
  if (pendingCache) { return pendingCache; }
  pendingCache = hasBaseline() ? LMSUnpublished.diff(state, trackedNow()) : [];
  return pendingCache;
}

/* Does publishing create a new version? One major field is enough — the minor
   half does not dilute it (`isMinor` asks `every`, not `some`). */
function versionMoves(changes) {
  const list = changes || pendingChanges();
  return list.length > 0 && !LMSUnpublished.isMinor(list);
}

/* =============================================================================
   MAJOR, BUT ONLY BECAUSE OF WORDS — the escape's condition
   -----------------------------------------------------------------------------
   `OBJ-02`'s publish dialog offers *Publish without version change* where the
   severity is a JUDGEMENT CALL: for authored text the product counts any edit as
   major, which is right for a rewrite and wrong for a typo, and only the author
   knows which. An assessment has exactly the same shape in three places — the
   question's text, its explanation, and the wording of its options.

   🚩 AND NOWHERE ELSE. A pass mark, a time limit, an attempts rule, a deleted
   question, a swapped resource: none of those is an opinion. A learner who
   passed at 70% did not pass at 85%, and that is not a matter of degree — so the
   toggle is not offered and the version moves.

   🚩 THE OPTION TEST IS ON THE WHOLE FIELD, which is the honest simplification:
   `q:<id>:options` fires for a corrected spelling and for a replaced choice
   alike, and the product cannot tell them apart any better than it can tell a
   rewrite from a typo in a stem. That is exactly the case the escape exists for —
   the author decides, and the default (off) is the safe answer. Deleting or
   adding an option moves `questions`-level structure too, which is not soft, so
   the genuinely structural edits do not reach this branch alone. */
const SOFT_KEY = /:(stem|explanation|options)$/;
function softMajorOnly(changes) {
  const majors = (changes || pendingChanges()).filter(c => !c.minor);
  return majors.length > 0 && majors.every(c => SOFT_KEY.test(c.key));
}

/** The previous value for one key, or '' when it has not moved. */
function prevOf(changes, key) {
  const hit = (changes || []).find(c => c.key === key);
  return hit ? String(hit.previousText == null ? '' : hit.previousText) : '';
}

/* THE CHIP AND, WHERE THE CONTROL HAS NO EDGE TO HANG ONE ON, THE REVERT BESIDE
   IT. The object editor settled this split on 2026-10-27 and it holds here for
   the same reason: a text input has a right edge the reset button belongs
   against, and a rich-text surface, an options list or a radio group does not —
   a 20px button floating against a `.cb-rte` reads as one of its own tools. */
function slotInnerHtml(key, val, revert) {
  if (!val || !window.LMSUnpublished) { return ''; }
  return LMSUnpublished.chipHtml(val)
    + (revert ? `<button class="lms-revert" type="button" data-abv-revert="${esc(key)}"
          aria-label="Revert to the published value" data-tooltip="Revert">${ICONS.revert}</button>` : '');
}

/* THE CHIP'S PLACE, RENDERED WHETHER OR NOT THERE IS A CHIP IN IT — the whole
   reason the chips can appear without a repaint. `syncPending` finds the slot by
   `data-prev-for` and writes into it; with no slot there would be nothing to
   find on a field whose chip does not exist yet. An empty slot has no box. */
function prevSlot(key, revert, changes) {
  const val = prevOf(changes || pendingChanges(), key);
  return `<span class="lms-prev-slot" data-prev-for="${esc(key)}" data-prev-val="${esc(val)}"${
    revert ? ' data-prev-revert="1"' : ''}>${slotInnerHtml(key, val, revert)}</span>`;
}

/* A control wrapped in the edited-field row — the control, then the reset button
   outside its right edge. Built at render and TOGGLED at sync: wrapping an
   `<input>` the caret is sitting in would blur it mid-keystroke. */
function editRow(controlHtml, key) {
  return `<span class="lms-edit-row">${controlHtml}
      <button class="lms-revert" type="button" data-abv-revert="${esc(key)}" hidden
              aria-label="Revert to the published value" data-tooltip="Revert">${ICONS.revert}</button></span>`;
}

/**
 * Put a set of fields back to what the published version says.
 *
 * 🚩 THROUGH `LMSUnpublished.discard`, not a loop of our own. A composite field
 * — the options list, the paper's membership, a resource row — goes back through
 * its own `set`, so this function never has to learn what any of them is made of.
 * The work copy deep-clones `items` so a question's `set` cannot write into the
 * live array before we have decided to keep the result; `materials` is passed by
 * reference deliberately, because a `File` handle cannot survive a clone (§16).
 */
function restoreFields(list) {
  if (!window.LMSUnpublished || !hasBaseline() || !list.length) { return false; }
  pendingDirty();
  const work = Object.assign({}, state, { items: JSON.parse(JSON.stringify(state.items || [])) });
  const back = LMSUnpublished.discard(work, list);
  Object.keys(back).forEach(k => { state[k] = back[k]; });
  pendingDirty();
  return true;
}

/**
 * ONE field back to the published value.
 *
 * 🚩 NO CONFIRM, and it is not a small discard. The banner's Discard throws away
 * everything and cannot be undone from the form; this moves one field whose old
 * value is on screen in the chip beside the button, and typing is the undo. Same
 * reasoning the object editor's field revert took.
 */
function revertField(key) {
  const field = trackedNow().find(f => f.key === key);
  if (!field || !restoreFields([field])) { return; }
  state.dirty = true;
  notify();
  render();
  if (settingsOpen()) { repaintSettings(); }
}

/** Every tracked field back to the published version. */
function discardAllChanges() {
  if (!restoreFields(trackedNow())) { return false; }
  state.dirty = true;
  notify();
  render();
  if (settingsOpen()) { repaintSettings(); }
  if (resourcesOpen()) { renderResources(); }
  return true;
}

/* How many rows the discard dialog's inventory prints before it says so. A
   paper-wide edit can produce thirty changes, and thirty bullets in a 420px
   dialog is a scroller in front of a destructive action. `GLB-45`'s own cap,
   read from the module so there is one number. */
const DISCARD_LIST_MAX = () => ((window.LMSUnpublished && LMSUnpublished.listMax) || 6) + 2;

/**
 * THE DISCARD CONFIRM — the component's, so the banner's icon and the page's
 * Save-menu item run ONE flow.
 *
 * `OBJ-02` settled that on 2026-11-02 for exactly this pair of entry points: a
 * discard from the menu and a discard from the banner describing the same undo
 * two ways is two features as far as a reader is concerned. The body is
 * `GLB-45`'s own three-part shape — lead, inventory, reassurance — so this
 * dialog and the object's look like one dialog, because they are one question.
 *
 * @param done  the host's follow-up. It owns the store, the toast and the bar.
 */
function confirmDiscardAll(done) {
  const changes = pendingChanges();
  if (!changes.length || !window.LMSConfirm || !window.LMSUnpublished) { return; }
  const n = changes.length;
  const max = DISCARD_LIST_MAX();
  const rows = changes.slice(0, max).map(c => ({
    label: c.label,
    detail: c.previousText || 'its published value',
  }));
  /* 🚩 THE CAP IS STATED, NEVER SILENT — truncating an inventory without saying
     so makes a thirty-field discard look like an eight-field one. */
  if (changes.length > max) {
    rows.push({ label: `+${changes.length - max} more`, detail: '' });
  }
  LMSConfirm.open({
    title: 'Discard Unpublished Changes?',
    bodyHtml: LMSUnpublished.discardBodyHtml({
      /* *THE LAST PUBLISHED VERSION*, NEVER A NUMBER (owner call 2026-10-27:
         *"keep this generic text like 'last published version' instead of
         version name because same version can have multiple variants"*). The
         baseline is the last PUBLISHED version; a version number can sit
         unchanged through any number of draft saves, so it names several states
         and the discard goes back to exactly one of them. */
      lead: `${n} ${n === 1 ? 'field goes' : 'fields go'} back to the last published version.`,
      rows,
      notes: ['The published version is untouched — learners see no change either way.'],
    }),
    confirmLabel: 'Discard changes',
    danger: true,
    /* The dialog can be opened from inside the settings panel, which sits at
       901 — `over` is what clears it (§16: read the z-index off the element). */
    over: true,
    onConfirm() {
      if (!discardAllChanges()) { return; }
      if (typeof done === 'function') { done(changes); }
      else if (window.LMSToast) {
        /* NEUTRAL, not green. Discarding is a reversal, not an achievement —
           the same call the object editor's discard toast took. */
        LMSToast.neutral(`Changes discarded. “${state.title || 'This assessment'}” is back to its published version.`);
      }
    },
  });
}

/* THE QUESTIONS THE PUBLISHED PAPER HAS AND THIS ONE DOES NOT (owner call
   2026-11-05: *"if any question is deleted - have a small tag beside questions
   header saying 2 deleted"*). Read off the `questions` diff rather than kept as
   its own count — one source, so the tag and the publish dialog cannot report
   different numbers. */
function deletedQuestions(changes) {
  const hit = (changes || pendingChanges()).find(c => c.key === 'questions');
  if (!hit) { return []; }
  const now = new Set(qList(state).map(q => q.id));
  return (hit.previous || []).filter(q => !now.has(q.id));
}

/* Is anything waiting behind a control that OPENS a surface? The gear and the
   paperclip each carry a dot, the way `OBJ-02`'s do — a pending change the admin
   cannot see from here is one they can be told about from here. */
function pendingIn(where, changes) {
  return (changes || pendingChanges()).some(c => (c.where || 'main') === where);
}

/**
 * Bring every chip, the banner, the deleted tag and the two dots up to date IN
 * PLACE. No `render()` anywhere in here — see `touch()`.
 *
 * BOTH ROOTS: the canvas (`hostEl`) and the settings panel (`el.sideBody`),
 * which is a separate DOM the component owns.
 */
function syncPending() {
  if (!hostEl || !window.LMSUnpublished) { return; }
  pendingDirty();
  const changes = pendingChanges();
  [hostEl, el.sideBody].forEach(root => {
    if (!root) { return; }
    root.querySelectorAll('[data-prev-for]').forEach(slot => {
      const key = slot.getAttribute('data-prev-for');
      const val = prevOf(changes, key);
      if (slot.getAttribute('data-prev-val') === val) { return; }
      slot.setAttribute('data-prev-val', val);
      /* The renderer's own markup, revert included — a patch that drew only the
         chip would quietly delete the button the full render put beside it. */
      slot.innerHTML = slotInnerHtml(key, val, slot.hasAttribute('data-prev-revert'));
    });
    /* The bar on the control and its reset move with the chip, in the same pass
       and off the same list. Toggled, never rebuilt: the control may hold the
       caret. */
    root.querySelectorAll('[data-abv-revert]').forEach(btn => {
      if (btn.closest('.lms-prev-slot')) { return; }
      const on = changes.some(c => c.key === btn.getAttribute('data-abv-revert'));
      btn.hidden = !on;
      const ctl = btn.parentNode.querySelector('.sds-field-unit, .sds-input, .sds-textarea');
      if (ctl) { ctl.classList.toggle('is-edited', on); }
    });
  });
  /* The band's foot has ONE owner and this is it — see `bandHtml`. */
  rebuildBandBanner();
  syncDeletedTag(changes);
  refreshToolDots(changes);
}

function syncDeletedTag(changes) {
  const bar = hostEl.querySelector('[data-abv-qhead-left]');
  if (!bar) { return; }
  const want = deletedTagHtml(changes);
  const has = bar.querySelector('.abv-qhead__gone');
  if (!want) { if (has) { has.remove(); } return; }
  if (has) { has.outerHTML = want; } else { bar.insertAdjacentHTML('beforeend', want); }
  if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind(bar); }
}

/* The gear's and the paperclip's dots. Safe on a keystroke — the tools row is a
   pair of buttons in a different block from every field. */
function refreshToolDots(changes) {
  const row = hostEl.querySelector('.ab-ov__tools');
  if (row) { row.innerHTML = toolsHtml(changes); }
  if (window.LMSTooltip && LMSTooltip.bind && row) { LMSTooltip.bind(row); }
}

/* `ASM-02.B`'s, copied verbatim — the shapes `DOM-93` grades against. A blank
   question has to carry every field its type needs filled with the empty value;
   an absent array is a crash in the player where an empty one is just a question
   nobody has finished. */
/* 🚩 A NEW QUESTION IS BORN NAMED (owner call 2026-11-13: *"by default put
   'untitled question' in the question field so that this does not stay blank
   always"*). The head's first line is the question's NAME now, and an unnamed
   question left it empty — a card whose title is nothing, in a list of cards
   you identify by title.
   🚩 IT GOES IN THE FIELD, not into the header's fallback text. A placeholder
   in the head over an empty editor is the same blank wearing a label; the owner
   asked for the FIELD to carry it, so the author opens on a word they can select
   and type over rather than on an empty box and a head that disagrees with it.
   🚩 AND THE PUBLISH CHECK STILL REFUSES IT — see `validate`. A default that
   satisfies a mandatory field is a default that publishes *Untitled question* to
   learners. */
const UNTITLED_Q = 'Untitled question';
function blankQuestion(type) {
  const q = {
    kind: 'question', id: uid('q'), stem: UNTITLED_Q, questionType: type,
    difficulty: 'medium', points: 1, skills: [], status: 'active',
    origin: 'manual', correctPct: null, explanation: '',
    /* WEIGHTAGE (owner call 2026-11-03). Every question starts at weight 1, so a
       fresh paper is equal-weighted and each question's percentage contribution is
       `1 / n`. The author tunes weights (1–20) in the Weightage settings tab; the
       percentage is derived, never stored. */
    weight: 1,
  };
  /* 🚩 NOTHING TICKED ON A NEW CHOICE QUESTION (owner call 2026-11-12: *"for
     single and multiple choice question dont making correct answer selection
     mandatory, dont select anything by default"*).
     -------------------------------------------------------------------------
     `mcq` opened with `correct: 'a'` — Option 1 was the answer before the
     author had typed a word into it, and the only way to find out was to notice
     a filled radio on an empty row. An author who agreed with the default by
     accident published a key they never chose; one who disagreed had to undo a
     decision nobody told them had been made. `null` is the honest start: no
     answer yet.
     `multi_select` already started empty — it is here for the symmetry, so the
     next reader sees both halves of the pair in one place. */
  if (type === 'mcq') { q.options = ['a', 'b', 'c', 'd'].map(id => ({ id, text: '' })); q.correct = null; }
  if (type === 'multi_select') { q.options = ['a', 'b', 'c', 'd'].map(id => ({ id, text: '' })); q.correct = []; }
  if (type === 'true_false') { q.correct = true; }
  if (type === 'matching') { q.pairs = [{ left: '', right: '' }, { left: '', right: '' }]; }
  /* Ordering reuses `options`, and the ARRAY ORDER is the correct sequence — the
     author lists them top-to-bottom as they should end up, the learner sees them
     stably reordered. No `correct` field: the order is the answer. */
  if (type === 'ordering') { q.options = ['a', 'b', 'c', 'd'].map(id => ({ id, text: '' })); }
  if (type === 'short_answer') { q.manualGrade = true; }
  if (type === 'fill_blank') { q.accepted = ['']; }
  if (type === 'file_upload') { q.manualGrade = true; q.acceptHint = ''; }
  return q;
}

/* Instructions are stored as HTML now (the rich-text field). A record written
   before that is plain text with newlines — shown as `<br>`s so its line breaks
   survive the move into a contenteditable, which collapses raw whitespace. The
   tag test is how `CRS-03`'s rich fields tell their own HTML from legacy text. */
function instructionsHtml() {
  const raw = String(state.instructions || '');
  if (!raw) { return ''; }
  if (/<[a-z][\s\S]*>/i.test(raw)) { return raw; }
  return esc(raw).replace(/\n/g, '<br>');
}

function requiresEvaluation() { return questions().some(q => q.manualGrade); }

/* WHY THE OVERVIEW'S EVALUATOR IS OFF, in one sentence (owner call 2026-11-10).
   Stated beside `requiresEvaluation` because it is that predicate read aloud —
   `manualGrade` is set by exactly two types in `blankQuestion`, short answer and
   file upload, and if a third ever joins them this string is the other half of
   the change. */
const EVAL_OFF_TIP = 'Enabled only when a short answer or file upload type of question is added';

/* ---- Rich text, shared by Instructions and the question stem ---------------
   The same five-tool bar and the same migrate-on-read both fields take, so the
   assessment's rich text is one thing in two places rather than two that drift.
   `stemHtml`/`stemText` mirror `instructionsHtml`: a legacy plain-text value
   becomes `<br>`-joined HTML on read, and `stemText` strips any markup back to
   the plain string the collapsed head, the delete dialog and validation need. */
const RTE_CMDS = [
  ['bold', '<strong>B</strong>'], ['italic', '<em>I</em>'], ['underline', '<u>U</u>'],
  ['insertUnorderedList', '&bull;'], ['insertOrderedList', '1.'],
];
function rteBarHtml() {
  return `<div class="cb-rte__bar" role="toolbar" aria-label="Formatting">${
    RTE_CMDS.map(([cmd, label]) => `<button class="cb-rte__btn" type="button"
            data-abv-rte="${cmd}" aria-label="${cmd}" tabindex="-1">${label}</button>`).join('')
  }</div>`;
}
const HAS_TAGS = /<[a-z][\s\S]*>/i;
function stemHtml(q) {
  const raw = String((q && q.stem) || '');
  if (!raw) { return ''; }
  if (HAS_TAGS.test(raw)) { return raw; }
  return esc(raw).replace(/\n/g, '<br>');
}
/* 🚩 THE MODULE-LEVEL `plainText`, NOT A SECOND COPY (2026-11-05). `GLB-45`'s
   field table lives outside `mount` and has to strip the same markup the same
   way — a stem that reads one thing in the collapsed head and another in its
   `Previous:` chip is two functions disagreeing about one value. */
function stemText(q) { return plainText(q && q.stem); }

/* This question's share of the result, to the nearest whole point — `weight /
   Σweights × 100`, the Weightage tab's own arithmetic (`lms-assessment-settings`
   `wtPct`). Restated rather than imported because that module computes it from a
   list it is handed and this one is asking about a single question on a paper it
   already owns; the FORMULA is four characters and the list is the thing that
   must not be duplicated. Rounded here and two-decimal there on purpose: a head
   is a glance and *33.33%* in a 12px meta line is three characters of noise. */
function weightPct(q) {
  const qs = questions();
  const total = qs.reduce((n, x) => n + Math.max(1, Math.min(20, Math.round(+x.weight || 1))), 0) || 1;
  return Math.round((Math.max(1, Math.min(20, Math.round(+q.weight || 1))) / total) * 100);
}

/* THE MANUALLY-GRADED QUESTION'S ANSWER AREA IS THE EVALUATOR FIELD ITSELF
   (owner call 2026-11-06: *"instead of this banner lets put the evaluator field
   here itself … put the text in the current banner in a info tooltip in the
   field header"*).
   ---------------------------------------------------------------------------
   It was an SDS alert — four lines of charcoal explaining that a person grades
   this type, with an *Edit evaluator* link that opened the settings panel and
   scrolled it to the field. Every part of that was a pointer at a control one
   surface away. The control is three inches wide; it fits where the sign was.

   Two things survive the swap and one does not:
     · THE SENTENCE survives, as the field label's `GLB-16` info dot. It is the
       answer to *why is there no answer key here*, which is a question asked
       once per admin and not once per glance.
     · `subject` survives — the noun the type submits, a reply or a file — so the
       one sentence still serves both types.
     · THE DEEP-LINK GOES, with the thing it pointed at. `data-abv-goto` resolves
       against the settings panel, and the settings panel is no longer the only
       place this field exists.

   🚩 THE VALUE IS SHARED, NOT COPIED. `evaluatorField` reads and writes
   `state.evaluatorIds` from whatever surface draws it, and every write repaints
   the page and the panel — so picking here fills the panel and every other
   manually graded question, which is what the owner asked for. `scope` is this
   question's id, which is what keeps N search boxes from sharing one query.

   🚩 `badge: false` ON THE QUESTION CARDS. The field's `GLB-45` revert chip
   belongs where the field lives, once — not under each of four questions all
   offering to undo the same edit. The settings panel's instance keeps it. */
/* 🚩 THE `INFO_CIRCLE` CONSTANT WENT WITH THE BANNER (2026-11-06). It was the
   SDS alert node's own two-tone information mark, inlined here because a charcoal
   disc with the glyph knocked out in white cannot ride `currentColor`. Nothing
   in this module draws an alert any more. `.sds-alert--neutral` itself STAYS in
   the stylesheet: it is the design system's variant, not this page's, and a
   library entry does not stop existing because its last caller found something
   better to do. */
/* 🚩 IT IS A POINTER NOW, NOT A FIELD (owner call 2026-11-13: *"for evaluators
   inside the question, remove the field from here and instead have a link button
   to say 'add evaluators' and redirect user to the field in first section. And if
   some evaluators are added there, show the avatar with name(single)/avatar
   group(for multiple) here with edit icon with it which again redirects to the
   first field"*).
   -----------------------------------------------------------------------------
   THE REASON THE FIELD WAS HERE IS THE REASON IT COULD GO. It was never this
   question's evaluator: `evaluatorField` reads and writes the one
   `state.evaluatorIds` from whatever surface draws it, and the info dot on it had
   to SAY SO — *whoever is picked here is picked for every manually graded
   question and in Settings*. So a paper with four manual questions drew four
   search boxes over one value, each of which looked like a per-question choice
   and was not, and each of which needed its own `scope` to stop four boxes
   sharing one query. A control that has to explain it is not what it appears to
   be is the wrong control.
   What the card actually needs to answer is *who grades this* — a read-out —
   plus a way to go and change it. That is what this is.

   🚩 THE EMPTY STATE IS A LINK BUTTON, NOT A DISABLED READ-OUT. *Add
   evaluators* names the act and goes where it happens; an em dash with a pencil
   beside it would make the admin discover that the pencil is the way in.

   🚩 ONE PERSON IS NAMED, SEVERAL ARE PILED — which is `GLB-34`'s own rule
   and not a shape invented here (`cell()` names a single person and draws an
   avatar pile with a hover list beyond that). The owner asked for exactly the
   split the component already makes, so it is called rather than copied.

   🚩 BOTH TARGETS ARE THE SAME FIELD, AND IT IS ON THIS PAGE — the overview
   card's Evaluators (or, in a course, the placement's). Not `data-abv-goto`,
   which resolves against the settings panel: the panel's instance was removed by
   the same sitting's call, so a deep link into it would open a drawer to a field
   that is no longer in it.

   🚩 THE SENTENCE SURVIVES as the label's `GLB-16` dot, minus its last
   clause — *picked here is picked everywhere* was a warning about a control
   that no longer exists here. `subject` still names what the type submits. */
function manualGradeField(q, subject) {
  const ids = (state.evaluatorIds || []);
  const roster = evaluatorPeople();
  const people = ids
    .map(id => roster.find(pp => pp.id === id || pp.employeeId === id))
    .filter(Boolean);
  const info = `Graded by a person, not scored automatically. When the learner submits the assessment, their ${subject} goes to the evaluators’ grading queue.`;
  const dot = `<span class="lms-info-dot" tabindex="0" role="note"
        aria-label="${esc(info)}" data-tooltip="${esc(info)}">${ICONS.info}</span>`;
  const body = people.length
    ? `<span class="abv-q__eval-who">
         ${/* 🚩 32, UP FROM THE COMPONENT'S 24 (owner call 2026-11-13: *"use 32px
              avatars and avatar groups"*, correcting the 24 asked for an hour
              earlier). 24 is `GLB-34`'s default because it was written for TABLE
              cells, where a face is one of nine things in a 52px row. This is a
              settled VALUE in a form — the only thing on its line, under a label
              of its own — and at 24 it read as a decoration beside the name
              rather than as the answer to *who grades this*. SDS's own avatar
              sizes are a fixed set (16/24/32/40/80), so this is a step on that
              scale and not a number.
              🚩 NO `data-hover-card` HERE: `cell()` writes it on its own wrapper
              for the multi case, which is the only case that has a card. Mine
              was a second copy of a flag the component already sets. */''}
         ${window.LMSPeople ? LMSPeople.cell(people, { label: 'Evaluators', size: 32 }) : esc(people.map(pp => pp.name).join(', '))}
         <button class="abv-q__eval-edit" type="button" data-abv-eval-goto
                 aria-label="Change who grades the manual answers"
                 data-tooltip="Change the evaluators">${ICONS.pencil}</button>
       </span>`
    : `${/* 🚩 `GLB-?`'s LINK BUTTON, NOT A BESPOKE ONE (owner call 2026-11-13:
           *"use sds link button for this"*). `.abv-q__eval-add` was five
           declarations restating what `.cb-link-btn` already is — the registered
           `[SDS: Button] Link` this project uses for *go to where this is done*,
           and the same class the Scoring section's *Modify weightage* and the
           Questions bar's *Edit weightage* are drawn with. Three links to three
           other places on one record, one shape. The private class is deleted
           rather than left unused. */''}
       <button class="cb-link-btn" type="button" data-abv-eval-goto>Add evaluators</button>`;
  return `<div class="abv-q__eval abv-q__eval--ref">
    <span class="cb-field__label">Evaluators${dot}</span>
    ${body}
  </div>`;
}

/* ---- Locked "from the library" (owner call 2026-11-03) ---------------------
   A borrowed assessment is the library's — its questions, resources and settings
   are the same everywhere it is used, so they are read-only here and edited in the
   library. Only the course-placement fields (name, description, instructions,
   purpose, evaluator) can change. The banner is `CRS-03`'s `attachLockedNoteHtml`
   and the LO panel's `lockedBannerHtml`, the same component so the two read alike;
   `subject` names what is locked in this spot. `lockRegion` is a DOM pass modelled
   on `lo-authoring-panel.js` — it disables inputs and strips the authoring
   affordances inside the marked region after render, rather than threading a
   read-only flag through every renderer. */
const LOCK_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const EXTERNAL_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';
function lockedBannerHtml(subject) {
  if (!libRef) { return ''; }
  return `
    <div class="sds-alert sds-alert--info lms-locked-alert abv-locked-note" role="note">
      <span class="sds-alert__icon">${LOCK_ICON}</span>
      <div class="sds-alert__body">
        <p class="sds-alert__text">${esc(subject)} come from the library, so they are the same everywhere this assessment is used. Edit them in the library.</p>
      </div>
      <a class="cb-link-btn sds-alert__action" href="${esc(libRef.href)}" target="_blank" rel="noopener">Edit in library${EXTERNAL_ICON}</a>
    </div>`;
}
/* Disable a region in place and take its authoring controls out of reach — the
   inputs go read-only, the selects and buttons disabled, the rich-text surfaces
   uneditable. `[data-abv-keep]` opts an element back OUT (the evaluator field,
   the Edit-in-library link). Called after each render of a locked surface. */
/* 🚩 THE AFFORDANCES A FULLY LOCKED REGION ALSO LOSES — `lo-authoring-panel`'s
   `LOCK_STRIP_ALL`, same list and same reason. A dropdown's CHEVRON is a promise
   (*there is a list behind this*) and a field that keeps it while refusing to open
   is worse than one that never offered: the admin presses, nothing happens, and the
   surface reads as broken rather than as closed. The LIST goes with it — a portalled
   overlay with nothing left to open it. Settings panel only (`all`); the question
   cards keep their accordion. */
const LOCK_STRIP_ALL = '.folder-filter__chevron, .folder-filter__list, .lms-dd__chip-x';

function lockRegion(root, all) {
  if (!root) { return; }
  if (all) { root.querySelectorAll(LOCK_STRIP_ALL).forEach(elm => elm.remove()); }
  /* The overview is never locked — its name, description, instructions and the two
     placement fields stay editable in a course — so anything inside `.ab-ov` or a
     `[data-abv-keep]` island (and the banner itself) is skipped. The accordion
     toggle and the expand-all switch are VIEW controls, not editing — a locked
     question is still read: expandable, just not changeable (owner call
     2026-11-03) — so they are kept too. */
  const keep = elm => elm.closest('.ab-ov') || elm.closest('[data-abv-keep]')
    || elm.closest('.sds-alert') || elm.closest('[data-abv-toggle]')
    || elm.closest('[data-abv-collapse-all]');
  root.querySelectorAll('[contenteditable="true"]').forEach(elm => {
    if (keep(elm)) { return; }
    elm.setAttribute('contenteditable', 'false'); elm.setAttribute('aria-readonly', 'true');
  });
  root.querySelectorAll('input, textarea').forEach(elm => {
    if (keep(elm)) { return; }
    elm.readOnly = true; elm.setAttribute('aria-readonly', 'true');
  });
  root.querySelectorAll('select, button').forEach(elm => {
    if (keep(elm)) { return; }
    elm.disabled = true;
  });
}

/* Only the fields this view owns. Merged over the stored record by `save()`. */
/* 🚩 NINE SETTINGS WERE MISSING FROM THIS LIST UNTIL 2026-11-05, and nothing
   said so — they were written into `state` by `DOM-146`, drawn correctly in the
   panel, and then DROPPED on save, because this function is the only thing that
   decides what reaches the store. Repetitions, attempts, early exit,
   randomisation and all four Result-display switches went back to their defaults
   the next time the record was opened, silently, on every save this builder has
   ever done.
   It surfaced because `GLB-45` cannot track a field that does not round-trip:
   ten of the owner's seventeen version triggers are settings, and nine of them
   could never have produced a diff. `ASM-02.B`'s `record()` has had the full list
   since it was built, so this is that list ported — the names and the 1/0 casts
   are its, not new ones, so the two builders write one shape. §12. */
function toRecord() {
  return {
    id: state.id || uid('asm'),
    code: state.code || '',
    title: state.title.trim() || 'Untitled assessment',
    description: state.description,
    status: state.status,
    passingScore: state.passingScore,
    timeLimitMinutes: state.timeLimitMinutes,
    instructions: state.instructions,
    assessmentType: state.assessmentType,
    requiresEvaluation: requiresEvaluation() ? 1 : 0,
    lastModified: new Date().toISOString().slice(0, 10),
    items: JSON.parse(JSON.stringify(state.items)),
    materials: JSON.parse(JSON.stringify(state.materials || [])),
    folderId: state.folderId || null,
    evaluatorIds: (state.evaluatorIds || []).slice(),
    /* 🚩 BOTH SPELLINGS, like `maxAttempts`/`attemptsAllowed` above — the array
       because it is the value, the single because every reader that has not been
       taught about the array would otherwise see *no evaluator*. */
    evaluatorId: (state.evaluatorIds || [])[0] || null,
    coursePurpose: state.coursePurpose || 'general',
    reuse: state.reuse || null,

    /* THE SEEDED RECORD'S OWN NAMES, where the form's differ. `attemptsAllowed`
       lands on `maxAttempts` and the single `randomizeScope` is split back across
       the two flags the seed carries — §12.71 is that disagreement, recorded
       rather than resolved here, exactly as `ASM-02.B` records it. Both spellings
       are written: the seed's because `fromSeed` and the player read it, and the
       form's because `GLB-45` diffs the FORM's shape and a baseline that had to
       be translated on the way in is a baseline that can be translated wrongly. */
    maxAttempts: state.attemptsAllowed,
    attemptsAllowed: state.attemptsAllowed,
    randomizeQuestions: (state.randomizeScope === 'question' || state.randomizeScope === 'both') ? 1 : 0,
    randomizeOptions: (state.randomizeScope === 'option' || state.randomizeScope === 'both') ? 1 : 0,
    randomizeScope: state.randomizeScope,
    randomizationPool: state.randomizationPool,

    estimatedDuration: state.estimatedDuration,
    allowRepetitions: state.allowRepetitions,
    earlyExitBehavior: state.earlyExitBehavior,
    allowQuestionNavigation: state.allowQuestionNavigation ? 1 : 0,
    showAnswersWhen: state.showAnswersWhen,
    showCorrectAnswers: state.showCorrectAnswers ? 1 : 0,
    showCorrectIncorrectLabels: state.showCorrectIncorrectLabels ? 1 : 0,
    hideQuestionsAnsweredCorrectly: state.hideQuestionsAnsweredCorrectly ? 1 : 0,

    /* GLB-45. Carried through every save so a draft save cannot lose the
       baseline; only `publishBaseline()` ever changes what is in it. */
    versionNo: state.versionNo || 1,
    publishedSnapshot: state.publishedSnapshot || null,
  };
}

/* What a record created here needs and this form does not ask for — `ASM-02.B`'s
   list, because a record has to be complete whichever builder made it. */
function creationDefaults() {
  return {
    attemptScoring: 'highest', singleSession: 0, writeVerifiedSkill: 0,
    isRecertExam: 0, feedbackPolicy: 'after_all_attempts',
    questionDisplay: 'all_at_once', feedbackTiming: 'at_end',
    maxAttempts: 0, proctoring: 'none',
    randomizeQuestions: 0, randomizeOptions: 0,
    showAnswersWhen: 'when_passed', showCorrectAnswers: 1,
    owner: { name: 'You', imageUrl: null },
    learnersAttempted: 0, learnersPassed: 0, passRatePct: null,
    verifiedSkills: [], attachments: [],
  };
}

/* =============================================================================
   Render — ONE page, sections top to bottom
   ========================================================================== */

function render() {
  pendingDirty();
  const qs = questions();
  hostEl.innerHTML = `
    ${/* The content error banner is NOT here any more (owner call 2026-11-04) — it
         is the first thing inside the overview card, see `overviewHtml`. */''}
    ${overviewHtml()}
    ${/* 🚩 THE HEADER IS DRAWN ON AN EMPTY PAPER TOO (owner call 2026-11-10:
         *"show the questions header by default with this add question
         button"*). It was gated on `qs.length`, so a new assessment showed an
         *Add question* strip hanging off the bottom of the overview card with
         nothing naming what it added TO — and the section it belongs to only
         appeared after the thing it was supposed to introduce. The heading, its
         0 badge and the divider above them are what say *this is where the
         paper starts*, which is exactly the statement an empty one needs most.
         🚩 WITHHELD ONLY WHEN THERE IS NOTHING TO INTRODUCE AND NOTHING TO ADD:
         a borrowed assessment with no questions is read-only, so the section
         would be a heading over an empty space with no control under it. */''}
    ${!locked || qs.length ? questionsHeaderHtml(qs.length) : ''}
    ${/* The library-lock banner sits BELOW the Questions header (owner call
         2026-11-03), on the same measure as the cards, introducing the read-only
         run of questions. */''}
    ${locked && qs.length ? `<div class="cb-view abv-locked-wrap">${lockedBannerHtml('These questions')}</div>` : ''}
    ${qs.map((q, i) => questionSectionHtml(q, i)).join('')}
    ${locked ? '' : (qs.length ? addRowHtml() : addEmptyHtml())}
    ${deletedSectionHtml()}`;
  if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind(hostEl); }
  /* A borrowed assessment's questions are the library's — disabled here, edited
     there. The overview is skipped inside `lockRegion`, so the placement fields
     stay live. The host carries the flag so the CSS can quiet the card chrome. */
  hostEl.classList.toggle('abv-is-locked', locked);
  if (locked) { lockRegion(hostEl); }
  renderAside();
}

/**
 * The host's own column: what the band used to hold.
 *
 * Painted from here rather than left to the page, because the KIND LINE is the
 * component's (`chromeHtml` knows the record's code) and the illustration is the
 * component's asset. What the page owns is where the column sits — one
 * `grid-column` in its own stylesheet — which is the only part of this that is
 * a page decision.
 */
function renderAside() {
  const box = cfg.asideEl;
  /* 🚩 BOTH HALVES OF THE CONTRACT (2026-11-11), the pair `DOM-145` states for
     its own switch. This read `if (!box) return` — enough while *not aside*
     meant *band*, and ambiguous the moment `'none'` arrived: a host that passed
     an `asideEl` with `hero: 'none'` would have got a column and no band, which
     is `'aside'` arrived at by accident rather than asked for. The host has to
     SAY which mode it wants and have somewhere to put the column. No live
     caller does this; the guard is here so none can start. */
  if (!box || cfg.hero !== 'aside') { return; }
  /* 🚩 ONE WRAPPER, and it is load-bearing rather than tidy: the column is as
     tall as the form beside it, so on an assessment with questions a
     bottom-anchored block sits a thousand pixels down and the three columns read
     as dead space for the whole first screen (measured: kind line at y=912 in a
     900px window). The wrapper is what the stylesheet makes sticky. */
  /* 🚩 `--floor`, AND ONLY THIS BUILDER ADDS IT (2026-11-13). `.rec-aside` is
     `ILT-02`'s column too, with its own artwork; the owner's two calls here are
     about THIS picture — half opacity, more air under the word, run to the
     screen's bottom corner — so the treatment rides a modifier rather than the
     shared class. The host owns the element, so the class goes on by hand; it is
     idempotent, and `renderAside` is called on every repaint. */
  box.classList.add('rec-aside--floor');
  box.innerHTML = `
    <div class="rec-aside__inner">
      <p class="rec-aside__kind loe-name__meta" data-abv-chrome>${chromeHtml()}</p>
      ${/* 🚩 A DIFFERENT PICTURE, AND A QUIETER ONE (owner call 2026-11-13:
           *"use the attached illustration with 50% opacity instead of the
           current illustration. place it like in the UI reference image"*).
           The desk scene was a FIGURE — a person at work, mid-action — which
           is right inside a gradient band framing the top of a record and
           wrong in a page margin: a face in the corner of the screen is the
           one thing the eye goes to, and the thing it is beside is a form
           being filled in. The clipboard is an object, not a scene, and at
           half opacity it is texture rather than content. The intrinsic size
           is the asset's own 1199×1312 so the browser reserves the right box
           before it loads; the CSS caps the drawn width. */''}
      <img class="rec-aside__art" src="../src/assets/img/asm-overview-clipboard.webp"
           alt="" width="1199" height="1312">
    </div>`;
  if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind(box); }
}

/* THE QUESTIONS SECTION HEADER (owner call 2026-11-03: *"Have a header call
   'Questions' with a number badge to show number of questions and on the right
   have a toggle to collapse all/expand all questions"*).
   ---------------------------------------------------------------------------
   The overview card is the paper's cover; this is the line that opens the paper
   itself — a heading, the count as a badge beside it, and the bulk disclosure on
   the right. `state.allOpen` is the view flag the toggle flips; a question is open
   when it is set OR when it is the single `openQ`, so the one-at-a-time accordion
   and expand-all coexist (see `questionSectionHtml`). Only rendered when there is
   at least one question — on an empty paper the add row is the whole story. */
function questionsHeaderHtml(count) {
  const allOpen = !!state.allOpen;
  return `
    <div class="cb-view abv-qhead">
      <div class="abv-qhead__bar">
        <div class="abv-qhead__left" data-abv-qhead-left>
          <h2 class="abv-qhead__title">Questions</h2>
          <span class="abv-qhead__badge">${count}</span>
          ${deletedTagHtml()}
        ${/* AN SDS SWITCH, NOT A TEXT BUTTON (owner call 2026-11-03). The label is
             constant — *Expand all* — and the switch carries the state: on means
             every card is open, off means not. Collapsing any single card flips
             `allOpen` off (see the toggle handler), so the switch always tells the
             truth about whether the whole paper is expanded.

             🚩 AND IT ARRIVES WITH THE FIRST QUESTION (owner call 2026-11-10:
             *"on adding a question, start showing the expand all toggle as
             well"*). The header itself is now drawn on an EMPTY paper, where a
             control offering to expand all of nothing is a switch that cannot
             be wrong because it cannot do anything — the shape `GLB-18`'s own
             rule warns about. The heading and its 0 badge still say what the
             section is; the switch appears when there is something to switch. */''}
        ${/* 🚩 IT MOVED TO THE LEFT, BESIDE THE HEADING (owner call 2026-11-13:
             *"place expand all on the left near the questions header"*). It sat
             at the far right of a 737px bar, which put the control that acts on
             the LIST as far as the row allows from the heading that names the
             list — and once the bar grew real actions on the right (below), a
             view switch among them would have read as a third action rather
             than as a property of the section. Left is where it belongs: the
             heading, how many there are, and how they are shown. */''}
        ${count ? `
        <label class="abv-qhead__switch">
          ${/* 🚩 SWITCH FIRST, THEN THE LABEL (owner call 2026-11-13: *"place the
               toggle in front of text like in sds"*) — which is not a new rule
               but the 2026-11-02 platform call (*"for toggle based settings,
               place the toggle in front of the text instead of right, this is
               the platform pattern"*) reaching the last toggle that had escaped
               it. That pass moved `.cb-toggle-row` and `.lap-toggle-row`, the
               two shared classes; this one is the builder's own and so was not
               in either. `[SDS: Toggle 21263-36706]` is switch · 8px · label:
               the state is read first and the words explain it. */''}
          <button class="sds-toggle" role="switch" type="button" data-abv-collapse-all
                  aria-checked="${allOpen ? 'true' : 'false'}"
                  aria-label="Expand all questions"></button>
          <span class="abv-qhead__switch-label">Expand all</span>
        </label>` : ''}
        </div>
        ${/* THE BAR'S ACTIONS (owner call 2026-11-13: *"on the right have add
             question button after 1 question is added and after 2 questions are
             added have a link button on the left of add questions to say 'edit
             weightage' which basically opens the settings panel on the question
             weightage section"*).
             ---------------------------------------------------------------
             🚩 BOTH ARRIVE WITH THE COUNT THAT MAKES THEM TRUE, which is one
             rule applied twice and the same one the Expand all switch already
             follows. **Add** appears at one question, because on an empty paper
             `DOM-132`'s own large button IS the add and a second one in the bar
             would be two offers to do the first thing. **Edit weightage**
             appears at two, because weightage is a question's share of the
             result and a single question's share is 100% — a link to tune a
             split that cannot be split is a dead end wearing an affordance.
             🚩 THE ADD HERE IS SECONDARY, and the large primary after the last
             card stays as it is. They are not the same act in the same place:
             this one is a toolbar control for a list you are looking at, that
             one is *append to the end* where the end is. One primary in the
             region, which is `[SDS: Buttons]`' rule, and it is the one at the
             point of insertion.
             🚩 THE LINK OPENS THE PANEL BY CLICKING ITS OWN NAV ROW rather
             than scrolling the page by hand — see the handler. */''}
        ${count ? `
        <div class="abv-qhead__acts">
          ${count > 1 ? `
          <button class="cb-link-btn abv-qhead__wt" type="button" data-abv-weightage>
            Edit weightage
          </button>` : ''}
          <button class="cf-btn cf-btn--secondary abv-qhead__add" type="button"
                  data-abv-add aria-haspopup="menu" aria-expanded="false">
            ${ICONS.plus} Add question ${ICONS.chev}
          </button>
        </div>` : ''}
      </div>
    </div>`;
}

/* =============================================================================
   *2 deleted* — the count beside the Questions badge (owner call 2026-11-05)
   -----------------------------------------------------------------------------
   The one piece of `GLB-45` an assessment needs and no other record does. Every
   other pending change is a VALUE, so it can be shown where the value is: a chip
   under the field, a dot on the button that opens the pane. A deleted question
   has no field left to hang anything on — the card is gone — so the only honest
   place to say it is the header of the list it left.

   🚩 A TAG, NOT A ROW. A ghost card reading *deleted* would be the paper showing
   a question that is not on it, which is exactly what the admin just said they
   did not want; and the restore for it already exists in two places (the field
   revert on `questions`, and Discard all changes). So this REPORTS, and the
   names ride a `GLB-16` tooltip — *which ones* is the follow-up question, asked
   by hovering, the same shape `DOM-131`'s course list takes.

   🚩 AMBER, BECAUSE IT IS A PENDING CHANGE AND NOT A STATE OF THE PAPER. It
   disappears the moment the deletion is published or discarded, which is what
   makes it a sibling of the banner above it rather than of the grey count badge
   beside it. The LABEL stays body-grey — a status's tone never reaches its text
   (§16, owner call 2026-11-02). */
/* 🚩 THE TAG NOW LEADS TO THE ROWS (owner call 2026-11-27: *"when deleted,
   show that questions as disabled in the accordion at the bottom of the
   question list with a restore icon only, when clicked on 1 deleted, scroll
   user to those questions"*). This reverses *a tag, not a row* above: the
   deleted questions are drawn after the paper (`deletedSectionHtml`), and the
   tag is a button that scrolls there. The names stay on its tooltip. */
function deletedTagHtml(changes) {
  const gone = hasBaseline() && !locked ? deletedQuestions(changes) : [];
  if (!gone.length) { return ''; }
  const names = gone.map(q => q.name || 'Untitled question').join('\n');
  return `<button class="abv-qhead__gone" type="button" data-abv-gone-jump
        aria-label="${esc(`${gone.length} question${gone.length === 1 ? '' : 's'} deleted since the last publish: ${gone.map(q => q.name).join(', ')}. Show them`)}"
        data-tooltip="${esc(names)}">${gone.length} deleted</button>`;
}

/* THE DELETED QUESTIONS, AFTER THE PAPER (2026-11-27 — see `deletedTagHtml`).
   Each is the question card's own shell and head (`.abv-q`), turned inert by
   `--gone`: no grip, no chevron, no body, not draggable — the name, the meta
   line saying it is deleted, and ONE control, Restore. They are not numbered:
   they are not on the paper. Gone on publish (the deletion lands) or discard
   (they all come back). */
const RESTORE_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
function deletedSectionHtml() {
  const gone = hasBaseline() && !locked ? deletedQuestions() : [];
  if (!gone.length) { return ''; }
  /* SIBLINGS, NOT A WRAPPER: the measure reaches only DIRECT children of the
     pane (`#abPaneBody > .abv-q > .abv-q__shell`), so the label is its own
     `.cb-view` row and the cards follow it as ordinary question sections. */
  return `<div class="cb-view abv-gone" id="abvGone">
    <p class="abv-gone__label">Deleted temporarily, removed permanently when changes are published</p>
  </div>
    ${gone.map(q => {
      const name = stemText(q) || q.name || UNTITLED_Q;
      return `<div class="cb-view abv-q abv-q--gone" data-abv-gone="${esc(q.id)}">
        <div class="abv-q__shell" aria-disabled="true">
          <div class="abv-q__head">
            <span class="abv-q__id">
              <span class="abv-q__name">${esc(name)}</span>
              <span class="abv-q__meta">
                <span>${esc(typeLabel(q.questionType))}</span>
                <span class="cb-meta__sep" aria-hidden="true"></span>
                <span>Deleted</span>
              </span>
            </span>
            <button class="sds-btn-icon" type="button" data-abv-restore-q="${esc(q.id)}"
                    aria-label="Restore “${esc(clip(name, 60))}”" data-tooltip="Restore">${RESTORE_ICON}</button>
          </div>
        </div>
      </div>`;
    }).join('')}`;
}

/* ONE deleted question back onto the paper, where it stood in the published
   order — before the first surviving question that followed it there, else at
   the end. Its own fields come back as published; the rest of the paper is
   untouched, so this is not a discard. */
function restoreQuestion(id) {
  const snap = state[UK()] || {};
  const src = (snap.questions || []).find(q => q.id === id);
  if (!src) { return; }
  const copy = JSON.parse(JSON.stringify(src));
  delete copy.name;
  const order = snap.questionOrder || [];
  const at = order.indexOf(id);
  const items = state.items || (state.items = []);
  const after = qList(state).find(q => { const k = order.indexOf(q.id); return k > at; });
  if (at >= 0 && after) { items.splice(items.indexOf(after), 0, copy); }
  else {
    const lastQ = qList(state).slice(-1)[0];
    if (lastQ) { items.splice(items.indexOf(lastQ) + 1, 0, copy); } else { items.push(copy); }
  }
  touch(); render();
  const card = document.getElementById(`abvq-${id}`);
  if (card) { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  LMSToast.success('Question restored');
}

function renderAll() { notify(); render(); }

/* ---- Section 1 · the overview -------------------------------------------- */

/* `ASM-02.B`'s overview, unchanged in everything the owner settled there: the
   gradient band, the hero, the centred white card over its lower edge, the title
   in `OBJ-02`'s treatment, the description as a real SDS field, the three derived
   facts and instructions as objective-style lines.

   ONE difference, and it is the point of this view: the two facts that carry a
   pencil open nothing. They scroll to the field that sets them, because in a
   single-panel builder that field is on this page. */
/**
 * Does this host draw the gradient masthead?
 *
 * 🚩 ONE PREDICATE FOR THREE MODES, asked POSITIVELY (2026-11-11). It was
 * `cfg.hero === 'aside'` written out at four sites — fine while there were two
 * modes, and wrong the moment a third arrived: every one of those four would
 * have had to grow a second clause, and the day one of them did not is the day
 * `'none'` renders an illustration. The band is the thing that varies, so the
 * band is what the name asks about.
 *
 * `'band'` is still the DEFAULT, so a host that passes no `hero` at all is
 * unchanged — which is what `ASM-02.B`'s successor and the usage block above
 * both assume.
 */
function hasBand() { return cfg.hero !== 'aside' && cfg.hero !== 'none'; }

function overviewHtml() {
  const F = LMSSettingsFields;
  const P = window.LMSAssessmentPlayer || {};

  return `
    ${/* 🚩 `--plain` IS THE COMPONENT SAYING *there is no band here*, and it is
         what the stylesheet undoes the band's three effects against (2026-11-11).
         They were written as `.abv-page` rules on 2026-11-10 — correct while
         `ASM-02.C` was the only bandless host — and a second host arriving is
         exactly when a page-scoped rule becomes a copy waiting to happen. One
         modifier, both hosts, and `CRS-03`'s ILT pane (which still draws the
         same wash through `.iev-ov`) is untouched by it. */''}
    <div class="cb-view ab-ov${hasBand() ? '' : ' ab-ov--plain'}">
      ${/* THE SETTINGS GEAR, IN THE BAND (owner call 2026-09-09: *"add a
           settings icon in the gradient container on the right, aligned with
           the overview container"*). Right-aligned to the CARD's measure, not
           the pane's edge, so it reads as belonging to the record rather than
           floating in the artwork.

           ONLY WHERE THE HOST HAS NOWHERE ELSE TO PUT IT (`settings: 'inline'`,
           the default). The 2026-09-09 reasoning was *"this version has no record
           bar of its own to hang it on"* — true of `CRS-03`'s pane, and never
           true of `ASM-02.C`, which has had a record bar all along. So the PAGE
           passes `settings: 'host'` and draws a labelled `⚙ Settings` beside Save
           and Publish (owner call 2026-09-22), the same split `DOM-145` uses for
           the same reason and the same shape `OBJ-02`'s bar has always had. A
           floating gear over the artwork and a labelled button in the bar are one
           control in two places; the bar's is the one that stays, because that is
           where a record's actions live. */''}
      ${/* THE TOOLS ROW ALWAYS RENDERS NOW (2026-09-30), because the paperclip
           is the component's wherever it is hosted — `ASM-02.C` draws its own
           Settings in the record bar (`settings: 'host'`) but has no resources
           control of its own, and the owner's call is for one in *"their
           individual builder"* too. Only the GEAR is conditional. */''}
      ${/* 🚩 THE TOOLS ROW IS THE BAND'S (2026-11-10). It floats right at the
           card's measure because the band gave it somewhere to float — over the
           artwork, clear of the card below. With `hero: 'aside'` there is no
           band, so a right-floating icon above the form was a button with
           nothing to belong to; it moves onto the chrome row inside the card,
           which is `OBJ-02`'s arrangement (owner call: *"align the attachment
           icon with it like we have for video audio type LOs"*). */''}
      ${hasBand() ? `<div class="ab-ov__tools">${toolsHtml()}</div>` : ''}
      ${/* 🚩 NO BAND AND NO ART UNDER `hero: 'aside'` (owner call 2026-11-10,
           `[Figma qQgKJmYhSgDt0UUZdRoMWW 377-25869]`: *"the illustration and the
           'assessment' text goes into the right space"*).
           -------------------------------------------------------------------
           The reason is the one the owner opened with — *the first section now
           has more fields, so the Add question CTA is getting hidden*. The band
           is 264px of masthead above a form that has grown past it; moving the
           art into the page's own empty right-hand columns buys all of that back
           without taking the illustration away.
           🚩 A HOST SWITCH, NOT A REWRITE. `CRS-03`'s pane has no spare columns
           — it is a pane beside a rail — so it keeps the band. Same shape as
           `settings: 'host'` directly above. */''}
      ${!hasBand() ? '' : `
      <div class="ab-ov__art">
        <img class="ap-hero ab-ov__hero" src="../src/assets/img/asm-overview-hero.svg"
             alt="" width="364" height="303">
      </div>`}
      ${/* 🚩 THE PUBLISH BLOCKERS SIT BETWEEN THE BAND AND THE CARD (owner
           call 2026-11-04, corrected the same day: *"I did not mean inside this
           section, I mean above this container but below the illustration"*).
           -------------------------------------------------------------------
           It was the page's first child, which pushed the gradient band — the
           record's masthead — down the screen, so the first thing on an assessment
           was its complaints rather than the assessment. The first attempt put it
           at the top of the card, which is a different thing: inside the details,
           not above them.

           🚩 IT TAKES THE CARD'S STRADDLE RATHER THAN CANCELLING IT. There is no
           flow space here — the card is pulled 72px UP into the band's foot, and
           that overlap is the composition (owner call 2026-09-09). So the banner
           inherits the pull and the card drops to a normal gap behind it: something
           still straddles the band's foot, and it is whatever is first. The whole
           handover is one sibling rule in CSS (`.abv-errwrap--band + .ab-ov__body`),
           so nothing here has to know whether an error exists. */''}
      ${/* 🚩 WITH NO BAND, THE BANNERS GO UNDER THE CHROME ROW (owner call
           2026-12-23: *"this will always be at the top for all LOs, all error
           and other banners always come below it"*) — `GLB-59`'s strip is the
           card's first line; see `rebuildBandBanner`. */''}
      ${hasBand() ? bandHtml() : ''}

      <div class="ab-ov__body">
        ${/* THE RECORD'S CHROME ROW, in `CRS-03`'s pane only (owner call
             2026-09-29: *"add assessment code here as well like we have for ILT
             creation panel inside course"*).
             -----------------------------------------------------------------
             `DOM-145`'s row, built the same way for the same reason: the two
             things nothing else on the card says — what the record IS, and
             WHICH record it is. `.loe-name__chrome` / `.loe-name__meta` /
             `.cb-meta__*` are that component's own classes, used rather than
             copied, so the event's row and the assessment's cannot drift.

             IT REPLACES THE EYEBROW, exactly as ILT's replaces its own. The
             eyebrow says *Assessment* and the row's first part says
             *Assessment*; drawn together they stack one fact twice in two type
             sizes, and the row is the one that stays because it also carries
             the code.

             PANE ONLY. `settings: 'host'` is the page, which has a record bar of
             its own — the same discriminator the settings gear above already
             uses, and the same split `DOM-145` makes with `eventSettings`.
             🚩 So `ASM-02.C` standalone still shows no code anywhere on the card;
             it is in the settings panel's Identity block and nowhere else. ILT
             does not have that gap because its code is an editable field on the
             standalone card. §12.

             🚩 THE CODE IS OMITTED WHEN THERE ISN'T ONE, which for an assessment
             created inside a course is at first always. ILT can always draw its
             identifier because `blank()` assigns `no: 'EVT-00001'` at creation;
             an assessment's `code` is a TENANT BUSINESS CODE typed in Settings
             (`ASM-AML-01` in the seed), not a system number, so there is nothing
             to assign and nothing to invent here. The settings panel already
             says `Issued on first save` for this state — deliberately not
             borrowed into a meta line, where it would read as the code itself. */''}
        ${/* 🚩 ONE HEADER IN BOTH CONTEXTS (owner call 2026-11-03: *"use this same
             header for the assessment when creating individually outside the
             course, right now these headers and spacing are different"*). The
             chrome row below drew in `CRS-03`'s pane ONLY until now; the standalone
             page got a plain `.ap-eyebrow` saying *Assessment* in a different size
             and spacing — the mismatch this closes. It is unconditional now, so the
             two surfaces share the row AND its spacing. The code half stays
             conditional in `chromeHtml`, so a brand-new standalone assessment shows
             just *Assessment* until its code is issued — the same first state the
             pane shows, which is why the long note above no longer branches. */''}
        ${/* 🚩 AND THE CHROME LINE TRAVELS WITH THE ART (2026-11-10). *Assessment ·
             ASM-00001* is the record saying WHAT it is, which is the same job the
             illustration does — so under `hero: 'aside'` the two go to the same
             place and the card opens on its first field. The hook
             (`data-abv-chrome`) moves with it, so `refreshChrome` keeps patching
             the code in without a repaint wherever it now lives. */''}
        ${/* 🚩 THE CHROME ROW IS BACK ON TOP, AND IT IS `OBJ-02`'s (owner call
             2026-11-10: *"bring back the assessments header on top and align the
             attachment icon with it like we have for video audio type LOs"*).
             -------------------------------------------------------------------
             It left for the aside an hour earlier, which emptied the card's first
             row and left the paperclip floating above it with nothing to line up
             against. `.loe-name__chrome` is the row `OBJ-02`'s pane has always
             drawn — the meta line left, the icon buttons right, `space-between` —
             so this is the shared component doing its job rather than a second
             arrangement of the same two things.
             🚩 THE ASIDE KEEPS ITS OWN COPY, at `title/s/bold`. Two statements of
             the same word, deliberately: the aside's is the PAGE's heading for a
             column that is otherwise a picture, this is the RECORD's chrome and
             the thing that carries its code. Worth a look if it reads as a
             duplicate on screen — see the changelog. */''}
        ${/* 🚩 `GLB-59`'s SPACE ITEM BEFORE THE KIND (owner call 2026-12-23: *"do
             this for all types of objects … add this space selector to it as
             well and make this consistent across all"*). Only where the HOST
             asks (`spaceStrip`): the library page does, `CRS-03`'s pane does
             not — an assessment opened inside a course is that course's item,
             and its space is not the question there. The kind line keeps its
             own `<p>` and hook so `refreshChrome` still patches it alone. */''}
        <div class="loe-name__chrome">
          ${cfg.spaceStrip && window.LMSContextStrip ? `
          <div class="lms-ctx">
            ${LMSContextStrip.space({ kind: 'assessment', recordId: state.id || null })}
            <p class="loe-name__meta" data-abv-chrome>${chromeHtml()}</p>
          </div>` : `
          <p class="loe-name__meta" data-abv-chrome>${chromeHtml()}</p>`}
          ${hasBand() ? '' : `<div class="loe-name__actions">${toolsHtml()}</div>`}
        </div>
        ${hasBand() ? '' : bandHtml()}

        ${/* The Name field carries the error framework's `.cb-field` anchor even
             though it is a bespoke `.ab-ov__field` wrapper — `data-cb-key="title"`
             for the banner's jump-link, `has-error` + `.cb-field__err` when a
             publish was attempted with it empty. The course builder gave its own
             bespoke title input the same treatment. */''}
        ${/* `GLB-45`: the reset button at the input's right edge, the chip under
             it. TEXT AND INPUT FIELDS ONLY — that is where the node puts the
             button and the only shape of control it can reach around. */''}
        <div class="ab-ov__field cb-field${shownError('title') ? ' has-error' : ''}" data-cb-key="title">
          <label class="cb-field__label" for="abOvTitle">Name<span class="cb-req">*</span></label>
          ${editRow(`<input class="sds-input" id="abOvTitle" type="text"
                 data-af="title" value="${esc(state.title)}" autocomplete="off"
                 required aria-required="true"
                 placeholder="Name this assessment as learners will see it">`, 'title')}
          ${shownError('title') ? `<p class="cb-field__err">${esc(shownError('title'))}</p>` : ''}
          ${prevSlot('title')}
        </div>

        <div class="ab-ov__field">
          <label class="cb-field__label" for="abOvLead">Description</label>
          ${editRow(`<input class="sds-input" id="abOvLead" type="text" data-af="description"
                 value="${esc(state.description)}" autocomplete="off"
                 placeholder="One line, shown before the learner starts">`, 'description')}
          ${prevSlot('description')}
        </div>

        ${/* =================================================================
             THE THREE DELIVERY NUMBERS, AS FIELDS (owner call 2026-11-12: *"make
             time limit, pass percentage and attempts as input fields here
             itself. remove no. of questions from it. keep these text inputs in 1
             row"*).
             -----------------------------------------------------------------
             They were READ-OUTS with a pencil each — a fact row whose every
             pencil jumped to the settings panel to change a single number. That
             shape earns itself where the thing behind the pencil is a form (the
             attempt RULES are three fields), and not where the thing is one
             number: *70%* with a pencil that opens a panel to type *70* is two
             surfaces for one value.
             🚩 QUESTIONS LEAVES THE ROW RATHER THAN BECOMING A FOURTH FIELD —
             it is the one number here nobody types. It counts what is below it
             on this very page, and the count is printed on the Questions
             section's own heading, which is where a reader is when they care.
             🚩 THE PENCILS GO WITH THE READ-OUTS, and the settings panel keeps
             every one of these fields: this row is the shortcut, not a second
             home. Two inputs over one record field cannot disagree — they write
             the same `state` key through the same handler — but they can be out
             of DATE with each other, which is why `repaintSettings` already
             runs on a write from here.
             ================================================================= */''}
        ${/* `numsHtml` CLOSES ITS OWN ROW (2026-11-25). It used to leave the
             `.ab-ov__nums` div open and this template closed it — so when the
             row became self-contained, that `</div>` closed `.ab-ov__body`
             instead and Instructions, Evaluators and Resources fell out of the
             card's measure (owner-reported: *"why did the width of form not
             consistent?"*). One element, closed where it is opened. */''}
        ${numsHtml()}

        ${/* INSTRUCTIONS AS ONE RICH-TEXT FIELD (owner call 2026-11-03: *"have a
             single rich text field for instructions instead of this adding one by
             one interaction"*).
             ---------------------------------------------------------------------
             It was `CRS-03`'s objectives pattern — one `.sds-input` per line with
             a tick and an add link — which made every instruction a separate field
             and every list a sequence of Adds. One box lets the admin write the
             whole set, bold a word, drop a bullet list where they want one. The
             editor is `CRS-03`'s own `.cb-rte` (B / I / U / • / 1.), so the
             assessment's rich text is the course's rich text.

             🚩 THE RECORD IS NOW HTML, not newline-joined text. `instructionsHtml`
             migrates a legacy plain-text value to `<br>`s on read, and the player
             renders the HTML directly (see `lms-assessment-player.js`). */''}
        ${/* 🚩 THE FIELD IS BEHIND A LINK UNTIL IT IS WANTED (owner call
             2026-11-13: *"have a link button for 'add instructions' and clicking
             on it open this field. don not have this text box upfront"*).
             ---------------------------------------------------------------
             Instructions are OPTIONAL and most assessments never carry any — and
             an empty rich-text box is the largest thing on this card: a toolbar
             of five buttons over 72px of blank surface, sitting between the three
             numbers and the evaluator on every assessment whether or not anybody
             ever types in it. A link is the honest size of an optional field
             nobody has filled in.
             🚩 IT OPENS ON ITS OWN CONTENT TOO, which is what stops this hiding
             work: the gate is *has it been asked for* OR *does it already say
             something*, so a record loaded with instructions draws the editor
             directly and nobody has to find a link to reach text that exists.
             🚩 `instrOpen` IS SESSION STATE, NOT A FIELD. It never reaches
             `toRecord` — whether a box is open is not a fact about the
             assessment, and persisting it would be the form remembering a UI
             mood across a reload.
             🚩 NO WAY TO CLOSE IT AGAIN, deliberately. The admin can empty the
             surface, and an editor that vanished under the cursor that just
             cleared it would be a worse answer than an empty box. It folds back
             to the link on the next render after the text is gone. */''}
        ${!state.instrOpen && !plainText(state.instructions) ? `
        <div class="ab-ov__field">
          <button class="cb-link-btn" type="button" data-abv-instr-add>
            ${ICONS.plus} Add instructions
          </button>
        </div>` : `
        <section class="ab-ov__sec">
          ${/* 🚩 IT CARRIES `.cb-field__label` NOW (owner call 2026-11-10: *"make
               this field header"*). It was `title/xxs/bold` at the title colour —
               a SECTION heading, which is what it was when the card had sections.
               It has one, and the thing under it is a field like the three above
               it, so a 16/700 heading between *Description* and *Evaluators* made
               the same kind of label shout in the middle of a quiet run.
               🚩 THE CLASS, NOT A COPY OF ITS VALUES. `.cb-field__label` is 12px
               on `CRS-03` and 14 here (`#abPaneBody`, owner call 2026-09-04), so
               restating the type on `.ab-ov__sec-title` would have pinned this
               one label to whichever page it was measured on. `.ab-ov__sec-title`
               keeps only what is NOT the label's — a block-level flex row.
               🚩 STILL AN `<h3>`. The look changes, the document outline does
               not: `.ab-ov__sec` is a real section and this is still its name. */''}
          <h3 class="ab-ov__sec-title cb-field__label">Instructions<span class="lms-info-dot" tabindex="0" role="note"
                aria-label="Shown on the screen before the learner starts. The timer and the attempt rules are rendered alongside automatically — do not restate them here."
                data-tooltip="Shown on the screen before the learner starts. The timer and the attempt rules are rendered alongside automatically — do not restate them here.">${ICONS.info}</span></h3>
          <div class="cb-rte">
            ${rteBarHtml()}
            <div class="cb-rte__surface" contenteditable="true" role="textbox"
                 aria-multiline="true" data-abv-instr-rte
                 data-placeholder="What the learner should know before starting"
                 >${instructionsHtml()}</div>
          </div>
          ${/* 🚩 THE REVERT GOES BESIDE THE CHIP HERE, NOT AT A RIGHT EDGE. A
               rich-text surface has no edge that means anything — a 20px reset
               floating against a `.cb-rte` reads as one of its own tools — and
               the chip is already the thing saying what it would go back to.
               Owner call 2026-10-27, on the object editor's content field. */''}
          ${prevSlot('instructions', true)}
        </section>`}

        ${/* THE EVALUATOR, BELOW INSTRUCTIONS, STANDALONE ONLY (owner call
             2026-11-10: *"lets bring the evaluator field outside below
             instructions field in standalone case"*).
             -----------------------------------------------------------------
             🚩 IT IS THE SAME FIELD, NOT A COPY — `evaluatorField` reads and
             writes the one `state.evaluatorIds`, so this box, the settings
             panel's and every manually graded question's are three controls over
             one value. *"this field as same as the the field within these type of
             questions"* is literally what the shared component already does; the
             only new thing here is WHERE it is drawn and WHEN it is live.

             🚩 OFF UNTIL THERE IS SOMETHING TO GRADE. `requiresEvaluation()` is
             the gate — a paper of MCQs is scored by the machine and has no use
             for an evaluator, so the field is present (so the admin knows it
             exists) and disabled (so it cannot be filled with an answer to a
             question nobody asked). The reason rides the box as a `GLB-16`
             tooltip; see `evaluatorField`'s disabled variant.

             🚩 IN A COURSE IT IS THE PLACEMENT ROW'S, not this one — one
             instance per surface, which is why this is an `else` and not an
             addition. **And that one is gated identically** (owner call
             2026-11-12). This note used to say the placement's evaluator is
             never gated, on the reasoning that a course can name its grader
             before the library assessment has grown its first manual question.
             The owner reversed it, and the reversal is the stronger half of the
             argument: naming a grader for a paper that has nothing to grade is
             not getting ahead, it is filling in an answer to a question nobody
             asked — the same sentence this gate was written for one surface
             over. A field that behaves one way in the standalone builder and
             another in a course is also two rules for one control, which is the
             thing the shared component exists to prevent.

             🚩 `badge: false`, like every repeat. The `GLB-45` revert chip
             belongs to the field's home in the settings panel; four controls
             each offering to undo the same edit is the thing that flag exists
             to stop. */''}
        ${!inCourse && window.LMSAssessmentSettings && LMSAssessmentSettings.evaluatorField ? `
        ${/* 🚩 THE FIELD'S HOME, AS OF 2026-11-13 — the settings panel's instance
             and the per-question ones were both removed by the same two owner
             calls, so this is the only place an evaluator is picked in the
             standalone builder. Two things follow from that and both are here:
             `data-cb-key` makes it the target every pointer resolves against
             (the question cards' *Add evaluators*, and the publish error, which
             used to route into the panel), and **`badge` is no longer false** —
             `GLB-45`'s revert chip was suppressed on every repeat because it
             belonged to the field's home, and this is now the home.
             🚩 THE KEY IS NOT RESTATED ON THIS WRAPPER. `LMSPeopleSearch.html`
             already writes `data-cb-key` from its `key`, and a second element
             carrying the same one means `paintFieldErrors` reddens a div with no
             styling and `flashField` flashes the wrapper instead of the box. */''}
        <div class="ab-ov__eval">
          ${LMSAssessmentSettings.evaluatorField(state, { people: evaluatorPeople }, {
            scope: 'overview',
            disabled: !requiresEvaluation(),
            disabledTip: EVAL_OFF_TIP,
          })}
        </div>` : ''}

        ${/* COURSE-PLACEMENT FIELDS (owner call 2026-11-03), BELOW Instructions
             (owner call 2026-11-03: *"place these below instructions field"*). Only
             in a course, and `data-abv-keep` so they stay editable even when a
             borrowed assessment locks everything else: how this placement uses the
             assessment, and who grades its manual answers here — the per-placement
             override, the same search-and-add the settings panel draws. */''}
        ${inCourse ? `
        <div class="ab-ov__placement" data-abv-keep>
          <div class="ab-ov__field">
            <label class="cb-field__label">Assessment purpose${PURPOSE_INFO}</label>
            ${window.LMSDropdown ? LMSDropdown.html({
              value: state.coursePurpose || 'general',
              options: COURSE_PURPOSES.map(([v, l]) => ({ value: v, label: l })),
              attrs: 'data-af="coursePurpose"',
              ariaLabel: 'Assessment purpose',
              placeholder: false,
            }) : ''}
          </div>
          ${/* 🚩 ITS OWN SCOPE (2026-11-06). Defaulting it to `settings` was
               harmless while the panel was the only other instance and the two
               were never on screen together — open the panel over a course
               placement and they are: one shared query filtering both boxes from
               one keystroke, and two elements answering to one `aria-controls`
               id. The scope is what separates them. */''}
          ${/* 🚩 OFF UNTIL THERE IS SOMETHING TO GRADE (owner call 2026-11-12:
               *"add the same logic of keeping it disabled until a short answer
               or file upload question is added with hover tooltip. We already
               implemented this in standalone assessment builder"*).
               `requiresEvaluation()` and `EVAL_OFF_TIP` are the standalone
               overview's, passed verbatim rather than restated — the predicate
               is *some question is `manualGrade`*, which is short answer and
               file upload today, and the tip is that predicate read aloud. If a
               third type ever joins them both surfaces change at once, which is
               the whole point of sharing the pair. */''}
          ${window.LMSAssessmentSettings && LMSAssessmentSettings.evaluatorField
            ? LMSAssessmentSettings.evaluatorField(state, { people: evaluatorPeople }, {
              scope: 'placement',
              badge: false,
              disabled: !requiresEvaluation(),
              disabledTip: EVAL_OFF_TIP,
            })
            : ''}
        </div>` : ''}

        ${/* RESOURCES, BELOW THE EVALUATORS (owner call 2026-11-24) — under
             whichever evaluator row this host draws (the overview's, or the
             placement's in a course). */''}
        ${resourcesRowHtml()}

        ${/* 🚩 THE SETTINGS SECTION IS GONE ENTIRELY (owner call 2026-10-01:
             *"remove this from here"*). It had already lost pass mark and time
             limit on 2026-09-09, when the settings panel arrived and the same
             field in two places became two places to read a different number
             from. Assessment type was the last thing in it, so removing that
             removed the section — an empty `.ab-ov__sec` is a rule and 32px of
             air announcing nothing.

             🚩 THAT LEAVES `assessmentType` WITH NO CONTROL ON THIS SURFACE. The
             value is still stored, still read on save, and `ASM-02.B` still
             edits it — so the two versions now disagree about whether it is
             editable. Recorded as §12.148 rather than quietly given a new home:
             where Pre / Post is chosen is a decision, not a layout detail. */''}
      </div>
    </div>`;
}

/**
 * THE THREE DERIVED FACTS, AUTHORED ONCE.
 * ---------------------------------------------------------------------------
 * `overviewHtml` drew them and `refreshFacts` drew them again from a second copy
 * of the same literal — a fork of exactly the kind the build rules forbid, and
 * it is how a gate on one of them would have drifted: the card renders without a
 * pencil and the first keystroke patches it back in.
 *
 * 🚩 NO PENCILS ON A BORROWED ASSESSMENT (owner call 2026-11-04). The pencil
 * is a jump to the settings field that sets the value, and on a library copy that
 * field is the LIBRARY's — read-only here, with the banner above the questions
 * carrying the only real route. A control that scrolls you to something you cannot
 * change is a dead end wearing an affordance. The VALUES stay: *30 min* and *80%
 * to pass* are what the admin came to read, which is the same argument the lock's
 * look makes one pane over. The question count never had a pencil (it is derived
 * from the paper, not set), so it is unaffected either way.
 */

/* 🚩 THE FACT ROW IS GONE (owner call 2026-11-12: *"make time limit, pass
   percentage and attempts as input fields here itself. remove no. of questions
   from it"*) — `factsList`, `attemptsFact`, `factsHtml` and `FACT_ICON`'s four
   glyphs with it. What it did is `numsHtml` now: three fields instead of three
   read-outs with pencils that opened a panel to type one number.
   WHAT THE DELETED CODE KNEW, kept because the next person will need it:
     · `attemptsAllowed === 0` means UNLIMITED; `> 0` is the limit itself.
     · `allowRepetitions: 'never'` OVERRIDES the number — one sitting whatever
       `attemptsAllowed` says — which is why the Attempts field disables itself
       in that state rather than showing a number nobody can honour.
     · the Questions count was the only DERIVED one, which is why it is the one
       that left rather than becoming a fourth field.
   The icons went too: a labelled field does not need a glyph to say what it
   measures, and `FACT_ICON`'s were the only four in the file. */
/* The facts are DERIVED, so they are patched in place rather than re-rendered
   with the page: a repaint on every keystroke in the pass-mark field would take
   the caret out of it (§16). Same rule `CRS-03` follows for its objectives. */
/* The chrome row's contents, authored once so `refreshChrome` cannot draw a
   different row from the one `render` drew. */
/**
 * The kind line. **The kind, and nothing else.**
 *
 * 🚩 THE CODE IS NOT HERE ANY MORE (owner call 2026-11-10: *"dont show this code
 * here and in the right illustration section as well"*). It rode this line from
 * the day the line was written, on the reading that a record's chrome states
 * what it is AND which one it is — true of a crumb, and not true of a line whose
 * whole visible job on these two surfaces is to label a column and a card.
 *
 * 🚩 DROPPED FOR BOTH HOSTS, not switched off per host. *One header in both
 * contexts* is an owner call of 2026-11-03 (*"use this same header for the
 * assessment when creating individually outside the course, right now these
 * headers and spacing are different"*), and branching the CODE on the host is
 * how two surfaces that are supposed to be one start disagreeing again.
 *
 * 🚩 NOTHING IS LOST: `DOM-146`'s Identification section draws the assessment
 * number as a read-only field, which is where a record's issued identifier
 * belongs — beside the rest of its identity rather than as a suffix on a label.
 * `state.code` is still read, written and published; it is this LINE that stops
 * printing it.
 */
function chromeHtml() {
  return `<span class="cb-meta__part">${ICONS.assessment}Assessment</span>`;
}

/* PATCHED, NOT REPAINTED — the same reason `refreshFacts` exists. The code is
   typed into the settings panel with the card visible behind it, and a full
   `render()` on every keystroke takes the caret out of the field being typed
   in. */
function refreshChrome() {
  /* 🚩 THE ASIDE FIRST (2026-11-10). Under `hero: 'aside'` the chrome line lives
     in the HOST's own column, which is outside `hostEl` — so looking only inside
     the pane would find nothing and the code would never appear without a full
     repaint. */
  const html = chromeHtml();
  /* 🚩 EVERY COPY, NOT THE FIRST ONE FOUND (2026-11-10). Under `hero: 'aside'`
     the line is drawn TWICE — the record's chrome row inside the card and the
     page's heading in its own column — and the second lives outside `hostEl`.
     Patching one left the other showing an assessment with no code. */
  [...hostEl.querySelectorAll('[data-abv-chrome]')]
    .concat(cfg.asideEl ? [...cfg.asideEl.querySelectorAll('[data-abv-chrome]')] : [])
    .forEach(n => { n.innerHTML = html; });
}

function refreshFacts() {
  const host = hostEl.querySelector('[data-abv-facts]');
  if (!host) { return; }
  /* 🚩 IT REPAINTS THE FIELD ROW NOW, not a fact row (2026-11-12). The host
     attribute kept its name so every existing caller still finds it, and what
     it finds is three inputs — which is why no path that fires on a keystroke
     in those inputs may call this. */
  host.outerHTML = numsHtml();
}
/* The three delivery numbers, authored once: `overviewHtml` draws them with the
   page and `refreshFacts` repaints them when the SETTINGS panel changes one of
   the same fields. Never on a keystroke from the row itself — see the write
   handler. */
function numsHtml() {
  const withAttempts = state.allowRepetitions && state.allowRepetitions !== 'never';
  return `<div class="ab-ov__nums${withAttempts ? ' ab-ov__nums--attempts' : ''}" data-abv-facts>
    ${/* 🚩 `GLB-?`'s `.sds-field-unit`, NOT A SECOND UNIT BOX (2026-11-13,
         answering *"is this correct sds fields?"* of this row). It was not: the
         unit was a `.ab-ov__num-in` wrapper with the word floating absolutely
         over the input's right padding, in 12px `labelLight` with no plate — a
         private redraw of a component this file's own neighbour already uses
         (`.ab-opt--order`), and a shape `[SDS: Text Field]` does not have. The
         system draws an affix as a FILLED box inside the field's border: 30px
         tall, `bg-neutralGrey-light3`, radius 4 on the trailing corners, the
         word in `body/m/book` `text-neutral-label` — which is what the Email
         type's domain box and the Currency type's code box both are. The
         registered component is already exactly that, so this is a swap of
         markup, not a new rule.
         The reason the unit is inside at all is unchanged, and it is the one
         thing the old comment had right: *min* is not a label (the label says
         what the measure IS) and not a placeholder (it has to survive a value
         being typed). */''}
    <div class="ab-ov__num cb-field">
      <label class="cb-field__label" for="abOvTime">Time limit</label>
      <div class="sds-field-unit">
        <input class="sds-field-unit__input" id="abOvTime" type="number" min="0" max="999"
               data-af="timeLimitMinutes" autocomplete="off"
               value="${state.timeLimitMinutes || ''}" placeholder="No limit"
               ${locked ? 'disabled' : ''}>
        <span class="sds-field-unit__suffix" aria-hidden="true">min</span>
      </div>
      ${/* 🚩 `GLB-45`'s `Previous:` SLOT ON THE CARD'S NUMBER FIELDS
           (2026-12-02). All four are tracked, and the publish summary has
           always listed them — but the form had no slot under any of them, so
           a changed pass mark was reported in the dialog and invisible on the
           page. Found by `GLB-57`'s approver (owner call 2026-12-02: *"user
           lands in the edit mode with changes at field level highlighted"*),
           whose seeded change IS the pass mark. Chip only, no revert: the
           unit box has no edge to hang one on (see `slotInnerHtml`). */''}
      ${prevSlot('timeLimitMinutes')}
    </div>
    <div class="ab-ov__num cb-field">
      <label class="cb-field__label" for="abOvPass">Pass percentage</label>
      <div class="sds-field-unit">
        <input class="sds-field-unit__input" id="abOvPass" type="number" min="0" max="100"
               data-af="passingScore" autocomplete="off"
               value="${esc(String(state.passingScore))}"
               ${locked ? 'disabled' : ''}>
        <span class="sds-field-unit__suffix" aria-hidden="true">%</span>
      </div>
      ${prevSlot('passingScore')}
    </div>
    ${/* 🚩 *ALLOW REPETITIONS* ON THE CARD, ATTEMPTS ONLY WHEN IT MEANS
         SOMETHING (owner call 2026-11-25: *"this will be a dropdown field for
         'allow repetitions' with by default never selected, if user changes to
         if not passed or always, show a small attempts field for user to enter
         the number of attempts"*).
         -------------------------------------------------------------------
         The rule and the count were split across two surfaces — the rule a
         radio group in the Settings drawer, the count a box here that went
         disabled, reading 1, whenever the rule was *Never*. Now the rule is a
         `GLB-23` dropdown in this row and the count appears beside it only for
         *If not passed* / *Always*: a disabled 1 was a field that could not be
         used, and the dropdown already says *one sitting* by saying *Never*.
         The count keeps its meaning — blank or 0 is UNLIMITED, which the
         placeholder says — and the record keeps both fields as they were. */''}
    <div class="ab-ov__num cb-field">
      <label class="cb-field__label">Allow repetitions</label>
      ${window.LMSDropdown ? LMSDropdown.html({
        value: state.allowRepetitions || 'never',
        options: [['never', 'Never'], ['if_not_passed', 'If not passed'], ['always', 'Always']]
          .map(([v, l]) => ({ value: v, label: l })),
        attrs: `data-af="allowRepetitions"${locked ? ' disabled' : ''}`,
        ariaLabel: 'Allow repetitions',
        placeholder: false,
        disabled: !!locked,
      }) : ''}
      ${prevSlot('allowRepetitions')}
    </div>
    ${state.allowRepetitions && state.allowRepetitions !== 'never' ? `
    <div class="ab-ov__num ab-ov__num--attempts cb-field">
      <label class="cb-field__label" for="abOvAttempts">Attempts</label>
      <input class="sds-input" id="abOvAttempts" type="number" min="1" max="999"
             data-af="attemptsAllowed" autocomplete="off"
             value="${state.attemptsAllowed > 0 ? state.attemptsAllowed : ''}"
             placeholder="Unlimited"
             ${locked ? 'disabled' : ''}>
      ${prevSlot('attemptsAllowed')}
    </div>` : ''}
    </div>`;
}


/* ---- Sections 2..n · one per question ------------------------------------ */

/* The same editor `ASM-02.B` shows in its pane, as a section of this page. Two
   changes, both forced by every question being on screen at once:
     · every field carries the question's id through `data-abv-q` on the section,
       because `selectedQ()` has no meaning here — there is no selection;
     · the head gains the row actions the left panel used to own (duplicate,
       move, delete), since that panel is what this version removes. */
/* A QUESTION IS AN ACCORDION (owner call 2026-09-09). Its head is what the
   question IS — the number, the stem, the type — and that is what a closed row
   has to say: "Question 4 · Multiple Choice" with no stem is a list of
   placeholders, and the stem is the only thing that tells two questions apart.

   Collapsed rows stay in the DOM rather than being dropped: the page is the
   paper, and a paper whose middle disappears while you edit the end is not one.
   Only the BODY is hidden. */
function questionSectionHtml(q, i) {
  const F = LMSSettingsFields;
  /* Open when expand-all is on, or when this is the single one-at-a-time card. */
  const open = state.allOpen || state.openQ === q.id;
  /* The head is plain text even though the stem is now rich — a closed row is a
     label, and tags in it would read as the label. `stemText` strips the markup. */
  const stem = stemText(q);
  return `
    <div class="cb-view abv-q${open ? ' is-open' : ''}" data-abv-q="${esc(q.id)}" id="abvq-${esc(q.id)}">
      ${/* The SHELL is the card; the `.cb-view` around it carries the measure
           and the gap, the way every other section on this page does. */''}
      ${/* DRAGGABLE ON THE SHELL, not on the `.cb-view` around it (owner call
           2026-09-24: *"these accordions also should be draggable and
           restructurable"*). The `.cb-view` carries the measure and the gap, so
           dragging it would drag a box wider than the card the pointer is on.

           `draggable` on the CARD and a grip that is only a handle — not
           `draggable` on the grip alone. A card that can be picked up anywhere
           is the behaviour `ASM-02.B`'s outline rows already have, and a grip
           that is the sole drag target is a 16px aim on a 640px card. The grip
           earns its place by SAYING the card moves; the whole card accepts it.

           🚩 The head is a `<button>`, and a button inside a draggable element
           still starts a drag on press-and-move in every current browser — but a
           TEXTAREA inside the open body would be undraggable-by-selection, so
           `dragstart` bails when the gesture starts in a field (see the handler). */''}
      <div class="abv-q__shell" draggable="true">
      <div class="abv-q__head">
        <span class="abv-q__grip" aria-hidden="true" data-abv-grip>${ICONS.grip}</span>
        ${/* The whole head is the toggle, not just the chevron: a 24px target on
             a row this wide is a target you have to aim at. The kebab stops the
             click, because "more actions" is not "open". */''}
        ${/* THE TYPE RIDES WITH THE NUMBER (owner call 2026-11-03: *"move
             multiple choice text along with 'Question 1' text"*). It sat at the
             right edge of the toggle, a column away from the label it qualifies;
             *Question 1 · Multiple Choice* is one fact — which question, of what
             kind — so it reads as one line above the stem. */''}
        <button class="abv-q__toggle" type="button" data-abv-toggle="${esc(q.id)}"
                aria-expanded="${open}" aria-controls="abvqb-${esc(q.id)}">
          <span class="abv-q__chev" aria-hidden="true">${ICONS.chev}</span>
          ${/* 🚩 THE TWO LINES SWAPPED JOBS (owner call 2026-11-13: *"Line 1 -
               Title case 16px - '1. <Question name>'. Line 2 - secondary 12px
               book - '<Type of question> | <Weightage>'"*).
               ---------------------------------------------------------------
               It read *QUESTION 1 · SHORT ANSWER* in 12px caps over the stem in
               body grey, which put the two facts that are the same on every card
               in the loud line and the one fact that tells two cards apart in
               the quiet one. A list is scanned by the thing that differs. So the
               NAME is line one at `title/xxs/medium`, prefixed with its ordinal
               — *1.* carries everything *Question 1* did in two characters — and
               the type drops to the meta line with the weightage beside it.
               🚩 THE WEIGHTAGE IS THE DERIVED PERCENTAGE, not the stored 1–20.
               The weight is an input to a calculation and means nothing without
               every other question's; the percentage is this question's actual
               share of the result, which is what the Weightage tab prints and
               what the owner's *<Weightage>* is asking after. Labelled, because
               a bare *20%* beside a question reads as a pass mark.
               🚩 `.cb-meta__sep`, the vertical rule — this project's separator
               since 2026-11-12, replacing the `·` wherever a meta line is drawn. */''}
          <span class="abv-q__id">
            <span class="abv-q__name${stem ? '' : ' is-empty'}">${i + 1}. ${esc(stem || UNTITLED_Q)}</span>
            <span class="abv-q__meta">
              <span>${esc(typeLabel(q.questionType))}</span>
              <span class="cb-meta__sep" aria-hidden="true"></span>
              <span>Weightage ${weightPct(q)}%</span>
            </span>
          </span>
        </button>
        ${/* MOVE UP / DOWN, OUT OF THE KEBAB (owner call 2026-11-03: *"bring move
             up and move down outside beside the kebab menu as up and down
             arrows"*). The two most-used reorder actions are one click on the head
             now; Duplicate and Delete stay in the kebab. Disabled at the ends,
             the same rule the menu rows carried. */''}
        <button class="sds-btn-icon abv-q__move" type="button"
                data-abv-move="up" data-abv-move-id="${esc(q.id)}"
                aria-label="Move question ${i + 1} up" data-tooltip="Move up"
                ${i === 0 ? 'disabled' : ''}>${ICONS.arrowUp}</button>
        <button class="sds-btn-icon abv-q__move" type="button"
                data-abv-move="down" data-abv-move-id="${esc(q.id)}"
                aria-label="Move question ${i + 1} down" data-tooltip="Move down"
                ${i === questions().length - 1 ? 'disabled' : ''}>${ICONS.arrowDown}</button>
        <button class="sds-btn-icon" type="button" data-abv-menu="${esc(q.id)}"
                aria-label="Actions for question ${i + 1}" aria-haspopup="menu"
                data-tooltip="More actions">${ICONS.kebab}</button>
      </div>

      <div class="abv-q__body" id="abvqb-${esc(q.id)}"${open ? '' : ' hidden'}>
        <div class="cb-settings ab-form">
          ${/* QUESTION AS RICH TEXT (owner call 2026-11-03). The stem takes the
               same `.cb-rte` editor the Instructions field above it uses — one
               toolbar definition (`rteBarHtml`), so the question's rich text and
               the assessment's rich text cannot drift. The record is HTML now;
               `stemText` strips it wherever a plain string is needed (the head,
               the delete dialog, validation) and the player renders the markup. */''}
          ${/* The stem is a bespoke `.cb-field` rather than `F.field` so its error
               can be keyed PER QUESTION (`q:<id>:stem`): `F.field`'s shared hook is
               keyed by the bare field name and would redden every question's stem at
               once. `data-cb-key` is the same anchor the banner's jump-link scrolls
               to. */''}
          <div class="cb-field${qErr(q, 'stem') ? ' has-error' : ''}" data-cb-key="q:${esc(q.id)}:stem">
            <label class="cb-field__label">Question<span class="cb-req">*</span></label>
            <div class="cb-rte ab-stem-rte">
              ${rteBarHtml()}
              <div class="cb-rte__surface ab-stem-rte__surface" contenteditable="true" role="textbox"
                   aria-multiline="true" data-abv-stem-rte aria-label="Question"
                   data-placeholder="What are you asking?"
                   >${stemHtml(q)}</div>
            </div>
            ${qErr(q, 'stem') ? `<p class="cb-field__err">${esc(qErr(q, 'stem'))}</p>` : ''}
            ${/* `GLB-45`. Keyed `q:<id>:stem` — the SAME key the error framework
                 uses for this field, because they are the same field; two id
                 schemes over one control is two chances to point at the wrong
                 card. Revert beside the chip, as the Instructions surface above
                 takes it and for the same reason. */''}
            ${prevSlot(`q:${q.id}:stem`, true)}
          </div>

          ${answerFieldsHtml(q)}

          ${/* Points and Difficulty were a row here until 2026-11-03 (owner call:
               *"remove points and difficulty fields for each question"*). The
               fields stay on the RECORD — `q.points` / `q.difficulty` keep their
               defaults and the player still scores — they just have no control on
               this card. */''}
          ${/* 🚩 A BESPOKE `.cb-field`, NOT `F.field` (2026-11-05) — the same
               move the stem above made, for the same reason one step along.
               `F.field`'s hooks are keyed by the BARE field name, so an
               `explanation` chip would be the same chip on every question card
               on the page: `GLB-45`'s keys are per question (`q:<id>:…`) and the
               shared renderer cannot carry one. Everything else about the row is
               `F.field`'s own markup, verbatim. */''}
          <div class="cb-field" data-cb-key="q:${esc(q.id)}:explanation">
            <label class="cb-field__label">Explanation</label>
            ${editRow(`<textarea class="sds-input ab-stem" rows="2" data-af="explanation"
                      placeholder="Why the correct answer is correct — shown after the attempt">${esc(q.explanation || '')}</textarea>`,
                      `q:${q.id}:explanation`)}
            ${prevSlot(`q:${q.id}:explanation`)}
          </div>
        </div>
      </div>
    </div>
    </div>`;
}

/** The part that differs by type — `ASM-02.B`'s, copied. */
function answerFieldsHtml(q) {
  const t = q.questionType;
  const RADIO = '<span class="csp-radio-input csp-radio-input--native" aria-hidden="true"><span class="csp-radio-dot"></span></span>';
  /* 🚩 A BIN, NOT A CROSS (owner call 2026-11-12: *"make these delete icons
     instead of X"*). An `×` on a row means *take this out of the list* and is
     what a chip, a filter token or a picked segment wears — things that go back
     where they came from. An option, a pair, a step or an accepted answer has
     no elsewhere to go back to: removing one DESTROYS what was typed into it,
     and the cross was promising the cheaper of the two acts. It is also the
     same glyph every destructive row control in this product already uses
     (`CRS-03`'s sections, thumbnails and preview video), which is the argument
     that settles it — one shape, one meaning.
     🚩 THE PATH IS `course-builder.js`'s `ICONS.trash`, copied rather than
     imported, because that set is a file-local const and not exported — the
     fourth instance of the icon-set debt its own `kebab` comment names. At 16
     rather than its 15: this sits in a 24px button beside 16px glyphs, where
     that one sits beside 15px text.
     🚩 THE LABELS STAY *Remove* — they are what a screen reader reads, and
     *Remove option 2* is the sentence that is true of a list. The glyph says
     what happens to the CONTENT; the label says what happens to the list. */
  const X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M9 7V4h6v3"/></svg>';
  /* The answer field's error anchor — `.cb-field` class, key and message for the
     one error this question's answer can carry. `multiErr` lets the options field
     speak for either an empty option OR no answer ticked. */
  const aKey = field => `data-cb-key="q:${esc(q.id)}:${field}"`;
  const aCls = msg => msg ? ' has-error' : '';
  const aMsg = msg => msg ? `<p class="cb-field__err">${esc(msg)}</p>` : '';
  /* =========================================================================
     `GLB-45`'s chips for the answer area — up to three, and WHICH three is the
     question's TYPE rather than this branch's business (owner's list items 3, 4
     and 5: options, option ordering, correct answer).
     -------------------------------------------------------------------------
     🚩 ONE SOURCE FOR *WHICH FIELDS DOES THIS TYPE HAVE*, and it is `Q_SHAPE`,
     the same map the field table is generated from. Deciding it a second time
     here — per branch, by hand — is how a chip ends up rendered for a field the
     diff never produces, or a diff produced for a field with nowhere to show it.
     🚩 REVERT BESIDE THE CHIP, never at an edge: an options list, a radio group
     and a pair of text columns have no right edge the node's reset belongs
     against, which is the rule the Instructions surface already states.
     🚩 THEY SIT UNDER THE WHOLE FIELD, not per option row. A revert is on the
     LIST — put one on each row and reverting four of them leaves the fifth
     holding an edit the chip above has stopped mentioning. */
  const aPrev = () => {
    const shape = Q_SHAPE[q.questionType] || {};
    return (shape.opts ? prevSlot(`q:${q.id}:options`, true) : '')
      + (shape.order ? prevSlot(`q:${q.id}:optionOrder`, true) : '')
      + (shape.correct ? prevSlot(`q:${q.id}:correct`, true) : '');
  };

  if (t === 'mcq' || t === 'scenario') {
    const err = qErr(q, 'options');
    return `
      <div class="cb-field${aCls(err)}" ${aKey('options')}>
        <span class="cb-field__label">Options<span class="cb-req">*</span>
          <span class="ab-hint">Pick the correct one</span></span>
        <div class="ab-opts">
          ${(q.options || []).map((o, i) => `
            <div class="ab-opt" data-ab-opt="${esc(o.id)}">
              ${/* 🚩 THE GRIP IS THE DRAG SOURCE, NOT THE ROW (owner call
                   2026-11-13: *"add a dragger on the left of fields for single
                   choice, multi choice, ordeing option fields to reorder"*).
                   -----------------------------------------------------------
                   The question CARD does it the other way — `draggable` on the
                   whole shell, the grip only saying so — and its comment gives
                   the reason: a 16px handle is a small aim on a 640px card. An
                   option row is the opposite shape. It is almost entirely one
                   text input, and inside a `draggable` ancestor a press-and-move
                   on an input starts a drag instead of selecting text, so a
                   draggable ROW would mean you could not select the words you
                   just typed. The handle carries the gesture here; the card's
                   own `dragstart` guard (*not from a field*) is the same rule
                   arriving from the other side.
                   `tabindex="-1"` and no keyboard path: reorder-by-keyboard is
                   the arrows' job on Ordering and is not offered for a choice
                   list, where the order is presentation rather than answer —
                   see §12 if that becomes a requirement. */''}
              <span class="ab-row-grip" draggable="true" data-ab-rgrip="${esc(o.id)}"
                    data-ab-rkind="option" role="button" tabindex="-1"
                    aria-label="Reorder option ${i + 1}"
                    data-tooltip="Drag to reorder">${ICONS.grip}</span>
              <label class="ab-opt__pick">
                ${/* The radio GROUP is per question here — `name="ab-correct"`
                     was one selection for one visible question in `ASM-02.B`; on
                     a page of questions that same name would make every question
                     share one answer key. Keyed by id. */''}
                <input type="radio" name="abv-correct-${esc(q.id)}" class="sds-sr-only" data-af="correct"
                       value="${esc(o.id)}"${q.correct === o.id ? ' checked' : ''}>
                ${RADIO}
              </label>
              <input class="sds-input" type="text" data-af="option" data-oid="${esc(o.id)}"
                     value="${esc(o.text)}" placeholder="Option ${i + 1}">
              ${(q.options || []).length <= 2 ? '' : `
                <button class="sds-btn-icon" type="button" data-af="option-remove" data-oid="${esc(o.id)}"
                        aria-label="Remove option ${i + 1}" data-tooltip="Remove">${X}</button>`}
            </div>`).join('')}
        </div>
        <button class="cb-xsec__add" type="button" data-af="option-add">+ Add option</button>
        ${aMsg(err)}
        ${aPrev()}
      </div>`;
  }

  if (t === 'true_false') {
    return `
      <div class="cb-field">
        <span class="cb-field__label">Correct answer<span class="cb-req">*</span>
          <span class="ab-hint">The two choices are fixed — only which one is right is yours</span></span>
        <div class="ab-opts">
          ${[[true, 'True'], [false, 'False']].map(([v, label]) => `
            <label class="ab-opt ab-opt--pickonly">
              <input type="radio" name="abv-correct-${esc(q.id)}" class="sds-sr-only" data-af="correct-bool"
                     value="${v}"${q.correct === v ? ' checked' : ''}>
              ${RADIO}
              <span class="ab-opt__fixed">${label}</span>
            </label>`).join('')}
        </div>
        ${aPrev()}
      </div>`;
  }

  if (t === 'multi_select') {
    const on = new Set(Array.isArray(q.correct) ? q.correct : []);
    const err = qErr(q, 'options') || qErr(q, 'correct');
    return `
      <div class="cb-field${aCls(err)}" ${aKey('options')}>
        <span class="cb-field__label">Options<span class="cb-req">*</span>
          <span class="ab-hint">Tick every correct one — partial credit is not awarded</span></span>
        <div class="ab-opts">
          ${(q.options || []).map((o, i) => `
            <div class="ab-opt" data-ab-opt="${esc(o.id)}">
              <span class="ab-row-grip" draggable="true" data-ab-rgrip="${esc(o.id)}"
                    data-ab-rkind="option" role="button" tabindex="-1"
                    aria-label="Reorder option ${i + 1}"
                    data-tooltip="Drag to reorder">${ICONS.grip}</span>
              <input type="checkbox" class="course-table__checkbox" data-af="correct-multi"
                     data-oid="${esc(o.id)}"${on.has(o.id) ? ' checked' : ''}
                     aria-label="Option ${i + 1} is correct">
              <input class="sds-input" type="text" data-af="option" data-oid="${esc(o.id)}"
                     value="${esc(o.text)}" placeholder="Option ${i + 1}">
              ${(q.options || []).length <= 2 ? '' : `
                <button class="sds-btn-icon" type="button" data-af="option-remove" data-oid="${esc(o.id)}"
                        aria-label="Remove option ${i + 1}" data-tooltip="Remove">${X}</button>`}
            </div>`).join('')}
        </div>
        <button class="cb-xsec__add" type="button" data-af="option-add">+ Add option</button>
        ${aMsg(err)}
        ${aPrev()}
      </div>`;
  }

  if (t === 'matching') {
    const err = qErr(q, 'pairs');
    return `
      <div class="cb-field${aCls(err)}" ${aKey('pairs')}>
        <span class="cb-field__label">Pairs<span class="cb-req">*</span>
          <span class="ab-hint">Every pair must be right for the question to score</span></span>
        <div class="ab-pairs">
          ${(q.pairs || []).map((p, i) => `
            <div class="ab-pair" data-ab-pair="${i}">
              ${/* 🚩 THE SAME GRIP AS THE OPTION LISTS (owner call 2026-11-13:
                   *"added dragers to this question options as well"*), through
                   the same two listeners — `data-ab-rkind` is the only thing
                   that differs, and it is what picks the row selector and the
                   key out of `ROW_KIND`. A pair is `{left, right}` with no id of
                   its own, so its key is its INDEX; `dropRowAt` re-reads the
                   target position after the lift because of it. */''}
              <span class="ab-row-grip" draggable="true" data-ab-rgrip="${i}"
                    data-ab-rkind="pair" role="button" tabindex="-1"
                    aria-label="Reorder pair ${i + 1}"
                    data-tooltip="Drag to reorder">${ICONS.grip}</span>
              <input class="sds-input" type="text" data-af="pair-left" data-i="${i}"
                     value="${esc(p.left)}" placeholder="Left ${i + 1}">
              <span class="ab-pair__link" aria-hidden="true">→</span>
              <input class="sds-input" type="text" data-af="pair-right" data-i="${i}"
                     value="${esc(p.right)}" placeholder="Right ${i + 1}">
              ${(q.pairs || []).length <= 2 ? '' : `
                <button class="sds-btn-icon" type="button" data-af="pair-remove" data-i="${i}"
                        aria-label="Remove pair ${i + 1}" data-tooltip="Remove">${X}</button>`}
            </div>`).join('')}
        </div>
        <button class="cb-xsec__add" type="button" data-af="pair-add">+ Add pair</button>
        ${aMsg(err)}
        ${aPrev()}
      </div>`;
  }

  if (t === 'ordering') {
    const ARROW_UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    const ARROW_DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>';
    const opts = q.options || [];
    const err = qErr(q, 'options');
    return `
      <div class="cb-field${aCls(err)}" ${aKey('options')}>
        <span class="cb-field__label">Options in the correct order<span class="cb-req">*</span>
          <span class="ab-hint">List them as they should end up — the learner sees them shuffled and rearranges</span></span>
        <div class="ab-opts ab-opts--order">
          ${opts.map((o, i) => `
            <div class="ab-opt ab-opt--order" data-ab-opt="${esc(o.id)}">
              ${/* 🚩 A GRIP **AND** THE ARROWS, which is not two ways to do one
                   thing. On this type the order IS the answer, so it is the one
                   list where moving a row is an edit an author makes
                   deliberately and may need to make precisely — the arrows are
                   the precise, keyboard-reachable path and the drag is the fast
                   one. The same pair the question cards carry (grip on the head,
                   move up / move down beside the kebab) for the same reason. */''}
              <span class="ab-row-grip" draggable="true" data-ab-rgrip="${esc(o.id)}"
                    data-ab-rkind="option" role="button" tabindex="-1"
                    aria-label="Reorder option ${i + 1}"
                    data-tooltip="Drag to reorder">${ICONS.grip}</span>
              <span class="ab-opt__ord" aria-hidden="true">${i + 1}</span>
              ${/* THE ARROWS SIT INSIDE THE FIELD (owner call 2026-11-04). `GLB-?`'s
                   `.sds-field-unit` with its `--actions` variant: the wrapper is the
                   field — border, focus ring — and the input inside it is the typing
                   surface only, which is why it is `.sds-field-unit__input` and not
                   `.sds-input` here. The reorder pair acts on the row's PLACE, and for
                   this type the place IS the answer, so it belongs to the value the way
                   a unit does. The remove stays outside: it acts on the row's
                   existence, and a delete inside a text box reads as *clear this*. */''}
              <span class="sds-field-unit sds-field-unit--actions">
                <input class="sds-field-unit__input" type="text" data-af="option" data-oid="${esc(o.id)}"
                       value="${esc(o.text)}" placeholder="Step ${i + 1}">
                <span class="sds-field-unit__actions">
                  <button class="sds-btn-icon" type="button" data-af="option-up" data-oid="${esc(o.id)}"
                          aria-label="Move step ${i + 1} up" data-tooltip="Move up"
                          ${i === 0 ? 'disabled' : ''}>${ARROW_UP}</button>
                  <button class="sds-btn-icon" type="button" data-af="option-down" data-oid="${esc(o.id)}"
                          aria-label="Move step ${i + 1} down" data-tooltip="Move down"
                          ${i === opts.length - 1 ? 'disabled' : ''}>${ARROW_DOWN}</button>
                </span>
              </span>
              ${opts.length <= 2 ? '' : `
                <button class="sds-btn-icon" type="button" data-af="option-remove" data-oid="${esc(o.id)}"
                        aria-label="Remove step ${i + 1}" data-tooltip="Remove">${X}</button>`}
            </div>`).join('')}
        </div>
        <button class="cb-xsec__add" type="button" data-af="option-add">+ Add option</button>
        ${aMsg(err)}
        ${aPrev()}
      </div>`;
  }

  if (t === 'fill_blank') {
    const err = qErr(q, 'accepted');
    return `
      <div class="cb-field${aCls(err)}" ${aKey('accepted')}>
        <label class="cb-field__label">Accepted answers<span class="cb-req">*</span>
          <span class="ab-hint">Any one of them counts. Case and spacing are ignored.</span></label>
        <div class="ab-opts">
          ${(q.accepted || ['']).map((a, i) => `
            <div class="ab-opt">
              <input class="sds-input" type="text" data-af="accepted" data-i="${i}"
                     value="${esc(a)}" placeholder="Accepted answer ${i + 1}">
              ${(q.accepted || []).length <= 1 ? '' : `
                <button class="sds-btn-icon" type="button" data-af="accepted-remove" data-i="${i}"
                        aria-label="Remove answer ${i + 1}" data-tooltip="Remove">${X}</button>`}
            </div>`).join('')}
        </div>
        <button class="cb-xsec__add" type="button" data-af="accepted-add">+ Add accepted answer</button>
        ${aMsg(err)}
        ${aPrev()}
      </div>`;
  }

  if (t === 'file_upload') {
    return `
      <div class="cb-field">
        <label class="cb-field__label">What to submit</label>
        <input class="sds-input" type="text" data-af="acceptHint"
               value="${esc(q.acceptHint || '')}"
               placeholder="e.g. a PDF of the completed register, one page">
        ${aPrev()}
      </div>
      ${manualGradeField(q, 'file')}`;
  }

  if (t === 'short_answer') {
    /* NO *Answer* LABEL OVER AN EMPTY BOX ANY MORE. It was there to name the
       area the banner sat in; the area is now one labelled field, and a label
       over a label is the kind of nesting that reads as two settings. */
    return manualGradeField(q, 'reply');
  }

  return '';
}

/* ---- The add row and the empty state -------------------------------------- */

/* The button that was the left panel's `+ Add question`. It sits AFTER the last
   section because that is where the next question goes — a control that appends
   belongs at the end of what it appends to. */
/* ONE CONTROL, ALWAYS THE SAME (owner call 2026-09-09: *"use only the full-width
   button for this version instead of this empty space"*). An illustrated empty
   state under a page that already has an overview card, a gradient band and a
   hero is a second illustration on one screen saying what the button under it
   already says — and it made the first question feel like a different act from
   the sixth. The dashed full-width row is the add control at every count. */
/* 🚩 ONE BUTTON FOR BOTH STATES (owner call 2026-11-12: *"make this also a
   large button with the same width as empty state"*). The dashed full-width
   plate is gone: it was a 650px affordance that read as *drop something here*,
   and what it does is open a menu. Large, content-width, centred — the same
   control the empty state draws, which is now literally the same function, so
   the first add and the ninth cannot drift apart in size, weight or chevron.
   🚩 IT KEEPS THE PRIMARY FILL at every count. The page's own primary (*Save
   and Publish*) is on the charcoal bar rather than in the body, so this is the
   only one in the region whatever the question count — and a quieter repeat
   button would have been the 2026-09-09 argument again, which the empty-state
   call has already settled: the control that appends is the same act each
   time. */
const addBtnHtml = () => `
  <button class="cf-btn cf-btn--primary cf-btn--lg abv-add__cta" type="button"
          data-abv-add aria-haspopup="menu" aria-expanded="false">
    ${ICONS.plus} Add question ${ICONS.chev}
  </button>`;

const addRowHtml = () => `<div class="cb-view abv-add">${addBtnHtml()}</div>`;

/* 🚩 AN EMPTY PAPER GETS `DOM-132` AGAIN (owner call 2026-11-12: *"use the
   empty state pattern with large primary button for add question here when no
   question is added"*), which reverses the 2026-09-09 call above (*"use only
   the full-width button for this version instead of this empty space"*).
   -----------------------------------------------------------------------------
   That call's reasoning was that a second illustration on a page which already
   has a hero is one too many, and that it made the first question feel like a
   different act from the sixth. The first half still reads as true and the
   second is the part the owner has now answered: **the first question IS a
   different act.** An assessment with no questions is not a paper with a gap in
   it, it is a paper that does not exist yet, and a dashed row at the bottom of
   a long form is the quietest possible way to say the one thing the page most
   needs to say.
   🚩 THE DASHED ROW SURVIVES FOR EVERY OTHER COUNT. Adding the second question
   is the repeat act the 2026-09-09 call was right about, and it keeps the
   control that sits where the next question goes.
   🚩 THE BUTTON IS A PRIMARY AND IT IS THE ONLY ONE IN THE REGION — `cf-btn
   --primary` at `--lg`, the size `DOM-132` gives a first-run action. The page's
   own primary (*Save and Publish*) is on the charcoal bar, not in the body, so
   nothing here outranks or competes with it. */
const addEmptyHtml = () => `<div class="cb-view abv-add abv-add--empty">${
  LMSEmptyState.html({
    /* 🚩 NO ILLUSTRATION (owner call 2026-11-12: *"remove illustration to
       reduce the height or else the CTA goes very low out of the fold"*).
       This state sits at the FOOT of a long form rather than being the
       screen, so the 150px of art it would carry is spent pushing the one
       thing it exists for — the button — under the fold. `DOM-132` takes
       `illus: null` for exactly this. */
    illus: null,
    title: 'No questions yet',
    body: 'Add your first question, or import a set from the import center.',
    /* Markup, not a label — the component says so: an empty state's action is a
       link on one surface and a menu trigger on the next. This one is the same
       `[data-abv-add]` hook the dashed row carries, so both open `openTypeMenu`
       through the one delegated handler and neither can drift from the other. */
    /* 🚩 THE SAME `addBtnHtml` THE DASHED ROW USED TO BE (2026-11-12). Two
       surfaces, one control: it carries the chevron because it opens a menu —
       `aria-haspopup` had been saying so to screen readers alone — and nothing
       about it is authored twice. */
    action: addBtnHtml(),
  })}</div>`;

/* ---- Adding ---------------------------------------------------------------
   `ASM-02.B`'s menu, item for item: the bank first, then the types. Reusing a
   reviewed question is the better move whenever one exists, which is the whole
   point of a question bank.

   🚩 A `DOM-99` MENU AGAIN (owner call 2026-11-12: *"revert back to context menu
   based selection for this menu that we had earlier"*), reversing the 2026-11-05
   call that made it a `GLB-48` dialog (*"convert this menu into a popover
   modal"*).
   -----------------------------------------------------------------------------
   The dialog's argument was that the HINT is the whole of the decision between
   Matching and Ordering, and that a 240px menu column gives it a sliver where a
   card gives it a line. That is true of the hint and it was the wrong trade for
   the ACT: adding a question is the most repeated thing on this page, and the
   dialog spent a blanket, a centred 816px modal and a dismiss on a choice the
   admin makes eight times in a sitting. A menu opens under the button that was
   pressed, picks on the same click-drag a mouse is already making, and leaves
   the page it is adding to on screen behind it.
   🚩 WHAT THE REVERT KEEPS, because both came AFTER the dialog landed and
   neither is about the surface: the import hint reads *Add using import center*
   (2026-11-11), and `pick` TOASTS rather than opening `DOM-100` — the owner
   deferred that destination, not the offer. §12.241 holds the open question.
   🚩 `GLB-48` IS NOT DELETED. `lms-choice-dialog.js` stays registered and
   loaded: it is a component with other hosts ahead of it, and this reversal is
   about which surface THIS act wants, not about whether the dialog was worth
   building. */
function openTypeMenu(anchor) {
  /* 🚩 THE EXPLANATIONS MOVE TO HOVER (owner call 2026-11-12: *"move the sub
     texts to info tooltips for each item"*), which is `DOM-99`'s `tooltip`
     field — the one it has carried since 2026-09-09 for exactly this, with the
     reasoning already written on it: *a hint line under two words is a
     paragraph where a hover will do*.
     -------------------------------------------------------------------------
     🚩 IT ALSO PUTS THE MENU BACK ON SPEC. `[SDS: Contextual Menu]`'s item is a
     **32px row with one label** — label mandatory, leading icon / trailing icon
     / badge optional, and no description slot anywhere in its anatomy. The
     hint line made every row 44, so eight types were 96px taller than the
     component allows. The only secondary text SDS has here is the CATEGORY
     LABEL, which is what *Write a new one* is and which stays.
     🚩 `tooltip`, NOT A `hint` → DOT CONVERSION IN THE COMPONENT. Other hosts
     pass `hint` to mean something else entirely — `CRS-10`'s nudge menu puts
     the PERSON'S NAME there, which identifies the row rather than explaining
     it and belongs on screen. One field changed meaning for everyone would
     have hidden those names behind a hover. */
  const items = [
    { value: 'pick', label: 'Import questions', icon: QI.bank,
      tooltip: 'Add using import center' },
    { separator: true },
    { heading: 'Write a new one' },
  ].concat(Q_TYPES.map(t => ({ value: t.key, label: t.label, tooltip: t.hint, icon: t.icon })));

  LMSMenu.open(anchor, items, key => {
    /* 🚩 IMPORT IS A STUB, DELIBERATELY (owner call 2026-11-11: *"on clicking
       this, just show a toast saying - redirecting to import center. We are not
       doing the question bank part now so dont trigger that panel"*). The
       destination changed, not the item. `info`, not `success`: nothing
       succeeded — this is a statement about what happens next, in the neutral
       tone every other not-yet-built destination here uses. */
    if (key === 'pick') { LMSToast.info('Redirecting to import center.'); return; }
    addQuestion(key);
    /* 🚩 LEFT, NOT RIGHT (owner call 2026-11-12: *"align the menu to the left
       of the button"*). `right` is `DOM-99`'s default because most of its
       anchors are row kebabs at the right edge of a narrow panel, where the
       menu must extend leftward to stay on screen. Neither anchor here is one:
       the empty state's button is centred in a 650px column and the dashed row
       is the full width of it, so a right-aligned menu hung back across the
       page away from the thing that opened it. */
  }, { align: 'left' });
}

/* `DOM-100` with `source: 'questions'` — the same panel `ASM-02.B` opens, on the
   same contract. A picked question is COPIED into the assessment and given a
   fresh id: an assessment owns its items, so editing a stem here must not
   rewrite the bank's copy for every other assessment using it.

   🚩 NOTHING CALLS THIS AS OF 2026-11-11, and it is KEPT ON PURPOSE — the one
   case where this file's usual *delete rather than leave dormant* rule does not
   apply. That rule exists for machinery nobody meant to come back to; the
   owner's call here is *"we are not doing the question bank part NOW"*, which is
   a deferral with a date on it. The copy-with-a-fresh-`bankId` semantics below
   are the part that took thinking and the part that would be re-derived wrong,
   and `existingIds` / `onRemove` make this picker two-way, which a re-write
   would likely miss. Re-point the dialog's `'pick'` branch at it — or at the
   import centre, if that is what the bank becomes — and it works as it did.
   §12.241 holds the open question. */
function openQuestionPicker() {
  LMSContentPicker.open({
    source: 'questions',
    title: 'Add existing questions',
    existingIds: () => new Set(questions().map(q => q.bankId).filter(Boolean)),
    onAdd: records => {
      const added = records.map(r => {
        const copy = JSON.parse(JSON.stringify(r));
        copy.kind = 'question';
        copy.bankId = r.id;
        copy.id = uid('q');
        return copy;
      });
      state.items = state.items.concat(added);
      /* A picked question arrives written, so the last one lands OPEN for a
         read rather than for typing — same rule, same reason. */
      state.openQ = added[added.length - 1].id;
      touch(); render();
      scrollToQuestion(added[added.length - 1].id);
      LMSToast.success(records.length === 1
        ? 'Question added from the bank.'
        : `${records.length} questions added from the bank.`);
    },
    onRemove: records => {
      const ids = new Set(records.map(r => r.id));
      state.items = state.items.filter(i => !ids.has(i.bankId));
      touch(); render();
      LMSToast.show(records.length === 1 ? 'Question removed.' : `${records.length} questions removed.`);
    },
  });
}

function addQuestion(type) {
  const q = blankQuestion(type);
  state.items.push(q);
  /* The new one is the only one open — the owner's words exactly, and the right
     behaviour anyway: the question you just added is the one you are writing. */
  state.openQ = q.id;
  touch(); render();
  /* Scrolled to and focused in its stem. In the two-pane version the new
     question REPLACED the pane, so it was simply there; here it is appended to a
     page the author may be reading the top of, and a section added off-screen is
     a button that appears to have done nothing. */
  scrollToQuestion(q.id, { focus: true });
}

/* The nearest ancestor that actually scrolls, or `null` for "the page does".
   -----------------------------------------------------------------------------
   This module has two hosts and they scroll differently: on `ASM-02.C` the PAGE
   is the scroller, and in `CRS-03`'s pane it is `#cbPaneBody`. A single answer
   for both is what `scrollIntoView` promises and is exactly why it cannot be
   used here — see `scrollToQuestion`. */
function scrollParent(node) {
  let el = node && node.parentElement;
  while (el && el !== document.body) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) { return el; }
    el = el.parentElement;
  }
  return null;
}

function scrollToQuestion(id, opts) {
  const sec = document.getElementById(`abvq-${id}`);
  if (!sec) { return; }

  /* NOT `scrollIntoView` (owner-reported 2026-09-22: *"when I am adding a
     question inside the course builder, the full page scrolls up randomly along
     with the page headers"*).
     ---------------------------------------------------------------------------
     `scrollIntoView` scrolls EVERY scrollable ancestor until the element is in
     view — the pane, and then the document behind it, which takes the global
     header and the sub-nav with it. On `ASM-02.C` that is invisible, because the
     page is the only scroller and scrolling it is the intent; in `CRS-03`'s pane
     it is the bug. `ILT-02` hit the same thing on 2026-09-09 and its note says
     the same sentence: *"`scrollIntoView` would scroll whichever ancestor it
     decided on — including the page behind the panel."*

     So the scroller is found first and scrolled BY HAND. With no scrolling
     ancestor the page is the scroller and `window.scrollTo` is right — which is
     `ASM-02.C`, unchanged. */
  const root = scrollParent(sec);
  if (root) {
    const top = root.scrollTop + sec.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTop = Math.max(0, Math.min(top, root.scrollHeight - root.clientHeight));
  } else {
    window.scrollTo({ top: Math.max(0, window.scrollY + sec.getBoundingClientRect().top) });
  }

  if (opts && opts.focus) {
    const box = sec.querySelector('[data-abv-stem-rte]');
    /* `preventScroll`, or the focus undoes the scroll that was just placed — and
       in the pane it would reach for the document again. */
    if (box) { box.focus({ preventScroll: true }); }
  }
}

/* ---- Error navigation — a banner row jumps to its field ---------------------
   The same scroll-by-hand rule `scrollToQuestion` documents (never
   `scrollIntoView`, which drags the page behind a pane), plus the flash + focus
   the overview pencils already do. */
function scrollCanvasInto(node) {
  if (!node) { return; }
  const root = scrollParent(node);
  if (root) {
    const top = root.scrollTop + node.getBoundingClientRect().top - root.getBoundingClientRect().top - 16;
    root.scrollTop = Math.max(0, Math.min(top, root.scrollHeight - root.clientHeight));
  } else {
    window.scrollTo({ top: Math.max(0, window.scrollY + node.getBoundingClientRect().top - 16) });
  }
}
/* 🚩 REVEAL, NOT JUST SCROLL (owner-reported 2026-11-13: *"it is not
   redirecting to the evaluators field"*).
   -----------------------------------------------------------------------------
   WHAT WAS ACTUALLY WRONG, measured rather than guessed: on a long paper the
   jump works — the field moves from 114px above the fold to 16px below the top.
   On a SHORT one it does nothing visible, and for a reason no amount of
   re-scrolling fixes: `scrollCanvasInto` asks for `scrollY + top - 16`, the
   document is already at its maximum scroll, and the browser clamps the request
   to where it already is. The field was on screen the whole time and the only
   feedback was a 1.2s flash the eye can miss while it is looking at the button
   it just pressed. *Nothing happened* is a fair reading of that.
   So this asks the question the other way round: **is the field comfortably in
   view?** If it is, do not touch the scroll at all — there is nothing to travel
   to, and a scroll that cannot move is indistinguishable from a broken link. If
   it is not, put it clear of the sticky chrome rather than 16px from the top,
   which on this page is under the record bar.
   Both paths end in the same two things, and they are what actually says
   *arrived*: the field flashes, and its control takes focus — which draws the
   SDS active border on the box the admin is being sent to. */
const REVEAL_TOP = 96;   /* clear of the global header + the record bar */
function revealField(fieldEl) {
  if (!fieldEl) { return; }
  const box = fieldEl.getBoundingClientRect();
  const root = scrollParent(fieldEl);
  const view = root ? root.getBoundingClientRect() : null;
  const top = view ? box.top - view.top : box.top;
  const bottom = view ? box.bottom - view.top : box.bottom;
  const limit = view ? view.height : document.documentElement.clientHeight;
  const hidden = top < REVEAL_TOP || bottom > limit;
  if (hidden) {
    if (root) {
      const to = root.scrollTop + top - REVEAL_TOP;
      root.scrollTop = Math.max(0, Math.min(to, root.scrollHeight - root.clientHeight));
    } else {
      window.scrollTo({ top: Math.max(0, window.scrollY + box.top - REVEAL_TOP) });
    }
  }
  flashField(fieldEl);
}

function flashField(fieldEl) {
  if (!fieldEl) { return; }
  fieldEl.classList.remove('is-flash'); void fieldEl.offsetWidth; fieldEl.classList.add('is-flash');
  setTimeout(() => { if (fieldEl) { fieldEl.classList.remove('is-flash'); } }, 1200);
  const ctl = fieldEl.querySelector('input, textarea, select, button, [contenteditable]');
  if (ctl) { ctl.focus({ preventScroll: true }); }
}
/* Route a banner row's key to its field and light it up. Settings keys open the
   panel; content keys land on the canvas, opening the question first if the key
   names one (a closed accordion has no field to scroll to). */
function focusErrorField(key) {
  const e = errorMap()[key];
  if (e && e.scope === 'settings') {
    if (!settingsOpen()) { openSettings(); } else { repaintSettings(); }
    requestAnimationFrame(() => {
      const host = el.sideBody;
      const field = host.querySelector(`[data-cb-key="${key}"]`);
      if (!field) { return; }
      LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'), field);
      flashField(field);
    });
    return;
  }
  if (key === 'no-questions') {
    const add = hostEl.querySelector('[data-abv-add]');
    scrollCanvasInto(add);
    if (add) { add.focus({ preventScroll: true }); }
    return;
  }
  if (key === 'title' || key === 'evaluatorIds') {
    const field = hostEl.querySelector(`[data-cb-key="${key}"]`);
    scrollCanvasInto(field);
    flashField(field);
    return;
  }
  if (key.indexOf('q:') === 0) {
    const id = key.split(':')[1];
    if (!state.allOpen) { state.openQ = id; render(); if (settingsOpen()) { repaintSettings(); } }
    requestAnimationFrame(() => {
      const field = hostEl.querySelector(`[data-cb-key="${key}"]`);
      const sec = document.getElementById(`abvq-${id}`);
      scrollCanvasInto(field || sec);
      flashField(field || (sec && sec.querySelector('.abv-q__shell')));
    });
  }
}

/* ---- Live error refresh — clear a miss the moment it is fixed ---------------
   A full `render()` per keystroke would take the caret out of the field being
   typed in (§16), so the error surfaces are PATCHED instead: the banners
   rebuilt (nothing in them is focused) and each `[data-cb-key]` field's
   `has-error` and message toggled in place. Runs only once `showErrors` is on. */
function paintFieldErrors(root, map) {
  if (!root) { return; }
  root.querySelectorAll('[data-cb-key]').forEach(f => {
    const e = state.showErrors ? map[f.dataset.cbKey] : null;
    f.classList.toggle('has-error', !!e);
    let msg = null;
    f.childNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('cb-field__err')) { msg = n; } });
    if (e) {
      if (!msg) { msg = document.createElement('p'); msg.className = 'cb-field__err'; f.appendChild(msg); }
      msg.textContent = e.message;
    } else if (msg) { msg.remove(); }
  });
}
/* 🚩 `rebuildBanner` IS GONE (2026-11-04), and it is the generic one that went.
   It took a root and inserted the banner at that root's `afterbegin`, which is
   the only position it could express — and after the settings banner moved into
   the scrolling column, NEITHER of this component's two banners is its root's
   first child any more. One goes after the art band, the other after a lock
   banner that may or may not be there. A position flag threaded through a
   shared helper for two callers that never agree on the position is the
   argument the deleted comment here made against itself.
   What is left is two functions that each say where they put things —
   `rebuildBandBanner` and `placePanelBanner` — with the find-replace-or-insert
   shape repeated in both. Six lines twice is cheaper to read than one
   parameterised insertion point. */
function rebuildBandBanner() {
  const ov = hostEl.querySelector('.ab-ov');
  if (!ov) { return; }
  /* 🚩 THE ART IS THE ANCHOR ONLY WHERE THERE IS ART (2026-11-11). This read
     `if (!art) { return; }` — written when every host drew a band, and silently
     a no-op in both bandless modes since: the banner still RENDERED on a full
     repaint (`overviewHtml` calls `bandHtml()` unconditionally) but stopped
     tracking, so a blocker cleared by typing stayed on screen until something
     else forced a render. Invisible on `ASM-02.C` because its publish press
     repaints anyway; it would not have stayed invisible with a second host.
     With no art the banner is the card's own first sibling, which is where the
     markup puts it too — `.abv-errwrap--band + .ab-ov__body` is the one rule
     that hands the straddle over, and it does not care what came before. */
  const art = ov.querySelector(':scope > .ab-ov__art');
  const body = ov.querySelector(':scope > .ab-ov__body');
  if (!art && !body) { return; }
  const html = bandHtml();
  let wrap = null;
  /* 🚩 With no band the wrapper lives INSIDE the card, under the chrome row
     (owner call 2026-12-23 — `GLB-59` leads, banners follow). */
  const home = hasBand() ? ov : body;
  home.childNodes.forEach(n => { if (n.nodeType === 1 && n.matches('.abv-errwrap--band')) { wrap = n; } });
  if (!html) { if (wrap) { wrap.remove(); } return; }
  const sig = (html.match(/data-abv-band="([^"]*)"/) || [])[1] || '';
  if (wrap && wrap.getAttribute('data-abv-band') === sig) { return; }
  const chrome = body && body.querySelector(':scope > .loe-name__chrome');
  if (wrap) { wrap.outerHTML = html; }
  else if (art) { art.insertAdjacentHTML('afterend', html); }
  else if (!hasBand() && chrome) { chrome.insertAdjacentHTML('afterend', html); }
  else if (!hasBand() && body) { body.insertAdjacentHTML('afterbegin', html); }
  else { body.insertAdjacentHTML('beforebegin', html); }
  if (window.LMSTooltip && LMSTooltip.bind) { LMSTooltip.bind(ov); }
}

function refreshErrorSurfaces() {
  if (!state.showErrors) { return; }
  const map = errorMap();
  /* The banner's root moved into `.ab-ov` on 2026-11-04 and it is NOT that root's
     first child — the art band is. `rebuildBanner`'s `afterbegin` fallback would
     put a newly-appearing banner above the illustration, so this one names the
     element it goes after instead. Left as it was, the first render and every one
     after an error changed would disagree about where the banner lives. */
  rebuildBandBanner();
  paintFieldErrors(hostEl, map);
  if (settingsOpen()) {
    /* 🚩 NOT `rebuildBanner` ANY MORE (2026-11-04). That helper inserts at its
       root's `afterbegin`, which was correct while the root was the panel body
       and the banner was its first child. The banner's root is the SCROLLING
       COLUMN now, whose first child may be the lock banner — see
       `placePanelBanner`, which owns that one rule for both call sites. */
    placePanelBanner();
    paintFieldErrors(el.sideBody, map);
  }
}

function duplicateQuestion(id) {
  const q = findQ(id);
  if (!q) { return; }
  const copy = JSON.parse(JSON.stringify(q));
  copy.id = uid('q');
  copy.origin = 'manual';
  state.items.splice(state.items.indexOf(q) + 1, 0, copy);
  state.openQ = copy.id;
  touch(); render();
  scrollToQuestion(copy.id);
}

/* ---- Drag to reorder (owner call 2026-09-24) -------------------------------
   *"These accordions also should be draggable and restructurable."* The kebab has
   carried **Move up** / **Move down** since the component was written, which is
   the keyboard-and-precision route and stays; what it is not is a way to move a
   question four places, and an assessment is a SEQUENCE — the order is the
   content, not a property of it.

   `ASM-02.B`'s outline rows to the letter: midpoint decides before-or-after, the
   drop marks are classes rather than a moving placeholder, and `setData` is
   written because Firefox refuses to start a drag without it. What differs is the
   subject — there the row is a 40px line in a rail, here it is the card itself.
   ------------------------------------------------------------------------- */

let dragQ = null;
/* The ROW drag's state (2026-11-13), kept beside the question drag's rather than
   folded into it: they are two reorders with two scopes — one moves a card inside
   `state.items`, the other moves a row inside one question's own list — and a
   single variable would let a drag that began on a grip end as a question move
   the moment the pointer left the card. `qid` is carried so a drop can only land
   in the list it started in.

   🚩 TWO KINDS THROUGH ONE PATH (`option` · `pair`, the second added with
   Matching the same day). The listeners differ only in which row they look for
   and what identifies it, so those two facts are a table and everything else —
   the guards, the midpoint maths, the marks, the cross-question refusal — is
   written once. A second copy of those listeners is how one of the two kinds
   ends up without the *same question only* check.

   🚩 OPTIONS ARE KEYED BY ID, PAIRS BY INDEX, and that is the data's doing
   rather than a choice: an option record carries an `id`, a pair is `{left,
   right}` with nothing to name it (see `blankQuestion`). Index is safe here
   because nothing re-renders between `dragstart` and `drop` — but it is the
   reason `dropRowAt` reads the live list each time rather than closing over
   anything. */
let dragRow = null;

const ROW_KIND = {
  option: { sel: '.ab-opt', data: 'abOpt' },
  pair:   { sel: '.ab-pair', data: 'abPair' },
};

function clearRowDropMarks(host) {
  (host || document)
    .querySelectorAll('.ab-opt.is-drop-before, .ab-opt.is-drop-after, .ab-pair.is-drop-before, .ab-pair.is-drop-after')
    .forEach(n => n.classList.remove('is-drop-before', 'is-drop-after'));
}

/** The row under the pointer, if it belongs to the drag in progress. */
function rowUnder(e) {
  if (!dragRow) { return null; }
  const k = ROW_KIND[dragRow.kind];
  const row = e.target.closest && e.target.closest(k.sel);
  if (!row || row.dataset[k.data] === dragRow.key) { return null; }
  /* ONLY INSIDE THE LIST IT LEFT. Every question on the page is in the DOM at
     once, so without this a grip dragged out of question 1 would mark a drop
     slot in question 4's list — and land there. */
  const sec = row.closest('[data-abv-q]');
  return (sec && sec.dataset.abvQ === dragRow.qid) ? row : null;
}

function clearQDropMarks(host) {
  (host || document).querySelectorAll('.abv-q__shell.is-drop-before, .abv-q__shell.is-drop-after')
    .forEach(n => n.classList.remove('is-drop-before', 'is-drop-after'));
}

/**
 * Move one option before or after another, inside one question.
 *
 * 🚩 `correct` HAS TO FOLLOW, AND IT MEANS SOMETHING DIFFERENT PER TYPE —
 * which is the whole reason this is not a two-line splice:
 *   · **Single choice** stores the winning option's ID, so order cannot touch
 *     it; nothing to do.
 *   · **Multi select** stores an ARRAY of ids, and the renderer's own note says
 *     it is kept *in the options' own order, not click order* — so after a move
 *     it has to be re-derived, or the key drifts out of step with the list it is
 *     read against.
 *   · **Ordering** has no `correct` at all: the array order IS the answer, so
 *     the splice below is the edit.
 * The same `splice` the up/down arrows use, so a drag and an arrow press cannot
 * end in two different arrangements.
 */
function dropRowAt(drag, overKey, after) {
  const q = findQ(drag.qid);
  if (!q) { return; }
  const pairs = drag.kind === 'pair';
  const list = pairs ? q.pairs : q.options;
  if (!Array.isArray(list)) { return; }
  /* Options know their own id; a pair is identified by where it sits. */
  const at = key => (pairs ? Number(key) : list.findIndex(o => o.id === key));
  const from = at(drag.key);
  if (!(from >= 0 && from < list.length)) { return; }
  const moved = list.splice(from, 1)[0];
  /* 🚩 THE TARGET IS RE-FOUND AFTER THE LIFT, not before. For pairs the key is
     an INDEX, and removing the dragged row shifts every index below it — a
     position read before the splice is a position in a list that no longer
     exists. Dropping row 1 onto row 3 would land it at 4. */
  let overAt = pairs
    ? Number(overKey) - (Number(overKey) > from ? 1 : 0)
    : list.findIndex(o => o.id === overKey);
  if (!(overAt >= 0)) { list.splice(from, 0, moved); return; }
  list.splice(overAt + (after ? 1 : 0), 0, moved);
  /* 🚩 `correct` FOLLOWS, AND ONLY FOR ONE OF THE THREE LISTS THAT HAVE ONE.
     Single choice stores the winning option's ID, so order cannot touch it.
     Multi select stores an ARRAY the renderer keeps *in the options' own order*,
     so it is re-derived or the key drifts out of step with the list it is read
     against. Ordering has no `correct` — the array order IS the answer. A
     MATCHING pair carries its own right-hand side, so a reorder moves the whole
     fact and there is nothing to reconcile. */
  if (!pairs && Array.isArray(q.correct)) {
    const on = new Set(q.correct);
    q.correct = list.map(o => o.id).filter(id => on.has(id));
  }
  touch(); render();
}

/** Put `id` before or after `overId`, in `state.items` order. */
function dropQuestionAt(id, overId, after) {
  const q = findQ(id);
  const over = findQ(overId);
  if (!q || !over || q === over) { return; }
  const items = state.items;
  items.splice(items.indexOf(q), 1);
  /* Re-read the target's index AFTER the removal: taking the dragged card out
     shifts everything below it, and using the index measured before would land
     one place short on every downward move. */
  const at = items.indexOf(over);
  items.splice(at + (after ? 1 : 0), 0, q);
  touch();
  render();
}

function moveQuestion(id, delta) {
  const q = findQ(id);
  if (!q) { return; }
  const at = state.items.indexOf(q);
  const to = at + delta;
  if (to < 0 || to >= state.items.length) { return; }
  state.items.splice(at, 1);
  state.items.splice(to, 0, q);
  touch(); render();
  scrollToQuestion(id);
}

function removeQuestion(id) {
  const q = findQ(id);
  if (!q) { return; }
  LMSConfirm.open({
    title: 'Delete This Question?',
    bodyHtml: `<p>${esc(stemText(q) || 'It has no text yet')}</p>
               <p>Attempts already sat are unaffected — they record what was asked at the time.</p>`,
    confirmLabel: 'Delete',
    danger: true,
    onConfirm: () => {
      const at = state.items.indexOf(q);
      state.items.splice(at, 1);
      touch(); render();
      LMSToast.show('Question deleted.');
    },
  });
}

/* =============================================================================
   Wiring
   ========================================================================== */

/* Which question a control belongs to — the section it is inside. This replaces
   `selectedQ()`: there is no selection on this page, only position. */
const qOf = el => {
  const sec = el.closest('[data-abv-q]');
  return sec ? findQ(sec.dataset.abvQ) : null;
};

/* Commit a rich-text surface to whichever record it writes — instructions is the
   assessment's, a stem is its question's. The surface carries the fact (its data
   attribute); guessing from position would write a stem over the instructions the
   first time both are on screen, which they always are. */
function commitRteSurface(surface) {
  if (surface.matches('[data-abv-instr-rte]')) { state.instructions = surface.innerHTML; return; }
  if (surface.matches('[data-abv-stem-rte]')) {
    const q = qOf(surface);
    if (q) { q.stem = surface.innerHTML; refreshStemHeader(q); }
  }
}

/* Keep the collapsed head's stem in step as the editor is typed in, WITHOUT a
   repaint — the head sits above the open body, and a full render would take the
   caret out of the surface (§16). Just the one text node is patched. */
function refreshStemHeader(q) {
  /* 🚩 `.abv-q__name` NOW, AND IT CARRIES THE ORDINAL (2026-11-13). The head's
     first line is *N. <name>*, so patching only the text would drop the number
     the moment the author typed into the stem. The index is read off the live
     list rather than threaded in: this is called from an `input` handler that
     has the question, not its position. */
  const head = document.querySelector(`#abvq-${q.id} .abv-q__name`);
  if (!head) { return; }
  const text = stemText(q);
  const i = questions().findIndex(x => x.id === q.id);
  head.textContent = `${i + 1}. ${text || UNTITLED_Q}`;
  head.classList.toggle('is-empty', !text);
}

on('input', e => {
  /* A rich-text surface (Instructions or a question stem) is written and NOT
     re-rendered — a repaint per keystroke moves the caret to the end (§16), and
     the box already shows what was typed. The record is the surface's HTML. */
  const surface = e.target.closest('[data-abv-instr-rte], [data-abv-stem-rte]');
  if (surface) {
    commitRteSurface(surface);
    touch();
    return;
  }

  /* ANY EVALUATOR SEARCH ON THE CANVAS — the course placement's, and since
     2026-11-06 one per manually graded question. All of them route to the
     settings typeahead's own `write`, which updates that INSTANCE's query and
     the shared `state.evaluatorIds`. Scoped away from the panel, which has its
     own writer. Re-render and put the caret back in the box it was typed in —
     found by SCOPE, not by the first match, now that there is more than one. */
  const ovEval = e.target.closest('[data-psm-search]');
  if (ovEval && !e.target.closest('[data-asma=\"side\"]') && window.LMSAssessmentSettings) {
    const pos = ovEval.selectionStart;
    const scope = ovEval.dataset.psmScope || 'settings';
    const r = LMSAssessmentSettings.write(state, e);
    if (r && r.handled) {
      touch(); render();
      const box = hostEl.querySelector(`[data-psm-search][data-psm-scope="${scope}"]`);
      if (box) { box.focus({ preventScroll: true }); if (pos != null && box.setSelectionRange) { try { box.setSelectionRange(pos, pos); } catch (err) {} } }
    }
    return;
  }

  const f = e.target.closest('[data-af]');
  if (!f) { return; }
  const key = f.dataset.af;

  if (key === 'title') { state.title = f.value; touch(); return; }
  if (key === 'description') { state.description = f.value; touch(); return; }
  if (key === 'coursePurpose') { state.coursePurpose = f.value; touch(); return; }
  /* 🚩 THE CODE WAS EDITABLE-LOOKING AND WROTE NOTHING until 2026-09-29, found
     while adding the chrome row that displays it. `DOM-146`'s Identity block
     draws an `Assessment code` input in this host as it does in `ASM-02.B`, but
     the panel's own `write()` handles NUMERIC fields on `input` and returns
     `handled: false` for everything else — so in `ASM-02.B` the branch below
     caught it (that file has had one since it was built) and here it fell
     through `qOf(f)` to nothing. Typing a code changed the box and not the
     record, and saving discarded it.
     The row is patched rather than the card repainted: see `refreshChrome`. */
  if (key === 'code') { state.code = f.value; touch(); refreshChrome(); return; }
  /* The two facts above these fields are derived from them, so they are patched
     — not the page repainted, which would take the caret out of the field being
     typed in. */
  /* 🚩 NO `refreshFacts()` ON THESE THREE ANY MORE (2026-11-12). It repainted
     the fact row after every keystroke, which was harmless while the row was a
     READ-OUT and the input lived in the settings panel. The row IS the inputs
     now, so a repaint would take the caret out of the box being typed in — §16's
     oldest trap, arriving by a route the old code had no way to hit.
     `repaintSettings()` still runs (below), so the panel's copy of the same
     field follows along. */
  if (key === 'passingScore') {
    state.passingScore = Math.max(0, Math.min(100, +f.value || 0));
    touch(); mirrorToSettings(key, state.passingScore); return;
  }
  if (key === 'timeLimitMinutes') {
    state.timeLimitMinutes = Math.max(0, +f.value || 0);
    touch(); mirrorToSettings(key, state.timeLimitMinutes); return;
  }
  /* Blank or 0 is UNLIMITED, which is what the record means by 0 and what the
     placeholder says. Only drawn for *If not passed* / *Always* (2026-11-25), so
     a *Never* record cannot reach it. */
  if (key === 'attemptsAllowed') {
    state.attemptsAllowed = Math.max(0, Math.min(999, +f.value || 0));
    touch(); mirrorToSettings(key, state.attemptsAllowed); return;
  }

  const q = qOf(f);
  if (!q) { return; }

  /* Stem is a rich-text surface now, not a `[data-af]` field — it commits
     through `commitRteSurface` above, so there is no `stem` case here. */
  if (key === 'explanation') { q.explanation = f.value; touch(); return; }
  if (key === 'points') { q.points = Math.max(1, +f.value || 1); touch(); return; }
  if (key === 'option') {
    const o = (q.options || []).find(x => x.id === f.dataset.oid);
    if (o) { o.text = f.value; touch(); }
    return;
  }
  if (key === 'accepted') { if (q.accepted) { q.accepted[+f.dataset.i] = f.value; touch(); } return; }
  if (key === 'acceptHint') { q.acceptHint = f.value; touch(); return; }
  if (key === 'pair-left' || key === 'pair-right') {
    const p = (q.pairs || [])[+f.dataset.i];
    if (p) { p[key === 'pair-left' ? 'left' : 'right'] = f.value; touch(); }
  }
});

on('change', e => {
  const f = e.target.closest('[data-af]');
  if (!f) { return; }
  /* The overview's Assessment-purpose `GLB-23` dropdown reports through a bubbling
     `change` on its hidden input (owner call 2026-11-03). It owns the record field
     directly, no question. The dropdown repaints its own trigger, so this only
     stores the pick. */
  if (f.dataset.af === 'coursePurpose') { state.coursePurpose = f.value; touch(); return; }
  /* *Allow repetitions* (2026-11-25) — the row repaints, because the Attempts
     box appears or goes with the answer. Safe to repaint: the change came from a
     dropdown, not from a box being typed in. */
  if (f.dataset.af === 'allowRepetitions') {
    state.allowRepetitions = f.value || 'never';
    touch(); refreshFacts(); pendingDirty();
    return;
  }
  /* No `assessmentType` branch here: `GLB-26`'s radio group is a click on
     `[data-cb-radio]`, handled with the page's other clicks. This one waited for
     a native `change` that the component never emits. */
  const q = qOf(f);
  if (!q) { return; }
  if (f.dataset.af === 'correct') { q.correct = f.value; touch(); return; }
  if (f.dataset.af === 'correct-bool') { q.correct = f.value === 'true'; touch(); return; }
  if (f.dataset.af === 'correct-multi') {
    const on = new Set(Array.isArray(q.correct) ? q.correct : []);
    if (f.checked) { on.add(f.dataset.oid); } else { on.delete(f.dataset.oid); }
    /* Kept in the options' own order, not click order — the key reads against
       the list above it. */
    q.correct = (q.options || []).map(o => o.id).filter(id => on.has(id));
    touch(); return;
  }
  if (f.dataset.af === 'difficulty') { q.difficulty = f.value; touch(); }
});

/* ---- Drag to reorder: the four listeners --------------------------------
   Registered through `on()` like every other one, so they answer only for this
   instance's DOM — the component can be mounted twice on a page, and a
   `document` handler would let a drag in one instance reorder the other's
   questions. */
on('dragstart', e => {
  /* 🚩 THE OPTION GRIP IS TESTED FIRST, AND IT MUST BE. An option row lives
     INSIDE `.abv-q__shell`, so the question branch below matches a drag that
     began on a grip — and because a grip is a `<span>` rather than a field, the
     *not from a field* guard would wave it through and reorder the QUESTION
     instead of the option. First match wins, and this is the narrower one. */
  const grip = e.target.closest && e.target.closest('[data-ab-rgrip]');
  if (grip) {
    const sec = grip.closest('[data-abv-q]');
    const kind = grip.dataset.abRkind;
    const row = ROW_KIND[kind] && grip.closest(ROW_KIND[kind].sel);
    if (!sec || !row) { return; }
    dragRow = { qid: sec.dataset.abvQ, kind, key: grip.dataset.abRgrip };
    row.classList.add('is-dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      /* The key, not the row's text — Firefox needs a payload to start the drag
         at all, and the words would paste themselves into any field on the page
         that accepted a drop. The question card's note, one list down. */
      try { e.dataTransfer.setData('text/plain', dragRow.key); } catch (err) {}
    }
    e.stopPropagation();
    return;
  }
  const shell = e.target.closest && e.target.closest('.abv-q__shell');
  if (!shell) { return; }
  /* NOT FROM A FIELD. An open question's body is full of inputs and textareas,
     and inside a `draggable` ancestor a press-and-move on one of them starts a
     drag instead of selecting text — so the card would refuse to let its own
     stem be selected. The gesture belongs to the card only when it did not begin
     in something that takes typing. */
  if (e.target.closest('input, textarea, select, [contenteditable="true"]')) {
    e.preventDefault();
    return;
  }
  const sec = shell.closest('[data-abv-q]');
  if (!sec) { return; }
  dragQ = sec.dataset.abvQ;
  shell.classList.add('is-dragging');
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    /* The ID, not the card's text: required by Firefox to start the drag at all,
       and a payload of the question's stem would paste itself into any field on
       the page that accepted a drop. */
    try { e.dataTransfer.setData('text/plain', dragQ); } catch (err) {}
  }
});

on('dragover', e => {
  if (dragRow) {
    e.preventDefault();
    if (e.dataTransfer) { e.dataTransfer.dropEffect = 'move'; }
    clearRowDropMarks();
    const row = rowUnder(e);
    if (!row) { return; }
    const box = row.getBoundingClientRect();
    row.classList.add(e.clientY > box.top + box.height / 2 ? 'is-drop-after' : 'is-drop-before');
    return;
  }
  if (!dragQ) { return; }
  const shell = e.target.closest && e.target.closest('.abv-q__shell');
  e.preventDefault();
  if (e.dataTransfer) { e.dataTransfer.dropEffect = 'move'; }
  clearQDropMarks();
  if (!shell) { return; }
  const sec = shell.closest('[data-abv-q]');
  if (!sec || sec.dataset.abvQ === dragQ) { return; }
  /* Midpoint: above it lands before, below it lands after. */
  const box = shell.getBoundingClientRect();
  shell.classList.add(e.clientY > box.top + box.height / 2 ? 'is-drop-after' : 'is-drop-before');
});

on('drop', e => {
  if (dragRow) {
    e.preventDefault();
    const drag = dragRow;
    const row = rowUnder(e);
    dragRow = null;
    clearRowDropMarks();
    if (!row) { render(); return; }
    const box = row.getBoundingClientRect();
    dropRowAt(drag, row.dataset[ROW_KIND[drag.kind].data], e.clientY > box.top + box.height / 2);
    return;
  }
  if (!dragQ) { return; }
  e.preventDefault();
  const shell = e.target.closest && e.target.closest('.abv-q__shell');
  const id = dragQ;
  dragQ = null;
  clearQDropMarks();
  if (!shell) { return; }
  const sec = shell.closest('[data-abv-q]');
  if (!sec || sec.dataset.abvQ === id) { return; }
  const box = shell.getBoundingClientRect();
  dropQuestionAt(id, sec.dataset.abvQ, e.clientY > box.top + box.height / 2);
});

on('dragend', () => {
  dragRow = null;
  clearRowDropMarks();
  document.querySelectorAll('.ab-opt.is-dragging, .ab-pair.is-dragging')
    .forEach(n => n.classList.remove('is-dragging'));
  dragQ = null;
  clearQDropMarks();
  document.querySelectorAll('.abv-q__shell.is-dragging')
    .forEach(n => n.classList.remove('is-dragging'));
});

on('click', e => {
  const t = e.target;

  /* =========================================================================
     `GLB-45` — the two undos, FIRST, because both can sit inside a control that
     has its own handler further down (a revert lives in a `.cb-field` the error
     framework also listens over, and the banner's discard is inside the overview
     card). Claimed before anything else can read the press as something smaller.
     ===================================================================== */
  const rev = t.closest && t.closest('[data-abv-revert]');
  if (rev) {
    e.preventDefault();
    revertField(rev.getAttribute('data-abv-revert'));
    return;
  }
  if (t.closest && t.closest('[data-unpub-discard]')) {
    e.preventDefault();
    confirmDiscardAll();
    return;
  }
  /* The deleted questions (2026-11-27): the tag scrolls to them, Restore puts
     one back. */
  if (t.closest && t.closest('[data-abv-gone-jump]')) {
    const box = document.getElementById('abvGone');
    if (box) { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    return;
  }
  const rq = t.closest && t.closest('[data-abv-restore-q]');
  if (rq) { restoreQuestion(rq.getAttribute('data-abv-restore-q')); return; }

  /* EVERY EVALUATOR CONTROL ON THE CANVAS — add, remove one, clear all. Routed
     to the settings typeahead's `write`, scoped away from the panel which has
     its own writer. 🚩 `[data-psm-open]` left this list with `GLB-50`'s chevron
     on 2026-11-10; the hook no longer exists, and a selector matching nothing
     is a selector somebody re-reads as still live. 🚩 IT REPAINTS BOTH SIDES: the value is shared, so
     a pick on a question has to redraw the panel's copy and every other
     question's, and `render()` alone would leave an open panel showing the old
     value. The search box keeps the focus it had, by scope. */
  const ovEvalBtn = t.closest && t.closest('[data-psm-add], [data-psm-remove], [data-psm-clear]');
  if (ovEvalBtn && !t.closest('[data-asma=\"side\"]') && window.LMSAssessmentSettings) {
    const r = LMSAssessmentSettings.write(state, e);
    if (r && r.handled) {
      touch(); render(); if (settingsOpen()) { repaintSettings(); }
      const box = r.scope && hostEl.querySelector(`[data-psm-search][data-psm-scope="${r.scope}"]`);
      if (box) { box.focus({ preventScroll: true }); }
    }
    return;
  }

  /* THE PAGE'S OWN RADIO GROUP. `GLB-26`'s `radioGroup` reports through a CLICK
     on `[data-cb-radio]`, not through a native `change` on a `[data-af]` input —
     so the `change` branch that thought it was handling Assessment type never
     fired, and Pre / Post could not be selected (owner-reported 2026-09-09).
     Scoped away from the settings panel, which has its own writer in `DOM-146`;
     one handler answering both would write the same key twice. */
  const radio = t.closest('[data-cb-radio]');
  if (radio && !t.closest('[data-asma=\"side\"]')) {
    state[radio.dataset.cbRadio] = radio.dataset.value;
    touch(); render();
    return;
  }

  if (t.closest('[data-abv-act="settings"]')) {
    if (settingsOpen()) { closeSettings(); } else { openSettings(); }
    return;
  }

  /* RESOURCES — the panel, and everything inside it. All four hooks are matched
     here rather than in a listener of their own, because `GLB-38`'s markup is
     re-rendered on every change and a bound handler would go with it. */
  if (t.closest('[data-abv-act="resources"]')) {
    if (resourcesOpen()) { closeResources(); } else { openResources(); }
    return;
  }
  if (t.closest('[data-cb-act="abv-mat-pick"]')) { el.resFile.click(); return; }
  const matOpen = t.closest('[data-abv-mat-open]');
  if (matOpen) {
    const m = (state.materials || []).find(x => x.id === matOpen.dataset.abvMatOpen);
    if (m) { LMSMaterials.preview(m); }
    return;
  }
  const matDel = t.closest('[data-cb-mat-del]');
  if (matDel && t.closest('[data-asma="res"], .lms-res')) { removeMaterial(matDel.dataset.cbMatDel); return; }

  if (t.closest('[data-abv-add]')) { openTypeMenu(t.closest('[data-abv-add]')); return; }

  /* EXPAND ALL / COLLAPSE ALL (owner call 2026-11-03). The header toggle flips the
     bulk flag; collapsing also clears the single-open card, so the list comes to
     rest with nothing expanded — the state the accordion exists for. */
  if (t.closest('[data-abv-collapse-all]')) {
    state.allOpen = !state.allOpen;
    if (!state.allOpen) { state.openQ = null; }
    render();
    return;
  }

  /* OPEN ONE, CLOSE THE REST. Clicking the open one closes it, so the list can
     be read with nothing expanded — which is the view the accordion exists for.
     Clicking a head while expand-all is on drops back to one-at-a-time with just
     this card open. */
  const toggle = t.closest('[data-abv-toggle]');
  if (toggle) {
    const id = toggle.dataset.abvToggle;
    if (state.allOpen) {
      /* Touching any single card while expand-all is on collapses the paper and
         flips the switch off — the owner's rule: *"if someone collapses a single
         question, reset the toggle to off"*. The list returns to one-at-a-time,
         closed, and the switch can be flicked back on. */
      state.allOpen = false;
      state.openQ = null;
    } else {
      state.openQ = state.openQ === id ? null : id;
    }
    render();
    if (state.openQ) { scrollToQuestion(id); }
    return;
  }

  /* MOVE ARROWS ON THE HEAD, beside the kebab (2026-11-03). Checked before the
     toggle: the buttons sit inside `.abv-q__head` but outside the toggle button,
     so a click here must not fall through to open the accordion. */
  const move = t.closest('[data-abv-move]');
  if (move) {
    moveQuestion(move.dataset.abvMoveId, move.dataset.abvMove === 'up' ? -1 : 1);
    return;
  }

  const menu = t.closest('[data-abv-menu]');
  if (menu) {
    const id = menu.dataset.abvMenu;
    /* Move up / down left the menu for the head's arrow buttons (2026-11-03), so
       the kebab is the two actions that have no quicker home: Duplicate and the
       destructive Delete. */
    LMSMenu.open(menu, [
      { value: 'duplicate', label: 'Duplicate' },
      { separator: true },
      { value: 'delete', label: 'Delete', danger: true },
    ], v => {
      if (v === 'duplicate') { duplicateQuestion(id); }
      if (v === 'delete') { removeQuestion(id); }
    }, { align: 'right' });
    return;
  }

  /* The overview's pencils OPEN THE PANEL on the field they point at (2026-09-09,
     with the fields' move into it). `ASM-02.B`'s `goToSetting` to the letter —
     scroll rather than set the tab, because the scrollspy measures a page still
     at `scrollTop: 0` on bind and would write the topmost section over whatever
     was set; deferred a frame, because a closed panel has no section to scroll
     to until it has painted. */
  /* *EDIT WEIGHTAGE* — SCROLL, AND LET THE SPY SET THE TAB (2026-11-13). This is
     `data-abv-goto`'s contract below, aimed at a SECTION instead of a field, and
     the reason is the one that handler already records: the scrollspy binds on
     open and writes the topmost section over whatever was set, so marking the
     nav by hand is a state that survives one frame. Measured, not assumed — a
     first attempt pressed the panel's own nav row a frame after `openSettings`
     and landed back on *Identification*. Scrolling is the input the spy reads,
     so the nav follows from the thing that actually moved. */
  if (t.closest('[data-abv-weightage]')) {
    /* 🚩 REPAINT WHEN IT IS ALREADY OPEN, which is the half this was missing
       (found 2026-11-13 by pressing it after adding two questions to a paper
       whose panel was already up: the weightage table still read *Add questions,
       then set how much each contributes* over a paper with two). The panel is
       rendered once on open and the table is built from `questions()` AT THAT
       MOMENT, so a panel left open across an edit is a stale render — and this
       link is the one control whose whole purpose is to show a table of the
       questions. `focusErrorField` has carried both halves since it was written;
       this is the same two lines. */
    if (!settingsOpen()) { openSettings(); } else { repaintSettings(); }
    requestAnimationFrame(() => {
      const host = el.sideBody;
      const sec = host.querySelector('#set-weightage');
      if (!sec) { return; }
      state.settingsTab = 'weightage';
      LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'), sec);
    });
    return;
  }

  /* *ADD INSTRUCTIONS* — REVEAL THE EDITOR AND PUT THE CARET IN IT (2026-11-13).
     A link that opens a box and leaves the admin to click into it has done half
     the job; the press WAS the decision to write, so the caret follows it.
     After the render, because the surface does not exist until then — and
     `preventScroll`, since the field is already where the link was and a focus
     that scrolls would move the page out from under a cursor that has not gone
     anywhere. */
  if (t.closest('[data-abv-instr-add]')) {
    state.instrOpen = true;
    render();
    requestAnimationFrame(() => {
      const box = hostEl.querySelector('[data-abv-instr-rte]');
      if (box) { box.focus({ preventScroll: true }); }
    });
    return;
  }

  /* THE QUESTION CARD'S EVALUATOR POINTER (2026-11-13) — *Add evaluators* and
     the pencil beside a named one both land on the single field, which is on
     this page. Deliberately NOT `data-abv-goto` below: that one opens the
     settings panel, and the evaluator is not in it any more. */
  if (t.closest('[data-abv-eval-goto]')) {
    revealField(hostEl.querySelector('[data-cb-key="evaluatorIds"]'));
    return;
  }

  const goto = t.closest('[data-abv-goto]');
  if (goto) {
    if (!settingsOpen()) { openSettings(); }
    const key = goto.dataset.abvGoto;
    requestAnimationFrame(() => {
      const host = el.sideBody;
      const field = host.querySelector(`[data-cb-key="${key}"]`);
      if (!field) { return; }
      LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'), field);
      field.classList.remove('is-flash');
      void field.offsetWidth;
      field.classList.add('is-flash');
      const ctl = field.querySelector('input, select, textarea, button');
      if (ctl) { ctl.focus({ preventScroll: true }); }
    });
    return;
  }

  /* THE ERROR BANNER'S ROWS AND CONTROLS (2026-11-03). A row jumps to its field;
     the foot toggles Show-more / dismisses the content banner. Dismiss hides the
     summary only — the fields stay red, and the next publish attempt re-arms it. */
  const errgoto = t.closest('[data-abv-errgoto]');
  if (errgoto) { focusErrorField(errgoto.dataset.abvErrgoto); return; }
  const erract = t.closest('[data-abv-erract]');
  if (erract) {
    const act = erract.dataset.abvErract;
    if (act === 'more') {
      state.errAlertExpanded = !state.errAlertExpanded;
      render();
      if (settingsOpen()) { repaintSettings(); }
      return;
    }
    if (act === 'dismiss') { state.errAlertDismissed = true; render(); return; }
  }

  /* THE INSTRUCTIONS RICH-TEXT TOOLBAR (2026-11-03). `execCommand` acts on the
     current selection, and the `mousedown` handler below keeps that selection
     alive by stopping the button from taking focus — so by the time this click
     fires, the surface still holds the range the admin highlighted. The surface's
     own `input` writes the record; the toolbar only issues the command. */
  const rte = t.closest('[data-abv-rte]');
  if (rte) {
    const wrap = rte.closest('.cb-rte');
    const surface = wrap && wrap.querySelector('[data-abv-instr-rte], [data-abv-stem-rte]');
    if (surface) {
      surface.focus();
      document.execCommand(rte.dataset.abvRte, false, null);
      commitRteSurface(surface);
      touch();
    }
    return;
  }

  /* Option / pair / accepted-answer structure. These DO repaint their section —
     a row added or removed changes the list, and there is nothing to preserve a
     caret in. */
  const f = t.closest('[data-af]');
  if (!f) { return; }
  const q = qOf(f);
  if (!q) { return; }
  const key = f.dataset.af;

  if (key === 'option-add') {
    const used = new Set((q.options || []).map(o => o.id));
    const next = 'abcdefghijkl'.split('').find(c => !used.has(c)) || uid('o');
    q.options.push({ id: next, text: '' });
    touch(); render(); return;
  }
  if (key === 'option-remove') {
    q.options = (q.options || []).filter(o => o.id !== f.dataset.oid);
    if (Array.isArray(q.correct)) { q.correct = q.correct.filter(id => id !== f.dataset.oid); }
    else if (q.correct === f.dataset.oid) { q.correct = (q.options[0] || {}).id || null; }
    touch(); render(); return;
  }
  /* Ordering's reorder — the options' array order IS the correct sequence, so
     moving a row up or down is editing the answer. */
  if (key === 'option-up' || key === 'option-down') {
    const list = q.options || [];
    const at = list.findIndex(o => o.id === f.dataset.oid);
    const to = at + (key === 'option-up' ? -1 : 1);
    if (at >= 0 && to >= 0 && to < list.length) {
      list.splice(to, 0, list.splice(at, 1)[0]);
      touch(); render();
    }
    return;
  }
  if (key === 'pair-add') { q.pairs.push({ left: '', right: '' }); touch(); render(); return; }
  if (key === 'pair-remove') { q.pairs.splice(+f.dataset.i, 1); touch(); render(); return; }
  if (key === 'accepted-add') { q.accepted.push(''); touch(); render(); return; }
  if (key === 'accepted-remove') { q.accepted.splice(+f.dataset.i, 1); touch(); render(); }
});

/* 🚩 KEEP THE SELECTION ALIVE FOR THE RICH-TEXT TOOLBAR. A mouse press on a
   button blurs the contenteditable and collapses the highlight before the click
   fires, so `execCommand` would have nothing to format. Preventing the default on
   `mousedown` stops the button from taking focus — the surface keeps its range —
   and the click above then applies the command to what the admin selected. */
on('mousedown', e => {
  if (e.target.closest && e.target.closest('[data-abv-rte]')) { e.preventDefault(); }
});

/* LIVE ERROR REFRESH (2026-11-03). Registered AFTER the commit handlers, so by the
   time these run the record already holds what was typed/picked; they only repaint
   the error surfaces. Patched, never re-rendered, so a caret in the field being
   fixed is never thrown to the end (§16). Gated inside `refreshErrorSurfaces`. */
on('input', e => {
  if (!state.showErrors) { return; }
  if (e.target.closest && e.target.closest('[data-af], [data-abv-stem-rte], [data-cb-field]')) {
    refreshErrorSurfaces();
  }
});
on('change', e => {
  if (!state.showErrors) { return; }
  if (e.target.closest && e.target.closest('[data-af], [data-cb-field], [data-psm-scope]')) {
    refreshErrorSurfaces();
  }
});

/* ---- Settings, in a panel ------------------------------------------------
   `DOM-146` is the form and the rules; this page owns the panel it sits in and
   what repaints when a setting changes. Two things repaint here where
   `ASM-02.B` repaints one: the panel, and the PAGE behind it — the overview's
   three facts are derived from the pass mark and the time limit, and this
   version shows those fields on the page as well, so a change in the drawer has
   to reach both. */

/* THE BAND'S TWO CONTROLS, AUTHORED ONCE (2026-11-05). They were inline in
   `overviewHtml`; they are a function now because `GLB-45` patches them on every
   keystroke (`refreshToolDots`) and a second literal is how a dot ends up on the
   repainted row and not on the rendered one. Same argument the deleted `factsList` and
   `chromeHtml` already make on this surface. */
/* 🚩 THE PAIR IS ONE SEGMENT (owner call 2026-11-11: *"combine these buttons
   into one container with a divider like we have for filters and settings on
   course table"*) — `.tb-seg`, the toolbar's group, carried onto the record
   chrome. Both hosts get it: this string is dropped into `.ab-ov__tools` in the
   band and into `.loe-name__actions` without one, and the wrapper is HERE so
   those two cannot drift apart. With `settings: 'host'` the paperclip is alone
   in the segment, which is a one-button group and draws as a plain button. */
function toolsHtml(changes) {
  /* 🚩 THE PAPERCLIP LEFT THIS ROW ON 2026-11-24 (owner calls: resources as a
     button row under the evaluators, and *"put the settings icon where we had
     attachment icon before"*). What remains is the gear — drawn wherever this
     module owns settings (`settings !== 'host'`), which is now both hosts. */
  if (cfg.settings === 'host') { return ''; }
  const list = changes || (hasBaseline() ? pendingChanges() : []);
  return `<div class="tb-seg">
      <button class="cb-icon-btn${settingsOpen() ? ' is-active' : ''}${
                pendingIn('settings', list) ? ' has-unpub' : ''}" type="button"
              data-abv-act="settings" aria-label="Assessment settings"
              data-tooltip="${pendingIn('settings', list)
                ? 'Details and settings — unpublished changes waiting'
                : 'Details and settings'}">${ICONS.gear}${
                pendingIn('settings', list) ? '<span class="unpub-dot" aria-hidden="true"></span>' : ''}</button>
    </div>`;
}

/* `GLB-38`'s resources row (owner call 2026-11-24: *"implement same structure
   here as well below the evaluators row"*) — `LMSMaterials.row`, the one
   `DOM-145` and `OBJ-02` draw. The pending state the paperclip carried rides
   the Add resources button now. */
function resourcesRowHtml(changes) {
  if (!window.LMSMaterials || !LMSMaterials.row) { return ''; }
  const waiting = pendingIn('resources', changes || (hasBaseline() ? pendingChanges() : []));
  return LMSMaterials.row(state.materials || [], {
    act: 'data-abv-act="resources"', open: MAT_CTX.open, pending: waiting,
  });
}

function addMaterials(files) {
  const ok = [];
  const tooBig = [];
  [...files].forEach(f => {
    if (f.size > MAT_MAX) { tooBig.push(f); return; }
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    ok.push({
      id: uid('mat'), name: f.name, sizeBytes: f.size, ext,
      blob: f,
      imageUrl: IMAGE_EXTS.includes(ext) ? URL.createObjectURL(f) : null,
    });
  });
  if (ok.length) {
    state.materials = (state.materials || []).concat(ok);
    touch();
    /* BOTH surfaces, unconditionally — the count is on the overview button and
       the list is in the panel, and `DOM-145` has twice shipped a bug where a
       write repainted only the one the author was not looking at. */
    render();
    renderResources();
  }
  if (tooBig.length && window.LMSToast) {
    LMSToast.error(`${tooBig.length} file${tooBig.length === 1 ? '' : 's'} over the 2 MB limit — not added.`);
  }
}

function removeMaterial(id) {
  const at = (state.materials || []).findIndex(m => m.id === id);
  if (at === -1) { return; }
  const [gone] = state.materials.splice(at, 1);
  touch();
  render();
  renderResources();
  if (window.LMSToast) { LMSToast.show(`“${gone.name}” removed.`); }
}

const settingsOpen = () => el.side.classList.contains('is-open');
const resourcesOpen = () => el.res.classList.contains('is-open');

/* `GLB-38` draws both states — the list when there are files, the empty state
   when there are not — so this is the whole of the panel's body. */
function renderResources() {
  pendingDirty();
  if (!el.res) { return; }
  /* The count beside the word, `.sds-tab__badge` — the same badge `DOM-112`'s
     panel head carries (owner call 2026-09-30). Painted here rather than in
     `openResources` because it has to follow an add and a remove, not just the
     opening. */
  const n = (state.materials || []).length;
  const head = el.res.querySelector('.lo-panel__title');
  if (head) {
    head.innerHTML = `Resources${n ? ` <span class="sds-tab__badge">${n}</span>` : ''}`;
  }
  const body = (state.materials || []).length
    ? LMSMaterials.list(state.materials, MAT_CTX)
    : LMSMaterials.empty(Object.assign({
        title: 'No resources yet',
        body: 'Files that go with this assessment — a formula sheet, a case pack, the policy it tests against. Learners see them while they sit it.',
      }, MAT_CTX));
  /* A borrowed assessment's resources are the library's (owner call 2026-11-03) —
     the banner says so and the list is locked read-only. */
  el.resBody.innerHTML = locked ? lockedBannerHtml('Resources') + body : body;
  if (locked) { lockRegion(el.resBody); }
}

function openResources() {
  renderResources();
  el.resBack.classList.add('is-open');
  el.res.classList.add('is-open');
  el.res.setAttribute('aria-hidden', 'false');
  render();                                   /* light the paperclip */
  requestAnimationFrame(() => el.resClose.focus());
}

function closeResources() {
  el.resBack.classList.remove('is-open');
  el.res.classList.remove('is-open');
  el.res.setAttribute('aria-hidden', 'true');
  el.resBody.innerHTML = '';
  render();
}

/* The settings panel's error banner, as markup. Not blocking (the panel does not
   gate a publish on its own — the page does), so it reads as *these also need
   attention* rather than repeating the page's *before publishing*. */
function settingsBannerHtml() {
  const errs = errorList().filter(e => e.scope === 'settings');
  return errs.length
    ? `<div class="abv-errwrap abv-errwrap--panel">${errorAlertHtml(errs, { blocking: false })}</div>`
    : '';
}

/* 🚩 IT GOES IN THE SCROLLING COLUMN, NOT ON TOP OF THE PANEL (owner call
   2026-11-04: *"this banner should also be in the scrolling part on the right,
   not on top"*).
   ---------------------------------------------------------------------------
   It was a child of `.lo-panel__body`, ABOVE `.cb-settings-page` — which is the
   element that scrolls — so it was a fixed band pinned over the form, pushing
   the two-column layout down and sitting outside the measure every field on the
   right is aligned to. Two things were wrong with that and only one of them is
   the scroll: the banner is a list of FIELDS, each row a link to one, and a
   band that spans the category nav as well points at half a panel it has
   nothing to say about.
   Inside `[data-cb-sections]` it inherits the form's own column, so its left and
   right edges are the fields' — and it scrolls away as you work down the form,
   which is what the owner asked for and what `ASM-02.C`'s borrowed-assessment
   banner has done since the day it was added, three lines below this.

   🚩 UNDER THE LOCK BANNER WHEN BOTH ARE THERE. The lock is the frame for
   everything below it — *these settings belong to the library* — and an error
   list above that statement would read as something to fix here, which on a
   borrowed assessment it is not. `insertAfterLock` is the one rule, used by the
   first render and by `refreshErrorSurfaces`, so the two cannot disagree about
   the order. */
function placePanelBanner() {
  const sections = el.sideBody.querySelector('[data-cb-sections]');
  if (!sections) { return; }
  const html = settingsBannerHtml();
  let wrap = null;
  sections.childNodes.forEach(n => {
    if (n.nodeType === 1 && n.matches('.abv-errwrap--panel')) { wrap = n; }
  });
  if (!html) { if (wrap) { wrap.remove(); } return; }
  if (wrap) { wrap.outerHTML = html; return; }
  const lock = sections.querySelector(':scope > .abv-locked-inline');
  if (lock) { lock.insertAdjacentHTML('afterend', html); }
  else { sections.insertAdjacentHTML('afterbegin', html); }
}

function renderSettingsPanel() {
  el.sideBody.innerHTML = LMSAssessmentSettings.page(state, {
    assessmentNo: () => state.code || (state.id ? '—' : 'Issued on first save'),
    folderOptions,
    requiresEvaluation,
    questionCount: () => questions().length,
    questions,
    recordId: () => state.id || null,
    people: evaluatorPeople,
    /* `GLB-45` IN THE WEIGHTAGE TABLE. Every other settings control is a
       `F.field` or a `F.toggle` and gets its chip through the shared `badge`
       hook; the weight table is bespoke markup with one dropdown per ROW, so
       `DOM-146` asks for the slot by key and places it in the cell itself. Ten
       of the owner's seventeen triggers are settings and weightage is the
       eleventh — it would be the only one with nowhere to show a previous value.
       Keyed `q:<id>:weight`, which is the question's key everywhere else. */
    prev: key => prevSlot(key, true),
  });
  LMSSettingsFields.bindScrollspy(el.sideBody.querySelector('.cb-settings-page'),
    key => { state.settingsTab = key; });
  /* A borrowed assessment's settings are the library's (owner call 2026-11-03). The
     banner goes at the TOP OF THE SCROLLING COLUMN (`.cb-sections`), not fixed above
     the whole panel, so it reads as the first thing in the form and scrolls with it.
     The lock is `pointer-events: none` on each section (class below) — the only
     thing that catches `GLB-23`'s `<div>` triggers and the toggles, which disabling
     `input/select/button` alone misses — plus `lockRegion` for the keyboard. The
     nav still scrolls the form and the banner's Edit-in-library link still works. */
  if (locked) {
    const sections = el.sideBody.querySelector('[data-cb-sections]');
    if (sections) {
      sections.insertAdjacentHTML('afterbegin', `<div class="abv-locked-inline">${lockedBannerHtml('Settings')}</div>`);
      sections.classList.add('cb-sections--locked');
      sections.querySelectorAll('.cb-set-section').forEach(s => {
        s.setAttribute('aria-readonly', 'true'); lockRegion(s, true);
      });
    }
  }
  /* AFTER the lock block, so `placePanelBanner` can see the lock banner and go
     under it rather than racing it to `afterbegin`. */
  placePanelBanner();
}

function openSettings() {
  renderSettingsPanel();
  el.sideBack.classList.add('is-open');
  el.side.classList.add('is-open');
  el.side.setAttribute('aria-hidden', 'false');
  render();                                   /* light the gear */
  requestAnimationFrame(() => el.sideClose.focus());
}

function closeSettings() {
  el.sideBack.classList.remove('is-open');
  el.side.classList.remove('is-open');
  el.side.setAttribute('aria-hidden', 'true');
  el.sideBody.innerHTML = '';
  render();
}

/* The panel AND the page. Scroll preserved, because a toggle near the foot of a
   long form should not throw the reader back to the top. */
/* 🚩 THE PANEL'S COPY IS PATCHED, NEVER RE-RENDERED FROM A KEYSTROKE
   (2026-11-12, found the moment the overview grew its own inputs).
   -----------------------------------------------------------------------------
   `repaintSettings()` ends in `render()`, a full repaint of this page — which is
   correct for a write made IN the panel and fatal for one made here: the field
   being typed in is replaced mid-keystroke and the caret goes with it (§16's
   oldest trap, which I walked straight into by reusing the panel's write path).
   The same record field is now drawn in two places, so the one that is NOT being
   typed in gets its value set directly. Guarded on focus, because a panel input
   the user is actually in must not be overwritten under them. */
function mirrorToSettings(key, value) {
  if (!el.sideBody) { return; }
  const twin = el.sideBody.querySelector(`[data-cb-key="${key}"] input, input[data-sf="${key}"]`);
  if (twin && twin !== document.activeElement) { twin.value = value || ''; }
}

function repaintSettings() {
  pendingDirty();
  const page = el.sideBody.querySelector('.cb-settings-page');
  const at = page ? page.scrollTop : 0;
  renderSettingsPanel();
  const next = el.sideBody.querySelector('.cb-settings-page');
  if (next) { void next.offsetHeight; next.scrollTop = at; }
  render();
}

/* The assessment's own folder tree, depth-first with the depth kept so the
   dropdown can indent a child under its parent. */
function folderOptions() {
  const rows = [];
  const all = window.LMS_ASSESSMENT_FOLDERS || [];
  const walk = parentId => all
    .filter(f => (f.parentId || null) === parentId)
    .forEach(f => { rows.push(f); walk(f.id); });
  walk(null);
  return rows.map(f => [f.id, f.name, f.depth || 0]);
}

/* The evaluator picker's people — any instructor or internal employee. Drawn from
   the instructor roster when it is loaded, with a small internal-employee fallback
   so the field is never empty on a page that does not ship that seed. */
/* 🚩 LIFTED TO MODULE SCOPE 2026-11-05, unchanged. `GLB-45`'s field table needs
   it to turn a stored `evaluatorId` into a NAME — a chip reading *Previous:
   emp_004* is a raw key in front of an admin, which is the exact failure `show`
   exists to prevent. The table is module-level because it is the RECORD's
   vocabulary, so anything it reads has to be too. */
/* 🚩 SCOPED TO THE PANEL (2026-11-06). It never was, and it did not have to be
   while every `[data-cb-field]` on the canvas was handled-and-returned by the
   writer above — `return` ends a handler, not the event, so this one ran on the
   canvas's evaluator box too and only happened to be harmless because the panel
   was shut and `el.sideBody` had nothing to focus. With the field now drawn on
   every manually graded question, an OPEN panel would have had the caret pulled
   out of the question and into the panel's copy mid-word. The guard is the one
   the `change` handler below already carries. */
on('input', e => {
  /* 🚩 `[data-psm-search]` TOO (2026-11-10). The evaluator's search box carried
     `data-cb-field="evalSearch"` until the control became `GLB-50`; it now
     carries the component's own hook, and this guard silently stopped matching
     it — the module recorded the query and the panel never repainted, so typing
     filtered nothing. The key below resolves to the search hook for that box, so
     the caret restore finds the same element it always did. */
  if (!e.target.closest) { return; }
  if (!e.target.closest('[data-cb-field], [data-psm-search]')) { return; }
  if (!e.target.closest('[data-asma="side"]')) { return; }
  const psm = e.target.hasAttribute('data-psm-search');
  const key = e.target.dataset.cbField;
  const pos = e.target.selectionStart;
  const r = LMSAssessmentSettings.write(state, e);
  if (!r.handled) { return; }
  touch();
  /* The evaluator search repaints the whole panel — the typeahead's dropdown
     under the box is what changed — then puts the caret back where it was, the
     same contract `ASM-02.B`'s `renderSettingsKeepingFocus` has. */
  if (r.repaint === 'settings' || psm) {
    repaintSettings();
    const box = psm
      ? el.sideBody.querySelector(`[data-psm-search][data-psm-scope="${r.scope || 'settings'}"]`)
      : el.sideBody.querySelector(`[data-cb-field="${key}"]`);
    if (box) {
      box.focus({ preventScroll: true });
      if (pos != null && box.setSelectionRange) { try { box.setSelectionRange(pos, pos); } catch (err) {} }
    }
    return;
  }
  /* The number keeps its caret: only the facts on the page and the derived
     labels need to move, not the field being typed in. */
  refreshFacts();
  render();
  const back = el.sideBody.querySelector(`[data-cb-field="${key}"]`);
  if (back) { back.focus({ preventScroll: true }); }
});

/* The settings panel's `GLB-23` dropdowns (Category, Reusability, Evaluator)
   report through a bubbling `change` on their hidden input — the component reads
   it and writes the matching field. Scoped to the panel, like its click writer. */
on('change', e => {
  if (!settingsOpen() || !e.target.closest || !e.target.closest('[data-asma=\"side\"]')) { return; }
  /* WEIGHTAGE (owner call 2026-11-03). The weight `<select>` belongs to a QUESTION,
     not to the assessment record the settings component owns — so the host applies
     it, the same split `difficulty` takes. Repaint recomputes every percentage from
     the new weight total and preserves the panel scroll. */
  const wsel = e.target.closest('[data-ab-weight]');
  if (wsel) {
    const q = findQ(wsel.dataset.qid);
    if (q) { q.weight = Math.max(1, Math.min(20, Math.round(+wsel.value || 1))); touch(); repaintSettings(); }
    return;
  }
  const r = LMSAssessmentSettings.writeChange(state, e);
  if (r.handled) { touch(); refreshFacts(); repaintSettings(); }
});

on('click', e => {
  if (!settingsOpen()) { return; }
  if (!e.target.closest || !e.target.closest('[data-asma=\"side\"]')) { return; }
  const r = LMSAssessmentSettings.write(state, e);
  /* 🚩 `refreshFacts()` BELONGS HERE TOO (2026-11-05). The `input` path above
     already patches the overview's facts and this one never did — which was
     invisible while the only clickable control behind a fact was the time-limit
     TOGGLE (flip it off and the card still said *30 min* until the next full
     render). The attempts fact makes it loud: its toggle AND its radio group are
     both clicks, so three of the four facts would have gone stale on the exact
     controls that set them. One line, and it is the same line the sibling
     handler has. */
  /* 🚩 AND `render()` WHEN THE WRITE SAYS `all` (2026-11-06). The evaluator is
     drawn on the canvas as well as here now — on every manually graded question
     — so a pick made IN the panel has to redraw them. `repaint: 'all'` has been
     the writer's word for *this value is not local to the panel* since it was
     written; this is the first caller for which that was ever true. */
  if (r.handled) {
    touch(); refreshFacts();
    if (r.repaint === 'all') { render(); }
    repaintSettings();
    return;
  }
  /* `difficulty` is a QUESTION's field and this panel has no question selected —
     `ASM-02.C` edits difficulty in the question's own card. */
  LMSAssessmentSettings.toggleSelect(e);
});

/* The nav column and Escape, the same contract every other settings panel has. */
on('click', e => {
  const tab = e.target.closest('[data-cb-subtab]');
  if (!tab || !settingsOpen() || !e.target.closest('[data-asma=\"side\"]')) { return; }
  const host = el.sideBody;
  state.settingsTab = tab.dataset.cbSubtab;
  host.querySelectorAll('[data-cb-subtab]').forEach(b => {
    const on = b === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-current', String(on));
  });
  LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'),
    host.querySelector(`#set-${CSS.escape(tab.dataset.cbSubtab)}`));
});

el.sideClose.addEventListener('click', closeSettings);
  el.sideBack.addEventListener('click', closeSettings);
el.resClose.addEventListener('click', closeResources);
el.resBack.addEventListener('click', closeResources);
/* The input is emptied after every read, or picking the same file twice in a row
   fires no `change` the second time — the trap every upload in this preview
   documents. */
el.resFile.addEventListener('change', e => {
  if (e.target.files && e.target.files.length) { addMaterials(e.target.files); }
  e.target.value = '';
});
on('keydown', e => {
  /* Resources first: it is the panel that opens OVER the page, and if both were
     somehow open the one on top is the one Escape should take. */
  if (e.key !== 'Escape') { return; }
  if (resourcesOpen()) { closeResources(); return; }
  if (settingsOpen()) { closeSettings(); }
});

/* ---- Nav, preview, save --------------------------------------------------- */

/* WHAT STOPS IT PUBLISHING — a property of the RECORD, so it belongs with the
   record rather than with either host. `ASM-02.C` lists these in a dialog;
   `CRS-03` will want the same list before a course carrying this can publish. */
/* ---- Validation, keyed -----------------------------------------------------
   The single source of truth for what is wrong, as an ORDERED list of
   `{ key, label, message, scope }`. `key` anchors a field for the banner's
   jump-link and the `has-error` paint; `scope` ('content' | 'settings') routes
   the row to the right banner and the errgoto to the right surface. Question
   keys are `q:<id>:<field>`, so a banner row knows which card and which field to
   open. `publishBlockers()` (the prose list other hosts still read through
   `gaps()`) is DERIVED from this, so the two can never disagree. */
function validate() {
  const out = [];
  if (!state.title.trim()) {
    out.push({ key: 'title', label: 'Name', message: 'The assessment needs a name.', scope: 'content' });
  }
  const list = questions();
  if (!list.length) {
    out.push({ key: 'no-questions', label: 'Questions', message: 'Add at least one question.', scope: 'content' });
  }
  list.forEach((q, i) => {
    const n = i + 1;
    const qlabel = `Question ${n}`;
    const add = (field, message) => out.push({ key: `q:${q.id}:${field}`, label: qlabel, message, scope: 'content' });
    /* 🚩 THE UNTOUCHED DEFAULT COUNTS AS BLANK (2026-11-13). `blankQuestion`
       seeds the stem with *Untitled question* so the card has a name from the
       moment it exists — and a mandatory field that its own default satisfies
       is not mandatory. This is the one place that distinction is enforced, so
       the owner's default costs nothing: the card reads as named, the paper
       still cannot be published until somebody writes the question. An author
       who means it can rename it to anything else, including *Untitled
       question 1*. */
    const stemNow = stemText(q);
    if (!stemNow || stemNow === UNTITLED_Q) { add('stem', 'has no text.'); }
    if (q.options && q.options.some(o => !o.text.trim())) {
      add('options', q.questionType === 'ordering' ? 'has an empty step.' : 'has an empty option.');
    }
    /* 🚩 A MISSING ANSWER KEY NO LONGER BLOCKS PUBLISH on either choice type
       (owner call 2026-11-12: *"dont making correct answer selection
       mandatory"*). It was a `multi_select`-only check, and `mcq` could not
       trip it because the type opened with Option 1 pre-ticked — so removing
       the default and leaving the rule would have made every new single-choice
       question a publish error instead.
       🚩 **WHAT THIS LETS THROUGH, STATED RATHER THAN DISCOVERED LATER**: a
       published choice question with no key cannot be scored — `DOM-93` marks
       against `correct`, so every attempt at it earns 0 and the pass mark it
       counts toward is one the learner cannot reach through it. The owner has
       made that the author's call rather than the form's. §12 records it; if it
       should WARN rather than block, the warning belongs here. */
    if (q.pairs && q.pairs.some(p => !p.left.trim() || !p.right.trim())) { add('pairs', 'has an incomplete pair.'); }
    if (q.accepted && !q.accepted.some(a => a.trim())) { add('accepted', 'has no accepted answer.'); }
  });
  /* An assessment with manually-graded questions needs someone to grade them.
     🚩 **CONTENT SCOPE, NOT SETTINGS** (2026-11-13). It carried `scope:
     'settings'` because the field lived in the panel; the owner removed it from
     there the same sitting, so the banner row would have opened a drawer and
     scrolled to nothing. The field is on the card now, and so is the error. */
  if (requiresEvaluation() && !(state.evaluatorIds || []).length) {
    out.push({ key: 'evaluatorIds', label: 'Evaluators', message: 'Pick who grades the manual answers.' });
  }
  return out;
}

/* Error visibility is GATED: a field reddens and a banner row shows only once a
   publish has been attempted (`showErrors`). Until then `validate()` still knows
   what is wrong — the gate is purely about when to say so. */
function errorList() { return state.showErrors ? validate() : []; }
function errorMap() {
  const m = {};
  errorList().forEach(e => { if (!m[e.key]) { m[e.key] = e; } });
  return m;
}
function shownError(key) { const e = errorMap()[key]; return e ? e.message : null; }
/* One question's error on a given sub-field, for the in-page `has-error` paint. */
function qErr(q, field) { return shownError(`q:${q.id}:${field}`); }

/* The prose list the component still exposes as `gaps()`, derived so it cannot
   drift from `validate()`. `ASM-02`'s *Name* reads better as a sentence here. */
function publishBlockers() {
  return validate().map(e => e.label === 'Name' || e.label === 'Questions' || e.label === 'Evaluator'
    ? e.message
    : `${e.label} ${e.message}`);
}

/* ---- The SDS error banner, `CRS-03`'s to the letter -------------------------
   One component, two mounts: the content errors above the questions, the settings
   errors inside the panel. Each row is a jump-link (`data-abv-errgoto`) carrying
   the field key; `err-more`/`err-dismiss` ride `data-abv-erract`. */
const ERR_PEEK = 5;
const ERR_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>';
const ERR_CLOSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function errorAlertHtml(items, opts) {
  if (!items.length) { return ''; }
  const o = opts || {};
  const many = items.length > ERR_PEEK;
  const shown = state.errAlertExpanded ? items : items.slice(0, ERR_PEEK);
  const title = `${items.length} ${items.length === 1 ? 'field needs' : 'fields need'} attention${
    o.blocking === false ? '' : ' before publishing'}`;
  return `
    <div class="sds-alert sds-alert--error abv-err" role="alert">
      <span class="sds-alert__icon">${ERR_ICON}</span>
      <div class="sds-alert__body">
        <p class="sds-alert__title">${esc(title)}</p>
        <ul class="sds-alert__list">
          ${shown.map(it => `
            <li><button class="sds-alert__link" type="button" data-abv-errgoto="${esc(it.key)}"
                    >${esc(it.label)} — ${esc(it.message)}${
                      it.scope === 'settings' && o.blocking !== false ? ' <span class="sds-alert__where">in Settings</span>' : ''
                    }</button></li>`).join('')}
        </ul>
        ${many ? `<button class="sds-alert__more" type="button" data-abv-erract="more">${
          state.errAlertExpanded ? 'Show less' : `Show ${items.length - ERR_PEEK} more`}</button>` : ''}
      </div>
      ${o.blocking === false ? '' : `<button class="sds-alert__close" type="button" data-abv-erract="dismiss" aria-label="Dismiss">${ERR_CLOSE}</button>`}
    </div>`;
}
/* The content banner: the errors the questions page owns, in the band's foot
   above the card. NO `.cb-view` WRAPPER — that class carries the page's padding,
   which here would inset the alert from the card's own left edge and stop the two
   lining up. The wrapper takes the CARD's measure and pull instead
   (`.abv-errwrap--band`), so the alert sits exactly over the box below it. */
/* =============================================================================
   THE BAND'S FOOT — one wrapper, two notices (2026-11-05)
   -----------------------------------------------------------------------------
   `GLB-45`'s unpublished-changes banner lands in exactly the place the content
   error banner already occupies: straddling the gradient band's foot, on the
   card's measure, with the card dropping to an ordinary gap behind whatever is
   first. Two wrappers would mean two things claiming one `-72px` pull and the
   second of them pushing the card down the screen.

   🚩 SO THERE IS ONE OWNER OF THIS SLOT, and it rebuilds BOTH. `rebuildBandBanner`
   was already the only thing allowed to write here; it now answers for the
   banner as well, which is why `syncPending` calls it rather than reaching into
   the wrapper itself. The order is warning-then-error: the error is the thing
   stopping a publish and belongs nearest the form it points into.

   🚩 AND IT IS GUARDED BY A SIGNATURE, because this now runs on every keystroke
   rather than only when a publish was attempted. Replacing the node each time
   would rebind two tooltips and re-create an alert nobody touched, 60 times a
   sentence. The signature is what the wrapper CONTAINS — the banner's presence
   and the error keys — so anything that changes the markup changes it. */
function bandHtml() {
  const pending = (!locked && hasBaseline()) ? pendingChanges() : [];
  /* `cfg.pendingBanner` — submitted and waiting on the approver (`GLB-57`,
     owner call 2026-12-24): drawn whatever the diff says. */
  const waiting = typeof cfg.pendingBanner === 'function' ? cfg.pendingBanner() : null;
  const banner = waiting && window.LMSUnpublished ? LMSUnpublished.bannerHtml(waiting)
    : (pending.length ? unpubBannerHtml() : '');
  const items = state.errAlertDismissed ? [] : errorList().filter(e => e.scope === 'content');
  const err = items.length ? errorAlertHtml(items) : '';
  if (!banner && !err) { return ''; }
  /* The banner's WORDS are in the signature as well as its presence — the
     approver's text (`cfg.bannerText`) swaps for the ordinary one in place. */
  const sig = `${banner ? `u:${banner.length}` : ''}|${items.map(e => e.key).join(',')}`;
  return `<div class="abv-errwrap abv-errwrap--band" data-abv-band="${esc(sig)}">${banner}${err}</div>`;
}

/* `GLB-45`'s Alert, WARNING variant. The noun is the assessment's and the
   discard is the module's own icon button — one act, one mark, wherever it is
   pressed. 🚩 NO BANNER ON A BORROWED ASSESSMENT: its unpublished changes are
   the LIBRARY's, and a banner here would offer to discard edits made somewhere
   this surface cannot write. */
function unpubBannerHtml() {
  if (!window.LMSUnpublished) { return ''; }
  /* `bannerText` — THE HOST'S WORDS, WHEN IT HAS ANY (2026-12-02, first user
     `ASM-02.C` for `GLB-57`'s approver: *"when the approver lands … user lands
     in the edit mode with changes at field level highlighted"*). While the
     held changes wait on this admin's approval the banner says whose they
     are, and drops the discard: the edits are the maker's, and the approver
     refuses them with *Send Back*, not by reverting them. A function, read at
     every paint, so the banner reverts the moment the review is decided. */
  const text = typeof cfg.bannerText === 'function' ? cfg.bannerText() : '';
  if (text) { return LMSUnpublished.bannerHtml({ text, discard: false }); }
  return LMSUnpublished.bannerHtml({ noun: 'assessment' });
}

/* Merged over what is stored, never written flat — this form owns fewer fields
   than `ASM-02.B` does, and an editor that writes only what it knows about
   deletes the rest on first save. */

  /* ---- The instance's API -------------------------------------------------- */

  render();

  return {
    /* The live state — what the host holds on to. */
    record: () => state,
    /* The record as `GLB-14` and `DOM-93` want it: only the fields this surface
       owns, over the defaults a NEW record needs. The host merges it over
       whatever is stored, because only the host knows what that is. */
    toRecord: () => Object.assign({}, creationDefaults(), toRecord()),
    /* THE SAME FIELDS WITHOUT `creationDefaults` (2026-09-30).
       -----------------------------------------------------------------------
       🚩 A REAL DEFECT, found by `CRS-03` opening a borrowed assessment: merging
       `toRecord()` over a stored record puts the CREATION defaults on top of it,
       so saving an existing assessment silently reset `maxAttempts`,
       `verifiedSkills`, `proctoring`, the owner and every attempt statistic to
       what a brand-new record starts with. Measured on `asm_001`: two attempts
       became zero and two verified skills became none.
       The defaults are right for a record this form CREATES and wrong for one it
       EDITS — this returns only what the form actually owns, so a caller can
       merge it over what is stored and lose nothing. 🚩 `ASM-02.C`'s own `save()`
       had the same bug and takes this too. */
    toUpdate: () => toRecord(),
    gaps: publishBlockers,
    /* THE ERROR FRAMEWORK'S ENTRY POINT (2026-11-03). The host calls this instead
       of reading `gaps()` and rolling its own dialog: it validates, and when
       anything is wrong it turns on the error surfaces (field outlines + both
       banners), opens the settings panel if the first miss is a setting, scrolls to
       it, and reports `{ ok:false, count }` so the host can toast and abort. A clean
       form clears any prior red and returns `{ ok:true }`. */
    tryPublish() {
      const errs = validate();
      if (!errs.length) {
        state.showErrors = false;
        render();
        if (settingsOpen()) { repaintSettings(); }
        return { ok: true };
      }
      state.showErrors = true;
      state.errAlertDismissed = false;
      render();
      if (settingsOpen()) { repaintSettings(); }
      const first = errs[0];
      if (first.scope === 'settings' && !settingsOpen()) { openSettings(); }
      requestAnimationFrame(() => focusErrorField(first.key));
      return { ok: false, count: errs.length };
    },
    render,
    openSettings,
    questions,

    /* =====================================================================
       `DOM-158` · THE FIRST-PUBLISH SUMMARY'S TWO HALVES, drawn by the
       component that owns the record (owner call 2026-11-13).
       ---------------------------------------------------------------------
       🚩 THE HOST ASKS FOR MARKUP, NOT FOR STATE. `ILT-03` settled this shape
       a day earlier with `eventIntroHtml`: a host that wants to show a record
       somewhere else gets the record's own rendering rather than its fields,
       because the moment it gets fields it starts deciding how an assessment
       looks — and then there are two answers to that, in two files, drifting.
       The card below is the same facts the overview card states, in the same
       words, because it IS a picture of that card.
       🚩 THE CLASSES ARE `DOM-131`'s. The course's publish dialog already has
       a left-card / right-facts layout with its own registered CSS
       (`.pub-split`, `.pub-set*`), which is what the owner is asking this to be
       *similar to* — so this adds no stylesheet of its own. A second set of
       classes for one layout is a fork of a component that is already drawn.
       ===================================================================== */

    /** The left half — what is about to go live, in the card's own words. */
    summaryCardHtml() {
      const n = questions().length;
      const facts = [
        { icon: FACT_ICON.questions, text: `${n} question${n === 1 ? '' : 's'}` },
        { icon: FACT_ICON.pass, text: `${state.passingScore}% to pass` },
        { icon: FACT_ICON.time,
          text: state.timeLimitMinutes > 0 ? `${state.timeLimitMinutes} min` : 'No time limit' },
        { icon: FACT_ICON.attempts,
          /* *Never* is one sitting whatever the count says (2026-11-25). */
          text: (state.allowRepetitions || 'never') === 'never' ? '1 attempt'
            : state.attemptsAllowed > 0
              ? `${state.attemptsAllowed} attempt${state.attemptsAllowed === 1 ? '' : 's'}`
              : 'Unlimited attempts' },
      ];
      /* 🚩 A COVER AND A TWO-COLUMN FACT GRID (owner call 2026-11-27:
         *"design this card better, may be put that assessment illustration to
         make it nicer, arrange the bottom meta data in 2 columns"*). The
         clipboard is the record's own art — the one `renderAside` draws beside
         the builder — so the card in the dialog and the page behind it show
         the same object. `--art` is the variant; `DOM-163`'s ILT card keeps the
         plain one. */
      return `
        <div class="pub-asm pub-asm--art">
          <div class="pub-asm__cover" aria-hidden="true">
            <img class="pub-asm__art" src="../src/assets/img/asm-overview-clipboard.webp" alt="" width="1199" height="1312">
          </div>
          <div class="pub-asm__body">
            <p class="pub-asm__kind">${chromeHtml()}</p>
            <p class="pub-asm__title">${esc(state.title.trim() || 'Untitled assessment')}</p>
            ${state.description ? `<p class="pub-asm__desc">${esc(state.description)}</p>` : ''}
            <ul class="pub-asm__facts pub-asm__facts--grid">
              ${facts.map(f => `<li><span class="pub-asm__ico" aria-hidden="true">${f.icon}</span>${esc(f.text)}</li>`).join('')}
            </ul>
          </div>
        </div>`;
    },

    /**
     * The right half — the settings the FORM never shows.
     *
     * 🚩 THE TEST IS *WOULD AN ADMIN BE UNHAPPY TO DISCOVER THIS AFTER
     * LEARNERS HAD IT?*, which is `DOM-131`'s own and the reason the four are
     * these four. Everything on the overview card is excluded by definition —
     * the admin has just typed it, and restating a field they can see is how a
     * summary becomes a thing people click past. What is left is exactly what
     * lives behind the gear: how the paper is shuffled, what happens if they
     * leave, whether they may retake, and how much of the answer key the result
     * screen gives away. **Every one of them has a default nobody chose.**
     *
     * `goto` is the settings SECTION, which is what the host's pencil scrolls
     * to — and the keys are the panel's own (`delivery` · `result`), so a
     * section that is renamed or merged takes these with it.
     */
    summaryFacts() {
      const L = (k, v) => (window.LMSAssessmentSettings && LMSAssessmentSettings.label
        ? LMSAssessmentSettings.label(k, v) : String(v == null ? '' : v));
      /* Result display is THREE fields and one line. *When passed, with correct
         answers* is the sentence an admin checks; three rows reading *When
         passed* / *On* / *On* would be the dialog spending a third of its right
         column on the thing it is least likely to be wrong about. */
      const answers = L('showAnswersWhen', state.showAnswersWhen);
      const extras = [state.showCorrectAnswers ? 'correct answers' : '',
                      state.showCorrectIncorrectLabels ? 'right/wrong marks' : '']
        .filter(Boolean).join(' and ');
      return [
        { label: 'Randomise', goto: 'delivery', value: L('randomizeScope', state.randomizeScope) },
        { label: 'On early exit', goto: 'delivery', value: L('earlyExitBehavior', state.earlyExitBehavior) },
        /* *Allow repetitions* left this list with the Settings drawer
           (2026-11-25) — it is on the card, and the attempts fact says it. */
        { label: 'Result display', goto: 'result',
          value: state.showAnswersWhen === 'never'
            ? 'Answers never shown'
            : `${answers}${extras ? `, with ${extras}` : ''}` },
      ];
    },

    /** Open the settings panel on one section — the summary's pencils. */
    openSettingsAt(section) {
      if (!settingsOpen()) { openSettings(); } else { repaintSettings(); }
      requestAnimationFrame(() => {
        const host = el.sideBody;
        const sec = host.querySelector(`#set-${section}`);
        if (!sec) { return; }
        state.settingsTab = section;
        LMSSettingsFields.scrollTo(host.querySelector('.cb-settings-page'), sec);
      });
    },

    /* ---- GLB-45 · what the host needs and cannot work out -----------------
       The HOST owns the store, the record bar, the publish dialog and the
       toast; the component owns the baseline, the diff and the undo. The split
       is `OBJ-02`'s, and this is the whole of the surface between them. */

    /** The live diff — `[{key,label,minor,where,previousText,currentText,…}]`. */
    pendingChanges: () => pendingChanges(),
    hasPendingChanges: () => pendingChanges().length > 0,
    /** Has this assessment ever been published? No baseline means never. */
    isPublished: () => hasBaseline(),
    /** Does publishing create a new version? One major field is enough. */
    versionMoves: () => versionMoves(),
    /** Major ONLY because of authored text — the dialog's escape. */
    softMajor: () => softMajorOnly(),
    /** The questions the published paper has and this one does not. */
    deletedQuestions: () => deletedQuestions(),

    /**
     * Stamp the form's CURRENT values as the published baseline.
     *
     * 🚩 CALL THIS ONLY WHERE THE RECORD BECOMES PUBLISHED, and the whole
     * feature depends on it: the baseline is the LAST PUBLISHED VERSION and a
     * draft save must not move it (`LMSUnpublished`'s header argues this at
     * length). There is one call site and it is the host's publish.
     *
     * 🚩 IT SNAPSHOTS `state`, NOT THE RECORD THE HOST IS ABOUT TO WRITE. The
     * two agree on every tracked key — `toRecord` sees to that — but only one of
     * them can be the shape the diff is taken in, and it has to be the FORM's:
     * the chips are drawn from the form while the admin types, and a baseline
     * that had to be translated on the way in is a baseline that can be
     * translated wrongly.
     */
    markPublished(versionNo) {
      if (!window.LMSUnpublished) { return null; }
      state.versionNo = versionNo || state.versionNo || 1;
      state.publishedSnapshot = LMSUnpublished
        .snapshot(state, trackedFields(state, null))[LMSUnpublished.KEY];
      pendingDirty();
      return state.publishedSnapshot;
    },

    /** The discard dialog, so the banner's icon and the host's menu are one flow. */
    discardChanges(done) { confirmDiscardAll(done); },

    destroy() {
      listeners.forEach(([type, fn]) => document.removeEventListener(type, fn));
      /* 🚩 The blob URLs on image materials are deliberately NOT revoked. `CRS-03`
         destroys and remounts this component on every row change while the
         RECORD survives on the outline node — revoking here would kill the
         preview of a file the record still holds, the first time the author came
         back to it. They die with the tab, which is what §16 says about every
         byte in this preview. */
      el.wrap.remove();
    },
  };
  }

  /**
   * A stored assessment, in this component's shape.
   *
   * LIFTED OUT OF `ASM-02.C`'s page (2026-09-30), where it had been a private
   * IIFE, because `CRS-03` needs the same conversion the moment a borrowed
   * assessment opens in edit mode — and the mapping is not mechanical: three
   * fields are named differently on the two sides (`maxAttempts` →
   * `attemptsAllowed`, `verifiedSkills` → `skills`), and a second copy of that
   * list is a second chance for one of them to be forgotten.
   *
   * `items` is deep-cloned: the caller is handed a record it will edit, and the
   * stored one must not move under it.
   */
  function fromSeed(existing) {
    const record = blank();
    if (!existing) { return record; }
    const pick = (v, d) => (v === undefined || v === null ? d : v);
    /* The seed splits randomisation across two flags; the form holds one scope.
       `ASM-02.B`'s derivation, so a record written by either builder opens the
       same way in both. */
    const scope = existing.randomizeQuestions && existing.randomizeOptions ? 'both'
                : existing.randomizeQuestions ? 'question'
                : existing.randomizeOptions ? 'option' : 'none';
    Object.assign(record, {
      id: existing.id,
      mode: 'edit',
      code: existing.code || '',
      title: existing.title || '',
      description: existing.description || '',
      status: existing.status || 'draft',
      instructions: existing.instructions || '',
      assessmentType: pick(existing.assessmentType, 'standard'),
      passingScore: pick(existing.passingScore, 70),
      timeLimitMinutes: pick(existing.timeLimitMinutes, 0),
      estimatedDuration: pick(existing.estimatedDuration, null),
      attemptsAllowed: pick(existing.attemptsAllowed, pick(existing.maxAttempts, 0)),
      folderId: existing.folderId || null,
      skills: (existing.verifiedSkills || []).map(sk => ({ name: sk.name, level: sk.level || 2 })),
      items: JSON.parse(JSON.stringify(existing.items || [])),
      materials: JSON.parse(JSON.stringify(existing.materials || [])),
      /* The array if the record has one, the legacy single promoted to a list if
         it does not — a record saved before 2026-11-06 opens with its evaluator
         in the box rather than empty. */
      evaluatorIds: Array.isArray(existing.evaluatorIds)
        ? existing.evaluatorIds.slice()
        : (existing.evaluatorId ? [existing.evaluatorId] : []),
      evaluatorId: existing.evaluatorId || null,
      reuse: existing.reuse || null,

      /* 🚩 READ BACK, BECAUSE THEY ARE NOW WRITTEN (2026-11-05). See `toRecord`:
         these nine were saved by neither side, so the panel drew `blank()`'s
         defaults over whatever the record held and then wrote those defaults
         back. A field the builder renders but does not read is how an editor
         silently resets settings nobody touched — `ASM-02.B` says exactly this
         above its own copy, which is where this list comes from. */
      allowRepetitions: pick(existing.allowRepetitions, 'if_not_passed'),
      earlyExitBehavior: pick(existing.earlyExitBehavior, 'resume'),
      randomizeScope: pick(existing.randomizeScope, scope),
      randomizationPool: pick(existing.randomizationPool, null),
      allowQuestionNavigation: !!existing.allowQuestionNavigation,
      showAnswersWhen: pick(existing.showAnswersWhen, 'when_passed'),
      showCorrectAnswers: pick(existing.showCorrectAnswers, 1) ? true : false,
      showCorrectIncorrectLabels: pick(existing.showCorrectIncorrectLabels, 1) ? true : false,
      hideQuestionsAnsweredCorrectly: !!existing.hideQuestionsAnsweredCorrectly,

      /* GLB-45 — the version and the baseline it is measured from. */
      versionNo: Number(existing.versionNo) || 1,
      publishedSnapshot: existing.publishedSnapshot || null,
      /* SEED-ONLY: the published values of fields this record has since moved
         on from — `_objects.seed.js`'s `heldBack`, one entity over. Read only
         where no real baseline exists yet; see `baselineOf`. */
      heldBack: existing.heldBack || null,
    });
    return record;
  }

  /**
   * The published baseline for a record — the stored one, or, for a published
   * record that has never been through this builder, the record as it stands
   * with any seeded `heldBack` values laid over it.
   *
   * 🚩 ONE RULE FOR THE EDITOR AND THE LISTING. `mount` backfills with this and
   * `storedChanges` measures with it, so `ASM-01`'s mark and `ASM-02.C`'s
   * banner cannot disagree about a seeded record (owner call 2026-11-25 put
   * the mark on the listing).
   */
  function baselineOf(rec) {
    if (!rec || !window.LMSUnpublished) { return null; }
    if (rec.publishedSnapshot) { return rec.publishedSnapshot; }
    if (rec.status !== 'published') { return null; }
    const snap = LMSUnpublished.snapshot(rec, trackedFields(rec, null))[LMSUnpublished.KEY];
    return rec.heldBack ? Object.assign(snap, rec.heldBack) : snap;
  }

  /**
   * What a STORED record holds that its published version does not —
   * `ASM-02.C`'s `storedChanges`, lifted here so `ASM-01` can ask the same
   * question with the same table (`GLB-55`).
   */
  function storedChanges(existing) {
    if (!existing || !window.LMSUnpublished) { return []; }
    const shaped = fromSeed(existing);
    const snap = baselineOf(shaped);
    if (!snap) { return []; }
    shaped.publishedSnapshot = snap;
    return LMSUnpublished.diff(shaped, trackedFields(shaped, snap));
  }

  /* 🚩 `trackedFields` IS EXPORTED for the same reason `GLB-45` exports its
     renderers: a host that wants to describe an assessment's pending changes —
     `ASM-01`'s row, a future `CRS-03` placement — must read THIS table rather
     than build a second one. The table is what an assessment is made of; two
     copies of it is two answers to *did the version move?*. */
  return { mount, blank, fromSeed, trackedFields, storedChanges };
})();
