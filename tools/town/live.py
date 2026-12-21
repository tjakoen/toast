"""The live town scene: the painted town as one static file the host and phone pages load.

gen.py calls build() in 'live' mode. The scene is drawn once here and cached by the browser; the room only
sends a small data fragment (src/fragments.ts townState) and public/town/town.js moves the toasts, the rings
and the camera. Nothing here knows a player.
"""
import json, os

LIVE_CSS = """
:host{display:block;position:absolute;inset:0;overflow:hidden}
.stage{position:absolute;inset:0;width:auto;height:auto;touch-action:none;user-select:none;-webkit-user-select:none}
.stage:not(.ready) *{animation-play-state:paused !important}
.stage:not(.ready) .loader,.stage:not(.ready) .loader *{animation-play-state:running !important}
.cam{width:100%;height:100%;transform:translate(var(--camx,0px),var(--camy,0px)) scale(var(--zoom,.5));will-change:transform}
.world{left:50%;margin-left:-1100px}
.loader{animation:none}
.loader .fill{animation:none;transition:width .2s}
:host([data-dark]) .ground{filter:brightness(.65) saturate(.8)}

/* tap the ground to walk there: only the ground takes the pointer, so the click lands in world units */
.ground{pointer-events:auto;cursor:pointer}
.ground *,.world .bb,.world .season,.world .rl,#people *{pointer-events:none}

/* people */
#people{position:absolute;left:0;top:0;transform-style:preserve-3d}
.pm{position:absolute;transform-style:preserve-3d;transition:left .11s linear,top .11s linear}
.pm .flip{position:relative;width:100%;height:100%;transform:scaleX(calc(var(--f,1) * -1));transform-style:preserve-3d;transition:transform .16s ease-out}
.pm.off{opacity:.4;filter:grayscale(.7)}
.pm .ch .fl{animation:none}
.pm.idle .ch .fl{animation:breathe 2.4s ease-in-out infinite}
.pm .ch .tw .lg{transition:transform .15s}
/* A flat wrapper clips anything drawn above the sprite box, which cut off every hat. */
.pm .tw{transform-style:preserve-3d}
.pm .tw img.hat{transform:translateZ(1px)}
.pm.walk .ch .fl{animation:none}
.pm.hopping .ch .fl{animation:hop .55s ease-out 2}
.pm .nt{font-size:14px;padding:1px 8px;max-width:150px;overflow:hidden;text-overflow:ellipsis}
.pm.me .nt{background:linear-gradient(#F6D36B,#D9A83A);color:#3B2414;box-shadow:inset 0 0 0 1.5px #FFF3C4}
.pm .yr{position:absolute;left:-34px;top:-14px;width:68px;height:28px;border-radius:50%;border:3px solid #FFE08A;box-shadow:0 0 14px rgba(255,224,138,.9);animation:youpulse 1.4s ease-in-out infinite alternate}
@keyframes youpulse{from{transform:scale(.85);opacity:.55}to{transform:scale(1.12);opacity:1}}
.emo{position:absolute;left:50%;top:-92px;font-size:38px;line-height:1;pointer-events:none;animation:emo 2.2s ease-out forwards;filter:drop-shadow(0 3px 0 rgba(62,36,20,.35))}
@keyframes emo{0%{transform:translate(-50%,16px) scale(.3);opacity:0}14%{transform:translate(-50%,-2px) scale(1.25);opacity:1}30%{transform:translate(-50%,-6px) scale(1)}85%{transform:translate(-50%,-30px) scale(1);opacity:1}100%{transform:translate(-50%,-46px) scale(.9);opacity:0}}
.spawn-in{animation:spawnin .5s cubic-bezier(.2,1.4,.4,1) both}
@keyframes spawnin{from{transform:scale(.2);opacity:0}to{transform:none;opacity:1}}

/* vote circles */
.ring{transition:box-shadow .3s,background .3s,transform .3s,opacity .3s}
.ring.soon{border-color:rgba(255,243,196,.55);background:none;box-shadow:none;opacity:.7}
.ring.on{transform:scale(1.03)}
.ring.lead{animation:glow 1.1s ease-in-out infinite alternate;border-style:solid}
.rl{pointer-events:none}
.rl .rt{position:absolute;left:0;bottom:0;transform:translateX(-50%);white-space:nowrap;background:linear-gradient(#7E5232,#5E3A21);border:2px solid #3E2414;box-shadow:inset 0 0 0 1.5px #D9B25C;border-radius:14px;padding:3px 14px;font:400 22px/1.2 SERIFVAR;color:#FBEFD2;display:flex;gap:8px;align-items:center;transition:transform .25s}
.rl .rn{display:none;min-width:28px;height:28px;border-radius:14px;background:#F3D27A;color:#3B2414;align-items:center;justify-content:center;font:400 20px SERIFVAR;padding:0 6px}
.rl.on .rn{display:inline-flex}
.rl.lead .rt{transform:translateX(-50%) scale(1.14);background:linear-gradient(#F6D36B,#D9A83A);color:#3B2414}
.rl.pop .rn{animation:rnpop .4s ease-out}
@keyframes rnpop{40%{transform:scale(1.6)}}
.rl.soon .rt{opacity:.85}
.rl .sn{font-size:14px;color:#F3DDB0;letter-spacing:.06em;text-transform:uppercase}
.rl.lead .sn{color:#3B2414}

/* debug: ?blocks */
.dbg{position:absolute;background:rgba(255,0,0,.28);border:2px solid rgba(255,0,0,.8)}

/* a win burst when the game is picked */
.burst{position:absolute;inset:0;pointer-events:none;z-index:7;overflow:hidden}
.burst i{position:absolute;left:50%;top:44%;width:12px;height:18px;border-radius:3px;background:var(--c);animation:confetti 1.5s cubic-bezier(.1,.7,.3,1) forwards}
@keyframes confetti{from{transform:translate(0,0) rotate(0);opacity:1}to{transform:translate(var(--dx),var(--dy)) rotate(var(--r));opacity:0}}
@media (prefers-reduced-motion: reduce){.pm{transition:none}.burst{display:none}}
"""


def build(ROOT, CH, HATS, size, SERIF, G, B, PAMB, SMOKE, rings, blocks, titles_playable, SEASON, SEASON_FX, SEASON_CSS, CSS, LOADER_CSS, LOADER_HTML, bb, U):
    ring_html = ''
    lab_html = ''
    for r in rings:
        soon = '' if r['game'] in titles_playable else ' soon'
        x, y, rx, ry = r['x'], r['y'], r['rx'], r['ry']
        ring_html += f'<div class="ring{soon}" data-g="{r["game"]}" style="left:{x - rx}px;top:{y - ry}px;width:{rx * 2}px;height:{ry * 2}px"></div>'
        tail = '<span class="sn">soon</span>' if soon else '<span class="rn">0</span>'
        lab_html += (f'<div class="bb rl{soon}" data-g="{r["game"]}" style="left:{x}px;top:{y + ry * .62:.0f}px;width:0;height:0;--lift:0px">'
                     f'<span class="rt">{r["title"]}{tail}</span></div>')
    meta = {
        'world': {'w': 2200, 'h': 1500}, 'spawn': {'x': 1100, 'y': 1060}, 'cw': 64,
        'rings': rings, 'blocks': blocks, 'playable': sorted(titles_playable),
        'chars': CH, 'hats': {k: v for k, v in HATS.items() if not k.startswith('_')},
        'hatSizes': {k: list(size(f'hat-{k}')) for k in HATS if not k.startswith('_')},
        'bodyUrl': '/art/{base}-body.webp', 'legUrl': '/art/{base}-leg{side}.webp', 'hatUrl': '/art/hat-{hat}.webp',
    }
    css = CSS + SEASON_CSS + LOADER_CSS + LIVE_CSS.replace('SERIFVAR', SERIF)
    html = (f'<style>{css}</style>'
            f'<div class="stage" role="application" aria-label="Toast Town"><div class="cam"><div class="world">{G}{ring_html}{B}{PAMB}{SMOKE}{lab_html}<div id="people"></div>{SEASON}</div></div>'
            f'{SEASON_FX}<div class="burst" aria-hidden="true"></div>{LOADER_HTML}</div>'
            f'<script type="application/json" id="town-meta">{json.dumps(meta, separators=(",", ":"), ensure_ascii=False)}</script>')
    open(os.path.join(ROOT, 'public', 'town', 'town-scene.html'), 'w').write(html)
