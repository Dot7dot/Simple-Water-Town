// Top-down 2D board for Simple Water Town: black-and-white line art on a grid of rounded tiles.
// Same interface as Water Town's 3D scene (sync, select, showSpots, setGhost, rain, sparkle, capture…)
// so the app logic can stay the same.
import { GRID, PLANT_MAP, PLANT_ICONS, LAND_LEVELS } from './data.js';
import { buildIndex, terrainAt, plantStage, plantStatus, landRect, nextLandCells, realmOf } from './game.js';

const INK = '#111111';
const SOFT = '#9a9a9a';
const RAIN = '#2f7cf6';
const WARN = '#e5383b';
const H = GRID / 2;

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
    if (img.complete && img.naturalWidth) ok(); else { img.onload = ok; img.onerror = ok; }
  })));
}
export const iconURL = (species) => (PLANT_ICONS.has(species) ? `assets/plants/${species}.png` : null);

const STAGE_SIZE = { sprout: 0.62, young: 0.7, mature: 0.82, bloom: 0.84, fruit: 0.86, dead: 0.78 };

function roundRect(x, c, y, w, h, r) {
  x.beginPath();
  if (x.roundRect) x.roundRect(c, y, w, h, r);
  else { x.moveTo(c + r, y); x.arcTo(c + w, y, c + w, y + h, r); x.arcTo(c + w, y + h, c, y + h, r); x.arcTo(c, y + h, c, y, r); x.arcTo(c, y, c + w, y, r); x.closePath(); }
}

export class Board {
  constructor(container, { onTap, insets } = {}) {
    this.container = container;
    this.onTap = onTap;
    this.insets = insets || (() => ({ top: 0, bottom: 0 }));
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'board-canvas';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.state = null;
    this.selected = null;
    this.spots = null;
    this.spotSize = 1;
    this.ghost = null;
    this.drops = [];
    this.ripples = [];
    this.pops = new Map(); // plant id -> start time
    this.bounceAt = 0;
    this.t0 = performance.now();
    this.canvas.addEventListener('pointerup', (e) => this.handleTap(e));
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

  // the board shows the open land plus the next expansion (as a dashed preview)
  viewRect() {
    if (!this.state) return [0, 0, GRID - 1, GRID - 1];
    const lvl = Math.min(this.state.landLevel + 1, LAND_LEVELS.length - 1);
    return LAND_LEVELS[lvl].rect;
  }

  layout() {
    const [x0, z0, x1, z1] = this.viewRect();
    const cols = x1 - x0 + 1; const rows = z1 - z0 + 1;
    const ins = this.insets();
    const availW = this.w - 24;
    const availH = Math.max(120, this.h - ins.top - ins.bottom - 16);
    const cell = Math.min(availW / cols, availH / rows, 84);
    this.cell = cell;
    this.ox = (this.w - cell * cols) / 2 - x0 * cell;
    this.oy = ins.top + 8 + (availH - cell * rows) / 2 - z0 * cell;
  }

  cellXY(x, z) { return [this.ox + x * this.cell, this.oy + z * this.cell]; }

  /* ------------------------------------------------------------ state */
  sync(state, now) {
    const prevKey = this.key;
    this.state = state;
    this.now = now;
    this.idx = buildIndex(state);
    this.realm = realmOf(state);
    this.key = `${this.realm}|${landRect(state).join(',')}`;
    if (prevKey !== this.key) this.layout();
    this.locked = nextLandCells(state);
    if (this.selected && !state.plants.some((p) => p.id === this.selected)) this.selected = null;
  }

  select(id) { this.selected = id || null; }
  showSpots(spots, size = 1) { this.spots = spots.filter((s) => !s.wall); this.spotSize = size; }
  setGhost(spec, spot, valid) { this.ghost = spec && spot && !spot.wall ? { spec, spot, valid } : null; }
  clearOverlay() { this.spots = null; this.ghost = null; }
  resizeTo() { this.resize(); }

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
    const n = Math.round(60 * intensity);
    const now = performance.now();
    for (let i = 0; i < n; i++) {
      this.drops.push({
        x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.6,
        vy: 0.9 + Math.random() * 0.5, len: 10 + Math.random() * 10,
        round: Math.random() < 0.3, born: now,
      });
    }
    this.bounceAt = now + 500;
    // every plant gets a ring of water
    for (const p of this.state.plants) {
      if (p.stored || p.dead || p.wall) continue;
      const sz = PLANT_MAP[p.species].size;
      const [cx, cy] = this.cellXY(p.x + sz / 2, p.z + sz / 2);
      this.ripples.push({ x: cx, y: cy, r0: this.cell * 0.2, r1: this.cell * 0.5 * sz, t: now + 350 + Math.random() * 450, dur: 700 });
    }
  }

  sparkle(id) { this.pops.set(id, performance.now()); }

  /* ------------------------------------------------------------- drawing */
  loop() {
    requestAnimationFrame(this.loop);
    const x = this.ctx;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, this.w, this.h);
    if (!this.state) return;
    const t = performance.now();
    this.drawBoard(x, t, true);
    this.drawRain(x, t);
  }

  drawTile(x, cx, cy, s, terrain, locked) {
    const pad = Math.max(2, s * 0.06);
    const r = s * 0.2;
    if (locked) {
      x.save();
      x.setLineDash([s * 0.08, s * 0.08]);
      x.strokeStyle = SOFT; x.lineWidth = Math.max(1, s * 0.035);
      roundRect(x, cx + pad, cy + pad, s - pad * 2, s - pad * 2, r); x.stroke();
      x.restore();
      // tiny padlock
      const lx = cx + s / 2; const ly = cy + s / 2;
      x.strokeStyle = SOFT; x.lineWidth = Math.max(1, s * 0.035);
      x.strokeRect(lx - s * 0.09, ly - s * 0.02, s * 0.18, s * 0.14);
      x.beginPath(); x.arc(lx, ly - s * 0.02, s * 0.06, Math.PI, 0); x.stroke();
      return;
    }
    roundRect(x, cx + pad, cy + pad, s - pad * 2, s - pad * 2, r);
    // water stays recognisable under plants: light grey (deep sea trench a little darker)
    x.fillStyle = terrain === 'W' ? (this.realm === 'sea' ? '#d9d9d9' : '#ececec') : '#ffffff'; x.fill();
    x.lineWidth = Math.max(1.2, s * 0.045); x.strokeStyle = INK; x.stroke();
    // terrain patterns, one line style per realm
    x.save();
    roundRect(x, cx + pad, cy + pad, s - pad * 2, s - pad * 2, r); x.clip();
    x.strokeStyle = INK; x.fillStyle = INK;
    x.lineWidth = Math.max(1, s * 0.03); x.lineCap = 'round';
    const realm = this.realm;
    if (terrain === 'W') {
      if (realm === 'sea') { // deep trench: diagonal hatching
        for (let k = -s; k < s * 2; k += s * 0.16) { x.beginPath(); x.moveTo(cx + k, cy); x.lineTo(cx + k - s, cy + s); x.stroke(); }
      } else { // river / pond: little waves
        for (let row = 0; row < 3; row++) {
          const wy = cy + s * (0.3 + row * 0.22);
          x.beginPath();
          for (let k = 0; k <= 4; k++) {
            const wx = cx + s * (0.18 + k * 0.16);
            if (k === 0) x.moveTo(wx, wy); else x.quadraticCurveTo(wx - s * 0.08, wy + (k % 2 ? -s * 0.06 : s * 0.06), wx, wy);
          }
          x.stroke();
        }
      }
    } else if (terrain === 'S') {
      if (realm === 'forest') { // limestone plaza: little bricks
        x.strokeStyle = SOFT;
        for (let row = 0; row < 3; row++) {
          const by = cy + s * (0.33 + row * 0.2);
          x.beginPath(); x.moveTo(cx + s * 0.15, by); x.lineTo(cx + s * 0.85, by); x.stroke();
          const off = row % 2 ? 0.35 : 0.55;
          x.beginPath(); x.moveTo(cx + s * off, by); x.lineTo(cx + s * off, by + s * 0.2); x.stroke();
        }
      } else { // sand: dots
        for (let k = 0; k < 9; k++) {
          const dx = ((k * 37) % 7) / 7; const dz = ((k * 53) % 9) / 9;
          x.beginPath(); x.arc(cx + s * (0.2 + dx * 0.6), cy + s * (0.2 + dz * 0.6), Math.max(0.8, s * 0.022), 0, Math.PI * 2); x.fill();
        }
      }
    } else if (realm === 'sea') { // reef rock: small rings
      x.strokeStyle = SOFT;
      for (const [a, b] of [[0.3, 0.3], [0.7, 0.45], [0.4, 0.72]]) { x.beginPath(); x.arc(cx + s * a, cy + s * b, s * 0.07, 0, Math.PI * 2); x.stroke(); }
    }
    x.restore();
  }

  drawPlant(x, p, t, alpha = 1) {
    const sp = PLANT_MAP[p.species];
    const size = sp.size;
    const s = this.cell * size;
    const [cx, cy] = this.cellXY(p.x, p.z);
    const stage = plantStage(p);
    let k = STAGE_SIZE[stage] * (1 + Math.min(p.perfectDays || 0, 8) * 0.012);
    // pop-in for new sprouts, a little squash when it rains
    const pop = this.pops.get(p.id);
    if (pop) {
      const e = Math.min(1, (t - pop) / 600);
      k *= e < 1 ? 1.15 * (1 - Math.pow(1 - e, 3)) - 0.15 * Math.sin(e * Math.PI) : 1;
      if (e >= 1) this.pops.delete(p.id);
    }
    let sy = 1;
    if (t < this.bounceAt + 600 && t > this.bounceAt) sy = 1 - Math.sin(((t - this.bounceAt) / 600) * Math.PI) * 0.08;
    const w = s * k; const h = s * k * sy;
    const ix = cx + (s - w) / 2; const iy = cy + (s - h) / 2 + (s * k - h);
    x.save();
    x.globalAlpha = alpha * (p.dead ? 0.35 : 1);
    if (stage === 'sprout' && !p.dead) {
      const img = icon('_sprout');
      if (img.complete && img.naturalWidth) x.drawImage(img, ix, iy, w, h);
    } else if (PLANT_ICONS.has(p.species)) {
      const img = icon(p.species);
      if (img.complete && img.naturalWidth) x.drawImage(img, ix, iy, w, h);
    } else { // no icon yet: an X
      x.strokeStyle = INK; x.lineWidth = Math.max(1.5, this.cell * 0.06); x.lineCap = 'round';
      const m = s * 0.3;
      x.beginPath(); x.moveTo(cx + m, cy + m); x.lineTo(cx + s - m, cy + s - m); x.moveTo(cx + s - m, cy + m); x.lineTo(cx + m, cy + s - m); x.stroke();
    }
    x.restore();
    if (p.dead) { // withered: a slash across the tile
      x.save(); x.strokeStyle = SOFT; x.lineWidth = Math.max(1.5, this.cell * 0.05);
      x.beginPath(); x.moveTo(cx + s * 0.2, cy + s * 0.8); x.lineTo(cx + s * 0.8, cy + s * 0.2); x.stroke(); x.restore();
      return;
    }
    // bloom: a small flower, fruit: small berries (top-right corner)
    const bx = cx + s - this.cell * 0.2; const by = cy + this.cell * 0.2;
    x.save(); x.strokeStyle = INK; x.fillStyle = INK; x.lineWidth = Math.max(1, this.cell * 0.03);
    if (stage === 'bloom') {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; x.beginPath(); x.arc(bx + Math.cos(a) * this.cell * 0.05, by + Math.sin(a) * this.cell * 0.05, this.cell * 0.035, 0, Math.PI * 2); x.stroke(); }
    } else if (stage === 'fruit') {
      for (const [dx, dy] of [[-0.04, 0], [0.04, 0.02], [0, -0.05]]) { x.beginPath(); x.arc(bx + dx * this.cell, by + dy * this.cell, this.cell * 0.035, 0, Math.PI * 2); x.fill(); }
    }
    x.restore();
  }

  drawBoard(x, t, live) {
    const st = this.state;
    const s = this.cell;
    const [x0, z0, x1, z1] = landRect(st);
    // locked preview first, then the open land
    for (const c of this.locked || []) { const [cx, cy] = this.cellXY(c.x, c.z); this.drawTile(x, cx, cy, s, 'G', true); }
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const [cx, cy] = this.cellXY(gx, gz);
        this.drawTile(x, cx, cy, s, terrainAt(st, gx, gz), false);
      }
    }
    if (live && this.spots) {
      for (const sp of this.spots) {
        const [cx, cy] = this.cellXY(sp.x, sp.z);
        const sz = s * this.spotSize;
        x.save(); x.setLineDash([s * 0.1, s * 0.07]); x.strokeStyle = INK; x.lineWidth = Math.max(1.5, s * 0.05);
        roundRect(x, cx + s * 0.14, cy + s * 0.14, sz - s * 0.28, sz - s * 0.28, s * 0.14); x.stroke(); x.restore();
      }
    }
    for (const p of st.plants) {
      if (p.stored || p.wall) continue;
      if (live && this.ghost && this.ghost.spec.type === 'plant' && this.ghost.spec.plant.id === p.id) { this.drawPlant(x, p, t, 0.25); continue; }
      this.drawPlant(x, p, t);
    }
    if (!live) return;
    if (this.ghost && this.ghost.spec.type === 'plant') {
      const g = this.ghost;
      const ghostPlant = { ...g.spec.plant, x: g.spot.x, z: g.spot.z };
      this.drawPlant(x, ghostPlant, t, 0.6);
      const size = PLANT_MAP[ghostPlant.species].size;
      const [cx, cy] = this.cellXY(g.spot.x, g.spot.z);
      x.save(); x.lineWidth = Math.max(2, s * 0.07); x.strokeStyle = g.valid ? INK : WARN;
      roundRect(x, cx + s * 0.04, cy + s * 0.04, s * size - s * 0.08, s * size - s * 0.08, s * 0.22); x.stroke(); x.restore();
    }
    if (this.selected) {
      const p = st.plants.find((q) => q.id === this.selected);
      if (p && !p.stored && !p.wall) {
        const size = PLANT_MAP[p.species].size;
        const [cx, cy] = this.cellXY(p.x, p.z);
        const k = 1 + Math.sin(t / 160) * 0.02;
        const w = s * size * k; const o = (s * size - w) / 2;
        x.save(); x.lineWidth = Math.max(2.5, s * 0.09); x.strokeStyle = INK;
        roundRect(x, cx + o + s * 0.02, cy + o + s * 0.02, w - s * 0.04, w - s * 0.04, s * 0.24); x.stroke(); x.restore();
      }
    }
    // red "!" on plants that will wither soon
    for (const p of st.plants) {
      if (p.stored || p.wall || p.dead) continue;
      const stt = plantStatus(st, p, this.now || Date.now());
      if (!stt.warn) continue;
      const size = PLANT_MAP[p.species].size;
      const [cx, cy] = this.cellXY(p.x + size, p.z);
      const r = s * 0.17 * (1 + Math.abs(Math.sin(t / (stt.urgent ? 120 : 260))) * 0.15);
      x.save();
      x.fillStyle = WARN; x.beginPath(); x.arc(cx - s * 0.16, cy + s * 0.16, r, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff'; x.font = `900 ${Math.round(r * 1.4)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(stt.urgent ? '!!' : '!', cx - s * 0.16, cy + s * 0.17);
      x.restore();
    }
  }

  drawRain(x, t) {
    x.save();
    x.strokeStyle = RAIN; x.fillStyle = RAIN; x.lineCap = 'round';
    x.lineWidth = Math.max(1.5, this.cell * 0.045);
    const dt = 16;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += d.vy * dt;
      if (d.y > this.h + 20) { this.drops.splice(i, 1); continue; }
      if (d.round) { x.beginPath(); x.arc(d.x, d.y, this.cell * 0.06, 0, Math.PI * 2); x.stroke(); }
      else { x.beginPath(); x.moveTo(d.x, d.y); x.lineTo(d.x, d.y + d.len); x.stroke(); }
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

  // A PNG of the open land only (no selection, no warnings), for the camera
  capture() {
    const [x0, z0, x1, z1] = landRect(this.state);
    const cell = 96;
    const pad = 24;
    const cv = document.createElement('canvas');
    cv.width = (x1 - x0 + 1) * cell + pad * 2;
    cv.height = (z1 - z0 + 1) * cell + pad * 2;
    const x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height);
    const saved = { cell: this.cell, ox: this.ox, oy: this.oy, locked: this.locked };
    this.cell = cell; this.ox = pad - x0 * cell; this.oy = pad - z0 * cell; this.locked = [];
    this.drawBoard(x, performance.now() + 1e6, false);
    Object.assign(this, saved);
    return cv.toDataURL('image/png');
  }
}
