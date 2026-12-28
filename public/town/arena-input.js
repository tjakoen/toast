// Keyboard and pad actions: punch and use an item.

import { S } from './arena-state.js';
import { W, me, people } from './arena-core.js';
import { send } from './arena-play.js';

// ---------------------------------------------------------------- input
export const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ' ': 'up', ArrowDown: 'down', s: 'down', S: 'down' };
export const typing = () => {
  const t = document.activeElement;
  if (!t) return false;
  return t.matches('input, textarea, select, button, a, [role="button"], [role="radio"]') || (t instanceof HTMLElement && t.isContentEditable);
};

export function punch() {
  if (!me.seen || me.stun) return;
  me.punchAt = Date.now();
  window.Sfx?.play('punch');
  const e = people.get(S.state.you);
  if (e) { e.el.classList.remove('punch'); void e.el.offsetWidth; e.el.classList.add('punch'); setTimeout(() => e.el.classList.remove('punch'), 300); }
  send({ t: 'punch' });
}
export function useItem() {
  if (!me.seen || me.stun) return;
  if (!me.item) {
    const station = me.y < 90 ? S.STATIONS.find((t) => Math.abs(t.x - me.x) <= t.reach) : null;
    if (!station) return;
  }
  if (me.item === 'butter') me.x = Math.min(Math.max(me.x + me.f * 260, 0), W);
  if (me.item) window.Sfx?.play('item');
  send({ t: 'use' });
}
