/* Kuvam : service worker de l'application installable.
   Les données (/api) passent toujours par le réseau. Les pages et fichiers sont servis du réseau,
   avec une copie de secours pour ouvrir l'application sans connexion. */
const CACHE = "kuvam-v5";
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

/* Notification de nouvelle commande (envoyée par le serveur). */
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "Kuvam", body: e.data ? e.data.text() : "" }; }
  // Tableau de bord ouvert : il joue le son de caisse et recharge les commandes.
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ type: "kv-order", tag: d.tag || "" })));
  e.waitUntil(self.registration.showNotification(d.title || "Nouvelle commande", { body: d.body || "", icon: "/icon-512.png", badge: "/badge-96.png", tag: d.tag || undefined, renotify: true, requireInteraction: d.tag !== "test", timestamp: Date.now(), vibrate: [200, 100, 200], data: { url: d.url || "/?app=1#admin" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/?app=1#admin";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (new URL(c.url).origin === location.origin) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
