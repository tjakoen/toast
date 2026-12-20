// The arena: a side-view strip under every game, so people waiting for the others can run, jump,
// punch and pick up items. The room owns the rules (src/arena.ts) and pushes everyone's place in a
// hidden #arena-state fragment. This script draws it, and moves your own toast ahead of the room
// the way the town does: the phone predicts, the room keeps the limits.
(() => {
  const W = 1000, H = 340;
  const SPEED = 330, GRAVITY = 1900, JUMP = 760, MAXY = 200, SEND_MS = 90;
  const STATIONS = [{ id: 'bell', x: 500, reach: 90, label: 'ring the bell' }, { id: 'oven', x: 880, reach: 90, label: 'stoke the oven' }];
  const ITEM = { pepper: '🌶️', butter: '🧈' };
  const EMOJI = { wave: '👋', hop: '🦘', cheer: '🎉' };
  const EMOTES = ['wave', 'cheer', 'hop'];
  const role = document.getElementById('arena')?.dataset.role;
  const mount = document.getElementById('arena');
  if (!mount) return;

  const css = document.createElement('style');
  css.textContent = `
    #arena{position:fixed;left:0;right:0;bottom:0;z-index:40;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;
      background:linear-gradient(180deg,#5a3a20 0,#3a2413 55%,#2a1a0e 100%);border-top:4px solid var(--toast-trim,#D9B25C);box-shadow:0 -10px 24px rgba(0,0,0,.35)}
    #arena[hidden]{display:none}
    #arena .sc{position:absolute;left:0;bottom:0;width:${W}px;height:${H}px;transform-origin:0 100%}
    #arena .wall{position:absolute;left:0;right:0;bottom:30px;top:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 2px,transparent 2px 46px)}
    #arena .floor{position:absolute;left:-400px;right:-400px;bottom:0;height:30px;background:linear-gradient(180deg,#8B5A33,#5E3B22);border-top:4px solid var(--toast-trim,#D9B25C);box-shadow:0 -3px 0 #3E2414}
    #arena .pr{position:absolute;bottom:28px;z-index:0;pointer-events:none}
    #arena .pr img{display:block;max-width:none;filter:drop-shadow(0 4px 3px rgba(0,0,0,.35))}
    #arena .pr.stack{width:170px;height:80px}
    #arena .pr.stack .sk{position:absolute;left:0;bottom:0;width:104px}
    #arena .pr.stack .br{position:absolute;left:92px;bottom:0;width:56px}
    #arena .pr.ctr{width:250px;height:190px}
    #arena .pr.ctr .cn{position:absolute;left:0;bottom:0;width:250px}
    #arena .pr.ctr .bk{position:absolute;bottom:72px}
    #arena .pr.ctr .bk.a{left:14px;width:34px}
    #arena .pr.ctr .bk.b{left:158px;width:44px}
    #arena .pr.ctr .bk.c{left:204px;width:40px}
    #arena .pr.ctr .bell{position:absolute;left:50%;bottom:72px;width:40px;height:36px;margin-left:-20px;transform-origin:50% 100%}
    #arena .pr.ctr .bell img{position:absolute;left:50%;bottom:0;width:100%;transform:translateX(-50%)}
    #arena .pr.ctr .bell .b{width:116%;opacity:0}
    #arena .pr.stove{width:118px;height:212px}
    #arena .pr.stove .ov{position:absolute;left:0;bottom:0;width:118px}
    #arena .pr .fire{position:absolute;left:34%;top:49%;width:32%;aspect-ratio:181.5/165;background:url(/rooms/bakery/fire-strip.webp) 0 0/400% 100% no-repeat;animation:arfire .45s steps(4) infinite;filter:drop-shadow(0 0 6px rgba(255,150,40,.8))}
    @keyframes arfire{to{background-position-x:133.333%}}
    #arena .pr.stove .mouth{position:absolute;left:18%;top:36%;width:64%;aspect-ratio:1;border-radius:50%;mix-blend-mode:screen;background:radial-gradient(circle,rgba(255,170,70,.5),rgba(255,140,40,.18) 55%,rgba(255,140,40,0) 72%);animation:arglow 1.6s ease-in-out infinite alternate}
    @keyframes arglow{from{transform:scale(.96);opacity:.75}to{transform:scale(1.05);opacity:1}}
    #arena .pr .steam{position:absolute;width:30px;aspect-ratio:175/165;background:url(/rooms/bakery/steam-strip.webp) 0 0/400% 100% no-repeat;animation:arsteam .7s steps(4) infinite,ardrift 2.8s linear infinite;opacity:0}
    #arena .pr.stove .steam{left:42%;top:-8px}
    #arena .pr.ctr .steam{left:150px;bottom:112px;width:34px;animation-delay:0s,-1.2s}
    @keyframes arsteam{to{background-position-x:133.333%}}
    @keyframes ardrift{0%{transform:translateY(0);opacity:0}15%{opacity:.85}100%{transform:translateY(-22px);opacity:0}}
    #arena .bell.hit{animation:arbell .5s ease-out}
    #arena .bell.hit .a{animation:arbellrest .2s linear}
    #arena .bell.hit .b{animation:arbellring .2s linear}
    @keyframes arbell{0%{transform:scale(1.12,.88)}30%{transform:scale(.94,1.1)}60%{transform:scale(1.03,.97)}100%{transform:scale(1)}}
    @keyframes arbellrest{from,to{opacity:0}}
    @keyframes arbellring{from,to{opacity:1}}
    #arena .mouth.hit{animation:arflame .9s ease-out}
    @keyframes arflame{0%{transform:scale(1.5);opacity:1;background:radial-gradient(circle,rgba(255,230,140,.95),rgba(255,160,40,.55) 55%,rgba(255,160,40,0) 75%)}100%{transform:scale(1);opacity:.75}}
    #arena .sfx{position:absolute;left:50%;top:-52px;transform:translateX(-50%);font:700 22px Redaction,Georgia,serif;color:#FFF3C4;text-shadow:0 2px 0 #3E2414;animation:arem .9s ease-out forwards;pointer-events:none}
    #arena .chip{position:absolute;bottom:225px;transform:translateX(-50%);padding:2px 10px;border-radius:10px;background:#FFF3C4;color:#3B2414;font:700 14px Redaction,Georgia,serif;border:2px solid #3E2414;z-index:5;pointer-events:none}
    #arena .pl{position:absolute;height:16px;border-radius:6px;background:linear-gradient(180deg,#B07A45,#7B4F2B);border:3px solid #3E2414;box-shadow:inset 0 2px 0 rgba(255,255,255,.22),0 6px 0 rgba(0,0,0,.28)}
    #arena .sp{position:absolute;width:34px;height:34px;margin-left:-17px;font-size:26px;line-height:34px;text-align:center;transition:opacity .3s,transform .3s;animation:arbob 1.4s ease-in-out infinite;filter:drop-shadow(0 3px 0 rgba(0,0,0,.35))}
    #arena .sp.off{opacity:0;transform:scale(.3)}
    @keyframes arbob{50%{translate:0 -6px}}
    #arena .ap{position:absolute;left:0;bottom:0;width:64px;margin-left:-32px;will-change:transform}
    #arena .ap .fl{position:relative;transform:scaleX(var(--f,1));transform-origin:50% 100%;transition:transform .12s}
    #arena .ap .sh{position:absolute;left:50%;bottom:-6px;width:56px;height:12px;margin-left:-28px;border-radius:50%;background:rgba(0,0,0,.35)}
    #arena .ap .nt{position:absolute;left:50%;transform:translateX(-50%);top:-24px;white-space:nowrap;font:400 15px Redaction,Georgia,serif;padding:0 8px;border-radius:9px;background:#3E2414;color:#FBEFD2;border:2px solid #D9B25C}
    #arena .ap.me .nt{background:linear-gradient(#F6D36B,#D9A83A);color:#3B2414}
    #arena .ap .it{position:absolute;left:50%;top:-56px;margin-left:-15px;font-size:26px;animation:arbob 1s ease-in-out infinite}
    #arena .ap .em{position:absolute;left:50%;top:-34px;margin-left:-22px;font-size:40px;pointer-events:none;animation:arem 1.4s ease-out forwards;z-index:4}
    @keyframes arem{0%{opacity:0;transform:translateY(8px) scale(.4)}15%{opacity:1;transform:scale(1.2)}30%{transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-46px)}}
    #arena .ap .fx{position:absolute;left:50%;top:-10px;margin-left:-20px;font-size:34px;pointer-events:none;animation:arpop .6s ease-out forwards}
    @keyframes arpop{from{opacity:1;transform:scale(.5)}to{opacity:0;transform:translateY(-30px) scale(1.4)}}
    #arena .ap .tw .lg{transition:none}
    #arena .ap.run .tw .lg.L{animation:arleg .3s ease-in-out infinite alternate}
    #arena .ap.run .tw .lg.R{animation:arleg .3s ease-in-out -.3s infinite alternate}
    #arena .ap.air .tw .lg.L{transform:rotate(-26deg)}
    #arena .ap.air .tw .lg.R{transform:rotate(26deg)}
    @keyframes arleg{from{transform:rotate(-22deg)}to{transform:rotate(22deg)}}
    #arena .ap.punch .fl{animation:arpunch .26s ease-out}
    @keyframes arpunch{40%{transform:scaleX(var(--f,1)) translateX(calc(var(--f,1) * 16px)) rotate(calc(var(--f,1) * 8deg))}}
    #arena .ap.stun .fl{animation:arstun .5s ease-in-out infinite;filter:saturate(.6)}
    @keyframes arstun{25%{rotate:-12deg}75%{rotate:12deg}}
    #arena .pad{position:absolute;bottom:8px;display:none;gap:10px;z-index:3}
    #arena .pad.l{left:10px}#arena .pad.r{right:10px}
    #arena .pad button{width:52px;height:52px;border-radius:50%;border:3px solid #3E2414;background:radial-gradient(circle at 40% 35%,#FFE7A0,#D9B25C 70%);color:#3B2414;font:400 22px Redaction,Georgia,serif;box-shadow:0 4px 0 #3E2414;touch-action:none}
    #arena .pad button.on{transform:translateY(3px);box-shadow:0 1px 0 #3E2414}
    #arena .pad button.red{background:radial-gradient(circle at 40% 35%,#F59A86,#D9534F 70%);color:#fff}
    #arena .pad button.grn{background:radial-gradient(circle at 40% 35%,#B7E394,#5BAA4A 70%);color:#fff}
    @media (pointer:coarse){#arena .pad{display:flex}}
    #arena .hint{position:absolute;left:14px;top:8px;font:400 14px Redaction,Georgia,serif;color:#E7CFA0;opacity:.85;z-index:2}
    @media (pointer:coarse){#arena .hint{display:none}}
  `;
  document.head.appendChild(css);

  mount.innerHTML = `<div class="sc"><div class="wall"></div><div class="floor"></div></div>`
    + (role === 'play' ? `<div class="pad l"><button data-k="left" aria-label="Left">◀</button><button data-k="right" aria-label="Right">▶</button></div>
       <div class="pad r"><button class="grn" data-k="up" aria-label="Jump">⤒</button><button class="red" data-k="punch" aria-label="Punch">👊</button><button data-k="use" aria-label="Use item">🌶️</button><button data-k="emote" aria-label="Emote">👋</button></div>` : '')
    + `<div class="hint">A D or ← → run · W ↑ space jump · F punch · E item or station · H wave · C cheer · V hop</div>`;
  const sc = mount.querySelector('.sc');
  // The wall of the room: window, shelves, a pan rack and two swaying lanterns, behind the board.
  // They are page furniture, so they live outside the arena and never take a touch.
  const wall = document.createElement('div');
  wall.className = 'rp';
  wall.setAttribute('aria-hidden', 'true');
  wall.innerHTML = '<div class="beam"></div><div class="win"></div><img class="sh1" src="/rooms/bakery/shelf-jar.webp" alt=""><img class="sh2" src="/rooms/bakery/shelf-tins.webp" alt="">'
    + '<img class="rack" src="/rooms/bakery/rack.webp" alt=""><div class="lan l"><img src="/rooms/bakery/lantern.webp" alt=""><b></b></div><div class="lan r"><img src="/rooms/bakery/lantern.webp" alt=""><b></b></div>'
    + '<i class="dust"></i>';
  document.body.prepend(wall);
  // The bakery's own things, standing on the floor of the room: a flour shelf, the counter with its
  // bell, and the oven. The room does not stop at the board; this is the same place.
  const props = document.createElement('div');
  props.innerHTML = `
    <div class="pr stack" style="left:60px"><img class="sk" src="/rooms/bakery/sacks.webp" alt=""><img class="br" src="/rooms/bakery/barrel.webp" alt=""></div>
    <div class="pr ctr" style="left:375px"><img class="cn" src="/rooms/bakery/counter.webp" alt="">
      <img class="bk a" src="/rooms/bakery/basket-baguette.webp" alt=""><img class="bk b" src="/rooms/bakery/basket-croissant.webp" alt=""><img class="bk c" src="/rooms/bakery/basket-loaf.webp" alt="">
      <i class="steam"></i><b class="bell"><img class="a" src="/rooms/bakery/bell.webp" alt=""><img class="b" src="/rooms/bakery/bell-ring.webp" alt=""></b></div>
    <div class="pr stove" style="left:821px"><img class="ov" src="/rooms/bakery/oven.webp" alt=""><b class="mouth"></b><i class="fire"></i><i class="steam"></i></div>
    <span class="chip" hidden></span>`;
  sc.append(...props.children);
  const stationEl = { bell: sc.querySelector('.bell'), oven: sc.querySelector('.mouth') };
  const chip = sc.querySelector('.chip');
  const stationAt = {};
  const spotEls = new Map();
  const people = new Map();
  let state = null, toastFn = null, on = false;
  const me = { x: 500, y: 0, vy: 0, f: 1, keys: new Set(), sentX: -1, sentY: -1, sentF: 0, lastSent: 0, seen: false, item: '', stun: false, punchAt: 0 };

  // ---------------------------------------------------------------- reading the room's fragment
  const num = (v) => Number(v) || 0;
  function parse(el) {
    const s = { on: el.dataset.on === '1', you: el.dataset.you || '', now: num(el.dataset.now), people: [], spots: [], stations: [] };
    for (const i of el.querySelectorAll('i')) {
      s.people.push({ id: i.dataset.id, n: i.dataset.n, a: i.dataset.a, x: num(i.dataset.x), y: num(i.dataset.y), f: num(i.dataset.f) || 1, e: i.dataset.e || '', et: num(i.dataset.et), st: i.dataset.st === '1', pt: num(i.dataset.pt), it: i.dataset.it || '', h: num(i.dataset.h) });
    }
    for (const u of el.querySelectorAll('u')) s.stations.push({ t: u.dataset.t, at: num(u.dataset.at) });
    for (const b of el.querySelectorAll('b')) s.spots.push({ id: b.dataset.s, x: num(b.dataset.x), y: num(b.dataset.y), on: b.dataset.on === '1' });
    return s;
  }

  function layout() {
    const vh = window.innerHeight, vw = window.innerWidth;
    // The host shows the whole floor. A phone is too narrow for that, so it zooms in and follows you.
    k = role === 'play' ? Math.min(0.78, (0.3 * vh) / H) : Math.min(vw / W, (0.38 * vh) / H);
    mount.style.height = `${Math.round(H * k)}px`;
    document.documentElement.style.setProperty('--arena-h', on ? `${Math.round(H * k)}px` : '0px');
    document.body.classList.toggle('has-arena', on);
    place();
  }
  let k = 1, cam = 0;
  function place() {
    const vw = window.innerWidth, total = W * k;
    const want = role === 'play' && me.seen ? me.x * k - vw / 2 : (total - vw) / 2;
    const target = total <= vw ? (total - vw) / 2 : Math.min(Math.max(want, 0), total - vw);
    cam += (target - cam) * (total <= vw ? 1 : 0.2);
    sc.style.transform = `translateX(${(-cam).toFixed(1)}px) scale(${k})`;
  }
  window.addEventListener('resize', layout);

  function person(p) {
    let e = people.get(p.id);
    if (e) return e;
    const el = document.createElement('div');
    el.className = 'ap';
    el.innerHTML = '<div class="sh"></div><div class="fl"></div><span class="nt"></span>';
    el.querySelector('.nt').textContent = p.n;
    if (toastFn) el.querySelector('.fl').appendChild(toastFn(p.a, 64));
    sc.appendChild(el);
    e = { el, x: p.x, y: p.y, pt: p.pt, st: false, a: p.a };
    people.set(p.id, e);
    return e;
  }

  function playStation(id) {
    const el = stationEl[id];
    if (!el) return;
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
    const f = document.createElement('div');
    f.className = 'sfx';
    f.textContent = id === 'bell' ? 'ding!' : '🔥';
    f.style.top = id === 'bell' ? '-30px' : '-14px';
    el.parentElement.appendChild(f);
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
    state = s;
    document.body.dataset.theme = document.getElementById('stage')?.dataset.roomTheme || '';
    if (s.on !== on) {
      on = s.on;
      mount.hidden = !on;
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
      if (p.it) { if (!held) { held = document.createElement('div'); held.className = 'it'; e.el.appendChild(held); } held.textContent = ITEM[p.it] || '🎁'; }
      else if (held) held.remove();
      if (p.pt && p.pt !== e.pt && !(isMe && me.punchAt && Date.now() - me.punchAt < 400)) { e.el.classList.remove('punch'); void e.el.offsetWidth; e.el.classList.add('punch'); setTimeout(() => e.el.classList.remove('punch'), 300); }
      e.pt = p.pt;
      if (p.e && p.et !== e.et) { if (e.et !== undefined) emoteFx(e, p.e); e.et = p.et; }
      if (p.st && !e.st) fx(e, '💫');
      e.st = p.st;
      e.el.classList.toggle('stun', p.st);
      if (isMe) {
        const first = !me.seen;
        me.seen = true; me.item = p.it;
        if (first) { me.x = p.x; me.y = p.y; me.f = p.f; }
        if (p.st) { me.x = p.x; me.y = p.y; me.vy = 0; me.f = p.f; } // knocked back: the room moved you
        me.stun = p.st;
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
      if (!el) { el = document.createElement('div'); el.className = 'sp'; el.textContent = '🎁'; sc.appendChild(el); spotEls.set(sp.id, el); }
      el.style.left = `${sp.x}px`;
      el.style.bottom = `${30 + sp.y + 4}px`;
      el.classList.toggle('off', !sp.on);
    }
  }

  function updatePad() {
    const b = mount.querySelector('[data-k="use"]');
    if (b) b.textContent = ITEM[me.item] || '—';
  }

  // ---------------------------------------------------------------- your own toast
  function groundAt() { return 0; } // an open floor: nothing to land on but the floor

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
      let vx = 0;
      if (!me.stun) {
        if (me.keys.has('left')) vx -= 1;
        if (me.keys.has('right')) vx += 1;
      }
      if (vx) me.f = vx < 0 ? -1 : 1;
      me.x = Math.min(Math.max(me.x + vx * SPEED * dt, 0), W);
      const ground = groundAt(me.x, me.y);
      if (me.keys.has('up') && !me.stun && me.y <= ground + 1 && me.vy === 0) me.vy = JUMP;
      me.vy -= GRAVITY * dt;
      let ny = me.y + me.vy * dt;
      const g2 = groundAt(me.x, Math.max(me.y, ny));
      if (me.vy <= 0 && ny <= g2) { ny = g2; me.vy = 0; }
      me.y = Math.min(ny, MAXY);
      if (me.y >= MAXY && me.vy > 0) me.vy = 0;
      if (now - me.lastSent > SEND_MS && (Math.abs(me.x - me.sentX) > 0.5 || Math.abs(me.y - me.sentY) > 0.5 || me.f !== me.sentF)) {
        me.lastSent = now; me.sentX = me.x; me.sentY = me.y; me.sentF = me.f;
        send({ t: 'arena', x: Math.round(me.x), y: Math.round(me.y), f: me.f });
      }
    }
    if (role === 'play' && me.seen) {
      const st = !me.item && me.y < 90 ? STATIONS.find((t) => Math.abs(t.x - me.x) <= t.reach) : null;
      chip.hidden = !st;
      if (st) { chip.textContent = `E · ${st.label}`; chip.style.left = `${st.x}px`; }
    }
    for (const [id, e] of people) {
      const isMe = role === 'play' && id === state.you && me.seen;
      const tx = isMe ? me.x : e.tx, ty = isMe ? me.y : e.ty, f = isMe ? me.f : e.f;
      const k = isMe ? 1 : Math.min(1, dt * 14);
      const dx = tx - e.x;
      e.x += dx * k; e.y += (ty - e.y) * k;
      const moving = Math.abs(dx) > 1.2 || (isMe && (me.keys.has('left') || me.keys.has('right')) && !me.stun);
      const air = e.y > groundAt(e.x, e.y) + 3;
      e.el.classList.toggle('run', moving && !air);
      e.el.classList.toggle('air', air);
      e.el.style.setProperty('--f', f);
      e.el.style.transform = `translate(${e.x.toFixed(1)}px,${(-(30 + e.y)).toFixed(1)}px)`;
      e.el.style.zIndex = String(Math.round(1000 - e.y) + (isMe ? 2 : 0));
    }
  }

  // ---------------------------------------------------------------- input
  const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ' ': 'up' };
  const typing = () => { const t = document.activeElement; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };

  function punch() {
    if (!me.seen || me.stun) return;
    me.punchAt = Date.now();
    const e = people.get(state.you);
    if (e) { e.el.classList.remove('punch'); void e.el.offsetWidth; e.el.classList.add('punch'); setTimeout(() => e.el.classList.remove('punch'), 300); }
    send({ t: 'punch' });
  }
  function useItem() {
    if (!me.seen || me.stun || !me.item) return;
    if (me.item === 'butter') me.x = Math.min(Math.max(me.x + me.f * 260, 0), W);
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

  // ---------------------------------------------------------------- start
  const seenNode = (n) => (n.nodeType === 1 ? (n.id === 'arena-state' ? n : n.querySelector?.('#arena-state')) : null);
  new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) {
      const el = seenNode(n);
      if (el) apply(parse(el));
    }
  }).observe(document.body, { childList: true, subtree: true });
  const first = document.getElementById('arena-state');
  if (first) apply(parse(first));

  (window.Town ? window.Town.ready : Promise.resolve(null)).then((t) => {
    if (t) toastFn = t.toast;
    // Toasts drawn before the art metadata arrived get their sprites now.
    for (const [id, e] of people) {
      const fl = e.el.querySelector('.fl');
      if (toastFn && !fl.firstChild) fl.appendChild(toastFn(e.a, 64));
    }
  });
  requestAnimationFrame(loop);
})();
