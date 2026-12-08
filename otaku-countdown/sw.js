const CACHE_NAME = "otaku-countdown-shell-v2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-512.png",
  "./custom.ttf"
];
const RUNTIME_URLS = [
  "https://cdn.tailwindcss.com",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        [...SHELL_ASSETS, ...RUNTIME_URLS].map(async (url) => {
          try {
            const req = url.startsWith("http")
              ? new Request(url, { mode: "cors" })
              : new Request(url, { cache: "reload" });
            const res = await fetch(req);
            if (res && res.ok) await cache.put(url, res);
          } catch {}
        })
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(req, ms = 3500) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  return fetch(req, { signal: ac.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    const isCdn = url.hostname === "cdn.tailwindcss.com" || url.hostname === "www.gstatic.com";
    if (!isCdn) return;
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        const netFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    );
    return;
  }

  // 不快取 events.json，避免全部場次被離線儲存
  if (url.pathname.endsWith("events.json")) return;

  const cleanUrl = `${url.origin}${url.pathname}`;
  const isNav = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html");

  if (isNav) {
    event.respondWith(
      fetchWithTimeout(req, 3500)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(cleanUrl, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match(cleanUrl)) || (await cache.match("./index.html")) || new Response("Offline", { status: 200 });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(cleanUrl).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(cleanUrl, copy));
        }
        return res;
      });
    })
  );
});
