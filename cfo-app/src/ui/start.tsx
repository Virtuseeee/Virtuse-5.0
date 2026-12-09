// The top of every page: on the first visit the choice between Anna's demo and
// own data; afterwards a slim line saying the demo is a demo; and, with own data,
// the offer to open the encrypted profile saved on this device.

import { useState } from 'react'
import type { Lang } from '../core/format'
import type { Mode } from './parts'
import { start } from './strings-start'

export function StartCard({ lang, started, mode, sealed, onPick, onOpenSaved, onDismissSaved }: {
  lang: Lang
  started: Mode | null
  mode: Mode
  sealed: boolean
  onPick: (m: Mode) => void
  onOpenSaved: (pass: string) => Promise<boolean>
  onDismissSaved: () => void
}) {
  const s = start(lang)
  const [pass, setPass] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!started) {
    return (
      <section className="card start-card" aria-labelledby="start-h">
        <h2 id="start-h">{s.startTitle}</h2>
        <p className="muted">{s.startLead}</p>
        <div className="row">
          <button className="btn-metal" onClick={() => onPick('own')}>{s.startOwn}</button>
          <button className="ghost" onClick={() => onPick('demo')}>{s.startDemo}</button>
        </div>
      </section>
    )
  }
  if (mode === 'own' && sealed) {
    return (
      <section className="card start-card" aria-labelledby="saved-h">
        <h2 id="saved-h">{s.savedTitle}</h2>
        <p className="muted">{s.savedLead}</p>
        <form className="row" onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const ok = await onOpenSaved(pass)
          setBusy(false)
          setWrong(!ok)
          if (ok) setPass('')
        }}>
          <label className="fld"><span>{s.savedPass}</span><input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} aria-invalid={wrong} /></label>
          <button type="submit" className="btn-metal" disabled={busy || !pass}>{s.savedOpen}</button>
          <button type="button" className="link" onClick={onDismissSaved}>{s.savedLater}</button>
        </form>
        {wrong && <p className="note small" role="alert">{s.savedWrong}</p>}
      </section>
    )
  }
  if (mode === 'demo') {
    return (
      <p className="demo-bar" role="note">
        <span>{s.demoBar}</span>
        <button className="link" onClick={() => onPick('own')}>{s.demoBarCta} →</button>
      </p>
    )
  }
  return null
}
