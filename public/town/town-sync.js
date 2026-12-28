// Reads the room fragment and applies it: who stands where, the lead game, the door fade and the confetti.

import { S } from './town-state.js';
import { saveSnapshot } from './town.js';
import { SEASONS } from './town-avatars.js';
import { camera, entries, mount, query, reducedMotion, ringEls, role, root } from './town-core.js';
import { hudUpdate, titleOf } from './town-hud.js';
import { syncPeople, syncRings } from './town-people.js';
import { applyCamera, cameraReset, viewport } from './town-view.js';
import { startLoop } from './town-walk.js';

// ---------------------------------------------------------------- state from the room

export function parse(el) {
  const d = el.dataset;
  return {
    phase: d.phase || '', podium: d.podium === '1', theme: d.theme || 'oven', you: d.you || '', now: Number(d.now) || Date.now(),
    ends: d.ends ? Number(d.ends) : 0, game: d.game || '', lead: d.lead || '', leadCount: Number(d.leadCount) || 0, total: Number(d.total) || 0,
    room: d.room || '', roomId: d.roomId || 'bakery', roomTitle: d.roomTitle || '', roomIcon: d.roomIcon || '',
    people: [...el.querySelectorAll('i')].map((i) => ({ ...i.dataset })),
    counts: new Map([...el.querySelectorAll('b')].map((b) => [b.dataset.g, Number(b.dataset.c) || 0])),
  };
}

export function apply(s, fromCache) {
  S.lastSync = s;
  S.youId = s.you;
  S.serverOffset = fromCache ? 0 : s.now - Date.now();
  const titleEl = document.getElementById('room-banner-title');
  const iconEl = document.getElementById('room-banner-icon');
  if (titleEl && s.roomTitle) titleEl.textContent = s.roomTitle;
  if (iconEl && s.roomIcon && iconEl.getAttribute('src') !== s.roomIcon) iconEl.src = s.roomIcon;
  const wasPhase = S.phase;
  const prevLead = S.leadGame;
  S.phase = s.phase;
  const t = query.get('season');
  const next = t && SEASONS.includes(t) ? t : s.theme === 'oven' ? '' : s.theme;
  if (next !== S.season) {
    S.season = next;
    if (S.season) S.stage.dataset.season = S.season; else delete S.stage.dataset.season;
    for (const en of entries.values()) en.sig = '';
  }
  S.leadGame = s.lead;
  if (s.phase === 'town') {
    // On a phone the session podium takes over the stage; leaving the town on top hid it.
    const showTown = !(s.podium && role === 'play');
    setHidden(!showTown);
    syncPeople(s.people, s.now);
    syncRings(s.counts);
    if (showTown && (!camera.fitted || (wasPhase && wasPhase !== 'town'))) cameraReset();
  } else if (!S.hidden && wasPhase === 'town' && !fromCache) {
    S.leaving = true;
    // The room names the game it actually started; a host pick may differ from the town lead.
    announcePick(s.game || prevLead);
  } else if (!S.hidden && !S.leaving) {
    setHidden(true); // a game is already running: the panels are the screen
  }
  hudUpdate();
  if (!fromCache) saveSnapshot(s);
}

function setHidden(h) {
  if (h === S.hidden) return;
  S.hidden = h;
  mount.hidden = h;
  document.body.classList.toggle('in-town', !h);
  if (!h) { cameraReset(); startLoop(); }
}

/**
 * The vote closed. The camera glides to the winning building's circle and in through its door, the
 * screen darkens for a beat the way a doorway does, and the room is already there when it clears.
 * There is no screen swap: it is the same camera, moving.
 */
S.leaving = false; // the camera is still walking through the door: later updates must not cut it short
function announcePick(game) {
  document.body.classList.add('leaving-town');
  const title = titleOf(game || 'hot-takes');
  const banner = document.createElement('div');
  banner.className = 'banner';
  banner.innerHTML = `<div class="big"></div><div class="sub">The room has picked</div>`;
  banner.querySelector('.big').textContent = `${title}!`;
  S.stage.appendChild(banner);
  burst();
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ring = ringEls.get(game || 'hot-takes');
  const fade = doorFade();
  const GLIDE = still || !ring ? 0 : 1250, HOLD = 250;
  camera.mode = 'cinema';
  const z0 = camera.z, z1 = Math.min(z0 * 3.4, 3.2), t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / (GLIDE || 1));
    const e = t * t * (3 - 2 * t);
    camera.z = z0 + (z1 - z0) * e;
    applyCamera();
    const q = ring.getBoundingClientRect(), v = viewport();
    camera.x += (v.l + v.w / 2 - (q.left + q.width / 2)) * (0.15 + 0.3 * e);
    camera.y += (v.t + v.h * 0.55 - (q.top + q.height / 2)) * (0.15 + 0.3 * e);
    applyCamera();
    if (t < 1) requestAnimationFrame(step);
  };
  if (GLIDE) requestAnimationFrame(step);
  setTimeout(() => fade.classList.add('shut'), Math.max(0, GLIDE - 250));
  setTimeout(() => {
    banner.remove();
    S.leaving = false;
    setHidden(true);
    document.body.classList.remove('leaving-town');
    camera.mode = 'fit';
    requestAnimationFrame(() => fade.classList.remove('shut'));
    setTimeout(() => fade.remove(), 700);
  }, GLIDE + HOLD + 350);
}

/** The dark of a doorway: a body-level veil, so it outlives the town hiding underneath it. */
function doorFade() {
  let el = document.getElementById('doorfade');
  if (!el) {
    el = document.createElement('div');
    el.id = 'doorfade';
    el.style.cssText = 'position:fixed;inset:0;z-index:90;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 55%,#4a2c17 0,#2a1a0e 70%);transition:opacity .35s ease-in';
    document.body.appendChild(el);
    const st = document.createElement('style');
    st.textContent = '#doorfade.shut{opacity:1}#doorfade:not(.shut){transition-duration:.6s;transition-timing-function:ease-out}@media (prefers-reduced-motion:reduce){#doorfade{transition:none}}';
    document.head.appendChild(st);
  }
  return el;
}

function burst() {
  if (reducedMotion()) return;
  const box = root.querySelector('.burst');
  if (!box) return;
  const colors = ['var(--gold-soft,#F3D27A)', 'var(--btn-green,#5BAA4A)', 'var(--btn-red,#D9534F)', '#6FB3E8', '#F2A3B3', '#fff'];
  box.replaceChildren();
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 360;
    p.style.cssText = `--c:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * .7 + 140}px;--r:${(Math.random() - .5) * 900}deg;animation-delay:${Math.random() * .15}s`;
    box.appendChild(p);
  }
  setTimeout(() => box.replaceChildren(), 1800);
}
