#!/usr/bin/env python3
"""Paint the forest that surrounds the town, from the town's own tree sprites.

The town ends at the edge of its ground. Past that the camera used to see a flat color, which is a
void when the view zooms out. This script packs the tree sprites into a few long strips, each a
single picture, so the town can wrap itself in a forest with a handful of elements instead of
hundreds. Two layers go into each strip, a hazier back row and a front row, and a fixed seed keeps
the result the same on every run.

    python3 tools/art/apron.py

Writes public/art/apron-wide.webp (the north and south edges) and apron-side.webp (west and east).
Needs NumPy and Pillow.
"""
import os, random
from PIL import Image, ImageEnhance

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'public', 'art')
TREES = ['tree-oak', 'tree-round', 'tree-young', 'tree-willow', 'tree-orange']


def strip(name, width, height, seed):
    rnd = random.Random(seed)
    sheet = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    sprites = {n: Image.open(os.path.join(ART, f'{n}.webp')).convert('RGBA') for n in TREES}
    for row, (lo, hi, haze, lift) in enumerate([(0.52, 0.66, 0.78, 0.30), (0.70, 0.92, 1.0, 0.0)]):
        x = -rnd.randint(0, 60)
        while x < width:
            n = rnd.choice(TREES)
            im = sprites[n]
            h = int(height * rnd.uniform(lo, hi))
            w = int(im.width * h / im.height)
            t = im.resize((w, h), Image.LANCZOS)
            if rnd.random() < 0.5:
                t = t.transpose(Image.FLIP_LEFT_RIGHT)
            if haze < 1.0:
                t = ImageEnhance.Brightness(t).enhance(0.82)
                t = ImageEnhance.Color(t).enhance(0.8)
            y = height - h - int(height * lift * 0.0) - (0 if row else int(height * 0.14))
            sheet.alpha_composite(t, (x, max(0, y)))
            x += int(w * rnd.uniform(0.46, 0.7))
    sheet.save(os.path.join(ART, f'{name}.webp'), quality=88, method=6)
    print(name, sheet.size)


if __name__ == '__main__':
    strip('apron-wide', 6200, 360, 11)
    strip('apron-side', 1900, 360, 23)
