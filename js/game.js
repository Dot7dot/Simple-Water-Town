// Pure game rules. No DOM, no three.js — can be tested in Node.
import {
  GRID, TERRAIN, OLD_TOWN_TERRAIN, OLD_TOWN_TERRAIN_2, OLD_FOREST_TERRAIN, OLD_FOREST_TERRAIN_2, OLD_SEA_TERRAIN, LEGACY_TERRAIN, LAND_LEVELS,
  HOUSE_CELLS, HARVEST_COINS, HARVEST_BIG, SHINY_HARVEST, DECOR_MAP, ML_PER_COIN, DRINK_FACTOR, DEFAULT_GOAL, SPROUT_EVERY_ML, LEAF_EVERY_ML,
  PERFECT_MIN, PERFECT_MAX, DIE_AFTER_DRY_DAYS, DAILY_WATER_LIMIT, LIMIT_WARN_MARGIN, HOURLY_WATER_LIMIT, ROT_EVERY_ML, SEED_PRICE, TIERS, TIER_ORDER,
  PLANTS, PLANT_MAP, BUILDINGS, BUILDING_MAP, BOTTLE_PRESETS, SHINY_CHANCE, SIP_ID, SIP_ML,
  REALMS, REALM_MAP, REALM_ORDER, REALM_UNLOCK_LEVEL,
} from './data.js';

/* ------------------------------------------------------------------ dates */
const pad = (n) => String(n).padStart(2, '0');
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function keyToUTC(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
export function dayDiff(a, b) { // b - a, in whole days
  return Math.round((keyToUTC(b) - keyToUTC(a)) / 86400000);
}
export function addDays(key, n) {
  const d = new Date(keyToUTC(key) + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export const round1 = (n) => Math.round(n * 10) / 10;

/* ------------------------------------------------------------------ state */
function nid(state, prefix) { return `${prefix}${state.nextId++}`; }

/* ------------------------------------------------------------------ realms */
// The home town keeps its data at the top level of the save (so old saves keep working).
// Other realms keep their own land, plants and buildings in state.realms[id]. A "realm view"
// is a Proxy that reads/writes those per-realm keys from the realm and everything shared
// (coins, logs, bottles, inventory, diary, ids...) from the save, so every rule below works
// unchanged on any realm.
const REALM_KEYS = new Set(['terrain', 'landLevel', 'sproutProgress', 'leafCarry', 'buildings', 'plants', 'realmId', 'eff', 'unlockedAt', 'decor']);
const ROOT = Symbol('root');
export function realmView(state, id = 'town') {
  const root = rootOf(state);
  if (id === 'town' || !root.realms || !root.realms[id]) return root;
  const r = root.realms[id];
  return new Proxy(root, {
    get(t, k) { if (k === ROOT) return t; return REALM_KEYS.has(k) ? r[k] : t[k]; },
    set(t, k, v) { if (REALM_KEYS.has(k)) r[k] = v; else t[k] = v; return true; },
    has(t, k) { return REALM_KEYS.has(k) ? k in r : k in t; },
  });
}
export const rootOf = (state) => state[ROOT] || state;
export const realmOf = (state) => state.realmId || 'town';
export function unlockedRealms(state) {
  const root = rootOf(state);
  return REALM_ORDER.filter((id) => id === 'town' || (root.realms && root.realms[id]));
}
export function allPlants(state) {
  const root = rootOf(state);
  return unlockedRealms(root).flatMap((id) => realmView(root, id).plants);
}
export function allBuildings(state) {
  const root = rootOf(state);
  return unlockedRealms(root).flatMap((id) => realmView(root, id).buildings);
}

function createRealm(root, id, now) {
  const def = REALM_MAP[id];
  const today = dayKey(now);
  root.realms[id] = {
    realmId: id, terrain: def.terrain.slice(), landLevel: 0, sproutProgress: 0, leafCarry: 0, eff: 0,
    buildings: [], plants: [], unlockedAt: now, decor: { owned: [], off: [] },
  };
  const R = realmView(root, id);
  for (const [sp, x, z] of def.starter.plants) addPlant(R, sp, { x, z }, today);
}

// A realm opens when the previous realm's land reaches its full 5x5. Returns the ids that just opened.
export function updateRealms(state, now) {
  const root = rootOf(state);
  root.realms ||= {};
  const opened = [];
  for (let i = 1; i < REALM_ORDER.length; i++) {
    const id = REALM_ORDER[i];
    if (root.realms[id]) continue;
    const prev = REALM_ORDER[i - 1];
    if (prev !== 'town' && !root.realms[prev]) break;
    if ((realmView(root, prev).landLevel ?? 0) < REALM_UNLOCK_LEVEL) break;
    createRealm(root, id, now);
    opened.push(id);
  }
  return opened;
}

// how far the previous realm is from opening `id` (for the locked arrow), in plantable tiles
export function realmRequirement(state, id) {
  const i = REALM_ORDER.indexOf(id);
  if (i <= 0) return null;
  const prev = REALM_ORDER[i - 1];
  return { prev, size: LAND_LEVELS[realmView(rootOf(state), prev).landLevel ?? 0].tiles, need: LAND_LEVELS[REALM_UNLOCK_LEVEL].tiles };
}

export function createInitialState(now, lang = 'zh') {
  const today = dayKey(now);
  const state = {
    version: 1,
    createdAt: now,
    startDay: today,
    lang,
    goal: DEFAULT_GOAL,
    coins: 0, // water coins only come from harvesting grown plants
    terrain: TERRAIN.slice(),
    landLevel: 0,
    remindHours: 3,
    bottles: [],
    logs: [],
    buildings: [],
    plants: [],
    inventory: { buildings: {}, seeds: 0 },
    sproutProgress: 0,
    leafCarry: 0,
    diary: {},
    lastProcessed: today,
    discovered: { plants: {}, shiny: {}, buildings: {} },
    seenReview: null,
    perfectStreak: 0,
    welcomed: false,
    nextId: 1,
    decor: { owned: [], off: [] },
  };
  // a six-pointed star around the house: one small spring with duckweed, a clover, and room to grow
  const starters = [['duckweed', 7, 4], ['clover', 3, 5]];
  for (const [sp, x, z] of starters) addPlant(state, sp, { x, z }, today);
  return state;
}

export function migrate(state) {
  // keep forward-compatible defaults
  state.inventory ||= { buildings: {}, seeds: 0 };
  state.inventory.buildings ||= {};
  state.discovered ||= { plants: {}, buildings: {} };
  state.discovered.plants ||= {};
  state.discovered.shiny ||= {};
  state.diary ||= {};
  state.leafCarry ||= 0;
  state.goal ||= DEFAULT_GOAL;
  const todayKey = dayKey(Date.now());
  for (const p of state.plants.concat(...Object.values(state.realms || {}).map((r) => r.plants || []))) {
    // Old plants keep their original appearance. Pre-update mounds roll only on reveal.
    if (!p.mound) p.shiny ??= false;
    if (p.dead && !p.rotten && (!p.diedOn || dayDiff(p.diedOn, todayKey) >= 1)) { p.rotten = true; p.rottenOn = p.rottenOn || todayKey; }
  }
  state.remindHours ??= 3;
  if (!state.terrain) {
    // towns created before land expansion keep their original, fully open island
    state.terrain = LEGACY_TERRAIN.slice();
    state.landLevel = LAND_LEVELS.length - 1;
  }
  // the default maps were redrawn for the hexagon land around the house
  const same = (a, b) => a && a.join('') === b.join('');
  if (same(state.terrain, OLD_TOWN_TERRAIN) || same(state.terrain, OLD_TOWN_TERRAIN_2)) state.terrain = TERRAIN.slice();
  state.landLevel = Math.max(0, Math.min(LAND_LEVELS.length - 1, state.landLevel || 0));
  updateLand(state);
  state.decor = fixDecor(state.decor);
  state.realms ||= {};
  const oldMaps = { forest: [OLD_FOREST_TERRAIN, OLD_FOREST_TERRAIN_2], sea: [OLD_SEA_TERRAIN] };
  for (const r of Object.values(state.realms)) {
    r.buildings ||= []; r.plants ||= []; r.eff ||= 0; r.leafCarry ||= 0; r.sproutProgress ||= 0;
    r.landLevel = Math.max(0, Math.min(LAND_LEVELS.length - 1, r.landLevel || 0));
    r.decor = fixDecor(r.decor);
    if ((oldMaps[r.realmId] || []).some((m) => same(r.terrain, m))) r.terrain = REALM_MAP[r.realmId].terrain.slice();
  }
  if (!REALM_ORDER.includes(state.activeRealm) || !unlockedRealms(state).includes(state.activeRealm)) state.activeRealm = 'town';
  updateRealms(state, Date.now());
  for (const id of unlockedRealms(state)) fitToLand(realmView(state, id));
  return state;
}

function fixDecor(d) {
  const owned = (d && Array.isArray(d.owned) ? d.owned : []).filter((id) => DECOR_MAP[id]);
  const off = (d && Array.isArray(d.off) ? d.off : []).filter((id) => owned.includes(id));
  return { owned: [...new Set(owned)], off: [...new Set(off)] };
}

// The land was redrawn (hexagon rings around the house): plants left outside it, or standing
// where the house is now, move onto free land that suits them; if there is no room, they are gone.
function fitToLand(state) {
  const outside = state.plants.filter((p) => !p.stored && !p.wall && p.x != null && PLANT_MAP[p.species] &&
    footprint(p.x, p.z, PLANT_MAP[p.species].size).some(([x, z]) => !isUnlocked(state, x, z)));
  if (!outside.length) return 0;
  state.plants = state.plants.filter((p) => !outside.includes(p));
  for (const p of outside) {
    const spot = PLANT_MAP[p.species] && validPlantSpots(state, p.species)[0];
    if (spot) { p.x = spot.x; p.z = spot.z; state.plants.push(p); }
  }
  return outside.length;
}

function addPlant(state, speciesId, spot, today, { mound = false, shiny = false } = {}) {
  const p = {
    id: nid(state, 'p'), species: speciesId,
    x: spot.wall ? null : spot.x, z: spot.wall ? null : spot.z,
    wall: spot.wall ? { ...spot.wall } : null,
    stored: false, shiny,
    born: today, lastWatered: today,
    wateredDays: 0, perfectDays: 0, leaves: 1,
    dead: false, diedOn: null,
  };
  // a natural newcomer first shows up as a little mound; it is only discovered once it grows
  if (mound) p.mound = true;
  state.plants.push(p);
  if (!mound) recordDiscovery(state, p, today);
  return p;
}

// Discovery belongs to the shared book, even after a plant is gone.
function recordDiscovery(state, p, today) {
  const { plants, shiny } = state.discovered;
  const first = !plants[p.species];
  const firstShiny = p.shiny && !shiny[p.species];
  if (first) plants[p.species] = today;
  if (firstShiny) shiny[p.species] = today;
  return { first, firstShiny };
}

/* ------------------------------------------------------------- bottles */
export function addBottle(state, { name, capacity, icon, color }) {
  const b = { id: nid(state, 'w'), name: String(name || '').slice(0, 20), capacity: Math.max(50, Math.min(5000, Math.round(capacity))), icon, color };
  state.bottles.push(b);
  return b;
}
export function updateBottle(state, id, patch) {
  const b = state.bottles.find((x) => x.id === id);
  if (!b) return null;
  if (patch.name != null) b.name = String(patch.name).slice(0, 20);
  if (patch.capacity != null) b.capacity = Math.max(50, Math.min(5000, Math.round(patch.capacity)));
  if (patch.icon) b.icon = patch.icon;
  if (patch.color) b.color = patch.color;
  return b;
}
export function deleteBottle(state, id) {
  state.bottles = state.bottles.filter((b) => b.id !== id);
}
export { BOTTLE_PRESETS };

/* ------------------------------------------------------- spatial index */
const ck = (x, z) => `${x},${z}`;
export const inBounds = (x, z) => x >= 0 && z >= 0 && x < GRID && z < GRID;
export const terrainAt = (state, x, z) => (state.terrain || TERRAIN)[z][x];
const landLevelOf = (state) => LAND_LEVELS[state.landLevel ?? LAND_LEVELS.length - 1];
// bounding box of the open land, [x0, z0, x1, z1]
export const landRect = (state) => landLevelOf(state).rect;
// every open cell of the land, house included, as [x, z]
export const landCells = (state) => landLevelOf(state).cells;
const HOUSE_SET = new Set(HOUSE_CELLS.map(([x, z]) => ck(x, z)));
export const isHouse = (x, z) => HOUSE_SET.has(ck(x, z));
// open land (the house plot included)
export const isLand = (state, x, z) => landLevelOf(state).set.has(ck(x, z));
// open land where plants can live (not under the house)
export function isUnlocked(state, x, z) {
  return isLand(state, x, z) && !isHouse(x, z);
}

/* ------------------------------------------------------- land expansion */
export function lifetimeEff(state) {
  return state.logs.reduce((sum, l) => sum + logEff(l), 0);
}
// Opens new land when the lifetime water total passes the next threshold. Land never closes again.
function landEff(state) {
  return realmOf(state) === 'town' ? lifetimeEff(state) : (state.eff || 0);
}
export function updateLand(state) {
  const total = landEff(state);
  const before = state.landLevel;
  while (state.landLevel < LAND_LEVELS.length - 1 && total >= LAND_LEVELS[state.landLevel + 1].need) state.landLevel += 1;
  if (state.landLevel === before) return null;
  return { from: before, to: state.landLevel, cells: LAND_LEVELS[state.landLevel].tiles - LAND_LEVELS[before].tiles };
}
export function landProgress(state) {
  const level = state.landLevel;
  const max = LAND_LEVELS.length - 1;
  const total = landEff(state);
  const size = LAND_LEVELS[level].tiles; // plantable tiles
  if (level >= max) return { level, max, total, done: true, size, frac: 1 };
  const prev = LAND_LEVELS[level].need; const next = LAND_LEVELS[level + 1].need;
  return { level, max, total, done: false, size, prev, next, remaining: Math.max(0, next - total), frac: Math.min(1, (total - prev) / (next - prev)) };
}
// cells that the next expansion will open (shown as a preview in the city)
export function nextLandCells(state) {
  if (state.landLevel >= LAND_LEVELS.length - 1) return [];
  return LAND_LEVELS[state.landLevel + 1].cells.filter(([x, z]) => !isLand(state, x, z)).map(([x, z]) => ({ x, z }));
}

export function footprint(x, z, size) {
  const cells = [];
  for (let dx = 0; dx < size; dx++) for (let dz = 0; dz < size; dz++) cells.push([x + dx, z + dz]);
  return cells;
}

export function buildIndex(state) {
  const bAt = new Map();
  const pAt = new Map();
  const pond = new Set();
  const moist = new Set();
  const wallAt = new Map(); // `${b}:${side}:${u}` -> plant
  const placedB = state.buildings;
  for (const b of placedB) {
    const def = BUILDING_MAP[b.def];
    for (const [x, z] of footprint(b.x, b.z, def.size)) {
      bAt.set(ck(x, z), b);
      if (def.pond) pond.add(ck(x, z));
    }
  }
  for (const p of state.plants) {
    if (p.stored) continue;
    if (p.wall) { wallAt.set(`${p.wall.b}:${p.wall.side}:${p.wall.u}`, p); continue; }
    const size = PLANT_MAP[p.species].size;
    for (const [x, z] of footprint(p.x, p.z, size)) pAt.set(ck(x, z), p);
  }
  const isWater = (x, z) => inBounds(x, z) && (terrainAt(state, x, z) === 'W' || pond.has(ck(x, z)));
  for (let x = 0; x < GRID; x++) {
    for (let z = 0; z < GRID; z++) {
      if (isWater(x, z)) continue;
      if (isWater(x + 1, z) || isWater(x - 1, z) || isWater(x, z + 1) || isWater(x, z - 1)) moist.add(ck(x, z));
    }
  }
  for (const b of placedB) {
    const def = BUILDING_MAP[b.def];
    if (!def.moist) continue;
    for (let x = b.x - 1; x <= b.x + def.size; x++) {
      for (let z = b.z - 1; z <= b.z + def.size; z++) {
        if (inBounds(x, z) && !isWater(x, z)) moist.add(ck(x, z));
      }
    }
  }
  return { bAt, pAt, pond, moist, wallAt, terrain: state.terrain || TERRAIN, open: (x, z) => isUnlocked(state, x, z) };
}

export function cellInfo(state, x, z, idx = buildIndex(state)) {
  return {
    terrain: terrainAt(state, x, z),
    unlocked: isUnlocked(state, x, z),
    house: isHouse(x, z),
    building: idx.bAt.get(ck(x, z)) || null,
    plant: idx.pAt.get(ck(x, z)) || null,
    pond: idx.pond.has(ck(x, z)),
    moist: idx.moist.has(ck(x, z)),
  };
}

// Habitat tokens for a (1x1 or 2x2) ground spot.
export function groundTokens(idx, x, z, size = 1) {
  const cells = footprint(x, z, size);
  let water = true; let pond = true; let grass = true; let sand = true; let anyMoist = false; let allDryLand = true;
  for (const [cx, cz] of cells) {
    if (!inBounds(cx, cz)) return new Set();
    if (!idx.open(cx, cz)) return new Set(); // locked land or the house
    const t = idx.terrain[cz][cx];
    const isPond = idx.pond.has(ck(cx, cz));
    const isWater = t === 'W' || isPond;
    const m = idx.moist.has(ck(cx, cz));
    if (!isWater) { water = false; pond = false; }
    if (!isPond) pond = false;
    if (isWater || t !== 'G') grass = false;
    if (isWater || t !== 'S') sand = false;
    if (m) anyMoist = true;
    if (isWater || m) allDryLand = false;
  }
  const tokens = new Set();
  if (water) tokens.add('water');
  if (pond) tokens.add('pond');
  if (grass) tokens.add('grass');
  if (grass && anyMoist) tokens.add('shore');
  if (sand) tokens.add('sand');
  if (sand && anyMoist) tokens.add('oasis');
  if (allDryLand) tokens.add('dry');
  return tokens;
}

export function wallSlotOutside(b, side, u) {
  const s = BUILDING_MAP[b.def].size;
  if (side === 0) return [b.x + u, b.z + s];
  if (side === 1) return [b.x + s, b.z + u];
  if (side === 2) return [b.x + u, b.z - 1];
  return [b.x - 1, b.z + u];
}

export function wallSlotFree(state, idx, b, side, u, ignorePlantId) {
  const def = BUILDING_MAP[b.def];
  if (!def || !def.walls) return false;
  if (u < 0 || u >= def.size) return false;
  const [ox, oz] = wallSlotOutside(b, side, u);
  if (inBounds(ox, oz) && idx.bAt.get(ck(ox, oz))) return false; // no light between buildings
  const occ = idx.wallAt.get(`${b.id}:${side}:${u}`);
  return !occ || occ.id === ignorePlantId;
}

export function allWallSlots(state, idx = buildIndex(state), ignorePlantId) {
  const out = [];
  for (const b of state.buildings) {
    const def = BUILDING_MAP[b.def];
    if (!def.walls) continue;
    for (let side = 0; side < 4; side++) {
      for (let u = 0; u < def.size; u++) {
        if (wallSlotFree(state, idx, b, side, u, ignorePlantId)) out.push({ wall: { b: b.id, side, u } });
      }
    }
  }
  return out;
}

/* ---------------------------------------------------------- placement */
export function hasBuilding(state, defId) {
  return state.buildings.some((b) => b.def === defId);
}

function speciesMatches(sp, tokens) { return sp.habitat.some((h) => tokens.has(h)); }

// Can a plant species be put on this spot?  spot = {x,z} or {wall:{b,side,u}}
export function canPlacePlant(state, speciesId, spot, ignorePlantId = null, idx = buildIndex(state)) {
  const sp = PLANT_MAP[speciesId];
  if (!sp || (sp.realm || 'town') !== realmOf(state)) return false;
  if (sp.kind === 'wall') {
    if (!spot.wall) return false;
    const b = state.buildings.find((x) => x.id === spot.wall.b);
    if (!b) return false;
    return wallSlotFree(state, idx, b, spot.wall.side, spot.wall.u, ignorePlantId);
  }
  if (spot.wall) return false;
  for (const [x, z] of footprint(spot.x, spot.z, sp.size)) {
    if (!inBounds(x, z) || !isUnlocked(state, x, z)) return false;
    const b = idx.bAt.get(ck(x, z));
    if (b && !BUILDING_MAP[b.def].pond) return false;
    const p = idx.pAt.get(ck(x, z));
    if (p && p.id !== ignorePlantId) return false;
  }
  return speciesMatches(sp, groundTokens(idx, spot.x, spot.z, sp.size));
}

export function canPlaceBuilding(state, defId, x, z, ignoreBuildingId = null) {
  const def = BUILDING_MAP[defId];
  if (!def || (def.realm || 'town') !== realmOf(state)) return false;
  const moving = ignoreBuildingId ? state.buildings.find((b) => b.id === ignoreBuildingId) : null;
  const carried = moving ? new Set(carriedPlants(state, moving).map((p) => p.id)) : new Set();
  const idx = buildIndex(state);
  for (const [cx, cz] of footprint(x, z, def.size)) {
    if (!inBounds(cx, cz) || !isUnlocked(state, cx, cz)) return false;
    const t = terrainAt(state, cx, cz);
    if (def.placeOn === 'river' && t !== 'W') return false;
    if (def.placeOn === 'land' && t === 'W') return false;
    if (def.placeOn === 'grass' && t !== 'G') return false;
    const b = idx.bAt.get(ck(cx, cz));
    if (b && b.id !== ignoreBuildingId) return false;
    const p = idx.pAt.get(ck(cx, cz));
    if (p && !carried.has(p.id)) return false;
  }
  return true;
}

// Aquatic plants sitting inside a pond travel with it.
export function carriedPlants(state, b) {
  const def = BUILDING_MAP[b.def];
  if (!def.pond) return [];
  return state.plants.filter((p) => !p.stored && !p.wall && p.x >= b.x && p.x < b.x + def.size && p.z >= b.z && p.z < b.z + def.size);
}

export function validBuildingSpots(state, defId, ignoreBuildingId = null) {
  const out = [];
  for (let x = 0; x < GRID; x++) for (let z = 0; z < GRID; z++) {
    if (canPlaceBuilding(state, defId, x, z, ignoreBuildingId)) out.push({ x, z });
  }
  return out;
}

export function validPlantSpots(state, speciesId, ignorePlantId = null) {
  const idx = buildIndex(state);
  const sp = PLANT_MAP[speciesId];
  if (sp.kind === 'wall') return allWallSlots(state, idx, ignorePlantId);
  const out = [];
  for (let x = 0; x < GRID; x++) for (let z = 0; z < GRID; z++) {
    if (canPlacePlant(state, speciesId, { x, z }, ignorePlantId, idx)) out.push({ x, z });
  }
  return out;
}

/* --------------------------------------------------------- hydration */
export function logEff(log) { return log.eff ?? log.amount * (log.type === 'drink' ? DRINK_FACTOR : 1); }

export function dayStats(state, day) {
  const logs = state.logs.filter((l) => l.day === day);
  let water = 0; let drink = 0; let eff = 0; let coins = 0;
  for (const l of logs) {
    if (l.type === 'drink') drink += l.amount; else water += l.amount;
    eff += logEff(l);
    coins += l.coins;
  }
  return { logs, water, drink, eff, coins: round1(coins), count: logs.length, ratio: eff / state.goal };
}

export function hydrationRatio(state, now) {
  const since = now - 24 * 3600 * 1000;
  let eff = 0;
  for (const l of state.logs) if (l.ts > since && l.ts <= now) eff += logEff(l);
  return eff / state.goal;
}

export function tierFromRatio(ratio) {
  let tier = 'dry';
  for (const t of TIER_ORDER) if (ratio >= TIERS[t].min) tier = t;
  return tier;
}

export function hydrationTier(state, now) { return tierFromRatio(hydrationRatio(state, now)); }

/* ----------------------------------------------------- plant status */
export function plantStage(p) {
  if (p.rotten) return 'rotten';
  if (p.dead) return 'dead';
  if (p.mound) return 'mound';
  const sp = PLANT_MAP[p.species];
  if (sp.fruit && p.perfectDays >= (sp.bloom ? 4 : 3)) return 'fruit';
  if (sp.bloom && p.perfectDays >= 2) return 'bloom';
  if (p.wateredDays >= 3 || p.leaves >= 8) return 'mature';
  if (p.wateredDays >= 1 || p.leaves >= 2) return 'young';
  return 'sprout';
}
export const STAGES = ['sprout', 'young', 'mature', 'bloom', 'fruit'];

export function plantGrowthScale(p) {
  return 1 + Math.min(p.perfectDays, 8) * 0.04;
}

export function maxLeaves(p) {
  const s = plantStage(p);
  return { mound: 0, sprout: 3, young: 6, mature: 10, bloom: 12, fruit: 12, dead: 0 }[s];
}

export function plantStatus(state, p, now) {
  const today = dayKey(now);
  const daysDry = dayDiff(p.lastWatered, today);
  return {
    daysDry,
    dead: p.dead,
    withered: !!p.dead && !p.rotten,   // can still be saved by drinking today
    rotten: !!p.rotten,                // humus: tap to remove
    warn: !p.dead && daysDry >= 2,
    urgent: !p.dead && daysDry >= DIE_AFTER_DRY_DAYS,
    daysLeft: Math.max(0, DIE_AFTER_DRY_DAYS - daysDry),
    stage: plantStage(p),
  };
}

/* ------------------------------------------------------ sprouting */
function freeGroundSpots(state, idx, size) {
  const out = [];
  for (let x = 0; x <= GRID - size; x++) {
    for (let z = 0; z <= GRID - size; z++) {
      let ok = true;
      for (const [cx, cz] of footprint(x, z, size)) {
        if (!isUnlocked(state, cx, cz)) { ok = false; break; }
        const b = idx.bAt.get(ck(cx, cz));
        if ((b && !BUILDING_MAP[b.def].pond) || idx.pAt.get(ck(cx, cz))) { ok = false; break; }
      }
      if (ok) out.push({ x, z, size, tokens: groundTokens(idx, x, z, size) });
    }
  }
  return out;
}

function requiresOk(state, sp) { return !sp.requires || hasBuilding(state, sp.requires); }
const realmPlants = (state) => PLANTS.filter((sp) => (sp.realm || 'town') === realmOf(state));

function pickWeighted(items, weightFn, rnd) {
  const total = items.reduce((s, it) => s + weightFn(it), 0);
  if (total <= 0) return null;
  let r = rnd() * total;
  for (const it of items) { r -= weightFn(it); if (r <= 0) return it; }
  return items[items.length - 1];
}

function tiersByDistance(tier) {
  const i = TIER_ORDER.indexOf(tier);
  return [...TIER_ORDER].sort((a, b) => Math.abs(TIER_ORDER.indexOf(a) - i) - Math.abs(TIER_ORDER.indexOf(b) - i));
}

// The tile inspector and the actual encounter use exactly the same habitats,
// multi-cell footprints and moisture fallback.
export function naturalOptions(state, now) {
  const idx = buildIndex(state);
  const spots1 = freeGroundSpots(state, idx, 1);
  const spots2 = freeGroundSpots(state, idx, 2);
  const walls = allWallSlots(state, idx).map((s) => ({ ...s, tokens: new Set(['wall']) }));
  const tier = hydrationTier(state, now);
  for (const t of [tier, ...tiersByDistance(tier).slice(1, 2)]) {
    const options = [];
    for (const sp of realmPlants(state)) {
      if (!sp.tiers.includes(t) || !requiresOk(state, sp)) continue;
      const pool = sp.kind === 'wall' ? walls : sp.size === 2 ? spots2 : spots1;
      const spots = pool.filter((s) => speciesMatches(sp, s.tokens));
      if (spots.length) options.push({ sp, spots });
    }
    if (options.length) return options;
  }
  return [];
}

export function plantsAtTile(state, x, z, now) {
  return naturalOptions(state, now).filter(({ sp, spots }) => spots.some((s) =>
    x >= s.x && z >= s.z && x < s.x + sp.size && z < s.z + sp.size
  )).map(({ sp }) => sp);
}

export function spawnNatural(state, now, rnd = Math.random) {
  const pick = pickWeighted(naturalOptions(state, now), ({ sp }) => {
    let w = 1;
    if (sp.tiers.length === 1) w *= 1.4;
    if (sp.size === 2) w *= 0.6;
    if (sp.theme) w *= 2; // each gardener's own plants turn up more often in their garden
    return w;
  }, rnd);
  if (!pick) return null;
  const spot = pick.spots[Math.floor(rnd() * pick.spots.length)];
  return addPlant(state, pick.sp.id, spot, dayKey(now), { mound: true, shiny: rnd() < SHINY_CHANCE });
}

// What would a seed grow into on this spot?
export function seedSpecies(state, spot, now, rnd = Math.random) {
  const idx = buildIndex(state);
  let tokens;
  if (spot.wall) {
    const b = state.buildings.find((x) => x.id === spot.wall.b);
    if (!b || !wallSlotFree(state, idx, b, spot.wall.side, spot.wall.u)) return null;
    tokens = new Set(['wall']);
  } else {
    if (!inBounds(spot.x, spot.z) || !isUnlocked(state, spot.x, spot.z)) return null;
    const b = idx.bAt.get(ck(spot.x, spot.z));
    if ((b && !BUILDING_MAP[b.def].pond) || idx.pAt.get(ck(spot.x, spot.z))) return null;
    tokens = groundTokens(idx, spot.x, spot.z, 1);
  }
  const tier = hydrationTier(state, now);
  for (const t of tiersByDistance(tier)) {
    const options = realmPlants(state).filter((sp) => sp.size === 1 && (sp.kind === 'wall') === !!spot.wall && sp.tiers.includes(t) && requiresOk(state, sp) && speciesMatches(sp, tokens));
    if (options.length) return options[Math.floor(rnd() * options.length)].id;
  }
  return null;
}

export function validSeedSpots(state, now) {
  const idx = buildIndex(state);
  const out = [];
  for (const s of freeGroundSpots(state, idx, 1)) {
    if (realmPlants(state).some((sp) => sp.size === 1 && sp.kind !== 'wall' && requiresOk(state, sp) && speciesMatches(sp, s.tokens))) out.push({ x: s.x, z: s.z });
  }
  return out.concat(allWallSlots(state, idx));
}

export function plantSeed(state, spot, now, rnd = Math.random) {
  if ((state.inventory.seeds || 0) <= 0) return null;
  const species = seedSpecies(state, spot, now, rnd);
  if (!species) return null;
  state.inventory.seeds -= 1;
  return addPlant(state, species, spot, dayKey(now), { shiny: rnd() < SHINY_CHANCE });
}

/* ----------------------------------------------------------- drinking */
export function drink(state, bottleId, type, now, rnd = Math.random) {
  state = rootOf(state);
  // the built-in sip works without any bottle
  const bottle = bottleId === SIP_ID ? { id: SIP_ID, name: '', capacity: SIP_ML, icon: 'cup' } : state.bottles.find((b) => b.id === bottleId);
  if (!bottle) return null;
  const today = dayKey(now);
  const amount = bottle.capacity;
  const factor = type === 'drink' ? DRINK_FACTOR : 1;
  const before = dayStats(state, today).eff;
  const volBefore = dayVolume(state, today);
  // only the part of this drink that fits under the daily cap counts: water past the cap
  // grows nothing and earns nothing (it only drowns roots, see below)
  const underCap = Math.max(0, Math.min(amount, DAILY_WATER_LIMIT - volBefore));
  const capped = amount - underCap;
  const eff = underCap * factor;
  // drinking grows the garden but earns no coins: coins only come from harvesting grown plants
  const coins = 0;
  const bonus = 0;
  const log = {
    id: nid(state, 'l'), ts: now, day: today, bottleId, bottleName: bottle.name, icon: bottle.icon, color: bottle.color,
    amount, type, eff, coins, ...(capped ? { capped } : {}), ...(bottleId === SIP_ID ? { sip: true } : {}),
  };
  state.logs.push(log);
  state.coins = round1(state.coins + coins);

  // every open realm is watered and grows with the same drink
  const realms = {};
  let watered = 0;
  for (const id of unlockedRealms(state)) {
    const R = realmView(state, id);
    if (id !== 'town') R.eff = (R.eff || 0) + eff;
    realms[id] = eff > 0 ? growRealm(R, eff, today, now, rnd) : noGrowth();
    watered += realms[id].watered;
  }
  const newRealms = updateRealms(state, now);
  const after = before + eff;
  const newSpecies = Object.values(realms).flatMap((r) => r.newSpecies);
  const newShinies = Object.values(realms).flatMap((r) => r.newShinies);

  // too much water: every 100 ml past the daily cap rots one land plant (roots drown);
  // plants that live in water are not harmed
  const volAfter = volBefore + amount;
  const overNow = Math.max(0, volAfter - DAILY_WATER_LIMIT) - Math.max(0, volBefore - DAILY_WATER_LIMIT);
  const rotted = [];
  if (overNow > 0) {
    const land = allPlants(state).filter((p) => !p.rotten && !isAquatic(p.species));
    let n = Math.ceil(overNow / ROT_EVERY_ML);
    while (n-- > 0 && land.length) {
      const p = land.splice(Math.floor(rnd() * land.length), 1)[0];
      p.dead = true; p.rotten = true; p.diedOn = today; p.rottenOn = today; p.rotCause = 'flood';
      rotted.push(p);
    }
  }
  return {
    log, coins, bonus, ...realms.town, realms, newRealms, watered, newSpecies, newShinies, rotted,
    capped, noGrowth: eff <= 0,
    limit: limitInfo(state, now),
    reachedGoal: before < state.goal && after >= state.goal,
    tier: hydrationTier(state, now),
  };
}

const noGrowth = () => ({ sprouts: [], revealed: [], revived: [], newSpecies: [], newShinies: [], grown: [], full: false, land: null, watered: 0 });

// irrigation, leaves, land expansion and new sprouts for one realm
function growRealm(state, eff, today, now, rnd) {
  const land = updateLand(state);

  // 0) a withered plant (not yet rotten) is saved by any drink
  const revived = [];
  for (const p of state.plants) {
    if (!p.dead || p.rotten) continue;
    p.dead = false; p.diedOn = null;
    revived.push(p);
  }

  // mounds from an earlier drink are watered now and grow into their plant
  const revealed = [];
  const newSpecies = [];
  const newShinies = [];
  for (const p of state.plants) {
    if (!p.mound || p.dead) continue;
    p.shiny ??= rnd() < SHINY_CHANCE;
    p.mound = false;
    revealed.push(p);
    const { first, firstShiny } = recordDiscovery(state, p, today);
    if (first) newSpecies.push(p.species);
    if (firstShiny) newShinies.push(p.species);
  }

  // 1) irrigation: every drink waters every living plant
  const alive = state.plants.filter((p) => !p.dead);
  for (const p of alive) p.lastWatered = today;

  // 2) leaves: every 100 ml (effective) grows one more leaf on the plant with the fewest leaves
  state.leafCarry = (state.leafCarry || 0) + eff;
  const grown = new Set();
  while (state.leafCarry >= LEAF_EVERY_ML) {
    state.leafCarry -= LEAF_EVERY_ML;
    const cands = alive.filter((p) => !p.stored && p.leaves < maxLeaves(p));
    if (!cands.length) break;
    const min = Math.min(...cands.map((p) => p.leaves));
    const lows = cands.filter((p) => p.leaves === min);
    const p = lows[Math.floor(rnd() * lows.length)];
    p.leaves += 1;
    grown.add(p.id);
  }

  // 3) new sprouts every 500 ml (effective)
  state.sproutProgress = (state.sproutProgress || 0) + eff;
  const sprouts = [];
  let full = false;
  while (state.sproutProgress >= SPROUT_EVERY_ML && sprouts.length < 3) {
    const p = spawnNatural(state, now, rnd);
    if (!p) { full = true; state.sproutProgress = Math.min(state.sproutProgress, SPROUT_EVERY_ML); break; }
    state.sproutProgress -= SPROUT_EVERY_ML;
    sprouts.push(p);
  }
  if (!full) state.sproutProgress = Math.min(state.sproutProgress, SPROUT_EVERY_ML * 2);
  return { sprouts, revealed, revived, newSpecies, newShinies, grown: [...grown], full, land, watered: alive.length };
}

/* ------------------------------------------------- water intoxication limits */
const isAquatic = (id) => { const h = PLANT_MAP[id].habitat; return h.includes('water') || h.includes('pond'); };
export function dayVolume(state, day) {
  return rootOf(state).logs.reduce((s, l) => s + (l.day === day ? l.amount : 0), 0);
}
// today's total of all fluids against the daily cap, and the last hour against what kidneys can clear
export function limitInfo(state, now, extra = 0) {
  const root = rootOf(state);
  const today = dayVolume(root, dayKey(now)) + extra;
  const hour = root.logs.reduce((s, l) => s + (l.ts > now - 3600e3 && l.ts <= now ? l.amount : 0), 0) + extra;
  return {
    today, limit: DAILY_WATER_LIMIT, left: DAILY_WATER_LIMIT - today,
    warn: today >= DAILY_WATER_LIMIT - LIMIT_WARN_MARGIN, over: today > DAILY_WATER_LIMIT,
    hour, hourLimit: HOURLY_WATER_LIMIT, fast: hour > HOURLY_WATER_LIMIT,
  };
}

/* ------------------------------------------------- "too long without water" */
export const REMIND_OPTIONS = [2, 3, 4, 0]; // hours; 0 = off
export function lastDrinkTs(state) {
  let last = null;
  for (const l of state.logs) if (last === null || l.ts > last) last = l.ts;
  return last;
}
// overdue = no drink (water or beverage) for `remindHours` hours (counted from the town's creation before the first drink)
export function thirstInfo(state, now) {
  const hours = state.remindHours ?? 3;
  const last = lastDrinkTs(state) ?? state.createdAt ?? now;
  const since = Math.max(0, now - last);
  return { hours, last, since, overdue: hours > 0 && since >= hours * 3600e3 };
}

export function deleteLog(state, logId, now) {
  state = rootOf(state);
  const today = dayKey(now);
  const i = state.logs.findIndex((l) => l.id === logId);
  if (i < 0 || state.logs[i].day !== today) return false;
  const log = state.logs[i];
  state.coins = Math.max(0, round1(state.coins - log.coins));
  for (const r of Object.values(state.realms || {})) if (log.ts >= (r.unlockedAt || 0)) r.eff = Math.max(0, (r.eff || 0) - logEff(log));
  state.logs.splice(i, 1);
  return true;
}

/* ----------------------------------------------------- daily closing */
export function scoreDay(state, day) {
  const st = dayStats(state, day);
  const ratio = st.eff / state.goal;
  const blocks = new Set(st.logs.map((l) => Math.floor(new Date(l.ts).getHours() / 2))).size;
  const total = st.water + st.drink;
  const drinkShare = total ? st.drink / total : 0;
  let amountScore;
  if (ratio < PERFECT_MIN) amountScore = 80 * (ratio / PERFECT_MIN);
  else if (ratio <= PERFECT_MAX) amountScore = 80;
  else if (ratio <= 2) amountScore = 70;
  else amountScore = 55;
  const spreadScore = Math.min(blocks, 5) * 3;
  const pureScore = total === 0 ? 0 : drinkShare <= 0.2 ? 5 : drinkShare <= 0.5 ? 3 : 0;
  const score = Math.round(Math.min(100, amountScore + spreadScore + pureScore));
  const stars = score >= 90 ? 5 : score >= 75 ? 4 : score >= 55 ? 3 : score >= 35 ? 2 : score > 0 ? 1 : 0;
  const perfect = ratio >= PERFECT_MIN && ratio <= PERFECT_MAX;
  // feedback keys (texts live in i18n)
  const msgs = [];
  if (st.count === 0) msgs.push('fb_none');
  else if (ratio < 0.4) msgs.push('fb_verylow');
  else if (ratio < PERFECT_MIN) msgs.push('fb_low');
  else if (ratio <= PERFECT_MAX) msgs.push('fb_perfect');
  else if (ratio <= 2) msgs.push('fb_high');
  else msgs.push('fb_toohigh');
  const tips = [];
  if (st.count > 0) {
    const first = Math.min(...st.logs.map((l) => new Date(l.ts).getHours()));
    const nightEff = st.logs.filter((l) => new Date(l.ts).getHours() >= 21).reduce((s, l) => s + logEff(l), 0);
    if (drinkShare > 0.5) tips.push('tip_sugar');
    if (blocks <= 2 && st.count >= 1) tips.push('tip_spread');
    if (first >= 10) tips.push('tip_morning');
    if (st.eff > 0 && nightEff / st.eff > 0.4) tips.push('tip_night');
  }
  if (!tips.length) tips.push(perfect ? 'tip_keep' : 'tip_bottle');
  return {
    day, score, stars, perfect, ratio: Math.round(ratio * 100) / 100,
    eff: st.eff, water: st.water, drink: st.drink, count: st.count, coins: st.coins, blocks,
    goal: state.goal, msgs, tips: tips.slice(0, 2),
  };
}

export function processDays(state, now) {
  state = rootOf(state);
  const today = dayKey(now);
  const plants = allPlants(state);
  const closed = [];
  const deaths = [];
  if (!state.lastProcessed) state.lastProcessed = today;
  let d = state.lastProcessed;
  let guard = 0;
  while (d < today && guard++ < 400) {
    const entry = scoreDay(state, d);
    for (const p of plants) {
      if (p.dead || p.lastWatered !== d) continue;
      p.wateredDays += 1;
      if (entry.perfect) p.perfectDays += 1;
    }
    state.perfectStreak = entry.perfect ? (state.perfectStreak || 0) + 1 : 0;
    entry.streak = state.perfectStreak;
    if (entry.streak >= 3) entry.tips = ['tip_streak', ...entry.tips].slice(0, 2);
    // deaths happen at the start of the next day
    const next = addDays(d, 1);
    const died = [];
    for (const p of plants) {
      if (p.dead) continue;
      if (dayDiff(p.lastWatered, next) > DIE_AFTER_DRY_DAYS) {
        p.dead = true; p.diedOn = next; died.push(p.species); deaths.push(p);
      }
    }
    // a plant that stayed withered for a whole day (24 h without a drink) rots into humus
    let rottedN = 0;
    for (const p of plants) {
      if (!p.dead || p.rotten || !p.diedOn || dayDiff(p.diedOn, next) < 1) continue;
      p.rotten = true; p.rottenOn = next; p.rotCause = 'dry'; rottedN++;
    }
    entry.died = died.length;
    entry.rotted = rottedN;
    if (died.length) entry.msgs.push('fb_died');
    entry.thirsty = plants.filter((p) => !p.dead && dayDiff(p.lastWatered, next) >= 2).length;
    if (d >= state.startDay) { state.diary[d] = entry; closed.push(entry); }
    d = next;
  }
  state.lastProcessed = today;
  return { closed, deaths };
}

/* ------------------------------------------------------------- harvest */
// Only grown plants (mature, blooming or fruiting) can be harvested; sprouts and seedlings cannot.
export const HARVEST_STAGES = ['mature', 'bloom', 'fruit'];
export function canHarvest(p) {
  return !!p && !p.mound && !p.dead && !p.rotten && !p.stored && HARVEST_STAGES.includes(plantStage(p));
}
// Coins for harvesting a grown plant; shiny plants give five times as much.
export function harvestValue(p) {
  if (!canHarvest(p)) return 0;
  const stage = plantStage(p);
  const base = HARVEST_COINS[stage] || 0;
  return base * (PLANT_MAP[p.species].size === 2 ? HARVEST_BIG : 1) * (p.shiny ? SHINY_HARVEST : 1);
}
// The plant is picked: it leaves the garden and turns into coins (the book keeps it).
export function harvestPlant(state, id) {
  const p = state.plants.find((v) => v.id === id);
  const coins = harvestValue(p);
  if (!coins) return null;
  state.plants = state.plants.filter((v) => v !== p);
  const root = rootOf(state);
  root.coins = round1((root.coins || 0) + coins);
  root.harvested = (root.harvested || 0) + 1;
  return { coins, plant: p };
}

/* ------------------------------------------------------------- house decorations */
// state is a realm view: each garden's house has its own decorations
export function decorOf(state) {
  if (!state.decor) state.decor = { owned: [], off: [] };
  return state.decor;
}
export const hasDecor = (state, id) => decorOf(state).owned.includes(id);
export const decorShown = (state) => decorOf(state).owned.filter((id) => !decorOf(state).off.includes(id));
export function buyDecor(state, id) {
  const def = DECOR_MAP[id];
  const root = rootOf(state);
  if (!def || hasDecor(state, id) || root.coins < def.price) return false;
  root.coins = round1(root.coins - def.price);
  decorOf(state).owned.push(id);
  return true;
}
// show or hide a decoration you own
export function toggleDecor(state, id) {
  const d = decorOf(state);
  if (!d.owned.includes(id)) return false;
  d.off = d.off.includes(id) ? d.off.filter((x) => x !== id) : [...d.off, id];
  return true;
}

/* ------------------------------------------------------------- shop */
export function buy(state, defId, now) {
  const def = BUILDING_MAP[defId];
  if (!def || state.coins < def.price) return false;
  state.coins = round1(state.coins - def.price);
  state.inventory.buildings[defId] = (state.inventory.buildings[defId] || 0) + 1;
  if (!state.discovered.buildings[defId]) state.discovered.buildings[defId] = dayKey(now);
  return true;
}
export function buySeed(state) {
  if (state.coins < SEED_PRICE) return false;
  state.coins = round1(state.coins - SEED_PRICE);
  state.inventory.seeds = (state.inventory.seeds || 0) + 1;
  return true;
}

export function placeBuilding(state, defId, x, z) {
  if ((state.inventory.buildings[defId] || 0) <= 0) return null;
  if (!canPlaceBuilding(state, defId, x, z)) return null;
  state.inventory.buildings[defId] -= 1;
  const b = { id: nid(state, 'b'), def: defId, x, z, rot: 0 };
  state.buildings.push(b);
  return b;
}

export function moveBuilding(state, id, x, z) {
  const b = state.buildings.find((v) => v.id === id);
  if (!b || !canPlaceBuilding(state, b.def, x, z, id)) return false;
  const dx = x - b.x; const dz = z - b.z;
  for (const p of carriedPlants(state, b)) { p.x += dx; p.z += dz; }
  b.x = x; b.z = z;
  // wall plants whose wall is now blocked go to the backpack
  const idx = buildIndex(state);
  for (const p of state.plants) {
    if (!p.wall || p.stored) continue;
    const ob = state.buildings.find((v) => v.id === p.wall.b);
    if (ob && !wallSlotFree(state, idx, ob, p.wall.side, p.wall.u, p.id)) { p.stored = true; p.wall = null; }
  }
  return true;
}

export function rotateBuilding(state, id) {
  const b = state.buildings.find((v) => v.id === id);
  if (b) b.rot = ((b.rot || 0) + 1) % 4;
}

export function storeBuilding(state, id) {
  const b = state.buildings.find((v) => v.id === id);
  if (!b) return false;
  for (const p of carriedPlants(state, b)) { p.stored = true; p.x = null; p.z = null; }
  for (const p of state.plants) if (p.wall && p.wall.b === id) { p.stored = true; p.wall = null; }
  state.buildings = state.buildings.filter((v) => v !== b);
  state.inventory.buildings[b.def] = (state.inventory.buildings[b.def] || 0) + 1;
  return true;
}

export function movePlant(state, id, spot) {
  const p = state.plants.find((v) => v.id === id);
  if (!p || p.dead) return false;
  if (!canPlacePlant(state, p.species, spot, id)) return false;
  if (spot.wall) { p.wall = { ...spot.wall }; p.x = null; p.z = null; } else { p.wall = null; p.x = spot.x; p.z = spot.z; }
  p.stored = false;
  return true;
}

export function storePlant(state, id) {
  const p = state.plants.find((v) => v.id === id);
  if (!p || p.dead) return false;
  p.stored = true; p.x = null; p.z = null; p.wall = null;
  return true;
}

export function removePlant(state, id) {
  state.plants = state.plants.filter((p) => p.id !== id);
}

export function cityStats(state) {
  const placed = state.plants.filter((p) => !p.stored);
  return {
    plants: placed.filter((p) => !p.dead).length,
    dead: placed.filter((p) => p.dead).length,
    buildings: state.buildings.length,
    leaves: placed.reduce((s, p) => s + (p.dead ? 0 : p.leaves), 0),
    days: Object.keys(state.diary).length + 1,
  };
}

export { PLANTS, BUILDINGS, PLANT_MAP, BUILDING_MAP, SEED_PRICE };
