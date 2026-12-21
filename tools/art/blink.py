"""Draw the blink overlay for every toast body: public/art/toast-<base>-blink.webp.

Each body sprite has its eyes painted in. This finds the two eyes, covers each with a patch of the
skin colour around it, and draws a short closed-lid curve on top. The town lays the overlay over the
body and fades it in for a moment, so the toasts blink without a second set of art.

    python3 tools/art/blink.py            # all bases
    python3 tools/art/blink.py toast-plain
"""
import glob, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'public', 'art')
SS = 4  # supersampling for smooth edges


def eyes(a):
    """The two dark, roundish blobs in the upper face that are level with each other."""
    h, w = a.shape[:2]
    dark = (a[..., :3].mean(axis=2) < 75) & (a[..., 3] > 200)
    lab, n = ndi.label(dark)
    blobs = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        bw, bh = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
        fill = len(xs) / (bw * bh)
        if 0.04 * w < bw < 0.14 * w and 0.06 * h < bh < 0.2 * h and ys.mean() < 0.7 * h and 0.5 < bw / bh < 1.6 and fill > 0.55:
            blobs.append((xs.mean(), ys.mean(), bw, bh))
    best = None
    for i, p in enumerate(blobs):
        for q in blobs[i + 1:]:
            sep, dy = abs(p[0] - q[0]), abs(p[1] - q[1])
            if 0.2 * w < sep < 0.45 * w and dy < 0.06 * h and abs(p[2] - q[2]) < 5:
                best = sorted([p, q])
    return best


def skin(a, cx, cy, bw, bh):
    """The colour just above and beside an eye, where there is no cheek."""
    h, w = a.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w]
    d = ((xs - cx) / (bw * 0.9)) ** 2 + ((ys - cy) / (bh * 0.9)) ** 2
    ring = (d > 1.6) & (d < 3.2) & (ys < cy + bh * 0.1) & (a[..., 3] > 200) & (a[..., :3].mean(axis=2) > 85)
    return tuple(int(v) for v in np.median(a[ring][:, :3], axis=0)) if ring.sum() > 20 else None


def build(path):
    im = Image.open(path).convert('RGBA')
    a = np.array(im).astype(int)
    h, w = a.shape[:2]
    pair = eyes(a)
    if not pair:
        return None
    big = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    ink = tuple(int(v) for v in np.median(a[(a[..., :3].mean(axis=2) < 60) & (a[..., 3] > 200)][:, :3], axis=0))
    for cx, cy, bw, bh in pair:
        c = skin(a, cx, cy, bw, bh)
        if c is None:
            return None
        rx, ry = bw * 0.78, bh * 0.78
        d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=c + (255,))
        # a closed lid: a gentle downward curve, as wide as the eye
        r = bw * 0.62
        d.arc([(cx - r) * SS, (cy - r * 0.9) * SS, (cx + r) * SS, (cy + r * 0.9) * SS], 20, 160, fill=ink + (255,), width=int(max(3, bw * 0.16) * SS))
    out = big.resize((w, h), Image.LANCZOS)
    # keep the patch inside the toast's own silhouette
    alpha = np.minimum(np.array(out)[..., 3], a[..., 3]).astype('uint8')
    arr = np.array(out); arr[..., 3] = alpha
    return Image.fromarray(arr)


def main():
    names = sys.argv[1:]
    for f in sorted(glob.glob(os.path.join(ART, 'toast-*-body.webp'))):
        base = os.path.basename(f)[:-len('-body.webp')]
        if names and base not in names:
            continue
        res = build(f)
        if res is None:
            print('skip', base, '(no eyes found)')
            continue
        res.save(os.path.join(ART, base + '-blink.webp'), 'WEBP', quality=92, method=6)
        print('ok  ', base)


if __name__ == '__main__':
    main()
