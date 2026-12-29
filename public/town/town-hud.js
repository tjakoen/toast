// The heads-up display: the clock, the plaques, the help, map and settings sheets.

import { S } from './town-state.js';
import { HUD_CSS, camera, me, role, root, ui } from './town-core.js';
import { actionA, send } from './town-walk.js';

// ---------------------------------------------------------------- HUD

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
export const titleOf = (game) => S.meta.rings.find((r) => r.game === game)?.title || game;
// A building that hosts two games is named by the game.
const buildingOf = (game) => {
  const ring = S.meta.rings.find((r) => r.game === game);
  if (!ring) return game;
  return S.meta.rings.filter((r) => r.building === ring.building).length > 1 ? ring.title : ring.building;
};

function remaining() {
  if (!S.lastSync || !S.lastSync.ends) return null;
  return Math.max(0, Math.ceil((S.lastSync.ends - (Date.now() + S.serverOffset)) / 1000));
}

export function clockTick() {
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

export function hudUpdate() {
  if (!ui.lead || !S.lastSync) return;
  const s = S.lastSync;
  const text = s.lead ? `${buildingOf(s.lead)} leads, ${s.leadCount} of ${s.total}` : 'Walk into a glowing circle to vote';
  if (ui.leadText.textContent !== text) {
    ui.leadText.textContent = text;
    ui.lead.classList.remove('flash'); void ui.lead.offsetWidth; ui.lead.classList.add('flash');
  }
  if (ui.mini) {
    const dot = ui.mini.querySelector('i');
    const en = me.seen ? { x: me.x, y: me.y } : null;
    dot.hidden = !en;
    if (en) { dot.style.left = `${(en.x / S.meta.world.w) * 100}%`; dot.style.top = `${(en.y / S.meta.world.h) * 100}%`; }
  }
  clockTick();
}

export function buildHud() {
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
      <div class="hud plq mapbtn" role="button" tabindex="0" aria-pressed="false" style="left:172px;top:84px;height:28px;font-size:20px;gap:8px;cursor:pointer;pointer-events:auto"><span class="gold">&#9707;</span> Map</div>
      <div class="hud plq setbtn" role="button" tabindex="0" aria-haspopup="dialog" style="left:14px;top:84px;height:28px;font-size:20px;gap:8px;cursor:pointer;pointer-events:auto"><span class="gold">&#9881;</span> Settings</div>
      ${settingsSheet}`;
  } else {
    hud.innerHTML = `
      <div class="ui top">
        <button class="plq s title" type="button" style="flex:1;min-width:0;height:46px;flex-direction:column;align-items:flex-start;justify-content:center;overflow:hidden;background-color:transparent;text-align:left;cursor:pointer"><div style="font-size:clamp(14px,4vw,17px);white-space:nowrap;color:var(--plaque-text,#FBEFD2)">Toast Town <span class="gold" style="font-size:15px">?</span></div><div style="font-size:13px;color:var(--parchment-warm,#F3DDB0);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%"><span class="clock-label"></span> <span class="t gold"></span></div></button>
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
      if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !e.altKey && !(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && !S.hidden && camera.mode === 'frame') toggleMap();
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
    if (S.hidden || typing(e) || interactive()) return;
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
    list.replaceChildren(...S.meta.rings
      .slice().sort((a, b) => Number(S.meta.playable.includes(b.game)) - Number(S.meta.playable.includes(a.game)))
      .map((r) => {
        const ok = S.meta.playable.includes(r.game);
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
