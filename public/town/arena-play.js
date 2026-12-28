// Your own toast: the ground, sending your place, and the frame loop that moves everyone.

import { S } from './arena-state.js';
import { GRAVITY, JUMP, MAXY, SEND_MS, SPEED, W, me, people, role } from './arena-core.js';
import { puff } from './arena-fx.js';
import { place, updatePad } from './arena-room.js';

// ---------------------------------------------------------------- your own toast
// The floor, and the one-way platforms the room's furniture makes: you land on them from above and pass
// through from below. Holding down for a moment lets you drop through.
S.dropUntil = 0;
function groundAt(x, y) {
  if (performance.now() < S.dropUntil) return 0;
  let g = 0;
  for (const p of S.plats) if (x >= p.x0 && x <= p.x1 && p.y <= y + 2 && p.y > g) g = p.y;
  return g;
}

export function send(msg) {
  const room = document.getElementById('room');
  const sock = room && room['htmx-internal-data'] && room['htmx-internal-data'].webSocket;
  if (!sock) return;
  try { sock.send(JSON.stringify(msg), document.body); } catch { /* the socket just closed */ }
}

S.last = 0;
export function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - (S.last || now)) / 1000);
  S.last = now;
  if (!S.on || !S.state) return;
  place();
  if (role === 'play' && me.seen) {
    // Stun is a local 800 ms timer, so a stationary player recovers even without a new frame.
    const nowStunned = Date.now() < me.stunUntil;
    if (me.stun !== nowStunned) {
      me.stun = nowStunned;
      const own = people.get(S.state.you);
      if (own) own.el.classList.toggle('stun', nowStunned);
      updatePad();
    }
    let vx = 0;
    if (!me.stun) {
      if (me.keys.has('left')) vx -= 1;
      if (me.keys.has('right')) vx += 1;
    }
    if (vx) me.f = vx < 0 ? -1 : 1;
    me.x = Math.min(Math.max(me.x + vx * SPEED * dt, 0), W);
    const ground = groundAt(me.x, me.y);
    if (me.keys.has('down') && me.y > 0 && me.y <= ground + 1) { S.dropUntil = performance.now() + 260; }
    if (me.keys.has('up') && !me.stun && me.y <= ground + 1 && me.vy === 0) { me.vy = JUMP; window.Sfx?.play('jump'); }
    me.vy -= GRAVITY * dt;
    let ny = me.y + me.vy * dt;
    const g2 = groundAt(me.x, me.y);
    if (me.vy <= 0 && ny <= g2) { ny = g2; me.vy = 0; }
    me.y = Math.min(ny, MAXY);
    if (me.y >= MAXY && me.vy > 0) me.vy = 0;
    const sendMs = (S.state.total ?? 0) > 100 ? 260 : (S.state.total ?? 0) > 60 ? 180 : SEND_MS;
    if (now - me.lastSent > sendMs && (Math.abs(me.x - me.sentX) > 0.5 || Math.abs(me.y - me.sentY) > 0.5 || me.f !== me.sentF)) {
      me.lastSent = now; me.sentX = me.x; me.sentY = me.y; me.sentF = me.f;
      send({ t: 'arena', x: Math.round(me.x), y: Math.round(me.y), f: me.f });
    }
  }
  if (role === 'play' && me.seen) {
    const st = !me.item && me.y < 90 ? S.STATIONS.find((t) => Math.abs(t.x - me.x) <= t.reach) : null;
    for (const [sid, o] of Object.entries(S.R.stations)) o.box.classList.toggle('near', !!st && st.id === sid);
    S.chip.hidden = !st;
    if (st) { S.chip.textContent = `E · ${st.label}`; S.chip.style.left = `${st.x}px`; S.chip.style.bottom = `${me.y + 160}px`; }
  }
  S.sc.classList.toggle('crowded', people.size > 10);
  for (const [id, e] of people) {
    const isMe = role === 'play' && id === S.state.you && me.seen;
    const tx = isMe ? me.x : e.tx, ty = isMe ? me.y : e.ty, f = isMe ? me.f : e.f;
    const k = isMe ? 1 : Math.min(1, dt * 14);
    const dx = tx - e.x;
    e.x += dx * k; e.y += (ty - e.y) * k;
    let close = 0;
    for (const [oid, o] of people) {
      if (oid === id) continue;
      if (Math.abs(o.x - e.x) < 58 && Math.abs(o.y - e.y) < 34) { close++; if (close > 1) break; }
    }
    e.el.classList.toggle('tight', close > 0);
    const moving = Math.abs(dx) > 1.2 || (isMe && (me.keys.has('left') || me.keys.has('right')) && !me.stun);
    const air = e.y > groundAt(e.x, e.y) + 3;
    if (air !== e.wasAir) {
      if (e.wasAir === false && air) puff(e.x, e.y, 5);                         // took off
      if (e.wasAir && !air) { if (isMe) window.Sfx?.play('land'); puff(e.x, e.y, 9, true); e.el.classList.remove('land'); void e.el.offsetWidth; e.el.classList.add('land'); }
      e.wasAir = air;
    }
    if (moving && !air && now - (e.stepAt || 0) > 190) { e.stepAt = now; puff(e.x - f * 14, e.y, 2); }
    e.el.classList.toggle('run', moving && !air);
    e.el.classList.toggle('air', air);
    e.el.style.setProperty('--f', f);
    e.el.style.transform = `translate(${e.x.toFixed(1)}px,${(-e.y).toFixed(1)}px)`;
    e.el.style.zIndex = String(Math.round(1000 - e.y) + (isMe ? 2 : 0));
  }
}
