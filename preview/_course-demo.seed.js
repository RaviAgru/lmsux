/* =============================================================================
   CRS-04 · the learner-side demo content (§12.78, owner call 2026-10-21)
   -----------------------------------------------------------------------------
   Six regions of the LXP course-detail prototype have NO source in a course
   record and no field an admin could fill: the star rating, the "N people in
   your team completed this" strip, Peer Reviews, the FAQ, Prerequisites and
   Related courses.

   §12.78 (2026-09-07, *"only what has a source"*) used to omit all six. The
   owner's call of 2026-10-21 reverses that for this page and only this page:
   `CRS-04` is an admin PREVIEWING what a learner will see, and a preview that
   silently drops six of its regions does not show them what they are
   publishing. So the regions render, and what fills them is this file.

   🚩 THIS IS NOT COURSE DATA AND MUST NEVER BECOME IT.
   -----------------------------------------------------------------------------
   Nothing here is written back, nothing here is editable, and no other surface
   reads it. Every region it feeds is marked `data-cdx-demo="…"` in the DOM, so
   the day a real source arrives — a ratings table, an enrolment join, an
   authored FAQ — the places to replace are one `grep` away. The same marker is
   what keeps this out of `CRS-03`: the builder has no field for any of it, and
   an admin who could edit these would reasonably expect them to publish.

   It is keyed by NOTHING — one set for every course. Per-course demo content
   would be a fixture pretending to be a database, and the first time a course
   showed a rating that differed from its neighbour's somebody would ask where
   the number came from. One obviously-shared set cannot be mistaken for a fact
   about the course you are looking at.
   ============================================================================= */
window.LMS_COURSE_DEMO = (function () {
  /* 🚩 The faces are written out rather than read from `LMS_COURSE_PEOPLE`:
     `CRS-04` does not load `_courses.seed.js` at all, so that array is
     undefined here. A seed may not depend on another seed's load order. */
  const FACES = [47, 12, 45, 33, 26].map(n => `https://i.pravatar.cc/48?img=${n}`);
  const face = i => FACES[i % FACES.length];

  return {
    /* The star rating under the title. */
    rating: { value: 4.5, count: '36 ratings' },

    /* The team strip. `extra` is what the "+N" chip shows after the four faces;
       `label` carries the whole fact for a screen reader, which is why the
       faces themselves are decorative in the markup. */
    team: {
      avatars: [face(0), face(1), face(2), face(3)],
      extra: 8,
      label: '12 people in your team completed this',
    },

    reviews: {
      average: '4.5',
      items: [
        {
          name: 'Aditi Kulkarni', role: 'Product Designer', stars: '★★★★★',
          imageUrl: face(0), date: '28 August 2026',
          text: 'The guide-building lesson alone changed how I prepare. I ran two sessions the same week and got far better answers.',
        },
        {
          name: 'Rahul Nair', role: 'Engineering Manager', stars: '★★★★☆',
          imageUrl: face(3), date: '21 August 2026',
          text: 'Useful even though I do not run these myself. The section on probing without leading is worth the time.',
        },
        {
          name: 'Sana Mirza', role: 'Operations Lead', stars: '★★★★★',
          imageUrl: face(4), date: '14 August 2026',
          text: 'Short enough to finish in a week and practical enough that I used it the day after.',
        },
      ],
    },

    faq: [
      { q: 'Do I have to finish in one sitting?',
        a: 'No. Progress is saved per lesson, so you can leave and return at any point. The card on this page always resumes where you stopped.' },
      { q: 'Is the assessment mandatory?',
        a: 'Only where the course is marked mandatory for your role. Where it is, the certificate is issued on passing rather than on finishing the lessons.' },
      { q: 'What happens if I miss the due date?',
        a: 'The course stays open and your progress is kept. It is counted as past due on your record and on your manager’s until you complete it.' },
      { q: 'Will this count towards my credits?',
        a: 'Yes, where the course carries credits. They are added to your profile when the course is completed, not when it is started.' },
    ],

    /* `thumbUrl` points at the SAME seed covers the real courses use, so a
       demo card and a real one are drawn from one set of art. */
    prerequisites: [
      { title: 'Foundations of user research', provider: 'Coursera', duration: '3h 20m', kind: 'Course', status: 'Completed',
        thumbUrl: '../src/assets/img/course-cover-infosec.svg' },
      { title: 'Research ethics and consent', provider: 'Internal', duration: '45m', kind: 'Course', status: 'Completed',
        thumbUrl: '../src/assets/img/course-cover-privacy.svg' },
      { title: 'Note-taking for qualitative studies', provider: 'Udemy', duration: '1h 10m', kind: 'Course', status: 'Completed',
        thumbUrl: '../src/assets/img/course-cover-coaching.svg' },
    ],

    related: [
      { title: 'Synthesis workshop: from notes to insight', provider: 'Darwinbox', duration: '2h 05m', kind: 'Course', status: '',
        thumbUrl: '../src/assets/img/course-cover-selling.svg' },
      { title: 'Facilitating stakeholder interviews', provider: 'Internal', duration: '1h 30m', kind: 'Course', status: 'In progress',
        thumbUrl: '../src/assets/img/course-cover-branch.svg' },
      { title: 'Writing findings people act on', provider: 'Udemy', duration: '55m', kind: 'Course', status: '',
        thumbUrl: '../src/assets/img/course-cover-aml.svg' },
    ],
  };
})();
