/* =============================================================================
   GLB-53 · SDS icons   ·   [SDS: Iconography]
   -----------------------------------------------------------------------------
   Sapien's pictograms, by their library name, for the places that need an ICON
   rather than a learning object's type mark (`DOM-98` owns those).

   WHERE THESE COME FROM, and why they are pasted rather than referenced: the
   library is a Figma file — `[Figma V7v9u58ygmjUXjQF8KpA1S "SDS Icon Library"]`
   — and SDS distributes the built set as one sprite (`sds-icons.sprite.svg`)
   that is not in this repo. A preview page cannot fetch anyway: every seed here
   is a `.js` global for that reason. So each glyph is exported from the library
   and inlined, and the `.svg` beside it in `LMS App/src/assets/icons/` is the
   copy the Angular build should `<use>`.

   THE RULES THE EXPORT FOLLOWS, all four learned the hard way on 2026-11-12:

     1. **Take the `Size=Small` symbol, not the frame.** A node link points at a
        variant BLOCK (Large · Medium · Small · xSmall); exporting it gives all
        four on one canvas. Each size is its own geometry — Small is not Medium
        scaled — which is the whole reason the first pass at `audio` and
        `rich_text` came out heavy.
     2. **Every icon here is an EXPANDED OUTLINE** — filled geometry, no stroke.
        `stroke-width` reaches nothing; weight is chosen by taking the right
        size.
     3. `#4D4D4D` → `currentColor`, so an `icon-*` token on the parent paints it.
     4. Figma's `id`s are stripped: these inline many times per page, and a
        twenty-row table would otherwise carry twenty elements sharing one id.

   TO ADD ONE: open the icon in the library, copy the node id of its
   `Size=Small` symbol, export as SVG, run it through the same four rules, and
   add it below under its LIBRARY name. The name is the contract — a caller asks
   for `upload`, not for a path.
   ============================================================================= */

window.LMSIcons = (function () {
  'use strict';

  const GLYPH = {
    /* `[Figma V7v9u58ygmjUXjQF8KpA1S 1-33270]` — Upload Tray · Size=Small. */
    'upload-tray': '<g> <path fill-rule="evenodd" clip-rule="evenodd" d="M3.34668 11.3076C3.62282 11.3076 3.84668 11.5315 3.84668 11.8076C3.84668 12.1238 3.97229 12.4271 4.19591 12.6507L4.19592 12.6507C4.4195 12.8743 4.72276 12.9999 5.03899 12.9999H10.9621C11.2783 12.9999 11.5815 12.8743 11.8051 12.6507C12.0288 12.4271 12.1544 12.1238 12.1544 11.8076C12.1544 11.5315 12.3782 11.3076 12.6544 11.3076C12.9305 11.3076 13.1544 11.5315 13.1544 11.8076C13.1544 12.389 12.9234 12.9466 12.5122 13.3578C12.1011 13.769 11.5435 13.9999 10.9621 13.9999H5.03899C4.45756 13.9999 3.89993 13.769 3.48879 13.3578C3.07766 12.9466 2.84668 12.389 2.84668 11.8076C2.84668 11.5315 3.07054 11.3076 3.34668 11.3076Z" fill="currentColor"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M7.6466 2.14645C7.84186 1.95118 8.15844 1.95118 8.3537 2.14645L10.4691 4.26183C10.6644 4.45709 10.6644 4.77368 10.4691 4.96894C10.2738 5.1642 9.95724 5.1642 9.76198 4.96894L8.00015 3.20711L6.23832 4.96894C6.04306 5.1642 5.72647 5.1642 5.53121 4.96894C5.33595 4.77368 5.33595 4.45709 5.53121 4.26183L7.6466 2.14645Z" fill="currentColor"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M8 2C8.27614 2 8.5 2.22386 8.5 2.5V10.1154C8.5 10.3915 8.27614 10.6154 8 10.6154C7.72386 10.6154 7.5 10.3915 7.5 10.1154V2.5C7.5 2.22386 7.72386 2 8 2Z" fill="currentColor"/> </g> </g> </g> </g>',
    /* `[Figma V7v9u58ygmjUXjQF8KpA1S 1-28197]` — Add-Square · Small · Outline.
       🚩 The OUTLINE of the pair; the Fill variant is for a selected or
       emphasised state, which a menu row is not. */
    'add-square': '<g> <g> <path fill-rule="evenodd" clip-rule="evenodd" d="M2 3.41667C2 2.63427 2.63427 2 3.41667 2H12.5833C13.3658 2 14 2.63426 14 3.41667V12.5833C14 13.3658 13.3658 14 12.5833 14H3.41667C2.63427 14 2 13.3658 2 12.5833V3.41667ZM3.41667 3C3.18655 3 3 3.18655 3 3.41667V12.5833C3 12.8135 3.18655 13 3.41667 13H12.5833C12.8135 13 13 12.8135 13 12.5833V3.41667C13 3.18654 12.8135 3 12.5833 3H3.41667Z" fill="currentColor"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M8 4.75C8.27614 4.75 8.5 4.97386 8.5 5.25V10.75C8.5 11.0261 8.27614 11.25 8 11.25C7.72386 11.25 7.5 11.0261 7.5 10.75V5.25C7.5 4.97386 7.72386 4.75 8 4.75Z" fill="currentColor"/> <path fill-rule="evenodd" clip-rule="evenodd" d="M4.75 8C4.75 7.72386 4.97386 7.5 5.25 7.5H10.75C11.0261 7.5 11.25 7.72386 11.25 8C11.25 8.27614 11.0261 8.5 10.75 8.5H5.25C4.97386 8.5 4.75 8.27614 4.75 8Z" fill="currentColor"/> </g> </g> </g> </g> </g>',
  };

  /**
   * One icon, wrapper included — the same contract `DOM-98.typeMark` keeps, and
   * for the same reason: the glyph is the module's business and the SIZE is the
   * caller's. 12 · 16 · 24 · 32 are the only sizes SDS draws; anything else is
   * a caller inventing a step, so it is clamped to the nearest below.
   */
  function html(name, size) {
    const g = GLYPH[name];
    if (!g) { return ''; }
    const n = [12, 16, 24, 32].filter(x => x <= (size || 16)).pop() || 12;
    return `<svg width="${n}" height="${n}" viewBox="0 0 16 16" fill="none"
                 aria-hidden="true">${g}</svg>`;
  }

  return { html, has: n => !!GLYPH[n], NAMES: Object.keys(GLYPH) };
})();
