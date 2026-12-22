#!/usr/bin/env python3
"""Cut the animated town prop sheets (swings, ducks, ripples, clock, scales, fountain).

    python3 tools/art/cut-town-anim.py

Uses only Pillow. Writes sprites to public/art and anim-frames entries for the strips.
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


def save_cells_strip(im, boxes, name, frame_width=None, q=86):
    """Crop equal-size cells (same dimensions) and write one horizontal strip."""
    frames = [im.crop(b) for b in boxes]
    w, h = frames[0].size
    strip = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * w, 0))
    if frame_width:
        scale = frame_width / w
        if scale < 1.0:
            strip = strip.resize((round(strip.width * scale), round(strip.height * scale)), Image.LANCZOS)
            w = strip.width / len(frames)
        elif scale > 1.0:
            strip = strip.resize((round(strip.width * scale), round(strip.height * scale)), Image.LANCZOS)
            w = strip.width / len(frames)
    strip.save(os.path.join(ART, f'{name}.webp'), 'WEBP', quality=q, method=6)
    ANIM[name] = {'w': round(w, 2), 'h': strip.height, 'frames': len(frames)}
    print(name, strip.size, 'frames', len(frames))


def sheet0():
    im = Image.open(os.path.join(SHEETS, 'town-props-anim.png')).convert('RGBA')
    # swing seat: three frames in cells 0..1200 x 0..380
    save_cells_strip(im, [(i * 400, 0, (i + 1) * 400, 380) for i in range(3)], 'swing-seat-strip', 300)
    save(trim(im.crop((1370, 20, 1830, 420))), 'swing-frame', 260)
    # ducks: three frames in cells 0..1200 x 430..720
    save_cells_strip(im, [(i * 400, 430, (i + 1) * 400, 720) for i in range(3)], 'duck-strip', 170)
    # ripples: two frames at x 1230..2000 y 460..690
    save_cells_strip(im, [(1230, 460, 1615, 690), (1615, 460, 2000, 690)], 'ripple-strip', 240)
    save(trim(im.crop((30, 770, 370, 1110))), 'town-clock-face', 180)
    save(trim(im.crop((560, 835, 640, 1045))), 'town-clock-hour', 36)
    save(trim(im.crop((960, 785, 1040, 1045))), 'town-clock-minute', 36)
    # market scales: two frames equal size
    save_cells_strip(im, [(1240, 780, 1562, 1100), (1638, 780, 1960, 1100)], 'scales-strip', 200)


def key_grey(path):
    """Turn the painted grey ground on the fountain sheet into transparency."""
    src = Image.open(path).convert('RGB')
    hsv = src.convert('HSV')
    w, h = src.size
    rgba = src.convert('RGBA')
    alpha = Image.new('L', (w, h), 255)
    pa = alpha.load(); ph = hsv.load()
    bg = bytearray(w * h)
    stack = []
    for x in range(w):
        for y in (0, h - 1):
            i = y * w + x
            s, v = ph[x, y][1], ph[x, y][2]
            if s <= 62 and 85 <= v <= 215: bg[i] = 1; stack.append(i)
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            s, v = ph[x, y][1], ph[x, y][2]
            if not bg[i] and s <= 62 and 85 <= v <= 215: bg[i] = 1; stack.append(i)
    while stack:
        i = stack.pop(); x = i % w; y = i // w
        for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, y > 0), (i + w, y + 1 < h)):
            if not ok or bg[n]: continue
            nx, ny = n % w, n // w
            s, v = ph[nx, ny][1], ph[nx, ny][2]
            if s <= 68 and 80 <= v <= 220:
                bg[n] = 1; stack.append(n)
    for y in range(h):
        for x in range(w):
            if bg[y * w + x]: pa[x, y] = 0
    rgba.putalpha(alpha)
    return rgba


def sheet1():
    im = key_grey(os.path.join(SHEETS, 'fountain-anim.png'))
    # The four full fountain frames in equal cells along the top row.
    # Keep a shared vertical crop so the fountain pool stays planted on the ground.
    top = (0, 40, 2000, 600)
    region = im.crop(top)
    # Remove fully transparent outer margins uniformly across the four frames.
    box = region.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() or (0, 0, region.width, region.height)
    region = region.crop(box)
    cell = region.width / 4
    boxes = [(round(i * cell), 0, round((i + 1) * cell), region.height) for i in range(4)]
    save_cells_strip(region, boxes, 'fountain-strip', 300)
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
