/* =============================================================================
   GLB-13 · Toast  [SDS: Toast]
   -----------------------------------------------------------------------------
   Ported from `calibration-sds/preview/calibration-listing_Preview.html`, which
   is the canonical SDS precedent on this machine — not re-derived, and not taken
   from `~/Documents/Codex/SDS components/toast/Toast.css`. That React port draws a
   white card with a coloured border; the real SDS toast is a **solid fill with
   white text**:

     success  `--sds-bg-feedback-successHigh`  (green)
     error    `--sds-bg-feedback-errorHigh`    (red)
     neutral  `--sds-bg-primary-active`        (charcoal — the default)

   🚩 The two disagree. The `SDS components` package is a partial port with ~9 of
   35 components implemented, so it loses to calibration here. Re-check against
   the Figma library (`EIr5CEfAzgj6zaOS1aDuWV`) when it is open in the desktop app.

   Placement differs from calibration on purpose: it enters from the **top** and
   leaves upward. That is the SDS behaviour, and it also keeps the toast clear of
   the bulk-action strip, which owns the bottom edge of every listing.

   Rules this module holds, rather than leaving to each caller:

   - **The action is a way ONWARD, never a way back.** `onAction` + `actionLabel`
     draw one button — *Open* on the thing just created, *View* on the place it
     landed. **There is no Undo** (owner call, 2026-09-22: *"we don't have undo as
     a pattern in our system"*): a toast that offers to reverse a write teaches
     that the write is provisional, and the reversal is gone the moment the toast
     expires, which is a promise with a four-second life. Destructive actions are
     gated by a confirm (`GLB-11`) BEFORE they happen instead — asked while the
     context is still on screen, not offered while it is disappearing.
   - **Both halves or neither.** An action with no label cannot be drawn and a
     label with no handler is a dead control, so `hasAction` needs the pair.
   - **An action pauses the clock.** A toast whose button is still travelling
     toward the pointer must not expire underneath it — hover and focus both hold
     it open.
   - **The action is one-shot.** It closes the toast before the callback runs, so
     a handler that re-renders the page cannot leave a live button behind for a
     second click.
   - **Errors announce, everything else reports.** `role="alert"` interrupts a
     screen reader; a save confirmation has not earned that, a refusal has.
   - **Stacked, newest on top, capped at three.** Bulk actions can fire several in
     one gesture; an uncapped stack would curtain the toolbar it reports on.
   - **Above every overlay.** Panels sit at 901 and dialogs at 1101, and a toast
     confirming a save made *inside* a panel has to be visible over it.
   ============================================================================= */

window.LMSToast = (function () {
  'use strict';

  /* Filled circles, white glyph — legible on a solid fill, where a stroked icon
     would disappear into it. */
  const ICONS = {
    neutral: '<circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M8 7.2v4M8 4.6h.01" stroke="#fff" stroke-linecap="round" stroke-width="1.5"/>',
    success: '<circle cx="8" cy="8" r="7" fill="currentColor"/><path d="m4.9 8.1 1.8 1.8 3.7-4" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"/>',
    error:   '<circle cx="8" cy="8" r="7" fill="currentColor"/><path d="m5.9 5.9 4.2 4.2M10.1 5.9l-4.2 4.2" stroke="#fff" stroke-linecap="round" stroke-width="1.5"/>',
  };
  const CLOSE = '<path d="m4.5 4.5 7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"/>';

  /* An error stays longer because it usually needs reading twice, and a toast
     carrying an action stays longer because the button has to be reachable by
     pointer before it goes. */
  const DURATION = { neutral: 4500, success: 4500, error: 8000, withAction: 8000 };
  const MAX = 3;

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  let host = null;

  function mount() {
    if (host) { return host; }
    host = document.createElement('div');
    host.className = 'sds-toast-host';
    /* The region is polite; an individual error toast escalates itself to
       `role="alert"`. Announcing every save as an interruption is noise. */
    host.setAttribute('aria-live', 'polite');
    host.setAttribute('aria-atomic', 'false');
    document.body.appendChild(host);
    return host;
  }

  function dismiss(el) {
    if (!el || el.dataset.closing === '1') { return; }
    el.dataset.closing = '1';
    clearTimeout(Number(el.dataset.timer));
    el.classList.remove('is-open');
    /* Removed on transitionend rather than on a matching setTimeout, so the two
       durations cannot drift apart when the CSS changes. */
    const drop = () => { if (el.parentNode) { el.parentNode.removeChild(el); } };
    el.addEventListener('transitionend', drop, { once: true });
    setTimeout(drop, 400);            // belt and braces if the transition is skipped
  }

  function arm(el, ms) {
    clearTimeout(Number(el.dataset.timer));
    if (!ms) { return; }              // 0 / null means "stay until dismissed"
    el.dataset.timer = String(setTimeout(() => dismiss(el), ms));
  }

  function show(message, opts) {
    const o = opts || {};
    const type = ICONS[o.type] ? o.type : 'neutral';
    const hasAction = typeof o.onAction === 'function' && !!o.actionLabel;
    const ms = o.duration === undefined
      ? (hasAction ? DURATION.withAction : DURATION[type])
      : o.duration;

    const el = document.createElement('div');
    el.className = `sds-toast sds-toast--${type}${hasAction ? ' sds-toast--actioned' : ''}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <svg class="sds-toast__icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">${ICONS[type]}</svg>
      <span class="sds-toast__message">${esc(message)}</span>
      ${hasAction ? `<button class="sds-toast__action" type="button">${esc(o.actionLabel)}</button>` : ''}
      <button class="sds-toast__close" type="button" aria-label="Dismiss">
        <svg class="sds-toast__close-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">${CLOSE}</svg>
      </button>`;

    el.querySelector('.sds-toast__close').addEventListener('click', () => dismiss(el));
    if (hasAction) {
      el.querySelector('.sds-toast__action').addEventListener('click', () => {
        /* Closed before the callback runs: a handler that navigates or re-renders
           must not leave a live button behind for a second click. */
        dismiss(el);
        o.onAction();
      });
    }
    /* Hover and keyboard focus both hold it open — an action that expires
       mid-reach is a worse offer than no action. */
    el.addEventListener('mouseenter', () => clearTimeout(Number(el.dataset.timer)));
    el.addEventListener('mouseleave', () => arm(el, ms));
    el.addEventListener('focusin', () => clearTimeout(Number(el.dataset.timer)));
    el.addEventListener('focusout', () => arm(el, ms));

    const h = mount();
    h.insertBefore(el, h.firstChild);           // newest on top
    /* 🚩 COUNT ONLY THE TOASTS THAT ARE NOT ALREADY LEAVING (fixed 2026-12-01).
       This was `while (h.children.length > MAX) dismiss(h.lastElementChild)` —
       and `dismiss` does not remove a toast, it marks it closing and drops it
       ~400ms later. So a fourth toast inside that window found the same last
       child still there, `dismiss` returned early on it, the count never fell,
       and the loop spun forever with the tab frozen. Four actions in under
       half a second was enough (`CRS-10`'s transition test hit it). */
    const live = () => [...h.children].filter(c => c.dataset.closing !== '1');
    for (let open = live(); open.length > MAX; open = live()) { dismiss(open[open.length - 1]); }

    // Next frame, so the entry transition has a start state to move from.
    requestAnimationFrame(() => el.classList.add('is-open'));
    arm(el, ms);
    /* `el` so `progress()` can decorate and rewrite it; callers of `show()`
       should still only touch `dismiss`. */
    return { dismiss: () => dismiss(el), el };
  }

  /**
   * A toast that stays and can be rewritten — `GLB-13`'s progress variant.
   *
   * Every other toast reports something that already happened, so it expires. An
   * upload has not happened yet: it needs a message that changes ("3 of 12"), a
   * bar, and no timer at all. Returned handle rather than an id, so a caller
   * cannot update a toast it does not own.
   *
   *   const t = LMSToast.progress('Uploading 12 files…');
   *   t.update('3 of 12', 25);
   *   t.done('12 learning objects added.');      // becomes a success toast, expires
   *   t.fail('Upload failed.');                  // becomes an error toast, expires
   */
  function progress(message) {
    const handle = show(message, { type: 'neutral', duration: 0 });
    const el = handle.el;
    const msg = el.querySelector('.sds-toast__message');
    const bar = document.createElement('span');
    bar.className = 'sds-toast__bar';
    bar.innerHTML = '<span class="sds-toast__fill" style="width:0%"></span>';
    msg.after(bar);
    const fill = bar.querySelector('.sds-toast__fill');
    return {
      update(text, pct) {
        if (text != null) { msg.textContent = text; }
        if (pct != null) { fill.style.width = Math.max(0, Math.min(100, pct)) + '%'; }
      },
      /* Reuses the same element rather than stacking a second toast: the upload and
         its outcome are one event, and two toasts would read as two. */
      done(text) {
        bar.remove();
        el.className = 'sds-toast sds-toast--success is-open';
        el.querySelector('.sds-toast__icon').innerHTML = ICONS.success;
        if (text != null) { msg.textContent = text; }
        arm(el, DURATION.success);
      },
      fail(text) {
        bar.remove();
        el.className = 'sds-toast sds-toast--error is-open';
        el.setAttribute('role', 'alert');
        el.querySelector('.sds-toast__icon').innerHTML = ICONS.error;
        if (text != null) { msg.textContent = text; }
        arm(el, DURATION.error);
      },
      dismiss: handle.dismiss,
    };
  }

  return {
    show, progress,
    info:    (m, o) => show(m, Object.assign({}, o, { type: 'neutral' })),
    neutral: (m, o) => show(m, Object.assign({}, o, { type: 'neutral' })),
    success: (m, o) => show(m, Object.assign({}, o, { type: 'success' })),
    error:   (m, o) => show(m, Object.assign({}, o, { type: 'error' })),
    clear:   () => { if (host) { [...host.children].forEach(dismiss); } },
  };
})();
