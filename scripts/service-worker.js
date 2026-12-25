// The build prepends the version and file integrity map. This worker handles
// public app files only. Character data stays in the page's IndexedDB library.
const prefix = 'spheres-sheet-static-'
const cacheName = prefix + version

async function install() {
  // A rollback while an update is waiting can target the still-active cache.
  const existing = await caches.has(cacheName)
  const cache = await caches.open(cacheName)
  // addAll is atomic. Integrity checks reject even a 200 HTML fallback for a
  // missing asset, or a file from another build during a deployment.
  const requests = Object.entries(files).map(
    ([path, integrity]) => new Request(path, { cache: 'reload', integrity, credentials: 'omit' }),
  )
  try {
    await cache.addAll(requests)
  } catch (error) {
    if (!existing) await caches.delete(cacheName)
    throw error
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(install())
})

// Wait for the last tab to close unless a player explicitly requests an update
// after saving. Only the page that requested activation decides to reload.
self.addEventListener('message', (event) => {
  if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter((n) => n.startsWith(prefix) && n !== cacheName).map((n) => caches.delete(n)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  const path = url.pathname.replace(/\/index\.html$/, '/')
  if (request.mode === 'navigate' && path !== '/' && Object.hasOwn(files, path + '/')) {
    url.pathname = path + '/'
    event.respondWith(Response.redirect(url.href))
    return
  }
  if (!Object.hasOwn(files, path)) return
  event.respondWith(
    caches.match(path, { cacheName }).then(
      (cached) => cached || fetch(request),
      () => fetch(request),
    ),
  )
})
