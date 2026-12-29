// The live Toast Town. The room decides everything (who stands where, who leads, when the vote
// closes); this script draws what the room sends in the hidden #town-state fragment and sends what
// the player does. The only state it keeps is presentation: the camera, a phone's own predicted
// position, and the last emote each toast played. Nothing it holds is a game rule.
//
// Pages carry <div id="town" data-role="host|play" hidden> and load this file. The painted scene is
// one static file (town-scene.html), cached by the browser, and drawn inside a shadow root so the
// town's styles cannot touch the page and the page's cannot touch the town.

import { S } from './town-state.js';
import { hatForSeason, previewToast } from './town-avatars.js';
import { camera, labelEls, me, mount, query, ringEls, root } from './town-core.js';
import { buildHud } from './town-hud.js';
import { apply, parse } from './town-sync.js';
import { cameraReset, fit } from './town-view.js';
import { startLoop } from './town-walk.js';

// ---------------------------------------------------------------- cache

const SNAP = () => `toast:town:${query.get('code') || ''}`;
S.snapTimer = 0;
export function saveSnapshot(s) {
  if (!s.room || S.snapTimer) return;
  S.snapTimer = setTimeout(() => {
    S.snapTimer = 0;
    try {
      localStorage.setItem(SNAP(), JSON.stringify({ at: Date.now(), s: { ...s, counts: [...s.counts] } }));
    } catch { /* storage full or blocked: the town still works */ }
  }, 1500);
}
function paintSnapshot() {
  try {
    const raw = localStorage.getItem(SNAP());
    if (!raw) return;
    const { at, s } = JSON.parse(raw);
    if (Date.now() - at > 10 * 60 * 1000 || s.phase !== 'town') return;
    s.counts = new Map(s.counts);
    s.people = s.people.map((p) => ({ ...p, on: '0' })); // shown faded until the room confirms who is here
    apply(s, true);
  } catch { /* a bad cache is ignored */ }
}

// ---------------------------------------------------------------- boot

function darkSync() {
  const scheme = document.documentElement.dataset.colorScheme;
  const dark = scheme ? scheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  mount.toggleAttribute('data-dark', dark);
}

async function boot() {
  const res = await fetch('/town/town-scene');
  root.innerHTML = await res.text();
  S.meta = JSON.parse(root.getElementById('town-meta').textContent);
  // The toast picker only needs the scene's data, so it does not wait for the art.
  window.Town.resolve({ toast: previewToast, toastFor: (avatar, w, theme) => previewToast(avatar, w, hatForSeason(theme === 'oven' ? '' : theme)), bases: Object.keys(S.meta.chars), hats: S.meta.pickHats ?? Object.keys(S.meta.hats), hatBases: Object.keys(S.meta.chars).filter((b) => S.meta.chars[b].crownX !== undefined), meta: S.meta });
  S.stage = root.querySelector('.stage');
  S.cam = root.querySelector('.cam');
  // Scenery the camera cannot see stops animating: style work is most of a frame on a slow phone.
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.classList.toggle('unseen', !e.isIntersecting);
    }, { rootMargin: '120px' });
    for (const el of root.querySelectorAll('.world .bb:not(.rl), .world .puff, .leaves i')) seen.observe(el);
  }
  const tickTownClock = () => {
    const hour = root.querySelector('.townclock .ch.hour');
    const minute = root.querySelector('.townclock .ch.minute');
    if (!(hour instanceof HTMLElement) || !(minute instanceof HTMLElement)) return;
    const d = new Date();
    const mins = d.getMinutes() + d.getSeconds() / 60;
    const hrs = (d.getHours() % 12) + mins / 60;
    hour.style.transform = `translateX(-50%) rotate(${hrs * 30}deg)`;
    minute.style.transform = `translateX(-50%) rotate(${mins * 6}deg)`;
  };
  tickTownClock();
  setInterval(tickTownClock, 15000);
  S.people = root.getElementById('people');
  for (const r of S.meta.rings) {
    ringEls.set(r.game, root.querySelector(`.ring[data-g="${r.game}"]`));
    labelEls.set(r.game, root.querySelector(`.rl[data-g="${r.game}"]`));
  }
  if (query.has('blocks')) {
    const world = root.querySelector('.world');
    for (const [x1, y1, x2, y2] of S.meta.blocks) {
      const d = document.createElement('div');
      d.className = 'dbg';
      d.style.cssText = `left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${y2 - y1}px`;
      world.insertBefore(d, S.people);
    }
  }
  buildHud();
  darkSync();
  new MutationObserver(darkSync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-scheme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', darkSync);

  // Preload the whole scene, including every hidden seasonal layer, every CSS strip background
  // and the seasonal hats, then let the loader clear only when they are decoded. Switching theme
  // or a player joining then never paints an image that is still arriving, which is what made
  // the town flash and pop. The timeout only guards a very slow connection.
  const sceneImgs = [...root.querySelectorAll('img')];
  const fill = root.querySelector('.loader .fill');
  let done = 0;
  const urls = new Set();
  const addUrl = (raw) => {
    if (!raw || raw.startsWith('data:') || raw.startsWith('#')) return;
    try { urls.add(new URL(raw, location.href).href); } catch { /* ignore */ }
  };
  for (const el of root.querySelectorAll('[style*="background-image"]')) {
    for (const m of (el.getAttribute('style') || '').matchAll(/url\((["']?)([^"')]+)\1\)/g)) addUrl(m[2]);
  }
  const cssText = [...root.querySelectorAll('style')].map((el) => el.textContent || '').join('\n');
  for (const m of cssText.matchAll(/url\((["']?)([^"')]+)\1\)/g)) addUrl(m[2]);
  for (const hat of Object.keys(S.meta.hats)) addUrl(S.meta.hatUrl.replace('{hat}', hat));
  const assetWaits = [...urls].map((src) => new Promise((resolve) => {
    const im = new Image();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      done++;
      fill.style.width = `${Math.min(100, (done / Math.max(1, sceneImgs.length + urls.size)) * 100)}%`;
      resolve();
    };
    im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(finish, finish); };
    im.onerror = finish;
    im.src = src;
    if (im.complete && im.naturalWidth) finish();
  }));
  const sceneWaits = sceneImgs.map((im) => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => {
    done++;
    fill.style.width = `${Math.min(100, (done / Math.max(1, sceneImgs.length + urls.size)) * 100)}%`;
  }));
  await Promise.race([Promise.all([...sceneWaits, ...assetWaits]), new Promise((resolve) => setTimeout(resolve, 8000))]);
  S.stage.classList.add('ready');
  root.querySelector('.loader').classList.add('done');
  S.ready = true;
  if (S.lastSync) apply(S.lastSync, false); else paintSnapshot();
  if (!S.hidden) { cameraReset(); startLoop(); }
}

// Everything below runs only on a page that carries the #town mount.
if (mount) {
  S.resolveTown = undefined;
  window.Town = { ready: new Promise((r) => { S.resolveTown = r; }), resolve: (api) => { Object.assign(window.Town, api); S.resolveTown(api); } };

  // The room's fragment arrives by htmx out-of-band swap; read it as it lands.
  const seenNode = (n) => (n.nodeType === 1 && (n.id === 'town-state' ? n : n.querySelector?.('#town-state'))) || null;
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) {
      const el = seenNode(n);
      if (!el) continue;
      const s = parse(el);
      if (S.ready) apply(s, false); else S.lastSync = s;
    }
  }).observe(document.body, { childList: true, subtree: true });
  document.body.addEventListener('htmx:wsOpen', (e) => {
    S.sock = (e.detail && e.detail.socketWrapper) || null;
    // Cover the page with the town (and its loader) the moment the room connects, so the panels never flash.
    if (S.hidden && !S.ready && !S.shownEarly) { S.shownEarly = true; S.hidden = false; mount.hidden = false; document.body.classList.add('in-town'); }
  });
  document.body.addEventListener('htmx:wsClose', () => { S.sock = null; me.seen = false; });
  window.addEventListener('resize', () => { if (S.ready && !S.hidden) { if (camera.mode === 'fit') fit(); else if (camera.mode === 'frame') { fit(); camera.mode = 'frame'; } } });
  window.addEventListener('orientationchange', () => setTimeout(() => { if (S.ready && !S.hidden && camera.mode === 'fit') fit(); }, 200));

  boot().catch((e) => {
    console.error('Toast Town failed to load', e);
    root.innerHTML = '<div style="position:absolute;inset:0;display:grid;place-content:center;gap:14px;padding:24px;text-align:center;background:var(--leaf,#8EB656);color:var(--plaque-text,#FBEFD2);font:400 20px/1.3 Redaction,Georgia,serif"><p>The town did not load.</p><button type="button" style="font:inherit;padding:10px 18px;border-radius:12px;border:2px solid var(--toast-wood-edge,#3E2414);background:var(--gold-soft,#F3D27A);color:var(--wood-ink-deep,#3B2414);cursor:pointer">Try again</button></div>';
    const retry = root.querySelector('button');
    if (retry) retry.addEventListener('click', () => location.reload());
  });
}
