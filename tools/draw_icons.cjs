// Draws the line icons for plants that have no hand-made sheet (the garden plants added later).
// Each icon is built from simple strokes, fitted into the same square as the sheet icons and
// drawn with the same round 7.5 px line (at 128 x 128), so it sits well next to them.
//
//   node tools/draw_icons.cjs            # writes assets/plants/<id>.png (needs playwright + python3 with Pillow)
//   node tools/draw_icons.cjs --sheet x.png  # also writes a contact sheet for checking
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, '..', 'assets', 'plants');
const WORK = 512;          // drawn at 4x, then scaled down to 128 for smooth edges
const LINE = 7.5 * 4;      // the common line width
const ROOM = 116 * 4;      // the drawing (with its line) fills this much of the square

/* ---------- little drawing helpers (coordinates are free; the icon is fitted afterwards) */
const rad = (d) => d * Math.PI / 180;
const pt = (x, y, a, l) => [x + Math.cos(rad(a)) * l, y + Math.sin(rad(a)) * l];
const f = (n) => Math.round(n * 10) / 10;
const P = (d) => `<path d="${d}"/>`;
const line = (x1, y1, x2, y2) => P(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`);
const dot = (x, y, r = 3.2) => `<circle class="fill" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
const circle = (x, y, r) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
// an almond leaf from (x, y) pointing at angle a (0 = right, -90 = up), length l, half width w
function leaf(x, y, a, l, w, rib = false) {
  const [tx, ty] = pt(x, y, a, l);
  const [mx, my] = pt(x, y, a, l * 0.45);
  const [c1x, c1y] = pt(mx, my, a - 90, w * 1.25);
  const [c2x, c2y] = pt(mx, my, a + 90, w * 1.25);
  return P(`M${f(x)} ${f(y)}Q${f(c1x)} ${f(c1y)} ${f(tx)} ${f(ty)}Q${f(c2x)} ${f(c2y)} ${f(x)} ${f(y)}Z`)
    + (rib ? line(...pt(x, y, a, l * 0.15), ...pt(x, y, a, l * 0.75)) : '');
}
// a trumpet flower: a tube from (x, y) at angle a, with a flared mouth
function trumpet(x, y, a, l, m = 7) {
  const [ex, ey] = pt(x, y, a, l);
  const [l1x, l1y] = pt(ex, ey, a - 90, m);
  const [l2x, l2y] = pt(ex, ey, a + 90, m);
  const [bx, by] = pt(ex, ey, a, -m * 0.55);
  return line(x, y, ...pt(x, y, a, l - m * 0.5))
    + P(`M${f(l1x)} ${f(l1y)}Q${f(bx)} ${f(by)} ${f(l2x)} ${f(l2y)}`);
}
// short rays around a point (a pompom, a fan, a little star)
function rays(x, y, r1, r2, angles) {
  return angles.map((a) => line(...pt(x, y, a, r1), ...pt(x, y, a, r2))).join('');
}
// a rounded star flower with n lobes
function star(x, y, R, r, n = 5, rot = -90) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = rot + (360 / n) * i;
    const [ox, oy] = pt(x, y, a, R);
    const [ix, iy] = pt(x, y, a + 180 / n, r);
    const [c1x, c1y] = pt(x, y, a - 14, R * 1.08);
    const [c2x, c2y] = pt(x, y, a + 14, R * 1.08);
    if (i === 0) { const [sx, sy] = pt(x, y, a - 180 / n, r); d += `M${f(sx)} ${f(sy)}`; }
    d += `Q${f(c1x)} ${f(c1y)} ${f(ox)} ${f(oy)}Q${f(c2x)} ${f(c2y)} ${f(ix)} ${f(iy)}`;
  }
  return P(d + 'Z');
}
// a soul flame: a round drop whose tip curls away
function wisp(x, y, r, dir = 1) {
  return P(`M${f(x - r)} ${f(y)}A${r} ${r} 0 1 0 ${f(x + r)} ${f(y)}`
    + `Q${f(x + r)} ${f(y - r * 1.3)} ${f(x + dir * r * 0.5)} ${f(y - r * 2.4)}`
    + `Q${f(x - dir * r * 0.15)} ${f(y - r * 1.6)} ${f(x - r)} ${f(y)}Z`);
}

// a fern-like frond from (x, y) that ends in a fiddlehead curl around (cx, cy)
function frond(x, y, cx, cy, r, dir, a0) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push(pt(cx, cy, a0 + dir * t * 400, r * (1 - 0.72 * t)));
  }
  const [sx, sy] = pts[0];
  const ctl = [x + (sx - x) * 0.1, sy + (y - sy) * 0.15];
  return P(`M${f(x)} ${f(y)}Q${f(ctl[0])} ${f(ctl[1])} ${f(sx)} ${f(sy)}` + pts.slice(1).map(([px, py]) => `L${f(px)} ${f(py)}`).join(''));
}
// a nodding bell flower hanging from (x, y), its mouth pointing at angle a
function bell(x, y, a, s) {
  const [mx, my] = pt(x, y, a + 90, s * 1.5);
  const [l1x, l1y] = pt(mx, my, a, s * 0.8);
  const [l2x, l2y] = pt(mx, my, a + 180, s * 0.8);
  const [c1x, c1y] = pt(x, y, a, s * 0.9);
  const [c2x, c2y] = pt(x, y, a + 180, s * 0.9);
  const [bx, by] = pt(mx, my, a + 90, -s * 0.35);
  return P(`M${f(x)} ${f(y)}Q${f(c1x)} ${f(c1y)} ${f(l1x)} ${f(l1y)}Q${f(bx)} ${f(by)} ${f(l2x)} ${f(l2y)}Q${f(c2x)} ${f(c2y)} ${f(x)} ${f(y)}Z`);
}

/* ---------- the icons */
const ICONS = {
  // ---- Lax's garden: hot lands and volcanoes
  pitaya: [
    P('M50 32C26 32 20 58 26 74C32 90 68 90 74 74C80 58 74 32 50 32Z'),
    P('M42 34Q36 20 26 20'), P('M50 32Q50 18 58 10'), P('M58 34Q68 22 80 26'),
    P('M28 52Q18 46 18 32'), P('M72 52Q82 46 82 32'),
    P('M25 72Q14 66 14 54'), P('M75 72Q86 66 86 54'),
    dot(40, 52, 2.6), dot(54, 46, 2.6), dot(62, 58, 2.6), dot(46, 64, 2.6), dot(36, 74, 2.6), dot(58, 74, 2.6), dot(50, 82, 2.6), dot(66, 68, 2.6),
  ].join(''),
  silversword: [
    P('M50 94Q20 92 14 70'), P('M50 94Q26 82 26 58'), P('M50 94Q40 74 40 52'),
    P('M50 94Q86 92 86 70'), P('M50 94Q74 82 74 58'), P('M50 94Q60 74 60 52'),
    line(50, 90, 50, 8),
    dot(42, 20, 4), dot(58, 26, 4), dot(42, 34, 4), dot(58, 40, 4), dot(50, 12, 4),
  ].join(''),
  ohia: [
    P('M50 96Q48 78 52 58'),
    leaf(50, 82, -160, 26, 9), leaf(51, 70, -15, 24, 8),
    rays(52, 34, 8, 24, [-90, -55, -20, 15, 50, 130, 165, 200, 235]),
    dot(52, 34, 5),
  ].join(''),
  flametree: [
    P('M8 46Q4 30 20 28Q26 12 44 16Q52 6 62 16Q78 12 82 28Q98 30 92 46Z'),
    P('M50 96L50 66'), P('M50 66Q38 58 32 46'), P('M50 66Q62 58 68 46'), P('M50 66L50 46'),
    P('M42 96Q48 92 50 86Q52 92 58 96'),
    dot(30, 34, 4), dot(48, 28, 4), dot(66, 32, 4), dot(78, 40, 4), dot(20, 40, 4),
  ].join(''),
  chili: [
    P('M40 36C30 52 32 82 66 96C74 98 76 90 70 86C54 74 54 54 60 36Z'),
    P('M34 38Q50 28 66 38'), P('M50 32Q50 18 62 10'),
  ].join(''),
  papyrus: [
    P('M50 96Q46 60 30 36'), P('M50 96L50 26'), P('M50 96Q56 62 72 42'),
    rays(30, 36, 4, 18, [-160, -130, -100, -70, -40]),
    rays(50, 26, 4, 18, [-150, -120, -90, -60, -30]),
    rays(72, 42, 4, 18, [-140, -110, -80, -50, -20]),
  ].join(''),
  // ---- Rust's garden: tobacco
  tabacum: [
    line(50, 96, 50, 26),
    leaf(50, 88, -165, 38, 14, true), leaf(50, 82, -15, 38, 14, true),
    leaf(50, 62, -145, 26, 10), leaf(50, 56, -35, 26, 10),
    trumpet(50, 30, -120, 20), trumpet(50, 30, -60, 20),
  ].join(''),
  rustica: [
    line(50, 96, 50, 44),
    leaf(50, 92, -170, 24, 14), leaf(50, 92, -10, 24, 14),
    leaf(50, 76, -140, 20, 12), leaf(50, 74, -40, 20, 12),
    trumpet(50, 46, -135, 18, 6), trumpet(50, 44, -90, 20, 6), trumpet(50, 46, -45, 18, 6),
  ].join(''),
  alata: [
    star(50, 34, 28, 11),
    dot(50, 34, 4.5),
    P('M50 62Q48 80 50 96'),
    leaf(50, 92, -160, 24, 8), leaf(50, 88, -20, 24, 8),
  ].join(''),
  sylvestris: [
    line(50, 96, 50, 30),
    leaf(50, 90, -165, 32, 12), leaf(50, 86, -15, 32, 12),
    P('M50 30Q40 22 30 22'), P('M50 30Q60 22 70 22'),
    trumpet(30, 22, 105, 28, 6), trumpet(50, 30, 90, 1, 0.01).slice(0, 0), trumpet(70, 22, 75, 28, 6),
    trumpet(50, 30, 125, 26, 6), trumpet(50, 30, 55, 26, 6), line(50, 30, 50, 14), dot(50, 12, 5),
  ].join(''),
  attenuata: [
    P('M50 96L50 66'), P('M50 66Q36 52 30 32'), P('M50 66L50 24'), P('M50 66Q64 52 70 32'),
    leaf(50, 92, -150, 16, 6), leaf(50, 90, -30, 16, 6),
    rays(30, 28, 0, 9, [-90, -18, 54, 126, 198]),
    rays(50, 20, 0, 9, [-90, -18, 54, 126, 198]),
    rays(70, 28, 0, 9, [-90, -18, 54, 126, 198]),
  ].join(''),
  vanilla: [
    P('M50 96C40 80 58 66 50 44C46 34 48 28 50 24'),
    leaf(47, 86, -165, 24, 9), leaf(50, 66, -160, 20, 8),
    P('M48 42Q38 38 34 30'), star(30, 20, 14, 5, 6, -90), dot(30, 20, 3.5),
    P('M52 44Q64 48 64 80'), P('M53 42Q78 42 82 70'),
  ].join(''),
  // ---- Ginger G's garden: gingers and soul plants
  ginger: [
    P('M12 84C10 72 22 70 26 72C24 60 34 50 40 56C44 60 40 68 42 72L50 72C48 58 56 44 64 50C70 56 62 66 64 72C70 66 84 58 88 66C92 74 84 78 86 84C88 94 76 96 70 94L24 94C16 94 12 90 12 84Z'),
    P('M36 78Q38 84 36 90'), P('M60 78Q62 84 60 90'),
    P('M60 48Q62 30 68 10'), leaf(62, 34, -150, 16, 5), leaf(65, 22, -30, 16, 5),
  ].join(''),
  turmeric: [
    leaf(50, 94, -128, 58, 14), leaf(50, 94, -90, 66, 15, true), leaf(50, 94, -52, 58, 14),
  ].join(''),
  gingerlily: [
    P('M50 96L50 40'),
    leaf(50, 86, -155, 34, 7), leaf(50, 74, -25, 34, 7),
    leaf(50, 38, -145, 26, 12), leaf(50, 38, -35, 26, 12),
    leaf(50, 40, 150, 16, 6), leaf(50, 40, 30, 16, 6),
    P('M50 38Q50 22 60 12'),
  ].join(''),
  torchginger: [
    line(50, 112, 50, 64),
    leaf(50, 62, -90, 44, 13), leaf(49, 64, -132, 36, 12), leaf(51, 64, -48, 36, 12),
    leaf(48, 66, -170, 28, 9), leaf(52, 66, -10, 28, 9),
  ].join(''),
  soulgrass: [
    P('M50 96Q44 72 28 56'), P('M50 96Q50 70 52 42'), P('M50 96Q60 76 76 64'),
    wisp(24, 44, 7, -1), wisp(54, 28, 8, 1), wisp(80, 52, 7, 1),
  ].join(''),
  resurrection: [
    frond(50, 94, 22, 54, 10, 1, 180), frond(50, 94, 78, 54, 10, -1, 0),
    frond(50, 94, 38, 30, 9, 1, 180), frond(50, 94, 64, 26, 9, -1, 0),
  ].join(''),
  ghostpipe: [
    P('M26 96Q20 60 30 40Q36 30 44 36'), bell(46, 38, 160, 11),
    P('M56 96Q54 52 62 26Q68 14 76 22'), bell(78, 24, 160, 11),
    P('M84 96Q86 76 92 66'), bell(93, 64, 200, 9),
  ].join(''),
};

(async () => {
  const sheetArg = process.argv.indexOf('--sheet');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: WORK, height: WORK } });
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'icons-'));
  for (const [id, body] of Object.entries(ICONS)) {
    await page.setContent(`<html><body style="margin:0;background:transparent">
      <svg id="s" width="${WORK}" height="${WORK}" viewBox="0 0 ${WORK} ${WORK}" xmlns="http://www.w3.org/2000/svg">
        <style>path,circle{fill:none;stroke:#000;stroke-width:${LINE};stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
        .fill{fill:#000;stroke:none}</style>
        <g id="g">${body}</g></svg></body></html>`);
    await page.evaluate(({ ROOM, LINE, WORK }) => {
      const g = document.getElementById('g');
      const b = g.getBBox();
      const s = (ROOM - LINE) / Math.max(b.width, b.height);
      g.setAttribute('transform', `translate(${WORK / 2} ${WORK / 2}) scale(${s}) translate(${-(b.x + b.width / 2)} ${-(b.y + b.height / 2)})`);
    }, { ROOM, LINE, WORK });
    const big = path.join(tmp, id + '.png');
    await (await page.$('#s')).screenshot({ path: big, omitBackground: true });
  }
  await browser.close();
  const ids = Object.keys(ICONS);
  const py = `
import sys, os
from PIL import Image
tmp, out, ids, sheet = sys.argv[1], sys.argv[2], sys.argv[3].split(','), sys.argv[4]
icons = []
for i in ids:
    im = Image.open(os.path.join(tmp, i + '.png')).convert('RGBA')
    a = im.getchannel('A').resize((128, 128), Image.LANCZOS)
    icon = Image.new('RGBA', (128, 128), (0, 0, 0, 0)); icon.putalpha(a)
    icon.save(os.path.join(out, i + '.png')); icons.append(icon)
if sheet:
    cols = 7; rows = (len(icons) + cols - 1) // cols
    s = Image.new('RGB', (cols * 140, rows * 140), 'white')
    for k, icon in enumerate(icons):
        s.paste(icon, ((k % cols) * 140 + 6, (k // cols) * 140 + 6), icon)
    s.save(sheet)
`;
  execFileSync('python3', ['-c', py, tmp, OUT, ids.join(','), sheetArg > 0 ? process.argv[sheetArg + 1] : ''], { stdio: 'inherit' });
  console.log(`${ids.length} icons written to ${OUT}`);
})();
