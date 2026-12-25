// 離線快取：網站檔案「網路優先、逾時或離線用快取」；固定版本的函式庫與字型「快取優先」
// 更新網站檔案時請遞增版本號
const VERSION = 'np3d-v11';
const LIBS = 'np3d-libs-1';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  ...['main', 'stage', 'kit', 'heights', 'scenes-a', 'scenes-b', 'park-builders', 'island-builder', 'terrain', 'dem', 'physics', 'weather', 'gauges', 'audio-speech', 'map-manager'].map((n) => `./js/${n}.js`),
  ...['parks', 'parks-part1', 'parks-part2', 'geo', 'shots'].map((n) => `./js/data/${n}.js`),
  './data/geo/boundaries.json', './data/dem/index.json',
  ...['taiwan', 'kenting', 'yushan', 'yangmingshan', 'taroko', 'sheipa', 'kinmen', 'dongsha', 'taijiang', 'penghu', 'shoushan'].map((n) => `./data/dem/${n}.png`),
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
const CDN = 'https://unpkg.com/';
const LIB_FILES = [
  'three@0.170.0/build/three.module.js', 'three@0.170.0/examples/jsm/controls/OrbitControls.js',
  'gsap@3.12.5/index.js', 'gsap@3.12.5/gsap-core.js', 'gsap@3.12.5/CSSPlugin.js',
  '@dimforge/rapier3d-compat@0.14.0/rapier.es.js', 'tone@14.7.77/build/Tone.js'
].map((p) => CDN + p);
const LIB_HOSTS = ['unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const [shell, libs] = await Promise.all([caches.open(VERSION), caches.open(LIBS)]);
    await shell.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
    // 函式庫逐一快取，單一失敗不影響安裝，之後使用時會再補上
    await Promise.allSettled(LIB_FILES.map(async (u) => (await libs.match(u)) || libs.add(u)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== LIBS && /^(np3d|tw-national-parks)/.test(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = () => cache.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? cache.match('./index.html') : undefined));
  const net = fetch(req).then((r) => {
    if (r.ok && r.status === 200) cache.put(new Request(req.url.split('?')[0]), r.clone());
    return r;
  });
  try {
    return await Promise.race([net, new Promise((ok, no) => setTimeout(no, 4000))]);
  } catch {
    return (await hit()) || net.catch(() => Response.error());
  }
}
async function cacheFirst(req) {
  const cache = await caches.open(LIBS), c = await cache.match(req.url);
  if (c) return c;
  const r = await fetch(req);
  if (r.ok && r.type !== 'opaque') cache.put(req.url, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  const { request: r } = e;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) e.respondWith(networkFirst(r));
  else if (LIB_HOSTS.includes(u.hostname)) e.respondWith(cacheFirst(r));
  // 地圖圖磚、Google 地圖與氣象資料一律直接連線，不佔用裝置空間
});
