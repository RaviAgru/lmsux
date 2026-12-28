/* =============================================================================
   GLB-39 · Space mark — the little illustration on a space
   -----------------------------------------------------------------------------
   Owner call 2026-09-22: *"replace these generic icons with some beautiful small
   illustrations."* `SPC-01`'s cards all carried the same outline folder, which
   said the one thing about a space that is already obvious from the page it is
   on — and made six cards identical above the fold, so the NAME was doing all
   the work of telling them apart.

   WHAT THIS IS, and what it deliberately is not. It is an icon TILE — a rounded
   square in one colour with a white glyph on it, the app-icon idiom the owner's
   reference uses — not a scene. A scene at 52px is mud, and a space needs to be
   recognised at a glance in a grid rather than read.

   THREE PARTS, and each earns its place at this size:
     · the tile, in one of eight `bg-graph-<hue>-6` colours;
     · a soft highlight across the top third, which is what stops a flat square
       reading as a colour swatch;
     · the glyph, white, at a stroke heavy enough to survive 52px.

   TOKENS, NOT HEXES. The eight colours are `--sds-bg-space-*-6` from the tokens
   supplement — the same scale `DOM-78`'s format badges use — so a space mark and
   a file badge cannot drift into two palettes. An inline SVG is part of the
   document, so `fill="var(--sds-bg-space-blue-6)"` resolves exactly as it does
   in CSS.

   WHICH TILE A SPACE GETS is the space's own `icon`, seeded per space. A space
   created in the product has none, so it falls back to a hash of its id — stable
   for the life of that space, which is what matters: a mark that changed between
   two renders would be worse than the folder it replaced.

     LMSSpaceMark.html(space)            → 52px tile, `SPC-01`'s cards
     LMSSpaceMark.html(space, 32)        → any smaller host
     LMSSpaceMark.folderHtml(space)      → 18px FILLED folder in the space's hue
     LMSSpaceMark.KEYS                   → the tile names, for a picker one day
   ============================================================================= */

window.LMSSpaceMark = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Each tile is [colour token, glyph]. The glyph is drawn in a 24×24 box and
     scaled with the tile, so one set serves every size the hosts ask for.
     Stroke-based rather than filled: a filled glyph at 1.6px equivalent turns
     into a blob when the tile is 32px, and these have to survive both. */
  const TILE = {
    /* 🚩 BLUE LEADS, and the ORDER OF THIS OBJECT IS THE ORDER OF THE SWATCHES
       (owner call 2026-09-30: *"bring blue to the first and keep it as default
       selection"*). `KEYS` is `Object.keys(TILE)`, so moving an entry here moves
       the picker — and moves which tile an un-iconed space hashes to, since the
       fallback indexes the same array. Every seeded space states its own `icon`
       and is unaffected; a space created before today with none may change tile.
       Cosmetic, and the alternative was a second hard-coded order to keep in
       step with this one. */    /* A shield with a tick. Compliance, risk, anything attested. */
    compliance: ['blue',
      '<path d="M12 4 5.5 6.6v5.1c0 4 2.7 6.9 6.5 8.3 3.8-1.4 6.5-4.3 6.5-8.3V6.6z" />' +
      '<path d="m9.2 12.2 2.1 2.1 3.9-4.2" />'],
    /* A storefront — awning, counter, door. Branch and site operations. */
    operations: ['vermillion',
      '<path d="M4 9.5 5.5 5h13L20 9.5" /><path d="M5 9.5h14v9.5H5z" />' +
      '<path d="M4 9.5c0 1.4 1.1 2.5 2.5 2.5S9 10.9 9 9.5c0 1.4 1.1 2.5 2.5 2.5S14 10.9 14 9.5c0 1.4 1.1 2.5 2.5 2.5S19 10.9 19 9.5" />' +
      '<path d="M10 19v-4.5h4V19" />'],
    /* Bars and a rising arrow. Sales, enablement, anything measured. */
    sales: ['green',
      '<path d="M5 19h14" /><path d="M8 19v-5M12 19v-8M16 19v-3" />' +
      '<path d="m6.5 9 4-3.5 3 2.5 4-3.5" /><path d="M17.5 4.5h-2.4M17.5 4.5v2.4" />'],
    /* Two figures. People management, leadership, manager tracks. */
    people: ['purple',
      '<circle cx="9.5" cy="9" r="2.6" /><path d="M4.5 19v-1a5 5 0 0 1 10 0v1" />' +
      '<path d="M15.5 7.2a2.6 2.6 0 0 1 0 5" /><path d="M16.5 14.4A4.6 4.6 0 0 1 19.5 19" />'],
    /* Angle brackets over a rule. Engineering, platform, anything built. */
    engineering: ['turquoise',
      '<path d="m9 8.5-4 3.5 4 3.5" /><path d="m15 8.5 4 3.5-4 3.5" /><path d="m13 5.5-2 13" />'],
    /* A rocket. Onboarding, launches, anything that starts. */
    onboarding: ['yellow',
      '<path d="M12 3.5c3 2.2 4.6 5.4 4.6 9.2L12 17l-4.6-4.3c0-3.8 1.6-7 4.6-9.2z" />' +
      '<circle cx="12" cy="10" r="1.8" />' +
      '<path d="M9.4 15.6 7 18l1.2-4M14.6 15.6 17 18l-1.2-4" />'],
    /* An open book. The default, and the one that means "learning" plainly. */
    learning: ['red',
      '<path d="M12 7.2C10.4 5.9 8.4 5.3 5 5.3V17c3.4 0 5.4.6 7 1.9 1.6-1.3 3.6-1.9 7-1.9V5.3c-3.4 0-5.4.6-7 1.9z" />' +
      '<path d="M12 7.2v11.7" />'],
    /* Stacked discs. Data, records, anything counted. */
    data: ['lime',
      '<ellipse cx="12" cy="6.6" rx="6.5" ry="2.6" />' +
      '<path d="M5.5 6.6v10.8c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6V6.6" />' +
      '<path d="M5.5 12c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6" />'],
  };

  const KEYS = Object.keys(TILE);

  /* Stable for the life of the record. A space created in the product carries no
     `icon`, and re-deriving from the NAME would move the mark when it is renamed
     — so the id is what is hashed. */
  function pick(space) {
    const key = space && space.icon;
    if (key && TILE[key]) { return key; }
    const id = String((space && space.id) || '');
    let n = 0;
    for (let i = 0; i < id.length; i += 1) { n = (n * 31 + id.charCodeAt(i)) >>> 0; }
    return KEYS[n % KEYS.length];
  }

  /**
   * @param space  the space record — `icon` when it has one, `id` either way
   * @param size   px, default 52 (`SPC-01`'s card)
   */
  function html(space, size) {
    const s = size || 52;
    const [colour, glyph] = TILE[pick(space)];
    /* The radius tracks the tile: 14 at 52 is the reference's squircle, and a
       fixed 14 on a 32px tile is nearly a circle. */
    const r = Math.round(s * 0.27);
    /* `stroke-width` is in the 24-unit glyph space, so it does NOT scale with the
       tile — 1.7 reads the same at 32 and at 52, where a value in px would go
       spindly on the small one. */
    return `
      <svg class="spc-mark" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"
           aria-hidden="true" focusable="false">
        <rect width="24" height="24" rx="${(r / s * 24).toFixed(2)}"
              fill="var(--sds-bg-space-${esc(colour)}-6)"/>
        ${/* The highlight. A wide, shallow ellipse clipped by the tile — cheaper
             than a gradient definition per instance, and it reads the same. */''}
        <path d="M0 8.5C4.5 3 19.5 3 24 8.5V4a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4z"
              fill="#fff" fill-opacity=".16"/>
        <g stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"
           transform="translate(3.1 3.1) scale(0.74)">${glyph}</g>
      </svg>`;
  }

  /* The tile's hue on its own, for a host that wants the COLOUR without the
     glyph — `SPC-01`'s folder cards tint their tab and their wash with it
     (2026-09-25). Returns the token NAME, not a value, so the caller composes it
     the same way this file does and the two cannot drift to different blues. */
  const hue = space => `--sds-bg-space-${TILE[pick(space)][0]}-6`;

  /* The hue WORD — `blue`, `vermillion`, `lime` — for a host that needs to name
     the colour rather than use it (2026-10-12). `SPC-01`'s folder card stamps it
     as `data-space-theme`, which is how a card enters one of the folder's theme
     modes; the mode then redefines the two variables the folder draws from.
     The same table as `hue()` and `swatches()`, so a space's tile, its wash and
     its theme are three readings of ONE pairing and cannot disagree about which
     colour a space is. */
  const hueOf = space => TILE[pick(space)][0];

  /* THE PICKER'S DATA (2026-09-29) — the eight tiles as `{key, colour, token}`,
     which is what `GLB-39`'s own swatch row renders. Exported rather than let a
     host read `TILE`: the pairing of a colour to a glyph is this module's, and a
     picker that knew the colours but not that each one carries a glyph would be
     offering half a choice. `hue` is the token NAME for the same reason. */
  const swatches = () => KEYS.map(key => ({
    key,
    colour: TILE[key][0],
    token: `--sds-bg-space-${TILE[key][0]}-6`,
  }));

  /* Which tile a space is ON, picker or hash. A selected swatch has to be able to
     light up for a space that has never been given one. */
  const keyOf = space => pick(space);

  /**
   * A FILLED FOLDER in the space's own colour (owner call 2026-10-21: *"add a
   * filled sds folder icon infront of the name with color selected while
   * creating"*) — `SPC-01`'s table.
   *
   * 🚩 **THIS IS NOT THE TILE COMING BACK.** The 2026-09-30 call removed
   * `html()` from that table — *"remove these icons"* — and the reasoning holds:
   * a column of eight coloured SQUARES down the left of a list is decoration
   * competing with the one thing the row is for, which is the name. This is a
   * different mark making a different claim: no tile, no white glyph, no
   * highlight — one 18px silhouette whose only job is to carry the colour the
   * admin chose. The identity is the hue; the shape is just what a space is.
   *
   * 🚩 **THE PROJECT'S OWN FOLDER PATH, FILLED** — the same silhouette
   * `FOLDER_ICON` (`OBJ-01`) and `ASM_FOLDER_ICON` (`ASM-01`) stroke. A fourth
   * folder drawn from scratch would be a fourth folder; filling the one that
   * exists means a space reads as the same KIND of thing as a content folder,
   * differing in colour rather than in shape. 🚩 So a change to that silhouette
   * has to reach here too — it is one shape in three files, which is the icon
   * module the registry keeps asking for.
   *
   * It belongs in this module and not in `spaces.js` for the reason stated above
   * `hueOf`: a space's tile, its wash, its theme and now its folder are readings
   * of ONE pairing, and a host that drew its own would be a fifth place for the
   * answer to *what colour is this space* to come from.
   */
  function folderHtml(space, size) {
    const s = size || 18;
    const [colour] = TILE[pick(space)];
    return `
      ${/* 🚩 `spc-row__folder`, NOT `spc-folder` — that name is ALREADY TAKEN by
           the folder CARD in `SPC-01`'s grid (`.spc-folder` + its `__back`,
           `__sheet`, `__body`, `__foot`), which carries `margin-top: 47px` and
           draws its own surfaces. An 18px inline SVG wearing it would have
           inherited a card's layout, and §16's rule is explicit about why this
           is worth a grep: a reused selector does not error, it silently
           merges. Namespaced to the ROW, which is the only place it is used. */''}
      <svg class="spc-row__folder" width="${s}" height="${s}" viewBox="0 0 24 24"
           fill="var(--sds-bg-space-${esc(colour)}-6)" aria-hidden="true" focusable="false">
        <path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      </svg>`;
  }

  return { html, folderHtml, hue, hueOf, KEYS, swatches, keyOf };
})();
