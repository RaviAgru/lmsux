/* =============================================================================
   Maker / checker — which records the current admin may only SUBMIT
   -----------------------------------------------------------------------------
   Owner call 2026-11-27: *"I want one flow for this button on 1 LO object, 1
   Assessment and 1 ILT and 1 course where the current user does not have
   publish option and goes through a maker/checker framework. In that case this
   CTA the button becomes - save and submit and on the summary popup, it becomes
   send for approval instead of publish. I want this only on one in each table,
   keep rest all as they are now"*.

   🚩 A SEED, NOT A PERMISSION MODEL (§12.190). There is still no model of who
   the admin is and what they may do; this names ONE record per library that
   behaves as if `LMS_ME` (Priya Sharma) may not publish it, and who approves
   it. Every other record publishes as before.

   · `obj_105` — Code Review Checklist. Already seeded as pending approval with
     Arun Sethi as its approver (`_objects.seed.js`), so the object library's
     pending card and this flow tell one story. The approver is copied from
     there, not re-invented.
   · `asm_012` — Branch Operations Recertification. (`asm_003` was the first
     pick and cannot reach its summary: it has a written answer and no
     evaluator, so the publish gate stops it first.)
   · `ilte_004` — Coaching Conversations Lab.
   · `crs_1` — Operations Talent Mapping. 🚩 No seeded course passes the
     publish gate as it stands (every one is missing its validity dates), so
     the summary opens only once those are filled; this one is missing the
     fewest.
   The approver for the last three is Arun Sethi as `LMS_COURSE_PEOPLE` lists
   him — *Head of Learning, People Team* — because the submitter is Priya
   Sharma and a maker cannot be their own checker.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';
  const ARUN_HEAD = { name: 'Arun Sethi', role: 'Head of Learning, People Team',
                      imageUrl: 'https://i.pravatar.cc/48?img=12' };
  const ARUN_OBJ = { name: 'Arun Sethi', role: 'Engineering lead',
                     imageUrl: 'https://i.pravatar.cc/48?img=12' };
  /* ---------------------------------------------------------------------------
     THE APPROVER'S QUEUE (owner call 2026-12-02: *"build a scenario for 1 LO, 1
     course, 1 assesment and ILT where when the approver lands, he sees the
     change summary popup … seed these in branch operations itself with same
     names as once seeded for save and submit scenarios with "approval" as
     suffix"*).

     The other half of the four above, turned round: `LMS_ME` (Priya Sharma) is
     the CHECKER and somebody else made the edit. Four new records, each a copy
     of its library's maker record, named with the suffix, filed in Branch
     Operations, published, and holding edits (`heldBack`) that are waiting on
     Priya. `LMSApproval.reviewOf` reads this.

     The maker is Maya Rao — *Senior manager, Branch Operations* in
     `LMS_COURSE_PEOPLE` — the person who would own edits in that folder. The
     notes are what a maker would write when submitting.

     🚩 SEEDED, NOT ROUTED: Priya's own *Save and Submit* on the maker records
     does not land here (§12.190).
     ------------------------------------------------------------------------- */
  const MAYA = { name: 'Maya Rao', role: 'Senior manager, Branch Operations',
                 imageUrl: 'https://i.pravatar.cc/48?img=45' };
  /* 🚩 AN ILT SUBMISSION SAYS WHAT WAS SENT (owner calls 2026-12-29). ILT
     publishes at the session, so `event` (the ILT's own details) and
     `sessions` (`{ id: 'first-publish' | 'changes' | 'cancel' }`) name the
     parts — the shape `LMSApproval.submit` records on the maker's side. The
     scenario pairs are listed in `_ilt.seed.js`. */
  window.LMS_APPROVAL_REVIEWS = {
    object:     { obj_110:  { by: MAYA, at: '2026-12-01T10:20:00+05:30',
                              note: 'Tightened the checklist wording after the November review. Please check the new duration.' } },
    assessment: { asm_016:  { by: MAYA, at: '2026-12-01T11:05:00+05:30',
                              note: 'Raised the pass mark to match the new branch audit standard.' } },
    ilt:        {
      /* 1 · first publish of a whole draft ILT */
      ilte_015: { by: MAYA, at: '2026-12-28T15:20:00+05:30', event: true,
                  sessions: { ilts_044: 'first-publish', ilts_045: 'first-publish', ilts_046: 'first-publish' },
                  note: 'New complaint-handling ILT for the branches, with the first three batches.' },
      /* 2, 3, 4 · a new draft session, changes to a live one, a cancellation,
         with the ILT's own details (one ILT since 2026-12-29) */
      ilte_007: { by: MAYA, at: '2026-12-28T14:40:00+05:30', event: true,
                  sessions: { ilts_030: 'cancel', ilts_031: 'changes', ilts_050: 'first-publish' },
                  note: 'Pune moves to a larger room with a debrief, and Mumbai is a new batch. Bengaluru clashes with the branch audit.' },
    },
    course:     { crs_25:   { by: MAYA, at: '2026-12-02T09:15:00+05:30',
                              note: 'Updated the description and objectives for the 2027 cycle.' } },
  };

  window.LMS_APPROVAL_RULES = {
    object:     { obj_105: ARUN_OBJ },
    assessment: { asm_012: ARUN_HEAD },
    ilt:        { ilte_004: ARUN_HEAD, ilte_012: ARUN_HEAD },
    course:     { crs_1: ARUN_HEAD },
  };
})();
