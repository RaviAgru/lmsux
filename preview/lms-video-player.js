/* =============================================================================
   GLB-46 · Inline video player — one bar over the film
   -----------------------------------------------------------------------------
   Owner call 2026-11-02, on `CRS-03`'s preview-video tile: *"we dont need so
   many video controllers here, just have a play pause button and full screen
   icon and time stamp, no seeker needed"*. Replaces `<video controls>`, which
   arrives as a bar nobody designed, looks different in every engine, and on
   Chrome carries a volume slider, a seeker, a PiP button, a cast button and a
   kebab with Download in it — eight controls on a 220 × 110 trailer.

   WHY A COMPONENT AND NOT MARKUP IN THE BUILDER, which is `GLB-37`'s argument
   for audio, verbatim and for the same reason: video is rendered in four places
   already (`CRS-03`'s trailer tile, `DOM-78`'s authoring stage, `GLB-40`'s
   how-to film and `GLB-41`'s first-run demo), and the browser control is the
   only thing keeping them from drifting, because nobody had styled it. The
   moment one of them gets a designed player the other three are wrong.

   🚩 THREE CONTROLS, AND THE MISSING ONE IS THE POINT.
   ---------------------------------------------------
   Play/pause · elapsed-over-total · fullscreen. **No seeker**, by the owner's
   call, and the reason it is not a loss here: this player exists to let an
   admin CHECK the file they just attached — did the right video upload, does it
   start on the right frame — and that is a question you answer by pressing play
   on a clip that runs seconds. Scrubbing is for consuming a film, and a learner
   does not consume one here. Fullscreen stays because *is this the right video*
   is sometimes a question about detail, and 220 × 110 cannot answer it.

   🚩 NO VOLUME, NO PiP, NO DOWNLOAD. The system volume is the volume, picture-
   in-picture is a browser feature rather than a product one, and Download was
   the native kebab offering to hand out a file the admin is in the middle of
   attaching. None of the three were asked for and each is a control on a tile
   that has room for about three.

   WHAT IT IS NOT: `GLB-37`. That bar sits BESIDE an audio file, because audio
   has nothing to look at; this one sits OVER a picture and has to survive it,
   which is why it is a scrim rather than a white bar with a border.

   Usage:
     LMSVideoPlayer.html({ src, poster, lead, tail })  // mount after it is in the DOM
     LMSVideoPlayer.mount(root)
     LMSVideoPlayer.destroy(root)

   `lead` and `tail` are host markup placed inside the one bar — see the note at
   the slots. A host that passes neither gets play · time · fullscreen.
   ============================================================================= */

window.LMSVideoPlayer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* `GLB-37`'s play and pause exactly — the same two glyphs on the same 24
     viewBox, because a product with one play triangle for audio and another for
     video has two play triangles. The expand is SDS's four-corner mark, not a
     diagonal arrow pair: the arrows mean *resize* and this means *fill the
     screen*. */
  const I = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="5.5" width="3.6" height="13" rx="1"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1"/></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M16 21h5v-5M8 21H3v-5"/></svg>',
    shrink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h5V3M21 8h-5V3M21 16h-5v5M3 16h5v5"/></svg>',
  };

  /* `GLB-37`'s formatter, borrowed rather than rewritten — two players printing
     a time differently is the drift this component exists to prevent. Falls
     back to a local copy so this file still works on a page that loads the
     video player and not the audio one. */
  const clock = t => (window.LMSAudioPlayer && LMSAudioPlayer.clock
    ? LMSAudioPlayer.clock(t)
    : (() => {
        const n = (!isFinite(t) || t < 0) ? 0 : t;
        return `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
      })());

  const mounted = new WeakMap();

  function html(o) {
    const opts = o || {};
    return `
      <div class="lms-vid" data-lms-vid>
        ${/* 🚩 NO `controls` ATTRIBUTE, and `playsinline` so iOS does not take
             the film fullscreen the moment it starts — which would make the
             fullscreen button meaningless and the inline check impossible.
             `preload="metadata"` is what puts a duration in the bar before
             anybody presses play. */''}
        <video class="lms-vid__el" data-vid="el" src="${esc(opts.src || '')}"
               ${opts.poster ? `poster="${esc(opts.poster)}"` : ''}
               preload="metadata" playsinline></video>
        ${/* THE WHOLE FILM IS THE PLAY TARGET, which is what every video player
             the admin has ever used does — the button is the affordance, the
             surface is the habit. A `<button>` over the picture rather than a
             click handler on the `<video>`, so it is reachable by keyboard and
             announces itself. */''}
        <button class="lms-vid__surface" type="button" data-vid="play"
                aria-label="Play"></button>
        ${/* 🚩 TWO HOST SLOTS, AND THE BAR IS THE ONLY STRIP OVER THE FILM.
             `CRS-03`'s tile used to draw its own second row — the file name and
             the delete — pinned to `bottom: 0`, which is exactly where this bar
             goes: two strips stacked on one 165px tile, each hiding half of the
             other. One bar is the right answer and a slot is how the host gets
             into it, because the alternative is this component learning what a
             *preview video* is.
             `lead` sits after the play button, where *what is playing* belongs;
             `tail` sits before fullscreen, where a host's own actions do. Both
             are raw HTML, escaped by the caller — the same contract
             `GLB-15.actions` and `DOM-141`'s footer already use. */''}
        <div class="lms-vid__bar">
          <button class="lms-vid__btn" type="button" data-vid="play"
                  aria-label="Play" data-tooltip="Play">${I.play}</button>
          ${opts.lead || ''}
          <span class="lms-vid__spacer"></span>
          <span class="lms-vid__time" data-vid="time">0:00</span>
          ${opts.tail || ''}
          <button class="lms-vid__btn" type="button" data-vid="full"
                  aria-label="Full screen" data-tooltip="Full screen">${I.expand}</button>
        </div>
      </div>`;
  }

  function mount(root) {
    const el = typeof root === 'string' ? document.querySelector(root) : root;
    if (!el || mounted.has(el)) { return; }
    const video = el.querySelector('[data-vid="el"]');
    const time = el.querySelector('[data-vid="time"]');
    if (!video || !time) { return; }

    const paint = () => {
      const d = video.duration;
      /* Elapsed over total once the metadata is in — before that the total is
         `NaN`, and "0:00 / NaN" is worse than the elapsed alone. `GLB-37`'s
         rule, and the same one-line shape. */
      time.textContent = d && isFinite(d)
        ? `${clock(video.currentTime)} / ${clock(d)}`
        : clock(video.currentTime);
    };

    const setPlaying = on => {
      el.classList.toggle('is-playing', on);
      el.querySelectorAll('[data-vid="play"]').forEach(b => {
        b.setAttribute('aria-label', on ? 'Pause' : 'Play');
        /* The SURFACE carries no glyph and no tooltip — it is the picture. Only
           the bar's button is dressed, or a tooltip would follow the pointer
           across the whole film. */
        if (b.classList.contains('lms-vid__btn')) {
          b.innerHTML = on ? I.pause : I.play;
          b.setAttribute('data-tooltip', on ? 'Pause' : 'Play');
        }
      });
    };

    const toggle = () => {
      if (video.paused) { video.play().catch(() => {}); } else { video.pause(); }
    };

    /* 🚩 FULLSCREEN TAKES THE WRAPPER, NOT THE `<video>`. Fullscreening the
       element itself hands the browser back its own native controls — the
       thing this component exists to replace — because a bare fullscreen video
       has no other way to be operated. Taking `.lms-vid` carries our bar into
       fullscreen with the film. `webkitEnterFullscreen` is the iOS fallback and
       is the one case where the native overlay is unavoidable: iOS Safari has
       no element fullscreen, only the video's own. */
    const full = () => {
      const target = el;
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (target.requestFullscreen) { target.requestFullscreen().catch(() => {}); return; }
      if (video.webkitEnterFullscreen) { video.webkitEnterFullscreen(); }
    };

    const onClick = e => {
      const hit = e.target.closest('[data-vid]');
      if (!hit || !el.contains(hit)) { return; }
      if (hit.dataset.vid === 'play') { toggle(); return; }
      if (hit.dataset.vid === 'full') { full(); }
    };

    const onFs = () => {
      const on = document.fullscreenElement === el;
      el.classList.toggle('is-full', on);
      const btn = el.querySelector('[data-vid="full"]');
      if (btn) {
        btn.innerHTML = on ? I.shrink : I.expand;
        btn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
        btn.setAttribute('data-tooltip', on ? 'Exit full screen' : 'Full screen');
      }
    };

    el.addEventListener('click', onClick);
    video.addEventListener('timeupdate', paint);
    video.addEventListener('loadedmetadata', paint);
    video.addEventListener('play', () => setPlaying(true));
    video.addEventListener('pause', () => setPlaying(false));
    video.addEventListener('ended', () => { setPlaying(false); paint(); });
    document.addEventListener('fullscreenchange', onFs);

    mounted.set(el, { onClick, onFs, video });
    paint();
  }

  function destroy(root) {
    const el = typeof root === 'string' ? document.querySelector(root) : root;
    const w = el && mounted.get(el);
    if (!w) { return; }
    el.removeEventListener('click', w.onClick);
    document.removeEventListener('fullscreenchange', w.onFs);
    /* A `<video>` left in the DOM goes on playing — `lms-nav.js` learned this
       with the how-to film and the note is worth carrying. */
    try { w.video.pause(); } catch (e) { /* already gone */ }
    mounted.delete(el);
  }

  return { html, mount, destroy, clock };
})();
