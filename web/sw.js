/* Nodus Harmonia in the browser: the app itself is stored on the first visit; scores and piano sounds, as they are used or all at once. */
const APP = "harmonia-app-__BUILD__", MEDIA = "harmonia-media-1", SHELL = __SHELL__;
self.addEventListener("install", (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("harmonia-app-") && x !== APP).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const media = /\/(library\/(scores|art)|piano|voice)\//.test(u.pathname);
  // Scores, pictures and sounds never change under the same name; the page and the catalogue are asked for first, and kept for when there is no connection.
  if (media || /\/assets\//.test(u.pathname)) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request).then((n) => { if (n.status === 200) { const c = n.clone(); e.waitUntil(caches.open(media ? MEDIA : APP).then((x) => x.put(e.request, c))); } return n; })));
  else e.respondWith(fetch(e.request).then((n) => { if (n.status === 200) { const c = n.clone(); e.waitUntil(caches.open(APP).then((x) => x.put(e.request, c))); } return n; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? (e.request.mode === "navigate" ? caches.match("./") : undefined)).then((r) => r ?? Response.error())));
});
