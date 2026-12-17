// The little extras around a plant's paper (shiny sparkle, bubbles, pollen, falling leaves, the
// bloom and fruit marks, the cross on a withered plant, ripples and hop shadows) as real 3D
// pieces. Being in the scene, the house, the gardener and nearer plants hide them correctly;
// they used to be painted on a flat layer above everything.
import * as THREE from '../vendor/three.module.min.js';

const ACCENT = '#009087';
const SOFT = '#b3b3b3';
const INK = '#48585f';
const TAU = Math.PI * 2;
const arc = (u) => 4 * u * (1 - u);

/* ------------------------------------------------------------- shapes */
// white shapes on a transparent card; the material colours them
const tex = new Map();
function shape(kind) {
  if (tex.has(kind)) return tex.get(kind);
  const S = 128; const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#fff';
  x.translate(S / 2, S / 2);
  if (kind === 'disc') { x.beginPath(); x.arc(0, 0, S / 2 - 1, 0, TAU); x.fill(); }
  if (kind === 'ring' || kind === 'ringThick') {
    const inner = kind === 'ring' ? 0.55 : 0.38;
    x.beginPath(); x.arc(0, 0, S / 2 - 1, 0, TAU); x.arc(0, 0, (S / 2 - 1) * inner, 0, TAU, true); x.fill();
  }
  if (kind === 'star') { // the shiny sparkle, the same four-point star as before
    const k = (S / 2 - 1) / 1.14;
    x.scale(k, k); x.beginPath();
    x.moveTo(0, -1.14); x.quadraticCurveTo(0.16, -0.15, 1, 0); x.quadraticCurveTo(0.16, 0.15, 0, 1.14);
    x.quadraticCurveTo(-0.16, 0.15, -1, 0); x.quadraticCurveTo(-0.16, -0.15, 0, -1.14); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  tex.set(kind, t);
  return t;
}

const plane = new THREE.PlaneGeometry(1, 1);
const groundRing = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
const groundDisc = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);

function piece(geo, kind, color) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map: kind ? shape(kind) : null, color, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  m.visible = false;
  m.renderOrder = 2;
  return m;
}

/* ------------------------------------------------------------- per plant */
export function createDeco(group) {
  const bb = new THREE.Group(); bb.rotation.order = 'YXZ'; // stands in the paper's plane
  const gd = new THREE.Group();                            // lies on the ground under the plant
  const d = {
    bb, gd,
    dot: piece(plane, 'disc', INK),       // bubble-less details: pearl, pollen, leaf
    ring: piece(plane, 'ring', INK),      // bubble, dew
    shine: piece(plane, 'star', INK),
    marks: Array.from({ length: 5 }, () => piece(plane, 'ringThick', ACCENT)),
    fruit: Array.from({ length: 3 }, () => piece(plane, 'disc', ACCENT)),
    cross: piece(plane, null, SOFT),
    ripple: piece(groundRing, null, INK),
    shadow: piece(groundDisc, null, INK),
  };
  bb.add(d.dot, d.ring, d.shine, d.cross, ...d.marks, ...d.fruit);
  gd.add(d.ripple, d.shadow);
  group.add(bb, gd);
  return d;
}

export function disposeDeco(d, group) {
  if (!d) return;
  group.remove(d.bb, d.gd);
  for (const o of [d.dot, d.ring, d.shine, d.cross, d.ripple, d.shadow, ...d.marks, ...d.fruit]) o.material.dispose();
}

const show = (m, x, y, w, h, alpha, rot = 0) => {
  m.visible = alpha > 0.003; if (!m.visible) return;
  m.position.set(x, y, 0); m.scale.set(w, h, 1); m.rotation.z = rot; m.material.opacity = alpha;
};

// f: { art, pose, mid (paper's icon middle), base (ground point), yaw, lean, unit, k, size, stage,
//      dead, shiny, alpha (ghost fade), detail (big enough on screen for the small moves) }
export function updateDeco(d, f) {
  const { art, pose, unit, k, size } = f;
  const A = f.alpha ?? 1;
  d.bb.rotation.set(f.lean, f.yaw, 0, 'YXZ');
  d.bb.position.copy(f.mid);
  d.bb.translateZ(0.012 * unit);            // just in front of its own paper
  d.bb.scale.setScalar(unit);               // inside: one tile unit = 1, y up
  d.gd.position.copy(f.base); d.gd.position.y += 0.006;
  d.gd.rotation.y = f.yaw;
  d.gd.scale.setScalar(unit);
  for (const o of [d.dot, d.ring, d.shine, d.cross, d.ripple, d.shadow, ...d.marks, ...d.fruit]) o.visible = false;
  const ink = f.shiny && art ? art.dark : INK;

  // the art's small moves (the same paths the flat overlay used to draw)
  if (pose && art && f.detail) {
    const { phase, dy } = pose;
    if (art.step === 'hop') {
      d.shadow.material.color.set(ink);
      d.shadow.visible = true; d.shadow.material.opacity = A * Math.max(0, 0.14 + dy * 0.55);
      d.shadow.scale.set(0.15 + dy * 0.4, 1, (0.15 + dy * 0.4) * 0.35);
    } else if (art.detail === 'ripple') {
      const u = (phase * 2) % 1;
      d.ripple.material.color.set(ink);
      d.ripple.visible = true; d.ripple.material.opacity = A * 0.6 * Math.sin(u * Math.PI);
      d.ripple.scale.setScalar(0.15 + 0.16 * u);
    } else if (art.detail) {
      const u = phase / 0.66;
      if (u < 1) {
        const a = A * 0.75 * Math.sin(u * Math.PI);
        d.dot.material.color.set(ink); d.ring.material.color.set(ink);
        switch (art.detail) {
          case 'bubble': { const r = 0.02 + 0.022 * u + 0.009; show(d.ring, 0.295 + 0.028 * Math.sin(TAU * u), -(0.14 - 0.42 * u), 2 * r, 2 * r, a); break; }
          case 'pearl': show(d.dot, 0, 0.22 + 0.13 * arc(u), 0.09, 0.09, a); break;
          case 'leaf': show(d.dot, 0.25 + 0.06 * Math.sin(TAU * u), -(0.5 * u - 0.17), 0.036, 0.096, a, -3 * u); break;
          case 'pollen': show(d.dot, 0.17 + 0.17 * u, 0.18 + 0.14 * arc(u), 0.048, 0.048, a); break;
          case 'dew': show(d.ring, -0.27 - 0.025 * u, -(-0.06 + 0.34 * u * u), 0.08, 0.08, a); break;
        }
      }
    }
  }
  // the shiny sparkle in the top left corner
  if (f.shiny && art) {
    const s = 0.083 + 0.016 * Math.sin((pose?.phase || 0) * TAU * 2);
    d.shine.material.color.set(art.dark);
    show(d.shine, -0.278, 0.275, 2.28 * s, 2.28 * s, A);
  }
  if (f.dead) { // a soft grey stroke across a withered plant
    const r = k * 0.4;
    show(d.cross, 0, 0, 2 * Math.SQRT2 * r, 0.03 / size, A, Math.PI / 4);
    return;
  }
  // bloom and fruit marks in the top right corner (sizes in tiles, so 2x2 plants keep small marks)
  const bx = 0.48 * k; const by = 0.48 * k; const u = 1 / size;
  if (f.stage === 'bloom') {
    d.marks.forEach((m, i) => { const g = (i / 5) * TAU; show(m, bx + Math.cos(g) * u * 0.04, by - Math.sin(g) * u * 0.04, u * 0.081, u * 0.081, A); });
  } else if (f.stage === 'fruit') {
    [[-0.035, 0.01], [0.035, 0.02], [0, -0.035]].forEach(([dx, dy], i) => show(d.fruit[i], bx + dx * u, by - dy * u, u * 0.056, u * 0.056, A));
  }
}

/* ------------------------------------------------------------- keeping papers out of the house */
// Papers turn to face the viewer. Close to the round house that could slice a paper into its
// wall, so a paper turns away from the viewer only as far as needed to stay outside it.
// The house stands at the world origin; `clear` is its radius including decorations and doorstep.
function cutsHouse(clear, px, pz, yaw, lean, hw, h) {
  const rx = Math.cos(yaw); const rz = -Math.sin(yaw);     // across the paper
  const nx = Math.sin(yaw); const nz = Math.cos(yaw);      // towards the viewer
  const back = Math.sin(lean) * h;                         // how far the top leans back
  for (const f of [0, 0.5, 1]) {
    const cx = px - nx * back * f; const cz = pz - nz * back * f;
    const s = Math.max(-hw, Math.min(hw, -(cx * rx + cz * rz)));
    if (Math.hypot(cx + s * rx, cz + s * rz) < clear) return true;
  }
  return false;
}
export function houseSafeTurn(clear, px, pz, yaw, lean, hw, h) {
  if (Math.hypot(px, pz) > clear + hw + h * Math.sin(lean) + 0.01) return [yaw, lean]; // far away: nothing to check
  if (!cutsHouse(clear, px, pz, yaw, lean, hw, h)) return [yaw, lean];
  for (const ln of lean > 0 ? [lean, 0] : [0]) {
    for (let dd = 0.04; dd <= 1.45; dd += 0.04) {
      if (!cutsHouse(clear, px, pz, yaw + dd, ln, hw, h)) return [yaw + dd, ln];
      if (!cutsHouse(clear, px, pz, yaw - dd, ln, hw, h)) return [yaw - dd, ln];
    }
  }
  return [Math.atan2(px, pz), 0]; // in the doorway: stand parallel to the wall
}
