# LMS App — Angular + SDS source

Component-first implementation of the LMS admin module. Built against **SDS (Sapien Design System)**, Figma library `EIr5CEfAzgj6zaOS1aDuWV`.

Governed by [LMS-COMPONENT-ARCHITECTURE.md](../LMS%20Docs/LMS-COMPONENT-ARCHITECTURE.md). Nothing here may exist without a registry entry.

## Layout

```
LMS App/
├── src/
│   ├── assets/fonts/               # DarwinSans Book/Medium/Bold (.otf)
│   ├── assets/img/                 # dblogo.png, globalmenu.png (from calibration)
│   └── styles/
│       ├── sds-tokens.css          # vendored from SDS — authoritative, do not edit
│       ├── sds-tokens-supplement.css  # 🚩 12 tokens missing from the export (see below)
│       └── _sds-typography.scss    # type mixins — never set font-size directly
├── angular/
│   ├── lms.models.ts               # types mirror LMS Data/schema.sql
│   ├── components/
│   │   ├── course-table/           # GLB-01 · sticky-action-column variant
│   │   ├── folder-filter/          # DOM-67
│   │   ├── create-folder-modal/    # DOM-68
│   │   ├── folder-cell-editor/     # DOM-69
│   │   ├── row-action-cluster/     # DOM-70
│   │   ├── table-pagination/       # DOM-71
│   │   └── bulk-action-bar/        # DOM-72
│   └── pages/course-listing-page/  # CRS-01 · template TPL-01
└── preview/course-listing.html     # runnable, self-contained visual proof
```

## Running it

```bash
node .claude/preview-server.mjs
```

Or via the harness: `preview_start` with the `lms-preview` config in `.claude/launch.json`. Serves `LMS App/` at **http://localhost:4344**.

**Port 4344, not 4321** — `calibration-sds` and `Darwin iterations` both claim 4321, so running two of them together would clash. Override for a one-off with `PORT=4345 node .claude/preview-server.mjs`.

There is no live reload; reload the tab after editing.

## Why there is a `preview/`

There is **no SDS Angular package available to this project** — the only local SDS implementation is React, and it has no Table component. So the Angular source cannot be compiled or run here.

Following the `calibration-sds` precedent, `preview/course-listing.html` is a self-contained transcription of the same markup, class names and tokens. It loads the real `sds-tokens.css`, so what it renders is what the Angular build renders. Open it directly in a browser — no server needed.

The preview is a **verification surface, not a second implementation**. If you change a component, change the Angular source first, then mirror it.

### Preview pages must never `fetch()`

Seed data loads as a **`.js` file assigning a global** (`_objects.seed.js` → `window.LMS_OBJECT_SEED`), pulled in by a `<script src>` ahead of the page script — never as `.json` read at runtime.

`fetch()` is blocked on `file://`, so a fetched seed makes the page work only while the dev server happens to be running and fail with *"Failed to fetch"* when someone double-clicks the file. The seed is still exported from `lms.db`; only the wrapper changed. **New pages follow this** — if a page needs data, generate a `.js` global for it.

### `fetch()` is not the only thing `file://` blocks

Every `file://` document is its own **opaque origin**, so anything the browser fetches under CORS rules fails — not just `fetch()`. Two of those bit this preview on 2026-09-30, both invisible on localhost:

| Resource | What happens off disk | What we do |
|---|---|---|
| **CSS `mask-image` / `clip-path` pointing at an `.svg`** | Refused as cross-origin. A failed mask does **not** fall back to *no mask* — it masks the element **away**, so the thing simply is not there. `SPC-01`'s space folders vanished this way; the page around them looked fine. | Inline the shape as a `data:` URI. See `.spc-folder__back`. |
| **`@font-face src: url(...otf)`** | Refused. `font-display: swap` then does its job and the whole product silently falls back to system sans — no error, just the wrong typeface. | The three DarwinSans faces are declared again as base64 at the foot of `sds-tokens-supplement.css`, after the vendored file so they win. |

**Plain `<img src="…svg">` is fine** — an image is not origin-checked. Do not "fix" the folder sheets.

The rule underneath all three: **a preview page may not depend on an origin it will not have.**

### Wrong numbers or an empty table? Add `?reset=1`

Every store here is **seed + a delta in `localStorage`**. The seed is what shipped; the delta is everything you have done since. A few days of clicking around leaves a delta that no longer agrees with the seed — a space renamed, objects created, a folder still selected, a saved view still applied — and a scoped listing can then show a tab badge and a table that disagree, or nothing at all.

**That is not a `file://` problem and not a data problem.** Append `?reset=1` to any admin page:

```
learning-objects.html?space=spc_001&reset=1
```

It clears every `lms.*` key, strips itself from the URL and reloads, so the page comes back on the pristine seed. Nothing outside the preview's own namespace is touched. Handled in `lms-nav.js`, which all eleven admin pages load — `course-player.html` and `course-preview.html` are learner surfaces and have no reset.

**A zip recipient starts with an empty store**, so they see the seed exactly as it shipped. This is for whoever has been *using* the preview. Anyone can be handed this folder as a zip and double-click a page, and that is the case to design for; localhost is the easy one.

🚩 Both fixes were reasoned from how browsers treat opaque origins and verified over HTTP — the harness used to build this cannot open a real `file://` page, so **if you are testing a zip, double-click `spaces.html` and check the folders draw and the type is DarwinSans.** They are safe either way: a `data:` URI works on every origin.

## CRS-01 — what is built

| Behaviour | Component | Notes |
|---|---|---|
| Folder filter with create action | `DOM-67` | Count badge caps at `99+`. Last row is a create action, not a value. |
| Create folder modal | `DOM-68` | Inline validation: required, ≤60 chars, no duplicate names. |
| Inline folder edit in-cell | `DOM-69` | Pencil reveals on row hover via `opacity`, never `display`, so the row does not reflow. Dropdown replaces cell contents in place. |
| Horizontal scroll, pinned actions | `GLB-01` variant | `position: sticky; right: 0` on the trailing cell — not an overlaid second table, so hover, tab order and row association stay intact. Hover and selection repaint the pinned cell too, or it visually detaches from its row. |
| 3 row actions | `DOM-70` | Person-add and gear emit intent only; their side panels are built later. Kebab carries the remaining course actions. |
| Pagination | `DOM-71` | Ported from calibration. Active page is **grey, not blue**; numbers are not zero-padded. Resets to page 1 when filters change, clamps if the current page stops existing. |
| Filter panel | `DOM-75` | Ported from **calibration-listing** (not landing). Facets mirror the table's columns: Status · Contributor · Language · Type · Last Modified. Per-option counts reflect the *other* facets, so a count shows what that option would add. Edits stage in `draftFilters` and commit only on **Apply**, so a half-built filter never disturbs the table. |
| Saved views | `DOM-76` | Captures folder scope, search, facets, density and hidden columns. Pin / rename / delete; pinned sort to top. |
| Segmented toolbar | `DOM-77` | Views · Filter · Settings joined into one `.tb-seg` control, ported from calibration landing. |
| Bulk selection strip | `DOM-72` | Ported from calibration. Absolutely positioned **over the pagination row**, so the table never changes height. `N/total Records` · underlined *Select all* (spans all pages) · *Move to* white primary · kebab with `Cancel`. Menus fly upward. |
| Tooltips | foundation | `data-tooltip` attribute utility for plain labels; `.sds-tooltip-card` hover card for structured content. Both ported from calibration. |
| Nested folders | `DOM-67/68/69` | Three levels. Tree shape and roll-up counts come from `buildFolderTree()` in `lms.models.ts` — all three folder surfaces share it. Parent picker hides depth-2 folders so the cap is enforced at selection, not on save. |
| Overlays in a scrolling table | `DOM-69/70` | `position: fixed` + `positionOverlay()`. Two separate bugs required this — see *Overlays* below. |
| Collapsible folder tree | `DOM-67` | Chevrons on parents, expanded by default. The cell editor (`DOM-69`) deliberately stays flat-indented — it is a compact picker, and collapsing could hide the row's current value. |
| Selected-row state | `GLB-01` | Same tint as hover. Both selectors are qualified `tbody tr …` so they outrank `tbody td`'s own background — without that a selected row silently stays white. |

Measurements come from Figma node `14:8713`: 40px header, 52px rows, 128px action rail, 227×32 dropdowns, 32px page gutters.

## Slide-in panels must not paint when closed

`DOM-74` (settings) and `DOM-75` (filter) rest off-screen at `transform: translateX(100%)`. Both carry a **leftward** shadow (`-8px 0 32px`), which projects back into the viewport and reads as a dark band down the page's right edge — visible even though the panel itself is off-screen.

Closed panels therefore set `visibility: hidden`, with the transition delayed by the slide duration so the animation still plays on close:

```scss
.panel        { visibility: hidden;  transition: transform .28s ease, visibility 0s linear .28s; }
.panel.is-open{ visibility: visible; transition: transform .28s ease, visibility 0s; }
```

Carry this over when these panels are ported to Angular — `display: none` would kill the animation, and `opacity: 0` would not stop the shadow.

## Overlays in a scrolling table

**Everything that overflows a row is affected** — row kebab menus, the in-cell folder editor, and the contributor / language hover cards. All are viewport-positioned via `positionOverlay()`.

Menus opened from inside `GLB-01` hit two independent problems, and fixing only one leaves a visible bug:

1. **Clipping.** The scroll region sets `overflow-x: auto` for column scrolling. Per spec, once one axis is not `visible` the other resolves to `auto` too — there is no way to scroll horizontally while letting content overflow vertically. An absolutely-positioned menu is cut off on the lower rows.
2. **Stacking.** Sticky action cells carry `z-index: 2`, which makes each one a *stacking context*. A menu inside one is trapped there, so the sticky cells of later rows paint over it no matter how high the menu's own `z-index` is.

`position: fixed` solves (1) but **not** (2) — fixed positioning escapes clipping, not stacking contexts. Both are needed:

- `positionOverlay()` in `angular/overlay-position.ts` places the overlay against the viewport, flipping above the trigger when there is no room below and clamping to the edges.
- `.course-table__cell--actions:has(.row-actions__menu) { z-index: 20 }` lifts the whole cell while it holds an open menu.

Fixed coordinates go stale the moment anything scrolls, so overlays **dismiss on scroll and resize** rather than trying to track.

Hover cards are a special case: CSS `:hover` reveals them but cannot compute coordinates, so a delegated `mouseover`/`focusin` handler on the table places them as they appear, and flips the caret when the card lands above its trigger.

## Typography

Darwin Sans ships in `src/assets/fonts/`, registered by `sds-tokens.css` at three weights.

**Icon sizes:** `--sds-icon-size-medium` (20px) for row actions. Note that an equal box is not equal *size*: the gear's artwork fills 92% of a 24-unit viewBox where its siblings fill ~71%, so at an identical 20px box it read visibly larger. Its viewBox is padded to 31 units (ink → 0.71) with `stroke-width: 2.3` to hold the rendered stroke at ~1.5px. Check ink extent with `getBBox()`, not just the CSS box, when an icon looks off. Figma only defines *small* = 16, so medium/large are inferred from the 4px step — 🚩 confirm with SDS.

**SDS "Book" is weight 300, not 400.** The token file is explicit (`--sds-body-m-book-font-weight: 300`) and only 300/500/700 faces exist. Setting 400 makes the browser synthesise a face instead of loading the real one — text looks subtly wrong and heavier than the design. The mixins in `_sds-typography.scss` are the safe path; use them rather than setting `font-size`/`font-weight` by hand.

## Rules

1. **Zero raw hex.** Every colour is a `var(--sds-*)`. Every type style is a `@include sds.sds-*` mixin.
2. **Primary CTAs are charcoal** (`--sds-bg-primary-active`) — never blue.
3. **4px grid.** No fractional positioning.
4. Standalone components, `OnPush`, typed inputs/outputs. Presentational components never inject a service.
5. Every SDS-derived element carries an inline `[SDS: Name — node-id=…]` comment so the mapping survives handover.

## Before this compiles

- Wire the SDS Angular package and replace the inline SVGs with SDS icon components.
- Replace `TODO_DATA` in `course-listing-page.component.ts` with a real `CourseService`.
- Replace `TODO_PANEL` with the User Assignment and Course Settings side panels.
- Replace `TODO_ROUTING` with the route to `CRS-03`.
- Add one Storybook story per state and variant — until then these components cannot reach the Claude Design canvas.

## ⚠️ Preview is ahead of the Angular source

The rule is that the Angular source leads and the preview mirrors it. Right now these exist **in the preview only** and must be ported before this is handed anywhere:

| Feature | Angular status |
|---|---|
| Collapsible search (`DOM-73`) | not started |
| Settings panel — density + column visibility (`DOM-74`) | not started |
| Filter panel — faceted, draft-then-apply (`DOM-75`) | not started |
| Saved views — pin/rename/delete, localStorage (`DOM-76`) | not started |
| Segmented toolbar group (`DOM-77`) | not started |
| Chevrons in the in-cell editor (`DOM-69`) and bulk *Move to* (`DOM-72`) | filter dropdown only |
| Shared folder-row renderer | preview has one helper; Angular still has per-component tree code |
| Whole `OBJ-01` learning-objects page (table, preview panel, filter + settings panels) | not started |
| `OBJ-02` details + settings panes (`DOM-82`, `DOM-83`) | **shell exists**; the two panes are templated in Angular but unverified — no compiler here |

This is the largest gap in the project right now and should be closed before anything else is added.

### `OBJ-02` exists in both, on purpose

`DOM-78` (authoring panel shell), `DOM-79` (media uploader) and `DOM-81` (rich text
editor) are written in Angular **and** in the preview, because `DOM-78` is the
reuse contract course creation will import — a preview-only version would leave
`CRS-02` with nothing to call. The contract lives in
[`lo-authoring-panel.models.ts`](angular/components/lo-authoring-panel/lo-authoring-panel.models.ts):
if a change there does not break the course-creation call site, the panel is still
genuinely shared.

**Caveat, stated plainly:** the Angular components cannot be compiled or run here
(no SDS Angular package — see above), so they are type-consistent and audited for
undefined classes and tokens, but they are **not** verified in a browser. The
preview is what was verified end to end. Treat the Angular source as the reviewed
port, not as tested code, until the package lands.

**`GLB-15` (module sub-nav) is the exception** — it exists in both, deliberately. It is the only navigation between pages, so a preview-only version would leave the preview's pages linked and the Angular app's pages not. Source list lives in `preview/lms-nav.js` (`LMS_NAV`) and in the `items` input of `angular/components/module-sub-nav/`. **Adding a page means adding a row in both** — that is the one duplication in the project that is on purpose, and the reason it is called out here.

## Known gaps

- 🚩 **Token export incomplete** — 12 tokens stopgapped in `sds-tokens-supplement.css`. Delete that file once SDS ships them.
- 🚩 **No SDS Table component** in the local package; `GLB-01` is built from primitives.
- Saved views persist to `localStorage` under `lms.crs01.views`. Real implementation should move this server-side so views follow the admin across devices, and add sharing (calibration's CohortStore has the same local-only limitation).
- Rename / "save as new view" use `prompt()` in the preview. Angular should use the SDS modal (`DOM-68`'s shell).
- 🚩 **White-alpha rgba() literals** in `DOM-72` — carried over verbatim from calibration because SDS has no white-alpha token scale. Raise with SDS rather than inventing tokens.
- The preview re-renders the whole `<tbody>` on every selection change, which detaches focus. Angular's `trackBy` avoids this; the preview takes the shortcut.
- Preview avatars use `i.pravatar.cc` (the same placeholder service as calibration). They are external URLs, so avatars fall back to initials offline.
- Bulk selection is page-scoped in the preview. The Angular page keeps a `selectedIds` set that survives paging — the two differ deliberately, and the Angular behaviour is the intended one.

## Reference implementation

`calibration-sds/preview/calibration-landing_Preview.html` (the Downloads copy — 14k lines, newer than the Antigravity one) is the canonical source for table furniture: pagination, bulk-action strip, tooltips, row menus. **Check it before building anything table-related** — most of it already exists there.
