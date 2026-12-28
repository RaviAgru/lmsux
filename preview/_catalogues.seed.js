/* =============================================================================
   Catalogs — `CAT-01` / `CAT-02`
   -----------------------------------------------------------------------------
   REBUILT 2026-12-08 to `[CAT-PRD]` (master reference §7.8, §12.301–§12.310).
   A catalog decides which User Assignments can FIND and REQUEST its courses.
   It enrols nobody, has no status (live on creation — an `L10` exception) and
   no progress of its own.

     id            internal key
     code          Catalog ID, `CAT-00001` — one tenant sequence, minted on
                   create and on duplicate, never reused (D-19). The prefix
                   setting is deferred (§12.309), so `CAT` is fixed here.
     name          unique within the tenant, trimmed, case-insensitive
     description   learners see it under the name
     userAssignmentIds   the audience, LIVE. Empty means NOBODY sees it.
     courseIds     published courses only are offered; one that is later
                   unpublished stays listed, tagged *Unavailable to learners*
     createdBy · createdAt · updatedAt
     access        `[{ person, role }]` — *People with access* (owner call
                   2026-12-08). The PRD's **Admin visibility**: the scoped admins
                   picked per catalog, `role` one of `courses` (Manage Catalog
                   Courses), `audience` (Manage Catalog Audience) or `both`.
                   Catalog admins (Create and Manage Catalogs) reach EVERY catalog
                   and are not listed. Edited in `DOM-155` (owner call
                   2026-12-08), role per person from a dropdown.
     reach         `{ count, asOf }` — the de-duplicated headcount across the
                   audience, as the background job last calculated it. Never
                   computed in the Settings panel (D-07). Seeded here as the
                   job's output; the store's `recalcReach` stands in for the
                   job when the audience changes in the preview.

   🚩 THE AUDIENCE IS `LMS_SEGMENTS` UNDER ITS PLATFORM NAME. The seeded user
   segments ARE the platform's User Assignments (the PRD's own examples —
   *Branch Operations — India*, *All new joiners (0–90 days)* — are seed rows),
   so the catalog reads that list rather than a second one. §12.302.

   Retired with the rebuild: `visibility` (Listed / Unlisted), `hue`,
   `segments`, `LMS_CATALOGUE_VIS`, `LMS_CATALOGUE_HUES` and the per-course
   self-enrolment seed (`LMS_COURSE_ENROL_SEED`) — §12.301, §12.303, §12.305.

   A .js global, not .json: preview pages never fetch. See LMS App/README.md.
   ============================================================================= */

(function () {
  'use strict';

  /* Course ids are looked up BY TITLE against `LMS_COURSES`, the way
     `_roster.seed.js` does it — the procedural list mints `crs_N` by position. */
  const BY_NAME = {
    /* The PRD's Use Case 1, as written. */
    'New joiner essentials': {
      description: 'Everything a new starter should take in their first month. Start here.',
      ua: ['seg_002'],
      by: 'Maya Rao', created: '2026-09-14', modified: 3,
      reach: 312,
      access: [['Arun Sethi', 'courses'], ['Priya Sharma', 'audience']],
      courses: ['Operations Talent Mapping', 'Information Security Awareness 2026', 'Consultative Selling Foundations'],
    },
    /* Use Case 2's regional population. */
    'Branch operations': {
      description: 'Cash handling, floor safety and the branch opening routine.',
      ua: ['seg_001'],
      by: 'Ravi Krishnan', created: '2026-09-02', modified: 11,
      reach: 1284,
      access: [['Maya Rao', 'both'], ['Arun Sethi', 'courses'], ['Priya Sharma', 'audience'], ['Farida Qureshi', 'courses'],
               ['Arjun Mehta', 'audience'], ['Rohan Das', 'courses'], ['Helen Zhao', 'courses']],
      courses: ['Operations Talent Mapping', 'Branch Operations Certification'],
    },
    /* Two User Assignments that overlap — branch managers are people managers
       too, so the job's de-duplicated reach is below the sum (486 + 58). */
    'Leadership development': {
      description: 'Optional programmes for people who manage people.',
      ua: ['seg_003', 'seg_010'],
      by: 'Maya Rao', created: '2026-08-21', modified: 24,
      reach: 512,
      access: [['Farida Qureshi', 'courses']],
      courses: ['Manager Essentials Coaching', 'Consultative Selling Foundations'],
    },
    /* EC-23 — the audience is set but resolves to nobody right now: *0 ⚠*. */
    'Summer interns 2026': {
      description: 'Orientation for the summer intern cohort.',
      ua: ['seg_011'],
      by: 'Priya Sharma', created: '2026-10-30', modified: 1,
      reach: 0,
      access: [['Arun Sethi', 'both'], ['Maya Rao', 'audience']],
      courses: ['Information Security Awareness 2026'],
    },
    /* EC-04 — an audience but no course: live, invisible to learners, the
       Audience count muted. */
    'Pilot — AML refresh': {
      description: 'Running with the Mumbai team before it goes wider.',
      ua: ['seg_010'],
      by: 'Farida Qureshi', created: '2026-11-03', modified: 41,
      reach: 58,
      access: [['Ravi Krishnan', 'courses'], ['Maya Rao', 'audience'], ['Arun Sethi', 'courses']],
      courses: [],
    },
    /* EC-05 — no audience yet: *—* in the list, *Audience: 0* inside. */
    'Compliance 2027': {
      description: 'Next year’s mandatory set. Being assembled.',
      ua: [],
      by: 'Ravi Krishnan', created: '2026-11-28', modified: 6,
      reach: 0,
      access: [],
      courses: ['AML & KYC Certification'],
    },
  };

  const iso = d => d.toISOString();
  const daysAgo = n => { const t = new Date(); t.setDate(t.getDate() - n); return iso(t); };

  function build() {
    const courses = window.LMS_COURSES || [];
    const people = window.LMS_COURSE_PEOPLE || [];
    const who = name => people.find(x => x.name === name) || { name };
    /* An admin is an EMPLOYEE record — `DOM-155`'s picker reads the same two
       lists, so a seeded row and a picked one have the same shape. */
    const admin = n => {
      const i = (window.LMS_INSTRUCTORS || []).find(x => x.name === n);
      if (i) { return { id: i.id, name: i.name, imageUrl: i.imageUrl || null, title: i.title || '' }; }
      const e = (window.LMS_EMPLOYEES || []).find(x => x.name === n);
      if (e) { return { id: e.id, name: e.name, imageUrl: null, title: [e.role, e.department].filter(Boolean).join(' · ') }; }
      return who(n);
    };
    const idFor = title => { const hit = courses.find(c => c.title === title); return hit ? hit.id : null; };
    let n = 0;
    return Object.keys(BY_NAME).map(name => {
      const src = BY_NAME[name];
      n += 1;
      const asOf = daysAgo(0);
      return {
        id: `cat_${String(n).padStart(3, '0')}`,
        code: `CAT-${String(n).padStart(5, '0')}`,
        name,
        description: src.description,
        userAssignmentIds: src.ua.slice(),
        courseIds: src.courses.map(idFor).filter(Boolean),
        createdBy: who(src.by),
        access: (src.access || []).map(([n, role]) => ({ person: admin(n), role })),
        createdAt: src.created,
        updatedAt: daysAgo(src.modified),
        reach: { count: src.reach, asOf },
        seeded: true,
      };
    });
  }

  /* A getter so the build runs after `_courses.seed.js`, whatever the order
     the page loads the two in. */
  let built = null;
  Object.defineProperty(window, 'LMS_CATALOGUES', {
    configurable: true,
    get() { if (!built) { built = build(); } return built; },
  });

  /* The next number in the tenant's sequence after the seed (D-19). The store
     keeps its own high-water mark so a deleted catalog's number is never given
     out again (EC-47). */
  window.LMS_CATALOGUE_SEQ_START = Object.keys(BY_NAME).length;
}());
