"""Cut the 4x4 character animation sheets into paper cut-out sprite sheets.

Usage: python3 tools/cut_characters.py
Reads assets/icon-sources/char-<name>.png (16 cards with thick rounded frames, read left to right,
top to bottom) and writes assets/characters/<name>.png: the same 16 frames on a 4x4 grid, each a
white paper card that follows the drawing, with a soft grey cut edge (like the plants).
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets/icon-sources')
OUT = os.path.join(ROOT, 'assets/characters')
FH = 320      # frame height in the output sheet
INSET = 14    # how far inside each card frame to cut
PAD = 26      # room around the drawing for the paper border


def grow(m, r):
    yy, xx = np.ogrid[-r:r + 1, -r:r + 1]
    return ndimage.binary_dilation(m, structure=(xx * xx + yy * yy) <= r * r)


def cut(name):
    a = np.asarray(Image.open(os.path.join(SRC, f'char-{name}.png')).convert('L')).astype(np.float32)
    lab, _ = ndimage.label(a < 110)
    cards = []
    for i, s in enumerate(ndimage.find_objects(lab)):
        if s[0].stop - s[0].start > 540 and s[1].stop - s[1].start > 340:
            cards.append((s[0].start, s[1].start, s[0].stop, s[1].stop))
            sub = a[s]
            sub[ndimage.binary_dilation(lab[s] == i + 1, iterations=5)] = 255  # wipe the frame
    cards.sort(key=lambda c: (round(c[0] / 300), c[1]))
    assert len(cards) == 16, (name, len(cards))
    H = min(c[2] - c[0] for c in cards) - 2 * INSET
    W = min(c[3] - c[1] for c in cards) - 2 * INSET
    frames = []
    for (y0, x0, y1, x1) in cards:
        cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
        frames.append(a[cy - H // 2:cy - H // 2 + H, cx - W // 2:cx - W // 2 + W])
    # one box for all frames, so the animation stays in place
    ink = np.zeros((H, W), bool)
    for fr in frames:
        ink |= fr < 160
    ys, xs = np.where(ink)
    by0, bx0 = max(0, ys.min() - PAD), max(0, xs.min() - PAD)
    by1, bx1 = min(H, ys.max() + 1 + PAD), min(W, xs.max() + 1 + PAD)
    out = []
    for fr in frames:
        g = fr[by0:by1, bx0:bx1]
        lab2, _ = ndimage.label(g >= 200)
        border = set(np.unique(np.concatenate([lab2[0], lab2[-1], lab2[:, 0], lab2[:, -1]]))) - {0}
        shape = ~np.isin(lab2, list(border))
        card = ndimage.binary_fill_holes(grow(shape, 9))
        edge = grow(card, 3)
        rgba = np.zeros(g.shape + (4,), np.float32)
        rgba[edge] = [205, 205, 205, 255]
        rgba[card] = [255, 255, 255, 255]
        ink_a = np.clip((235 - g) / 180, 0, 1)
        ink_a[~card] = 0
        rgba[..., :3] = rgba[..., :3] * (1 - ink_a[..., None]) + np.array([43, 43, 43]) * ink_a[..., None]
        out.append(rgba)
    h, w = out[0].shape[:2]
    fw = int(round(w * FH / h))
    sheet = Image.new('RGBA', (fw * 4, FH * 4), (0, 0, 0, 0))
    for i, rgba in enumerate(out):
        im = Image.fromarray(rgba.astype(np.uint8), 'RGBA').resize((fw, FH), Image.LANCZOS)
        sheet.paste(im, ((i % 4) * fw, (i // 4) * FH))
    sheet = sheet.quantize(colors=48, method=Image.FASTOCTREE, dither=Image.NONE)
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    print(name, sheet.size, 'frame', fw, FH)


if __name__ == '__main__':
    for n in ('ginger', 'lax', 'rust'):
        cut(n)
