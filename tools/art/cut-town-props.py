"""Cut the town-life sheets (forest, ambient props, flags, lanterns, benches) into public/art sprites.

The sheets are RGBA with real transparency. Single sprites are cut by connected pieces and cropped to
their alpha box. Animated props (flags, lanterns, signs, windsocks) are cut on a fixed grid so the
pole or bracket stays on the same pixel in every frame, then written as one horizontal strip of four
frames (A, B, C, B) that the town plays with a CSS steps() animation.

Uses Pillow only. python3 tools/art/cut-town-props.py <dir holding the six sheet images>
"""
import json
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'art')
SHEETS = os.path.join(ROOT, 'assets', 'art', 'sheets')
src = sys.argv[1]
names = {14: 'forest-top', 15: 'forest-side', 16: 'town-ambient', 17: 'town-hangers', 18: 'town-flags', 19: 'town-benches'}
ims = {}
for k, n in names.items():
    im = Image.open(os.path.join(src, f'{k}.webp')).convert('RGBA')
    im.save(os.path.join(SHEETS, f'{n}.webp'), quality=95)
    ims[n] = im


def save(im, name):
    im.save(os.path.join(OUT, f'{name}.webp'), quality=92, method=6)
    print(name, im.size)


def crop_alpha(im, pad=0):
    b = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    if not b:
        return im
    return im.crop((max(b[0] - pad, 0), max(b[1] - pad, 0), min(b[2] + pad, im.width), min(b[3] + pad, im.height)))


def dilate(mask, w, h, steps):
    cur = bytearray(mask)
    for _ in range(steps):
        nxt = bytearray(cur)
        for i, v in enumerate(cur):
            if not v:
                continue
            x = i % w
            if x > 0: nxt[i - 1] = 1
            if x + 1 < w: nxt[i + 1] = 1
            if i >= w: nxt[i - w] = 1
            if i + w < w * h: nxt[i + w] = 1
        cur = nxt
    return cur


def pieces(im, dil=12, min_area=2500):
    """Return (y, x, cropped RGBA) for each dilated connected piece, sorted by x later by callers."""
    w, h = im.size
    alpha = im.getchannel('A')
    apx = alpha.load()
    raw = bytearray(1 if apx[x, y] > 30 else 0 for y in range(h) for x in range(w))
    mask = dilate(raw, w, h, dil)
    seen = bytearray(w * h)
    out = []
    for start, v in enumerate(mask):
        if not v or seen[start]:
            continue
        seen[start] = 1
        stack = [start]
        minx = maxx = start % w
        miny = maxy = start // w
        while stack:
            i = stack.pop()
            x, y = i % w, i // w
            if x < minx: minx = x
            if x > maxx: maxx = x
            if y < miny: miny = y
            if y > maxy: maxy = y
            for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, y > 0), (i + w, y + 1 < h)):
                if ok and mask[n] and not seen[n]:
                    seen[n] = 1
                    stack.append(n)
        if (maxy - miny + 1) * (maxx - minx + 1) < min_area:
            continue
        crop = im.crop((minx, miny, maxx + 1, maxy + 1)).copy()
        cpx = crop.load()
        for yy in range(crop.height):
            for xx in range(crop.width):
                if not mask[(miny + yy) * w + (minx + xx)] or not raw[(miny + yy) * w + (minx + xx)]:
                    r, g, b, a = cpx[xx, yy]
                    cpx[xx, yy] = (r, g, b, 0)
        out.append((miny, minx, crop))
    return out


def fit(im, max_w):
    return im if im.width <= max_w else im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)


def fade(im, top=0.0, bottom=0.0, left=0.0, right=0.0):
    """Bake a soft edge into the alpha, so stacked strips melt together without any CSS mask (masks cost a layer each)."""
    w, h = im.size
    px = im.load()
    for y in range(h):
        fy = 1.0
        if top: fy = min(fy, min(1.0, (y + 1) / (h * top)))
        if bottom: fy = min(fy, min(1.0, (h - y) / (h * bottom)))
        for x in range(w):
            fx = 1.0
            if left: fx = min(fx, min(1.0, (x + 1) / (w * left)))
            if right: fx = min(fx, min(1.0, (w - x) / (w * right)))
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, round(a * fx * fy))
    return im


# The forest is far away and drawn many times, so it ships smaller than the painted sheet.
save(fade(fit(crop_alpha(ims['forest-top']), 1400), top=0.22, left=0.07, right=0.07), 'forest-top')
ft = fit(crop_alpha(ims['forest-top']), 1400)
save(fade(ft.crop((150, 0, 1250, ft.height)), top=0.3, bottom=0.3, left=0.34, right=0.34), 'forest-patch')  # for the sides of the town

amb = pieces(ims['town-ambient'], dil=6, min_area=1500)
rows = {'puff': [], 'leaf': [], 'rock': []}
for y, x, c in amb:
    cy = y + c.height / 2
    rows['puff' if cy < 430 else 'leaf' if cy < 700 else 'rock'].append((x, c))
for prefix, items in rows.items():
    for i, (x, c) in enumerate(sorted(items, key=lambda t: t[0])):
        save(crop_alpha(c), f'{prefix}-{i + 1}')

bn = sorted(pieces(ims['town-benches'], dil=20), key=lambda t: t[1])
for (y, x, c), name in zip(bn, ['bench-wood-back', 'bench-iron-back', 'bench-wood-side']):
    save(crop_alpha(c), name)

frames = {}


def strip(sheet, x0, cellw, y0, y1, name, step=None):
    step = step or cellw
    cells = [ims[sheet].crop((x0 + k * step, y0, x0 + k * step + cellw, y1)) for k in range(3)]
    box = None
    for c in cells:
        b = c.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        if not b:
            continue
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    if box is None:
        return
    cells = [c.crop(box) for c in cells]
    w, h = cells[0].size
    s = Image.new('RGBA', (w * 4, h), (0, 0, 0, 0))
    for i, c in enumerate([cells[0], cells[1], cells[2], cells[1]]):
        s.paste(c, (i * w, 0))
    save(s, name)
    seconds = 3.0 if 'lantern' in name else 2.8 if 'sign' in name else 3.2 if 'windsock' in name else 2.6
    frames[name] = {'w': w, 'h': h, 'frames': 4, 'seconds': seconds}


strip('town-hangers', 440, 372, 30, 400, 'lantern-strip')
strip('town-hangers', 440, 372, 410, 720, 'sign-strip')
strip('town-hangers', 440, 372, 750, 1100, 'windsock-strip')
strip('town-flags', 150, 585, 40, 570, 'flag-cream-strip')
strip('town-flags', 150, 585, 580, 1100, 'flag-red-strip')
json.dump(frames, open(os.path.join(ROOT, 'assets', 'art', 'anim-frames.json'), 'w'), indent=1)
