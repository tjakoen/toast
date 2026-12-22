#!/usr/bin/env python3
"""Grade a generated TOAST asset (or sheet) against the house style.

Usage: python3 tools/art/asset-check.py new.png [--ref sheet1.png sheet2.png ...]

Checks, each PASS / WARN / FAIL:
  alpha      real transparency, not a painted checkerboard or white box
  sprites    how many separate pieces, and the smallest gap between them (sheets)
  outline    darkest ink is warm dark brown, never pure black
  palette    colour mix close to the reference sheets (hue histogram distance)
  shadow     soft contact shadow present (buildings, props) or absent (characters)
  size       long edge big enough to stay crisp on a 1440 host screen

Uses Pillow only, so `bun run art:check` runs on the same Python install as the cutters.
"""
import argparse
import colorsys
import sys
from PIL import Image


def load(path):
    return Image.open(path).convert('RGBA')


def hue_hist(im):
    """24-bin hue histogram over visible, saturated pixels. Small sheets are sampled to stay quick."""
    w, h = im.size
    step = max(1, int((w * h / 180_000) ** 0.5))
    px = im.load()
    hist = [0] * 24
    total = 0
    for y in range(0, h, step):
        for x in range(0, w, step):
            r, g, b, a = px[x, y]
            if a <= 200:
                continue
            mx, mn = max(r, g, b), min(r, g, b)
            if mx == 0 or (mx - mn) / mx <= 0.15:
                continue
            hue, _, _ = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            hist[min(23, int(hue * 24))] += 1
            total += 1
    if not total:
        return [0.0] * 24
    return [v / total for v in hist]


def dilate(mask, w, h, steps):
    """Cross-shaped dilation, matching ndimage.binary_dilation's default structure."""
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


def piece_count(mask, w, h, steps, min_share):
    """Count components after dilation that contain at least min_share of the original pixels."""
    dilated = dilate(mask, w, h, steps)
    seen = bytearray(w * h)
    min_area = min_share * sum(mask)
    count = 0
    for start, v in enumerate(dilated):
        if not v or seen[start]:
            continue
        seen[start] = 1
        stack = [start]
        size = 0
        while stack:
            i = stack.pop()
            if mask[i]:
                size += 1
            x = i % w
            for n, ok in ((i - 1, x > 0), (i + 1, x + 1 < w), (i - w, i >= w), (i + w, i + w < w * h)):
                if ok and dilated[n] and not seen[n]:
                    seen[n] = 1
                    stack.append(n)
        if size > min_area:
            count += 1
    return count


def check(path, refs, kind):
    im = load(path)
    w, h = im.size
    px = im.load()
    alpha = im.getchannel('A')
    hist = alpha.histogram()
    total_px = w * h
    clear = hist[0] / total_px
    mask_img = alpha.point(lambda v: 255 if v > 30 else 0)
    bbox = mask_img.getbbox()
    out = []

    # alpha
    if clear < 0.05:
        corners = [px[2, 2][:3], px[w - 3, 2][:3], px[2, h - 3][:3], px[w - 3, h - 3][:3]]
        fake = max(
            max(c[ch] for c in corners) - min(c[ch] for c in corners)
            for ch in range(3)
        ) < 6
        out.append(('alpha', 'FAIL', f'no transparency ({clear:.0%} clear)' + ('; looks like a solid or checkerboard background' if fake else '')))
    else:
        out.append(('alpha', 'PASS', f'{clear:.0%} of pixels fully transparent'))

    # sprites + gaps
    mask = bytearray(1 if alpha.getpixel((x, y)) > 30 else 0 for y in range(h) for x in range(w))
    visible = sum(mask)
    big = piece_count(mask, w, h, 4, 0.004) if visible else 0
    gap_ok = True
    if big > 1:
        gap_ok = piece_count(mask, w, h, 16, 0.004) >= big
    out.append(('sprites', 'PASS' if gap_ok else 'WARN', f'{big} piece(s)' + ('' if gap_ok else '; some sit closer than 16px, so cutting may merge them')))

    # outline: warm dark brown, never near-black
    solid = [px[x, y] for y in range(h) for x in range(w) if px[x, y][3] > 240]
    if solid:
        solid.sort(key=lambda c: c[0] + c[1] + c[2])
        ink = solid[:max(1, len(solid) // 100)]
        mean_ink = [sum(c[ch] for c in ink) / len(ink) for ch in range(3)]
        warm = mean_ink[0] >= mean_ink[2]
        black = max(mean_ink) < 18
        status = 'FAIL' if black else ('PASS' if warm else 'WARN')
        out.append(('outline', status, f'darkest ink rgb({int(mean_ink[0])},{int(mean_ink[1])},{int(mean_ink[2])})' + (' is near black' if black else '' if warm else ' is cool, not brown')))

    # palette
    if refs:
        ref_hist = [hue_hist(load(r)) for r in refs]
        ref = [sum(r[i] for r in ref_hist) / len(ref_hist) for i in range(24)]
        mine = hue_hist(im)
        dist = 0.5 * sum(abs(mine[i] - ref[i]) for i in range(24))
        out.append(('palette', 'PASS' if dist < 0.35 else 'WARN' if dist < 0.55 else 'FAIL', f'hue distance {dist:.2f} from the reference sheets (0 = same mix)'))

    # contact shadow: soft, grey, semi-transparent pixels
    soft = 0
    solid_count = 0
    scan = 1 if total_px <= 500_000 else 2
    for y in range(0, h, scan):
        for x in range(0, w, scan):
            r, g, b, a = px[x, y]
            if 20 < a < 200 and max(r, g, b) - min(r, g, b) < 40:
                soft += 1
            if a > 30:
                solid_count += 1
    share = soft / max(solid_count, 1)
    if kind == 'character':
        out.append(('shadow', 'PASS' if share < 0.04 else 'WARN', f'{share:.1%} soft shadow; characters should come without one, the town draws its own'))
    else:
        out.append(('shadow', 'PASS' if share > 0.01 else 'WARN', f'{share:.1%} soft shadow pixels'))

    # size
    if bbox:
        long_edge = max(bbox[2] - bbox[0], bbox[3] - bbox[1])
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
