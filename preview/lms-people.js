/* =============================================================================
   `GLB-34` · People cell — avatar + name, avatar group, list on hover
   -----------------------------------------------------------------------------
   One renderer for "who these people are" wherever a surface shows a few of
   them: an owner, a pair of instructors, a space's contributors. It existed
   three times before this file — `CRS-01`/`OBJ-01`'s contributor cell (one
   person), `ILT-01`'s `instructorCell` (one plus `+N` plus a hover list) and
   `SPC-01`'s `avatarsHtml` (an overlapped group plus a hover list) — all drawing
   the same avatars from the same classes and disagreeing about the rest.

   THREE SHAPES. The count decides between the first two; `lead` picks the third:
     · ONE person  → avatar + name. A name is worth reading when there is one.
     · SEVERAL     → the overlapped group and `+N`. Three names on a table row is
                     a paragraph; the faces are the scannable form, and the names
                     are one hover away.
     · `lead: true` → the first person NAMED, then `+N` carrying the list. This
                     is `CRS-01`'s contributor cell, and it is the right shape
                     for a table whose reader is asking "who", where the stack
                     is right for a card with no room for a name.

   The hover list is `.sds-tooltip-wrapper` + `.sds-tooltip-card`, the pattern
   `OBJ-01` uses for skills and `ILT-01` for co-instructors, placed by `GLB-33`
   (`lms-hover-card.js`) where the host page loads it and by the host's own
   `placeSideCard` where it does not — this module renders, it does not place.

   Classes are `.course-table__avatar*`, which is where the avatar's look is
   defined; only the GROUP's overlap is this module's (`.lms-avas*`, ported from
   `SPC-01`'s `.spc-avatars*`).

   Usage:
     LMSPeople.cell(people, { label: 'Instructors', empty: 'Unassigned' })
     LMSPeople.group(people, { max: 3 })       // faces only, no name, no card
   `people` is `{ id, name, imageUrl, org }` — the shape `LMS_INSTRUCTORS`,
   `LMS_PEOPLE` and every record's `owner` already have.
   ============================================================================= */

window.LMSPeople = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* One face. The image is optional and the initial sits under it, so a broken
     or missing URL degrades to the initial rather than to an empty disc —
     `onerror` removes the image and reveals what was always behind it. */
  /* 🚩 THE EMPLOYEE CODE LIVES HERE, not on a page (2026-10-04). `CRS-11` built
     it first and `CRS-10`'s roster wanted the same cell an hour later — two
     copies of a format string is how `EMP00001` and `EMP-001` end up on two
     screens showing the same person.
     DERIVED, because `hcm_employee` has no employee-code column at all
     (§12.163): `emp_001` → `EMP00001`, five digits, stable per person. A display
     value — nothing searches on it yet, which is the half of the gap that
     matters. */
  function code(id) {
    return `EMP${String(id || '').replace(/\D/g, '').padStart(5, '0')}`;
  }

  function avatar(p, cls) {
    return `
      <span class="course-table__avatar${cls ? ` ${cls}` : ''}">
        ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
        <span class="course-table__avatar-initial">${esc((p.name || '?')[0])}</span>
      </span>`;
  }

  /**
   * The overlapped stack, and `+N` for the rest.
   * @param opts.max        faces before `+N` — a card has room for four, a table
   *                        column for three, so the host says.
   * @param opts.noOverflow show only the first `max` and no count (a preview).
   * @param opts.tips       a `data-tooltip` per face, and the remainder's names
   *                        on the `+N`. For a group that is NOT inside a hover
   *                        card — on `SPC-01`'s cards the stack is all there is,
   *                        so without these the names cannot be read at all.
   *                        Off inside `cell()`, where the card lists everyone and
   *                        a per-face tooltip would fire three times over it.
   */
  function group(people, opts) {
    const o = opts || {};
    const cap = o.max || 3;
    /* SDS's avatar sizes are a fixed set (16/24/32/40/80). 24 is the table
       default; a caller that wants another passes it rather than restyling the
       component from outside. */
    const size = o.size || 24;
    const all = (people || []);
    const shown = all.slice(0, cap);
    /* 🚩 `extra` — ENTITIES THE PILE COUNTS BUT DOES NOT DRAW (2026-10-21).
       -----------------------------------------------------------------------
       `SPC-01`'s *People with access* is the case: a space is shared with named
       people AND with AUDIENCES, and an audience is not a face — drawing
       *Branch Operations — India* as a circle with a B in it would make a region
       look like a person. It still has to be counted, or the pile claims two
       people have access to a space 1,284 people can reach.
       The SDS pile's `+N` already means *and this many more*
       `[Figma EIr5CEfAzgj6zaOS1aDuWV 25424-10046]`, which is exactly the right
       shape for it: a count, not a portrait. So the extras go INTO the overflow
       rather than beside it as a second label, and the host's hover card is
       where the breakdown lives.
       🚩 It is added to `rest`, so a pile with no overflow of its own still gets
       a `+N` when there are extras — which is the common case here: two people
       and two audiences is `+2`, not nothing. */
    const extra = Math.max(0, Number(o.extra) || 0);
    const rest = (o.noOverflow ? 0 : all.length - shown.length) + extra;
    const tip = t => (o.tips ? ` data-tooltip="${esc(t)}"` : '');
    /* 🚩 SDS CLASS NAMES ALONGSIDE THE LOCAL ONES (2026-10-01, owner call *"ensure
       it is sds avatar group"*). SDS calls this an **AvatarPile** —
       `.sds-avatar-pile` / `.sds-avatar` / `.sds-avatar-pile__more`, ported from
       the calibration reference rather than re-derived — and this component had
       been a fork of it under names of its own. Both sets are emitted rather than
       swapped: `.course-table__avatar` is sized and positioned by a dozen
       contextual rules across the roster, the listings and the space cards, and
       replacing the markup under them would be a visual change on every one of
       those surfaces to fix a naming problem on this one. The SDS names now
       carry the shape; the local names stay until each caller's contextual CSS
       is moved over, which is the registry's job and not this edit's. */
    return `
      <span class="sds-avatar-pile lms-avas">
        ${shown.map(p => `<span class="sds-avatar sds-avatar--${size} course-table__avatar lms-avas__one"${tip(p.name)}>
            ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
            <span class="course-table__avatar-initial">${esc((p.name || '?')[0])}</span>
          </span>`).join('')}
        ${rest ? `<span class="sds-avatar-pile__more sds-avatar-pile__more--${size} course-table__avatar-overflow lms-avas__more"${
          /* The tooltip names the people it hides; it cannot name the `extra`,
             which the host knows about and this does not. A host using `extra`
             is expected to carry its own card — `SPC-01` does. */
          tip(all.slice(cap).map(p => p.name).join(', '))}>+${rest}</span>` : ''}
      </span>`;
  }

  /* The list itself. One row per person, their org beside them when they have
     one — an external instructor's firm is the thing that distinguishes two
     people called Sharma.
     ---------------------------------------------------------------------------
     🚩 **A SECOND SHAPE SINCE 2026-11-13: `DOM-129`'s CARD, WITH PEOPLE IN IT**
     (owner call, `DOM-151`'s configure step: *"on hover show the list of employees
     like attached image and on clicking open a panel of list of employees"*).
     `DOM-129` built that card this morning for *Used in* — a head, a capped list,
     a hairline and a *View all N* into a panel — on an owner call that spelled
     the rule out (*"handle the scenario where the list is more than 5, show 5 in
     tooltip with a view more button in it which opens the panel"*). A list of
     twenty-two people is the same problem, so this takes the same card rather
     than growing a second answer to it: the `.ui-card*` classes are reused whole
     and this adds only what a PERSON row has that a course title does not — a
     face and a second line.
     🚩 IT IS A VARIANT, NOT A REPLACEMENT. With none of `sub`/`max`/`more` the
     plain `.tt-row` card below is what every existing caller still gets; a card
     that silently grew a head and a cap would change `OBJ-01`'s skills and
     `ILT-01`'s co-instructors without anybody asking.
     @param opts.sub   `(p) => string` — the row's second line (`CODE · Dept`).
     @param opts.max   rows before the list stops and `more` accounts for the rest.
     @param opts.more  `{ label, attrs }` — the footer control that opens a panel;
                       `attrs` is the host's own delegated hook, written verbatim. */
  function cardHtml(people, label, opts) {
    const o = opts || {};
    if (!o.sub && !o.max && !o.more) {
      return `
      <span class="sds-tooltip-card" role="tooltip"><strong>${esc(label || 'People')}</strong>
        ${people.map(p => `
          <span class="tt-row">
            <span class="tt-person">
              <span class="tt-av"${p.imageUrl ? ` style="background-image:url(${esc(p.imageUrl)})"` : ''}
                >${p.imageUrl ? '' : esc((p.name || '?')[0])}</span>
              <span class="name">${esc(p.name)}</span>
            </span>
            ${p.org ? `<span class="tt-org">${esc(p.org)}</span>` : ''}
          </span>`).join('')}
      </span>`;
    }
    const shown = o.max ? people.slice(0, o.max) : people;
    const rest = people.length - shown.length;
    /* The footer is drawn only when something is actually HIDDEN. A *View all 5*
       under five rows is a door onto the room you are standing in — `DOM-129`'s
       own rule, and the reason its `more` is conditional too. */
    const more = (rest > 0 && o.more)
      ? `<button class="ui-card__more" type="button" ${o.more.attrs || ''}
                 aria-label="${esc(o.more.ariaLabel || o.more.label || 'View all')}">${
          esc(o.more.label || `View all ${people.length}`)}</button>`
      : '';
    return `
      <span class="sds-tooltip-card ui-card ui-card--people" role="tooltip">
        <strong class="ui-card__head">${esc(label || 'People')}</strong>
        <span class="ui-card__list">
          ${shown.map(p => `
            <span class="ui-card__row">
              <span class="tt-av"${p.imageUrl ? ` style="background-image:url(${esc(p.imageUrl)})"` : ''}
                >${p.imageUrl ? '' : esc((p.name || '?')[0])}</span>
              <span class="ui-card__stack">
                <span class="ui-card__name">${esc(p.name)}</span>
                ${o.sub ? `<span class="ui-card__sub">${esc(o.sub(p) || '')}</span>` : ''}
              </span>
            </span>`).join('')}
        </span>
        ${more}
      </span>`;
  }

  /**
   * The cell.
   * @param people  array of {id, name, imageUrl, org}
   * @param opts.label   heading of the hover list ("Instructors")
   * @param opts.empty   what to render when there is nobody; omit for an em dash
   * @param opts.emptyTip tooltip on that empty state — say WHY it matters
   * @param opts.max     faces before `+N` (default 3)
   * @param opts.attrs   a delegated hook (`data-au-act="selected"`) written on the
   *                     pile, which makes it a BUTTON. For a host where the faces
   *                     are the way into a fuller list.
   * @param opts.triggerLabel  that button's `aria-label`; defaults to the names.
   * @param opts.card    `{ max, sub, more }` — see `cardHtml`. Switches the hover
   *                     list to `DOM-129`'s capped card with a foot.
   */
  function cell(people, opts) {
    const o = opts || {};
    const list = (people || []).filter(Boolean);

    if (!list.length) {
      return o.empty
        ? `<span class="lms-people__none"${o.emptyTip ? ` data-tooltip="${esc(o.emptyTip)}"` : ''}>${esc(o.empty)}</span>`
        : '<span class="course-table__empty-cell">—</span>';
    }

    /* ONE PERSON: the name is the point and there is nothing to expand. No hover
       card either — a card that lists one row the cell already shows is a second
       copy of the same fact. The org rides as a tooltip, as `ILT-01` has it. */
    /* `faces: true` (2026-11-23, `ILT-02`'s table view) — the FACE GROUP even
       for one person, so a column of them reads as one shape: a row with one
       trainer and a row with two line up, and no name runs under a sticky
       actions cell. The name is one hover away in the same card the group
       already opens. */
    if (list.length === 1 && !o.faces) {
      const p = list[0];
      /* `lead` uses `CRS-01`'s classes even at one person, or the column would
         change its markup — and with it its gap and its truncation — between a
         row with one name and a row with two. */
      const wrap = o.lead ? 'course-table__contributor lms-people lms-people--lead' : 'lms-people';
      const nameCls = o.lead ? 'course-table__contributor-name' : 'lms-people__name';

      /* 🚩 `sub` IS SDS's *Avatar Horizontal* WITH ITS SUBTITLE SLOT FILLED
         `[Figma qQgKJmYhSgDt0UUZdRoMWW 503-39766]`, added 2026-10-04 when
         `CRS-11` needed an employee code under each name.
         -------------------------------------------------------------------
         The design has a Title and a Subtitle stacked beside a **32px** avatar;
         this component had only ever drawn the title, so `CRS-11` built the
         second line itself and lined it up with a 28px left margin — which is a
         fork of a registered component held together by a magic number.
         The geometry is the Figma's: 32px avatar, 8px gap, the two lines stacked
         with NO gap between them (`body/m/medium` 14/20 over `body/s/book`
         12/16), and the avatar centred against the pair rather than against the
         first line.
         🚩 ONLY WHEN `sub` IS PASSED. Every existing caller renders exactly what
         it rendered before — a 24px avatar on one line — because a two-line cell
         is a taller row and nobody else asked for one. */
      if (o.sub) {
        return `
          <span class="${wrap} lms-people--stack">
            ${avatar(p, 'course-table__avatar--32')}
            ${/* 🚩 SDS TYPE CLASSES, NOT HAND-SET PROPERTIES (owner call
                 2026-10-04: *"use sds fonts styles only"*). `sds-tokens.css`
                 ships a utility per style — `.sds-body-m-medium` is the Figma's
                 Title and `.sds-body-s-book` its Subtitle — each setting size,
                 weight and line-height from its own three tokens. Writing those
                 three by hand is how a cell ends up 14/18/500 while the style it
                 claims to be is something else; the class cannot drift from the
                 token because it IS the token. */''}
            <span class="lms-people__stack">
              <span class="${nameCls} sds-body-m-medium"${p.org ? ` data-tooltip="External — ${esc(p.org)}"` : ''}>${esc(p.name)}</span>
              <span class="lms-people__sub sds-body-s-book">${esc(o.sub)}</span>
            </span>
          </span>`;
      }

      /* 🚩 `size` REACHES THE SINGLE FACE TOO (2026-11-13). It used to govern
         only the PILE, so a host asking for 32 got a 32px stack at two people
         and a 24px face at one — the cell changing size with its own contents.
         `.course-table__avatar` is 24 by default and `--32` is the one modifier
         defined for it (the `sub` variant has always hard-coded that class);
         anything else falls back to the default rather than emitting a class
         this stylesheet does not have. */
      return `
        <span class="${wrap}">
          ${avatar(p, o.size === 32 ? 'course-table__avatar--32' : '')}
          <span class="${nameCls}"${p.org ? ` data-tooltip="External — ${esc(p.org)}"` : ''}>${esc(p.name)}</span>
        </span>`;
    }

    /* SEVERAL, `lead` VARIANT: the first person named, and `+N` carrying the
       rest (owner call 2026-09-21: *"use the same component used in the
       contributor column in the courses table"*). It is `CRS-01`'s contributor
       cell exactly — same classes, same badge, same card — and the argument for
       it over the stack is that a column of faces answers "how many" while a
       column of NAMES answers "who", which is the question a table of records
       is usually being asked. The stack stays the default for a card, where
       there is no room for a name.

       Note the `+N` counts everyone BUT the lead, while the card lists everyone
       INCLUDING them: the badge is "and N more", the card is the full list. */
    if (o.lead) {
      const first = list[0];
      const rest = list.length - 1;
      return `
        <span class="course-table__contributor lms-people lms-people--lead">
          ${avatar(first)}
          <span class="course-table__contributor-name"${
            first.org ? ` data-tooltip="External — ${esc(first.org)}"` : ''}>${esc(first.name)}</span>
          ${rest ? `<span class="sds-tooltip-wrapper" tabindex="0" data-hover-card
                aria-label="${esc(o.label || 'People')}: ${esc(list.map(p => p.name).join(', '))}">
              <span class="sds-badge sds-badge--neutral sds-badge--compact">+${rest}</span>
              ${cardHtml(list, o.label)}
            </span>` : ''}
        </span>`;
    }

    /* SEVERAL: faces, and the whole list on hover. `tabindex="0"` because a
       hover-only list is a mouse-only list.
       🚩 `attrs` MAKES THE PILE A REAL BUTTON (2026-11-13), for a host where the
       faces are also the way INTO something — `DOM-151`'s configure step opens the
       full list in a panel from them. It is the shape `DOM-129` already has: the
       wrapper hovers, a button inside it is pressed, and the card's own *View
       all* carries the same hook so either route lands in the same place.
       🚩 AND THE WRAPPER DROPS ITS `tabindex` WHEN IT HAS ONE. Two tab stops over
       one control is a keyboard user pressing Tab twice to get past a pile of
       faces, and the button is `:focus-within`, so the card still opens. */
    const trigger = o.attrs
      ? `<button class="lms-people__trigger" type="button" ${o.attrs}
                 aria-label="${esc(o.triggerLabel || `${o.label || 'People'}: ${list.map(p => p.name).join(', ')}`)}"
          >${group(list, { max: o.max, size: o.size })}</button>`
      /* `size` passes through (2026-11-13): a host that states 24 should get
         24 from the cell as well as from a bare `group()` call, rather than
         having its intent silently answered by this component's default. */
      : group(list, { max: o.max, size: o.size });
    return `
      <span class="sds-tooltip-wrapper lms-people"${o.attrs ? '' : ' tabindex="0"'} data-hover-card${
        o.attrs ? '' : `
            aria-label="${esc(o.label || 'People')}: ${esc(list.map(p => p.name).join(', '))}"`}>
        ${trigger}
        ${cardHtml(list, o.label, o.card)}
      </span>`;
  }

  return { cell, group, avatar, code };
})();
