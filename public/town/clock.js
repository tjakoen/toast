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
  const readClock = () => {
    const state = document.getElementById('town-state');
    const now = state?.dataset.now;
    if (now) offset = Number(now) - Date.now();
  };
  new MutationObserver(readClock).observe(document.body, { childList: true, subtree: true });
  readClock();
  const tick = () => {
    const stage = document.getElementById('stage');
    const ends = Number(stage?.dataset.phaseEnds || 0);
    if (!ends) { badge.hidden = true; return; }
    const left = Math.max(0, Math.ceil((ends - (Date.now() + offset)) / 1000));
    badge.hidden = false;
    const text = left > 0 ? `Auto-advance in ${left}s` : 'Advancing…';
    if (badge.textContent !== text) badge.textContent = text;
  };
  setInterval(tick, 250);
  tick();
})();
