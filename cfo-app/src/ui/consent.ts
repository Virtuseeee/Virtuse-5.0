// Third parties (Google Fonts, CoinGecko) only after consent in the site's cookie bar
// (cookie-consent.js, localStorage "vb-consent"), as on virtuse.com. Without consent the
// app uses its own fallback font and the last close from the Virtuse price file.

import { useEffect, useState } from 'react'
import type { Lang } from '../core/format'

const KEY = 'vb-consent'
const YEAR = 365 * 24 * 3600 * 1000
const FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap'

/** True when the visitor accepted analytics in the cookie bar (the category the bar names for these services in the app). */
export function thirdPartyOk(): boolean {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { v?: number; a?: boolean; t?: number } | null
    return !!c && c.v === 1 && c.a === true && Date.now() - (c.t ?? 0) < YEAR
  } catch {
    return false
  }
}

export function useConsent(): boolean {
  const [ok, setOk] = useState(thirdPartyOk)
  useEffect(() => {
    const on = () => setOk(thirdPartyOk())
    document.addEventListener('vb:consent', on)
    return () => document.removeEventListener('vb:consent', on)
  }, [])
  return ok
}

export function loadFonts(): void {
  if (document.getElementById('vcfo-fonts')) return
  const l = document.createElement('link')
  l.id = 'vcfo-fonts'
  l.rel = 'stylesheet'
  l.href = FONTS
  document.head.appendChild(l)
}

/** The sentence the cookie bar adds in the app, so the choice covers what it switches on. */
const EXTRA: Record<Lang, string> = {
  sk: 'V aplikácii Sophie CFO sa po súhlase s analytikou načíta aj písmo z Google Fonts a živá cena Bitcoinu z CoinGecko; tieto služby uvidia vašu IP adresu. Bez súhlasu aplikácia ukáže poslednú uzávierku z cenníka Virtuse.',
  en: 'In the Sophie CFO app, accepting analytics also loads the font from Google Fonts and the live Bitcoin price from CoinGecko; these services see your IP address. Without consent the app shows the last close from the Virtuse price file.',
}

/** Loads the site's cookie bar once (same file as on virtuse.com). */
export function startConsent(): void {
  const w = window as unknown as { VB_CONSENT_EXTRA?: Record<string, string>; __vcfoConsent?: boolean }
  if (w.__vcfoConsent) return
  w.__vcfoConsent = true
  w.VB_CONSENT_EXTRA = EXTRA
  if (thirdPartyOk()) loadFonts()
  document.addEventListener('vb:consent', () => { if (thirdPartyOk()) loadFonts() })
  const s = document.createElement('script')
  s.src = '/cookie-consent.js'
  s.defer = true
  document.body.appendChild(s)
}

/** Opens the cookie settings (when the bar has loaded). */
export function openConsent(): void {
  ;(window as unknown as { VirtuseConsent?: { open: () => void } }).VirtuseConsent?.open()
}
