// Rule tests for Simple Water Town: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as G from '../js/game.js';
import { LAND_LEVELS, LEGACY_TERRAIN, PLANTS, PLANT_ICONS, BUILDINGS, SHINY_CHANCE, REALM_ORDER, HOUSE_CELLS, DECOR, CHARACTERS, REALMS, OLD_TOWN_TERRAIN_2 } from '../js/data.js';
import { PLANT_ART, plantPose } from '../js/plantArt.js';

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

/* ---------------------------------------------------- starting plot: a star around the house */
{
  const s = G.createInitialState(now);
  const cells = G.landCells(s);
  assert.equal(cells.length, 12, 'house hexagon + six points');
  assert.equal(G.landProgress(s).size, 6, 'six tiles to plant');
  // the house is six triangles around one point: three in each of two rows, alternating up and down
  assert.equal(HOUSE_CELLS.length, 6);
  for (const [x, z] of HOUSE_CELLS) {
    assert.ok(G.isLand(s, x, z) && G.isHouse(x, z) && !G.isUnlocked(s, x, z), 'house cell ' + x + ',' + z);
    assert.equal(G.canPlacePlant(s, 'clover', { x, z }), false, 'nothing grows on the house plot');
  }
  // every map has the same house in every land level
  for (const lvl of LAND_LEVELS) for (const [x, z] of HOUSE_CELLS) assert.ok(lvl.set.has(`${x},${z}`));
  let water = 0;
  for (const [x, z] of cells) if (G.terrainAt(s, x, z) === 'W') water++;
  assert.equal(water, 1, 'one small spring');
  for (const p of s.plants) assert.ok(G.canPlacePlant(s, p.species, spotOf(p), p.id), 'starter ' + p.species);
  assert.equal(G.canPlacePlant(s, 'clover', { x: 0, z: 0 }), false, 'locked land');
  // land grows in rings and never loses a cell
  for (let i = 1; i < LAND_LEVELS.length; i++) {
    for (const [x, z] of LAND_LEVELS[i - 1].cells) assert.ok(LAND_LEVELS[i].set.has(`${x},${z}`));
    assert.ok(LAND_LEVELS[i].tiles > LAND_LEVELS[i - 1].tiles);
  }
  assert.equal(LAND_LEVELS[LAND_LEVELS.length - 1].tiles, 30);
}

/* ---------------------------------------------------- habitats still follow nature */
{
  const s = G.createInitialState(now); s.landLevel = MAX;
  assert.equal(G.canPlacePlant(s, 'cactus', { x: 8, z: 4 }), false, 'cactus in the stream');
  assert.equal(G.canPlacePlant(s, 'cactus', { x: 7, z: 3 }), false, 'cactus by the stream');
  assert.equal(G.canPlacePlant(s, 'cactus', { x: 3, z: 3 }), true, 'cactus on dry grass');
  assert.equal(G.canPlacePlant(s, 'waterlily', { x: 3, z: 3 }), false);
  assert.equal(G.canPlacePlant(s, 'waterlily', { x: 8, z: 4 }), true);
  assert.equal(G.canPlacePlant(s, 'lotus', { x: 8, z: 4 }), true, 'lotus grows in water (no pond needed)');
  assert.equal(G.canPlacePlant(s, 'palm', { x: 2, z: 4 }), true, 'palm on the sand by the oasis pool');
  assert.equal(G.canPlacePlant(s, 'palm', { x: 2, z: 3 }), false, 'palm on dry sand');
  assert.equal(G.canPlacePlant(s, 'barrel', { x: 2, z: 3 }), true, 'barrel cactus on sand');
}

/* ---------------------------------------------------- drinking, sprouts, land */
{
  const s = G.createInitialState(now);
  const w = G.addBottle(s, { name: 'Big', capacity: 1000, icon: 'jug' });
  const r = G.drink(s, w.id, 'water', now, () => 0.3);
  assert.deepEqual(r.land, { from: 0, to: 1, cells: 6 });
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
  assert.equal(s2.plants.find((p) => p.species === 'clover').perfectDays, 5);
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
  while (s.landLevel < MAX) { t += 3 * H; G.drink(s, w.id, 'water', t); }
  assert.deepEqual(G.unlockedRealms(s), ['town', 'forest']);
  assert.equal(MAX, 5, 'land stops at the sixth ring step'); assert.equal(G.landCells(s).length, 36);
  t += 3 * H; G.drink(s, w.id, 'water', t); assert.equal(s.landLevel, MAX, 'no bigger than 30 tiles');
  assert.equal(G.landProgress(s).done, true);
  const F = G.realmView(s, 'forest');
  assert.equal(F.buildings.length, 0, 'realms start without buildings');
  for (const p of F.plants) assert.ok(G.canPlacePlant(F, p.species, spotOf(p), p.id), 'forest starter ' + p.species);
  const before = F.plants.length;
  G.drink(s, w.id, 'water', t + H);
  for (const p of F.plants.slice(before)) assert.equal(G.PLANT_MAP[p.species].realm, 'forest');
  while (F.landLevel < MAX) { t += 3 * H; G.drink(s, w.id, 'water', t); }
  assert.deepEqual(G.unlockedRealms(s), ['town', 'forest', 'sea']);
  const S = G.realmView(s, 'sea');
  for (const p of S.plants) assert.ok(G.canPlacePlant(S, p.species, spotOf(p), p.id), 'sea starter ' + p.species);
  S.landLevel = MAX;
  assert.equal(G.canPlacePlant(S, 'crinoid', { x: 6, z: 6 }), true, 'sea lily in the trench');
  assert.equal(G.canPlacePlant(S, 'seagrass', { x: 7, z: 3 }), false, 'seagrass not on rock');
  assert.equal(G.canPlacePlant(S, 'seagrass', { x: 2, z: 4 }), true, 'seagrass on the seabed');
}

/* ---------------------------------------------------- older saves with land past 5x5 */
{
  const s = G.createInitialState(now);
  s.terrain = (await import('../js/data.js')).OLD_TOWN_TERRAIN.slice();
  s.landLevel = 12;
  s.plants.push({ id: 'p_far', species: 'clover', x: 8, z: 1, leaves: 2, plantedOn: G.dayKey(now), lastWatered: G.dayKey(now), stored: false });
  s.plants.push({ id: 'p_house', species: 'clover', x: 5, z: 5, leaves: 2, plantedOn: G.dayKey(now), lastWatered: G.dayKey(now), stored: false });
  delete s.decor;
  const m = G.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.landLevel, MAX);
  assert.equal(m.terrain[4][8], 'W', 'old default map gets the new hexagon map');
  for (const id of ['p_far', 'p_house']) {
    const p = m.plants.find((q) => q.id === id);
    assert.ok(p && G.isUnlocked(m, p.x, p.z) && !G.isHouse(p.x, p.z), 'a plant outside the land or under the house moves ' + id);
  }
  assert.ok(G.unlockedRealms(m).includes('forest'), 'a full town opens the rainforest');
  assert.deepEqual(m.decor, { owned: [], off: [] });
  const s5 = G.createInitialState(now); s5.terrain = OLD_TOWN_TERRAIN_2.slice();
  assert.deepEqual(G.migrate(s5).terrain, G.createInitialState(now).terrain, 'the 5x5 map is redrawn too');
}

/* ---------------------------------------------------- little mounds before new plants */
{
  const s = G.createInitialState(now);
  assert.ok(s.plants.every((p) => !p.mound), 'starter plants are already grown');
  const w = G.addBottle(s, { name: 'Big', capacity: 1000, icon: 'jug' });
  const r1 = G.drink(s, w.id, 'water', now, () => 0.3);
  assert.equal(r1.sprouts.length, 2);
  for (const p of r1.sprouts) {
    assert.equal(p.mound, true, 'a newcomer starts as a mound');
    assert.equal(G.plantStage(p), 'mound');
    assert.equal(s.discovered.plants[p.species], undefined, 'not discovered while it is a mound');
  }
  assert.deepEqual(r1.revealed, [], 'nothing grows from a mound in the same drink');
  const r2 = G.drink(s, w.id, 'water', now + H, () => 0.9);
  assert.deepEqual(r2.revealed.map((p) => p.id).sort(), r1.sprouts.map((p) => p.id).sort(), 'the next drink grows them');
  for (const p of r1.sprouts) {
    assert.ok(!p.mound);
    assert.ok(['sprout', 'young'].includes(G.plantStage(p)), 'grew into a plant');
    assert.ok(s.discovered.plants[p.species], 'discovered when it grows');
  }
  assert.ok(r2.newSpecies.length >= 1 && r2.newSpecies.length <= 2, 'new species are reported for the unlock card');
  assert.ok(r2.newSpecies.every((id) => r1.sprouts.some((p) => p.species === id)));
  for (const p of r2.sprouts) assert.equal(p.mound, true, 'this drink makes new mounds again');
  // an already known species does not unlock again
  const r3 = G.drink(s, w.id, 'water', now + 2 * H);
  for (const id of r3.newSpecies) assert.ok(!r2.newSpecies.includes(id));
}

/* ---------------------------------------------------- withering, rescue and humus */
{
  const s = G.createInitialState(now);
  const w = G.addBottle(s, { name: 'x', capacity: 300, icon: 'cup' });
  G.drink(s, w.id, 'water', now);
  G.processDays(s, now + 4 * DAY);
  const fern = s.plants.find((p) => p.species === 'clover');
  assert.equal(G.plantStatus(s, fern, now + 4 * DAY).withered, true, 'three dry days: withered');
  assert.equal(G.plantStage(fern), 'dead');
  const r = G.drink(s, w.id, 'water', now + 4 * DAY + H);
  assert.ok(r.revived.some((p) => p.id === fern.id), 'a drink within 24h saves it');
  assert.equal(fern.dead, false);
  assert.equal(G.plantStage(fern) === 'dead' || G.plantStage(fern) === 'rotten', false);

  const s2 = G.createInitialState(now);
  const w2 = G.addBottle(s2, { name: 'x', capacity: 300, icon: 'cup' });
  G.drink(s2, w2.id, 'water', now);
  G.processDays(s2, now + 4 * DAY);
  assert.ok(s2.plants.every((p) => p.dead && !p.rotten), 'withered');
  G.processDays(s2, now + 5 * DAY);
  assert.ok(s2.plants.every((p) => p.rotten), '24h later without a drink: humus');
  assert.equal(G.plantStage(s2.plants[0]), 'rotten');
  assert.equal(s2.diary[G.dayKey(now + 4 * DAY)].rotted, s2.plants.length);
  const humusIds = s2.plants.map((p) => p.id);
  const r2 = G.drink(s2, w2.id, 'water', now + 5 * DAY + H);
  assert.equal(r2.revived.length, 0, 'humus cannot be saved');
  assert.ok(s2.plants.filter((p) => humusIds.includes(p.id)).every((p) => p.rotten));
  // humus keeps its tile until it is removed
  const hum = s2.plants[0];
  assert.equal(G.canPlacePlant(s2, 'clover', { x: hum.x, z: hum.z }), false);
  G.removePlant(s2, hum.id);
  assert.ok(!s2.plants.some((p) => p.id === hum.id));

  // old saves: plants that withered more than a day ago have rotted
  const old = G.createInitialState(now);
  old.plants[0].dead = true; old.plants[0].diedOn = '2020-01-01';
  old.plants[1].dead = true; delete old.plants[1].diedOn;
  G.migrate(old);
  assert.ok(old.plants[0].rotten && old.plants[1].rotten);
}

/* ---------------------------------------------------- water intoxication limits */
{
  const s = G.createInitialState(now);
  s.landLevel = MAX;
  const w = G.addBottle(s, { name: 'L', capacity: 1000, icon: 'jug' });
  let t = now;
  for (let i = 0; i < 4; i++) { t += 2 * H; G.drink(s, w.id, 'water', t); }
  let info = G.limitInfo(s, t);
  assert.equal(info.today, 4000); assert.equal(info.warn, false);
  t += 2 * H; const r5 = G.drink(s, w.id, 'drink', t);
  assert.equal(r5.limit.today, 5000, 'beverages count fully toward the limit');
  assert.equal(r5.limit.warn, true, 'red warning within 1000 ml of the cap');
  assert.equal(r5.limit.left, 1000);
  assert.equal(r5.rotted.length, 0);
  t += 2 * H; const r6 = G.drink(s, w.id, 'water', t);
  assert.equal(r6.limit.over, false); assert.equal(r6.rotted.length, 0, 'exactly at the cap is still ok');
  const aquaticBefore = s.plants.filter((p) => G.PLANT_MAP[p.species].habitat.includes('water')).map((p) => p.id);
  const landAlive = s.plants.filter((p) => !p.dead && !G.PLANT_MAP[p.species].habitat.includes('water')).length;
  t += 2 * H; const r7 = G.drink(s, w.id, 'water', t, () => 0.1);
  assert.equal(r7.limit.over, true);
  const landLeft = s.plants.filter((p) => !p.rotten && !G.PLANT_MAP[p.species].habitat.includes('water')).length;
  assert.ok(landAlive > 0);
  assert.ok(r7.rotted.length === 10 || (r7.rotted.length < 10 && landLeft === 0), 'every 100 ml past the cap rots a land plant');
  for (const p of r7.rotted) { assert.ok(p.rotten); assert.equal(p.rotCause, 'flood'); assert.ok(!aquaticBefore.includes(p.id), 'water plants are spared'); }
  // water past the cap grows nothing and earns nothing
  assert.equal(r7.noGrowth, true); assert.equal(r7.capped, 1000); assert.equal(r7.coins, 0); assert.equal(r7.log.eff, 0);
  assert.equal(r7.sprouts.length + r7.revealed.length + r7.grown.length, 0, 'no growth past the cap');
  const plantsNow = s.plants.length, leavesNow = s.plants.reduce((n, p) => n + p.leaves, 0), coinsNow = s.coins, landNow = s.landLevel;
  t += 0.5 * H; const r8 = G.drink(s, w.id, 'water', t, () => 0.1);
  assert.equal(r8.noGrowth, true);
  assert.equal(s.plants.length, plantsNow, 'no new mounds past the cap');
  assert.ok(s.plants.reduce((n, p) => n + p.leaves, 0) <= leavesNow, 'no new leaves past the cap');
  assert.equal(s.coins, coinsNow); assert.equal(s.landLevel, landNow);
  // a drink that crosses the cap only grows with the part below it
  const s4 = G.createInitialState(now);
  const w4 = G.addBottle(s4, { name: 'L', capacity: 1000, icon: 'jug' });
  const w7 = G.addBottle(s4, { name: 'M', capacity: 700, icon: 'sport' });
  let t4 = now;
  for (let i = 0; i < 5; i++) { t4 += 2 * H; G.drink(s4, w4.id, 'water', t4); }
  for (let i = 0; i < 1; i++) { t4 += 2 * H; G.drink(s4, w7.id, 'water', t4); } // 5,700 ml
  t4 += 2 * H; const part = G.drink(s4, w7.id, 'water', t4);                      // 6,400 ml
  assert.equal(part.capped, 400); assert.equal(part.log.eff, 300); assert.equal(part.coins, 0); assert.equal(part.noGrowth, false);
  // the next day everything is back to normal
  const nd = G.drink(s4, w4.id, 'water', t4 + 24 * H);
  assert.equal(nd.capped, 0); assert.equal(nd.log.eff, 1000); assert.equal(nd.noGrowth, false);
  // drinking fast: more than 1000 ml in one hour
  const s3 = G.createInitialState(now);
  const b3 = G.addBottle(s3, { name: 'M', capacity: 700, icon: 'sport' });
  const a = G.drink(s3, b3.id, 'water', now);
  assert.equal(a.limit.fast, false);
  const b = G.drink(s3, b3.id, 'water', now + 30 * 60e3);
  assert.equal(b.limit.hour, 1400); assert.equal(b.limit.fast, true, 'kidneys clear only about 1 L per hour');
  assert.equal(G.limitInfo(s3, now + 2 * H).fast, false, 'an hour later it is fine again');
  assert.equal(G.limitInfo(s3, now, 700).hour, 1400, 'preview of the next drink');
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

/* ---------------------------------------------------- complete art and offline cache */
{
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const assets = vm.runInNewContext(sw + '\nASSETS', { self: { addEventListener() {} } });
  for (const file of assets) assert.ok(fs.existsSync(new URL('../' + file, import.meta.url)), file);
  assert.ok(assets.includes('./js/plantArt.js'));
  assert.equal(PLANT_ICONS.size, PLANTS.length);
  const images = new Set();
  const dances = new Set();
  for (const { id } of PLANTS) {
    const path = `./assets/plants/${id}.png`;
    assert.ok(assets.includes(path), 'precache ' + id);
    const png = fs.readFileSync(new URL('../' + path, import.meta.url));
    assert.equal(png.readUInt32BE(16), 128);
    assert.equal(png.readUInt32BE(20), 128);
    images.add(png.toString('base64'));
    const art = PLANT_ART[id];
    assert.match(art.light, /^#[0-9a-f]{6}$/);
    assert.match(art.dark, /^#[0-9a-f]{6}$/);
    const poses = Array.from({ length: 50 }, (_, i) => plantPose(art, i * 50, 2, 3));
    assert.ok(poses.every((p) => Object.values(p).every(Number.isFinite)), id);
    assert.ok(poses.some((p) => Math.abs(p.angle) > .01), 'moving ' + id);
    assert.deepEqual(poses[0], plantPose(art, 2500, 2, 3), 'four beats loop seamlessly ' + id);
    dances.add(JSON.stringify(poses));
  }
  assert.equal(images.size, PLANTS.length, 'distinct artwork for every plant');
  assert.equal(dances.size, PLANTS.length, 'each plant has its own rhythm');
}

/* ---------------------------------------------------- one roll per successful encounter */
{
  assert.equal(SHINY_CHANCE, 1 / 10);
  const s = G.createInitialState(now);
  assert.ok(s.plants.every((p) => p.shiny === false));
  let hits = 0;
  // Sweep an evenly spaced grid, including the exclusive upper boundary.
  for (let i = 0; i < 1000; i++) {
    const values = [.5, .4, i / 1000];
    const p = G.spawnNatural(s, now, () => values.shift());
    assert.equal(values.length, 0);
    assert.equal(p.shiny, i < 100);
    if (p.shiny) hits++;
    G.removePlant(s, p.id);
  }
  assert.equal(hits, 100);
  assert.deepEqual(s.discovered.shiny, {}, 'hidden mounds never unlock cards');
}

/* ---------------------------------------------------- all realms, discovery, persistence */
{
  const s = G.createInitialState(now);
  s.landLevel = MAX;
  G.updateRealms(s, now);
  s.realms.forest.landLevel = MAX;
  G.updateRealms(s, now);
  s.realms.sea.landLevel = MAX;
  const bottle = G.addBottle(s, { name: 'B', capacity: 100, icon: 'flask' });
  for (const id of REALM_ORDER) {
    const R = G.realmView(s, id);
    assert.ok(R.plants.every((p) => !p.shiny), 'realm starters do not roll');
    const p = G.spawnNatural(R, now, () => .01);
    assert.ok(p.shiny && p.mound);
    assert.ok(!s.discovered.shiny[p.species]);
    const spot = G.validPlantSpots(R, p.species, p.id).find((q) => q.x !== p.x || q.z !== p.z);
    assert.ok(spot && G.movePlant(R, p.id, spot));
  }
  const saved = G.migrate(JSON.parse(JSON.stringify(s)));
  const result = G.drink(saved, bottle.id, 'water', now, () => .99);
  assert.equal(result.newShinies.length, REALM_ORDER.length);
  for (const id of REALM_ORDER) {
    const r = result.realms[id];
    const [p] = r.revealed;
    assert.ok(!p.mound && p.shiny, 'no reroll on reveal');
    assert.deepEqual(r.newShinies, [p.species]);
    assert.equal(saved.discovered.shiny[p.species], G.dayKey(now));
    assert.ok(saved.discovered.plants[p.species]);
  }
  G.processDays(saved, now + 4 * DAY);
  const rescued = G.drink(saved, bottle.id, 'water', now + 4 * DAY, () => .99);
  assert.deepEqual(rescued.newShinies, []);
  assert.equal(G.allPlants(saved).filter((p) => !p.dead && p.shiny).length, 3);
  const p = saved.plants.find((q) => q.shiny);
  G.removePlant(saved, p.id);
  assert.equal(G.migrate(JSON.parse(JSON.stringify(saved))).discovered.shiny[p.species], G.dayKey(now));
}

/* ---------------------------------------------------- prior saves and repeated encounters */
{
  const old = G.createInitialState(now);
  const b = G.addBottle(old, { name: 'water', capacity: 100, icon: 'flask' });
  const mound = G.spawnNatural(old, now, () => .01);
  old.discovered.plants[mound.species] = G.addDays(G.dayKey(now), -2);
  delete old.discovered.shiny;
  for (const p of old.plants) delete p.shiny;
  const s = G.migrate(JSON.parse(JSON.stringify(old)));
  assert.ok(s.plants.filter((p) => !p.mound).every((p) => p.shiny === false));
  assert.deepEqual(s.discovered.shiny, {});
  const first = G.drink(s, b.id, 'water', now, () => .01);
  assert.deepEqual(first.newSpecies, []);
  assert.deepEqual(first.newShinies, [mound.species], 'a known species can get a shiny card');
  assert.equal(s.discovered.plants[mound.species], G.addDays(G.dayKey(now), -2));
  const repeat = G.spawnNatural(s, now, () => .01);
  assert.equal(repeat.species, mound.species);
  const again = G.drink(s, b.id, 'water', now + DAY, () => .99);
  assert.deepEqual(again.newShinies, []);
  assert.equal(s.discovered.shiny[mound.species], G.dayKey(now));
}

/* ---------------------------------------------------- all species have suitable land */
{
  const s = G.createInitialState(now);
  for (const realm of REALM_ORDER) {
    const r = G.realmView(s, realm);
    r.landLevel = MAX; r.plants = [];
    const seen = new Set();
    for (const amount of [0, 1000, 2000, 2600]) {
      s.logs = [{ ts: now, amount, type: 'water' }];
      for (const { sp, spots } of G.naturalOptions(r, now)) {
        seen.add(sp.id);
        const [spot] = spots;
        assert.ok(G.canPlacePlant(r, sp.id, spot));
        const corner = sp.size - 1;
        assert.ok(G.plantsAtTile(r, spot.x + corner, spot.z + corner, now).includes(sp));
      }
    }
    assert.deepEqual(seen, new Set(PLANTS.filter((p) => p.realm === realm).map((p) => p.id)));
    G.updateRealms(s, now);
  }
}

/* ---------------------------------------------------- harvest */
{
  const s = G.createInitialState(now);
  assert.equal(s.coins, 0, 'a new game starts without coins');
  const w = G.addBottle(s, { name: 'B', capacity: 1000, icon: 'jug' });
  const dr = G.drink(s, w.id, 'water', now);
  assert.equal(dr.coins, 0); assert.equal(s.coins, 0, 'drinking earns no coins, only harvesting does');
  const clover = s.plants.find((p) => p.species === 'clover');
  const coins = s.coins;
  assert.equal(G.canHarvest(clover), false, 'a sprout cannot be harvested');
  assert.equal(G.harvestValue(clover), 0); assert.equal(G.harvestPlant(s, clover.id), null);
  clover.wateredDays = 1; assert.equal(G.canHarvest(clover), false, 'nor a seedling');
  clover.wateredDays = 3; assert.equal(G.canHarvest(clover), true); assert.equal(G.harvestValue(clover), 4, 'a grown plant can');
  clover.perfectDays = 4; assert.equal(G.harvestValue(clover), 4, 'clover never blooms: still 4');
  clover.shiny = true; assert.equal(G.harvestValue(clover), 20, 'shiny plants give five times as much');
  const r = G.harvestPlant(s, clover.id);
  assert.equal(r.coins, 20); assert.equal(s.coins, coins + 20);
  assert.ok(!s.plants.includes(clover), 'the plant leaves the garden');
  assert.ok(s.discovered.plants.clover, 'the book keeps it');
  // nothing to harvest from mounds, withered plants or humus
  const m = G.spawnNatural(s, now, () => 0.5);
  assert.equal(G.harvestValue(m), 0); assert.equal(G.harvestPlant(s, m.id), null);
  const d = s.plants.find((p) => p.species === 'duckweed'); d.dead = true;
  assert.equal(G.harvestPlant(s, d.id), null); d.rotten = true; assert.equal(G.harvestValue(d), 0);
  // in another garden, coins still go to the shared purse
  s.landLevel = MAX; G.updateRealms(s, now);
  const F = G.realmView(s, 'forest');
  const before = s.coins;
  const fp = F.plants[0]; fp.wateredDays = 3;
  assert.ok(G.harvestPlant(F, fp.id).coins > 0); assert.ok(s.coins > before);
  assert.ok(!F.plants.includes(fp));
}

/* ---------------------------------------------------- house decorations */
{
  assert.equal(DECOR.length, 5);
  const s = G.createInitialState(now);
  s.coins = 10;
  assert.equal(G.buyDecor(s, 'ivy'), false, 'not enough coins');
  s.coins = 200;
  assert.equal(G.buyDecor(s, 'ivy'), true); assert.equal(s.coins, 170);
  assert.equal(G.buyDecor(s, 'ivy'), false, 'only once per house');
  assert.deepEqual(G.decorShown(s), ['ivy']);
  G.toggleDecor(s, 'ivy'); assert.deepEqual(G.decorShown(s), [], 'can be taken down');
  G.toggleDecor(s, 'ivy'); assert.deepEqual(G.decorShown(s), ['ivy']);
  s.landLevel = MAX; G.updateRealms(s, now);
  const F = G.realmView(s, 'forest');
  assert.deepEqual(G.decorShown(F), [], 'each garden decorates its own house');
  assert.equal(G.buyDecor(F, 'moss'), true); assert.equal(s.coins, 110, 'the purse is shared');
  assert.deepEqual(G.decorShown(s), ['ivy']);
  const back = G.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(G.decorShown(G.realmView(back, 'forest')), ['moss'], 'decorations are saved');
}

/* ---------------------------------------------------- gardeners */
{
  assert.equal(CHARACTERS.length, REALMS.length, 'one gardener per garden');
  for (const r of REALMS) {
    const c = CHARACTERS.find((x) => x.realm === r.id);
    assert.ok(c, 'gardener for ' + r.id);
    assert.equal(c.lines.length, 15, 'fifteen lines for ' + c.id);
    assert.equal(new Set(c.lines.map((l) => l.zh)).size, 15);
    for (const l of c.lines) assert.ok(l.zh && l.en);
    assert.ok(fs.existsSync(new URL('../' + c.sheet, import.meta.url)), c.sheet);
    const png = fs.readFileSync(new URL('../' + c.sheet, import.meta.url));
    assert.equal(png.readUInt32BE(16), c.frameW * 4, 'sheet width ' + c.id);
    assert.equal(png.readUInt32BE(20), c.frameH * 4, 'sheet height ' + c.id);
  }
}

console.log('all tests passed');

/* ---------------------------------------------------- each gardener's own plants */
{
  const theme = (realm) => G.PLANTS.filter((p) => (p.realm || 'town') === realm && p.theme).map((p) => p.id);
  assert.deepEqual(theme('town').sort(), ['chili', 'flametree', 'ohia', 'papyrus', 'pitaya', 'silversword']);
  assert.deepEqual(theme('forest').sort(), ['alata', 'attenuata', 'rustica', 'sylvestris', 'tabacum', 'vanilla']);
  assert.deepEqual(theme('sea').sort(), ['ghostpipe', 'ginger', 'gingerlily', 'resurrection', 'soulgrass', 'torchginger', 'turmeric']);
  // new gardens start with one of their gardener's plants
  const { REALM_MAP } = await import('../js/data.js');
  for (const r of ['forest', 'sea']) {
    assert.ok(REALM_MAP[r].starter.plants.some(([id]) => G.PLANT_MAP[id].realm === r && G.PLANT_MAP[id].theme), r + ' starter');
  }
  // themed plants turn up more often than their share of the species list
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let themed = 0, total = 0;
  for (let i = 0; i < 400; i++) {
    const t = G.createInitialState(now);
    t.landLevel = 5;
    const p = G.spawnNatural(t, now, rnd);
    if (!p) continue;
    total++; if (G.PLANT_MAP[p.species].theme) themed++;
  }
  const share = theme('town').length / G.PLANTS.filter((p) => (p.realm || 'town') === 'town').length;
  assert.ok(total > 300 && themed / total > share, `themed ${themed}/${total} vs share ${share.toFixed(2)}`);
}

/* ---------------------------------------------------- one sip (no bottle needed) */
{
  const s = G.createInitialState(now);
  assert.equal(s.bottles.length, 0);
  const r = G.drink(s, 'sip', 'water', now);
  assert.ok(r, 'a sip works without any bottle');
  assert.equal(r.log.amount, 50); assert.equal(r.log.sip, true); assert.equal(r.log.eff, 50);
  const d = G.drink(s, 'sip', 'drink', now + 1000);
  assert.equal(d.log.eff, 25, 'a sip of a beverage counts half');
  assert.equal(G.drink(s, 'nope', 'water', now), null, 'unknown bottles still fail');
}
