/* Kuvam : service worker de l'application installable.
   Les données (/api) passent toujours par le réseau. Les pages et fichiers sont servis du réseau,
   avec une copie de secours pour ouvrir l'application sans connexion. */
const CACHE = "kuvam-v1";
const SHELL = ["/", "/px.js", "/form.js", "/icon-192.png", "/icon-512.png", "/manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname.startsWith("/p/")) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && (e.request.mode === "navigate" || SHELL.includes(u.pathname) || u.pathname.startsWith("/img/"))) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request.mode === "navigate" ? "/" : e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request.mode === "navigate" ? "/" : e.request).then(r => r || new Response("Pas de connexion", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } }))));
});
