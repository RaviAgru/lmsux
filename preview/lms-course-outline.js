/* =============================================================================
   GLB-36 · Course outline reader — the learner's view of what a course holds
   -----------------------------------------------------------------------------
   One resolver, three consumers: `CRS-04` (the detail page's Course content
   card), `CRS-08` (the player's outline rail and its stage) and anything else
   that has to walk a saved course the way a learner works through it.

   It exists because there were two already and both were wrong in different
   ways. `CRS-03`'s `resolve()` reads `node.itemType` and resolves assessments
   and ILT events properly, but it also merges the builder's per-placement
   overrides and returns a shape the BUILDER's rows want. `CRS-04`'s private
   `resolve(ref)` knew only objects and seeded assessments, so a course built
   with an ILT event, or with an assessment created in the builder, rendered
   "Content unavailable" on the learner's own page. A third copy inside the
   player would have made it three.

   WHAT IT RESOLVES AGAINST, in the order a reference is tried:

     object      `GLB-17` LMSObjectStore    (store, then seed)
     assessment  `GLB-21` LMSAssessmentStore(store, then seed)
     ilt         `LMS_ILT_EVENTS` + its sessions — an event, not one batch

   A reference that resolves to nothing is returned as a `missing` lesson rather
   than dropped: a course that points at something deleted should say so on the
   learner's page too, not quietly render a shorter course.

   SECTIONS AND LOOSE ITEMS. The outline is two levels — sections holding items,
   plus items sitting loose at the root — and the learner reads one sequence. So
   `lessons` is the flat, ordered sequence (what the player steps through) and
   `sections` is the same lessons grouped (what both pages draw). Loose items
   become one untitled group rather than being hidden, because a hidden lesson
   under-reports the course.

   Usage:
     const read = LMSCourseOutline.read(outline);
     read.lessons   // [{ id, title, itemType, typeLabel, durationMinutes, … }]
     read.sections  // [{ title, description, lessons: […] }]
     LMSCourseOutline.totalMinutes(read.lessons);
   ============================================================================= */

window.LMSCourseOutline = (function () {
  'use strict';

  /* ---- Resolution --------------------------------------------------------- */

  function object(ref) {
    const rec = window.LMSObjectStore && LMSObjectStore.get(ref);
    if (rec) { return rec; }
    return (window.LMS_OBJECT_SEED || []).find(o => o.id === ref) || null;
  }

  function assessment(ref) {
    if (window.LMSAssessmentStore) {
      const a = LMSAssessmentStore.get(ref);
      if (a) { return a; }
    }
    return (window.LMS_ASSESSMENT_SEED || []).find(a => a.id === ref) || null;
  }

  /* ---- ILT, from either of the two shapes that exist ----------------------
     The SEED is flat — a session carries `startAt`/`endAt`/`roomId`/`delivery`
     directly, because it predates the slot level. `DOM-145`'s record is B6's:
     an event holds sessions and a session holds SLOTS. A course can hold both,
     because an event borrowed from the module is a reference into the seed and
     one created in the builder keeps a B6 record on its node.

     Normalised here into what a LEARNER page needs — a sitting, its time, where
     it is and who runs it — rather than either storage shape. That is this
     module's job; it is not a third copy of `LMSIltBuilder.fromSeed`, which
     migrates one shape into the other for EDITING. */

  const roomName = id => ((window.LMS_ROOMS || []).find(r => r.id === id) || {}).name || '';
  const personName = id => ((window.LMS_INSTRUCTORS || []).find(i => i.id === id) || {}).name || '';

  function sittingsFromSeed(ev) {
    return (window.LMS_ILT_SESSIONS || [])
      .filter(s => s.eventId === ev.id && s.status !== 'cancelled' && s.status !== 'draft')
      .map(s => ({
        id: s.id,
        name: s.title || '',
        start: s.startAt || null,
        end: s.endAt || null,
        online: s.delivery === 'online',
        where: s.delivery === 'online' ? 'Online session' : roomName(s.roomId),
        instructors: (s.instructorIds || []).map(personName).filter(Boolean),
        seats: s.capacityMax || null,
        more: 0,
      }));
  }

  function sittingsFromRecord(rec) {
    return (rec.sessions || [])
      .filter(s => !s.cancelled)
      .map(s => {
        const slots = (s.slots || []).filter(sl => sl.start);
        const first = slots[0] || (s.slots || [])[0] || {};
        return {
          id: s.id,
          name: s.name || '',
          start: first.start || null,
          end: first.end || null,
          online: first.modality === 'online',
          where: first.modality === 'online' ? 'Online session' : roomName(first.venueRef),
          instructors: (s.instructorIds || []).map(personName).filter(Boolean),
          seats: s.capacity || null,
          /* A batch that meets more than once is ONE thing to register for, so
             it stays one row and says how many more sittings it has. */
          more: Math.max(0, slots.length - 1),
        };
      });
  }

  function iltEvent(ref) {
    const ev = (window.LMS_ILT_EVENTS || []).find(e => e.id === ref);
    if (!ev) { return null; }
    return { event: ev, sittings: sittingsFromSeed(ev) };
  }

  /* An ILT event has no duration of its own — its SITTINGS do. The first fully
     scheduled one answers "how long is this", which is what the row is asking. */
  function iltMinutes(sittings) {
    const s = (sittings || []).find(x => x.start && x.end);
    return s ? Math.round((new Date(s.end) - new Date(s.start)) / 60000) : null;
  }

  const typeLabelOf = o => (window.LMSLoPreview
    ? (LMSLoPreview.TYPE_LABEL[o.objectType] || o.objectType || 'Object')
    : (o.objectType || 'Object'));

  /**
   * One outline node → one lesson. `node` is the raw node: `{ ref, itemType }`,
   * or a record the builder created this session that has not been stored yet.
   */
  function lessonOf(node, index) {
    const ref = node.ref || node.id;
    /* `itemType` is `course_item.item_type`'s own vocabulary and it decides which
       repository the reference resolves against. Absent means object, which is
       what every outline written before assessments and ILTs could be added
       carries. */
    const kind = node.itemType || 'object';
    const base = { seq: index, id: ref, ref, itemType: kind, missing: false, pending: !!node.pending };

    /* CREATED IN THE BUILDER AND NOT PUBLISHED YET.
       -----------------------------------------------------------------------
       A pending node has NO `ref` and carries its whole record inline — the
       object's fields on the node itself, an assessment's under `asmRecord`, an
       event's under `iltRecord`. `CRS-03` commits them to the libraries on
       publish; until then the node IS the record, so resolving its id against a
       store would find nothing and the learner would be shown
       "Content unavailable" for content the admin is looking at. */
    if (node.pending || !node.ref) {
      if (kind === 'assessment') { return pendingAssessment(base, node); }
      if (kind === 'ilt') { return pendingIlt(base, node); }
      return Object.assign(base, {
        title: node.title || 'Untitled',
        typeLabel: typeLabelOf(node),
        objectType: node.objectType,
        durationMinutes: node.durationMinutes || null,
        descriptionHtml: node.descriptionHtml || '',
        skills: node.skills || [],
        object: node,
        record: node,
      });
    }

    if (kind === 'assessment') {
      const a = assessment(ref);
      if (!a) { return miss(base, 'Assessment', 'This assessment is no longer in the library'); }
      return Object.assign(base, {
        title: a.title,
        typeLabel: 'Assessment',
        objectType: 'assessment',
        durationMinutes: a.timeLimitMinutes || null,
        descriptionHtml: a.description ? `<p>${a.description}</p>` : '',
        skills: (a.verifiedSkills || []).map(s => s.name),
        assessment: a,
        record: a,
      });
    }

    if (kind === 'ilt') {
      const hit = iltEvent(ref);
      if (!hit) { return miss(base, 'Session', 'This event is no longer in the calendar'); }
      const skills = (window.LMS_ILT_SESSIONS || [])
        .filter(s => s.eventId === ref)
        .flatMap(s => (s.skills || []).map(k => k.name));
      return Object.assign(base, {
        title: hit.event.name,
        typeLabel: 'Instructor-led',
        objectType: 'ilt',
        durationMinutes: iltMinutes(hit.sittings),
        descriptionHtml: hit.event.description ? `<p>${hit.event.description}</p>` : '',
        skills: [...new Set(skills)],
        ilt: hit,
        record: hit.event,
      });
    }

    const o = object(ref);
    if (!o) { return miss(base, 'Object', 'This learning object is no longer in the library'); }
    return Object.assign(base, {
      title: o.title,
      typeLabel: typeLabelOf(o),
      objectType: o.objectType,
      durationMinutes: o.durationMinutes || null,
      descriptionHtml: o.descriptionHtml || '',
      skills: o.skills || [],
      object: o,
      record: o,
    });
  }

  function pendingAssessment(base, node) {
    const a = node.asmRecord || {};
    return Object.assign(base, {
      title: a.title || node.title || 'Untitled assessment',
      typeLabel: 'Assessment',
      objectType: 'assessment',
      durationMinutes: a.timeLimitMinutes || null,
      descriptionHtml: a.description ? `<p>${a.description}</p>` : '',
      skills: (a.verifiedSkills || []).map(s => s.name),
      assessment: a,
      record: a,
    });
  }

  function pendingIlt(base, node) {
    const ev = node.iltRecord || {};
    const sittings = sittingsFromRecord(ev);
    return Object.assign(base, {
      title: ev.name || node.title || 'Untitled event',
      typeLabel: 'Instructor-led',
      objectType: 'ilt',
      durationMinutes: iltMinutes(sittings),
      descriptionHtml: ev.description ? `<p>${ev.description}</p>` : '',
      skills: [...new Set((ev.sessions || []).flatMap(s => (s.skills || []).map(k => k.name || k)))],
      ilt: { event: ev, sittings },
      record: ev,
    });
  }

  const miss = (base, label, why) => Object.assign(base, {
    title: 'Content unavailable', typeLabel: label, objectType: null,
    durationMinutes: null, descriptionHtml: `<p>${why}.</p>`, skills: [],
    missing: true, record: null,
  });

  /**
   * The whole outline, both shapes. `lessons` and the lessons inside `sections`
   * are THE SAME objects, so a consumer can mark one and see it in both.
   */
  function read(outline) {
    const sections = [];
    const lessons = [];
    let loose = null;
    let sectionNo = 0;

    (outline || []).forEach(node => {
      if (node && node.kind === 'section') {
        loose = null;
        /* `description` (2026-09-30) — written in `CRS-03`'s section pane.
           Carried here rather than read off the node by each consumer, for the
           same reason the walk itself was extracted: two readers of one outline
           is how `CRS-04` and `CRS-08` came to disagree about what a course
           contained. A loose group has none — it is not a section anyone
           authored, it is what is left over. */
        const sec = { id: node.id, title: node.title || 'Untitled section',
                      description: node.description || '', n: ++sectionNo, lessons: [] };
        (node.items || []).forEach(item => {
          const l = lessonOf(item, lessons.length);
          l.sectionTitle = sec.title;
          l.sectionId = sec.id;
          lessons.push(l);
          sec.lessons.push(l);
        });
        sections.push(sec);
        return;
      }
      if (!loose) {
        /* Loose items are a group with no name of its own. Named here rather
           than left blank because both consumers draw a heading. */
        loose = { id: null, title: 'Course items', n: ++sectionNo, lessons: [] };
        sections.push(loose);
      }
      const l = lessonOf(node, lessons.length);
      l.sectionTitle = loose.title;
      l.sectionId = null;
      lessons.push(l);
      loose.lessons.push(l);
    });

    return { sections, lessons };
  }

  const totalMinutes = lessons =>
    (lessons || []).reduce((n, l) => n + (Number(l.durationMinutes) || 0), 0);

  /* The mark a row draws. An assessment and an ILT have no FILE FORMAT, so
     neither can borrow `DOM-98`'s document badge — each gets a line glyph on the
     same 28px footprint instead. (`.cpv-item__mark-asm`, which `CRS-04` emitted
     for an assessment, was never given a rule: it has been rendering as an empty
     span, so an assessment row on the learner's page had no mark at all.) */
  const GLYPH = {
    assessment: '<rect x="4.2" y="2.6" width="7.6" height="10.8" rx="1.2"/><path d="M6.4 6h3.2M6.4 9h3.2"/>',
    ilt: '<rect x="2.4" y="3.4" width="11.2" height="10.2" rx="1.6"/><path d="M2.4 6.6h11.2M5.6 2.2v2.4M10.4 2.2v2.4"/>',
  };
  function icon(lesson, size) {
    const s = size || 28;
    const g = GLYPH[lesson.itemType];
    if (g) {
      return `<span class="lco-mark lco-mark--${lesson.itemType}" style="width:${s}px;height:${s}px" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
             stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${g}</svg></span>`;
    }
    if (!window.LMSLoPreview || !lesson.object) { return ''; }
    return LMSLoPreview.formatIcon(LMSLoPreview.formatKeyFor(lesson.object), s);
  }

  /* THE OUTLINE'S 11px GLYPH, which is not the 28px format badge `icon()`
     draws. In a rail every row carries a 22px disc with a monochrome mark in
     it, and a coloured PDF/PPT tile at that size is a second visual system in a
     list that is only trying to say "this one is a video". Objects reuse
     `DOM-98`'s own type paths, so the vocabulary is still stated once. */
  function glyph(lesson, size) {
    const n = size || 11;
    const own = GLYPH[lesson.itemType];
    if (own) {
      return `<svg width="${n}" height="${n}" viewBox="0 0 16 16" fill="none" stroke="currentColor"
        stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${own}</svg>`;
    }
    /* 🚩 `typeMark`, NOT A LOCAL `<svg>` AROUND `typeIcon` (2026-11-12). The
    payloads moved to Sapien's 16 grid with the owner's frame, and every
    private wrapper here was a 24 viewBox at its own stroke width — which
    drew the new art two-thirds size in the corner of its box. The module's
    own note predicted this family of bug (*four callers wrote their own
    wrapper, at three stroke widths*); the fix is the renderer it exports. */
    return window.LMSLoPreview ? LMSLoPreview.typeMark(lesson.objectType, n) : '';
  }

  function durationLabel(mins) {
    if (!mins) { return ''; }
    return window.LMSLoPreview ? LMSLoPreview.durationLabel(mins) : `${mins} min`;
  }

  return { read, lessonOf, totalMinutes, icon, glyph, durationLabel };
})();
