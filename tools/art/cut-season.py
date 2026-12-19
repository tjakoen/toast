"""Cut the seasonal prop sheet into one WebP sprite per prop.

    python3 tools/art/cut-season.py assets/art/sheets/season-props.webp public/art

The sheet is a transparent PNG-style WebP with Halloween on the top half and Christmas on the
bottom half. Pieces are found as connected blobs after a small dilation, then named in reading
order. The two skipped blobs are the divider line and a stray speck. Needs Pillow, NumPy, SciPy.
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

NAMES = {  # reading-order index -> sprite name
    0: 'season-pumpkins', 1: 'season-pumpkin-patch', 2: 'season-bat-bunting', 3: 'season-web-left', 4: 'season-web-right',
    6: 'season-lantern', 7: 'season-cauldron', 8: 'season-leaves', 10: 'season-gravestone', 11: 'season-web-corner',
    12: 'season-snow-cap-a', 13: 'season-snow-cap-b', 14: 'season-wreath', 15: 'season-lights', 16: 'season-candy-lamp',
    17: 'season-snow-cap-c', 18: 'season-snowman', 19: 'season-gifts', 20: 'season-arch', 21: 'season-ice',
}
MAX_W = 480

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
a = np.array(im)
lab, _ = ndimage.label(ndimage.binary_dilation(a[:, :, 3] > 30, iterations=10))
boxes = []
for i, sl in enumerate(ndimage.find_objects(lab)):
    h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
    if h * w > 2500:
        boxes.append((sl[0].start, sl[1].start, sl[0].stop, sl[1].stop, i + 1))
boxes.sort(key=lambda b: ((b[0] + b[2]) // 2 // 300, b[1]))
assert len(boxes) == 22, f'expected 22 blobs, found {len(boxes)}: the sheet changed'
for j, (y0, x0, y1, x1, li) in enumerate(boxes):
    if j not in NAMES:
        continue
    crop = a[y0:y1, x0:x1].copy()
    crop[:, :, 3] = crop[:, :, 3] * (lab[y0:y1, x0:x1] == li)
    sprite = Image.fromarray(crop)
    box = sprite.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    sprite = sprite.crop(box)
    if sprite.width > MAX_W:
        sprite = sprite.resize((MAX_W, round(sprite.height * MAX_W / sprite.width)), Image.LANCZOS)
    sprite.save(os.path.join(out, NAMES[j] + '.webp'), quality=88, method=6)
    print(NAMES[j], sprite.size)
