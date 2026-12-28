/* =============================================================================
   Course CHECKS — the assessments and ILT events a course contains
   -----------------------------------------------------------------------------
   `CRS-10`'s roster gained one column per check on 2026-10-01 (owner call: *"if a
   course contains an assessment that has an evaluation question, then show that
   as a column here named 'Assessment 1' with an info tooltip which calls out the
   assessment name, and the column will have the status of that assessment"*,
   then *"seed 2 assessments and 2 ILT sessions in this course to validate the
   scenario"*).

   🚩 THIS FILE IS PREVIEW-AUTHORED, AND IT EXISTS BECAUSE THE LINK DOES NOT.
   Nothing in the seed says which assessment belongs to which course.
   `_course-outlines.seed.js` holds `{ ref: 'obj_xxx' }` items and
   `_objects.seed.js` has no `assessment` or `ilt` object type at all — the two
   are separate entities with no join. The ILT side has a hint and only a hint:
   `_roster.seed.js` rows carry a `session` NAME on two courses, which is a
   per-learner booking rather than a course-level contents list.

   So this is the missing join, written for the preview and kept OUT of the
   outline seed on purpose: adding assessment and ILT items to `crs_1`'s outline
   would change what `CRS-03`, `CRS-04` and `CRS-08` render, and that is a
   content change nobody asked for. The cost is that `CRS-03`'s outline still
   shows six objects and no checks — see §12.150.

   THE SIDE EFFECT IS A FIX. `crs_1` was given all nine enrolment statuses on
   2026-10-01 while its outline had no assessment to grade and no session to
   attend, so *Pending evaluation* and *Pending attendance* described work the
   course could not produce. With these four checks it can. That incoherence is
   closed for this course; it would return for any other course given a pending
   status without checks.

   Real records, not invented ones: both assessments and both events exist in
   `_assessments.seed.js` and `_ilt.seed.js`, and both were chosen to fit a
   branch-operations induction — `crs_1`'s outline already carries Cash Handling
   SOP and a safety walkthrough.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  /* ORDER IS THE COLUMN ORDER, and the number in the header comes from it —
     *Assessment 1* is the first assessment in this list, not `asm_001`. The
     label has to be positional because an admin reading the roster has no reason
     to know an assessment's id, and the tooltip carries the name for when they
     need it. */
  window.LMS_COURSE_CHECKS = {
    crs_1: [
      { kind: 'assessment', id: 'asm_003' },   // Cash Handling Practical Assessment
      { kind: 'assessment', id: 'asm_012' },   // Branch Operations Recertification
      { kind: 'ilt',        id: 'ilte_002' },  // Branch Operations Induction
      { kind: 'ilt',        id: 'ilte_003' },  // Security Awareness Live Briefing
    ],
  };

  /* ---------------------------------------------------------------------------
     PER-LEARNER STATUS, DERIVED FROM THE ENROLMENT'S OWN STATUS.

     Written as a rule rather than as eighteen hand-typed rows, because the two
     have to agree: a learner whose course says *Pending evaluation* must have an
     assessment that is pending evaluation, or the roster contradicts itself one
     column apart. Deriving it makes that impossible by construction.

     🚩 THE DIRECTION IS BACKWARDS FROM PRODUCTION. There, the checks are the
     facts and the course status is the summary — an enrolment is *Pending
     evaluation* BECAUSE an attempt is ungraded. Here the course status is seeded
     and the checks are read off it. That is the right trade for a preview (one
     source, no drift) and the wrong shape for a build; §12.150 records it.

     Four values per check, and only three of them were named by the owner
     (*not started · in progress · pending*). **Completed is the fourth, added
     here**: a learner whose course is Completed has finished every check in it,
     and a blank cell there would read as *no data* rather than *done*.
     --------------------------------------------------------------------------- */
  const PENDING_FOR = { assessment: 'pending_evaluation', ilt: 'pending_attendance' };

  function statusesFor(row, checks) {
    const out = {};
    const st = row.status;

    checks.forEach((c, i) => {
      let v;
      /* 🚩 A WAIVED OR EXPIRED LEARNER WHO NEVER STARTED HAS PASSED NOTHING
         (2026-12-01). Waived used to read *completed* on every check, which
         was harmless while the cells said *Completed* per check and became a
         false claim the day `CRS-10` summarised them as *2/2 passed*. Excused
         is not passed. */
      if ((st === 'waived' || st === 'expired') && !row.startedAt) {
        v = 'not_started';
      } else if (st === 'completed') {
        v = 'completed';
      } else if (st === 'waived') {
        /* Started, then excused: what they reached stays done, the rest never
           started — the same shape as an expiry. */
        v = i === 0 ? 'completed' : 'not_started';
      } else if (st === 'not_started' || st === 'cancelled') {
        v = 'not_started';
      } else if (st === 'expired') {
        /* The window closed mid-course: what was done stays done, the rest never
           started. The first check is the one most likely to have been reached. */
        v = i === 0 ? 'completed' : 'not_started';
      } else if (st === 'in_progress') {
        /* Front-loaded, which is how a course is actually taken: earlier checks
           are further along than later ones. */
        v = i === 0 ? 'completed' : (i === 1 ? 'in_progress' : 'not_started');
      } else if (st === 'pending_evaluation') {
        /* The hold is an ASSESSMENT, so the ILT checks are clear. */
        v = c.kind === 'assessment' ? (i === 0 ? 'pending_evaluation' : 'completed') : 'completed';
      } else if (st === 'pending_attendance') {
        v = c.kind === 'ilt' ? (c === lastOf(checks, 'ilt') ? 'pending_attendance' : 'completed') : 'completed';
      } else if (st === 'pending_approval') {
        /* BOTH outstanding — which is the whole reason this status exists, and
           the column pair is where it finally shows its working. */
        v = c.kind === 'assessment'
          ? (i === 0 ? 'pending_evaluation' : 'completed')
          : (c === lastOf(checks, 'ilt') ? 'pending_attendance' : 'completed');
      } else {
        v = 'not_started';
      }
      out[c.id] = v;
    });
    return out;
  }

  const lastOf = (list, kind) => list.filter(c => c.kind === kind).slice(-1)[0];

  /* ---------------------------------------------------------------------------
     OVERRIDES — the rows that exist to exercise `DOM-152`'s two shapes.

     Owner call 2026-10-02: *"seed some data to execute and test this flow"*. The
     panel behaves differently at one outstanding check (open its detail straight
     away) and at more than one (list them first), so the seed has to contain
     both, and a THREE so the list is plainly a list and not a pair.

     🚩 THESE RUN THE DERIVATION THE RIGHT WAY ROUND. Everywhere else in this file
     the course status is seeded and the checks are read off it — §12.150 records
     why that is backwards. Here the CHECKS are written and the status is computed
     from them by `statusFromChecks`, which is the direction production needs. It
     is also the direction `DOM-152` itself works in: settling a check recomputes
     the status, and these rows are what that recomputation is tested against.
     --------------------------------------------------------------------------- */
  const OVERRIDES = {
    crs_1: {
      /* THREE outstanding, both kinds — the list shape, and a learner who is
         genuinely stuck behind other people's work.
         🚩 THE PENDING ILT IS `ilte_002`, AND THAT IS DELIBERATE (2026-10-04).
         `DOM-152`'s cards now offer *Take action* or *Nudge <name>* depending on
         whether the person signed in is the one who has to act — an assessment's
         owner, or a session's instructor. Every pending check in this seed
         belonged to somebody else (Arun, Rohit, H. Portman), so the *Take
         action* branch existed and was unreachable.
         `ilts_008`, the session behind `ilte_002`, is instructed by `ins_001`
         Priya Sharma — `LMS_ME`. Moving this row's outstanding ILT onto the
         session she teaches puts BOTH branches in one list: two nudges and one
         action, which is exactly the mixed case the owner described.
         🚩 It has to be a row with SEVERAL outstanding checks: at one, the panel
         opens the detail directly and the cards never render. `emp_014` keeps
         `ilte_003` for that shape, so nothing is lost. */
      emp_013: { asm_003: 'pending_evaluation', asm_012: 'pending_evaluation',
                 ilte_002: 'pending_attendance', ilte_003: 'completed' },
      /* ONE outstanding, an ILT — the direct-open shape. */
      emp_014: { asm_003: 'completed', asm_012: 'completed',
                 ilte_002: 'completed', ilte_003: 'pending_attendance' },
      /* ONE outstanding, an assessment — the same shape, the other kind, so the
         direct open is not accidentally ILT-only. */
      emp_009: { asm_003: 'pending_evaluation', asm_012: 'completed',
                 ilte_002: 'completed', ilte_003: 'completed' },
      /* TWO, one of each — the pair that produces *Pending approval*. */
      emp_002: { asm_003: 'pending_evaluation', asm_012: 'completed',
                 ilte_002: 'completed', ilte_003: 'pending_attendance' },
      /* 🚩 PENDING **AND** UNFINISHED — the row `rowPlan`'s two-entry menu was
         built for (2026-10-05), and the only shape this seed could not produce.
         Every other override here answers every check the learner owes before
         anything goes pending, so a pending check always meant *the learner is
         done and is waiting on somebody*. That is the common case and it is not
         the only one: a learner can sit on an ILT whose register has not been
         taken AND have two assessments untouched.
         Both people are then worth chasing, and they are chased about different
         things — H. Portman about `ilte_003`'s register, Niloy about the two
         assessments he has not opened. `progressOf` reads *In progress* here
         rather than *Awaiting sign-off* for the same reason.
         🚩 The pending check must belong to somebody who is NOT `LMS_ME`, or
         `rowPlan` correctly prefers *Take action* and the menu never appears.
         `ilte_003` is H. Portman's; `ilte_002` is Priya's and would not do.
         🚩 Zoya, because she is already `in_progress` on this course — an
         override is read BEFORE the status is recomputed, so putting this shape
         on a waived or completed row would quietly promote it out of the state
         it is in the seed to demonstrate. */
      /* NOT PASSED (2026-12-01) — the practical's attempts are used up, the
         rest is done. `statusFromChecks` reads this as `not_passed`. */
      emp_008: { asm_003: 'not_passed', asm_012: 'completed',
                 ilte_002: 'completed', ilte_003: 'completed' },
      emp_022: { asm_003: 'not_started', asm_012: 'not_started',
                 ilte_002: 'completed', ilte_003: 'pending_attendance' },
    },
  };

  /* The summary, from the parts. One rule, used by the seed AND by `DOM-152`
     when it settles a check — if they ever diverge the roster starts disagreeing
     with the panel that edits it. */
  function statusFromChecks(map) {
    const vals = Object.keys(map).map(k => map[k]);
    const pend = vals.filter(v => v === 'pending_evaluation' || v === 'pending_attendance');
    /* 🚩 NOTHING PENDING IS NOT THE SAME AS COMPLETE. An `absent` check is
       answered — the register is closed on that learner — but it is not a pass,
       so the course cannot report Completed. `in_progress` is the least-wrong
       word the current vocabulary has, and it is wrong in an obvious way: a
       learner who did everything and missed one session reads as still working.
       The real answer is `CRS-03`'s COMPLETION RULE (does this course require
       attendance, or is the session optional?), which nothing reads yet — §12.151. */
    /* NOT PASSED (2026-12-01) — an assessment whose attempts are all used, with
       nothing else waiting on anybody. A pending check still outranks it: the
       row is held by somebody here before it is a fail. */
    if (!pend.length && vals.includes('not_passed')) { return 'not_passed'; }
    if (!pend.length) { return vals.every(v => v === 'completed') ? 'completed' : 'in_progress'; }
    const kinds = new Set(pend);
    return kinds.size > 1 ? 'pending_approval' : [...kinds][0];
  }
  window.LMS_STATUS_FROM_CHECKS = statusFromChecks;

  /* ---------------------------------------------------------------------------
     DETAIL — what the admin reads before clearing a check.

     Rough, like the panel (owner call 2026-10-02), but REAL where real exists:
     the ILT sessions are `_ilt.seed.js` rows with their own rooms and
     instructors, so *mark attendance* names the session the learner was actually
     booked on. The assessment side has no attempt table in this preview, so an
     auto-score and the manually-graded items are written here — flagged, because
     that is the one invented part. */
  const DETAIL = {
    asm_003: {
      submittedAt: '2026-09-24T11:20:00Z', autoScorePct: 72, passMarkPct: 70,
      /* 🚩 `type` IS WHY EACH ONE IS HERE. A machine marks a multiple choice; it
         cannot mark prose or a photograph of a form, so the manually-graded set
         is exactly the `short_answer` and `file_upload` items. Naming the type on
         the card tells the admin what KIND of judgement each needs before they
         read it — the keys are `_questions.seed.js`'s own. */
      manual: [
        { type: 'short_answer', points: 5,
          stem: 'Describe the dual-control steps for an end-of-day cash room close.',
          answer: 'Two officers present, drawer counted twice, variance logged and countersigned before the room is sealed.' },
        { type: 'short_answer', points: 5,
          stem: 'A till is short ₹2,400 at close. What do you do, in order?',
          answer: 'Recount with a witness, check the day\'s overrides, raise a shortfall note the same day and inform the branch manager.' },
      ],
    },
    asm_012: {
      submittedAt: '2026-09-25T16:05:00Z', autoScorePct: 81, passMarkPct: 70,
      manual: [
        { type: 'short_answer', points: 10,
          stem: 'What has changed in the branch opening routine since the last recertification?',
          answer: 'Panic strip test moved before the cash room opens, and the queue handover is logged rather than verbal.' },
      ],
    },
    ilte_002: { sessionId: 'ilts_008' },
    ilte_003: { sessionId: 'ilts_014' },
  };
  window.LMS_CHECK_DETAIL = DETAIL;

  /* Stamped onto the roster AFTER `_roster.seed.js` has grouped it, so that file
     stays an export of `lms.db` plus the one documented `assignedBy` departure.
     Idempotent: a row that already has `checks` is left alone, so a re-run (or a
     delta row written by `CRS-11`) cannot be overwritten. */
  function stamp() {
    const roster = window.LMS_COURSE_ROSTER || {};
    Object.keys(window.LMS_COURSE_CHECKS).forEach(courseId => {
      const checks = window.LMS_COURSE_CHECKS[courseId];
      const over = OVERRIDES[courseId] || {};
      (roster[courseId] || []).forEach(row => {
        if (row.checks) { return; }
        /* 🚩 A PENDING ENROLMENT HAS NO CHECKS. It is not an enrolment yet — the
           learner has asked to be let in — so there is nothing inside it to be
           done, and stamping a row of *Not started* would make the course look
           like work they had already been given. The columns show *—*. */
        if (row.status === 'pending_enrolment') { return; }
        if (over[row.employeeId]) {
          /* Checks first, status second — see the note on `OVERRIDES`. */
          row.checks = Object.assign({}, over[row.employeeId]);
          row.status = statusFromChecks(row.checks);
          return;
        }
        row.checks = statusesFor(row, checks);
      });
    });
  }

  stamp();
}());
