// Offline cache for Simple Water Town. Bump VERSION when files change.
// Water Town lives on the same github.io domain, so this worker only ever touches caches named "swt-…".
const PREFIX = 'swt-';
const VERSION = `${PREFIX}v17`;
const PLANTS = [
  '_sprout', 'duckweed', 'waterlily', 'lotus', 'fern', 'reed', 'mushroom', 'willow', 'clover', 'dandelion', 'pine', 'berry',
  'tulip', 'sunflower', 'sakura', 'cactus', 'barrel', 'aloe', 'succulent', 'palm', 'giantlily', 'hyacinth', 'treefern',
  'banana', 'monstera', 'bromeliad', 'agave', 'crinoid', 'kelp', 'seafan', 'staghorn', 'seagrass',
  'iris', 'apple', 'oak', 'heliconia', 'maize', 'cacao', 'ceiba', 'tubeworm', 'braincoral', 'anemone', 'sponge', 'clam', 'tablecoral',
  'pitaya', 'silversword', 'ohia', 'flametree', 'chili', 'papyrus',
  'tabacum', 'rustica', 'alata', 'sylvestris', 'attenuata', 'vanilla',
  'ginger', 'turmeric', 'gingerlily', 'torchginger', 'soulgrass', 'resurrection', 'ghostpipe',
];
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/app.css', './vendor/animate.min.css',
  './js/main.js', './js/app.js', './js/board.js', './js/loader.js', './js/data.js', './js/realmdata.js', './js/i18n.js',
  './js/game.js', './js/ui.js', './js/icons.js', './js/plantArt.js', './vendor/three.module.min.js',
  './js/house.js', './js/characters.js', './js/tutorial.js', './js/paperDeco.js', './assets/characters/lax.png', './assets/characters/rust.png', './assets/characters/ginger.png',
  './icons/icon.svg', './icons/icon-thirsty.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  ...PLANTS.map((p) => `./assets/plants/${p}.png`),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first for our own files (so updates arrive), cache as fallback when offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res;
    }).catch(() => hit)));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy));
    }
    return res;
  }).catch(async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req);
    if (hit) return hit;
    return req.mode === 'navigate' ? cache.match('./index.html') : Response.error();
  }));
});
