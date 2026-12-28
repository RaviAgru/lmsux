/* =============================================================================
   One demo learner — for `TPL-10`'s learner-side regions
   -----------------------------------------------------------------------------
   Owner call 2026-09-07, and it CLOSES §12.60.

   The new course-detail layout commits to three things that only a learner can
   answer: whether the course is assigned to them and when it is due, how far
   through it they are, and — on each skill card — the level they are at now
   versus the level the course takes them to ("Level 1 → Level 2"). `CRS-04` is
   an admin previewing a course before anyone enrols, so there is no learner in
   the room, which is what §12.60 was stuck on: either feed the page a profile or
   drop the from→to framing.

   The owner's call is to feed it a profile. So this is that profile: ONE seeded
   learner, used by the learner preview only. The admin's Course overview renders
   the same template WITHOUT it, because none of these regions is the admin's to
   fill — they are facts about a person, not fields on a course.

   WHAT IS NOT HERE, and deliberately (owner call 2026-09-07, "only what has a
   source"): no rating, no certificate, no "48 people from your organisation
   took this", no instructor role or "Offered by". The design draws all five and
   the course record backs none of them, so those regions are omitted rather than
   invented. Recorded as §12.78.

   🚩 No table behind any of this. `schema.sql` has no assignment, no progress and
   no per-employee skill level reachable from here — see §12.13's family of gaps.
   This file is the whole model, and it is one person.
   ============================================================================= */

window.LMS_DEMO_LEARNER = {
  id: 'emp_demo',
  name: 'Devika Kapoor',

  /* Per course. A course absent from here is one nobody assigned to them —
     which is the common case and renders no pills at all, so the layout has to
     survive it. `crs_1` is the fully-detailed course, so it carries the
     interesting state. */
  assignments: {
    crs_1: { assigned: true, dueOn: '2026-09-20' },
    crs_2: { assigned: true, dueOn: null },
  },

  /* Lessons finished, by course. Counted against the outline at render time
     rather than stored as a percentage: a percentage saved against an outline
     that has since gained a lesson is a number that quietly stops being true. */
  progress: {
    crs_1: { completedItemIds: [] },
    crs_2: { completedItemIds: [] },
  },

  /* The learner's CURRENT proficiency, by skill name. Absent means they have not
     started it — which the design renders as "Not started → Level 1", and which
     is why the from-half is a level OR a state rather than always a number.
     Keyed by name because that is what a course's `skills` array stores; ids
     would be better and are §12.13's problem, not this file's. */
  skillLevels: {
    'User interview planning': 1,
    'Question design': 1,
  },
};
