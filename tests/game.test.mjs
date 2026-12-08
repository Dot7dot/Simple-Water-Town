// Rule tests for Simple Water Town: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as G from '../js/game.js';
import { LAND_LEVELS, LEGACY_TERRAIN, PLANTS, PLANT_ICONS, BUILDINGS } from '../js/data.js';

const DAY = 86400000;
const H = 3600e3;
const now = new Date(2026, 11, 8, 9, 0).getTime();
const MAX = LAND_LEVELS.length - 1;
const spotOf = (p) => ({ x: p.x, z: p.z });

/* ---------------------------------------------------- the simple game: no buildings, seeds or climbers */
{
  assert.equal(BUILDINGS.length, 0, 'no buildings');
  assert.ok(PLANTS.every((p) => p.kind !== 'wall'), 'no wall climbers');
  assert.ok(PLANTS.every((p) => !p.requires), 'no plant needs a building');
  for (const id of PLANT_ICONS) assert.ok(fs.existsSync(new URL(`../assets/plants/${id}.png`, import.meta.url)), 'icon file for ' + id);
  assert.ok(fs.existsSync(new URL('../assets/plants/_sprout.png', import.meta.url)));
  const s = G.createInitialState(now);
  assert.equal(s.buildings.length, 0);
  assert.equal(s.inventory.seeds, 0, 'no seeds');
}

/* ---------------------------------------------------- starting plot */
{
  const s = G.createInitialState(now);
  const [x0, z0, x1, z1] = G.landRect(s);
  assert.equal((x1 - x0 + 1) * (z1 - z0 + 1), 6, '2x3 plot');
  let water = 0;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (G.terrainAt(s, x, z) === 'W') water++;
  assert.equal(water, 1, 'one small spring');
  for (const p of s.plants) assert.ok(G.canPlacePlant(s, p.species, spotOf(p), p.id), 'starter ' + p.species);
  assert.equal(G.canPlacePlant(s, 'clover', { x: 0, z: 0 }), false, 'locked land');
}

/* ---------------------------------------------------- habitats still follow nature */
{
  const s = G.createInitialState(now); s.landLevel = MAX;
  assert.equal(G.canPlacePlant(s, 'cactus', { x: 6, z: 4 }), false, 'cactus in river');
  assert.equal(G.canPlacePlant(s, 'cactus', { x: 6, z: 3 }), false, 'cactus by river');
  assert.equal(G.canPlacePlant(s, 'cactus', { x: 0, z: 3 }), true, 'cactus on dry grass');
  assert.equal(G.canPlacePlant(s, 'waterlily', { x: 0, z: 3 }), false);
  assert.equal(G.canPlacePlant(s, 'waterlily', { x: 6, z: 4 }), true);
  assert.equal(G.canPlacePlant(s, 'lotus', { x: 6, z: 4 }), true, 'lotus grows in water (no pond needed)');
  assert.equal(G.canPlacePlant(s, 'palm', { x: 1, z: 7 }), true, 'palm in the oasis');
  assert.equal(G.canPlacePlant(s, 'palm', { x: 3, z: 9 }), false, 'palm on dry sand');
}

/* ---------------------------------------------------- drinking, sprouts, land */
{
  const s = G.createInitialState(now);
  const w = G.addBottle(s, { name: 'Big', capacity: 1000, icon: 'jug' });
  const r = G.drink(s, w.id, 'water', now, () => 0.3);
  assert.deepEqual(r.land, { from: 0, to: 1, cells: 3 });
  assert.equal(r.sprouts.length, 2);
  for (const p of s.plants) assert.ok(G.canPlacePlant(s, p.species, spotOf(p), p.id), 'sprout valid ' + p.species);
  const r2 = G.drink(s, w.id, 'drink', now + 1000);
  assert.equal(r2.log.eff, 500, 'beverages water at half strength');
}

/* ---------------------------------------------------- dry spells and growth */
{
  const s = G.createInitialState(now);
  const w = G.addBottle(s, { name: 'Big', capacity: 1000, icon: 'jug' });
  G.drink(s, w.id, 'water', now);
  G.processDays(s, now + 3 * DAY);
  assert.ok(G.plantStatus(s, s.plants[0], now + 3 * DAY).urgent);
  G.processDays(s, now + 4 * DAY);
  assert.ok(s.plants.every((p) => p.dead), 'three dry days');

  const s2 = G.createInitialState(now);
  const b2 = G.addBottle(s2, { name: 'x', capacity: 500, icon: 'cup' });
  for (let d = 0; d < 5; d++) { G.processDays(s2, now + d * DAY); for (let k = 0; k < 4; k++) G.drink(s2, b2.id, 'water', now + d * DAY + k * 3 * H); }
  G.processDays(s2, now + 5 * DAY);
  assert.equal(s2.plants.find((p) => p.species === 'fern').perfectDays, 5);
  assert.ok(s2.plants.every((p) => !p.dead));
}

/* ---------------------------------------------------- low intake -> hardy plants */
{
  const s = G.createInitialState(now);
  const small = G.addBottle(s, { name: 's', capacity: 500, icon: 'flask' });
  s.goal = 4000;
  for (let i = 0; i < 20; i++) { s.sproutProgress = 500; G.drink(s, small.id, 'drink', now + i * 25 * H); }
  const low = [...new Set(s.plants.slice(2).map((p) => p.species))];
  for (const sp of low) assert.ok(G.PLANT_MAP[sp].tiers.some((t) => t === 'dry' || t === 'low'), 'dry-tier species ' + sp);
}

/* ---------------------------------------------------- realms */
{
  const s = G.createInitialState(now);
  const w = G.addBottle(s, { name: 'Big', capacity: 1000, icon: 'jug' });
  let t = now;
  while (s.landLevel < 9) { t += 3 * H; G.drink(s, w.id, 'water', t); }
  assert.deepEqual(G.unlockedRealms(s), ['town', 'forest']);
  const F = G.realmView(s, 'forest');
  assert.equal(F.buildings.length, 0, 'realms start without buildings');
  for (const p of F.plants) assert.ok(G.canPlacePlant(F, p.species, spotOf(p), p.id), 'forest starter ' + p.species);
  const before = F.plants.length;
  G.drink(s, w.id, 'water', t + H);
  for (const p of F.plants.slice(before)) assert.equal(G.PLANT_MAP[p.species].realm, 'forest');
  while (F.landLevel < 9) { t += 3 * H; G.drink(s, w.id, 'water', t); }
  assert.deepEqual(G.unlockedRealms(s), ['town', 'forest', 'sea']);
  const S = G.realmView(s, 'sea');
  for (const p of S.plants) assert.ok(G.canPlacePlant(S, p.species, spotOf(p), p.id), 'sea starter ' + p.species);
  S.landLevel = MAX;
  assert.equal(G.canPlacePlant(S, 'crinoid', { x: 4, z: 2 }), true, 'sea lily in the trench');
  assert.equal(G.canPlacePlant(S, 'seagrass', { x: 3, z: 0 }), false, 'seagrass not on rock');
}

/* ---------------------------------------------------- save / load / reminder */
{
  const s = G.createInitialState(now);
  const json = JSON.parse(JSON.stringify(s));
  G.migrate(json);
  assert.notDeepEqual(json.terrain, LEGACY_TERRAIN, 'new saves use the new map');
  assert.equal(G.thirstInfo(s, now + 3 * H).overdue, true);
  const w = G.addBottle(s, { name: 'x', capacity: 300, icon: 'cup' });
  G.drink(s, w.id, 'water', now + 3 * H);
  assert.equal(G.thirstInfo(s, now + 4 * H).overdue, false);
}

console.log('all tests passed');
