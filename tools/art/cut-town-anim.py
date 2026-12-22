#!/usr/bin/env python3
"""Cut the animated town prop sheets (swings, ducks, ripples, clock, scales, fountain).

    python3 tools/art/cut-town-anim.py

Uses only Pillow. Writes sprites to public/art and anim-frames entries for the strips.
"""
import json
import math
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHEETS = os.path.join(ROOT, 'assets', 'art', 'sheets')
ART = os.path.join(ROOT, 'public', 'art')
ANIM_PATH = os.path.join(ROOT, 'assets', 'art', 'anim-frames.json')
ANIM = json.load(open(ANIM_PATH)) if os.path.exists(ANIM_PATH) else {}


def trim(im, thr=8):
    box = im.getchannel('A').point(lambda v: 255 if v > thr else 0).getbbox()
    return im.crop(box) if box else im


def save(im, name, width=None, q=88):
    if width and im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(ART, f'{name}.webp'), 'WEBP', quality=q, method=6)
    print(name, im.size)


def save_strip(frames, name, frame_width=None, seconds=2.8, q=86):
    """Write equal-size frames as one horizontal strip and record its timing."""
    w, h = frames[0].size
    strip = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * w, 0))
    if frame_width:
        scale = frame_width / w
        if scale != 1.0:
            strip = strip.resize((round(strip.width * scale), round(strip.height * scale)), Image.LANCZOS)
            w = strip.width / len(frames)
    strip.save(os.path.join(ART, f'{name}.webp'), 'WEBP', quality=q, method=6)
    ANIM[name] = {'w': round(w, 2), 'h': strip.height, 'frames': len(frames), 'seconds': seconds}
    print(name, strip.size, 'frames', len(frames))


def save_cells_strip(im, boxes, name, frame_width=None, seconds=2.8, order=None, q=86):
    """Crop equal-size cells and write one horizontal strip. `order` repeats a frame for ping-pong."""
    cells = [im.crop(b) for b in boxes]
    frames = [cells[i] for i in (order if order is not None else range(len(cells)))]
    save_strip(frames, name, frame_width, seconds, q)


def swing():
    """Cut the static A-frame and the centred seat as two registered sprites.

    The painted seat frames in the source sheet do not share hook spacing, so stepping between
    them made the ropes jump and the swing looked wrong. The centre frame is cleaned up instead:
    it is scaled once so its two hooks hang from the A-frame's rings, both images share a canvas,
    and the town rotates only the seat layer around the hook midpoint like a pendulum.
    """
    im = Image.open(os.path.join(SHEETS, 'town-props-anim.png')).convert('RGBA')
    crop = im.crop((1370, 20, 1830, 420))
    fbox = crop.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    frame = crop.crop(fbox)                      # 407 x 358
    cell = im.crop((400, 0, 800, 380))           # centre seat cell
    sbox = cell.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    seat = cell.crop(sbox)                       # 186 x 282
    W, H = frame.size
    # Painted hook loops, measured from the grey metal clusters in the alpha art.
    fl, fr = (149.0, 80.0), (246.0, 108.0)
    fm = ((fl[0] + fr[0]) / 2, (fl[1] + fr[1]) / 2)
    sl, sr = (23.0, 25.0), (162.0, 25.0)
    sm = ((sl[0] + sr[0]) / 2, (sl[1] + sr[1]) / 2)
    s = math.hypot(fr[0] - fl[0], fr[1] - fl[1]) / math.hypot(sr[0] - sl[0], sr[1] - sl[1])
    scaled = seat.resize((round(seat.width * s), round(seat.height * s)), Image.LANCZOS)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    layer.alpha_composite(scaled, (round(fm[0] - sm[0] * s), round(fm[1] - sm[1] * s)))
    out_w = 300
    out_h = round(H * out_w / W)
    save(frame.resize((out_w, out_h), Image.LANCZOS), 'swing-frame', None, 94)
    save(layer.resize((out_w, out_h), Image.LANCZOS), 'swing-seat', None, 94)
    json.dump({'w': out_w, 'h': out_h, 'pivotX': round(fm[0] / W * 100, 2), 'pivotY': round(fm[1] / H * 100, 2)},
              open(os.path.join(ROOT, 'assets', 'art', 'swing-anchor.json'), 'w'), indent=1)
    open(os.path.join(ROOT, 'assets', 'art', 'swing-anchor.json'), 'a').write('\n')
    ANIM.pop('swing-seat-strip', None)
    stale = os.path.join(ART, 'swing-seat-strip.webp')
    if os.path.exists(stale):
        os.remove(stale)
    print('swing-frame and swing-seat', out_w, out_h, 'pivot', round(fm[0] / W * 100, 2), round(fm[1] / H * 100, 2))

def sheet0():
    im = Image.open(os.path.join(SHEETS, 'town-props-anim.png')).convert('RGBA')
    swing()
    # Ducks: four-frame ping-pong (A, B, C, B) so the float settles instead of snapping.
    duck_boxes = [(i * 400, 430, (i + 1) * 400, 720) for i in range(3)]
    save_cells_strip(im, duck_boxes, 'duck-strip', 170, 2.8, order=[0, 1, 2, 1])
    # Ripples: trim each painted ring and centre both on the same point so the pond does not jitter.
    r0 = trim(im.crop((1230, 460, 1615, 690)))
    r1 = trim(im.crop((1615, 460, 2000, 690)))
    rw, rh = max(r0.width, r1.width), max(r0.height, r1.height)
    def centred(f):
        c = Image.new('RGBA', (rw, rh), (0, 0, 0, 0))
        c.alpha_composite(f, ((rw - f.width) // 2, (rh - f.height) // 2))
        return c
    save_strip([centred(r0), centred(r1)], 'ripple-strip', 240, 2.4)
    save(trim(im.crop((30, 770, 370, 1110))), 'town-clock-face', 180)
    save(trim(im.crop((560, 835, 640, 1045))), 'town-clock-hour', 36)
    save(trim(im.crop((960, 785, 1040, 1045))), 'town-clock-minute', 36)
    # Market scales: two equal cells, already registered in the source.
    scale_boxes = [(1240, 780, 1562, 1100), (1638, 780, 1960, 1100)]
    save_cells_strip(im, scale_boxes, 'scales-strip', 200, 2.8)

def key_grey(path):
    """Turn the warm grey ground on the fountain sheet into transparency.

    The painted pool and waterfalls are blue or white, while the ground is warm grey
    (red clearly above blue). Keying only that warm low-saturation colour, connected
    to the border, keeps the water solid instead of carving holes through it. Any
    cleared pixel still sealed inside the silhouette is restored as a final guard.
    """
    src = Image.open(path).convert('RGB')
    w, h = src.size
    px = src.load()
    rgba = src.convert('RGBA')
    bg = bytearray(w * h)
    stack = []

    def ground(x, y, loose=False):
        r, g, b = px[x, y]
        mx, mn = max(r, g, b), min(r, g, b)
        avg = (r + g + b) / 3
        if loose:
            return (mx - mn <= 42) and (r - b >= 2) and (70 <= avg <= 232) and (b <= g + 2)
        return (mx - mn <= 34) and (r - b >= 6) and (75 <= avg <= 228) and (b <= g + 2)

    for x in range(w):
        for y in (0, h - 1):
            if ground(x, y): bg[y * w + x] = 1; stack.append(y * w + x)
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            if not bg[i] and ground(x, y): bg[i] = 1; stack.append(i)
    while stack:
        i = stack.pop(); x = i % w; y = i // w
        for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, y > 0), (i + w, y + 1 < h)):
            if ok and not bg[n] and ground(n % w, n // w, True):
                bg[n] = 1; stack.append(n)
    alpha = Image.new('L', (w, h), 255)
    pa = alpha.load()
    for y in range(h):
        for x in range(w):
            if bg[y * w + x]: pa[x, y] = 0
    # Restore any cleared pixel that is sealed inside the silhouette.
    outside = bytearray(w * h)
    stack = []
    for x in range(w):
        for y in (0, h - 1):
            i = y * w + x
            if pa[x, y] == 0 and not outside[i]: outside[i] = 1; stack.append(i)
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            if pa[x, y] == 0 and not outside[i]: outside[i] = 1; stack.append(i)
    while stack:
        i = stack.pop(); x = i % w; y = i // w
        for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, y > 0), (i + w, y + 1 < h)):
            if ok and not outside[n] and pa[n % w, n // w] == 0:
                outside[n] = 1; stack.append(n)
    for y in range(h):
        for x in range(w):
            if pa[x, y] == 0 and not outside[y * w + x]: pa[x, y] = 255
    rgba.putalpha(alpha)
    return rgba

def sheet1():
    im = key_grey(os.path.join(SHEETS, 'fountain-anim.png'))
    # The sheet's top row is four 500px columns of the same fountain. Cutting on that fixed grid and
    # with one shared crop keeps the basin planted; the old auto-trim plus equal split drifted the
    # pool sideways from frame to frame.
    cells = [im.crop((i * 500 + 10, 20, i * 500 + 490, 585)) for i in range(4)]
    save_strip(cells, 'fountain-strip', 300, 3.2, q=86)
    # Bottom row: water arc, ripple, splash, empty fountain. The water effects keep only
    # blue/white pixels so no grey ground or stray beige patches survive the key.
    def water_only(image):
        image = image.copy()
        px = image.load()
        for y in range(image.height):
            for x in range(image.width):
                r, g, b, a = px[x, y]
                if a and r > b + 8 and not (r > 232 and g > 228 and b > 218):
                    px[x, y] = (r, g, b, 0)
        return image
    save(trim(water_only(im.crop((60, 640, 420, 1000)))), 'fountain-arc', 240)
    save(trim(water_only(im.crop((500, 720, 920, 1000)))), 'fountain-ripple', 240)
    save(trim(water_only(im.crop((1000, 690, 1440, 1010)))), 'fountain-splash', 240)
    save(trim(im.crop((1520, 620, 1980, 1060))), 'fountain-empty', 260)

if __name__ == '__main__':
    sheet0()
    sheet1()
    json.dump(ANIM, open(ANIM_PATH, 'w'), indent=1)
    open(ANIM_PATH, 'a').write('\n')
    print('wrote town animation sprites and anim frames')
