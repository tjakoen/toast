import json, sys, math, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'public', 'art')
MODE = sys.argv[1] if len(sys.argv) > 1 else 'local'
BLOBS = json.load(open(os.path.join(ROOT, 'design', 'mockups', 'blobs.json'))) if MODE == 'canvas' else {}
USED=set()
def U(n):
    USED.add(n); return BLOBS[n] if MODE == 'canvas' else (f'/art/{n}.webp' if MODE == 'live' else f'../art/{n}.webp')
CH = json.load(open(os.path.join(ROOT, 'assets', 'art', 'chars.json')))
from PIL import Image
def size(n):
    return Image.open(os.path.join(ART, f'{n}.webp')).size
SERIF = "Redaction, 'Times New Roman', Georgia, serif"
ACC = "'Redaction 70', Redaction, 'Times New Roman', Georgia, serif"
ANG = 50
WW, WD = 2200, 1500

def bb(n, x, y, w, extra='', cls='', inner='', lift=0, style=''):
    """billboard sprite standing at ground point (x, y), w world px wide"""
    sw, sh = size(n); h = w * sh / sw
    return (f'<div class="bb {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;{style}--lift:{lift}px">'
            f'<img src="{U(n)}" alt="" draggable="false" loading="eager" decoding="async">{inner}</div>')

ANIM = json.load(open(os.path.join(ROOT, 'assets', 'art', 'anim-frames.json'))) if os.path.exists(os.path.join(ROOT, 'assets', 'art', 'anim-frames.json')) else {}
SWING = json.load(open(os.path.join(ROOT, 'assets', 'art', 'swing-anchor.json'))) if os.path.exists(os.path.join(ROOT, 'assets', 'art', 'swing-anchor.json')) else {'pivotX': 48.53, 'pivotY': 26.26}

def sheet(name, w, style='', delay=0.0, cls=''):
    """A frame strip played by CSS steps(): flags, lanterns, windsocks and seasonal hangers.
    Three-frame painted sets are shipped as four-frame A,B,C,B strips, so every strip loops
    without snapping. Each strip carries its own gentle period in anim-frames.json."""
    f = ANIM[name]; h = w * f['h'] / f['w']; frames = f.get('frames', 4); seconds = f.get('seconds', 1.4)
    return (f'<i class="frm {cls}" style="width:{w:.0f}px;height:{h:.0f}px;background-image:url({U(name)});'
            f'background-size:{frames * 100}% 100%;animation:frames {seconds}s steps({frames},jump-none) infinite;'
            f'animation-delay:{-delay:.2f}s;{style}"></i>')

def anim_prop(name, x, y, w, cls='', delay=0.0, lift=0):
    """A standing animated strip sprite anchored at ground point (x, y)."""
    f = ANIM[name]; h = w * f['h'] / f['w']
    return (f'<div class="bb {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;--lift:{lift}px">'
            + sheet(name, w, 'left:0;top:0;', delay) + '</div>')


def flat_anim(name, x, y, w, delay=0.0):
    """An animated strip lying flat on the ground plane."""
    f = ANIM[name]; h = w * f['h'] / f['w']
    return (f'<div class="flat flat-anim" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px">'
            + sheet(name, w, 'left:0;top:0;', delay) + '</div>')


def stand(name, x, y, w, delay=0.0):
    """An animated strip standing on the ground at (x, y)."""
    f = ANIM[name]; h = w * f['h'] / f['w']
    return f'<div class="bb" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;--lift:0px">' + sheet(name, w, 'left:0;top:0;', delay) + '</div>'

# flags on the roof ridges: building -> (strip, apex fraction across, flag width)
FLAGS = {'townhall': ('flag-cream-strip', .50, 62), 'library': ('flag-red-strip', .74, 46), 'postoffice': ('flag-red-strip', .44, 46),
         'icing': ('flag-cream-strip', .69, 46), 'crumbclub': ('flag-red-strip', .51, 44), 'bandstand': ('flag-cream-strip', .49, 46),
         'toastie-hall': ('flag-red-strip', .50, 56), 'windmill-body': ('flag-cream-strip', .51, 40), 'silo': ('flag-red-strip', .31, 36)}
SEASON_FLAGS = {
    'christmas': {'flag-cream-strip': 'flag-christmas-cream-strip', 'flag-red-strip': 'flag-christmas-red-strip'},
    'halloween': {'flag-cream-strip': 'flag-halloween-pumpkin-strip', 'flag-red-strip': 'flag-halloween-ghost-strip'},
    'valentines': {'flag-cream-strip': 'flag-valentines-cream-strip', 'flag-red-strip': 'flag-valentines-red-strip'},
    'easter': {'flag-cream-strip': 'flag-easter-butter-strip', 'flag-red-strip': 'flag-easter-mint-strip'},
}
def flag_for(n):
    if n not in FLAGS: return ''
    strip, ax, w = FLAGS[n]
    style = f'left:{ax * 100:.0f}%;bottom:calc(100% - 4px);margin-left:-{w * .09:.0f}px;'
    out = sheet(strip, w, style, delay=(len(n) % 5) * .27, cls='fl-base')
    for season, mapping in SEASON_FLAGS.items():
        alt = mapping.get(strip)
        if alt:
            out += sheet(alt, w, style, delay=(len(n) % 5) * .27, cls=f'fl-sea fl-{season}')
    return out

PLQ = {  # cx, cy, width as fractions of the sprite
    'windmill': (.52, .94, .49), 'library': (.5, .31, .33), 'townhall': (.5, .43, .35), 'postoffice': (.43, .26, .47),
    'icing': (.45, .33, .5), 'toastie-hall': (.49, .48, .30), 'oven': (.43, .33, .33), 'cafe': (.46, .22, .53), 'bandstand': (.49, .16, .55), 'crumbclub': (.51, .30, .47), 'stall': (.5, .80, .56), 'cellar': (.5, .72, .48)}
def building(n, x, y, w, label):
    inner = ''
    if n == 'oven':  # puffs rise from the chimney mouth, which sits at 82% across and 31% down the sprite
        inner += ''.join(f'<i class="puff" style="left:82%;top:30%;animation-delay:{d}s;background-image:url({U("puff-" + str(k))})"></i>' for d, k in ((0, 2), (1.1, 3), (2.2, 1), (3.3, 3)))
    if n in PLQ:
        cx, cy, pw = PLQ[n]; fs = max(19 if n == 'toastie-hall' else 13, pw * w / (len(label) * 0.5 + 1.2))
        inner = f'<span class="sign" style="left:{cx*100}%;top:{cy*100}%;width:{pw*100}%;font-size:{min(fs, 30):.0f}px">{label}</span>'
    if n == 'townhall':
        inner += (f'<div class="townclock" aria-hidden="true"><img class="cf" src="{U("town-clock-face")}" alt="">'
                  f'<img class="ch hour" src="{U("town-clock-hour")}" alt="">'
                  f'<img class="ch minute" src="{U("town-clock-minute")}" alt=""></div>')
    return bb(n, x, y, w, inner=inner + flag_for(n), cls='bld')

def fountain_water():
    drops = ''.join(f'<i class="dr" style="left:{l}%;top:{t}%;--dx:{dx}px;animation-delay:{d}s"></i>' for (l, t, dx, d) in
                    [(50, 6, -34, 0), (50, 6, 30, .35), (50, 6, -14, .7), (50, 6, 16, 1.05), (38, 18, -40, .2), (62, 18, 42, .55), (44, 12, -22, .9), (56, 12, 24, 1.25)])
    ripples = ''.join(f'<i class="rp" style="left:{l}%;top:{t}%;animation-delay:{d}s"></i>' for (l, t, d) in [(27, 59, 0), (50, 66, .9), (70, 59, .45), (38, 70, 1.3), (62, 70, .2)])
    return drops + ripples

BENCHES = [(1990, 515, 'bench-wood', 0), (760, 515, 'bench-iron', 0), (960, 650, 'bench-wood', 0), (1240, 650, 'bench-wood', 1), (940, 990, 'bench-wood-back', 0), (1260, 990, 'bench-wood-back', 1)]

def ground_svg():
    s = f'<svg class="ground" width="{WW}" height="{WD}" viewBox="0 0 {WW} {WD}" aria-hidden="true">'
    s += '''<defs>
<pattern id="cob" width="34" height="26" patternUnits="userSpaceOnUse"><rect width="34" height="26" fill="#CDBF9F"/>
<rect x="2" y="2" width="14" height="10" rx="4" fill="#DCD0B3" stroke="#A99878" stroke-width="1.4"/><rect x="18" y="2" width="14" height="10" rx="4" fill="#D6C9AB" stroke="#A99878" stroke-width="1.4"/>
<rect x="-7" y="14" width="14" height="10" rx="4" fill="#D6C9AB" stroke="#A99878" stroke-width="1.4"/><rect x="9" y="14" width="16" height="10" rx="4" fill="#E0D5BA" stroke="#A99878" stroke-width="1.4"/><rect x="27" y="14" width="14" height="10" rx="4" fill="#D6C9AB" stroke="#A99878" stroke-width="1.4"/></pattern>
<pattern id="dirt" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#D8C08E"/><circle cx="8" cy="10" r="2" fill="#C7AC77"/><circle cx="28" cy="26" r="2.4" fill="#C7AC77"/><circle cx="20" cy="6" r="1.4" fill="#E6D3A8"/></pattern>
<radialGradient id="pond" cx="50%" cy="45%"><stop offset="0" style="stop-color:var(--g-pond-a,#8ED3EF)"/><stop offset=".8" style="stop-color:var(--g-pond-b,#5AAAD2)"/><stop offset="1" style="stop-color:var(--g-pond-c,#4B93BA)"/></radialGradient>
<radialGradient id="patch"><stop offset="0" style="stop-color:var(--g-patch,#A3C96A)"/><stop offset="1" style="stop-color:var(--g-patch,#A3C96A);stop-opacity:0"/></radialGradient>
<radialGradient id="patch2"><stop offset="0" style="stop-color:var(--g-patch2,#78A443)"/><stop offset="1" style="stop-color:var(--g-patch2,#78A443);stop-opacity:0"/></radialGradient>
</defs>'''
    s += f'<rect width="{WW}" height="{WD}" style="fill:var(--g-grass,#8EB656)"/>'
    for (cx, cy, r, g) in [(300, 1150, 420, 'patch'), (1500, 250, 380, 'patch'), (900, 600, 300, 'patch2'), (1900, 1250, 380, 'patch'), (100, 600, 260, 'patch2'), (1300, 1400, 300, 'patch2')]:
        s += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{g})" opacity=".8"/>'
    seed = 5
    for i in range(420):
        seed = (seed * 1103515245 + 12345) % 2147483648; x = seed % WW
        seed = (seed * 1103515245 + 12345) % 2147483648; y = seed % WD
        s += f'<path d="M{x} {y} l-4 -9 M{x} {y} l0 -11 M{x} {y} l4 -9" style="stroke:var(--g-tuft,#6A963A)" stroke-width="2" stroke-linecap="round"/>'
    for i in range(90):
        seed = (seed * 1103515245 + 12345) % 2147483648; x = seed % WW
        seed = (seed * 1103515245 + 12345) % 2147483648; y = seed % WD
        c = ['#FFFFFF', '#F6D36B', '#F2A3B3', '#C9B8F2'][i % 4]
        s += f'<g class="fl-g" fill="{c}"><circle cx="{x}" cy="{y}" r="3"/><circle cx="{x+4}" cy="{y+3}" r="3"/><circle cx="{x-2}" cy="{y+4}" r="3"/></g>'
    # dirt paths: one network that runs from the plaza to every building's door, feathered into the grass
    s += '<defs><filter id="feather" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="4"/></filter></defs>'
    PATHS = ['M1040 1000 C 980 1090 920 1160 885 1262', 'M1160 1000 C 1260 1080 1420 1160 1540 1268', 'M1100 1000 V1420',
             'M880 820 C 760 850 610 830 500 792', 'M1320 800 C 1450 806 1590 800 1700 786', 'M900 960 C 780 1010 660 1000 600 1010']
    for d in PATHS:
        s += f'<path d="{d}" stroke="#8F7648" stroke-opacity=".55" stroke-width="96" fill="none" stroke-linecap="round" filter="url(#feather)"/>'
    for d in PATHS:
        s += f'<path d="{d}" stroke="#B49766" stroke-width="80" fill="none" stroke-linecap="round"/><path d="{d}" stroke="url(#dirt)" stroke-width="68" fill="none" stroke-linecap="round"/>'
    for d in PATHS:
        s += f'<path d="{d}" stroke="#E6D3A4" stroke-opacity=".55" stroke-width="5" fill="none" stroke-dasharray="2 22" stroke-linecap="round"/>'
    # street + plaza (cobble)
    s += f'<rect x="-20" y="392" width="{WW + 40}" height="104" fill="#A99878"/><rect x="-20" y="398" width="{WW + 40}" height="92" fill="url(#cob)"/>'
    s += '<rect x="1046" y="480" width="108" height="140" fill="url(#cob)"/>'
    s += '<circle cx="1100" cy="800" r="232" fill="#A99878"/><circle cx="1100" cy="800" r="224" fill="url(#cob)"/><circle cx="1100" cy="800" r="150" fill="none" stroke="#B8A886" stroke-width="5"/>'
    # pond
    s += '<ellipse cx="1930" cy="820" rx="200" ry="140" style="fill:var(--g-bank,#6E8F3E)"/><ellipse cx="1930" cy="815" rx="186" ry="126" fill="url(#pond)" stroke="#4E7B33" stroke-width="6"/>'
    s += '<path d="M1830 780 q24 -8 48 0 M1930 860 q24 -8 48 0 M1980 760 q18 -6 36 0" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none"/>'
    s += ''.join(f'<ellipse class="ripple" style="animation-delay:{d}s" cx="1930" cy="815" rx="60" ry="40" fill="none" stroke="#DFF3FB" stroke-width="3"/>' for d in (0, 1.5))
    # field
    s += '<rect x="230" y="1010" width="490" height="320" rx="16" style="fill:var(--g-field,#7DB04A)" stroke="#FFFFFF" stroke-width="6"/>'
    s += ''.join(f'<rect x="{230 + i * 70}" y="1013" width="35" height="314" style="fill:var(--g-stripe,#8CC058)" opacity=".55"/>' for i in range(7))
    s += '<path d="M475 1010 V1330" stroke="#fff" stroke-width="5"/><circle cx="475" cy="1170" r="56" fill="none" stroke="#fff" stroke-width="5"/>'
    s += '<rect x="230" y="1110" width="70" height="120" fill="none" stroke="#fff" stroke-width="5"/><rect x="650" y="1110" width="70" height="120" fill="none" stroke="#fff" stroke-width="5"/>'
    s += '</svg>'
    return s

def ring(x, y, lead=False, rx=110, ry=110):
    return f'<div class="ring{" lead" if lead else ""}" style="left:{x - rx}px;top:{y - ry}px;width:{rx*2}px;height:{ry*2}px"></div>'

def flat_shadow(x, y, w):
    return f'<div class="fsh" style="left:{x - w/2}px;top:{y - w*0.22}px;width:{w}px;height:{w*0.44}px"></div>'

HATS = json.load(open(os.path.join(ROOT, 'assets', 'art', 'hats.json')))
def toast_parts(n, w):
    hat = None
    if isinstance(n, tuple): n, hat = n
    m = CH[n]; s = w / m['w']
    bh = (m['cut'] + 4) * s; lt = m['legTop'] * s; lh = m['legH'] * s; H = (m['legTop'] + m['legH']) * s
    return (f'<div class="tw" style="width:{w}px;height:{H:.1f}px">'
            f'<img class="lg L" src="{U(n + "-legL")}" alt="" style="top:{lt:.1f}px;transform-origin:{m["hipL"] * s:.1f}px 0">'
            f'<img class="lg R" src="{U(n + "-legR")}" alt="" style="top:{lt:.1f}px;transform-origin:{m["hipR"] * s:.1f}px 0">'
            f'<img class="bd" src="{U(n + "-body")}" alt="" style="height:{bh:.1f}px">' + hat_img(hat, m, s) + season_hats(m, s) + '</div>'), H

def season_hats(m, s):
    # Ambient townsfolk wear the season's accessory while a season is on; the normal hat hides
    # (see season.py). Live players get the same accessory from town-avatars.js with the live-hat class.
    if MODE == 'canvas' or 'crownX' not in m: return ''  # painted-headphone Ana has no hat anchor
    return (hat_img('santa', m, s, 'sh sh-xmas') + hat_img('witch', m, s, 'sh sh-hall')
            + hat_img('valentines-headband', m, s, 'sh sh-val') + hat_img('easter-bunny-ears', m, s, 'sh sh-east'))

def hat_img(hat, m, s, cls=''):
    if not hat: return ''
    c = HATS[hat]; hw, hh = size(f'hat-{hat}'); w = m['w'] * c['w'] * s; h = hh * w / hw
    left = (m['crownX'] + c['dx']) * s - w / 2; top = (m['crownY'] + c['sink']) * s - h
    return f'<img class="hat {cls}" src="{U("hat-" + hat)}" alt="" style="left:{left:.1f}px;top:{top:.1f}px;width:{w:.1f}px;height:{h:.1f}px">'

# A toast is a painted base plus a hat layer (docs/art-prompts.md). Ana keeps her painted headphones.
PEOPLE = {'Ana': 'toast-headphones', 'Ben': ('toast-strawberry', 'beanie'), 'Carla': ('toast-plain', 'party'), 'Dev': ('toast-chocolate', 'paperboat'),
          'Eli': ('toast-butter', 'chef'), 'Faye': ('toast-peanut', 'sweatband'), 'Gus': ('toast-avocado', 'deerstalker'), 'Hana': ('toast-avocado', 'witch'),
          'Ivo': ('toast-chocolate', 'santa'), 'Jo': ('toast-plain', 'witch'), 'Kai': ('toast-butter', 'party'), 'Lea': ('toast-peanut', 'chef')}
CW = 64
def person(name, x, y, state='idle', tag=True, flip=False, gold=False, delay=0):
    parts, H = toast_parts(PEOPLE[name], CW)
    t = f'<span class="nt{" gold" if gold else ""}">{name}</span>' if tag else ''
    return (f'<div class="bb ch {state}" style="left:{x}px;top:{y}px;width:{CW}px;height:{H:.0f}px;--lift:0px;animation-delay:{delay}s">'
            f'<div class="fl" style="{"transform:scaleX(-1)" if flip else ""}">{parts}</div>{t}</div>' + flat_shadow(x, y, 54))

def walker(name, path, dur, delay, flipdur=None, gold=False, extra=''):
    parts, H = toast_parts(PEOPLE[name], CW)
    fl = f'<div class="fl" style="animation:flip {flipdur}s steps(1) {delay}s infinite">' if flipdur else '<div class="fl">'
    return (f'<div class="mv" style="offset-path:path(\'{path}\');animation:route {dur}s linear {delay}s infinite{";animation-direction:alternate" if flipdur else ""}">'
            f'<div class="fsh" style="left:-27px;top:-12px;width:54px;height:24px"></div>'
            f'<div class="bb ch walk" style="left:0;top:0;width:{CW}px;height:{H:.0f}px;--lift:0px">{fl}{parts}</div>{extra}<span class="nt{" gold" if gold else ""}">{name}</span></div></div>')

# ---------------- the surroundings ----------------
# Past the ground the town used to end in a flat color. A wide apron of grass, a few long strips of
# forest (tools/art/apron.py) and some hills wrap it, so zooming out or the phone's opening swoop
# never shows a void. Strips, not hundreds of trees, keep the number of layers small.
AM = 1800
def apron():
    w, h = WW + 2 * AM, WD + 2 * AM
    o = f'<svg class="apron" width="{w}" height="{h}" viewBox="{-AM} {-AM} {w} {h}" aria-hidden="true"><defs>'
    o += '</defs>'
    o += f'<rect x="{-AM}" y="{-AM}" width="{w}" height="{h}" style="fill:var(--g-grass,#8EB656)"/>'
    seed = 91
    for (cx, cy, r, g) in [(-600, 200, 520, 'patch2'), (2800, 400, 560, 'patch2'), (1100, -700, 700, 'patch'), (-500, 1300, 500, 'patch'), (2900, 1200, 520, 'patch'), (1100, 2000, 680, 'patch2')]:
        o += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{g})" opacity=".7"/>'
    for i in range(240):
        seed = (seed * 1103515245 + 12345) % 2147483648; x = seed % w - AM
        seed = (seed * 1103515245 + 12345) % 2147483648; y = seed % h - AM
        if -40 < x < WW + 40 and -40 < y < WD + 40:
            continue
        o += f'<path d="M{x} {y} l-4 -9 M{x} {y} l0 -11 M{x} {y} l4 -9" style="stroke:var(--g-tuft,#6A963A)" stroke-width="2" stroke-linecap="round"/>'
    o += '</svg>'
    cx = WW / 2
    # The forest rows below sit in front of the sky. The old CSS hills behind them are gone: three huge rounded divs peeked out above the trees and showed as a hard pale rectangle.
    # the painted forest: a deep row behind a near row to the north, a low row to the south, and an edge strip down each side
    def forest_top(x, y, w, cls='apron-tree', far='', style=''):
        sw, sh = size('forest-top'); h = w * sh / sw
        alts = (f'<img class="forest-alt christmas" src="{U("forest-top-christmas")}" alt="" draggable="false" loading="eager" decoding="async">'
                f'<img class="forest-alt halloween" src="{U("forest-top-halloween")}" alt="" draggable="false" loading="eager" decoding="async">')
        return (f'<div class="bb {cls} has-season-forest{far}" style="left:{x}px;top:{y}px;width:{w}px;height:{h:.0f}px;--lift:0px;{style}">'
                f'<img class="forest-base" src="{U("forest-top")}" alt="" draggable="false" loading="eager" decoding="async">{alts}</div>')
    for y, far, fw, dx0 in [(-360, ' far', 2700, 0), (-30, '', 2400, 0)]:
        for k in (-1, 0, 1):
            o += forest_top(cx + k * (fw - 340), y, fw, cls='apron-tree', far=far)
    for k in (-2, -1, 0, 1, 2):
        o += forest_top(cx + k * 1300, WD + 760, 1700, cls='apron-tree forest-front', style='filter:brightness(.97);')
    for i, y in enumerate((330, 640, 950, 1260, 1570)):
        o += bb('forest-patch', -620 - (i % 2) * 150, y, 1200, cls='apron-tree side-patch')
        o += bb('forest-patch', WW + 620 + (i % 2) * 150, y, 1200, cls='apron-tree side-patch')
    # seasonal forest edges, painted for the holidays
    for side, x, flip in (('left', -500, ''), ('right', WW + 500, ' flipx')):
        o += (f'<div class="bb forest-side-sea{flip}" style="left:{x}px;top:1780px;width:1000px;height:1830px;--lift:0px">'
              f'<img class="fs-sea christmas" src="{U("forest-side-christmas")}" alt="" draggable="false" loading="eager" decoding="async">'
              f'<img class="fs-sea halloween" src="{U("forest-side-halloween")}" alt="" draggable="false" loading="eager" decoding="async"></div>')
    return o

# ---------------- scene ----------------
G = ground_svg()
APRON = apron()
B = ''
# far trees / back row
for (n, x, y, w) in [('tree-oak', 80, 300, 200), ('tree-round', 700, 260, 150), ('tree-young', 860, 290, 110), ('tree-round', 1320, 300, 150), ('tree-oak', 2080, 330, 210), ('tree-willow', 1990, 640, 230), ('tree-orange', 70, 760, 160), ('tree-oak', 120, 1450, 220), ('tree-round', 2120, 1150, 170), ('tree-young', 860, 1460, 110), ('tree-orange', 1400, 1470, 150)]:
    B += bb(n, x, y, w, cls='tree' if n.startswith('tree') else '')
B += bb('wheat-field', 110, 395, 190)
import os
if os.path.exists(os.path.join(ART, 'windmill-body.webp')) and os.path.exists(os.path.join(ART, 'windmill-sails.webp')):
    # sails sit on the hub; HUB is the hub point as a fraction of the body sprite
    HUB = json.load(open(os.path.join(ROOT, 'assets', 'art', 'windmill-hub.json'))) if os.path.exists(os.path.join(ROOT, 'assets', 'art', 'windmill-hub.json')) else {'x': .5, 'y': .32, 'sails': 1.0}
    sw = 230 * HUB['sails']
    B += bb('windmill-body', 290, 380, 230, inner=f'<img class="sails" src="{U("windmill-sails")}" alt="" style="left:{HUB["x"]*100}%;top:{HUB["y"]*100}%;width:{sw}px;height:{sw}px">' + '<span class="sign" style="left:51%;top:92%;width:45%;font-size:24px">Windmill</span>')
else:
    B += building('windmill', 290, 380, 230, 'Windmill')
B += building('library', 545, 388, 270, 'Library')
B += building('townhall', 1100, 386, 350, 'Town Hall')
B += building('postoffice', 1500, 388, 270, 'Post Office')
B += building('icing', 1810, 388, 270, 'Icing Studio')
B += bb('bunting', 1310, 330, 260, lift=0, style='') + bb('bunting', 860, 330, 230)
# street furniture
for x in (420, 900, 1290, 1680):
    B += bb('lamp', x, 506, 34)
# middle row
B += building('oven', 470, 770, 330, 'The Oven')
B += bb('sack-pile', 660, 790, 80) + bb('barrel', 280, 790, 44)
B += building('cafe', 790, 790, 250, 'Gossip Café')
B += anim_prop('fountain-strip', 1100, 880, 240, cls='fountain') + flat_anim('ripple-strip', 1930, 815, 250)
for (x, y, n, fl) in BENCHES:
    B += bb(n, x, y, {'bench-wood': 110, 'bench-iron': 100, 'bench-wood-back': 124}[n], cls='bench' + (' flipx' if fl else ''))
for (x, y) in [(900, 760), (1300, 760), (1010, 1030), (1190, 1030)]:
    B += bb('lamp', x, y, 34)
B += bb('planter-a', 860, 870, 110) + bb('planter-b', 1340, 870, 110)
B += building('stall', 1430, 790, 220, 'Market Scales') + anim_prop('scales-strip', 1280, 850, 62)
B += building('bandstand', 1700, 780, 240, 'Bandstand')
B += bb('dock-ramp', 1830, 935, 120)
B += ''.join(f'<div class="duckw" style="animation-delay:{d}s">' + anim_prop('duck-strip', x, y, 56) + '</div>' for (x, y, d) in [(1900, 790, 0), (1990, 840, .6), (1950, 900, 1.2)])
B += bb('grass2', 2160, 760, 50) + bb('grass2', 1810, 860, 44)
# bottom row
B += bb('goal', 255, 1230, 120) + f'<div class="bb" style="left:700px;top:1230px;width:120px;height:120px;--lift:0px;transform:translate(-50%,-100%) rotateX(calc(var(--ang) * -1)) scaleX(-1)"><img src="{U("goal")}" alt=""></div>'
B += building('crumbclub', 880, 1250, 270, 'Crumb Club')
B += building('cellar', 1100, 1320, 170, 'Cellar Door')
# The A-frame stays planted; the seat layer rotates from the painted hook midpoint like a pendulum.
SWING_HTML = (f'<div class="bb swing" style="left:1300px;top:1230px;width:180px;height:{180 * SWING["h"] / SWING["w"]:.0f}px;--lift:0px">'
              f'<img class="swing-frame" src="{U("swing-frame")}" alt="" draggable="false" loading="eager" decoding="async">'
              f'<img class="swing-seat" src="{U("swing-seat")}" alt="" draggable="false" loading="eager" decoding="async" '
              f'style="transform-origin:{SWING["pivotX"]}% {SWING["pivotY"]}%"></div>')
B += SWING_HTML
B += building('toastie-hall', 1540, 1270, 270, 'Toastie Hall')
B += bb('silo', 1850, 1200, 250)
B += bb('sacks', 1990, 1215, 70) + bb('barrel', 1390, 1260, 44)
B += bb('bush-flower', 770, 1290, 90) + bb('bush-big', 1020, 1190, 120) + bb('hedge', 2050, 1320, 120) + bb('tulip-bed', 1180, 1330, 110)
for (n, x, y, w) in [('rock-1', 70, 560, 130), ('rock-2', 2130, 470, 150), ('rock-3', 2120, 1140, 170), ('rock-1', 60, 1330, 120), ('rock-2', 1760, 1420, 110)]:
    B += bb(n, x, y, w)
B += stand('windsock-strip', 150, 650, 96, 0) + stand('windsock-strip', 2120, 900, 96, .9)
B += bb('flowerpot', 650, 520, 48) + bb('flowerpot', 1630, 520, 48)

import re
def untag(h): return re.sub(r'<span class="nt[^"]*">[^<]*</span>', '', h)  # townsfolk carry no name tag in the live town
R = ring(1540, 1300, False, 100, 45) + ring(470, 880, True, 150, 110) + ring(1100, 470, False, 120, 60) + ring(1430, 870, False, 120, 90) + ring(545, 470, False, 110, 60)
P = ''
for i, (n, dx, dy) in enumerate([('Eli', -80, 0), ('Ben', -30, 30), ('Gus', 30, 10), ('Ivo', 80, 30), ('Carla', 0, 60)]):
    P += person(n, 470 + dx, 880 + dy, 'hop' if i % 2 == 0 else 'idle', tag=(n in ('Eli', 'Ivo')), delay=i * .3)
YOU = (1100, 1060)
P += person('Ana', YOU[0], YOU[1], 'walk you', gold=True).replace('>Ana<', '>You · Ana<')
P += person('Hana', 1250, 1240, 'idle', flip=True)
PNAMED = P
P = ''
P += person('Faye', 360, 1170, 'kick') + person('Kai', 600, 1170, 'kick2', flip=True)
P += f'<div class="ballmv"><div class="bb ballb" style="left:390px;top:1185px;width:40px;height:40px;--lift:0px"><img src="{U("ball")}" alt=""></div></div>'
P += walker('Dev', 'M -60 440 L 2260 440', 30, -8)
P += walker('Jo', 'M 2260 465 L -60 465', 36, -20)
# scooter rider around the plaza
sc_parts, H = toast_parts(PEOPLE['Lea'], CW)
sc_parts = sc_parts.replace('class="tw"', 'class="tw still"')
SC_DUR = 16
P += (f'<div class="mv" style="offset-path:path(\'M 330 575 L 1880 575\');animation:route {SC_DUR}s ease-in-out -4s infinite alternate">'
      f'<div class="fsh" style="left:-46px;top:-14px;width:92px;height:28px"></div>'
      f'<div class="bb ch ride" style="left:0;top:0;width:92px;height:{H+18:.0f}px;--lift:0px">'
      f'<div class="fl" style="position:relative;width:92px;height:{H+18:.0f}px;animation:flip {SC_DUR*2}s steps(1) -4s infinite">'
      f'<div class="rd" style="position:absolute;inset:0">'
      f'<img src="{U("scooter")}" alt="" style="position:absolute;left:0;bottom:0;width:92px;height:auto">'
      f'<div style="position:absolute;left:16px;bottom:22px;width:{CW}px">{sc_parts}</div></div></div></div>'
      f'<span class="nt gold">Lea</span></div>')
PAMB = untag(P)
P = PNAMED + P
SMOKE = ''  # the oven's smoke is now part of the oven sprite (see building)
RIB = f'<div class="bb rib" style="left:600px;top:800px;width:300px;height:92px;--lift:222px;--push:60px"><img src="{U("ribbon")}" alt="" loading="eager"><span>Hot Takes · Leading 5 of 12</span></div>'
RIB2 = ''
HINTS = ''.join(f'<div class="bb hintb" style="left:{x}px;top:{y}px;width:0;height:0;--lift:{lift}px"><span class="hint"><b class="k{k}">{k}</b>{t}</span></div>'
                for (x, y, k, t, lift) in [(1240, 650, 'A', 'Sit', 64), (1300, 1230, 'A', 'Swing', 200), (1930, 700, 'A', 'Feed ducks', 30), (1250, 1010, 'Y', 'Ride', 0)])

SHEET_CSS = '''
.frm{position:absolute;display:block;background-repeat:no-repeat;background-size:400% 100%;background-position:0 0;pointer-events:none;animation:frames 2.8s steps(4,jump-none) infinite}
@keyframes frames{to{background-position:100% 0}}
.flipx>img{transform:scaleX(-1)}
.frm.fl-sea{display:none}
.bb>img.forest-alt,.bb>img.fs-sea{position:absolute;inset:0;display:none}
.bb>img.forest-base{display:block}
/* Forest tiles overlap, and each is cut straight at its edges. Fade the sides so a neighbour shows through
   instead of a seam, and fade the top of the front row so it grows out of the snow instead of starting on a line. */
.apron-tree.has-season-forest>img{-webkit-mask-image:linear-gradient(to right,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(to right,transparent,#000 12%,#000 88%,transparent)}
.apron-tree.forest-front>img{-webkit-mask-image:linear-gradient(to right,transparent,#000 17%,#000 83%,transparent),linear-gradient(to bottom,transparent,#000 24%);mask-image:linear-gradient(to right,transparent,#000 17%,#000 83%,transparent),linear-gradient(to bottom,transparent,#000 24%);-webkit-mask-composite:source-in;mask-composite:intersect}
.forest-side-sea{display:none}
.stage[data-season="christmas"] .fl-base,.stage[data-season="christmas"] .bb>img.forest-base,
.stage[data-season="halloween"] .fl-base,.stage[data-season="halloween"] .bb>img.forest-base,
.stage[data-season="valentines"] .fl-base,.stage[data-season="easter"] .fl-base{display:none}
.stage[data-season="christmas"] .fl-christmas{display:block}
.stage[data-season="halloween"] .fl-halloween{display:block}
.stage[data-season="valentines"] .fl-valentines{display:block}
.stage[data-season="easter"] .fl-easter{display:block}
.stage[data-season="christmas"] .bb>img.forest-alt.christmas,
.stage[data-season="christmas"] .bb>img.fs-sea.christmas{display:block}
.stage[data-season="christmas"] .forest-side-sea{display:block}
.stage[data-season="halloween"] .bb>img.forest-alt.halloween,
.stage[data-season="halloween"] .bb>img.fs-sea.halloween{display:block}
.stage[data-season="halloween"] .forest-side-sea{display:block}
.stage[data-season="christmas"] .side-patch,.stage[data-season="halloween"] .side-patch{display:none}
.stage[data-season="christmas"] .forest-side-sea .fs-sea,.stage[data-season="halloween"] .forest-side-sea .fs-sea{filter:none}
@media (prefers-reduced-motion: reduce){.frm{animation:none}}
'''
CSS = f'''
.js .stage:not(.ready) *{{animation-play-state:paused !important}}
.js .stage:not(.ready) .loader,.js .stage:not(.ready) .loader *{{animation-play-state:running !important}}
.stage{{position:relative;width:1440px;height:810px;overflow:hidden;perspective:4200px;perspective-origin:50% 30%;background:linear-gradient(180deg,var(--g-sky-a,#BFE0F2) 0,var(--g-sky-b,#E1EFD3) 16%,var(--g-grass,#8EB656) 38%);font-family:{SERIF}}}
.cam{{position:absolute;left:0;top:0;width:1440px;height:810px;transform-style:preserve-3d;transform-origin:50% 0;transform:translate(var(--camx,0px),var(--camy,190px)) scale(var(--zoom,.615))}}
.world{{position:absolute;left:{(1440 - WW) / 2}px;top:-150px;width:{WW}px;height:{WD}px;transform-origin:50% 0;transform:rotateX(var(--ang));transform-style:preserve-3d;--ang:{ANG}deg}}
.ground{{position:absolute;left:0;top:0}}
.apron{{position:absolute;left:{-1800}px;top:{-1800}px}}
.hill{{border-radius:50% 50% 0 0/100% 100% 0 0;background:linear-gradient(180deg,var(--g-hill-a,#8DB36A),var(--g-hill-b,#7FA85A));opacity:.9;pointer-events:none}}
.hill.b{{background:linear-gradient(180deg,var(--g-hill-b,#7FA85A),var(--g-hill-a,#8DB36A));opacity:.8}}
.apron-tree.far{{opacity:.9}}
.bb{{position:absolute;transform-origin:50% 100%;transform:translate(-50%,-100%) rotateX(calc(var(--ang) * -1)) translateY(calc(var(--lift) * -1)) translateZ(var(--push,0px));transform-style:preserve-3d}}
.sails{{position:absolute;transform:translate(-50%,-50%);animation:spin 9s linear infinite}}
@keyframes spin{{to{{transform:translate(-50%,-50%) rotate(360deg)}}}}
.bb>img{{display:block;width:100%;height:100%;user-select:none;pointer-events:none}}
.sign{{position:absolute;transform:translate(-50%,-50%);text-align:center;color:var(--plaque-text,#FBEFD2);font-family:{SERIF};line-height:1;white-space:nowrap;text-shadow:0 1px 0 var(--toast-wood-edge,#3E2414),0 0 6px rgba(62,36,20,.6);letter-spacing:.2px}}
.ring{{position:absolute;border-radius:50%;border:5px dashed var(--parchment-glow,#FFF3C4);background:radial-gradient(ellipse,rgba(255,227,154,.25),rgba(255,227,154,.05) 70%);box-shadow:0 0 18px rgba(255,236,170,.6)}}
.ring.lead{{background:radial-gradient(ellipse,rgba(255,227,154,.55),rgba(255,227,154,.15) 70%);box-shadow:0 0 30px rgba(255,236,170,.95),inset 0 0 24px rgba(255,236,170,.8);animation:glow 1.6s ease-in-out infinite alternate}}
.fsh{{position:absolute;border-radius:50%;background:radial-gradient(ellipse,rgba(40,60,20,.45),rgba(40,60,20,0) 70%)}}
.tw{{position:relative}}
.tw img{{position:absolute;left:0;width:100%;height:auto;display:block}}
.tw .bd{{top:0;width:100%;height:auto}}
.tw .bk{{top:0;width:100%;height:auto;opacity:0;animation:blink 4.6s infinite;animation-delay:var(--bk,0s)}}
@keyframes blink{{0%,94%,100%{{opacity:0}}95.5%,98%{{opacity:1}}}}
.tw img.hat{{position:absolute;height:auto}}
.walk .hat{{animation:bob .36s ease-in-out infinite alternate}}
.walk .lg.L{{animation:legA .36s ease-in-out infinite alternate}}
.walk .lg.R{{animation:legA .36s ease-in-out -.36s infinite alternate}}
.walk .bd{{animation:bob .36s ease-in-out infinite alternate}}
.walk .bk{{animation:blink 4.6s infinite,bob .36s ease-in-out infinite alternate;animation-delay:var(--bk,0s),0s}}
.walk .fl{{animation-fill-mode:both}}
.ch .fl{{position:relative;width:100%;height:100%;transform-style:preserve-3d}}
.ch.idle .fl,.ch.hop .fl{{animation:breathe 2.4s ease-in-out infinite}}
.ch.hop .fl{{animation:hop 1s ease-in-out infinite}}
.ch.kick .lg.R,.ch.kick2 .lg.R{{animation:kick 2.4s ease-in-out infinite}}
.ch.kick2 .lg.R{{animation-delay:-1.2s}}
.wobble{{animation:wob 3s ease-in-out infinite}}
@keyframes legA{{from{{transform:rotate(20deg)}}to{{transform:rotate(-20deg)}}}}
@keyframes bob{{from{{transform:translateY(0) rotate(-2deg)}}to{{transform:translateY(-5px) rotate(2deg)}}}}
@keyframes breathe{{0%,100%{{transform:scale(1,1)}}50%{{transform:scale(1.02,.97) translateY(1px)}}}}
@keyframes hop{{0%,55%,100%{{transform:translateY(0) scale(1,1)}}20%{{transform:translateY(0) scale(1.08,.9)}}35%{{transform:translateY(-18px) scale(.95,1.06) rotateY(18deg)}}}}
@keyframes kick{{0%,40%,100%{{transform:rotate(0)}}48%{{transform:rotate(-50deg)}}56%{{transform:rotate(0)}}}}
@keyframes flip{{0%{{transform:scaleX(1)}}50%{{transform:scaleX(-1)}}}}
@keyframes route{{from{{offset-distance:0%}}to{{offset-distance:100%}}}}
@keyframes flip{{0%{{transform:scaleX(1)}}50%{{transform:scaleX(-1)}}100%{{transform:scaleX(-1)}}}}
@keyframes ridebob{{0%{{transform:translateY(0) rotate(-1deg)}}50%{{transform:translateY(-3px) rotate(1deg)}}100%{{transform:translateY(0) rotate(-1deg)}}}}
.ride .rd{{animation:ridebob .5s ease-in-out infinite;transform-origin:50% 100%}}
@keyframes glow{{from{{opacity:.75}}to{{opacity:1}}}}
@keyframes wob{{0%,100%{{transform:rotateY(-14deg)}}50%{{transform:rotateY(14deg)}}}}
.mv{{position:absolute;left:0;top:0;offset-rotate:0deg;offset-anchor:0 0;transform-style:preserve-3d}}
.mv>.bb{{left:0;top:0}}
.ch .nt,.mv .nt{{position:absolute;left:50%;top:-50px;transform:translateX(-50%)}}
.mv>.nt{{transform:translate(-50%,-100%) rotateX(calc(var(--ang) * -1)) translateY(-112px);transform-origin:50% 100%;top:0;left:0}}
.nt{{white-space:nowrap;background:linear-gradient(var(--wood-mid,#7E5232),var(--crust-mid,#5E3A21));border:2px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 0 0 1.5px var(--brass,#D9B25C);border-radius:8px;padding:2px 9px;font:400 15px/1.2 {SERIF};color:var(--plaque-text,#FBEFD2)}}
.nt.gold{{background:linear-gradient(var(--gold,#F6D36B),var(--brass-deep,#D9A83A));color:var(--wood-ink-deep,#3B2414);box-shadow:inset 0 0 0 1.5px var(--parchment-glow,#FFF3C4)}}
.flat-anim .frm{{position:absolute;left:0;top:0}}
.townclock{{position:absolute;left:50%;top:19.4%;width:18.5%;aspect-ratio:1;transform:translateX(-50%);pointer-events:none}}
.townclock .cf{{position:absolute;inset:0;width:100%;height:100%;display:block}}
.townclock .ch{{position:absolute;left:50%;bottom:50%;width:auto;display:block;transform-origin:50% 100%;transform:translateX(-50%) rotate(0deg)}}
.townclock .ch.hour{{height:26%}}
.townclock .ch.minute{{height:38%}}
.ballmv,.duckw{{position:absolute;left:0;top:0;transform-style:preserve-3d}}
.ballmv .ballb{{animation:ball 2.4s ease-in-out infinite}}
@keyframes ball{{0%,8%{{left:390px}}50%,58%{{left:570px}}100%{{left:390px}}}}
.duckw .bb{{animation:duck 1.8s ease-in-out infinite alternate}}
@keyframes duck{{from{{margin-top:0}}to{{margin-top:6px}}}}
.ripple{{transform-box:fill-box;transform-origin:center;animation:ripple 3s ease-out infinite}}
@keyframes ripple{{from{{transform:scale(.4);opacity:.8}}to{{transform:scale(2.4);opacity:0}}}}
.smoke{{position:absolute;width:30px;height:30px;border-radius:50%;background:rgba(250,246,236,.75);transform:rotateX(calc(var(--ang) * -1));animation:smoke 3.9s ease-out infinite}}
@keyframes smoke{{from{{transform:rotateX(-50deg) translateY(0) scale(.6);opacity:.8}}to{{transform:rotateX(-50deg) translateY(-120px) scale(1.8);opacity:0}}}}
.rib img{{position:absolute;inset:0}}
.rib span{{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);white-space:nowrap;font:400 19px {SERIF};color:var(--wood-ink-deep,#3B2414)}}
.rib{{animation:ribbob 2.4s ease-in-out infinite}}
@keyframes ribbob{{0%,100%{{margin-top:0}}50%{{margin-top:-8px}}}}
.hint{{position:absolute;left:0;bottom:0;transform:translateX(-50%);display:flex;align-items:center;gap:6px;white-space:nowrap;background:linear-gradient(var(--wood-mid,#7E5232),var(--crust-mid,#5E3A21));border:2px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 0 0 1.5px var(--brass,#D9B25C);border-radius:16px;padding:3px 12px 3px 4px;font:400 16px {SERIF};color:var(--plaque-text,#FBEFD2)}}
.hint b{{display:inline-flex;width:22px;height:22px;border-radius:11px;align-items:center;justify-content:center;font:400 14px {SERIF};color:#fff;border:1.5px solid rgba(255,255,255,.7)}}
.kA{{background:var(--btn-green,#5BAA4A)}}.kB{{background:var(--btn-red,#D9534F)}}.kY{{background:var(--sun,#E8B93A);color:var(--wood-ink-deep,#3B2414) !important}}
.hud{{position:absolute;z-index:5;color:var(--plaque-text,#FBEFD2);font-family:{SERIF}}}
.plq{{border:22px solid transparent;border-image:url({U("plaque-brass")}) 40 46 fill / 22px 24px stretch;padding:0 4px;display:flex;align-items:center}}
.feed{{border:16px solid transparent;border-image:url({U("bar")}) 20 30 20 60 fill / 14px 18px 14px 36px stretch;padding:0 4px 0 18px;font-size:16px}}
@media (prefers-reduced-motion: reduce){{*{{animation:none !important}}}}
'''
CSS += SHEET_CSS


HUD = RIB2 + f'''
<div class="hud plq" style="left:14px;top:10px;height:28px;gap:14px">
  <span style="font:400 30px {ACC};color:var(--gold-soft,#F3D27A);text-shadow:0 2px 0 var(--toast-wood-edge,#3E2414)">TOAST</span>
  <span style="font-size:24px">Toast Town</span><span style="font-size:18px;color:var(--parchment-warm,#F3DDB0)">· Walk into a glowing circle to vote</span>
</div>
<div class="hud" style="right:14px;top:10px;display:flex;gap:10px">
  <div class="plq" style="height:28px;font-size:19px">Next game in&nbsp;<span style="color:var(--gold-soft,#F3D27A)">0:18</span></div>
  <div class="plq" style="height:28px;font-size:19px"><span style="color:var(--gold-soft,#F3D27A)">★</span>&nbsp;Host pick</div>
</div>
<div class="hud" aria-live="polite" style="right:14px;bottom:12px;display:flex;flex-direction:column;gap:4px;width:250px">
  <div class="plq" style="height:22px;font-size:16px">Lea is riding a scooter</div>
  <div class="plq" style="height:22px;font-size:16px">Faye scored on Kai</div>
</div>'''

SEASON, SEASON_FX, SEASON_CSS = '', '', ''
if MODE in ('local', 'live'):  # the canvas mockups have no season art
    sys.path.insert(0, os.path.dirname(__file__))
    import season
    SEASON, SEASON_FX, SEASON_CSS = season.build(U, size)
SCENE = f'<div class="world">{APRON}{G}{R}{B}{P}{SMOKE}{RIB}{HINTS}{SEASON}</div>'


PHONE_CAM = 'transform:translate(0px,-188px) scale(1.3);animation:swoop 2.8s cubic-bezier(.6,0,.2,1) 2.2s both'
PHONE_CSS = f'''
@keyframes swoop{{from{{transform:translate(0px,250px) scale(.2)}}to{{transform:translate(0px,-188px) scale(1.3)}}}}
.ui{{position:absolute;z-index:6;color:var(--plaque-text,#FBEFD2);font-family:{SERIF}}}
.ui.in{{animation:uiin .5s ease-out 4.8s both}}
@keyframes uiin{{from{{opacity:0;transform:translateY(10px)}}to{{opacity:1;transform:none}}}}
.btn{{border-radius:999px;border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:inset 0 -5px 0 rgba(0,0,0,.25),inset 0 3px 0 rgba(255,255,255,.35),0 4px 0 var(--toast-wood-edge,#3E2414);color:#fff;font:400 15px/1.05 {SERIF};display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer}}

.plq.s{{border-width:12px;border-image-width:12px 14px;padding:0 6px}}
.btn b{{font:400 26px/1 {SERIF}}}
'''
PHONE_HUD = f'''
<div class="ui in" style="left:12px;right:12px;top:44px;display:flex;gap:8px">
  <div class="plq s" style="flex:1;height:46px;flex-direction:column;align-items:flex-start;justify-content:center"><div style="font-size:20px">Toast Town</div><div style="font-size:14px;color:var(--parchment-warm,#F3DDB0)">Next game in <span style="color:var(--gold-soft,#F3D27A)">0:18</span></div></div>
  <button aria-label="Open the full map" style="width:110px;height:70px;padding:0;cursor:pointer;border:3px solid var(--toast-wood-edge,#3E2414);border-radius:10px;box-shadow:inset 0 0 0 2px var(--brass,#D9B25C),0 3px 0 var(--toast-wood-edge,#3E2414);overflow:hidden;background:var(--leaf,#8EB656)"><img src="{U("minimap")}" alt="" style="width:104px;height:64px;object-fit:cover;display:block;margin:0"></button>
</div>
<div class="ui in plq s" style="left:12px;right:12px;top:124px;height:40px;font-size:14.5px;gap:8px">
  <span style="color:var(--gold-soft,#F3D27A);font-size:20px">&#8592;</span><span><span style="color:var(--gold-soft,#F3D27A)">The Oven</span> leads, 5 of 12. Walk into its circle to join.</span>
</div>
<div class="ui in" style="left:0;right:0;bottom:0;height:270px;background:linear-gradient(180deg,rgba(62,36,20,0),rgba(62,36,20,.5) 40%);z-index:5"></div>
<div class="ui in" role="application" aria-label="Joystick: drag to walk, or use the arrow keys" style="left:16px;bottom:92px;width:150px;height:150px">
  <img src="{U("badge")}" alt="" style="width:150px;height:150px;display:block">
  <svg width="150" height="150" viewBox="0 0 150 150" aria-hidden="true" style="position:absolute;inset:0"><path d="M75 26 l-8 10 h16z M75 124 l-8 -10 h16z M26 75 l10 -8 v16z M124 75 l-10 -8 v16z" fill="#F3DDB0"/></svg>
  <div style="position:absolute;left:52px;top:40px;width:56px;height:56px;border-radius:28px;background:radial-gradient(circle at 40% 35%,var(--butter-light,#FFE7A0),var(--brass,#D9B25C) 70%);border:3px solid var(--toast-wood-edge,#3E2414);box-shadow:0 4px 0 var(--toast-wood-edge,#3E2414)"></div>
</div>
<div class="ui in plq s" style="right:20px;bottom:258px;height:20px;font-size:14px">By the fountain</div>
<div class="ui in" style="right:20px;bottom:100px;width:178px;height:150px">
  <button class="btn" style="position:absolute;right:0;top:20px;width:100px;height:100px;background:var(--btn-green,#5BAA4A)"><b>A</b>Wish</button>
  <button class="btn" style="position:absolute;left:0;top:0;width:64px;height:64px;background:var(--btn-red,#D9534F);font-size:12.5px"><b style="font-size:19px">B</b>Wave</button>
  <button class="btn" style="position:absolute;left:8px;bottom:0;width:64px;height:64px;background:var(--sun,#E8B93A);color:var(--wood-ink-deep,#3B2414);font-size:12.5px"><b style="font-size:19px">Y</b>Emote</button>
</div>
<div class="ui in" style="left:12px;right:12px;bottom:24px;display:flex;gap:8px">
  <button class="plq s" style="flex:1;height:30px;font:400 16px {SERIF};color:var(--plaque-text,#FBEFD2);background:none;justify-content:center;cursor:pointer">Jump to a building</button>
  <button class="plq s" style="width:84px;height:30px;font:400 16px {SERIF};color:var(--plaque-text,#FBEFD2);background:none;justify-content:center;cursor:pointer">Chat</button>
</div>'''

LOADER_CSS = f'''
.loader{{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:radial-gradient(circle at 50% 45%,#A6CB6E,#7AA246 75%);font-family:{SERIF};color:var(--plaque-text,#FBEFD2);animation:loaderout .45s ease-in 1.9s forwards}}
.js .loader{{animation:none}}
.loader.done{{animation:loaderout .45s ease-in forwards}}
@keyframes loaderout{{to{{opacity:0;visibility:hidden}}}}
.loader .bread{{width:92px;height:auto;animation:hop 1s ease-in-out infinite;filter:drop-shadow(0 10px 0 rgba(40,60,20,.25))}}
.loader .word{{font:400 46px {ACC};color:var(--gold-soft,#F3D27A);text-shadow:0 3px 0 var(--toast-wood-edge,#3E2414);letter-spacing:2px}}
.loader .bar{{width:min(320px,70%);height:18px}}
.loader .fill{{height:100%;width:0;border-radius:8px;background:linear-gradient(var(--gold,#F6D36B),var(--brass-deep,#D9A83A));box-shadow:inset 0 -3px 0 rgba(0,0,0,.18);animation:fill 1.8s cubic-bezier(.3,.6,.3,1) forwards}}
.js .loader .fill{{animation:none;transition:width .2s}}
@keyframes fill{{to{{width:100%}}}}
.loader .tip{{font-size:17px;color:var(--plaque-text,#FBEFD2);text-shadow:0 1px 0 var(--toast-wood-edge,#3E2414)}}
'''
LOADER_HTML = f'''<div class="loader" role="status" aria-live="polite"><img class="bread" src="{U("toast-headphones-body")}" alt=""><div class="word">TOAST</div><div class="plq bar"><div class="fill"></div></div><div class="tip">Toasting the town…</div></div>'''
PRELOAD_JS = """<script>
(() => {
  const stage = document.querySelector('.stage'); document.documentElement.classList.add('js');
  const season = new URLSearchParams(location.search).get('season'); if (season === 'halloween' || season === 'christmas' || season === 'valentines' || season === 'easter') stage.dataset.season = season;
  const loader = stage.querySelector('.loader'), fill = loader.querySelector('.fill');
  const urls = new Set([...stage.querySelectorAll('img')].filter(i => { const g = i.closest('.season'); return !g || getComputedStyle(g).display !== 'none'; }).map(i => i.currentSrc || i.src));
  for (const el of stage.querySelectorAll('.plq')) { const m = getComputedStyle(el).borderImageSource.match(/url\\("?(.*?)"?\\)/); if (m) urls.add(m[1]); }
  let done = 0; const total = urls.size;
  const tick = () => { fill.style.width = (++done / total * 100) + '%'; };
  Promise.all([...urls].map(u => { const im = new Image(); im.src = u; return im.decode().catch(() => {}).then(tick); }))
    .then(() => { stage.classList.add('ready'); loader.classList.add('done'); });
})();
</script>"""

def stage(w, h, cam, extra_css='', hud='', label='Toast Town'):
    css = CSS.replace('width:1440px;height:810px;overflow', f'width:{w}px;height:{h}px;overflow').replace('.cam{{', '.cam{{').replace(f'left:{(1440 - WW) / 2}px;top:-150px', f'left:{(w - WW) / 2}px;top:-150px')
    css = css.replace('.cam{position:absolute;left:0;top:0;width:1440px;height:810px', f'.cam{{position:absolute;left:0;top:0;width:{w}px;height:{h}px')
    return css + SEASON_CSS + LOADER_CSS + extra_css, f'<div class="stage" role="img" aria-label="{label}"><div class="cam" style="{cam}">{SCENE}</div>{SEASON_FX}{hud}{LOADER_HTML}</div>'

def town_document(css, body):
    return f'''<!doctype html><html lang="en" data-theme="toast"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Toast Town</title>
<link rel="stylesheet" href="../styles/toast.css"><script src="../styles/appearance.js"></script>
<style>body{{margin:0;background:var(--toast-backdrop)}}{css}
.toast-appearance{{margin:8px}}
:root[data-color-scheme="dark"] .ground,:root[data-color-scheme="dark"] .apron,:root[data-color-scheme="dark"] .apron-tree,:root[data-color-scheme="dark"] .hill{{filter:brightness(.65) saturate(.8)}}
@media (prefers-color-scheme:dark){{:root:not([data-color-scheme]) .ground,:root:not([data-color-scheme]) .apron,:root:not([data-color-scheme]) .apron-tree,:root:not([data-color-scheme]) .hill{{filter:brightness(.65) saturate(.8)}}}}
</style></head><body>{body}{PRELOAD_JS}</body></html>'''

if MODE == 'live':
    # one scene file for the live host and phone pages; see tools/town/live.py
    TOWN_MAP = json.load(open(os.path.join(ROOT, 'src', 'town-map.json')))
    for b in TOWN_MAP['bases']:
        assert b in CH, f'town-map.json lists {b}, which has no cut parts in chars.json'
    for b in TOWN_MAP['hatBases']:
        assert 'crownX' in CH[b], f'{b} has no crown anchor, so it cannot wear a hat'
    for h in TOWN_MAP['hats']:
        assert h in HATS, f'hat {h} is missing from hats.json'
    sys.path.insert(0, os.path.dirname(__file__))
    import live
    for b in TOWN_MAP['bases']:
        for part in ('body', 'legL', 'legR'): U(f'{b}-{part}')
    for h in TOWN_MAP['hats']: U(f'hat-{h}')
    U('hat-valentines-headband'); U('hat-easter-bunny-ears')
    U('plaque-brass'); U('minimap'); U('badge'); U('bar')
    live.build(ROOT, CH, HATS, size, SERIF, APRON + G, B, "", SMOKE, TOWN_MAP['rings'], TOWN_MAP['blocks'], set(['hot-takes', 'category-clash', 'trivia', 'estimate-it', 'stack-trace']), SEASON, SEASON_FX, SEASON_CSS, CSS, LOADER_CSS, LOADER_HTML, bb, U, extra_meta={'benches': [{'x': x, 'y': y} for (x, y, _n, _f) in BENCHES], 'pickHats': TOWN_MAP['hats']})
    prev = json.load(open(os.path.join(ROOT, 'assets', 'art', 'used-in-town.json')))
    json.dump(sorted(set(prev) | USED), open(os.path.join(ROOT, 'assets', 'art', 'used-in-town.json'), 'w'), indent=1)
    print('live ok')
    sys.exit(0)

if MODE == 'local':
    css, body = stage(1440, 810, '', hud=HUD)
    # The prototype is the look, not the game: send everyone to the real town unless ?demo asks for it.
    GO = lambda doc, to: doc.replace('<head>', '<head><script>if(!/[?&]demo/.test(location.search))location.replace("' + to + '"+location.search)</script>', 1)
    open(os.path.join(ROOT, 'public', 'town', 'host.html'), 'w').write(GO(town_document(css, body), '/host.html'))
    import os
    css, body = stage(390, 844, PHONE_CAM, PHONE_CSS, PHONE_HUD, 'Toast Town on a phone: the camera swoops down from the whole town to your character by the fountain.')
    open(os.path.join(ROOT, 'public', 'town', 'phone.html'), 'w').write(GO(town_document(css, body), '/play.html'))
    print('ok')
json.dump(sorted(USED), open(os.path.join(ROOT, 'assets', 'art', 'used-in-town.json'), 'w'), indent=1)

if MODE == 'canvas':
    F400 = '/_blob/251be6093c79f8c8fbcaeb3d881e3e47'; F70 = '/_blob/c91938f1bf2f629b0efbfc4f3aff3a12'
    FONTS = (f"@font-face{{font-family:'Redaction';src:url({F400}) format('woff2');font-weight:400;font-display:swap}}\n"
             f"@font-face{{font-family:'Redaction 70';src:url({F70}) format('woff2');font-weight:400;font-display:swap}}\n")
    def dc(title, w, h, css, body):
        return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>
body{{margin:0}}
{FONTS}{css}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
    P = os.path.join(ROOT, 'design', 'mockups')
    css, body = stage(1440, 810, '', hud=HUD, label='Toast Town in 2.5D: a painted bakery town seen at a tilt. Bread characters walk the street, kick a ball on the field, ride a scooter around the fountain and gather in glowing circles to vote for the next game.')
    open(f'{P}/Host-Town.dc.html', 'w').write(dc('Toast Town, host screen', 1440, 810, css, body))
    css, body = stage(390, 844, PHONE_CAM, PHONE_CSS, PHONE_HUD, 'Toast Town on a phone: the camera swoops down from the whole town to your character by the fountain.')
    open(f'{P}/Phone-Town.dc.html', 'w').write(dc('Toast Town, phone', 390, 844, css, body))
    print('canvas ok')
