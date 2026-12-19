#!/usr/bin/env python3
"""Paint snow onto each building's roof, from the building's own outline.

For every column of a building sprite it finds the top edge of the painted pixels and lays a layer
of snow just under it, so the snow follows the real roof line, chimneys and gables included. The
result is one overlay sprite per building, the same size as the building, written to
public/art/season-snow-<name>.webp. The Christmas layer in tools/town/season.py places each overlay
exactly over its building.

    python3 tools/art/snow-roof.py            # all buildings
    python3 tools/art/snow-roof.py oven       # one building

Needs NumPy, SciPy and Pillow.
"""
import math, os, random, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'public', 'art')
BUILDINGS = ['library', 'townhall', 'postoffice', 'icing', 'oven', 'cafe', 'bandstand', 'crumbclub', 'toastie-hall']
# How deep the snow lies, as a fraction of the sprite height, and how far down the roof zone reaches.
DEPTH, ZONE = 0.062, 0.5


def build(name):
    img = np.array(Image.open(os.path.join(ART, f'{name}.webp')).convert('RGBA'))
    h, w = img.shape[:2]
    solid = img[:, :, 3] > 110
    cols = solid.any(axis=0)
    top = np.where(cols, solid.argmax(axis=0), h)
    # a light smoothing so thin poles and flags do not spike the snow line
    top = gaussian_filter(top.astype(float), 1.5)
    rnd = random.Random(sum(map(ord, name)))
    phases = [rnd.random() * 6.28 for _ in range(3)]
    zone_limit = int(np.min(top[cols]) + ZONE * h) if cols.any() else 0
    ys = np.arange(h)[:, None]
    depth = np.zeros(w)
    for x in range(w):
        s = 0.8 + 0.22 * math.sin(x / 9 + phases[0]) + 0.14 * math.sin(x / 4.3 + phases[1]) + 0.08 * math.sin(x / 2.1 + phases[2])
        depth[x] = DEPTH * h * s
    inside = (ys >= top[None, :] - 1) & (ys < top[None, :] + depth[None, :]) & (ys < zone_limit) & solid
    alpha = gaussian_filter(inside.astype(float), 0.9)
    alpha = np.clip((alpha - 0.2) * 1.7, 0, 1)
    # white on top, a cool blue shade toward the lower edge so it reads as a thick layer
    rel = np.clip((ys - top[None, :]) / np.maximum(depth[None, :], 1), 0, 1)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, 0] = (252 - 38 * rel ** 1.6).astype(np.uint8)
    out[:, :, 1] = (253 - 22 * rel ** 1.6).astype(np.uint8)
    out[:, :, 2] = (255 - 8 * rel ** 1.6).astype(np.uint8)
    out[:, :, 3] = (alpha * 255).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(os.path.join(ART, f'season-snow-{name}.webp'), quality=92, method=6)
    return int(inside.sum())


if __name__ == '__main__':
    names = sys.argv[1:] or BUILDINGS
    for n in names:
        print(n, build(n), 'snow pixels')
