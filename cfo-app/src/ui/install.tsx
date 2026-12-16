// "Install the app" in the side menu (PWA). Chrome and Android offer their own install prompt, which this
// button opens; iPhone and iPad have none, so there it shows how to add the app from the Share menu.
// Nothing shows once the app runs installed.

import { useEffect, useState } from 'react'
import type { Lang } from '../core/format'

interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const T = {
  sk: { install: 'Nainštalovať aplikáciu', ios: 'Na iPhone: ťuknite na Zdieľať a potom na Pridať na plochu.' },
  en: { install: 'Install the app', ios: 'On iPhone: tap Share, then Add to Home Screen.' },
}

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

// The browser fires beforeinstallprompt once, often before React mounts: keep it here.
let early: InstallPrompt | null = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); early = e as InstallPrompt })

export function InstallButton({ lang }: { lang: Lang }) {
  const t = T[lang]
  const [prompt, setPrompt] = useState<InstallPrompt | null>(early)
  const [installed, setInstalled] = useState(standalone)
  const [hint, setHint] = useState(false)

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); early = e as InstallPrompt; setPrompt(early) }
    const onInstalled = () => { setInstalled(true); setPrompt(null) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])

  if (installed || (!prompt && !ios())) return null
  const click = async () => {
    if (!prompt) { setHint((h) => !h); return }
    await prompt.prompt()
    const r = await prompt.userChoice
    early = null
    setPrompt(null)
    if (r.outcome === 'accepted') setInstalled(true)
  }
  return (
    <>
      <button className="side-btn" onClick={click} aria-expanded={prompt ? undefined : hint}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        <span>{t.install}</span>
      </button>
      {hint && <p className="muted install-hint">{t.ios}</p>}
    </>
  )
}
