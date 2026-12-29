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
/* Night: tint the grass through its tokens so the ground and the apron stay the same color. A brightness filter on the ground alone left a hard dark rectangle in the lighter apron. */
:host([data-dark]) .stage:not([data-season="halloween"]):not([data-season="christmas"]):not([data-season="valentines"]):not([data-season="easter"]){--g-grass:#5A7439;--g-patch:#6A8345;--g-patch2:#4E6B2B;--g-tuft:#456226}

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
.pm.me .nt{background:linear-gradient(var(--gold,#F6D36B),var(--brass-deep,#D9A83A));color:var(--wood-ink-deep,#3B2414);box-shadow:inset 0 0 0 1.5px var(--parchment-glow,#FFF3C4)}
.pm .yr{position:absolute;left:-34px;top:-14px;width:68px;height:28px;border-radius:50%;border:3px solid #FFE08A;box-shadow:0 0 14px rgba(255,224,138,.9);animation:youpulse 1.4s ease-in-out infinite alternate}
@keyframes youpulse{from{transform:scale(.85);opacity:.55}to{transform:scale(1.12);opacity:1}}
.emo{position:absolute;left:50%;top:-92px;font-size:38px;line-height:1;pointer-events:none;animation:emo 2.2s ease-out forwards;filter:drop-shadow(0 3px 0 rgba(62,36,20,.35))}
@keyframes emo{0%{transform:translate(-50%,16px) scale(.3);opacity:0}14%{transform:translate(-50%,-2px) scale(1.25);opacity:1}30%{transform:translate(-50%,-6px) scale(1)}85%{transform:translate(-50%,-30px) scale(1);opacity:1}100%{transform:translate(-50%,-46px) scale(.9);opacity:0}}
.spawn-in{animation:spawnin .5s cubic-bezier(.2,1.4,.4,1) both}
@keyframes spawnin{from{transform:scale(.2);opacity:0}to{transform:none;opacity:1}}

/* vote circles */
.ring{transition:box-shadow .3s,background .3s,transform .3s,opacity .3s}
.ring.soon{display:none}
.ring.on{transform:scale(1.03)}
.ring.lead{animation:glow 1.1s ease-in-out infinite alternate;border-style:solid}
.rl{pointer-events:none}
.rl .rt{position:absolute;left:0;bottom:0;transform:translateX(-50%);white-space:nowrap;background:linear-gradient(var(--wood-mid,#7E5232),var(--crust-mid,#5E3A21));border:calc(2px / var(--zoom,.6)) solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 0 0 calc(1.5px / var(--zoom,.6)) var(--brass,#D9B25C);border-radius:calc(10px / var(--zoom,.6));padding:calc(2.5px / var(--zoom,.6)) calc(7px / var(--zoom,.6));font:400 calc(12px / var(--zoom,.6))/1.15 SERIFVAR;color:var(--plaque-text,#FBEFD2);display:flex;gap:calc(5px / var(--zoom,.6));align-items:center;justify-content:center;line-height:1;transition:transform .25s}
.rl .rn{display:none;min-width:calc(19px / var(--zoom,.6));height:calc(19px / var(--zoom,.6));border-radius:calc(10px / var(--zoom,.6));background:var(--gold-soft,#F3D27A);color:var(--wood-ink-deep,#3B2414);align-items:center;justify-content:center;font:400 calc(12px / var(--zoom,.6))/1 SERIFVAR;padding:0 calc(4px / var(--zoom,.6))}
.rl.on .rn{display:inline-flex}
.rl.lead .rt{transform:translateX(-50%) scale(1.14);background:linear-gradient(var(--gold,#F6D36B),var(--brass-deep,#D9A83A));color:var(--wood-ink-deep,#3B2414)}
.rl.pop .rn{animation:rnpop .4s ease-out}
@keyframes rnpop{40%{transform:scale(1.6)}}
/* Unbuilt games get no label: a sign for something nobody can vote on only crowds the town. */
.rl.soon{display:none}
.rl .sn{display:none}
.rl.lead .sn{color:var(--wood-ink-deep,#3B2414)}


/* the oven's chimney smoke, the fountain's water */
  .puff{position:absolute;width:34px;height:30px;margin:-15px 0 0 -17px;background:center/contain no-repeat;pointer-events:none;opacity:0;animation:puff 4.4s ease-out infinite}
@keyframes puff{0%{transform:translate(0,0) scale(.5);opacity:0}12%{opacity:.85}100%{transform:translate(26px,-120px) scale(2.6);opacity:0}}
.fountain .dr{position:absolute;width:7px;height:9px;margin:-4px 0 0 -3px;border-radius:50% 50% 55% 55%;background:rgba(214,240,255,.95);box-shadow:0 0 3px rgba(255,255,255,.9);pointer-events:none;opacity:0;animation:drop 1.5s cubic-bezier(.3,.7,.5,1) infinite}
@keyframes drop{0%{transform:translate(0,0);opacity:0}12%{opacity:1}55%{transform:translate(calc(var(--dx) * .6),-34px);opacity:1}100%{transform:translate(var(--dx),56px);opacity:0}}
.fountain .rp{position:absolute;width:44px;height:16px;margin:-8px 0 0 -22px;border-radius:50%;border:2px solid rgba(255,255,255,.75);pointer-events:none;opacity:0;animation:ripple 2.2s ease-out infinite}
@keyframes ripple{0%{transform:scale(.2);opacity:.9}100%{transform:scale(1.4);opacity:0}}
.fountain>img{animation:shimmer 3.2s ease-in-out infinite}
@keyframes shimmer{0%,100%{filter:brightness(1)}50%{filter:brightness(1.07) saturate(1.08)}}
.flipx>img{transform:scaleX(-1)}

/* the town breathes: trees sway, bushes rustle, bunting flutters, leaves drift. Only the img moves, so placement stays put. */
.bb.tree>img{transform-origin:50% 97%;animation:sway 6.2s ease-in-out infinite}
.bb.tree:nth-of-type(3n)>img{animation-duration:7.4s;animation-delay:-2.1s}
.bb.tree:nth-of-type(3n+1)>img{animation-duration:5.4s;animation-delay:-3.6s}
@keyframes sway{0%,100%{transform:rotate(-.9deg) skewX(-.8deg)}50%{transform:rotate(1deg) skewX(.9deg)}}
.bb>img[src*="bush"],.bb>img[src*="hedge"],.bb>img[src*="tulip"],.bb>img[src*="grass2"],.bb>img[src*="wheat"],.bb>img[src*="flowerpot"]{transform-origin:50% 100%;animation:rustle 3.3s ease-in-out infinite}
.bb:nth-of-type(2n)>img[src*="bush"],.bb:nth-of-type(2n)>img[src*="wheat"]{animation-duration:2.7s;animation-delay:-1.2s}
@keyframes rustle{0%,100%{transform:rotate(-1.2deg) scaleY(1)}35%{transform:rotate(1.4deg) scaleY(1.012)}70%{transform:rotate(-.4deg) scaleY(.994)}}
.bb>img[src*="bunting"]{transform-origin:50% 0;animation:flutter 3.1s ease-in-out infinite}
.bb>img[src*="bunting2"]{animation-duration:3.7s;animation-delay:-1.4s}
@keyframes flutter{0%,100%{transform:skewX(-2.2deg) scaleY(1)}50%{transform:skewX(2.4deg) scaleY(1.03)}}
/* The swing A-frame is planted; only the seat layer swings, around the painted hook midpoint. */
.bb.swing>img{position:absolute;inset:0;width:100%;height:100%}
.bb.swing .swing-seat{animation:swingSeat 1.7s ease-in-out infinite alternate}
@keyframes swingSeat{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}
.leaves{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3}
.leaves i{position:absolute;top:-30px;width:24px;height:22px;background:center/contain no-repeat;opacity:.95;animation:leaf 20s linear infinite}
.leaves i:nth-child(6n+1){background-image:url(/art/leaf-1.webp)}
.leaves i:nth-child(6n+2){background-image:url(/art/leaf-2.webp)}
.leaves i:nth-child(6n+3){background-image:url(/art/leaf-3.webp)}
.leaves i:nth-child(6n+4){background-image:url(/art/leaf-4.webp)}
.leaves i:nth-child(6n+5){background-image:url(/art/leaf-5.webp)}
.leaves i:nth-child(6n){background-image:url(/art/leaf-6.webp)}
@keyframes leaf{0%{transform:translate(0,-30px) rotate(0)}25%{transform:translate(calc(var(--dr) * .6),26vh) rotate(160deg)}50%{transform:translate(calc(var(--dr) * -.3),52vh) rotate(300deg)}100%{transform:translate(var(--dr),110vh) rotate(620deg)}}
@media (prefers-reduced-motion: reduce){.bb>img,.bb.tree>img,.puff,.fountain .dr,.fountain .rp,.leaves{animation:none !important}.leaves{display:none}}

.bb.unseen>img,.bb.unseen .frm,.bb.unseen .swing-seat,.puff.unseen{animation-play-state:paused !important}

/* A step is one full cycle that starts and ends at rest, so a walk can finish on a cycle boundary instead of snapping. */
.pm.walk .lg.L,.pm.stopping .lg.L{animation:legW .72s ease-in-out infinite}
.pm.walk .lg.R,.pm.stopping .lg.R{animation:legW .72s ease-in-out -.36s infinite}
.pm.walk .bd,.pm.walk .hat,.pm.stopping .bd,.pm.stopping .hat{animation:bobW .72s ease-in-out infinite}
.pm.walk .bk,.pm.stopping .bk{animation:blink 4.6s infinite,bobW .72s ease-in-out infinite;animation-delay:var(--bk,0s),0s}
@keyframes legW{0%,100%{transform:rotate(0)}25%{transform:rotate(22deg)}75%{transform:rotate(-22deg)}}
@keyframes bobW{0%,50%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-5px) rotate(2deg)}75%{transform:translateY(-5px) rotate(-2deg)}}
/* An x-ray copy of a toast that stands behind scenery: a flat overlay, so it never changes size. */
.ghosts{position:absolute;inset:0;pointer-events:none;z-index:5;overflow:hidden}
.ghost{position:absolute;left:0;top:0;transform-origin:0 0;opacity:.62;filter:drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 3px var(--gold-soft,#F3D27A));will-change:transform}
.ghost .tw{position:relative}
.ghost .tw img{position:absolute;left:0;width:100%;height:auto}
.sitting .tw{transform:translateY(20px)}
.sitting .tw .lg{opacity:0}
.sitting .nt{transform:translateY(20px)}

/* vote labels: centred text on a plank that stays above the ground clutter */
.rl{--push:36px}

/* the shared screen is watched over a call: names stay readable however far the camera sits */
:host([data-role="host"]) .pm .nt{font-size:calc(15px / var(--zoom,.6));max-width:none}
.rl .rt{align-items:center;justify-content:center}
.rl .rn{padding:0 calc(4px / var(--zoom,.6))}

/* debug: ?blocks */
.dbg{position:absolute;background:rgba(255,0,0,.28);border:2px solid rgba(255,0,0,.8)}

/* a win burst when the game is picked */
.burst{position:absolute;inset:0;pointer-events:none;z-index:7;overflow:hidden}
.burst i{position:absolute;left:50%;top:44%;width:12px;height:18px;border-radius:3px;background:var(--c);animation:confetti 1.5s cubic-bezier(.1,.7,.3,1) forwards}
@keyframes confetti{from{transform:translate(0,0) rotate(0);opacity:1}to{transform:translate(var(--dx),var(--dy)) rotate(var(--r));opacity:0}}
@media (prefers-reduced-motion: reduce){.pm{transition:none}.burst{display:none}.duckw .bb{animation:none}}
"""


LEAVES = '<div class="leaves" aria-hidden="true">' + ''.join(f'<i style="left:{l}%;animation-duration:{du}s;animation-delay:-{de}s;--dr:{dr}px"></i>' for (l, du, de, dr) in [(4, 19, 3, 60), (13, 24, 11, -40), (22, 17, 6, 80), (31, 26, 17, -70), (40, 21, 9, 50), (49, 18, 14, -55), (58, 25, 2, 65), (66, 20, 12, -45), (75, 23, 7, 75), (84, 17, 16, -60), (92, 22, 5, 55)]) + '</div>'


def build(ROOT, CH, HATS, size, SERIF, G, B, PAMB, SMOKE, rings, blocks, titles_playable, SEASON, SEASON_FX, SEASON_CSS, CSS, LOADER_CSS, LOADER_HTML, bb, U, extra_meta=None):
    ring_html = ''
    lab_html = ''
    for r in rings:
        soon = '' if r['game'] in titles_playable else ' soon'
        x, y, rx, ry = r['x'], r['y'], r['rx'], r['ry']
        ring_html += f'<div class="ring{soon}" data-g="{r["game"]}" style="left:{x - rx}px;top:{y - ry}px;width:{rx * 2}px;height:{ry * 2}px"></div>'
        tail = '<span class="sn">soon</span>' if soon else '<span class="rn">0</span>'
        lx, ly = r.get('labelDx', 0), r.get('labelDy', 0)
        lab_html += (f'<div class="bb rl{soon}" data-g="{r["game"]}" style="left:{x + lx}px;top:{y + ry * .62 + ly:.0f}px;width:0;height:0;--lift:0px;--push:420px">'
                     f'<span class="rt">{r["title"]}{tail}</span></div>')
    meta = {
        'world': {'w': 2200, 'h': 1500}, 'spawn': {'x': 1100, 'y': 1060}, 'cw': 64,
        'rings': rings, 'blocks': blocks, 'playable': sorted(titles_playable),
        'chars': CH, 'hats': {k: v for k, v in HATS.items() if not k.startswith('_')},
        'hatSizes': {k: list(size(f'hat-{k}')) for k in HATS if not k.startswith('_')},
        'bodyUrl': '/art/{base}-body.webp', 'legUrl': '/art/{base}-leg{side}.webp', 'hatUrl': '/art/hat-{hat}.webp',
    }
    meta.update(extra_meta or {})
    css = CSS + SEASON_CSS + LOADER_CSS + LIVE_CSS.replace('SERIFVAR', SERIF)
    html = (f'<style>{css}</style>'
            f'<div class="stage" role="application" aria-label="Toast Town"><div class="ghosts" aria-hidden="true"></div><div class="cam"><div class="world">{G}{ring_html}{B}{PAMB}{SMOKE}{lab_html}<div id="people"></div>{SEASON}</div></div>'
            f'{SEASON_FX}{LEAVES}<div class="burst" aria-hidden="true"></div>{LOADER_HTML}</div>'
            f'<script type="application/json" id="town-meta">{json.dumps(meta, separators=(",", ":"), ensure_ascii=False)}</script>')
    open(os.path.join(ROOT, 'public', 'town', 'town-scene.html'), 'w').write(html)
