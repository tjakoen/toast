// The arena: a side-view strip under every game, so people waiting for the others can run, jump,
// punch and pick up items. The room owns the rules (src/arena.ts) and pushes everyone's place in a
// hidden #arena-state fragment. This script draws it, and moves your own toast ahead of the room
// the way the town does: the phone predicts, the room keeps the limits.
(() => {
  const W = 1000;
  const SPEED = 330, GRAVITY = 1900, JUMP = 760, MAXY = 300, SEND_MS = 90;
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LABEL = { bell: 'ring the bell', oven: 'stoke the oven' };
  let STATIONS = [];
  const itemUrl = (it) => `/rooms/${ROOM_ID}/${it}.webp`;
  const EMOJI = { wave: '👋', hop: '🦘', cheer: '🎉' };
  const EMOTES = ['wave', 'cheer', 'hop'];
  const role = document.getElementById('arena')?.dataset.role;
  const mount = document.getElementById('arena');
  if (!mount) return;

  // The toast's moves are data (toast-rig.json), compiled to keyframes once by rig.js.
  if (window.ToastRig) window.ToastRig.load('/town/toast-rig.json');

  const css = document.createElement('style');
  css.textContent = `
    #arena{position:fixed;left:0;right:0;bottom:0;z-index:40;pointer-events:none;user-select:none;-webkit-user-select:none;touch-action:none}
    #arena[hidden]{display:none}
    .rk-floor .sfx{position:absolute;left:50%;top:-30px;transform:translateX(-50%);font:700 22px Redaction,Georgia,serif;color:#FFF3C4;text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414);animation:arem .9s ease-out forwards;pointer-events:none;z-index:9}
    #arena .chip,.rk-floor .chip{position:absolute;bottom:130px;transform:translateX(-50%);padding:2px 10px;border-radius:10px;background:#FFF3C4;color:var(--wood-ink-deep,#3B2414);font:700 14px Redaction,Georgia,serif;border:2px solid var(--toast-wood-edge,#3E2414);z-index:5;pointer-events:none}
    .rk-floor .pl{position:absolute;height:16px;border-radius:6px;background:linear-gradient(180deg,#B07A45,#7B4F2B);border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 2px 0 rgba(255,255,255,.22),0 6px 0 rgba(0,0,0,.28)}
    .rk-floor .sp{position:absolute;width:44px;height:44px;margin-left:-22px;display:grid;place-items:center;text-align:center;border-radius:50%;background:radial-gradient(circle,rgb(255 240 170 / .9),rgb(255 200 80 / .35) 55%,rgb(255 200 80 / 0) 72%);transition:opacity .25s,transform .25s;animation:arbob 1.1s ease-in-out infinite;filter:drop-shadow(0 6px 3px rgb(40 20 8 / .45))}
    .rk-floor .sp.off{opacity:0;transform:scale(.3)}
    @keyframes arbob{50%{translate:0 -6px}}
    .rk-floor .ap{position:absolute;left:0;bottom:0;width:92px;margin-left:-46px;will-change:transform}
    .rk-floor .ap .fl{position:relative;transform:scaleX(calc(var(--f,1) * -1));transform-origin:50% 100%;transition:transform .12s}
    .rk-floor .ap .fl{scale:.82;transform-origin:50% 100%}
    .rk-floor .ap .sh{position:absolute;left:50%;bottom:-6px;width:56px;height:12px;margin-left:-28px;border-radius:50%;background:rgba(0,0,0,.35)}
    .rk-floor .ap .nt{position:absolute;left:50%;transform:translateX(-50%);top:-24px;white-space:nowrap;font:400 15px Redaction,Georgia,serif;padding:0 8px;border-radius:9px;background:var(--toast-wood-edge,#3E2414);color:var(--plaque-text,#FBEFD2);border:2px solid #D9B25C;transition:opacity .2s,transform .2s}
    .rk-floor .ap.me .nt{background:linear-gradient(#F6D36B,#D9A83A);color:var(--wood-ink-deep,#3B2414)}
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
    #arena .pad button{width:52px;height:52px;border-radius:50%;border:3px solid var(--toast-wood-edge,#3E2414);background:radial-gradient(circle at 40% 35%,#FFE7A0,#D9B25C 70%);color:var(--wood-ink-deep,#3B2414);font:400 22px Redaction,Georgia,serif;box-shadow:0 4px 0 var(--toast-wood-edge,#3E2414);touch-action:none}
    #arena .pad button{position:relative}
    #arena .pad button::after{content:attr(data-l);position:absolute;left:50%;bottom:-17px;transform:translateX(-50%);font:700 11px Redaction,Georgia,serif;letter-spacing:.03em;color:var(--plaque-text,#FBEFD2);text-shadow:0 1px 0 var(--toast-wood-edge,#3E2414),0 0 3px var(--toast-wood-edge,#3E2414);white-space:nowrap;pointer-events:none}
    #arena .pad button.empty{opacity:.7}
    #arena .pad button.on{transform:translateY(3px);box-shadow:0 1px 0 var(--toast-wood-edge,#3E2414)}
    #arena .pad button.red{background:radial-gradient(circle at 40% 35%,#F59A86,#D9534F 70%);color:#fff}
    #arena .pad button.grn{background:radial-gradient(circle at 40% 35%,#B7E394,#5BAA4A 70%);color:#fff}
    #arena .hint{position:absolute;left:14px;top:8px;font:400 14px Redaction,Georgia,serif;color:#E7CFA0;opacity:.85;z-index:2}
    @media (pointer:coarse), (any-pointer:coarse){#arena .pad{display:flex}#arena .hint{display:none}}
  `;
  document.head.appendChild(css);

  mount.innerHTML = (role === 'play' ? `<div class="pad l"><button data-k="left" data-l="Left" aria-label="Left">◀</button><button data-k="right" data-l="Right" aria-label="Right">▶</button></div>
       <div class="pad r"><button class="grn" data-k="up" data-l="Jump" aria-label="Jump">⤒</button><button class="red" data-k="punch" data-l="Punch" aria-label="Punch">👊</button><button data-k="use" data-l="Use" aria-label="Use item">🌶️</button><button data-k="emote" data-l="Wave" aria-label="Emote">👋</button></div>` : '')
    + `<div class="hint">A D or ← → run · W ↑ space jump · S drop · F punch · E item or station · H wave · C cheer · V hop</div>`;
  document.body.dataset.role = role === 'play' ? 'play' : 'host';

  // The room: one scene (backdrop, wall, board, furniture, toasts) built from /rooms/<id>/room.json.
  // The room id comes from the server's fragment now, so Trivia loads the library and Estimate It
  // the windmill without a query string or a page reload. Until it arrives there is nothing to stand on.
  let ROOM_ID = new URLSearchParams(location.search).get('room') || 'bakery';
  let R = null, sc = null, chip = null, plats = [], pending = null;
  let roomLoad = 0;
  const stationEl = {};
  let stationAt = {};
  const spotEls = new Map();
  const people = new Map();
  let state = null, toastFn = null, toastForFn = null, stateTheme = 'oven', on = false, closeBoardFull = null;
  const me = { x: 500, y: 0, vy: 0, f: 1, keys: new Set(), sentX: -1, sentY: -1, sentF: 0, lastSent: 0, seen: false, item: '', stun: false, stunUntil: 0, punchAt: 0 };

  function loadRoom(id) {
    const mine = ++roomLoad;
    if (R && R.root) R.root.remove();
    R = null; sc = null; chip = null; plats = []; pending = null;
    stationEl && Object.keys(stationEl).forEach((k) => delete stationEl[k]);
    stationAt = {};
    spotEls.clear();
    people.clear();
    STATIONS = [];
    on = false;
    me.seen = false;
    ROOM_ID = id;
    layout();
    return window.ToastRoom.load(id).then((room) => {
      if (mine !== roomLoad) return;
      const built = window.ToastRoom.scene(room, { role });
      return built.preload().then(() => {
        if (mine !== roomLoad) return;
        R = built;
        sc = R.floor;
        chip = document.createElement('span'); chip.className = 'chip'; chip.hidden = true; sc.append(chip);
        STATIONS = (room.stations || []).map((t) => ({ ...t, label: t.label || LABEL[t.id] || t.id, kind: t.kind || (t.id === 'bell' ? 'bell' : t.id === 'oven' ? 'fire' : 'glow') }));
        for (const [sid, st] of Object.entries(R.stations)) stationEl[sid] = st.el;
        R.root.hidden = true;
        document.body.prepend(R.root);
        R.setTheme(document.body.dataset.theme || 'day');
        const img = [...R.root.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()));
        Promise.all(img).then(() => { if (mine === roomLoad) plats = R.resolvePlatforms(); });
        if (pending) { const q = pending; pending = null; apply(q); }
      });
    }).catch((e) => {
      if (mine !== roomLoad) return;
      console.error('The room scene failed to load', e);
      const msg = document.createElement('p');
      msg.setAttribute('role', 'alert');
      msg.textContent = `The ${id} room did not load. Reload to try again.`;
      msg.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:45;margin:0;padding:6px 12px;border-radius:10px;background:#F7E7C4;color:var(--wood-ink-deep,#3B2414);border:2px solid var(--toast-wood-edge,#3E2414);font:400 15px Redaction,Georgia,serif';
      document.body.appendChild(msg);
    });
  }
  loadRoom(ROOM_ID);

  // ---------------------------------------------------------------- reading the room's fragment
  const num = (v) => Number(v) || 0;
  const drawToast = (avatar, w) => (toastForFn ? toastForFn(avatar, w, stateTheme) : toastFn ? toastFn(avatar, w) : null);
  function parse(el) {
    const s = { on: el.dataset.on === '1', room: el.dataset.room || ROOM_ID, theme: el.dataset.roomTheme || 'oven', you: el.dataset.you || '', now: num(el.dataset.now), total: num(el.dataset.total), people: [], spots: [], stations: [] };
    for (const i of el.querySelectorAll('i')) {
      s.people.push({ id: i.dataset.id, n: i.dataset.n, a: i.dataset.a, x: num(i.dataset.x), y: num(i.dataset.y), f: num(i.dataset.f) || 1, e: i.dataset.e || '', et: num(i.dataset.et), st: i.dataset.st === '1', pt: num(i.dataset.pt), it: i.dataset.it || '', h: num(i.dataset.h) });
    }
    for (const u of el.querySelectorAll('u')) s.stations.push({ t: u.dataset.t, at: num(u.dataset.at) });
    for (const b of el.querySelectorAll('b')) s.spots.push({ id: b.dataset.s, x: num(b.dataset.x), y: num(b.dataset.y), on: b.dataset.on === '1' });
    return s;
  }

  function layout() {
    document.body.classList.toggle('has-arena', on);
    if (R) { R.root.hidden = !on; if (on) place(true); }
    const h = role === 'play' && on ? getComputedStyle(document.documentElement).getPropertyValue('--scene-h') : '0px';
    mount.style.height = h.trim() || '0px';
    document.documentElement.style.setProperty('--arena-h', role === 'play' && on ? mount.style.height : '0px');
  }
  let cam = 500;
  function place(snap) {
    if (!R) return;
    const want = role === 'play' && me.seen ? me.x : 500;
    cam = snap ? want : cam + (want - cam) * 0.2;
    R.fit(cam);
  }
  window.addEventListener('resize', layout);

  function person(p) {
    let e = people.get(p.id);
    if (e) return e;
    const el = document.createElement('div');
    el.className = 'ap';
    el.innerHTML = '<div class="sh"></div><div class="fl"></div><span class="nt"></span>';
    el.querySelector('.nt').textContent = p.n;
    const avatarEl = drawToast(p.a, 92);
    if (avatarEl) el.querySelector('.fl').appendChild(avatarEl);
    sc.appendChild(el);
    e = { el, x: p.x, y: p.y, pt: p.pt, st: false, a: p.a };
    people.set(p.id, e);
    return e;
  }

  // ---------------------------------------------------------------- feel: particles, shake, light
  const rnd = (a, b) => a + Math.random() * (b - a);
  function particle(x, y, o = {}) {
    if (!sc || REDUCE) return;
    const p = document.createElement('i');
    p.className = `pf ${o.cls || ''}`;
    p.style.cssText = `left:${x}px;bottom:${y}px;--s:${o.s || 10}px;--d:${o.d || 0.5}s;--g:${o.g || 2};--x0:0px;--y0:0px;--x1:${o.dx || 0}px;--y1:${o.dy === undefined ? -20 : o.dy}px;${o.c ? `--c:${o.c};` : ''}`;
    sc.appendChild(p);
    setTimeout(() => p.remove(), (o.d || 0.5) * 1000 + 80);
  }
  const puff = (x, y, n, big) => { for (let i = 0; i < n; i++) particle(x + rnd(-14, 14), y + 4, { s: rnd(8, big ? 20 : 13), d: rnd(0.35, 0.6), dx: rnd(-34, 34) * (big ? 1.4 : 1), dy: rnd(-24, -6), g: 2.2, c: 'rgb(255 240 210 / .75)' }); };
  const burst = (x, y, n, c) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), r = rnd(30, 90); particle(x, y, { cls: 'spark', s: rnd(6, 11), d: rnd(0.4, 0.7), dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.8, c }); } };
  function shake() {
    if (!R || REDUCE) return;
    R.root.classList.remove('shake'); document.body.classList.remove('rk-shaking'); void R.root.offsetWidth;
    R.root.classList.add('shake'); document.body.classList.add('rk-shaking');
    setTimeout(() => { R.root.classList.remove('shake'); document.body.classList.remove('rk-shaking'); }, 340);
  }
  function flash() { if (REDUCE) return; const f = document.createElement('div'); f.className = 'rk-flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 200); }
  function pow(x, y, text) { const f = document.createElement('div'); f.className = 'pow'; f.textContent = text; f.style.left = `${x}px`; f.style.bottom = `${y + 60}px`; sc.appendChild(f); setTimeout(() => f.remove(), 560); }
  const POW = ['POW!', 'BONK!', 'WHAM!', 'CRUNCH!'];

  function playStation(id) {
    const el = stationEl[id];
    if (!el) return;
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    const st = STATIONS.find((t) => t.id === id);
    const kind = st?.kind || (id === 'bell' ? 'bell' : id === 'oven' ? 'fire' : 'glow');
    window.Sfx?.play(kind === 'bell' ? 'bell' : kind === 'fire' ? 'oven' : 'pop');
    if (st && R) {
      const b = R.fx.board;
      if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); setTimeout(() => b.classList.remove('bump'), 1150); }
      const fl = R.fx.firelight;
      if (kind === 'fire' && fl) { fl.classList.remove('hit'); void fl.offsetWidth; fl.classList.add('hit'); setTimeout(() => fl.classList.remove('hit'), 850); }
      if (kind === 'fire') for (let i = 0; i < 14; i++) particle(st.x + rnd(-20, 20), 70, { cls: 'spark', s: rnd(4, 8), d: rnd(0.7, 1.3), dx: rnd(-50, 50), dy: rnd(80, 190), c: 'rgb(255 170 60)' });
      if (kind === 'bell' && !REDUCE) { const r = document.createElement('div'); r.className = 'ring'; r.style.left = `${st.x + 14}px`; r.style.bottom = '150px'; sc.appendChild(r); setTimeout(() => r.remove(), 650); burst(st.x + 14, 150, 8, 'rgb(255 226 110)'); }
      if (kind === 'glow' && !REDUCE) burst(st.x, 150, 10, 'rgb(255 236 160)');
    }
    const f = document.createElement('div');
    f.className = 'sfx';
    f.textContent = kind === 'bell' ? 'ding!' : kind === 'fire' ? '🔥' : '✨';
    f.style.top = kind === 'bell' ? '-30px' : '-14px';
    (el.parentElement || sc).appendChild(f);
    setTimeout(() => f.remove(), 900);
  }

  function emoteFx(e, kind) {
    const f = document.createElement('div');
    f.className = 'em';
    f.textContent = EMOJI[kind] || '👋';
    e.el.appendChild(f);
    if (kind === 'hop') { e.el.classList.remove('punch'); }
    setTimeout(() => f.remove(), 1450);
  }

  function fx(e, glyph) {
    const f = document.createElement('div');
    f.className = 'fx';
    f.textContent = glyph;
    e.el.appendChild(f);
    setTimeout(() => f.remove(), 650);
  }

  function apply(s) {
    if (!s.on) {
      if (closeBoardFull) closeBoardFull();
      if (s.room && s.room !== ROOM_ID) loadRoom(s.room);
      on = false;
      if (R) { R.root.hidden = true; }
      mount.hidden = true;
      layout();
      for (const e of people.values()) e.el.remove();
      people.clear();
      me.seen = false;
      return;
    }
    if (s.room && s.room !== ROOM_ID) { loadRoom(s.room); pending = s; return; }
    if (!R || !sc) { pending = s; return; }
    state = s;
    if (s.theme && s.theme !== stateTheme) {
      stateTheme = s.theme;
      for (const e of people.values()) {
        const fl = e.el.querySelector('.fl');
        const fresh = drawToast(e.a, 92);
        if (fl && fresh) fl.replaceChildren(fresh);
      }
    }
    { const th = document.getElementById('stage')?.dataset.roomTheme || ''; if (document.body.dataset.theme !== th) { document.body.dataset.theme = th; R.setTheme(th === 'oven' ? 'day' : th); } }
    if (s.on !== on) {
      on = s.on;
      mount.hidden = !on;
      R.root.hidden = !on;
      layout();
      if (!on) { for (const e of people.values()) e.el.remove(); people.clear(); me.seen = false; return; }
    }
    if (!on) return;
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
      if (stationAt[st.t] === undefined) stationAt[st.t] = st.at; // what already happened is not replayed
      else if (st.at !== stationAt[st.t]) { stationAt[st.t] = st.at; playStation(st.t); }
    }
    for (const sp of s.spots) {
      let el = spotEls.get(sp.id);
      if (!el) { el = document.createElement('div'); el.className = 'sp'; el.innerHTML = '<img alt="" width="26">'; el.querySelector('img').src = itemUrl('jam'); sc.appendChild(el); spotEls.set(sp.id, el); }
      el.style.left = `${sp.x}px`;
      el.style.bottom = `${sp.y + 4}px`;
      if (el.classList.contains('off') !== !sp.on && !sp.on) { burst(sp.x, sp.y + 24, 10, 'rgb(255 226 110)'); }
      el.classList.toggle('off', !sp.on);
    }
  }

  function updatePad() {
    const b = mount.querySelector('[data-k="use"]');
    if (b) { b.innerHTML = me.item ? `<img class="pad-item" src="${itemUrl(me.item)}" alt="">` : '<span class="pad-empty" aria-hidden="true">–</span>'; b.classList.toggle('empty', !me.item); }
  }

  // ---------------------------------------------------------------- your own toast
  // The floor, and the one-way platforms the room's furniture makes: you land on them from above and pass
  // through from below. Holding down for a moment lets you drop through.
  let dropUntil = 0;
  function groundAt(x, y) {
    if (performance.now() < dropUntil) return 0;
    let g = 0;
    for (const p of plats) if (x >= p.x0 && x <= p.x1 && p.y <= y + 2 && p.y > g) g = p.y;
    return g;
  }

  function send(msg) {
    const room = document.getElementById('room');
    const sock = room && room['htmx-internal-data'] && room['htmx-internal-data'].webSocket;
    if (!sock) return;
    try { sock.send(JSON.stringify(msg), document.body); } catch { /* the socket just closed */ }
  }

  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!on || !state) return;
    place();
    if (role === 'play' && me.seen) {
      // Stun is a local 800 ms timer, so a stationary player recovers even without a new frame.
      const nowStunned = Date.now() < me.stunUntil;
      if (me.stun !== nowStunned) {
        me.stun = nowStunned;
        const own = people.get(state.you);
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
      if (me.keys.has('down') && me.y > 0 && me.y <= ground + 1) { dropUntil = performance.now() + 260; }
      if (me.keys.has('up') && !me.stun && me.y <= ground + 1 && me.vy === 0) { me.vy = JUMP; window.Sfx?.play('jump'); }
      me.vy -= GRAVITY * dt;
      let ny = me.y + me.vy * dt;
      const g2 = groundAt(me.x, me.y);
      if (me.vy <= 0 && ny <= g2) { ny = g2; me.vy = 0; }
      me.y = Math.min(ny, MAXY);
      if (me.y >= MAXY && me.vy > 0) me.vy = 0;
      const sendMs = (state.total ?? 0) > 100 ? 260 : (state.total ?? 0) > 60 ? 180 : SEND_MS;
      if (now - me.lastSent > sendMs && (Math.abs(me.x - me.sentX) > 0.5 || Math.abs(me.y - me.sentY) > 0.5 || me.f !== me.sentF)) {
        me.lastSent = now; me.sentX = me.x; me.sentY = me.y; me.sentF = me.f;
        send({ t: 'arena', x: Math.round(me.x), y: Math.round(me.y), f: me.f });
      }
    }
    if (role === 'play' && me.seen) {
      const st = !me.item && me.y < 90 ? STATIONS.find((t) => Math.abs(t.x - me.x) <= t.reach) : null;
      for (const [sid, o] of Object.entries(R.stations)) o.box.classList.toggle('near', !!st && st.id === sid);
      chip.hidden = !st;
      if (st) { chip.textContent = `E · ${st.label}`; chip.style.left = `${st.x}px`; chip.style.bottom = `${me.y + 160}px`; }
    }
    sc.classList.toggle('crowded', people.size > 10);
    for (const [id, e] of people) {
      const isMe = role === 'play' && id === state.you && me.seen;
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

  // ---------------------------------------------------------------- input
  const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ' ': 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  const typing = () => {
    const t = document.activeElement;
    if (!t) return false;
    return t.matches('input, textarea, select, button, a, [role="button"], [role="radio"]') || (t instanceof HTMLElement && t.isContentEditable);
  };

  function punch() {
    if (!me.seen || me.stun) return;
    me.punchAt = Date.now();
    window.Sfx?.play('punch');
    const e = people.get(state.you);
    if (e) { e.el.classList.remove('punch'); void e.el.offsetWidth; e.el.classList.add('punch'); setTimeout(() => e.el.classList.remove('punch'), 300); }
    send({ t: 'punch' });
  }
  function useItem() {
    if (!me.seen || me.stun) return;
    if (!me.item) {
      const station = me.y < 90 ? STATIONS.find((t) => Math.abs(t.x - me.x) <= t.reach) : null;
      if (!station) return;
    }
    if (me.item === 'butter') me.x = Math.min(Math.max(me.x + me.f * 260, 0), W);
    if (me.item) window.Sfx?.play('item');
    send({ t: 'use' });
  }

  window.addEventListener('keydown', (e) => {
    if (!on || role !== 'play' || typing() || e.metaKey || e.ctrlKey || e.altKey) return;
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
    closeBoardFull = () => { if (document.body.classList.contains('board-full')) setFull(false); };
    fs.addEventListener('click', () => setFull(!document.body.classList.contains('board-full')));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('board-full')) setFull(false); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('board-full')) setFull(false);
    });
    new MutationObserver(() => { fs.hidden = !document.body.classList.contains('has-arena'); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  // The host's board has a fixed amount of slate. A long take shrinks its own chalk until it fits.
  let fitStage = null;
  function fitText() {
    const st = document.getElementById('stage');
    if (!st || role === 'play' || !on) return;
    if (fitStage !== st) {
      fitStage = st;
      // The stage arrives before its seat avatars and fonts do; re-fit as they land.
      st.addEventListener('load', () => requestAnimationFrame(fitText), true);
      st.querySelectorAll('img').forEach((img) => {
        if (!img.complete) img.addEventListener('load', () => requestAnimationFrame(fitText), { once: true });
      });
      setTimeout(() => { if (document.getElementById('stage') === st) fitText(); }, 180);
      setTimeout(() => { if (document.getElementById('stage') === st) fitText(); }, 600);
    }
    const root = document.documentElement.style;
    let f = 1;
    root.setProperty('--fit', f);
    for (let i = 0; i < 16 && st.scrollHeight > st.clientHeight + 1; i++) { f *= 0.94; root.setProperty('--fit', f.toFixed(3)); }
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
    if (t) { toastFn = t.toast; toastForFn = t.toastFor || null; }
    // Toasts drawn before the art metadata arrived get their sprites now.
    for (const [id, e] of people) {
      const fl = e.el.querySelector('.fl');
      const fresh = drawToast(e.a, 92);
      if (fresh && !fl.firstChild) fl.appendChild(fresh);
    }
  });
  requestAnimationFrame(loop);
})();
