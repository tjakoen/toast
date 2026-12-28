// Feel: particles, screen shake, the flash, station reactions and emote effects.

import { S } from './arena-state.js';
import { EMOJI, REDUCE, stationEl } from './arena-core.js';

// ---------------------------------------------------------------- feel: particles, shake, light
const rnd = (a, b) => a + Math.random() * (b - a);
function particle(x, y, o = {}) {
  if (!S.sc || REDUCE) return;
  const p = document.createElement('i');
  p.className = `pf ${o.cls || ''}`;
  p.style.cssText = `left:${x}px;bottom:${y}px;--s:${o.s || 10}px;--d:${o.d || 0.5}s;--g:${o.g || 2};--x0:0px;--y0:0px;--x1:${o.dx || 0}px;--y1:${o.dy === undefined ? -20 : o.dy}px;${o.c ? `--c:${o.c};` : ''}`;
  S.sc.appendChild(p);
  setTimeout(() => p.remove(), (o.d || 0.5) * 1000 + 80);
}
export const puff = (x, y, n, big) => { for (let i = 0; i < n; i++) particle(x + rnd(-14, 14), y + 4, { s: rnd(8, big ? 20 : 13), d: rnd(0.35, 0.6), dx: rnd(-34, 34) * (big ? 1.4 : 1), dy: rnd(-24, -6), g: 2.2, c: 'rgb(255 240 210 / .75)' }); };
export const burst = (x, y, n, c) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), r = rnd(30, 90); particle(x, y, { cls: 'spark', s: rnd(6, 11), d: rnd(0.4, 0.7), dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.8, c }); } };
export function shake() {
  if (!S.R || REDUCE) return;
  S.R.root.classList.remove('shake'); document.body.classList.remove('rk-shaking'); void S.R.root.offsetWidth;
  S.R.root.classList.add('shake'); document.body.classList.add('rk-shaking');
  setTimeout(() => { S.R.root.classList.remove('shake'); document.body.classList.remove('rk-shaking'); }, 340);
}
export function flash() { if (REDUCE) return; const f = document.createElement('div'); f.className = 'rk-flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 200); }
export function pow(x, y, text) { const f = document.createElement('div'); f.className = 'pow'; f.textContent = text; f.style.left = `${x}px`; f.style.bottom = `${y + 60}px`; S.sc.appendChild(f); setTimeout(() => f.remove(), 560); }
export const POW = ['POW!', 'BONK!', 'WHAM!', 'CRUNCH!'];

export function playStation(id) {
  const el = stationEl[id];
  if (!el) return;
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  const st = S.STATIONS.find((t) => t.id === id);
  const kind = st?.kind || (id === 'bell' ? 'bell' : id === 'oven' ? 'fire' : 'glow');
  window.Sfx?.play(kind === 'bell' ? 'bell' : kind === 'fire' ? 'oven' : 'pop');
  if (st && S.R) {
    const b = S.R.fx.board;
    if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); setTimeout(() => b.classList.remove('bump'), 1150); }
    const fl = S.R.fx.firelight;
    if (kind === 'fire' && fl) { fl.classList.remove('hit'); void fl.offsetWidth; fl.classList.add('hit'); setTimeout(() => fl.classList.remove('hit'), 850); }
    if (kind === 'fire') for (let i = 0; i < 14; i++) particle(st.x + rnd(-20, 20), 70, { cls: 'spark', s: rnd(4, 8), d: rnd(0.7, 1.3), dx: rnd(-50, 50), dy: rnd(80, 190), c: 'rgb(255 170 60)' });
    if (kind === 'bell' && !REDUCE) { const r = document.createElement('div'); r.className = 'ring'; r.style.left = `${st.x + 14}px`; r.style.bottom = '150px'; S.sc.appendChild(r); setTimeout(() => r.remove(), 650); burst(st.x + 14, 150, 8, 'rgb(255 226 110)'); }
    if (kind === 'glow' && !REDUCE) burst(st.x, 150, 10, 'rgb(255 236 160)');
  }
  const f = document.createElement('div');
  f.className = 'sfx';
  f.textContent = kind === 'bell' ? 'ding!' : kind === 'fire' ? '🔥' : '✨';
  f.style.top = kind === 'bell' ? '-30px' : '-14px';
  (el.parentElement || S.sc).appendChild(f);
  setTimeout(() => f.remove(), 900);
}

export function emoteFx(e, kind) {
  const f = document.createElement('div');
  f.className = 'em';
  f.textContent = EMOJI[kind] || '👋';
  e.el.appendChild(f);
  if (kind === 'hop') { e.el.classList.remove('punch'); }
  setTimeout(() => f.remove(), 1450);
}

export function fx(e, glyph) {
  const f = document.createElement('div');
  f.className = 'fx';
  f.textContent = glyph;
  e.el.appendChild(f);
  setTimeout(() => f.remove(), 650);
}
