// The host screen's reveal moment: a sound when answers open, ticks for the last five seconds, a
// short build before the answer shows, score rows that move to their new places, and a fanfare for a
// winner. It reads the fragments the room sent and only animates them; it holds no game state.
(() => {
  const BUILD_MS = 1400;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let last = null;
  let offset = 0;
  let lastNow = '';
  let lastTick = 0;
  let timers = [];

  const play = (name) => window.Sfx?.play(name);
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));

  function moveRows() {
    const list = document.querySelector('#stage ol.leaderboard');
    if (!list || still.matches) return;
    const rows = [...list.children];
    const before = (row) => Number(row.dataset.score) - Number(row.dataset.gain);
    const old = [...rows].sort((a, b) => before(b) - before(a));
    const tops = rows.map((row) => row.offsetTop);
    rows.forEach((row, i) => {
      const from = tops[old.indexOf(row)] - tops[i];
      if (from) row.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 700, delay: 500, easing: 'ease-in-out', fill: 'backwards' });
    });
  }

  function enter(phase) {
    timers.forEach(clearTimeout);
    timers = [];
    delete document.body.dataset.building;
    if (phase === 'answer') play('go');
    if (phase === 'reveal') {
      if (still.matches) { play('bell'); return; }
      document.body.dataset.building = '1';
      [0, 350, 700, 950, 1150].forEach((ms) => later(ms, () => play('tick')));
      later(BUILD_MS, () => { delete document.body.dataset.building; play('bell'); });
    }
    if (phase === 'score') {
      moveRows();
      if (document.querySelector('#stage .winner')) play('win');
    }
  }

  let podium = false;
  function read() {
    const shown = !!document.querySelector('#stage .podium-list');
    if (shown && !podium && last !== null) play('win');
    podium = shown;
    const state = document.getElementById('town-state');
    const phase = state?.dataset.phase;
    if (!phase) return;
    if (state.dataset.now && state.dataset.now !== lastNow) {
      lastNow = state.dataset.now;
      offset = Number(lastNow) - Date.now();
    }
    // The first fragment after a load or a reconnect is where the room already was: no sound for it.
    if (last !== null && phase !== last) enter(phase);
    last = phase;
  }

  const root = document.getElementById('room');
  if (!root) return;
  new MutationObserver(read).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-phase'] });

  setInterval(() => {
    if (last !== 'answer') { lastTick = 0; return; }
    const ends = Number(document.getElementById('stage')?.dataset.phaseEnds || 0);
    const left = ends ? Math.ceil((ends - (Date.now() + offset)) / 1000) : 0;
    if (left > 0 && left <= 5 && left !== lastTick) { lastTick = left; play('tick'); }
  }, 200);
})();
