// Vault: documents kept next to the numbers, laid out like CFO Silvia's vault
// (drop zone, "What is Vault?", example documents). Unlike Silvia, files never
// leave the device: they are encrypted with the user's passphrase (core/docs.ts)
// and stored in this browser.

import { useEffect, useRef, useState } from 'react'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { accepted, ACCEPTED, DOC_CATEGORIES, MAX_DOC_BYTES, unlockVault, vaultExists, wipeVault, type DocCategory, type DocMeta, type DocVault } from '../core/docs'
import { Head } from './pages'
import { strings } from './strings'
import { ux } from './strings-ux'

const size = (n: number, lang: Lang) => (n < 1024 * 1024 ? `${F.qty(Math.max(1, Math.round(n / 1024)), lang)} kB` : `${F.qty(Math.round((n / 1024 / 1024) * 10) / 10, lang)} MB`)

export function VaultPage({ lang, vault, setVault }: { lang: Lang; vault: DocVault | null; setVault: (v: DocVault | null) => void }) {
  const v = ux(lang).v
  const [exists, setExists] = useState<boolean | null>(null)
  const [docs, setDocs] = useState<DocMeta[]>([])
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [err, setErr] = useState('')
  const [notes, setNotes] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [open, setOpen] = useState(true)
  const [cat, setCat] = useState<DocCategory | 'all'>('all')
  const [q, setQ] = useState('')
  const [wipeAsk, setWipeAsk] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { vaultExists().then(setExists).catch(() => setExists(false)) }, [])
  // Already unlocked earlier in this visit: show its documents straight away.
  useEffect(() => { if (vault) void vault.list().then(setDocs) }, [vault])

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (pass.length < 8) return setErr(v.short)
    if (!exists && pass !== pass2) return setErr(v.mismatch)
    setBusy(true)
    try {
      const vt = await unlockVault(pass)
      setVault(vt)
      setDocs(await vt.list())
      setExists(true)
      setPass(''); setPass2('')
    } catch (x) {
      setErr((x as Error).message === 'wrong_passphrase' ? v.wrong : v.noStore)
    } finally {
      setBusy(false)
    }
  }

  const addFiles = async (files: FileList | File[]) => {
    if (!vault) return
    const out: string[] = []
    let n = 0
    setBusy(true)
    for (const f of Array.from(files)) {
      if (!accepted(f.name)) { out.push(v.badType(f.name)); continue }
      if (f.size > MAX_DOC_BYTES) { out.push(v.tooBig(f.name)); continue }
      try {
        await vault.add({ name: f.name, type: f.type, size: f.size, bytes: await f.arrayBuffer() })
        n++
      } catch {
        out.push(v.noStore)
        break
      }
    }
    if (n) out.unshift(v.addedN(n))
    setDocs(await vault.list())
    setNotes(out)
    setBusy(false)
  }

  const download = async (id: string) => {
    if (!vault) return
    const { meta, bytes } = await vault.read(id)
    const url = URL.createObjectURL(new Blob([bytes], { type: meta.type || 'application/octet-stream' }))
    const link = document.createElement('a')
    link.href = url
    link.download = meta.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  const shown = docs.filter((d) => (cat === 'all' || d.category === cat) && (!q.trim() || d.name.toLowerCase().includes(q.trim().toLowerCase())))

  return (
    <>
      <Head
        title={v.title}
        lead={v.lead}
        right={vault ? <button className="ghost" onClick={() => { setVault(null); setDocs([]); setNotes([]) }}>{v.lock}</button> : undefined}
      />
      <div className="vault-col">
        {!vault ? (
          <form className="card vault-lock" onSubmit={unlock}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5" /></svg>
            <h2>{exists ? v.unlockTitle : v.createTitle}</h2>
            <p className="muted small">{v.lockLead}</p>
            <input type="password" autoComplete={exists ? 'current-password' : 'new-password'} value={pass} onChange={(e) => setPass(e.target.value)} placeholder={v.pass} aria-label={v.pass} />
            {exists === false && <input type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} placeholder={v.pass2} aria-label={v.pass2} />}
            {err && <p className="err small" role="alert">{err}</p>}
            <button type="submit" disabled={busy || exists === null}>{busy ? '…' : exists ? v.unlockBtn : v.createBtn}</button>
          </form>
        ) : (
          <>
            <p className="vault-up">{v.upload}</p>
            <div
              className={`drop ${over ? 'over' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => input.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click() } }}
              onDragOver={(e) => { e.preventDefault(); setOver(true) }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); void addFiles(e.dataTransfer.files) }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16" /></svg>
              <span className="k">{busy ? v.working : v.drop}</span>
              <input ref={input} type="file" multiple hidden accept={ACCEPTED.join(',')} onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = '' }} />
            </div>
            <p className="muted small center">{v.accepted}</p>
            {notes.map((n) => <p key={n} className="note small center" role="status">{n}</p>)}
          </>
        )}

        <section className="card what">
          <button className="what-head" aria-expanded={open} onClick={() => setOpen((x) => !x)}><b>{v.what}</b><span aria-hidden="true">{open ? '−' : '+'}</span></button>
          {open && (
            <div className="what-body">
              <p className="muted">{v.whatText}</p>
              <p className="fl">{v.examples}</p>
              <ul className="checks two">{v.exampleList.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
        </section>
      </div>

      {vault && (
        <section className="card table-card vault-docs">
          <div className="card-head">
            <h2>{v.docs(docs.length)}</h2>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={v.search} aria-label={v.search} />
          </div>
          <div className="seg wrap">
            <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>{v.all}</button>
            {DOC_CATEGORIES.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{v.cats[c]}</button>)}
          </div>
          {shown.length === 0 ? <p className="muted">{docs.length ? '–' : v.empty}</p> : (
            <table>
              <thead><tr><th>{v.colName}</th><th>{v.colCat}</th><th className="r">{v.colSize}</th><th className="r">{v.colAdded}</th><th /></tr></thead>
              <tbody>
                {shown.map((d) => (
                  <tr key={d.id}>
                    <td><b>{d.name}</b></td>
                    <td>
                      <select className="mini" value={d.category} aria-label={v.colCat} onChange={async (e) => { await vault.setCategory(d.id, e.target.value as DocCategory); setDocs(await vault.list()) }}>
                        {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{v.cats[c]}</option>)}
                      </select>
                    </td>
                    <td className="r">{size(d.size, lang)}</td>
                    <td className="r">{F.date(d.addedAt.slice(0, 10), lang)}</td>
                    <td className="r nowrap">
                      <button className="link" onClick={() => void download(d.id)}>{v.open}</button>
                      <button className="link" onClick={async () => { await vault.remove(d.id); setDocs(await vault.list()) }}>{v.del}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="row">
            {!wipeAsk ? <button className="link" onClick={() => setWipeAsk(true)}>{v.wipe}</button> : (
              <>
                <span className="small">{v.wipeAsk}</span>
                <button className="ghost" onClick={async () => { await wipeVault(); setVault(null); setDocs([]); setExists(false); setWipeAsk(false) }}>{v.wipeYes}</button>
                <button className="link" onClick={() => setWipeAsk(false)}>{ux(lang).cancel}</button>
              </>
            )}
          </div>
        </section>
      )}
      <footer className="foot">{strings(lang).foot}</footer>
    </>
  )
}
