/* =============================================================================
   DOM-95 · Assessment editor panel — `ASM-02`, EDIT ONLY
   -----------------------------------------------------------------------------
   Edits an existing assessment's details and settings. **Create is deliberately
   not here** — owner call: the suite already has a form builder, so the question
   set is authored there and this panel never invents one.

   Three tabs, mapping onto the sitemap's `ASM-02` sub-IDs:

     Content   `ASM-02.1` — a stub. Says where the question set is edited and
                            offers one inert button, because pulling from the bank
                            is the builder's job, not this panel's.
     Details   `ASM-02.6` — title, description, folder, and the skills a pass
                            verifies, each with the proficiency it writes.
     Settings  `ASM-02.2`–`.5` — scoring, attempts, delivery, security, feedback.

   It reuses `DOM-78`'s registered shell classes (`.lap-*`) rather than restyling
   a second panel, and builds its own DOM once on first open.

   🚩 The shell — panel, tab rail, dirty chip, footer, discard confirm — now has
   TWO consumers (`DOM-78` and this). It wants extracting as a `GLB-*` shell
   before a third arrives; recorded in the component registry rather than left as
   a silent duplication.

   Two spec rules the panel enforces, both from the sitemap rather than invented:
     · `ASM-02.4` — "Proctoring may disable other options." Turning proctoring on
       forces single-session on and locks it, because a proctored attempt that can
       be resumed in a second window is not proctored.
     · `L5` / `GLB-03` — passing score and max attempts default from the Module
       tier, feedback policy, proctoring and write-verified-skill from Global. Each
       shows where its value came from and offers a reset when overridden.
   ============================================================================= */

window.LMSAssessmentEditor = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* Tier defaults, from master reference §7.4. The panel needs these to say
     whether a value is inherited or overridden — without them `GLB-03` has
     nothing to compare against. */
  const TIER_DEFAULTS = {
    passingScore:       { value: 70,           tier: 'Module' },
    maxAttempts:        { value: 3,            tier: 'Module' },
    feedbackPolicy:     { value: 'score_only', tier: 'Global' },
    proctoring:         { value: 'off',        tier: 'Global' },
    writeVerifiedSkill: { value: 1,            tier: 'Global' },
  };

  const PROCTORING = [
    ['off', 'Off'],
    ['lockdown', 'Lockdown browser'],
    ['monitored', 'Monitored'],
    ['id_verified', 'ID verified'],
  ];
  const SCORING = [
    ['highest', 'Highest attempt'],
    ['latest', 'Latest attempt'],
    ['average', 'Average of attempts'],
  ];
  const FEEDBACK = [
    ['none', 'None'],
    ['score_only', 'Score only'],
    ['correct_answers', 'Correct answers'],
    ['after_all_attempts', 'After all attempts'],
    ['after_due_date', 'After due date'],
  ];
  const LEVELS = [
    [1, 'Awareness'], [2, 'Working'], [3, 'Practitioner'],
    [4, 'Advanced'], [5, 'Expert'],
  ];

  const I = {
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    list: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 8.4a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    x: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    pen: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  };

  let dom = null;
  let st = null;
  let cfg = {};

  /* ---- State ------------------------------------------------------------- */

  /**
   * A number with a FIXED UNIT, as one control `[Figma 42721-25275]` — the unit
   * is a plate inside the field's border rather than a word beside it. The same
   * shape `DOM-78` draws; the CLASSES are shared (`.sds-field-unit`) and only
   * this two-line builder is restated, because the two modules cannot reach one
   * another and a shared helper for four lines would need a module of its own.
   */
  function unitField(inputHtml, unit) {
    return `<span class="sds-field-unit">${inputHtml}
      <span class="sds-field-unit__suffix">${esc(unit)}</span></span>`;
  }

  function openState(a) {
    return {
      original: a,
      /* A working copy. Editing the record in place would leave the table showing
         half-applied changes the moment anything re-rendered behind the panel. */
      draft: {
        title: a.title || '',
        description: a.description || '',
        folderId: a.folderId === undefined ? null : a.folderId,
        verifiedSkills: (a.verifiedSkills || []).map(s => ({ ...s })),
        passingScore: a.passingScore,
        maxAttempts: a.maxAttempts,
        attemptScoring: a.attemptScoring,
        timeLimitMinutes: a.timeLimitMinutes,
        questionDisplay: a.questionDisplay,
        feedbackTiming: a.feedbackTiming,
        randomizeQuestions: a.randomizeQuestions,
        randomizeOptions: a.randomizeOptions,
        singleSession: a.singleSession,
        proctoring: a.proctoring,
        feedbackPolicy: a.feedbackPolicy,
        writeVerifiedSkill: a.writeVerifiedSkill,
        isRecertExam: a.isRecertExam,
      },
      tab: 'details',      // Content is a stub, so it is not where the panel opens
      dirty: false,
      savedAt: null,
      skillQuery: '',
      errors: {},
    };
  }

  const questions = () => (st.original.items || []).filter(i => i.kind === 'question');

  /* A value that differs from its tier default is an override — that is the whole
     of `GLB-03`'s state, so it is derived rather than tracked. */
  const inherited = key => {
    const d = TIER_DEFAULTS[key];
    return d ? st.draft[key] === d.value : true;
  };

  function touch() { st.dirty = true; st.savedAt = null; renderFoot(); }

  /* ---- Validation --------------------------------------------------------
     Only rules the spec states: a passing score is a percentage, and a time limit
     that exists has to be positive (`ASM-02.4`). Everything else is a choice. */
  function validate() {
    const e = {};
    const p = st.draft.passingScore;
    if (p === '' || p == null || isNaN(p) || p < 0 || p > 100) {
      e.passingScore = 'A passing score is a percentage between 0 and 100.';
    }
    if (st.draft.timeLimitMinutes != null && st.draft.timeLimitMinutes !== ''
        && !(st.draft.timeLimitMinutes > 0)) {
      e.timeLimitMinutes = 'A time limit has to be at least one minute — leave it empty for none.';
    }
    if (!String(st.draft.title).trim()) { e.title = 'An assessment needs a title.'; }
    st.errors = e;
    return Object.keys(e).length === 0;
  }

  /* ---- Build ------------------------------------------------------------- */

  function build() {
    const panel = document.createElement('aside');
    panel.className = 'overlay-panel lap-panel ase-panel';
    panel.id = 'asePanel';
    panel.tabIndex = -1;
    panel.setAttribute('aria-label', 'Edit assessment');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <div class="lap__head">
        <div><h2 class="lap__title" id="aseTitle">Edit Assessment</h2></div>
        <button class="lap__close" id="aseClose" aria-label="Close">${I.close}</button>
      </div>
      <div class="sds-tabs" role="tablist" id="aseTabs"></div>
      <div class="lap__body" id="aseBody"></div>
      <div class="lap__foot">
        <span class="lap-chip" id="aseChip"><span class="lap-chip__dot"></span><span id="aseChipText">Saved</span></span>
        <span class="lap__foot-spacer"></span>
        <span class="lap-gate" id="aseGate">
          <button class="cf-btn cf-btn--secondary" id="asePublish">Save &amp; publish</button>
        </span>
        <button class="cf-btn cf-btn--primary" id="aseSave">Save changes</button>
      </div>`;

    const backdrop = document.createElement('div');
    backdrop.className = 'csp-backdrop';
    backdrop.id = 'aseBackdrop';

    /* GLB-11 · discard confirmation, at the panel's level so it stacks above it. */
    const blanket = document.createElement('div');
    blanket.className = 'cf-blanket lap-confirm-blanket';
    blanket.id = 'aseConfirmBlanket';
    blanket.hidden = true;

    const modal = document.createElement('div');
    modal.className = 'cf-modal lap-confirm';
    modal.id = 'aseConfirmModal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.tabIndex = -1;
    /* The same two-button shape as DOM-78's discard dialog: the destructive way
       out and the way to keep the work. Naming what is about to be lost, rather
       than saying "unsaved changes", is `.lap-confirm__list`'s whole purpose.

       When the draft does not validate, saving is impossible, so the primary
       becomes Keep editing — a disabled Save in a dialog is a dead end. */
    modal.innerHTML = `
      <header class="cf-modal__header">
        <h2 class="cf-modal__title">Discard Your Changes?</h2>
      </header>
      <div class="lap-confirm__body">
        <p class="lap-confirm__lead" id="aseConfirmLead">These edits have not been saved:</p>
        <ul class="lap-confirm__list" id="aseConfirmList"></ul>
      </div>
      <footer class="cf-modal__footer">
        <button class="cf-btn cf-btn--secondary" id="aseDiscard">Discard</button>
        <button class="cf-btn cf-btn--primary" id="aseConfirmSave">Save changes</button>
      </footer>`;

    document.body.append(backdrop, panel, blanket, modal);

    dom = {
      panel, backdrop, blanket, modal,
      title: panel.querySelector('#aseTitle'),
      tabs: panel.querySelector('#aseTabs'),
      body: panel.querySelector('#aseBody'),
      chip: panel.querySelector('#aseChip'),
      chipText: panel.querySelector('#aseChipText'),
      gate: panel.querySelector('#aseGate'),
      publish: panel.querySelector('#asePublish'),
      save: panel.querySelector('#aseSave'),
    };
    wire();
  }

  /* ---- Tabs -------------------------------------------------------------- */

  const TABS = [
    { key: 'content',  label: 'Content',  icon: I.list },
    { key: 'details',  label: 'Details',  icon: I.info },
    { key: 'settings', label: 'Settings', icon: I.gear },
  ];

  function renderTabs() {
    dom.tabs.innerHTML = TABS.map(t => {
      const on = st.tab === t.key;
      /* The dot marks a tab holding an unresolved problem, so a validation error
         on Settings is visible while you are looking at Details. */
      const bad = (t.key === 'details' && st.errors.title)
               || (t.key === 'settings' && (st.errors.passingScore || st.errors.timeLimitMinutes));
      return `<button class="sds-tab${on ? ' is-active' : ''}" role="tab" aria-selected="${on}"
                data-ase-tab="${t.key}">${t.icon}<span>${t.label}</span>${
                bad ? '<span class="sds-tab__dot" role="img" aria-label="Needs attention"></span>' : ''}</button>`;
    }).join('');
  }

  /* ---- Content pane (ASM-02.1, stubbed) ---------------------------------- */

  function contentPane() {
    const qs = questions();
    const types = [...new Set(qs.map(q => q.questionType))].length;
    return `
      <div class="ase-stub">
        <span class="ase-stub__icon">${I.list}</span>
        <p class="ase-stub__title">The question set is edited in the survey editor</p>
        <p class="ase-stub__body">
          ${qs.length
            ? `This assessment has <strong>${qs.length} question${qs.length === 1 ? '' : 's'}</strong>
               across ${types} type${types === 1 ? '' : 's'}. Questions, options, correct
               answers and ordering all live in the survey editor — the suite already
               has one, so this panel does not build a second.`
            : 'This assessment has no questions yet. They are authored in the survey editor.'}
        </p>
        <button class="cf-btn cf-btn--secondary" id="aseEditor" disabled
                data-tooltip="Not wired up in this preview">
          ${I.pen} Edit in survey editor
        </button>
        <p class="ase-stub__note">
          Everything else about the assessment — what a pass verifies, how it is
          scored, how it is delivered — is on the other two tabs.
        </p>
      </div>`;
  }

  /* ---- Details pane (ASM-02.6) ------------------------------------------- */

  function detailsPane() {
    const a = st.original;
    const d = st.draft;
    /* `folderName` is gone: `GLB-23` derives the label from the value and its
       own options, so there is one fewer thing to keep in step with the draft. */

    return `
      <div class="lap-sec">
        <div class="lap-field" data-field="title">
          <label class="lap-field__label" for="aseTitleInput">Title</label>
          <input class="sds-input" id="aseTitleInput" type="text" value="${esc(d.title)}"
                 placeholder="Name this assessment as learners will see it">
          ${st.errors.title ? err(st.errors.title) : ''}
        </div>

        <div class="lap-field">
          <label class="lap-field__label" for="aseDesc">Description</label>
          <textarea class="sds-input ase-textarea" id="aseDesc" rows="3"
                    placeholder="What this assessment verifies, in a sentence">${esc(d.description)}</textarea>
          <p class="lap-field__hint">Shown to learners before they start, and in the catalog.</p>
        </div>

        <div class="lap-field">
          ${/* CATEGORY, not Folder (owner call 2026-09-09). Renamed with the
               builder's field and `ASM-01`'s column — one record, one word for
               where it is filed. The ids stay `aseFolder*`. */''}
          <span class="lap-field__label">Category</span>
          ${/* `GLB-23`, replacing a name-plus-*Change folder* pair with one
               control that SHOWS the value and changes it — and carries the Add
               category row (owner call 2026-09-09), so the flow is identical
               here, in `ASM-02.B` and in `OBJ-02`. The third of `GLB-23`'s four
               documented private copies, gone. */''}
          ${LMSDropdown.html({
            value: d.folderId || '',
            placeholder: 'No category',
            options: folderRows().map(f => ({ value: f.id, label: f.name, depth: f.depth || 0 })),
            attrs: 'data-ase-folder-input',
            ariaLabel: 'Category',
            create: window.LMSFolders ? {
              label: 'Add category',
              placeholder: 'Category name',
              run: name => LMSFolders.add(name, null),
              failText: 'That could not be added — the tree may be at its depth limit.',
            } : null,
          })}
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">What a pass verifies</p>
        <p class="lap-sec__note">
          Skills come from the HCM taxonomy — there is no free-text skill anywhere in
          this product. On a pass, each is written to the learner's profile at the
          proficiency set here.
        </p>
        ${skillEditor()}
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">On the record</p>
        <div class="lap-dl">
          ${row('Code', esc(a.code))}
          ${row('Status', esc((a.status || '').replace(/^./, c => c.toUpperCase())))}
          ${row('Owner', esc(a.owner ? a.owner.name : '—'))}
          ${row('Questions', String(questions().length))}
          ${row('Attempts recorded', a.learnersAttempted
              ? `${a.learnersAttempted} learner${a.learnersAttempted === 1 ? '' : 's'}`
              : 'None yet', !a.learnersAttempted)}
          ${row('Pass rate', a.passRatePct == null ? 'Not attempted' : a.passRatePct + '%',
                a.passRatePct == null)}
          ${row('Last modified', (() => {
              const [y, m, dd] = String(a.lastModified || '').split('-');
              return y ? `${+dd}/${+m}/${y}` : '—';
            })())}
        </div>
      </div>`;
  }

  const row = (k, v, muted) =>
    `<div class="lap-dl__k">${k}</div><div class="lap-dl__v${muted ? ' lap-dl__v--muted' : ''}">${v}</div>`;

  const err = msg =>
    `<p class="lap-field__hint" style="color:var(--sds-text-feedback-error)">${esc(msg)}</p>`;

  function skillEditor() {
    const taxonomy = window.LMS_SKILL_TAXONOMY || [];
    const taken = new Set(st.draft.verifiedSkills.map(s => s.name));
    const q = st.skillQuery.trim().toLowerCase();
    const hits = taxonomy
      .filter(s => !taken.has(s.name))
      .filter(s => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
      .slice(0, 6);

    return `
      <div class="ase-skills">
        ${st.draft.verifiedSkills.length ? st.draft.verifiedSkills.map((s, i) => `
          <div class="ase-skill">
            <span class="ase-skill__name">${esc(s.name)}</span>
            <div class="folder-filter ase-skill__level" data-level-dd="${i}">
              <button class="folder-filter__trigger" type="button" data-level-trigger="${i}"
                      aria-haspopup="listbox" aria-expanded="false">
                <span class="folder-filter__value">
                  <span class="folder-filter__label">L${s.level} · ${esc(labelFor(s.level))}</span>
                </span>
                <span class="folder-filter__chevron">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </span>
              </button>
              <div class="folder-filter__list" role="listbox" data-level-list="${i}" hidden>
                ${LEVELS.map(([lv, label]) => `
                  <button class="folder-filter__option${s.level === lv ? ' folder-filter__option--selected' : ''}"
                          type="button" data-set-level="${i}" data-level="${lv}">
                    <span class="folder-filter__option-name">L${lv} · ${label}</span>
                  </button>`).join('')}
              </div>
            </div>
            <button class="ase-skill__x" data-skill-remove="${i}"
                    aria-label="Remove ${esc(s.name)}">${I.x}</button>
          </div>`).join('')
        : `<p class="ase-skills__empty">
             No skill mapped. This assessment can be sat, but a pass verifies nothing —
             which is usually a mistake for anything called a certification.
           </p>`}

        <div class="ase-skills__add">
          <input class="sds-input" id="aseSkill" type="text" value="${esc(st.skillQuery)}"
                 placeholder="Search the skill taxonomy…" autocomplete="off">
          ${st.skillQuery ? `
            <div class="ase-skills__list">
              ${hits.length ? hits.map(s => `
                <button class="lo-add-item" data-skill-add="${esc(s.name)}">
                  <span>
                    <span class="lo-add-item__label">${esc(s.name)}</span>
                    <span class="lo-add-item__sub">${esc(s.category)}</span>
                  </span>
                </button>`).join('')
              : `<div class="ase-skills__none">
                   No skill matches “${esc(st.skillQuery)}”. Skills come from the HCM
                   taxonomy and cannot be created here.
                 </div>`}
            </div>` : ''}
        </div>
      </div>`;
  }

  const labelFor = lv => (LEVELS.find(l => l[0] === lv) || [, ''])[1];

  /* ---- Settings pane (ASM-02.2 – .5) ------------------------------------- */

  /* GLB-03: where the value came from, and a way back to it. */
  function tierBadge(key) {
    const d = TIER_DEFAULTS[key];
    if (!d) { return ''; }
    if (inherited(key)) {
      return `<span class="ase-tier">Inherited from ${d.tier}</span>`;
    }
    return `<span class="ase-tier ase-tier--over">Overridden
      <button class="ase-tier__reset" type="button" data-reset="${key}">Reset to ${d.tier}</button></span>`;
  }

  function settingsPane() {
    const d = st.draft;
    const proctored = d.proctoring !== 'off';

    return `
      <div class="lap-sec">
        <p class="lap-sec__title">Scoring</p>
        <div class="lap-grid-2">
          <div class="lap-field" data-field="passingScore">
            <label class="lap-field__label" for="asePass">Passing score</label>
            <div class="lap-field__row">
              ${unitField(`<input class="sds-field-unit__input" id="asePass" type="number" min="0" max="100" step="1"
                     value="${d.passingScore}">`, '%')}
            </div>
            ${st.errors.passingScore ? err(st.errors.passingScore) : tierBadge('passingScore')}
          </div>
          <div class="lap-field">
            <label class="lap-field__label" for="aseScoring">Scored on</label>
            ${select('aseScoring', 'attemptScoring', SCORING, d.attemptScoring)}
            <p class="lap-field__hint">Which attempt counts when there is more than one.</p>
          </div>
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Attempts</p>
        <div class="lap-field" data-field="maxAttempts">
          <label class="lap-field__label" for="aseAttempts">Maximum attempts</label>
          <div class="lap-field__row">
            ${unitField(`<input class="sds-field-unit__input" id="aseAttempts" type="number" min="0" step="1"
                   value="${d.maxAttempts}">`, d.maxAttempts === 0 ? 'unlimited' : 'attempts')}
          </div>
          <p class="lap-field__hint">Zero means unlimited.</p>
          ${tierBadge('maxAttempts')}
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Delivery</p>
        <!-- 🚩 Neither delivery field exists in schema.sql. feedback_policy says
             *what* to reveal, never *when*, so "After every question" has nowhere
             to persist. Recorded as master reference §12.19; the note below is the
             honest version for the admin rather than a spec citation. -->
        <p class="lap-sec__note">
          How the assessment is paced. The preview panel plays it back exactly as set here.
        </p>
        <div class="lap-field">
          <span class="lap-field__label">Questions per page</span>
          ${radios('questionDisplay', [
            ['one_per_page', 'One at a time', 'Back and Next between them. The proctored-exam shape.'],
            ['all_at_once', 'All on one page', 'Answer in any order, submit once.'],
          ], d.questionDisplay)}
        </div>
        <div class="lap-field">
          <span class="lap-field__label">When feedback appears</span>
          ${radios('feedbackTiming', [
            ['at_end', 'At the end', 'Nothing is revealed until they submit.'],
            ['per_question', 'After every question', 'The answer is revealed as they go.'],
          ], d.feedbackTiming)}
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Security and integrity</p>
        <div class="lap-field" data-field="timeLimitMinutes">
          <label class="lap-field__label" for="aseTime">Time limit</label>
          <div class="lap-field__row">
            ${unitField(`<input class="sds-field-unit__input" id="aseTime" type="number" min="1" step="1"
                   value="${d.timeLimitMinutes == null ? '' : d.timeLimitMinutes}" placeholder="None">`, 'minutes')}
          </div>
          ${st.errors.timeLimitMinutes
            ? err(st.errors.timeLimitMinutes)
            : '<p class="lap-field__hint">Auto-submits on expiry. Leave empty for no limit.</p>'}
        </div>

        <div class="lap-field">
          <label class="lap-field__label" for="aseProctor">Proctoring</label>
          ${select('aseProctor', 'proctoring', PROCTORING, d.proctoring)}
          ${tierBadge('proctoring')}
        </div>

        ${toggle('randomizeQuestions', 'Randomise question order',
                 'Two learners sitting side by side do not see the same order.', d.randomizeQuestions)}
        ${toggle('randomizeOptions', 'Randomise option order',
                 'Answers cannot be shared as "it is the third one".', d.randomizeOptions)}
        ${toggle('singleSession', 'Single session',
                 proctored
                   ? 'Forced on while proctoring is enabled — a proctored attempt that can be resumed in another window is not proctored.'
                   : 'The attempt has to be finished in one sitting.',
                 proctored ? 1 : d.singleSession, proctored)}
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Feedback</p>
        <div class="lap-field">
          <label class="lap-field__label" for="aseFeedback">What learners see</label>
          ${select('aseFeedback', 'feedbackPolicy', FEEDBACK, d.feedbackPolicy)}
          ${tierBadge('feedbackPolicy')}
        </div>
      </div>

      <div class="lap-sec">
        <p class="lap-sec__title">Verification</p>
        ${toggle('writeVerifiedSkill', 'Write verified proficiency on a pass',
                 'This is the differentiator — a pass writes to the HCM profile, not just to a completion record.',
                 d.writeVerifiedSkill)}
        ${toggle('isRecertExam', 'This is a recertification exam',
                 'Re-verifies a skill whose validity has lapsed, rather than granting it the first time.',
                 d.isRecertExam)}
      </div>`;
  }

  /* [SDS: Dropdown 6673-124174] — a native select is not the SDS control, so the
     trigger + list pair is used, the same as everywhere else in this build. */
  function select(id, key, options, value) {
    const current = (options.find(o => o[0] === value) || [, '—'])[1];
    return `
      <div class="folder-filter ase-select" id="${id}Dd">
        <button class="folder-filter__trigger" type="button" id="${id}"
                data-select-trigger="${key}" aria-haspopup="listbox" aria-expanded="false">
          <span class="folder-filter__value"><span class="folder-filter__label">${esc(current)}</span></span>
          <span class="folder-filter__chevron">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </button>
        <div class="folder-filter__list" role="listbox" data-select-list="${key}" hidden>
          ${options.map(([v, label]) => `
            <button class="folder-filter__option${value === v ? ' folder-filter__option--selected' : ''}"
                    type="button" data-set="${key}" data-value="${esc(v)}">
              <span class="folder-filter__option-name">${esc(label)}</span>
            </button>`).join('')}
        </div>
      </div>`;
  }

  function radios(key, options, value) {
    return `<div class="csp-radio-group">
      ${options.map(([v, label, hint]) => `
        <label class="csp-radio-row ase-radio">
          <span class="csp-radio-input${value === v ? ' is-selected' : ''}"><span class="csp-radio-dot"></span></span>
          <input type="radio" name="ase-${key}" class="sds-sr-only"
                 data-radio="${key}" data-value="${esc(v)}" ${value === v ? 'checked' : ''}>
          <span>
            <span class="csp-radio-label">${esc(label)}</span>
            ${hint ? `<span class="ase-radio__hint">${esc(hint)}</span>` : ''}
          </span>
        </label>`).join('')}
    </div>`;
  }

  /* The tier badge belongs *inside* the toggle's own field. Rendered after the
     block it describes, it reads as a label for whatever comes next — which is
     exactly what happened to Write-verified-proficiency and the recert toggle. */
  function toggle(key, label, hint, value, locked) {
    return `
      <div class="lap-field" data-field="${key}">
        <div class="lap-toggle-row">
          ${/* Switch first — the platform pattern, see `.lap-toggle-row`. */''}
          <button class="sds-toggle" role="switch" data-toggle="${key}"
                  aria-checked="${value ? 'true' : 'false'}" aria-label="${esc(label)}"
                  ${locked ? 'disabled' : ''}></button>
          <div>
            <span class="lap-field__label">${esc(label)}
              ${locked ? `<span class="lap-lock" style="margin-left:4px">${I.lock}</span>` : ''}</span>
            <p class="lap-field__hint">${esc(hint)}</p>
            ${tierBadge(key)}
          </div>
        </div>
      </div>`;
  }

  /* ---- Render ------------------------------------------------------------ */

  function render() {
    renderTabs();
    dom.body.innerHTML =
      st.tab === 'content'  ? contentPane()
      : st.tab === 'settings' ? settingsPane()
      : detailsPane();
    renderFoot();
  }

  function renderFoot() {
    const ok = Object.keys(st.errors).length === 0;
    dom.save.disabled = !ok;
    /* Publish is only offered on something not already published, and only when a
       pass could actually verify something — the same two gates ASM-01 applies. */
    const publishable = st.original.status !== 'published';
    dom.gate.hidden = !publishable;
    const why = publishBlockedReason();
    dom.publish.disabled = !!why || !ok;
    if (why) { dom.gate.setAttribute('data-tooltip', why); }
    else { dom.gate.removeAttribute('data-tooltip'); }

    if (st.savedAt) {
      dom.chip.className = 'lap-chip lap-chip--saved';
      dom.chipText.textContent = 'Changes saved';
    } else {
      dom.chip.className = 'lap-chip';
      dom.chipText.textContent = st.dirty ? 'Unsaved changes' : 'No changes yet';
    }
  }

  function publishBlockedReason() {
    if (!questions().length) { return 'Add at least one question in the survey editor first'; }
    if (!st.draft.verifiedSkills.length && st.draft.writeVerifiedSkill) {
      return 'Map at least one skill, or turn off writing verified proficiency';
    }
    return '';
  }

  /* ---- Events ------------------------------------------------------------ */

  function closeLists(except) {
    dom.body.querySelectorAll('.folder-filter__list').forEach(l => {
      if (l !== except) { l.hidden = true; l.closest('.folder-filter').classList.remove('folder-filter--open'); }
    });
  }

  function wire() {
    dom.panel.querySelector('#aseClose').addEventListener('click', requestClose);
    dom.backdrop.addEventListener('click', requestClose);
    dom.blanket.addEventListener('click', () => hideConfirm());
    dom.modal.querySelector('#aseDiscard').addEventListener('click', () => {
      /* Discard means discard: the draft is thrown away, and because every edit
         went to the working copy, the record behind the panel is untouched. */
      hideConfirm(); close();
    });
    dom.modal.querySelector('#aseConfirmSave').addEventListener('click', e => {
      hideConfirm();
      if (e.currentTarget.dataset.mode === 'save') { commit(null); }
    });

    dom.tabs.addEventListener('click', e => {
      const b = e.target.closest('[data-ase-tab]');
      if (!b) { return; }
      st.tab = b.dataset.aseTab;
      render();
    });

    dom.save.addEventListener('click', () => commit(null));
    dom.publish.addEventListener('click', () => commit('published'));

    dom.body.addEventListener('click', e => {
      /* Dropdown triggers — one open at a time. */
      const trigger = e.target.closest('[data-select-trigger], [data-level-trigger]');
      if (trigger) {
        e.stopPropagation();
        const wrap = trigger.closest('.folder-filter');
        const list = wrap.querySelector('.folder-filter__list');
        const willOpen = list.hidden;
        closeLists();
        list.hidden = !willOpen;
        wrap.classList.toggle('folder-filter--open', willOpen);
        trigger.setAttribute('aria-expanded', String(willOpen));
        return;
      }

      const set = e.target.closest('[data-set]');
      if (set) {
        st.draft[set.dataset.set] = set.dataset.value;
        /* ASM-02.4 — proctoring on forces single-session on. Applied here, not
           only shown, so the saved record cannot contradict the rule. */
        if (set.dataset.set === 'proctoring' && set.dataset.value !== 'off') {
          st.draft.singleSession = 1;
        }
        touch(); validate(); render();
        return;
      }

      const lvl = e.target.closest('[data-set-level]');
      if (lvl) {
        st.draft.verifiedSkills[+lvl.dataset.setLevel].level = +lvl.dataset.level;
        touch(); render();
        return;
      }

      const rm = e.target.closest('[data-skill-remove]');
      if (rm) {
        st.draft.verifiedSkills.splice(+rm.dataset.skillRemove, 1);
        touch(); validate(); render();
        return;
      }

      const add = e.target.closest('[data-skill-add]');
      if (add) {
        st.draft.verifiedSkills.push({ name: add.dataset.skillAdd, level: 2 });
        st.skillQuery = '';
        touch(); validate(); render();
        return;
      }

      /* The Category pick is a `change` now (`GLB-23`) — see the change
         listener below. */

      const reset = e.target.closest('[data-reset]');
      if (reset) {
        const key = reset.dataset.reset;
        st.draft[key] = TIER_DEFAULTS[key].value;
        if (key === 'proctoring') { st.draft.singleSession = st.original.singleSession; }
        touch(); validate(); render();
        return;
      }

      const tog = e.target.closest('[data-toggle]');
      if (tog && !tog.disabled) {
        const key = tog.dataset.toggle;
        st.draft[key] = st.draft[key] ? 0 : 1;
        touch(); render();
        return;
      }

      if (!e.target.closest('.folder-filter')) { closeLists(); }
    });

    /* Typing. Text fields patch state without a re-render, so the caret survives —
       the same reason DOM-93 patches rather than redraws. */
    dom.body.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'aseTitleInput') { st.draft.title = t.value; touch(); softValidate(); return; }
      if (t.id === 'aseDesc') { st.draft.description = t.value; touch(); return; }
      if (t.id === 'asePass') {
        st.draft.passingScore = t.value === '' ? '' : Number(t.value);
        touch(); softValidate(); return;
      }
      if (t.id === 'aseAttempts') { st.draft.maxAttempts = Number(t.value || 0); touch(); softValidate(); return; }
      if (t.id === 'aseTime') {
        st.draft.timeLimitMinutes = t.value === '' ? null : Number(t.value);
        touch(); softValidate(); return;
      }
      if (t.id === 'aseSkill') {
        st.skillQuery = t.value;
        /* Only the result list is redrawn, so the field keeps focus mid-search. */
        const holder = dom.body.querySelector('.ase-skills');
        if (holder) {
          const scroll = dom.body.scrollTop;
          holder.outerHTML = skillEditor();
          dom.body.scrollTop = scroll;
          const box = dom.body.querySelector('#aseSkill');
          if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
        }
        return;
      }
    });

    dom.body.addEventListener('change', e => {
      /* CATEGORY — `GLB-23` reports a pick and a freshly created category the
         same way, so one branch serves both. `render()` because the draft's
         change list and the Save gate both read from it. */
      const cat = e.target.closest('[data-ase-folder-input]');
      if (cat) {
        st.draft.folderId = cat.value || null;
        touch(); render();
        return;
      }
      const r = e.target.closest('[data-radio]');
      if (!r) { return; }
      st.draft[r.dataset.radio] = r.dataset.value;
      touch(); render();
    });

    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !dom || !dom.panel.classList.contains('is-open')) { return; }
      if (!dom.modal.hidden) { hideConfirm(); return; }
      requestClose();
    });
  }

  /* Re-render only the field that reported an error, plus the footer and the tab
     dots — a full render on every keystroke would fight the caret. */
  function softValidate() {
    const before = JSON.stringify(st.errors);
    validate();
    if (JSON.stringify(st.errors) !== before) { render(); }
    else { renderFoot(); }
  }

  /* Depth-first, so the dropdown can indent a child under its parent. Reads
     `LMSFolders` for the same reason every other consumer does: it is the live
     tree, including anything just created in the field. */
  function folderRows() {
    if (!window.LMSFolders) { return []; }
    return LMSFolders.rowsFor('');
  }

  /* `fillFolderList` deleted 2026-09-09 with the hand-rolled list it filled —
     `GLB-23` builds its own. Deleted rather than left orphaned. */


  /* ---- Save / close ------------------------------------------------------ */

  function commit(status) {
    if (!validate()) { render(); return; }
    const d = st.draft;
    const patch = {
      title: String(d.title).trim(),
      description: d.description,
      folderId: d.folderId,
      verifiedSkills: d.verifiedSkills.map(s => ({ ...s })),
      passingScore: Number(d.passingScore),
      maxAttempts: Number(d.maxAttempts),
      attemptScoring: d.attemptScoring,
      timeLimitMinutes: d.timeLimitMinutes === '' ? null : d.timeLimitMinutes,
      questionDisplay: d.questionDisplay,
      feedbackTiming: d.feedbackTiming,
      randomizeQuestions: d.randomizeQuestions,
      randomizeOptions: d.randomizeOptions,
      singleSession: d.proctoring !== 'off' ? 1 : d.singleSession,
      proctoring: d.proctoring,
      feedbackPolicy: d.feedbackPolicy,
      writeVerifiedSkill: d.writeVerifiedSkill,
      isRecertExam: d.isRecertExam,
      lastModified: new Date().toISOString().slice(0, 10),
    };
    if (status) { patch.status = status; }

    st.dirty = false;
    st.savedAt = Date.now();
    renderFoot();
    if (cfg.onSave) { cfg.onSave(st.original, patch); }
    close();
  }

  /* What actually changed, in the admin's words. Derived from original vs draft
     rather than tracked, so it cannot drift out of step with the state. */
  const CHANGE_LABELS = {
    title: 'Title', description: 'Description', folderId: 'Category',
    passingScore: 'Passing score', maxAttempts: 'Maximum attempts',
    attemptScoring: 'Scored on', timeLimitMinutes: 'Time limit',
    questionDisplay: 'Questions per page', feedbackTiming: 'When feedback appears',
    randomizeQuestions: 'Randomise question order', randomizeOptions: 'Randomise option order',
    singleSession: 'Single session', proctoring: 'Proctoring',
    feedbackPolicy: 'Feedback', writeVerifiedSkill: 'Write verified proficiency',
    isRecertExam: 'Recertification exam',
  };

  function changedList() {
    const out = [];
    Object.keys(CHANGE_LABELS).forEach(k => {
      const a = st.original[k];
      const b = st.draft[k];
      /* An empty time limit is null on the record and '' in the field — the same
         "no limit", so they must not read as a change. */
      const same = (a == null && b == null) || (a === b) || (String(a ?? '') === String(b ?? ''));
      if (!same) { out.push(CHANGE_LABELS[k]); }
    });
    const was = JSON.stringify((st.original.verifiedSkills || []).map(s => [s.name, s.level]).sort());
    const now = JSON.stringify(st.draft.verifiedSkills.map(s => [s.name, s.level]).sort());
    if (was !== now) { out.push('Skills a pass verifies'); }
    return out;
  }

  function requestClose() {
    if (st && st.dirty) { showConfirm(); return; }
    close();
  }

  function showConfirm() {
    const items = changedList();
    dom.modal.querySelector('#aseConfirmList').innerHTML =
      (items.length ? items : ['Edits on this panel']).map(t => `<li>${esc(t)}</li>`).join('');
    /* Nothing to save means nothing to offer — the dialog drops to the one honest
       route back rather than showing a Save that would fail validation. */
    const ok = Object.keys(st.errors).length === 0;
    const save = dom.modal.querySelector('#aseConfirmSave');
    save.textContent = ok ? 'Save changes' : 'Keep editing';
    save.dataset.mode = ok ? 'save' : 'keep';
    dom.modal.querySelector('#aseConfirmLead').textContent = ok
      ? 'These edits have not been saved:'
      : 'These edits cannot be saved until the highlighted fields are valid:';
    dom.blanket.hidden = false; dom.modal.hidden = false;
    dom.modal.focus();
  }
  function hideConfirm() { dom.blanket.hidden = true; dom.modal.hidden = true; }

  function close() {
    if (!dom) { return; }
    hideConfirm();
    dom.panel.classList.remove('is-open');
    dom.panel.setAttribute('aria-hidden', 'true');
    dom.backdrop.classList.remove('is-open');
    document.body.style.overflow = '';
    if (cfg.onClose) { cfg.onClose(); }
  }

  function open(options) {
    cfg = options || {};
    if (!cfg.assessment) { return; }
    if (!dom) { build(); }
    st = openState(cfg.assessment);
    validate();
    dom.title.textContent = `Edit Assessment — ${cfg.assessment.title}`;
    render();
    dom.panel.classList.add('is-open');
    dom.panel.setAttribute('aria-hidden', 'false');
    dom.backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => dom.panel.focus());
  }

  return { open, close, isOpen: () => !!dom && dom.panel.classList.contains('is-open') };
})();
