// The live phase countdown. The room stamps data-phase-ends on the stage when a phase is on
// auto-advance; this badge reads it and counts down using the server clock in #town-state.
(() => {
  const badge = document.createElement('div');
  badge.id = 'turn-clock';
  badge.setAttribute('role', 'status');
  badge.setAttribute('aria-live', 'off');
  badge.hidden = true;
  document.body.appendChild(badge);
  let offset = 0;
  let lastNow = '';
  const tick = () => {
    // Only refresh the server offset when a new town fragment actually arrives. Observing every
    // body mutation made the badge's own text changes re-read the same stale timestamp and
    // oscillate between two seconds.
    const state = document.getElementById('town-state');
    const now = state?.dataset.now || '';
    if (now && now !== lastNow) {
      lastNow = now;
      offset = Number(now) - Date.now();
    }
    const stage = document.getElementById('stage');
    const ends = Number(stage?.dataset.phaseEnds || 0);
    if (!ends) { badge.hidden = true; return; }
    const remaining = Math.max(0, ends - (Date.now() + offset));
    const left = Math.ceil(remaining / 1000);
    const total = Number(stage?.dataset.phaseTotal || 0);
    badge.hidden = false;
    // In a game room the countdown sits on the board's top corner, not over the chains above it.
    const box = document.body.classList.contains('has-arena') ? stage.getBoundingClientRect() : null;
    badge.style.top = box ? `${Math.round(box.top + 10)}px` : '';
    badge.style.left = box ? `${Math.round(box.right - 14)}px` : '';
    badge.style.transform = box ? 'translateX(-100%)' : '';
    badge.style.setProperty('--turn-pct', total ? Math.min(1, Math.max(0, remaining / (total * 1000))).toFixed(4) : '0');
    const text = left > 0 ? `Auto-advance in ${left}s` : 'Advancing…';
    if (badge.textContent !== text) badge.textContent = text;
  };
  setInterval(tick, 250);
  tick();
})();
