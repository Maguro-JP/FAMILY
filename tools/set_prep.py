"""Cuts sheets of illustrations (furniture, buildings, trees, meals) into single pieces for the scene."""
import os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter, ImageOps

# usage: npm run set -- <folder of the sheets> [output folder]
if len(sys.argv) < 2: sys.exit("usage: npm run set -- <folder of the sheets> [output folder]")
RAW = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'src', 'ui', 'pixel', 'set')
SHARP = 7  # picture pixels to one scene pixel
WIDEST = 63  # one place in town has 64 scene pixels; a broader building is made smaller until it fits
# sheet: (columns, names from the top left, each with its height in scene pixels). Every sheet has two rows and a clear background.
SHEETS = {
 'living': (4, 'sofa:30 low-table:18 tv:36 bookshelf:39 chest:33 floor-lamp:42 plant:28 aquarium:34'),
 'bedroom': (4, 'bed:30 wardrobe:39 nightstand:25 dresser:33 basket:17 desk:33 pc-desk:32 armchair:27'),
 'kitchen': (4, 'stove:30 sink:30 fridge:39 cupboard:39 dining-table:31 chair:24 hood:17 microwave:34'),
 'japanese': (4, 'futon:18 floor-chair:21 tea-table:19 paper-lamp:36 tansu:36 kotatsu:29 scroll:34 bonsai:28'),
 'openings': (4, 'front-door:38 front-door-open:38 door:38 door-open:38 window:31 shoji-window:29 gate:22 gate-open:22'),
 'wall': (4, 'photos:15 clock:14 seascape:15 garland:10 pans:19 wall-shelf:18 pendant:17 drawing:14'),
 'season': (4, 'toy-box:20 teddy:19 blocks:18 backpack:16 fan:30 leaves:33 pool:35 heater:25'),
 'garden': (4, 'snowball:21 snowman-plain:29 snowman:35 doghouse:27 laundry:42 washing-line:42 planter:21 vegetables:28'),
 'trees': (4, 'tree-spring:66 tree-summer:66 tree-autumn:66 tree-winter:66 sapling-spring:54 sapling-summer:54 sapling-autumn:54 sapling-winter:54'),
 'food': (4, 'breakfast:9 salmon:9 rice-balls:9 curry:8 hot-pot:14 cake:14 flowers:16 fruit:12'),
 'street': (4, 'hatchback:18 camper:20 roadster:16 truck:20 street-lamp:40 bench:15 post-box:22 vending:26'),
 'city': (3, 'city-school:50 city-office:58 city-shop:42 city-home:52 city-away:46 city-park:36'),
 'suburb': (3, 'suburb-school:42 suburb-office:38 suburb-shop:38 suburb-home:50 suburb-away:42 suburb-park:36'),
 'downtown': (3, 'downtown-school:52 downtown-office:50 downtown-shop:46 downtown-home:50 downtown-away:44 downtown-park:28'),
 'seaside': (3, 'seaside-school:46 seaside-office:54 seaside-shop:40 seaside-home:48 seaside-away:42 seaside-park:46'),
 'village': (3, 'village-school:50 village-office:44 village-shop:38 village-home:50 village-away:42 village-park:40'),
}
MIRRORED = {'hatchback', 'camper', 'roadster', 'truck'}  # drawn facing left; the scene wants them facing right
KEYED = {'window', 'shoji-window'}  # the pure green behind the frame becomes clear, for the view outside
TOWN = ('city', 'suburb', 'downtown', 'seaside', 'village')
LIT = ('-school', '-office', '-shop', '-home', '-away')  # buildings whose windows light up in the evening

def without_green(px):
    """Pure green becomes clear, and what is left of it along the frame turns grey."""
    r, g, b = (px[..., i].astype(int) for i in range(3))
    spill = np.clip(g - np.maximum(r, b), 0, 255)
    px[..., 3] = np.minimum(px[..., 3], np.clip(255 - (spill - 24) * 3, 0, 255))
    px[..., 1] = np.minimum(g, np.maximum(r, b))
    return px

def parts(mask):
    """Numbers the connected parts of a mask, from 1."""
    h, w = mask.shape
    label = np.zeros((h, w), np.int32)
    count = 0
    for y, x in zip(*np.nonzero(mask)):
        if label[y, x]: continue
        count += 1
        stack = [(y, x)]
        label[y, x] = count
        while stack:
            cy, cx = stack.pop()
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not label[ny, nx]:
                    label[ny, nx] = count
                    stack.append((ny, nx))
    return label, count

def lit(im):
    """Only the windows with a light on: two panes in three, in warm light, with a little of it spilling out."""
    px = np.array(im).astype(int)
    r, g, b, a = (px[..., i] for i in range(4))
    glass = (a > 200) & (b > 185) & (b - r > 38) & (g > r + 14) & (b - g > 8) & (r + g + b > 470)
    label, count = parts(glass)
    sizes = np.bincount(label.ravel(), minlength=count + 1)
    on = np.array([i > 0 and sizes[i] > 24 and (i * 7) % 3 != 0 for i in range(count + 1)])
    chosen = on[label]
    bright = np.clip((r + g + b - 470) / 260, 0, 1)[..., None]
    out = np.zeros(px.shape, np.uint8)
    out[..., :3] = np.array([255, 196, 92]) + np.array([0, 44, 98]) * bright
    out[..., 3] = chosen * 255
    panes = Image.fromarray(out, 'RGBA')
    halo = Image.new('RGBA', im.size, (255, 206, 120, 0))
    halo.putalpha(panes.getchannel('A').filter(ImageFilter.GaussianBlur(5)).point(lambda v: v * 0.5))
    halo.alpha_composite(panes)
    return halo

def cut(sheet):
    """Writes every piece of one sheet."""
    cols, names = SHEETS[sheet]
    path = f'{RAW}/{sheet}.png'
    if not os.path.exists(path): return f'{path} is missing'
    im = Image.open(path).convert('RGBA')
    px = np.array(im)
    small = np.array(im.getchannel('A').resize((im.width // 4, im.height // 4), Image.BOX)) > 40
    label, count = parts(small)
    pieces = [n.split(':') for n in names.split()]
    cells = [[] for _ in pieces]
    for i in range(1, count + 1):
        ys, xs = np.nonzero(label == i)
        if len(ys) < 12: continue
        cells[int(ys.mean() * 2 / small.shape[0]) * cols + int(xs.mean() * cols / small.shape[1])].append(i)
    for (name, tall), own in zip(pieces, cells):
        if not own: return f'{sheet}: no picture where {name} should be'
        mine = Image.fromarray((np.isin(label, own) * 255).astype(np.uint8)).resize(im.size, Image.NEAREST).filter(ImageFilter.MaxFilter(9))
        art = px.copy()
        art[np.array(mine) == 0] = 0
        if name in KEYED: art = without_green(art)
        piece = Image.fromarray(art, 'RGBA')
        piece = piece.crop(piece.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
        if name in MIRRORED: piece = ImageOps.mirror(piece)
        h = min(piece.height, int(tall) * SHARP)
        w = round(piece.width * h / piece.height)
        if sheet in TOWN and w > WIDEST * SHARP: w, h = WIDEST * SHARP, round(h * WIDEST * SHARP / w)
        lights = lit(piece).resize((w, h), Image.LANCZOS) if name.endswith(LIT) else None
        # scaled with the colours weighted by their cover, so nothing bleeds in from the clear background
        piece = piece.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
        piece.save(f'{OUT}/{name}.webp', quality=88, alpha_quality=95, method=6)
        if lights: lights.save(f'{OUT}/{name}.lit.webp', quality=70, method=6)
    return ''

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with Pool() as pool: wrong = [said for said in pool.imap_unordered(cut, SHEETS) if said]
    if wrong: sys.exit('\n'.join(wrong))
    made = [os.path.join(OUT, f) for f in os.listdir(OUT)]
    print(f'{len(made)} files, {sum(map(os.path.getsize, made)) // 1024} KB')
