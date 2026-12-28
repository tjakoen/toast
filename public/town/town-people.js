// The toasts in town: create, dress, place and walk them, and the vote circles under the buildings.

import { S } from './town-state.js';
import { seasonHat, toastParts } from './town-avatars.js';
import { EMOJI, entries, labelEls, me, ringEls, role, ui } from './town-core.js';
import { cameraReset } from './town-view.js';

// ---------------------------------------------------------------- people

function makePerson(d) {
  const x = Number(d.x), y = Number(d.y);
  const wrap = document.createElement('div');
  wrap.className = 'mv pm idle spawn-in';
  // cssText replaces the whole style attribute, so visibility belongs inside it: setting it
  // first and then writing cssText revealed the empty avatar while its art was still decoding.
  wrap.style.cssText = `left:${x}px;top:${y}px;visibility:hidden`;
  wrap.innerHTML = '<div class="fsh" style="left:-27px;top:-12px;width:54px;height:24px"></div><div class="yr" hidden></div>'
    + `<div class="bb ch" style="left:0;top:0;width:${S.meta.cw}px;height:60px;--lift:0px"><div class="flip"><div class="fl"></div></div><span class="nt"></span></div>`;
  S.people.appendChild(wrap);
  setTimeout(() => wrap.classList.remove('spawn-in'), 600);
  return { el: wrap, x, y, face: 1, walkTimer: 0, emoAt: 0, sig: '', name: '' };
}

function dress(en, d) {
  const sig = `${d.a}|${S.season}|${d.n}|${d.id === S.youId}`;
  if (en.sig === sig) return;
  en.sig = sig;
  const seq = (en.dressSeq || 0) + 1;
  en.dressSeq = seq;
  const { html, H } = toastParts(d.a, S.meta.cw, seasonHat());
  const bb = en.el.querySelector('.bb');
  bb.style.height = `${H.toFixed(0)}px`;
  const fl = en.el.querySelector('.fl');
  // Hide the old avatar only while the replacement art decodes, so a seasonal hat swap never
  // shows a half-loaded toast. Only the latest dress call may reveal it again.
  en.el.style.visibility = 'hidden';
  fl.innerHTML = html;
  Promise.all([...fl.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve())))
    .then(() => { if (en.dressSeq === seq) en.el.style.visibility = ''; });
  const mine = d.id === S.youId;
  en.el.classList.toggle('me', mine);
  en.el.querySelector('.yr').hidden = !mine;
  en.el.querySelector('.nt').textContent = mine ? `You · ${d.n}` : d.n;
}

function bubble(en, kind) {
  const b = document.createElement('span');
  b.className = 'emo';
  b.textContent = EMOJI[kind] || '✨';
  en.el.querySelector('.bb').appendChild(b);
  setTimeout(() => b.remove(), 2300);
  if (kind === 'sit' && en !== entries.get(S.youId)) en.el.classList.add('sitting'); // others sit until they next move
  if (kind === 'hop' || kind === 'cheer') {
    en.el.classList.add('hopping');
    setTimeout(() => en.el.classList.remove('hopping'), 1200);
  }
}

/** Stop walking on the end of a step, when the legs are at rest, so they never snap. */
function stopWalk(en) {
  const el = en.el, leg = el.querySelector('.lg.L');
  const rest = () => { clearTimeout(en.restTimer); el.classList.remove('walk', 'stopping'); el.classList.add('idle'); };
  if (!leg || !el.classList.contains('walk')) { rest(); return; }
  el.classList.add('stopping');
  el.classList.remove('walk');
  leg.addEventListener('animationiteration', () => { if (el.classList.contains('stopping')) rest(); }, { once: true });
  clearTimeout(en.restTimer);
  en.restTimer = setTimeout(() => { if (el.classList.contains('stopping')) rest(); }, 900);
}

export function placePerson(en, x, y) {
  const dx = x - en.x;
  if (Math.abs(dx) > 1.5) {
    en.face = dx > 0 ? 1 : -1;
    en.el.style.setProperty('--f', String(en.face));
  }
  if (x !== en.x || y !== en.y) {
    en.x = x; en.y = y;
    en.el.classList.remove('sitting');
    en.el.style.left = `${x}px`;
    en.el.style.top = `${y}px`;
    en.el.classList.add('walk');
    en.el.classList.remove('idle');
    clearTimeout(en.walkTimer);
    en.el.classList.remove('stopping');
    en.walkTimer = setTimeout(() => stopWalk(en), 280);
  }
}

export function syncPeople(list, serverNow) {
  const seen = new Set();
  const hadMe = me.seen;
  for (const d of list) {
    seen.add(d.id);
    let en = entries.get(d.id);
    if (!en) { en = makePerson(d); entries.set(d.id, en); }
    dress(en, d);
    en.el.classList.toggle('off', d.on === '0');
    const mine = d.id === S.youId;
    const x = Number(d.x), y = Number(d.y);
    if (mine && role === 'play') {
      // My own toast is drawn from my predicted position. Adopt the room's only when it moved me
      // somewhere I did not walk (a jump to a building, or a rejected step).
      if (!me.seen || Math.hypot(x - me.x, y - me.y) > 220) { me.x = x; me.y = y; placePerson(en, x, y); }
      // I move myself every frame, so the CSS glide that smooths other people only makes my own toast trail its target.
      en.el.style.transition = 'none';
      me.seen = true;
    } else placePerson(en, x, y);
    if (d.et && Number(d.et) !== en.emoAt) {
      const fresh = serverNow - Number(d.et) < 2500;
      en.emoAt = Number(d.et);
      if (fresh && S.ready) bubble(en, d.e);
    }
  }
  for (const [id, en] of entries) {
    if (seen.has(id)) continue;
    entries.delete(id);
    en.el.style.opacity = '0';
    setTimeout(() => en.el.remove(), 300);
  }
  if (!entries.has(S.youId)) me.seen = false;
  if (role === 'play' && me.seen && !hadMe) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // so the arrow keys walk, not type
    if (S.ready) cameraReset();
    setTimeout(() => ui.firstHelp?.(), 2800); // after the swoop-in, not under the loader
  }
}

// ---------------------------------------------------------------- circles

export function syncRings(countMap) {
  for (const r of S.meta.rings) {
    const n = countMap.get(r.game) || 0;
    const playable = S.meta.playable.includes(r.game);
    const ring = ringEls.get(r.game), label = labelEls.get(r.game);
    const on = playable && n > 0, lead = playable && r.game === S.leadGame && n > 0;
    ring.classList.toggle('on', on);
    ring.classList.toggle('lead', lead);
    label.classList.toggle('on', on);
    label.classList.toggle('lead', lead);
    if (playable) {
      const badge = label.querySelector('.rn');
      if (badge && badge.textContent !== String(n)) {
        badge.textContent = String(n);
        label.classList.remove('pop'); void label.offsetWidth; label.classList.add('pop');
        window.Sfx?.play('pop');
      }
    }
  }
}
