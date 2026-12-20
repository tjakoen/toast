"""Cut the interior art sheets in assets/art/sheets/room into the files the room uses.

Run from the repo root with a Python that has Pillow, NumPy and SciPy:
    python3 tools/art/room-assets.py bakery

Sprites come out of public/rooms/<room>/. Fire and steam are written as strips of equal frames so the
room can animate them with CSS steps(). The backdrops are resized to 1920 wide.
"""
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOM = sys.argv[1] if len(sys.argv) > 1 else 'bakery'
SRC = f'assets/art/rooms/{ROOM}'
OUT = f'public/rooms/{ROOM}'
os.makedirs(OUT, exist_ok=True)


def save(im, name, width=None, q=84):
    if width and im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp', quality=q, method=6)
    print(f'{name:18s}', im.size)
    return im


def trim(im, thr=6):
    a = np.array(im)[:, :, 3]
    ys, xs = np.where(a > thr)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def pieces(path, dil):
    """Cut a transparent sheet into its pieces, in reading order."""
    im = Image.open(path).convert('RGBA'); a = np.array(im)
    lab, _ = ndimage.label(ndimage.binary_dilation(a[:, :, 3] > 30, iterations=dil))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start
        if h * w < 1500: continue
        boxes.append((sl[0].start, sl[1].start, sl[0].stop, sl[1].stop, i + 1))
    boxes.sort(key=lambda b: ((b[0] + b[2]) // 2 // 150, b[1]))
    out = []
    for y0, x0, y1, x1, li in boxes:
        m = ndimage.binary_dilation(lab[y0:y1, x0:x1] == li, iterations=2)
        c = a[y0:y1, x0:x1].copy(); c[:, :, 3] = np.where(m, c[:, :, 3], 0)
        out.append(Image.fromarray(c))
    return out


# ---- backdrops: flat-front rooms, one per season and one for evening
for src, name in [('bakery-day.jpg', 'bg-day'), ('bakery-dusk.jpg', 'bg-dusk'),
                  ('bakery-halloween.jpg', 'bg-halloween'), ('bakery-christmas.jpg', 'bg-christmas')]:
    save(Image.open(f'{SRC}/{src}').convert('RGB'), name, 1920, 80)

# ---- the bakery props sheet
bp = pieces(f'{SRC}/bakery-props.webp', 6)
for i, name, w in [(0, 'shelf-jar', 330), (1, 'window', 300), (2, 'rack', 300), (3, 'oven', 300), (4, 'shelf-tins', 330),
                   (5, 'basket-baguette', 130), (6, 'basket-croissant', 150), (7, 'basket-loaf', 150),
                   (8, 'counter', 520), (9, 'sacks', 220), (10, 'barrel', 150)]:
    save(trim(bp[i]), name, w)

# ---- the board sheet
bd = pieces(f'{SRC}/board.webp', 4)
save(trim(bd[2]), 'board', 1000, 88)
save(trim(bd[3]), 'chain', 60)
save(trim(bd[9]), 'tray', 900)
save(trim(bd[8]), 'ribbon', 500)

# ---- effects, cut by hand from fixed boxes so faint steam survives
fx = Image.open(f'{SRC}/fx.webp').convert('RGBA')


def frames(centers, y0, y1, half):
    return [fx.crop((c - half, y0, c + half, y1)) for c in centers]


def strip(fr, name, scale=1.0, q=82):
    w, h = fr[0].size
    s = Image.new('RGBA', (w * len(fr), h), (0, 0, 0, 0))
    for i, f in enumerate(fr): s.paste(f, (i * w, 0))
    if scale != 1.0: s = s.resize((round(s.width * scale), round(s.height * scale)), Image.LANCZOS)
    s.save(f'{OUT}/{name}.webp', quality=q, method=6)
    print(f'{name:18s}', s.size, 'frames', len(fr))


strip(frames([262, 630, 1000, 1370], 85, 385, 165), 'fire-strip', 0.55)
save(trim(fx.crop((1560, 230, 1910, 380))), 'embers', 200)
strip(frames([350, 785, 1215, 1645], 420, 750, 175), 'steam-strip', 0.5, 80)
save(trim(fx.crop((190, 770, 400, 1075))), 'lantern', 120)
save(trim(fx.crop((750, 830, 1000, 1045))), 'bell', 130)
save(trim(fx.crop((1070, 805, 1360, 1050))), 'bell-ring', 150)
save(trim(fx.crop((1430, 770, 1810, 1050)), 3), 'dust', 260, 70)

# ---- seasonal pieces
wn = pieces(f'{SRC}/windows.webp', 4)
for i, name in [(1, 'window-night'), (2, 'window-halloween'), (3, 'window-christmas')]:
    save(trim(wn[i]), name, 300)

# ---- the second bakery sheet: counter pieces, steps and things to put on the counter
if os.path.exists(f'{SRC}/props2.webp'):
    p2 = pieces(f'{SRC}/props2.webp', 6)
    for i, name, w in [(0, 'counter-end-l', 340), (1, 'counter-mid', 340), (2, 'counter-case', 340), (3, 'counter-end-r', 340),
                       (4, 'step-stool', 260), (5, 'crates', 280), (6, 'dough', 300), (7, 'toaster', 200),
                       (8, 'cloche', 220), (9, 'flour', 200), (10, 'jam', 150), (11, 'butter', 150)]:
        save(trim(p2[i]), name, w)
