// The little white house in the middle of every garden, and the decorations you can buy for it.
// A minimal round tower: white walls, a dome roof, two slit windows and a big arched door
// (about two plants tall) facing the default view, so the gardener can hop out of it.
import * as THREE from '../vendor/three.module.min.js';

const BASE = 0.16; // the top of the land tiles
const R = 0.56;     // wall radius
const WALL = 1.22;  // wall height
const DOOR_W = 0.44; const DOOR_H = 1.0;
const DOME = R + 0.02; const DOME_Y = 0.78; // the dome is a slightly squashed half sphere
const WIN_A = 0.95; const WIN_Y = 0.78;    // the windows: angle from the door, height above the floor

export const HOUSE = {
  r: R, base: BASE, doorW: DOOR_W, doorH: DOOR_H,
  clear: R + 0.15, // nothing may stand closer than this to the middle: wall, decorations, doorstep
  top: BASE + WALL + 0.025 + DOME * DOME_Y + 0.12,
};

const WHITE = '#fbfbfb';
const DARK = '#3b3b3b';
const mat = (color) => new THREE.MeshLambertMaterial({ color });

// a small seeded random, so every house looks the same each time it is built
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// a point on the wall at angle a (0 = the door, positive = to the viewer's right), height y, out from the wall by d
const onWall = (a, y, d = 0) => new THREE.Vector3(Math.sin(a) * (R + d), BASE + y, Math.cos(a) * (R + d));

function archShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  return s;
}
function slotShape(w, h) {
  const s = new THREE.Shape(); const r = w / 2;
  s.moveTo(-r, r); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, r); s.absarc(0, r, r, 0, Math.PI, true);
  return s;
}

function body(g) {
  const white = mat(WHITE);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL, 64), white);
  wall.position.y = BASE + WALL / 2;
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.05, 64), white);
  eave.position.y = BASE + WALL;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), white);
  dome.position.y = BASE + WALL + 0.025; dome.scale.y = DOME_Y;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), white);
  knob.position.y = BASE + WALL + 0.025 + DOME * DOME_Y + 0.04;
  // the big arched door, a dark slab set into the wall
  const doorGeo = new THREE.ExtrudeGeometry(archShape(DOOR_W, DOOR_H), { depth: 0.1, bevelEnabled: false, curveSegments: 24 });
  const door = new THREE.Mesh(doorGeo, mat(DARK));
  door.position.set(0, BASE, R + 0.012 - 0.1);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), mat('#d9d9d9'));
  handle.position.set(DOOR_W * 0.3, BASE + DOOR_H * 0.45, R + 0.02);
  const step = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.16, 0.04, 0.14), white);
  step.position.set(0, BASE + 0.02, R + 0.06);
  // two slit windows on the sides and one at the back
  const winGeo = new THREE.ExtrudeGeometry(slotShape(0.1, 0.24), { depth: 0.06, bevelEnabled: false, curveSegments: 10 });
  for (const a of [-WIN_A, WIN_A, Math.PI]) {
    const w = new THREE.Mesh(winGeo, mat(DARK));
    const p = onWall(a, WIN_Y, 0.008 - 0.06);
    w.position.copy(p); w.rotation.y = a;
    g.add(w);
  }
  for (const m of [wall, eave, dome, knob, door, handle, step]) g.add(m);
  wall.receiveShadow = true; dome.receiveShadow = true; step.receiveShadow = true;
}

/* -------------------------------------------------------------- decorations */
const LEAF = ['#5e8f55', '#79a86a', '#4f7c48'];
const leafGeo = new THREE.SphereGeometry(0.045, 8, 6);

function leaf(g, pos, a, color, size = 1) {
  const m = new THREE.Mesh(leafGeo, mat(color));
  m.position.copy(pos); m.rotation.set(0, a, 0); m.scale.set(size, size * 0.75, size * 0.32);
  g.add(m);
  return m;
}

// ivy creeping up the left side of the wall from its foot
function ivy(g) {
  const rnd = rng(7);
  for (const [a0, a1, top] of [[-2.3, -1.25, 1.05], [-1.2, -0.55, 0.55], [1.5, 2.4, 0.7]]) {
    for (let k = 0; k < 3; k++) { // a few vines per patch
      const start = a0 + (a1 - a0) * rnd();
      const h = top * (0.55 + 0.45 * rnd());
      const n = Math.round(h * 26);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const a = start + Math.sin(u * 7 + k) * 0.08;
        if (Math.abs(a) < 0.42) continue; // keep the door clear
        leaf(g, onWall(a + (rnd() - 0.5) * 0.06, 0.03 + u * h, 0.02), a, LEAF[Math.floor(rnd() * 3)], 0.8 + rnd() * 0.5);
      }
    }
  }
}

// a wooden box of red flowers under the right window
function windowbox(g) {
  const a = WIN_A;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.09), mat('#c9a27c'));
  box.position.copy(onWall(a, WIN_Y - 0.06, 0.045)); box.rotation.y = a;
  g.add(box);
  const rnd = rng(3);
  const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  for (let i = 0; i < 6; i++) {
    const p = onWall(a, WIN_Y - 0.005 + rnd() * 0.03, 0.05).addScaledVector(side, -0.09 + i * 0.036);
    leaf(g, p.clone().add(new THREE.Vector3(0, -0.02, 0)), a, LEAF[i % 3], 0.6);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), mat(i % 2 ? '#e5484d' : '#f07a7d'));
    f.position.copy(p).add(new THREE.Vector3(0, 0.02, 0));
    g.add(f);
  }
}

// soft tufts of moss on the dome
function moss(g) {
  const rnd = rng(11);
  const tuft = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 46; i++) {
    const az = rnd() * Math.PI * 2; const pol = 0.35 + rnd() * 1.1;
    const n = new THREE.Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol) * DOME_Y, Math.sin(pol) * Math.cos(az));
    const m = new THREE.Mesh(tuft, mat(['#86b06f', '#a3c98a', '#6f9a5c'][i % 3]));
    m.position.set(n.x * DOME, BASE + WALL + 0.025 + n.y * DOME, n.z * DOME);
    m.lookAt(m.position.clone().add(new THREE.Vector3(n.x, n.y / DOME_Y, n.z)));
    m.rotateX(Math.PI / 2);
    const k = 0.035 + rnd() * 0.04;
    m.scale.set(k * 1.3, k * 0.8, k * 1.3);
    g.add(m);
  }
}

// a morning glory vine around the door, with blue trumpet flowers
function gloryarch(g) {
  const pts = [];
  const w = DOOR_W / 2 + 0.05; const h = DOOR_H - DOOR_W / 2;
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(-w, BASE + (h * i) / 8, R + 0.03));
  for (let i = 1; i < 16; i++) { const t = Math.PI - (Math.PI * i) / 16; pts.push(new THREE.Vector3(Math.cos(t) * w, BASE + h + Math.sin(t) * w, R + 0.035)); }
  for (let i = 8; i >= 0; i--) pts.push(new THREE.Vector3(w, BASE + (h * i) / 8, R + 0.03));
  const curve = new THREE.CatmullRomCurve3(pts);
  const vine = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.016, 6), mat('#5e8f55'));
  g.add(vine);
  const petal = new THREE.CylinderGeometry(0.05, 0.012, 0.05, 12, 1, true);
  const rnd = rng(5);
  for (let i = 0; i < 26; i++) {
    const u = (i + 0.5) / 26;
    const p = curve.getPointAt(u);
    if (i % 2) { leaf(g, p.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.05, 0, 0.012)), 0, LEAF[i % 3], 0.75); continue; }
    const f = new THREE.Mesh(petal, new THREE.MeshLambertMaterial({ color: i % 4 ? '#5b7cfa' : '#8a6cf0', side: THREE.DoubleSide }));
    f.position.copy(p).add(new THREE.Vector3(0, 0, 0.025));
    f.rotation.x = Math.PI / 2;
    g.add(f);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mat('#ffffff'));
    c.position.copy(f.position).add(new THREE.Vector3(0, 0, 0.012));
    g.add(c);
  }
}

// clusters of wisteria hanging from the eaves
function wisteria(g) {
  const cone = new THREE.ConeGeometry(0.045, 0.24, 10);
  const rnd = rng(9);
  for (let i = 0; i < 30; i++) {
    const a = -Math.PI + (i + 0.5) * (Math.PI * 2 / 30);
    if (Math.abs(a) < 0.45) continue; // keep the door clear
    const len = 0.7 + rnd() * 0.6;
    const c = new THREE.Mesh(cone, mat(['#b48ad9', '#a070d0', '#c9a7ea'][i % 3]));
    c.scale.set(1, len, 1);
    c.rotation.x = Math.PI;
    c.position.copy(onWall(a, WALL - 0.03 - 0.12 * len, 0.065));
    g.add(c);
    leaf(g, onWall(a + 0.05, WALL - 0.005, 0.07), a, LEAF[i % 3], 0.8);
  }
}

const DECOR_BUILD = { ivy, windowbox, moss, gloryarch, wisteria };

// the house with the given decorations, standing on the origin (the middle of the map)
export function buildHouse(decor = []) {
  const g = new THREE.Group();
  body(g);
  for (const id of decor) DECOR_BUILD[id]?.(g);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.house = true; } });
  return g;
}

// where the gardener stands in the doorway, and the doorstep in front of it
export const DOOR_IN = new THREE.Vector3(0, BASE, R - 0.02);
export const DOOR_OUT = new THREE.Vector3(0, BASE, R + 0.22);
