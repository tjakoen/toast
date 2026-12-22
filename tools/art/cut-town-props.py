"""Cut the town-life sheets (forest, ambient props, flags, lanterns, benches) into public/art sprites.

The sheets are RGBA with real transparency. Single sprites are cut by connected pieces and cropped to
their alpha box. Animated props (flags, lanterns, signs, windsocks) are cut on a fixed grid so the
pole or bracket stays on the same pixel in every frame, then written as one horizontal strip of four
frames (A, B, C, B) that the town plays with a CSS steps() animation.

  python3 tools/art/cut-town-props.py <dir holding the six sheet images>
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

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
    a = np.array(im)[:, :, 3]
    ys, xs = np.where(a > 8)
    return im.crop((max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + 1 + pad, im.width), min(ys.max() + 1 + pad, im.height)))

def pieces(im, dil=12, min_area=2500):
    a = np.array(im)[:, :, 3]
    lab, n = ndimage.label(ndimage.binary_dilation(a > 30, iterations=dil))
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if (sl[0].stop - sl[0].start) * (sl[1].stop - sl[1].start) < min_area: continue
        crop = np.array(im)[sl].copy()
        crop[:, :, 3] = crop[:, :, 3] * (lab[sl] == i + 1)
        out.append((sl[0].start, sl[1].start, Image.fromarray(crop)))
    return out

def fit(im, max_w):
    return im if im.width <= max_w else im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)

def fade(im, top=0.0, bottom=0.0, left=0.0, right=0.0):
    """Bake a soft edge into the alpha, so stacked strips melt together without any CSS mask (masks cost a layer each)."""
    a = np.array(im).astype(np.float32)
    h, w = a.shape[:2]
    m = np.ones((h, w), np.float32)
    if top: m *= np.clip(np.arange(h)[:, None] / (h * top), 0, 1)
    if bottom: m *= np.clip((h - 1 - np.arange(h))[:, None] / (h * bottom), 0, 1)
    if left: m *= np.clip(np.arange(w)[None, :] / (w * left), 0, 1)
    if right: m *= np.clip((w - 1 - np.arange(w))[None, :] / (w * right), 0, 1)
    a[:, :, 3] *= m
    return Image.fromarray(a.astype(np.uint8))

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
    for i, (x, c) in enumerate(sorted(items, key=lambda t: t[0])): save(crop_alpha(c), f'{prefix}-{i + 1}')

bn = sorted(pieces(ims['town-benches'], dil=20), key=lambda t: t[1])
for (y, x, c), name in zip(bn, ['bench-wood-back', 'bench-iron-back', 'bench-wood-side']): save(crop_alpha(c), name)

frames = {}
def strip(sheet, x0, cellw, y0, y1, name, step=None):
    step = step or cellw
    cells = [ims[sheet].crop((x0 + k * step, y0, x0 + k * step + cellw, y1)) for k in range(3)]
    box = None
    for c in cells:
        a = np.array(c)[:, :, 3]; ys, xs = np.where(a > 8)
        b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    cells = [c.crop(box) for c in cells]
    w, h = cells[0].size
    s = Image.new('RGBA', (w * 4, h), (0, 0, 0, 0))
    for i, c in enumerate([cells[0], cells[1], cells[2], cells[1]]): s.paste(c, (i * w, 0))
    save(s, name)
    frames[name] = {'w': w, 'h': h, 'frames': 4, 'seconds': 3.0 if 'lantern' in name else 2.8 if 'sign' in name else 3.2 if 'windsock' in name else 2.6}

strip('town-hangers', 440, 372, 30, 400, 'lantern-strip')
strip('town-hangers', 440, 372, 410, 720, 'sign-strip')
strip('town-hangers', 440, 372, 750, 1100, 'windsock-strip')
strip('town-flags', 150, 585, 40, 570, 'flag-cream-strip')
strip('town-flags', 150, 585, 580, 1100, 'flag-red-strip')
json.dump(frames, open(os.path.join(ROOT, 'assets', 'art', 'anim-frames.json'), 'w'), indent=1)
