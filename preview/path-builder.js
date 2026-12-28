/* =============================================================================
   PTH-02 · Learning path builder   ·   `path-builder.js`
   -----------------------------------------------------------------------------
   Source: `[LP-PRD]` (TalM-LMS – Learning Paths, 2026-12-11) §6c — the field
   table is the spec; this file adds no field the PRD does not list.

   LAYOUT (owner call 2026-12-11: *"use a similar layout as the course builder
   but on the left, the course content had the structure and right had edit but
   here we need structure on the right so we will only have a tab on the left"*,
   and *"Rail of 3 steps, right shows step"*):

     `CRS-03`'s shell — the record bar, `.cb-grid`, a 346px rail, the pane.
     The rail is `DOM-97` in its `steps` variant: the PRD's three steps and
     nothing else. The pane shows the chosen step:

       1 Path Details        `CRS-03`'s Course Details form (name, the media
                             pair, the rich-text About) over a `.cb-settings`
                             grid for the classification fields the PRD files
                             here rather than in configuration
       2 Path Content        `DOM-33`, the timeline [Figma 887-38392]
       3 Path Configuration  `GLB-26`'s settings page — pills over one section
                             per group — the same shell as `CRS-03`'s Course
                             Configuration (owner: *"the patterns are already
                             there in the course builder's course details and
                             course configuration panels"*)

   ACTIONS: *Save as draft* and *Publish* on the bar (BR-1). Publish validates
   against `[LP-PRD]` §8 and blocks on its block rows; its warn rows are shown
   in the publish dialog and do not block.

   🚩 NO *Publish as new version / Update this version* CHOICE (PRD 6c.4,
   BR-3). It conflicts with `L13` — *no explicit create-a-new-version command,
   and no unversioned edit path the admin can choose* — which only the owner
   can reopen. Re-publishing a published path writes the next whole version;
   §12.320 holds the question.
   ============================================================================= */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const F = window.LMSSettingsFields;
  const esc = F.esc;
  const params = new URLSearchParams(location.search);

  /* ---- Reference data ------------------------------------------------------- */
  const COURSES = () => window.LMS_COURSES || [];
  const ASSESSMENTS = () => window.LMS_ASSESSMENT_SEED || [];
  const course = ref => COURSES().find(c => c.id === ref) || null;
  const assessment = ref => ASSESSMENTS().find(a => a.id === ref) || null;
  const detailsOf = ref => (window.LMS_COURSE_DETAILS || {})[ref] || {};
  const skillName = id => ((window.LMS_SKILL_TAXONOMY || []).find(s => s.id === id) || {}).name || id;
  const spaceOf = (kind, ref) => (window.LMSSpaceStore ? LMSSpaceStore.spaceOf(kind, ref) : null);

  /* `CRS-03`'s lists, the same values — a path's difficulty, template and
     chain read the way a course's do. */
  const DIFFICULTY = [['', 'Not set'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
  const LANGUAGES = ['English', 'Hindi', 'Bahasa', 'Mandarin', 'Arabic', 'Spanish', 'French'];
  const CERT_TEMPLATES = [['default', 'Global default'], ['compliance', 'Compliance'], ['completion', 'Completion']];
  const APPROVAL_CHAINS = [['manager', 'Manager'], ['manager_hod', 'Manager, then HOD'], ['global_chain', 'Use the global approval chain']];
  /* PRD 6c.2: *"Options as course assessment evaluator"*. */
  const EVALUATORS = [['instructor', 'Instructor'], ['manager', 'Manager'], ['hod', 'HOD']];
  const DELIVERY = { elearning: 'eLearning', blended: 'Blended', ilt: 'Classroom' };
  const SUBJECTIVE = ['short_answer', 'essay', 'long_answer', 'file_upload'];
  const STATUS = {
    draft: { label: 'Draft', tone: 'neutral' },
    published: { label: 'Published', tone: 'success' },
    unpublished: { label: 'Unpublished', tone: 'info' },
    archived: { label: 'Archived', tone: 'warning' },
  };

  const isSubjective = a => !!a && (a.items || []).some(i => SUBJECTIVE.includes(i.questionType));
  const latestVersion = ref => {
    const v = (window.LMS_ASSESSMENT_VERSIONS || {})[ref];
    return v && v.length ? Math.max(...v.map(x => x.no)) : 1;
  };

  function fmtDur(m) {
    const n = Math.round(Number(m) || 0);
    if (!n) { return ''; }
    if (n < 60) { return `${n} min`; }
    const h = Math.floor(n / 60);
    const r = n % 60;
    return r ? `${h}h ${r}m` : `${h} ${h === 1 ? 'hour' : 'hours'}`;
  }
  const itemMinutes = it => (it.kind === 'course'
    ? Number(detailsOf(it.ref).durationMinutes) || 0
    : Number((assessment(it.ref) || {}).timeLimitMinutes) || 0);   /* PRD: assessment = time limit or 0 */

  /* ---- The record ----------------------------------------------------------- */
  const store = window.LMSPathStore;
  const spaceParam = window.LMSSpaceStore ? LMSSpaceStore.currentId() : null;
  let rec = (params.get('id') && store.get(params.get('id'))) || store.blank(spaceParam);
  if (!rec.spaceId) { const s = spaceOf('path', rec.id); rec.spaceId = s ? s.id : (spaceParam || ''); }
  let snapshot = JSON.stringify(rec);
  const saved = () => store.exists(rec.id);
  const dirty = () => JSON.stringify(rec) !== snapshot;

  const ui = {
    step: ['details', 'content', 'config'].includes(params.get('step')) ? params.get('step') : 'details',
    showErrors: false,
    collapsed: new Set(),
    cfgSection: 'classification',
  };

  const CONFIG_KEYS = Object.keys(store.CONFIG_DEFAULTS);
  const getVal = k => (CONFIG_KEYS.includes(k) ? rec.config[k] : rec[k]);
  function setVal(k, v) { if (CONFIG_KEYS.includes(k)) { rec.config[k] = v; } else { rec[k] = v; } }

  const allItems = () => store.items(rec);
  const findItem = id => allItems().find(x => x.id === id) || null;
  const sections = () => rec.outline.filter(n => n.kind === 'section');
  const sumMinutes = () => allItems().reduce((t, it) => t + itemMinutes(it), 0);
  const itemTitle = it => (it.kind === 'course' ? (course(it.ref) || {}).title : (assessment(it.ref) || {}).title) || it.ref;

  /* Where an item lives: the list that holds it and its index there. */
  function locate(id) {
    const top = rec.outline.findIndex(n => n.id === id);
    if (top !== -1) { return { list: rec.outline, i: top, section: null }; }
    for (const s of sections()) {
      const i = (s.items || []).findIndex(x => x.id === id);
      if (i !== -1) { return { list: s.items, i, section: s }; }
    }
    return null;
  }

  /* ---- Validation — `[LP-PRD]` §8, in `GLB-58` so `PTH-01`'s Publish
     refuses what this page refuses. */
  const validate = forDraft => store.validate(rec, forDraft);

  const countBlocks = v => Object.values(v.blocks).reduce((n, s) => n + Object.keys(s).length, 0);
  const current = () => validate(false);
  const shownErr = (step, key) => (ui.showErrors ? (current().blocks[step] || {})[key] || null : null);

  /* `GLB-26`'s error hook reads whichever step is on screen. */
  F.configure({ error: key => shownErr(ui.step, key) });

  /* ---- The record bar — `GLB-15`'s builder variant -------------------------- */
  function renderNav() {
    const st = STATUS[rec.status] || STATUS.draft;
    LMSNav.builder({
      crumbs: [{ label: 'Learning Paths', href: 'learning-paths.html' },
               { label: String(rec.title || '').trim() || (saved() ? 'Untitled learning path' : 'New learning path'), badge: st }],
      tabs: [],
      actions: [
        { key: 'draft', label: 'Save as draft' },
        { key: 'publish', label: rec.status === 'published' ? 'Publish changes' : 'Publish', primary: true },
      ],
      onAction: key => { if (key === 'draft') { saveDraft(); } if (key === 'publish') { publish(); } },
    });
  }

  /* ---- The rail — `DOM-97`, `variant: 'steps'` ------------------------------ */
  const STEPS = [
    { key: 'details', label: 'Path Details' },
    { key: 'content', label: 'Path Content' },
    { key: 'config', label: 'Path Configuration' },
  ];
  function stepDone(key) {
    const v = current();
    if (key === 'details') { return !Object.keys(v.blocks.details).length; }
    if (key === 'content') { return !Object.keys(v.blocks.content).length; }
    return !Object.keys(v.blocks.config).length;
  }
  function stepState(key) {
    if (ui.showErrors && Object.keys(current().blocks[key] || {}).length) { return 'error'; }
    if (key === ui.step) { return 'current'; }
    return stepDone(key) ? 'done' : 'todo';
  }
  const rail = LMSStructurePanel.init({
    mount: 'structurePanel',
    variant: 'steps',
    steps: () => STEPS.map((s, i) => ({
      key: s.key, n: i + 1, label: s.label, select: s.key,
      state: stepState(s.key), current: s.key === ui.step,
      note: s.key === 'content' && allItems().length
        ? `<span class="spanel__step-sub">${allItems().length} ${allItems().length === 1 ? 'item' : 'items'}${
            sumMinutes() ? ` · ${esc(fmtDur(sumMinutes()))}` : ''}</span>` : '',
    })),
    onSelect: key => go(key),
  });

  function go(key) {
    ui.step = key;
    const q = new URLSearchParams(location.search);
    q.set('step', key);
    history.replaceState(null, '', `${location.pathname}?${q}`);
    render();
    $('cbPaneBody').scrollTop = 0;
  }

  /* ---- Step 1 · Path Details (6c.1) ----------------------------------------- */
  const ICON_UPLOAD = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>';
  const ICON_VIDEO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="M17 10l4-2v8l-4-2"/></svg>';
  const ICON_TRASH = LMSPathTimeline.ICON.trash;

  function thumbHtml() {
    if (rec.thumbUrl) {
      return `<div class="cb-thumb-tile cb-thumb-tile--set">
        <img class="cb-thumb-tile__img" src="${esc(rec.thumbUrl)}" alt="">
        <button class="cb-thumb-del" type="button" data-pb-act="thumb-remove" aria-label="Remove thumbnail" data-tooltip="Remove">${ICON_TRASH}</button>
      </div>`;
    }
    return `<button class="cb-thumb-tile" type="button" data-pb-act="thumb-pick">
      <span class="cb-thumb-tile__plus">${ICON_UPLOAD}</span>
      <span class="cb-thumb-tile__text">
        <span class="cb-thumb-tile__label">Add a thumbnail</span>
        <span class="cb-thumb-tile__hint">JPG, PNG or GIF up to 2 MB</span>
      </span></button>`;
  }
  function videoHtml() {
    const v = rec.previewVideo;
    return `<div class="cb-thumb-foot">${v
      ? `<div class="cb-thumb-vid__add pb-vid--set">${ICON_VIDEO}
           <span class="cb-thumb-vid__text"><span class="cb-thumb-vid__label">${esc(v.name || v.url)}</span>
           <span class="cb-thumb-vid__hint">${v.url ? 'Video link' : 'Uploaded video'}</span></span>
           <button class="cb-thumb-del" type="button" data-pb-act="video-remove" aria-label="Remove preview video" data-tooltip="Remove">${ICON_TRASH}</button></div>`
      : `<button class="cb-thumb-vid__add" type="button" data-pb-act="video-pick">${ICON_VIDEO}
           <span class="cb-thumb-vid__text"><span class="cb-thumb-vid__label">Add a preview video</span>
           <span class="cb-thumb-vid__hint">MP4 up to 20 MB</span></span></button>`}</div>`;
  }
  const labelRow = (label, info, action) => `<span class="cb-field__labelrow">
      <label class="cb-field__label">${esc(label)}${F.infoDot(info)}</label>${action || ''}</span>`;

  /* A read-only value — `CRS-03`'s Course Code cell. */
  const readonly = (label, key, value, info) => `
    <div class="cb-field" data-cb-key="${esc(key)}">
      <span class="cb-field__label">${esc(label)}${F.infoDot(info)}</span>
      <p class="cb-readonly">${value}</p>
    </div>`;

  const ddMulti = (key, values, options, placeholder, label) => LMSDropdown.html({
    multi: true, values, options, placeholder, ariaLabel: label, attrs: `data-pb-multi="${esc(key)}"`,
  });

  function renderDetails() {
    const skills = rec.skillIds.map(skillName);
    return `
      <div class="cb-view cb-view--overview cb-oform">
        ${alertHtml('details')}
        ${F.field('Path name', 'title', `
          <input class="sds-input" type="text" value="${esc(rec.title)}" maxlength="150"
                 placeholder="Name this path as learners will see it" data-cb-field="title">`,
          { required: true, info: 'What learners see on the catalog card and at the top of the path.' })}

        <div class="cb-oform__media">
          <div class="cb-field" data-cb-key="thumbUrl">
            ${labelRow('Thumbnail', 'The picture on the path card and at the top of the path page. Leave it empty to use the default path thumbnail.')}
            ${thumbHtml()}
          </div>
          <div class="cb-field" data-cb-key="previewVideo">
            ${labelRow('Preview video', 'A short trailer a learner can watch before enrolling.',
              rec.previewVideo ? '' : '<button class="cf-btn--link cb-field__action" type="button" data-pb-act="video-url">Add via URL</button>')}
            ${videoHtml()}
          </div>
        </div>

        <div class="cb-field" data-cb-key="about">
          ${labelRow('About this path', 'The long description on the path page, before a learner enrols.')}
          <div class="cb-rte">
            <div class="cb-rte__bar" role="toolbar" aria-label="Formatting">${
              [['bold', '<strong>B</strong>'], ['italic', '<em>I</em>'], ['underline', '<u>U</u>'],
               ['insertUnorderedList', '•'], ['insertOrderedList', '1.']].map(([c, g]) =>
                `<button class="cb-rte__btn" type="button" data-pb-rte="${c}" aria-label="${c}" tabindex="-1">${g}</button>`).join('')}</div>
            <div class="cb-rte__surface" contenteditable="true" role="textbox" aria-multiline="true"
                 data-placeholder="What this programme covers, and what a learner will be able to do after it."
                 data-pb-about>${rec.about || ''}</div>
          </div>
        </div>

        ${/* Classification, language and duration moved to Path Configuration
             (owner 2026-12-11: *"these should be in the configuration section"*),
             where `CRS-03` files the same fields. Skills stay here, as they sit
             outside `CRS-03`'s settings sheet too. */''}
        <div class="cb-field cb-field--wide" data-cb-key="skills">
          ${labelRow('Skills and competencies', 'Rolled up from the courses in this path. Change them on the courses.')}
          ${skills.length
            ? `<p class="pb-skills">${skills.map(s => `<span class="ptl-chip">${esc(s)}</span>`).join('')}</p>`
            : '<p class="cb-field__hint">Skills appear here when you add courses that carry them.</p>'}
        </div>
      </div>`;
  }

  /* ---- Step 2 · Path Content (6c.2) ----------------------------------------- */
  function resolve(it) {
    if (it.kind === 'course') {
      const c = course(it.ref) || {};
      const d = detailsOf(it.ref);
      return {
        title: c.title || it.ref, thumbUrl: c.thumbUrl || d.thumbUrl || '',
        duration: fmtDur(d.durationMinutes), typeLabel: `Course · ${DELIVERY[c.deliveryType] || 'eLearning'}`,
        space: (spaceOf('course', it.ref) || {}).name || '',
        skills: (d.skills || []).map(s => s.name),
      };
    }
    const a = assessment(it.ref) || {};
    return {
      title: a.title || it.ref, thumbUrl: '', version: it.version || 1,
      duration: fmtDur(a.timeLimitMinutes), typeLabel: 'Assessment',
      space: (spaceOf('assessment', it.ref) || {}).name || '',
      skills: (a.verifiedSkills || []).map(s => (typeof s === 'string' ? s : s.name)).filter(Boolean),
      newer: latestVersion(it.ref) > (it.version || 1),
    };
  }

  function evaluatorHtml(it) {
    if (it.kind !== 'assessment' || !isSubjective(assessment(it.ref))) { return ''; }
    return `<div class="pb-eval">${F.field('Evaluator', `eval:${it.id}`,
      F.select(`eval:${it.id}`, EVALUATORS, it.evaluator || null, { empty: null }),
      { required: true, info: 'This assessment has questions someone marks by hand.' })}</div>`;
  }

  function renderContent() {
    const v = current();
    const its = allItems();
    const itemErrs = {};
    if (ui.showErrors) { Object.keys(v.blocks.content).forEach(k => { if (k !== 'general') { itemErrs[k] = v.blocks.content[k]; } }); }
    const req = its.filter(x => x.required).length;
    return `
      <div class="cb-view pb-content">
        <div class="cb-view__head">
          <h2 class="cb-view__title">Path Content</h2>
          <p class="cb-view__sub">${its.length
            ? `${its.length} ${its.length === 1 ? 'item' : 'items'} · ${req} required${sumMinutes() ? ` · ${esc(fmtDur(sumMinutes()))}` : ''}`
            : 'Sections, courses and assessments, in the order learners take them'}</p>
        </div>
        ${alertHtml('content')}
        ${its.length || sections().length
          ? LMSPathTimeline.html({
              outline: rec.outline, resolve, collapsed: ui.collapsed,
              errors: itemErrs, warnings: v.warnings, evaluator: evaluatorHtml,
            })
          : LMSEmptyState.html({
              illus: 'box',
              title: 'No content yet',
              body: 'Add courses and assessments, and group them into sections if you need to.',
              action: `<button class="cf-btn cf-btn--primary" type="button" data-ptl-act="add-end" aria-haspopup="menu">
                ${LMSPathTimeline.ICON.plus} Add content</button>`,
            })}
      </div>`;
  }

  /* ---- Step 3 · Path Configuration (6c.3) ----------------------------------- */
  function pathOptions() {
    return store.all()
      .filter(p => p.id !== rec.id && (p.status === 'published' || rec.config.prereqPathIds.includes(p.id)))
      .map(p => ({ value: p.id, label: p.title }));
  }
  function requiredOptions() {
    return allItems().filter(it => it.required).map(it => ({ value: it.id, label: itemTitle(it) }));
  }

  function renderConfig() {
    const c = rec.config;
    const v = current();
    const locked = saved() || !!spaceParam;
    const spaces = (window.LMSSpaceStore ? LMSSpaceStore.all() : []).map(s => [s.id, s.name]);
    const sum = sumMinutes();
    const manual = rec.durationMinutes != null;
    const st = STATUS[rec.status] || STATUS.draft;
    /* Order follows `CRS-03`'s settings sheet: Classification · Language ·
       Duration & Validity, then the path's own sections. */
    const sections = [
      { key: 'classification', label: 'Classification', render: () => `
        ${saved() ? readonly('Path code', 'code', esc(rec.code),
            'Generated when the path is first saved, and unique to it. Reports and integrations use it.') : ''}
        ${F.field('Space', 'spaceId', F.select('spaceId', spaces, rec.spaceId, { disabled: locked }),
            { required: true, info: locked
              ? 'Set by the space this path was created in. It cannot be changed here.'
              : 'Where this path is filed. It cannot be changed here after the first save.' })}
        ${F.field('Category', 'categoryIds', ddMulti('categoryIds', rec.categoryIds,
            (window.LMS_COURSE_FOLDERS || []).map(f => ({ value: f.id, label: f.name, depth: f.depth })), 'Select', 'Category'),
            { info: 'Uses the shared course category list.' })}
        ${F.field('Difficulty level', 'difficulty', F.select('difficulty', DIFFICULTY, rec.difficulty))}
        ${readonly('Status', 'status', `<span class="course-table__status" data-tone="${st.tone}">${esc(st.label)}</span>${
            rec.heldChanges ? ' <span class="pb-held">Unpublished changes</span>' : ''}`)}
        ${readonly('Version', 'version', `v${esc(Math.max(1, rec.version))}`)}
        ${readonly('Source', 'source', esc({ manual: 'Manual', import: 'Import', integration: 'Integration' }[rec.source] || 'Manual'))}` },
      { key: 'language', label: 'Language', render: () => `
        ${F.field('Available languages', 'languages', ddMulti('languages', rec.languages,
            LANGUAGES.map(l => ({ value: l, label: l })), 'Select', 'Available languages'),
            { info: 'For information only. It does not translate anything.' })}` },
      { key: 'validity', label: 'Duration & Validity', render: () => `
        ${F.field('Estimated duration', 'durationMinutes', F.suffix(`<input class="sds-input cb-input--narrow" type="number" min="0"
              value="${esc(manual ? rec.durationMinutes : sum)}" data-cb-field="durationMinutes">`, 'minutes'),
            { info: 'Starts as the sum of the items. An assessment counts its time limit, or 0.',
              hintHtml: true,
              hint: manual
                ? `Set by you. Sum of items: ${esc(fmtDur(sum) || '0 min')} <button class="cf-btn--link" type="button" data-pb-act="duration-sum">Use sum</button>`
                : 'Sum of the items in this path' })}
        ${F.field('Path credits', 'credits', F.number('credits', rec.config.credits, { min: 0 }),
          { info: 'Awarded when the path is completed, on top of course credits.' })}
        ${F.field('Path validity', 'validFrom', F.dateRange(['validFrom', 'validTo'], [rec.config.validFrom, rec.config.validTo]),
          { info: 'Controls when the path is listed in the Catalog. Assigned learners aren\'t affected.' })}
        ${F.toggle('accessRetention', 'Access after completion', '', rec.config.accessRetention,
          { info: 'On, learners can still open the path after they complete it.' })}` },
      { key: 'enrolment', label: 'Enrolment and prerequisites', render: () => `
        ${F.field('Prerequisite paths', 'prereqPathIds',
          ddMulti('prereqPathIds', c.prereqPathIds, pathOptions(), 'Select', 'Prerequisite paths'),
          { wide: true, info: 'Learners have to complete all of these paths first. Only published paths are listed.',
            hint: v.warnings.prereqPathIds || '' })}
        ${F.group(
          F.toggle('approvalRequired', 'Requires enrolment approval', '', c.approvalRequired,
            { info: 'Self-enrolment requests wait for approval before the learner can start.' }),
          c.approvalRequired ? F.field('Approval chain', 'approvalChain',
            F.select('approvalChain', APPROVAL_CHAINS, c.approvalChain),
            { info: 'Chains come from Learning workflows. A different one here overrides the global chain for this path.',
              hintHtml: true,
              hint: c.approvalChain !== 'global_chain'
                ? 'Overridden · <button class="cf-btn--link" type="button" data-pb-act="chain-reset">Reset to global</button>' : '' }) : '')}` },
      { key: 'navigation', label: 'Navigation & Completion', render: () => `
        ${F.field('Navigation', 'navigation', F.radioGroup('navigation', [
            ['sequential', 'Sequential unlock', 'Each section and item opens when the one before it is complete.'],
            ['free', 'Free navigation', 'Learners take items in any order.']], c.navigation, { inline: true }),
          { wide: true })}
        ${F.field('Completion rule', 'completionRule', F.radioGroup('completionRule', [
            ['all', 'All required items'],
            ['percent', 'A percentage of required items'],
            ['specific', 'Specific items']], c.completionRule, { inline: true }),
          { wide: true, info: 'When the path counts as complete for a learner.' })}
        ${c.completionRule === 'percent' ? F.field('Completion threshold', 'threshold',
            F.suffix(F.number('threshold', c.threshold, { min: 1, max: 100 }), '%'),
            { info: 'The share of required items a learner has to complete.' }) : ''}
        ${c.completionRule === 'specific' ? F.field('Required items', 'requiredItemIds',
            ddMulti('requiredItemIds', c.requiredItemIds, requiredOptions(), 'Select', 'Required items'),
            { wide: true, info: 'The items a learner has to complete. Only required items are listed.' }) : ''}` },
      { key: 'certification', label: 'Certification and sharing', render: () => `
        ${F.group(
          F.toggle('certificate', 'Issue certificate on completion', '', c.certificate,
            { info: 'Uses the global default template unless you pick another one here.' }),
          c.certificate ? F.field('Certificate template', 'certTemplate', F.select('certTemplate', CERT_TEMPLATES, c.certTemplate),
            { hintHtml: true, hint: '<button class="cf-btn--link" type="button" data-pb-act="cert-preview">Preview certificate</button>' }) : '',
          c.certificate ? F.field('Certificate validity', 'certValidityMonths',
            F.suffix(`<input class="sds-input cb-input--narrow" type="number" min="1" value="${esc(c.certValidityMonths)}"
              data-cb-field="certValidityMonths" placeholder="Never expires">`, 'months'),
            { info: 'Leave it empty if the certificate never expires.' }) : '')}
        ${F.toggle('socialSharing', 'Enable social sharing', '', c.socialSharing,
          { info: 'Learners can share the completion to Vibe or LinkedIn. Shown only when sharing is on globally.' })}` },
    ];
    return `${ui.showErrors && countBlocks({ blocks: { c: v.blocks.config } }) ? `<div class="cb-view pb-config-alert">${alertHtml('config')}</div>` : ''}
      ${F.page(sections, ui.cfgSection, { nav: 'pills' })}`;
  }

  /* ---- The error alert — `CRS-03`'s consolidated banner --------------------- */
  const FIELD_LABEL = {
    title: 'Path name', spaceId: 'Space', general: 'Path content', threshold: 'Completion threshold',
    requiredItemIds: 'Required items', credits: 'Path credits', validFrom: 'Path validity', prereqPathIds: 'Prerequisite paths',
  };
  function alertHtml(step) {
    if (!ui.showErrors) { return ''; }
    const errs = current().blocks[step] || {};
    const keys = Object.keys(errs);
    if (!keys.length) { return ''; }
    return `
      <div class="sds-alert sds-alert--error" role="alert" aria-live="assertive">
        <span class="sds-alert__icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg></span>
        <div class="sds-alert__body">
          <p class="sds-alert__title">${keys.length} ${keys.length === 1 ? 'error needs' : 'errors need'} fixing to publish</p>
          <ul class="sds-alert__list">${keys.map(k => {
            const it = findItem(k);
            const label = it ? itemTitle(it) : (FIELD_LABEL[k] || k);
            return `<li><button class="sds-alert__link" type="button" data-pb-errgoto="${esc(k)}">${esc(label)} — ${esc(errs[k])}</button></li>`;
          }).join('')}</ul>
        </div>
      </div>`;
  }

  /* ---- Render --------------------------------------------------------------- */
  let unbindSpy = () => {};
  function renderPane() {
    const body = $('cbPaneBody');
    const top = body.scrollTop;
    unbindSpy();
    body.innerHTML = ui.step === 'details' ? renderDetails()
      : ui.step === 'content' ? renderContent() : renderConfig();
    if (ui.step === 'config') { unbindSpy = F.bindScrollspy(body, key => { ui.cfgSection = key; }) || (() => {}); }
    body.scrollTop = top;
    if (window.LMSTooltip && LMSTooltip.markTruncated) { LMSTooltip.markTruncated(body, '.ptl-card__title'); }
  }
  function render() { renderNav(); rail.render(); renderPane(); }

  /* ---- Saving --------------------------------------------------------------- */
  function persist() {
    const first = !saved();
    rec = store.save(rec);
    snapshot = JSON.stringify(rec);
    if (first) {
      const q = new URLSearchParams(location.search);
      q.set('id', rec.id);
      history.replaceState(null, '', `${location.pathname}?${q}`);
    }
  }

  function saveDraft() {
    if (rec.status === 'archived') { LMSToast.show('Restore this path before you edit it', { type: 'error' }); return; }
    const v = validate(true);
    if (v.blocks.details.title) {
      ui.showErrors = true; go('details');
      LMSToast.show(v.blocks.details.title === 'This is a required field' ? 'Enter a path name to save a draft' : v.blocks.details.title, { type: 'error' });
      return;
    }
    if (rec.status === 'published') { rec.heldChanges = true; }
    persist();
    render();
    LMSToast.show(rec.status === 'published' ? 'Draft saved. Learners still see the published version' : 'Draft saved', { type: 'success' });
  }

  function publish() {
    const v = current();
    if (countBlocks(v)) {
      ui.showErrors = true;
      const first = ['details', 'content', 'config'].find(s => Object.keys(v.blocks[s]).length);
      go(first);
      return;
    }
    const warns = Object.values(v.warnings);
    const again = rec.status === 'published';
    const next = again ? rec.version + 1 : Math.max(1, rec.version || 1);
    LMSConfirm.open({
      title: again ? 'Publish Changes' : 'Publish Learning Path',
      bodyHtml: `<p>${again
        ? `This publishes version ${next}. New learners get it, and in-progress learners move to it. Completed learners stay on their version.`
        : 'Learners can be assigned this path once it is published.'}</p>${
        warns.length ? `<div class="sds-alert sds-alert--warning pb-warns"><div class="sds-alert__body">
          <p class="sds-alert__title">${warns.length} ${warns.length === 1 ? 'warning' : 'warnings'}</p>
          <ul class="sds-alert__list">${warns.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div></div>` : ''}`,
      confirmLabel: 'Publish',
      onConfirm: () => {
        rec.status = 'published';
        rec.version = next;
        rec.heldChanges = false;
        ui.showErrors = false;
        persist();
        if (window.LMSAuditLog) {
          LMSAuditLog.append({ entityType: 'path', entityId: rec.id, action: 'path.published',
            summary: `Published version ${next}.` });
        }
        render();
        LMSToast.show(again ? `Version ${next} published` : 'Learning path published', { type: 'success' });
      },
    });
  }

  /* BR-1: *"leaving the builder with changes auto-saves a draft"*. A record
     with no name is not saved — it could not be found again on the list. */
  window.addEventListener('pagehide', () => {
    if (dirty() && String(rec.title || '').trim() && rec.status !== 'archived' && !validate(true).blocks.details.title) {
      if (rec.status === 'published') { rec.heldChanges = true; }
      store.save(rec);
    }
  });

  /* ---- Content edits -------------------------------------------------------- */
  function addSection(after) {
    sectionDialog(null, sec => { rec.outline.push(sec); if (after) { after(sec); } render(); });
  }

  function sectionDialog(sec, done) {
    const isNew = !sec;
    const s = sec || { kind: 'section', id: store.uid('sec'), name: '', description: '', gated: false, items: [] };
    LMSConfirm.open({
      title: isNew ? 'Add Section' : 'Edit Section',
      bodyHtml: `<div class="pb-secform" data-pb-secform>
        ${F.field('Section name', 'secName', `<input class="sds-input" type="text" maxlength="150" value="${esc(s.name)}" data-pb-sec="name" placeholder="Enter here">`, { required: true })}
        ${F.field('Description', 'secDesc', `<textarea class="sds-input sds-textarea" rows="3" data-pb-sec="description" placeholder="Enter here">${esc(s.description)}</textarea>`)}
        ${F.toggle('secGated', 'Unlock only when all previous sections are complete', '', s.gated,
          { info: 'Complete means every required item in the earlier sections is complete.' })}
      </div>`,
      confirmLabel: isNew ? 'Add section' : 'Save changes',
      beforeConfirm: () => {
        const form = document.querySelector('[data-pb-secform]');
        const name = form.querySelector('[data-pb-sec="name"]').value.trim();
        const field = form.querySelector('[data-cb-key="secName"]');
        field.querySelectorAll('.cb-field__err').forEach(e => e.remove());
        if (!name) {
          field.classList.add('has-error');
          field.insertAdjacentHTML('beforeend', '<p class="cb-field__err">This is a required field</p>');
          return false;
        }
        s.name = name;
        s.description = form.querySelector('[data-pb-sec="description"]').value.trim();
        s.gated = form.querySelector('[data-cb-toggle="secGated"]').getAttribute('aria-checked') === 'true';
        return true;
      },
      onConfirm: () => { done(s); render(); },
    });
    setTimeout(() => { const i = document.querySelector('[data-pb-sec="name"]'); if (i) { i.focus(); } }, 30);
  }

  /* Where a pick lands: the section it was asked from, or the end of the path. */
  function addItems(kind, refs, sectionId, extra) {
    const target = sectionId ? (sections().find(s => s.id === sectionId) || {}).items : rec.outline;
    if (!target) { return; }
    const have = allItems().map(x => `${x.kind}:${x.ref}`);
    let added = 0;
    refs.forEach(ref => {
      if (have.includes(`${kind}:${ref}`)) { return; }      /* §8 #11 — no duplicates */
      target.push(Object.assign({ kind, id: store.uid('itm'), ref, required: true },
        kind === 'assessment' ? { version: latestVersion(ref) } : {}, extra || {}));
      added += 1;
    });
    if (sectionId) { ui.collapsed.delete(sectionId); }
    render();
    if (added) { LMSToast.show(`${added} ${added === 1 ? 'item' : 'items'} added`, { type: 'success' }); }
  }

  function pickCourses(sectionId) {
    LMSAddToCourse.open({
      mode: 'pick', view: 'table', publishedOnly: true,
      title: 'Add courses',
      meta: 'Only published courses are listed',
      selected: [],
      exclude: allItems().filter(x => x.kind === 'course').map(x => x.ref),
      onPick: ids => addItems('course', ids, sectionId),
    });
  }
  function pickAssessments(sectionId) {
    LMSContentPicker.open({
      source: 'assessments',
      title: 'Add assessments',
      existingIds: new Set(allItems().filter(x => x.kind === 'assessment').map(x => x.ref)),
      alreadyLabel: 'Already in this path',
      onAdd: records => addItems('assessment', records.map(r => r.id), sectionId),
    });
  }

  function openAddMenu(anchor, sectionId) {
    const items = [
      { value: 'course', label: 'Course', hint: 'Published courses' },
      { value: 'assessment', label: 'Assessment', hint: 'Pinned to its current version' },
    ];
    if (!sectionId) { items.unshift({ value: 'section', label: 'Section', hint: 'Group items under a heading' }, { separator: true }); }
    LMSMenu.open(anchor, items, v => {
      if (v === 'section') { addSection(); }
      if (v === 'course') { pickCourses(sectionId); }
      if (v === 'assessment') { pickAssessments(sectionId); }
    }, { align: 'left' });
  }

  /* §8 #17 — an item named in *Required items* stays until it is taken out there. */
  function blockedBySpecific(id) {
    if (rec.config.completionRule === 'specific' && rec.config.requiredItemIds.includes(id)) {
      LMSToast.show('This item is required for completion. Remove it from Required items first.', { type: 'error' });
      return true;
    }
    return false;
  }

  function removeItem(id) {
    if (blockedBySpecific(id)) { return; }
    const at = locate(id);
    if (!at) { return; }
    at.list.splice(at.i, 1);
    render();
    LMSToast.show('Item removed', { type: 'success' });
  }

  function toggleRequired(id) {
    const it = findItem(id);
    if (!it) { return; }
    if (it.required && blockedBySpecific(id)) { return; }
    it.required = !it.required;
    render();
  }

  function moveItem(id, to) {
    const at = locate(id);
    if (!at) { return; }
    const [it] = at.list.splice(at.i, 1);
    if (to === 'up' || to === 'down') {
      at.list.splice(Math.max(0, Math.min(at.list.length, at.i + (to === 'up' ? -1 : 1))), 0, it);
    } else if (to === 'top') {
      /* Out of its section, to the top level just before the first section. */
      const firstSec = rec.outline.findIndex(n => n.kind === 'section');
      rec.outline.splice(firstSec === -1 ? rec.outline.length : firstSec, 0, it);
    } else {
      const sec = sections().find(s => s.id === to);
      if (sec) { sec.items.push(it); ui.collapsed.delete(sec.id); }
    }
    render();
  }

  function itemMenu(anchor, id) {
    const it = findItem(id);
    const at = locate(id);
    if (!it || !at) { return; }
    const moveTargets = sections().filter(s => s !== at.section).map(s => ({ value: `to:${s.id}`, label: s.name }));
    if (at.section) { moveTargets.unshift({ value: 'to:top', label: 'Out of section' }); }
    const r = resolve(it);
    const items = [];
    if (at.i > 0) { items.push({ value: 'up', label: 'Move Up' }); }
    if (at.i < at.list.length - 1) { items.push({ value: 'down', label: 'Move Down' }); }
    if (moveTargets.length) { items.push({ label: 'Move to Section', items: moveTargets }); }
    if (items.length) { items.push({ separator: true }); }
    items.push({ value: 'req', label: it.required ? 'Make Optional' : 'Make Required' });
    if (it.kind === 'assessment' && r.newer) { items.push({ value: 'newer', label: 'Update Version' }); }
    items.push({ separator: true }, { value: 'remove', label: 'Remove' });
    LMSMenu.open(anchor, items, v => {
      if (v === 'up' || v === 'down') { moveItem(id, v); }
      else if (v.indexOf('to:') === 0) { moveItem(id, v.slice(3)); }
      else if (v === 'req') { toggleRequired(id); }
      else if (v === 'newer') { useNewer(id); }
      else if (v === 'remove') { removeItem(id); }
    });
  }

  function useNewer(id) {
    const it = findItem(id);
    if (!it) { return; }
    it.version = latestVersion(it.ref);
    render();
    LMSToast.show(`Updated to version ${it.version}`, { type: 'success' });
  }

  function sectionMenu(anchor, id) {
    const i = rec.outline.findIndex(n => n.id === id);
    const sec = rec.outline[i];
    if (!sec) { return; }
    const secIdx = sections().indexOf(sec);
    const items = [{ value: 'edit', label: 'Edit Section' }];
    if (secIdx > 0) { items.push({ value: 'up', label: 'Move Up' }); }
    if (secIdx < sections().length - 1) { items.push({ value: 'down', label: 'Move Down' }); }
    items.push({ separator: true }, { value: 'remove', label: 'Remove Section' });
    LMSMenu.open(anchor, items, v => {
      if (v === 'edit') { sectionDialog(sec, () => {}); }
      if (v === 'up' || v === 'down') {
        const other = sections()[secIdx + (v === 'up' ? -1 : 1)];
        const j = rec.outline.indexOf(other);
        rec.outline[i] = other; rec.outline[j] = sec;
        render();
      }
      if (v === 'remove') {
        const n = (sec.items || []).length;
        const held = (sec.items || []).find(x => rec.config.completionRule === 'specific' && rec.config.requiredItemIds.includes(x.id));
        if (held) { blockedBySpecific(held.id); return; }
        LMSConfirm.open({
          title: 'Remove Section',
          body: n
            ? `${sec.name} and its ${n} ${n === 1 ? 'item' : 'items'} come out of this path. The courses and assessments themselves are not deleted.`
            : `${sec.name} comes out of this path.`,
          confirmLabel: 'Remove section',
          danger: true,
          onConfirm: () => { rec.outline.splice(rec.outline.indexOf(sec), 1); render(); LMSToast.show('Section removed', { type: 'success' }); },
        });
      }
    });
  }

  /* ---- Files ---------------------------------------------------------------- */
  function pickFile(accept, maxMb, kindWord, onOk) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      if (!f) { return; }
      if (f.size > maxMb * 1024 * 1024) { LMSToast.show(`File too large. Max size is ${maxMb} MB`, { type: 'error' }); return; }
      onOk(f);
    });
    inp.click();
  }

  /* ---- Events --------------------------------------------------------------- */
  const pane = $('cbPaneBody');

  pane.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-pb-about]')) { rec.about = t.innerHTML; return; }
    const key = t.dataset && t.dataset.cbField;
    if (!key) { return; }
    if (key === 'durationMinutes') { rec.durationMinutes = t.value === '' ? null : Number(t.value); return; }
    if (['threshold', 'certValidityMonths', 'credits'].includes(key)) { setVal(key, t.value === '' ? '' : Number(t.value)); return; }
    setVal(key, t.value);
    if (key === 'title') { renderNav(); }
  });
  /* 🚩 A RE-RENDER CAUSED BY A BLUR WAITS FOR THE CLICK THAT CAUSED THE BLUR.
     `change` fires on mousedown elsewhere; re-drawing the rail there replaces
     the step button between mousedown and mouseup, and the click lands on
     nothing — found in verification: typing a name and then clicking a step did
     not move. Queued until the pointer is released and its click dispatched. */
  let pointerDown = false;
  const queued = [];
  document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
  /* A multi-select pick does not re-draw the pane — that would shut `GLB-23`'s
     list mid-selection — so its errors and warnings are refreshed once the
     list has closed. */
  let panePending = false;
  document.addEventListener('pointerup', () => setTimeout(() => {
    pointerDown = false;
    queued.splice(0).forEach(fn => fn());
    if (panePending && !LMSDropdown.isOpen()) { panePending = false; renderPane(); rail.render(); }
  }, 0), true);
  const later = fn => { if (pointerDown) { queued.push(fn); } else { fn(); } };

  pane.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-pb-multi]')) {
      setVal(t.dataset.pbMulti, t.value ? t.value.split(',') : []);
      panePending = true;
      later(() => rail.render());
      return;
    }
    if (t.dataset && ['durationMinutes', 'title', 'validFrom', 'validTo'].includes(t.dataset.cbField)) {
      later(() => { if (t.dataset.cbField !== 'title' || ui.showErrors) { renderPane(); } rail.render(); });
    }
  });

  pane.addEventListener('mousedown', e => { if (e.target.closest('[data-pb-rte]')) { e.preventDefault(); } });

  pane.addEventListener('click', e => {
    const t = e.target;
    const rte = t.closest('[data-pb-rte]');
    if (rte) { document.execCommand(rte.dataset.pbRte); const s = pane.querySelector('[data-pb-about]'); if (s) { rec.about = s.innerHTML; } return; }

    /* `GLB-26`'s select — open, pick. */
    const trig = t.closest('[data-cb-select-trigger]');
    if (trig) {
      const list = pane.querySelector(`[data-cb-select-list="${trig.dataset.cbSelectTrigger}"]`);
      const open = list.hidden;
      pane.querySelectorAll('[data-cb-select-list]').forEach(l => { l.hidden = true; });
      pane.querySelectorAll('[data-cb-select-trigger]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      list.hidden = !open;
      trig.setAttribute('aria-expanded', String(open));
      return;
    }
    const opt = t.closest('[data-cb-set]');
    if (opt) {
      const key = opt.dataset.cbSet;
      const val = opt.dataset.value;
      if (key.indexOf('eval:') === 0) { const it = findItem(key.slice(5)); if (it) { it.evaluator = val || null; } }
      else { setVal(key, val); }
      renderPane(); rail.render();
      return;
    }
    const radio = t.closest('[data-cb-radio]');
    if (radio) { setVal(radio.dataset.cbRadio, radio.dataset.value); renderPane(); return; }
    const tog = t.closest('[data-cb-toggle]');
    if (tog && !tog.closest('[data-pb-secform]')) { setVal(tog.dataset.cbToggle, !getVal(tog.dataset.cbToggle)); renderPane(); return; }

    const sub = t.closest('[data-cb-subtab]');
    if (sub) { ui.cfgSection = sub.dataset.cbSubtab; F.scrollTo(pane, $(`set-${sub.dataset.cbSubtab}`)); return; }

    const errGo = t.closest('[data-pb-errgoto]');
    if (errGo) {
      const k = errGo.dataset.pbErrgoto;
      const target = pane.querySelector(`[data-cb-key="${k}"]`) || pane.querySelector(`[data-ptl-item="${k}"]`);
      if (target) { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = target.querySelector('input, button'); if (f) { f.focus({ preventScroll: true }); } }
      return;
    }

    const act = t.closest('[data-pb-act]');
    if (act) {
      const a = act.dataset.pbAct;
      if (a === 'thumb-pick') {
        pickFile('image/jpeg,image/png,image/gif', 2, 'image', f => {
          const r = new FileReader();
          r.onload = () => { rec.thumbUrl = r.result; renderPane(); };
          r.readAsDataURL(f);
        });
      }
      if (a === 'thumb-remove') { rec.thumbUrl = ''; renderPane(); }
      if (a === 'video-pick') { pickFile('video/mp4', 20, 'video', f => { rec.previewVideo = { name: f.name }; renderPane(); }); }
      if (a === 'video-remove') { rec.previewVideo = ''; renderPane(); }
      if (a === 'video-url') {
        LMSConfirm.open({
          title: 'Add Video Link',
          prompt: { label: 'Video URL', value: '', validate: v => (/^https?:\/\/\S+$/.test(v.trim()) ? '' : 'Enter a valid URL') },
          confirmLabel: 'Add link',
          onConfirm: url => { rec.previewVideo = { url }; renderPane(); },
        });
      }
      if (a === 'duration-sum') { rec.durationMinutes = null; renderPane(); }
      if (a === 'chain-reset') { rec.config.approvalChain = 'global_chain'; renderPane(); }
      if (a === 'cert-preview' && window.LMSCertPreview) {
        LMSCertPreview.open({
          template: rec.config.certTemplate, courseTitle: String(rec.title || '').trim() || 'Untitled learning path',
          code: rec.code, validityMonths: rec.config.certValidityMonths, durationMinutes: rec.durationMinutes ?? sumMinutes(),
          skills: rec.skillIds.map(id => ({ id, name: skillName(id) })),
        });
      }
      return;
    }

    /* `DOM-33`'s actions. */
    const p = t.closest('[data-ptl-act]');
    if (p) {
      const id = p.dataset.ptlId;
      switch (p.dataset.ptlAct) {
        case 'add-end': openAddMenu(p, null); break;
        case 'add-in': openAddMenu(p, id); break;
        case 'sec-toggle': if (ui.collapsed.has(id)) { ui.collapsed.delete(id); } else { ui.collapsed.add(id); } renderPane(); break;
        case 'sec-menu': sectionMenu(p, id); break;
        case 'item-menu': itemMenu(p, id); break;
        case 'item-remove': removeItem(id); break;
        case 'item-required': toggleRequired(id); break;
        case 'item-newer': useNewer(id); break;
        default: break;
      }
    }
  });

  /* The section dialog's toggle lives in `GLB-19`'s modal, outside the pane. */
  document.addEventListener('click', e => {
    const tog = e.target.closest('[data-pb-secform] [data-cb-toggle]');
    if (tog) { tog.setAttribute('aria-checked', String(tog.getAttribute('aria-checked') !== 'true')); }
    if (!e.target.closest('[data-cb-select]')) {
      pane.querySelectorAll('[data-cb-select-list]').forEach(l => { l.hidden = true; });
    }
  });

  render();
}());
