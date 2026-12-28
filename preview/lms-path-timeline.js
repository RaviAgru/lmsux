/* =============================================================================
   DOM-33 · Path content timeline   ·   `lms-path-timeline.js`
   `window.LMSPathTimeline`   ·   [Figma qQgKJmYhSgDt0UUZdRoMWW 887-38392]
   -----------------------------------------------------------------------------
   `PTH-02`'s *Path Content* step (`[LP-PRD]` 6c.2). Owner call 2026-12-11:
   *"for the content structure on the right use this structure"* — a vertical
   rail with a numbered marker per section, a dot per item, and a ⊕ at its end;
   each section a title over an item-count chip that folds it; each item a card
   (grip · thumbnail · title · duration and type · skill chips · bin); an
   *Add …* button under every section.

   The registry has carried `DOM-33` *Path block builder* since the spec phase;
   this is that component, rebuilt to the PRD — blocks are SECTIONS, and the
   pool, mandatory/optional blocks and milestones are not in the PRD (§12.319).

   PRESENTATIONAL. It draws what the host hands it and emits clicks through
   `data-ptl-act`; it owns no state and no records. The host resolves every
   item to `{ title, thumbUrl, kind, duration, typeLabel, space, skills[],
   version, flags }` through `resolve(item)`, so a course and an assessment —
   two stores — reach this module as one shape.

     LMSPathTimeline.html({
       outline,                     // the path's sections and items
       resolve: item => ({ … }),    // see above
       collapsed: Set<sectionId>,   // folded sections
       errors: { [itemId]: msg },   // publish blocks, under the card
       warnings: { [itemId]: msg }, // Section 8 warnings, same slot, amber
       evaluator: item => html,     // the Evaluator select, or ''
     })

   ACTIONS (`data-ptl-act` = verb, `data-ptl-id` = section or item id):
     add-end · add-in · sec-toggle · sec-menu · item-menu · item-remove ·
     item-required · item-newer
   ============================================================================= */
window.LMSPathTimeline = (function () {
  'use strict';
  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const I = {
    sort: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/></svg>',
    items: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="14" height="16" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h10M10 8h6M10 12h6"/></svg>',
    chevron: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 10l4-4 4 4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    clock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    grip: '<svg width="8" height="12" viewBox="0 0 8 12" fill="currentColor"><circle cx="2" cy="2" r="1"/><circle cx="6" cy="2" r="1"/><circle cx="2" cy="6" r="1"/><circle cx="6" cy="6" r="1"/><circle cx="2" cy="10" r="1"/><circle cx="6" cy="10" r="1"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    kebab: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
    lock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    course: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h6"/></svg>',
    assessment: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8l1.5 1.5L13 7M9 14h6M9 17h4"/></svg>',
  };

  /* One card. The thumbnail falls back to the kind's icon on a grey tile —
     an assessment has no cover, and a broken image is worse than a glyph. */
  function cardHtml(item, o) {
    const r = o.resolve(item) || {};
    const err = o.errors && o.errors[item.id];
    const warn = !err && o.warnings && o.warnings[item.id];
    const meta = [r.duration, r.typeLabel, r.space].filter(Boolean);
    return `
      <div class="ptl-row ptl-row--item" data-ptl-item="${esc(item.id)}">
        <span class="ptl-rail"><span class="ptl-dot"></span></span>
        <article class="ptl-card${err ? ' ptl-card--error' : ''}" aria-label="${esc(r.title)}">
          <span class="ptl-card__grip" aria-hidden="true">${I.grip}</span>
          <span class="ptl-card__thumb${r.thumbUrl ? '' : ' ptl-card__thumb--icon'}">${
            r.thumbUrl ? `<img src="${esc(r.thumbUrl)}" alt="">` : (I[item.kind] || '')}</span>
          <div class="ptl-card__body">
            <p class="ptl-card__title" data-tooltip="${esc(r.title)}">${esc(r.title)}${
              r.version ? ` <span class="ptl-card__ver">v${esc(r.version)}</span>` : ''}</p>
            <p class="ptl-card__meta">${I.clock}${meta.map(esc).join('<span class="ptl-sep" aria-hidden="true">·</span>')}</p>
            ${(r.skills || []).length ? `<p class="ptl-card__skills">${r.skills.map(s =>
              `<span class="ptl-chip">${esc(s)}</span>`).join('')}</p>` : ''}
            ${o.evaluator ? o.evaluator(item) : ''}
            ${r.newer ? `<p class="ptl-card__note ptl-card__note--info">Newer version available, update needed
              <button class="cf-btn--link" type="button" data-ptl-act="item-newer" data-ptl-id="${esc(item.id)}">Use newer version</button></p>` : ''}
            ${err ? `<p class="cb-field__err">${esc(err)}</p>` : ''}
            ${warn ? `<p class="ptl-card__note ptl-card__note--warn">${esc(warn)}</p>` : ''}
          </div>
          <div class="ptl-card__acts">
            ${/* REQUIRED / OPTIONAL IS A TAG THAT TOGGLES (`[LP-PRD]` 6c.2 *row
                 action*, default Required). Its own control rather than only a
                 menu row, because which items count towards completion is the
                 one fact about a row an admin scans the whole list for. */''}
            <button class="ptl-req${item.required ? ' is-required' : ''}" type="button"
                    data-ptl-act="item-required" data-ptl-id="${esc(item.id)}"
                    data-tooltip="${item.required ? 'Make optional' : 'Make required'}">${item.required ? 'Required' : 'Optional'}</button>
            <button class="sds-btn-icon ptl-card__icon" type="button" data-ptl-act="item-menu" data-ptl-id="${esc(item.id)}"
                    aria-label="More actions for ${esc(r.title)}" data-tooltip="More actions">${I.kebab}</button>
            <button class="sds-btn-icon ptl-card__icon" type="button" data-ptl-act="item-remove" data-ptl-id="${esc(item.id)}"
                    aria-label="Remove ${esc(r.title)}" data-tooltip="Remove">${I.trash}</button>
          </div>
        </article>
      </div>`;
  }

  function sectionHtml(sec, n, o) {
    const items = sec.items || [];
    const folded = o.collapsed && o.collapsed.has(sec.id);
    return `
      <div class="ptl-sec${folded ? ' is-folded' : ''}" data-ptl-sec="${esc(sec.id)}">
        <div class="ptl-row ptl-row--sec">
          <span class="ptl-rail"><span class="ptl-marker" aria-hidden="true">${I.sort}${n}</span></span>
          <div class="ptl-sec__head">
            <div class="ptl-sec__titlerow">
              <h3 class="ptl-sec__title">${esc(sec.name)}</h3>
              ${sec.gated ? `<span class="ptl-sec__gate" tabindex="0"
                   data-tooltip="Unlocks only when all previous sections are complete">${I.lock}Unlocks after earlier sections</span>` : ''}
              <button class="sds-btn-icon ptl-card__icon ptl-sec__menu" type="button" data-ptl-act="sec-menu" data-ptl-id="${esc(sec.id)}"
                      aria-label="More actions for ${esc(sec.name)}" data-tooltip="More actions">${I.kebab}</button>
            </div>
            ${sec.description ? `<p class="ptl-sec__desc">${esc(sec.description)}</p>` : ''}
            <button class="ptl-count" type="button" data-ptl-act="sec-toggle" data-ptl-id="${esc(sec.id)}"
                    aria-expanded="${!folded}">${I.items}${items.length} ${items.length === 1 ? 'learning item' : 'learning items'}<span class="ptl-count__chev">${I.chevron}</span></button>
          </div>
        </div>
        ${folded ? '' : items.map(it => cardHtml(it, o)).join('')}
        <div class="ptl-row ptl-row--add">
          <span class="ptl-rail"></span>
          <button class="cf-btn cf-btn--secondary ptl-add" type="button" data-ptl-act="add-in" data-ptl-id="${esc(sec.id)}"
                  aria-haspopup="menu">${I.plus}Add content</button>
        </div>
      </div>`;
  }

  function html(opts) {
    const o = opts || {};
    const outline = o.outline || [];
    let n = 0;
    return `
      <div class="ptl" role="list" aria-label="Path content">
        ${outline.map(node => (node.kind === 'section' ? sectionHtml(node, ++n, o) : cardHtml(node, o))).join('')}
        <div class="ptl-row ptl-row--end">
          <span class="ptl-rail">
            <button class="ptl-plus" type="button" data-ptl-act="add-end" aria-haspopup="menu"
                    aria-label="Add content" data-tooltip="Add content">${I.plus}</button>
          </span>
        </div>
      </div>`;
  }

  return { html, ICON: I };
}());
