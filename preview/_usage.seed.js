/* =============================================================================
   Used-in graph — DERIVED FROM THE COURSE OUTLINES (owner call 2026-10-21)
   -----------------------------------------------------------------------------
   Which courses each learning object appears in.

   🚩 THIS FILE USED TO ASSERT IT, and that is what made it wrong. It carried
   fourteen hand-written rows exported from `lms.db`'s `content_usage` — a
   truthful export of a DIFFERENT dataset — while `_course-outlines.seed.js`
   described this preview's actual course structures and `object.usedInCount`
   carried a third number on each record. Three representations of one fact,
   none checkable against the others, and all three disagreed:

     · the publish dialog read THIS file and said *Not used in any course yet*
       for `obj_104`, which is what this file knew;
     · `OBJ-01`'s Used In column read `usedInCount` and said **4**;
     · the outlines held `obj_104` in no course at all.

   Owner-reported as *"why is there a mismatch in the no. of courses shown here
   and the one in the Used In column"*. The answer was that nothing had ever
   required them to agree.

   🚩 **A COURSE'S OUTLINE IS NOW THE ONLY PLACE A PLACEMENT IS WRITTEN.** This
   file walks those outlines; `OBJ-01`'s column asks the same function the
   dialog does. A derivation cannot drift from its own source, which is the
   whole reason the rows are gone rather than corrected — corrected rows would
   have been right on the day and free to rot again.

   `position` is the item's place in that course's outline, counted across
   sections, which is what lets `DOM-129` say "3rd of 5" rather than only naming
   the course.

   🚩 DERIVED LAZILY, through a getter. `_usage.seed.js` is loaded before
   `_course-outlines.seed.js` on some pages and after it on others; resolving at
   load time would have made this file's correctness depend on script order,
   which is exactly the trap `_course-demo.seed.js` and `_course-outlines.seed.js`
   both carry notes about. The first READ is always after every seed is in.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  /* Every object reference in one course's outline, in reading order — sections
     flattened, because a learner meets the items in that order whether or not a
     section wraps them, and `position` has to mean the same thing in a course
     that uses sections and one that does not. */
  function placementsIn(outline) {
    const out = [];
    (outline || []).forEach(node => {
      if (node && node.kind === 'section') {
        (node.items || []).forEach(it => { if (it && it.ref) { out.push(it.ref); } });
      } else if (node && node.ref) {
        out.push(node.ref);
      }
    });
    return out;
  }

  function derive() {
    const outlines = window.LMS_COURSE_OUTLINES || {};
    const byId = new Map((window.LMS_COURSES || []).map(c => [c.id, c]));
    const rows = [];
    Object.keys(outlines).forEach(courseId => {
      const course = byId.get(courseId);
      placementsIn(outlines[courseId]).forEach((ref, i) => {
        /* Objects only. An outline also holds assessments and ILT events, and
           this graph answers *which courses use this OBJECT* — `GLB-29` and
           `DOM-129` both key off that. */
        if (!/^obj_/.test(ref)) { return; }
        rows.push({
          objectId: ref,
          courseId: courseId,
          courseTitle: course ? course.title : courseId,
          /* The LIVE status, never a remembered one: a course archived in
             `_courses.seed.js` must not still read "published" here. */
          courseStatus: course ? (course.status || 'draft') : 'draft',
          position: i + 1,
        });
      });
    });
    return rows;
  }

  /* A getter, not a value — see the header. Recomputed on every read so a course
     edited this session (the builder writes outlines through `GLB-21`) is
     reflected without anything having to invalidate a cache. */
  Object.defineProperty(window, 'LMS_OBJECT_USAGE', {
    configurable: true,
    get: derive,
  });
})();
