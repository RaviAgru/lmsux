/* GLB-02 · Skill and competency picker
   ============================================================================
   Search the taxonomy, add a chip, remove a chip. That is the whole surface, and
   it is the same surface on `OBJ-05`'s details panel, `CRS-03`'s classification
   tab and now `ASM-02.B`'s assessment details — which is why it is finally one
   component rather than a fourth hand-written copy.

   **There is no free-text skill.** Everything added here comes from
   `LMS_SKILL_TAXONOMY` or `LMS_COMPETENCY_TAXONOMY`; a term that matches nothing
   offers nothing to click. That is the product rule, not a UI preference — these
   ids are what an assessment writes back to the employee profile on pass, and a
   typo'd skill is a proficiency nobody can report on.

   Two taxonomies, one control. Skills are technical and regulatory capability;
   competencies are behavioural. They are searched and chipped identically, so
   they share a picker and differ only in which list is read.

   Usage:
     LMSSkillPicker.html({ id, kind: 'skill' | 'competency' | 'both',
                           selected: [{id, name, category}], label, hint })
     // then, in a delegated click/input handler on the host page:
     LMSSkillPicker.matches(term, kind, selected)   → up to 8 taxonomy entries
     LMSSkillPicker.find(id)                        → the entry, either taxonomy

   The host owns the array and the re-render, exactly as it owns its own state
   everywhere else — this module renders and searches, and never writes.
*/
window.LMSSkillPicker = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const X_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function taxonomy(kind) {
    const skills = window.LMS_SKILL_TAXONOMY || [];
    const comps = window.LMS_COMPETENCY_TAXONOMY || [];
    if (kind === 'competency') { return comps; }
    if (kind === 'both') { return skills.concat(comps); }
    return skills;
  }

  /* Matches on name OR category, because an admin looking for "the AML one"
     types the area before they remember the exact title. Capped at 8: a
     typeahead that returns forty rows is a list, and a list is a different
     control. */
  function matches(term, kind, selected) {
    /* Keyed on BOTH: a selection loaded from a record carries names and no ids
       (that is the stored shape), while one just picked carries both. Matching
       on id alone let an already-mapped skill be added a second time. */
    const taken = new Set();
    (selected || []).forEach(s => { if (s.id) { taken.add(s.id); } if (s.name) { taken.add(s.name); } });
    const t = String(term || '').trim().toLowerCase();
    return taxonomy(kind)
      .filter(s => !taken.has(s.id) && !taken.has(s.name))
      .filter(s => !t || s.name.toLowerCase().includes(t)
                      || (s.category || '').toLowerCase().includes(t))
      .slice(0, 8);
  }

  function find(id) {
    return taxonomy('both').find(s => s.id === id) || null;
  }

  /* The proficiency scale, READ FROM `DOM-127` rather than restated. It was a
     second list here, and a second list is how "L2 · Working" and
     "Intermediate" ended up naming the same stored number. */
  const LEVELS = () => LMSProficiencyCard.SCALE;
  const labelFor = lv => LMSProficiencyCard.labelFor(lv);

  /* A mapped skill with its target proficiency.
     -------------------------------------------------------------------------
     `DOM-127`, the SAME card `CRS-03` uses (owner call 2026-09-09: *"use the
     same proficiency selector that we use in the course builder settings, the
     one with the slider"*). What was here before was a row with a 5-stop
     dropdown — a level stated without its scale, which is exactly the complaint
     that produced `DOM-127` for the course in the first place. One control, one
     scale, in both builders.

     🚩 THE SCALE CHANGES WITH IT. This module named five stops (Awareness ·
     Working · Practitioner · Advanced · Expert); `DOM-127` names four (Beginner
     · Intermediate · Proficient · Expert) from `[Figma 75-13032]`. Levels are
     stored as NUMBERS, so a seeded `2` now reads "Intermediate" rather than "L2
     · Working", and a seeded `5` clamps to 4. Both scales are still unconfirmed
     with the HCM platform team — §12.51 — so this does not settle which is
     right; it stops the product from carrying two at once. `LEVELS`/`labelFor`
     stay exported for anything reading a stored level, and now DELEGATE to the
     card so they cannot drift from it. */
  function rowsHtml(selected, ns) {
    if (!selected.length) { return ''; }
    return `<div class="ase-skills">${selected.map((s, i) => LMSProficiencyCard.html({
      kind: ns, index: i, name: s.name, level: s.level, hint: s.description,
    })).join('')}</div>`;
  }

  function chipsHtml(selected, ns) {
    return (selected || []).map(s => `
      <span class="sds-pill">${esc(s.name)}
        <button class="lap-skill-x" type="button" data-${ns}-remove="${esc(s.id)}"
                aria-label="Remove ${esc(s.name)}">${X_ICON}</button>
      </span>`).join('');
  }

  /* The suggestion list, rendered by the host into `#<id>List` as the term
     changes. Kept here so the row markup cannot drift between pages — `OBJ-01`
     once rendered these as centred wrapping chips because the row class was
     guessed rather than shared. */
  function listHtml(hits) {
    if (!hits.length) {
      return `<p class="lo-add-empty">Nothing in the taxonomy matches. Skills cannot be typed in — they come from HCM.</p>`;
    }
    return hits.map(s => `
      <button class="lo-add-item" type="button" data-pick="${esc(s.id)}">
        <span class="lo-add-item__name">${esc(s.name)}</span>
        <span class="lo-add-item__meta">${esc(s.category || '')}</span>
      </button>`).join('');
  }

  function html(opts) {
    const o = opts || {};
    const id = o.id || 'skillPicker';
    const ns = o.ns || 'skill';
    const selected = o.selected || [];
    return `
      ${/* SEARCH FIRST, then what has been added (owner call 2026-09-09: *"move
           search above the added skills"*). The field is the control you come to
           this block to USE; the cards below are the record of having used it.
           Under them it moved down the page as the list grew — with four
           proficiency cards it had left the fold entirely, so adding a fifth
           skill meant scrolling past the four you already had. */''}
      <div class="skp" data-skp="${esc(id)}">
        <div class="skp__field">
          <input class="sds-input" id="${esc(id)}" type="text" autocomplete="off"
                 role="combobox" aria-expanded="false" aria-controls="${esc(id)}List"
                 data-skp-input="${esc(id)}"
                 placeholder="${esc(o.placeholder || 'Search the taxonomy…')}">
          <div class="lo-add-menu skp__list" id="${esc(id)}List" data-skp-list="${esc(id)}" hidden></div>
        </div>
        ${o.levels
          ? rowsHtml(selected, ns)
          : (selected.length ? `<div class="sds-pill-group skp__chips">${chipsHtml(selected, ns)}</div>` : '')}
      </div>`;
  }

  return { html, listHtml, rowsHtml, matches, find, chipsHtml, taxonomy, LEVELS, labelFor };
})();
