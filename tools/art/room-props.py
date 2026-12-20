#!/usr/bin/env python3
"""Cut the bakery room's props out of the town's own painted sprites.

The room has to look like the town, so wherever the town already painted the thing, the room reuses
that painting instead of drawing a new one: the clay oven and the two bread windows come from the
bakery building. Run it again after the bakery art changes.

    python3 tools/art/room-props.py

Writes public/art/room-oven.webp, room-bread-window.webp and room-bread-window-2.webp.
Needs Pillow.
"""
import os
from PIL import Image

ART = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'art')
CUTS = {
    # name: (left, top, right, bottom) in the 629x481 bakery sprite
    'room-oven': (430, 128, 580, 456),
    'room-bread-window': (96, 306, 202, 408),
    'room-bread-window-2': (292, 306, 400, 408),
}

src = Image.open(os.path.join(ART, 'oven.webp')).convert('RGBA')
for name, box in CUTS.items():
    im = src.crop(box)
    im.save(os.path.join(ART, f'{name}.webp'), quality=92, method=6)
    print(name, im.size)
