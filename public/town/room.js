// The room kit's assembler. A room is a folder, /rooms/<id>/, with a room.json that says what hangs on
// its walls and what stands on its floor. This file turns that into one scene: a 1920 by 1080 stage
// holding the backdrop, the wall, the board, the floor props and the toasts, scaled as a single piece.
// Nothing in the scene scales on its own, so the furniture is always the size of the room around it.
// See docs/room-kit.md for the format and for how to add a room.
(() => {
  const el = (tag, cls, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; };
  const at = (n) => `${n}%`;
  const frac = (n) => `${(n * 100).toFixed(3)}%`;
  const STAGE = { w: 1920, h: 1080 };
  const UNIT = STAGE.w / 1000; // stage pixels per arena unit

  async function load(id) {
    const r = await fetch(`/rooms/${id}/room.json`, { cache: "no-cache" });
    if (!r.ok) throw new Error(`No room called ${id}`);
    return { id, ...(await r.json()) };
  }

  function scene(room, opts = {}) {
    const url = (f) => `/rooms/${room.id}/${f}`;
    const themed = [];
    const stations = {};
    const platforms = [];
    const play = opts.role === 'play';

    // Every backdrop, themed wall sprite, floor prop, clip strip and board image is loaded and
    // decoded before the room is revealed or its theme is swapped, so changing season never
    // shows a blank wall while the new painting arrives.
    const preloadUrls = new Set();
    const addPreload = (u) => { if (u) preloadUrls.add(u); };
    for (const f of Object.values(room.bg || {})) addPreload(url(f));
    addPreload(url('chain.webp'));
    addPreload(url('dust.webp'));
    addPreload(url('jam.webp'));
    addPreload(url('butter.webp'));
    for (const l of room.wall || []) {
      if (l.src) addPreload(url(l.src));
      for (const f of Object.values(l.themes || {})) addPreload(url(f));
    }
    if (!play) {
      addPreload(url('board.webp'));
      if ((room.board || {}).tray !== false) addPreload(url('tray.webp'));
    }
    for (const p of room.floor || []) {
      for (const part of p.parts || []) {
        if (part.src) addPreload(url(part.src));
        if (part.ring) addPreload(url(part.ring));
        if (part.kind === 'clip' && room.clips && room.clips[part.clip]) addPreload(url(room.clips[part.clip].src));
      }
    }
    const preload = () => Promise.all([...preloadUrls].map((src) => new Promise((resolve) => {
      const im = new Image();
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(finish, finish); };
      im.onerror = finish;
      im.src = src;
      if (im.complete && im.naturalWidth) finish();
    }))).then(() => undefined);

    const root = el('div', 'rk-scene');
    root.setAttribute('aria-hidden', 'true');
    const stage = el('div', 'rk-stage', `width:${STAGE.w}px;height:${STAGE.h}px`);
    const bg = el('img', 'rk-bg'); bg.alt = ''; stage.append(bg);

    // ---- the wall: layers placed in fractions of the stage
    const wall = el('div', 'rk-wall');
    for (const l of room.wall || []) {
      let e;
      if (l.kind === 'sprite' || l.kind === 'sway') {
        e = el('div', `rk-l rk-${l.kind}`, `left:${frac(l.x)};top:${frac(l.y)};width:${frac(l.w)};${l.tilt ? `transform:perspective(1100px) rotateY(${l.tilt}deg);transform-origin:${l.tilt < 0 ? '0' : '100%'} 50%;` : ''}${l.delay ? `animation-delay:${l.delay}s;` : ''}`);
        const img = el('img'); img.src = url(l.src); img.alt = '';
        if (l.themes) { img.dataset.base = url(l.src); img.dataset.themes = JSON.stringify(Object.fromEntries(Object.entries(l.themes).map(([k, v]) => [k, url(v)]))); themed.push(img); }
        e.append(img);
        if (l.glow) e.append(el('b', 'rk-glow'));
      } else if (l.kind === 'beam') {
        e = el('div', `rk-l rk-beam ${l.from === 'right' ? 'from-right' : ''}`, `left:${frac(l.x)};top:${frac(l.y)};width:${frac(l.w)};height:${frac(l.h)}`);
      } else if (l.kind === 'dust') {
        e = el('i', 'rk-l rk-dust', `left:${frac(l.x)};top:${frac(l.y)};width:${frac(l.w)};background-image:url(${url('dust.webp')})`);
      }
      if (e) wall.append(e);
    }
    stage.append(wall);

    // ---- the board: a painted object on two chains, with a tray. Only the host sees it; the game's own
    // text is laid over its slate by the page (see slate() below).
    const b = room.board || {};
    const bw = (b.width || 0.56) * STAGE.w, bx = (STAGE.w - bw) / 2, by = (b.top || 0.035) * STAGE.h, bh = bw * 611 / 1000;
    if (!play) {
      const board = el('div', 'rk-board', `left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px`);
      for (const h of b.hang || [0.206, 0.79]) board.append(el('i', 'rk-hang', `left:${frac(h)};background-image:url(${url('chain.webp')})`));
      const frame = el('img', 'rk-frame'); frame.src = url('board.webp'); frame.alt = '';
      board.append(frame);
      if (b.tray !== false) { const tray = el('img', 'rk-tray'); tray.src = url('tray.webp'); tray.alt = ''; board.append(tray); }
      stage.append(board);
    }

    // ---- the floor: props in arena units (0 to 1000 across), standing on the floor line. Toasts live
    // here too, so they are in the same space as the props they stand on.
    const floor = el('div', 'rk-floor', `top:${STAGE.h * (1 - (room.floorY || 0.06))}px;transform:scale(${UNIT})`);
    for (const p of room.floor || []) {
      const box = el('div', `rk-prop ${p.flip ? 'flip' : ''}`, `left:${p.x}px;width:${p.w}px;${p.h ? `height:${p.h}px;` : ''}`);
      box.dataset.id = p.id;
      if (p.base !== false) box.append(el('i', 'rk-cs'));
      let first = true;
      for (const part of p.parts || []) {
        let e;
        const pos = `left:${at(part.x)};top:${at(part.y)};width:${at(part.w)};`;
        if (part.kind === 'img') {
          e = el('img', first && p.base ? 'rk-base' : 'rk-part', first && p.base ? '' : pos);
          e.src = url(part.src); e.alt = '';
        } else if (part.kind === 'clip') {
          // A clip is a strip of equal frames played at a steady rate. The scene file says how many, how big
          // and how fast, so a new moving thing is data, not CSS.
          const c = room.clips[part.clip];
          e = el('i', 'rk-clip' + (c.rise ? ' rises' : ''), pos + `aspect-ratio:${c.w}/${c.h};background-image:url(${url(c.src)});background-size:${c.frames * 100}% 100%;` +
            `--end:${(c.frames / (c.frames - 1)) * 100}%;` + (c.glow ? `filter:drop-shadow(0 0 6px ${c.glow});` : '') +
            `animation:rk-clip ${c.frames / c.fps}s steps(${c.frames}) infinite${c.rise ? `,rk-rise ${c.rise.seconds}s linear infinite;--rise:${c.rise.px}px;opacity:0` : ''};` +
            (part.delay ? `animation-delay:0s,${part.delay}s;` : ''));
        } else if (part.kind === 'smoke') {
          e = el('div', 'rk-smoke', pos);
          for (let i = 0; i < 5; i++) e.append(el('i', '', `animation-delay:${-i * 1.3}s;left:${(i % 3) * 22 + 6}%`));
        } else if (part.kind === 'glow') {
          e = el('b', 'rk-oven-glow', pos);
          stations[part.station] = { el: e, box };
        } else if (part.kind === 'bell') {
          e = el('b', 'rk-bell', pos);
          const a = el('img', 'a'); a.src = url(part.src); a.alt = '';
          const r = el('img', 'b'); r.src = url(part.ring); r.alt = '';
          e.append(a, r);
          stations[part.station] = { el: e, box };
        }
        if (e) box.append(e);
        first = false;
      }
      floor.append(box);
    }
    stage.append(floor);

    // Light and grade over the whole room, toasts included, so nothing looks pasted on: the oven's warm
    // flicker, the window's cool light, one colour grade, and a few motes of flour in the air.
    const lights = el('div', 'rk-lights');
    const floorTop = STAGE.h * (1 - (room.floorY || 0.06));
    const ov = (room.stations || []).find((t) => t.id === 'oven');
    if (ov) lights.append(el('div', 'rk-firelight', `left:${ov.x * UNIT}px;top:${floorTop - 110}px`));
    const win = (room.wall || []).find((l) => /window/.test(l.src || ''));
    if (win) lights.append(el('div', 'rk-daylight', `left:${(win.x + win.w / 2) * STAGE.w}px;top:${(win.y + 0.08) * STAGE.h}px`));
    stage.append(lights, el('div', 'rk-grade'));
    for (let i = 0; i < 14; i++) {
      stage.append(el('i', 'rk-mote', `left:${(i * 137 % 100) * 0.19 * 10}px;top:${300 + (i * 61 % 100) * 6}px;animation-delay:${-(i * 1.9)}s;animation-duration:${12 + (i % 5) * 3}s`));
    }
    root.append(stage);

    function resolvePlatforms() {
      platforms.length = 0;
      // The surface height is written in the scene file (top, in arena units), so the screen stands on the same
      // numbers the server checks. Older files without it fall back to the measured picture height.
      for (const p of room.floor || []) {
        const box = floor.querySelector(`[data-id="${p.id}"]`);
        const h = box.offsetHeight;
        for (const q of p.platforms || []) {
          const x0 = p.x + ((p.flip ? 100 - q.x - q.w : q.x) / 100) * p.w;
          platforms.push({ x0, x1: x0 + (q.w / 100) * p.w, y: typeof q.top === 'number' ? q.top : (q.y / 100) * h, of: p.id });
        }
      }
      return platforms;
    }

    // On a screen that is not 16 by 9 the stage letterboxes. The bars carry on the picture's own top and bottom
    // edge colours, so the ceiling and the floorboards seem to run on past the frame.
    function edges() {
      try {
        const w = bg.naturalWidth, h = bg.naturalHeight;
        if (!w) return;
        const c = document.createElement('canvas'); c.width = c.height = 1;
        const g = c.getContext('2d', { willReadFrequently: true });
        const avg = (sy, sh) => { g.clearRect(0, 0, 1, 1); g.drawImage(bg, 0, sy, w, sh, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]} ${d[1]} ${d[2]})`; };
        root.style.setProperty('--rk-top', avg(0, Math.max(2, h * 0.01)));
        root.style.setProperty('--rk-bot', avg(h - Math.max(2, h * 0.01), Math.max(2, h * 0.01)));
      } catch { /* a tainted canvas leaves the bars the default brown */ }
    }
    bg.addEventListener('load', edges);

    function setTheme(t) {
      const wantBg = url((room.bg && (room.bg[t] || room.bg.day)) || 'bg-day.webp');
      if (bg.getAttribute('src') !== wantBg) bg.src = wantBg;
      for (const img of themed) {
        const m = JSON.parse(img.dataset.themes);
        const want = m[t] || img.dataset.base;
        if (img.getAttribute('src') !== want) img.src = want;
      }
    }

    // Scale the stage to the screen as one piece. The host sees the whole room. A phone is too narrow for
    // that, so it sees a window onto the floor that follows your toast; everything still scales together.
    const css = document.documentElement.style;
    css.setProperty('--rk-chain', `url(${url('chain.webp')})`);
    function fit(camX) {
      const vw = innerWidth, vh = innerHeight;
      let s, tx, ty;
      if (play) {
        // The whole phone is the room. The floor sits just above the controls, the board hangs over the
        // wall, and the camera follows your toast.
        s = vh / STAGE.h;
        const cx = camX === undefined ? 500 : camX;
        tx = window.ToastCamera.slide(vw, STAGE.w, s, cx * UNIT);
        ty = (vh - 104) - STAGE.h * (1 - (room.floorY || 0.06)) * s;
        css.setProperty('--scene-h', '104px');
        root.style.cssText = 'background:#7a5230';
      } else {
        ({ s, tx, ty } = window.ToastCamera.letterbox(vw, vh, STAGE.w, STAGE.h));
        css.setProperty('--scene-h', '0px');
        root.style.cssText = '';
        // the slate: where the game's own text goes, in screen pixels
        const sl = b.slate || [0.075, 0.155, 0.85, 0.735];
        css.setProperty('--slate-l', `${tx + (bx + sl[0] * bw) * s}px`);
        css.setProperty('--slate-t', `${ty + (by + sl[1] * bh) * s}px`);
        css.setProperty('--slate-w', `${sl[2] * bw * s}px`);
        css.setProperty('--slate-h', `${sl[3] * bh * s}px`);
      }
      stage.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s})`;
      return s;
    }

    const fx = { firelight: lights.querySelector('.rk-firelight'), board: stage.querySelector('.rk-board') };
    return { room, root, stage, floor, fx, stations, platforms, resolvePlatforms, setTheme, preload, fit, unit: UNIT };
  }

  window.ToastRoom = { load, scene };
})();
