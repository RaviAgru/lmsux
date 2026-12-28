/* =============================================================================
   GLB-37 · Audio player — one bar, wherever audio plays
   -----------------------------------------------------------------------------
   Built to the owner's reference (2026-09-21): a white bar with a light border,
   a blue round play button, skip back and forward, a waveform you can scrub, the
   elapsed time, a speed pill and a mute toggle. It replaces the browser's own
   `<audio controls>`, which arrives as a grey pill nobody designed, looks
   different in every engine, and was sitting inside a black 16:9 box on a page
   that is otherwise white.

   WHY A COMPONENT AND NOT MARKUP IN THE EDITOR. Audio is rendered in three
   places already — `DOM-78`'s authoring stage, `DOM-98`'s object preview and
   `CRS-08`'s lesson stage — and the browser control was the only thing keeping
   them from drifting, because nobody had styled it. The moment one of them gets
   a designed player the other two are wrong, which is the same argument
   `GLB-34` settled for avatars.

   THE WAVEFORM IS REAL OR IT IS NOT DRAWN.
   ---------------------------------------
   Peaks come from `decodeAudioData` over the file's own bytes, which we have
   whenever the admin uploaded it this session (`GLB-17` keeps the `File`). A
   seeded object has no bytes here, so it gets a plain track instead of a
   plausible-looking squiggle: a waveform is a picture OF something, and one
   generated from a file name would be decoration pretending to be data.

   Usage:
     LMSAudioPlayer.html({ src, name })     // markup, mount after it is in the DOM
     LMSAudioPlayer.mount(root, { file })   // wires it; `file` is optional, for peaks
     LMSAudioPlayer.destroy(root)
   ============================================================================= */

window.LMSAudioPlayer = (function () {
  'use strict';

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const I = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="5.5" width="3.6" height="13" rx="1"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1"/></svg>',
    /* The arrow curls back on itself, which is what says "again" rather than
       "previous" — a plain chevron pair would read as track navigation. */
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 5v5h5"/><path d="M4.6 10a8 8 0 1 1 .7 6"/></svg>',
    fwd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 5v5h-5"/><path d="M19.4 10a8 8 0 1 0-.7 6"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 3.5v-12L7.5 9.5z"/><path d="M16 9.2a4 4 0 0 1 0 5.6"/><path d="M18.4 6.6a7.5 7.5 0 0 1 0 10.8"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 3.5v-12L7.5 9.5z"/><path d="M16.5 10l5 5M21.5 10l-5 5"/></svg>',
  };

  /* 15 seconds, the podcast convention. Stated once so the buttons, their
     labels and their tooltips cannot disagree. */
  const SKIP = 15;
  const RATES = [1, 1.25, 1.5, 2, 0.75];
  /* Enough bars to read as a waveform at 600px and still be legible at 320.
     Fixed, not per-width: a redraw on resize would need the peaks recomputed
     and the played/unplayed split re-derived on every frame of a drag. */
  const BARS = 96;

  const clock = t => {
    if (!isFinite(t) || t < 0) { t = 0; }
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  function html(o) {
    const opts = o || {};
    return `
      <div class="lms-aud" data-lms-aud>
        <button class="lms-aud__play" type="button" data-aud="play"
                aria-label="Play" data-tooltip="Play">${I.play}</button>
        <button class="lms-aud__skip" type="button" data-aud="back"
                aria-label="Back ${SKIP} seconds" data-tooltip="Back ${SKIP}s">${I.back}</button>
        <button class="lms-aud__skip" type="button" data-aud="fwd"
                aria-label="Forward ${SKIP} seconds" data-tooltip="Forward ${SKIP}s">${I.fwd}</button>
        ${/* The scrubber is a slider to anything that is not a mouse: the bars
             are decoration over it, and arrow keys move the real control. */''}
        <div class="lms-aud__wave" data-aud="wave" role="slider" tabindex="0"
             aria-label="Seek" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="lms-aud__bars" data-aud="bars"></div>
        </div>
        <span class="lms-aud__time" data-aud="time">0:00</span>
        <button class="lms-aud__rate" type="button" data-aud="rate"
                aria-label="Playback speed" data-tooltip="Playback speed">1.0×</button>
        <button class="lms-aud__vol" type="button" data-aud="mute"
                aria-label="Mute" data-tooltip="Mute">${I.vol}</button>
        <audio data-aud="el" src="${esc(opts.src || '')}" preload="metadata"></audio>
      </div>`;
  }

  /* ---- Peaks ---------------------------------------------------------------
     One pass over the decoded samples, taking the max absolute value per bucket
     — the peak is what a waveform draws, and an average flattens quiet passages
     into a straight line. Normalised so the loudest bar is full height, because
     a quietly-mastered file would otherwise render as a hairline. */
  async function peaksFor(file) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || !file || !file.arrayBuffer) { return null; }
    let ctx = null;
    try {
      const buf = await file.arrayBuffer();
      ctx = new Ctx();
      const audio = await ctx.decodeAudioData(buf);
      const data = audio.getChannelData(0);
      const per = Math.floor(data.length / BARS) || 1;
      const out = [];
      let max = 0;
      for (let i = 0; i < BARS; i++) {
        let peak = 0;
        const start = i * per;
        for (let j = 0; j < per; j += 16) {            // every 16th sample is plenty
          const v = Math.abs(data[start + j] || 0);
          if (v > peak) { peak = v; }
        }
        out.push(peak);
        if (peak > max) { max = peak; }
      }
      return max ? out.map(v => v / max) : null;
    } catch (e) {
      /* A format the engine cannot decode, or an empty file. The plain track is
         the answer; a console error would be noise for something that has a
         designed fallback. */
      return null;
    } finally {
      if (ctx && ctx.close) { ctx.close(); }
    }
  }

  function drawBars(root, peaks) {
    const host = root.querySelector('[data-aud="bars"]');
    if (!host) { return; }
    if (!peaks) {
      /* NO PEAKS, NO WAVEFORM. A flat track still scrubs and still shows
         progress; it just does not claim to know what the audio looks like. */
      root.classList.add('is-flat');
      host.innerHTML = '<span class="lms-aud__row lms-aud__row--on"></span>';
      return;
    }
    root.classList.remove('is-flat');
    /* TWO IDENTICAL ROWS, the played one clipped over the other. Painting a
       blue rectangle across the strip instead — whatever the blend mode — fills
       the GAPS between the bars as well, so the waveform turned into a solid
       block the moment it played. A clipped duplicate keeps the shape exactly,
       and `clip-path` needs no width arithmetic: the copy is full width and the
       inset hides the part that has not played. */
    const row = peaks.map(v =>
      `<i style="height:${Math.max(12, Math.round(v * 100))}%"></i>`).join('');
    host.innerHTML = `<span class="lms-aud__row">${row}</span>`
                   + `<span class="lms-aud__row lms-aud__row--on">${row}</span>`;
  }

  /* ---- Mount --------------------------------------------------------------- */

  const mounted = new WeakMap();

  function mount(root, opts) {
    const el = typeof root === 'string' ? document.querySelector(root) : root;
    if (!el || mounted.has(el)) { return; }
    const o = opts || {};
    const audio = el.querySelector('[data-aud="el"]');
    if (!audio) { return; }

    const q = k => el.querySelector(`[data-aud="${k}"]`);
    const wave = q('wave');
    const time = q('time');
    const playBtn = q('play');
    let rateAt = 0;

    const paint = () => {
      const d = audio.duration;
      const pct = d && isFinite(d) ? (audio.currentTime / d) * 100 : 0;
      el.style.setProperty('--aud-pct', pct + '%');
      /* Elapsed over total once the metadata is in — before that the total is
         `NaN` and "0:00 / NaN" is worse than the elapsed alone. */
      time.textContent = d && isFinite(d)
        ? `${clock(audio.currentTime)} / ${clock(d)}` : clock(audio.currentTime);
      wave.setAttribute('aria-valuenow', String(Math.round(pct)));
    };

    const setPlaying = on => {
      el.classList.toggle('is-playing', on);
      playBtn.innerHTML = on ? I.pause : I.play;
      playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
      playBtn.setAttribute('data-tooltip', on ? 'Pause' : 'Play');
    };

    const seekTo = clientX => {
      const r = wave.getBoundingClientRect();
      const d = audio.duration;
      if (!d || !isFinite(d)) { return; }
      const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      audio.currentTime = ratio * d;
      paint();
    };

    const onClick = e => {
      const hit = e.target.closest('[data-aud]');
      if (!hit || !el.contains(hit)) { return; }
      switch (hit.dataset.aud) {
        case 'play':
          if (audio.paused) { audio.play().catch(() => {}); } else { audio.pause(); }
          return;
        case 'back': audio.currentTime = Math.max(0, audio.currentTime - SKIP); paint(); return;
        case 'fwd':
          audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + SKIP);
          paint();
          return;
        case 'rate': {
          rateAt = (rateAt + 1) % RATES.length;
          audio.playbackRate = RATES[rateAt];
          hit.textContent = RATES[rateAt].toFixed(2).replace(/0$/, '').replace(/\.$/, '') + '×';
          return;
        }
        case 'mute':
          audio.muted = !audio.muted;
          hit.innerHTML = audio.muted ? I.mute : I.vol;
          hit.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute');
          hit.setAttribute('data-tooltip', audio.muted ? 'Unmute' : 'Mute');
          el.classList.toggle('is-muted', audio.muted);
          return;
        case 'wave': seekTo(e.clientX); return;
        default: return;
      }
    };

    /* Drag to scrub. Bound on the document while the pointer is down, or the
       drag stops the moment it leaves the 8px-tall bar. */
    const onDown = e => {
      if (!e.target.closest('[data-aud="wave"]')) { return; }
      seekTo(e.clientX);
      const move = ev => seekTo(ev.clientX);
      const up = () => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    };

    const onKey = e => {
      if (e.target !== wave) { return; }
      const d = audio.duration || 0;
      if (e.key === 'ArrowRight') { audio.currentTime = Math.min(d, audio.currentTime + 5); }
      else if (e.key === 'ArrowLeft') { audio.currentTime = Math.max(0, audio.currentTime - 5); }
      else if (e.key === ' ' || e.key === 'Enter') {
        if (audio.paused) { audio.play().catch(() => {}); } else { audio.pause(); }
      } else { return; }
      e.preventDefault();
      paint();
    };

    el.addEventListener('click', onClick);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('keydown', onKey);
    audio.addEventListener('timeupdate', paint);
    audio.addEventListener('loadedmetadata', paint);
    audio.addEventListener('play', () => setPlaying(true));
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('ended', () => { setPlaying(false); paint(); });

    mounted.set(el, { onClick, onDown, onKey, audio });
    paint();
    drawBars(el, null);
    /* Peaks are asynchronous and optional — the bar is usable before they
       arrive and stays usable if they never do. */
    if (o.file) { peaksFor(o.file).then(p => { if (p) { drawBars(el, p); } }); }
  }

  function destroy(root) {
    const el = typeof root === 'string' ? document.querySelector(root) : root;
    const w = el && mounted.get(el);
    if (!w) { return; }
    el.removeEventListener('click', w.onClick);
    el.removeEventListener('pointerdown', w.onDown);
    el.removeEventListener('keydown', w.onKey);
    try { w.audio.pause(); } catch (e) { /* already gone */ }
    mounted.delete(el);
  }

  return { html, mount, destroy, SKIP, clock };
})();
