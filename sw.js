// Service worker: lets Mochi open offline after the first visit.
// - The app itself is cached when you first open it.
// - The AI library, PDF reader and model files are cached as they are first used.
// Bump VERSION when files change so old copies get replaced.

const VERSION = "mochi-v25";
const SHELL = [
  "./",
  "index.html",
  "css/style.css",
  "js/main.js",
  "js/creature.js",
  "js/creature3d.js",
  "js/brain.js",
  "js/worker.js",
  "js/memory.js",
  "js/pet.js",
  "js/pdf.js",
  "js/sound.js",
  "js/look.js",
  "js/face.js",
  "js/spec.js",
  "js/presets.js",
  "js/studio.js",
  "js/voice.js",
  "js/games.js",
  "js/room.js",
  "js/safety.js",
  "js/babble.js",
  "js/emoji.js",
  "js/rich.js",
  "js/pets.js",
  "js/pets3d.js",
  "js/vchat.js",
  "fonts/fredoka-latin-600-normal.woff2",
  "fonts/fredoka-latin-700-normal.woff2",
  "fonts/nunito-latin-400-normal.woff2",
  "fonts/nunito-latin-700-normal.woff2",
  "fonts/nunito-latin-800-normal.woff2",
  "js/petart.js",
  "js/scenes.js",
  "js/natural.js",
  "js/packs.js",
  "js/world3d.js",
  "js/worldkit.js",
  "js/world-meadow.js",
  "js/lipsync.js",
  "js/snacks.js",
  "js/dragfeed.js",
  "js/wake.js",
  "js/persona-filter.js",
  "vendor/three.module.min.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/favicon.svg",
  "icons/favicon-32.png",
  "icons/logo-mark.svg",
  "icons/logo-wordmark.svg",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
];
const RUNTIME = "mochi-runtime";
const CDN_HOSTS = ["cdn.jsdelivr.net"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUNTIME && k.startsWith("mochi-") ).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Fonts, icons and the three.js build only change with a VERSION bump, so serve them straight from the cache.
  if (url.origin === location.origin && /\/(fonts|vendor|icons)\//.test(url.pathname)) {
    e.respondWith(
      caches.open(VERSION).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Same-origin app files: try the network (so updates show up), fall back to the cache.
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("index.html"))),
    );
    return;
  }

  // Pinned CDN files never change, so serve from the cache first.
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(RUNTIME).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
  }
  // Model files are cached by WebLLM itself, so everything else passes through.
});
