#!/usr/bin/env python3
"""Build the painted backdrops and props for the library and windmill rooms.

These rooms share the bakery's fixture kit (board, chains, lantern, windows, bell, jam, butter)
and add their own painted interiors. The drawings use the same warm palette and dark-brown ink
outlines as the town art, so the stage sets feel like one world. Run:

    python3 tools/art/make-rooms.py
"""
import math
import os
import random
import shutil
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BAKERY = os.path.join(ROOT, 'public', 'rooms', 'bakery')
OUT = os.path.join(ROOT, 'public', 'rooms')

INK = (62, 36, 20)
INK2 = (96, 60, 34)
CREAM = (247, 231, 196)
WOOD = (150, 96, 48)
WOOD_D = (112, 68, 32)
WOOD_L = (190, 132, 72)
GOLD = (217, 178, 92)
WALL_A = (216, 176, 120)
WALL_B = (192, 146, 94)
FLOOR_A = (164, 108, 58)
FLOOR_B = (128, 80, 40)

SHARED = [
    'board.webp', 'chain.webp', 'tray.webp', 'dust.webp', 'lantern.webp',
    'window-plain.webp', 'window-halloween.webp', 'window-christmas.webp',
    'bell.webp', 'bell-ring.webp', 'fire-strip.webp', 'steam-strip.webp',
    'jam.webp', 'butter.webp',
]


def ensure(room):
    os.makedirs(os.path.join(OUT, room), exist_ok=True)
    for f in SHARED:
        src = os.path.join(BAKERY, f)
        if os.path.exists(src):
            shutil.copyfile(src, os.path.join(OUT, room, f))


def rr(d, box, r, fill, outline=INK, width=4):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def grain(im, amount=10, seed=1):
    rnd = random.Random(seed)
    px = im.load()
    w, h = im.size
    for _ in range((w * h) // 70):
        x, y = rnd.randrange(w), rnd.randrange(h)
        r, g, b = px[x, y][:3]
        n = rnd.randint(-amount, amount)
        px[x, y] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))


def wall_and_floor(w=1920, h=1080, wall_a=WALL_A, wall_b=WALL_B, beams=True, seed=1, dark=False, festive=None):
    im = Image.new('RGB', (w, h), wall_a)
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h
        c = tuple(int(wall_a[i] * (1 - t * 0.45) + wall_b[i] * (t * 0.45)) for i in range(3))
        d.line([(0, y), (w, y)], fill=c)
    # subtle plaster patches
    rnd = random.Random(seed)
    for _ in range(70):
        x, y = rnd.randrange(w), rnd.randrange(int(h * 0.74))
        rx, ry = rnd.randrange(30, 120), rnd.randrange(18, 70)
        shade = rnd.choice([-8, 8, -5, 5])
        c = tuple(max(0, min(255, wall_a[i] + shade)) for i in range(3))
        d.ellipse([x - rx, y - ry, x + rx, y + ry], fill=c)
    if beams:
        for y in (0, 140, 90):
            pass
        # ceiling beam
        d.rectangle([0, 0, w, 86], fill=WOOD_D, outline=INK, width=6)
        d.rectangle([0, 86, w, 108], fill=WOOD, outline=INK, width=4)
        for x in (270, 960, 1650):
            d.rectangle([x - 26, 0, x + 26, int(h * 0.74)], fill=WOOD, outline=INK, width=5)
            d.line([(x - 14, 30), (x - 14, int(h * 0.7))], fill=WOOD_L, width=4)
        d.rectangle([0, 210, w, 240], fill=WOOD_D, outline=INK, width=4)
    # floor band: bottom 24% plus gentle boards
    floor_y = int(h * 0.76)
    for y in range(floor_y, h):
        t = (y - floor_y) / max(1, h - floor_y)
        c = tuple(int(FLOOR_A[i] * (1 - t * 0.25) + FLOOR_B[i] * (t * 0.25)) for i in range(3))
        d.line([(0, y), (w, y)], fill=c)
    d.rectangle([0, floor_y, w, floor_y + 14], fill=WOOD_D, outline=INK, width=4)
    for i in range(1, 9):
        y = floor_y + int((h - floor_y) * i / 9)
        d.line([(0, y), (w, y)], fill=WOOD_D, width=3)
    for i in range(12):
        x = int(i * w / 11) + (i % 2) * 40
        d.line([(x, floor_y), (x - 30, h)], fill=WOOD_D, width=2)
    if festive == 'halloween':
        tint = Image.new('RGB', (w, h), (72, 48, 90))
        im = Image.blend(im, tint, 0.34)
        d = ImageDraw.Draw(im)
    elif festive == 'christmas':
        tint = Image.new('RGB', (w, h), (96, 44, 38))
        im = Image.blend(im, tint, 0.22)
        d = ImageDraw.Draw(im)
    grain(im, 8, seed)
    return im


def draw_bookcase(d, x, y, w, h, seed=1):
    rnd = random.Random(seed)
    rr(d, [x, y, x + w, y + h], 8, WOOD_D, INK, 7)
    d.rectangle([x + 10, y + 12, x + w - 10, y + h - 12], fill=(92, 54, 28), outline=INK, width=4)
    shelves = 5
    for s in range(shelves):
        sy = y + 18 + s * ((h - 36) // shelves)
        sh = (h - 36) // shelves
        d.rectangle([x + 14, sy + sh - 14, x + w - 14, sy + sh + 4], fill=WOOD, outline=INK, width=3)
        bx = x + 22
        while bx < x + w - 30:
            bw = rnd.randrange(16, 34)
            bh = rnd.randrange(int(sh * 0.48), int(sh * 0.86))
            color = rnd.choice([(206, 92, 68), (86, 142, 112), (222, 174, 84), (112, 124, 176), (170, 102, 158), (232, 196, 148), (78, 132, 148)])
            d.rounded_rectangle([bx, sy + sh - bh - 8, bx + bw, sy + sh - 8], radius=4, fill=color, outline=INK, width=2)
            if bw > 22:
                d.line([(bx + 5, sy + sh - bh + 2), (bx + 5, sy + sh - 16)], fill=(255, 248, 224), width=2)
            bx += bw + rnd.randrange(2, 6)


def library():
    room = 'library'
    ensure(room)
    for theme, festive in (('day', None), ('halloween', 'halloween'), ('christmas', 'christmas')):
        bg = wall_and_floor(seed=11, festive=festive)
        d = ImageDraw.Draw(bg)
        # tall bookcases on the outer walls
        draw_bookcase(d, 90, 250, 300, 600, 3)
        draw_bookcase(d, 1530, 250, 300, 600, 5)
        # arched window on the left-center back wall, behind the board edge
        wx, wy, ww, wh = 470, 230, 260, 420
        d.rounded_rectangle([wx - 18, wy - 18, wx + ww + 18, wy + wh + 18], radius=130, fill=(116, 74, 42), outline=INK, width=8)
        d.rounded_rectangle([wx, wy, wx + ww, wy + wh], radius=118, fill=(178, 218, 232) if not festive else ((110, 96, 150) if festive == 'halloween' else (110, 150, 190)), outline=INK, width=5)
        d.line([(wx + ww // 2, wy + 10), (wx + ww // 2, wy + wh - 10)], fill=WOOD_D, width=10)
        d.line([(wx + 8, wy + wh // 2), (wx + ww - 8, wy + wh // 2)], fill=WOOD_D, width=10)
        d.line([(wx + 20, wy + wh // 3), (wx + ww // 2 - 8, wy + wh // 3)], fill=(230, 245, 250), width=5)
        # carpet runner
        d.polygon([(700, 900), (1220, 900), (1380, 1080), (540, 1080)], fill=(142, 64, 58), outline=INK)
        d.line([(730, 930), (1190, 930)], fill=GOLD, width=8)
        d.line([(640, 1040), (1280, 1040)], fill=GOLD, width=8)
        if festive == 'christmas':
            for gx in range(220, 1700, 260):
                d.ellipse([gx - 26, 140, gx + 26, 192], fill=(92, 150, 82), outline=INK, width=4)
                d.ellipse([gx - 8, 150, gx + 8, 166], fill=(210, 70, 62))
        if festive == 'halloween':
            for gx in range(260, 1700, 320):
                d.pieslice([gx - 24, 160, gx + 24, 208], 0, 180, fill=(90, 56, 34), outline=INK, width=3)
        bg.save(os.path.join(OUT, room, f'bg-{theme}.webp'), 'WEBP', quality=84, method=6)

    # floor props
    def shelf():
        im = Image.new('RGBA', (420, 640), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        draw_bookcase(d, 10, 10, 400, 620, 9)
        # warm highlight
        d.line([(28, 34), (28, 600)], fill=(230, 178, 104, 160), width=5)
        return im
    shelf().save(os.path.join(OUT, room, 'bookshelf.webp'), 'WEBP', quality=86)

    def desk():
        im = Image.new('RGBA', (700, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        rr(d, [30, 90, 670, 150], 16, WOOD_L, INK, 7)       # top
        rr(d, [52, 150, 648, 176], 8, WOOD_D, INK, 5)       # apron
        for x in (86, 580):
            rr(d, [x, 150, x + 46, 292], 10, WOOD, INK, 6)
        # open book and lamp on desk
        rr(d, [180, 48, 360, 100], 10, CREAM, INK, 4)
        d.line([(270, 50), (270, 98)], fill=INK2, width=3)
        d.arc([380, 18, 442, 92], 180, 360, fill=INK, width=7)
        d.line([(411, 55), (411, 90)], fill=INK, width=7)
        d.ellipse([386, 84, 436, 98], fill=GOLD, outline=INK, width=4)
        return im
    desk().save(os.path.join(OUT, room, 'reading-desk.webp'), 'WEBP', quality=86)

    def globe():
        im = Image.new('RGBA', (220, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        rr(d, [86, 160, 134, 280], 12, WOOD, INK, 6)
        rr(d, [48, 262, 172, 292], 12, WOOD_D, INK, 6)
        d.ellipse([30, 24, 190, 184], fill=(96, 160, 190), outline=INK, width=7)
        d.arc([44, 38, 176, 170], 200, 340, fill=(112, 172, 104), width=16)
        d.arc([60, 52, 160, 156], 20, 160, fill=(112, 172, 104), width=12)
        d.arc([22, 24, 198, 184], 250, 290, fill=GOLD, width=7)
        return im
    globe().save(os.path.join(OUT, room, 'globe.webp'), 'WEBP', quality=86)

    def lamp():
        im = Image.new('RGBA', (180, 360), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        rr(d, [78, 120, 102, 340], 8, WOOD_D, INK, 5)
        rr(d, [34, 328, 146, 354], 10, WOOD, INK, 5)
        d.polygon([(48, 130), (132, 130), (112, 40), (68, 40)], fill=(236, 190, 96), outline=INK, width=6)
        d.line([(68, 118), (112, 118)], fill=(255, 238, 168), width=6)
        return im
    lamp().save(os.path.join(OUT, room, 'lamp.webp'), 'WEBP', quality=86)

    manifest = {
        'id': 'library', 'title': 'The library', 'games': ['trivia', 'stack-trace'],
        'bg': {'day': 'bg-day.webp', 'halloween': 'bg-halloween.webp', 'christmas': 'bg-christmas.webp'},
        'clips': {
            'steam': {'src': 'steam-strip.webp', 'frames': 4, 'w': 175, 'h': 165, 'fps': 5.7, 'rise': {'px': 26, 'seconds': 2.8}},
            'fire': {'src': 'fire-strip.webp', 'frames': 4, 'w': 181.5, 'h': 165, 'fps': 9, 'glow': 'rgb(255 150 40 / 0.8)'},
        },
        'board': {'width': 0.56, 'top': 0.04, 'hang': [0.206, 0.79], 'slate': [0.075, 0.155, 0.85, 0.735], 'tray': False},
        'floorY': 0.06,
        'wall': [
            {'kind': 'sway', 'src': 'lantern.webp', 'x': 0.095, 'y': 0.16, 'w': 0.034, 'glow': True},
            {'kind': 'sway', 'src': 'lantern.webp', 'x': 0.87, 'y': 0.09, 'w': 0.03, 'glow': True, 'delay': -3},
            {'kind': 'beam', 'x': 0.57, 'y': 0.24, 'w': 0.36, 'h': 0.62, 'from': 'right'},
            {'kind': 'dust', 'x': 0.66, 'y': 0.4, 'w': 0.2},
        ],
        'stations': [
            {'id': 'bell', 'x': 620, 'reach': 90, 'label': 'ring the desk bell', 'kind': 'bell'},
            {'id': 'oven', 'x': 170, 'reach': 85, 'label': 'switch on the reading lamp', 'kind': 'glow'},
        ],
        'floor': [
            {'id': 'bookcase-left', 'x': 0, 'w': 145, 'base': True, 'parts': [{'kind': 'img', 'src': 'bookshelf.webp', 'x': 0, 'y': 0, 'w': 100}]},
            {'id': 'bookcase-right', 'x': 855, 'w': 145, 'base': True, 'parts': [{'kind': 'img', 'src': 'bookshelf.webp', 'x': 0, 'y': 0, 'w': 100}]},
            {'id': 'lamp', 'x': 130, 'w': 95, 'base': True, 'parts': [
                {'kind': 'img', 'src': 'lamp.webp', 'x': 0, 'y': 0, 'w': 100},
                {'kind': 'glow', 'station': 'oven', 'x': 8, 'y': 6, 'w': 84},
            ]},
            {'id': 'desk', 'x': 250, 'w': 490, 'h': 210, 'base': True, 'parts': [
                {'kind': 'img', 'src': 'reading-desk.webp', 'x': 0, 'y': 0, 'w': 100},
                {'kind': 'bell', 'station': 'bell', 'src': 'bell.webp', 'ring': 'bell-ring.webp', 'x': 60, 'y': -30, 'w': 5.2},
            ], 'platforms': [{'x': 2, 'w': 96, 'y': 30, 'top': 112}]},
            {'id': 'globe', 'x': 790, 'w': 90, 'base': True, 'parts': [{'kind': 'img', 'src': 'globe.webp', 'x': 0, 'y': 0, 'w': 100}]},
        ],
        'stage': {'w': 1920, 'h': 1080},
    }
    import json
    json.dump(manifest, open(os.path.join(OUT, room, 'room.json'), 'w'), indent=2)


def windmill():
    room = 'windmill'
    ensure(room)
    for theme, festive in (('day', None), ('halloween', 'halloween'), ('christmas', 'christmas')):
        bg = wall_and_floor(seed=23, wall_a=(222, 188, 136), wall_b=(184, 146, 96), festive=festive)
        d = ImageDraw.Draw(bg)
        # stone base hints and curved timber braces
        for x in range(80, 1840, 260):
            for y in range(300, 790, 90):
                d.rounded_rectangle([x, y, x + 150, y + 62], radius=12, fill=(202, 170, 124), outline=(160, 122, 78), width=3)
        # big round mill window with sails on the left
        cx, cy, r = 330, 400, 190
        d.ellipse([cx - r - 22, cy - r - 22, cx + r + 22, cy + r + 22], fill=WOOD_D, outline=INK, width=9)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(176, 214, 228) if not festive else ((110, 96, 150) if festive == 'halloween' else (118, 154, 196)), outline=INK, width=6)
        for a in range(0, 360, 90):
            rad = math.radians(a + 20)
            ex, ey = cx + math.cos(rad) * (r - 10), cy + math.sin(rad) * (r - 10)
            d.line([(cx, cy), (ex, ey)], fill=WOOD_D, width=14)
            nx, ny = cx + math.cos(rad) * (r * 0.58), cy + math.sin(rad) * (r * 0.58)
            d.line([(nx, ny), (ex, ey)], fill=CREAM, width=22)
            d.line([(nx, ny), (ex, ey)], fill=INK, width=2)
        d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=GOLD, outline=INK, width=6)
        # gears on the right wall
        for gx, gy, gr in ((1620, 320, 108), (1450, 470, 74)):
            pts = []
            for i in range(12):
                a = i * math.pi / 6
                rad = gr if i % 2 == 0 else gr * 0.82
                pts.append((gx + math.cos(a) * rad, gy + math.sin(a) * rad))
            d.polygon(pts, fill=WOOD, outline=INK)
            d.ellipse([gx - gr * 0.3, gy - gr * 0.3, gx + gr * 0.3, gy + gr * 0.3], fill=WOOD_D, outline=INK, width=5)
        # flour dust on the floor
        d.ellipse([980, 900, 1420, 1020], fill=(228, 208, 168))
        if festive == 'christmas':
            for gx in range(220, 1750, 280):
                d.ellipse([gx - 24, 130, gx + 24, 180], fill=(92, 150, 82), outline=INK, width=4)
        if festive == 'halloween':
            for gx in range(250, 1700, 330):
                d.pieslice([gx - 24, 130, gx + 24, 176], 0, 180, fill=(90, 56, 34), outline=INK, width=3)
        bg.save(os.path.join(OUT, room, f'bg-{theme}.webp'), 'WEBP', quality=84, method=6)

    def grindstone():
        im = Image.new('RGBA', (320, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        rr(d, [54, 196, 266, 276], 14, WOOD, INK, 7)
        for x in (80, 216):
            rr(d, [x, 230, x + 28, 292], 8, WOOD_D, INK, 5)
        d.ellipse([32, 62, 288, 222], fill=(168, 168, 174), outline=INK, width=8)
        d.ellipse([86, 92, 234, 196], fill=(198, 198, 204), outline=INK2, width=4)
        d.ellipse([138, 120, 182, 164], fill=WOOD_D, outline=INK, width=5)
        d.line([(44, 120), (96, 110)], fill=(230, 230, 234), width=5)
        return im
    grindstone().save(os.path.join(OUT, room, 'grindstone.webp'), 'WEBP', quality=86)

    def hearth():
        im = Image.new('RGBA', (300, 360), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        rr(d, [24, 70, 276, 350], 18, (154, 122, 92), INK, 8)
        d.pieslice([54, 160, 246, 330], 180, 360, fill=(34, 24, 20), outline=INK, width=6)
        d.rounded_rectangle([24, 70, 276, 104], radius=10, fill=WOOD_D, outline=INK, width=6)
        d.line([(60, 110), (60, 330)], fill=(196, 166, 132), width=4)
        return im
    hearth().save(os.path.join(OUT, room, 'hearth.webp'), 'WEBP', quality=86)

    def stool():
        im = Image.new('RGBA', (240, 210), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        rr(d, [26, 116, 214, 156], 14, WOOD_L, INK, 7)
        for x in (54, 162):
            rr(d, [x, 150, x + 28, 204], 8, WOOD_D, INK, 5)
        d.ellipse([92, 34, 150, 92], fill=CREAM, outline=INK, width=5)
        return im
    stool().save(os.path.join(OUT, room, 'stool.webp'), 'WEBP', quality=86)

    # reuse the bakery's charming sacks and crates for the mill
    for f in ('sacks.webp', 'crates.webp', 'barrel.webp'):
        src = os.path.join(BAKERY, f)
        if os.path.exists(src):
            shutil.copyfile(src, os.path.join(OUT, room, f))

    manifest = {
        'id': 'windmill', 'title': 'The windmill', 'games': ['estimate-it', 'coding-race'],
        'bg': {'day': 'bg-day.webp', 'halloween': 'bg-halloween.webp', 'christmas': 'bg-christmas.webp'},
        'clips': {
            'fire': {'src': 'fire-strip.webp', 'frames': 4, 'w': 181.5, 'h': 165, 'fps': 9, 'glow': 'rgb(255 150 40 / 0.8)'},
            'steam': {'src': 'steam-strip.webp', 'frames': 4, 'w': 175, 'h': 165, 'fps': 5.7, 'rise': {'px': 26, 'seconds': 2.8}},
        },
        'board': {'width': 0.58, 'top': 0.04, 'hang': [0.206, 0.79], 'slate': [0.075, 0.155, 0.85, 0.735], 'tray': False},
        'floorY': 0.06,
        'wall': [
            {'kind': 'sway', 'src': 'lantern.webp', 'x': 0.12, 'y': 0.15, 'w': 0.036, 'glow': True},
            {'kind': 'sway', 'src': 'lantern.webp', 'x': 0.86, 'y': 0.08, 'w': 0.03, 'glow': True, 'delay': -3},
            {'kind': 'beam', 'x': 0.58, 'y': 0.23, 'w': 0.35, 'h': 0.62, 'from': 'right'},
            {'kind': 'dust', 'x': 0.66, 'y': 0.4, 'w': 0.2},
        ],
        'stations': [
            {'id': 'oven', 'x': 130, 'reach': 90, 'label': 'stoke the mill hearth', 'kind': 'fire'},
            {'id': 'bell', 'x': 785, 'reach': 90, 'label': 'ring the mill bell', 'kind': 'bell'},
        ],
        'floor': [
            {'id': 'hearth', 'x': 20, 'w': 190, 'base': True, 'parts': [
                {'kind': 'img', 'src': 'hearth.webp', 'x': 0, 'y': 0, 'w': 100},
                {'kind': 'glow', 'station': 'oven', 'x': 20, 'y': 52, 'w': 60},
                {'kind': 'clip', 'x': 32, 'y': 62, 'w': 36, 'clip': 'fire'},
                {'kind': 'smoke', 'x': 46, 'y': -2, 'w': 16},
            ]},
            {'id': 'sacks', 'x': 0, 'w': 86, 'base': True, 'parts': [{'kind': 'img', 'src': 'sacks.webp', 'x': 0, 'y': 0, 'w': 100}]},
            {'id': 'crates-left', 'x': 228, 'w': 110, 'base': True, 'flip': True, 'parts': [{'kind': 'img', 'src': 'crates.webp', 'x': 0, 'y': 0, 'w': 100}], 'platforms': [{'x': 3, 'w': 62, 'y': 76, 'top': 84}, {'x': 60, 'w': 40, 'y': 50, 'top': 55}]},
            {'id': 'grindstone', 'x': 390, 'w': 180, 'base': True, 'parts': [{'kind': 'img', 'src': 'grindstone.webp', 'x': 0, 'y': 0, 'w': 100}], 'platforms': [{'x': 12, 'w': 76, 'y': 32, 'top': 96}]},
            {'id': 'barrel', 'x': 590, 'w': 80, 'base': True, 'parts': [{'kind': 'img', 'src': 'barrel.webp', 'x': 0, 'y': 0, 'w': 100}]},
            {'id': 'stool', 'x': 700, 'w': 115, 'base': True, 'parts': [{'kind': 'img', 'src': 'stool.webp', 'x': 0, 'y': 0, 'w': 100}], 'platforms': [{'x': 8, 'w': 84, 'y': 30, 'top': 74}]},
            {'id': 'bell-post', 'x': 800, 'w': 70, 'base': True, 'parts': [
                {'kind': 'bell', 'station': 'bell', 'src': 'bell.webp', 'ring': 'bell-ring.webp', 'x': 22, 'y': 18, 'w': 56},
            ]},
            {'id': 'crates-right', 'x': 890, 'w': 105, 'base': True, 'parts': [{'kind': 'img', 'src': 'crates.webp', 'x': 0, 'y': 0, 'w': 100}], 'platforms': [{'x': 3, 'w': 62, 'y': 76, 'top': 84}, {'x': 60, 'w': 40, 'y': 50, 'top': 55}]},
        ],
        'stage': {'w': 1920, 'h': 1080},
    }
    import json
    json.dump(manifest, open(os.path.join(OUT, room, 'room.json'), 'w'), indent=2)


if __name__ == '__main__':
    library()
    windmill()
    print('wrote library and windmill rooms')
