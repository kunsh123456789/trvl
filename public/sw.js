// Keeps an offline page and the app's own code. It never stores photos, mementos or account pages.
const CACHE = "shell-v1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.add("/offline")).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") return e.respondWith(fetch(request).catch(() => caches.match("/offline")));
  if (url.pathname.startsWith("/_next/static/")) e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(request); if (hit) return hit;
    const fresh = await fetch(request); if (fresh.ok) c.put(request, fresh.clone()); return fresh;
  }));
});
