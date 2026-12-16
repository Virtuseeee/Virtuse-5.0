// Virtuse CFO service worker: lets the installed app open without a connection.
// It stores only the app's own files (page, scripts, icons, price and switch files), never what the user
// enters or imports: that stays in the browser's storage as before. Requests to other sites (prices,
// AI answers, the bank connection, payments) are not touched.
// scripts/publish-site.mjs replaces ddeab571da0a with the build id, so every release gets a new cache and
// the old one is removed.
const CACHE = 'vcfo-ddeab571da0a'
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon-32.png', './prices.json', './flags.json']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('vcfo-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const scope = new URL(self.registration.scope)

async function networkFirst(req, key) {
  const c = await caches.open(CACHE)
  try {
    const res = await fetch(req)
    if (res.ok) c.put(key || req, res.clone())
    return res
  } catch (err) {
    const hit = await c.match(key || req, { ignoreSearch: true })
    if (hit) return hit
    throw err
  }
}

async function cacheFirst(req) {
  const c = await caches.open(CACHE)
  const hit = await c.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) c.put(req, res.clone())
  return res
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  // the page itself: newest when online, the stored copy when offline
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, './index.html')); return }
  // built scripts and styles carry a hash in the name, so a stored copy is always right
  if (url.pathname.startsWith(scope.pathname + 'assets/')) { e.respondWith(cacheFirst(req)); return }
  // prices, switches, manifest and icons: newest when online
  e.respondWith(networkFirst(req))
})
