// Constants, the shadow root and the shared HUD stylesheet. Every other town module reads from here.

import { S } from './town-state.js';

export const mount = document.getElementById('town');
export const role = mount?.dataset.role === 'play' ? 'play' : 'host';
export const root = mount ? mount.attachShadow({ mode: 'open' }) : null;
export const query = new URLSearchParams(location.search);

export const SPEED = 330; // world units per second
export const DEPTH_FIX = 1.25; // the ground is tilted, so walking "up" the screen is foreshortened
export const SEND_MS = 90;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EMOJI = { wave: '👋', hop: '🦘', cheer: '🎉', sit: '😌' };

export const HUD_CSS = `
  .hud,.ui{position:absolute;z-index:6;color:var(--plaque-text,#FBEFD2);font-family:Redaction,'Times New Roman',Georgia,serif}
  .plq{border:22px solid transparent;border-image:url(/art/plaque-brass.webp) 40 46 fill / 22px 24px stretch;padding:0 4px;display:flex;align-items:center}
  .plq.s{border-width:12px;border-image-width:12px 14px;padding:0 6px}
  /* The title holds two lines, so its frame is thinner than the other small plaques. */
  .plq.s.title{border-width:8px 9px;border-image-width:10px 12px;padding:0 3px;line-height:1.2;font-family:Redaction,Georgia,serif}
  /* On a narrow phone the map button gives up width so the title fits beside it. */
  @media (max-width:420px){.ui.top .mini{width:76px;height:56px}.ui.top .mini img{width:70px;height:50px}.ui.top{gap:5px}}
  @media (max-width:340px){.ui.top .me{width:48px}.ui.top .me span + span{display:none}}
  .hud .tit{font:400 30px var(--font-accent,Redaction),Redaction,serif;color:var(--toast-glow,#F3D27A);text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414)}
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
  .mini{width:110px;height:70px;padding:0;cursor:pointer;border:3px solid var(--toast-wood-edge,#3E2414);border-radius:10px;box-shadow:inset 0 0 0 2px var(--toast-trim,#D9B25C),0 3px 0 var(--toast-wood-edge,#3E2414);overflow:hidden;background:var(--leaf,#8EB656);position:relative;flex:none}
  .mini img{width:104px;height:64px;object-fit:cover;display:block}
  .mini i{position:absolute;width:9px;height:9px;margin:-5px 0 0 -5px;border-radius:50%;background:#FFE08A;border:2px solid var(--toast-wood-edge,#3E2414);animation:dotp 1s ease-in-out infinite alternate}
  @keyframes dotp{to{transform:scale(1.4)}}
  .ui.strip{left:12px;right:12px;top:calc(max(14px,env(safe-area-inset-top)) + 82px)}
  .shade{position:absolute;left:0;right:0;bottom:0;height:290px;background:linear-gradient(180deg,rgba(62,36,20,0),rgba(62,36,20,.5) 45%);z-index:5;pointer-events:none}
  .joy{left:16px;bottom:calc(86px + env(safe-area-inset-bottom));width:150px;height:150px;touch-action:none}
  .joy img{width:150px;height:150px;display:block;pointer-events:none}
  .joy svg{position:absolute;inset:0;pointer-events:none}
  .knob{position:absolute;left:47px;top:47px;width:56px;height:56px;border-radius:28px;background:radial-gradient(circle at 40% 35%,var(--butter-light,#FFE7A0),var(--toast-trim,#D9B25C) 70%);border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:0 4px 0 var(--toast-wood-edge,#3E2414);pointer-events:none}
  .btns{right:18px;bottom:calc(92px + env(safe-area-inset-bottom));width:178px;height:150px}
  .btn{position:absolute;border-radius:999px;border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 -5px 0 rgba(0,0,0,.25),inset 0 3px 0 rgba(255,255,255,.35),0 4px 0 var(--toast-wood-edge,#3E2414);color:#fff;font:400 13px/1.05 Redaction,serif;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation;transition:transform .08s}
  .btn:active,.btn.down{transform:translateY(4px);box-shadow:inset 0 -3px 0 rgba(0,0,0,.25),inset 0 3px 0 rgba(255,255,255,.35),0 0 0 var(--toast-wood-edge,#3E2414)}
  .btn b{font:400 24px/1 Redaction,serif}
  .btn.a{right:0;top:20px;width:100px;height:100px;background:var(--toast-matcha,#5BAA4A);font-size:15px}
  .btn.b{left:0;top:0;width:64px;height:64px;background:var(--toast-jam,#D9534F)}
  .btn.y{left:8px;bottom:0;width:64px;height:64px;background:var(--sun,#E8B93A);color:var(--wood-ink-deep,#3B2414)}
  .btn.b b,.btn.y b{font-size:19px}
  .me,.gear{background-color:transparent;width:64px;height:70px;flex:none;flex-direction:column;justify-content:center;gap:2px;padding:0 4px;font:400 14px/1.05 Redaction,serif;color:var(--plaque-text,#FBEFD2);cursor:pointer;text-align:center}
  .me .gold,.gear .gold{font-size:20px}
  .gear{width:48px;font-size:12px}
  .setrow{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0;padding:6px 8px 6px 14px;border-radius:12px;border:2px solid var(--toast-wood-edge,#3E2414);background:var(--plaque-paper,#FFF6DE);color:var(--wood-ink-deep,#3B2414);font:400 18px Redaction,serif}
  .setrow select{font:inherit;padding:7px 9px;border-radius:10px;border:2px solid var(--toast-wood-edge,#3E2414);background:var(--parchment,#F7E7C4);color:var(--wood-ink-deep,#3B2414);cursor:pointer}
  /* The modal: the same cream card, wood border, gold ring and round close button as every other panel (public/styles/modal.css). */
  .sheet{position:absolute;inset:0;z-index:20;background:rgba(40,24,12,.6);display:flex;align-items:center;justify-content:center;padding:16px;animation:fadein .2s}
  .sheet[hidden]{display:none}
  .sheet .card{position:relative;width:min(400px,100%);max-height:84%;overflow:auto;background:var(--parchment,#F7E7C4);color:var(--wood-ink-deep,#3B2414);border:4px solid var(--toast-wood-edge,#3E2414);border-radius:20px;box-shadow:inset 0 0 0 3px var(--toast-trim,#D9B25C),0 10px 30px rgba(0,0,0,.45);padding:18px 18px 16px;font-family:Redaction,serif;animation:rise .25s ease-out}
  .card .x{position:absolute;right:10px;top:10px;width:34px;height:34px;border-radius:50%;border:2px solid var(--toast-wood-edge,#3E2414);background:var(--toast-trim,#D9B25C);color:var(--wood-ink-deep,#3B2414);font:400 22px/1 Redaction,serif;cursor:pointer;padding:0}
  .card .sub{margin:-6px 0 10px;font-size:14px;color:var(--wood-mid,#7E5232)}
  .how{list-style:none;margin:0 0 6px;padding:0;font-size:16px;line-height:1.3}
  .how li{margin:7px 0}
  .how b{display:block;font:400 17px var(--font-accent,Redaction),Redaction,serif;color:var(--wood-mid,#7E5232)}
  .card h3{margin:0 40px 10px 0;font:400 24px var(--font-accent,Redaction),Redaction,serif}
  .card .row{display:flex;width:100%;align-items:center;justify-content:space-between;gap:10px;margin:6px 0;padding:11px 14px;border-radius:12px;border:2px solid var(--toast-wood-edge,#3E2414);background:var(--plaque-paper,#FFF6DE);font:400 18px Redaction,serif;color:var(--wood-ink-deep,#3B2414);cursor:pointer;text-align:left}
  .card .row[disabled]{opacity:.5;cursor:default}
  .card .row small{color:var(--wood-mid,#7E5232);font-size:13px}
  @keyframes fadein{from{opacity:0}}
  @keyframes rise{from{transform:translateY(20px) scale(.97);opacity:0}}
  .banner{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:9;text-align:center;pointer-events:none;animation:bannerin 1.7s ease-out forwards}
  .banner .big{font:400 54px var(--font-accent,Redaction),Redaction,serif;color:var(--toast-glow,#F3D27A);text-shadow:0 4px 0 var(--toast-wood-edge,#3E2414),0 0 24px rgba(0,0,0,.4);white-space:nowrap}
  .banner .sub{font:400 22px Redaction,serif;color:var(--plaque-text,#FBEFD2);text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414);margin-top:4px}
  @keyframes bannerin{0%{transform:translate(-50%,-30%) scale(.4);opacity:0}18%{transform:translate(-50%,-50%) scale(1.1);opacity:1}28%{transform:translate(-50%,-50%) scale(1)}85%{opacity:1}100%{transform:translate(-50%,-62%) scale(1);opacity:0}}
  .stage.dim .cam{filter:saturate(.9) brightness(.92)}
  @media (min-width:700px){.ui.strip{left:50%;right:auto;width:420px;transform:translateX(-50%)}}
  @media (prefers-reduced-motion:reduce){.banner{animation:none}.mini i,.clock.urgent .t{animation:none}}
`;

S.meta = null;
S.stage = null;
S.cam = null;
S.people = null;
S.ready = false;
S.sock = null;
S.lastSync = null;
S.serverOffset = 0;
S.season = '';
S.youId = '';
S.phase = '';
S.hidden = true;
S.shownEarly = false;
S.leadGame = '';
export const entries = new Map();
export const ringEls = new Map();
export const labelEls = new Map();
const counts = new Map();
export const me = { x: 0, y: 0, moved: false, face: 1, seen: false, joyX: 0, joyY: 0, keys: new Set(), go: null, lastSent: 0, sentX: -1, sentY: -1 };
export const camera = { x: 0, y: 0, z: 0.5, fitted: false, intro: 0, mode: 'fit' };
export const ui = {};
