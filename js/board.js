// 3D board for Simple Water Town: a field of soft, rounded triangle tiles with plants as
// paper cut-outs standing up on them (2.5D). One finger turns the view like a globe around a
// fixed centre; two fingers move the map and pinch to zoom.
// Game rules still use the square (x, z) cells; each cell is drawn as one triangle, pointing up
// and down in turn, so a cell shares an edge with its left, right and one vertical neighbour.
// Same interface as before (sync, select, showSpots, setGhost, rain, sparkle, puff, capture…).
import * as THREE from '../vendor/three.module.min.js';
import { GRID, PLANT_MAP, PLANT_ICONS, LAND_LEVELS, HOUSE_CELLS, DOOR_CELL, characterOf } from './data.js';
import { buildIndex, terrainAt, plantStage, plantStatus, landCells, nextLandCells, realmOf, isHouse, decorShown } from './game.js';
import { buildHouse, HOUSE, DOOR_IN } from './house.js';
import { PLANT_ART, plantPose } from './plantArt.js';
import { createDeco, updateDeco, disposeDeco, houseSafeTurn } from './paperDeco.js';

const BG = '#e8e8e8';
const INK = '#2b2b2b';
const SOFT = '#b3b3b3';
const ACCENT = '#009087';
const RAIN = '#2f7cf6';
const WARN = '#e5383b';
const H = GRID / 2;

// Quiet tone differences instead of patterns. Water is pale blue (a little deeper for the sea trench).
const TONES = {
  town: { G: '#ececec', S: '#e6e1d8', W: '#d4e8f5' },
  forest: { G: '#ececec', S: '#e2e2e2', W: '#d4e8f5' },
  sea: { G: '#e5e8ee', S: '#ebe6dc', W: '#c6def0' },
};

/* -------------------------------------------------------------- triangle grid */
const ROW = Math.sqrt(3) / 2;   // row height for triangles with side 1
const LAND_TOP = 0.16;          // height of a land tile
const WATER_TOP = 0.05;         // water tiles sit lower, like a shallow well
const GAP = 0.05;               // space between tiles
const UNIT = 0.95;              // world size of one "tile unit" for the plant art
const DEF_PHI = 0.86;           // default tilt (angle from straight down)
const PHI_MIN = 0.08; const PHI_MAX = 1.36;
const ZOOM_MIN = 0.6; const ZOOM_MAX = 3.5;

// the middle of every map: the point the six house triangles share
const HOUSE_CENTER = [3, 5 * ROW];
const HOUSE_TILE = '#f3f3f3';

const isUp = (x, z) => ((x + z) % 2 + 2) % 2 === 0;
// the three corners of cell (x, z) on the ground, as [worldX, worldZ]
export function triVerts(x, z) {
  const l = x / 2; const zt = z * ROW; const zb = (z + 1) * ROW;
  return isUp(x, z) ? [[l, zb], [l + 1, zb], [l + 0.5, zt]] : [[l, zt], [l + 1, zt], [l + 0.5, zb]];
}
const centroid = (v) => [(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3];
function inTri(px, pz, v) {
  const s = (a, b, c) => (a[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (a[1] - c[1]);
  const p = [px, pz];
  const d1 = s(p, v[0], v[1]); const d2 = s(p, v[1], v[2]); const d3 = s(p, v[2], v[0]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
// which cell is under a ground point (grid coordinates, before centring)?
function cellAtGround(gx, gz) {
  const z = Math.floor(gz / ROW);
  const x0 = Math.floor(gx * 2) - 2;
  for (let x = x0; x <= x0 + 3; x++) if (inTri(gx, gz, triVerts(x, z))) return { x, z };
  return null;
}
// the outline of a group of cells: the edges that only one of them has
function outline(cells) {
  const key = (a, b) => [a, b].map((p) => p.map((n) => n.toFixed(3)).join(',')).sort().join('|');
  const edges = new Map();
  for (const [x, z] of cells) {
    const v = triVerts(x, z);
    for (let i = 0; i < 3; i++) {
      const a = v[i]; const b = v[(i + 1) % 3]; const k = key(a, b);
      if (edges.has(k)) edges.delete(k); else edges.set(k, [a, b]);
    }
  }
  return [...edges.values()];
}
const footprint = (x, z, size) => { const out = []; for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) out.push([x + i, z + j]); return out; };

// a triangle with rounded corners, shrunk towards its middle
function roundedTriangle(v, inset, r) {
  const c = centroid(v);
  const pts = v.map(([x, z]) => {
    const dx = x - c[0]; const dz = z - c[1]; const d = Math.hypot(dx, dz);
    return [x - (dx / d) * inset, z - (dz / d) * inset];
  });
  const shape = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const p = pts[(i + 2) % 3]; const q = pts[i]; const n = pts[(i + 1) % 3];
    const toward = (a, b) => { const dx = b[0] - a[0]; const dz = b[1] - a[1]; const d = Math.hypot(dx, dz); return [a[0] + (dx / d) * r, a[1] + (dz / d) * r]; };
    const a = toward(q, p); const b = toward(q, n);
    // shape space: (x, -z), so after turning it flat the tile lies on the XZ ground
    if (i === 0) shape.moveTo(a[0], -a[1]); else shape.lineTo(a[0], -a[1]);
    shape.quadraticCurveTo(q[0], -q[1], b[0], -b[1]);
  }
  shape.closePath();
  return shape;
}

/* -------------------------------------------------------------- line-art icons */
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

// A paper cut-out of the icon: the line art on a white card that follows its outline
// (holes filled in), with a soft grey cut edge. The icon fills ICON_BOX of the card.
const PAPER = 256; const ICON_BOX = 196; const ICON_TOP = 48; const BORDER = 11;
const paperCache = new Map();
function paperTexture(species, shiny, dead) {
  const img = sprite(species, shiny);
  const key = `${species}|${shiny ? 1 : 0}|${dead ? 1 : 0}`;
  if (paperCache.has(key)) return paperCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = PAPER;
  const x = c.getContext('2d');
  const left = (PAPER - ICON_BOX) / 2;
  // white silhouette of the lines
  const sil = document.createElement('canvas'); sil.width = sil.height = PAPER;
  const s = sil.getContext('2d');
  if (img.width) s.drawImage(img, left, ICON_TOP, ICON_BOX, ICON_BOX);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(0, 0, PAPER, PAPER);
  // grow it into a card, then fill every hole that does not reach the outside
  const card = document.createElement('canvas'); card.width = card.height = PAPER;
  const k = card.getContext('2d');
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.drawImage(sil, Math.cos(a) * BORDER, Math.sin(a) * BORDER); }
  k.drawImage(sil, 0, 0);
  const data = k.getImageData(0, 0, PAPER, PAPER); const d = data.data;
  const outside = new Uint8Array(PAPER * PAPER); const stack = [];
  for (let i = 0; i < PAPER; i++) stack.push(i, (PAPER - 1) * PAPER + i, i * PAPER, i * PAPER + PAPER - 1);
  while (stack.length) {
    const p = stack.pop();
    if (outside[p] || d[p * 4 + 3] > 100) continue;
    outside[p] = 1;
    const px = p % PAPER; const py = (p / PAPER) | 0;
    if (px > 0) stack.push(p - 1); if (px < PAPER - 1) stack.push(p + 1);
    if (py > 0) stack.push(p - PAPER); if (py < PAPER - 1) stack.push(p + PAPER);
  }
  for (let p = 0; p < PAPER * PAPER; p++) if (!outside[p]) { d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = 255; d[p * 4 + 3] = 255; }
  k.putImageData(data, 0, 0);
  // cut edge, card, line art
  x.save(); x.filter = 'blur(0.6px)';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.drawImage(card, Math.cos(a) * 2.2, Math.sin(a) * 2.2); }
  x.restore();
  x.globalCompositeOperation = 'source-in'; x.fillStyle = dead ? '#c9c9c9' : '#cfcfcf'; x.fillRect(0, 0, PAPER, PAPER);
  x.globalCompositeOperation = 'source-over';
  x.drawImage(card, 0, 0);
  if (dead) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#e3e3e3'; x.fillRect(0, 0, PAPER, PAPER); x.globalCompositeOperation = 'source-over'; }
  x.globalAlpha = dead ? 0.3 : shiny ? 1 : 0.88;
  if (img.width) x.drawImage(img, left, ICON_TOP, ICON_BOX, ICON_BOX);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (img.naturalWidth || img.width) paperCache.set(key, tex); // don't keep a placeholder
  return tex;
}

// plant height as a share of the tile unit, by growth stage
const STAGE_SIZE = { rotten: 0.5, mound: 0.4, sprout: 0.47, young: 0.52, mature: 0.56, bloom: 0.58, fruit: 0.6, dead: 0.5 };
// the paper is a little bigger than the icon (white border around it)
const PAPER_SCALE = PAPER / ICON_BOX;
const PAPER_FOOT = (PAPER - ICON_TOP - ICON_BOX) / PAPER; // card below the icon's bottom line

const paperGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const moundGeo = new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const lumpGeo = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const tileGeoCache = new Map();

/* -------------------------------------------------------------- gardeners */
// A gardener is a paper cut-out too, animated from a 4x4 sheet of frames (frame 0 = resting pose).
const CHAR_H = 1.05;        // paper height in world units (a bit taller than the plants; fits the door)
const CHAR_FOOT = 0.045;    // empty card below the feet, as a share of the height
const HOP_STEP = 0.26;      // distance of one hop
const HOP_MS = 520;         // one slow hop
const ACT_MS = 105;         // one frame of the animation
// The gardener keeps out of the house: it stands at least STAND_R from the middle (house radius
// with decorations + half its paper's width) and hops around the house, never through it.
const STAND_R = 1.06;
const ROUTE_R = 1.1;
const DOOR_STEP = new THREE.Vector3(0, HOUSE.base, STAND_R); // the first stop out of the door
// shortest distance from the house's middle to the ground path a -> b
function pathGap(a, b) {
  const dx = b.x - a.x; const dz = b.z - a.z; const L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, -(a.x * dx + a.z * dz) / L)) : 0;
  return Math.hypot(a.x + dx * t, a.z + dz * t);
}
// the stops on the way from a to b: straight if that clears the house, else around it along a circle
function routeAround(a, b) {
  if (pathGap(a, b) >= STAND_R - 0.01) return [b.clone()];
  const a0 = Math.atan2(a.x, a.z);
  let da = Math.atan2(b.x, b.z) - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(da) / 0.4));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const ang = a0 + (da * i) / n;
    pts.push(new THREE.Vector3(Math.sin(ang) * ROUTE_R, a.y + ((b.y - a.y) * i) / n, Math.cos(ang) * ROUTE_R));
  }
  pts.push(b.clone());
  return pts;
}
const sheets = new Map();
function charSheet(def) {
  if (!sheets.has(def.id)) {
    const entry = { tex: null, alpha: null };
    const tex = new THREE.TextureLoader().load(def.sheet, (t) => {
      const img = t.image; const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      entry.alpha = { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
      entry.ready = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(0.25, 0.25);
    tex.anisotropy = 4;
    entry.tex = tex;
    sheets.set(def.id, entry);
  }
  return sheets.get(def.id);
}

function roundRect(x, c, y, w, h, r) {
  x.beginPath();
  if (x.roundRect) x.roundRect(c, y, w, h, r);
  else { x.moveTo(c + r, y); x.arcTo(c + w, y, c + w, y + h, r); x.arcTo(c + w, y + h, c, y + h, r); x.arcTo(c, y + h, c, y, r); x.arcTo(c, y, c + w, y, r); x.closePath(); }
}

export class Board {
  constructor(container, { onTap, insets, onView } = {}) {
    this.container = container;
    this.onTap = onTap;
    this.onView = onView;
    this.insets = insets || (() => ({ top: 0, bottom: 0 }));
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
    this.pointers = new Map();
    this.gesture = null;
    // the view: a globe around `target`; zoom 1 = the whole land fits
    this.theta = 0; this.phi = DEF_PHI; this.zoom = 1;
    this.target = new THREE.Vector3();
    this.fitDist = 10;

    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    r.setClearColor(BG, 1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = r.domElement;
    this.canvas.className = 'board-canvas';
    container.appendChild(this.canvas);
    this.overlay = document.createElement('canvas');
    this.overlay.className = 'board-overlay';
    container.appendChild(this.overlay);
    this.ctx = this.overlay.getContext('2d');

    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xbdbdbd, 2.2));
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0006;
    const sc = sun.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 30;
    scene.add(sun); scene.add(sun.target);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.1 }));
    ground.receiveShadow = true;
    scene.add(ground);
    this.tiles = new THREE.Group(); scene.add(this.tiles);
    this.plants = new THREE.Group(); scene.add(this.plants);
    this.decos = new THREE.Group(); scene.add(this.decos); // sparkles, bubbles, marks… (not tappable)
    this.ghostGroup = new THREE.Group(); scene.add(this.ghostGroup);
    // outlines (selection, free spots, the spot being tried, next land) lie on the tiles, under the plants
    this.marks = new THREE.Group(); scene.add(this.marks);
    this.selMark = null;
    // the house in the middle and its gardener
    this.houseGroup = new THREE.Group(); scene.add(this.houseGroup);
    this.char = null;
    this.bubble = null;
    this.floats = [];
    this.entries = [];
    this.raycaster = new THREE.Raycaster();
    this.offset = [0, 0];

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
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px`;
    this.overlay.width = Math.round(w * this.dpr); this.overlay.height = Math.round(h * this.dpr);
    this.overlay.style.width = `${w}px`; this.overlay.style.height = `${h}px`;
    this.w = w; this.h = h;
    this.layout();
  }

  // the cells the view is fitted to: the land plus the next expansion
  viewCells() {
    if (!this.state) return LAND_LEVELS[LAND_LEVELS.length - 1].cells;
    const lvl = Math.min(this.state.landLevel + 1, LAND_LEVELS.length - 1);
    return LAND_LEVELS[lvl].cells;
  }

  // grid ground point -> world point (the board is centred on the origin)
  world(gx, gz, y = 0) { return new THREE.Vector3(gx - this.offset[0], y, gz - this.offset[1]); }

  // fit the whole (next) land into the free area between the HUD and the drink button
  layout() {
    const cells = this.fitCells || this.viewCells();
    this.viewSet = new Set(this.viewCells().map(([x, z]) => `${x},${z}`));
    let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
    for (const [x, z] of cells) for (const [a, b] of triVerts(x, z)) {
      minX = Math.min(minX, a); maxX = Math.max(maxX, a); minZ = Math.min(minZ, b); maxZ = Math.max(maxZ, b);
    }
    // the board is always centred on the house (the middle of every map)
    if (!this.fitCells) {
      this.offset = HOUSE_CENTER.slice();
      this.half = [Math.max(maxX - HOUSE_CENTER[0], HOUSE_CENTER[0] - minX), Math.max(maxZ - HOUSE_CENTER[1], HOUSE_CENTER[1] - minZ)];
    }
    const fc = new THREE.Vector3((minX + maxX) / 2 - this.offset[0], 0, (minZ + maxZ) / 2 - this.offset[1]);
    this.fitCenter = fc;
    const ins = this.insets();
    const top = ins.top + 8; const availH = Math.max(120, this.h - ins.top - ins.bottom - 16);
    this.area = { top, availH, cy: top + availH / 2 };
    const cam = this.camera;
    cam.aspect = this.w / this.h;
    // move the picture's centre to the middle of the free area
    cam.setViewOffset(this.w, this.h, 0, this.h / 2 - this.area.cy, this.w, this.h);
    // find the distance at which every corner (and the plant tops) fits, at the default view
    const hx = (maxX - minX) / 2; const hz = (maxZ - minZ) / 2;
    const corners = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, 0.4]) corners.push(new THREE.Vector3(fc.x + sx * hx, y, fc.z + sz * hz));
    corners.push(new THREE.Vector3(0, HOUSE.top, 0)); // the top of the house roof
    const fits = (dist) => {
      this.placeCamera(dist, 0, DEF_PHI, fc);
      for (const c of corners) {
        const p = c.clone().project(cam);
        const sx = (p.x + 1) / 2 * this.w; const sy = (1 - p.y) / 2 * this.h;
        if (sx < 14 || sx > this.w - 14 || sy < top || sy > top + availH || p.z > 1) return false;
      }
      return true;
    };
    let lo = 1; let hi = 60;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    this.fitDist = hi;
    this.applyView();
  }

  placeCamera(dist, theta, phi, target) {
    const cam = this.camera;
    cam.position.set(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta),
    );
    cam.up.set(0, 1, 0);
    cam.lookAt(target);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  applyView() {
    this.resting = false;
    this.phi = Math.max(PHI_MIN, Math.min(PHI_MAX, this.phi));
    this.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, this.zoom));
    // keep the centre over the land
    const [hx, hz] = this.half || [3, 3];
    this.target.x = Math.max(-hx, Math.min(hx, this.target.x));
    this.target.z = Math.max(-hz, Math.min(hz, this.target.z));
    this.placeCamera(this.fitDist / this.zoom, this.theta, this.phi, this.target);
    // the sun follows the land, from the upper left
    this.sun.position.set(this.target.x - 3, 7, this.target.z - 2);
    this.sun.target.position.copy(this.target);
    this.onView?.(this.isZoomed());
  }

  // "zoomed" = the view differs from the fitted, straight-on view (shows the reset button)
  isZoomed() {
    const turned = Math.abs(Math.atan2(Math.sin(this.theta), Math.cos(this.theta))) > 0.02;
    return Math.abs(this.zoom - 1) > 0.02 || turned || Math.abs(this.phi - DEF_PHI) > 0.02 || this.target.lengthSq() > 0.0004;
  }

  resetView() { this.theta = 0; this.phi = DEF_PHI; this.zoom = 1; this.target.set(0, 0, 0); this.applyView(); }

  zoomStep(dir) { this.zoom *= dir > 0 ? 1.4 : 1 / 1.4; this.applyView(); }

  // turn the globe: drag across = spin around, drag up/down = tilt
  rotateBy(dx, dy) {
    this.theta -= (Math.PI * dx) / this.h;
    this.phi -= (Math.PI * dy) / this.h;
    this.applyView();
  }

  // move the map so the ground under the fingers follows them
  panBy(dx, dy) {
    const dist = this.fitDist / this.zoom;
    const perPx = (2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.h;
    const sx = Math.cos(this.theta); const sz = -Math.sin(this.theta);           // screen right on the ground
    const fx = -Math.sin(this.theta); const fz = -Math.cos(this.theta);          // screen up on the ground
    const k = perPx; const kz = perPx / Math.max(0.35, Math.cos(this.phi));
    this.target.x += -dx * k * sx + dy * kz * fx;
    this.target.z += -dx * k * sz + dy * kz * fz;
    this.applyView();
  }

  /* ------------------------------------------------------- gestures */
  bindGestures() {
    const c = this.canvas;
    const local = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pair = () => { const [a, b] = [...this.pointers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      try { c.setPointerCapture(e.pointerId); } catch { /* not supported */ }
      this.pointers.set(e.pointerId, local(e));
      // a mouse can pan with the right button or with shift held
      const pan = e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey);
      if (this.pointers.size === 1) this.gesture = { start: local(e), moved: false, multi: false, pan };
      else if (this.pointers.size === 2) this.gesture = { ...(this.gesture || {}), multi: true, moved: true, pinch: { ...pair(), zoom: this.zoom } };
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const prev = this.pointers.get(e.pointerId);
      const cur = local(e);
      this.pointers.set(e.pointerId, cur);
      const g = this.gesture; if (!g) return;
      if (this.pointers.size >= 2 && g.pinch) {
        const p = pair();
        this.zoom = g.pinch.zoom * (p.d / g.pinch.d);
        this.panBy(p.mx - g.pinch.mx, p.my - g.pinch.my);
        g.pinch.mx = p.mx; g.pinch.my = p.my;
        return;
      }
      if (!g.moved && Math.hypot(cur[0] - g.start[0], cur[1] - g.start[1]) > 8) g.moved = true;
      if (!g.moved) return;
      if (g.multi || g.pan) this.panBy(cur[0] - prev[0], cur[1] - prev[1]);
      else this.rotateBy(cur[0] - prev[0], cur[1] - prev[1]);
    });
    const end = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      const g = this.gesture;
      if (this.pointers.size === 0) {
        this.gesture = null;
        if (g && !g.moved && !g.multi && e.type === 'pointerup') this.handleTap(e);
      } else if (g && g.pinch) {
        // one finger lifted: the other one keeps moving the map, never taps
        g.pinch = null;
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) { this.zoom *= Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)); this.applyView(); }
      else this.panBy(-e.deltaX, -e.deltaY);
    }, { passive: false });
  }

  // screen position of a world point
  screen(v) {
    const p = v.clone().project(this.camera);
    return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h, p.z];
  }
  topOf(x, z) { return terrainAt(this.state, x, z) === 'W' ? WATER_TOP : LAND_TOP; }
  // screen position of the middle of cell (floor(x), floor(z)), on top of the tile
  cellXY(x, z) {
    const cx = Math.floor(x); const cz = Math.floor(z);
    const [gx, gz] = centroid(triVerts(cx, cz));
    const [sx, sy] = this.screen(this.world(gx, gz, this.state ? this.topOf(cx, cz) : LAND_TOP));
    return [sx, sy];
  }
  // screen position of a plant's paper (its middle), handy for taps
  plantXY(id) {
    const e = this.entries.find((q) => q.p.id === id);
    if (!e) return null;
    const [sx, sy] = this.screen(e.base.clone().add(new THREE.Vector3(0, e.h * 0.5, 0)));
    return [sx, sy];
  }

  // screen position of the middle of the little house (it always stands at the world origin)
  houseXY() { return this.screen(new THREE.Vector3(0, HOUSE.top * 0.45, 0)); }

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
    this.locked = nextLandCells(state);
    this.key = `${this.realm}|${state.landLevel}|${this.locked.length}`;
    const newRealm = !prevKey || prevKey.split('|')[0] !== this.realm;
    if (prevKey && newRealm) { this.theta = 0; this.phi = DEF_PHI; this.zoom = 1; this.target.set(0, 0, 0); } // a new realm starts fitted
    if (prevKey !== this.key) { this.layout(); this.buildTiles(); }
    const houseKey = `${this.realm}|${decorShown(state).join(',')}`;
    if (houseKey !== this.houseKey) { this.houseKey = houseKey; this.buildHouseMesh(); }
    if (newRealm) this.setCharacter(characterOf(this.realm));
    this.buildPlants();
    if (this.selected && !state.plants.some((p) => p.id === this.selected)) this.selected = null;
    this.buildMarks();
  }

  select(id) { this.resting = false; this.selected = id || null; this.buildMarks(); }
  showSpots(spots, size = 1) { this.resting = false; this.spots = spots.filter((s) => !s.wall); this.spotSize = size; this.buildMarks(); }
  setGhost(spec, spot, valid) {
    this.resting = false;
    this.ghost = spec && spot && !spot.wall ? { spec, spot, valid } : null;
    this.buildGhost();
  }
  clearOverlay() { this.resting = false; this.spots = null; this.ghost = null; this.buildGhost(); this.buildMarks(); }

  /* ------------------------------------------------------------- tiles */
  tileGeo(x, z, water) {
    const key = `${x},${z},${water ? 1 : 0}`;
    if (!tileGeoCache.has(key)) {
      const v = triVerts(x, z);
      const top = water ? WATER_TOP : LAND_TOP;
      const bevel = water ? 0.012 : 0.035;
      const geo = new THREE.ExtrudeGeometry(roundedTriangle(v, GAP + 0.06 + bevel, 0.13), {
        depth: top - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, bevel, 0);
      tileGeoCache.set(key, geo);
    }
    return tileGeoCache.get(key);
  }

  buildTiles() {
    for (const m of this.tiles.children) m.material.dispose();
    this.tiles.clear();
    const st = this.state;
    const tone = TONES[this.realm] || TONES.town;
    for (const [x, z] of landCells(st)) {
      const house = isHouse(x, z);
      const t = house ? 'G' : terrainAt(st, x, z);
      const water = t === 'W';
      const mesh = new THREE.Mesh(this.tileGeo(x, z, water), new THREE.MeshLambertMaterial({ color: house ? HOUSE_TILE : tone[t] || tone.G }));
      mesh.position.set(-this.offset[0], 0, -this.offset[1]);
      mesh.castShadow = !water; mesh.receiveShadow = true;
      mesh.userData.cell = { x, z };
      this.tiles.add(mesh);
    }
  }

  /* ------------------------------------------------------------- plants */
  plantBase(p) {
    const size = PLANT_MAP[p.species].size;
    let gx = 0; let gz = 0; let top = 0;
    const cells = footprint(p.x, p.z, size);
    for (const [x, z] of cells) { const c = centroid(triVerts(x, z)); gx += c[0]; gz += c[1]; top = Math.max(top, this.topOf(x, z)); }
    return this.world(gx / cells.length, gz / cells.length, top);
  }

  makePaper(p, opacity = 1) {
    const mat = new THREE.MeshBasicMaterial({ map: paperTexture(p.species, p.shiny, p.dead), alphaTest: 0.5, side: THREE.DoubleSide });
    if (opacity < 1) { mat.transparent = true; mat.opacity = opacity; mat.depthWrite = false; mat.alphaTest = 0.05; }
    const mesh = new THREE.Mesh(paperGeo, mat);
    mesh.rotation.order = 'YXZ';
    if (opacity >= 1) {
      mesh.castShadow = true;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: 0.5 });
    }
    return mesh;
  }

  makeEntry(p, opacity = 1) {
    const sp = PLANT_MAP[p.species];
    const stage = plantStage(p);
    const k = STAGE_SIZE[stage] * (1 + Math.min(p.perfectDays || 0, 8) * 0.012);
    const unit = UNIT * sp.size;
    const base = this.plantBase(p);
    let obj; let kind = 'paper';
    if (stage === 'rotten') { // humus: a dark little heap of rotten leaves
      kind = 'heap';
      obj = new THREE.Group();
      const dark = new THREE.MeshLambertMaterial({ color: '#4a443e' });
      const light = new THREE.MeshLambertMaterial({ color: '#7d7468' });
      const r = 0.16 * sp.size;
      for (const [dx, dz, s, m] of [[0, 0, 1, dark], [-0.55, 0.25, 0.7, dark], [0.55, 0.2, 0.75, dark], [0.1, -0.5, 0.65, dark],
        [-0.25, -0.1, 0.22, light], [0.3, -0.25, 0.18, light], [0.45, 0.35, 0.2, light], [-0.5, 0.45, 0.16, light]]) {
        const lump = new THREE.Mesh(lumpGeo, m);
        const lift = m === light ? 0.55 * r : 0;
        lump.position.set(dx * r, lift, dz * r);
        lump.scale.set(s * r, s * r * (m === light ? 0.8 : 0.55), s * r);
        lump.castShadow = true;
        obj.add(lump);
      }
    } else if (stage === 'mound' || (p.dead && p.mound)) { // a little bump in the soil: something is about to grow
      kind = 'mound';
      const mat = new THREE.MeshLambertMaterial({ color: '#d3cfc7' });
      if (p.dead) { mat.transparent = true; mat.opacity = 0.35; }
      obj = new THREE.Mesh(moundGeo, mat);
      obj.scale.set(sp.size, 0.62 * sp.size, sp.size);
      obj.castShadow = true;
    } else {
      obj = this.makePaper(p, opacity);
    }
    obj.position.copy(base);
    obj.traverse((o) => { o.userData.pid = p.id; });
    const iconH = k * unit;
    return { p, obj, kind, base, k, unit, h: iconH, iconH, stage, size: sp.size };
  }

  buildPlants() {
    for (const e of this.entries) { disposeDeco(e.deco, this.decos); e.deco = null; }
    for (const e of this.entries) e.obj.traverse((o) => { if (o.material) { if (o.customDepthMaterial) o.customDepthMaterial.dispose(); o.material.dispose(); } });
    this.plants.clear();
    this.entries = [];
    for (const p of this.state.plants) {
      if (p.stored || p.wall) continue;
      const moving = this.ghost && this.ghost.spec.type === 'plant' && this.ghost.spec.plant.id === p.id;
      const e = this.makeEntry(p, moving ? 0.25 : 1);
      this.entries.push(e);
      this.plants.add(e.obj);
    }
  }

  buildGhost() {
    for (const o of this.ghostGroup.children) o.traverse((m) => m.material?.dispose());
    this.ghostGroup.clear();
    if (this.ghostEntry) disposeDeco(this.ghostEntry.deco, this.decos);
    this.ghostEntry = null;
    if (this.state && this.entries.length) {
      // the plant being moved fades where it stands
      const movingId = this.ghost?.spec.type === 'plant' ? this.ghost.spec.plant.id : null;
      for (const e of this.entries) {
        if (e.kind !== 'paper') continue;
        const fade = e.p.id === movingId;
        e.obj.material.transparent = fade; e.obj.material.opacity = fade ? 0.25 : 1; e.obj.material.depthWrite = !fade;
      }
    }
    if (!this.ghost || this.ghost.spec.type !== 'plant' || !this.state) return;
    const g = this.ghost;
    const e = this.makeEntry({ ...g.spec.plant, x: g.spot.x, z: g.spot.z }, 0.6);
    this.ghostEntry = e;
    this.ghostGroup.add(e.obj);
    this.buildMarks();
  }

  /* ------------------------------------------------------------- outlines */
  // A flat ribbon along the outline of some cells, lying just on top of their tiles.
  // Being part of the 3D scene, plants standing in front of it hide it, as they should.
  ribbon(cells, { shrink = 0.9, width = 0.04, color = ACCENT, opacity = 1, dash = null, ground = false } = {}) {
    const n = cells.length;
    const c0 = cells.reduce((a, [cx, cz]) => { const c = centroid(triVerts(cx, cz)); return [a[0] + c[0] / n, a[1] + c[1] / n]; }, [0, 0]);
    const y = ground ? 0.004 : Math.max(...cells.map(([cx, cz]) => this.topOf(cx, cz))) + 0.004;
    const pos = []; const idx = [];
    const quad = (a, b) => {
      const dx = b[0] - a[0]; const dz = b[1] - a[1]; const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len; const uz = dz / len; const nx = -uz * width / 2; const nz = ux * width / 2;
      // stretch each piece by half a width so the corners close up
      const ax = a[0] - ux * width / 2; const az = a[1] - uz * width / 2; const bx = b[0] + ux * width / 2; const bz = b[1] + uz * width / 2;
      const i = pos.length / 3;
      for (const [px, pz] of [[ax + nx, az + nz], [ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz]]) pos.push(px - this.offset[0], y, pz - this.offset[1]);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    for (const [a0, b0] of outline(cells)) {
      const a = [c0[0] + (a0[0] - c0[0]) * shrink, c0[1] + (a0[1] - c0[1]) * shrink];
      const b = [c0[0] + (b0[0] - c0[0]) * shrink, c0[1] + (b0[1] - c0[1]) * shrink];
      if (!dash) { quad(a, b); continue; }
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const [on, off] = dash;
      // centre the dashes on each edge so every corner looks the same
      const count = Math.max(1, Math.round((len + off) / (on + off)));
      const step = len / count; const piece = step * on / (on + off);
      for (let k = 0; k < count; k++) {
        const s0 = (k * step + (step - piece) / 2) / len; const s1 = s0 + piece / len;
        quad([a[0] + (b[0] - a[0]) * s0, a[1] + (b[1] - a[1]) * s0], [a[0] + (b[0] - a[0]) * s1, a[1] + (b[1] - a[1]) * s1]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 1;
    this.marks.add(mesh);
    return mesh;
  }

  buildMarks() {
    for (const m of this.marks.children) { m.geometry.dispose(); m.material.dispose(); }
    this.marks.clear();
    this.selMark = null;
    this.resting = false;
    const st = this.state; if (!st) return;
    // land that the next expansion opens
    for (const c of this.locked || []) this.ribbon([[c.x, c.z]], { shrink: 0.78, width: 0.025, color: SOFT, dash: [0.07, 0.07], ground: true });
    if (this.spots) for (const sp of this.spots) this.ribbon(footprint(sp.x, sp.z, this.spotSize), { shrink: 0.7, width: 0.03, dash: [0.08, 0.055] });
    if (this.ghost && this.ghost.spec.type === 'plant') {
      const g = this.ghost; const size = PLANT_MAP[g.spec.plant.species].size;
      this.ribbon(footprint(g.spot.x, g.spot.z, size), { width: 0.045, color: g.valid ? ACCENT : WARN });
    }
    if (this.selected) {
      const p = st.plants.find((q) => q.id === this.selected);
      if (p && !p.stored && !p.wall) this.selMark = this.ribbon(footprint(p.x, p.z, PLANT_MAP[p.species].size), { width: 0.045 });
    }
  }

  /* ------------------------------------------------------------- input */
  handleTap(e) {
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left; const py = e.clientY - r.top;
    const ndc = new THREE.Vector2((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    if (!this.spots) {
      // the nearest thing under the finger: the gardener, the house or a plant (papers only where they are drawn)
      const targets = [...this.plants.children, this.houseGroup];
      if (this.char?.mesh.visible) targets.push(this.char.mesh);
      const hit = this.raycaster.intersectObjects(targets, true).find((h) => {
        const o = h.object;
        if (o.userData.character) return h.uv && this.charOpaqueAt(h.uv);
        if (o.userData.house) return true;
        return o.userData.pid && (!o.material.map || h.uv && this.opaqueAt(o.material.map, h.uv));
      });
      if (hit?.object.userData.character) { this.onTap?.({ kind: 'character' }); return; }
      if (hit?.object.userData.house) { this.onTap?.({ kind: 'house' }); return; }
      if (hit) { this.onTap?.({ kind: 'plant', id: hit.object.userData.pid }); return; }
    }
    // the ground under the finger (tile tops)
    const pt = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -LAND_TOP * 0.7), pt)) { this.onTap?.({ kind: 'none' }); return; }
    const gx = pt.x + this.offset[0]; const gz = pt.z + this.offset[1];
    const cell = cellAtGround(gx, gz);
    if (!cell || !this.viewSet?.has(`${cell.x},${cell.z}`)) { this.onTap?.({ kind: 'none' }); return; }
    const { x, z } = cell;
    if (isHouse(x, z) && !this.spots) { this.onTap?.({ kind: 'house' }); return; }
    // fractional square-cell coordinates, for choosing where a 2x2 plant goes
    const fx = 2 * gx - 0.5; const fz = gz / ROW; // a cell's middle is at x + 0.5
    const res = { kind: 'tile', cell: { x, z }, point: { x: Math.max(x, Math.min(x + 0.999, fx)) - H, z: fz - H } };
    if (this.spots) res.mark = this.spots.some((s) => s.x === x && s.z === z);
    if (!LAND_LEVELS[this.state.landLevel].set.has(`${x},${z}`)) res.locked = true;
    const p = this.idx.pAt.get(`${x},${z}`);
    if (p && !this.spots) { res.kind = 'plant'; res.id = p.id; }
    this.onTap?.(res);
  }

  // was a tap on the paper itself, not on the empty corner of its square?
  opaqueAt(tex, uv) {
    const c = tex.image; if (!c || !c.getContext) return true;
    if (!this.alphaCache) this.alphaCache = new WeakMap();
    let a = this.alphaCache.get(c);
    if (!a) { a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; this.alphaCache.set(c, a); }
    const ix = Math.min(c.width - 1, Math.max(0, Math.floor(uv.x * c.width)));
    const iy = Math.min(c.height - 1, Math.max(0, Math.floor((1 - uv.y) * c.height)));
    // a little slack around the card so thin plants are easy to hit
    for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
      const x = Math.min(c.width - 1, Math.max(0, ix + dx)); const y = Math.min(c.height - 1, Math.max(0, iy + dy));
      if (a[(y * c.width + x) * 4 + 3] > 40) return true;
    }
    return false;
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
    if (this.char && !this.char.hops.length && this.char.act == null) this.char.act = now + 350;
    for (const e of this.entries) {
      if (e.p.dead) continue;
      this.ripples.push({ e, r0: 0.12, r1: 0.34 * e.size, t: now + 350 + Math.random() * 450, dur: 700 });
    }
  }

  sparkle(id) {
    if (!this.reducedMotion.matches && this.state.plants.some((p) => p.id === id)) this.pops.set(id, performance.now());
  }

  // a soft grey puff where humus was cleared away
  puff(x, z) {
    if (this.reducedMotion.matches) return;
    const [gx, gz] = centroid(triVerts(x, z));
    this.puffs.push({ at: this.world(gx, gz, this.topOf(x, z) + 0.05), t: performance.now() });
  }

  /* ------------------------------------------------------------- animation */
  // pose every plant for time t; returns nothing, moves the meshes
  animate(t, still) {
    if (!this.capturing) this.updateChar(performance.now(), still);
    this.poseChar();
    const list = this.ghostEntry ? [...this.entries, this.ghostEntry] : this.entries;
    for (const e of list) {
      const p = e.p;
      let k = 1;
      if (!still && !p.dead && this.pops.has(p.id)) {
        const u = Math.max(0, (t - this.pops.get(p.id)) / 600);
        if (u < 1) k *= 1 + 0.13 * Math.sin(u * Math.PI * 2) * (1 - u);
      }
      let sy = 1;
      if (!still && !p.dead && t < this.bounceAt + 600 && t > this.bounceAt) sy = 1 - Math.sin(((t - this.bounceAt) / 600) * Math.PI) * 0.08;
      e.pose = null;
      if (e.kind === 'heap') { e.obj.scale.setScalar(k); e.h = 0.18 * e.size; continue; }
      if (e.kind === 'mound') { e.obj.scale.set(e.size * k, 0.62 * e.size * k * sy, e.size * k); e.h = 0.14 * e.size; continue; }
      const art = PLANT_ART[p.species];
      const pose = !still && !p.dead && this.state.plantMotion !== false && art ? plantPose(art, t, p.x, p.z) : null;
      e.pose = pose;
      const iconH = e.iconH * k;
      const paperH = iconH * PAPER_SCALE;
      const m = e.obj;
      const sx = pose ? 1 - pose.stretch * 0.58 : 1; const st = pose ? 1 + pose.stretch : 1;
      // always face the viewer like a paper stand-up (seen from above, lean back to stay readable),
      // but never so that the paper cuts into the house
      const [yaw, lean] = houseSafeTurn(HOUSE.clear, e.base.x, e.base.z, this.theta, Math.max(0, 0.95 - this.phi) * 0.8,
        0.43 * paperH * sx, paperH * st * sy);
      m.rotation.y = yaw;
      m.rotation.x = -lean;
      m.rotation.z = pose ? -pose.angle : 0;
      m.scale.set(paperH * sx, paperH * st * sy, 1);
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const lift = pose ? -pose.dy * e.k * e.unit : 0;
      m.position.copy(e.base).addScaledVector(right, pose ? pose.dx * e.k * e.unit : 0);
      m.position.y += lift - PAPER_FOOT * paperH * st * sy;
      e.h = iconH * st * sy + lift;
      e.lift = lift;
      // the paper's extras, in the paper's own plane so the scene hides them where it should
      const up = new THREE.Vector3(-Math.sin(lean) * Math.sin(yaw), Math.cos(lean), -Math.sin(lean) * Math.cos(yaw));
      const mid = m.position.clone().addScaledVector(up, paperH * st * sy * (PAPER_FOOT + ICON_BOX / PAPER / 2));
      if (!e.deco) e.deco = createDeco(this.decos);
      updateDeco(e.deco, {
        art, pose, mid, base: e.base, yaw, lean, unit: e.unit, k: e.k, size: e.size, stage: e.stage,
        dead: p.dead, shiny: p.shiny, alpha: e === this.ghostEntry ? 0.6 : 1,
        detail: !!pose && this.anchor(e).s >= 30,
      });
    }
  }

  /* ------------------------------------------------------------- overlay */
  // where to draw the 2D bits of a plant: the icon's middle on screen, and how many pixels one tile unit is
  anchor(e) {
    const mid = e.base.clone(); mid.y += (e.lift || 0) + (e.iconH * 0.5);
    const top = mid.clone(); top.y += e.unit * 0.5;
    const a = this.screen(mid); const b = this.screen(top);
    const px = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]) * 2); // pixels per tile unit
    return { x: a[0], y: a[1], u: px / e.size, s: px };
  }

  drawOverlay(t, still) {
    const x = this.ctx;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.clearRect(0, 0, this.w, this.h);
    x.lineCap = 'round'; x.lineJoin = 'round';
    // (the plants' sparkles, small moves and marks are 3D pieces now, see paperDeco.js;
    //  this flat layer only holds things that belong on top: badges, labels, rain, speech)
    // humus: a small tap badge on each; the first one also gets a "tap to clear" tag beside it
    let tagged = null;
    for (const e of this.entries) {
      if (e.kind !== 'heap') continue;
      const [cx, cy] = this.screen(e.base.clone().add(new THREE.Vector3(0, 0.32 * e.size, 0)));
      const pulse = 1 + Math.sin(t / 300) * 0.08;
      const br = Math.max(7, this.unitPx() * 0.1) * pulse;
      x.save();
      x.fillStyle = '#2b2b2b'; x.beginPath(); x.arc(cx, cy, br, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#ffffff'; x.lineWidth = Math.max(1, br * 0.18);
      x.beginPath(); x.arc(cx, cy, br * 0.42, 0, Math.PI * 2); x.stroke();
      x.restore();
      if (!tagged) tagged = { cx, cy, br };
    }
    if (tagged) { // drawn after every badge so it sits on top
      const { cx, cy, br } = tagged;
      const fs = Math.max(10, Math.min(15, this.unitPx() * 0.15));
      x.save();
      x.font = `800 ${fs}px Nunito, "PingFang TC", "Noto Sans TC", sans-serif`;
      const tw = x.measureText(this.labels.clear).width;
      const bw = tw + fs * 1.1; const bh = fs * 1.6;
      const bx = Math.min(cx + br + 4, this.w - bw - 4); const by = cy - bh / 2 + Math.sin(t / 300) * 2;
      x.globalAlpha = 0.93 + Math.sin(t / 300) * 0.07;
      x.fillStyle = '#2b2b2b'; roundRect(x, bx, by, bw, bh, bh / 2); x.fill();
      x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.fillText(this.labels.clear, bx + fs * 0.55, by + bh / 2 + 0.5);
      x.restore();
    }
    for (const { p, status } of this.warnings) {
      const e = this.entries.find((q) => q.p.id === p.id); if (!e) continue;
      const urgent = p.dead || status.urgent;
      let cx; let cy;
      if (e.kind === 'paper') { const a = this.anchor(e); cx = a.x + a.s * e.k * 0.5; cy = a.y - a.s * e.k * 0.5; }
      else [cx, cy] = this.screen(e.base.clone().add(new THREE.Vector3(0, 0.3, 0)));
      const r = Math.max(7, this.unitPx() * 0.11) * (1 + Math.abs(Math.sin(t / (urgent ? 120 : 260))) * 0.15);
      x.save();
      x.fillStyle = WARN; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff'; x.font = `900 ${Math.round(r * 1.4)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(urgent ? '!!' : '!', cx, cy + 1);
      x.restore();
    }
    this.drawPuffs(x, t);
    this.drawFloats(x, performance.now());
    if (!still) this.drawRain(x, t);
    this.drawBubble(x, performance.now());
  }

  // roughly how many pixels one tile unit is at the centre of the view
  unitPx() {
    const a = this.screen(this.target); const b = this.screen(this.target.clone().add(new THREE.Vector3(0, UNIT, 0)));
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }

  drawPuffs(x, t) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const f = this.puffs[i];
      const e = (t - f.t) / 600;
      if (e >= 1) { this.puffs.splice(i, 1); continue; }
      const [cx, cy] = this.screen(f.at); const u = this.unitPx();
      x.save(); x.globalAlpha = 1 - e; x.fillStyle = '#b3aca3';
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        x.beginPath(); x.arc(cx + Math.cos(a) * u * 0.35 * e, cy + Math.sin(a) * u * 0.35 * e * Math.cos(this.phi), u * 0.07 * (1 - e * 0.5), 0, Math.PI * 2); x.fill();
      }
      x.restore();
    }
  }

  drawRain(x, t) {
    x.save();
    x.strokeStyle = RAIN; x.lineCap = 'round';
    const u = this.unitPx();
    x.lineWidth = Math.max(1.5, u * 0.035);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const y = d.y + d.vy * (t - d.start);
      if (y > this.h + 20) { this.drops.splice(i, 1); continue; }
      x.beginPath();
      if (d.round) x.arc(d.x, y, Math.max(2.5, u * 0.045), 0, Math.PI * 2); else { x.moveTo(d.x, y); x.lineTo(d.x, y + d.len); }
      x.stroke();
    }
    // a ripple spreads on the ground around each plant: a flat circle seen at the view's tilt
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      if (t < r.t) continue;
      const e = (t - r.t) / r.dur;
      if (e >= 1 || !this.entries.includes(r.e)) { this.ripples.splice(i, 1); continue; }
      const [cx, cy] = this.screen(r.e.base);
      const rad = (r.r0 + (r.r1 - r.r0) * e) * u / UNIT;
      x.globalAlpha = 1 - e;
      x.beginPath(); x.ellipse(cx, cy, rad, Math.max(0.5, rad * Math.cos(this.phi)), 0, 0, Math.PI * 2); x.stroke();
      x.globalAlpha = 1;
    }
    x.restore();
  }

  render(t, still = false) {
    this.animate(t, still);
    if (this.selMark) this.selMark.material.opacity = still ? 1 : 0.75 + Math.sin(t / 180) * 0.25;
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(t, still);
  }

  loop(t) {
    requestAnimationFrame(this.loop);
    if (!this.state || document.hidden) return;
    const still = this.reducedMotion.matches;
    // Paint the final still frame once, then wait for a view or state change.
    const idleMotion = !still && (this.selected || this.warnings.length ||
      this.hasHumus || (this.hasDancers && this.state.plantMotion !== false));
    const rest = !idleMotion && !this.pops.size && !this.drops.length && !this.ripples.length &&
      !this.puffs.length && !this.floats.length && !this.charBusy(performance.now()) && t >= this.bounceAt + 600;
    if (rest && this.resting) return;
    // Keep gestures responsive, but don't repaint an idle garden at 120 Hz.
    if (!this.pointers.size && !this.drops.length && t - this.lastPaint < 32) return;
    if (!this.container.clientWidth) return;
    this.resting = rest;
    this.lastPaint = t;
    for (const [id, start] of this.pops) if (t - start >= 600) this.pops.delete(id);
    this.render(still ? 0 : t, still);
  }

  /* ------------------------------------------------------------- the house */
  buildHouseMesh() {
    for (const o of this.houseGroup.children) o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
    this.houseGroup.clear();
    this.houseGroup.add(buildHouse(decorShown(this.state)));
    this.resting = false;
  }

  /* ------------------------------------------------------------- the gardener */
  setCharacter(def) {
    if (this.char) { this.scene.remove(this.char.mesh); this.char.mesh.material.dispose(); this.char.mesh.customDepthMaterial.dispose(); }
    this.char = null; this.bubble = null;
    if (!def) return;
    const sheet = charSheet(def);
    const mat = new THREE.MeshBasicMaterial({ map: sheet.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(paperGeo, mat);
    mesh.rotation.order = 'YXZ';
    mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sheet.tex, alphaTest: 0.5 });
    mesh.userData.character = true;
    this.scene.add(mesh);
    this.char = { def, sheet, mesh, pos: DOOR_IN.clone(), frame: 0, hops: [], act: null, next: Infinity, face: 1, lift: 0, squash: 1 };
    this.enter();
  }

  // the gardener hops slowly out of the door, then off to a free spot nearby
  enter(delay = 700) {
    const c = this.char; if (!c) return;
    c.pos.copy(DOOR_IN); c.hops = []; c.act = null; c.frame = 0; this.bubble = null;
    const now = performance.now();
    if (this.reducedMotion.matches) { c.pos.copy(this.pickSpot() || DOOR_STEP); c.next = Infinity; this.resting = false; return; }
    this.planHops(DOOR_STEP, now + delay, HOP_MS * 1.3, true); // straight out of the door
    const spot = this.pickSpot();
    if (spot) this.planHops(spot, null);
    this.resting = false;
  }

  // free land near the house where the gardener can stand (no plant, no water)
  pickSpot() {
    if (!this.state) return null;
    const spots = [];
    for (const [x, z] of landCells(this.state)) {
      if (isHouse(x, z) || terrainAt(this.state, x, z) === 'W' || this.idx.pAt.get(`${x},${z}`)) continue;
      const [gx, gz] = centroid(triVerts(x, z));
      const p = this.world(gx, gz, this.topOf(x, z));
      const d = Math.hypot(p.x, p.z);
      if (d > 2.6 || d < STAND_R) continue;
      spots.push({ p, w: 1 / (0.6 + d) });
    }
    // the doorstep, unless a plant grows right in front of the door
    if (!this.idx.pAt.get(`${DOOR_CELL[0]},${DOOR_CELL[1]}`)) spots.push({ p: DOOR_STEP.clone(), w: 0.5 });
    const total = spots.reduce((s, q) => s + q.w, 0);
    let r = Math.random() * total;
    for (const q of spots) { r -= q.w; if (r <= 0) return q.p; }
    return spots[spots.length - 1].p;
  }

  // hop from where the last planned hop ends to `to`, in short slow hops, around the house
  // (straight = the way out of the door, the only path allowed so close to it)
  planHops(to, start, dur = HOP_MS, straight = false) {
    const c = this.char;
    let from = c.hops.length ? c.hops[c.hops.length - 1].to.clone() : c.pos.clone();
    let first = true;
    for (const stop of straight ? [to.clone()] : routeAround(from, to)) {
      const d = Math.hypot(stop.x - from.x, stop.z - from.z);
      if (d < 0.06) { from = stop; continue; } // too short for a hop of its own
      const n = Math.max(1, Math.ceil(d / HOP_STEP));
      for (let i = 0; i < n; i++) {
        const a = from.clone().lerp(stop, i / n); const b = from.clone().lerp(stop, (i + 1) / n);
        c.hops.push({ from: a, to: b, start: first && start != null ? start : null, dur });
        first = false;
      }
      from = stop;
    }
  }

  updateChar(t, still) {
    const c = this.char; if (!c) return;
    c.lift = 0; c.squash = 1;
    if (c.hops.length) {
      const h = c.hops[0];
      if (h.start == null) h.start = t + 90;
      if (t >= h.start) {
        const u = Math.min(1, (t - h.start) / h.dur);
        c.pos.copy(h.from).lerp(h.to, u);
        c.lift = Math.sin(Math.PI * u) * 0.12;
        c.squash = u < 0.12 ? 1 - (0.12 - u) * 0.8 : u > 0.88 ? 1 - (u - 0.88) * 0.8 : 1 + Math.sin(Math.PI * u) * 0.04;
        // face the way it hops
        const a = this.screen(h.from); const b = this.screen(h.to);
        if (Math.abs(b[0] - a[0]) > 0.5) c.face = b[0] < a[0] ? -1 : 1;
        if (u >= 1) { c.hops.shift(); if (!c.hops.length) c.next = t + 4000 + Math.random() * 7000; }
      }
      c.frame = 0;
      return;
    }
    if (c.act != null) {
      if (t < c.act) { c.frame = 0; return; }
      const f = Math.floor((t - c.act) / ACT_MS);
      if (f >= 16) { c.act = null; c.frame = 0; c.next = t + 5000 + Math.random() * 7000; } else c.frame = f;
      return;
    }
    c.frame = 0;
    if (!still && t >= c.next) {
      if (Math.random() < 0.5) c.act = t;
      else { const s = this.pickSpot(); if (s) this.planHops(s, t); else c.act = t; }
    }
  }

  poseChar() {
    const c = this.char; if (!c) return;
    const m = c.mesh;
    m.visible = !!c.sheet.ready;
    const { frameW, frameH } = c.def;
    const col = c.frame % 4; const row = Math.floor(c.frame / 4);
    c.sheet.tex.offset.set(col / 4, 1 - (row + 1) / 4);
    const h = CHAR_H * c.squash;
    const w = CHAR_H * (frameW / frameH) * (2 - c.squash);
    // face the viewer, but turn away just enough never to cut into the house (e.g. in the doorway)
    const [yaw, lean] = houseSafeTurn(HOUSE.clear, c.pos.x, c.pos.z, this.theta, Math.max(0, 0.95 - this.phi) * 0.8, 0.42 * w, h + c.lift);
    m.rotation.y = yaw;
    m.rotation.x = -lean;
    m.scale.set(w * c.face, h, 1);
    m.position.copy(c.pos);
    m.position.y += c.lift - CHAR_FOOT * h;
  }

  // anything still moving? (keeps the board painting)
  charBusy(t) {
    const c = this.char;
    return !!(this.bubble || this.floats.length || (c && (c.hops.length || c.act != null || t >= c.next)));
  }

  // was a tap on the gardener's paper, not on the empty part of its frame?
  charOpaqueAt(uv) {
    const c = this.char; const a = c?.sheet.alpha; if (!a) return true;
    const o = c.sheet.tex.offset;
    const ix = Math.min(a.w - 1, Math.max(0, Math.floor((o.x + uv.x * 0.25) * a.w)));
    const iy = Math.min(a.h - 1, Math.max(0, Math.floor((1 - (o.y + uv.y * 0.25)) * a.h)));
    for (const [dx, dy] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) {
      const x = Math.min(a.w - 1, Math.max(0, ix + dx)); const y = Math.min(a.h - 1, Math.max(0, iy + dy));
      if (a.data[(y * a.w + x) * 4 + 3] > 40) return true;
    }
    return false;
  }

  // the gardener says something in a comic speech bubble (and does its little routine)
  say(text) {
    const c = this.char; if (!c || !text) return;
    const now = performance.now();
    this.bubble = { text, t: now, ms: 2600 + [...text].length * 90 };
    if (!c.hops.length && c.act == null && !this.reducedMotion.matches) c.act = now;
    this.resting = false;
  }

  // screen position of the top of the gardener's head
  charHeadXY() {
    const c = this.char; if (!c) return null;
    const p = c.pos.clone(); p.y += c.lift + CHAR_H * 0.93;
    return this.screen(p);
  }
  charXY() {
    const c = this.char; if (!c) return null;
    const p = c.pos.clone(); p.y += CHAR_H * 0.5;
    return this.screen(p);
  }

  drawBubble(x, t) {
    const b = this.bubble; const c = this.char;
    if (!b || !c) return;
    const age = t - b.t;
    if (age > b.ms) { this.bubble = null; return; }
    const [hx, hy] = this.charHeadXY();
    const fs = Math.round(Math.max(13, Math.min(16, this.w / 26)));
    x.save();
    x.font = `800 ${fs}px Nunito, "PingFang TC", "Noto Sans TC", sans-serif`;
    // wrap: by words when there are spaces, otherwise by characters
    const maxW = Math.min(230, this.w * 0.62);
    const tokens = /\s/.test(b.text) ? b.text.split(/(\s+)/) : [...b.text];
    const lines = []; let line = '';
    for (const tk of tokens) {
      const next = line + tk;
      if (line && x.measureText(next.trimEnd()).width > maxW) { lines.push(line.trim()); line = tk.trimStart(); } else line = next;
    }
    if (line.trim()) lines.push(line.trim());
    const lh = fs * 1.35; const padX = fs * 0.85; const padY = fs * 0.6;
    const bw = Math.max(...lines.map((l) => x.measureText(l).width)) + padX * 2;
    const bh = lines.length * lh + padY * 2;
    const tail = 16;
    const bx = Math.max(8, Math.min(this.w - bw - 8, hx - bw * 0.35));
    const by = Math.max((this.area?.top ?? 8) - 2, hy - bh - tail);
    const pop = age < 180 ? 0.75 + 0.25 * Math.sin((age / 180) * Math.PI / 2) : 1;
    const fade = Math.min(1, (b.ms - age) / 250);
    x.globalAlpha = fade;
    x.translate(hx, by + bh); x.scale(pop, pop); x.translate(-hx, -(by + bh));
    // the tail points at the head
    const tx = Math.max(bx + 14, Math.min(bx + bw - 14, hx));
    x.lineJoin = 'round'; x.lineWidth = 2.5; x.strokeStyle = INK; x.fillStyle = '#ffffff';
    // a soft offset shadow, comic style
    x.save(); x.translate(3, 3); x.fillStyle = 'rgba(0,0,0,0.12)'; roundRect(x, bx, by, bw, bh, 14); x.fill(); x.restore();
    x.beginPath();
    x.moveTo(tx - 9, by + bh - 1); x.lineTo(hx, Math.max(by + bh + 4, hy - 4)); x.lineTo(tx + 7, by + bh - 1);
    x.closePath(); x.fill(); x.stroke();
    roundRect(x, bx, by, bw, bh, 14); x.fill(); x.stroke();
    // cover the seam between the bubble and its tail
    x.beginPath(); x.moveTo(tx - 7.5, by + bh - 1.5); x.lineTo(tx + 5.5, by + bh - 1.5); x.lineWidth = 3.2; x.strokeStyle = '#ffffff'; x.stroke();
    x.fillStyle = INK; x.textBaseline = 'middle';
    lines.forEach((l, i) => x.fillText(l, bx + padX, by + padY + lh * (i + 0.5)));
    x.restore();
  }

  // a little "+N" that floats up where a plant was harvested
  floatText(cx, cz, text) {
    const [gx, gz] = centroid(triVerts(cx, cz));
    this.floats.push({ at: this.world(gx, gz, this.topOf(cx, cz) + 0.3), t: performance.now(), text });
    this.resting = false;
  }
  drawFloats(x, t) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      const e = (t - f.t) / 1300;
      if (e >= 1) { this.floats.splice(i, 1); continue; }
      const [sx, sy] = this.screen(f.at);
      const fs = Math.round(Math.max(16, Math.min(22, this.w / 20)));
      x.save();
      x.globalAlpha = e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
      x.font = `900 ${fs}px Nunito, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const y = sy - e * 46;
      x.lineWidth = 5; x.strokeStyle = '#ffffff'; x.lineJoin = 'round'; x.strokeText(f.text, sx, y);
      x.fillStyle = INK; x.fillText(f.text, sx, y);
      x.restore();
    }
  }

  // A PNG of the land from the fitted view (no selection, no warnings, no ghost), for the camera
  capture() {
    const saved = { theta: this.theta, phi: this.phi, zoom: this.zoom, target: this.target.clone(), insets: this.insets };
    this.theta = 0; this.phi = DEF_PHI; this.zoom = 1; this.target.set(0, 0, 0);
    this.insets = () => ({ top: 24, bottom: 24 }); // the whole picture, centred on the open land
    this.fitCells = landCells(this.state);
    this.layout();
    this.target.copy(this.fitCenter);
    this.applyView();
    this.ghostGroup.visible = false; this.marks.visible = false;
    this.capturing = true;
    this.animate(0, true);
    this.capturing = false;
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    this.ghostGroup.visible = true; this.marks.visible = true;
    Object.assign(this, { theta: saved.theta, phi: saved.phi, zoom: saved.zoom, insets: saved.insets, fitCells: null });
    this.target.copy(saved.target);
    this.layout();
    this.render(performance.now(), this.reducedMotion.matches);
    return url;
  }
}
