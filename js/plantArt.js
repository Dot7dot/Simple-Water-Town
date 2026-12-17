// Each species has its own four-beat dance. Distance and lift are fractions
// of the icon size, so the same steps fit a seedling, a 2×2 tree and zoom.
const style = (step, tilt, stretch, lift, light, dark, detail = '') =>
  ({ step, tilt: tilt * Math.PI / 180, stretch, lift, light, dark, detail });

export const PLANT_ART = {
  // Town
  duckweed:   style('float',   9, .030, .090, '#00a68c', '#2364bf', 'ripple'),
  waterlily:  style('float',   5, .055, .070, '#e24992', '#6939bf', 'ripple'),
  lotus:      style('float',   4, .080, .060, '#dd4c6f', '#992f99', 'ripple'),
  fern:       style('wave',   12, .065, .015, '#00a77a', '#115f6e', 'dew'),
  reed:       style('nod',    10, .045, .020, '#d78b13', '#ad4329'),
  iris:       style('nod',     7, .080, .040, '#ad4cdb', '#3a45bd', 'pollen'),
  mushroom:   style('hop',     7, .135, .165, '#f06448', '#ad2054'),
  willow:     style('sway',    7, .028, .005, '#26a589', '#226095', 'leaf'),
  clover:     style('hop',    11, .085, .100, '#83a20b', '#007551'),
  dandelion:  style('nod',     9, .070, .040, '#d89600', '#ba4714', 'pollen'),
  pine:       style('sway',    5, .060, .000, '#00a59c', '#22489f'),
  berry:      style('hop',     6, .110, .095, '#9b5cdd', '#343fa8'),
  tulip:      style('nod',     8, .095, .035, '#f05e81', '#aa1a51'),
  sunflower:  style('nod',    11, .065, .020, '#d89000', '#b33d29', 'pollen'),
  apple:      style('sway',    7, .065, .010, '#eb635a', '#b51c48', 'leaf'),
  sakura:     style('sway',    9, .045, .025, '#ec5597', '#ab307c', 'leaf'),
  oak:        style('sway',    4, .038, .000, '#c38424', '#7c4022', 'leaf'),
  cactus:     style('hop',     9, .085, .070, '#55a834', '#027774'),
  barrel:     style('hop',     4, .140, .115, '#cf8c0e', '#ad4c16'),
  aloe:       style('pulse',   5, .075, .000, '#2ba683', '#006087', 'dew'),
  succulent:  style('pulse',   8, .080, .015, '#da56a4', '#623cc0'),
  palm:       style('sway',   10, .038, .005, '#a4a215', '#057654', 'leaf'),
  chili:      style('hop',     8, .100, .090, '#e8412f', '#a4202f'),
  ohia:       style('sway',    8, .050, .010, '#e5473f', '#a3243e', 'pollen'),
  flametree:  style('sway',    4, .040, .000, '#ef5a2a', '#a8322a', 'leaf'),
  pitaya:     style('pulse',   4, .090, .000, '#e2457f', '#8f2f7d'),
  silversword:style('pulse',   3, .070, .000, '#5d8fb8', '#3b4f8a', 'pollen'),
  papyrus:    style('nod',     9, .050, .020, '#7fa51a', '#2d6e3b'),
  // Rainforest
  giantlily:  style('float',   7, .040, .050, '#16a793', '#3543ae', 'ripple'),
  hyacinth:   style('float',  10, .065, .080, '#a656da', '#4056be', 'ripple'),
  heliconia:  style('nod',    12, .085, .030, '#f47b2c', '#bd2448'),
  treefern:   style('wave',    9, .045, .005, '#00a686', '#186b55', 'dew'),
  banana:     style('sway',   11, .065, .008, '#d29700', '#93721b'),
  maize:      style('nod',     6, .100, .018, '#da9100', '#ae5116', 'pollen'),
  cacao:      style('sway',    8, .070, .015, '#d76c45', '#853455', 'leaf'),
  ceiba:      style('sway',    3, .047, .000, '#cc4f9c', '#7233a4', 'leaf'),
  bromeliad:  style('pulse',   6, .100, .010, '#f56a34', '#b92162', 'dew'),
  agave:      style('pulse',   3, .090, .000, '#4b91d3', '#17617c'),
  monstera:   style('wave',   10, .080, .025, '#6caa22', '#00685c', 'dew'),
  tabacum:    style('sway',    7, .060, .010, '#79a32a', '#3f6b2c', 'leaf'),
  sylvestris: style('sway',    7, .052, .012, '#4f9e78', '#2a5f6a', 'pollen'),
  alata:      style('nod',     9, .080, .030, '#cf6aa8', '#6b3f9f', 'pollen'),
  vanilla:    style('wave',    8, .060, .010, '#c9a227', '#6b4a1a', 'leaf'),
  rustica:    style('nod',     7, .070, .020, '#b59a12', '#6c6d1e', 'pollen'),
  attenuata:  style('nod',    10, .070, .030, '#b38a2a', '#7a4a1e'),
  // Sea
  crinoid:    style('wave',   12, .090, .030, '#00aab6', '#3e48c9', 'bubble'),
  tubeworm:   style('pulse',   6, .130, .010, '#ef6550', '#b82658', 'bubble'),
  kelp:       style('wave',   13, .040, .005, '#119d6a', '#007496', 'bubble'),
  seafan:     style('wave',    8, .075, .015, '#bc60c8', '#613abc', 'bubble'),
  braincoral: style('pulse',   3, .060, .005, '#e56b69', '#a43395', 'bubble'),
  staghorn:   style('sway',    6, .050, .010, '#e85872', '#9b3144', 'bubble'),
  anemone:    style('wave',   11, .120, .008, '#df54b3', '#4f43bd', 'bubble'),
  sponge:     style('pulse',   4, .105, .000, '#ce8a08', '#c14a24', 'bubble'),
  seagrass:   style('wave',    9, .060, .000, '#00a897', '#116796', 'bubble'),
  clam:       style('snap',    5, .155, .035, '#a067dc', '#3057bc', 'pearl'),
  tablecoral: style('pulse',   2, .048, .000, '#ee7052', '#aa335e', 'bubble'),
  soulgrass:  style('wave',   11, .060, .010, '#3aa8e0', '#3446b8', 'bubble'),
  gingerlily: style('nod',     9, .070, .030, '#3fa58a', '#26618c', 'bubble'),
  torchginger:style('pulse',   5, .085, .000, '#e84b7a', '#a02860', 'bubble'),
  ginger:     style('hop',     6, .100, .080, '#d9a21b', '#9a5a14', 'bubble'),
  resurrection:style('pulse',  5, .090, .000, '#4c9f4c', '#1f6a5a', 'bubble'),
  ghostpipe:  style('nod',     6, .060, .020, '#8a8fb8', '#4a4e86', 'bubble'),
  turmeric:   style('wave',    7, .060, .010, '#f0a000', '#b0560c', 'bubble'),
};

const TAU = 2 * Math.PI;
const BEAT_MS = 60000 / 96;
const arc = (phase) => 4 * phase * (1 - phase);

// Stagger neighbours by a fraction of a beat without independent timers or
// random jitter. All steps return smoothly to the downbeat after four beats.
export function plantPose(art, time, x, z) {
  const beat = (time / BEAT_MS + ((x + z * 2) % 4) / 8) % 4;
  const phase = beat / 4;
  const turn = phase * TAU;
  const sway = Math.sin(turn);
  const upbeat = -Math.cos(turn * 2);
  const pulse = Math.sin(turn * 2);
  let lean = sway, rise = 0, stretch = upbeat, drift = 0;
  switch (art.step) {
    case 'hop': {
      // Crouch, spring off the ground, land and recover. Alternate feet.
      const u = (beat % 2) / 2;
      rise = u > .17 && u < .79 ? arc((u - .17) / .62) : 0;
      lean = sway * rise;
      stretch = rise * .45 - Math.cos(TAU * u) ** 5;
      drift = .035 * lean;
      break;
    }
    case 'float':
      rise = pulse;
      drift = sway * .06;
      stretch = Math.sin(turn * 2 - .6);
      break;
    case 'nod':
      lean = sway * (.75 + .25 * upbeat);
      rise = (1 + upbeat) / 2;
      stretch = -.6 * Math.cos(turn * 4) + .4 * pulse;
      break;
    case 'sway':
      lean = sway + .12 * Math.sin(turn * 3);
      rise = pulse;
      stretch = .65 * upbeat + .35 * Math.sin(turn * 4);
      break;
    case 'wave':
      lean = .8 * sway + .25 * pulse;
      stretch = Math.cos(turn + .65);
      rise = (1 + upbeat) / 2;
      break;
    case 'pulse':
      stretch = .72 * pulse - .28 * Math.cos(turn * 4);
      rise = (1 + stretch) / 2;
      break;
    case 'snap':
      rise = ((1 - Math.cos(turn)) / 2) ** 4;
      stretch = rise - .6 * Math.cos(turn * 2);
      lean = pulse;
      break;
  }
  return { phase, angle: lean * art.tilt, dx: drift, dy: -art.lift * rise, stretch: stretch * art.stretch };
}

// Draw in tile coordinates, centered on the plant. Each secondary movement
// has its own trajectory, independent from the grounded stem.
export function drawDetail(ctx, art, pose, ink) {
  const { phase, dy } = pose;
  if (art.step === 'hop') {
    ctx.globalAlpha *= .14 + dy * .55;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(0, .26, .15 + dy * .4, .022, 0, 0, TAU);
    ctx.fill();
    return;
  }
  if (!art.detail) return;
  ctx.lineWidth = .018;
  ctx.lineCap = 'round';
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.beginPath();
  if (art.detail === 'ripple') {
    const u = (phase * 2) % 1;
    ctx.globalAlpha *= .6 * Math.sin(u * Math.PI);
    ctx.ellipse(0, .205 + u * .056, .15 + .16 * u, .045, 0, .12, Math.PI - .12);
    ctx.stroke();
    return;
  }
  // One accent per bar. Fade out before the next one starts.
  const u = phase / .66;
  if (u >= 1) return;
  ctx.globalAlpha *= .75 * Math.sin(u * Math.PI);
  switch (art.detail) {
    case 'bubble':
      ctx.arc(.295 + .028 * Math.sin(TAU * u), .14 - .42 * u, .02 + .022 * u, 0, TAU);
      ctx.stroke();
      break;
    case 'pearl':
      ctx.arc(0, -.22 - .13 * arc(u), .045, 0, TAU);
      ctx.fill();
      break;
    case 'leaf':
      ctx.ellipse(.25 + .06 * Math.sin(TAU * u), .5 * u - .17, .018, .048, 3 * u, 0, TAU);
      ctx.fill();
      break;
    case 'pollen':
      ctx.arc(.17 + .17 * u, -.18 - .14 * arc(u), .024, 0, TAU);
      ctx.fill();
      break;
    case 'dew':
      ctx.arc(-.27 - .025 * u, -.06 + .34 * u * u, .031, 0, TAU);
      ctx.stroke();
      break;
  }
}

export function drawShine(ctx, phase, color) {
  const size = .083 + .016 * Math.sin(phase * TAU * 2);
  ctx.translate(-.278, -.275);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -1.14);
  ctx.quadraticCurveTo(.16, -.15, 1, 0);
  ctx.quadraticCurveTo(.16, .15, 0, 1.14);
  ctx.quadraticCurveTo(-.16, .15, -1, 0);
  ctx.quadraticCurveTo(-.16, -.15, 0, -1.14);
  ctx.fill();
}
