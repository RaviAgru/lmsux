/* =============================================================================
   DOM-148 · Course player — taking a course, one lesson at a time
   -----------------------------------------------------------------------------
   `CRS-08`'s whole surface, built from the owner's LXP prototype
   (`LXP Course - Happy Flow`, 2026-09-21). The detail page (`CRS-04`) is where a
   learner decides; this is where they do the course. Its three parts, and what
   each is for:

     TOP BAR      where am I, and out — back to the detail page, the course name,
                  and "Lesson 3 of 18" with the two arrows that move it.
     OUTLINE      how far through am I — one progress block over the same
                  sections the detail page lists, with the current lesson marked
                  and every finished one ticked. Collapses to a 52px rail, and
                  collapses ITSELF when a tool panel docks, because three columns
                  of chrome around one video is the layout the prototype avoids.
     STAGE        the lesson. One card: the object's own renderer, a floating
                  primary action, and a toolbar of contextual tools under it.

   NOTHING HERE RENDERS CONTENT ITSELF. A video, a document, a SCORM package and
   an assessment are already rendered by components the admin side uses — this
   mounts them:

     object      `DOM-98`  LMSLoPreview.stage() + .mount()   (all nine types)
     assessment  `DOM-93`  LMSAssessmentPlayer.mount()
     ilt         the event's sessions, as `ILT-02.6`'s learner card reads them

   That is the point of the component split: the learner sees exactly what the
   admin previewed, because it is the same code. A tenth object type reaching
   `DOM-98` arrives here for free.

   WHAT IS AND IS NOT BACKED BY DATA
   ---------------------------------
   The prototype's Transcript, Resources, Question navigator, Submission and
   language switcher are NOT built: no object record carries a transcript, an
   attachment list or a language variant, and inventing them would put content on
   a learner's screen that the admin has no way to author. Raised as §12.102
   rather than filled silently. What IS backed: About the lesson, About the
   course, Notes (the learner's own, in `GLB-35`) and Ask AI (`GLB-27`).

   Usage:
     const player = LMSCoursePlayer.mount(hostEl, {
       courseId, details, outline,
       onExit: () => { … },     // back to the detail page
     });
     player.destroy();
   ============================================================================= */

window.LMSCoursePlayer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ICON = {
    back: '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>',
    prev: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13.2 8H3.2M6.8 4.4 3.2 8l3.6 3.6"/></svg>',
    next: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 8h10M9.2 4.4 12.8 8l-3.6 3.6"/></svg>',
    collapse: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.4 8h11.2"/><path d="M5 5.2 2.2 8 5 10.8"/><path d="M11 5.2 13.8 8 11 10.8"/></svg>',
    menu: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3 4h10M3 8h10M3 12h7"/></svg>',
    chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    tick: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg>',
    close: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    info: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.2"/><path d="M8 7.2v3.6M8 5.1v.6"/></svg>',
    book: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4.4C6.9 3.6 5.4 3.3 3.2 3.4v8.4c2.2-.1 3.7.2 4.8 1 1.1-.8 2.6-1.1 4.8-1V3.4c-2.2-.1-3.7.2-4.8 1zM8 4.4v8.4"/></svg>',
    note: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2.2 13.8 5 6 12.8H3.2V10z"/></svg>',
    spark: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.8 9.1 5.3 12.6 6.4 9.1 7.5 8 11 6.9 7.5 3.4 6.4 6.9 5.3 8 1.8Z"/></svg>',
    up: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 22V11l5-9a3 3 0 0 1 3 3v5h4a2 2 0 0 1 2 2.4l-1.6 7A2 2 0 0 1 17.4 22Z"/><path d="M7 11H3v11h4"/></svg>',
    down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2v11l-5 9a3 3 0 0 1-3-3v-5H5a2 2 0 0 1-2-2.4l1.6-7A2 2 0 0 1 6.6 2Z"/><path d="M17 13h4V2h-4"/></svg>',
    arrow: '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 8h10M9.2 4.4 12.8 8l-3.6 3.6"/></svg>',
    cal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    seal: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M9 14.5 8 22l4-2 4 2-1-7.5"/></svg>',
  };

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---- Module state -------------------------------------------------------
     One player per page — the same single-instance shape `DOM-93` and `DOM-94`
     use. `mount` replaces whatever was there, and `destroy` is what a host
     calls before navigating away, so a SCORM package's blob URLs are released. */

  let host = null;
  let opts = null;
  let course = null;          // the course's details record
  let lessons = [];
  let sections = [];
  let st = null;
  let onClick = null;
  let onInput = null;
  let onKey = null;

  const store = () => window.LMSLearnerStore || null;
  const progress = () => (store() ? store().progress(opts.courseId) : { completedItemIds: [], notes: [] });
  const isDone = l => !!l && progress().completedItemIds.indexOf(l.id) !== -1;
  const cur = () => lessons[st.cur] || null;

  function durationLabel(mins) {
    if (!mins) { return ''; }
    return window.LMSCourseOutline ? LMSCourseOutline.durationLabel(mins) : `${mins} min`;
  }

  /* "2h 51m left" — the same phrasing `CRS-04`'s progress card uses, so the two
     pages agree about a number the learner reads twice. */
  function timeLabel(mins) {
    if (!mins) { return '0m'; }
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h ? `${h}h ${m ? m + 'm' : ''}`.trim() : `${m}m`;
  }

  /* ---------------------------------------------------------------------------
     Derived numbers. Counted against the outline at render time, never stored —
     a percentage saved against an outline that has since gained a lesson is a
     number that quietly stops being true (`GLB-35`).
     ------------------------------------------------------------------------ */

  function stats() {
    const done = lessons.filter(isDone);
    const left = lessons.filter(l => !isDone(l));
    const total = lessons.length;
    return {
      done: done.length,
      total,
      pct: total ? Math.round((done.length / total) * 100) : 0,
      minsLeft: left.reduce((n, l) => n + (Number(l.durationMinutes) || 0), 0),
      allDone: total > 0 && done.length === total,
    };
  }

  /* ---------------------------------------------------------------------------
     Chrome
     ------------------------------------------------------------------------ */

  function barHtml() {
    const s = stats();
    const atFirst = st.cur === 0;
    const atLast = st.cur === lessons.length - 1;
    return `
      <header class="cpl-bar">
        <button class="cpl-icon-btn" type="button" data-cpl="exit"
                aria-label="Back to course details" data-tooltip="Back to course details">${ICON.back}</button>
        <span class="cpl-bar__title">${esc(course.title || 'Course')}</span>
        <span class="cpl-bar__grow"></span>
        ${s.allDone ? `<span class="cpl-bar__badge">Completed</span>` : ''}
        <div class="cpl-bar__nav">
          <button class="cpl-icon-btn" type="button" data-cpl="prev" ${atFirst ? 'disabled' : ''}
                  aria-label="Previous lesson">${ICON.prev}</button>
          <span class="cpl-bar__pos">${lessons.length ? `Lesson ${st.cur + 1} of ${lessons.length}` : 'No lessons'}</span>
          <button class="cpl-icon-btn" type="button" data-cpl="next" ${atLast ? 'disabled' : ''}
                  aria-label="Next lesson">${ICON.next}</button>
        </div>
      </header>`;
  }

  /* The ring in the collapsed rail. A conic gradient rather than an SVG arc:
     one declaration, and the percentage is the only variable in it. */
  function ringHtml(pct) {
    return `
      <div class="cpl-ring" style="--cpl-pct:${pct}%">
        <span class="cpl-ring__inner">${pct}%</span>
      </div>`;
  }

  function navHtml() {
    const s = stats();
    if (st.navCollapsed) {
      return `
        <aside class="cpl-rail">
          <button class="cpl-icon-btn" type="button" data-cpl="nav-expand"
                  aria-label="Course outline" data-tooltip="Course outline">${ICON.menu}</button>
          ${ringHtml(s.pct)}
          ${st.tool ? `<span class="cpl-rail__label">TOOL OPEN</span>` : ''}
        </aside>`;
    }
    return `
      <aside class="cpl-nav">
        <div class="cpl-prog">
          <div class="cpl-prog__head">
            <span class="cpl-prog__title">Your progress</span>
            <button class="cpl-icon-btn" type="button" data-cpl="nav-collapse"
                    aria-label="Collapse course panel" data-tooltip="Collapse course panel">${ICON.collapse}</button>
          </div>
          <p class="cpl-prog__pct"><span>${s.pct}%</span> complete</p>
          ${/* THE BAR IS TONED BY HOW FAR THROUGH YOU ARE (prototype's `pctTone`):
               under 20% red, under 60% amber, then green. It is the one place the
               panel has an opinion, and it is the prototype's opinion. */''}
          <div class="cpl-prog__bar"><i class="is-${s.pct < 20 ? 'low' : s.pct < 60 ? 'mid' : 'high'}"
               style="width:${s.pct}%"></i></div>
          <p class="cpl-prog__meta">
            <span>${s.done} of ${s.total} lesson${s.total === 1 ? '' : 's'}</span>
            ${s.minsLeft ? `<span class="cpl-sep"></span><span>${timeLabel(s.minsLeft)} left</span>` : ''}
          </p>
        </div>
        <div class="cpl-out">
          <div class="cpl-out__head">
            <span class="cpl-out__title">Course outline</span>
            <button class="cpl-link" type="button" data-cpl="tool" data-tool="course">${ICON.info} About the course</button>
          </div>
          ${sections.map(sectionHtml).join('')}
        </div>
      </aside>`;
  }

  function sectionHtml(sec, i) {
    const done = sec.lessons.filter(isDone).length;
    const all = done === sec.lessons.length && sec.lessons.length > 0;
    const holdsCur = sec.lessons.indexOf(cur()) !== -1;
    /* Open follows the CURRENT lesson unless the learner has said otherwise —
       the section you are in is the one you want open, and a learner who closed
       it should find it closed. */
    const open = st.openSections[i] === undefined ? holdsCur : st.openSections[i];
    const pct = sec.lessons.length ? Math.round((done / sec.lessons.length) * 100) : 0;
    /* THREE RING STATES, and they are not decoration: an untouched section is an
       outlined circle with a grey fraction in it, one you are in or have started
       is a filled arc around a white disc, and a finished one is solid. Anything
       less and a rail of eight sections reads as eight identical rows. */
    /* The arc appears when there is PROGRESS to draw, not when you happen to be
       standing in the section — an arc at 0% is a grey ring with a white hole in
       it, which reads heavier than the outline it replaced and says nothing. */
    const ring = all ? 'is-all' : done > 0 ? 'is-part' : 'is-none';
    const mins = LMSCourseOutline.totalMinutes(sec.lessons);
    return `
      <div class="cpl-sec${open ? ' is-open' : ''}${holdsCur ? ' is-here' : ''}">
        <button class="cpl-sec__head" type="button" data-cpl="sec" data-i="${i}" aria-expanded="${open}">
          <span class="cpl-sec__ring ${ring}" style="--cpl-pct:${pct}%">
            <span class="cpl-sec__frac">${all ? ICON.tick : done + '/' + sec.lessons.length}</span>
          </span>
          <span class="cpl-sec__id">
            <span class="cpl-sec__title">${esc(sec.title)}</span>
            <span class="cpl-sec__meta">
              <span>${sec.lessons.length} lesson${sec.lessons.length === 1 ? '' : 's'}</span>
              ${mins ? `<i class="cpl-bar-sep" aria-hidden="true"></i><span>${timeLabel(mins)}</span>` : ''}
            </span>
          </span>
          <span class="cpl-sec__chev" aria-hidden="true">${ICON.chev}</span>
        </button>
        <div class="cpl-sec__body">
          ${sec.lessons.map(lessonRowHtml).join('')}
        </div>
      </div>`;
  }

  /* DONE BEATS CURRENT, which is the prototype's rule and the right one: a
     finished lesson you are standing on should read as finished. The blue row
     marks where there is still something to do, so it never competes with the
     green tick beside it. */
  function lessonRowHtml(l) {
    const state = isDone(l) ? 'done' : l === cur() ? 'current' : 'todo';
    return `
      <button class="cpl-lesson is-${state}" type="button" data-cpl="go" data-seq="${l.seq}">
        <span class="cpl-lesson__mark" aria-hidden="true">
          <span class="cpl-lesson__disc">${state === 'done' ? ICON.tick : LMSCourseOutline.glyph(l)}</span>
        </span>
        <span class="cpl-lesson__id">
          <span class="cpl-lesson__title">${esc(l.title)}</span>
          <span class="cpl-lesson__meta">
            <span>${esc(l.typeLabel)}</span>
            ${l.durationMinutes
              ? `<i class="cpl-bar-sep" aria-hidden="true"></i><span>${esc(durationLabel(l.durationMinutes))}</span>`
              : ''}
          </span>
        </span>
      </button>`;
  }

  /* ---------------------------------------------------------------------------
     The stage. One card per lesson: the renderer, the floating action, the
     toolbar. Which renderer is decided here and NOWHERE else.
     ------------------------------------------------------------------------ */

  function stageHtml() {
    const l = cur();
    if (!l) {
      return `<div class="cpl-stage cpl-stage--pad"><div class="cpl-blank">
        <p class="cpl-blank__title">Nothing in this course yet</p>
        <p class="cpl-blank__note">Content added in the builder appears here, in the order a learner works through it.</p>
      </div></div>`;
    }
    if (l.missing) {
      return `<div class="cpl-stage cpl-stage--pad"><div class="cpl-blank">
        <p class="cpl-blank__title">Content unavailable</p>
        <p class="cpl-blank__note">${esc(String(l.descriptionHtml).replace(/<[^>]*>/g, ''))}</p>
      </div></div>`;
    }
    if (l.itemType === 'assessment') {
      /* `DOM-93` owns the whole stage for an assessment — its own intro screen,
         question flow, timer and result. It is mounted, not rendered.
         THE FOOTER IS THE HOST'S TO PROVIDE: Back / Next / Submit live in it,
         and a mount with no `footer` renders the questions and no way to move
         between them (`ASM-06` and both builders each pass one). */
      return `<div class="cpl-stage cpl-stage--asm" id="cplAsm"></div>
              <div class="ap-stage__foot cpl-asmfoot" id="cplAsmFoot"></div>`;
    }
    if (l.itemType === 'ilt') { return `<div class="cpl-stage cpl-stage--pad">${iltHtml(l)}</div>`; }

    const inner = LMSLoPreview.stage(l.object, { scormHostId: 'cplScorm' });
    /* Two layout modes, `DOM-98`'s own distinction: a document viewer, an embed
       and a SCORM frame must fill the card exactly; a poster or a sheet is
       centred in it. Getting this backwards is what makes a viewer's toolbar
       scroll away with its pages. */
    return `<div class="cpl-stage${LMSLoPreview.fillsPane(inner) ? ' cpl-stage--fill' : ''}">${inner}</div>`;
  }

  /* `ILT-02.6`'s learner card, at lesson scale: the offering once, then one row
     per sitting a learner could book. `GLB-36` has already normalised the two
     storage shapes into one list, so nothing here knows whether the event came
     from the module or was created inside this course. Nothing registers —
     this is a preview and it says so. */
  function iltHtml(l) {
    const sittings = (l.ilt.sittings || [])
      .slice()
      .sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
    const clock = iso => {
      if (!iso) { return '—'; }
      const d = new Date(iso);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    return `
      <div class="cpl-ilt">
        <div class="cpl-ilt__head">
          <span class="cpl-ilt__eyebrow">${ICON.cal} Instructor-led</span>
          <h2 class="cpl-ilt__title">${esc(l.title)}</h2>
          ${l.descriptionHtml ? `<div class="cpl-ilt__desc">${l.descriptionHtml}</div>` : ''}
        </div>
        ${sittings.length ? `
          <p class="cpl-ilt__pick">Choose a session</p>
          <div class="cpl-ilt__list">
            ${sittings.map(s => `
              <div class="cpl-ilt__row">
                <span class="cpl-ilt__date">
                  ${s.start ? `
                    <b>${MONTHS[new Date(s.start).getMonth()]}</b>
                    <i>${new Date(s.start).getDate()}</i>
                    <em>${new Date(s.start).getFullYear()}</em>`
                  : `<i>—</i><em>TBC</em>`}
                </span>
                <span class="cpl-ilt__fact">
                  <span class="cpl-ilt__k">Time</span>
                  <span class="cpl-ilt__v">${s.start ? clock(s.start) + (s.end ? ' – ' + clock(s.end) : '') : 'To be confirmed'}${
                    s.more ? ` <em>+${s.more} more</em>` : ''}</span>
                </span>
                <span class="cpl-ilt__fact">
                  <span class="cpl-ilt__k">${s.online ? 'Joining' : 'Location'}</span>
                  <span class="cpl-ilt__v">${esc(s.where || 'To be confirmed')}</span>
                </span>
                <span class="cpl-ilt__fact">
                  <span class="cpl-ilt__k">Instructor</span>
                  <span class="cpl-ilt__v">${esc(s.instructors.join(', ') || 'Not assigned')}</span>
                </span>
                <button class="cf-btn cf-btn--primary cpl-ilt__btn" type="button"
                        data-cpl="register" data-id="${esc(s.id || '')}">Register</button>
              </div>`).join('')}
          </div>`
        : `<p class="cpl-ilt__none">No sessions are scheduled on this event yet, so there is nothing to book.</p>`}
        <p class="cpl-ilt__note">Registering and attendance are the instructor's to mark — this preview does not write either.</p>
      </div>`;
  }

  /* The floating primary action, bottom-right of the card. One control with
     three faces: complete this lesson · go to the next one · finish the course.
     Absent while an assessment is being sat, because `DOM-93`'s own footer is
     the action then and two primaries on one stage is one too many. */
  function ctaHtml() {
    const l = cur();
    if (!l || l.missing) { return ''; }
    if (l.itemType === 'assessment' && !isDone(l)) { return ''; }
    const last = st.cur === lessons.length - 1;
    if (!isDone(l)) {
      return `<button class="cpl-cta" type="button" data-cpl="complete">Mark as complete</button>`;
    }
    if (last) {
      return `<button class="cpl-cta" type="button" data-cpl="finish">Finish course</button>`;
    }
    return `<button class="cpl-cta cpl-cta--icon" type="button" data-cpl="next"
                    aria-label="Next lesson" data-tooltip="Next lesson">${ICON.arrow}</button>`;
  }

  function toolbarHtml() {
    const l = cur();
    if (!l) { return ''; }
    const pill = (id, icon, label) => `
      <button class="cpl-pill${st.tool === id ? ' is-on' : ''}" type="button" data-cpl="tool" data-tool="${id}">
        ${icon}${label}
      </button>`;
    return `
      <div class="cpl-tools">
        <span class="cpl-tools__label">Tools</span>
        ${pill('about', ICON.info, 'About the lesson')}
        ${pill('course', ICON.book, 'About the course')}
        ${pill('notes', ICON.note, 'Notes')}
        <span class="cpl-tools__rule"></span>
        <button class="cpl-pill cpl-pill--ai" type="button" data-cpl="ai" data-ask="Summarise this lesson">${ICON.spark}Summarise this lesson</button>
        <button class="cpl-pill cpl-pill--ai" type="button" data-cpl="ai" data-ask="Give me examples">${ICON.spark}Give me examples</button>
        <span class="cpl-tools__grow"></span>
        <button class="cpl-icon-btn" type="button" data-cpl="vote" data-vote="up" aria-label="Helpful" data-tooltip="Helpful">${ICON.up}</button>
        <button class="cpl-icon-btn" type="button" data-cpl="vote" data-vote="down" aria-label="Not helpful" data-tooltip="Not helpful">${ICON.down}</button>
      </div>`;
  }

  /* ---------------------------------------------------------------------------
     The tool panel. Three tools, all of them backed by a record — see the header
     note on what is deliberately not here.
     ------------------------------------------------------------------------ */

  const TOOL_TITLE = { about: 'About the lesson', course: 'About this course', notes: 'Notes' };

  function panelHtml() {
    if (!st.tool) { return ''; }
    return `
      <aside class="cpl-panel">
        <div class="cpl-panel__head">
          <span class="cpl-panel__title">${TOOL_TITLE[st.tool] || ''}</span>
          <button class="cpl-icon-btn" type="button" data-cpl="tool-close" aria-label="Close">${ICON.close}</button>
        </div>
        <div class="cpl-panel__body">
          ${st.tool === 'about' ? aboutHtml() : st.tool === 'course' ? courseHtml() : notesHtml()}
        </div>
      </aside>`;
  }

  function rowHtml(k, v) {
    return v ? `<div class="cpl-kv"><span class="cpl-kv__k">${esc(k)}</span><span class="cpl-kv__v">${esc(v)}</span></div>` : '';
  }

  function aboutHtml() {
    const l = cur();
    if (!l) { return ''; }
    const o = l.object || {};
    return `
      <div class="cpl-about">
        <h3 class="cpl-about__title">${esc(l.title)}</h3>
        <p class="cpl-about__meta">${esc(l.typeLabel)}${
          l.durationMinutes ? `<span class="cpl-sep"></span>${esc(durationLabel(l.durationMinutes))}` : ''}</p>
        ${l.descriptionHtml ? `<div class="cpl-about__desc">${l.descriptionHtml}</div>` : ''}
        <div class="cpl-panel__rule"></div>
        ${rowHtml('In section', l.sectionTitle)}
        ${rowHtml('Provider', o.provider)}
        ${rowHtml('Language', (o.languages || [])[0])}
        ${l.itemType === 'assessment' && l.assessment
          ? rowHtml('To pass', l.assessment.passingScore != null ? l.assessment.passingScore + '%' : '')
          : ''}
        ${(l.skills || []).length ? `
          <div class="cpl-panel__rule"></div>
          <p class="cpl-about__k">Skills this builds</p>
          <div class="cpl-chips">${l.skills.map(s => `<span class="sds-pill">${esc(s)}</span>`).join('')}</div>` : ''}
      </div>`;
  }

  function courseHtml() {
    const s = stats();
    const ins = (course.contributors || [])[0] || null;
    return `
      <div class="cpl-about">
        <h3 class="cpl-about__title">${esc(course.title || '')}</h3>
        ${course.description ? `<p class="cpl-about__desc">${esc(course.description)}</p>` : ''}
        <div class="cpl-panel__rule"></div>
        ${rowHtml('Lessons', String(lessons.length))}
        ${rowHtml('Duration', timeLabel(LMSCourseOutline.totalMinutes(lessons)))}
        ${rowHtml('Progress', `${s.done} of ${s.total} complete`)}
        ${rowHtml('Level', ({ beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' })[course.difficulty] || '')}
        ${ins ? `
          <div class="cpl-panel__rule"></div>
          <p class="cpl-about__k">Instructor</p>
          <div class="cpl-person">
            ${ins.imageUrl ? `<img src="${esc(ins.imageUrl)}" alt="">` : `<span class="cpl-person__ini">${esc((ins.name || '?').slice(0, 1))}</span>`}
            <span class="cpl-person__name">${esc(ins.name || '')}</span>
          </div>` : ''}
      </div>`;
  }

  function notesHtml() {
    const l = cur();
    const all = progress().notes || [];
    const mine = st.noteScope === 'lesson' ? all.filter(n => n.lessonId === (l && l.id)) : all;
    return `
      <div class="cpl-notes">
        <div class="cpl-notes__tabs">
          <button class="cpl-tab${st.noteScope === 'lesson' ? ' is-active' : ''}" type="button" data-cpl="note-scope" data-scope="lesson">This lesson</button>
          <button class="cpl-tab${st.noteScope === 'all' ? ' is-active' : ''}" type="button" data-cpl="note-scope" data-scope="all">All notes <b>${all.length}</b></button>
        </div>
        <div class="cpl-notes__list">
          ${mine.length ? mine.map(n => `
            <div class="cpl-note">
              <div class="cpl-note__head">
                <span class="cpl-note__lesson">${esc(n.lessonTitle || '')}</span>
                <button class="cpl-icon-btn" type="button" data-cpl="note-del" data-id="${esc(n.id)}" aria-label="Delete note">${ICON.close}</button>
              </div>
              <p class="cpl-note__text">${esc(n.text)}</p>
            </div>`).join('')
          : `<div class="cpl-notes__empty">
               <p class="cpl-notes__empty-t">No notes yet</p>
               <p class="cpl-notes__empty-n">Write one below. It stays with this lesson and shows up under All notes.</p>
             </div>`}
        </div>
        <div class="cpl-notes__write">
          <textarea class="cpl-notes__box" data-cpl-note placeholder="Write a note on this lesson">${esc(st.draft)}</textarea>
          <button class="cf-btn cf-btn--primary" type="button" data-cpl="note-save" ${st.draft.trim() ? '' : 'disabled'}>Save note</button>
        </div>
      </div>`;
  }

  /* ---------------------------------------------------------------------------
     The completion modal. Shown when the last lesson is finished, or from the
     Finish course action — one place, so a course finished by either route ends
     the same way.
     ------------------------------------------------------------------------ */

  function doneHtml() {
    if (!st.showDone) { return ''; }
    const learner = (store() && store().learner()) || { name: 'You' };
    const cert = course.certificateEnabled;
    const p = progress();
    const issued = p.completedAt ? new Date(p.completedAt) : new Date();
    return `
      <div class="cpl-modal" role="dialog" aria-modal="true" aria-label="Course completed">
        <div class="cpl-modal__card">
          <div class="cpl-modal__body">
            <div class="cpl-modal__x">
              <button class="cpl-icon-btn" type="button" data-cpl="done-close" aria-label="Close">${ICON.close}</button>
            </div>
            <div class="cpl-modal__hero">
              <h2>Course completed</h2>
              <p>All done with ${esc(course.title || 'this course')}.${
                cert ? ' Your certificate is issued below.' : ''}</p>
            </div>
            ${cert ? `
              <div class="cpl-cert">
                <div class="cpl-cert__head">
                  <span>CERTIFICATE OF COMPLETION</span>
                </div>
                <div class="cpl-cert__body">
                  <div class="cpl-cert__id">
                    <span class="cpl-cert__k">Proudly presented to</span>
                    <span class="cpl-cert__who">${esc(learner.name)}</span>
                    <span class="cpl-cert__course">${esc(course.title || '')}</span>
                    <span class="cpl-cert__meta">Issued ${issued.getDate()} ${MONTHS[issued.getMonth()]} ${issued.getFullYear()}${
                      course.certificateValidityMonths
                        ? ` · valid ${course.certificateValidityMonths} month${course.certificateValidityMonths === 1 ? '' : 's'}`
                        : ' · no expiry'}</span>
                  </div>
                  <span class="cpl-cert__seal">${ICON.seal}</span>
                </div>
              </div>` : ''}
            <div class="cpl-rate">
              <p class="cpl-rate__t">How would you rate the overall experience?</p>
              <p class="cpl-rate__n">Your rating goes to L&amp;D, not to other learners.</p>
              <div class="cpl-stars">
                ${[1, 2, 3, 4, 5].map(n => `
                  <button class="cpl-star${st.rating >= n ? ' is-on' : ''}" type="button" data-cpl="rate" data-n="${n}"
                          aria-label="${n} star${n === 1 ? '' : 's'}">★</button>`).join('')}
              </div>
              <textarea class="cpl-rate__box" data-cpl-fb placeholder="What worked, and what would you change? (optional)">${esc(st.feedback)}</textarea>
            </div>
          </div>
          <div class="cpl-modal__foot">
            <button class="cf-btn" type="button" data-cpl="done-close">Back to the course</button>
            <button class="cf-btn cf-btn--primary" type="button" data-cpl="done-exit">Done</button>
          </div>
        </div>
      </div>`;
  }

  /* ---------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */

  function render() {
    /* The outline scrolls independently of everything else and a repaint would
       otherwise send it back to the top on every completion. */
    const keep = host.querySelector('.cpl-out');
    const scroll = keep ? keep.scrollTop : 0;

    if (window.LMSLoPreview) { LMSLoPreview.destroy(); }

    host.innerHTML = `
      ${barHtml()}
      <div class="cpl-body">
        ${navHtml()}
        <div class="cpl-main">
          <div class="cpl-card">
            ${stageHtml()}
            ${ctaHtml()}
            ${toolbarHtml()}
          </div>
        </div>
        ${panelHtml()}
      </div>
      ${doneHtml()}`;

    const back = host.querySelector('.cpl-out');
    if (back) { back.scrollTop = scroll; }

    mountStage();
    /* `GLB-16` binds on the document for every `[data-tooltip]`, so a repaint
       needs nothing from it — but a title that has been ellipsed does, and only
       the DOM knows which those are. */
    if (window.LMSTooltip) { LMSTooltip.markTruncated(host, '.cpl-lesson__title'); }
  }

  /* A REPAINT THAT DOES NOT TOUCH THE STAGE.
     -------------------------------------------------------------------------
     Two of the three stages are LIVE — a SCORM package mid-run and an
     assessment showing its result — and `render()` writes `innerHTML`, which
     throws both away. Completing a lesson changes the progress block, the
     floating action and the toolbar and nothing else, so those three are
     repainted in place and the stage is left alone. Without this, passing an
     assessment bounced the learner back to its intro screen and a SCORM module
     reporting "completed" restarted itself. */
  function paintChrome() {
    const nav = host.querySelector('.cpl-nav, .cpl-rail');
    if (nav) {
      const scroll = (nav.querySelector('.cpl-out') || {}).scrollTop || 0;
      nav.outerHTML = navHtml();
      const back = host.querySelector('.cpl-out');
      if (back) { back.scrollTop = scroll; }
    }
    const bar = host.querySelector('.cpl-bar');
    if (bar) { bar.outerHTML = barHtml(); }
    const card = host.querySelector('.cpl-card');
    if (card) {
      /* Removed and re-appended in order — the stage stays the first child, so
         the toolbar cannot end up above it. */
      const cta = card.querySelector('.cpl-cta');
      const tools = card.querySelector('.cpl-tools');
      if (cta) { cta.remove(); }
      if (tools) { tools.remove(); }
      card.insertAdjacentHTML('beforeend', ctaHtml() + toolbarHtml());
    }
    /* The open tool panel too — About the course prints the progress this
       repaint exists to change, and a panel left behind would disagree with the
       block beside it. Safe to redraw: the note draft lives in state, and a
       completion is never in the middle of a keystroke. */
    const panel = host.querySelector('.cpl-panel');
    if (panel && st.tool) { panel.outerHTML = panelHtml(); }
  }

  function paintModal() {
    const open = host.querySelector('.cpl-modal');
    if (open) { open.remove(); }
    if (st.showDone) { host.insertAdjacentHTML('beforeend', doneHtml()); }
  }

  /* `mount()` must run after the stage HTML is in the document — the document
     viewer binds its own toolbar and the SCORM player unzips into a container
     this only reserved. */
  function mountStage() {
    const l = cur();
    if (!l || l.missing) { return; }
    if (l.itemType === 'assessment') {
      if (!window.LMSAssessmentPlayer) { return; }
      LMSAssessmentPlayer.mount(host.querySelector('#cplAsm'), l.assessment, {
        context: 'course',
        footer: 'cplAsmFoot',
        /* A score comes back when the learner submits. A pass completes the
           lesson; a fail leaves it open, which is what makes the retry in
           `DOM-93`'s own result screen mean something. */
        onExit: score => {
          if (score) {
            store() && store().recordScore(opts.courseId, l.id, score);
            /* QUIET, because `DOM-93`'s result screen is on the stage and a full
               repaint would throw it away and re-open the intro — a learner who
               just passed would be looking at the start screen again. */
            if (score.passed) { complete(l, `Passed · ${l.title}`, true); return; }
          }
          paintChrome();
        },
      });
      return;
    }
    if (l.itemType === 'ilt') { return; }
    if (window.LMSLoPreview) {
      LMSLoPreview.mount(l.object, {
        scormHostId: 'cplScorm',
        /* THE PACKAGE SAYS WHEN IT IS DONE. A SCORM module sets
           `cmi.core.lesson_status` (or 2004's `cmi.completion_status`) when the
           learner finishes it, and `DOM-94` already runs a real runtime — so the
           completion is reported rather than asked for. The manual CTA stays:
           a package that never reports, and every other object type, still needs
           it. Quiet, or the repaint would unmount the running package. */
        onScorm: entry => {
          if (!entry || entry.call !== 'SetValue') { return; }
          if (!/lesson_status|completion_status|success_status/.test(entry.key)) { return; }
          if (!/^(completed|passed)$/i.test(String(entry.value).trim())) { return; }
          if (isDone(l)) { return; }
          complete(l, `Completed · ${l.title}`, true);
        },
      });
    }
  }

  /* ---------------------------------------------------------------------------
     Actions
     ------------------------------------------------------------------------ */

  function go(seq) {
    if (seq < 0 || seq >= lessons.length) { return; }
    st.cur = seq;
    st.draft = '';
    /* A tool panel is about the lesson it was opened on, so it closes with it —
       except About the course, which is the one tool that outlives a lesson. */
    if (st.tool === 'about' || st.tool === 'notes') { st.tool = null; }
    store() && store().open(opts.courseId, lessons[seq].id);
    render();
    if (opts.onLesson) { opts.onLesson(lessons[seq]); }
  }

  function complete(l, message, quiet) {
    store() && store().markComplete(opts.courseId, l.id);
    if (window.LMSToast) { LMSToast.show(message || `Lesson complete · ${l.title}`); }
    paintChrome();
    if (stats().allDone) { finish(); }
  }

  function finish() {
    store() && store().finish(opts.courseId, { rating: st.rating, feedback: st.feedback });
    st.showDone = true;
    paintChrome();
    paintModal();
  }

  /* ---------------------------------------------------------------------------
     Events. One delegated listener set on the host, which is also the root every
     panel is rendered INSIDE — a panel built as a sibling of the listener root
     renders perfectly and does nothing at all (§16).
     ------------------------------------------------------------------------ */

  function bind() {
    onClick = e => {
      const hit = e.target.closest('[data-cpl]');
      if (!hit || !host.contains(hit)) { return; }
      const act = hit.dataset.cpl;
      const l = cur();

      switch (act) {
        case 'exit': if (opts.onExit) { opts.onExit(); } return;
        case 'prev': go(st.cur - 1); return;
        case 'next': go(st.cur + 1); return;
        case 'go': go(Number(hit.dataset.seq)); return;
        case 'sec': {
          const i = Number(hit.dataset.i);
          const sec = sections[i];
          const open = st.openSections[i] === undefined
            ? sec.lessons.indexOf(cur()) !== -1 : st.openSections[i];
          st.openSections[i] = !open;
          render();
          return;
        }
        case 'nav-collapse': st.navCollapsed = true; render(); return;
        case 'nav-expand': st.navCollapsed = false; render(); return;
        case 'tool': {
          const id = hit.dataset.tool;
          st.tool = st.tool === id ? null : id;
          /* The outline gives way to the tool rather than squeezing the stage —
             the prototype's rule, and the reason the rail says TOOL OPEN. */
          if (st.tool) { st.navCollapsed = true; }
          render();
          return;
        }
        case 'tool-close': st.tool = null; render(); return;
        case 'complete': if (l) { complete(l); } return;
        case 'finish': if (l && !isDone(l)) { complete(l); } else { finish(); } return;
        case 'register':
          if (window.LMSToast) { LMSToast.show('Preview — registering is not wired here.'); }
          return;
        case 'vote':
          if (window.LMSToast) {
            LMSToast.show(hit.dataset.vote === 'up' ? 'Marked helpful — noted.' : 'Marked not helpful — noted.');
          }
          return;
        case 'ai': {
          const q = hit.dataset.ask;
          if (window.LMSAiPanel) { LMSAiPanel.open(); LMSAiPanel.ask(q); }
          return;
        }
        case 'note-scope': st.noteScope = hit.dataset.scope; render(); return;
        case 'note-save': {
          const text = st.draft.trim();
          if (!text || !l) { return; }
          store() && store().addNote(opts.courseId, { text, lessonId: l.id, lessonTitle: l.title });
          st.draft = '';
          render();
          return;
        }
        case 'note-del':
          store() && store().deleteNote(opts.courseId, hit.dataset.id);
          render();
          return;
        case 'rate':
          st.rating = Number(hit.dataset.n);
          store() && store().finish(opts.courseId, { rating: st.rating, feedback: st.feedback });
          paintModal();
          return;
        case 'done-close': st.showDone = false; paintModal(); return;
        case 'done-exit':
          store() && store().finish(opts.courseId, { rating: st.rating, feedback: st.feedback });
          if (opts.onExit) { opts.onExit(); }
          return;
        default: return;
      }
    };

    /* The note box and the feedback box repaint on every keystroke if they go
       through `render()`, which loses the caret — so the draft is held in state
       and the field is left alone. Only the Save button's disabled state has to
       follow, and it is toggled in place. */
    onInput = e => {
      if (e.target.matches('[data-cpl-note]')) {
        st.draft = e.target.value;
        const btn = host.querySelector('[data-cpl="note-save"]');
        if (btn) { btn.disabled = !st.draft.trim(); }
        return;
      }
      if (e.target.matches('[data-cpl-fb]')) { st.feedback = e.target.value; }
    };

    /* ← and → move between lessons, the way every player does. Ignored while a
       field has focus, or the arrow keys inside the note box would navigate. */
    onKey = e => {
      if (st.showDone) { return; }
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) { return; }
      if (e.key === 'ArrowLeft') { go(st.cur - 1); }
      if (e.key === 'ArrowRight') { go(st.cur + 1); }
    };

    host.addEventListener('click', onClick);
    host.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
  }

  /* ---------------------------------------------------------------------------
     `GLB-27` provider. The two AI pills are the only ones on the toolbar, and
     without a provider they hit the panel's fallback — "I do not have that wired
     up yet" — which reads as a broken pill rather than as an unwired product.

     WHAT IT ANSWERS WITH IS THE LESSON'S OWN AUTHORED DESCRIPTION, sentence by
     sentence, plus the skills it is tagged to. Nothing is generated: there is no
     model here, and a canned paragraph about a course the admin actually wrote
     would be the panel inventing content on a learner's screen. The note block
     says so, the same way the panel's greeting does.
     ------------------------------------------------------------------------ */

  function registerAi() {
    if (!window.LMSAiPanel || registerAi.done) { return; }
    registerAi.done = true;
    LMSAiPanel.register({
      id: 'crs08-lesson',
      match: /summar|example|explain|practice|this lesson/i,
      plan: () => {
        const l = cur();
        if (!l) { return null; }
        /* Split on the author's own BLOCK boundaries before stripping tags — a
           bulleted list has no full stops in it, so a sentence split runs every
           bullet into one paragraph and the answer reads as a wall. */
        const points = String(l.descriptionHtml || '')
          .replace(/<\/(p|li|h[1-6]|div)>/gi, '\u0001')
          .replace(/<br\s*\/?>/gi, '\u0001')
          .replace(/<[^>]*>/g, ' ')
          .split('\u0001')
          .map(t => t.replace(/\s+/g, ' ').trim())
          .filter(t => t.length > 2)
          .slice(0, 5);
        if (!points.length) {
          return {
            agentName: 'Lesson Assistant', thinkingMs: 900,
            steps: ['Opening ' + l.title, 'Looking for a description to read'],
            blocks: [
              { kind: 'text', text: 'This lesson has no description on its record, so there is nothing for me to read back.' },
              { kind: 'note', text: 'I summarise what the author wrote — I do not generate lesson content.' },
            ],
          };
        }
        return {
          agentName: 'Lesson Assistant', thinkingMs: 1200,
          steps: ['Opening ' + l.title, 'Reading the description', 'Pulling out the main points'],
          blocks: [
            { kind: 'text', text: `${l.title} — ${l.typeLabel}${l.durationMinutes ? ', ' + durationLabel(l.durationMinutes) : ''}.` },
            { kind: 'list', title: 'What it covers', items: points.map(t => ({ title: t })) },
            (l.skills || []).length
              ? { kind: 'text', text: 'It counts towards: ' + l.skills.join(', ') + '.' }
              : { kind: 'text', text: 'It is not tagged to a skill yet.' },
            { kind: 'note', text: 'Read back from the description the author wrote. Nothing here is generated.' },
          ],
        };
      },
    });
  }

  /* ---------------------------------------------------------------------------
     Mount
     ------------------------------------------------------------------------ */

  function mount(hostEl, options) {
    destroy();
    host = typeof hostEl === 'string' ? document.getElementById(hostEl) : hostEl;
    opts = options || {};
    course = opts.details || {};

    const read = LMSCourseOutline.read(opts.outline || []);
    lessons = read.lessons;
    sections = read.sections;

    if (store()) { store().init(window.LMS_DEMO_LEARNER); }

    /* Where to open. An explicit lesson wins (the detail page's contents list
       links to one); otherwise the first unfinished lesson, which is what
       "Resume" means; otherwise the first. A finished course opens on its last
       lesson rather than bouncing to the top. */
    const p = progress();
    let start = 0;
    if (opts.lessonId) {
      const i = lessons.findIndex(l => l.id === opts.lessonId);
      if (i >= 0) { start = i; }
    } else {
      const next = lessons.findIndex(l => p.completedItemIds.indexOf(l.id) === -1);
      start = next >= 0 ? next : Math.max(0, lessons.length - 1);
    }

    st = {
      cur: start, navCollapsed: false, tool: null, openSections: {},
      noteScope: 'lesson', draft: '', showDone: false,
      rating: p.rating || 0, feedback: p.feedback || '',
    };

    host.classList.add('cpl');
    registerAi();
    bind();
    if (lessons[start]) { store() && store().open(opts.courseId, lessons[start].id); }
    render();

    return { go, render, lessons, state: () => st, destroy };
  }

  function destroy() {
    if (!host) { return; }
    host.removeEventListener('click', onClick);
    host.removeEventListener('input', onInput);
    document.removeEventListener('keydown', onKey);
    if (window.LMSLoPreview) { LMSLoPreview.destroy(); }
    host = null; opts = null; st = null;
  }

  return { mount, destroy };
})();
