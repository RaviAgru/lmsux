/* =============================================================================
   Question bank — `QBK-01`
   -----------------------------------------------------------------------------
   Shaped to `question` in LMS Data/schema.sql, plus `question_skill` (skills),
   `question_category` (categoryId) and `question_analytics` (correctPct,
   timesPresented) folded in — the bank table shows all four and an author does
   not think of them as separate records.

   **The 36 questions already in `_assessments.seed.js` are NOT copied here.**
   They are lifted out of it at load time. That file describes each assessment
   with its questions inline, so it is already the only written copy of their
   stems, options and analytics; writing them again here would create two
   descriptions of the same 36 items that drift the moment either is edited —
   the failure the `enrolledCount` note in `_course-outlines.seed.js` used to
   warn about. So the bank reads them, tags them with a category, and derives
   `usedIn` by looking at which assessments hold them. `usedIn` can therefore
   never disagree with `ASM-01`.

   🚩 THE MODEL IS INVERTED HERE, and the schema agrees with the design rather
   than with this seed. `assessment_question` in schema.sql is a join table:
   the `question` row is the entity and an assessment REFERENCES it, exactly as
   a course references a learning object through `GLB-17`. The preview seed has
   it the other way round — questions nested inside assessments — because
   `ASM-01` was built first and its nested table reads them inline.

   The consequence is real but bounded: a question edited in the bank would not
   propagate to the assessments using it, because there is no single record to
   edit. `QBK-02` (the question editor) is the page that makes this matter, and
   it is not built. Inverting the seed means changing every `a.items[…]` read in
   `assessments.js`, `lms-assessment-player.js` and `lms-assessment-editor.js`
   to resolve a ref first — the same change `CRS-03` already went through for
   objects. Master reference §12.31.

   Bank-only questions are authored below: a bank whose every question is in use
   is not a bank, and the states that only exist outside an assessment — draft,
   retired, never-used, imported, AI-generated-and-unreviewed — have to be
   visible somewhere or the table's status and origin columns have nothing to
   show.

   Load order: AFTER _assessments.seed.js and _question-categories.seed.js.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  /* Which category a question is filed under, by the skill it measures. The bank
     needs a category per question and the assessment seed carries none, so this is
     the mapping that supplies it — see the 🚩 in _question-categories.seed.js on
     why a category and a skill are not the same thing even when they agree. */
  const CATEGORY_BY_SKILL = {
    'AML & KYC': 'qcat_aml',
    'Data Privacy & Protection': 'qcat_privacy',
    'Code of Conduct': 'qcat_conduct',
    'Incident Reporting': 'qcat_incident',
    'Information Security Awareness': 'qcat_infosec',
    'Code Review': 'qcat_codereview',
    'Test Automation': 'qcat_testing',
    'SQL & Data Querying': 'qcat_sql',
    'Cash Handling Procedures': 'qcat_cash',
    'Branch Operations': 'qcat_branch',
    'Workplace Safety': 'qcat_safety',
    'Consultative Selling': 'qcat_selling',
    'Objection Handling': 'qcat_objection',
    'Negotiation': 'qcat_selling',
    'Product Knowledge': 'qcat_selling',
    'Customer Service Excellence': 'qcat_service',
    'Coaching & Feedback': 'qcat_coaching',
  };

  /* Questions that exist only in the bank. Ids continue the q_1xxx range the
     assessment seed uses, from 1900 so the two can never collide. */
  const BANK_ONLY = [
    { id: 'q_1901', categoryId: 'qcat_aml',
      stem: 'Which THREE of the following are recognised indicators of structuring?',
      questionType: 'multi_select', difficulty: 'medium', points: 3,
      skills: ['AML & KYC'], status: 'active', origin: 'imported',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1902', categoryId: 'qcat_privacy',
      stem: 'A subject access request arrives by email from a personal address claiming to be an ex-employee. What must you confirm before releasing anything?',
      questionType: 'mcq', difficulty: 'hard', points: 2,
      skills: ['Data Privacy & Protection'], status: 'active', origin: 'manual',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1903', categoryId: 'qcat_privacy',
      stem: 'Personal data may be retained indefinitely provided it is encrypted at rest.',
      questionType: 'true_false', difficulty: 'easy', points: 1,
      skills: ['Data Privacy & Protection'], status: 'active', origin: 'imported',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1904', categoryId: 'qcat_seccode',
      stem: 'Match each vulnerability class to the control that mitigates it.',
      questionType: 'matching', difficulty: 'hard', points: 4,
      skills: ['Information Security Awareness', 'Code Review'], status: 'active', origin: 'manual',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1905', categoryId: 'qcat_safety',
      stem: 'Describe, in your own words, the point at which a near-miss becomes a reportable incident.',
      questionType: 'short_answer', difficulty: 'medium', points: 3,
      skills: ['Workplace Safety', 'Incident Reporting'], status: 'active', origin: 'manual',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1906', categoryId: 'qcat_objection',
      stem: 'The customer says "your competitor is 20% cheaper". Which response opens the value conversation without conceding on price?',
      questionType: 'mcq', difficulty: 'medium', points: 2,
      skills: ['Objection Handling', 'Consultative Selling'], status: 'active', origin: 'ai_generated',
      correctPct: null, timesPresented: 0 },
    /* Generated and never reviewed. §12.3 keeps AI scope open, so an unreviewed
       generated item must be visibly distinct from an authored one everywhere. */
    { id: 'q_1907', categoryId: 'qcat_objection',
      stem: 'Which of these is the strongest signal that a stated objection is not the real objection?',
      questionType: 'mcq', difficulty: 'hard', points: 2,
      skills: ['Objection Handling'], status: 'draft', origin: 'ai_generated',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1908', categoryId: 'qcat_coaching',
      stem: 'A direct report disputes their rating in the review conversation. What do you establish first?',
      questionType: 'scenario', difficulty: 'hard', points: 5,
      skills: ['Coaching & Feedback'], status: 'draft', origin: 'manual',
      correctPct: null, timesPresented: 0 },
    { id: 'q_1909', categoryId: 'qcat_sql',
      stem: 'Write a query returning the five branches with the highest count of overdue mandatory enrolments.',
      questionType: 'short_answer', difficulty: 'hard', points: 5,
      skills: ['SQL & Data Querying'], status: 'active', origin: 'manual',
      correctPct: null, timesPresented: 0 },
    /* Retired on evidence: 38% correct with negative discrimination is an item that
       measures whether you have seen the item, not whether you know the answer.
       `QBK-04` is where that is diagnosed; this is what the outcome looks like. */
    { id: 'q_1910', categoryId: 'qcat_cash',
      stem: 'What is the maximum till float permitted at a Tier-3 branch outside business hours?',
      questionType: 'mcq', difficulty: 'medium', points: 1,
      skills: ['Cash Handling Procedures'], status: 'retired', origin: 'imported',
      correctPct: 38, timesPresented: 641 },
    { id: 'q_1911', categoryId: 'qcat_conduct',
      stem: 'Accepting a gift under the disclosure threshold never requires disclosure.',
      questionType: 'true_false', difficulty: 'easy', points: 1,
      skills: ['Code of Conduct'], status: 'retired', origin: 'manual',
      correctPct: 91, timesPresented: 402 },
    { id: 'q_1912', categoryId: 'qcat_service',
      stem: 'Match each customer signal to the recovery action it calls for.',
      questionType: 'matching', difficulty: 'medium', points: 4,
      skills: ['Customer Service Excellence'], status: 'active', origin: 'imported',
      correctPct: null, timesPresented: 0 },
  ];

  /* ---- Lift the in-use questions out of the assessment seed --------------- */

  const assessments = window.LMS_ASSESSMENT_SEED || [];
  const lifted = [];
  const usedIn = {};      // questionId -> [{ id, title }]

  assessments.forEach(a => {
    (a.items || []).forEach(item => {
      if (item.kind !== 'question') { return; }   // a pool is a draw, not an item
      (usedIn[item.id] = usedIn[item.id] || []).push({ id: a.id, title: a.title });
      /* First assessment to hold it wins the lift; later ones only add to
         `usedIn`. A question in three assessments is still one question. */
      if (lifted.some(q => q.id === item.id)) { return; }
      const skills = item.skills || [];
      lifted.push(Object.assign({}, item, {
        kind: undefined,
        categoryId: CATEGORY_BY_SKILL[skills[0]] || 'qcat_compliance',
        /* `timesPresented` is not in the assessment seed — it carries `correctPct`
           only. Derived from the assessment's own attempt count so the two agree:
           a question is presented once per attempt of the assessment holding it. */
        timesPresented: item.correctPct == null ? 0 : (a.learnersAttempted || 0),
      }));
    });
  });

  window.LMS_QUESTIONS = lifted.concat(BANK_ONLY).map(q => Object.assign({}, q, {
    usedIn: usedIn[q.id] || [],
  }));
})();
