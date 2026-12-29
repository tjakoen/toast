// Loads a room scene, reads the room fragment and applies it: who stands where, items, stations and the pad.

import { S } from './arena-state.js';
import { LABEL, itemUrl, me, mount, people, role, spotEls, stationEl } from './arena-core.js';
import { POW, burst, emoteFx, flash, fx, playStation, pow, shake } from './arena-fx.js';

// A room's art takes a while the first time. Until it is drawn, a loading screen covers the bare
// layout underneath. The timer uncovers it anyway, so a stalled download never hides the controls.
let coverTimer = 0;
export function cover(on) {
  clearTimeout(coverTimer);
  document.body.classList.toggle('room-loading', on);
  if (on) coverTimer = setTimeout(() => cover(false), 8000);
}

export function loadRoom(id) {
  const mine = ++S.roomLoad;
  if (S.R && S.R.root) S.R.root.remove();
  S.R = null; S.sc = null; S.chip = null; S.plats = []; S.pending = null;
  stationEl && Object.keys(stationEl).forEach((k) => delete stationEl[k]);
  S.stationAt = {};
  spotEls.clear();
  people.clear();
  S.STATIONS = [];
  S.on = false;
  me.seen = false;
  S.ROOM_ID = id;
  layout();
  return window.ToastRoom.load(id).then((room) => {
    if (mine !== S.roomLoad) return;
    const built = window.ToastRoom.scene(room, { role });
    return built.preload().then(() => {
      if (mine !== S.roomLoad) return;
      S.R = built;
      S.sc = S.R.floor;
      S.chip = document.createElement('span'); S.chip.className = 'chip'; S.chip.hidden = true; S.sc.append(S.chip);
      S.STATIONS = (room.stations || []).map((t) => ({ ...t, label: t.label || LABEL[t.id] || t.id, kind: t.kind || (t.id === 'bell' ? 'bell' : t.id === 'oven' ? 'fire' : 'glow') }));
      for (const [sid, st] of Object.entries(S.R.stations)) stationEl[sid] = st.el;
      S.R.root.hidden = true;
      document.body.prepend(S.R.root);
      S.R.setTheme(document.body.dataset.theme || 'day');
      const img = [...S.R.root.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()));
      Promise.all(img).then(() => { if (mine === S.roomLoad) S.plats = S.R.resolvePlatforms(); });
      if (S.pending) { const q = S.pending; S.pending = null; apply(q); }
      cover(false);
    });
  }).catch((e) => {
    if (mine !== S.roomLoad) return;
    console.error('The room scene failed to load', e);
    cover(false);
    const msg = document.createElement('p');
    msg.setAttribute('role', 'alert');
    msg.textContent = `The ${id} room did not load. Reload to try again.`;
    msg.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:45;margin:0;padding:6px 12px;border-radius:10px;background:var(--parchment,#F7E7C4);color:var(--wood-ink-deep,#3B2414);border:2px solid var(--toast-wood-edge,#3E2414);font:400 15px Redaction,Georgia,serif';
    document.body.appendChild(msg);
  });
}

// ---------------------------------------------------------------- reading the room's fragment
const num = (v) => Number(v) || 0;
export const drawToast = (avatar, w) => (S.toastForFn ? S.toastForFn(avatar, w, S.stateTheme) : S.toastFn ? S.toastFn(avatar, w) : null);
export function parse(el) {
  const s = { on: el.dataset.on === '1', room: el.dataset.room || S.ROOM_ID, theme: el.dataset.roomTheme || 'oven', you: el.dataset.you || '', now: num(el.dataset.now), total: num(el.dataset.total), people: [], spots: [], stations: [] };
  for (const i of el.querySelectorAll('i')) {
    s.people.push({ id: i.dataset.id, n: i.dataset.n, a: i.dataset.a, x: num(i.dataset.x), y: num(i.dataset.y), f: num(i.dataset.f) || 1, e: i.dataset.e || '', et: num(i.dataset.et), st: i.dataset.st === '1', pt: num(i.dataset.pt), it: i.dataset.it || '', h: num(i.dataset.h) });
  }
  for (const u of el.querySelectorAll('u')) s.stations.push({ t: u.dataset.t, at: num(u.dataset.at) });
  for (const b of el.querySelectorAll('b')) s.spots.push({ id: b.dataset.s, x: num(b.dataset.x), y: num(b.dataset.y), on: b.dataset.on === '1' });
  return s;
}

export function layout() {
  document.body.classList.toggle('has-arena', S.on);
  if (S.R) { S.R.root.hidden = !S.on; if (S.on) place(true); }
  const h = role === 'play' && S.on ? getComputedStyle(document.documentElement).getPropertyValue('--scene-h') : '0px';
  mount.style.height = h.trim() || '0px';
  document.documentElement.style.setProperty('--arena-h', role === 'play' && S.on ? mount.style.height : '0px');
}
S.cam = 500;
export function place(snap) {
  if (!S.R) return;
  const want = role === 'play' && me.seen ? me.x : 500;
  S.cam = snap ? want : S.cam + (want - S.cam) * 0.2;
  S.R.fit(S.cam);
}

function person(p) {
  let e = people.get(p.id);
  if (e) return e;
  const el = document.createElement('div');
  el.className = 'ap';
  el.innerHTML = '<div class="sh"></div><div class="fl"></div><span class="nt"></span>';
  el.querySelector('.nt').textContent = p.n;
  const avatarEl = drawToast(p.a, 92);
  if (avatarEl) el.querySelector('.fl').appendChild(avatarEl);
  S.sc.appendChild(el);
  e = { el, x: p.x, y: p.y, pt: p.pt, st: false, a: p.a };
  people.set(p.id, e);
  return e;
}

export function apply(s) {
  if (!s.on) {
    cover(false);
    if (S.closeBoardFull) S.closeBoardFull();
    if (s.room && s.room !== S.ROOM_ID) loadRoom(s.room);
    S.on = false;
    if (S.R) { S.R.root.hidden = true; }
    mount.hidden = true;
    layout();
    for (const e of people.values()) e.el.remove();
    people.clear();
    me.seen = false;
    return;
  }
  if (s.room && s.room !== S.ROOM_ID) { cover(true); loadRoom(s.room); S.pending = s; return; }
  if (!S.R || !S.sc) { if (!S.on) cover(true); S.pending = s; return; }
  S.state = s;
  if (s.theme && s.theme !== S.stateTheme) {
    S.stateTheme = s.theme;
    for (const e of people.values()) {
      const fl = e.el.querySelector('.fl');
      const fresh = drawToast(e.a, 92);
      if (fl && fresh) fl.replaceChildren(fresh);
    }
  }
  { const th = document.getElementById('stage')?.dataset.roomTheme || ''; if (document.body.dataset.theme !== th) { document.body.dataset.theme = th; S.R.setTheme(th === 'oven' ? 'day' : th); } }
  if (s.on !== S.on) {
    S.on = s.on;
    mount.hidden = !S.on;
    S.R.root.hidden = !S.on;
    layout();
    if (!S.on) { for (const e of people.values()) e.el.remove(); people.clear(); me.seen = false; return; }
  }
  if (!S.on) return;
  const seen = new Set();
  for (const p of s.people) {
    seen.add(p.id);
    const e = person(p);
    const isMe = p.id === s.you;
    e.el.classList.toggle('me', isMe);
    e.tx = p.x; e.ty = p.y; e.f = p.f; e.name = p.n;
    const tag = e.el.querySelector('.nt');
    const want = p.h > 0 ? `${p.n} · 👊${p.h}` : p.n;
    if (tag.textContent !== want) tag.textContent = want;
    let held = e.el.querySelector('.it');
    if (p.it) { if (!held) { held = document.createElement('div'); held.className = 'it'; held.innerHTML = '<img alt="">'; e.el.appendChild(held); } const img = held.querySelector('img'); if (img) img.src = itemUrl(p.it); }
    else if (held) held.remove();
    if (p.pt && p.pt !== e.pt && !(isMe && me.punchAt && Date.now() - me.punchAt < 400)) { e.el.classList.remove('punch'); void e.el.offsetWidth; e.el.classList.add('punch'); setTimeout(() => e.el.classList.remove('punch'), 300); }
    e.pt = p.pt;
    if (p.e && p.et !== e.et) { if (e.et !== undefined) emoteFx(e, p.e); e.et = p.et; }
    const becameStunned = p.st && !e.st;
    if (becameStunned) { fx(e, '💫'); burst(e.x, e.y + 50, 12, 'rgb(255 226 110)'); pow(e.x, e.y + 40, POW[Math.floor(Math.random() * POW.length)]); shake(); if (isMe) flash(); }
    e.st = p.st;
    e.el.classList.toggle('stun', p.st);
    if (isMe) {
      const first = !me.seen;
      me.seen = true; me.item = p.it;
      if (first) { me.x = p.x; me.y = p.y; me.f = p.f; }
      if (p.st) { me.x = p.x; me.y = p.y; me.vy = 0; me.f = p.f; } // knocked back: the room moved you
      if (becameStunned) me.stunUntil = Date.now() + 800;
      if (!p.st) me.stunUntil = 0;
      if (becameStunned) window.Sfx?.play('stun');
      me.stun = Date.now() < me.stunUntil;
      updatePad();
    }
  }
  for (const [id, e] of people) if (!seen.has(id)) { e.el.remove(); people.delete(id); }
  for (const st of s.stations) {
    if (S.stationAt[st.t] === undefined) S.stationAt[st.t] = st.at; // what already happened is not replayed
    else if (st.at !== S.stationAt[st.t]) { S.stationAt[st.t] = st.at; playStation(st.t); }
  }
  for (const sp of s.spots) {
    let el = spotEls.get(sp.id);
    if (!el) { el = document.createElement('div'); el.className = 'sp'; el.innerHTML = '<img alt="" width="26">'; el.querySelector('img').src = itemUrl('jam'); S.sc.appendChild(el); spotEls.set(sp.id, el); }
    el.style.left = `${sp.x}px`;
    el.style.bottom = `${sp.y + 4}px`;
    if (el.classList.contains('off') !== !sp.on && !sp.on) { burst(sp.x, sp.y + 24, 10, 'rgb(255 226 110)'); }
    el.classList.toggle('off', !sp.on);
  }
}

export function updatePad() {
  const b = mount.querySelector('[data-k="use"]');
  if (b) { b.innerHTML = me.item ? `<img class="pad-item" src="${itemUrl(me.item)}" alt="">` : '<span class="pad-empty" aria-hidden="true">–</span>'; b.classList.toggle('empty', !me.item); }
}
