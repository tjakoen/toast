#!/usr/bin/env python3
"""Grade a generated TOAST asset (or sheet) against the house style.

Usage: python3 toast-asset-check.py new.png [--ref sheet1.png sheet2.png ...]

Checks, each PASS / WARN / FAIL:
  alpha      real transparency, not a painted checkerboard or white box
  sprites    how many separate pieces, and the smallest gap between them (sheets)
  outline    darkest ink is warm dark brown, never pure black
  palette    colour mix close to the reference sheets (hue histogram distance)
  shadow     soft contact shadow present (buildings, props) or absent (characters)
  size       long edge big enough to stay crisp on a 1440 host screen
"""
import sys, argparse
import numpy as np
from PIL import Image
from scipy import ndimage


def load(p):
    return np.array(Image.open(p).convert('RGBA')).astype(np.int32)


def hue_hist(a):
    m = a[:, :, 3] > 200
    rgb = a[:, :, :3][m] / 255.0
    if len(rgb) == 0:
        return np.zeros(24)
    mx, mn = rgb.max(1), rgb.min(1)
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    keep = sat > 0.15
    r, g, b = rgb[keep].T
    d = (mx - mn)[keep] + 1e-6
    h = np.where(mx[keep] == r, ((g - b) / d) % 6, np.where(mx[keep] == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    hist, _ = np.histogram(h, bins=24, range=(0, 1))
    return hist / max(hist.sum(), 1)


def check(path, refs, kind):
    a = load(path)
    al = a[:, :, 3]
    out = []
    # alpha
    clear = (al == 0).mean()
    if clear < 0.05:
        corners = np.array([a[2, 2, :3], a[2, -3, :3], a[-3, 2, :3], a[-3, -3, :3]])
        fake = corners.std(0).max() < 6
        out.append(('alpha', 'FAIL', f'no transparency ({clear:.0%} clear){"; looks like a solid or checkerboard background" if fake else ""}'))
    else:
        out.append(('alpha', 'PASS', f'{clear:.0%} of pixels fully transparent'))
    # sprites + gaps
    m = al > 30
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=4))
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    big = int((sizes > m.sum() * 0.004).sum())
    gap_ok = True
    if big > 1:
        lab2, n2 = ndimage.label(ndimage.binary_dilation(m, iterations=16))
        s2 = ndimage.sum(m, lab2, range(1, n2 + 1))
        gap_ok = int((s2 > m.sum() * 0.004).sum()) >= big
    out.append(('sprites', 'PASS' if gap_ok else 'WARN', f'{big} piece(s)' + ('' if gap_ok else '; some sit closer than 16px, so cutting may merge them')))
    # outline
    solid = a[al > 240][:, :3]
    if len(solid):
        lum = solid.mean(1)
        ink = solid[lum <= np.percentile(lum, 1)]
        mean_ink = ink.mean(0)
        warm = mean_ink[0] >= mean_ink[2]
        black = mean_ink.max() < 18
        status = 'FAIL' if black else ('PASS' if warm else 'WARN')
        out.append(('outline', status, f'darkest ink rgb({int(mean_ink[0])},{int(mean_ink[1])},{int(mean_ink[2])})' + (' is near black' if black else '' if warm else ' is cool, not brown')))
    # palette
    if refs:
        ref = np.mean([hue_hist(load(r)) for r in refs], axis=0)
        dist = 0.5 * np.abs(hue_hist(a) - ref).sum()
        out.append(('palette', 'PASS' if dist < 0.35 else 'WARN' if dist < 0.55 else 'FAIL', f'hue distance {dist:.2f} from the reference sheets (0 = same mix)'))
    # contact shadow: soft, grey, semi transparent pixels
    rgb = a[:, :, :3]
    soft = (al > 20) & (al < 200) & ((rgb.max(2) - rgb.min(2)) < 40)
    share = soft.sum() / max(m.sum(), 1)
    if kind == 'character':
        out.append(('shadow', 'PASS' if share < 0.04 else 'WARN', f'{share:.1%} soft shadow; characters should come without one, the town draws its own'))
    else:
        out.append(('shadow', 'PASS' if share > 0.01 else 'WARN', f'{share:.1%} soft shadow pixels'))
    # size
    ys, xs = np.where(m)
    if len(xs):
        long_edge = max(xs.max() - xs.min(), ys.max() - ys.min())
        need = 300 if kind == 'character' else 420
        out.append(('size', 'PASS' if long_edge >= need else 'WARN', f'{long_edge}px long edge (want {need}+ per piece)' if big <= 1 else f'{long_edge}px across the sheet'))
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('files', nargs='+')
    ap.add_argument('--ref', nargs='*', default=[])
    ap.add_argument('--kind', choices=['building', 'prop', 'character', 'sheet'], default='sheet')
    args = ap.parse_args()
    worst = 0
    for f in args.files:
        print(f)
        for name, status, note in check(f, args.ref, args.kind):
            worst = max(worst, {'PASS': 0, 'WARN': 1, 'FAIL': 2}[status])
            print(f'  {status:4}  {name:8} {note}')
    sys.exit(worst == 2)
