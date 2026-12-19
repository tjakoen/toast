"""Make the Halloween plaque: shift the dark wood of the brass plaque to dusk purple and keep the gold trim.

    python3 tools/art/recolor-plaque.py public/art/plaque-brass.webp public/art/plaque-purple.webp

Pixels darker than the trim are moved toward purple; bright, saturated trim pixels are left alone.
Needs Pillow and NumPy.
"""
import sys
import colorsys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
a = np.array(im).astype(np.float32) / 255
rgb = a[:, :, :3]
mx, mn = rgb.max(axis=2), rgb.min(axis=2)
v = mx
trim = (v > 0.62) & ((mx - mn) / np.maximum(mx, 1e-5) > 0.35)  # gold trim: bright and saturated
out = rgb.copy()
h = np.full(v.shape, 275 / 360, dtype=np.float32)
s = np.clip((mx - mn) / np.maximum(mx, 1e-5) * 0.8 + 0.15, 0, 1)
vv = np.clip(v * 0.78, 0, 1)
for y, x in zip(*np.where(~trim & (a[:, :, 3] > 0))):
    out[y, x] = colorsys.hsv_to_rgb(h[y, x], s[y, x], vv[y, x])
a[:, :, :3] = out
Image.fromarray((a * 255).astype(np.uint8)).save(dst, quality=90, method=6)
print(dst, im.size)
