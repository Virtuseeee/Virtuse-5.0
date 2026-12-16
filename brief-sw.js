// Virtuse Brief service worker: lets the installed Brief open without a connection, showing what was
// loaded last. Registered by /brief-pwa.js with scope /news (news.html) or /sk/news (sk/news.html) only,
// so no other page of the site is affected. It sits in the site root because a worker may only control
// paths at or below its own folder.
//
// Network first for everything it handles: online the reader always gets the newest Brief; the stored
// copy is used only when the network fails. Analytics, ads and the consent/sign-up POSTs are never
// stored or touched (only GET requests to the hosts below are handled).
// Bump VERSION when this file's logic changes; content needs no bump.
const VERSION = 'brief-v1'
const MAX_ENTRIES = 160

// cross-origin hosts whose GET responses the Brief page shows (prices, Pulse, posts, fonts, images)
const HOSTS = [
  'virtuse-newsletter.virtuse-ai.workers.dev',
  'virtuse-newsletter-staging.virtuse-ai.workers.dev',
  'raw.githubusercontent.com',
  'blog.virtuse.com',
  'www.virtuse.com',
  'api.coingecko.com',
  'mempool.space',
  'api.alternative.me',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]

const PAGE = new URL(self.registration.scope).pathname.replace(/\/?$/, '') + '.html' // /news.html or /sk/news.html

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.add(new Request(PAGE, { cache: 'reload' })).catch(() => {}))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('brief-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

function handled(url) {
  if (url.origin === self.location.origin) return !url.pathname.startsWith('/cdn-cgi/')
  return HOSTS.includes(url.hostname)
}

async function trim(c) {
  const keys = await c.keys()
  for (let i = 0; i < keys.length - MAX_ENTRIES; i++) await c.delete(keys[i])
}

async function store(req, res) {
  if (!(res.ok || res.type === 'opaque')) return
  const c = await caches.open(VERSION)
  await c.put(req, res)
  trim(c)
}

async function networkFirst(req, fallbackKey) {
  try {
    const res = await fetch(req)
    store(fallbackKey || req, res.clone())
    return res
  } catch (err) {
    const c = await caches.open(VERSION)
    const hit = (await c.match(fallbackKey || req)) || (await c.match(fallbackKey || req, { ignoreSearch: true }))
    if (hit) return hit
    throw err
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (req.mode === 'navigate') {
    // the Brief page itself (with or without ?utm_…/?source=pwa): one stored copy under its plain path
    if (url.origin === self.location.origin && url.pathname === PAGE) e.respondWith(networkFirst(req, PAGE))
    return
  }
  if (handled(url)) e.respondWith(networkFirst(req))
})

// First visit: the page loaded before this worker took over, so its files are not stored yet.
// /brief-pwa.js then sends the list of what the page loaded, and the worker stores it once.
self.addEventListener('message', (e) => {
  const d = e.data
  if (!d || d.type !== 'warm' || !Array.isArray(d.urls)) return
  e.waitUntil((async () => {
    const c = await caches.open(VERSION)
    for (const item of d.urls.slice(0, 120)) {
      try {
        const url = new URL(item.url)
        if (!handled(url) || (await c.match(url.href))) continue
        const res = await fetch(url.href, { mode: item.img || url.hostname === 'fonts.googleapis.com' ? 'no-cors' : 'cors', credentials: 'omit' })
        if (res.ok || res.type === 'opaque') await c.put(url.href, res)
      } catch { /* skip what cannot be fetched now */ }
    }
    trim(c)
  })())
})
