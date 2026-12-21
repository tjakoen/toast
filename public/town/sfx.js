// The game's sound, made in the browser: no audio files to load, so it works on a bad connection and
// adds nothing to the page's weight. Each sound is a few oscillator notes or a burst of noise. The
// context starts on the first tap (browsers insist), and mute is remembered per device. Sound is
// always a bonus: every effect has a visible twin, and a failed or blocked context does nothing.
(() => {
  const KEY = 'toast:mute';
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* private mode: sound stays on */ }

  function context() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
    return ctx;
  }
  const unlock = () => { const c = context(); if (c && c.state === 'suspended') c.resume().catch(() => {}); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, unlock, { passive: true });

  /** One note: frequency (optionally gliding to another), length, wave, loudness, start delay. */
  function note(c, f, dur, type = 'sine', vol = 0.18, glide = 0, at = 0) {
    const t0 = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, glide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(c, dur, vol = 0.2, hp = 800, at = 0) {
    const t0 = c.currentTime + at, n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
  }

  const SOUNDS = {
    hop: (c) => note(c, 330, 0.16, 'triangle', 0.2, 660),
    jump: (c) => note(c, 280, 0.18, 'triangle', 0.18, 620),
    land: (c) => { note(c, 150, 0.1, 'sine', 0.22, 70); noise(c, 0.06, 0.08, 1200); },
    wave: (c) => { note(c, 523, 0.1, 'sine', 0.16); note(c, 659, 0.12, 'sine', 0.16, 0, 0.09); },
    cheer: (c) => { [523, 659, 784].forEach((f, i) => note(c, f, 0.14, 'triangle', 0.17, 0, i * 0.08)); },
    pop: (c) => note(c, 440, 0.09, 'sine', 0.2, 880),
    tick: (c) => note(c, 880, 0.05, 'square', 0.07),
    punch: (c) => { noise(c, 0.09, 0.3, 500); note(c, 200, 0.1, 'square', 0.16, 90); },
    stun: (c) => { note(c, 300, 0.25, 'sawtooth', 0.14, 110); },
    item: (c) => { note(c, 600, 0.08, 'square', 0.12, 900); note(c, 900, 0.1, 'square', 0.12, 0, 0.07); },
    bell: (c) => { note(c, 1318, 0.7, 'sine', 0.2); note(c, 1976, 0.5, 'sine', 0.08); },
    oven: (c) => { noise(c, 0.35, 0.12, 300); note(c, 110, 0.3, 'sawtooth', 0.08, 70); },
    go: (c) => { [392, 523, 659, 784].forEach((f, i) => note(c, f, 0.18, 'triangle', 0.2, 0, i * 0.09)); },
    win: (c) => { [523, 659, 784, 1047].forEach((f, i) => note(c, f, 0.22, 'triangle', 0.2, 0, i * 0.11)); },
    click: (c) => note(c, 500, 0.04, 'square', 0.08),
  };

  const Sfx = {
    get muted() { return muted; },
    setMuted(v) {
      muted = !!v;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* ignore */ }
      window.dispatchEvent(new CustomEvent('toast:mute', { detail: muted }));
    },
    toggle() { Sfx.setMuted(!muted); if (!muted) Sfx.play('click'); return muted; },
    play(name) {
      if (muted || !SOUNDS[name]) return;
      const c = context();
      if (!c || c.state === 'closed') return;
      if (c.state === 'suspended') { c.resume().catch(() => {}); return; }
      try { SOUNDS[name](c); } catch { /* a sound that fails is only a sound */ }
    },
  };
  window.Sfx = Sfx;
})();
