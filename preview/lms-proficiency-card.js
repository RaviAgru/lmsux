/* =============================================================================
   DOM-127 · Proficiency card — shared
   -----------------------------------------------------------------------------
   Transcribed from `[Figma AaL2iT5U826otXkfJnlwMp node 75-13032]` ("Skill
   Proficiency", SDS LXP): a 16px card with the capability's name on the first
   row, a delete control at its right edge, and an **SDS Slider** underneath
   whose four stops are the proficiency scale.

   The card is the answer to a question a chip cannot answer. `CRS-03` used to
   carry skills as pills reading "Code of Conduct L2", which states the level
   without offering the scale — an admin could not see that L2 of 4 is
   Intermediate, and could not change it at all. The slider puts the whole scale
   on screen and makes the level the thing you set.

     · Track 4px, `bg/neutralgrey/light4`, radius 24. The filled run to the
       handle is `bg/neutralcharcoal/default` at 80% opacity.
     · Four interval marks, one per stop, evenly spread.
     · Labels under the track: the selected one takes the title colour and
       medium weight, the rest stay `caption/medium` grey. First is left
       aligned, last is right aligned, so the row's ends match the track's.

   Level is stored as a NUMBER (1-4), not as a label. `state.skills[].level` was
   already numeric, seeded records carry `2` and `3`, and the four names are a
   presentation of that scale rather than a replacement for it — so a scale that
   later gains a fifth stop is a change to `SCALE` and nothing else.
   🚩 §12.51: the scale itself is still unconfirmed with the HCM platform team
   (§6.1), and this design is the first artefact to name its stops.

   Usage:
     LMSProficiencyCard.html({ kind:'skill', index:0, name:'…', level:2, ai:true })
     LMSProficiencyCard.SCALE            // [[1,'Beginner'], …]
     LMSProficiencyCard.levelFromClick(el, clientX)   // which stop was hit

   The host owns the record. The card emits `data-prof-set` / `data-prof-remove`
   with its kind and index and nothing else, so one delegated handler in the page
   serves every card — the same contract `DOM-97`'s row actions use.
   ============================================================================= */

window.LMSProficiencyCard = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* The scale, named by the LXP design. Numeric keys because that is what the
     record stores and what the HCM write-back will carry. */
  const SCALE = [[1, 'Beginner'], [2, 'Intermediate'], [3, 'Proficient'], [4, 'Expert']];

  const SPARK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 1.6 4.8L18.4 9.4 13.6 11l-1.6 4.8L10.4 11 5.6 9.4l4.8-1.6Z"/><path d="M18 15.5 18.7 18l2.5.7-2.5.8-.7 2.5-.8-2.5-2.5-.8 2.5-.7Z"/></svg>';
  const TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 4h4M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/></svg>';

  /**
   * @param {{kind:string, index:number, name:string, level:number, hint?:string, ai?:boolean}} o
   *   `ai` draws the *AI suggested* tag after the name (2026-12-15).
   *   `kind` and `index` address the record for the host's handler; `hint` is the
   *   optional line under the name (a competency's description — skills have no
   *   equivalent, so it is optional rather than empty).
   */
  function html(o) {
    const level = clamp(o.level);
    /* The handle sits ON its stop, not at a percentage of the track: a four-stop
       slider whose handle can rest between stops is claiming a level that does
       not exist. `calc` keeps it centred on the mark at both ends, where a plain
       percentage would hang the handle half off the track. */
    const at = `calc(${((level - 1) / (SCALE.length - 1)) * 100}% + ${8 - (level - 1) * (16 / (SCALE.length - 1))}px)`;
    return `
      <div class="prof-card" data-prof-card="${esc(o.kind)}:${o.index}">
        <div class="prof-card__head">
          <span class="prof-card__id">
            ${/* 🚩 `ai: true` → an *AI suggested* tag after the name (owner call
                 2026-12-15: *"for the skills added by AI, add a small tag saying
                 AI suggested"*). The host decides; the card only draws it. */''}
            <span class="prof-card__title">
              <span class="prof-card__name">${esc(o.name)}</span>
              ${o.ai ? `<span class="sds-badge sds-badge--compact sds-badge--ai">${SPARK}AI suggested</span>` : ''}
            </span>
            ${o.hint ? `<span class="prof-card__hint">${esc(o.hint)}</span>` : ''}
          </span>
          <button class="sds-btn-icon prof-card__del" type="button"
                  data-prof-remove="${esc(o.kind)}:${o.index}"
                  data-tooltip="Delete"
                  aria-label="Remove ${esc(o.name)}">${TRASH}</button>
        </div>

        <div class="prof-slider" data-prof-slider="${esc(o.kind)}:${o.index}"
             role="slider" tabindex="0" aria-label="${esc(o.name)} proficiency"
             aria-valuemin="1" aria-valuemax="${SCALE.length}" aria-valuenow="${level}"
             aria-valuetext="${esc(labelFor(level))}">
          <div class="prof-slider__track">
            <div class="prof-slider__fill" style="width:${at}"></div>
            ${SCALE.map((_, i) => `<span class="prof-slider__tick" style="left:${(i / (SCALE.length - 1)) * 100}%"></span>`).join('')}
            <span class="prof-slider__handle" style="left:${at}"></span>
          </div>
          <div class="prof-slider__labels">
            ${SCALE.map(([v, label]) => `
              <button class="prof-slider__label${v === level ? ' is-active' : ''}" type="button"
                      data-prof-set="${esc(o.kind)}:${o.index}:${v}"
                      aria-pressed="${v === level}">${esc(label)}</button>`).join('')}
          </div>
        </div>
      </div>`;
  }

  const clamp = v => {
    const n = Number(v);
    if (!Number.isFinite(n)) { return 1; }
    return Math.min(SCALE.length, Math.max(1, Math.round(n)));
  };

  const labelFor = v => (SCALE.find(([n]) => n === clamp(v)) || [])[1] || '';

  /**
   * Which stop a pointer landed on, for a click or drag anywhere along the track.
   *
   * Nearest stop, not the one to the left: pressing just past Intermediate means
   * Intermediate, and rounding down would make the right half of every stop
   * select the level below it.
   */
  function levelFromClick(sliderEl, clientX) {
    const track = sliderEl.querySelector('.prof-slider__track');
    if (!track) { return 1; }
    const r = track.getBoundingClientRect();
    if (!r.width) { return 1; }
    const t = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    return clamp(1 + t * (SCALE.length - 1));
  }

  /** Arrow-key stepping, so the slider is not mouse-only. */
  function levelFromKey(key, level) {
    if (key === 'ArrowLeft' || key === 'ArrowDown') { return clamp(level - 1); }
    if (key === 'ArrowRight' || key === 'ArrowUp') { return clamp(level + 1); }
    if (key === 'Home') { return SCALE[0][0]; }
    if (key === 'End') { return SCALE[SCALE.length - 1][0]; }
    return null;
  }

  return { html, SCALE, clamp, labelFor, levelFromClick, levelFromKey };
})();
