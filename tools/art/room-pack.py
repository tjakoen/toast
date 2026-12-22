#!/usr/bin/env python3
"""One command from generated art sheets to a room's sprites, clips and manifest.

    python3 tools/art/room-pack.py bakery            # cut everything the pack names
    python3 tools/art/room-pack.py bakery --check    # cut into a temp folder and compare, change nothing
    bun run art:room bakery                          # the same thing, through the package script

After cutting it runs tools/validate-room.ts, so a room whose scene file is wrong or names a missing
picture fails here, not in a browser.

The input is assets/art/rooms/<room>/pack.json. It lists operations, in order:

  backdrop  { "src": "bakery-day.jpg", "name": "bg-day", "theme": "day", "width": 1920, "quality": 80 }
  pieces    { "src": "bakery-props.webp", "dilate": 6, "items": [[index, "name", width, quality?], ...] }
  crop      { "src": "fx.webp", "box": [l, t, r, b], "name": "embers", "width": 200, "trim": 6, "quality": 84 }
  strip     { "src": "fx.webp", "centers": [..], "y": [y0, y1], "half": 165, "name": "fire-strip", "scale": 0.55,
              "quality": 82, "clip": { "key": "fire", "fps": 9, "glow": "rgb(...)" } }

Backdrops with a theme are written into the manifest's bg map. A strip with a clip is written into the
manifest's clips map (frames, frame size and the rest come from the cut itself, so they cannot drift).
Everything else in room.json (layout, props, platforms, stations) is hand authored and never touched.
Needs Pillow. NumPy and SciPy are used when present; without them a pure-Pillow fallback cuts
the same pieces and strips much more slowly, so the check still runs on a bare laptop.
"""
import json
import os
import sys
import tempfile
from PIL import Image, ImageFilter
try:
    import numpy as np
    from scipy import ndimage
except ImportError:  # a bare Pillow laptop can still run this tool
    np = None
    ndimage = None

args = [a for a in sys.argv[1:] if not a.startswith('--')]
CHECK = '--check' in sys.argv
ROOM = args[0] if args else 'bakery'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SRC = os.path.join(ROOT, 'assets', 'art', 'rooms', ROOM)
LIVE = os.path.join(ROOT, 'public', 'rooms', ROOM)
OUT = tempfile.mkdtemp(prefix=f'room-{ROOM}-') if CHECK else LIVE
os.makedirs(OUT, exist_ok=True)
pack = json.load(open(os.path.join(SRC, 'pack.json')))
written = {}   # file -> size, for the report
bg = {}
clips = {}


def save(im, name, width=None, q=84):
    if width and im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, f'{name}.webp'), quality=q, method=6)
    written[f'{name}.webp'] = im.size
    return im


def trim(im, thr=6):
    if np is not None:
        a = np.array(im)[:, :, 3]
        ys, xs = np.where(a > thr)
        return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    mask = im.getchannel('A').point(lambda v: 255 if v > thr else 0)
    box = mask.getbbox()
    return im.crop(box) if box else im


def _pieces_pillow(im, dil):
    """Pure-Python cross-dilation and connected components, matching SciPy without numpy."""
    w, h = im.size
    mask = im.getchannel('A').point(lambda v: 255 if v > 30 else 0)
    arr = bytearray(1 if b else 0 for b in mask.tobytes())
    # SciPy's default binary_dilation structure is the four-neighbour cross, repeated dil times.
    frontier = [i for i, v in enumerate(arr) if v]
    for _ in range(dil):
        nxt = []
        for i in frontier:
            x = i % w
            if x > 0 and not arr[i - 1]:
                arr[i - 1] = 1; nxt.append(i - 1)
            if x + 1 < w and not arr[i + 1]:
                arr[i + 1] = 1; nxt.append(i + 1)
            if i >= w and not arr[i - w]:
                arr[i - w] = 1; nxt.append(i - w)
            if i + w < w * h and not arr[i + w]:
                arr[i + w] = 1; nxt.append(i + w)
        frontier = nxt
    seen = bytearray(w * h)
    comps = []
    for start in range(w * h):
        if not arr[start] or seen[start]:
            continue
        seen[start] = 1
        stack = [start]
        minx = maxx = start % w
        miny = maxy = start // w
        while stack:
            idx = stack.pop()
            x, y = idx % w, idx // w
            if x < minx: minx = x
            if x > maxx: maxx = x
            if y < miny: miny = y
            if y > maxy: maxy = y
            if x > 0:
                n = idx - 1
                if arr[n] and not seen[n]: seen[n] = 1; stack.append(n)
            if x + 1 < w:
                n = idx + 1
                if arr[n] and not seen[n]: seen[n] = 1; stack.append(n)
            if y > 0:
                n = idx - w
                if arr[n] and not seen[n]: seen[n] = 1; stack.append(n)
            if y + 1 < h:
                n = idx + w
                if arr[n] and not seen[n]: seen[n] = 1; stack.append(n)
        x0, y0, x1, y1 = max(0, minx - 2), max(0, miny - 2), min(w, maxx + 3), min(h, maxy + 3)
        if (y1 - y0) * (x1 - x0) < 1500:
            continue
        comps.append((y0, x0, y1, x1))
    comps.sort(key=lambda b: ((b[0] + b[2]) // 2 // 150, b[1]))
    return [im.crop((x0, y0, x1, y1)) for (y0, x0, y1, x1) in comps]

def pieces(path, dil):
    """Cut a transparent sheet into its pieces, in reading order."""
    if np is None or ndimage is None:
        return _pieces_pillow(Image.open(path).convert('RGBA'), dil)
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


for op in pack['ops']:
    kind = op['op']
    path = os.path.join(SRC, op['src'])
    if not os.path.exists(path):
        if op.get('optional'):
            continue
        sys.exit(f'The pack names {op["src"]} but it is not in {SRC}.')
    if kind == 'backdrop':
        save(Image.open(path).convert('RGB'), op['name'], op.get('width', 1920), op.get('quality', 80))
        if op.get('theme'):
            bg[op['theme']] = f'{op["name"]}.webp'
    elif kind == 'pieces':
        cut = pieces(path, op.get('dilate', 6))
        for item in op['items']:
            i, name, width = item[0], item[1], item[2]
            if i >= len(cut):
                sys.exit(f'{op["src"]} has {len(cut)} pieces and the pack asks for number {i} ({name}).')
            save(trim(cut[i]), name, width, item[3] if len(item) > 3 else 84)
    elif kind == 'crop':
        im = Image.open(path).convert('RGBA').crop(tuple(op['box']))
        save(trim(im, op.get('trim', 6)), op['name'], op.get('width'), op.get('quality', 84))
    elif kind == 'strip':
        sheet = Image.open(path).convert('RGBA')
        y0, y1 = op['y']; half = op['half']
        fr = [sheet.crop((c - half, y0, c + half, y1)) for c in op['centers']]
        w, h = fr[0].size
        s = Image.new('RGBA', (w * len(fr), h), (0, 0, 0, 0))
        for i, f in enumerate(fr): s.paste(f, (i * w, 0))
        scale = op.get('scale', 1.0)
        if scale != 1.0: s = s.resize((round(s.width * scale), round(s.height * scale)), Image.LANCZOS)
        s.save(os.path.join(OUT, f'{op["name"]}.webp'), quality=op.get('quality', 82), method=6)
        written[f'{op["name"]}.webp'] = s.size
        if op.get('clip'):
            c = dict(op['clip']); key = c.pop('key')
            clips[key] = {'src': f'{op["name"]}.webp', 'frames': len(fr), 'w': round(s.width / len(fr), 2), 'h': s.height, **c}
    else:
        sys.exit(f'Unknown operation "{kind}".')

# The manifest: only bg and clips are owned by the cutter. A new room gets a skeleton to build on.
manifest = os.path.join(LIVE, 'room.json')
room = json.load(open(manifest)) if os.path.exists(manifest) else {
    'id': ROOM, 'title': pack.get('title', ROOM), 'games': pack.get('games', []), 'bg': {},
    'board': {'width': 0.6, 'top': 0.03, 'hang': [0.2, 0.8], 'slate': [0.08, 0.16, 0.84, 0.72]},
    'floorY': 0.06, 'wall': [], 'stations': [], 'floor': [],
}
room['bg'] = {**room.get('bg', {}), **bg}
if clips: room['clips'] = {**room.get('clips', {}), **clips}
if CHECK:
    drift = [k for k, v in clips.items() if room.get('clips', {}).get(k) != json.load(open(manifest)).get('clips', {}).get(k)] if os.path.exists(manifest) else list(clips)
    live_diff = [f for f in written if not os.path.exists(os.path.join(LIVE, f)) or Image.open(os.path.join(LIVE, f)).size != written[f]]
    print(f'{len(written)} files cut to {OUT}')
    print('different size or missing in the live room:', live_diff or 'none')
    print('clips that would change in room.json:', drift or 'none')
    sys.exit(1 if (live_diff or drift) else 0)
json.dump(room, open(manifest, 'w'), indent=2)
open(manifest, 'a').write('\n')
print(f'{len(written)} files and {len(clips)} clips written to {LIVE}')
import subprocess
sys.exit(subprocess.call(['bun', os.path.join(ROOT, 'tools', 'validate-room.ts'), ROOM], cwd=ROOT))
