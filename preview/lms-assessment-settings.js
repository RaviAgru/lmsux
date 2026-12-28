/* =============================================================================
   `DOM-146` · Assessment settings — the form, and the rules that write it
   -----------------------------------------------------------------------------
   Owner call 2026-09-09: *"the assessment settings panel is missing in this
   version"* — `ASM-02.C`, the single-panel builder, had no way to reach the
   settings `ASM-02.B` keeps in a drawer. Copying the form would have been a
   second copy of the owner's settings spec (§12.97 already records one), so it
   is a component, the way `DOM-145` became one for ILT the same day.

   WHAT IS HERE: the six categories the owner handed over as five tables plus
   Identification — every field, every info dot, every conditional rule — and the
   WRITES, because the conditions are the same on both sides. *"Off is unlimited"*
   is not a toggle and a number that could disagree; custom weighting clears the
   randomisation pool; Never-show-answers greys the five below it. A host that
   re-implemented those would be a host that drifts.

   WHAT IS NOT: the panel shell, the scrollspy binding and the repaint. Those are
   the host's, because only the host knows what else changes when a setting
   does — `ASM-02.B` repaints the pane behind its drawer, `ASM-02.C` repaints
   the page it is a panel over.

   Usage:
     LMSAssessmentSettings.page(state, hooks)     // → the `GLB-26` page
     LMSAssessmentSettings.write(state, ev)       // → {handled, repaint}
   `hooks`: { assessmentNo(), folderOptions(), requiresEvaluation(), questions(),
              recordId(), people(), prev(key) } — the facts the form reads that
   belong to the host's record rather than to the settings themselves, plus
   `prev`, which is `GLB-45`'s chip slot for the one control the shared `badge`
   hook cannot reach (see `weightageField`).
   🚩 `questionCount()` IS STILL ACCEPTED AND NOTHING READS IT (2026-11-05). Its
   only consumer was the Randomisation pool's *of N questions* suffix, removed by
   owner call the same day — and the hook stays rather than being torn out of two
   hosts for a field whose removal is explicitly *for now*. Delete it with the
   pool if the pool does not come back.
   ============================================================================= */

window.LMSAssessmentSettings = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The owner's vocabulary, moved here with the form it drives. */
  const SHOW_ANSWERS_WHEN = [
    ['when_passed', 'When passed'],
    ['never', 'Never'],
    ['always', 'Always'],
  ];
  const RANDOMIZE_SCOPE = [
    ['none', 'Off'],
    ['question', 'Question order'],
    ['option', 'Option order'],
    ['both', 'Both'],
  ];
  const ALLOW_REPETITIONS = [
    ['never', 'Never', 'One attempt in total. Overrides any attempt limit.'],
    ['if_not_passed', 'If not passed', 'Retry until they pass, then it locks.'],
    ['always', 'Always', 'Retakes permitted after passing — the practice-test pattern.'],
  ];
  const EARLY_EXIT = [
    ['resume', 'Resume', 'The timer keeps running and the answers stand; they return to where they left.'],
    ['restart', 'Restart', 'The attempt is discarded without consuming one.'],
  ];
  const PROCTORING = [['none', 'None'], ['ai', 'AI'], ['live', 'Live']];

  /* The three the spec names, plus whatever this record actually holds — a
     dropdown that renders "Select" over a real stored value is lying about the
     record (`asm_001` carries `monitored`; §12.71 is that enum conflict). */
  function proctoringOptions(state) {
    const known = PROCTORING.map(([v]) => v);
    return known.includes(state.proctoring) || !state.proctoring
      ? PROCTORING
      : PROCTORING.concat([[state.proctoring, `${state.proctoring} (stored)`]]);
  }

  /* WARN rather than silently produce nonsense: shuffling options breaks any
     question whose options refer to their own order. */
  function randomiseWarningHtml(state, h) {
    if (state.randomizeScope !== 'option' && state.randomizeScope !== 'both') { return ''; }
    const bad = h.questions().filter(q => (q.options || [])
      .some(o => /\ball of the above\b|\bnone of the above\b|\bboth of the above\b/i.test(o.text || '')));
    if (!bad.length) { return ''; }
    return `<p class="cb-note ab-warn">Shuffling options is unsafe here:
      ${bad.length === 1 ? 'one question refers' : `${bad.length} questions refer`} to option order
      (“all of the above”). Their answers will stop making sense once the order moves.</p>`;
  }

  /* SPACE AND REUSABILITY ARE `GLB-49`'S NOW (2026-11-10). They were two
     functions here, and the owner's call putting the same pair on an ILT event
     would have made them four. What each is and why is in that module; what
     stays here is the ASSESSMENT's share of them — which space vocabulary to
     look the record up under, what to call it in the copy, and `.ab-readonly`,
     this panel's own read-only row rather than `GLB-26`'s house one.
     🚩 `data-ab-reuse` BECAME `data-lo-reuse` with the move, and `writeChange`
     below matches the new attribute. Nothing else in the repo referenced the
     old one. */
  const loOpts = h => ({
    kind: 'assessment',
    recordId: h.recordId && h.recordId(),
    noun: 'assessment',
    listName: 'Assessments',
    readOnly: v => `<p class="ab-readonly">${esc(v)}</p>`,
  });
  const spaceField = (state, h) => (window.LMSLoIdentity ? LMSLoIdentity.space(loOpts(h)) : '');
  const reuseField = (state, h) => (window.LMSLoIdentity ? LMSLoIdentity.reuse(state, loOpts(h)) : '');

  /* EVALUATOR — `GLB-50`'s people search, one value shared by every surface that
     draws it (owner call 2026-11-06, with `[Figma EIr5CEfAzgj6zaOS1aDuWV
     45336-13379]`; the control became a component on 2026-11-10 when `ILT-02`'s
     session Instructor was specified as the same multi-select search).
     ---------------------------------------------------------------------------
     THREE THINGS THE 2026-11-06 CALL SETTLED, and they are one idea:

     · **MANY, NOT ONE.** `evaluatorIds` is an array. A paper with eight manually
       graded questions is graded by a TEAM, and the grading queue is the thing
       that fans out.
     · **ONE VALUE, N CONTROLS.** The field is drawn on every manually graded
       question as well as in the panel, on a course placement and on the
       standalone overview. They are not copies — every instance passes the SAME
       `get`/`set` below, so picking on question 4 fills the panel and question 7.
       🚩 That is a CALLER's choice, not the component's: a session's instructor
       field passes its own session's pair, so two sessions do not share a picker.
     · **THE PILL BOX, NOT THE CHIP ROW** — the design system's own multi people
       search, now `GLB-50`.

     🚩 `evaluatorId` IS STILL WRITTEN, as the first of the list. The seed, the
     player and `ASM-02.B`'s record all carry the single key, and a reader that
     has not been taught about the array must not silently see *no evaluator*.
     `evalIds()` reads the mirror back the same way, so a record saved before
     2026-11-06 opens with its evaluator in the box.

     🚩 THE DISABLED VARIANT IS THE COMPONENT'S (2026-11-10, for `ASM-02.C`'s
     standalone overview): present so the admin knows the field exists, off until
     the paper has something a person grades, with the reason on the box. */

  /* THE READER AND THE WRITER, so no caller touches the pair of keys directly.
     `evalIds` takes the array, or the legacy single, or nothing. */
  function evalIds(state) {
    if (Array.isArray(state.evaluatorIds)) { return state.evaluatorIds; }
    return state.evaluatorId ? [state.evaluatorId] : [];
  }
  function setEvalIds(state, ids) {
    const list = ids.filter((v, i) => v && ids.indexOf(v) === i);
    state.evaluatorIds = list;
    state.evaluatorId = list[0] || null;
  }

  /* `opts.scope`  — unique per instance on the page (`settings`, `placement`,
                     `overview`, `q:<id>`).
     `opts.info`   — overrides the label's tooltip. The question card passes the
                     manually-graded sentence the alert banner used to carry.
     `opts.badge`  — `false` on the repeats; see `LMSSettingsFields.field`. */
  function evaluatorField(state, h, opts) {
    const o = opts || {};
    if (!window.LMSPeopleSearch) { return ''; }
    return LMSPeopleSearch.html({
      scope: o.scope || 'settings',
      key: 'evaluatorIds',
      label: o.label || 'Evaluators',
      ids: evalIds(state),
      people: (h.people && h.people()) || [],
      badge: o.badge,
      disabled: o.disabled,
      disabledTip: o.disabledTip,
      placeholder: 'Search trainers and employees…',
      ariaLabel: 'Evaluators',
      noHit: 'No trainer or employee matches that name.',
      /* 🚩 THE LAST CLAUSE IS GONE (2026-11-13). It read *whoever is picked
         here is picked everywhere this field appears* — true, and a warning
         about the four other instances of this control that existed that
         morning. The panel's and the question cards' are removed; there is
         one field now, and a sentence telling an admin that their choice
         also applies in the places it no longer appears is worse than
         silence. The per-placement override stays, so that half survives. */
      info: o.info || 'Grade the manual answers. These are the assessment’s default evaluators — any instructor or internal employee — and a course can override them for its own placement.',
    });
  }

  /* The one `get`/`set` every evaluator instance shares — which is what makes
     them N controls over one value rather than N values. */
  const evalPair = state => ({ get: () => evalIds(state), set: ids => setEvalIds(state, ids) });

  /* ---- WEIGHTAGE (owner call 2026-11-03) -------------------------------------
     *"give another tab of weightage … weight is a dropdown per question from
     1–20 and based on this, the percentage is auto calculated. The percentage is
     basically the contribution to the assessment completion."* A question's
     `weight` is the only stored number; its PERCENTAGE is derived — `weight /
     Σweights × 100` — so the column always totals 100 and never has to be kept in
     sync. `Overall` is the sum of weights, the way the TalentLMS reference reads.
     The questions come from the host's `questions()` hook; a weight change is
     written by the host (it owns the question records), routed on `data-ab-weight`. */
  const wtOf = q => Math.max(1, Math.min(20, Math.round(+q.weight || 1)));
  const wtTotal = qs => qs.reduce((n, q) => n + wtOf(q), 0) || 1;
  const wtPct = (q, qs) => (wtOf(q) / wtTotal(qs)) * 100;
  const stemPlain = q => {
    const raw = String(q.stem || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    return raw || 'Untitled question';
  };
  /* The equal-weight percentage the Scoring reference quotes — 100 / n, the share
     each question gets when every weight matches (whatever that matching value is). */
  function weightSummary(qs) {
    if (!qs.length) { return { n: 0, same: true, per: 0, lo: 0, hi: 0 }; }
    const first = wtOf(qs[0]);
    const same = qs.every(q => wtOf(q) === first);
    const pcts = qs.map(q => wtPct(q, qs));
    return { n: qs.length, same, per: 100 / qs.length, lo: Math.min(...pcts), hi: Math.max(...pcts) };
  }
  function weightageField(state, h) {
    const F = window.LMSSettingsFields;
    const qs = (h.questions && h.questions()) || [];
    if (!qs.length) {
      return F.note('Add questions, then set how much each contributes to the result here.');
    }
    const total = wtTotal(qs);
    /* 🚩 `GLB-23`, NOT A NATIVE `<select>` (owner call 2026-11-04: *"use sds
       dropdown"*). It was the last raw `<select>` on this surface — every other
       choice in the panel (Category, Reusability, Space) is already the component,
       so one row of the form was rendering the browser's own control beside three
       SDS triggers. The weight list is also 20 rows deep inside a scrolling panel,
       which is the portalled-list case `GLB-23` exists for.

       THE HOST'S HANDLER IS UNTOUCHED: the component reports through a hidden
       `<input>` carrying `attrs`, and picking an option dispatches a bubbling
       `change` on it — so `e.target.closest('[data-ab-weight]').value` in
       `lms-assessment-authoring` reads exactly as it did off the `<select>`. The
       swap is in the markup only.

       `placeholder: false` — a weight ALWAYS has a value (1 when unset), so an
       empty first row would offer a state the field cannot be in. */
    const WEIGHTS = Array.from({ length: 20 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
    const rows = qs.map((q, i) => `
      <div class="ab-wt__row">
        <span class="ab-wt__q"><span class="ab-wt__n">${i + 1}</span><span class="ab-wt__qtext">${esc(stemPlain(q))}</span></span>
        <span class="ab-wt__pct">${wtPct(q, qs).toFixed(2)}%</span>
        <span class="ab-wt__w">
          ${window.LMSDropdown ? LMSDropdown.html({
            value: wtOf(q),
            options: WEIGHTS,
            placeholder: false,
            attrs: `data-ab-weight data-qid="${esc(q.id)}"`,
            ariaLabel: `Weight for question ${i + 1}`,
          }) : ''}
          ${/* `GLB-45`'s chip slot, where the host supplies one. Weightage is one
               of the owner's seventeen version triggers and the only one whose
               control is a ROW in a bespoke table rather than a `F.field` — the
               shared `badge` hook cannot reach it, so the host is asked by key.
               A host that passes no `prev` gets exactly the table it had. */''}
          ${(h.prev ? h.prev(`q:${q.id}:weight`) : '')}
        </span>
      </div>`).join('');
    return `
      <div class="ab-wt" data-ab-wt>
        <div class="ab-wt__head">
          <span class="ab-wt__col ab-wt__col--q">Question</span>
          <span class="ab-wt__col ab-wt__col--pct">Percentage</span>
          <span class="ab-wt__col ab-wt__col--w">Weight</span>
        </div>
        ${rows}
        <div class="ab-wt__foot"><span>Overall</span><span class="ab-wt__total">${total}</span></div>
      </div>`;
  }
  /* The one-line reference the Scoring section carries, with the jump CTA. */
  function weightageRefHtml(state, h) {
    const qs = (h.questions && h.questions()) || [];
    const s = weightSummary(qs);
    const text = !qs.length
      ? 'Weightage decides each question’s contribution — set it once there are questions.'
      : s.same
        ? `All questions carry the same weightage — ${s.per.toFixed(2)}% per question.`
        : `Questions carry custom weightage — ${s.lo.toFixed(2)}%–${s.hi.toFixed(2)}% per question.`;
    return `
      <div class="ab-wt-ref" data-cb-key="weightageRef">
        <p class="ab-wt-ref__text">${esc(text)}</p>
        <button class="cb-link-btn ab-wt-ref__cta" type="button" data-cb-subtab="weightage">Modify weightage</button>
      </div>`;
  }

  function page(state, hooks) {
    const h = hooks || {};
    const F = window.LMSSettingsFields;
    const never = state.showAnswersWhen === 'never';
    /* `noRepeats` was declared here to HIDE the attempts limit under *Never*;
       that pair left the panel on 2026-11-13 (see the Attempts section) and the
       rule moved with it — the overview card's Attempts field shows 1, disabled,
       with the reason on the box. Nothing in this render reads the flag any
       more, so it is gone rather than left as a const nobody uses. */

  const SECTIONS = [
    /* IDENTIFICATION FIRST (owner call 2026-09-09: *"move assessment ID,
       assessment code, estimated duration, category, skills and competencies
       into the settings panel under an Identification as new section on top
       before scoring"*).
       -----------------------------------------------------------------------
       WHAT STAYS ON THE PANE: name, description, instructions and type — the
       four an author writes while building the paper, and the ones the learner
       reads. What moved is the record's FILING and MEASUREMENT: its id, its
       code, how long it should take, where it sits, and what it verifies.
       `CRS-03` splits on the same line, which is why its Classification section
       holds the course's equivalents.

       The field KEYS are unchanged, so `validate()`, the error badges and the
       `data-af` handlers all keep working — this is a move, not a rebuild. */
    { key: 'identification', label: 'Identification', render: () => `
        ${/* LO CODE — read-only and system-issued, matching `OBJ-02`'s Object code
             (owner call 2026-11-03: *"make Assessment Code LO code"*, *"match LO
             code behavior"*). It was an editable free-text field; it is now the
             record's fixed identifier, the way an object's code is, and the
             separate Assessment ID above it is gone (same call) — one system code,
             not two. */''}
        ${F.field('LO code', 'code',
          `<p class="ab-readonly">${esc(state.code || 'Issued when you save')}</p>`,
          { info: 'System-issued and fixed. Quote it when raising anything about this assessment.' })}

        ${/* Estimated duration moved to Delivery (owner call 2026-11-03) — it is a
             time fact about sitting the assessment, so it sits with the time limit
             rather than with the record's filing. */''}
        ${/* CATEGORY, not Folder (owner call 2026-09-09) — the same rename
             `OBJ-02` took, for the same reason: it is the owner's word and the
             one `CRS-01` has always used for this tree. `folderId` and
             `LMS_ASSESSMENT_FOLDERS` keep their names, because this is what the
             thing is CALLED, not what it is, and renaming the data would break
             every seed and every deep link for a label change. */''}
        ${/* `GLB-23`, not `F.select`, for the ADD CATEGORY row (owner call
             2026-09-09) — the same control and the same row `CRS-03` and
             `OBJ-02` now carry, so a category can be made where a record is
             filed rather than only in a listing's tree. */''}
        ${F.field('Category', 'folderId',
          LMSDropdown.html({
            value: state.folderId || '',
            placeholder: 'No category',
            options: h.folderOptions().map(([id, label, depth]) => ({ value: id, label, depth })),
            attrs: 'data-ab-folder',
            ariaLabel: 'Category',
            create: window.LMSFolders ? {
              label: 'Add category',
              placeholder: 'Category name',
              run: name => LMSFolders.add(name, null),
              failText: 'That could not be added — the tree may be at its depth limit.',
            } : null,
          }),
          { info: 'Where this assessment sits in the repository. Filing is organisation only — it never changes who can take it.' })}

        ${/* SKILLS · COMPETENCIES REMOVED (owner call 2026-11-03: *"remove skill
             competencies field"*). 🚩 This reverses a LOCKED decision — skills are
             the moat, and an assessment's skill+level mapping is what wrote
             verified proficiency back to the employee profile on pass. Recorded in
             master reference §13 (changelog) and §12 (the writeback is now
             unsourced — where an assessment's verified skills come from is an open
             question). Do not restore without an owner call. */''}

        ${/* SPACE + REUSABILITY, ported from `OBJ-02` (owner call 2026-11-03:
             *"add Space and reusability field (same as LO)"*). Space is read-only —
             set by the space the record was created in, changed with Move to on the
             list — and reusability is `L5`'s three-mode inheritance, the same
             control the object editor carries. */''}
        ${spaceField(state, h)}
        ${reuseField(state, h)}` },
    /* 🚩 THE SCORING SECTION IS GONE (owner call 2026-11-13: *"remove scoring
       section from here since we have passmark outside itself"*), and the tab
       with it — Pass mark was the only FIELD in it.
       -------------------------------------------------------------------------
       It is the same correction as the evaluator's, one section over, and it is
       the 2026-11-12 fact row catching up with the panel: Pass percentage became
       a real field on the overview card that day, which left this one as a second
       control over one value — and a drawer copy of a field that is on the page
       is the copy an admin edits by accident, having forgotten the other exists.
       🚩 **THE WEIGHTAGE REFERENCE GOES WITH IT**, and that is the part worth
       stating because the owner did not ask for it. It was a line of prose plus
       a *Modify weightage* link INSIDE this section, added 2026-11-03 when this
       was the place an author thought about scoring. With the section gone it has
       nowhere to live — and nothing is lost: the Weightage tab is still here and
       still says it in full, and the Questions bar gained its own *Edit weightage*
       link this morning, which lands on exactly the same place from the surface
       where the questions being weighted actually are. `weightageRefHtml` is kept
       (nothing else calls it) rather than deleted, because the owner removed a
       SECTION, not that readout — if it should reappear above the weightage
       table it is one call away. */

    /* 🚩 ATTEMPTS AND DELIVERY ARE ONE SECTION (owner call 2026-11-13: *"merge
       delivery and attempts into one section"*), and the morning's three
       removals are what made the merge obvious. Attempts had been a section
       about a NUMBER — how many tries, with a toggle and a limit box — and once
       that number moved to the overview card its heading was left standing over
       two radio groups that are not about counting at all: *when may they
       retake* and *what happens if they leave mid-sitting*. Both are facts about
       TAKING the assessment, which is what Delivery already meant.
       🚩 **THE ORDER IS THE SITTING'S OWN**, because a merge forces that choice
       and source order was the only thing holding the old arrangement together:
       how long it should take → in what order it is presented → whether they may
       move about inside it → what happens if they leave → whether they may come
       back. Before, during, interrupted, after. Stacking the two radio pairs at
       the top would have left the old sections visible as a seam inside the new
       one.
       🚩 **DELIVERY IS THE NAME**: the broader of the two, already covering
       everything that stayed, and the nav row is a word rather than a phrase.
       `set-attempts` is gone as an id — nothing outside this file ever referenced
       it (checked), and the vertical nav is built from these keys. */
    { key: 'delivery', label: 'Delivery', render: () => `
        ${/* Estimated duration lives here (owner call 2026-11-03). It arrived
             *beside the time limit* — the two time facts of sitting the
             assessment, how long it SHOULD take and how long the learner GETS —
             and it is the one of the pair that stayed. It is not a duplicate of
             anything on the card: the card's Time limit is the learner's clock,
             this is a reporting estimate, and the info copy below is what keeps
             the two from being read as one number. */''}
        ${F.field('Estimated duration', 'estimatedDuration',
          F.suffix(`<input class="sds-input cb-input--narrow" type="number" min="0"
                           data-af="estimatedDuration" value="${state.estimatedDuration == null ? '' : state.estimatedDuration}"
                           placeholder="—">`, 'minutes'),
          { info: 'For effort and CPD reporting. This is how long it SHOULD take; the Time limit on the assessment card is how long the learner GETS — they are different numbers and both exist.' })}
        ${/* 🚩 THE TIME LIMIT TOGGLE AND ITS MINUTES ARE GONE (owner call
             2026-11-13: *"remove time limit also since it is there outside"*),
             which closes §12.262 and finishes the set — **all three of the
             overview card's number fields now have exactly one home.** Pass mark
             and Attempts left the panel an hour earlier on the same reasoning: a
             drawer copy of a field that is on the page is the copy an admin edits
             by accident, having forgotten the other exists.
             The card's field already carries the whole rule — empty means no
             limit, which is precisely what this toggle was off for — so the
             toggle was a second way to say *unlimited* and the minutes box a
             second way to type the same number.
             The info sentence SURVIVES, on the card's own field: *whole test,
             never per question; on expiry the attempt submits with whatever has
             been answered*. That is a fact about the product, not about the
             control, and it was the only thing here that was not a duplicate. */''}
        ${F.field('Randomise', 'randomizeScope',
          F.select('randomizeScope', RANDOMIZE_SCOPE, state.randomizeScope),
          { info: 'Shuffles the order presented. Randomising options is unsafe with any question whose options include “all of the above”.' })}
        ${randomiseWarningHtml(state, h)}
        ${/* 🚩 RANDOMISATION POOL REMOVED (owner call 2026-11-05: *"remove
             randomization pool for now"*). The exact shape Lock-until-correct and
             Proctoring took two days earlier, and the same two lines of it: the
             CONTROL is gone, the stored value is untouched. `randomizationPool`
             is still on `blank()`, still round-tripped by `toRecord`/`fromSeed`,
             still cleared by the custom-weighting rule below, and still tracked
             by `GLB-45` — so an assessment that already carries a pool keeps it,
             and the day this comes back it comes back wired. *For now* is the
             owner's phrase and this is what it costs to honour it.
             🚩 The `GLB-45` entry is DELIBERATELY LEFT IN PLACE even though it
             can no longer fire: nothing can change the value while there is no
             control, so it reports nothing — and removing it would mean
             remembering to put it back, which is how a field quietly returns
             untracked. §12.226 makes the opposite call for `points` and
             `difficulty`, which were never tracked at all; the difference is
             that this one already is.
             🚩 What goes with it: the `customWeighting` disabled state and its
             second info string, which existed only to explain this control. The
             WRITE that clears the value still runs — see `write()` — because the
             rule it enforces is about the data, not about the field. */''}
        ${F.toggle('allowQuestionNavigation', 'Allow moving between questions', '', state.allowQuestionNavigation,
          { info: 'Off is forward-only — answer and advance, no going back. On lets the learner review and revise before submitting.' })}
        ${F.field('On early exit', 'earlyExitBehavior',
          F.radioGroup('earlyExitBehavior', EARLY_EXIT, state.earlyExitBehavior, { inline: true }),
          { info: 'Matters most on a timed test, where Resume means a dropped connection costs the learner their remaining time.' })}
        ${/* 🚩 THE LIMIT TOGGLE AND ITS NUMBER ARE GONE (owner call 2026-11-13:
             *"remove number of attempts from here"*), for the reason Pass mark
             left the Scoring section the same minute: **Attempts is a field on
             the overview card** since 2026-11-12, and the card's version already
             carries the whole rule — empty means unlimited, which is exactly what
             the toggle was off for, and `allowRepetitions: 'never'` disables it
             with the reason on the box. So the toggle was a second way to say
             *unlimited* and the number a second way to type the same value, both
             in a drawer, over a field the author can see.
             What STAYS here is *Allow repetitions*, which is not the same
             question: it governs WHEN a retake is permitted (never · if not
             passed · always), and the card's number governs HOW MANY. The first
             is a rule, the second is a count, and the count's home is now the
             card. The WRITE path still forces the count to 1 when repetitions
             are set to Never, so nothing about the model changed — only where
             it is typed. */''}
        ${/* 🚩 *ALLOW REPETITIONS* MOVED TO THE OVERVIEW CARD (owner call
             2026-11-25), as a dropdown beside Pass percentage with the Attempts
             count appearing only when retakes are allowed. Kept here it would
             be a second control for the same field, in a drawer, over a card
             the author can see — the reason the count left this panel on
             2026-11-13. `ALLOW_REPETITIONS` stays for the summary labels.
        ${F.field('Allow repetitions', 'allowRepetitions',
          F.radioGroup('allowRepetitions', ALLOW_REPETITIONS, state.allowRepetitions, { inline: true }))} */''}
        ${/* Lock-until-correct and Proctoring removed here (owner call 2026-11-03:
             *"remove lock until correct setting"*, *"remove proctoring setting"*).
             The stored values are untouched — the controls are gone. */''}` },

    { key: 'result', label: 'Result display', render: () => `
        ${F.field('Show answers', 'showAnswersWhen',
          F.select('showAnswersWhen', SHOW_ANSWERS_WHEN, state.showAnswersWhen),
          { info: 'The parent control. Never greys out everything below it, because there is no answer review to configure.' })}
        ${F.toggle('showCorrectAnswers', 'Show correct answers', '', state.showCorrectAnswers,
          { disabled: never, info: 'Reveals the right answer alongside the learner’s. Turning it off while leaving labels on tells a learner they were wrong without telling them what was right — deliberate for a test that will be retaken.' })}
        ${F.toggle('showCorrectIncorrectLabels', 'Show correct / incorrect labels', '', state.showCorrectIncorrectLabels,
          { disabled: never, info: 'Marks each response right or wrong without necessarily revealing the answer.' })}
        ${/* Show score and Show stats after completion removed (owner call
             2026-11-03), and **Hide questions answered correctly** on
             2026-11-12 (*"remove this setting"*) — the third control off this
             tab and the same treatment as the other two: THE STORED VALUE
             STANDS, the control is gone. `hideQuestionsAnsweredCorrectly` is
             still defaulted in `blankState`, still written on save and still
             read back on open, so a record that has it set keeps it and nothing
             in the player changes; what has gone is the admin's way to set it.
             Removing the key would be a migration, which is not what *remove
             this setting* asks for.
             🚩 IT ALSO LEFT THE `GLB-45` DIFF LIST, which is the half that is
             easy to miss: a version diff that can report a change to something
             no surface can change would be the panel describing an edit nobody
             could have made. */''}` },

    /* 🚩 THE EVALUATION SECTION IS GONE (owner call 2026-11-13: *"remove
       evaluators from here"*), and it was this panel's ONLY field — so the tab
       goes with it rather than becoming an empty page in the side nav.
       -------------------------------------------------------------------------
       It is the second half of the same sitting's call on the question cards
       (*"remove the field from here and instead have a link button"*). Between
       them, four or five instances of one control over one value — panel,
       overview card and one per manually-graded question — become **one**: the
       field on the overview card, which is the surface an author is already on.
       The reason the panel's copy went rather than the card's is that the card
       is where the questions that NEED an evaluator are written; a drawer is the
       right home for a setting you configure once and leave, and the wrong one
       for the answer to *who grades the short answer I just added*.

       `evaluatorField` STAYS EXPORTED and is unchanged: `ASM-02.C`'s overview
       and `CRS-03`'s course placement both still draw it. What is deleted is
       this panel's instance of it, not the component. */

    /* WEIGHTAGE IS THE LAST TAB (owner call 2026-11-03: *"make this the last tab"*).
       The per-question weight table — weight is the stored 1–20, the percentage
       derived and read-only. The Scoring section links to it with *Modify
       weightage*. */
    { key: 'weightage', label: 'Question weightage', render: () => weightageField(state, h) },
  ];


    /* 🚩 NO NAV (owner call 2026-11-13: *"we dont need left navigation any more
       since the form has become smaller"*), which is the morning's removals
       arriving at the panel's shape. It was `nav: 'side'` — SDS `Tabs/Vertical`,
       `CRS-03`'s shape — and that was right for the seven sections this panel
       carried at breakfast. It has four, and the whole form now fits in roughly
       a screen and a half: a nav column of four items, 212px wide, existed to
       let a reader jump past content that is no longer long enough to need
       jumping past. **A nav is a cost paid in width, and it buys scrolling you
       do not have to do.** With the panel at `--medium` there is less width to
       spend and less scroll to save, so it goes.
       🚩 WHAT GOES WITH IT, and it is why this is one line rather than three:
       `GLB-26` already treats `nav: 'none'` as a complete shape — no nav column,
       no scrollspy binding, no end-pad (and the pad itself was deleted an hour
       ago). The sections keep their ids and their headings, so anything that
       scrolls to one — the publish summary's pencils, `focusErrorField` — still
       lands; what it cannot do any more is light a nav item, and there is none
       to light.

       `columns: 2` (owner call 2026-11-03: *"use 2 column layout wherever fits"*).
       It was one column from 2026-09-09, when the form was mostly toggles and a
       two-up layout put a toggle's switch a column away from the next field's
       label. The 2026-11-03 trim changed what this form IS — Identification and
       Scoring are now plain fields and dropdowns that pair cleanly — so it pairs
       them, and the controls that still would not (radio groups, toggle rows and
       their groups) span both columns instead; see `.cb-settings-page` two-column
       rules in the CSS. */
    return F.page(SECTIONS, state.settingsTab || 'identification', { nav: 'none', columns: 2 });
  }

  /* ---- The writes ----------------------------------------------------------
     One place, because the conditions belong to the settings and not to either
     builder. Returns what the host needs to decide: whether this event was ours,
     and whether the change needs more than the field that made it repainted. */
  const NUMERIC = { passingScore: [0, 100], attemptsAllowed: [1, 999], timeLimitMinutes: [1, 999] };

  function write(state, ev) {
    const t = ev.target;

    /* Numbers repaint through the host's caret-preserving render. The evaluator
       search is a text field on the same `[data-cb-field]` hook, but its repaint
       is the whole panel (the dropdown below it is what changed) — `repaint:
       'settings'` tells the host to rebuild the surface and put the caret back,
       the same thing `ASM-02.B`'s `renderSettingsKeepingFocus` already does. */
    /* THE EVALUATOR'S OWN HOOKS ARE `GLB-50`'S (2026-11-10) — typing, add,
       remove, clear-all and the chevron, all of them, for every instance.
       🚩 `repaint: 'all'`, NOT the instance. The value is shared, so a pick on
       question 4 has to redraw question 7 and the panel; that is the whole of
       what *common across all places* means, and a narrower repaint is how two
       controls start disagreeing about one value. The component returns the
       `scope` so the host can put the caret back in the box it was typed in —
       found by scope, never by the first match. */
    if (window.LMSPeopleSearch && (ev.type === 'input' || ev.type === 'click')) {
      const r = LMSPeopleSearch.write(ev, evalPair(state));
      if (r.handled) { return r; }
    }

    const f = t.closest && t.closest('[data-cb-field]');
    if (f && ev.type === 'input') {
      const key = f.dataset.cbField;
      /* The query is the INSTANCE's, keyed by the scope the field printed on
         itself — see `evaluatorField`. `repaint: 'settings'` is still what the
         panel's copy needs; a host drawing the field on its canvas repaints the
         canvas and puts the caret back by the same scope. */
      const range = NUMERIC[key];
      if (!range) { return { handled: false }; }
      state[key] = Math.max(range[0], Math.min(range[1], +f.value || range[0]));
      return { handled: true, repaint: 'field' };
    }
    if (ev.type !== 'click') { return { handled: false }; }

    const toggle = t.closest('[data-cb-toggle]');
    if (toggle) {
      const key = toggle.dataset.cbToggle;
      /* 🚩 THE TWO NUMBER-OWNING TOGGLES ARE DELETED WITH THE CONTROLS THEY
         SERVED (2026-11-13). `attemptsLimited` and `timeLimited` never owned a
         boolean — they owned whether a number was set at all, writing 0 or a
         default rather than a second flag that could disagree with the value.
         Both fields are typed directly on the overview card now, where *empty
         means none* is the same statement without a switch in front of it, and
         nothing in this panel emits either key. Left as a branch, the pair would
         be two writes reachable from no control — and the next person to add a
         toggle would find a precedent for a hidden mapping. The keys themselves
         are untouched on the record. */
      state[key] = !state[key];
      /* Custom weighting and a randomisation pool cannot both be on: a drawn
         subset cannot total a fixed weight. The spec says the builder blocks the
         combination, so turning weighting on clears the pool rather than leaving
         a value that silently stops applying. */
      if (key === 'customWeighting' && state.customWeighting) { state.randomizationPool = null; }
      return { handled: true, repaint: 'all' };
    }

    const opt = t.closest('[data-cb-set]');
    if (opt) {
      const key = opt.dataset.cbSet;
      /* `difficulty` belongs to a QUESTION, not to the assessment — the dropdown
         is the same component either way, so the host routes that one. */
      if (key === 'difficulty') { return { handled: false, question: opt.dataset.value }; }
      state[key] = opt.dataset.value === '' ? null : opt.dataset.value;
      return { handled: true, repaint: 'all' };
    }

    const radio = t.closest('[data-cb-radio]');
    if (radio) {
      state[radio.dataset.cbRadio] = radio.dataset.value;
      return { handled: true, repaint: 'all' };
    }
    return { handled: false };
  }

  /* The `GLB-23` dropdowns (Category, Reusability, Evaluator) report through a
     bubbling `change` on their hidden input, which carries the `data-ab-*` attr we
     gave them. The host routes that change here — one place, so both builders write
     these the same way. */
  function writeChange(state, ev) {
    const t = ev.target;
    if (!t || !t.matches) { return { handled: false }; }
    if (t.matches('[data-ab-folder]')) {
      state.folderId = t.value || null;
      return { handled: true, repaint: 'all' };
    }
    if (window.LMSLoIdentity) {
      const r = LMSLoIdentity.writeChange(state, ev);
      if (r.handled) { return r; }
    }
    /* Evaluator moved off `change`/`GLB-23` to the `.cb-typeahead` search-and-add
       (2026-11-03) — it writes through `write`'s click/input branches now. */
    return { handled: false };
  }

  /* The dropdown chrome `GLB-26`'s `select()` needs: open one list, close the
     rest. Identical on both hosts, so it is here rather than in each. */
  function toggleSelect(ev) {
    const trigger = ev.target.closest('[data-cb-select-trigger]');
    const list = trigger && document.querySelector(`[data-cb-select-list="${trigger.dataset.cbSelectTrigger}"]`);
    document.querySelectorAll('[data-cb-select-list]').forEach(l => { if (l !== list) { l.hidden = true; } });
    document.querySelectorAll('[data-cb-select-trigger]').forEach(b => {
      if (b !== trigger) { b.setAttribute('aria-expanded', 'false'); }
    });
    if (trigger && list) {
      const open = list.hidden;
      list.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      return true;
    }
    return false;
  }

  /* `evaluatorField` is exported so every surface that needs the evaluator draws
     the SAME control — the course-placement overview (owner call 2026-11-03) and,
     since 2026-11-06, each manually graded question in `DOM-147`. One component
     writing the one `state.evaluatorIds`, never a second copy. Each caller passes
     its own `scope`; see the function's header for why that is not optional.
     `evaluatorIds` / `setEvaluatorIds` are exported alongside so a host never has
     to know that the single `evaluatorId` is still mirrored underneath. */
  /* 🚩 THE VOCABULARIES ARE EXPORTED (2026-11-13, for the first-publish
     summary). `DOM-158` has to print *Randomise: Question order*, and the only
     place that maps `'question'` to those words is this module — a host that
     wrote its own map would be a second vocabulary for one set of values, which
     is the exact fault §12.125 records about the course status word appearing in
     four files. One of these lists already carries a third column (the radio
     helper text); `label()` reads position 1 and ignores the rest, so a caller
     cannot accidentally print a help string as a value. */
  const LABELS = { showAnswersWhen: SHOW_ANSWERS_WHEN, randomizeScope: RANDOMIZE_SCOPE,
                   allowRepetitions: ALLOW_REPETITIONS, earlyExitBehavior: EARLY_EXIT };
  function label(key, value) {
    const list = LABELS[key];
    if (!list) { return value == null ? '' : String(value); }
    const hit = list.find(row => row[0] === value);
    return hit ? hit[1] : 'Not set';
  }

  return { page, write, writeChange, toggleSelect, evaluatorField, evaluatorIds: evalIds, setEvaluatorIds: setEvalIds, NUMERIC, PROCTORING, label };
})();
