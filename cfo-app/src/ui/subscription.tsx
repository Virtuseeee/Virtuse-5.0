// Subscription card on the Data and privacy page: subscribe, paste a key,
// see the state, open Stripe's customer portal.

import { useEffect, useState } from 'react'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { checkKey, clearSub, loadSub, looksLikeKey, openPortal, saveSub, startCheckout, subEndpoint, type Plan, type SubError, type SubState } from '../core/subscription'
import { FLAGS } from '../core/flags'
import { subText } from './strings-sub'

export function SubscriptionBox({ lang, note }: { lang: Lang; note: string }) {
  const t = subText(lang)
  const base = subEndpoint(location.hostname)
  const [sub, setSub] = useState<SubState | null>(() => loadSub())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [entering, setEntering] = useState(false)
  const [typed, setTyped] = useState('')
  const [copied, setCopied] = useState(false)
  const fail = (r: SubError) => setMsg(r.reason === 'off' ? t.off : r.reason === 'limit' ? t.limit : r.reason === 'unknown' ? t.keyBad : r.reason === 'unpaid' ? t.unpaid : t.fail)

  // A key claimed on the way back from Stripe (App.tsx) lands in storage: pick it up.
  useEffect(() => { setSub(loadSub()) }, [note])
  // Once a day, ask whether the stored key is still paid.
  useEffect(() => {
    if (!base || !sub || Date.now() - sub.checkedAt < 86_400_000) return
    void checkKey(base, sub.key, lang).then((r) => { if (r.ok) { saveSub(r.value); setSub(r.value) } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!base) return null

  async function buy(plan: Plan) {
    if (!base) return
    setBusy(true); setMsg(t.leaving)
    const r = await startCheckout(base, plan, lang)
    if (!r.ok) { setBusy(false); return fail(r) }
    location.assign(r.value.url)
  }
  async function useKey(key: string, fresh = false) {
    if (!base) return
    if (!looksLikeKey(key)) return setMsg(t.keyBad)
    setBusy(true); setMsg('')
    const r = await checkKey(base, key, lang, fresh)
    setBusy(false)
    if (!r.ok) return fail(r)
    saveSub(r.value); setSub(r.value); setEntering(false); setTyped('')
  }
  async function manage() {
    if (!base || !sub) return
    setBusy(true); setMsg('')
    const r = await openPortal(base, sub.key, lang)
    if (!r.ok) { setBusy(false); return fail(r) }
    location.assign(r.value.url)
  }
  function forget() {
    clearSub(); setSub(null); setMsg(t.forgotten)
  }
  async function copy() {
    if (!sub) return
    try { await navigator.clipboard.writeText(sub.key); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard blocked: the key is visible to copy by hand */ }
  }

  const until = sub?.until ? F.date(sub.until, lang) : ''
  return (
    <section className="card" id="subscription" tabIndex={-1}>
      <h2>{t.title}</h2>
      {note && <p className="note" role="status">{note}</p>}
      {sub ? (
        <>
          <p>{!sub.active ? t.inactive : sub.ends ? t.ending(until) : t.active(sub.plan === 'year' ? t.planYear : t.planMonth, until)}</p>
          <p className="muted small">{t.yourKey}: <code>{sub.key}</code> <button className="link" onClick={copy}>{copied ? t.copied : t.copy}</button></p>
          <p className="muted small">{t.keyKeep}</p>
          <div className="row">
            <button onClick={manage} disabled={busy}>{t.manage}</button>
            <button className="ghost" onClick={() => useKey(sub.key, true)} disabled={busy}>{t.check}</button>
            <button className="link" onClick={forget} disabled={busy}>{t.forget}</button>
          </div>
          <p className="muted small">{t.manageHint}</p>
        </>
      ) : null}
      {(!sub || !sub.active) && (
        <>
          <p className="muted">{t.lead}</p>
          <p>{t.paidList}</p>
          {FLAGS.bankTest && <p className="muted small">{t.bankTest}</p>}
          <div className="row">
            <button onClick={() => buy('month')} disabled={busy}>{t.month}</button>
            <button onClick={() => buy('year')} disabled={busy}>{t.year}</button>
            {!sub && <button className="ghost" onClick={() => setEntering((x) => !x)} disabled={busy} aria-expanded={entering}>{t.haveKey}</button>}
          </div>
          <p className="muted small sub-fine">{t.vat} <a href={t.termsUrl} target="_blank" rel="noopener">{t.terms}</a> · <a href={t.withdrawUrl} target="_blank" rel="noopener">{t.withdraw}</a></p>
          {entering && !sub && (
            <form className="row" onSubmit={(e) => { e.preventDefault(); void useKey(typed) }}>
              <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t.keyPh} aria-label={t.keyLabel} autoComplete="off" spellCheck={false} />
              <button type="submit" disabled={busy || !typed.trim()}>{t.keyUse}</button>
              <span className="muted small">{t.keyHint}</span>
            </form>
          )}
        </>
      )}
      {msg && <p className="note" role="status">{msg}</p>}
    </section>
  )
}
