// The arena: a side-view strip under every game, so people waiting for the others can run, jump,
// punch and pick up items. The room owns the rules (src/arena.ts) and pushes everyone's place in a
// hidden #arena-state fragment. This script draws it, and moves your own toast ahead of the room
// the way the town does: the phone predicts, the room keeps the limits.

import { S } from './arena-state.js';
import { EMOJI, EMOTES, me, mount, people, role } from './arena-core.js';
import { fitText } from './arena-fit.js';
import { KEYMAP, punch, typing, useItem } from './arena-input.js';
import { loop, send } from './arena-play.js';
import { apply, drawToast, layout, loadRoom, parse } from './arena-room.js';

// Everything below runs only on a page that carries the #arena mount.
if (mount) {
  if (window.ToastRig) window.ToastRig.load('/town/toast-rig.json');

  const css = document.createElement('style');
  css.textContent = `
    #arena{position:fixed;left:0;right:0;bottom:0;z-index:40;pointer-events:none;user-select:none;-webkit-user-select:none;touch-action:none}
    #arena[hidden]{display:none}
    .rk-floor .sfx{position:absolute;left:50%;top:-30px;transform:translateX(-50%);font:700 22px Redaction,Georgia,serif;color:var(--parchment-glow,#FFF3C4);text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414);animation:arem .9s ease-out forwards;pointer-events:none;z-index:9}
    #arena .chip,.rk-floor .chip{position:absolute;bottom:130px;transform:translateX(-50%);padding:2px 10px;border-radius:10px;background:var(--parchment-glow,#FFF3C4);color:var(--wood-ink-deep,#3B2414);font:700 14px Redaction,Georgia,serif;border:2px solid var(--toast-wood-edge,#3E2414);z-index:5;pointer-events:none}
    .rk-floor .pl{position:absolute;height:16px;border-radius:6px;background:linear-gradient(180deg,#B07A45,#7B4F2B);border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 2px 0 rgba(255,255,255,.22),0 6px 0 rgba(0,0,0,.28)}
    .rk-floor .sp{position:absolute;width:44px;height:44px;margin-left:-22px;display:grid;place-items:center;text-align:center;border-radius:50%;background:radial-gradient(circle,rgb(255 240 170 / .9),rgb(255 200 80 / .35) 55%,rgb(255 200 80 / 0) 72%);transition:opacity .25s,transform .25s;animation:arbob 1.1s ease-in-out infinite;filter:drop-shadow(0 6px 3px rgb(40 20 8 / .45))}
    .rk-floor .sp.off{opacity:0;transform:scale(.3)}
    @keyframes arbob{50%{translate:0 -6px}}
    .rk-floor .ap{position:absolute;left:0;bottom:0;width:92px;margin-left:-46px;will-change:transform}
    .rk-floor .ap .fl{position:relative;transform:scaleX(calc(var(--f,1) * -1));transform-origin:50% 100%;transition:transform .12s}
    .rk-floor .ap .fl{scale:.82;transform-origin:50% 100%}
    .rk-floor .ap .sh{position:absolute;left:50%;bottom:-6px;width:56px;height:12px;margin-left:-28px;border-radius:50%;background:rgba(0,0,0,.35)}
    .rk-floor .ap .nt{position:absolute;left:50%;transform:translateX(-50%);top:-24px;white-space:nowrap;font:400 15px Redaction,Georgia,serif;padding:0 8px;border-radius:9px;background:var(--toast-wood-edge,#3E2414);color:var(--plaque-text,#FBEFD2);border:2px solid var(--brass,#D9B25C);transition:opacity .2s,transform .2s}
    .rk-floor .ap.me .nt{background:linear-gradient(var(--gold,#F6D36B),var(--brass-deep,#D9A83A));color:var(--wood-ink-deep,#3B2414)}
    .rk-floor .ap.tight:not(.me) .nt{opacity:0;transform:translateX(-50%) scale(.85)}
    .rk-floor.crowded .ap:not(.me) .nt{opacity:.72}
    .rk-floor.crowded .ap.tight .nt{opacity:0}
    .rk-floor .ap .it{position:absolute;left:50%;top:-56px;margin-left:-16px;width:32px;height:32px;animation:arbob 1s ease-in-out infinite}
    .rk-floor .ap .it img{width:32px;height:32px;object-fit:contain;display:block}
    #arena .pad button .pad-item{width:26px;height:26px;object-fit:contain;display:block}
    #arena .pad button .pad-empty{opacity:.7}
    .rk-floor .ap .em{position:absolute;left:50%;top:-34px;margin-left:-22px;font-size:40px;pointer-events:none;animation:arem 1.4s ease-out forwards;z-index:4}
    @keyframes arem{0%{opacity:0;transform:translateY(8px) scale(.4)}15%{opacity:1;transform:scale(1.2)}30%{transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-46px)}}
    .rk-floor .ap .fx{position:absolute;left:50%;top:-10px;margin-left:-20px;font-size:34px;pointer-events:none;animation:arpop .6s ease-out forwards}
    @keyframes arpop{from{opacity:1;transform:scale(.5)}to{opacity:0;transform:translateY(-30px) scale(1.4)}}
    .rk-floor .ap .tw .lg{transition:none}
    #arena .pad{position:absolute;bottom:20px;display:none;gap:10px;z-index:3}
    #arena .pad.l{left:10px}#arena .pad.r{right:10px}
    #arena .pad button{width:52px;height:52px;border-radius:50%;border:3px solid var(--toast-wood-edge,#3E2414);background:radial-gradient(circle at 40% 35%,var(--butter-light,#FFE7A0),var(--brass,#D9B25C) 70%);color:var(--wood-ink-deep,#3B2414);font:400 22px Redaction,Georgia,serif;box-shadow:0 4px 0 var(--toast-wood-edge,#3E2414);touch-action:none}
    #arena .pad button{position:relative}
    #arena .pad button::after{content:attr(data-l);position:absolute;left:50%;bottom:-17px;transform:translateX(-50%);font:700 11px Redaction,Georgia,serif;letter-spacing:.03em;color:var(--plaque-text,#FBEFD2);text-shadow:0 1px 0 var(--toast-wood-edge,#3E2414),0 0 3px var(--toast-wood-edge,#3E2414);white-space:nowrap;pointer-events:none}
    #arena .pad button.empty{opacity:.7}
    #arena .pad button.on{transform:translateY(3px);box-shadow:0 1px 0 var(--toast-wood-edge,#3E2414)}
    #arena .pad button.red{background:radial-gradient(circle at 40% 35%,#F59A86,var(--btn-red,#D9534F) 70%);color:#fff}
    #arena .pad button.grn{background:radial-gradient(circle at 40% 35%,#B7E394,var(--btn-green,#5BAA4A) 70%);color:#fff}
    #arena .hint{position:absolute;left:14px;top:8px;font:400 14px Redaction,Georgia,serif;color:#E7CFA0;opacity:.85;z-index:2}
    @media (pointer:coarse), (any-pointer:coarse){#arena .pad{display:flex}#arena .hint{display:none}}
  `;
  document.head.appendChild(css);

  mount.innerHTML = (role === 'play' ? `<div class="pad l"><button data-k="left" data-l="Left" aria-label="Left">◀</button><button data-k="right" data-l="Right" aria-label="Right">▶</button></div>
       <div class="pad r"><button class="grn" data-k="up" data-l="Jump" aria-label="Jump">⤒</button><button class="red" data-k="punch" data-l="Punch" aria-label="Punch">👊</button><button data-k="use" data-l="Use" aria-label="Use item">🌶️</button><button data-k="emote" data-l="Wave" aria-label="Emote">👋</button></div>` : '')
    + `<div class="hint">A D or ← → run · W ↑ space jump · S drop · F punch · E item or station · H wave · C cheer · V hop</div>`;
  document.body.dataset.role = role === 'play' ? 'play' : 'host';
  loadRoom(S.ROOM_ID);
  window.addEventListener('resize', layout);

  window.addEventListener('keydown', (e) => {
    if (!S.on || role !== 'play' || typing() || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = KEYMAP[e.key];
    if (k) { me.keys.add(k); e.preventDefault(); return; }
    if (e.repeat) return;
    const em = { h: 'wave', H: 'wave', c: 'cheer', C: 'cheer', v: 'hop', V: 'hop' }[e.key];
    if (em) { send({ t: 'emote', kind: em }); e.preventDefault(); return; }
    if (e.key === 'f' || e.key === 'F' || e.key === 'j' || e.key === 'J') { punch(); e.preventDefault(); }
    else if (e.key === 'e' || e.key === 'E' || e.key === 'k' || e.key === 'K') { useItem(); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.key]; if (k) me.keys.delete(k); });
  window.addEventListener('blur', () => me.keys.clear());

  for (const b of mount.querySelectorAll('.pad button')) {
    const k = b.dataset.k;
    const down = (ev) => {
      ev.preventDefault();
      b.classList.add('on');
      if (k === 'punch') punch(); else if (k === 'use') useItem(); else if (k === 'emote') { const i = Number(b.dataset.i || 0); send({ t: 'emote', kind: EMOTES[i] }); b.dataset.i = (i + 1) % EMOTES.length; b.textContent = EMOJI[EMOTES[(i + 1) % EMOTES.length]]; } else me.keys.add(k);
    };
    const up = () => { b.classList.remove('on'); if (k !== 'punch' && k !== 'use' && k !== 'emote') me.keys.delete(k); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  }

  // A button that folds away while held never reports its release, so let go of everything then.
  let owed = false;
  // The host panel is redrawn on every change in the room, so remember whether its extras are open.
  let moreOpen = false;
  document.addEventListener('toggle', (e) => { if (e.target.id === 'host-more' && e.target.isConnected) moreOpen = e.target.open; }, true);
  document.addEventListener('htmx:oobAfterSwap', () => { const more = document.getElementById('host-more'); if (more) more.open = moreOpen; });
  document.addEventListener('htmx:oobAfterSwap', () => {
    const now = !!document.querySelector('#stage[data-owes]');
    if (now && !owed && role === 'play') {
      me.keys.clear();
      for (const b of mount.querySelectorAll('.pad button.on')) b.classList.remove('on');
    }
    owed = now;
  });

  // Full screen board: the host can fill the whole screen with the board, for a big room or a projector.
  if (role !== 'play') {
    const fs = document.createElement('button');
    fs.type = 'button'; fs.className = 'fsbtn'; fs.hidden = true;
    fs.setAttribute('aria-pressed', 'false'); fs.title = 'Full screen board (F11 or Esc to leave)';
    fs.innerHTML = '<span aria-hidden="true">&#x26F6;</span> Full screen';
    document.body.appendChild(fs);
    const setFull = (on2) => {
      document.body.classList.toggle('board-full', on2);
      fs.setAttribute('aria-pressed', String(on2));
      fs.lastChild.textContent = on2 ? ' Exit' : ' Full screen';
      if (on2 && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      if (!on2 && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      requestAnimationFrame(() => requestAnimationFrame(fitText));
    };
    S.closeBoardFull = () => { if (document.body.classList.contains('board-full')) setFull(false); };
    fs.addEventListener('click', () => setFull(!document.body.classList.contains('board-full')));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('board-full')) setFull(false); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('board-full')) setFull(false);
    });
    new MutationObserver(() => { fs.hidden = !document.body.classList.contains('has-arena'); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.fonts?.ready) document.fonts.ready.then(() => requestAnimationFrame(fitText));
  window.addEventListener('resize', () => requestAnimationFrame(fitText));

  // ---------------------------------------------------------------- start
  const seenNode = (n) => (n.nodeType === 1 ? (n.id === 'arena-state' ? n : n.querySelector?.('#arena-state')) : null);
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) {
      const el = seenNode(n);
      if (el) apply(parse(el));
    }
    // Always re-check the host board after a swap: the arena state may have arrived in the
    // same batch as the stage, and fitText needs `on` to be true before it measures.
    requestAnimationFrame(fitText);
  }).observe(document.body, { childList: true, subtree: true });
  const first = document.getElementById('arena-state');
  if (first) apply(parse(first));

  (window.Town ? window.Town.ready : Promise.resolve(null)).then((t) => {
    if (t) { S.toastFn = t.toast; S.toastForFn = t.toastFor || null; }
    // Toasts drawn before the art metadata arrived get their sprites now.
    for (const [id, e] of people) {
      const fl = e.el.querySelector('.fl');
      const fresh = drawToast(e.a, 92);
      if (fresh && !fl.firstChild) fl.appendChild(fresh);
    }
  });
  requestAnimationFrame(loop);
}
