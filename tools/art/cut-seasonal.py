#!/usr/bin/env python3
"""Cut the new seasonal art sheets into town props and animated strips.

    python3 tools/art/cut-seasonal.py

Uses only Pillow. Writes WebP sprites to public/art and updates assets/art/anim-frames.json
for the anchored four-frame ping-pong strips (hanging props and flags).
"""
import json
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


def cell_crop(im, box, pad=0):
    x0, y0, x1, y1 = box
    c = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))
    return trim(c)


def components(im, dil=4, min_area=400):
    """Connected alpha pieces, sorted by row band then x, with cross-dilation to join antialiasing."""
    w, h = im.size
    mask = im.getchannel('A').point(lambda v: 255 if v > 30 else 0)
    arr = bytearray(1 if b else 0 for b in mask.tobytes())
    frontier = [i for i, v in enumerate(arr) if v]
    for _ in range(dil):
        nxt = []
        for i in frontier:
            x = i % w
            if x > 0 and not arr[i - 1]: arr[i - 1] = 1; nxt.append(i - 1)
            if x + 1 < w and not arr[i + 1]: arr[i + 1] = 1; nxt.append(i + 1)
            if i >= w and not arr[i - w]: arr[i - w] = 1; nxt.append(i - w)
            if i + w < w * h and not arr[i + w]: arr[i + w] = 1; nxt.append(i + w)
        frontier = nxt
    seen = bytearray(w * h)
    out = []
    for st in range(w * h):
        if not arr[st] or seen[st]:
            continue
        seen[st] = 1
        stack = [st]
        minx = maxx = st % w; miny = maxy = st // w; count = 0
        while stack:
            idx = stack.pop(); count += 1
            x = idx % w; y = idx // w
            if x < minx: minx = x
            if x > maxx: maxx = x
            if y < miny: miny = y
            if y > maxy: maxy = y
            for n, ok in ((idx - 1, x > 0), (idx + 1, x + 1 < w), (idx - w, y > 0), (idx + w, y + 1 < h)):
                if ok and arr[n] and not seen[n]: seen[n] = 1; stack.append(n)
        if count >= min_area:
            out.append((minx, miny, maxx + 1, maxy + 1))
    return out


def by_rows(boxes, bands):
    rows = [[] for _ in bands]
    for b in boxes:
        cy = (b[1] + b[3]) / 2
        for i, (y0, y1) in enumerate(bands):
            if y0 <= cy < y1:
                rows[i].append(b)
                break
    for row in rows:
        row.sort(key=lambda b: b[0])
    return rows


def make_strip(frames, name, frame_w=280, seconds=2.8):
    """Assemble frames anchored top-left into a 4-frame ping-pong strip (A, B, C, B).

    The pole, bracket or stake is the leftmost pixel of every painted frame, so trimming
    must never centre a frame: centring made the mount jump sideways as the cloth or
    lantern changed width, which read as a flicker. Pasting at (0, 0) keeps the mount
    planted, and the fourth frame repeats B so the sway returns smoothly instead of
    snapping from C back to A.
    """
    src = frames[:3]
    order = [src[0], src[1], src[2], src[1]]
    fw = max(f.width for f in src)
    fh = max(f.height for f in src)
    canvas = Image.new('RGBA', (fw * len(order), fh), (0, 0, 0, 0))
    for i, f in enumerate(order):
        canvas.paste(f, (i * fw, 0), f)
    scale = min(1.0, frame_w / fw)
    if scale < 1.0:
        canvas = canvas.resize((round(canvas.width * scale), round(canvas.height * scale)), Image.LANCZOS)
    canvas.save(os.path.join(ART, f'{name}.webp'), 'WEBP', quality=86, method=6)
    fw = canvas.width / len(order)
    ANIM[name] = {'w': round(fw, 2), 'h': canvas.height, 'frames': len(order), 'seconds': seconds}
    print(name, canvas.size, 'frames', len(order))


def weather():
    # Christmas: 5 clouds, 6 snowflake/holly pieces, 3 snow rocks.
    im = Image.open(os.path.join(SHEETS, 'season-christmas-weather.png')).convert('RGBA')
    rows = by_rows(components(im, 4, 2000), [(0, 430), (430, 710), (710, 1125)])
    for i, b in enumerate(rows[0][:5]):
        save(trim(im.crop(b)), f'season-xmas-cloud-{i + 1}', 320)
    for i, b in enumerate(rows[1][:6]):
        name = f'season-xmas-{"flake" if i % 2 == 0 else "holly"}-{i // 2 + 1}'
        save(trim(im.crop(b)), name, 150)
    for i, b in enumerate(rows[2][:3]):
        save(trim(im.crop(b)), f'season-xmas-rock-{i + 1}', 240)

    # Halloween: 5 purple clouds, 6 leaves, 3 dark rocks with spiders.
    im = Image.open(os.path.join(SHEETS, 'season-halloween-weather.png')).convert('RGBA')
    rows = by_rows(components(im, 4, 2000), [(0, 430), (430, 710), (710, 1125)])
    for i, b in enumerate(rows[0][:5]):
        save(trim(im.crop(b)), f'season-hall-cloud-{i + 1}', 320)
    for i, b in enumerate(rows[1][:6]):
        save(trim(im.crop(b)), f'season-hall-leaf-{i + 1}', 160)
    for i, b in enumerate(rows[2][:3]):
        save(trim(im.crop(b)), f'season-hall-rock-{i + 1}', 260)

def rows3():
    for src, prefix, names in [
        ('season-christmas-hangers.png', 'xmas', ['lantern', 'sign', 'candy']),
        ('season-halloween-hangers.png', 'hall', ['lantern', 'sign', 'stake']),
    ]:
        im = Image.open(os.path.join(SHEETS, src)).convert('RGBA')
        rows = by_rows(components(im, 4, 2000), [(0, 420), (420, 760), (760, 1125)])
        for row, part in zip(rows, names):
            frames = [trim(im.crop(b)) for b in row[:3]]
            seconds = 3.0 if part == 'lantern' else 2.8 if part == 'sign' else 3.2
            make_strip(frames, f'season-{prefix}-{part}-strip', 260, seconds)
    # Flags: two designs per sheet, each a three-frame source strip played A,B,C,B.
    for src, prefix, names in [
        ('season-christmas-flags.png', 'christmas', ['cream', 'red']),
        ('season-halloween-flags.png', 'halloween', ['pumpkin', 'ghost']),
        ('season-valentines-flags.png', 'valentines', ['cream', 'red']),
        ('season-easter-flags.png', 'easter', ['butter', 'mint']),
    ]:
        im = Image.open(os.path.join(SHEETS, src)).convert('RGBA')
        rows = by_rows(components(im, 4, 2000), [(0, 585), (585, 1125)])
        for row, part in zip(rows, names):
            frames = [trim(im.crop(b)) for b in row[:3]]
            make_strip(frames, f'flag-{prefix}-{part}-strip', 300, 2.6)

def forests():
    for theme in ('christmas', 'halloween'):
        im = Image.open(os.path.join(SHEETS, f'season-{theme}-forest-top.png')).convert('RGBA')
        im = trim(im, 4)
        save(im, f'forest-top-{theme}', 1600, 86)
        # Side strip: keep the painted forest on the left, feather the right edge into the
        # background so it can sit along the town's edge on either side.
        side = Image.open(os.path.join(SHEETS, f'season-{theme}-forest-side.png')).convert('RGBA')
        w, h = side.size
        keep = int(w * 0.82)
        side = side.crop((0, 0, keep, h))
        alpha = Image.new('L', side.size, 255)
        px = alpha.load()
        fade = int(keep * 0.28)
        for x in range(keep - fade, keep):
            a = round(255 * (keep - x) / fade)
            for y in range(h):
                px[x, y] = max(0, min(255, a))
        side.putalpha(alpha)
        save(side, f'forest-side-{theme}', 900, 86)


def valentines():
    im = Image.open(os.path.join(SHEETS, 'season-valentines-props.png')).convert('RGBA')
    cols = [(0, 480), (480, 850), (850, 1190), (1190, 1580), (1580, 2000)]
    top = ['bunting', 'wreath', 'headband', 'wings', 'letters']
    bottom_cols = [(0, 550), (550, 1020), (1020, 1500), (1500, 2000)]
    bottom = ['basket', 'bouquet', 'sparkle', 'balloons']
    for (x0, x1), name in zip(cols, top):
        save(cell_crop(im, (x0, 0, x1, 540)), f'season-val-{name}', 340)
    for (x0, x1), name in zip(bottom_cols, bottom):
        save(cell_crop(im, (x0, 540, x1, 1125)), f'season-val-{name}', 340)


def easter():
    src = Image.open(os.path.join(SHEETS, 'season-easter-props.png')).convert('RGB')
    hsv = src.convert('HSV')
    w, h = src.size
    rgba = src.convert('RGBA')
    a = Image.new('L', (w, h), 255)
    pa = a.load(); ph = hsv.load()
    # The sheet arrived on a grey painted ground with no alpha. The ground is the low-saturation
    # grey connected to the border; outlines stop the flood, so the props stay solid.
    bg = bytearray(w * h)
    stack = []
    for x in range(w):
        for y in (0, h - 1):
            i = y * w + x
            s, v = ph[x, y][1], ph[x, y][2]
            if s <= 52 and 105 <= v <= 200: bg[i] = 1; stack.append(i)
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            s, v = ph[x, y][1], ph[x, y][2]
            if not bg[i] and s <= 52 and 105 <= v <= 200: bg[i] = 1; stack.append(i)
    while stack:
        i = stack.pop(); x = i % w; y = i // w
        for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, y > 0), (i + w, y + 1 < h)):
            if not ok or bg[n]: continue
            nx, ny = n % w, n // w
            s, v = ph[nx, ny][1], ph[nx, ny][2]
            if s <= 58 and 100 <= v <= 205:
                bg[n] = 1; stack.append(n)
    for y in range(h):
        for x in range(w):
            if bg[y * w + x]: pa[x, y] = 0
    rgba.putalpha(a)
    cols = [(0, 500), (500, 1000), (1000, 1500), (1500, 2000)]
    top = ['basket', 'ears', 'bunting', 'wreath']
    bottom = ['bunny-basket', 'chicks', 'flowers', 'arch']
    for (x0, x1), name in zip(cols, top):
        save(cell_crop(rgba, (x0, 0, x1, 560)), f'season-east-{name}', 340)
    for (x0, x1), name in zip(cols, bottom):
        save(cell_crop(rgba, (x0, 560, x1, 1125)), f'season-east-{name}', 340)


def key_grey(src):
    """Remove a textured grey background from a sheet that arrived without alpha."""
    rgb = src.convert('RGB')
    hsv = rgb.convert('HSV')
    w, h = rgb.size
    rgba = rgb.convert('RGBA')
    alpha = Image.new('L', (w, h), 255)
    pa = alpha.load(); ph = hsv.load()
    bg = bytearray(w * h)
    stack = []
    ok_bg = lambda x, y, s_max=58, v_min=100, v_max=208: ph[x, y][1] <= s_max and v_min <= ph[x, y][2] <= v_max
    for x in range(w):
        for y in (0, h - 1):
            i = y * w + x
            if ok_bg(x, y): bg[i] = 1; stack.append(i)
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            if not bg[i] and ok_bg(x, y): bg[i] = 1; stack.append(i)
    while stack:
        i = stack.pop(); x = i % w; y = i // w
        for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, y > 0), (i + w, y + 1 < h)):
            if not ok or bg[n]: continue
            nx, ny = n % w, n // w
            if ok_bg(nx, ny, 62, 96, 212):
                bg[n] = 1; stack.append(n)
    for y in range(h):
        for x in range(w):
            if bg[y * w + x]: pa[x, y] = 0
    rgba.putalpha(alpha)
    return rgba


def accessories():
    for src, name in [
        ('season-valentines-accessory.png', 'hat-valentines-headband'),
        ('season-easter-accessory.png', 'hat-easter-bunny-ears'),
    ]:
        import tempfile
        im = key_grey(Image.open(os.path.join(SHEETS, src)))
        save(trim(im), name, 480, 88)


if __name__ == '__main__':
    weather()
    rows3()
    forests()
    valentines()
    easter()
    accessories()
    json.dump(ANIM, open(ANIM_PATH, 'w'), indent=1)
    open(ANIM_PATH, 'a').write('\n')
    print('wrote anim frames and seasonal sprites')
