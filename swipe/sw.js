
const V = "7c8c4a05";
const SHELL = "swipe-shell-" + V, DATA = "swipe-data", IMG = "swipe-img", IMG_MAX = 200;
const SHELL_FILES = ["/swipe/", "/swipe/swipe.css?v=e7eb091d", "/swipe/swipe.js?v=a25d03f2", "/swipe/manifest.webmanifest",
  "/swipe/icon-192.png", "/swipe/icon-320.png", "/swipe/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("swipe-shell-") && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const trim = async (name, max) => {
  const c = await caches.open(name), ks = await c.keys();
  for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]);
};

const netFirst = async (req, name, key) => {
  try {
    const r = await fetch(req);
    if (r.ok) { (await caches.open(name)).put(key || req, r.clone()); if (name === DATA) trim(DATA, 80); }
    return r;
  } catch (e) {
    const hit = await caches.match(key || req, { ignoreSearch: !!key });
    if (hit) return hit;
    throw e;
  }
};

const cacheFirst = async (req) => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) { (await caches.open(IMG)).put(req, r.clone()); trim(IMG, IMG_MAX); }
  return r;
};

self.addEventListener("fetch", (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  if (req.mode === "navigate" && u.pathname === "/swipe/") { e.respondWith(netFirst(req, SHELL, "/swipe/")); return; }
  if (u.pathname.startsWith("/swipe/")) { e.respondWith(netFirst(req, SHELL)); return; }
  if (/^\/img\/(kiji|tokushu)\//.test(u.pathname)) { e.respondWith(cacheFirst(req)); return; }
  if (/^\/\d{4}\/\d{2}\/\d{2}\/edition\.json$/.test(u.pathname) || /^\/features\/[^/]+\/$/.test(u.pathname)) {
    e.respondWith(netFirst(req, DATA));
  }
});
