import {
  REALMS, REALM_MAP, REALM_ORDER, REALM_UNLOCK_LEVEL, HABITAT_TEXT_BY_REALM, REALM_TIPS, FOREST_TERRAIN, OLD_FOREST_TERRAIN, SEA_TERRAIN,
  REALM_PLANTS, REALM_BUILDINGS, OLD_FOREST_TERRAIN_2, OLD_SEA_TERRAIN,
} from './realmdata.js';
import { CHARACTERS, CHARACTER_MAP, characterOf } from './characters.js';

// Static game data: bottles, plants, buildings, tips.
// Every text has { zh, en } so it can follow the language switch.

export const GRID = 10;               // the city is a GRID x GRID board of 1x1x1 cubes
export const ML_PER_COIN = 100;       // every 100 ml = 1 water coin
export const DRINK_FACTOR = 0.5;      // beverages (not water) count half
export const DEFAULT_GOAL = 2000;     // default daily goal in ml
export const SIP_ID = 'sip';          // the built-in "one sip" button in the drink sheet (no bottle needed)
export const SIP_ML = 50;
export const SPROUT_EVERY_ML = 500;   // a new natural sprout every 500 ml (effective)
export const SHINY_CHANCE = 1 / 10;   // one independent roll per natural newcomer
export const LEAF_EVERY_ML = 100;     // one more leaf every 100 ml (effective)
export const PERFECT_MIN = 0.9;       // perfect range = 90% .. 150% of the goal
export const PERFECT_MAX = 1.5;
export const DIE_AFTER_DRY_DAYS = 3;  // three full days without drinking -> plant withers
// Water intoxication (hyponatremia): healthy kidneys clear only about 0.8-1.0 L of water per hour,
// and serious cases are reported after roughly 6 L or more within a few hours.
export const DAILY_WATER_LIMIT = 6000; // ml of all fluids per day; past this, land plants rot
export const LIMIT_WARN_MARGIN = 1000; // red warning when the day's total is within 1000 ml of the cap
export const HOURLY_WATER_LIMIT = 1000; // ml within 60 minutes: kidneys can't keep up beyond this
export const ROT_EVERY_ML = 100;        // past the cap, every 100 ml rots one land plant
export const SEED_PRICE = 6; // unused: there are no seeds in Simple Water Town

// Terrain of a new town. G = grass, W = water, S = sand.
// Every map is a field of triangles (see board.js): cell (x, z) points up when x + z is even.
// The six triangles around the middle form a fixed hexagon that holds the little white house;
// the land grows around it in rings. Only the cells listed in LAND_LEVELS are ever land.
export const OLD_TOWN_TERRAIN = [
  'GGGGGGGGGG',
  'GWGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGWWWGG',
  'GGGGGGGWGG',
  'GGGGGGGWWG',
  'SSSGGGGGWG',
  'SWSSGGGGWG',
  'SSSSGGGGWG',
];
// the 5x5 version of the map (before the hexagon land)
export const OLD_TOWN_TERRAIN_2 = [
  'GGGGGGGGGG',
  'GWGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGWWWGG',
  'GGSGGGSWGG',
  'GGSSGGSWWG',
  'SSSGGGGGWG',
  'SWSSGGGGWG',
  'SSSSGGGGWG',
];

// A stream runs east from the house; a little oasis pool sits in the desert to the west.
export const TERRAIN = [
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGSGGGGGGG',
  'GWSGGGGWWW',
  'GSGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
];

// Map used by towns created before land expansion existed (they keep their full 10x10 land).
export const LEGACY_TERRAIN = [
  'GGGGGGWGGG',
  'GGGGGGWGGG',
  'GGGGGWWGGG',
  'GGGGGWGGGG',
  'GGGGGWGGGG',
  'GGGGWWGGGG',
  'GGGGWGGGSS',
  'GGGGWGGSSS',
  'GGGWWGGSSS',
  'GGGWGGGSSS',
];

// The house: six triangles around the middle point, a fixed hexagon on every map.
export const HOUSE_CELLS = [[4, 4], [5, 4], [6, 4], [4, 5], [5, 5], [6, 5]];
// the cell right in front of the door
export const DOOR_CELL = [5, 6];

// Land expansion, in rings around the house. add = cells this level opens; need = lifetime effective ml.
//   0  a six-pointed star: the house and one triangle on each of its sides (6 tiles to plant)
//   1  three corners of the first ring             2  the other three: a full hexagon (18 tiles)
//   3-5  the triangles along the hexagon's sides, four at a time (30 tiles) - the next realm opens
const LAND_STEPS = [
  { need: 0, add: [[5, 3], [3, 4], [7, 4], [3, 5], [5, 6], [7, 5]] },
  { need: 1000, add: [[8, 4], [8, 5], [3, 3], [4, 3], [3, 6], [4, 6]] },
  { need: 2500, add: [[2, 4], [2, 5], [6, 3], [7, 3], [6, 6], [7, 6]] },
  { need: 4500, add: [[4, 2], [6, 2], [4, 7], [6, 7]] },
  { need: 7000, add: [[2, 3], [1, 4], [1, 5], [2, 6]] },
  { need: 10000, add: [[8, 3], [9, 4], [9, 5], [8, 6]] },
];
export const LAND_LEVELS = [];
{
  let cells = HOUSE_CELLS.map((c) => c.slice());
  for (const step of LAND_STEPS) {
    cells = cells.concat(step.add.map((c) => c.slice()));
    const xs = cells.map((c) => c[0]); const zs = cells.map((c) => c[1]);
    LAND_LEVELS.push({
      need: step.need,
      cells: cells.slice(),
      set: new Set(cells.map(([x, z]) => `${x},${z}`)),
      rect: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], // bounding box
      tiles: cells.length - HOUSE_CELLS.length, // cells you can plant on
    });
  }
}

// Harvest (the only way to earn water coins): coins for a grown plant by growth stage (2x2 plants give three times as much); shiny plants give five times.
export const HARVEST_COINS = { mature: 4, bloom: 6, fruit: 10 }; // only grown plants can be harvested
export const HARVEST_BIG = 3;
export const SHINY_HARVEST = 5;

// Decorations for the little white house, bought in the shop with water coins.
// Each garden's house keeps its own decorations.
export const DECOR = [
  { id: 'ivy', price: 30,
    name: { zh: '常春藤', en: 'Ivy' },
    desc: { zh: '從牆腳慢慢爬上來的小葉子，讓白牆多一點綠。', en: 'Little leaves creeping up from the foot of the wall.' } },
  { id: 'windowbox', price: 45,
    name: { zh: '窗台花箱', en: 'Window Box' },
    desc: { zh: '掛在窗下的小木箱，開著紅色的小花。', en: 'A little wooden box under the window, full of red flowers.' } },
  { id: 'moss', price: 60,
    name: { zh: '屋頂苔蘚', en: 'Moss Roof' },
    desc: { zh: '圓屋頂上長出一叢叢軟綿綿的苔蘚。', en: 'Soft tufts of moss on the round roof.' } },
  { id: 'gloryarch', price: 80,
    name: { zh: '牽牛花拱門', en: 'Morning Glory Arch' },
    desc: { zh: '藤蔓沿著門框攀爬，開滿藍紫色的喇叭花。', en: 'A vine climbs around the door, covered in blue trumpet flowers.' } },
  { id: 'wisteria', price: 120,
    name: { zh: '紫藤花簾', en: 'Wisteria Curtain' },
    desc: { zh: '從屋簷垂下一串串紫藤花，風一吹就輕輕搖晃。', en: 'Clusters of wisteria hang from the eaves and sway in the breeze.' } },
];
export const DECOR_MAP = Object.fromEntries(DECOR.map((d) => [d.id, d]));

export const BOTTLE_ICONS = ['flask', 'sport', 'jug', 'cup', 'thermos'];

export const BOTTLE_PRESETS = [
  { key: 'small', name: { zh: '小水壺', en: 'Small Bottle' }, capacity: 500, icon: 'flask', color: '#7cc8ff' },
  { key: 'medium', name: { zh: '中水壺', en: 'Medium Bottle' }, capacity: 700, icon: 'sport', color: '#7be0b0' },
  { key: 'large', name: { zh: '大水壺', en: 'Large Bottle' }, capacity: 1000, icon: 'jug', color: '#ffb36b' },
];

export const BOTTLE_COLORS = ['#7cc8ff', '#7be0b0', '#ffb36b', '#ff8fb1', '#b59cff', '#ffd75e'];

// Hydration tiers (based on the effective intake of the last 24 hours vs. goal)
export const TIERS = {
  dry: { min: 0, emoji: '🌵', name: { zh: '乾燥', en: 'Dry' } },
  low: { min: 0.4, emoji: '🌱', name: { zh: '微濕', en: 'Damp' } },
  good: { min: 0.8, emoji: '🌿', name: { zh: '滋潤', en: 'Moist' } },
  lush: { min: 1.2, emoji: '🌊', name: { zh: '豐沛', en: 'Lush' } },
};
export const TIER_ORDER = ['dry', 'low', 'good', 'lush'];

// Habitat tokens a spot can have:
//   water  - river or pond         pond  - pond only (still water)
//   shore  - grass next to water   grass - any grass
//   dry    - sand or grass away from water
//   sand   - sand only             oasis - sand next to water
//   wall   - the wall of a building
export const HABITAT_TEXT = {
  water: { zh: '水中（河流或池塘）', en: 'In water (river or pond)' },
  pond: { zh: '靜水（只有池塘）', en: 'Still water (pond only)' },
  shore: { zh: '水邊濕潤的草地', en: 'Moist grass by the water' },
  grass: { zh: '草地', en: 'Grassland' },
  dry: { zh: '遠離水邊的乾燥土地', en: 'Dry land away from water' },
  sand: { zh: '沙地', en: 'Sand' },
  oasis: { zh: '水邊的沙地（綠洲）', en: 'Sand by the water (oasis)' },
  wall: { zh: '建築物的牆面', en: 'Building walls' },
};

// Plants. size = footprint (1 or 2). kind 'wall' = flat texture on a wall.
// tiers = hydration tiers under which it can sprout naturally.
// requires = a building that must exist in the city for it to sprout.
const TOWN_PLANTS = [
  // --- water ---
  { id: 'duckweed', habitat: ['water'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '浮萍', en: 'Duckweed' },
    desc: { zh: '漂浮在水面的小圓葉，是許多小魚的遮陽傘。', en: 'Tiny floating leaves that shade the little fish.' } },
  { id: 'waterlily', habitat: ['water'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '睡蓮', en: 'Water Lily' },
    desc: { zh: '葉子平貼水面，喝水完美的日子會開出粉紅色的花。', en: 'Flat pads on the water; blooms pink on perfect days.' } },
  { id: 'lotus', habitat: ['water'], tiers: ['lush'], size: 1, bloom: true, fruit: true,
    name: { zh: '荷花', en: 'Lotus' },
    desc: { zh: '碧綠的圓葉托著荷花。小鎮水分豐沛時，水面上會冒出花苞，花謝後結成蓮蓬。', en: 'Round leaves cradle the blossom. In lush conditions, buds rise above the water and later form seed pods.' } },
  // --- shore ---
  { id: 'fern', habitat: ['shore'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '蕨類', en: 'Fern' },
    desc: { zh: '喜歡潮濕陰涼的水邊，是恐龍時代就存在的古老植物。', en: 'An ancient plant that loves damp, shady banks.' } },
  { id: 'reed', habitat: ['shore'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '香蒲', en: 'Cattail' },
    desc: { zh: '長在水岸邊，能幫忙淨化水質，開花時像一根根熱狗。', en: 'Grows on banks and cleans the water. Its flowers look like hot dogs!' } },
  { id: 'iris', habitat: ['shore'], tiers: ['lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '鳶尾花', en: 'Water Iris' },
    desc: { zh: '濕地裡的紫色精靈，需要非常充足的水分。', en: 'A purple wetland fairy that needs plenty of water.' } },
  { id: 'mushroom', habitat: ['shore'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '小蘑菇', en: 'Mushroom' },
    desc: { zh: '潮濕的土地上會冒出可愛的紅色小蘑菇。', en: 'Cute red mushrooms pop up on damp ground.' } },
  { id: 'willow', habitat: ['shore'], tiers: ['lush'], size: 2, bloom: false, fruit: false,
    name: { zh: '垂柳', en: 'Weeping Willow' },
    desc: { zh: '2×2 的大樹，長長的枝條垂到水邊，只在水分豐沛時出現。', en: 'A 2×2 giant whose long branches droop to the water. Appears only when lush.' } },
  // --- grass ---
  { id: 'clover', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '幸運草', en: 'Clover' },
    desc: { zh: '綠油油的三葉草，聽說找到四葉的會有好運。', en: 'Fresh three-leaf clover. Find a four-leaf one for luck!' } },
  { id: 'dandelion', habitat: ['grass'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: true,
    name: { zh: '蒲公英', en: 'Dandelion' },
    desc: { zh: '很堅強，喝水少也能長，最後會變成會飛的毛球。', en: 'Tough even when you drink little; turns into a flying puffball.' } },
  { id: 'pine', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: true,
    name: { zh: '小松樹', en: 'Pine Tree' },
    desc: { zh: '四季常綠的松樹，最後會結出松果。', en: 'Evergreen pine that eventually bears pine cones.' } },
  { id: 'berry', habitat: ['grass'], tiers: ['good'], size: 1, bloom: true, fruit: true,
    name: { zh: '藍莓叢', en: 'Blueberry Bush' },
    desc: { zh: '圓滾滾的灌木，完美喝水的日子會結出藍莓。', en: 'A round bush that grows blueberries on perfect days.' } },
  { id: 'tulip', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '鬱金香', en: 'Tulip' },
    desc: { zh: '草地滋潤時，鬱金香會從球根探出頭，花苞像一只小杯子。', en: 'On moist grass, a little cup-shaped tulip peeks out from its bulb.' } },
  { id: 'sunflower', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: true,
    name: { zh: '向日葵', en: 'Sunflower' },
    desc: { zh: '花盤像一輪小太陽，花謝後會結出一顆顆瓜子。', en: 'A little sun on a stem. Seeds ripen where the petals used to be.' } },
  { id: 'apple', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: true,
    name: { zh: '蘋果樹', en: 'Apple Tree' },
    desc: { zh: '需要蜜蜂幫忙授粉，開花之後會結出紅蘋果。', en: 'Needs bees to pollinate; red apples follow the blossoms.' } },
  { id: 'sakura', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '櫻花樹', en: 'Cherry Blossom' },
    desc: { zh: '草地上的櫻花樹，盛開時風一吹就落下粉紅花雨。', en: 'When the breeze catches its branches, pink petals rain down over the grass.' } },
  { id: 'oak', habitat: ['grass'], tiers: ['lush'], size: 2, bloom: false, fruit: true,
    name: { zh: '大橡樹', en: 'Great Oak' },
    desc: { zh: '2×2 的巨大橡樹，需要非常多的水，會結出橡實。', en: 'A 2×2 mighty oak that drinks a lot and drops acorns.' } },
  // --- dry / sand ---
  { id: 'cactus', habitat: ['dry'], tiers: ['dry'], size: 1, bloom: true, fruit: true,
    name: { zh: '仙人掌', en: 'Cactus' },
    desc: { zh: '喝水太少時會長出來。不會長在水邊，因為根會爛掉！', en: 'Appears when you drink too little. Never near water — its roots would rot!' } },
  { id: 'barrel', habitat: ['sand'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '仙人球', en: 'Barrel Cactus' },
    desc: { zh: '只住在沙地上的圓滾滾仙人球，會開出黃色的花冠。', en: 'A round cactus that only lives on sand. Wears a yellow flower crown.' } },
  { id: 'aloe', habitat: ['dry'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '蘆薈', en: 'Aloe' },
    desc: { zh: '肥厚的葉子能儲存水分，適合乾燥的土地。', en: 'Stores water in its chunky leaves; suits dry land.' } },
  { id: 'succulent', habitat: ['dry'], tiers: ['low'], size: 1, bloom: true, fruit: false,
    name: { zh: '多肉植物', en: 'Succulent' },
    desc: { zh: '像玫瑰一樣的蓮座，很好養。', en: 'A rosette like a little rose — easy to keep.' } },
  { id: 'palm', habitat: ['oasis'], tiers: ['good', 'lush'], size: 1, bloom: false, fruit: true,
    name: { zh: '椰棗樹', en: 'Date Palm' },
    desc: { zh: '沙漠綠洲的代表：一定要長在靠近水的沙地上。', en: 'The oasis tree: it must grow on sand right next to water.' } },
  // --- Lax's own plants: hot lands and volcanoes (theme: they turn up more often in his garden) ---
  { id: 'chili', theme: true, habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: true, fruit: true,
    name: { zh: '辣椒', en: 'Chili Pepper' },
    desc: { zh: '喜歡炎熱的天氣，會結出紅通通的辣椒。雷克斯堅持它不該夾進麵包裡。', en: 'Loves hot weather and grows bright red peppers. Lax insists they do not belong in bread.' } },
  { id: 'ohia', theme: true, habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: true, fruit: false,
    name: { zh: '鐵心木', en: 'ʻŌhiʻa Lehua' },
    desc: { zh: '火山的熔岩冷卻後，最先長出來的樹之一，會開出紅色的絨球花。雷克斯說它是火山的第一位房客。', en: 'One of the first trees to grow on cooled lava, with red pompom flowers. Lax calls it the volcano’s first tenant.' } },
  { id: 'flametree', theme: true, habitat: ['grass'], tiers: ['good', 'lush'], size: 2, bloom: true, fruit: false,
    name: { zh: '鳳凰木', en: 'Flame Tree' },
    desc: { zh: '熱帶的 2×2 大樹，樹冠像一把撐開的傘，盛開時一片火紅。雷克斯最喜歡在樹下躲太陽。', en: 'A 2×2 tropical giant with an umbrella-shaped crown that turns flame red in bloom. Lax’s favourite spot for hiding from the sun.' } },
  { id: 'pitaya', theme: true, habitat: ['dry'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: true,
    name: { zh: '火龍果', en: 'Dragon Fruit' },
    desc: { zh: '攀爬在乾燥土地上的仙人掌。花只在夜裡開一晚，之後結出長滿「火焰」鱗片的果實。', en: 'A climbing cactus of dry land. Its flower opens for a single night, and then comes a fruit covered in flame-like scales.' } },
  { id: 'silversword', theme: true, habitat: ['sand'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '銀劍草', en: 'Silversword' },
    desc: { zh: '只長在夏威夷火山上的銀色劍葉球，一生只抽一次高高的花穗。', en: 'A silver ball of sword-like leaves that grows only on Hawaiian volcanoes. It sends up one tall flower spike in its whole life.' } },
  { id: 'papyrus', theme: true, habitat: ['shore'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '紙莎草', en: 'Papyrus' },
    desc: { zh: '古埃及人用它來造紙。長在炎熱地區的水邊，每根莖頂都像一朵綠色煙火。', en: 'The ancient Egyptians made paper from it. Grows by water in hot lands, each stem topped with a green firework.' } },
  // --- wall (flat textures, 1x1 or 1x2) ---
];

const FLOATING = new Set(['duckweed', 'waterlily', 'lotus']);
export const PLANTS = [
  ...TOWN_PLANTS.map((p) => ({ realm: 'town', ...(FLOATING.has(p.id) ? { float: true } : {}), ...p })),
  ...REALM_PLANTS,
];
export const PLANT_ICONS = new Set(PLANTS.map((p) => p.id));
export const PLANT_MAP = Object.fromEntries(PLANTS.map((p) => [p.id, p]));

// Buildings / decorations. size = footprint, height = 1 or 2 cubes (never above 2x2x2).
// walls: climbing plants can grow on its walls.
// placeOn: 'land' (grass/sand) or 'river'.
const TOWN_BUILDINGS_UNUSED = [
  { id: 'cottage', price: 25, size: 1, height: 1, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '小木屋', en: 'Cottage' },
    desc: { zh: '溫馨的小家。牆面可以讓藤蔓攀爬。', en: 'A cozy home. Vines can climb its walls.' } },
  { id: 'house2', price: 70, size: 2, height: 2, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '雙層洋房', en: 'Two-story House' },
    desc: { zh: '2×2×2 的大房子，高牆可以長出 1×2 的爬藤。', en: 'A 2×2×2 house; its tall walls host 1×2 vines.' } },
  { id: 'clocktower', price: 55, size: 1, height: 2, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '鐘塔', en: 'Clock Tower' },
    desc: { zh: '提醒你按時喝水的鐘塔。', en: 'A clock tower reminding you to drink on time.' } },
  { id: 'windmill', price: 60, size: 1, height: 2, walls: true, placeOn: 'land', cat: 'building', unlocks: 'sunflower',
    name: { zh: '風車', en: 'Windmill' },
    desc: { zh: '轉呀轉的風車。城市有風車時會長出向日葵。', en: 'A spinning windmill. Sunflowers start to grow.' } },
  { id: 'teahouse', price: 65, size: 2, height: 1, walls: true, placeOn: 'land', cat: 'building', unlocks: 'sakura',
    name: { zh: '茶屋', en: 'Tea House' },
    desc: { zh: '安靜的和風茶屋。會吸引櫻花樹生長。', en: 'A calm tea house that invites cherry trees.' } },
  { id: 'greenhouse', price: 50, size: 2, height: 1, walls: false, placeOn: 'land', cat: 'building', unlocks: 'tulip',
    name: { zh: '玻璃溫室', en: 'Greenhouse' },
    desc: { zh: '培育球根的溫室，會讓鬱金香出現。玻璃牆無法攀爬。', en: 'Raises bulbs so tulips appear. Glass walls cannot be climbed.' } },
  { id: 'beehive', price: 20, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'building', unlocks: 'apple',
    name: { zh: '蜂箱', en: 'Beehive' },
    desc: { zh: '蜜蜂幫忙授粉，蘋果樹才會出現。', en: 'Bees pollinate flowers, so apple trees can appear.' } },
  { id: 'well', price: 20, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'building', moist: true,
    name: { zh: '水井', en: 'Well' },
    desc: { zh: '讓周圍一格的土地變得濕潤，水邊植物也能在這裡生長。', en: 'Moistens the land around it so waterside plants can grow.' } },
  { id: 'fountain', price: 45, size: 2, height: 1, walls: false, placeOn: 'land', cat: 'building', moist: true,
    name: { zh: '噴水池', en: 'Fountain' },
    desc: { zh: '2×2 的噴水池，讓周圍變成濕潤的土地。', en: 'A 2×2 fountain that moistens the land around it.' } },
  { id: 'pond', price: 35, size: 2, height: 1, walls: false, placeOn: 'grass', cat: 'building', pond: true, unlocks: 'lotus',
    name: { zh: '小池塘', en: 'Pond' },
    desc: { zh: '2×2 的靜水池塘，水生植物可以種在裡面，荷花只長在池塘。', en: 'A 2×2 still pond. Aquatic plants live in it; lotus grows only here.' } },
  { id: 'watertower', price: 50, size: 1, height: 2, walls: false, placeOn: 'land', cat: 'building', bonus: 0.1,
    name: { zh: '水塔', en: 'Water Tower' },
    desc: { zh: '儲水的高塔，每次喝水多得 10% 水源幣。', en: 'Stores water: +10% water coins every drink.' } },
  { id: 'bridge', price: 15, size: 1, height: 1, walls: false, placeOn: 'river', cat: 'deco',
    name: { zh: '小木橋', en: 'Little Bridge' },
    desc: { zh: '只能放在河上的小橋。', en: 'Can only be placed over the river.' } },
  { id: 'lamp', price: 8, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '路燈', en: 'Street Lamp' },
    desc: { zh: '暖暖的燈光。', en: 'A warm little light.' } },
  { id: 'bench', price: 8, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '長椅', en: 'Bench' },
    desc: { zh: '坐下來喝口水吧。', en: 'Sit down and have a sip.' } },
  { id: 'mailbox', price: 6, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '郵筒', en: 'Mailbox' },
    desc: { zh: '寄一封信給明天的自己：記得喝水。', en: 'A letter to tomorrow-you: drink water.' } },
];

// Simple Water Town has no buildings (the rules still understand them, the list is just empty).
export const BUILDINGS = [];
void TOWN_BUILDINGS_UNUSED; void REALM_BUILDINGS;
export const BUILDING_MAP = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
export {
  REALMS, REALM_MAP, REALM_ORDER, REALM_UNLOCK_LEVEL, HABITAT_TEXT_BY_REALM, REALM_TIPS, FOREST_TERRAIN, OLD_FOREST_TERRAIN, SEA_TERRAIN,
  OLD_FOREST_TERRAIN_2, OLD_SEA_TERRAIN, CHARACTERS, CHARACTER_MAP, characterOf,
};
// habitat label for a token in a realm
export function habitatText(token, realm = 'town') {
  return (HABITAT_TEXT_BY_REALM[realm] || {})[token] || HABITAT_TEXT[token];
}

// Tips for the loading screen: environment & health
export const TIPS = [
  { icon: '💧', zh: '成人每天大約需要「體重(公斤) × 30 ml」的水分。', en: 'Adults need roughly 30 ml of water per kg of body weight each day.' },
  { icon: '♻️', zh: '一個塑膠瓶需要約 450 年才能分解，自備水壺吧！', en: 'A plastic bottle takes ~450 years to break down. Bring your own bottle!' },
  { icon: '🧠', zh: '只要輕微脫水，注意力與心情就可能下降。', en: 'Even mild dehydration can lower focus and mood.' },
  { icon: '🌍', zh: '地球上只有約 2.5% 是淡水，能直接使用的不到 1%。', en: 'Only ~2.5% of Earth’s water is fresh, and less than 1% is easy to use.' },
  { icon: '🌅', zh: '起床先喝一杯水，幫身體溫柔開機。', en: 'A glass of water after waking up gently boots your body.' },
  { icon: '🚰', zh: '一個滴水的水龍頭，一年可能浪費上千公升的水。', en: 'A dripping tap can waste thousands of litres a year.' },
  { icon: '🌾', zh: '洗米水可以拿來澆花，植物很喜歡。', en: 'Rice-washing water makes a great drink for plants.' },
  { icon: '🍋', zh: '尿液呈淡黃色，代表補水充足。', en: 'Pale yellow urine means you are well hydrated.' },
  { icon: '🥵', zh: '覺得口渴時，身體其實已經有點缺水了。', en: 'When you feel thirsty, you are already a little dehydrated.' },
  { icon: '🧋', zh: '含糖飲料熱量高，白開水才是最好的補水選擇。', en: 'Sugary drinks add calories; plain water is the best choice.' },
  { icon: '🪥', zh: '刷牙時關掉水龍頭，每次可以省下好幾公升的水。', en: 'Turning off the tap while brushing saves litres every time.' },
  { icon: '👕', zh: '生產一件棉質 T 恤大約需要 2,700 公升的水。', en: 'Making one cotton T-shirt takes about 2,700 litres of water.' },
  { icon: '🏃', zh: '運動時每 15～20 分鐘補充一些水分。', en: 'During exercise, sip some water every 15–20 minutes.' },
  { icon: '🍉', zh: '西瓜大約有 92% 是水，蔬果也能幫忙補水。', en: 'Watermelon is ~92% water — fruit and veggies hydrate you too.' },
  { icon: '🚿', zh: '淋浴少 1 分鐘，大約可以省下 10 公升的水。', en: 'One minute less in the shower saves about 10 litres.' },
  { icon: '🧍', zh: '人體大約有 60% 是由水組成的。', en: 'About 60% of your body is water.' },
  { icon: '🥤', zh: '小口慢慢喝，比一次大口灌更容易吸收。', en: 'Small, steady sips absorb better than big gulps.' },
  { icon: '🌧️', zh: '收集雨水來澆花，是簡單的節水方法。', en: 'Collecting rainwater for plants is an easy way to save water.' },
  { icon: '☕', zh: '咖啡和茶也能補水，但記得不要過量。', en: 'Coffee and tea hydrate too — just don’t overdo it.' },
  { icon: '⚠️', zh: '短時間喝下大量的水可能造成水中毒，分散喝最好。', en: 'Too much water too fast can be harmful — spread it out.' },
  { icon: '🐢', zh: '海洋中的塑膠垃圾會傷害海龜等海洋生物。', en: 'Plastic waste in the ocean harms turtles and other sea life.' },
  { icon: '🌳', zh: '一棵大樹一天可以蒸散數百公升的水，幫城市降溫。', en: 'A big tree can release hundreds of litres a day, cooling the city.' },
];
