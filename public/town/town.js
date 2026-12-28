// The live Toast Town. The room decides everything (who stands where, who leads, when the vote
// closes); this script draws what the room sends in the hidden #town-state fragment and sends what
// the player does. The only state it keeps is presentation: the camera, a phone's own predicted
// position, and the last emote each toast played. Nothing it holds is a game rule.
//
// Pages carry <div id="town" data-role="host|play" hidden> and load this file. The painted scene is
// one static file (town-scene.html), cached by the browser, and drawn inside a shadow root so the
// town's styles cannot touch the page and the page's cannot touch the town.

(() => {
  const mount = document.getElementById('town');
  if (!mount) return;
  const role = mount.dataset.role === 'play' ? 'play' : 'host';
  const root = mount.attachShadow({ mode: 'open' });
  const query = new URLSearchParams(location.search);

  const SPEED = 330; // world units per second
  const DEPTH_FIX = 1.25; // the ground is tilted, so walking "up" the screen is foreshortened
  const SEND_MS = 90;
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EMOJI = { wave: '👋', hop: '🦘', cheer: '🎉', sit: '😌' };

  const HUD_CSS = `
    .hud,.ui{position:absolute;z-index:6;color:var(--plaque-text,#FBEFD2);font-family:Redaction,'Times New Roman',Georgia,serif}
    .plq{border:22px solid transparent;border-image:url(/art/plaque-brass.webp) 40 46 fill / 22px 24px stretch;padding:0 4px;display:flex;align-items:center}
    .plq.s{border-width:12px;border-image-width:12px 14px;padding:0 6px}
    .hud .tit{font:400 30px 'Redaction 70',Redaction,serif;color:var(--toast-glow,#F3D27A);text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414)}
    .gold{color:var(--toast-glow,#F3D27A)}
    .hud.clock{right:14px;top:10px}
    .hud.lead{left:50%;top:10px;transform:translateX(-50%);transition:transform .3s}
    @media (max-width:900px){:host([data-role="host"]) .hud.lead{top:58px}}
    .hud.lead.flash{animation:leadflash .6s ease-out}
    @keyframes leadflash{40%{transform:translateX(-50%) scale(1.12)}}
    .clock .t{display:inline-block;min-width:2.4ch;text-align:center}
    .clock.urgent .t{color:#FF9A8A;animation:tick 1s ease-in-out infinite}
    @keyframes tick{50%{transform:scale(1.2)}}
    .ui.top{left:12px;right:12px;top:max(14px,env(safe-area-inset-top));display:flex;gap:8px;align-items:flex-start}
    .mini{width:110px;height:70px;padding:0;cursor:pointer;border:3px solid var(--toast-wood-edge,#3E2414);border-radius:10px;box-shadow:inset 0 0 0 2px var(--toast-trim,#D9B25C),0 3px 0 var(--toast-wood-edge,#3E2414);overflow:hidden;background:#8EB656;position:relative;flex:none}
    .mini img{width:104px;height:64px;object-fit:cover;display:block}
    .mini i{position:absolute;width:9px;height:9px;margin:-5px 0 0 -5px;border-radius:50%;background:#FFE08A;border:2px solid var(--toast-wood-edge,#3E2414);animation:dotp 1s ease-in-out infinite alternate}
    @keyframes dotp{to{transform:scale(1.4)}}
    .ui.strip{left:12px;right:12px;top:calc(max(14px,env(safe-area-inset-top)) + 82px)}
    .shade{position:absolute;left:0;right:0;bottom:0;height:290px;background:linear-gradient(180deg,rgba(62,36,20,0),rgba(62,36,20,.5) 45%);z-index:5;pointer-events:none}
    .joy{left:16px;bottom:calc(86px + env(safe-area-inset-bottom));width:150px;height:150px;touch-action:none}
    .joy img{width:150px;height:150px;display:block;pointer-events:none}
    .joy svg{position:absolute;inset:0;pointer-events:none}
    .knob{position:absolute;left:47px;top:47px;width:56px;height:56px;border-radius:28px;background:radial-gradient(circle at 40% 35%,#FFE7A0,var(--toast-trim,#D9B25C) 70%);border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:0 4px 0 var(--toast-wood-edge,#3E2414);pointer-events:none}
    .btns{right:18px;bottom:calc(92px + env(safe-area-inset-bottom));width:178px;height:150px}
    .btn{position:absolute;border-radius:999px;border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 -5px 0 rgba(0,0,0,.25),inset 0 3px 0 rgba(255,255,255,.35),0 4px 0 var(--toast-wood-edge,#3E2414);color:#fff;font:400 13px/1.05 Redaction,serif;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation;transition:transform .08s}
    .btn:active,.btn.down{transform:translateY(4px);box-shadow:inset 0 -3px 0 rgba(0,0,0,.25),inset 0 3px 0 rgba(255,255,255,.35),0 0 0 var(--toast-wood-edge,#3E2414)}
    .btn b{font:400 24px/1 Redaction,serif}
    .btn.a{right:0;top:20px;width:100px;height:100px;background:var(--toast-matcha,#5BAA4A);font-size:15px}
    .btn.b{left:0;top:0;width:64px;height:64px;background:var(--toast-jam,#D9534F)}
    .btn.y{left:8px;bottom:0;width:64px;height:64px;background:#E8B93A;color:var(--wood-ink-deep,#3B2414)}
    .btn.b b,.btn.y b{font-size:19px}
    .me,.gear{background-color:transparent;width:64px;height:70px;flex:none;flex-direction:column;justify-content:center;gap:2px;padding:0 4px;font:400 14px/1.05 Redaction,serif;color:var(--plaque-text,#FBEFD2);cursor:pointer;text-align:center}
    .me .gold,.gear .gold{font-size:20px}
    .gear{width:48px;font-size:12px}
    .setrow{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0;padding:6px 8px 6px 14px;border-radius:12px;border:2px solid var(--toast-wood-edge,#3E2414);background:#FFF6DE;color:var(--wood-ink-deep,#3B2414);font:400 18px Redaction,serif}
    .setrow select{font:inherit;padding:7px 9px;border-radius:10px;border:2px solid var(--toast-wood-edge,#3E2414);background:#F7E7C4;color:var(--wood-ink-deep,#3B2414);cursor:pointer}
    /* The modal: the same cream card, wood border, gold ring and round close button as every other panel (public/styles/modal.css). */
    .sheet{position:absolute;inset:0;z-index:20;background:rgba(40,24,12,.6);display:flex;align-items:center;justify-content:center;padding:16px;animation:fadein .2s}
    .sheet[hidden]{display:none}
    .sheet .card{position:relative;width:min(400px,100%);max-height:84%;overflow:auto;background:#F7E7C4;color:var(--wood-ink-deep,#3B2414);border:4px solid var(--toast-wood-edge,#3E2414);border-radius:20px;box-shadow:inset 0 0 0 3px var(--toast-trim,#D9B25C),0 10px 30px rgba(0,0,0,.45);padding:18px 18px 16px;font-family:Redaction,serif;animation:rise .25s ease-out}
    .card .x{position:absolute;right:10px;top:10px;width:34px;height:34px;border-radius:50%;border:2px solid var(--toast-wood-edge,#3E2414);background:var(--toast-trim,#D9B25C);color:var(--wood-ink-deep,#3B2414);font:400 22px/1 Redaction,serif;cursor:pointer;padding:0}
    .card .sub{margin:-6px 0 10px;font-size:14px;color:var(--wood-mid,#7E5232)}
    .how{list-style:none;margin:0 0 6px;padding:0;font-size:16px;line-height:1.3}
    .how li{margin:7px 0}
    .how b{display:block;font:400 17px 'Redaction 70',Redaction,serif;color:var(--wood-mid,#7E5232)}
    .card h3{margin:0 40px 10px 0;font:400 24px 'Redaction 70',Redaction,serif}
    .card .row{display:flex;width:100%;align-items:center;justify-content:space-between;gap:10px;margin:6px 0;padding:11px 14px;border-radius:12px;border:2px solid var(--toast-wood-edge,#3E2414);background:#FFF6DE;font:400 18px Redaction,serif;color:var(--wood-ink-deep,#3B2414);cursor:pointer;text-align:left}
    .card .row[disabled]{opacity:.5;cursor:default}
    .card .row small{color:var(--wood-mid,#7E5232);font-size:13px}
    @keyframes fadein{from{opacity:0}}
    @keyframes rise{from{transform:translateY(20px) scale(.97);opacity:0}}
    .banner{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:9;text-align:center;pointer-events:none;animation:bannerin 1.7s ease-out forwards}
    .banner .big{font:400 54px 'Redaction 70',Redaction,serif;color:var(--toast-glow,#F3D27A);text-shadow:0 4px 0 var(--toast-wood-edge,#3E2414),0 0 24px rgba(0,0,0,.4);white-space:nowrap}
    .banner .sub{font:400 22px Redaction,serif;color:var(--plaque-text,#FBEFD2);text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414);margin-top:4px}
    @keyframes bannerin{0%{transform:translate(-50%,-30%) scale(.4);opacity:0}18%{transform:translate(-50%,-50%) scale(1.1);opacity:1}28%{transform:translate(-50%,-50%) scale(1)}85%{opacity:1}100%{transform:translate(-50%,-62%) scale(1);opacity:0}}
    .stage.dim .cam{filter:saturate(.9) brightness(.92)}
    @media (min-width:700px){.ui.strip{left:50%;right:auto;width:420px;transform:translateX(-50%)}}
    @media (prefers-reduced-motion:reduce){.banner{animation:none}.mini i,.clock.urgent .t{animation:none}}
  `;

  let meta = null;
  let stage = null;
  let cam = null;
  let people = null;
  let ready = false;
  let sock = null;
  let lastSync = null;
  let serverOffset = 0;
  let season = '';
  let youId = '';
  let phase = '';
  let hidden = true;
  let shownEarly = false;
  let leadGame = '';
  const entries = new Map();
  const ringEls = new Map();
  const labelEls = new Map();
  const counts = new Map();
  const me = { x: 0, y: 0, moved: false, face: 1, seen: false, joyX: 0, joyY: 0, keys: new Set(), go: null, lastSent: 0, sentX: -1, sentY: -1 };
  const camera = { x: 0, y: 0, z: 0.5, fitted: false, intro: 0, mode: 'fit' };
  const ui = {};

  // ---------------------------------------------------------------- avatars

  function toastParts(avatar, w, hatOverride) {
    const [rawBase, rawHat] = String(avatar).split('.');
    const base = meta.chars[rawBase] ? rawBase : 'toast-butter';
    const m = meta.chars[base];
    const s = w / m.w;
    const bh = (m.cut + 4) * s, lt = m.legTop * s, H = (m.legTop + m.legH) * s;
    const url = (side) => meta.legUrl.replace('{base}', base).replace('{side}', side);
    let html = `<div class="tw" style="width:${w}px;height:${H.toFixed(1)}px">`
      + `<img class="lg L" src="${url('L')}" alt="" style="top:${lt.toFixed(1)}px;transform-origin:${(m.hipL * s).toFixed(1)}px 0">`
      + `<img class="lg R" src="${url('R')}" alt="" style="top:${lt.toFixed(1)}px;transform-origin:${(m.hipR * s).toFixed(1)}px 0">`
      + `<img class="bd" src="${meta.bodyUrl.replace('{base}', base)}" alt="" style="height:${bh.toFixed(1)}px">`
      // The eyes close for a moment now and then, each toast on its own beat.
      + `<img class="bk" src="${meta.bodyUrl.replace('{base}', base).replace('-body', '-blink')}" alt="" style="height:${bh.toFixed(1)}px;--bk:-${(Math.random() * 4.6).toFixed(2)}s" onerror="this.remove()">`;
    const hat = hatOverride || rawHat;
    if (hat && m.crownX !== undefined && meta.hats[hat]) {
      const c = meta.hats[hat], [hw, hh] = meta.hatSizes[hat];
      const ww = m.w * c.w * s, h = hh * ww / hw;
      const left = (m.crownX + c.dx) * s - ww / 2, top = (m.crownY + c.sink) * s - h;
      html += `<img class="hat live-hat" src="${meta.hatUrl.replace('{hat}', hat)}" alt="" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${ww.toFixed(1)}px;height:${h.toFixed(1)}px">`;
    }
    return { html: html + '</div>', H };
  }

  /** A standing toast for pickers: no town needed, only the scene's metadata. */
  function previewToast(avatar, w, hatOverride) {
    const { html, H } = toastParts(avatar, w, hatOverride);
    const box = document.createElement('span');
    box.className = 'toast-preview';
    box.style.cssText = `position:relative;display:inline-block;width:${w}px;height:${H}px`;
    box.innerHTML = html;
    for (const img of box.querySelectorAll('img')) img.style.position = 'absolute';
    for (const img of box.querySelectorAll('img:not(.hat)')) img.style.left = '0';
    for (const img of box.querySelectorAll('img.lg,img.bd')) img.style.width = '100%';
    return box;
  }

  const SEASONS = ['valentines', 'easter', 'halloween', 'christmas'];
  function hatForSeason(name) {
    if (name === 'christmas') return 'santa';
    if (name === 'halloween') return 'witch';
    if (name === 'valentines') return 'valentines-headband';
    if (name === 'easter') return 'easter-bunny-ears';
    return '';
  }
  function seasonHat() {
    return hatForSeason(season);
  }

  // ---------------------------------------------------------------- people

  function makePerson(d) {
    const x = Number(d.x), y = Number(d.y);
    const wrap = document.createElement('div');
    wrap.className = 'mv pm idle spawn-in';
    // cssText replaces the whole style attribute, so visibility belongs inside it: setting it
    // first and then writing cssText revealed the empty avatar while its art was still decoding.
    wrap.style.cssText = `left:${x}px;top:${y}px;visibility:hidden`;
    wrap.innerHTML = '<div class="fsh" style="left:-27px;top:-12px;width:54px;height:24px"></div><div class="yr" hidden></div>'
      + `<div class="bb ch" style="left:0;top:0;width:${meta.cw}px;height:60px;--lift:0px"><div class="flip"><div class="fl"></div></div><span class="nt"></span></div>`;
    people.appendChild(wrap);
    setTimeout(() => wrap.classList.remove('spawn-in'), 600);
    return { el: wrap, x, y, face: 1, walkTimer: 0, emoAt: 0, sig: '', name: '' };
  }

  function dress(en, d) {
    const sig = `${d.a}|${season}|${d.n}|${d.id === youId}`;
    if (en.sig === sig) return;
    en.sig = sig;
    const seq = (en.dressSeq || 0) + 1;
    en.dressSeq = seq;
    const { html, H } = toastParts(d.a, meta.cw, seasonHat());
    const bb = en.el.querySelector('.bb');
    bb.style.height = `${H.toFixed(0)}px`;
    const fl = en.el.querySelector('.fl');
    // Hide the old avatar only while the replacement art decodes, so a seasonal hat swap never
    // shows a half-loaded toast. Only the latest dress call may reveal it again.
    en.el.style.visibility = 'hidden';
    fl.innerHTML = html;
    Promise.all([...fl.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve())))
      .then(() => { if (en.dressSeq === seq) en.el.style.visibility = ''; });
    const mine = d.id === youId;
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
    if (kind === 'sit' && en !== entries.get(youId)) en.el.classList.add('sitting'); // others sit until they next move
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

  function placePerson(en, x, y) {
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

  function syncPeople(list, serverNow) {
    const seen = new Set();
    const hadMe = me.seen;
    for (const d of list) {
      seen.add(d.id);
      let en = entries.get(d.id);
      if (!en) { en = makePerson(d); entries.set(d.id, en); }
      dress(en, d);
      en.el.classList.toggle('off', d.on === '0');
      const mine = d.id === youId;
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
        if (fresh && ready) bubble(en, d.e);
      }
    }
    for (const [id, en] of entries) {
      if (seen.has(id)) continue;
      entries.delete(id);
      en.el.style.opacity = '0';
      setTimeout(() => en.el.remove(), 300);
    }
    if (!entries.has(youId)) me.seen = false;
    if (role === 'play' && me.seen && !hadMe) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // so the arrow keys walk, not type
      if (ready) cameraReset();
      setTimeout(() => ui.firstHelp?.(), 2800); // after the swoop-in, not under the loader
    }
  }

  // ---------------------------------------------------------------- circles

  function syncRings(countMap) {
    for (const r of meta.rings) {
      const n = countMap.get(r.game) || 0;
      const playable = meta.playable.includes(r.game);
      const ring = ringEls.get(r.game), label = labelEls.get(r.game);
      const on = playable && n > 0, lead = playable && r.game === leadGame && n > 0;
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

  // ---------------------------------------------------------------- state from the room

  function parse(el) {
    const d = el.dataset;
    return {
      phase: d.phase || '', podium: d.podium === '1', theme: d.theme || 'oven', you: d.you || '', now: Number(d.now) || Date.now(),
      ends: d.ends ? Number(d.ends) : 0, game: d.game || '', lead: d.lead || '', leadCount: Number(d.leadCount) || 0, total: Number(d.total) || 0,
      room: d.room || '', roomId: d.roomId || 'bakery', roomTitle: d.roomTitle || '', roomIcon: d.roomIcon || '',
      people: [...el.querySelectorAll('i')].map((i) => ({ ...i.dataset })),
      counts: new Map([...el.querySelectorAll('b')].map((b) => [b.dataset.g, Number(b.dataset.c) || 0])),
    };
  }

  function apply(s, fromCache) {
    lastSync = s;
    youId = s.you;
    serverOffset = fromCache ? 0 : s.now - Date.now();
    const titleEl = document.getElementById('room-banner-title');
    const iconEl = document.getElementById('room-banner-icon');
    if (titleEl && s.roomTitle) titleEl.textContent = s.roomTitle;
    if (iconEl && s.roomIcon && iconEl.getAttribute('src') !== s.roomIcon) iconEl.src = s.roomIcon;
    const wasPhase = phase;
    const prevLead = leadGame;
    phase = s.phase;
    const t = query.get('season');
    const next = t && SEASONS.includes(t) ? t : s.theme === 'oven' ? '' : s.theme;
    if (next !== season) {
      season = next;
      if (season) stage.dataset.season = season; else delete stage.dataset.season;
      for (const en of entries.values()) en.sig = '';
    }
    leadGame = s.lead;
    if (s.phase === 'town') {
      // On a phone the session podium takes over the stage; leaving the town on top hid it.
      const showTown = !(s.podium && role === 'play');
      setHidden(!showTown);
      syncPeople(s.people, s.now);
      syncRings(s.counts);
      if (showTown && (!camera.fitted || (wasPhase && wasPhase !== 'town'))) cameraReset();
    } else if (!hidden && wasPhase === 'town' && !fromCache) {
      leaving = true;
      // The room names the game it actually started; a host pick may differ from the town lead.
      announcePick(s.game || prevLead);
    } else if (!hidden && !leaving) {
      setHidden(true); // a game is already running: the panels are the screen
    }
    hudUpdate();
    if (!fromCache) saveSnapshot(s);
  }

  function setHidden(h) {
    if (h === hidden) return;
    hidden = h;
    mount.hidden = h;
    document.body.classList.toggle('in-town', !h);
    if (!h) { cameraReset(); startLoop(); }
  }

  /**
   * The vote closed. The camera glides to the winning building's circle and in through its door, the
   * screen darkens for a beat the way a doorway does, and the room is already there when it clears.
   * There is no screen swap: it is the same camera, moving.
   */
  let leaving = false; // the camera is still walking through the door: later updates must not cut it short
  function announcePick(game) {
    document.body.classList.add('leaving-town');
    const title = titleOf(game || 'hot-takes');
    const banner = document.createElement('div');
    banner.className = 'banner';
    banner.innerHTML = `<div class="big"></div><div class="sub">The room has picked</div>`;
    banner.querySelector('.big').textContent = `${title}!`;
    stage.appendChild(banner);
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
      leaving = false;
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
    const colors = ['#F3D27A', '#5BAA4A', '#D9534F', '#6FB3E8', '#F2A3B3', '#fff'];
    box.replaceChildren();
    for (let i = 0; i < 46; i++) {
      const p = document.createElement('i');
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 360;
      p.style.cssText = `--c:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * .7 + 140}px;--r:${(Math.random() - .5) * 900}deg;animation-delay:${Math.random() * .15}s`;
      box.appendChild(p);
    }
    setTimeout(() => box.replaceChildren(), 1800);
  }

  // ---------------------------------------------------------------- camera

  function applyCamera() {
    cam.style.setProperty('--camx', `${camera.x.toFixed(1)}px`);
    cam.style.setProperty('--camy', `${camera.y.toFixed(1)}px`);
    cam.style.setProperty('--zoom', camera.z.toFixed(4));
  }

  const viewport = () => { const r = stage.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; };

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
  function fit() {
    const v = viewport();
    if (!v.w || !v.h) return;
    camera.x = 0; camera.y = 0; camera.z = 1; applyCamera();
    const ground = root.querySelector('.ground');
    if (role === 'play' && !ground.dataset.tap) {
      ground.dataset.tap = '1';
      ground.addEventListener('pointerdown', (e) => { if (me.seen) me.go = { x: Math.min(Math.max(e.offsetX, 0), meta.world.w), y: Math.min(Math.max(e.offsetY, 0), meta.world.h), at: performance.now() }; });
    }
    const extent = townExtent;
    // The host keeps clear of its HUD at the top and, on a tall screen, of the control tray at the bottom.
    let inT = 0, inB = 0, inR = 0;
    if (role === 'host') {
      inT = v.w <= 900 ? 108 : 70;
      const tray = document.getElementById('stage');
      if (tray && v.h > v.w) inB = tray.getBoundingClientRect().height + 28;
      else if (tray && v.w > 900) inR = tray.getBoundingClientRect().width + 28;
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

  function cameraReset() {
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
  function frameStep() {
    const v = viewport();
    if (!v.w || !v.h) return;
    const inT = v.w <= 900 ? 108 : 70;
    let inB = 0;
    const tray = document.getElementById('stage');
    let inR = 0;
    if (tray && v.h > v.w) inB = tray.getBoundingClientRect().height + 28;
    else if (tray && v.w > 900) inR = tray.getBoundingClientRect().width + 28;
    const aw = Math.max(120, v.w - inR), ah = Math.max(120, v.h - inT - inB);
    let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
    if (camera.map) {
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
    const hi = Math.min(1.5, lo * 1.1);
    const m = ToastCamera.frame({ view: v, inset: { t: inT, b: inB, r: inR }, rect: { L, T, R, B }, z: camera.z, lo, hi, free: camera.map, margin: camera.map ? 0.97 : 1 });
    camera.z = m.z; camera.x += m.dx; camera.y += m.dy;
    applyCamera();
  }

  /** Read where your toast is on screen. Reads come first in a frame, while layout is clean, so a step never forces a second layout. */
  function followMeasure() {
    const en = entries.get(youId);
    if (!en) return null;
    const v = viewport();
    const r = en.el.querySelector('.bb').getBoundingClientRect();
    return { v, px: r.left + r.width / 2, py: r.top + r.height * 0.55 };
  }

  function followApply(f, now, dt) {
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

  // ---------------------------------------------------------------- walking (phone)

  function blocked(x, y) {
    return meta.blocks.some(([x1, y1, x2, y2]) => x > x1 && x < x2 && y > y1 && y < y2);
  }

  /** The bench within reach of my toast, if any: A turns into Sit there. */
  function benchNear() {
    let best = null, bd = 1;
    for (const b of meta.benches || []) {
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
    entries.get(youId)?.el.classList.add('sitting');
    window.Sfx?.play('click');
    send({ t: 'emote', kind: 'sit' });
  }
  /** The A button: walk to a nearby bench and sit, or hop. */
  function actionA() {
    const b = role === 'play' ? benchNear() : null;
    if (b) { me.go = { x: b.x, y: b.y + 6, at: performance.now() }; me.sit = true; window.Sfx?.play('click'); return; }
    window.Sfx?.play('hop'); send({ t: 'emote', kind: 'hop' });
  }
  let aLabel = '';
  function paintA() {
    const btn = root.querySelector('.btn.a'); if (!btn) return;
    const l = benchNear() ? 'Sit' : 'Hop';
    if (l !== aLabel) { aLabel = l; btn.innerHTML = `<b>A</b>${l}`; }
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
    const tx = Math.min(Math.max(me.x + vx * SPEED * dt, 0), meta.world.w);
    const ty = Math.min(Math.max(me.y + vy * SPEED * DEPTH_FIX * dt, 0), meta.world.h);
    let nx = tx, ny = ty;
    if (!blocked(me.x, me.y) && blocked(tx, ty)) {
      if (!blocked(tx, me.y)) ny = me.y;
      else if (!blocked(me.x, ty)) nx = me.x;
      else { nx = me.x; ny = me.y; }
    }
    if (nx === me.x && ny === me.y) { finishGo(); return false; } // walked into a wall
    me.x = nx; me.y = ny;
    me.sit = me.go ? me.sit : false;
    const en = entries.get(youId);
    if (en) placePerson(en, nx, ny);
    paintA();
    return true;
  }

  function send(msg) {
    if (!sock) return false;
    try { sock.send(JSON.stringify(msg), document.body); return true; } catch { return false; }
  }

  let lastFrame = 0;
  let looping = false;
  function startLoop() {
    if (looping || hidden || !ready) return;
    looping = true;
    lastFrame = 0;
    requestAnimationFrame(loop);
  }
  /** A toast standing behind scenery gets a flat x-ray copy drawn over it. The copy is an overlay, so it never changes size. */
  let frameNo = 0, occCache = null, ghostLayer = null;
  function occluders() {
    if (occCache) return occCache;
    occCache = [...root.querySelectorAll('.world > .bb')].filter((el) => {
      if (el.matches('.apron-tree,.hill,.rl,.hintb,.bench,.rib,.ch,.fsh')) return false;
      return parseFloat(el.style.width) >= 70 && parseFloat(el.style.height) >= 70;
    }).map((el) => ({ el, y: parseFloat(el.style.top) || 0 }));
    return occCache;
  }
  function xray() {
    ghostLayer = ghostLayer || root.querySelector('.ghosts');
    if (!ghostLayer) return;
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
        ghostLayer.appendChild(g);
        en.ghost = g;
      } else if (!hide && en.ghost) { en.ghost.remove(); en.ghost = null; }
    }
  }
  /** Keep each x-ray copy on its toast. Runs every frame, but only for the few that are hidden. */
  function ghostFollow() {
    if (!ghostLayer) return;
    const st = ghostLayer.getBoundingClientRect();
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
    if (hidden || !ready) { looping = false; return; }
    const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    const fm = camera.mode === 'follow' ? followMeasure() : null;
    if (role === 'play' && me.seen) {
      stepMe(dt);
      // In a crowd, phones send their position less often so the room can keep up.
      const total = lastSync?.total ?? 0;
      const sendMs = total > 100 ? 260 : total > 60 ? 180 : SEND_MS;
      if (now - me.lastSent > sendMs && (me.x !== me.sentX || me.y !== me.sentY)) {
        if (send({ t: 'move', x: Math.round(me.x), y: Math.round(me.y) })) { me.sentX = me.x; me.sentY = me.y; me.lastSent = now; }
      }
    }
    if (camera.mode === 'follow') { if (fm) followApply(fm, now, dt); }
    else if (camera.mode === 'frame') frameStep();
    if ((frameNo = (frameNo + 1) % 6) === 0) xray();
    ghostFollow();
    clockTick();
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- HUD

  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  const titleOf = (game) => meta.rings.find((r) => r.game === game)?.title || game;
  const buildingOf = (game) => meta.rings.find((r) => r.game === game)?.building || game;

  function remaining() {
    if (!lastSync || !lastSync.ends) return null;
    return Math.max(0, Math.ceil((lastSync.ends - (Date.now() + serverOffset)) / 1000));
  }

  function clockTick() {
    if (!ui.clock) return;
    const left = remaining();
    const text = left === null ? 'not open yet' : left === 0 ? 'Picking…' : fmt(left);
    if (ui.clockText.textContent !== text) ui.clockText.textContent = text;
    const urgent = left !== null && left > 0 && left <= 5;
    if (urgent && role === 'play' && ui.lastTick !== left) window.Sfx?.play('tick');
    ui.lastTick = urgent ? left : null;
    ui.clock.classList.toggle('urgent', urgent);
    const label = left === null ? 'Vote' : 'Vote closes';
    if (ui.clockLabel && ui.clockLabel.textContent !== label) ui.clockLabel.textContent = label;
  }

  function hudUpdate() {
    if (!ui.lead || !lastSync) return;
    const s = lastSync;
    const text = s.lead ? `${buildingOf(s.lead)} leads, ${s.leadCount} of ${s.total}` : 'Walk into a glowing circle to vote';
    if (ui.leadText.textContent !== text) {
      ui.leadText.textContent = text;
      ui.lead.classList.remove('flash'); void ui.lead.offsetWidth; ui.lead.classList.add('flash');
    }
    if (ui.mini) {
      const dot = ui.mini.querySelector('i');
      const en = me.seen ? { x: me.x, y: me.y } : null;
      dot.hidden = !en;
      if (en) { dot.style.left = `${(en.x / meta.world.w) * 100}%`; dot.style.top = `${(en.y / meta.world.h) * 100}%`; }
    }
    clockTick();
  }

  function buildHud() {
    const style = document.createElement('style');
    style.textContent = HUD_CSS;
    root.appendChild(style);
    const hud = document.createElement('div');
    const settingsSheet = `<div class="sheet settings" hidden><div class="card" role="dialog" aria-modal="true" aria-label="Settings"><button class="x" type="button" aria-label="Close">&times;</button><h3>Settings</h3><p class="sub">Saved on this device.</p>
      <label class="setrow"><span>Appearance</span><select class="set-appearance"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      <button class="row snd" type="button"><span>Sound</span><small></small></button></div></div>`;
    if (role === 'host') {
      hud.innerHTML = `
        <div class="hud plq" style="left:14px;top:10px;height:28px;gap:14px"><span class="tit">TOAST</span><span style="font-size:24px">Toast Town</span></div>
        <div class="hud plq lead" style="height:28px;font-size:20px" aria-live="polite"><span class="lead-text"></span></div>
        <div class="hud plq clock" style="height:28px;font-size:19px"><span class="clock-label"></span>&nbsp;<span class="t gold"></span></div>
        <div class="hud plq mapbtn" role="button" tabindex="0" aria-pressed="false" style="right:14px;top:58px;height:28px;font-size:20px;gap:8px;cursor:pointer;pointer-events:auto"><span class="gold">&#9707;</span> Map</div>
        <div class="hud plq setbtn" role="button" tabindex="0" aria-haspopup="dialog" style="right:116px;top:58px;height:28px;font-size:20px;gap:8px;cursor:pointer;pointer-events:auto"><span class="gold">&#9881;</span> Settings</div>
        ${settingsSheet}`;
    } else {
      hud.innerHTML = `
        <div class="ui top">
          <button class="plq s title" type="button" style="flex:1;min-width:0;height:46px;flex-direction:column;align-items:flex-start;justify-content:center;overflow:hidden;background-color:transparent;text-align:left;cursor:pointer"><div style="font-size:clamp(14px,4vw,17px);white-space:nowrap;color:var(--plaque-text,#FBEFD2)">Toast Town <span class="gold" style="font-size:15px">?</span></div><div style="font-size:13px;color:#F3DDB0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%"><span class="clock-label"></span> <span class="t gold"></span></div></button>
          <button class="me plq s" aria-label="My toast: change your name, toast or hat" type="button"><span class="gold">&#9998;</span><span>My toast</span></button>
          <button class="gear plq s setbtn" aria-label="Settings" aria-haspopup="dialog" type="button"><span class="gold">&#9881;</span></button>
          <button class="mini" aria-label="Open the town map" type="button"><img src="/art/minimap.webp" alt=""><i hidden></i></button>
        </div>
        <div class="ui strip plq s" style="height:40px;font-size:15px;gap:8px" aria-live="polite"><span class="gold" style="font-size:20px">&#8592;</span><span class="lead-text"></span></div>
        <div class="shade"></div>
        <div class="ui joy" role="application" aria-label="Joystick: drag to walk, or use the arrow keys"><img src="/art/badge.webp" alt=""><svg width="150" height="150" viewBox="0 0 150 150" aria-hidden="true"><path d="M75 26 l-8 10 h16z M75 124 l-8 -10 h16z M26 75 l10 -8 v16z M124 75 l-10 -8 v16z" fill="#F3DDB0"/></svg><div class="knob"></div></div>
        <div class="ui btns">
          <button class="btn a" type="button" data-emote="hop"><b>A</b>Hop</button>
          <button class="btn b" type="button" data-emote="wave"><b>B</b>Wave</button>
          <button class="btn y" type="button" data-emote="cheer"><b>Y</b>Cheer</button>
        </div>
        <div class="sheet map" hidden><div class="card" role="dialog" aria-modal="true" aria-label="Town map"><button class="x" type="button" aria-label="Close">&times;</button><h3>Town map</h3><p class="sub">Tap a building to go there.</p><div class="list"></div></div></div>
        <div class="sheet help" hidden><div class="card" role="dialog" aria-modal="true" aria-label="How to play"><button class="x" type="button" aria-label="Close">&times;</button><h3>How to play</h3>
          <ul class="how"><li><b>Walk</b> Drag the stick, use the arrow keys or WASD, or tap the ground.</li><li><b>Vote</b> Stand in a glowing circle. The game with the most toasts wins.</li><li><b>Say hi</b> A hops, B waves, Y cheers.</li><li><b>In a game</b> Run, jump, punch and grab items while the host's board asks the questions.</li></ul></div></div>
        ${settingsSheet}`;
    }
    root.querySelector('.stage').appendChild(hud);
    ui.clock = hud.querySelector('.clock') || hud.querySelector('.plq .t')?.closest('.plq');
    ui.clockText = hud.querySelector('.t');
    ui.clockLabel = hud.querySelector('.clock-label');
    ui.lead = hud.querySelector('.lead') || hud.querySelector('.strip');
    ui.leadText = hud.querySelector('.lead-text');
    ui.mini = hud.querySelector('.mini');
    const kit = sheetKit(hud);
    if (role === 'play') wireControls(hud, kit);
    wireSettings(hud, kit);
    if (role === 'host') {
      const btn = hud.querySelector('.mapbtn');
      const toggleMap = () => {
        camera.map = !camera.map;
        btn.setAttribute('aria-pressed', String(camera.map));
        btn.lastChild.textContent = camera.map ? ' Follow' : ' Map';
      };
      btn.addEventListener('click', toggleMap);
      btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMap(); } });
      window.addEventListener('keydown', (e) => {
        const t = document.activeElement;
        if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !e.altKey && !(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && !hidden && camera.mode === 'frame') toggleMap();
      });
    }
  }

  /** One keyboard/focus kit for every card in the town's shadow HUD. */
  function sheetKit(hud) {
    const sheets = [...hud.querySelectorAll('.sheet')];
    const returnFocus = new WeakMap();
    const focusables = (box) => [...box.querySelectorAll('button:not([disabled]):not([hidden]), [href], select:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0);
    const trapTab = (e, el) => {
      if (e.key !== 'Tab' || el.hidden) return;
      const card = el.querySelector('.card');
      const items = focusables(card);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (root.activeElement === first || !card.contains(root.activeElement))) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && (root.activeElement === last || !card.contains(root.activeElement))) { first.focus(); e.preventDefault(); }
    };
    const closeSheet = (el) => {
      if (el.hidden) return;
      el.hidden = true;
      const back = returnFocus.get(el);
      returnFocus.delete(el);
      if (back && back.focus) back.focus();
      el.dispatchEvent(new Event('sheet-closed'));
    };
    const openSheet = (el, opener, focusIt = true) => {
      for (const other of sheets) if (other !== el && !other.hidden) closeSheet(other);
      if (el.hidden) {
        returnFocus.set(el, opener || root.activeElement);
        el.hidden = false;
        if (focusIt) requestAnimationFrame(() => {
          const card = el.querySelector('.card');
          const first = focusables(card)[0];
          (first || card).focus();
        });
      }
    };
    for (const el of sheets) {
      const card = el.querySelector('.card');
      if (card) { card.tabIndex = -1; card.addEventListener('keydown', (e) => trapTab(e, el)); }
      el.addEventListener('click', (e) => { if (e.target === el) closeSheet(el); });
      el.querySelector('.x')?.addEventListener('click', () => closeSheet(el));
    }
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const el of sheets) if (!el.hidden) { closeSheet(el); break; }
    });
    return { openSheet, closeSheet };
  }

  /** Settings live in the town itself: appearance and sound, saved on this device. */
  function wireSettings(hud, kit) {
    const settings = hud.querySelector('.sheet.settings');
    const select = settings.querySelector('.set-appearance');
    const api = window.ToastAppearance;
    const paintAppearance = () => {
      const value = api?.value ?? 'system';
      if (select.value !== value) select.value = value;
    };
    paintAppearance();
    select.addEventListener('change', () => api?.set(select.value));
    document.addEventListener('toast:appearance', paintAppearance);
    const snd = settings.querySelector('.snd small');
    const paintSnd = () => { snd.textContent = window.Sfx?.muted ? 'Off' : 'On'; };
    paintSnd();
    window.addEventListener('toast:mute', paintSnd);
    settings.querySelector('.snd').addEventListener('click', () => { window.Sfx?.toggle(); paintSnd(); });
    for (const opener of hud.querySelectorAll('.setbtn')) {
      opener.addEventListener('click', () => kit.openSheet(settings, opener));
      if (opener.getAttribute('role') === 'button') {
        opener.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); kit.openSheet(settings, opener); }
        });
      }
    }
  }

  function wireControls(hud, kit) {
    const joy = hud.querySelector('.joy'), knob = hud.querySelector('.knob');
    let pid = null;
    const setStick = (e) => {
      const r = joy.getBoundingClientRect();
      const R = r.width * 0.34;
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = dx / len * R; dy = dy / len * R; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const n = Math.hypot(dx, dy) / R;
      me.joyX = n < 0.14 ? 0 : dx / R;
      me.joyY = n < 0.14 ? 0 : dy / R;
    };
    const release = () => { pid = null; me.joyX = me.joyY = 0; knob.style.transform = ''; knob.style.transition = 'transform .12s'; setTimeout(() => { knob.style.transition = ''; }, 140); };
    joy.addEventListener('pointerdown', (e) => { pid = e.pointerId; joy.setPointerCapture(pid); knob.style.transition = ''; setStick(e); e.preventDefault(); });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === pid) setStick(e); });
    joy.addEventListener('pointerup', (e) => { if (e.pointerId === pid) release(); });
    joy.addEventListener('pointercancel', release);

    const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    const typing = (e) => {
      const active = root.activeElement || e.target;
      return !!active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName || '') || active.isContentEditable);
    };
    const interactive = () => {
      const active = root.activeElement;
      return !!active && (active.matches?.('button, a, [role="button"], [role="radio"]') || active.isContentEditable);
    };
    window.addEventListener('keydown', (e) => {
      if (hidden || typing(e) || interactive()) return;
      if (hud.querySelector('.sheet:not([hidden])')) return;
      const k = KEYS[e.key];
      if (k) { me.keys.add(k); e.preventDefault(); return; }
      if (e.key === 'j' || e.key === ' ') { actionA(); e.preventDefault(); return; }
      const em = { h: 'wave', c: 'cheer' }[e.key];
      if (em) { send({ t: 'emote', kind: em }); e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) me.keys.delete(k); });
    window.addEventListener('blur', () => me.keys.clear());

    hud.querySelectorAll('[data-emote]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.emote === 'hop') { actionA(); return; } window.Sfx?.play(b.dataset.emote); send({ t: 'emote', kind: b.dataset.emote }); }));

    const { openSheet, closeSheet } = kit;
    const sheet = hud.querySelector('.sheet.map'), list = hud.querySelector('.list');
    const help = hud.querySelector('.sheet.help');
    const open = () => {
      list.replaceChildren(...meta.rings
        .slice().sort((a, b) => Number(meta.playable.includes(b.game)) - Number(meta.playable.includes(a.game)))
        .map((r) => {
          const ok = meta.playable.includes(r.game);
          const row = document.createElement('button');
          row.type = 'button'; row.className = 'row'; row.disabled = !ok;
          row.innerHTML = '<span></span><small></small>';
          row.firstChild.textContent = `${r.building}`;
          row.lastChild.textContent = ok ? `${r.title}` : 'Soon';
          row.addEventListener('click', () => { send({ t: 'jump', game: r.game }); closeSheet(sheet); });
          return row;
        }));
      openSheet(sheet, ui.mini);
    };
    hud.querySelector('.me').addEventListener('click', () => window.dispatchEvent(new CustomEvent('toast:look')));
    ui.mini.addEventListener('click', open);
    // The help card opens by itself the first time on a device; closing it remembers that.
    help.addEventListener('sheet-closed', () => { try { localStorage.setItem('toast:help', '1'); } catch { /* ignore */ } });
    const titleBtn = hud.querySelector('.title');
    titleBtn.addEventListener('click', () => { openSheet(help, titleBtn); window.Sfx?.play('click'); });
    ui.firstHelp = () => { try { if (!localStorage.getItem('toast:help')) openSheet(help, null, false); } catch { /* ignore */ } };
  }

  // ---------------------------------------------------------------- cache

  const SNAP = () => `toast:town:${query.get('code') || ''}`;
  let snapTimer = 0;
  function saveSnapshot(s) {
    if (!s.room || snapTimer) return;
    snapTimer = setTimeout(() => {
      snapTimer = 0;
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
    meta = JSON.parse(root.getElementById('town-meta').textContent);
    // The toast picker only needs the scene's data, so it does not wait for the art.
    window.Town.resolve({ toast: previewToast, toastFor: (avatar, w, theme) => previewToast(avatar, w, hatForSeason(theme === 'oven' ? '' : theme)), bases: Object.keys(meta.chars), hats: meta.pickHats ?? Object.keys(meta.hats), hatBases: Object.keys(meta.chars).filter((b) => meta.chars[b].crownX !== undefined), meta });
    stage = root.querySelector('.stage');
    cam = root.querySelector('.cam');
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
    people = root.getElementById('people');
    for (const r of meta.rings) {
      ringEls.set(r.game, root.querySelector(`.ring[data-g="${r.game}"]`));
      labelEls.set(r.game, root.querySelector(`.rl[data-g="${r.game}"]`));
    }
    if (query.has('blocks')) {
      const world = root.querySelector('.world');
      for (const [x1, y1, x2, y2] of meta.blocks) {
        const d = document.createElement('div');
        d.className = 'dbg';
        d.style.cssText = `left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${y2 - y1}px`;
        world.insertBefore(d, people);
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
    for (const hat of Object.keys(meta.hats)) addUrl(meta.hatUrl.replace('{hat}', hat));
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
    stage.classList.add('ready');
    root.querySelector('.loader').classList.add('done');
    ready = true;
    if (lastSync) apply(lastSync, false); else paintSnapshot();
    if (!hidden) { cameraReset(); startLoop(); }
  }

  let resolveTown;
  window.Town = { ready: new Promise((r) => { resolveTown = r; }), resolve: (api) => { Object.assign(window.Town, api); resolveTown(api); } };

  // The room's fragment arrives by htmx out-of-band swap; read it as it lands.
  const seenNode = (n) => (n.nodeType === 1 && (n.id === 'town-state' ? n : n.querySelector?.('#town-state'))) || null;
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) {
      const el = seenNode(n);
      if (!el) continue;
      const s = parse(el);
      if (ready) apply(s, false); else lastSync = s;
    }
  }).observe(document.body, { childList: true, subtree: true });
  document.body.addEventListener('htmx:wsOpen', (e) => {
    sock = (e.detail && e.detail.socketWrapper) || null;
    // Cover the page with the town (and its loader) the moment the room connects, so the panels never flash.
    if (hidden && !ready && !shownEarly) { shownEarly = true; hidden = false; mount.hidden = false; document.body.classList.add('in-town'); }
  });
  document.body.addEventListener('htmx:wsClose', () => { sock = null; me.seen = false; });
  window.addEventListener('resize', () => { if (ready && !hidden) { if (camera.mode === 'fit') fit(); else if (camera.mode === 'frame') { fit(); camera.mode = 'frame'; } } });
  window.addEventListener('orientationchange', () => setTimeout(() => { if (ready && !hidden && camera.mode === 'fit') fit(); }, 200));

  boot().catch((e) => {
    console.error('Toast Town failed to load', e);
    root.innerHTML = '<div style="position:absolute;inset:0;display:grid;place-content:center;gap:14px;padding:24px;text-align:center;background:#8EB656;color:var(--plaque-text,#FBEFD2);font:400 20px/1.3 Redaction,Georgia,serif"><p>The town did not load.</p><button type="button" style="font:inherit;padding:10px 18px;border-radius:12px;border:2px solid var(--toast-wood-edge,#3E2414);background:#F3D27A;color:var(--wood-ink-deep,#3B2414);cursor:pointer">Try again</button></div>';
    const retry = root.querySelector('button');
    if (retry) retry.addEventListener('click', () => location.reload());
  });
})();
