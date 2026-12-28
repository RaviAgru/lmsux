/* =============================================================================
   TPL-10 · Course detail — shared layout, two fillings
   -----------------------------------------------------------------------------
   Transcribed from the owner's LXP prototype (`LXP Course Prototype
   (standalone)`, the course-detail screen, 2026-09-02). One layout renders in two
   places and must not exist twice:

     `CRS-04`        the learner preview. Every region is text.
     `CRS-03.V2`     Course overview. The regions the admin owns are inputs.

   That is the whole reason this is a module and not two page functions. The
   admin's job on Course overview is to fill in the page a learner will read — so
   the authoring surface showing that page's exact silhouette is the point, and
   the moment the two are written separately they start to diverge in the details
   that matter (where the description wraps, how long a title can be before the
   hero breaks).

   HOW THE TWO FILLINGS WORK: **slots**. The layout owns the structure; the host
   passes the contents of the editable regions. The learner page passes escaped
   text, the builder passes its own `field()`-rendered inputs — so this module
   never needs to know what a `.cb-field` is, and the builder's form primitives
   stay where they are.

     LMSCourseDetail.html({
       title, description,            // strings, or slot HTML when editing
       slots: { title, description, thumb, about, extras },
       media: { url, kind: 'image' | 'video' },   // the hero strip; gradient when absent
       meta:  { duration, level, content, format },
       outcomes: ['…'],              // What you'll learn
       skills:   [{ name, from, to }],
       modules:  [{ n, title, meta, description, items:[{ icon, title, duration }] }],
       cta:      { label, note } | null,   // learner only
       editable: false,
     })

   SECTIONS, in the prototype's order. Anything with nothing to show is omitted
   rather than rendered empty — except in `editable` mode, where an empty section
   is exactly where the admin has to type, so it stays and says so.

     hero        thumbnail / preview video · title · description · CTA · meta strip
     outcomes    What you'll learn — a ticked two-column list
     skills      Skills you'll build — one card per skill, from → to
     content     Course content — numbered module accordion
     prose       About the course · Who this is for · Prerequisites

   🚩 §12.60: the skill cards read "Beginner → Intermediate", which needs the
   LEARNER's current level. A course record has only the target. Rendered as
   `→ target` with "New skill" when no current level is supplied.
   ============================================================================= */

window.LMSCourseDetail = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const ICON = {
    tick: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 12.5 9.5 18 20 6.5"/></svg>',
    chevron: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    seal: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M9 14.5 8 22l4-2 4 2-1-7.5"/></svg>',
    info: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    /* The Darwin AI mark, the same exported asset `ASM-02.B`'s Build with AI
       link and the global header use. An `<img>`, not an inline SVG, and it does
       NOT tint: it is a gradient the brand owns, and a `currentColor` version of
       it would be a different mark. */
    ai: '<img src="../src/assets/img/sds-icon-darwin-ai.svg" width="14" height="14" alt="">',
    pencil: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    people: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 8.5a3 3 0 0 1 0 6M18.5 20a6.2 6.2 0 0 0-2-4.6"/></svg>',
    arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    save: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v17l-6-4.5L6 21z"/></svg>',
    share: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    /* A filled star. The rating draws five of these and part-fills the last by
       CLIPPING a second copy — see `ratingHtml` for why not a gradient. */
    star: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.6l1.9 4.1 4.5.5-3.4 3 1 4.4L8 11.3 4 13.6l1-4.4-3.4-3 4.5-.5z"/></svg>',
    award: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 22l5-2.5L17 22l-1.5-8.5"/></svg>',
    clock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  };

  /**
   * @param {object} o see the header block.
   * @returns {string} the whole page's inner HTML, one column.
   */
  /**
   * TWO COLUMNS, from the owner's `LXP Course - Happy Flow` layout (2026-09-07).
   *
   * This replaces the single-column stack transcribed from the earlier
   * prototype. The change is structural, not cosmetic: the earlier page read as
   * a document you scroll — hero, then outcomes, then skills, then content —
   * and the new one reads as a course you are about to start. Everything that
   * answers "what IS this and can I start it" is pulled into a sticky right
   * column (artwork · progress · the start button · skills · instructor) and the
   * left column is what you read (about it, and what is in it).
   *
   * The dark band replaces the hero card. The title, the assignment pills and
   * the learner count sit ON it, and the artwork card straddles its lower edge
   * from the right column — which is why the band and the columns are siblings
   * rather than the band containing them.
   *
   * WHAT IS OMITTED, and it is a decision not an oversight (owner call
   * 2026-09-07, "only what has a source"): the design also draws a star rating,
   * a "Certificate You'll Earn" card, "48 people from your organisation took
   * this in the last 90 days", the instructor's role and an "Offered by" logo.
   * A course record backs none of those five, and this page's own rule is that
   * every figure on it is derived from the built course — a learner page that
   * could claim a rating nobody gave it is the one number nobody could trust.
   * They are recorded as §12.78 and the regions are simply absent. Peer reviews
   * and the FAQ are out of scope by the same call.
   */
  /**
   * THE LAYOUT, rebuilt to the owner's `Happy Flow Prototype (standalone) (3)`
   * (handover 2026-10-21, "build it exactly like in the html file").
   * ---------------------------------------------------------------------------
   * The dark charcoal band is gone. What replaces it is a WASH — a 460px
   * #d9efff gradient fading to nothing over a field of line-art doodles — with
   * the title, the rating, the team strip and the certificate flag sitting on
   * white type over it, and a bordered 320px card carrying the artwork, the
   * facts and the one button.
   *
   * 🚩 THE FLOATING CARD IS THE RAIL'S FIRST CHILD, not an absolutely
   * positioned sibling of the hero, and that is the one place this build
   * departs from the prototype's DOM on purpose. The prototype pins it with
   * `position:absolute; top:calc(100% - 90px); right:8px` and then pushes the
   * rail down by a HARD-CODED `margin-top:472px` to clear it — 452px of card
   * plus the 20px column gap. That number is only true for a card with exactly
   * seven fact rows. Ours is data-driven (a course with no credits and no
   * certificate has five), so a fixed offset would leave a gap or an overlap on
   * most real courses.
   *
   * The geometry is identical either way, which is why the swap is safe:
   *   · the card's top is `hero bottom − 90`, and `.cdx-cols` is pulled up by
   *     exactly `-90px` — so the card top and the column top are the same line.
   *   · the card is 320px and the rail is `clamp(260px, 34%, 320px)`.
   *   · the prototype's card sits at `right:8px` inside a hero with `margin:0
   *     16px`, so its right edge is `page − 24`; `.cdx-cols` has `padding-right:
   *     24px`, so the rail's right edge is `page − 24`. The same line again.
   * The hero keeps the prototype's `padding-bottom:130px`, which is what
   * reserves the space the card hangs in.
   *
   * WHAT NOW HAS A SOURCE, and what still does not. §12.78 (2026-09-07, "only
   * what has a source") omitted the rating, the team strip, the certificate
   * card, the instructor's role and the vendor logo because no course record
   * backed them. Four of those five are backed NOW — `provider`, `category`,
   * `credits` and the certificate settings are all fields `CRS-03` writes — so
   * they are rendered from the record like everything else. The rating, the
   * team strip, peer reviews, the FAQ, prerequisites and related courses are
   * still unbacked and are rendered from a seeded demo on the owner's call of
   * 2026-10-21: this page is a PREVIEW of a learner's page, and a preview that
   * silently drops six of its regions does not show the admin what they are
   * publishing. 🚩 They are marked `data-cdx-demo` in the DOM so the day a real
   * source arrives it is greppable. See §12.78.
   */
  function html(o) {
    const opts = o || {};
    const ed = !!opts.editable;
    return `
      <div class="cdx${ed ? ' cdx--edit' : ''}">
        ${barHtml(opts)}
        ${heroHtml(opts, ed)}
        <div class="cdx-cols">
          <main class="cdx-main">
            ${aboutHtml(opts, ed)}
            ${outlineHtml(opts)}
            ${prereqHtml(opts)}
            ${reviewsHtml(opts)}
            ${faqHtml(opts)}
            ${relatedHtml(opts)}
            ${proseHtml(opts, ed)}
          </main>
          <aside class="cdx-rail">
            ${factsCardHtml(opts, ed)}
            ${instructorHtml(opts)}
            ${skillsCardHtml(opts, ed)}
            ${competenciesCardHtml(opts, ed)}
            ${certCardHtml(opts)}
          </aside>
        </div>
      </div>`;
  }

  /* The sticky strip. `position:sticky; top:0; height:0` — it takes no space in
     the flow and the 48px bar inside it overhangs, which is how the prototype
     keeps it from pushing the wash down by its own height. It carries the
     SECOND copy of the title and of the CTA, for when the hero has scrolled
     away; `···` is the collapsed "Learning" crumb. */
  function barHtml(o) {
    const cta = o.cta;
    return `
      <div class="cdx-bar">
        <div class="cdx-bar__in">
          <span class="cdx-bar__dots" aria-hidden="true">···</span>
          <span class="cdx-bar__sep" aria-hidden="true">/</span>
          <span class="cdx-bar__crumb">Courses</span>
          <span class="cdx-bar__sep" aria-hidden="true">/</span>
          <span class="cdx-bar__title">${esc(o.title || 'Untitled course')}</span>
          <span class="cdx-bar__spacer"></span>
          ${cta ? ctaHtml(cta, 'cdx-bar__cta') : ''}
        </div>
      </div>`;
  }

  function heroHtml(o, ed) {
    const slot = o.slots || {};
    const L = o.learner || null;
    const crumb = (o.crumb || []).filter(Boolean);
    const pills = [];
    if (L && L.assigned) { pills.push(['Assigned to you', 'assigned']); }
    if (L && L.dueLabel) { pills.push([`Due by ${L.dueLabel}`, 'due']); }
    return `
      <header class="cdx-hero">
        ${/* Two decorative layers, both inert. The wash is a plain gradient; the
             doodle field is the SAME line-art tile the prototype uses, applied
             as a mask over a flat blue so it tints with the brand rather than
             being a coloured image. Masked twice — once left-to-right so it
             fades in across the page, once top-to-bottom so it stops before the
             text — composited with `intersect`. */''}
        <div class="cdx-hero__wash" aria-hidden="true"></div>
        <div class="cdx-hero__doodle" aria-hidden="true"><span></span></div>
        <div class="cdx-hero__body">
          <div class="cdx-hero__crumb">
            ${crumb.map((c, i) => `${i ? '<span class="cdx-hero__sep" aria-hidden="true">/</span>' : ''}<span>${esc(c)}</span>`).join('')}
            ${/* 🚩 SHARE IS OPT-OUT (owner call 2026-12-15: *"remove this button
                 in the preview pages since it does not make sense on the admin
                 side"*). The learner shares a course with a colleague; an admin
                 previewing it is not that person, and the admin has *Copy link*
                 in their own menus. The template keeps it for the learner
                 filling — `share: false` is the admin preview's call. */''}
            ${o.share === false ? '' : `<span class="cdx-hero__spacer"></span>
            <button class="cdx-share" type="button"
                    aria-label="Share course" data-tooltip="Share course">${ICON.share}</button>`}
          </div>
          <div class="cdx-hero__id">
            ${slot.title || `<h1 class="cdx-hero__title">${esc(o.title || 'Untitled course')}</h1>`}
            ${pills.map(([t, k]) => `<span class="cdx-pill cdx-pill--${k}">${esc(t)}</span>`).join('')}
          </div>
          ${/* 🚩 THE ONE-LINE DESCRIPTION STAYS ON THE HERO, and that is this
               layout's one knowing departure from the reference's rendered
               state. The prototype draws no lead here — its `descInBanner`
               flag is false, and the long prose in the About card is all it
               shows. But a course record carries BOTH `description` (one line)
               and `fullDescription` (the prose), and the About card renders
               only the second — so transcribing the reference exactly would
               have deleted the short description from the learner's page
               entirely, with no other surface showing it.
               The prototype supports this state itself (the flag exists and
               the markup with it), and the 2026-09-07 owner call that put the
               description on the band is unreversed. Kept, therefore, as the
               option rather than as an addition. */''}
          ${slot.description || (o.description
            ? `<p class="cdx-hero__lead">${esc(o.description)}</p>` : '')}
          ${heroMetaHtml(o)}
        </div>
      </header>`;
  }

  /* Rating · team · certificate flag. One row, 16px apart, each half omitted
     when its source is missing — a course with no certificate should not say
     "Certificate available" and a brand-new one should not claim a rating. */
  function heroMetaHtml(o) {
    const r = o.rating || null;
    const team = o.team || null;
    const cert = o.certificate && o.certificate.enabled;
    const bits = [];
    if (r && r.value) { bits.push(ratingHtml(r)); }
    if (team && team.label) { bits.push(teamHtml(team)); }
    if (cert) {
      bits.push(`<span class="cdx-flag">${ICON.award}Certificate available</span>`);
    }
    if (!bits.length) { return ''; }
    return `<div class="cdx-hero__meta">${bits.join('')}</div>`;
  }

  /* Five stars, the last one PART-FILLED by clipping a second copy rather than
     by an SVG gradient: a gradient needs a document-unique id, and this page can
     render twice (the preview iframe inside `CRS-10`), where duplicate ids make
     the second one inherit the first's fill. A clip is just a width. */
  function ratingHtml(r) {
    const v = Math.max(0, Math.min(5, Number(r.value) || 0));
    let stars = '';
    for (let i = 1; i <= 5; i++) {
      const frac = Math.max(0, Math.min(1, v - (i - 1)));
      if (frac >= 1) { stars += `<span class="cdx-star">${ICON.star}</span>`; }
      else if (frac <= 0) { stars += `<span class="cdx-star is-off">${ICON.star}</span>`; }
      else {
        stars += `<span class="cdx-star is-half"><span class="cdx-star__base">${ICON.star}</span>` +
                 `<span class="cdx-star__fill" style="width:${(frac * 100).toFixed(0)}%">${ICON.star}</span></span>`;
      }
    }
    return `
      <span class="cdx-rate" data-cdx-demo="rating">
        <span class="cdx-rate__stars" role="img" aria-label="Rated ${esc(v)} out of 5">${stars}</span>
        <span class="cdx-rate__v">${esc(r.value)}</span>
        ${r.count ? `<span class="cdx-rate__n">(${esc(r.count)})</span>` : ''}
      </span>`;
  }

  function teamHtml(t) {
    const faces = (t.avatars || []).slice(0, 4);
    return `
      <span class="cdx-team" data-cdx-demo="team">
        <span class="cdx-team__faces">
          ${faces.map(u => `<img class="cdx-team__face" src="${esc(u)}" alt="" loading="lazy">`).join('')}
          ${t.extra ? `<span class="cdx-team__more">+${esc(t.extra)}</span>` : ''}
        </span>
        ${esc(t.label)}
      </span>`;
  }

  /**
   * The facts card — artwork, vendor chip, the key/value list and the CTA.
   *
   * The seven rows are the prototype's, in its order, and every one of them is
   * a field the record carries: Category, Lessons, Duration, Level, Languages,
   * Certificate, Credits. A row with no value is dropped rather than shown with
   * a dash, because this card is read as "what am I getting" and an empty row
   * answers nothing. Lessons and Duration keep the info dot they have always
   * had — they are COUNTED from the content, and an admin who tries to correct
   * a duration is looking for a field that does not exist.
   */
  function factsCardHtml(o, ed) {
    const slot = o.slots || {};
    const media = o.media || {};
    const meta = o.meta || {};
    const cert = o.certificate || {};
    const rows = [
      { k: 'Category', v: meta.category },
      { k: 'Lessons', v: meta.lessons, info: 'Counted from the course structure.' },
      { k: 'Duration', v: meta.duration, info: 'Added up from the learning objects in this course.' },
      { k: 'Level', v: meta.level, setting: 'difficultyLevel' },
      { k: 'Languages', v: meta.languages },
      { k: 'Certificate', v: cert.enabled ? (cert.issued || 'On completion') : '' },
      { k: 'Credits', v: meta.credits },
    ].filter(c => c.v);
    return `
      <div class="cdx-card" data-cdt-sec="summary">
        <div class="cdx-card__media${media.url ? ' is-set' : ''}">
          ${slot.thumb || mediaHtml(media, o.title)}
          ${o.provider ? `<span class="cdx-card__vendor">${esc(o.provider)}</span>` : ''}
        </div>
        ${slot.thumbFoot || ''}
        ${rows.length ? `
          <dl class="cdx-facts">
            ${rows.map(c => `
              <div class="cdx-facts__row">
                <dt class="cdx-facts__k">${esc(c.k)}${c.info
                  ? `<span class="cdx-facts__info" tabindex="0" role="note"
                       aria-label="${esc(c.info)}" data-tooltip="${esc(c.info)}">${ICON.info}</span>` : ''}</dt>
                <dd class="cdx-facts__v"><span>${esc(c.v)}</span>${ed && c.setting
                  ? `<button class="cdx-facts__edit" type="button" data-cdt-setting-go="${esc(c.setting)}"
                       aria-label="Edit ${esc(c.k)}" data-tooltip="Edit ${esc(c.k)}">${ICON.pencil}</button>` : ''}</dd>
              </div>`).join('')}
          </dl>` : ''}
        ${!ed && o.cta ? ctaHtml(o.cta, 'cdx-card__cta') : ''}
        ${!ed && o.cta && o.cta.note ? `<p class="cdx-card__note">${esc(o.cta.note)}</p>` : ''}
      </div>`;
  }

  /* A link when it has somewhere to go, a button otherwise — `CRS-03.V2`'s
     overview passes no href and an admin cannot enrol. Unchanged rule, new
     class: the bar and the card wear the same control at two sizes. */
  function ctaHtml(cta, cls) {
    const inner = esc(cta.label);
    return cta.href
      ? `<a class="cf-btn cf-btn--primary cdx-cta ${cls}" href="${esc(cta.href)}">${inner}</a>`
      : `<button class="cf-btn cf-btn--primary cdx-cta ${cls}" type="button">${inner}</button>`;
  }

  function mediaHtml(media, title) {
    if (!media || !media.url) { return '<span class="cdx-card__ph" aria-hidden="true"></span>'; }
    if (media.kind === 'video') {
      return `<video class="cdx-card__img" src="${esc(media.url)}" muted playsinline
                     preload="metadata" aria-label="${esc(title || '')} preview"></video>`;
    }
    return `<img class="cdx-card__img" src="${esc(media.url)}" alt="" loading="lazy">`;
  }

  /* About the Course — the prose, a hairline, then the ticked objectives. The
     rule is INSIDE the prose block in the prototype (a 12px top margin on a 1px
     line), not a gap between two sections, which is why it is drawn here rather
     than as a border on the list. */
  function aboutHtml(o, ed) {
    const slot = o.slots || {};
    const about = slot.about || (o.about ? `<div class="cdx-prose">${o.about}</div>` : '');
    const outcomes = outcomesHtml(o, ed);
    if (!about && !outcomes) { return ''; }
    const auto = ed && o.autofill ? `
      <button class="cdt-addlink cdx-sec__act" type="button" data-cdt-autofill
              aria-label="Autofill the description and objectives with AI">
        ${ICON.ai} Autofill
      </button>` : '';
    return `
      <section class="cdx-sec cdx-about" data-cdt-sec="about">
        <div class="cdx-sec__head">
          <h2 class="cdx-sec__title">About the Course</h2>
          ${auto}
        </div>
        ${/* The hairline belongs to the PAIR, not to the prose: it separates what
             the course is from what you will be able to do, and a course with
             no objectives yet would otherwise end on a rule with nothing under
             it. So the class that draws it is only added when both halves are
             there. */''}
        ${about ? `<div class="cdx-about__prose${outcomes ? ' has-rule' : ''}">${about}</div>` : ''}
        ${outcomes}
      </section>`;
  }

  /**
   * Course Outline.
   *
   * "Course Outline" is the prototype's heading and it comes back with this
   * layout — 2026-09-08 renamed it to "Course content" on the argument that
   * `TPL-10`'s spec and the sitemap both said so, and the owner's new reference
   * says Outline in the card AND in the left rail, so the rename is reverted
   * rather than re-argued.
   *
   * Each module is a bordered row that OPENS; the open one is tinted and keeps
   * its border, the closed ones are hairline-separated only. The progress ring
   * reads `done/total` from the items the host marked `done`, so it is the same
   * fact as the lesson ticks rather than a second count.
   */
  function outlineHtml(o) {
    const mods = o.modules || [];
    if (!mods.length) {
      return `
        <section class="cdx-sec" data-cdt-sec="content">
          <h2 class="cdx-sec__title">Course Outline</h2>
          <p class="cdt-empty">Nothing in the course yet. What you add on Course structure appears
            here, in the order a learner works through it.</p>
        </section>`;
    }
    const lessons = mods.reduce((n, m) => n + (m.items || []).length, 0);
    return `
      <section class="cdx-sec cdx-outline" data-cdt-sec="content">
        <div class="cdx-sec__head">
          <h2 class="cdx-sec__title">Course Outline</h2>
          <span class="cdx-sec__meta">
            <span>${mods.length} module${mods.length === 1 ? '' : 's'}</span>
            <span class="cdx-bullet" aria-hidden="true"></span>
            <span>${lessons} lesson${lessons === 1 ? '' : 's'}</span>
          </span>
        </div>
        <div class="cdx-mods">
          ${mods.map((m, i) => modHtml(m, i)).join('')}
        </div>
      </section>`;
  }

  function modHtml(m, i) {
    const items = m.items || [];
    const done = items.filter(it => it.done).length;
    const open = i === 0;
    return `
      <div class="cdx-mod${open ? ' is-open' : ''}">
        <button class="cdx-mod__head" type="button" data-cdt-mod="${i}" aria-expanded="${open}">
          <span class="cdx-ring" aria-hidden="true">${done && done === items.length
            ? `<span class="cdx-ring__tick">${ICON.tick}</span>`
            : `<span class="cdx-ring__n">${done}/${items.length}</span>`}</span>
          <span class="cdx-mod__id">
            <span class="cdx-mod__title">${esc(m.title)}</span>
            ${m.meta ? `<span class="cdx-mod__meta">${metaRun(m.meta)}</span>` : ''}
          </span>
          <span class="cdx-mod__chev" aria-hidden="true">${ICON.chevron}</span>
        </button>
        <div class="cdx-mod__body">
          ${m.description ? `<p class="cdx-mod__desc">${esc(m.description)}</p>` : ''}
          ${items.map((it, k) => lessonHtml(it, k, items.length)).join('')}
        </div>
      </div>`;
  }

  /* The connector is drawn by the ROW, not by the list: two absolutely
     positioned hairlines above and below the node, each suppressed on the end
     it would dangle from. Drawing one line down the whole column instead would
     have to stop short of the first and last node by exactly half a node, which
     is the kind of number that stops being true when the node size changes. */
  function lessonHtml(it, k, n) {
    const tag = it.href ? 'a' : 'div';
    const attr = it.href ? ` href="${esc(it.href)}"` : '';
    return `
      <${tag} class="cdx-lesson${it.href ? ' is-link' : ''}${it.done ? ' is-done' : ''}"${attr}>
        <span class="cdx-lesson__rail" aria-hidden="true">
          ${k > 0 ? '<span class="cdx-lesson__line cdx-lesson__line--up"></span>' : ''}
          ${k < n - 1 ? '<span class="cdx-lesson__line cdx-lesson__line--down"></span>' : ''}
          <span class="cdx-lesson__node">${it.done ? ICON.tick : (it.icon || '')}</span>
        </span>
        <span class="cdx-lesson__id">
          <span class="cdx-lesson__title">${esc(it.title)}</span>
          <span class="cdx-lesson__meta">${[it.kind, it.duration].filter(Boolean)
            .map(x => `<span>${esc(x)}</span>`).join('<span class="cdx-bullet" aria-hidden="true"></span>')}</span>
        </span>
      </${tag}>`;
  }

  /* "3 lessons · 30 min" arrives from the host as one string with a middot. The
     prototype draws a 1px rule between the halves instead, so the separator is
     re-made rather than printed. */
  function metaRun(s) {
    return String(s).split('·').map(x => `<span>${esc(x.trim())}</span>`)
      .join('<span class="cdx-bullet" aria-hidden="true"></span>');
  }

  /* --- the four demo regions (§12.78, owner call 2026-10-21) --------------- */

  function prereqHtml(o) {
    const list = o.prerequisites || [];
    if (!list.length) { return ''; }
    return `
      <section class="cdx-sec" data-cdt-sec="prerequisites" data-cdx-demo="prerequisites">
        <div class="cdx-sec__id">
          <h2 class="cdx-sec__title">Prerequisites</h2>
          <span class="cdx-sec__sub">Complete these before you start</span>
        </div>
        <div class="cdx-rowscroll">${list.map(courseCardHtml).join('')}</div>
      </section>`;
  }

  function relatedHtml(o) {
    const list = o.related || [];
    if (!list.length) { return ''; }
    return `
      <section class="cdx-sec" data-cdt-sec="related" data-cdx-demo="related">
        <div class="cdx-sec__id">
          <h2 class="cdx-sec__title">Related courses</h2>
          <span class="cdx-sec__sub">Picked from your skills and team</span>
        </div>
        <div class="cdx-rowscroll">${list.map(courseCardHtml).join('')}</div>
      </section>`;
  }

  /* One card, two callers. 246px fixed so a row of them scrolls rather than
     reflowing — the prototype's own behaviour, and the reason the scroller has
     negative margins: the cards' focus ring needs 4px of room the section's
     padding does not give it. */
  function courseCardHtml(c) {
    const st = c.status || '';
    const kind = st === 'Completed' ? 'done' : st === 'In progress' ? 'doing' : 'todo';
    return `
      <a class="cdx-ccard" ${c.href ? `href="${esc(c.href)}"` : ''} aria-label="${esc(c.title)}">
        <span class="cdx-ccard__media">
          ${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="" loading="lazy">` : ''}
          ${c.provider ? `<span class="cdx-ccard__vendor">${esc(c.provider)}</span>` : ''}
        </span>
        <span class="cdx-ccard__body">
          <span class="cdx-ccard__title">${esc(c.title)}</span>
          <span class="cdx-ccard__meta">
            ${ICON.clock}<span>${esc(c.duration || '')}</span>
            <span class="cdx-dot" aria-hidden="true"></span>
            <span class="cdx-ccard__kind">${esc(c.kind || 'Course')}</span>
          </span>
          ${st ? `<span class="cdx-ccard__tag cdx-ccard__tag--${kind}">${esc(st)}</span>` : ''}
        </span>
      </a>`;
  }

  function reviewsHtml(o) {
    const r = o.reviews || null;
    const items = (r && r.items) || [];
    if (!items.length) { return ''; }
    return `
      <section class="cdx-sec cdx-reviews" data-cdt-sec="reviews" data-cdx-demo="reviews">
        <div class="cdx-sec__head">
          <div class="cdx-sec__id cdx-sec__id--inline">
            <h2 class="cdx-sec__title">Peer Reviews</h2>
            ${r.average ? `<span class="cdx-sec__meta">${esc(r.average)} average</span>` : ''}
          </div>
          <button class="cdx-link" type="button">View all</button>
        </div>
        ${items.map(x => `
          <div class="cdx-review">
            <span class="cdx-review__ava"${x.imageUrl ? ` style="background-image:url('${esc(x.imageUrl)}')"` : ''}
                  role="img" aria-label="${esc(x.name)}"></span>
            <span class="cdx-review__body">
              <span class="cdx-review__who">
                <span class="cdx-review__name">${esc(x.name)}</span>
                ${x.role ? `<span class="cdx-review__role">${esc(x.role)}</span>` : ''}
                ${x.stars ? `<span class="cdx-review__stars">${esc(x.stars)}</span>` : ''}
              </span>
              <p class="cdx-review__text">${esc(x.text)}</p>
              ${x.date ? `<span class="cdx-review__date">${esc(x.date)}</span>` : ''}
            </span>
          </div>`).join('')}
      </section>`;
  }

  /* The FAQ. First one open, like the outline's first module — the prototype
     opens it to show what an answer looks like, which is worth more than the
     one extra question a closed list would fit. */
  function faqHtml(o) {
    const list = o.faq || [];
    if (!list.length) { return ''; }
    return `
      <section class="cdx-sec cdx-faq" data-cdt-sec="faq" data-cdx-demo="faq">
        <h2 class="cdx-sec__title">Frequently Asked Questions</h2>
        <div class="cdx-qs">
          ${list.map((q, i) => `
            <div class="cdx-q${i === 0 ? ' is-open' : ''}">
              <button class="cdx-q__head" type="button" data-cdx-q="${i}" aria-expanded="${i === 0}">
                <span class="cdx-q__text">${esc(q.q)}</span>
                <span class="cdx-q__chev" aria-hidden="true">${ICON.chevron}</span>
              </button>
              <p class="cdx-q__a">${esc(q.a)}</p>
            </div>`).join('')}
        </div>
      </section>`;
  }

  /* --- the rail ----------------------------------------------------------- */

  /* Name, face AND ROLE. The role is the half §12.78 dropped for want of a
     source; `contributors` carry a `role` now, so it is rendered when it is
     there and the row closes up when it is not. */
  function instructorHtml(o) {
    const p = o.instructor;
    if (!p || !p.name) { return ''; }
    return `
      <div class="cdx-sec cdx-tutor" data-cdt-sec="instructor">
        <h2 class="cdx-sec__title cdx-sec__title--sm">Instructor</h2>
        <div class="cdx-tutor__row">
          <span class="cdx-tutor__ava">${p.imageUrl
            ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">`
            : `<span class="cdx-tutor__initial">${esc((p.name || '?')[0])}</span>`}</span>
          <span class="cdx-tutor__id">
            <span class="cdx-tutor__name">${esc(p.name)}</span>
            ${p.role ? `<span class="cdx-tutor__role">${esc(p.role)}</span>` : ''}
          </span>
        </div>
      </div>`;
  }

  /**
   * Skills You'll Gain — CHIPS now, not from→to rows.
   *
   * 🚩 This drops the step framing §12.60 was opened for, and it is the
   * prototype's call rather than an omission: the reference draws five flat
   * pills and a "View Proficiency" link, which moves the from→to question off
   * the card and behind the link. The learner's current level is still read —
   * it is what the link would open — but it is no longer stated on a card that
   * has room for five skills only if each is one line.
   */
  function skillsCardHtml(o, ed) {
    return chipCardHtml({
      list: o.skills || [], ed, sec: 'skills',
      title: "Skills You'll Gain",
      empty: 'No skills added yet. A course cannot be published without at least one.',
      addLabel: 'Add skills',
      link: 'View Proficiency',
    });
  }

  function competenciesCardHtml(o, ed) {
    return chipCardHtml({
      list: o.competencies || [], ed, sec: 'competencies',
      title: "Competencies You'll Gain",
      empty: 'No competencies added yet.',
      addLabel: 'Add competencies',
    });
  }

  function chipCardHtml(cfg) {
    const { list, ed, sec, title, empty, addLabel, link } = cfg;
    if (!list.length && !ed) { return ''; }
    return `
      <div class="cdx-sec cdx-skills" data-cdt-sec="${esc(sec)}">
        <div class="cdx-sec__head">
          <h2 class="cdx-sec__title cdx-sec__title--sm">${esc(title)}</h2>
          ${ed && list.length ? `<button class="cdt-addlink cdx-sec__act" type="button" data-cdt-${esc(sec)}-go>
             ${ICON.pencil} Edit
           </button>` : ''}
        </div>
        ${list.length ? `
          <div class="cdx-chips">
            ${list.map(s => `<span class="cdx-chip"${s.to ? ` data-tooltip="${esc(s.to)}"` : ''}>${esc(s.name)}</span>`).join('')}
          </div>
          ${link && !ed ? `<button class="cdx-link" type="button">${esc(link)}</button>` : ''}`
        : `<p class="cdt-empty">${esc(empty)}</p>
           ${ed ? `<button class="cdt-addlink" type="button" data-cdt-${esc(sec)}-go>
                     ${ICON.plus} ${esc(addLabel)}
                   </button>` : ''}`}
      </div>`;
  }

  /* Certificate You'll Earn. Learner page only, and only when the course has
     one — the 2026-09-28 call that took it off the builder's overview stands.
     The prototype draws the certificate's NAME, which the record still does not
     carry, so the course's own title fills that line: it is what the template
     prints on the certificate, and it is true rather than invented. */
  function certCardHtml(o) {
    const c = o.certificate || null;
    if (!c || !c.enabled || o.editable) { return ''; }
    return `
      <div class="cdx-sec cdx-cert" data-cdt-sec="certificate">
        <h2 class="cdx-sec__title cdx-sec__title--sm">Certificate You'll Earn</h2>
        <div class="cdx-cert__row">
          <span class="cdx-cert__seal" aria-hidden="true">${ICON.seal}</span>
          <span class="cdx-cert__id">
            <span class="cdx-cert__name">${esc(c.name || o.title || 'Certificate')}</span>
            <span class="cdx-cert__meta">
              <span>${esc(c.issued || 'Issued upon completion')}</span>
              ${c.validity ? `<span class="cdx-bullet" aria-hidden="true"></span><span>${esc(c.validity)}</span>` : ''}
            </span>
          </span>
        </div>
      </div>`;
  }

  /* Who this is for · anything else the admin added. Unchanged in substance —
     the host's extra blocks, each its own card. */
  function proseHtml(o, ed) {
    const slot = o.slots || {};
    if (!slot.extras && !(o.extras || []).length) { return ''; }
    return `
      <div class="cdx-extras" data-cdt-sec="prose">
        ${slot.extras || (o.extras || []).map(x => `
          <section class="cdx-sec cdt-extra">
            <h2 class="cdx-sec__title">${esc(x.title)}</h2>
            <div class="cdx-prose">${x.html || ''}</div>
          </section>`).join('')}
      </div>`;
  }

  /* Two columns, filled row-major, because these are peers and reading down one
     column before starting the next makes the first three look like a group. */
  /**
   * What you'll learn — "objectives" in the admin's words.
   *
   * **Edit mode is now one FIELD per objective plus an add link** (owner call
   * 2026-09-07). It was a single input that consumed Enter and pushed a line:
   * compact, and unintuitive — "the enter to create new field is not very
   * intuitive". Nothing on screen said Enter would commit, an admin who clicked
   * away lost what they had typed, and an objective already added could not be
   * corrected without deleting and retyping it.
   *
   * So each objective is its own input, editable in place, with its own remove;
   * **＋ Add objective** appends an empty one and focuses it. Enter still works
   * — it adds the next field rather than committing a hidden draft — because a
   * keyboard user typing five objectives should not have to reach for the mouse
   * between them.
   *
   * The LEARNER's list is unchanged: a tick and the text. Empty objectives are
   * filtered there, so a field the admin opened and left blank shows nobody a
   * blank bullet.
   */
  function outcomesHtml(o, ed) {
    const all = o.outcomes || [];
    const list = all.filter(x => String(x || '').trim());
    if (!list.length && !ed) { return ''; }
    return `
      <section class="cdt-sec" data-cdt-sec="outcomes">
        <h2 class="cdt-sec__title">What you'll learn</h2>
        ${ed ? `
          ${/* No empty-state sentence (owner call 2026-09-07). With none added the
               button IS the empty state — it says what to do, and a paragraph
               explaining what an objective is above a button labelled "Add
               objective" was the interface explaining its own label. The
               guidance survives where it is useful: as the placeholder inside
               each field. */''}
          ${all.length ? `
            <div class="cdt-objs">
              ${all.map((x, i) => `
                <div class="cdt-obj">
                  <span class="cdt-obj__tick" aria-hidden="true">${ICON.tick}</span>
                  <input class="sds-input cdt-obj__input" type="text" value="${esc(x)}"
                         data-cdt-outcome-edit="${i}"
                         aria-label="Objective ${i + 1}"
                         placeholder="What will a learner be able to do?">
                  <button class="cdt-x" type="button" data-cdt-outcome-remove="${i}"
                          aria-label="Remove objective ${i + 1}">&times;</button>
                </div>`).join('')}
            </div>` : ''}
          <button class="cdt-addlink" type="button" data-cdt-outcome-add>
            ${ICON.plus} Add objective
          </button>`
        : `<ul class="cdt-outcomes">
            ${list.map(x => `
              <li class="cdt-outcome">
                <span class="cdt-outcome__tick" aria-hidden="true">${ICON.tick}</span>
                <span class="cdt-outcome__text">${esc(x)}</span>
              </li>`).join('')}
          </ul>`}
      </section>`;
  }

  /**
   * One delegated handler for both accordions.
   *
   * 🚩 The guard key stays `cdtBound`, not a new `cdxBound`: `course-preview.js`
   * re-renders into the SAME node and calls `bind` again, and a renamed key
   * would read as unbound on a node that already carries a listener — two
   * handlers on one click, so every module toggles twice and lands back where
   * it started. The class names changed; the binding contract did not.
   */
  function bind(root) {
    if (!root || root.dataset.cdtBound) { return; }
    root.dataset.cdtBound = '1';
    root.addEventListener('click', e => {
      const head = e.target.closest('[data-cdt-mod], [data-cdx-q]');
      if (!head) { return; }
      const box = head.closest('.cdx-mod, .cdx-q');
      if (!box) { return; }
      const open = box.classList.toggle('is-open');
      head.setAttribute('aria-expanded', String(open));
    });
    bindBar(root);
  }

  /**
   * The sticky bar reveals itself once the hero's own CTA has gone.
   *
   * Driven off the CARD'S BUTTON rather than a pixel threshold: the hero's
   * height depends on the title wrapping, on whether there is a lead paragraph
   * and on how many meta bits have a source, so any constant would be right for
   * one course. The bar carries a second copy of that button, and the moment to
   * show it is exactly the moment the first one is no longer reachable.
   *
   * `IntersectionObserver` rather than a scroll listener — this fires twice per
   * page rather than on every frame, and it needs no rAF throttle to stay
   * smooth. `rootMargin: -48px` is the bar's own height: the trigger is the
   * button passing UNDER the bar, not off the top of the window.
   */
  function bindBar(root) {
    const bar = root.querySelector('.cdx-bar');
    const watch = root.querySelector('.cdx-card__cta') || root.querySelector('.cdx-hero');
    if (!bar || !watch || typeof IntersectionObserver !== 'function') { return; }
    new IntersectionObserver(es => {
      const e = es[0];
      /* 🚩 NOT `!isIntersecting`. A target is "not intersecting" both when it
         has scrolled off the TOP and when it has not been reached yet at the
         BOTTOM, and the second case is the common one: embedded in `CRS-10`'s
         Course details tab the viewport is ~650px, the card's button sits at
         662, and the bar switched itself on at rest — announcing *you have
         scrolled past the button* above a button nobody had scrolled to.
         The condition is therefore ABOVE-ness, read off the observer's own
         rects rather than measured again. */
      const above = e.rootBounds && e.boundingClientRect.bottom <= e.rootBounds.top;
      bar.classList.toggle('is-on', !e.isIntersecting && !!above);
    }, { rootMargin: '-48px 0px 0px 0px', threshold: 0 }).observe(watch);
  }

  /* `outcomes` is exported so `CRS-03`'s form can render What you'll learn
     without a second copy of this markup (2026-09-28). The admin's overview
     stopped going through `html()` when it became a form, and the objectives
     list is the one piece of it the form still needs — every handler in the
     builder is bound to `data-cdt-outcome-*`, so a reimplementation would have
     been a fork of exactly the attributes that must not drift. */
  return { html, bind, ICON, outcomes: outcomesHtml };
})();
