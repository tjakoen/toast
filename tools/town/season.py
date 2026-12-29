"""The season layer for the town: Valentines, Easter, Halloween and Christmas.

A season is a layer on top of the base town, never a second town. It is made of ground colors set by CSS
variable, sprite props placed in world units, a tint, falling particles and a plaque tint. It switches on
stage[data-season] ("valentines", "easter", "halloween" or "christmas"). The page reads ?season= today, and
the room socket sets the same attribute. With no attribute the town is exactly the base town.

gen.py calls build() with its own U (sprite url, records the sprite as used) and size (sprite pixel size).
Props are cut from assets/art/sheets/seasonal-*.png by tools/art/cut-seasonal.py and
season-props.webp by tools/art/cut-season.py.
"""
import json
import os
import random

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ANIM = json.load(open(os.path.join(ROOT, 'assets', 'art', 'anim-frames.json')))

# snow on the roofs: building sprite, x, y, width (world units), how far up the roof line sits as a
# fraction of the sprite height, cap sprite, cap width as a fraction of the building width
CAPS = [
    ('library', 545, 388, 270, .72, 'a', .7), ('townhall', 1100, 386, 350, .68, 'b', .72),
    ('postoffice', 1500, 388, 270, .72, 'c', .7), ('icing', 1810, 388, 270, .72, 'a', .66),
    ('oven', 470, 770, 330, .67, 'b', .66), ('cafe', 790, 790, 250, .78, 'c', .7),
    ('bandstand', 1700, 780, 240, .79, 'a', .62), ('crumbclub', 880, 1250, 270, .64, 'b', .78),
    ('toastie-hall', 1540, 1270, 270, .52, 'c', .72),
]
LAMPS = [(420, 506), (900, 506), (1290, 506), (1680, 506), (900, 760), (1300, 760), (1010, 1030), (1190, 1030)]

CSS = """
.season{position:absolute;left:0;top:0;display:none;transform-style:preserve-3d}
.stage[data-season="christmas"] .season.christmas,
.stage[data-season="halloween"] .season.halloween,
.stage[data-season="valentines"] .season.valentines,
.stage[data-season="easter"] .season.easter{display:block}
.flat{position:absolute;transform:translate(-50%,-50%);pointer-events:none}
.season-tint,.fx{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .6s}
.season-tint{z-index:3}
.fx{z-index:4;overflow:hidden}
.stage[data-season="christmas"] .season-tint{opacity:1;background:radial-gradient(ellipse at 50% 42%,rgba(255,255,255,0) 55%,rgba(150,185,220,.22) 100%)}
/* Cream dashes vanish on snow, so the vote circles turn to wood there. */
.stage[data-season="christmas"] .ring{border-color:var(--wood-mid,#7E5232);box-shadow:0 0 0 3px var(--parchment-glow,#FFF3C4),0 0 18px var(--crust-mid,#5E3A21)}
.stage[data-season="halloween"] .season-tint{opacity:1;mix-blend-mode:multiply;background:radial-gradient(ellipse at 50% 45%,rgba(190,165,230,.5) 30%,rgba(95,62,150,.88) 100%)}
.stage[data-season="valentines"] .season-tint{opacity:1;background:radial-gradient(ellipse at 50% 42%,rgba(255,255,255,0) 42%,rgba(246,150,180,.34) 100%),rgba(255,194,208,.12)}
.stage[data-season="easter"] .season-tint{opacity:1;background:radial-gradient(ellipse at 50% 42%,rgba(255,255,255,0) 42%,rgba(255,226,150,.30) 100%),rgba(222,245,205,.10)}
.stage[data-season="christmas"] .fx.snow,
.stage[data-season="halloween"] .fx.leaves,
.stage[data-season="valentines"] .fx.hearts,
.stage[data-season="easter"] .fx.petals{opacity:1}
.fx i{position:absolute;top:-24px;display:block;animation:seasonfall linear infinite}
.fx.snow i{width:var(--sz);height:var(--sz);border-radius:50%;background:#fff;box-shadow:0 0 6px rgba(255,255,255,.8)}
.fx.leaves i{width:var(--sz);height:calc(var(--sz) * .7);background:var(--c);border-radius:0 100% 0 100%;animation-name:seasonfall,seasonspin}
.fx.hearts i{width:var(--sz);height:var(--sz);background:var(--c);transform:rotate(45deg);border-radius:0 0 4px 0;animation-name:seasonfall,heartspin}
.fx.hearts i::before,.fx.hearts i::after{content:"";position:absolute;width:100%;height:100%;border-radius:50%;background:var(--c)}
.fx.hearts i::before{left:-50%;top:0}
.fx.hearts i::after{left:0;top:-50%}
.fx.petals i{width:var(--sz);height:calc(var(--sz) * .62);border-radius:60% 10% 60% 10%;background:var(--c);animation-name:seasonfall,seasonspin}
@keyframes seasonfall{from{transform:translate(0,-24px) rotate(45deg)}to{transform:translate(var(--dx),900px) rotate(45deg)}}
@keyframes seasonspin{to{rotate:360deg}}
@keyframes heartspin{to{rotate:360deg}}
.stage[data-season="halloween"]{--g-sky-a:#1A1530;--g-sky-b:#35294F;--g-hill-a:#3E4A2C;--g-hill-b:#334024;--g-grass:#6B7440;--g-patch:#7C8848;--g-patch2:#535C30;--g-tuft:#434C26;--g-field:#5E7A3A;--g-stripe:#69863F;--g-bank:#59642F;--g-pond-a:#A58CE0;--g-pond-b:#7B63B8;--g-pond-c:#5F4A98;background:#4F5A2E}
.stage[data-season="christmas"]{--g-sky-a:#D5E4F0;--g-sky-b:#EDF3F8;--g-hill-a:#D3E0EA;--g-hill-b:#C2D3E0;--g-grass:#BCCDB4;--g-patch:#E4ECE4;--g-patch2:#A3BA9C;--g-tuft:#7F9A78;--g-field:#C2D8C4;--g-stripe:#D2E4D3;--g-bank:#C5D3DE;--g-pond-a:#BFE4F2;--g-pond-b:#9FD0E6;--g-pond-c:#85BDD8;background:#BCCDB4}
.stage[data-season="valentines"]{--g-sky-a:#F6C9D6;--g-sky-b:#FCE6E8;--g-hill-a:#C7D6A8;--g-hill-b:#B5C88F;--g-grass:#9DB86A;--g-patch:#C5D492;--g-patch2:#86A358;--g-tuft:#6E8B4A;--g-field:#93B56C;--g-stripe:#A7C57C;--g-bank:#7A9A52;--g-pond-a:#F7C7D8;--g-pond-b:#E7A9C2;--g-pond-c:#CF8FAF;background:#C6D492}
.stage[data-season="easter"]{--g-sky-a:#BFE6EA;--g-sky-b:#E9F6E9;--g-hill-a:#BFD98D;--g-hill-b:#ACCB77;--g-grass:#A9CD6A;--g-patch:#CCE08F;--g-patch2:#8FB657;--g-tuft:#6D9447;--g-field:#9BC46C;--g-stripe:#B2D27F;--g-bank:#7EA75A;--g-pond-a:#BFEAF0;--g-pond-b:#95D5E0;--g-pond-c:#7BC3D2;background:#D8EBC4}
.stage[data-season="christmas"] .fl-g{opacity:0}
.stage[data-season="christmas"] .tree img{filter:saturate(.7) brightness(1.1)}
.stage[data-season="christmas"] .apron-tree:not(.has-season-forest){filter:saturate(.45) brightness(1.14)}
.stage[data-season="halloween"] .apron-tree:not(.has-season-forest){filter:brightness(.6) saturate(.7)}
.stage[data-season="valentines"] .fl-g{filter:hue-rotate(300deg) saturate(1.2)}
.stage[data-season="easter"] .fl-g{filter:saturate(1.2) brightness(1.05)}
.stage[data-season="halloween"] .ring{border-color:#EAD9FF;background:radial-gradient(ellipse,rgba(190,150,255,.3),rgba(190,150,255,.06) 70%);box-shadow:0 0 20px rgba(200,160,255,.75)}
.stage[data-season="halloween"] .ring.lead{background:radial-gradient(ellipse,rgba(190,150,255,.6),rgba(190,150,255,.18) 70%);box-shadow:0 0 34px rgba(205,170,255,.95),inset 0 0 26px rgba(205,170,255,.8)}
.stage[data-season="valentines"] .ring{border-color:#FFE0E8;background:radial-gradient(ellipse,rgba(255,190,205,.32),rgba(255,190,205,.06) 70%);box-shadow:0 0 20px rgba(255,180,195,.75)}
.stage[data-season="valentines"] .ring.lead{background:radial-gradient(ellipse,rgba(255,190,205,.62),rgba(255,190,205,.18) 70%);box-shadow:0 0 34px rgba(255,195,210,.95),inset 0 0 26px rgba(255,195,210,.8)}
.stage[data-season="easter"] .ring{border-color:#FFF3B0;background:radial-gradient(ellipse,rgba(255,240,150,.34),rgba(255,240,150,.07) 70%);box-shadow:0 0 20px rgba(255,235,140,.75)}
.stage[data-season="easter"] .ring.lead{background:radial-gradient(ellipse,rgba(255,240,150,.62),rgba(255,240,150,.18) 70%);box-shadow:0 0 34px rgba(255,238,150,.95),inset 0 0 26px rgba(255,238,150,.8)}
.stage[data-season="halloween"] .plq{border-image-source:url(__PLAQUE_PURPLE__)}
.stage[data-season="halloween"] .nt,.stage[data-season="halloween"] .hint{background:linear-gradient(#5E4580,#3F2C5A)}
.stage[data-season="halloween"] .nt.gold{background:linear-gradient(#F6D36B,#D9A83A)}
.stage[data-season="valentines"] .nt,.stage[data-season="valentines"] .hint{background:linear-gradient(#8A4358,#632D40)}
.stage[data-season="valentines"] .nt.gold{background:linear-gradient(#F6D36B,#D9A83A)}
.stage[data-season="easter"] .nt,.stage[data-season="easter"] .hint{background:linear-gradient(#6A8A4A,#4F6A36)}
.stage[data-season="easter"] .nt.gold{background:linear-gradient(#F6D36B,#D9A83A)}
.tw img.sh{display:none}
.stage[data-season="christmas"] .sh-xmas,.stage[data-season="halloween"] .sh-hall,
.stage[data-season="valentines"] .sh-val,.stage[data-season="easter"] .sh-east{display:block}
/* Ambient townsfolk swap their normal hat for the season's accessory. Live players build their
   own seasonal hat in town.js (live-hat), so that class must stay visible on every theme. */
.stage[data-season] .hat:not(.sh):not(.live-hat){display:none}
@media (prefers-reduced-motion: reduce){.fx{display:none}}
"""


def build(U, size):
    """Return (props html, fx html, css) for the season layer."""

    def sp(n, x, y, w, lift=0, cls=''):
        sw, sh = size(n)
        h = w * sh / sw
        return (f'<div class="bb {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;--lift:{lift:.0f}px">'
                f'<img src="{U(n)}" alt="" draggable="false" loading="eager" decoding="async"></div>')

    def flat(n, x, y, w):
        return f'<img class="flat" src="{U(n)}" alt="" draggable="false" style="left:{x}px;top:{y}px;width:{w}px" loading="eager" decoding="async">'

    def on(b, x, y, w, up, n, pw, dx=0):
        """a prop `up` of the way up building b's sprite, centred on it"""
        sw, sh = size(b)
        return sp(n, x + dx, y, pw, lift=w * sh / sw * up)

    def strip(name, x, y, w, lift=0, delay=0.0):
        """An animated strip sprite: hanging signs, lanterns, flag banners and seasonal hangers."""
        f = ANIM[name]
        h = w * f['h'] / f['w']
        frames = f.get('frames', 4)
        seconds = f.get('seconds', 2.8)
        return (f'<div class="bb" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;--lift:{lift:.0f}px">'
                f'<i class="frm" style="width:{w:.0f}px;height:{h:.0f}px;left:0;top:0;background-image:url({U(name)});'
                f'background-size:{frames * 100}% 100%;animation:frames {seconds}s steps({frames},jump-none) infinite;'
                f'animation-delay:{-delay:.2f}s;"></i></div>')

    # snow laid along each roof's own outline (tools/art/snow-roof.py), a hair in front of its building
    xmas = ''.join(sp(f'season-snow-{b}', x, y + 1, w) for (b, x, y, w, up, k, cw) in CAPS)
    xmas += ''.join(sp('season-candy-lamp', x, y, 40) for (x, y) in LAMPS)
    xmas += on('townhall', 1100, 386, 350, .09, 'season-wreath', 50) + on('library', 545, 388, 270, .08, 'season-wreath', 34, 2)
    xmas += on('oven', 470, 770, 330, .06, 'season-wreath', 36, -16) + on('crumbclub', 880, 1250, 270, .07, 'season-wreath', 32, 2)
    xmas += sp('season-lights', 1500, 388, 250, 120) + sp('season-lights', 1810, 388, 250, 112) + sp('season-lights', 545, 388, 250, 118)
    xmas += sp('season-gifts', 1010, 400, 70) + sp('season-gifts', 1195, 400, 64) + sp('season-gifts', 820, 885, 58) + sp('season-gifts', 1395, 885, 58)
    xmas += sp('season-snowman', 120, 790, 92) + sp('season-snowman', 2110, 1000, 86) 
    xmas += flat('season-ice', 1930, 820, 440)
    # new painted Christmas weather, rocks, hangers and holly
    xmas += ''.join(sp(f'season-xmas-cloud-{i}', x, y, w) for i, (x, y, w) in enumerate([(400, -90, 260), (950, -180, 300), (1500, -130, 270), (1980, -40, 220), (90, -20, 180)], 1))
    xmas += ''.join(sp(f'season-xmas-rock-{i}', x, y, w) for i, (x, y, w) in [(1, (1900, 950, 150)), (2, (280, 1240, 140)), (3, (1180, 1410, 135))])
    xmas += ''.join(sp(f'season-xmas-flake-{i}', x, y, w, lift) for i, (x, y, w, lift) in [(1, (300, 640, 34, 160)), (2, (1250, 610, 32, 190)), (3, (2050, 700, 34, 150))])
    xmas += ''.join(sp(f'season-xmas-holly-{i}', x, y, w, lift) for i, (x, y, w, lift) in [(1, (790, 830, 44, 125)), (2, (1500, 430, 42, 120)), (3, (545, 430, 40, 120))])
    xmas += strip('season-xmas-lantern-strip', 1100, 386, 78, 165, -0.3) + strip('season-xmas-lantern-strip', 1500, 388, 64, 128, -1.1)
    xmas += strip('season-xmas-sign-strip', 470, 770, 108, 105, -0.7) + strip('season-xmas-sign-strip', 790, 790, 98, 98, -1.5)
    xmas += strip('season-xmas-sign-strip', 545, 388, 104, 112, -2.0) + strip('season-xmas-candy-strip', 1430, 790, 72, 24, 0.2)

    hall = ''.join(sp('season-lantern', x, y, 54) for (x, y) in LAMPS)
    hall += ''.join(sp('season-pumpkins', x, y, w) for (x, y, w) in [(240, 402, 70), (985, 398, 62), (1215, 398, 62), (1445, 402, 58), (1900, 402, 64), (330, 800, 58), (760, 1266, 66), (1700, 1325, 64)])
    hall += ''.join(sp('season-pumpkin-patch', x, y, w) for (x, y, w) in [(1780, 830, 120), (2040, 1260, 110), (1270, 1320, 90)])
    hall += ''.join(sp('season-leaves', x, y, w) for (x, y, w) in [(650, 1010, 110), (1500, 1100, 120), (330, 640, 100), (1180, 1100, 90)])
    hall += sp('season-cauldron', 985, 1338, 70) + sp('season-gravestone', 2100, 1110, 78)
    hall += on('townhall', 1100, 386, 350, .58, 'season-bat-bunting', 340) + on('library', 545, 388, 270, .5, 'season-bat-bunting', 250)
    hall += on('icing', 1810, 388, 270, .5, 'season-bat-bunting', 250)
    # new painted Halloween weather, rocks, hangers and leaves
    hall += ''.join(sp(f'season-hall-cloud-{i}', x, y, w) for i, (x, y, w) in enumerate([(480, -70, 260), (1050, -170, 300), (1620, -100, 270), (2040, -30, 210), (40, -10, 170)], 1))
    hall += ''.join(sp(f'season-hall-rock-{i}', x, y, w) for i, (x, y, w) in [(1, (2020, 980, 170)), (2, (250, 1210, 150)), (3, (1180, 1400, 145))])
    hall += ''.join(flat(f'season-hall-leaf-{i}', x, y, w) for i, (x, y, w) in [(1, (620, 1120, 54)), (2, (1480, 1180, 42)), (3, (430, 700, 48)), (4, (1720, 900, 44)), (5, (860, 1350, 42)), (6, (1220, 1040, 38))])
    hall += strip('season-hall-lantern-strip', 470, 770, 78, 105, -0.4) + strip('season-hall-lantern-strip', 1810, 388, 64, 112, -1.3)
    hall += strip('season-hall-sign-strip', 1100, 386, 96, 105, -0.8) + strip('season-hall-sign-strip', 790, 790, 88, 98, -1.8)
    hall += strip('season-hall-stake-strip', 1500, 388, 70, 70, 0.1) + strip('season-hall-stake-strip', 1700, 780, 72, 30, -0.9)

    val = ''
    val += on('townhall', 1100, 386, 350, .62, 'season-val-bunting', 260) + on('library', 545, 388, 270, .58, 'season-val-bunting', 190, 2)
    val += on('oven', 470, 770, 330, .60, 'season-val-bunting', 210, -12) + on('cafe', 790, 790, 250, .58, 'season-val-bunting', 180)
    val += on('townhall', 1100, 386, 350, .19, 'season-val-wreath', 62) + on('oven', 470, 770, 330, .16, 'season-val-wreath', 50, -14)
    val += on('library', 545, 388, 270, .17, 'season-val-wreath', 44, 2) + on('crumbclub', 880, 1250, 270, .16, 'season-val-wreath', 42, 2)
    val += sp('season-val-balloons', 1600, 580, 64) + sp('season-val-balloons', 620, 760, 62)
    val += sp('season-val-basket', 380, 820, 100) + sp('season-val-letters', 1610, 520, 70)
    val += sp('season-val-bouquet', 930, 820, 84) + sp('season-val-sparkle', 1120, 670, 95, 125)
    val += sp('season-val-wings', 1760, 1140, 72, 0)

    east = ''
    east += on('townhall', 1100, 386, 350, .62, 'season-east-bunting', 260) + on('library', 545, 388, 270, .58, 'season-east-bunting', 190, 2)
    east += on('oven', 470, 770, 330, .60, 'season-east-bunting', 210, -12) + on('cafe', 790, 790, 250, .58, 'season-east-bunting', 180)
    east += on('townhall', 1100, 386, 350, .19, 'season-east-wreath', 62) + on('oven', 470, 770, 330, .16, 'season-east-wreath', 50, -14)
    east += on('library', 545, 388, 270, .17, 'season-east-wreath', 44, 2)
    east += sp('season-east-basket', 430, 830, 88) + sp('season-east-basket', 1930, 1320, 86)
    east += sp('season-east-bunny-basket', 820, 850, 96) + sp('season-east-chicks', 360, 1160, 105)
    east += sp('season-east-flowers', 720, 1090, 100) + sp('season-east-flowers', 1680, 1280, 92)

    # Each season is one self-contained group of props, keyed by the full theme id. A theme
    # never borrows a prop from another season, and the stage only displays its matching group.
    theme_props = {
        'christmas': xmas,
        'halloween': hall,
        'valentines': val,
        'easter': east,
    }
    props = ''.join(f'<div class="season {theme}">{html}</div>' for theme, html in theme_props.items())

    def rnd(i, m, o=0):
        # a seeded generator per flake and field, so the snow is scattered and never lines up in rows
        return random.Random(i * 7919 + o * 104729).random() * m

    flakes = ''.join(
        f'<i style="left:{rnd(i, 100):.1f}%;animation-duration:{7 + rnd(i, 6, 1):.1f}s;animation-delay:-{rnd(i, 12, 2):.1f}s;'
        f'--sz:{3 + rnd(i, 5, 3):.1f}px;--dx:{rnd(i, 60, 4) - 30:.0f}px"></i>' for i in range(70))
    colors = ['#E8892B', '#C95A1E', '#D9A12E', '#A8431C']
    leaves = ''.join(
        f'<i style="left:{rnd(i, 100):.1f}%;animation-duration:{9 + rnd(i, 7, 1):.1f}s;animation-delay:-{rnd(i, 14, 2):.1f}s;'
        f'--sz:{9 + rnd(i, 8, 3):.0f}px;--dx:{rnd(i, 160, 4) - 40:.0f}px;--c:{colors[i % 4]}"></i>' for i in range(22))
    heart_colors = ['#F27D96', '#E85D7A', '#FFA7B8', '#D94B6C']
    hearts = ''.join(
        f'<i style="left:{rnd(i, 100):.1f}%;animation-duration:{9 + rnd(i, 7, 1):.1f}s;animation-delay:-{rnd(i, 14, 2):.1f}s;'
        f'--sz:{8 + rnd(i, 7, 3):.0f}px;--dx:{rnd(i, 120, 4) - 40:.0f}px;--c:{heart_colors[i % 4]}"></i>' for i in range(24))
    petal_colors = ['#F7C6D6', '#FFF0A8', '#C8E7B0', '#FFFFFF', '#CDB8F0']
    petals = ''.join(
        f'<i style="left:{rnd(i, 100):.1f}%;animation-duration:{9 + rnd(i, 7, 1):.1f}s;animation-delay:-{rnd(i, 14, 2):.1f}s;'
        f'--sz:{7 + rnd(i, 7, 3):.0f}px;--dx:{rnd(i, 140, 4) - 40:.0f}px;--c:{petal_colors[i % 5]}"></i>' for i in range(26))
    fx = (f'<div class="season-tint" aria-hidden="true"></div><div class="fx snow" aria-hidden="true">{flakes}</div>'
          f'<div class="fx leaves" aria-hidden="true">{leaves}</div>'
          f'<div class="fx hearts" aria-hidden="true">{hearts}</div>'
          f'<div class="fx petals" aria-hidden="true">{petals}</div>')
    return props, fx, CSS.replace('__PLAQUE_PURPLE__', U('plaque-purple'))
