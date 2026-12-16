import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { PriceBook } from './core/prices'
import { App } from './ui/App'
import { BOOK, setBook } from './ui/parts'
import { readFlags, setFlags } from './core/flags'
import './ui/styles.css'

// The same price file for every visitor (nothing about the user is sent).
// Use it when it is newer than the copy built into the app; never wait long.
// Production pages are uploaded by hand, so there the daily file is read from
// the public repository first (as the data pages of the site do); the copy
// next to the app is the fallback.
const PRICES_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/cfo-app/public/prices.json'
async function loadPrices(): Promise<void> {
  const live = location.hostname === 'virtuse.com' || location.hostname === 'www.virtuse.com'
  for (const url of live ? [PRICES_RAW, './prices.json'] : ['./prices.json']) {
    try {
      const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(2500) })
      if (!r.ok) continue
      const b = (await r.json()) as PriceBook
      if (b?.fx?.perEur?.USD && Array.isArray(b.prices?.instruments) && b.builtAt > BOOK.builtAt) setBook(b)
      return
    } catch {
      /* offline or blocked: try the next copy, else keep the bundled prices */
    }
  }
}

// Switches for parts that wait for a decision (see core/flags.ts). Same file for everyone.
async function loadFlags(): Promise<void> {
  try {
    const r = await fetch('./flags.json', { cache: 'no-cache', signal: AbortSignal.timeout(2500) })
    if (r.ok) setFlags(readFlags(await r.json()))
  } catch {
    /* offline or blocked: AI answers and the bank connection stay off */
  }
}

Promise.allSettled([loadPrices(), loadFlags()]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})

// Installable app (PWA): the service worker keeps the app's own files for offline use. Production builds only.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* not supported or blocked: the app works without it */ })
  })
}
