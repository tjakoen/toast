// Shrinks the host board text until it fits the slate.

import { S } from './arena-state.js';
import { role } from './arena-core.js';

// The host's board has a fixed amount of slate. A long take shrinks its own chalk until it fits.
S.fitStage = null;
export function fitText() {
  const st = document.getElementById('stage');
  if (!st || role === 'play' || !S.on) return;
  if (S.fitStage !== st) {
    S.fitStage = st;
    // The stage arrives before its seat avatars and fonts do; re-fit as they land.
    st.addEventListener('load', () => requestAnimationFrame(fitText), true);
    st.querySelectorAll('img').forEach((img) => {
      if (!img.complete) img.addEventListener('load', () => requestAnimationFrame(fitText), { once: true });
    });
    setTimeout(() => { if (document.getElementById('stage') === st) fitText(); }, 180);
    setTimeout(() => { if (document.getElementById('stage') === st) fitText(); }, 600);
  }
  const root = document.documentElement.style;
  let f = 1;
  root.setProperty('--fit', f);
  for (let i = 0; i < 16 && st.scrollHeight > st.clientHeight + 1; i++) { f *= 0.94; root.setProperty('--fit', f.toFixed(3)); }
}
