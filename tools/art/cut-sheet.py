import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
sheets = {'b': '/mnt/user-data/uploads/8372b3fd-image.png', 'c': '/mnt/user-data/uploads/f7fce86d-image.png', 'n': '/mnt/user-data/uploads/4694b53f-image.png'}
dil = {'b': 18, 'c': 10, 'n': 6}
for k, p in sheets.items():
    im = Image.open(p).convert('RGBA'); a = np.array(im)[:, :, 3]
    lab, n = ndimage.label(ndimage.binary_dilation(a > 30, iterations=dil[k]))
    objs = ndimage.find_objects(lab)
    boxes = []
    for i, sl in enumerate(objs):
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start
        if h * w < 2500: continue
        boxes.append((sl[0].start, sl[1].start, sl[0].stop, sl[1].stop, i + 1))
    # reading order: rows by y center bands
    boxes.sort(key=lambda b: ((b[0] + b[2]) // 2 // 250, b[1]))
    sheet = Image.new('RGBA', im.size, (255, 255, 255, 255)); sheet.alpha_composite(im)
    d = ImageDraw.Draw(sheet)
    for j, (y0, x0, y1, x1, li) in enumerate(boxes):
        mask = (lab[y0:y1, x0:x1] == li)
        crop = np.array(im)[y0:y1, x0:x1].copy(); crop[:, :, 3] = crop[:, :, 3] * mask
        Image.fromarray(crop).save(f'raw/{k}{j:02d}.png')
        d.rectangle([x0, y0, x1, y1], outline=(255, 0, 0, 255), width=3); d.text((x0 + 4, y0 + 4), f'{k}{j:02d}', fill=(255, 0, 0, 255), font_size=40)
    sheet.convert('RGB').resize((im.width // 2, im.height // 2)).save(f'index-{k}.jpg')
    print(k, len(boxes))
