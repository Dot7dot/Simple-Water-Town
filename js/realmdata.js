// Realms (領地): the home town plus two lands that open as you keep drinking.
// Each realm has its own terrain, land expansion, plants and buildings.
//
// Terrain letters keep one meaning for the habitat rules (W = water-like cell, G = main ground,
// S = second ground), but every realm shows and names them in its own way:
//   town   G grass        S sand              W river / pond
//   forest G jungle floor S limestone plaza   W river / cenote
//   sea    G reef rock    S sandy seabed      W deep trench

export const REALM_UNLOCK_LEVEL = 5; // land stops at 5x5; that is when the next realm opens

export const OLD_FOREST_TERRAIN = [
  'GGGSSSGGGG',
  'GGGSSSGGWG',
  'GGGGGGGGWG',
  'GGGGGGGWWG',
  'WWGGGWGWGG',
  'GWGGGGGWGG',
  'GWWGGGGWGG',
  'GGWGGSSWGG',
  'GGWWGSSWWG',
  'GGGWGGGGWG',
];

// the 5x5 versions of the maps (before the hexagon land)
export const OLD_FOREST_TERRAIN_2 = [
  'GGGSSSGGGG',
  'GGGSSSGGWG',
  'GGSSGGGGWG',
  'GGGGGGGWWG',
  'WWGGGWGWGG',
  'GWGGGGGWGG',
  'GWWGGGGWGG',
  'GGWGGSSWGG',
  'GGWWGSSWWG',
  'GGGWGGGGWG',
];
export const OLD_SEA_TERRAIN = [
  'SSSGGGSSSS',
  'SSGGGGGSSS',
  'SSGGWGGSSS',
  'SSSGGGGSWS',
  'SSSSGWGSWS',
  'GGSSSSSSWW',
  'GGGSSSSSSS',
  'GWGGSSSGGS',
  'GGGSSSGGGS',
  'SSSSSGGGSS',
];

// Rust's rainforest: a cenote river behind the house, a little limestone plaza in the south-east.
export const FOREST_TERRAIN = [
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGWGGG',
  'GGGGWWWGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGS',
  'GGGGGGGGSG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
];

// Ginger G's sea: a deep trench right in front of the door, a sandy seabed to the west.
export const SEA_TERRAIN = [
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
  'GGSSGGGGGG',
  'GSSSGGGGGG',
  'GSSGGGGGGG',
  'GGGGGWWSGG',
  'GGGGGGWGGG',
  'GGGGGGGGGG',
  'GGGGGGGGGG',
];

export const REALMS = [
  {
    id: 'town', emoji: '🏘️',
    name: { zh: '雷克斯的花園', en: 'Lax’s Garden' },
    short: { zh: '雷克斯', en: 'Lax' },
    desc: { zh: '一切開始的地方：小溪、草地和一小片沙漠。', en: 'Where it all began: a stream, meadows and a little desert.' },
  },
  {
    id: 'forest', emoji: '🌴',
    name: { zh: '鏽的花園', en: 'Rust’s Garden' },
    short: { zh: '鏽', en: 'Rust' },
    desc: {
      zh: '鏽住在熱帶雨林裡。沿著河道尋找王蓮和可可樹，替神木木棉留一片空地。',
      en: 'Rust lives in the rainforest. Follow the river to find giant lilies and cacao trees. Leave a clearing for the sacred ceiba.',
    },
    terrain: FOREST_TERRAIN,
    starter: { plants: [['hyacinth', 5, 3], ['monstera', 3, 5]] },
  },
  {
    id: 'sea', emoji: '🌊',
    name: { zh: '薑薑G的花園', en: 'Ginger G’s Garden' },
    short: { zh: '薑薑G', en: 'Ginger G' },
    desc: {
      zh: '薑薑G住在沉睡的亞特蘭提斯海底。尋找礁岩上的珊瑚、沙地上的海草和海溝裡的發光海百合。',
      en: 'Ginger G lives in sunken Atlantis. Find coral on the reef, seagrass in the sand and glowing sea lilies in the trench.',
    },
    terrain: SEA_TERRAIN,
    starter: { plants: [['crinoid', 5, 6], ['seagrass', 3, 4]] },
  },
];
export const REALM_MAP = Object.fromEntries(REALMS.map((r) => [r.id, r]));
export const REALM_ORDER = REALMS.map((r) => r.id);

// What each habitat token means in each realm (same rules, different scenery).
export const HABITAT_TEXT_BY_REALM = {
  forest: {
    water: { zh: '河流或天坑的水中', en: 'In the river or a cenote' },
    pond: { zh: '靜水（只有天坑聖井）', en: 'Still water (cenote only)' },
    shore: { zh: '水邊潮濕的雨林地面', en: 'Damp jungle floor by the water' },
    grass: { zh: '雨林地面', en: 'Jungle floor' },
    dry: { zh: '遠離水邊的地面或石灰岩', en: 'Floor or limestone away from water' },
    sand: { zh: '石灰岩廣場', en: 'Limestone plaza' },
    oasis: { zh: '水邊的石灰岩', en: 'Limestone by the water' },
    wall: { zh: '神殿與房屋的牆面', en: 'Temple and house walls' },
  },
  sea: {
    water: { zh: '深海溝裡', en: 'Down in the deep trench' },
    pond: { zh: '（海底沒有靜水池）', en: '(no still ponds under the sea)' },
    shore: { zh: '海溝旁的礁岩', en: 'Reef rock by a trench' },
    grass: { zh: '礁岩', en: 'Reef rock' },
    dry: { zh: '遠離海溝的淺海', en: 'Shallows away from trenches' },
    sand: { zh: '海底沙地', en: 'Sandy seabed' },
    oasis: { zh: '海溝旁的沙地', en: 'Sand by a trench' },
    wall: { zh: '亞特蘭提斯遺跡的牆面', en: 'Walls of the Atlantis ruins' },
  },
};

export const REALM_PLANTS = [
  // ---------------------------------------------------------------- rainforest (Maya)
  { id: 'giantlily', realm: 'forest', habitat: ['water'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false, float: true,
    name: { zh: '王蓮', en: 'Giant Water Lily' },
    desc: { zh: '王蓮的葉子又大又圓，像一張漂在雨林水面上的小桌子。', en: 'Its enormous round pads look like little tables floating on the rainforest waterways.' } },
  { id: 'hyacinth', realm: 'forest', habitat: ['water'], tiers: ['low', 'good'], size: 1, bloom: true, fruit: false, float: true,
    name: { zh: '布袋蓮', en: 'Water Hyacinth' },
    desc: { zh: '鼓鼓的葉柄像小氣球，讓它漂在河面上，會開淡紫色的花。', en: 'Its puffy stalks work like little balloons. Floats on the river with lilac flowers.' } },
  { id: 'heliconia', realm: 'forest', habitat: ['shore'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '赫蕉', en: 'Heliconia' },
    desc: { zh: '水邊的火焰，開花時像一串紅色的龍蝦鉗。', en: 'Fire by the water — its blooms look like red lobster claws.' } },
  { id: 'treefern', realm: 'forest', habitat: ['shore'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '樹蕨', en: 'Tree Fern' },
    desc: { zh: '長得像小樹的蕨類，喜歡潮濕的水邊。', en: 'A fern that grows like a little tree. Loves the damp riverbank.' } },
  { id: 'banana', realm: 'forest', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: false, fruit: true,
    name: { zh: '香蕉樹', en: 'Banana Plant' },
    desc: { zh: '大片的葉子會為雨林撐起陽傘，完美的日子會長出一串香蕉。', en: 'Big leaves shade the jungle; perfect days bring a bunch of bananas.' } },
  { id: 'maize', realm: 'forest', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: true, fruit: true,
    name: { zh: '玉米', en: 'Maize' },
    desc: { zh: '馬雅人的重要作物。雨林地面微濕時，玉米就會探出頭來。', en: 'A staple of the Maya. Young shoots peek out of the damp jungle floor.' } },
  { id: 'cacao', realm: 'forest', habitat: ['shore'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: true,
    name: { zh: '可可樹', en: 'Cacao Tree' },
    desc: { zh: '可可樹喜歡潮濕的河岸，橢圓形的果實直接長在樹幹上。', en: 'Cacao loves damp riverbanks. Its oval pods grow straight out of the trunk.' } },
  { id: 'ceiba', realm: 'forest', habitat: ['grass'], tiers: ['lush'], size: 2, bloom: true, fruit: true,
    name: { zh: '神木木棉', en: 'Sacred Ceiba' },
    desc: { zh: '馬雅傳說中連接天地的世界之樹。這株巨木需要 2×2 的雨林空地。', en: 'The Maya world tree links earth and sky. Its huge roots need a clear 2×2 patch of jungle floor.' } },
  { id: 'bromeliad', realm: 'forest', habitat: ['dry'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '積水鳳梨', en: 'Bromeliad' },
    desc: { zh: '葉子圍成小杯子收集雨水，所以乾燥的地方也活得下去。', en: 'Its leaves form a cup that saves rain, so it survives in dry spots.' } },
  { id: 'agave', realm: 'forest', habitat: ['sand'], tiers: ['dry', 'low'], size: 1, bloom: true, fruit: false,
    name: { zh: '龍舌蘭', en: 'Agave' },
    desc: { zh: '只長在石灰岩廣場的縫隙裡，很耐旱，開花時會抽出高高的花梗。', en: 'Lives only in cracks of the limestone plaza. Very tough; sends up a tall flower spike.' } },
  { id: 'monstera', realm: 'forest', habitat: ['grass'], tiers: ['dry', 'low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '龜背芋', en: 'Monstera' },
    desc: { zh: '葉子有一道道裂縫，在雨林裡撐開一把會漏雨的小傘。', en: 'Its split leaves make a delightfully leaky umbrella on the jungle floor.' } },
  // ---------------------------------------------------------------- undersea (Atlantis)
  { id: 'crinoid', realm: 'sea', habitat: ['water'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false, sink: true,
    name: { zh: '發光海百合', en: 'Glowing Sea Lily' },
    desc: { zh: '住在深海溝裡，羽毛般的手臂會發出藍光。', en: 'Lives down in the trench; its feathery arms glow blue.' } },
  { id: 'tubeworm', realm: 'sea', habitat: ['shore', 'oasis'], tiers: ['low', 'good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '巨型管蟲', en: 'Giant Tube Worms' },
    desc: { zh: '住在海溝旁的礁岩或沙地上，紅色的羽冠像一束束口紅。', en: 'They live on rock or sand beside a trench. Their red plumes look like tiny lipsticks.' } },
  { id: 'kelp', realm: 'sea', habitat: ['shore'], tiers: ['lush'], size: 1, bloom: false, fruit: false,
    name: { zh: '巨藻', en: 'Giant Kelp' },
    desc: { zh: '海溝湧上來的海流帶來養分，喝水非常充足時會長成高高的海底森林。', en: 'Currents from the trench feed it; when you are very hydrated it grows into a tall underwater forest.' } },
  { id: 'seafan', realm: 'sea', habitat: ['shore'], tiers: ['good', 'lush'], size: 1, bloom: false, fruit: false,
    name: { zh: '海扇', en: 'Sea Fan' },
    desc: { zh: '像一把紫色的扇子，面對海流張開來吃浮游生物。', en: 'A purple fan that faces the current to catch plankton.' } },
  { id: 'braincoral', realm: 'sea', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '腦珊瑚', en: 'Brain Coral' },
    desc: { zh: '表面有像大腦一樣的紋路，長在礁岩上。', en: 'Wrinkled like a brain; grows on reef rock.' } },
  { id: 'staghorn', realm: 'sea', habitat: ['grass'], tiers: ['good', 'lush'], size: 1, bloom: true, fruit: false,
    name: { zh: '鹿角珊瑚', en: 'Staghorn Coral' },
    desc: { zh: '分岔的枝條像鹿角，完美的日子末端會發出微光。', en: 'Branches like antlers; their tips glow on perfect days.' } },
  { id: 'anemone', realm: 'sea', habitat: ['grass'], tiers: ['low', 'good'], size: 1, bloom: true, fruit: false,
    name: { zh: '海葵', en: 'Sea Anemone' },
    desc: { zh: '柔軟的觸手隨海流擺動，開心的時候小丑魚會搬進來住。', en: 'Soft tentacles sway in the current; happy ones get a clownfish tenant.' } },
  { id: 'sponge', realm: 'sea', habitat: ['dry'], tiers: ['dry', 'low'], size: 1, bloom: false, fruit: false,
    name: { zh: '管狀海綿', en: 'Tube Sponge' },
    desc: { zh: '最強韌的海底生物，海水混濁時也活得下去。', en: 'The toughest thing on the seabed — survives even in murky water.' } },
  { id: 'seagrass', realm: 'sea', habitat: ['sand'], tiers: ['low', 'good'], size: 1, bloom: false, fruit: false,
    name: { zh: '海草', en: 'Seagrass' },
    desc: { zh: '在沙地上長成一片綠色草原，是海龜的最愛。', en: 'Turns the sandy seabed into a green meadow — sea turtles love it.' } },
  { id: 'clam', realm: 'sea', habitat: ['sand'], tiers: ['good', 'lush'], size: 1, bloom: false, fruit: true,
    name: { zh: '硨磲貝', en: 'Giant Clam' },
    desc: { zh: '在海底沙地上張開扇形的殼，完美日累積得夠多就會孕育出珍珠。', en: 'It rests in the sand with its shell spread like a fan. Enough perfect days yield a pearl.' } },
  { id: 'tablecoral', realm: 'sea', habitat: ['grass'], tiers: ['lush'], size: 2, bloom: true, fruit: false,
    name: { zh: '桌形珊瑚', en: 'Table Coral' },
    desc: { zh: '平展的枝條一層層往外長，需要 2×2 的礁岩才住得下。', en: 'Its branches spread in flat tiers. This giant needs a clear 2×2 patch of reef.' } },
];

export const REALM_BUILDINGS = [
  // ---------------------------------------------------------------- rainforest (Maya)
  { id: 'maizehut', realm: 'forest', price: 25, size: 1, height: 1, walls: true, placeOn: 'land', cat: 'building', unlocks: 'maize',
    name: { zh: '馬雅茅草屋', en: 'Thatched Hut' },
    desc: { zh: '白色泥牆加上高高的茅草屋頂，屋主會在旁邊種玉米。', en: 'White clay walls and a tall thatched roof; its owner plants maize nearby.' } },
  { id: 'pyramid', realm: 'forest', price: 90, size: 2, height: 2, walls: true, placeOn: 'land', cat: 'building', unlocks: 'ceiba',
    name: { zh: '階梯金字塔', en: 'Step Pyramid' },
    desc: { zh: '2×2×2 的馬雅金字塔，頂端有小神殿。世界之樹木棉會在它附近出現。', en: 'A 2×2×2 Maya pyramid with a temple on top. The ceiba world tree appears nearby.' } },
  { id: 'observatory', realm: 'forest', price: 60, size: 1, height: 2, walls: false, placeOn: 'land', cat: 'building',
    name: { zh: '蝸牛天文台', en: 'Snail Observatory' },
    desc: { zh: '圓頂的馬雅天文台，用來觀察金星與雨季。圓牆無法攀爬。', en: 'A domed Maya observatory for watching Venus and the rainy season. Its round wall cannot be climbed.' } },
  { id: 'chacaltar', realm: 'forest', price: 30, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'building', moist: true, unlocks: 'cacao',
    name: { zh: '雨神恰克祭壇', en: 'Chaac Rain Altar' },
    desc: { zh: '祭祀雨神的石壇，讓周圍一格的土地變濕潤，可可樹會在這裡出現。', en: 'A stone altar to the rain god. It moistens the land around it, and cacao appears.' } },
  { id: 'cenote', realm: 'forest', price: 40, size: 2, height: 1, walls: false, placeOn: 'grass', cat: 'building', pond: true, unlocks: 'giantlily',
    name: { zh: '天坑聖井', en: 'Sacred Cenote' },
    desc: { zh: '2×2 的石灰岩天坑，裡面是平靜的清水，王蓮只長在這裡。', en: 'A 2×2 limestone sinkhole of still clear water — the only home of the giant lily.' } },
  { id: 'stele', realm: 'forest', price: 10, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '馬雅石碑', en: 'Maya Stele' },
    desc: { zh: '刻著象形文字的石碑，記錄著你喝水的豐功偉業。', en: 'A carved stone recording your great drinking deeds in glyphs.' } },
  { id: 'ropebridge', realm: 'forest', price: 15, size: 1, height: 1, walls: false, placeOn: 'river', cat: 'deco',
    name: { zh: '藤蔓吊橋', en: 'Vine Bridge' },
    desc: { zh: '只能架在河上的吊橋。', en: 'Can only be hung over the river.' } },
  { id: 'torch', realm: 'forest', price: 6, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '火炬', en: 'Torch' },
    desc: { zh: '在潮濕的雨林裡也燒得很旺。', en: 'Burns bright even in the damp jungle.' } },
  // ---------------------------------------------------------------- undersea (Atlantis)
  { id: 'shellhouse', realm: 'sea', price: 25, size: 1, height: 1, walls: true, placeOn: 'land', cat: 'building',
    name: { zh: '貝殼小屋', en: 'Shell House' },
    desc: { zh: '螺旋貝殼屋頂的海底小屋，牆面會長出海藻。', en: 'An undersea cottage with a spiral shell roof; seaweed grows on its walls.' } },
  { id: 'atlantistemple', realm: 'sea', price: 95, size: 2, height: 2, walls: true, placeOn: 'land', cat: 'building', unlocks: 'tablecoral',
    name: { zh: '亞特蘭提斯神殿', en: 'Atlantis Temple' },
    desc: { zh: '2×2×2 的大理石神殿，金色的屋簷下立著石柱。桌形珊瑚會在它附近出現。', en: 'A 2×2×2 marble temple with golden eaves. Table coral appears nearby.' } },
  { id: 'columns', realm: 'sea', price: 30, size: 1, height: 2, walls: false, placeOn: 'land', cat: 'building',
    name: { zh: '斷柱遺跡', en: 'Fallen Columns' },
    desc: { zh: '沉入海底的古老石柱，有的還站著、有的已經倒下。', en: 'Ancient columns that sank with the city — some standing, some fallen.' } },
  { id: 'dome', realm: 'sea', price: 55, size: 2, height: 1, walls: false, placeOn: 'land', cat: 'building', unlocks: 'clam',
    name: { zh: '泡泡穹頂', en: 'Bubble Dome' },
    desc: { zh: '2×2 的透明穹頂花園，守護著周圍的硨磲貝珍珠田。', en: 'A 2×2 glass dome garden that guards the giant-clam pearl beds.' } },
  { id: 'vent', realm: 'sea', price: 30, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'building', moist: true, unlocks: 'tubeworm',
    name: { zh: '海底熱泉', en: 'Hydrothermal Vent' },
    desc: { zh: '冒著泡泡的溫暖泉口，周圍一格的海床像海溝旁一樣養分豐富，管蟲只住在這裡。', en: 'A bubbling warm vent. The seabed around it is as rich as a trench edge; tube worms live only here.' } },
  { id: 'poseidon', realm: 'sea', price: 70, size: 1, height: 2, walls: false, placeOn: 'land', cat: 'building', bonus: 0.1,
    name: { zh: '海神雕像', en: 'Poseidon Statue' },
    desc: { zh: '手持金色三叉戟的海神，每次喝水多得 10% 水源幣（和水塔不重複計算）。', en: 'The sea god with a golden trident: +10% water coins per drink (does not stack with the water tower).' } },
  { id: 'treasure', realm: 'sea', price: 12, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '寶箱', en: 'Treasure Chest' },
    desc: { zh: '裡面裝滿了金幣……和一瓶水。', en: 'Full of gold coins… and a bottle of water.' } },
  { id: 'pearllamp', realm: 'sea', price: 8, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '珍珠燈', en: 'Pearl Lamp' },
    desc: { zh: '發出柔和光芒的大珍珠。', en: 'A big pearl with a soft glow.' } },
  { id: 'anchor', realm: 'sea', price: 6, size: 1, height: 1, walls: false, placeOn: 'land', cat: 'deco',
    name: { zh: '船錨', en: 'Anchor' },
    desc: { zh: '不知道是哪艘船留下來的。', en: 'Nobody knows which ship left it here.' } },
];

export const REALM_TIPS = {
  forest: {
    dry: { zh: '雨林有點乾，積水鳳梨和龍舌蘭冒出來了', en: 'A bit dry — bromeliads and agave are popping up' },
    low: { zh: '濕氣漸漸上來，蕨類和玉米正在發芽', en: 'Getting humid — ferns and maize are sprouting' },
    good: { zh: '濕潤剛好，香蕉和可可都很開心', en: 'Just right — bananas and cacao are happy' },
    lush: { zh: '雨量豐沛，王蓮和神木木棉要出現了！', en: 'Pouring rain! Giant lilies and the ceiba are coming' },
  },
  sea: {
    dry: { zh: '海水有點混濁，只有海綿撐得住', en: 'Murky water — only sponges can cope' },
    low: { zh: '海流平穩，海草和腦珊瑚正在生長', en: 'Calm currents — seagrass and brain coral are growing' },
    good: { zh: '海水清澈，珊瑚和海扇都很開心', en: 'Clear water — corals and sea fans are happy' },
    lush: { zh: '洋流豐沛，巨藻森林和海百合要出現了！', en: 'Rich currents! Kelp forests and sea lilies are coming' },
  },
};
