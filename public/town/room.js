// The room kit's assembler. A room is a folder, /rooms/<id>/, with a room.json that says what hangs on
// its walls and what stands on its floor. This file turns that into elements, and nothing else in the
// app knows what a bakery is. See docs/room-kit.md for the format and for how to add a room.
(() => {
  const el = (tag, cls, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; };
  const at = (n) => `${n}%`;
  const frac = (n) => `${(n * 100).toFixed(3)}%`;

  async function load(id) {
    const r = await fetch(`/rooms/${id}/room.json`);
    if (!r.ok) throw new Error(`No room called ${id}`);
    return { id, ...(await r.json()) };
  }

  function build(room) {
    const url = (f) => `/rooms/${room.id}/${f}`;
    const themed = [];
    const stations = {};
    const platforms = [];

    // ---- the wall: layers placed in fractions of the picture, behind the board
    const wall = el('div', 'rk-wall');
    wall.setAttribute('aria-hidden', 'true');
    for (const l of room.wall || []) {
      let e;
      if (l.kind === 'sprite' || l.kind === 'sway') {
        e = el(l.kind === 'sway' ? 'div' : 'div', `rk-l rk-${l.kind}`, `left:${frac(l.x)};top:${frac(l.y)};width:${frac(l.w)};${l.delay ? `animation-delay:${l.delay}s;` : ''}`);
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

    // ---- the floor: props in arena units (0 to 1000 across), standing on the floor line
    const floor = el('div', 'rk-floor');
    for (const p of room.floor || []) {
      const box = el('div', `rk-prop ${p.flip ? 'flip' : ''}`, `left:${p.x}px;width:${p.w}px;${p.h ? `height:${p.h}px;` : ''}`);
      box.dataset.id = p.id;
      let first = true;
      for (const part of p.parts || []) {
        let e;
        const pos = `left:${at(part.x)};top:${at(part.y)};width:${at(part.w)};`;
        if (part.kind === 'img') {
          e = el('img', first && p.base ? 'rk-base' : 'rk-part', first && p.base ? '' : pos);
          e.src = url(part.src); e.alt = '';
        } else if (part.kind === 'fire') {
          e = el('i', 'rk-fire', pos + `background-image:url(${url('fire-strip.webp')})`);
        } else if (part.kind === 'steam') {
          e = el('i', 'rk-steam', pos + `background-image:url(${url('steam-strip.webp')});animation-delay:0s,${part.delay || 0}s`);
        } else if (part.kind === 'glow') {
          e = el('b', 'rk-oven-glow', pos);
          stations[part.station] = { el: e, box };
        } else if (part.kind === 'bell') {
          e = el('b', 'rk-bell', pos);
          const a = el('img', 'a'); a.src = url(part.src); a.alt = '';
          const b = el('img', 'b'); b.src = url(part.ring); b.alt = '';
          e.append(a, b);
          stations[part.station] = { el: e, box };
        }
        if (e) box.append(e);
        first = false;
      }
      floor.append(box);
    }

    function resolvePlatforms() {
      platforms.length = 0;
      for (const p of room.floor || []) {
        const box = floor.querySelector(`[data-id="${p.id}"]`);
        const h = box.offsetHeight;
        for (const q of p.platforms || []) {
          const x0 = p.x + ((p.flip ? 100 - q.x - q.w : q.x) / 100) * p.w;
          platforms.push({ x0, x1: x0 + (q.w / 100) * p.w, y: (q.y / 100) * h, of: p.id });
        }
      }
      return platforms;
    }

    function setTheme(t) {
      document.documentElement.style.setProperty('--room-bg', `url(${url((room.bg && (room.bg[t] || room.bg.day)) || 'bg-day.webp')})`);
      for (const img of themed) { const m = JSON.parse(img.dataset.themes); img.src = m[t] || img.dataset.base; }
      document.body.dataset.theme = t || '';
    }

    // The board is sized from the manifest so every room hangs it the same way.
    document.documentElement.style.setProperty('--rk-chain', `url(${url('chain.webp')})`);
    const b = room.board || {};
    document.documentElement.style.setProperty('--room-bw', `min(${(b.width || 0.56) * 100}vw, 98vh)`);
    document.documentElement.style.setProperty('--room-top', `${(b.top || 0.13) * 100}vh`);

    return { room, wall, floor, stations, platforms, resolvePlatforms, setTheme };
  }

  window.ToastRoom = { load, build };
})();
