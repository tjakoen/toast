#!/usr/bin/env python3
"""Cut a sheet of toast characters into walkable parts: body, left leg, right leg.

Usage: python3 tools/art/cut-toasts.py sheet.png name1 name2 ... (names in reading order)

Writes public/art/toast-<name>-{body,legL,legR}.webp and merges each toast's measurements into
assets/art/chars.json: where the legs start, the hips the legs swing from, and the crown the hats
sit on. Toasts must stand in front view with their legs apart and no ground shadow
(docs/art-prompts.md), or the leg split goes wrong.
"""
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART, META = os.path.join(ROOT, 'public', 'art'), os.path.join(ROOT, 'assets', 'art', 'chars.json')
W = 300  # every toast is stored 300px wide so they share one scale


def pieces(path):
    a = np.array(Image.open(path).convert('RGBA'))
    m = a[:, :, 3] > 30
    lab, _ = ndimage.label(ndimage.binary_dilation(m, iterations=24))
    objs = [(sl, i + 1) for i, sl in enumerate(ndimage.find_objects(lab)) if (sl[0].stop - sl[0].start) * (sl[1].stop - sl[1].start) > 40000]
    objs.sort(key=lambda o: ((o[0][0].start + o[0][0].stop) // 2 // (a.shape[0] // 3), o[0][1].start))
    for sl, li in objs:
        c = a[sl].copy(); c[:, :, 3] = c[:, :, 3] * (lab[sl] == li)
        ys, xs = np.where(c[:, :, 3] > 10)
        yield c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def split(a):
    al = a[:, :, 3]; H, Wd = al.shape
    cnt = (al > 200).sum(1); mx = cnt.max()
    cut = next(y for y in range(int(H * 0.5), H) if cnt[y] < 0.3 * mx)
    body = a[:cut + 4].copy()
    legs = a[cut - 2:].copy()
    rgb = legs[:, :, :3].astype(int); sat = rgb.max(2) - rgb.min(2)
    legs[:, :, 3] = np.where((legs[:, :, 3] < 235) & (sat < 45), 0, legs[:, :, 3])
    colsum = (legs[:, :, 3] > 60).sum(0)
    xs = np.where(colsum > 0)[0]; mid = (xs.min() + xs.max()) // 2
    mid = min(range(mid - 40, mid + 40), key=lambda x: colsum[x])
    L, R = legs.copy(), legs.copy(); L[:, mid:, 3] = 0; R[:, :mid, 3] = 0
    hip = lambda img: int(np.where(img[:12, :, 3] > 60)[1].mean()) if (img[:12, :, 3] > 60).any() else mid
    # the crown: the crust's top edge, where a hat sits
    top = int(np.argmax((al > 200).sum(1) > 0.2 * mx))
    crust = np.where(al[top + 6] > 200)[0]
    return body, L, R, {'w': Wd, 'h': H, 'cut': cut, 'legTop': cut - 2, 'legH': int(np.where(legs[:, :, 3].sum(1) > 0)[0].max() + 1),
                         'hipL': hip(L), 'hipR': hip(R), 'crownY': top, 'crownX': int((crust.min() + crust.max()) / 2), 'crownW': int(crust.max() - crust.min())}


if __name__ == '__main__':
    sheet, names = sys.argv[1], sys.argv[2:]
    meta = json.load(open(META)) if os.path.exists(META) else {}
    for name, a in zip(names, pieces(sheet)):
        im = Image.fromarray(a); s = W / im.width
        a = np.array(im.resize((W, round(im.height * s)), Image.LANCZOS))
        body, L, R, m = split(a)
        key = f'toast-{name}'
        for part, img in (('body', body), ('legL', L), ('legR', R)):
            Image.fromarray(img).save(os.path.join(ART, f'{key}-{part}.webp'), 'WEBP', quality=88, method=6)
        meta[key] = m
        print(key, m)
    json.dump(meta, open(META, 'w'), indent=1)
