// FlujoPOS Service Worker — hace que la app funcione sin internet.
// Cachea la app completa la primera vez; después abre siempre desde el cache.
const CACHE = 'flujopos-v1'
const ASSETS = ['./', './index.html', './manifest.json']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

// Estrategia "cache primero": la app abre al instante y funciona offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match('./index.html')))
  )
})
