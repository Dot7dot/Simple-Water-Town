"""Rebuild the plant icons in assets/plants/ with one uniform line width.

The icons come from four source sheets (assets/icon-sources/sheet1-4.png) whose lines are
not equally thick, and scaling each icon to fill its square made the difference bigger. This tool
cuts every icon out of its sheet, reduces its lines to a 1-pixel centre line (skeleton) and draws
that centre line again with the same round pen for every icon.

    pip install scikit-image pillow numpy
    python3 tools/normalize_icons.py            # rewrites assets/plants/*.png
    python3 tools/normalize_icons.py --width 8  # line width in px at 128x128 (default 7.5)

To add an icon: put it in a sheet (or a new one), add its box to BOXES and its plant id to ICONS.
"""
import argparse
import os

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.morphology import remove_small_objects, skeletonize

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEETS = [os.path.join(ROOT, 'assets', 'icon-sources', f'sheet{i}.png') for i in (1, 2, 3, 4)]
OUT = os.path.join(ROOT, 'assets', 'plants')

# inner edges of the rounded frames in each 1254x1254 sheet: (x0, x1) per column, (y0, y1) per row
BOXES = [
    ([(47, 306), (347, 606), (648, 906), (947, 1207)], [(50, 317), (358, 616), (654, 909), (948, 1213)]),
    ([(63, 320), (356, 610), (645, 897), (935, 1190)], [(69, 327), (366, 614), (653, 907), (945, 1198)]),
    ([(63, 320), (358, 608), (646, 896), (936, 1191)], [(70, 327), (367, 614), (654, 905), (945, 1198)]),
    ([(64, 320), (360, 606), (648, 895), (938, 1190)], [(72, 326), (369, 613), (656, 903), (947, 1196)]),
]

# plant id -> (sheet 1-4, icon 1-16 counted left to right, top to bottom)
ICONS = {
    '_sprout': (1, 5),
    'duckweed': (3, 12), 'waterlily': (3, 7), 'lotus': (2, 7), 'fern': (2, 8), 'reed': (3, 9), 'mushroom': (1, 14),
    'willow': (1, 10), 'clover': (2, 2), 'dandelion': (2, 15), 'pine': (2, 13), 'berry': (1, 11), 'tulip': (2, 4),
    'sunflower': (1, 4), 'sakura': (3, 15), 'cactus': (2, 11), 'barrel': (1, 3), 'aloe': (2, 6), 'succulent': (1, 7),
    'palm': (1, 12), 'giantlily': (3, 8), 'hyacinth': (2, 16), 'treefern': (3, 16), 'banana': (1, 1),
    'monstera': (1, 15), 'bromeliad': (3, 6), 'agave': (3, 5), 'crinoid': (1, 6), 'kelp': (3, 11),
    'seafan': (3, 14), 'staghorn': (3, 10),
    'iris': (4, 1), 'apple': (4, 2), 'oak': (4, 3), 'heliconia': (4, 4),
    'maize': (4, 5), 'cacao': (4, 6), 'ceiba': (4, 7), 'tubeworm': (4, 8),
    'braincoral': (4, 9), 'anemone': (4, 10), 'sponge': (4, 11), 'clam': (4, 12),
    'tablecoral': (4, 13), 'seagrass': (4, 14),
}
# Icons with small solid parts (a flower's centre dot): those parts are kept filled,
# everything else becomes a line of the common width.
SOLID = {'sakura'}
# Icons that are mostly filled shapes (leaflets): their outline is moved in or out evenly so the
# lines get the common width while the filled leaflets stay whole.
OFFSET = {'treefern', 'staghorn', 'dandelion', 'apple', 'maize', 'oak', 'ceiba', 'heliconia'}

INSETS = [24, 24, 24, 11]  # the fourth sheet has larger drawings
WORK = 512      # drawing size; the result is scaled down to SIZE for smooth edges
SIZE = 128


def cut(sheet, box_index, sheet_index):
    cols, rows = BOXES[sheet_index]
    inset = INSETS[sheet_index]
    r, c = divmod(box_index - 1, 4)
    (x0, x1), (y0, y1) = cols[c], rows[r]
    gray = np.asarray(sheet.crop((x0 + inset, y0 + inset, x1 - inset, y1 - inset)).convert('L'))
    ink = gray < 140
    return remove_small_objects(ink, max_size=30)


NEIGHBOURS = np.array([[1, 1, 1], [1, 0, 1], [1, 1, 1]])


def prune(skel, length, regrow):
    """Remove side branches shorter than `length` px; real line ends grow back `regrow` px
    (a little less than was cut, so the tiny fork a thick line end leaves is not grown back)."""
    count = lambda s: ndimage.convolve(s.astype(np.uint8), NEIGHBOURS, mode='constant')
    pruned = skel.copy()
    for _ in range(length):                      # eat every branch end `length` steps back
        ends = pruned & (count(pruned) <= 1)
        if not ends.any():
            break
        pruned &= ~ends
    grown = pruned.copy()                        # then let the surviving line ends grow back
    tips = pruned & (count(pruned) <= 1)
    for _ in range(regrow):
        tips = ndimage.binary_dilation(tips, structure=np.ones((3, 3))) & skel & ~grown
        if not tips.any():
            break
        grown |= tips
    return grown


def line_half_width(inks):
    """The sheet's usual half line width (source px): median distance to the edge along the centre lines."""
    vals = []
    for ink in inks:
        skel = skeletonize(ink, method='lee') > 0
        vals.append(ndimage.distance_transform_edt(ink)[skel])
    return float(np.median(np.concatenate(vals)))


def normalize(ink, radius, sheet_half, mode='line'):
    """Fit the drawing into the working square, then redraw its centre line with a round pen."""
    ys, xs = np.nonzero(ink)
    ink = ink[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = ink.shape
    room = WORK - 2 * (radius + 10)
    scale = room / max(h, w)
    nh, nw = max(1, round(h * scale)), max(1, round(w * scale))
    big = Image.fromarray((ink * 255).astype(np.uint8)).resize((nw, nh), Image.LANCZOS)
    canvas = np.zeros((WORK, WORK), bool)
    oy, ox = (WORK - nh) // 2, (WORK - nw) // 2
    canvas[oy:oy + nh, ox:ox + nw] = np.asarray(big) > 127
    half = sheet_half * scale                               # the sheet's normal half line width, here
    if mode == 'offset':
        delta = radius - half
        shape = (ndimage.distance_transform_edt(~canvas) <= delta) if delta >= 0 else (ndimage.distance_transform_edt(canvas) > -delta)
        return finish(shape.astype(float))
    thick = ndimage.distance_transform_edt(canvas)          # half width at every ink pixel
    full = skeletonize(canvas, method='lee') > 0
    # parts drawn solid rather than as a line (flower centres, filled leaflets) stay solid
    solid = full & (thick > half * 1.35) if mode == 'solid' else np.zeros_like(full)
    if solid.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~full, return_indices=True)
        blob = ndimage.binary_opening(canvas & solid[iy, ix], iterations=2)
    else:
        blob = np.zeros_like(canvas)
    lines = prune(full, int(half * 1.6), int(half * 0.8))                    # drop the little knobs left at corners
    lines = skeletonize(lines) > 0                          # and the small clumps at line ends
    dist = ndimage.distance_transform_edt(~lines)
    return finish(np.maximum(np.clip(radius + 0.5 - dist, 0, 1), blob.astype(float)))


def finish(alpha):
    small = Image.fromarray((alpha * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS)
    icon = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    icon.putalpha(small)
    return icon


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--width', type=float, default=7.5, help='line width in px at 128x128')
    ap.add_argument('--out', default=OUT)
    args = ap.parse_args()
    radius = args.width * (WORK / SIZE) / 2
    sheets = [Image.open(p) for p in SHEETS]
    halves = [line_half_width([cut(sh, b, i) for b in range(1, 17)]) for i, sh in enumerate(sheets)]
    os.makedirs(args.out, exist_ok=True)
    for name, (si, bi) in ICONS.items():
        icon = normalize(cut(sheets[si - 1], bi, si - 1), radius, halves[si - 1], 'solid' if name in SOLID else 'offset' if name in OFFSET else 'line')
        icon.save(os.path.join(args.out, f'{name}.png'))
    print(f'{len(ICONS)} icons written to {args.out} with {args.width}px lines')


if __name__ == '__main__':
    main()
