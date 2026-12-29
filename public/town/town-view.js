// The town camera: fit the whole town, follow one toast, and apply the result to the stage.

import { S } from './town-state.js';
import { camera, entries, me, role, root } from './town-core.js';

// ---------------------------------------------------------------- name tags

/** Toasts that stand together would print their names on top of each other, so lift the ones behind. */
export function spreadTags() {
  const tags = [...entries.values()].map((en) => {
    const el = en.el.querySelector('.nt');
    const r = el.getBoundingClientRect();
    const lift = (Number(el.dataset.lift) || 0) * camera.z;
    return { el, left: r.left, right: r.right, top: r.top + lift, h: r.height };
  }).filter((t) => t.h);
  const placed = [];
  for (const t of tags.sort((a, b) => b.top - a.top)) {
    // A packed vote circle would build a tower, so a name climbs a few rows and then overlaps.
    let top = t.top, hit, rows = 0;
    while (rows++ < 4 && (hit = placed.find((o) => t.left < o.right && t.right > o.left && top < o.top + o.h && top + t.h > o.top))) top = hit.top - t.h - 1;
    placed.push({ ...t, top });
    const lift = Math.round((t.top - top) / camera.z);
    if (lift !== (Number(t.el.dataset.lift) || 0)) { t.el.dataset.lift = lift; t.el.style.marginTop = lift ? `${-lift}px` : ''; }
  }
}

// ---------------------------------------------------------------- camera

export function applyCamera() {
  S.cam.style.setProperty('--camx', `${camera.x.toFixed(1)}px`);
  S.cam.style.setProperty('--camy', `${camera.y.toFixed(1)}px`);
  S.cam.style.setProperty('--zoom', camera.z.toFixed(4));
}

export const viewport = () => { const r = S.stage.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; };

/** Fit the ground and everything standing on it: tall buildings reach above the ground's top edge. */
function townExtent() {
  const ground = root.querySelector('.ground');
  let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
  const g = ground.getBoundingClientRect();
  for (const el of [ground, ...root.querySelectorAll('.bb'), ...root.querySelectorAll('.rt')]) {
    const q = el.getBoundingClientRect();
    if (!q.width) continue;
    // Only things that stand on the ground count: the wide apron of hills and forest around it must not shrink the fit.
    if (el !== ground && (q.left + q.width / 2 < g.left || q.left + q.width / 2 > g.right || q.bottom < g.top || q.bottom > g.bottom + 40)) continue;
    L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom);
  }
  return { left: L, top: T, width: R - L, height: B - T };
}

/** The whole town in view: the map, and a phone that has not got a toast yet. */
// A tall panel takes a column of its own. A short one only covers a corner, so the town keeps the width.
const panelColumn = (tray, v) => { const r = tray.getBoundingClientRect(); return r.height > v.h * 0.5 ? r.width + 28 : 0; };

export function fit() {
  const v = viewport();
  if (!v.w || !v.h) return;
  camera.x = 0; camera.y = 0; camera.z = 1; applyCamera();
  const ground = root.querySelector('.ground');
  if (role === 'play' && !ground.dataset.tap) {
    ground.dataset.tap = '1';
    ground.addEventListener('pointerdown', (e) => { if (me.seen) me.go = { x: Math.min(Math.max(e.offsetX, 0), S.meta.world.w), y: Math.min(Math.max(e.offsetY, 0), S.meta.world.h), at: performance.now() }; });
  }
  const extent = townExtent;
  // The host keeps clear of its HUD at the top and, on a tall screen, of the control tray at the bottom.
  let inT = 0, inB = 0, inR = 0;
  if (role === 'host') {
    inT = v.w <= 900 ? 108 : 70;
    const tray = document.getElementById('stage');
    if (tray && v.h > v.w) inB = tray.getBoundingClientRect().height + 28;
    else if (tray && v.w > 900) inR = panelColumn(tray, v);
  }
  const aw = Math.max(120, v.w - inR), ah = Math.max(120, v.h - inT - inB);
  let r = extent();
  camera.z = ToastCamera.fitZoom(aw, ah, r.width, r.height, role === 'host' ? 0.9 : 0.97); applyCamera();
  // The ground is tilted in 3D, so one shift lands close but not exact: measure and shift again.
  for (let i = 0; i < 3; i++) {
    r = extent();
    camera.x += v.l + aw / 2 - (r.left + r.width / 2);
    camera.y += v.t + inT + ah / 2 - (r.top + r.height / 2);
    applyCamera();
  }
  camera.fitted = true;
  camera.fitZ = camera.z;
}

function followZoom() { return ToastCamera.followZoom(viewport()); }

export function cameraReset() {
  if (role === 'play' && me.seen) {
    camera.mode = 'follow';
    camera.intro = performance.now();
    fit();
    camera.z0 = camera.z;
  } else if (role === 'host') {
    // The host frames the action, like a game camera, and opens on the whole town to glide in from.
    fit();
    camera.mode = 'frame';
  } else {
    camera.mode = 'fit';
    fit();
  }
}

/** The host's camera: frame everyone's toast, as close as the crowd allows. The map shows the whole town. */
export function frameStep() {
  const v = viewport();
  if (!v.w || !v.h) return;
  const inT = v.w <= 900 ? 108 : 70;
  let inB = 0;
  const tray = document.getElementById('stage');
  let inR = 0;
  if (tray && v.h > v.w) inB = tray.getBoundingClientRect().height + 28;
  else if (tray && v.w > 900) inR = panelColumn(tray, v);
  const aw = Math.max(120, v.w - inR), ah = Math.max(120, v.h - inT - inB);
  let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
  // While a vote is open the whole town stays in view, so the call can see every circle.
  const whole = camera.map || !!S.lastSync?.ends;
  if (whole) {
    const r = townExtent();
    L = r.left; T = r.top; R = r.left + r.width; B = r.top + r.height;
  } else {
    for (const en of entries.values()) {
      const q = en.el.querySelector('.bb')?.getBoundingClientRect();
      if (!q || !q.width) continue;
      L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom);
    }
    if (L === Infinity) return;
    const pad = 320 * camera.z;
    L -= pad; R += pad; T -= pad * 0.9; B += pad * 0.45;
  }
  const lo = camera.fitZ || 0.3;
  // Close in on the group so a call can find its own toast; map mode and a spread-out room zoom back out.
  const hi = Math.min(1.5, lo * 1.6);
  const m = ToastCamera.frame({ view: v, inset: { t: inT, b: inB, r: inR }, rect: { L, T, R, B }, z: camera.z, lo, hi, free: whole, margin: whole ? 0.97 : 1 });
  camera.z = m.z; camera.x += m.dx; camera.y += m.dy;
  applyCamera();
}

/** Read where your toast is on screen. Reads come first in a frame, while layout is clean, so a step never forces a second layout. */
export function followMeasure() {
  const en = entries.get(S.youId);
  if (!en) return null;
  const v = viewport();
  const r = en.el.querySelector('.bb').getBoundingClientRect();
  return { v, px: r.left + r.width / 2, py: r.top + r.height * 0.55 };
}

export function followApply(f, now, dt) {
  // A frame timestamp can be a hair before performance.now() set camera.intro; clamp at zero so
  // the first following frame eases forward instead of briefly inverting the zoom.
  const t = Math.min(1, Math.max(0, (now - (camera.intro || now)) / 2400));
  const ease = t < 1 ? 1 - Math.pow(1 - t, 3) : 1;
  const target = followZoom();
  camera.z = (camera.z0 || 0.4) + (target - (camera.z0 || 0.4)) * ease;
  // Time-based easing: the same feel at 30, 60 or 120 frames a second (the old per-frame 0.14 slowed down on a slow screen).
  const k = 1 - Math.exp(-dt * (t < 1 ? 13.4 : 13));
  const m = ToastCamera.follow({ view: f.v, point: { x: f.px, y: f.py }, anchorY: 0.55, k });
  camera.x += m.dx; camera.y += m.dy;
  applyCamera();
}
