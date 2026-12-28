/* =============================================================================
   `GLB-50` · People search (multi)  `[SDS: People Search — Multi 45336-13379]`
   -----------------------------------------------------------------------------
   The design system's multi person picker, as a component rather than as one
   field's implementation. Extracted from `DOM-146`'s Evaluator on 2026-11-10,
   when `ILT-02`'s session Instructor field was specified as a *multi-select
   search* — the same node, the same behaviour, a different list of people and a
   different place to put the ids.

   WHAT IT IS: a 32px bordered field whose VALUE AREA holds the chosen as 24px
   pills (16px face · name · dismiss), a clear-all and a chevron in a right-hand
   actions group, and the search typed inline after the last pill. The field
   GROWS rather than clipping — the one place this implementation knowingly
   leaves the node, because a chosen person you cannot see you chose is worse
   than a field that got taller.

   WHAT THE CALLER OWNS, and why none of it could live here:
     · **The VALUE.** `get()` returns the id array, `set(ids)` writes it. The
       evaluator mirrors a legacy single key underneath; a session's instructors
       are a plain array on the session. Neither is this component's business.
     · **The ROSTER.** `people` is whatever that field means by a person —
       instructors and internal employees for an evaluator, active employees and
       trainers for a session.
     · **The REPAINT.** Only the host knows what else changes when the value does.

   🚩 `scope` IS MANDATORY PER INSTANCE and is not decoration. It keys the search
   query, the chevron's open flag and the DOM ids — `ASM-02.C` draws this field
   on every manually graded question at once, and N instances sharing one query
   filtered every box from one keystroke while N copies of one `aria-controls`
   id pointed the listbox relationship at the wrong list.

   🚩 ONE VALUE, N CONTROLS IS A CALLER'S CHOICE, not this module's. The
   evaluator's instances all pass the same `get`/`set`, so picking on one fills
   them all. A session's instructor field passes that session's own, so two
   sessions do not share a picker. The component cannot tell the difference and
   does not need to.

   Usage:
     LMSPeopleSearch.html({ scope: 'instructors', ids, people, label: 'Instructor' })
     LMSPeopleSearch.write(ev, { get, set })   // → {handled, repaint, scope}
   ============================================================================= */

window.LMSPeopleSearch = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* 🚩 PER INSTANCE, NOT PER MODULE. See the header. */
  let queries = {};
  /* `opens` — the chevron's *show me everyone* flag — is GONE with the chevron
     (owner call 2026-11-10: *"remove dropdown icon"*). See the `__actions`
     block below for why the capability went with the control rather than being
     re-hung off focus. */

  /* The sub-line under a name in the dropdown: their title, or what kind of
     person they are when they have none. */
  const subOf = p => p.title || (p.internal === false ? (p.org || 'External') : 'Internal employee');

  /* 32 WHILE CHOOSING, 16 IN A PILL. A search row is two lines — name over
     designation — and `GLB-34`'s stacked cell is 32px for exactly that pair.
     The node's pill carries a 16px face, which is the whole of a 24px pill
     minus its 4px of padding. */
  const avatar = (p, size) => `
    <span class="course-table__avatar${size === 32 ? ' course-table__avatar--32' : ' course-table__avatar--16'}" aria-hidden="true">
      ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
      <span class="course-table__avatar-initial">${esc((p.name || '?')[0])}</span>
    </span>`;

  /* The node's three marks, inlined at `currentColor` so each follows the token
     its slot sets rather than the export's hex. */
  const X = '<svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><path d="M1.4 1.4l5.2 5.2M6.6 1.4L1.4 6.6"/></svg>';
  const CLEAR = '<svg width="12" height="12" viewBox="-1 -1 12 12" fill="none" stroke="currentColor" stroke-width="0.9" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="5" r="4.55"/><path d="M3.3 3.3l3.4 3.4M6.7 3.3L3.3 6.7"/></svg>';

  /**
   * @param o.scope       unique per instance on the page. Required in spirit.
   * @param o.ids         the chosen ids, in order.
   * @param o.people      the roster to search.
   * @param o.label       field label. Default *People*.
   * @param o.info        `GLB-16` text on the label.
   * @param o.required    draws `GLB-26`'s `*`.
   * @param o.badge       `false` suppresses the host's `GLB-45` chip slot — for
   *                      a field drawn in more than one place over one value.
   * @param o.disabled    the field exists but cannot be used yet.
   * @param o.disabledTip the reason, as a tooltip on the box itself.
   * @param o.placeholder search placeholder when nothing is chosen.
   * @param o.lead        label the FIRST pill (the evaluator has no lead; a
   *                      session's first instructor is the one that resolves).
   * @param o.noHit       the sentence when a query matches nobody.
   * @param o.control     return the control alone, with no `GLB-26` field around
   *                      it — for a host laying the label out itself.
   */
  function html(o) {
    const F = window.LMSSettingsFields;
    const opt = o || {};
    const scope = opt.scope || 'people';
    const uid = `psm-${String(scope).replace(/[^a-zA-Z0-9]/g, '-')}`;
    const people = opt.people || [];
    const ids = opt.ids || [];
    const chosen = ids.map(id => people.find(p => p.id === id)).filter(Boolean);
    /* DISABLED IS A VARIANT, NOT A SECOND CONTROL. The reason rides the BOX,
       because the box is what the pointer goes to when a control does not
       respond; `tabindex` + `role="note"` is how the same sentence reaches a
       keyboard, a disabled input being unfocusable. The VALUE still shows —
       pills greyed and undismissable — because the record still carries them
       and a field that silently empties itself lies about what is stored. */
    const off = !!opt.disabled;
    const q = off ? '' : (queries[scope] || '').trim().toLowerCase();
    const pool = people.filter(p => ids.indexOf(p.id) < 0);
    /* Filtered as you type, the already-chosen excluded, first eight. 🚩 NO
       QUERY, NO LIST (2026-11-10). It used to have a second mode — the chevron
       set `opens[scope]` and the list became the roster's first eight with
       nothing typed. That went with the chevron: see `__actions`. */
    const hits = off ? [] : (q
      ? pool.filter(p => (`${p.name} ${subOf(p)}`).toLowerCase().includes(q)).slice(0, 8)
      : []);
    const offTip = off && opt.disabledTip
      ? ` tabindex="0" role="note" aria-label="${esc(opt.disabledTip)}" data-tooltip="${esc(opt.disabledTip)}"`
      : '';
    const ph = opt.placeholder || 'Search people…';

    const control = `
      <div class="cb-typeahead ab-eval" data-psm-scope="${esc(scope)}">
        <div class="sds-psearch${off ? ' is-disabled' : ''}"${off ? ' aria-disabled="true"' : ''}${offTip}>
          <div class="sds-psearch__value">
            ${chosen.map((p, n) => `
              <span class="sds-psearch__pill">
                ${avatar(p, 16)}
                <span class="sds-psearch__pill-name">${esc(p.name)}</span>
                ${opt.lead && n === 0 ? `<span class="iev-person__lead">${esc(opt.lead)}</span>` : ''}
                ${off ? '' : `<button class="sds-psearch__dismiss" type="button"
                        data-psm-remove="${esc(p.id)}"
                        aria-label="Remove ${esc(p.name)}"
                        data-tooltip="Remove">${X}</button>`}
              </span>`).join('')}
            ${/* THE SEARCH NEVER LEAVES. A single-value picker hides its box once
                 a choice is made, because a settled choice beside an open box
                 invites a second one. Here a second one is the point. */''}
            <input class="sds-psearch__input" type="search" autocomplete="off" role="combobox"
                   data-psm-search data-psm-scope="${esc(scope)}"
                   aria-expanded="${hits.length ? 'true' : 'false'}" aria-controls="${uid}-list"
                   value="${esc(queries[scope] || '')}" aria-label="${esc(opt.ariaLabel || opt.label || 'People')}"
                   ${off ? 'disabled' : ''}
                   placeholder="${chosen.length ? '' : esc(ph)}">
          </div>
          ${/* 🚩 NO CHEVRON (owner call 2026-11-10: *"remove dropdown icon"*).
               ---------------------------------------------------------------
               A caret is what a SELECT wears — it promises a closed list of
               options behind it. This is a search over the employee directory:
               the thing you do here is type, the placeholder says so, and the
               caret was inviting the one gesture the control is worst at.

               🚩 ITS CAPABILITY GOES WITH IT, deliberately. The chevron's job
               was *show me everyone* — which rendered the pool's FIRST EIGHT,
               and eight arbitrary names out of a company directory is not a
               browse, it is a sample. Re-hanging it on focus was the obvious
               alternative and was not taken: this module attaches no listeners
               of its own (a host routes `click` and `input` into `write`), so
               it would have meant a `focusin` binding in every host for a list
               that was never useful.

               🚩 THE CLEAR BUTTON STAYS and is now the only thing in here, so
               the group can be empty — which it already could be, on a field
               with nothing chosen. */''}
          <div class="sds-psearch__actions">
            ${chosen.length && !off ? `
              <button class="sds-psearch__clear" type="button" data-psm-clear
                      aria-label="Remove everyone" data-tooltip="Clear">${CLEAR}</button>` : ''}
          </div>
        </div>
        <div class="lo-add-menu cb-typeahead__menu" id="${uid}-list" ${hits.length ? '' : 'hidden'}>
          ${hits.map(p => `
            <button class="lo-add-item lo-add-item--who" type="button" data-psm-add="${esc(p.id)}">
              ${avatar(p, 32)}
              <span>
                <span class="lo-add-item__label"><span class="lo-add-item__labeltext">${esc(p.name)}</span></span>
                <span class="lo-add-item__sub">${esc(subOf(p))}</span>
              </span>
            </button>`).join('')}
        </div>
        ${q && !hits.length ? `<p class="sp-nohit">${esc(opt.noHit || 'Nobody matches that name.')}</p>` : ''}
      </div>`;

    if (opt.control || !F) { return control; }
    return F.field(opt.label || 'People', opt.key || 'people', control, {
      badge: opt.badge,
      required: opt.required,
      disabled: off,
      wide: opt.wide,
      info: opt.info,
    });
  }

  /* Which instance an event happened in, read from the control's own wrapper —
     the query belongs to the BOX, and a module-level guess is how one keystroke
     came to filter every instance on the page. */
  const scopeOf = node => {
    const w = node && node.closest && node.closest('[data-psm-scope]');
    return (w && w.getAttribute('data-psm-scope')) || 'people';
  };

  /**
   * Every hook this control emits — typing, add, remove, clear-all, chevron.
   * @param o.get  () => id array
   * @param o.set  ids => void
   * @returns {handled, repaint, scope} — `scope` so the host can put the caret
   *          back in the box it was typed in, found by scope and not by the
   *          first match, now that there is more than one.
   */
  function write(ev, o) {
    const t = ev && ev.target;
    if (!t || !t.closest) { return { handled: false }; }
    const get = () => (o.get() || []);

    if (t.matches && t.matches('[data-psm-search]')) {
      queries[scopeOf(t)] = t.value;
      return { handled: true, repaint: 'all', scope: scopeOf(t) };
    }
    const add = t.closest('[data-psm-add]');
    if (add) {
      const sc = scopeOf(add);
      const id = add.getAttribute('data-psm-add');
      const next = get().concat([id]);
      o.set(next.filter((v, i) => v && next.indexOf(v) === i));
      queries[sc] = '';
      return { handled: true, repaint: 'all', scope: sc };
    }
    const remove = t.closest('[data-psm-remove]');
    if (remove) {
      const gone = remove.getAttribute('data-psm-remove');
      o.set(get().filter(id => id !== gone));
      return { handled: true, repaint: 'all', scope: scopeOf(remove) };
    }
    const clear = t.closest('[data-psm-clear]');
    if (clear) {
      const sc = scopeOf(clear);
      o.set([]);
      queries[sc] = '';
      return { handled: true, repaint: 'all', scope: sc };
    }
    return { handled: false };
  }

  /* For a host that has to clear an instance's query itself — closing a panel,
     say, where leaving a typed query behind would reopen mid-search. */
  function reset(scope) { delete queries[scope]; }

  return { html, write, reset, subOf };
})();
