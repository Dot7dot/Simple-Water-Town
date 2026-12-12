// Top-down 2D board for Simple Water Town, in a soft minimal ("neumorphic") style:
// grey tiles raised from a grey surface with a soft double shadow, water as recessed pale-blue tiles.
// Same interface as Water Town's 3D scene (sync, select, showSpots, setGhost, rain, sparkle, capture…).
import { GRID, PLANT_MAP, PLANT_ICONS, LAND_LEVELS } from './data.js';
import { buildIndex, terrainAt, plantStage, plantStatus, landRect, nextLandCells, realmOf } from './game.js';
import { PLANT_ART, plantPose, drawDetail, drawShine } from './plantArt.js';

const BG = '#e8e8e8';
const SH_DARK = '#c5c5c5';
const SH_LIGHT = '#ffffff';
const INK = '#2b2b2b';
const SOFT = '#b3b3b3';
const ACCENT = '#009087';
const RAIN = '#2f7cf6';
const WARN = '#e5383b';
const H = GRID / 2;

// Quiet tone differences instead of patterns. Water is pale blue (a little deeper for the sea trench).
const TONES = {
  town: { G: BG, S: '#e1ded7', W: '#d4e8f5' },
  forest: { G: BG, S: '#dedede', W: '#d4e8f5' },
  sea: { G: '#e2e5ea', S: '#e6e2d9', W: '#c6def0' },
};

// line-art icons
const icons = new Map();
function icon(name) {
  if (!icons.has(name)) {
    const img = new Image();
    img.src = `assets/plants/${name}.png`;
    icons.set(name, img);
  }
  return icons.get(name);
}
export function preloadIcons() {
  const all = ['_sprout', ...PLANT_ICONS];
  return Promise.all(all.map((n) => new Promise((ok) => {
    const img = icon(n);
    if (img.complete) ok(); else { img.onload = ok; img.onerror = ok; }
  })));
}
export const iconURL = (species) => `assets/plants/${PLANT_ICONS.has(species) ? species : '_sprout'}.png`;

// Tint the original alpha mask once per discovered species. The same palette
// is used by the book, the movement preview and the exported photograph.
const tinted = new Map();
function sprite(id, shiny) {
  const image = icon(id);
  if (!image.naturalWidth) return icon('_sprout');
  if (!shiny) return image;
  if (!tinted.has(id)) {
    const c = document.createElement('canvas');
    c.width = image.naturalWidth; c.height = image.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    const { light, dark } = PLANT_ART[id];
    const fill = ctx.createLinearGradient(0, 0, 0, c.height);
    fill.addColorStop(0, light); fill.addColorStop(1, dark);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, c.width, c.height);
    tinted.set(id, c);
  }
  return tinted.get(id);
}

// icon size as a share of the tile, by growth stage (kept small so the tiles breathe)
const STAGE_SIZE = { rotten: 0.5, mound: 0.4, sprout: 0.47, young: 0.52, mature: 0.56, bloom: 0.58, fruit: 0.6, dead: 0.5 };

function roundRect(x, c, y, w, h, r) {
  x.beginPath();
  if (x.roundRect) x.roundRect(c, y, w, h, r);
  else { x.moveTo(c + r, y); x.arcTo(c + w, y, c + w, y + h, r); x.arcTo(c + w, y + h, c, y + h, r); x.arcTo(c, y + h, c, y, r); x.arcTo(c, y, c + w, y, r); x.closePath(); }
}

const ZOOM_MIN = 0.6;
const ZOOM_MAX = 3.5;

export class Board {
  constructor(container, { onTap, insets, onView } = {}) {
    this.container = container;
    this.onTap = onTap;
    this.onView = onView;
    // free zoom and pan: zoom 1 = the whole land fits; the pan is in screen pixels
    this.zoom = 1; this.panX = 0; this.panY = 0;
    this.pointers = new Map();
    this.gesture = null;
    this.insets = insets || (() => ({ top: 0, bottom: 0 }));
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'board-canvas';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.tileCache = document.createElement('canvas');
    this.tileKey = null;
    this.state = null;
    this.selected = null;
    this.spots = null;
    this.spotSize = 1;
    this.ghost = null;
    this.drops = [];
    this.ripples = [];
    this.pops = new Map();
    this.puffs = [];
    this.labels = { clear: 'Tap to clear' };
    this.bounceAt = -Infinity;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.lastPaint = -Infinity;
    this.bindGestures();
    window.addEventListener('resize', () => this.resize());
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /* ---------------------------------------------------------- layout */
  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.w = w; this.h = h;
    this.layout();
  }

  viewRect() {
    if (!this.state) return [0, 0, GRID - 1, GRID - 1];
    const lvl = Math.min(this.state.landLevel + 1, LAND_LEVELS.length - 1);
    return LAND_LEVELS[lvl].rect;
  }

  layout() {
    const [x0, z0, x1, z1] = this.viewRect();
    const cols = x1 - x0 + 1; const rows = z1 - z0 + 1;
    const ins = this.insets();
    const availW = this.w - 28;
    const availH = Math.max(120, this.h - ins.top - ins.bottom - 20);
    const cell = Math.min(availW / cols, availH / rows, 84);
    // the fitted view (zoom 1) ...
    this.fit = { cell, ox: (this.w - cell * cols) / 2 - x0 * cell, oy: ins.top + 10 + (availH - cell * rows) / 2 - z0 * cell, x0, z0, cols, rows, top: ins.top + 10, availH };
    // ... scaled about the centre of the board area, then panned
    this.applyView();
  }

  applyView() {
    const f = this.fit; if (!f) return;
    this.resting = false;
    const z = this.zoom;
    const cell = f.cell * z;
    const cx = this.w / 2; const cy = f.top + f.availH / 2;
    let ox = cx - (cx - f.ox) * z + this.panX;
    let oy = cy - (cy - f.oy) * z + this.panY;
    // keep the land on screen: when it is bigger than the view it can be dragged edge to edge,
    // when it is smaller it stays centred
    const clamp = (o, x0, n, lo, hi) => {
      const size = cell * n; const left = o + x0 * cell;
      if (size <= hi - lo) return lo + (hi - lo - size) / 2 - x0 * cell;
      return Math.min(lo, Math.max(hi - size, left)) - x0 * cell;
    };
    const nx = clamp(ox, f.x0, f.cols, 14, this.w - 14);
    const ny = clamp(oy, f.z0, f.rows, f.top, f.top + f.availH);
    this.panX += nx - ox; this.panY += ny - oy;
    this.cell = cell; this.ox = nx; this.oy = ny;
    this.onView?.(this.isZoomed());
  }

  isZoomed() { return Math.abs(this.zoom - 1) > 0.02; }

  // zoom to `z`, keeping the screen point (px, py) over the same spot of land
  zoomAt(z, px, py) {
    z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    const fx = (px - this.ox) / this.cell; const fz = (py - this.oy) / this.cell;
    const f = this.fit; const cx = this.w / 2; const cy = f.top + f.availH / 2;
    const cell = f.cell * z;
    this.zoom = z;
    this.panX = (px - fx * cell) - (cx - (cx - f.ox) * z);
    this.panY = (py - fz * cell) - (cy - (cy - f.oy) * z);
    this.applyView();
  }

  panBy(dx, dy) { this.panX += dx; this.panY += dy; this.applyView(); }

  resetView() { this.zoom = 1; this.panX = 0; this.panY = 0; this.applyView(); }

  // zoom in / out from a button, about the centre of the board area
  zoomStep(dir) {
    const f = this.fit;
    this.zoomAt(this.zoom * (dir > 0 ? 1.4 : 1 / 1.4), this.w / 2, f.top + f.availH / 2);
  }

  /* ------------------------------------------------------- gestures */
  bindGestures() {
    const c = this.canvas;
    const local = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pair = () => { const [a, b] = [...this.pointers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
    c.addEventListener('pointerdown', (e) => {
      try { c.setPointerCapture(e.pointerId); } catch { /* not supported */ }
      this.pointers.set(e.pointerId, local(e));
      if (this.pointers.size === 1) this.gesture = { start: local(e), moved: false, multi: false };
      else if (this.pointers.size === 2) { this.gesture = { ...(this.gesture || {}), multi: true, moved: true, pinch: { ...pair(), zoom: this.zoom } }; }
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const prev = this.pointers.get(e.pointerId);
      const cur = local(e);
      this.pointers.set(e.pointerId, cur);
      const g = this.gesture; if (!g) return;
      if (this.pointers.size >= 2 && g.pinch) {
        const p = pair();
        this.zoomAt(g.pinch.zoom * (p.d / g.pinch.d), p.mx, p.my);
        this.panBy(p.mx - g.pinch.mx, p.my - g.pinch.my);
        g.pinch.mx = p.mx; g.pinch.my = p.my;
        return;
      }
      if (!g.moved && Math.hypot(cur[0] - g.start[0], cur[1] - g.start[1]) > 8) g.moved = true;
      if (g.moved && !g.multi) this.panBy(cur[0] - prev[0], cur[1] - prev[1]);
    });
    const end = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      const g = this.gesture;
      if (this.pointers.size === 0) {
        this.gesture = null;
        if (g && !g.moved && !g.multi && e.type === 'pointerup') this.handleTap(e);
      } else if (g && g.pinch) {
        // one finger lifted: the other one keeps panning, never taps
        g.pinch = null;
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [px, py] = local(e);
      if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) this.zoomAt(this.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), px, py);
      else this.panBy(-e.deltaX, -e.deltaY);
    }, { passive: false });
  }

  cellXY(x, z) { return [this.ox + x * this.cell, this.oy + z * this.cell]; }

  /* ------------------------------------------------------------ state */
  sync(state, now) {
    const prevKey = this.key;
    this.resting = false;
    this.state = state;
    this.idx = buildIndex(state);
    this.hasDancers = state.plants.some((p) => !p.stored && !p.wall && !p.dead && !p.mound);
    this.hasHumus = state.plants.some((p) => !p.stored && !p.wall && p.rotten);
    this.warnings = state.plants.filter((p) => !p.stored && !p.wall && !p.rotten)
      .map((p) => ({ p, status: plantStatus(state, p, now) }))
      .filter(({ p, status }) => p.dead || status.warn);
    this.realm = realmOf(state);
    this.key = `${this.realm}|${landRect(state).join(',')}`;
    if (prevKey && prevKey.split('|')[0] !== this.realm) { this.zoom = 1; this.panX = 0; this.panY = 0; } // a new realm starts fitted
    if (prevKey !== this.key) this.layout();
    this.locked = nextLandCells(state);
    if (this.selected && !state.plants.some((p) => p.id === this.selected)) this.selected = null;
  }

  select(id) { this.resting = false; this.selected = id || null; }
  showSpots(spots, size = 1) { this.resting = false; this.spots = spots.filter((s) => !s.wall); this.spotSize = size; }
  setGhost(spec, spot, valid) { this.resting = false; this.ghost = spec && spot && !spot.wall ? { spec, spot, valid } : null; }
  clearOverlay() { this.resting = false; this.spots = null; this.ghost = null; }

  /* ------------------------------------------------------------- input */
  handleTap(e) {
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left; const py = e.clientY - r.top;
    const fx = (px - this.ox) / this.cell; const fz = (py - this.oy) / this.cell;
    const x = Math.floor(fx); const z = Math.floor(fz);
    const [vx0, vz0, vx1, vz1] = this.viewRect();
    if (x < vx0 || x > vx1 || z < vz0 || z > vz1) { this.onTap?.({ kind: 'none' }); return; }
    const res = { kind: 'tile', cell: { x, z }, point: { x: fx - H, z: fz - H } };
    if (this.spots) res.mark = this.spots.some((s) => s.x === x && s.z === z);
    const [ux0, uz0, ux1, uz1] = landRect(this.state);
    if (x < ux0 || x > ux1 || z < uz0 || z > uz1) res.locked = true;
    const p = this.idx.pAt.get(`${x},${z}`);
    if (p && !this.spots) { res.kind = 'plant'; res.id = p.id; }
    this.onTap?.(res);
  }

  /* ------------------------------------------------------------- effects */
  rain(intensity = 1) {
    if (this.reducedMotion.matches) return;
    const n = Math.round(55 * intensity);
    const now = performance.now();
    for (let i = 0; i < n; i++) {
      this.drops.push({ start: now, x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.6, vy: 0.9 + Math.random() * 0.5, len: 10 + Math.random() * 10, round: Math.random() < 0.3 });
    }
    this.bounceAt = now + 500;
    for (const p of this.state.plants) {
      if (p.stored || p.dead || p.wall) continue;
      const sz = PLANT_MAP[p.species].size;
      const [cx, cy] = this.cellXY(p.x + sz / 2, p.z + sz / 2);
      this.ripples.push({ x: cx, y: cy, r0: this.cell * 0.15, r1: this.cell * 0.42 * sz, t: now + 350 + Math.random() * 450, dur: 700 });
    }
  }

  sparkle(id) {
    if (!this.reducedMotion.matches && this.state.plants.some((p) => p.id === id)) this.pops.set(id, performance.now());
  }

  // a soft grey puff where humus was cleared away
  puff(x, z) {
    if (this.reducedMotion.matches) return;
    const [cx, cy] = this.cellXY(x + 0.5, z + 0.5);
    this.puffs.push({ x: cx, y: cy, t: performance.now() });
  }

  /* ------------------------------------------------------------- tiles */
  // one tile: raised (land) or recessed (water), with the soft double shadow
  drawTile(x, cx, cy, s, terrain, locked) {
    const pad = Math.max(3, s * 0.09);
    const r = s * 0.2;
    const w = s - pad * 2;
    const tx = cx + pad; const ty = cy + pad;
    if (locked) {
      x.save();
      x.setLineDash([s * 0.07, s * 0.07]);
      x.strokeStyle = SOFT; x.lineWidth = Math.max(1, s * 0.025);
      roundRect(x, tx, ty, w, w, r); x.stroke();
      x.restore();
      return;
    }
    const tone = (TONES[this.realm] || TONES.town)[terrain] || BG;
    const d = Math.max(1.5, s * 0.06); const blur = Math.max(3, s * 0.14);
    if (terrain === 'W') { // recessed: inner shadows inside a pale blue well
      roundRect(x, tx, ty, w, w, r); x.fillStyle = tone; x.fill();
      x.save();
      roundRect(x, tx, ty, w, w, r); x.clip();
      x.lineWidth = d * 4;
      for (const [col, ox, oy] of [['rgba(120,150,175,0.45)', d, d], ['rgba(255,255,255,0.9)', -d, -d]]) {
        x.shadowColor = col; x.shadowBlur = blur; x.shadowOffsetX = ox; x.shadowOffsetY = oy;
        roundRect(x, tx - d * 2, ty - d * 2, w + d * 4, w + d * 4, r + d * 2); x.strokeStyle = tone; x.stroke();
      }
      x.restore();
      return;
    }
    // raised
    x.save();
    for (const [col, ox, oy] of [[SH_DARK, d, d], [SH_LIGHT, -d, -d]]) {
      x.shadowColor = col; x.shadowBlur = blur; x.shadowOffsetX = ox; x.shadowOffsetY = oy;
      roundRect(x, tx, ty, w, w, r); x.fillStyle = tone; x.fill();
    }
    x.restore();
  }

  drawTiles(x) {
    const st = this.state;
    const s = this.cell;
    const [x0, z0, x1, z1] = landRect(st);
    for (const c of this.locked || []) { const [cx, cy] = this.cellXY(c.x, c.z); this.drawTile(x, cx, cy, s, 'G', true); }
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const [cx, cy] = this.cellXY(gx, gz);
        this.drawTile(x, cx, cy, s, terrainAt(st, gx, gz), false);
      }
    }
  }

  // tiles only change with the layout or the land, so they are drawn once into a cache
  tileLayer() {
    const key = [this.key, this.cell, this.ox, this.oy, this.w, this.h, this.dpr, (this.locked || []).length].join('|');
    if (key !== this.tileKey) {
      this.tileKey = key;
      const c = this.tileCache;
      c.width = this.canvas.width; c.height = this.canvas.height;
      const x = c.getContext('2d');
      x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      x.clearRect(0, 0, this.w, this.h);
      this.drawTiles(x);
    }
    return this.tileCache;
  }

  /* ------------------------------------------------------------- plants */
  drawPlant(x, p, t, alpha = 1, still = false) {
    const sp = PLANT_MAP[p.species];
    const size = sp.size;
    const s = this.cell * size;
    const [cx, cy] = this.cellXY(p.x, p.z);
    const stage = plantStage(p);
    let k = STAGE_SIZE[stage] * (1 + Math.min(p.perfectDays || 0, 8) * 0.012);
    if (!still && !p.dead && this.pops.has(p.id)) {
      const e = Math.max(0, (t - this.pops.get(p.id)) / 600);
      if (e < 1) k *= 1 + .13 * Math.sin(e * Math.PI * 2) * (1 - e);
    }
    let sy = 1;
    if (!still && !p.dead && t < this.bounceAt + 600 && t > this.bounceAt) sy = 1 - Math.sin(((t - this.bounceAt) / 600) * Math.PI) * 0.08;
    const w = s * k;
    if (stage === 'rotten') { // humus: a dark little heap of rotten leaves
      const mx = cx + s / 2; const my = cy + s * 0.56; const rw = w * 0.55; const rh = w * 0.3;
      x.save();
      x.globalAlpha = alpha;
      x.fillStyle = '#4a443e';
      x.beginPath();
      x.moveTo(mx - rw, my + rh * 0.4);
      x.bezierCurveTo(mx - rw, my - rh * 0.9, mx - rw * 0.2, my - rh * 1.4, mx + rw * 0.15, my - rh);
      x.bezierCurveTo(mx + rw * 0.6, my - rh * 1.3, mx + rw * 1.05, my - rh * 0.3, mx + rw, my + rh * 0.4);
      x.closePath(); x.fill();
      x.fillStyle = '#7d7468';
      for (const [dx, dy, r] of [[-0.35, -0.2, 0.08], [0.2, -0.45, 0.06], [0.45, 0.05, 0.07], [-0.05, 0.15, 0.05]]) {
        x.beginPath(); x.arc(mx + dx * rw, my + dy * rh * 2, rw * r * 1.6, 0, Math.PI * 2); x.fill();
      }
      x.restore();
      return;
    }
    if (stage === 'mound' || (p.dead && p.mound)) { // a little bump in the soil: something is about to grow
      const mx = cx + s / 2; const base = cy + s * 0.6; const half = w * 0.55; const top = base - w * 0.42 * sy;
      x.save();
      x.globalAlpha = alpha * (p.dead ? 0.35 : 1);
      x.beginPath(); x.moveTo(mx - half, base);
      x.bezierCurveTo(mx - half * 0.55, top, mx + half * 0.55, top, mx + half, base);
      x.closePath();
      x.fillStyle = '#d3cfc7'; x.fill();
      x.lineWidth = Math.max(1.5, this.cell * 0.035); x.lineCap = 'round'; x.lineJoin = 'round';
      x.strokeStyle = INK; x.beginPath(); x.moveTo(mx - half, base);
      x.bezierCurveTo(mx - half * 0.55, top, mx + half * 0.55, top, mx + half, base); x.stroke();
      x.beginPath(); x.moveTo(mx - half * 1.25, base); x.lineTo(mx + half * 1.25, base); x.stroke();
      x.restore();
      return;
    }
    // Revealed seedlings already show their own silhouette. Keep the stem
    // planted at the bottom of the icon during squash, stretch and swaying.
    const art = PLANT_ART[p.species];
    const pose = !still && !p.dead && this.state.plantMotion !== false ? plantPose(art, t, p.x, p.z) : null;
    const img = sprite(p.species, p.shiny);
    x.save();
    x.translate(cx + s / 2, cy + s / 2);
    x.scale(s, s);
    x.globalAlpha = alpha * (p.dead ? .3 : p.shiny ? 1 : .88);
    if (pose && s >= 38) {
      x.save();
      drawDetail(x, art, pose, p.shiny ? art.dark : '#48585f');
      x.restore();
    }
    x.save();
    x.translate(k * (pose?.dx || 0), k * (.5 + (pose?.dy || 0)));
    if (pose) {
      x.rotate(pose.angle);
      x.scale(1 - pose.stretch * .58, 1 + pose.stretch);
    }
    if (img.width) x.drawImage(img, -k / 2, -k * sy, k, k * sy);
    x.restore();
    if (p.shiny) drawShine(x, pose?.phase || 0, art.dark);
    x.restore();
    if (p.dead) {
      x.save(); x.strokeStyle = SOFT; x.lineWidth = Math.max(1.5, this.cell * 0.04); x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx + s * 0.28, cy + s * 0.72); x.lineTo(cx + s * 0.72, cy + s * 0.28); x.stroke(); x.restore();
      return;
    }
    // bloom: a tiny flower, fruit: three tiny berries (teal, top-right)
    const bx = cx + s - this.cell * 0.26; const by = cy + this.cell * 0.26;
    x.save(); x.strokeStyle = ACCENT; x.fillStyle = ACCENT; x.lineWidth = Math.max(1, this.cell * 0.025);
    if (stage === 'bloom') {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; x.beginPath(); x.arc(bx + Math.cos(a) * this.cell * 0.04, by + Math.sin(a) * this.cell * 0.04, this.cell * 0.028, 0, Math.PI * 2); x.stroke(); }
    } else if (stage === 'fruit') {
      for (const [dx, dy] of [[-0.035, 0.01], [0.035, 0.02], [0, -0.035]]) { x.beginPath(); x.arc(bx + dx * this.cell, by + dy * this.cell, this.cell * 0.028, 0, Math.PI * 2); x.fill(); }
    }
    x.restore();
  }

  drawOverlays(x, t) {
    const st = this.state;
    const s = this.cell;
    if (this.spots) {
      for (const sp of this.spots) {
        const [cx, cy] = this.cellXY(sp.x, sp.z);
        const sz = s * this.spotSize;
        x.save(); x.setLineDash([s * 0.08, s * 0.06]); x.strokeStyle = ACCENT; x.lineWidth = Math.max(1.5, s * 0.04);
        roundRect(x, cx + s * 0.16, cy + s * 0.16, sz - s * 0.32, sz - s * 0.32, s * 0.14); x.stroke(); x.restore();
      }
    }
    if (this.ghost && this.ghost.spec.type === 'plant') {
      const g = this.ghost;
      const ghostPlant = { ...g.spec.plant, x: g.spot.x, z: g.spot.z };
      this.drawPlant(x, ghostPlant, t, 0.6, this.reducedMotion.matches);
      const size = PLANT_MAP[ghostPlant.species].size;
      const [cx, cy] = this.cellXY(g.spot.x, g.spot.z);
      x.save(); x.lineWidth = Math.max(2, s * 0.05); x.strokeStyle = g.valid ? ACCENT : WARN;
      roundRect(x, cx + s * 0.07, cy + s * 0.07, s * size - s * 0.14, s * size - s * 0.14, s * 0.2); x.stroke(); x.restore();
    }
    if (this.selected) {
      const p = st.plants.find((q) => q.id === this.selected);
      if (p && !p.stored && !p.wall) {
        const size = PLANT_MAP[p.species].size;
        const [cx, cy] = this.cellXY(p.x, p.z);
        x.save(); x.lineWidth = Math.max(2, s * 0.05); x.strokeStyle = ACCENT; x.globalAlpha = 0.75 + Math.sin(t / 180) * 0.25;
        roundRect(x, cx + s * 0.07, cy + s * 0.07, s * size - s * 0.14, s * size - s * 0.14, s * 0.2); x.stroke(); x.restore();
      }
    }
    // humus: a small tap badge on each; the first one also gets a "tap to clear" tag beside it
    let tagged = false;
    for (const p of st.plants) {
      if (!p.rotten || p.stored || p.wall) continue;
      const [cx, cy] = this.cellXY(p.x, p.z);
      const pulse = 1 + Math.sin(t / 300) * 0.08;
      const br = s * 0.12 * pulse;
      x.save();
      x.fillStyle = '#2b2b2b'; x.beginPath(); x.arc(cx + s * 0.8, cy + s * 0.2, br, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#ffffff'; x.lineWidth = Math.max(1, s * 0.022); x.lineCap = 'round';
      x.beginPath(); x.arc(cx + s * 0.8, cy + s * 0.2, br * 0.42, 0, Math.PI * 2); x.stroke();
      x.restore();
      if (!tagged) tagged = { cx, cy };
    }
    if (tagged) { // drawn after every badge so it sits on top
      const { cx, cy } = tagged;
      const fs = Math.max(9, s * 0.17);
      x.save();
      x.font = `800 ${fs}px Nunito, "PingFang TC", "Noto Sans TC", sans-serif`;
      const tw = x.measureText(this.labels.clear).width;
      const bw = tw + fs * 1.1; const bh = fs * 1.6;
      const bx = Math.min(cx + s * 0.95, this.w - bw - 4); const by = cy + s * 0.2 - bh / 2 + Math.sin(t / 300) * s * 0.03;
      x.globalAlpha = 0.93 + Math.sin(t / 300) * 0.07;
      x.fillStyle = '#2b2b2b'; roundRect(x, bx, by, bw, bh, bh / 2); x.fill();
      x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.fillText(this.labels.clear, bx + fs * 0.55, by + bh / 2 + 0.5);
      x.restore();
    }
    for (const { p, status } of this.warnings) {
      const urgent = p.dead || status.urgent;
      const size = PLANT_MAP[p.species].size;
      const [cx, cy] = this.cellXY(p.x + size, p.z);
      const r = s * 0.13 * (1 + Math.abs(Math.sin(t / (urgent ? 120 : 260))) * 0.15);
      x.save();
      x.fillStyle = WARN; x.beginPath(); x.arc(cx - s * 0.2, cy + s * 0.2, r, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff'; x.font = `900 ${Math.round(r * 1.4)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(urgent ? '!!' : '!', cx - s * 0.2, cy + s * 0.21);
      x.restore();
    }
  }

  drawPuffs(x, t) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const f = this.puffs[i];
      const e = (t - f.t) / 600;
      if (e >= 1) { this.puffs.splice(i, 1); continue; }
      x.save(); x.globalAlpha = 1 - e; x.fillStyle = '#b3aca3';
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        x.beginPath(); x.arc(f.x + Math.cos(a) * this.cell * 0.35 * e, f.y + Math.sin(a) * this.cell * 0.35 * e, this.cell * 0.07 * (1 - e * 0.5), 0, Math.PI * 2); x.fill();
      }
      x.restore();
    }
  }

  drawRain(x, t) {
    x.save();
    x.strokeStyle = RAIN; x.lineCap = 'round';
    x.lineWidth = Math.max(1.5, this.cell * 0.04);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const y = d.y + d.vy * (t - d.start);
      if (y > this.h + 20) { this.drops.splice(i, 1); continue; }
      x.beginPath();
      if (d.round) x.arc(d.x, y, this.cell * 0.05, 0, Math.PI * 2); else { x.moveTo(d.x, y); x.lineTo(d.x, y + d.len); }
      x.stroke();
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      if (t < r.t) continue;
      const e = (t - r.t) / r.dur;
      if (e >= 1) { this.ripples.splice(i, 1); continue; }
      x.globalAlpha = 1 - e;
      x.beginPath(); x.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, 0, Math.PI * 2); x.stroke();
      x.globalAlpha = 1;
    }
    x.restore();
  }

  loop(t) {
    requestAnimationFrame(this.loop);
    if (!this.state || document.hidden) return;
    // Paint the final still frame once, then wait for a view or state change.
    const idleMotion = !this.reducedMotion.matches && (this.selected || this.warnings.length ||
      this.hasHumus || (this.hasDancers && this.state.plantMotion !== false));
    const rest = !idleMotion && !this.pops.size && !this.drops.length && !this.ripples.length &&
      !this.puffs.length && t >= this.bounceAt + 600;
    if (rest && this.resting) return;
    // Keep gestures responsive, but don't repaint an idle garden at 120 Hz.
    if (!this.pointers.size && !this.drops.length && t - this.lastPaint < 32) return;
    if (!this.container.clientWidth) return;
    this.resting = rest;
    this.lastPaint = t;
    for (const [id, start] of this.pops) if (t - start >= 600) this.pops.delete(id);
    const x = this.ctx;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = BG;
    x.fillRect(0, 0, this.canvas.width, this.canvas.height);
    x.drawImage(this.tileLayer(), 0, 0);
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const p of this.state.plants) {
      if (p.stored || p.wall) continue;
      const moving = this.ghost && this.ghost.spec.type === 'plant' && this.ghost.spec.plant.id === p.id;
      this.drawPlant(x, p, t, moving ? 0.25 : 1, this.reducedMotion.matches);
    }
    this.drawOverlays(x, this.reducedMotion.matches ? 0 : t);
    this.drawPuffs(x, t);
    this.drawRain(x, t);
  }

  // A PNG of the open land only (no selection, no warnings), for the camera
  capture() {
    const [x0, z0, x1, z1] = landRect(this.state);
    const cell = 96;
    const pad = 28;
    const cv = document.createElement('canvas');
    cv.width = (x1 - x0 + 1) * cell + pad * 2;
    cv.height = (z1 - z0 + 1) * cell + pad * 2;
    const x = cv.getContext('2d');
    x.fillStyle = BG; x.fillRect(0, 0, cv.width, cv.height);
    const saved = { cell: this.cell, ox: this.ox, oy: this.oy, locked: this.locked };
    this.cell = cell; this.ox = pad - x0 * cell; this.oy = pad - z0 * cell; this.locked = [];
    this.drawTiles(x);
    for (const p of this.state.plants) if (!p.stored && !p.wall) this.drawPlant(x, p, 0, 1, true);
    Object.assign(this, saved);
    return cv.toDataURL('image/png');
  }
}
