/* =============================================================================
   GLB-11 · Confirm dialog — shared module  [SDS: Modal]
   -----------------------------------------------------------------------------
   `CRS-01`, `OBJ-01` and `ASM-01` each carry their own copy of this shell in their
   page markup, wired to their own page-local handlers. `CRS-03` needed one for the
   save-before-preview gate and would have been the fourth. So this builds the shell
   on demand instead, reusing the `.cf-modal` classes those pages already style —
   the CSS is in lms-preview.css, only the markup and wiring were duplicated.

   Deliberately not destructive-only. `GLB-11` in the sitemap is "confirm /
   destructive modal", and the type-to-confirm variant belongs to it too; this covers
   the plain case, with `danger` for the rest.

   Rules it holds so callers do not have to:

   - **Cancel is the default focus.** A dialog that appears under the cursor with the
     confirm button focused turns a stray Enter into a decision.
   - **Escape and the blanket both cancel.** Neither ever confirms. They — and
     the X — call `onCancel('dismiss')`; the secondary BUTTON calls
     `onCancel('cancel')`, so a dialog whose second button does something other
     than nothing can tell the two apart.
   - **Focus returns** to whatever opened it, so a keyboard user is not dropped at the
     top of the document.
   - **One at a time.** Opening closes anything already open.

   Usage:
     LMSConfirm.open({ title, body, confirmLabel, danger, onConfirm, onCancel });

   `beforeConfirm()` runs before closing on confirm; returning `false` keeps the
   dialog open (for a small form whose fields the host validates).
   `bodyHtml` takes markup instead of `body`'s escaped text. `hideCancel` drops
   the Cancel button, for the case where the dialog is showing something rather
   than asking something — see `openSectionPanel` in `CRS-03`.

   **`prompt` makes it ask for a NAME** (owner call 2026-09-07, for Clone on both
   listings):

     LMSConfirm.open({
       title: 'Clone “Cash Handling SOP”',
       prompt: { label: 'Name', value: 'Cash Handling SOP (copy)',
                 validate: v => v.trim() ? '' : 'A name is required.' },
       confirmLabel: 'Create',
       onConfirm: name => { … },       // trimmed value, never blank
     });

   Three rules the variant overrides, each for the same reason — a text prompt is
   a form, and the rules above were written for a question:

   - **The INPUT takes focus, not Cancel**, and its value is selected so typing
     replaces the default. The cancel-focus rule exists so a stray Enter is not a
     decision; here Enter IS the decision, and a name dialog whose field is not
     focused makes the admin click into it first.
   - **Enter confirms.** Escape still cancels, as everywhere.
   - **Validation blocks the confirm and says why** — inline, under the field.
     The button stays live, because disabled buttons are not a pattern in this
     system (owner call 2026-09-07); pressing it with a blank name shows the
     error rather than doing nothing.
   ============================================================================= */

window.LMSConfirm = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let blanket = null;
  let modal = null;
  let opener = null;
  let onCancel = null;

  /* 🚩 `onCancel` IS TOLD HOW THE DIALOG CLOSED (2026-10-04).
     ---------------------------------------------------------------------------
     Every dismissal used to be the same event, which is fine while the secondary
     button says *Cancel* — pressing it, the X, Escape and the blanket all mean
     *no*. It stops being fine the moment the secondary button DOES something:
     `DOM-131`'s says *Edit settings*, and wiring that to `onCancel` meant the X
     opened the settings panel. Closing a dialog has to mean *leave this alone*,
     whatever the second button happens to be labelled.

     So the reason is passed through: `'cancel'` when the secondary BUTTON was
     pressed, `'dismiss'` for the X, Escape and the blanket. Callers that ignore
     the argument behave exactly as before — which is all of them but one. */
  function close(fromCancel, reason) {
    const cb = onCancel;
    if (blanket) { blanket.remove(); blanket = null; }
    if (modal) { modal.remove(); modal = null; }
    onCancel = null;
    if (opener && opener.focus) { opener.focus({ preventScroll: true }); }
    opener = null;
    if (fromCancel && cb) { cb(reason || 'dismiss'); }
  }

  /** Put an error under the field, or clear it. */
  function hint(o, msg) {
    const el = modal && modal.querySelector('[data-cf-hint]');
    const box = modal && modal.querySelector('#cfPromptInput');
    if (el) { el.textContent = msg || ''; el.classList.toggle('cf-field__hint--error', !!msg); }
    if (box) { box.classList.toggle('cf-field__input--error', !!msg); }
  }

  /** True when the prompt's value may be submitted. */
  function submitPrompt(o) {
    const box = modal.querySelector('#cfPromptInput');
    const value = (box.value || '').trim();
    const err = o.prompt.validate ? (o.prompt.validate(value) || '') : (value ? '' : 'A name is required.');
    hint(o, err);
    if (err) { box.focus(); return false; }
    return true;
  }

  function open(opts) {
    const o = opts || {};
    close();
    opener = document.activeElement;
    onCancel = typeof o.onCancel === 'function' ? o.onCancel : null;

    /* 🚩 `over` — RAISE THE DIALOG ABOVE AN OPEN OVERLAY PANEL (2026-10-13).
       -----------------------------------------------------------------------
       `.cf-blanket`/`.cf-modal` sit at 100/101, which is right over a page and
       wrong over a panel: `.overlay-panel` is 901, so a dialog opened from
       INSIDE one renders perfectly, reports its own geometry happily, and is
       completely invisible behind the panel that opened it. Found exactly that
       way by `GLB-44`'s certificate preview, opened from Course Configuration —
       `getComputedStyle` said z 101 against the panel's 901, which is §16's
       z-index rule arriving for the fourth time.

       The pair is 1100/1101, matching `.lap-confirm`'s, which is this project's
       existing answer to the same question and the reason this is not a new
       layer. It clears `.overlay-panel` (901) and the over-panel family above it
       (902–905) and stays under `.cpk-panel` (1151) and `.sds-tip` (1200), so a
       tooltip on a control inside the dialog still shows.

       OPT-IN, not automatic. Every existing caller opens over a page and must
       keep its current layer: raising them all would put a confirm above panels
       it is supposed to sit behind, which is the same bug pointing the other
       way. A caller that can be invoked from inside a panel passes `over`. */
    const over = o.over ? ' is-over' : '';

    blanket = document.createElement('div');
    blanket.className = 'cf-blanket' + over;
    document.body.appendChild(blanket);

    modal = document.createElement('div');
    modal.className = 'cf-modal' + over;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'lmsConfirmTitle');
    modal.innerHTML = `
      <header class="cf-modal__header">
        ${/* 🚩 `titleHeadHtml` — MARKUP IN THE TITLE (2026-10-13). `title` stays
             escaped text and is what almost everything passes; this exists for
             the one shape that needs a node inside the heading: a title carrying
             a RECORD'S NAME, which can be any length and has to be allowed to
             truncate with its full value on hover. `GLB-45`'s publish dialog was
             wrapping to two lines on a long object name and pushing the body
             down. Markup, not a second string, because the truncating part is a
             span inside a sentence rather than the whole heading. */''}
        <h2 class="cf-modal__title" id="lmsConfirmTitle">${
          o.titleHtml || esc(o.title || o.confirmLabel || 'Confirm')}</h2>
        <button class="cf-modal__close" type="button" data-cf-cancel data-cf-dismiss aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 4l8 8M12 4l-8 8" stroke-linecap="round"/></svg>
        </button>
      </header>
      <div class="cf-modal__body">${o.prompt
        ? `${o.bodyHtml || (o.body ? `<p>${esc(o.body)}</p>` : '')}
           <div class="cf-field">
             <label class="cf-field__label" for="cfPromptInput">${esc(o.prompt.label || 'Name')}${
               /* `prompt.required` (owner call 2026-12-01, *"make this mandatory
                  with astricks"*): the field's asterisk only. Refusing a blank
                  is still `validate`'s job — the marker never enforces. */
               o.prompt.required ? '<span class="cf-field__required" aria-hidden="true">*</span>' : ''}</label>
             ${/* `prompt.multiline` (2026-11-26, first user `DOM-159`'s decline /
                  remove reason): a textarea, the registered `.sds-textarea`, and
                  Enter is a newline rather than a submit. */''}
             ${o.prompt.multiline
               ? `<textarea class="sds-input sds-textarea cf-field__input" id="cfPromptInput" rows="4"
                            placeholder="${esc(o.prompt.placeholder || '')}">${esc(o.prompt.value || '')}</textarea>`
               : `<input class="sds-input cf-field__input" id="cfPromptInput" type="text" autocomplete="off"
                    value="${esc(o.prompt.value || '')}"
                    placeholder="${esc(o.prompt.placeholder || '')}">`}
             <p class="cf-field__hint" data-cf-hint></p>
           </div>`
        : (o.bodyHtml || `<p>${esc(o.body || '')}</p>`)}</div>
      ${/* 🚩 `hideFooter` — NO ACTION BAR AT ALL (owner call 2026-10-13, on
           `GLB-44`'s certificate preview: *"remove this since we have a close at
           the bottom"*).
           -------------------------------------------------------------------
           This is one step past `hideCancel`. That one is for a dialog that asks
           nothing but still has one thing to press; this is for a dialog that is
           purely a VIEW — a lightbox — where the single *Close* was the second
           way out of a box that already has an × in its header, the backdrop and
           Escape. Two controls doing one job, and the footer one carried the
           weight of a filled primary button, which reads as *the action* on a
           surface that has none.

           The whole `<footer>` goes rather than its buttons: `hideCancel` with
           nothing beside it would leave an empty bar holding its own padding and
           top border — a visible band with nothing in it, which looks like
           something failed to render. */''}
      ${o.hideFooter ? '' : `
      <footer class="cf-modal__footer">
        ${/* `hideCancel` for a dialog that ASKS nothing — the section-settings
             panel writes its toggle on change, so a Cancel there would promise
             to revert something and not do it. A confirm still gets both. */''}
        ${o.hideCancel ? '' : `<button class="cf-btn cf-btn--secondary" type="button" data-cf-cancel>${esc(o.cancelLabel || 'Cancel')}</button>`}
        <button class="cf-btn cf-btn--primary" type="button" data-cf-confirm>${esc(o.confirmLabel || 'Confirm')}</button>
      </footer>`}`;
    document.body.appendChild(modal);

    modal.addEventListener('click', e => {
      const cancel = e.target.closest('[data-cf-cancel]');
      if (cancel) { close(true, cancel.hasAttribute('data-cf-dismiss') ? 'dismiss' : 'cancel'); return; }
      if (e.target.closest('[data-cf-confirm]')) {
        if (o.prompt && !submitPrompt(o)) { return; }
        /* `beforeConfirm` (2026-11-27) — a dialog holding a small FORM (first
           user: `DOM-159`'s *Move to session*) checks its own fields; `false`
           keeps the dialog open so the host can paint the errors. */
        if (typeof o.beforeConfirm === 'function' && o.beforeConfirm() === false) { return; }
        const fn = o.onConfirm;
        const value = o.prompt ? (modal.querySelector('#cfPromptInput').value || '').trim() : undefined;
        onCancel = null;               // confirming is not cancelling
        close();
        if (typeof fn === 'function') { fn(value); }
      }
    });
    blanket.addEventListener('click', () => close(true));

    if (o.prompt) {
      const box = modal.querySelector('#cfPromptInput');
      /* Selected, not just focused: the default is a suggestion, and typing
         should replace it rather than append to it. */
      box.focus({ preventScroll: true });
      box.select();
      box.addEventListener('input', () => hint(o, ''));
      box.addEventListener('keydown', e => {
        if (e.key !== 'Enter' || o.prompt.multiline) { return; }
        e.preventDefault();
        modal.querySelector('[data-cf-confirm]').click();
      });
    } else {
      /* Cancel, not confirm — see the header. */
      const cancelBtn = modal.querySelector('.cf-btn--secondary');
      if (cancelBtn) { cancelBtn.focus({ preventScroll: true }); }
    }
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal) { e.stopPropagation(); close(true); }
  }, true);

  return { open, close: () => close(true), isOpen: () => !!modal };
})();
