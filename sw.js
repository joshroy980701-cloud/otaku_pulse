const CACHE_NAME = "acg-pulse-v22";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=22",
  "./tool-module.js?v=22",
  "./app.js?v=22",
  "./firebase-sync.js",
  "./manifest.json",
  "./icon.png",
  "/otaku-countdown/"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => Promise.allSettled(CORE_ASSETS.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) return;

  if (request.url.includes("/data/feeds.json") || request.url.includes("/otaku-countdown/")) {
    e.respondWith(
      fetch(request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(request, copy)); }
        return res;
      }).catch(() => caches.match(request).then((m) => m || caches.match("/otaku-countdown/")))
    );
    return;
  }

  e.respondWith(
    caches.match(request).then((cached) => {
      const net = fetch(request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(request, copy)); }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
