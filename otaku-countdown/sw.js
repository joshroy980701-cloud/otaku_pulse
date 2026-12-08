const CACHE_NAME = "otaku-countdown-offline-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./events.json",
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
        [...CORE_ASSETS, ...RUNTIME_URLS].map(async (url) => {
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
  const isSameOrigin = url.origin === self.location.origin;

  // 快取 Tailwind CSS 與 Firebase SDK，確保離線時排版與模組正常載入
  if (!isSameOrigin) {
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

  // 去除 ?embed=1&_t=... 等動態參數，確保內嵌與獨立模式共用同一份離線快取
  const cleanUrl = `${url.origin}${url.pathname}`;
  const isNav = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  const isData = url.pathname.endsWith("events.json");

  if (isNav || isData) {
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
          return (
            (await cache.match(cleanUrl)) ||
            (isNav ? await cache.match("./index.html") : null) ||
            new Response(isData ? "[]" : "Offline", {
              status: 200,
              headers: { "Content-Type": isData ? "application/json" : "text/plain; charset=utf-8" }
            })
          );
        })
    );
    return;
  }

  // 字型、圖示與 manifest 採快取優先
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
