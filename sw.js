// Kettenwerk: Offline-Betrieb als App
const CACHE_NAME = 'kettenwerk-v72';
const APP_FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function store(request, response) {
  const copy = response.clone();
  caches.open(CACHE_NAME).then((c) => c.put(request, copy));
  return response;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const sameOrigin = new URL(e.request.url).origin === self.location.origin;
  if (sameOrigin) {
    // Eigene Dateien zuerst aus dem Netz, damit Updates sofort ankommen; offline aus dem Cache
    e.respondWith(
      fetch(e.request.url, { cache: 'no-cache' }).then((res) => store(e.request, res)).catch(() => caches.match(e.request))
    );
  } else {
    // Fremde Bibliotheken (Three.js) aus dem Cache, sonst aus dem Netz
    e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => store(e.request, res)))
    );
  }
});
