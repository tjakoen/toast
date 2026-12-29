// A phone's own walking, prediction and the frame loop that moves everything.

import { S } from './town-state.js';
import { DEPTH_FIX, SEND_MS, SPEED, camera, entries, me, role, root } from './town-core.js';
import { clockTick } from './town-hud.js';
import { placePerson } from './town-people.js';
import { followApply, followMeasure, frameStep, spreadTags } from './town-view.js';

// ---------------------------------------------------------------- walking (phone)

function blocked(x, y) {
  return S.meta.blocks.some(([x1, y1, x2, y2]) => x > x1 && x < x2 && y > y1 && y < y2);
}

/** The bench within reach of my toast, if any: A turns into Sit there. */
function benchNear() {
  let best = null, bd = 1;
  for (const b of S.meta.benches || []) {
    const d = Math.hypot((b.x - me.x) / 190, (b.y - me.y) / 120);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
/** A tap or A-to-sit walk has ended; a sit walk now sits and tells the room. */
function finishGo() {
  me.go = null;
  if (!me.sit) return;
  me.sit = false;
  entries.get(S.youId)?.el.classList.add('sitting');
  window.Sfx?.play('click');
  send({ t: 'emote', kind: 'sit' });
}
/** The A button: walk to a nearby bench and sit, or hop. */
export function actionA() {
  const b = role === 'play' ? benchNear() : null;
  if (b) { me.go = { x: b.x, y: b.y + 6, at: performance.now() }; me.sit = true; window.Sfx?.play('click'); return; }
  window.Sfx?.play('hop'); send({ t: 'emote', kind: 'hop' });
}
S.aLabel = '';
function paintA() {
  const btn = root.querySelector('.btn.a'); if (!btn) return;
  const l = benchNear() ? 'Sit' : 'Hop';
  if (l !== S.aLabel) { S.aLabel = l; btn.innerHTML = `<b>A</b>${l}`; }
}
function stepMe(dt) {
  let vx = me.joyX, vy = me.joyY;
  const k = me.keys;
  if (k.has('left')) vx -= 1;
  if (k.has('right')) vx += 1;
  if (k.has('up')) vy -= 1;
  if (k.has('down')) vy += 1;
  let len = Math.hypot(vx, vy);
  if (len >= 0.1) me.go = null; // the stick and the keys take over from a tap
  else if (me.go) {
    const gx = me.go.x - me.x, gy = (me.go.y - me.y) / DEPTH_FIX, gd = Math.hypot(gx, gy);
    if (gd < 14 || performance.now() - me.go.at > 12000) { finishGo(); return false; }
    vx = gx / gd; vy = gy / gd; len = 1;
  }
  if (len < 0.1) return false;
  if (len > 1) { vx /= len; vy /= len; }
  const tx = Math.min(Math.max(me.x + vx * SPEED * dt, 0), S.meta.world.w);
  const ty = Math.min(Math.max(me.y + vy * SPEED * DEPTH_FIX * dt, 0), S.meta.world.h);
  let nx = tx, ny = ty;
  if (!blocked(me.x, me.y) && blocked(tx, ty)) {
    if (!blocked(tx, me.y)) ny = me.y;
    else if (!blocked(me.x, ty)) nx = me.x;
    else { nx = me.x; ny = me.y; }
  }
  if (nx === me.x && ny === me.y) { finishGo(); return false; } // walked into a wall
  me.x = nx; me.y = ny;
  me.sit = me.go ? me.sit : false;
  const en = entries.get(S.youId);
  if (en) placePerson(en, nx, ny);
  paintA();
  return true;
}

export function send(msg) {
  if (!S.sock) return false;
  try { S.sock.send(JSON.stringify(msg), document.body); return true; } catch { return false; }
}

S.lastFrame = 0;
S.looping = false;
export function startLoop() {
  if (S.looping || S.hidden || !S.ready) return;
  S.looping = true;
  S.lastFrame = 0;
  requestAnimationFrame(loop);
}
/** A toast standing behind scenery gets a flat x-ray copy drawn over it. The copy is an overlay, so it never changes size. */
S.frameNo = 0;
S.occCache = null;
S.ghostLayer = null;
function occluders() {
  if (S.occCache) return S.occCache;
  S.occCache = [...root.querySelectorAll('.world > .bb')].filter((el) => {
    if (el.matches('.apron-tree,.hill,.rl,.hintb,.bench,.rib,.ch,.fsh')) return false;
    return parseFloat(el.style.width) >= 70 && parseFloat(el.style.height) >= 70;
  }).map((el) => ({ el, y: parseFloat(el.style.top) || 0 }));
  return S.occCache;
}
function xray() {
  S.ghostLayer = S.ghostLayer || root.querySelector('.ghosts');
  if (!S.ghostLayer) return;
  const occ = occluders();
  const rects = occ.map((o) => { const q = o.el.getBoundingClientRect(); const px = q.width * 0.14, py = q.height * 0.1; return { y: o.y, l: q.left + px, r: q.right - px, t: q.top + py, b: q.bottom }; });
  const reads = [];
  for (const en of entries.values()) {
    const q = en.el.querySelector('.bb')?.getBoundingClientRect();
    if (!q || !q.width) continue;
    const cx = q.left + q.width / 2, mid = q.top + q.height * 0.5;
    let hide = false;
    for (const r of rects) if (r.y > en.y + 8 && cx > r.l && cx < r.r && mid > r.t && mid < r.b) { hide = true; break; }
    reads.push([en, hide]);
  }
  for (const [en, hide] of reads) {
    if (hide && !en.ghost) {
      const tw = en.el.querySelector('.tw');
      if (!tw) continue;
      const g = document.createElement('div');
      g.className = 'ghost';
      g.style.width = `${tw.offsetWidth}px`; g.style.height = `${tw.offsetHeight}px`;
      g.appendChild(tw.cloneNode(true));
      S.ghostLayer.appendChild(g);
      en.ghost = g;
    } else if (!hide && en.ghost) { en.ghost.remove(); en.ghost = null; }
  }
}
/** Keep each x-ray copy on its toast. Runs every frame, but only for the few that are hidden. */
function ghostFollow() {
  if (!S.ghostLayer) return;
  const st = S.ghostLayer.getBoundingClientRect();
  const reads = [];
  for (const en of entries.values()) {
    if (!en.ghost) continue;
    const tw = en.el.querySelector('.tw');
    if (tw) reads.push([en, tw.getBoundingClientRect(), tw.offsetWidth]);
  }
  for (const [en, q, w] of reads) {
    if (!q.width || !w) continue;
    en.ghost.style.transform = `translate(${(q.left - st.left).toFixed(1)}px,${(q.top - st.top).toFixed(1)}px) scale(${(q.width / w).toFixed(4)})`;
  }
}

function loop(now) {
  if (S.hidden || !S.ready) { S.looping = false; return; }
  const dt = Math.min(0.05, (now - (S.lastFrame || now)) / 1000);
  S.lastFrame = now;
  const fm = camera.mode === 'follow' ? followMeasure() : null;
  if (role === 'play' && me.seen) {
    stepMe(dt);
    // In a crowd, phones send their position less often so the room can keep up.
    const total = S.lastSync?.total ?? 0;
    const sendMs = total > 100 ? 260 : total > 60 ? 180 : SEND_MS;
    if (now - me.lastSent > sendMs && (me.x !== me.sentX || me.y !== me.sentY)) {
      if (send({ t: 'move', x: Math.round(me.x), y: Math.round(me.y) })) { me.sentX = me.x; me.sentY = me.y; me.lastSent = now; }
    }
  }
  if (camera.mode === 'follow') { if (fm) followApply(fm, now, dt); }
  else if (camera.mode === 'frame') frameStep();
  if ((S.frameNo = (S.frameNo + 1) % 6) === 0) xray();
  // Measuring every tag costs layout, so it runs a few times a second rather than every frame.
  if (now - (S.tagsAt || 0) > 200) { S.tagsAt = now; spreadTags(); }
  ghostFollow();
  clockTick();
  requestAnimationFrame(loop);
}
