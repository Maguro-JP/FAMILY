"""Cuts the white background from the generated illustrations and marks hair and main clothes for recolouring."""
import json, os, sys
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
# usage: npm run cast -- <folder of the generated PNGs> [output folder]
if len(sys.argv) < 2: sys.exit("usage: npm run cast -- <folder of the generated PNGs> [output folder]")
RAW = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'src', 'ui', 'pixel', 'cast')
# name: (stage, sex, hair style it suits, recolour hair?)
CAST = {
 'father': ('adult','male','short',1), 'man-spiky': ('adult','male','spiky',1), 'man-glasses': ('adult','male','short',1), 'man-polo': ('adult','male','short',0),
 'mother': ('adult','female','long',1), 'woman-long': ('adult','female','long',1), 'woman-bun': ('adult','female','bun',1), 'woman-bob': ('adult','female','bob',1),
 'boy': ('child','male','spiky',1), 'boy-polo': ('child','male','short',0), 'girl': ('child','female','bob',1), 'girl-pigtails': ('child','female','long',1),
 'teen-boy': ('teen','male','spiky',1), 'teen-boy-track': ('teen','male','short',1), 'teen-girl': ('teen','female','long',1), 'teen-girl-bob': ('teen','female','bob',1),
 'grandfather': ('senior','male','short',0), 'grandfather-samue': ('senior','male','short',0), 'grandmother': ('senior','female','bun',0), 'grandmother-vest': ('senior','female','bob',0),
 'baby': ('baby','male','short',1),
}
# name: (stage, where the fur is, as parts of width and height). The red mask is the fur, the green one the collar.
ANIMALS = {'dog': ('dog', (0.42, 0.6)), 'cat': ('cat', (0.42, 0.62)), 'dog-asleep': ('dog-asleep', (0.35, 0.3)), 'cat-asleep': ('cat-asleep', (0.25, 0.4)), 'robot': ('robot', None)}
# White that hair or legs close in, out of reach from the edge: a point inside each gap, in the finished picture.
GAPS = {
 'girl-pigtails': [(108, 126), (55, 130), (18, 76), (142, 75), (8, 142), (159, 146)],
 'teen-girl': [(86, 128), (96, 140), (130, 142), (133, 155), (108, 160)],
 'mother': [(8, 80), (4, 125), (149, 95)], 'teen-girl-bob': [(6, 85), (137, 90)], 'woman-bob': [(5, 85), (152, 90)], 'girl': [(13, 80), (153, 90)],
 'woman-long': [(61, 355), (4, 145), (119, 145), (117, 155)],
}
def open_gaps(im, points):
    px = np.array(im); h, w = px.shape[:2]
    white = (px[..., :3].min(axis=2) >= 236) & (px[..., 3] > 0)
    gap = np.zeros((h, w), bool)
    for x, y in points:
        near = [(ny, nx) for ny in range(y - 4, y + 5) for nx in range(x - 4, x + 5) if 0 <= ny < h and 0 <= nx < w and white[ny, nx]]
        q = deque(near)
        while q:
            cy, cx = q.popleft()
            if not (0 <= cy < h and 0 <= cx < w) or gap[cy, cx] or not white[cy, cx]: continue
            gap[cy, cx] = True
            q.extend(((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)))
    wide = Image.fromarray((gap * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(ImageChops.darker(im.getchannel('A'), ImageChops.invert(wide)))
    return im
def cut(name):
    raw = Image.open(f'{RAW}/{name}.png').convert('RGBA')
    im = Image.new('RGBA', raw.size, 'white'); im.alpha_composite(raw); im = im.convert('RGB')
    r, g, b = im.split()
    white = ImageChops.darker(ImageChops.darker(r, g), b).point(lambda v: 255 if v >= 236 else 0)
    w, h = im.size
    pad = Image.new('L', (w + 2, h + 2), 255); pad.paste(white, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    bg = pad.crop((1, 1, w + 1, h + 1)).point(lambda v: 255 if v == 128 else 0)
    alpha = ImageChops.invert(bg).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = im.convert('RGBA'); rgba.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box: sys.exit(f'{name}.png: nothing is left once the white background is cut away')
    rgba = rgba.crop(box)
    H = 250 if name == 'baby' or name in ANIMALS else 380
    return open_gaps(rgba.resize((round(rgba.width * H / rgba.height), H), Image.LANCZOS), GAPS.get(name, []))
def grow(px, alpha, seeds, tol):
    h, w = alpha.shape
    pts = [(y, x) for y, x in seeds if 0 <= y < h and 0 <= x < w and alpha[y, x] > 200]
    if not pts: return np.zeros((h, w), bool), np.array([128, 128, 128])
    ref = np.median(np.array([px[y, x] for y, x in pts]), axis=0)
    pts = [(y, x) for y, x in pts if np.abs(px[y, x] - ref).sum() < tol * 1.5]
    seen = np.zeros((h, w), bool); q = deque(pts)
    for y, x in pts: seen[y, x] = True
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and alpha[ny, nx] > 120:
                d = px[ny, nx] - ref
                # shading keeps the hue: allow a wide range of brightness, a narrow range of colour
                light = d.mean(); chroma = np.abs(d - light).sum()
                if chroma < tol and abs(light) < tol * 1.7:
                    seen[ny, nx] = True; q.append((ny, nx))
    return seen, ref
def shift(m, dy, dx):
    o = np.zeros_like(m); h, w = m.shape
    o[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = m[max(-dy, 0):h + min(-dy, 0), max(-dx, 0):w + min(-dx, 0)]
    return o
def opened(m, n=2):
    e = m.copy()
    for _ in range(n): e = e & shift(e, 1, 0) & shift(e, -1, 0) & shift(e, 0, 1) & shift(e, 0, -1)
    d = e.copy()
    for _ in range(n + 1): d = d | shift(d, 1, 0) | shift(d, -1, 0) | shift(d, 0, 1) | shift(d, 0, -1)
    return d & m
info = {}
files = {}  # written together at the end, so a stop halfway leaves the old set whole
os.makedirs(OUT, exist_ok=True)
for name, (stage, sex, style, tint) in CAST.items():
    im = cut(name); a = np.array(im).astype(float); px, alpha = a[..., :3], a[..., 3]
    h, w = alpha.shape; cx = w // 2
    hair = np.zeros((h, w), bool); href = np.array([0, 0, 0])
    if tint:
        rows = range(int(h * 0.035), int(h * 0.075)) if name != 'baby' else range(int(h * 0.09), int(h * 0.14))
        hair, href = grow(px, alpha, [(y, x) for y in rows for x in range(int(cx - w * 0.16), int(cx + w * 0.16))], 46)
        hair = opened(hair)
        if hair.sum() > h * w * 0.33: hair[:] = False  # grew over the whole figure: leave the hair as drawn
    ty = int(h * (0.72 if name == 'baby' else 0.585))
    cloth, cref = grow(px, alpha, [(y, x) for y in range(ty - 4, ty + 5) for o in (-0.16, 0.16) for x in range(int(cx + w * o) - 3, int(cx + w * o) + 4)], 40)
    cloth = opened(cloth, 1)
    for _ in range(3): cloth = cloth | shift(cloth, 1, 0) | shift(cloth, -1, 0) | shift(cloth, 0, 1) | shift(cloth, 0, -1)  # close the speckles of knit and print
    for _ in range(3): cloth = cloth & shift(cloth, 1, 0) & shift(cloth, -1, 0) & shift(cloth, 0, 1) & shift(cloth, 0, -1)
    cloth = cloth & ~hair & (alpha > 120)
    if cloth.sum() > h * w * 0.4: cloth[:] = False
    mask = np.zeros((h, w, 3), np.uint8); mask[..., 0] = hair * 255; mask[..., 1] = cloth * 255
    files[f'{name}.mask.png'] = Image.fromarray(mask).filter(ImageFilter.GaussianBlur(0.6))
    files[f'{name}.png'] = im
    info[name] = {'stage': stage, 'sex': sex, 'style': style, 'hair': [int(v) for v in href] if hair.any() else None, 'cloth': [int(v) for v in cref] if cloth.any() else None}
    print(name, im.size, 'hair', int(hair.sum()), 'cloth', int(cloth.sum()))
for name, (stage, spot) in ANIMALS.items():
    im = cut(name); a = np.array(im).astype(float); px, alpha = a[..., :3], a[..., 3]
    h, w = alpha.shape
    fur = np.zeros((h, w), bool); collar = np.zeros((h, w), bool); fref = cref = np.array([0, 0, 0])
    if spot:
        fur, fref = grow(px, alpha, [(int(h * spot[1]) + y, int(w * spot[0]) + x) for y in range(-6, 7) for x in range(-6, 7)], 46)
        # every patch of the same colour is fur too: ears and legs are cut off from the body by the line art
        d = px - fref; light = d.mean(axis=2)
        fur |= (np.abs(d - light[..., None]).sum(axis=2) < 40) & (np.abs(light) < 70) & (alpha > 120)
        fur = opened(fur & (light < 26))  # the pale muzzle, belly and paws keep their own colour
        r, g, b = px[..., 0], px[..., 1], px[..., 2]
        if name == 'dog': collar = (b > r + 40) & (alpha > 120)
        if name == 'cat': collar = (r > g + 90) & (r > b + 90) & (alpha > 120)
        collar = opened(collar, 1); fur &= ~collar
        if collar.any(): cref = np.median(px[collar], axis=0)
    mask = np.zeros((h, w, 3), np.uint8); mask[..., 0] = fur * 255; mask[..., 1] = collar * 255
    files[f'{name}.mask.png'] = Image.fromarray(mask).filter(ImageFilter.GaussianBlur(0.6))
    files[f'{name}.png'] = im
    info[name] = {'stage': stage, 'sex': 'male', 'style': '', 'hair': [int(v) for v in fref] if fur.any() else None, 'cloth': [int(v) for v in cref] if collar.any() else None}
    print(name, im.size, 'fur', int(fur.sum()), 'collar', int(collar.sum()))
for file, image in files.items(): image.save(f'{OUT}/{file}', optimize=True)
# The list appears whole or not at all, even if this stops halfway.
with open(f'{OUT}/cast.json.new', 'w') as f: json.dump(info, f, indent=1)
os.replace(f'{OUT}/cast.json.new', f'{OUT}/cast.json')
