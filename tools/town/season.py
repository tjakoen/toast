"""The season layer for the town: Halloween and Christmas.

A season is a layer on top of the base town, never a second town. It is made of ground colors set by CSS
variable, sprite props placed in world units, a tint, falling particles and a plaque tint. It switches on
stage[data-season] ("halloween" or "christmas"). The page reads ?season= today, and the room socket sets the
same attribute in M7. With no attribute the town is exactly the base town.

gen.py calls build() with its own U (sprite url, records the sprite as used) and size (sprite pixel size).
Props are cut from assets/art/sheets/season-props.webp by tools/art/cut-season.py.
"""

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
.stage[data-season="christmas"] .season.xmas,.stage[data-season="halloween"] .season.hall{display:block}
.flat{position:absolute;transform:translate(-50%,-50%);pointer-events:none}
.season-tint,.fx{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .6s}
.season-tint{z-index:3}
.fx{z-index:4;overflow:hidden}
.stage[data-season="christmas"] .season-tint{opacity:1;background:radial-gradient(ellipse at 50% 42%,rgba(255,255,255,0) 40%,rgba(190,215,240,.38) 100%),rgba(200,220,245,.12)}
.stage[data-season="halloween"] .season-tint{opacity:1;mix-blend-mode:multiply;background:radial-gradient(ellipse at 50% 45%,rgba(190,165,230,.5) 30%,rgba(95,62,150,.88) 100%)}
.stage[data-season="christmas"] .fx.snow,.stage[data-season="halloween"] .fx.leaves{opacity:1}
.fx i{position:absolute;top:-24px;display:block;animation:seasonfall linear infinite}
.fx.snow i{width:var(--sz);height:var(--sz);border-radius:50%;background:#fff;box-shadow:0 0 6px rgba(255,255,255,.8)}
.fx.leaves i{width:var(--sz);height:calc(var(--sz) * .7);background:var(--c);border-radius:0 100% 0 100%;animation-name:seasonfall,seasonspin}
@keyframes seasonfall{from{transform:translate(0,-24px)}to{transform:translate(var(--dx),900px)}}
@keyframes seasonspin{to{rotate:360deg}}
.stage[data-season="halloween"]{--g-sky-a:#1A1530;--g-sky-b:#35294F;--g-hill-a:#3E4A2C;--g-hill-b:#334024;--g-grass:#6B7440;--g-patch:#7C8848;--g-patch2:#535C30;--g-tuft:#434C26;--g-field:#5E7A3A;--g-stripe:#69863F;--g-bank:#59642F;--g-pond-a:#A58CE0;--g-pond-b:#7B63B8;--g-pond-c:#5F4A98;background:#4F5A2E}
.stage[data-season="christmas"]{--g-sky-a:#D5E4F0;--g-sky-b:#EDF3F8;--g-hill-a:#D3E0EA;--g-hill-b:#C2D3E0;--g-grass:#DCE7EE;--g-patch:#F3F7FA;--g-patch2:#C6D6E2;--g-tuft:#9CB2C6;--g-field:#C2D8C4;--g-stripe:#D2E4D3;--g-bank:#C5D3DE;--g-pond-a:#BFE4F2;--g-pond-b:#9FD0E6;--g-pond-c:#85BDD8;background:#DCE7EE}
.stage[data-season="christmas"] .fl-g{opacity:0}
.stage[data-season="christmas"] .tree img{filter:saturate(.7) brightness(1.1)}
.stage[data-season="christmas"] .apron-tree{filter:saturate(.45) brightness(1.14)}
.stage[data-season="halloween"] .apron-tree{filter:brightness(.6) saturate(.7)}
.stage[data-season="halloween"] .ring{border-color:#EAD9FF;background:radial-gradient(ellipse,rgba(190,150,255,.3),rgba(190,150,255,.06) 70%);box-shadow:0 0 20px rgba(200,160,255,.75)}
.stage[data-season="halloween"] .ring.lead{background:radial-gradient(ellipse,rgba(190,150,255,.6),rgba(190,150,255,.18) 70%);box-shadow:0 0 34px rgba(205,170,255,.95),inset 0 0 26px rgba(205,170,255,.8)}
.stage[data-season="halloween"] .plq{border-image-source:url(__PLAQUE_PURPLE__)}
.stage[data-season="halloween"] .nt,.stage[data-season="halloween"] .hint{background:linear-gradient(#5E4580,#3F2C5A)}
.stage[data-season="halloween"] .nt.gold{background:linear-gradient(#F6D36B,#D9A83A)}
.tw img.sh{display:none}
.stage[data-season="christmas"] .sh-xmas,.stage[data-season="halloween"] .sh-hall{display:block}
.stage[data-season="christmas"] .hat:not(.sh),.stage[data-season="halloween"] .hat:not(.sh){display:none}
@media (prefers-reduced-motion: reduce){.fx{display:none}}
"""


def build(U, size):
    """Return (props html, fx html, css) for the season layer."""

    def sp(n, x, y, w, lift=0, cls=''):
        sw, sh = size(n)
        h = w * sh / sw
        return (f'<div class="bb {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;--lift:{lift:.0f}px">'
                f'<img src="{U(n)}" alt="" draggable="false" loading="lazy" decoding="async"></div>')

    def flat(n, x, y, w):
        return f'<img class="flat" src="{U(n)}" alt="" style="left:{x}px;top:{y}px;width:{w}px" loading="lazy" decoding="async">'

    def on(b, x, y, w, up, n, pw, dx=0):
        """a prop `up` of the way up building b's sprite, centred on it"""
        sw, sh = size(b)
        return sp(n, x + dx, y, pw, lift=w * sh / sw * up)

    # snow laid along each roof's own outline (tools/art/snow-roof.py), a hair in front of its building
    xmas = ''.join(sp(f'season-snow-{b}', x, y + 1, w) for (b, x, y, w, up, k, cw) in CAPS)
    xmas += ''.join(sp('season-candy-lamp', x, y, 40) for (x, y) in LAMPS)
    xmas += on('townhall', 1100, 386, 350, .09, 'season-wreath', 50) + on('library', 545, 388, 270, .08, 'season-wreath', 34, 2)
    xmas += on('oven', 470, 770, 330, .06, 'season-wreath', 36, -16) + on('crumbclub', 880, 1250, 270, .07, 'season-wreath', 32, 2)
    xmas += sp('season-lights', 1500, 388, 250, 120) + sp('season-lights', 1810, 388, 250, 112) + sp('season-lights', 545, 388, 250, 118)
    xmas += sp('season-gifts', 1010, 400, 70) + sp('season-gifts', 1195, 400, 64) + sp('season-gifts', 820, 885, 58) + sp('season-gifts', 1395, 885, 58)
    xmas += sp('season-snowman', 120, 790, 92) + sp('season-snowman', 2110, 1000, 86) + sp('season-arch', 1100, 1170, 190)
    xmas += flat('season-ice', 1930, 820, 440)

    hall = ''.join(sp('season-lantern', x, y, 54) for (x, y) in LAMPS)
    hall += ''.join(sp('season-pumpkins', x, y, w) for (x, y, w) in [(240, 402, 70), (985, 398, 62), (1215, 398, 62), (1445, 402, 58), (1900, 402, 64), (330, 800, 58), (760, 1266, 66), (1700, 1325, 64)])
    hall += ''.join(sp('season-pumpkin-patch', x, y, w) for (x, y, w) in [(1780, 830, 120), (2040, 1260, 110), (1270, 1320, 90)])
    hall += ''.join(sp('season-leaves', x, y, w) for (x, y, w) in [(650, 1010, 110), (1500, 1100, 120), (330, 640, 100), (1180, 1100, 90)])
    hall += sp('season-cauldron', 985, 1338, 70) + sp('season-gravestone', 2100, 1110, 78)
    hall += on('townhall', 1100, 386, 350, .58, 'season-bat-bunting', 340) + on('library', 545, 388, 270, .5, 'season-bat-bunting', 250)
    hall += on('icing', 1810, 388, 270, .5, 'season-bat-bunting', 250)
    props = f'<div class="season xmas">{xmas}</div><div class="season hall">{hall}</div>'

    import random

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
    fx = (f'<div class="season-tint" aria-hidden="true"></div><div class="fx snow" aria-hidden="true">{flakes}</div>'
          f'<div class="fx leaves" aria-hidden="true">{leaves}</div>')
    return props, fx, CSS.replace('__PLAQUE_PURPLE__', U('plaque-purple'))
