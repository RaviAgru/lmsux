/* =============================================================================
   GLB-19 · Deco Icons  [SDS: Deco Icon — Figma 185:23334]
   -----------------------------------------------------------------------------
   Duotone illustrative icons: a pale "pop" fill under a near-black outline. They
   are a distinct family from the UI icon set — a UI icon is a control's glyph and
   inherits `currentColor`, whereas a deco icon is an illustration and carries its
   own two colours. Mixing them is what makes a stat card look like a toolbar.

   The fills come from the SDS pop ramp at 200, which is the only tint light enough
   to sit under a #131313 stroke without muddying it:

     purple    #d9c7ff   time, duration
     turquoise #99eae7   attainment, certificates
     green     #c4ecba   content, counts
     vermillion – reserved, not yet used here

   Usage:
     LMSDeco.icon('clock', 32)   -> markup, 32×32

   Size is a parameter rather than baked in because the same glyph appears at 32 in
   a stat card and would appear smaller in a dense row; two copies of one path is
   how a pair drifts apart.
   ============================================================================= */

window.LMSDeco = (function () {
  'use strict';

  /* The tints. Named for what they mean here, not for the colour, so a caller asks
     for `time` and cannot accidentally pick the certificate colour. */
  const TINT = {
    time:     'var(--sds-bg-pop-purple-200)',
    award:    'var(--sds-bg-pop-turquoise-200)',
    content:  'var(--sds-bg-pop-green-200)',
    people:   'var(--sds-bg-pop-lime-200)',
    check:    'var(--sds-bg-pop-blue-200)',
  };

  const STROKE = 'var(--sds-icon-neutralGrey-pressed)';

  /* Each entry: the tint it uses, then its paths. `fill` shapes are drawn first so
     the outline sits on top — reversing them lets the tint cover the stroke. */
  const ICONS = {
    clock: {
      tint: 'time',
      body: `
        <circle cx="12" cy="12" r="9" fill="var(--deco-fill)"/>
        <circle cx="12" cy="12" r="9" fill="none" stroke="var(--deco-stroke)" stroke-width="1.6"/>
        <path d="M12 7.5V12l3.2 2" fill="none" stroke="var(--deco-stroke)"
              stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    },
    rosette: {
      tint: 'award',
      body: `
        <circle cx="12" cy="9.5" r="6.5" fill="var(--deco-fill)"/>
        <circle cx="12" cy="9.5" r="6.5" fill="none" stroke="var(--deco-stroke)" stroke-width="1.6"/>
        <path d="M9.6 11.8 8 21l4-2.2L16 21l-1.6-9.2" fill="var(--deco-fill)"
              stroke="var(--deco-stroke)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="12" cy="9.5" r="2.6" fill="none" stroke="var(--deco-stroke)" stroke-width="1.5"/>`,
    },
    stack: {
      tint: 'content',
      body: `
        <rect x="4" y="3.5" width="12.5" height="15.5" rx="2" fill="var(--deco-fill)"/>
        <rect x="4" y="3.5" width="12.5" height="15.5" rx="2" fill="none"
              stroke="var(--deco-stroke)" stroke-width="1.6"/>
        <path d="M19.5 6.5a2 2 0 0 1 .5 1.3v11.7a2 2 0 0 1-2 2H7.8"
              fill="none" stroke="var(--deco-stroke)" stroke-width="1.6"
              stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M7.5 8h5.5M7.5 11.5h5.5" fill="none" stroke="var(--deco-stroke)"
              stroke-width="1.5" stroke-linecap="round"/>`,
    },
    /* Ascending bars for difficulty. Three of them, because the scale has exactly
       three steps — a five-bar signal glyph would imply a finer grade than the
       product offers. */
    levels: {
      tint: 'people',
      body: `
        <rect x="3.5" y="14" width="4.6" height="6.5" rx="1.4" fill="var(--deco-fill)"
              stroke="var(--deco-stroke)" stroke-width="1.5"/>
        <rect x="9.7" y="9.5" width="4.6" height="11" rx="1.4" fill="var(--deco-fill)"
              stroke="var(--deco-stroke)" stroke-width="1.5"/>
        <rect x="15.9" y="4.5" width="4.6" height="16" rx="1.4" fill="var(--deco-fill)"
              stroke="var(--deco-stroke)" stroke-width="1.5"/>`,
    },
    person: {
      tint: 'people',
      body: `
        <circle cx="12" cy="7.8" r="4.3" fill="var(--deco-fill)"/>
        <circle cx="12" cy="7.8" r="4.3" fill="none" stroke="var(--deco-stroke)" stroke-width="1.6"/>
        <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" fill="var(--deco-fill)"
              stroke="var(--deco-stroke)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    },
    help: {
      tint: 'check',
      body: `
        <circle cx="12" cy="12" r="9" fill="var(--deco-fill)"/>
        <circle cx="12" cy="12" r="9" fill="none" stroke="var(--deco-stroke)" stroke-width="1.6"/>
        <path d="M9.5 9.3a2.6 2.6 0 1 1 3.4 2.5c-.6.2-.9.7-.9 1.3v.6"
              fill="none" stroke="var(--deco-stroke)" stroke-width="1.6"
              stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M12 16.4v.5" fill="none" stroke="var(--deco-stroke)"
              stroke-width="1.8" stroke-linecap="round"/>`,
    },
  };

  function icon(name, size) {
    const def = ICONS[name];
    if (!def) { return ''; }
    const px = size || 32;
    /* Colours travel as custom properties on the <svg> so the paths above name them
       once each. A consumer can retint by setting `--deco-fill` on an ancestor —
       the same escape hatch SDS tokens give everywhere else. */
    return `<svg class="sds-deco" width="${px}" height="${px}" viewBox="0 0 24 24"
                 aria-hidden="true" focusable="false"
                 style="--deco-fill:${TINT[def.tint]};--deco-stroke:${STROKE}">${def.body}</svg>`;
  }

  return { icon, TINT, names: () => Object.keys(ICONS) };
})();
