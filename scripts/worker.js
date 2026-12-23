const prefix = 'jp-tutor:' + self.registration.scope + ':'
const current = prefix + version

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(current)
      .then((cache) =>
        cache.addAll(
          files.map((file) => new Request(new URL(file, self.registration.scope), { cache: 'reload' })),
        ),
      )
      // Serve the complete update on the next reload, even with other tutor tabs open.
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys.filter((k) => k.startsWith(prefix) && k !== current).map((k) => caches.delete(k)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const key = request.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : request
  // Only immutable public build files enter this cache. Crossorigin module loads
  // can carry a different Origin header from the install-time requests.
  event.respondWith(
    caches
      .open(current)
      .then(async (cache) => (await cache.match(key, { ignoreVary: true })) || fetch(request)),
  )
})
