/* =============================================================================
   CRS-04 · Course Preview (learner view) — Figma 183:20752, dark-hero 190:23375
   -----------------------------------------------------------------------------
   What a learner sees before they enrol. Read-only by definition: every number on
   it is derived from the course the admin built, so there is nothing here to edit
   and no state to save.

   Reached from `CRS-01`'s row Preview and from `CRS-03`'s Preview button, both in a
   new tab. `CRS-03` gates on a saved draft first — this page reads `GLB-20`, so an
   unsaved course would render the last saved version rather than what is on screen.

   The ID is `CRS-04`, which the sitemap has always reserved for exactly this
   ("Learner Preview · Render course as learner · Builder → Preview"). `CRS-05` is
   the Duplicate / Version modals and is a different surface.

   Components introduced (registered in LMS-COMPONENT-ARCHITECTURE.md):
     DOM-102  course hero        — trail, title, blurb, source, CTA, social proof
     DOM-103  stat strip         — deco icon + value + label, x5, straddles the band
     DOM-104  contents list      — section header + object rows, learner-facing
     GLB-19   deco icons         — see lms-deco-icons.js

   Reused as-is: the global header, `LMSLoPreview.formatIcon` for format badges,
   `.sds-pill` for skill and topic chips, and the course/object seeds. Nothing here
   re-implements a format icon or a duration label.
   ============================================================================= */

(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------------------------------------------------------------------
     Data
     ------------------------------------------------------------------------ */

  if (window.LMS_OBJECT_SEED && window.LMSObjectStore) {
    LMSObjectStore.init(window.LMS_OBJECT_SEED);
  }
  /* `GLB-21`, so an assessment created in the builder resolves; `GLB-35`, so the
     progress card and the ticks read what the player wrote. A store reads
     `localStorage` at `init()` and nowhere else — without this call the module
     is loaded, answers every question with a blank, and the page reports a
     finished course as Not started (§16: a missing module and a working one are
     the same shape behind a guard). */
  if (window.LMS_ASSESSMENT_SEED && window.LMSAssessmentStore) {
    LMSAssessmentStore.init(window.LMS_ASSESSMENT_SEED);
  }
  if (window.LMSLearnerStore) { LMSLearnerStore.init(window.LMS_DEMO_LEARNER); }

  const qs = new URLSearchParams(location.search);
  const courseId = qs.get('id') || 'crs_1';
  /* `?v=` opens a specific version, which is what `DOM-115`'s Preview links to. It
     opens in a new tab precisely so the old version sits beside the current one —
     comparing is the reason to look at a version at all. */
  const versionNo = Number(qs.get('v')) || null;

  /* Through `GLB-20`, so the builder's Preview shows what the admin just saved rather
     than the seed it started from — and a course created in the builder, which has no
     seed entry at all, resolves here too. Falls back to the seed for anything nobody
     has edited, so opening a seeded course cold is unchanged. */
  const rec = window.LMSCourseStore
    ? LMSCourseStore.init(window.LMS_COURSE_DETAILS, window.LMS_COURSE_OUTLINES).get(courseId)
    : null;
  let details = rec ? rec.details : (window.LMS_COURSE_DETAILS || {})[courseId];
  let outline = rec ? rec.outline : (window.LMS_COURSE_OUTLINES || {})[courseId];

  const history = ((rec && rec.details && rec.details.versions)
    || (window.LMS_COURSE_VERSIONS || {})[courseId] || []);
  const latestNo = history.reduce((hi, v) => Math.max(hi, v.no || 0), 0) || 1;
  const embedded = qs.get('embed') === '1';
  const fromBuilder = qs.get('from') === 'builder';

  /* 🚩 `CRS-10`'S TAB SHOWS THE PUBLISHED COURSE. A same-day dropdown
     switched it to the saved draft and was removed (owner call 2026-12-15:
     *"remove this"*); the published view it defaulted to stays, because the
     strip's sentence says *how learners see vN* and the record is the draft.
     The verdict is the builder's own — `hasUnpublishedChanges`, written by
     `CRS-03` on every save for `CRS-01`'s alert (`GLB-55`). With nothing
     unpublished the record IS the published course and renders as it is. */
  const hasDraft = !!(rec && rec.details && rec.details.hasUnpublishedChanges);
  const embedView = embedded && !versionNo && hasDraft ? 'published' : null;
  const layerNo = versionNo || (embedView === 'published' ? latestNo : null);

  /* A version's snapshot layered OVER the current record, not instead of it: a
     snapshot holds the fields that changed at that save, so everything it does not
     mention — the thumbnail, the skills, the provider — still comes from the course.
     Without the layering, previewing v.1 would render a course with no artwork and
     no metadata, which looks like a broken page rather than an older version. */
  let previewVersion = null;
  if (layerNo) {
    previewVersion = history.find(v => v.no === layerNo) || null;
    if (previewVersion && previewVersion.snapshot) {
      details = Object.assign({}, details, previewVersion.snapshot.details || {});
      if (previewVersion.snapshot.outline) { outline = previewVersion.snapshot.outline; }
    }
    /* AND THE PUBLISHED BASELINE, for the published view. A seeded version
       snapshot holds four fields, so an edited description would leak through
       from the draft. `publishedSnapshot` is what the builder froze at the last
       publish — but in its own COMPARISON shape (skills as `{s, c}`, the folder
       as an array, validity as a range), which this page's renderers do not
       read. 🚩 So only the PLAIN fields are taken — a string, number or null on
       both sides — which is where the text an admin edits lives. A changed
       skill set or cover still shows the draft's; §12.324. */
    const base = embedView === 'published' && rec && rec.details && rec.details.publishedSnapshot;
    if (base) {
      const plain = v => v === null || typeof v === 'string' || typeof v === 'number';
      Object.keys(base).forEach(k => {
        if (plain(base[k]) && (details[k] === undefined || plain(details[k]))) {
          details = Object.assign({}, details, { [k]: base[k] });
        }
      });
    }
    /* The LATEST version's content, where its snapshot carries no outline (a
       seeded history holds details only): the outline the builder froze at the
       last publish, `publishedOutlineTree`, is exactly that version's. */
    if (layerNo === latestNo && !(previewVersion && previewVersion.snapshot && previewVersion.snapshot.outline)
        && rec && rec.details && Array.isArray(rec.details.publishedOutlineTree)
        && rec.details.publishedOutlineTree.length) {
      outline = rec.details.publishedOutlineTree;
    }
  }

  /* ---------------------------------------------------------------------------
     THE PREVIEW BANNER (owner call 2026-12-15)
     ---------------------------------------------------------------------------
     *"use this banner in the preview page … there are 3 scenarios to handle"*.
     `GLB-18` Alert, Only Message, Action=Right — the Figma node is the warning
     type; the same shape in `--infoBlue` carries the scenario that is not a
     warning (the embedded tab is showing what learners get). Built after the
     data is read because two of its three sentences name a version.

       1. `from=builder`  — `CRS-03`'s Preview. `changes=1` when the draft holds
          unpublished changes, `draft=1` when the course has never been
          published. The BUILDER decides both: it is the only page that can
          compute them (`allCourseChanges`, the published baseline), and a second
          derivation here would disagree with its own banner.
       2. `embed=1`       — `CRS-10`'s Course preview tab: the version line.
       3. `v=N`           — `DOM-115` / `DOM-128`'s Preview on a version row: the
          version on screen, and the latest one a click away.

     🚩 THE LATEST VERSION is the top of the same history this page layers `?v=`
     from — `CRS-10.currentVersion`'s reading, so the tab and the banner inside
     it cannot name two different versions. */
  /* 🚩 EVERY SCENARIO IS ONE TYPE, `--infoBlue`, under the strip's own light
     blue (owner call 2026-12-15: *"use the light blue colour like earlier"*,
     superseding the same day's yellow). */
  /* New-tab mark on a link that opens one (owner call 2026-12-15: *"add a new
     tab icon and open it in new tab"*). 12px, `currentColor`, after the words. */
  const EXT = '<svg class="cpv-previewbar__ext" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg>';
  const EYE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  /* A link back into this page keeps the embed flag, so switching versions
     inside `CRS-10`'s tab stays inside the tab. */
  const selfHref = extra => `course-preview.html?id=${encodeURIComponent(courseId)}${
    embedded ? '&embed=1' : ''}${extra || ''}`;

  function bannerModel() {
    /* 3 · a version row's Preview. Checked first: `?v=` is the most specific
       thing the URL can say, whoever sent it. */
    if (versionNo && !previewVersion) {
      return { type: 'infoBlue', role: 'status',
        html: `v${esc(versionNo)} is not in this course’s history. Showing the current version.` };
    }
    if (versionNo && previewVersion) {
      const no = previewVersion.no;
      if (no >= latestNo) {
        return { type: 'infoBlue', role: 'note',
          html: `You’re viewing v${esc(no)}, the latest published version.` };
      }
      /* The version number and a new tab, as the builder's banner has (owner
         call 2026-12-15: *"add version number and new tab icon here as well.
         and open in new tab here as well"*). The older version stays on screen,
         so the two can sit side by side. */
      return { type: 'infoBlue', role: 'status',
        html: `You’re viewing an older version (v${esc(no)}). Switch to the
          <a class="sds-alert__inline-link" href="${esc(selfHref(`&v=${latestNo}`))}"
             target="_blank" rel="noopener">latest published version${EXT}<span class="sds-sr-only"> (opens in a new tab)</span></a>
          (v${esc(latestNo)})` };
    }
    /* 1 · the builder's Preview. */
    if (fromBuilder && qs.get('draft') === '1') {
      return { type: 'infoBlue', role: 'status',
        html: 'You’re previewing a draft. Learners cannot see this course until it is published.' };
    }
    if (fromBuilder && qs.get('changes') === '1') {
      return { type: 'infoBlue', role: 'status',
        /* *the latest published version (v3)*, linked (owner call 2026-12-15) —
           the same link scenario 3 carries, so the admin can look at what
           learners have now beside the draft they are about to replace it with.
           🚩 IN A NEW TAB, with the mark (owner call 2026-12-15): beside is the
           point, and following it in place would lose the draft preview. */
        html: `This version has unpublished changes. Learners see the
          <a class="sds-alert__inline-link" href="${esc(selfHref(`&v=${latestNo}`))}"
             target="_blank" rel="noopener">latest published version${EXT}<span class="sds-sr-only"> (opens in a new tab)</span></a>
          (v${esc(latestNo)}) until they are published.` };
    }
    /* 2 · `CRS-10`'s tab — and the default. 🚩 No action at the far end: *Open
       in a new tab* went first, then the view dropdown that replaced it (owner
       calls 2026-12-15: *"we dont need open in new tab button"*, then *"remove
       this"*). */
    /* The builder's Preview with nothing pending and a plain `?id=` land here
       too — the banner is this admin-only page's only *this is a preview* mark,
       so it is always there. */
    return { type: 'infoBlue', role: 'note',
      html: `This is how learners see v${esc(latestNo)}, the latest published version.` };
  }

  function renderBanner() {
    const slot = $('cpvBanner');
    const m = slot && bannerModel();
    if (!slot || !m) { return; }
    /* 🚩 THE FULL-WIDTH STRIP, WITH THE PREVIEW BADGE (owner call 2026-12-15:
       *"use the full width banner that we had earlier, bring back the preview
       badge and keep the content as we updated now"*). The 2026-11-11 strip's
       shape: a rule across the top of the page, the Preview badge leading, the
       sentence in `body/s/book`, the action at the far end. The sentences are
       today's three scenarios, and the fill is the strip's own light blue. The badge replaces the alert glyph: it is
       the mark this page has carried since 2026-10-06. */
    slot.innerHTML = `
      <div class="cpv-previewbar sds-alert sds-alert--${m.type}" role="${m.role}">
        <span class="sds-badge sds-badge--infoHigh sds-badge--compact cpv-previewbar__tag">${EYE}Preview</span>
        <p class="sds-alert__text sds-body-s-book">${m.html}</p>
        ${m.action || ''}
      </div>`;
    slot.hidden = false;
  }

  /* ONE RESOLVER, `GLB-36` (2026-09-21). This page used to carry its own, and it
     knew only objects and seeded assessments — so a course built with an ILT
     event, or with an assessment created inside the builder, rendered
     “Content unavailable” on the learner's own page while the builder showed it
     correctly. The player (`CRS-08`) walks the same outline, and a second
     disagreeing copy of this walk is exactly what the extraction removes. */
  const read = LMSCourseOutline.read(outline);
  const groups = read.sections.map(sec => ({ title: sec.title, description: sec.description, items: sec.lessons }));
  const allItems = read.lessons;

  const totalMins = allItems.reduce((n, o) => n + (Number(o.durationMinutes) || 0), 0);
  const groupMins = g => g.items.reduce((n, o) => n + (Number(o.durationMinutes) || 0), 0);

  /* Difficulty label. The same pairs `CRS-03` offers in its Classification select, so
     the learner reads back exactly the word the admin picked. */
  const DIFFICULTY = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

  /* The folder trail, parent-first. The Figma shows a three-level category path; our
     shelves go three deep too, so the same walk produces it. */
  function trail(folderId) {
    const all = window.LMS_COURSE_FOLDERS || [];
    const out = [];
    let cur = all.find(f => f.id === folderId);
    let guard = 0;
    while (cur && guard++ < 8) {
      out.unshift(cur);
      cur = all.find(f => f.id === cur.parentId);
    }
    return out;
  }

  /* ---------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */

  function durationLabel(mins) {
    if (!mins) { return '—'; }
    return window.LMSLoPreview ? LMSLoPreview.durationLabel(mins) : `${mins} min`;
  }

  function typeLabel(o) {
    if (o.itemType === 'assessment') { return 'Assessment'; }
    return window.LMSLoPreview
      ? (LMSLoPreview.TYPE_LABEL[o.objectType] || o.objectType || 'Object')
      : (o.objectType || 'Object');
  }

  /* `GLB-36` draws it. An assessment and an ILT have no file format, so neither
     can wear `DOM-98`'s document badge — and the empty `<span>` this used to
     emit for an assessment had no CSS rule at all, so those rows carried no
     mark whatsoever. */
  const markOf = l => LMSCourseOutline.icon(l, 28);

  /* Faces, then the number.
     -------------------------------------------------------------------------
     Under the CTA, not above it: it is a reason to press the button, so it reads
     after the button rather than delaying it. Suppressed entirely at zero — "0 people
     already took this course" is an argument against enrolling, and a course nobody
     has taken is better saying nothing than saying that.

     The avatars are decorative and marked `aria-hidden`; the sentence beside them
     carries the fact, so a screen reader hears it once rather than five times. */
  const PROOF_FACES = 4;
  /* `DOM-103`. Three facts, each a deco icon beside a number and its unit. Not the
     admin's four-tile content summary: a learner does not care how many items are
     required, only how long this will take and what they get for it. */
  /* The admin's own sections, in the order they were added, after Course Details.
     Untitled or empty ones are skipped: a heading with nothing under it, or prose with
     no heading, is half-finished work the learner should not be shown. */
  const stripTags = html => String(html || '').replace(/<[^>]*>/g, ' ');

  const CHEVRON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  /* `DOM-104`. Two durations, and they answer different questions: the section's is
     "can I fit this block in now", the item's is "can I fit one more thing". A
     learner deciding whether to start needs both, and summing the rows in their head
     to get the first is exactly the work the header exists to save.

     Sections collapse. A long course is a wall of rows otherwise, and the header
     already carries enough to decide from — the whole point of the row count and
     duration being up there. Open by default: hiding content behind a disclosure on
     a page whose job is to show what is in the course would be backwards. */
  /* ---------------------------------------------------------------------------
     TPL-10 · the record, shaped for the shared layout
     ---------------------------------------------------------------------------
     `CRS-04` and `CRS-03.V2`'s Course overview render the SAME template now (see
     `lms-course-detail.js`), so this page's only job is to describe the course in
     the terms that template asks for. Everything below is derived — a learner page
     that could claim a duration the content does not add up to would be the one
     number on it nobody could trust.
     ------------------------------------------------------------------------ */

  const DELIVERY = { elearning: 'Self-paced', blended: 'Blended', ilt: 'Instructor-led' };

  /* ---- The seeded demo learner (owner call 2026-09-07) --------------------
     `CRS-04` is an admin previewing a course before anyone enrols, so there is
     no real learner — which is what §12.60 was stuck on. The owner's call is to
     feed this page one seeded profile, so the assignment pills, the progress
     card and the skills' from→to step all render truthfully against it.
     `_learner.seed.js` is that profile and it is one person. Absent (the file
     not loaded), every region it feeds is simply omitted. */
  const demo = () => window.LMS_DEMO_LEARNER || null;

  function learnerSkillLabel(name) {
    const d = demo();
    if (!d) { return ''; }
    const lv = (d.skillLevels || {})[name];
    /* No level is not "Level 0" — it is a different state, and the design says
       so in words. */
    if (lv == null) { return 'Not started'; }
    return window.LMSProficiencyCard ? LMSProficiencyCard.labelFor(lv) : `Level ${lv}`;
  }

  function learnerState() {
    const d = demo();
    if (!d) { return null; }
    const a = (d.assignments || {})[courseId] || {};
    /* THROUGH `GLB-35`, not off the seed (2026-09-21). The seed's
       `completedItemIds` is always empty and always was; what the learner has
       actually finished in the player is a delta in `localStorage`, and this
       card is the first place they look for it. */
    const doneIds = window.LMSLearnerStore
      ? LMSLearnerStore.progress(courseId).completedItemIds
      : (((d.progress || {})[courseId] || {}).completedItemIds || []);
    const done = doneIds.length;
    const total = allItems.length;
    /* Counted against the outline at render time. A stored percentage against an
       outline that has since gained a lesson is a number that quietly stops
       being true. */
    const pct = total ? Math.round((done / total) * 100) : 0;
    const doneMins = allItems
      .filter(o => doneIds.includes(o.id))
      .reduce((n, o) => n + (o.durationMinutes || 0), 0);
    const leftMins = Math.max(0, totalMins - doneMins);
    return {
      assigned: !!a.assigned,
      dueLabel: a.dueOn ? dueLabel(a.dueOn) : '',
      pct,
      stateLabel: done === 0 ? 'Not started' : (done >= total ? 'Completed' : 'In progress'),
      lessonsLabel: `${done} of ${total} lesson${total === 1 ? '' : 's'}`,
      remainingLabel: leftMins ? `${durationLabel(leftMins)} left` : '',
    };
  }

  /* "20 September" — day and month, no year. The year is noise on a date inside
     the current cycle and the only dates a learner sees here are. */
  function dueLabel(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y || !m || !d) { return ''; }
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
                    'July', 'August', 'September', 'October', 'November', 'December'];
    return `${d} ${MONTHS[m - 1]}`;
  }

  function startLabel() {
    const st = learnerState();
    if (!st || st.pct === 0) { return 'Start learning'; }
    return st.pct >= 100 ? 'Review course' : 'Resume learning';
  }

  function detailModel() {
    const doneIds = window.LMSLearnerStore
      ? LMSLearnerStore.progress(courseId).completedItemIds : [];
    const mods = groups.map((g, i) => ({
      n: i + 1,
      /* A course can hold loose objects at the root; the design only draws
         numbered modules, so the untitled group is named rather than dropped. */
      title: g.title || 'Course items',
      /* The section's own prose, 2026-09-30. Optional at every step — most
         sections have none, and `TPL-10` draws nothing when it is absent. */
      description: g.description || '',
      meta: `${g.items.length} ${g.items.length === 1 ? 'lesson' : 'lessons'} · ${durationLabel(groupMins(g))}`,
      items: g.items.map(o => ({
        icon: markOf(o),
        title: o.title,
        /* The outline's second line is "Video · 7 min" — the TYPE and the
           duration. `GLB-36` already resolves a label for every node, including
           the two that have no file format (assessment, ILT), so this is the
           same string the structure rail shows rather than a second mapping. */
        kind: o.typeLabel || '',
        duration: o.durationMinutes ? durationLabel(o.durationMinutes) : '',
        /* A row is a way INTO the course, not just a listing of it — the
           prototype's contents list starts the lesson you click. `done` is the
           same fact the progress card above counts, shown where it is earned. */
        done: doneIds.indexOf(o.id) !== -1,
        href: `course-player.html?id=${encodeURIComponent(courseId)}&lesson=${encodeURIComponent(o.id)}`,
      })),
    }));

    const langs = details.languages || [];
    return {
      /* No share button — this page is the admin's preview (owner call
         2026-12-15). See `TPL-10`'s note on the option. */
      share: false,
      title: details.title,
      description: details.description || '',
      cta: {
        /* THREE LABELS, ONE BUTTON (2026-09-21). "Start learning" is only true
           the first time: a learner halfway through wants the lesson they
           stopped on, and one who has finished wants to look something up. The
           href carries no lesson id — `CRS-08` resumes to the first unfinished
           lesson on its own, which is the same rule stated once. */
        label: startLabel(),
        href: `course-player.html?id=${encodeURIComponent(courseId)}`,
        /* The provenance line in the prototype is the LEARNER's ("recommended by
           your manager"), which an admin preview cannot know — see §12.60. What
           this page CAN say honestly is where the course sits. */
        note: trail(details.folderId).map(f => f.name).join(' · ') || null,
      },
      /* The hero strip. `thumbUrl` was authored on Course overview and had nowhere
         to appear on this page until the strip was understood as the thumbnail
         rather than as a decorative band — see `TPL-10`'s `heroHtml`. */
      media: { url: details.thumbUrl || '', kind: details.thumbKind === 'video' ? 'video' : 'image' },
      /* The vendor chip on the artwork. `provider` is the field `CRS-03`'s
         Source section writes when a course comes from outside; an internally
         built one has none and the chip is simply absent. */
      provider: details.provider || '',
      meta: {
        duration: durationLabel(totalMins),
        level: DIFFICULTY[details.difficulty] || DIFFICULTY[details.difficultyLevel] || '',
        /* The sidebar's facts list wants the lesson COUNT on its own — the
           combined "N modules · N objects" line reads fine under a hero and
           badly in a two-column key/value list. */
        lessons: String(allItems.length),
        /* THE THREE ROWS THE PROTOTYPE ADDS, and all three are real fields the
           builder writes — `category` and `credits` from Course Configuration,
           `languages` from the record. §12.78 omitted this card's lower half
           for want of a source; the source arrived. A row with no value is
           dropped by `TPL-10` rather than shown with a dash. */
        category: details.category || '',
        languages: langs.length ? langs.join(', ') : '',
        credits: details.credits ? `Earn ${details.credits} credit${Number(details.credits) === 1 ? '' : 's'}` : '',
        content: `${mods.length} ${mods.length === 1 ? 'module' : 'modules'} · ${allItems.length} object${allItems.length === 1 ? '' : 's'}`,
        format: [DELIVERY[details.deliveryType] || 'Self-paced', langs[0] || 'English'].join(' · '),
      },
      outcomes: details.outcomes || [],
      /* The band's own facts (owner layout 2026-09-07). `crumb` is chrome;
         `learners` is `enrolledCount`, which is a real column. The rating beside
         it in the design is NOT rendered — nothing backs it (§12.78). */
      crumb: ['Learning', 'Courses'],
      learners: details.enrolledCount ? Number(details.enrolledCount).toLocaleString() : '',
      /* The instructor card: the course's first contributor, name and face. The
         design also shows a role and an "Offered by" logo and the record carries
         neither, so neither is rendered. */
      instructor: (details.contributors || [])[0] || null,
      /* Competencies, same shape as skills — `TPL-10` renders both with one
         builder. No `from` half here for the same reason skills have one: it is
         the learner's current level, and the demo learner's map is keyed by
         skill name only, so a competency reads as its target alone until there
         is a competency profile to read. 🚩 Recorded with §12.60's family. */
      competencies: (details.competencies || []).map(c => ({
        name: c.name,
        level: c.level,
        to: window.LMSProficiencyCard ? LMSProficiencyCard.labelFor(c.level) : '',
      })),
      /* The certificate, from the course's own settings. Absent or disabled and
         the card does not render at all on this page — a learner should not be
         shown an empty "Certificate You'll Earn". */
      certificate: {
        enabled: !!details.certificateEnabled,
        /* The prototype prints the certificate's NAME. A record still carries
           no such field — but the template prints the COURSE title on the
           certificate, so that is what the card says: true, rather than a
           title invented for the preview. 🚩 Still §12.78's gap if a
           certificate ever gets a name of its own. */
        name: details.title || '',
        issued: 'Issued upon completion',
        template: details.certificateTemplate === 'compliance' ? 'Compliance'
                : details.certificateTemplate === 'completion' ? 'Completion'
                : 'Global default',
        validity: details.certificateValidityMonths
          ? `Valid ${details.certificateValidityMonths} month${details.certificateValidityMonths === 1 ? '' : 's'}`
          : 'No expiry',
      },
      learner: learnerState(),
      skills: (details.skills || []).map(sk => ({
        name: sk.name,
        level: sk.level,
        /* `from` is the LEARNER's current level, which closes §12.60: the owner's
           call (2026-09-07) is that this page renders as a seeded demo learner,
           so the step is real here. A skill they have never been assessed on
           reads "Not started" rather than a level — the design's third state. */
        from: learnerSkillLabel(sk.name),
        to: window.LMSProficiencyCard ? LMSProficiencyCard.labelFor(sk.level) : '',
      })),
      contentMeta: `${mods.length} module${mods.length === 1 ? '' : 's'} · ${allItems.length} learning object${allItems.length === 1 ? '' : 's'} · ${durationLabel(totalMins)}`,
      modules: mods,
      about: details.fullDescription || (details.description ? `<p>${esc(details.description)}</p>` : ''),
      extras: (details.extraSections || []).filter(x => x.title || x.html),
      /* ---- the six regions nothing backs (§12.78, owner call 2026-10-21) ----
         Spread wholesale from `_course-demo.seed.js` rather than named one by
         one, so adding a seventh demo region is one file and not two. Absent
         (the seed not loaded) every one of them is omitted, which is the
         behaviour this page had before the call. */
      ...(window.LMS_COURSE_DEMO || {}),
    };
  }

  function render() {
    if (!details) {
      $('cpv').innerHTML = `
        <div class="cpv-missing">
          <h1 class="cpv-title">Course not found</h1>
          <p class="cpv-blurb">No seeded course matches “${esc(courseId)}”.</p>
          <p><a class="cpv-backlink" href="course-listing.html">Back to Courses</a></p>
        </div>`;
      return;
    }

    renderBanner();
    document.title = `CRS-04 · ${details.title} — SDS preview`;

    /* Three bands, not one grid.
       ---------------------------------------------------------------------
       The hero sits on charcoal and the rest on white, so the colour change is a
       full-bleed section rather than a background on a column — a 1084px dark block
       floating in a white page would read as a card. The stat strip then straddles
       the seam: it belongs to neither band, which is exactly why it is a sibling of
       both and pulled up over the join rather than nested in either. */
    /* One column, one template.
       ---------------------------------------------------------------------
       The three-band charcoal hero with a 644/424 split is gone (owner call
       2026-09-02, against the LXP prototype). What replaced it is not a restyle:
       the page is now the same DOM the ADMIN edits on Course overview, which is
       the only way the two stay honest about each other. The old helpers —
       `heroHtml`, `statsHtml`, `detailsHtml`, `extraSectionsHtml`, `chipsHtml`,
       `thumbHtml`, `contentsHtml` — went with it rather than being left as
       unreachable functions.

       `thumbHtml` is the one real loss and it is deliberate: the prototype's hero
       has no artwork, and keeping a thumbnail block the design does not have
       would be this page disagreeing with the reference it was rebuilt from.
       🚩 §12.61. */
    $('cpv').innerHTML = LMSCourseDetail.html(detailModel());
    LMSCourseDetail.bind($('cpv'));
  }

  /* Only offer "Read more" when there is more to read. Measured rather than assumed
     from a character count: the same prose is short in a wide column and long in a
     narrow one, and a Read more that reveals nothing is worse than no control.
     -------------------------------------------------------------------------
     The listener is attached unconditionally and the *visibility* is what gets
     re-measured. Binding it only when the text happened to overflow at first render
     left a button that could be revealed later — by a resize — with nothing wired to
     it. Re-measuring also has to skip the open state: an expanded block no longer
     overflows, so measuring it would hide the only way back. */
  render();

  /* The CTA is the one thing on this page that would do something in production.
     It says so rather than doing nothing — a dead primary button reads as a broken
     build, not as unbuilt work. */
  /* Collapse a section. Delegated, because the list is rendered once as a string —
     and the class goes on the group rather than the body so the chevron, which is in
     the header, can rotate from the same state. */
  document.addEventListener('click', e => {
    const toggle = e.target.closest('[data-cpv-toggle]');
    if (toggle) {
      const group = toggle.closest('.cpv-group');
      const open = !group.classList.toggle('is-collapsed');
      toggle.setAttribute('aria-expanded', String(open));
      return;
    }
  });

  /* First press swaps the poster for a real player. The overlay is removed rather than
     hidden so it cannot swallow a later click on the controls underneath it. */
  document.addEventListener('click', e => {
    const play = e.target.closest('[data-cpv-play]');
    if (!play) { return; }
    const wrap = play.closest('[data-cpv-player]');
    const video = wrap && wrap.querySelector('video');
    if (!video) { return; }
    play.remove();
    video.controls = true;
    video.play().catch(() => { /* autoplay policy — the controls are there either way */ });
  });

  /* The Start / Resume handler that used to live here matched `#cpvStart`, an id
     the rebuilt markup does not carry — so the page's one primary action had been
     inert, and the toast it would have shown ("playing a course is not built
     yet") is no longer true either. The CTA is an anchor into `CRS-08` now, so
     there is nothing to bind. */
})();
